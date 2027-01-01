import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from app.models.ai import InferenceMode


class ActionPlanTask(BaseModel):
    """Single checkable daily study task inside the 7-day action plan."""

    task_id: str
    day: int = Field(..., ge=1, le=7)
    topic: str
    title: str
    estimated_minutes: int = Field(..., ge=5, le=240)
    resource_type: str
    completed: bool = False


class WeakAreaItem(BaseModel):
    """Prioritized weak topic detected from proficiency and recency decay."""

    topic: str
    proficiency: float
    weight: float
    days_since_last_solve: int
    priority_score: float
    severity: str


class ComponentScores(BaseModel):
    """Breakdown of the 5 weighted readiness pillars."""

    dsa: float
    semantic: float
    cs: float
    aptitude: float
    interview: float


class CompanyMatchItem(BaseModel):
    """Semantic and topic gap breakdown against a single company benchmark."""

    slug: str
    name: str
    tier: str
    min_readiness: float
    match_score: float
    matched_strengths: list[str]
    missing_gaps: list[str]
    focus_topics: list[str]


class AiEvaluationResponse(BaseModel):
    """Serialized AI placement readiness report."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    overall_score: float
    component_scores: ComponentScores
    tier_classification: str
    tier_probabilities: dict[str, float]
    company_match_scores: dict[str, float]
    weak_areas: list[WeakAreaItem]
    action_plan: list[ActionPlanTask]
    inference_mode: InferenceMode
    model_version: str
    created_at: datetime


class AiHistoryPoint(BaseModel):
    """Historical readiness trend point."""

    id: uuid.UUID
    overall_score: float
    tier_classification: str
    inference_mode: InferenceMode
    created_at: datetime


class ActionPlanTaskToggleRequest(BaseModel):
    """Toggle completion status of a 7-day action plan checklist item."""

    completed: bool


class CompanyBenchmarkResponse(BaseModel):
    """Public company benchmark listing item."""

    model_config = ConfigDict(from_attributes=True)

    slug: str
    name: str
    tier: str
    focus_topics: list[str]
    min_readiness: float


class CompanyMatchRequest(BaseModel):
    """Optional filter to evaluate semantic match against a specific company slug or all."""

    company_slug: str | None = None


class CompanyMatchResponse(BaseModel):
    """Semantic company match results ranked by similarity."""

    inference_mode: InferenceMode
    matches: list[CompanyMatchItem]


class InterviewQuestionItem(BaseModel):
    """Curated technical interview question returned to the mock interview studio."""

    id: str
    category: str
    difficulty: str
    question: str
    rubric_keywords: list[str]


class InterviewEvalRequest(BaseModel):
    """User submission for rubric-graded mock interview evaluation."""

    question_id: str | None = Field(default=None, max_length=100)
    question_text: str | None = Field(default=None, min_length=10, max_length=2000)
    user_answer: str = Field(..., min_length=10, max_length=8000)


class InterviewEvalResponse(BaseModel):
    """Rubric-graded interview attempt result."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    question_id: str | None
    question_text: str
    user_answer: str
    relevance_score: float
    matched_concepts: list[str] = Field(default_factory=list)
    missing_concepts: list[str]
    feedback_summary: str
    sample_answer: str | None = None
    inference_mode: InferenceMode
    created_at: datetime


class EvaluateTriggerRequest(BaseModel):
    """Optional parameters for triggering a fresh AI evaluation."""

    target_company_slug: str | None = None
    extra_context: dict[str, Any] | None = None
