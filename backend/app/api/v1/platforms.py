from arq import ArqRedis
from fastapi import APIRouter, Depends, Query, status
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.redis import get_arq_pool, get_redis
from app.models.user import User
from app.schemas.platforms import (
    CodeChefDetailResponse,
    CodeforcesDetailResponse,
    ConnectPlatformsRequest,
    GitHubDetailResponse,
    HackerRankDetailResponse,
    LeetCodeDetailResponse,
    PlatformConnectionResponse,
    PlatformSummaryResponse,
    SyncStatusResponse,
    SyncTriggerResponse,
)
from app.services.sync_service import SyncService

router = APIRouter(prefix="/platforms", tags=["platforms"])


@router.post(
    "/connect",
    response_model=list[PlatformConnectionResponse],
    status_code=status.HTTP_200_OK,
)
async def connect_platforms(
    payload: ConnectPlatformsRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[PlatformConnectionResponse]:
    """Connect or update handles for any subset of the 5 coding platforms."""
    return await SyncService(db).connect_platforms(current_user.id, payload)


@router.get(
    "/status",
    response_model=SyncStatusResponse,
    status_code=status.HTTP_200_OK,
)
async def get_sync_status(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
) -> SyncStatusResponse:
    """Return active sync statuses and cooldown remaining across connected platforms."""
    return await SyncService(db).get_status(current_user.id, redis)


@router.post(
    "/sync-all",
    response_model=SyncTriggerResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def trigger_sync_all(
    force: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
    arq_pool: ArqRedis = Depends(get_arq_pool),
) -> SyncTriggerResponse:
    """Enqueue an asynchronous ARQ sync job for all connected platforms."""
    return await SyncService(db).trigger_sync_all(
        current_user,
        redis,
        arq_pool,
        force=force,
    )


@router.get(
    "/summary",
    response_model=PlatformSummaryResponse,
    status_code=status.HTTP_200_OK,
)
async def get_platforms_summary(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> PlatformSummaryResponse:
    """Return latest merged DSA metrics, GitHub snapshot, and 90-day progress trend."""
    return await SyncService(db).get_summary(current_user.id)


@router.get(
    "/leetcode",
    response_model=LeetCodeDetailResponse,
    status_code=status.HTTP_200_OK,
)
async def get_leetcode_detail(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> LeetCodeDetailResponse:
    """Return detailed LeetCode analytics for the authenticated user."""
    return await SyncService(db).get_leetcode_detail(current_user.id)


@router.get(
    "/codeforces",
    response_model=CodeforcesDetailResponse,
    status_code=status.HTTP_200_OK,
)
async def get_codeforces_detail(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CodeforcesDetailResponse:
    """Return detailed Codeforces analytics for the authenticated user."""
    return await SyncService(db).get_codeforces_detail(current_user.id)


@router.get(
    "/codechef",
    response_model=CodeChefDetailResponse,
    status_code=status.HTTP_200_OK,
)
async def get_codechef_detail(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CodeChefDetailResponse:
    """Return detailed CodeChef analytics for the authenticated user."""
    return await SyncService(db).get_codechef_detail(current_user.id)


@router.get(
    "/hackerrank",
    response_model=HackerRankDetailResponse,
    status_code=status.HTTP_200_OK,
)
async def get_hackerrank_detail(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> HackerRankDetailResponse:
    """Return detailed HackerRank badges, certificates, and track scores."""
    return await SyncService(db).get_hackerrank_detail(current_user.id)


@router.get(
    "/github",
    response_model=GitHubDetailResponse,
    status_code=status.HTTP_200_OK,
)
async def get_github_detail(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> GitHubDetailResponse:
    """Return detailed GitHub repositories, languages, and 30-day commits."""
    return await SyncService(db).get_github_detail(current_user.id)
