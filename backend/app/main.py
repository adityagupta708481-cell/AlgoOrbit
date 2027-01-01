import asyncio
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager, suppress
from typing import Any

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.api.deps import limiter
from app.api.v1.router import api_v1_router
from app.core.config import settings
from app.core.database import check_database_health, engine
from app.core.exceptions import PROBLEM_JSON_MEDIA_TYPE, register_exception_handlers
from app.core.logging import RequestIDMiddleware, configure_logging, get_logger
from app.core.redis import (
    check_redis_health,
    close_arq_pool,
    close_redis,
    init_arq_pool,
    init_redis,
)
from app.services.billing_service import close_billing_http_client

logger = get_logger("app.main")


class SecurityHeadersMiddleware:
    """Pure ASGI middleware injecting baseline HTTP security headers."""

    _SECURITY_HEADERS: tuple[tuple[bytes, bytes], ...] = (
        (b"x-content-type-options", b"nosniff"),
        (b"x-frame-options", b"DENY"),
        (b"referrer-policy", b"strict-origin-when-cross-origin"),
        (b"permissions-policy", b"camera=(), microphone=(), geolocation=()"),
    )

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_with_security_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                headers.extend(self._SECURITY_HEADERS)
                if settings.is_production:
                    headers.append(
                        (
                            b"strict-transport-security",
                            b"max-age=31536000; includeSubDomains",
                        )
                    )
                message["headers"] = headers
            await send(message)

        await self.app(scope, receive, send_with_security_headers)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
    """Manage startup and graceful shutdown of shared infrastructure pools."""
    configure_logging(log_level=settings.LOG_LEVEL, json_logs=settings.is_production)
    logger.info("application_starting", env=settings.ENV)

    await init_redis()
    try:
        await init_arq_pool()
    except Exception as exc:
        logger.warning("arq_pool_init_deferred", error=str(exc))

    embedded_worker: Any = None
    embedded_worker_task: asyncio.Task[Any] | None = None
    if settings.EMBEDDED_ARQ_WORKER:
        try:
            from arq.worker import create_worker

            from app.workers.arq_worker import WorkerSettings

            embedded_worker = create_worker(WorkerSettings, handle_signals=False)
            embedded_worker_task = asyncio.create_task(embedded_worker.async_run())
            logger.info("embedded_arq_worker_started")
        except Exception as exc:
            logger.warning("embedded_arq_worker_start_failed", error=str(exc))

    yield

    logger.info("application_shutting_down")
    if embedded_worker_task is not None:
        embedded_worker_task.cancel()
        with suppress(asyncio.CancelledError):
            await embedded_worker_task
    if embedded_worker is not None:
        with suppress(Exception):
            await embedded_worker.close()

    await close_billing_http_client()
    await close_arq_pool()
    await close_redis()
    await engine.dispose()


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    app = FastAPI(
        title="Place-U — College Placement Preparation & AI Readiness API",
        version="2.3.0",
        lifespan=lifespan,
        docs_url=None if settings.is_production else "/docs",
        redoc_url=None if settings.is_production else "/redoc",
        openapi_url=None if settings.is_production else "/openapi.json",
    )

    app.state.limiter = limiter

    # Strict CORS allowlist
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
    )
    app.add_middleware(SlowAPIMiddleware)
    app.add_middleware(SecurityHeadersMiddleware)
    app.add_middleware(RequestIDMiddleware)

    register_exception_handlers(app)

    @app.exception_handler(RateLimitExceeded)
    async def handle_rate_limit(request: Request, exc: RateLimitExceeded) -> JSONResponse:
        request_id = getattr(request.state, "request_id", None)
        payload: dict[str, object] = {
            "type": "https://api.placement.local/problems/rate-limit-exceeded",
            "title": "Too Many Requests",
            "status": status.HTTP_429_TOO_MANY_REQUESTS,
            "detail": f"Rate limit exceeded: {exc.detail}",
            "instance": str(request.url.path),
        }
        if request_id:
            payload["request_id"] = request_id
        return JSONResponse(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            content=payload,
            media_type=PROBLEM_JSON_MEDIA_TYPE,
        )

    app.include_router(api_v1_router)

    @app.get("/api/v1/health", tags=["health"])
    async def health_check() -> JSONResponse:
        """Verify live PostgreSQL and Redis connectivity."""
        db_ok = await check_database_health()
        redis_ok = await check_redis_health()
        healthy = db_ok and redis_ok

        payload = {
            "status": "ok" if healthy else "degraded",
            "environment": settings.ENV,
            "checks": {
                "postgres": "ok" if db_ok else "error",
                "redis": "ok" if redis_ok else "error",
            },
        }
        return JSONResponse(
            status_code=status.HTTP_200_OK if healthy else status.HTTP_503_SERVICE_UNAVAILABLE,
            content=payload,
        )

    return app


app = create_app()
