import asyncio
import uuid
from datetime import UTC, datetime

from arq import ArqRedis
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import RateLimitError, ValidationDomainError
from app.core.logging import get_logger
from app.models.platform import (
    DsaSnapshot,
    DsaSource,
    PlatformConnection,
    PlatformType,
    SyncStatus,
)
from app.models.user import User
from app.repositories.platform_repo import PlatformRepository
from app.schemas.platforms import (
    CodeChefDetailResponse,
    CodeforcesDetailResponse,
    ConnectPlatformsRequest,
    DsaSnapshotSummary,
    DsaTrendPoint,
    GitHubDetailResponse,
    GithubSnapshotSummary,
    HackerRankDetailResponse,
    LeetCodeDetailResponse,
    PlatformConnectionResponse,
    PlatformSummaryResponse,
    SyncStatusResponse,
    SyncTriggerResponse,
)
from app.services.scrapers.base import (
    DsaScrapeResult,
    GithubScrapeResult,
    ScraperError,
    build_async_client,
)
from app.services.scrapers.codechef import fetch_codechef_stats
from app.services.scrapers.codeforces import fetch_codeforces_stats
from app.services.scrapers.github import fetch_github_stats
from app.services.scrapers.hackerrank import fetch_hackerrank_stats
from app.services.scrapers.leetcode import fetch_leetcode_stats

logger = get_logger("app.services.sync")

_SYNC_LOCK_TTL_SECONDS = 300

_DSA_PLATFORMS: tuple[tuple[PlatformType, DsaSource], ...] = (
    (PlatformType.LEETCODE, DsaSource.LEETCODE),
    (PlatformType.CODEFORCES, DsaSource.CODEFORCES),
    (PlatformType.CODECHEF, DsaSource.CODECHEF),
    (PlatformType.HACKERRANK, DsaSource.HACKERRANK),
)


def _sync_lock_key(user_id: uuid.UUID) -> str:
    return f"sync_lock:{user_id}"


def _sync_cooldown_key(user_id: uuid.UUID) -> str:
    return f"sync_cooldown:{user_id}"


class SyncService:
    """Coordinates 5-platform handle connections, Redis cooldown/locks, ARQ jobs, and snapshots."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = PlatformRepository(session)

    async def connect_platforms(
        self,
        user_id: uuid.UUID,
        payload: ConnectPlatformsRequest,
    ) -> list[PlatformConnectionResponse]:
        mapping: list[tuple[PlatformType, str | None]] = [
            (PlatformType.LEETCODE, payload.leetcode),
            (PlatformType.CODEFORCES, payload.codeforces),
            (PlatformType.CODECHEF, payload.codechef),
            (PlatformType.HACKERRANK, payload.hackerrank),
            (PlatformType.GITHUB, payload.github),
        ]
        for platform, username in mapping:
            if username is not None:
                await self.repo.upsert_connection(
                    user_id=user_id,
                    platform=platform,
                    username=username,
                )
        await self.session.commit()
        connections = await self.repo.list_connections(user_id)
        return [PlatformConnectionResponse.model_validate(c) for c in connections]

    async def get_status(
        self,
        user_id: uuid.UUID,
        redis: Redis,
    ) -> SyncStatusResponse:
        connections = await self.repo.list_connections(user_id)
        is_syncing = any(
            c.sync_status in (SyncStatus.QUEUED, SyncStatus.SYNCING) for c in connections
        )
        try:
            ttl = await redis.ttl(_sync_cooldown_key(user_id))
            cooldown_remaining = max(0, int(ttl)) if ttl and ttl > 0 else 0
        except Exception as exc:
            logger.warning("redis_cooldown_ttl_unavailable", user_id=str(user_id), error=str(exc))
            cooldown_remaining = 0
        return SyncStatusResponse(
            connections=[PlatformConnectionResponse.model_validate(c) for c in connections],
            is_syncing=is_syncing,
            cooldown_remaining_seconds=cooldown_remaining,
        )

    async def trigger_sync_all(
        self,
        user: User,
        redis: Redis,
        arq_pool: ArqRedis,
        *,
        force: bool = False,
    ) -> SyncTriggerResponse:
        connections = await self.repo.list_connections(user.id)
        if not connections:
            raise ValidationDomainError(
                "No coding platforms connected. Connect at least one handle first."
            )

        is_first_onboarding_sync = (not user.onboarding_completed) or all(
            c.last_synced_at is None for c in connections
        )
        bypass_cooldown = force and is_first_onboarding_sync

        if not bypass_cooldown and settings.SYNC_COOLDOWN_SECONDS > 0:
            ttl = await redis.ttl(_sync_cooldown_key(user.id))
            if ttl and ttl > 0:
                raise RateLimitError(
                    f"Sync cooldown active. Please retry in {int(ttl)} seconds.",
                    retry_after=int(ttl),
                )

        lock_acquired = await redis.set(
            _sync_lock_key(user.id),
            "1",
            ex=_SYNC_LOCK_TTL_SECONDS,
            nx=True,
        )
        if not lock_acquired:
            raise RateLimitError(
                "A platform sync is already in progress for this account.",
                retry_after=30,
            )

        try:
            await self.repo.mark_connections_status(user.id, SyncStatus.QUEUED)
            await self.session.commit()

            if settings.SYNC_COOLDOWN_SECONDS > 0:
                await redis.set(
                    _sync_cooldown_key(user.id),
                    "1",
                    ex=settings.SYNC_COOLDOWN_SECONDS,
                )

            job = await arq_pool.enqueue_job("sync_user_platforms", str(user.id))
            job_id = job.job_id if job is not None else str(uuid.uuid4())
        except Exception:
            await redis.delete(_sync_lock_key(user.id))
            await redis.delete(_sync_cooldown_key(user.id))
            await self.repo.mark_connections_status(user.id, SyncStatus.IDLE)
            await self.session.commit()
            raise

        logger.info("platform_sync_enqueued", user_id=str(user.id), job_id=job_id)
        return SyncTriggerResponse(
            job_id=job_id,
            status="queued",
            queued_platforms=[c.platform for c in connections],
        )

    async def execute_user_sync(
        self,
        user_id: uuid.UUID,
        redis: Redis,
    ) -> dict[str, str]:
        """Execute all connected platform scrapers concurrently and append new snapshots."""
        results_summary: dict[str, str] = {}
        try:
            connections = await self.repo.list_connections(user_id)
            if not connections:
                return results_summary

            await self.repo.mark_connections_status(user_id, SyncStatus.SYNCING)
            await self.session.commit()

            async with build_async_client() as shared_client:
                tasks = [self._scrape_connection(conn, shared_client) for conn in connections]
                outcomes = await asyncio.gather(*tasks, return_exceptions=True)

            now = datetime.now(UTC)
            dsa_succeeded = False

            for conn, outcome in zip(connections, outcomes, strict=True):
                if isinstance(outcome, BaseException):
                    error_code = (
                        outcome.error_code if isinstance(outcome, ScraperError) else "SYNC_ERROR"
                    )
                    error_message = str(outcome)
                    await self.repo.record_sync_error(
                        conn,
                        error_code=error_code,
                        error_message=error_message,
                    )
                    results_summary[conn.platform.value] = f"error:{error_code}"
                    logger.warning(
                        "platform_scrape_failed",
                        user_id=str(user_id),
                        platform=conn.platform.value,
                        error_code=error_code,
                        error=error_message,
                    )
                    continue

                if isinstance(outcome, GithubScrapeResult):
                    await self.repo.append_github_snapshot(user_id, outcome, captured_at=now)
                elif isinstance(outcome, DsaScrapeResult):
                    dsa_source = DsaSource(conn.platform.value)
                    await self.repo.append_dsa_snapshot(
                        user_id,
                        dsa_source,
                        outcome,
                        captured_at=now,
                    )
                    dsa_succeeded = True

                await self.repo.record_sync_success(conn, synced_at=now)
                results_summary[conn.platform.value] = "success"

            if dsa_succeeded:
                await self._append_merged_dsa_snapshot(user_id, captured_at=now)

            await self.session.commit()
            return results_summary
        finally:
            await redis.delete(_sync_lock_key(user_id))

    async def _scrape_connection(
        self,
        conn: PlatformConnection,
        client: object,
    ) -> DsaScrapeResult | GithubScrapeResult:
        if conn.platform == PlatformType.LEETCODE:
            return await fetch_leetcode_stats(conn.username, client=client)  # type: ignore[arg-type]
        if conn.platform == PlatformType.CODEFORCES:
            return await fetch_codeforces_stats(conn.username, client=client)  # type: ignore[arg-type]
        if conn.platform == PlatformType.CODECHEF:
            return await fetch_codechef_stats(conn.username, client=client)  # type: ignore[arg-type]
        if conn.platform == PlatformType.HACKERRANK:
            return await fetch_hackerrank_stats(conn.username, client=client)  # type: ignore[arg-type]
        return await fetch_github_stats(conn.username, client=client)  # type: ignore[arg-type]

    async def _append_merged_dsa_snapshot(
        self,
        user_id: uuid.UUID,
        *,
        captured_at: datetime,
    ) -> DsaSnapshot:
        """Merge the latest per-source DSA snapshots without discarding prior history."""
        total_solved = 0
        easy_solved = 0
        medium_solved = 0
        hard_solved = 0
        ratings: list[float] = []
        max_ratings: list[float] = []
        merged_topics: dict[str, int] = {}

        for _platform, source in _DSA_PLATFORMS:
            snap = await self.repo.get_latest_dsa_snapshot(user_id, source)
            if snap is None:
                continue
            total_solved += snap.total_solved
            easy_solved += snap.easy_solved
            medium_solved += snap.medium_solved
            hard_solved += snap.hard_solved
            if snap.contest_rating is not None:
                ratings.append(snap.contest_rating)
            if snap.max_rating is not None:
                max_ratings.append(snap.max_rating)
            for topic, count in (snap.topic_counts or {}).items():
                merged_topics[topic] = merged_topics.get(topic, 0) + int(count)

        merged = DsaScrapeResult(
            total_solved=total_solved,
            easy_solved=easy_solved,
            medium_solved=medium_solved,
            hard_solved=hard_solved,
            contest_rating=max(ratings) if ratings else None,
            max_rating=max(max_ratings) if max_ratings else None,
            topic_counts=merged_topics,
        )
        return await self.repo.append_dsa_snapshot(
            user_id,
            DsaSource.MERGED,
            merged,
            captured_at=captured_at,
        )

    async def get_summary(self, user_id: uuid.UUID) -> PlatformSummaryResponse:
        connections = await self.repo.list_connections(user_id)
        merged_snap = await self.repo.get_latest_dsa_snapshot(user_id, DsaSource.MERGED)
        gh_snap = await self.repo.get_latest_github_snapshot(user_id)
        trend_snaps = await self.repo.get_dsa_trend(user_id, source=DsaSource.MERGED, days=90)

        return PlatformSummaryResponse(
            connections=[PlatformConnectionResponse.model_validate(c) for c in connections],
            merged_dsa=DsaSnapshotSummary.model_validate(merged_snap) if merged_snap else None,
            github=GithubSnapshotSummary.model_validate(gh_snap) if gh_snap else None,
            trend_90d=[
                DsaTrendPoint(
                    captured_at=s.captured_at,
                    total_solved=s.total_solved,
                    easy_solved=s.easy_solved,
                    medium_solved=s.medium_solved,
                    hard_solved=s.hard_solved,
                    contest_rating=s.contest_rating,
                )
                for s in trend_snaps
            ],
        )

    async def get_leetcode_detail(self, user_id: uuid.UUID) -> LeetCodeDetailResponse:
        conn = await self.repo.get_connection(user_id, PlatformType.LEETCODE)
        if conn is None:
            return LeetCodeDetailResponse(connected=False)
        snap = await self.repo.get_latest_dsa_snapshot(user_id, DsaSource.LEETCODE)
        conn_dto = PlatformConnectionResponse.model_validate(conn)
        if snap is None:
            return LeetCodeDetailResponse(connected=True, connection=conn_dto)
        extra = snap.extra_metrics or {}
        return LeetCodeDetailResponse(
            connected=True,
            connection=conn_dto,
            total_solved=snap.total_solved,
            easy_solved=snap.easy_solved,
            medium_solved=snap.medium_solved,
            hard_solved=snap.hard_solved,
            contest_rating=snap.contest_rating,
            max_rating=snap.max_rating,
            global_rank=snap.global_rank,
            topic_counts={k: int(v) for k, v in (snap.topic_counts or {}).items()},
            tag_categories=extra.get("tag_categories") or {},
            recent_submissions=snap.recent_submissions or [],
            captured_at=snap.captured_at,
        )

    async def get_codeforces_detail(self, user_id: uuid.UUID) -> CodeforcesDetailResponse:
        conn = await self.repo.get_connection(user_id, PlatformType.CODEFORCES)
        if conn is None:
            return CodeforcesDetailResponse(connected=False)
        snap = await self.repo.get_latest_dsa_snapshot(user_id, DsaSource.CODEFORCES)
        conn_dto = PlatformConnectionResponse.model_validate(conn)
        if snap is None:
            return CodeforcesDetailResponse(connected=True, connection=conn_dto)
        extra = snap.extra_metrics or {}
        return CodeforcesDetailResponse(
            connected=True,
            connection=conn_dto,
            total_solved=snap.total_solved,
            contest_rating=snap.contest_rating,
            max_rating=snap.max_rating,
            rank_title=snap.rank_title,
            difficulty_distribution={
                k: int(v) for k, v in (snap.difficulty_distribution or {}).items()
            },
            topic_counts={k: int(v) for k, v in (snap.topic_counts or {}).items()},
            contest_history=extra.get("contest_history") or [],
            recent_submissions=snap.recent_submissions or [],
            captured_at=snap.captured_at,
        )

    async def get_codechef_detail(self, user_id: uuid.UUID) -> CodeChefDetailResponse:
        conn = await self.repo.get_connection(user_id, PlatformType.CODECHEF)
        if conn is None:
            return CodeChefDetailResponse(connected=False)
        snap = await self.repo.get_latest_dsa_snapshot(user_id, DsaSource.CODECHEF)
        conn_dto = PlatformConnectionResponse.model_validate(conn)
        if snap is None:
            return CodeChefDetailResponse(connected=True, connection=conn_dto)
        extra = snap.extra_metrics or {}
        return CodeChefDetailResponse(
            connected=True,
            connection=conn_dto,
            total_solved=snap.total_solved,
            contest_rating=snap.contest_rating,
            max_rating=snap.max_rating,
            rank_title=snap.rank_title,
            global_rank=snap.global_rank,
            country_rank=extra.get("country_rank"),
            contest_history=extra.get("contest_history") or [],
            captured_at=snap.captured_at,
        )

    async def get_hackerrank_detail(self, user_id: uuid.UUID) -> HackerRankDetailResponse:
        conn = await self.repo.get_connection(user_id, PlatformType.HACKERRANK)
        if conn is None:
            return HackerRankDetailResponse(connected=False)
        snap = await self.repo.get_latest_dsa_snapshot(user_id, DsaSource.HACKERRANK)
        conn_dto = PlatformConnectionResponse.model_validate(conn)
        if snap is None:
            return HackerRankDetailResponse(connected=True, connection=conn_dto)
        extra = snap.extra_metrics or {}
        badges = extra.get("badges") or []
        certificates = extra.get("certificates") or []
        recent_challenges = extra.get("recent_challenges") or snap.recent_submissions or []
        return HackerRankDetailResponse(
            connected=True,
            connection=conn_dto,
            profile=extra.get("profile") or {},
            total_solved=snap.total_solved,
            total_badges=len(badges),
            total_certificates=len(certificates),
            total_submissions=int(extra.get("total_submissions") or 0),
            active_days=int(extra.get("active_days") or 0),
            badges=badges,
            certificates=certificates,
            track_scores=extra.get("track_scores") or [],
            recent_challenges=recent_challenges,
            captured_at=snap.captured_at,
        )

    async def get_github_detail(self, user_id: uuid.UUID) -> GitHubDetailResponse:
        conn = await self.repo.get_connection(user_id, PlatformType.GITHUB)
        if conn is None:
            return GitHubDetailResponse(connected=False)
        snap = await self.repo.get_latest_github_snapshot(user_id)
        conn_dto = PlatformConnectionResponse.model_validate(conn)
        if snap is None:
            return GitHubDetailResponse(connected=True, connection=conn_dto)
        return GitHubDetailResponse(
            connected=True,
            connection=conn_dto,
            repo_count=snap.repo_count,
            total_stars=snap.total_stars,
            top_languages={k: int(v) for k, v in (snap.top_languages or {}).items()},
            top_repos=snap.top_repos or [],
            recent_commits_30d=snap.recent_commits_30d,
            last_commit_at=snap.last_commit_at,
            captured_at=snap.captured_at,
        )
