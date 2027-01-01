from arq import ArqRedis, create_pool
from arq.connections import RedisSettings
from redis.asyncio import Redis

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger("app.redis")

_redis_client: Redis | None = None
_arq_pool: ArqRedis | None = None


def get_arq_redis_settings() -> RedisSettings:
    """Parse REDIS_URL into ARQ RedisSettings."""
    return RedisSettings.from_dsn(settings.REDIS_URL)


async def init_redis() -> Redis:
    """Initialize the shared async Redis client."""
    global _redis_client
    if _redis_client is None:
        _redis_client = Redis.from_url(
            settings.REDIS_URL,
            encoding="utf-8",
            decode_responses=True,
        )
    return _redis_client


async def close_redis() -> None:
    """Close the shared async Redis client."""
    global _redis_client
    if _redis_client is not None:
        await _redis_client.aclose()
        _redis_client = None


async def get_redis() -> Redis:
    """FastAPI dependency returning the initialized async Redis client."""
    if _redis_client is None:
        return await init_redis()
    return _redis_client


async def init_arq_pool() -> ArqRedis:
    """Initialize the shared ARQ Redis pool for background job enqueueing."""
    global _arq_pool
    if _arq_pool is None:
        _arq_pool = await create_pool(get_arq_redis_settings())
    return _arq_pool


async def close_arq_pool() -> None:
    """Close the shared ARQ Redis pool."""
    global _arq_pool
    if _arq_pool is not None:
        await _arq_pool.aclose()
        _arq_pool = None


async def get_arq_pool() -> ArqRedis:
    """Return the active ARQ pool, initializing it lazily if needed."""
    if _arq_pool is None:
        return await init_arq_pool()
    return _arq_pool


async def check_redis_health() -> bool:
    """Verify live Redis connectivity via PING."""
    try:
        client = await get_redis()
        pong = await client.ping()
        return bool(pong)
    except Exception as exc:
        logger.error("redis_health_check_failed", error=str(exc))
        return False
