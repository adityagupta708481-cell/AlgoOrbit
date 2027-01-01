import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.academics import (
    AptitudeAttemptResponse,
    AptitudeStatsResponse,
    AptitudeSubmitRequest,
    CsTopicResponse,
    CsTopicsOverviewResponse,
    CsTopicUpdateRequest,
)
from app.services.academic_service import AcademicService

router = APIRouter(tags=["academics"])


@router.get(
    "/cs/topics",
    response_model=CsTopicsOverviewResponse,
    status_code=status.HTTP_200_OK,
)
async def get_cs_topics(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CsTopicsOverviewResponse:
    """Return CS fundamentals topics grouped by DBMS, OS, CN, and OOP with completion metrics."""
    return await AcademicService(db).get_cs_topics(current_user.id)


@router.patch(
    "/cs/topics/{topic_id}",
    response_model=CsTopicResponse,
    status_code=status.HTTP_200_OK,
)
async def update_cs_topic(
    topic_id: uuid.UUID,
    payload: CsTopicUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CsTopicResponse:
    """Update mastery status and/or Markdown notes for a CS topic and refresh last_reviewed_at."""
    return await AcademicService(db).update_cs_topic(current_user.id, topic_id, payload)


@router.get(
    "/aptitude/stats",
    response_model=AptitudeStatsResponse,
    status_code=status.HTTP_200_OK,
)
async def get_aptitude_stats(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> AptitudeStatsResponse:
    """Return category aggregates and historical accuracy trend across aptitude attempts."""
    return await AcademicService(db).get_aptitude_stats(current_user.id)


@router.post(
    "/aptitude/submit",
    response_model=AptitudeAttemptResponse,
    status_code=status.HTTP_201_CREATED,
)
async def submit_aptitude(
    payload: AptitudeSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> AptitudeAttemptResponse:
    """Validate and persist a new append-only aptitude practice attempt."""
    return await AcademicService(db).submit_aptitude(current_user.id, payload)
