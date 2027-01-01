import enum
import uuid
from datetime import datetime
from typing import Any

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
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class PlatformType(enum.StrEnum):
    LEETCODE = "leetcode"
    CODEFORCES = "codeforces"
    CODECHEF = "codechef"
    HACKERRANK = "hackerrank"
    GITHUB = "github"


class SyncStatus(enum.StrEnum):
    IDLE = "idle"
    QUEUED = "queued"
    SYNCING = "syncing"
    SUCCESS = "success"
    ERROR = "error"


class DsaSource(enum.StrEnum):
    LEETCODE = "leetcode"
    CODEFORCES = "codeforces"
    CODECHEF = "codechef"
    HACKERRANK = "hackerrank"
    MERGED = "merged"


class PlatformConnection(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """User handle and synchronization state for a single coding platform."""

    __tablename__ = "platform_connections"
    __table_args__ = (
        UniqueConstraint("user_id", "platform", name="uq_platform_connections_user_platform"),
        Index("ix_platform_connections_user_created", "user_id", desc("created_at")),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    platform: Mapped[PlatformType] = mapped_column(
        Enum(
            PlatformType, name="platform_type_enum", values_callable=lambda e: [m.value for m in e]
        ),
        nullable=False,
    )
    username: Mapped[str] = mapped_column(String(100), nullable=False)
    last_synced_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    sync_status: Mapped[SyncStatus] = mapped_column(
        Enum(SyncStatus, name="sync_status_enum", values_callable=lambda e: [m.value for m in e]),
        nullable=False,
        default=SyncStatus.IDLE,
    )
    error_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    consecutive_failures: Mapped[int] = mapped_column(Integer, nullable=False, default=0)


class DsaSnapshot(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Append-only time-series snapshot of DSA platform metrics."""

    __tablename__ = "dsa_snapshots"
    __table_args__ = (
        Index("ix_dsa_snapshots_user_created", "user_id", desc("created_at")),
        Index("ix_dsa_snapshots_user_source_captured", "user_id", "source", desc("captured_at")),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    source: Mapped[DsaSource] = mapped_column(
        Enum(DsaSource, name="dsa_source_enum", values_callable=lambda e: [m.value for m in e]),
        nullable=False,
    )
    total_solved: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    easy_solved: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    medium_solved: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    hard_solved: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    contest_rating: Mapped[float | None] = mapped_column(Float, nullable=True)
    max_rating: Mapped[float | None] = mapped_column(Float, nullable=True)
    global_rank: Mapped[int | None] = mapped_column(Integer, nullable=True)
    rank_title: Mapped[str | None] = mapped_column(String(100), nullable=True)
    topic_counts: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict)
    difficulty_distribution: Mapped[dict[str, Any]] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
    )
    recent_submissions: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB,
        nullable=False,
        default=list,
    )
    extra_metrics: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict)
    captured_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )


class GithubSnapshot(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Append-only time-series snapshot of GitHub activity and repositories."""

    __tablename__ = "github_snapshots"
    __table_args__ = (Index("ix_github_snapshots_user_created", "user_id", desc("created_at")),)

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    repo_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_stars: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    top_languages: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict)
    top_repos: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, nullable=False, default=list)
    recent_commits_30d: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_commit_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    captured_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
