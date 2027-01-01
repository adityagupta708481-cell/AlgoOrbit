import enum
import uuid
from datetime import datetime

from sqlalchemy import (
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    desc,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class CsSubject(enum.StrEnum):
    DBMS = "DBMS"
    OS = "OS"
    CN = "CN"
    OOP = "OOP"


class CsTopicStatus(enum.StrEnum):
    NOT_STARTED = "not_started"
    IN_PROGRESS = "in_progress"
    REVISED = "revised"
    MASTERED = "mastered"


class AptitudeCategory(enum.StrEnum):
    QUANTITATIVE = "Quantitative"
    LOGICAL = "Logical"
    VERBAL = "Verbal"
    DATA_INTERPRETATION = "Data Interpretation"


class CsTopic(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """CS fundamentals syllabus topic tracked per user."""

    __tablename__ = "cs_topics"
    __table_args__ = (
        UniqueConstraint("user_id", "subject", "topic_name", name="uq_cs_topics_user_subject_name"),
        Index("ix_cs_topics_user_created", "user_id", desc("created_at")),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    subject: Mapped[CsSubject] = mapped_column(
        Enum(CsSubject, name="cs_subject_enum", values_callable=lambda e: [m.value for m in e]),
        nullable=False,
    )
    topic_name: Mapped[str] = mapped_column(String(200), nullable=False)
    status: Mapped[CsTopicStatus] = mapped_column(
        Enum(
            CsTopicStatus,
            name="cs_topic_status_enum",
            values_callable=lambda e: [m.value for m in e],
        ),
        nullable=False,
        default=CsTopicStatus.NOT_STARTED,
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    last_reviewed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )


class AptitudeAttempt(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Append-only record of an aptitude practice session."""

    __tablename__ = "aptitude_attempts"
    __table_args__ = (Index("ix_aptitude_attempts_user_created", "user_id", desc("created_at")),)

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    category: Mapped[AptitudeCategory] = mapped_column(
        Enum(
            AptitudeCategory,
            name="aptitude_category_enum",
            values_callable=lambda e: [m.value for m in e],
        ),
        nullable=False,
    )
    attempted: Mapped[int] = mapped_column(Integer, nullable=False)
    correct: Mapped[int] = mapped_column(Integer, nullable=False)
    accuracy: Mapped[float] = mapped_column(Float, nullable=False)
    avg_time_seconds: Mapped[float] = mapped_column(Float, nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
