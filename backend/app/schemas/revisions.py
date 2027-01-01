import uuid
from datetime import date

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.revision import RevisionPerformance, RevisionSource


class RevisionItemResponse(BaseModel):
    """Serialized SM-2 spaced repetition item."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    topic_name: str
    category: str
    source: RevisionSource
    repetitions: int
    interval_days: int
    ease_factor: float
    next_revision_date: date
    last_performance: RevisionPerformance | None
    is_overdue: bool = False


class RevisionCreateRequest(BaseModel):
    """Add a custom topic to the user's SM-2 revision queue."""

    topic_name: str = Field(..., min_length=2, max_length=200)
    category: str = Field(..., min_length=2, max_length=100)

    @field_validator("topic_name", "category")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            msg = "Value must be at least 2 characters."
            raise ValueError(msg)
        return cleaned


class RevisionLogRequest(BaseModel):
    """Record user recall performance for a due revision item."""

    performance: RevisionPerformance


class RevisionForecastDay(BaseModel):
    """Upcoming review count and topic preview for a future calendar date."""

    date: date
    count: int
    topics: list[str]


class RevisionDueResponse(BaseModel):
    """Active SM-2 review deck: due today, overdue count, and 7-day forecast."""

    due_today: list[RevisionItemResponse]
    overdue_count: int
    total_due: int
    upcoming_7d: list[RevisionForecastDay]
