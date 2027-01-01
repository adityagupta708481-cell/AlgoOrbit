from fastapi import APIRouter

from app.api.v1.academics import router as academics_router
from app.api.v1.ai import router as ai_router
from app.api.v1.auth import router as auth_router
from app.api.v1.billing import router as billing_router
from app.api.v1.platforms import router as platforms_router
from app.api.v1.revisions import router as revisions_router

api_v1_router = APIRouter(prefix="/api/v1")
api_v1_router.include_router(auth_router)
api_v1_router.include_router(billing_router)
api_v1_router.include_router(platforms_router)
api_v1_router.include_router(ai_router)
api_v1_router.include_router(academics_router)
api_v1_router.include_router(revisions_router)
