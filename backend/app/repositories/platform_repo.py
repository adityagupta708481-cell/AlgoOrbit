import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import desc, select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.platform import (
    DsaSnapshot,
    DsaSource,
    GithubSnapshot,
    PlatformConnection,
    PlatformType,
    SyncStatus,
)
from app.services.scrapers.base import DsaScrapeResult, GithubScrapeResult


class PlatformRepository:
    """Pure async data-access layer for platform connections and append-only snapshots."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def upsert_connection(
        self,
        *,
        user_id: uuid.UUID,
        platform: PlatformType,
        username: str,
    ) -> PlatformConnection:
        stmt = (
            pg_insert(PlatformConnection)
            .values(
                user_id=user_id,
                platform=platform,
                username=username,
                sync_status=SyncStatus.IDLE,
                error_code=None,
                error_message=None,
                consecutive_failures=0,
            )
            .on_conflict_do_update(
                constraint="uq_platform_connections_user_platform",
                set_={
                    "username": username,
                    "sync_status": SyncStatus.IDLE,
                    "error_code": None,
                    "error_message": None,
                    "consecutive_failures": 0,
                    "updated_at": datetime.now(UTC),
                },
            )
            .returning(PlatformConnection)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one()

    async def list_connections(self, user_id: uuid.UUID) -> list[PlatformConnection]:
        stmt = (
            select(PlatformConnection)
            .where(PlatformConnection.user_id == user_id)
            .order_by(PlatformConnection.platform.asc())
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def get_connection(
        self,
        user_id: uuid.UUID,
        platform: PlatformType,
    ) -> PlatformConnection | None:
        stmt = select(PlatformConnection).where(
            PlatformConnection.user_id == user_id,
            PlatformConnection.platform == platform,
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def mark_connections_status(
        self,
        user_id: uuid.UUID,
        status: SyncStatus,
    ) -> None:
        stmt = (
            update(PlatformConnection)
            .where(PlatformConnection.user_id == user_id)
            .values(sync_status=status, updated_at=datetime.now(UTC))
        )
        await self.session.execute(stmt)

    async def record_sync_success(
        self,
        connection: PlatformConnection,
        synced_at: datetime,
    ) -> None:
        connection.sync_status = SyncStatus.SUCCESS
        connection.last_synced_at = synced_at
        connection.error_code = None
        connection.error_message = None
        connection.consecutive_failures = 0
        await self.session.flush()

    async def record_sync_error(
        self,
        connection: PlatformConnection,
        *,
        error_code: str,
        error_message: str,
    ) -> None:
        connection.sync_status = SyncStatus.ERROR
        connection.error_code = error_code[:64]
        connection.error_message = error_message[:1000]
        connection.consecutive_failures += 1
        await self.session.flush()

    async def append_dsa_snapshot(
        self,
        user_id: uuid.UUID,
        source: DsaSource,
        data: DsaScrapeResult,
        *,
        captured_at: datetime | None = None,
    ) -> DsaSnapshot:
        snapshot = DsaSnapshot(
            user_id=user_id,
            source=source,
            total_solved=data.total_solved,
            easy_solved=data.easy_solved,
            medium_solved=data.medium_solved,
            hard_solved=data.hard_solved,
            contest_rating=data.contest_rating,
            max_rating=data.max_rating,
            global_rank=data.global_rank,
            rank_title=data.rank_title,
            topic_counts=data.topic_counts,
            difficulty_distribution=data.difficulty_distribution,
            recent_submissions=data.recent_submissions,
            extra_metrics=data.extra_metrics,
            captured_at=captured_at or datetime.now(UTC),
        )
        self.session.add(snapshot)
        await self.session.flush()
        return snapshot

    async def append_github_snapshot(
        self,
        user_id: uuid.UUID,
        data: GithubScrapeResult,
        *,
        captured_at: datetime | None = None,
    ) -> GithubSnapshot:
        snapshot = GithubSnapshot(
            user_id=user_id,
            repo_count=data.repo_count,
            total_stars=data.total_stars,
            top_languages=data.top_languages,
            top_repos=data.top_repos,
            recent_commits_30d=data.recent_commits_30d,
            last_commit_at=data.last_commit_at,
            captured_at=captured_at or datetime.now(UTC),
        )
        self.session.add(snapshot)
        await self.session.flush()
        return snapshot

    async def get_latest_dsa_snapshot(
        self,
        user_id: uuid.UUID,
        source: DsaSource,
    ) -> DsaSnapshot | None:
        stmt = (
            select(DsaSnapshot)
            .where(DsaSnapshot.user_id == user_id, DsaSnapshot.source == source)
            .order_by(desc(DsaSnapshot.captured_at), desc(DsaSnapshot.created_at))
            .limit(1)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_latest_github_snapshot(
        self,
        user_id: uuid.UUID,
    ) -> GithubSnapshot | None:
        stmt = (
            select(GithubSnapshot)
            .where(GithubSnapshot.user_id == user_id)
            .order_by(desc(GithubSnapshot.captured_at), desc(GithubSnapshot.created_at))
            .limit(1)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_dsa_trend(
        self,
        user_id: uuid.UUID,
        *,
        source: DsaSource = DsaSource.MERGED,
        days: int = 90,
    ) -> list[DsaSnapshot]:
        cutoff = datetime.now(UTC) - timedelta(days=days)
        stmt = (
            select(DsaSnapshot)
            .where(
                DsaSnapshot.user_id == user_id,
                DsaSnapshot.source == source,
                DsaSnapshot.captured_at >= cutoff,
            )
            .order_by(DsaSnapshot.captured_at.asc())
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())
