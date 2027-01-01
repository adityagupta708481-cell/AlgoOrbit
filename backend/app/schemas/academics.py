import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.academics import AptitudeCategory, CsSubject, CsTopicStatus


class CsTopicResponse(BaseModel):
    """Single CS fundamentals syllabus topic."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    subject: CsSubject
    topic_name: str
    status: CsTopicStatus
    notes: str | None
    last_reviewed_at: datetime | None
    updated_at: datetime


class CsSubjectGroupResponse(BaseModel):
    """Topics and mastery metrics grouped under one CS subject."""

    subject: CsSubject
    total_topics: int
    completed_topics: int
    mastered_topics: int
    completion_percentage: float
    topics: list[CsTopicResponse]


class CsTopicsOverviewResponse(BaseModel):
    """Full CS fundamentals overview grouped by DBMS, OS, CN, and OOP."""

    overall_completion_percentage: float
    subjects: list[CsSubjectGroupResponse]


class CsTopicUpdateRequest(BaseModel):
    """Update study status and/or Markdown notes for a CS topic."""

    status: CsTopicStatus | None = None
    notes: str | None = Field(default=None, max_length=10000)

    @model_validator(mode="after")
    def require_at_least_one_field(self) -> "CsTopicUpdateRequest":
        if self.status is None and self.notes is None:
            msg = "Provide at least status or notes to update."
            raise ValueError(msg)
        return self


class AptitudeSubmitRequest(BaseModel):
    """Log an aptitude practice session."""

    category: AptitudeCategory
    attempted: int = Field(..., ge=1, le=500)
    correct: int = Field(..., ge=0, le=500)
    avg_time_seconds: float = Field(..., gt=0.0, le=3600.0)

    @model_validator(mode="after")
    def validate_correct_lte_attempted(self) -> "AptitudeSubmitRequest":
        if self.correct > self.attempted:
            msg = "correct cannot exceed attempted."
            raise ValueError(msg)
        return self


class AptitudeAttemptResponse(BaseModel):
    """Serialized append-only aptitude attempt."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    category: AptitudeCategory
    attempted: int
    correct: int
    accuracy: float
    avg_time_seconds: float
    recorded_at: datetime


class AptitudeCategoryAggregate(BaseModel):
    """Per-category accuracy and speed aggregates."""

    category: AptitudeCategory
    sessions_count: int
    total_attempted: int
    total_correct: int
    average_accuracy: float
    average_time_seconds: float


class AptitudeStatsResponse(BaseModel):
    """Category aggregates and chronological accuracy history."""

    overall_accuracy: float
    total_sessions: int
    categories: list[AptitudeCategoryAggregate]
    history: list[AptitudeAttemptResponse]
