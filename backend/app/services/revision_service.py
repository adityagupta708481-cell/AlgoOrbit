import uuid
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, NotFoundError
from app.models.revision import RevisionItem, RevisionPerformance, RevisionSource
from app.repositories.academic_repo import AcademicRepository
from app.repositories.ai_repo import AiRepository
from app.repositories.revision_repo import RevisionRepository
from app.schemas.revisions import (
    RevisionCreateRequest,
    RevisionDueResponse,
    RevisionForecastDay,
    RevisionItemResponse,
    RevisionLogRequest,
)

_PERFORMANCE_TO_QUALITY: dict[RevisionPerformance, int] = {
    RevisionPerformance.FORGOT: 1,
    RevisionPerformance.HARD: 3,
    RevisionPerformance.GOOD: 4,
    RevisionPerformance.EASY: 5,
}

MIN_EASE_FACTOR = 1.3


@dataclass(slots=True)
class Sm2ScheduleResult:
    """Output of a pure SuperMemo SM-2 scheduling transition."""

    repetitions: int
    interval_days: int
    ease_factor: float
    next_revision_date: date


def schedule_next(
    *,
    repetitions: int,
    interval_days: int,
    ease_factor: float,
    performance: RevisionPerformance,
    today: date | None = None,
) -> Sm2ScheduleResult:
    """Pure SuperMemo SM-2 algorithm matching Section 6 specification.

    Maps {forgot: 1, hard: 3, good: 4, easy: 5} to quality q:
    - If q < 3: repetitions = 0, interval_days = 1
    - Else: interval_days = 1 (rep 0), 6 (rep 1), round(interval * EF) (rep >= 2); rep += 1
    - EF' = max(1.3, EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)))
    """
    q = _PERFORMANCE_TO_QUALITY[performance]
    anchor = today or datetime.now(UTC).date()

    if q < 3:
        new_repetitions = 0
        new_interval = 1
    else:
        if repetitions == 0:
            new_interval = 1
        elif repetitions == 1:
            new_interval = 6
        else:
            new_interval = max(1, round(interval_days * ease_factor))
        new_repetitions = repetitions + 1

    ef_delta = 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)
    new_ease_factor = max(MIN_EASE_FACTOR, round(ease_factor + ef_delta, 4))
    next_date = anchor + timedelta(days=new_interval)

    return Sm2ScheduleResult(
        repetitions=new_repetitions,
        interval_days=new_interval,
        ease_factor=new_ease_factor,
        next_revision_date=next_date,
    )


def _to_item_response(item: RevisionItem, *, today: date) -> RevisionItemResponse:
    return RevisionItemResponse(
        id=item.id,
        topic_name=item.topic_name,
        category=item.category,
        source=item.source,
        repetitions=item.repetitions,
        interval_days=item.interval_days,
        ease_factor=item.ease_factor,
        next_revision_date=item.next_revision_date,
        last_performance=item.last_performance,
        is_overdue=item.next_revision_date < today,
    )


class RevisionService:
    """Spaced repetition scheduling and automated weak-area / stale CS topic enrollment."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = RevisionRepository(session)
        self.ai_repo = AiRepository(session)
        self.academic_repo = AcademicRepository(session)

    async def sync_weak_areas_to_revisions(
        self,
        user_id: uuid.UUID,
        *,
        today: date | None = None,
    ) -> int:
        """Auto-enroll urgent DSA weak areas (>=21d) and stale CS topics (>21d) idempotently."""
        anchor = today or datetime.now(UTC).date()
        candidates: list[tuple[str, str]] = []

        latest_eval = await self.ai_repo.get_latest_evaluation(user_id)
        if latest_eval and latest_eval.weak_areas:
            for weak in latest_eval.weak_areas:
                if not isinstance(weak, dict):
                    continue
                severity = str(weak.get("severity", ""))
                days_stale = int(weak.get("days_since_last_solve", 0))
                topic_name = str(weak.get("topic", "")).strip()
                if topic_name and (severity == "urgent" or days_stale >= 21):
                    candidates.append(("DSA", topic_name))

        stale_cs = await self.academic_repo.list_stale_cs_topics(user_id, stale_days=21)
        for cs_topic in stale_cs:
            candidates.append((cs_topic.subject.value, cs_topic.topic_name))

        inserted = await self.repo.upsert_auto_items_idempotent(
            user_id,
            candidates,
            next_revision_date=anchor,
        )
        if inserted > 0:
            await self.session.commit()
        return inserted

    async def get_due_revisions(
        self,
        user_id: uuid.UUID,
        *,
        today: date | None = None,
    ) -> RevisionDueResponse:
        anchor = today or datetime.now(UTC).date()
        await self.sync_weak_areas_to_revisions(user_id, today=anchor)

        all_items = await self.repo.list_user_revisions(user_id)
        due_today: list[RevisionItemResponse] = []
        overdue_count = 0

        forecast_map: dict[date, list[str]] = {
            anchor + timedelta(days=offset): [] for offset in range(1, 8)
        }

        for item in all_items:
            if item.next_revision_date <= anchor:
                dto = _to_item_response(item, today=anchor)
                due_today.append(dto)
                if dto.is_overdue:
                    overdue_count += 1
            elif item.next_revision_date in forecast_map:
                forecast_map[item.next_revision_date].append(item.topic_name)

        upcoming_7d = [
            RevisionForecastDay(date=day, count=len(topics), topics=topics)
            for day, topics in sorted(forecast_map.items())
        ]

        return RevisionDueResponse(
            due_today=due_today,
            overdue_count=overdue_count,
            total_due=len(due_today),
            upcoming_7d=upcoming_7d,
        )

    async def create_custom_revision(
        self,
        user_id: uuid.UUID,
        payload: RevisionCreateRequest,
        *,
        today: date | None = None,
    ) -> RevisionItemResponse:
        existing = await self.repo.get_by_topic(user_id, payload.category, payload.topic_name)
        if existing is not None:
            raise ConflictError(
                f"Revision item '{payload.topic_name}' in '{payload.category}' already exists."
            )

        anchor = today or datetime.now(UTC).date()
        item = await self.repo.create_item(
            user_id=user_id,
            topic_name=payload.topic_name,
            category=payload.category,
            source=RevisionSource.MANUAL,
            next_revision_date=anchor,
        )
        await self.session.commit()
        return _to_item_response(item, today=anchor)

    async def log_revision(
        self,
        user_id: uuid.UUID,
        item_id: uuid.UUID,
        payload: RevisionLogRequest,
        *,
        today: date | None = None,
    ) -> RevisionItemResponse:
        item = await self.repo.get_by_id(user_id, item_id)
        if item is None:
            raise NotFoundError("Revision item not found.")

        anchor = today or datetime.now(UTC).date()
        next_sched = schedule_next(
            repetitions=item.repetitions,
            interval_days=item.interval_days,
            ease_factor=item.ease_factor,
            performance=payload.performance,
            today=anchor,
        )
        updated = await self.repo.update_schedule(
            item,
            repetitions=next_sched.repetitions,
            interval_days=next_sched.interval_days,
            ease_factor=next_sched.ease_factor,
            next_revision_date=next_sched.next_revision_date,
            last_performance=payload.performance,
        )
        await self.session.commit()
        return _to_item_response(updated, today=anchor)
