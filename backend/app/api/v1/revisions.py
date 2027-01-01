import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.revisions import (
    RevisionCreateRequest,
    RevisionDueResponse,
    RevisionItemResponse,
    RevisionLogRequest,
)
from app.services.revision_service import RevisionService

router = APIRouter(prefix="/revisions", tags=["revisions"])


@router.get(
    "/due",
    response_model=RevisionDueResponse,
    status_code=status.HTTP_200_OK,
)
async def get_due_revisions(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> RevisionDueResponse:
    """Return topics due today, overdue count, and 7-day upcoming review forecast."""
    return await RevisionService(db).get_due_revisions(current_user.id)


@router.post(
    "",
    response_model=RevisionItemResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_revision(
    payload: RevisionCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> RevisionItemResponse:
    """Manually add a custom topic to the SM-2 spaced repetition queue."""
    return await RevisionService(db).create_custom_revision(current_user.id, payload)


@router.post(
    "/{item_id}/log",
    response_model=RevisionItemResponse,
    status_code=status.HTTP_200_OK,
)
async def log_revision(
    item_id: uuid.UUID,
    payload: RevisionLogRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> RevisionItemResponse:
    """Log recall performance (forgot|hard|good|easy) and compute the next SM-2 interval."""
    return await RevisionService(db).log_revision(current_user.id, item_id, payload)
