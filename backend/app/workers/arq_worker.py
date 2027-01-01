import uuid
from typing import Any, ClassVar

from app.core.config import settings
from app.core.database import async_session_factory, engine
from app.core.logging import configure_logging, get_logger
from app.core.redis import close_redis, get_arq_redis_settings, init_redis
from app.repositories.user_repo import UserRepository
from app.services.ai.evaluation_service import AiEvaluationService
from app.services.sync_service import SyncService

logger = get_logger("app.workers.arq")


async def on_startup(ctx: dict[str, Any]) -> None:
    """Initialize logging and shared async Redis pool on ARQ worker boot."""
    configure_logging(log_level=settings.LOG_LEVEL, json_logs=settings.is_production)
    ctx["redis"] = await init_redis()
    logger.info("arq_worker_started")


async def on_shutdown(ctx: dict[str, Any]) -> None:
    """Gracefully close Redis and SQLAlchemy engine pools on ARQ worker shutdown."""
    await close_redis()
    await engine.dispose()
    logger.info("arq_worker_stopped")


async def sync_user_platforms(ctx: dict[str, Any], user_id_str: str) -> dict[str, str]:
    """Background ARQ task that scrapes all connected platforms for a user."""
    user_id = uuid.UUID(user_id_str)
    redis = ctx["redis"]
    async with async_session_factory() as session:
        service = SyncService(session)
        return await service.execute_user_sync(user_id, redis)


async def run_ai_evaluation(ctx: dict[str, Any], user_id_str: str) -> dict[str, Any]:
    """Background ARQ task that computes and persists a fresh AI readiness report."""
    user_id = uuid.UUID(user_id_str)
    async with async_session_factory() as session:
        user = await UserRepository(session).get_by_id(user_id)
        if user is None:
            logger.warning("ai_eval_user_not_found", user_id=user_id_str)
            return {"status": "user_not_found"}
        result = await AiEvaluationService(session).evaluate_user(user)
        return {
            "status": "ok",
            "evaluation_id": str(result.id),
            "overall_score": result.overall_score,
            "inference_mode": result.inference_mode.value,
        }


class WorkerSettings:
    """ARQ worker configuration for asynchronous scraping and AI jobs."""

    functions: ClassVar[list[Any]] = [sync_user_platforms, run_ai_evaluation]
    redis_settings = get_arq_redis_settings()
    on_startup = on_startup
    on_shutdown = on_shutdown
    max_jobs = 4
    poll_delay = 5.0
    job_timeout = 120
