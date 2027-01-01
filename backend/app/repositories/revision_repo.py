import uuid
from datetime import date

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.revision import RevisionItem, RevisionPerformance, RevisionSource


class RevisionRepository:
    """Pure async data-access layer for SM-2 RevisionItem records."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_user_revisions(self, user_id: uuid.UUID) -> list[RevisionItem]:
        stmt = (
            select(RevisionItem)
            .where(RevisionItem.user_id == user_id)
            .order_by(RevisionItem.next_revision_date.asc(), RevisionItem.topic_name.asc())
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def get_by_id(self, user_id: uuid.UUID, item_id: uuid.UUID) -> RevisionItem | None:
        stmt = select(RevisionItem).where(
            RevisionItem.id == item_id,
            RevisionItem.user_id == user_id,
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_by_topic(
        self,
        user_id: uuid.UUID,
        category: str,
        topic_name: str,
    ) -> RevisionItem | None:
        stmt = select(RevisionItem).where(
            RevisionItem.user_id == user_id,
            RevisionItem.category == category,
            RevisionItem.topic_name == topic_name,
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def create_item(
        self,
        *,
        user_id: uuid.UUID,
        topic_name: str,
        category: str,
        source: RevisionSource,
        next_revision_date: date,
    ) -> RevisionItem:
        item = RevisionItem(
            user_id=user_id,
            topic_name=topic_name,
            category=category,
            source=source,
            repetitions=0,
            interval_days=1,
            ease_factor=2.5,
            next_revision_date=next_revision_date,
        )
        self.session.add(item)
        await self.session.flush()
        await self.session.refresh(item)
        return item

    async def upsert_auto_items_idempotent(
        self,
        user_id: uuid.UUID,
        items: list[tuple[str, str]],
        *,
        next_revision_date: date,
    ) -> int:
        """Insert auto-enrolled weak-area revision items using ON CONFLICT DO NOTHING."""
        if not items:
            return 0
        rows = [
            {
                "user_id": user_id,
                "category": category,
                "topic_name": topic_name,
                "source": RevisionSource.AUTO_WEAK_AREA,
                "repetitions": 0,
                "interval_days": 1,
                "ease_factor": 2.5,
                "next_revision_date": next_revision_date,
            }
            for category, topic_name in items
        ]
        stmt = (
            pg_insert(RevisionItem)
            .values(rows)
            .on_conflict_do_nothing(constraint="uq_revision_items_user_topic")
        )
        result = await self.session.execute(stmt)
        return int(result.rowcount or 0)

    async def update_schedule(
        self,
        item: RevisionItem,
        *,
        repetitions: int,
        interval_days: int,
        ease_factor: float,
        next_revision_date: date,
        last_performance: RevisionPerformance,
    ) -> RevisionItem:
        item.repetitions = repetitions
        item.interval_days = interval_days
        item.ease_factor = ease_factor
        item.next_revision_date = next_revision_date
        item.last_performance = last_performance
        await self.session.flush()
        await self.session.refresh(item)
        return item
