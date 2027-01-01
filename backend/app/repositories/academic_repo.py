import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.academics import (
    AptitudeAttempt,
    AptitudeCategory,
    CsTopic,
    CsTopicStatus,
)


class AcademicRepository:
    """Pure async data-access layer for CS fundamentals topics and aptitude attempts."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_cs_topics(self, user_id: uuid.UUID) -> list[CsTopic]:
        stmt = (
            select(CsTopic)
            .where(CsTopic.user_id == user_id)
            .order_by(CsTopic.subject.asc(), CsTopic.topic_name.asc())
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def get_cs_topic(self, user_id: uuid.UUID, topic_id: uuid.UUID) -> CsTopic | None:
        stmt = select(CsTopic).where(CsTopic.id == topic_id, CsTopic.user_id == user_id)
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def update_cs_topic(
        self,
        topic: CsTopic,
        *,
        status: CsTopicStatus | None,
        notes: str | None,
        last_reviewed_at: datetime | None,
    ) -> CsTopic:
        if status is not None:
            topic.status = status
        if notes is not None:
            topic.notes = notes
        if last_reviewed_at is not None:
            topic.last_reviewed_at = last_reviewed_at
        await self.session.flush()
        await self.session.refresh(topic)
        return topic

    async def list_stale_cs_topics(
        self,
        user_id: uuid.UUID,
        *,
        stale_days: int = 21,
    ) -> list[CsTopic]:
        """Return reviewed CS topics whose last_reviewed_at is older than stale_days."""
        cutoff = datetime.now(UTC) - timedelta(days=stale_days)
        stmt = select(CsTopic).where(
            CsTopic.user_id == user_id,
            CsTopic.status != CsTopicStatus.NOT_STARTED,
            CsTopic.last_reviewed_at.is_not(None),
            CsTopic.last_reviewed_at < cutoff,
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def create_aptitude_attempt(
        self,
        *,
        user_id: uuid.UUID,
        category: AptitudeCategory,
        attempted: int,
        correct: int,
        accuracy: float,
        avg_time_seconds: float,
    ) -> AptitudeAttempt:
        attempt = AptitudeAttempt(
            user_id=user_id,
            category=category,
            attempted=attempted,
            correct=correct,
            accuracy=accuracy,
            avg_time_seconds=avg_time_seconds,
            recorded_at=datetime.now(UTC),
        )
        self.session.add(attempt)
        await self.session.flush()
        await self.session.refresh(attempt)
        return attempt

    async def list_aptitude_attempts(self, user_id: uuid.UUID) -> list[AptitudeAttempt]:
        stmt = (
            select(AptitudeAttempt)
            .where(AptitudeAttempt.user_id == user_id)
            .order_by(AptitudeAttempt.recorded_at.asc())
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())
