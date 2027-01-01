import enum
import uuid
from datetime import date

from sqlalchemy import (
    Date,
    Enum,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
    desc,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class RevisionSource(enum.StrEnum):
    MANUAL = "manual"
    AUTO_WEAK_AREA = "auto_weak_area"


class RevisionPerformance(enum.StrEnum):
    FORGOT = "forgot"
    HARD = "hard"
    GOOD = "good"
    EASY = "easy"


class RevisionItem(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """SuperMemo SM-2 spaced repetition item tracked per user."""

    __tablename__ = "revision_items"
    __table_args__ = (
        UniqueConstraint("user_id", "category", "topic_name", name="uq_revision_items_user_topic"),
        Index("ix_revision_items_user_created", "user_id", desc("created_at")),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    topic_name: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False)
    source: Mapped[RevisionSource] = mapped_column(
        Enum(
            RevisionSource,
            name="revision_source_enum",
            values_callable=lambda e: [m.value for m in e],
        ),
        nullable=False,
        default=RevisionSource.MANUAL,
    )
    repetitions: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    interval_days: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    ease_factor: Mapped[float] = mapped_column(Float, nullable=False, default=2.5)
    next_revision_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    last_performance: Mapped[RevisionPerformance | None] = mapped_column(
        Enum(
            RevisionPerformance,
            name="revision_performance_enum",
            values_callable=lambda e: [m.value for m in e],
        ),
        nullable=True,
    )
