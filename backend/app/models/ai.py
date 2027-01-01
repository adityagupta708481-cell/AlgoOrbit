import enum
import uuid
from typing import Any

from pgvector.sqlalchemy import Vector
from sqlalchemy import Enum, Float, ForeignKey, Index, String, Text, desc
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class InferenceMode(enum.StrEnum):
    HYBRID_LLM = "hybrid_llm"
    LOCAL_ONNX = "local_onnx"
    HEURISTIC_FALLBACK = "heuristic_fallback"


class CompanyBenchmark(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Target company job description benchmark with precomputed 384-dim pgvector embedding."""

    __tablename__ = "company_benchmarks"

    slug: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    tier: Mapped[str] = mapped_column(String(50), nullable=False)
    jd_text: Mapped[str] = mapped_column(Text, nullable=False)
    focus_topics: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    min_readiness: Mapped[float] = mapped_column(Float, nullable=False, default=60.0)
    embedding: Mapped[list[float] | None] = mapped_column(Vector(384), nullable=True)


class AiEvaluation(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Persisted AI placement readiness evaluation and 7-day action plan."""

    __tablename__ = "ai_evaluations"
    __table_args__ = (Index("ix_ai_evaluations_user_created", "user_id", desc("created_at")),)

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    overall_score: Mapped[float] = mapped_column(Float, nullable=False)
    component_scores: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict)
    tier_classification: Mapped[str] = mapped_column(String(64), nullable=False)
    tier_probabilities: Mapped[dict[str, float]] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
    )
    company_match_scores: Mapped[dict[str, Any]] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
    )
    weak_areas: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, nullable=False, default=list)
    action_plan_json: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB,
        nullable=False,
        default=list,
    )
    inference_mode: Mapped[InferenceMode] = mapped_column(
        Enum(
            InferenceMode,
            name="inference_mode_enum",
            values_callable=lambda e: [m.value for m in e],
        ),
        nullable=False,
    )
    model_version: Mapped[str] = mapped_column(String(100), nullable=False)


class InterviewAttempt(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Mock interview answer and rubric-graded evaluation record."""

    __tablename__ = "interview_attempts"
    __table_args__ = (Index("ix_interview_attempts_user_created", "user_id", desc("created_at")),)

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    question_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    question_text: Mapped[str] = mapped_column(Text, nullable=False)
    user_answer: Mapped[str] = mapped_column(Text, nullable=False)
    relevance_score: Mapped[float] = mapped_column(Float, nullable=False)
    missing_concepts: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    feedback_summary: Mapped[str] = mapped_column(Text, nullable=False)
    inference_mode: Mapped[InferenceMode] = mapped_column(
        Enum(
            InferenceMode,
            name="inference_mode_enum",
            values_callable=lambda e: [m.value for m in e],
            create_type=False,
        ),
        nullable=False,
    )
