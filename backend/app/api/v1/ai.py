import uuid

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, limiter, require_active_premium
from app.core.database import get_db
from app.models.user import User
from app.schemas.ai import (
    ActionPlanTaskToggleRequest,
    AiEvaluationResponse,
    AiHistoryPoint,
    CompanyBenchmarkResponse,
    CompanyMatchRequest,
    CompanyMatchResponse,
    EvaluateTriggerRequest,
    InterviewEvalRequest,
    InterviewEvalResponse,
    InterviewQuestionItem,
)
from app.services.ai.evaluation_service import AiEvaluationService

router = APIRouter(prefix="/ai", tags=["ai"])


@router.post(
    "/evaluate",
    response_model=AiEvaluationResponse,
    status_code=status.HTTP_201_CREATED,
)
@limiter.limit("10/minute")
async def evaluate_readiness(
    request: Request,
    payload: EvaluateTriggerRequest | None = None,
    current_user: User = Depends(require_active_premium),
    db: AsyncSession = Depends(get_db),
) -> AiEvaluationResponse:
    """Compute and persist a fresh AI placement readiness evaluation (requires active recharge)."""
    target_slug = payload.target_company_slug if payload else None
    return await AiEvaluationService(db).evaluate_user(
        current_user,
        target_company_slug=target_slug,
    )


@router.get(
    "/latest-report",
    response_model=AiEvaluationResponse,
    status_code=status.HTTP_200_OK,
)
async def get_latest_report(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> AiEvaluationResponse:
    """Return the user's most recent persisted AI readiness report."""
    return await AiEvaluationService(db).get_latest_report(current_user.id)


@router.get(
    "/history",
    response_model=list[AiHistoryPoint],
    status_code=status.HTTP_200_OK,
)
async def get_evaluation_history(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[AiHistoryPoint]:
    """Return historical AI readiness scores for trendline visualization."""
    return await AiEvaluationService(db).get_history(current_user.id)


@router.patch(
    "/action-plan/{eval_id}/tasks/{task_id}",
    response_model=AiEvaluationResponse,
    status_code=status.HTTP_200_OK,
)
async def toggle_action_plan_task(
    eval_id: uuid.UUID,
    task_id: str,
    payload: ActionPlanTaskToggleRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> AiEvaluationResponse:
    """Toggle completion status on a 7-day action plan task."""
    return await AiEvaluationService(db).toggle_action_plan_task(
        user_id=current_user.id,
        eval_id=eval_id,
        task_id=task_id,
        completed=payload.completed,
    )


@router.get(
    "/companies",
    response_model=list[CompanyBenchmarkResponse],
    status_code=status.HTTP_200_OK,
)
async def list_companies(
    _current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[CompanyBenchmarkResponse]:
    """List all seeded target company benchmarks."""
    return await AiEvaluationService(db).list_companies()


@router.post(
    "/company-match",
    response_model=CompanyMatchResponse,
    status_code=status.HTTP_200_OK,
)
@limiter.limit("10/minute")
async def match_companies(
    request: Request,
    payload: CompanyMatchRequest | None = None,
    current_user: User = Depends(require_active_premium),
    db: AsyncSession = Depends(get_db),
) -> CompanyMatchResponse:
    """Rank target companies via pgvector cosine similarity (requires active recharge)."""
    slug = payload.company_slug if payload else None
    return await AiEvaluationService(db).match_companies(current_user, company_slug=slug)


@router.get(
    "/interview-questions",
    response_model=list[InterviewQuestionItem],
    status_code=status.HTTP_200_OK,
)
async def get_interview_questions(
    category: str | None = Query(default=None),
    _current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[InterviewQuestionItem]:
    """List curated mock interview questions optionally filtered by category."""
    return AiEvaluationService(db).list_interview_questions(category=category)


@router.post(
    "/interview-eval",
    response_model=InterviewEvalResponse,
    status_code=status.HTTP_201_CREATED,
)
@limiter.limit("10/minute")
async def evaluate_interview(
    request: Request,
    payload: InterviewEvalRequest,
    current_user: User = Depends(require_active_premium),
    db: AsyncSession = Depends(get_db),
) -> InterviewEvalResponse:
    """Grade a mock interview answer via the 3-tier AI rubric (requires active recharge)."""
    return await AiEvaluationService(db).evaluate_interview(current_user, payload)
