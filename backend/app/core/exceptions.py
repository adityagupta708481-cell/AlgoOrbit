from typing import Any

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.logging import get_logger

logger = get_logger("app.exceptions")

PROBLEM_JSON_MEDIA_TYPE = "application/problem+json"


class AppError(Exception):
    """Base domain exception rendered as RFC 7807 Problem Details JSON."""

    status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR
    error_type: str = "https://api.placement.local/problems/internal-error"
    title: str = "Internal Server Error"

    def __init__(
        self,
        detail: str,
        *,
        status_code: int | None = None,
        error_type: str | None = None,
        title: str | None = None,
        headers: dict[str, str] | None = None,
        extra: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(detail)
        self.detail = detail
        if status_code is not None:
            self.status_code = status_code
        if error_type is not None:
            self.error_type = error_type
        if title is not None:
            self.title = title
        self.headers = headers or {}
        self.extra = extra or {}


class NotFoundError(AppError):
    status_code = status.HTTP_404_NOT_FOUND
    error_type = "https://api.placement.local/problems/not-found"
    title = "Resource Not Found"


class ConflictError(AppError):
    status_code = status.HTTP_409_CONFLICT
    error_type = "https://api.placement.local/problems/conflict"
    title = "Resource Conflict"


class AuthenticationError(AppError):
    status_code = status.HTTP_401_UNAUTHORIZED
    error_type = "https://api.placement.local/problems/unauthenticated"
    title = "Authentication Required"


class AuthorizationError(AppError):
    status_code = status.HTTP_403_FORBIDDEN
    error_type = "https://api.placement.local/problems/forbidden"
    title = "Permission Denied"


class PaymentRequiredError(AppError):
    status_code = status.HTTP_402_PAYMENT_REQUIRED
    error_type = "https://api.placement.local/problems/premium-required"
    title = "Active Recharge Required"


class ValidationDomainError(AppError):
    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT
    error_type = "https://api.placement.local/problems/validation-error"
    title = "Validation Error"


class RateLimitError(AppError):
    status_code = status.HTTP_429_TOO_MANY_REQUESTS
    error_type = "https://api.placement.local/problems/rate-limit-exceeded"
    title = "Too Many Requests"

    def __init__(self, detail: str, retry_after: int | None = None) -> None:
        headers: dict[str, str] = {}
        extra: dict[str, Any] = {}
        if retry_after is not None:
            headers["Retry-After"] = str(retry_after)
            extra["retry_after"] = retry_after
        super().__init__(detail, headers=headers, extra=extra)


class ExternalServiceError(AppError):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    error_type = "https://api.placement.local/problems/external-service-error"
    title = "Upstream Service Unavailable"


def _build_problem_response(
    request: Request,
    *,
    status_code: int,
    error_type: str,
    title: str,
    detail: str,
    headers: dict[str, str] | None = None,
    extra: dict[str, Any] | None = None,
) -> JSONResponse:
    request_id = getattr(request.state, "request_id", None)
    payload: dict[str, Any] = {
        "type": error_type,
        "title": title,
        "status": status_code,
        "detail": detail,
        "instance": str(request.url.path),
    }
    if request_id:
        payload["request_id"] = request_id
    if extra:
        payload.update(extra)

    return JSONResponse(
        status_code=status_code,
        content=payload,
        media_type=PROBLEM_JSON_MEDIA_TYPE,
        headers=headers,
    )


def register_exception_handlers(app: FastAPI) -> None:
    """Attach RFC 7807 Problem Details handlers to the FastAPI application."""

    @app.exception_handler(AppError)
    async def handle_app_error(request: Request, exc: AppError) -> JSONResponse:
        logger.warning(
            "domain_error",
            error_type=exc.error_type,
            status_code=exc.status_code,
            detail=exc.detail,
        )
        return _build_problem_response(
            request,
            status_code=exc.status_code,
            error_type=exc.error_type,
            title=exc.title,
            detail=exc.detail,
            headers=exc.headers,
            extra=exc.extra,
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        request: Request,
        exc: RequestValidationError,
    ) -> JSONResponse:
        errors = [
            {
                "loc": list(err.get("loc", ())),
                "msg": err.get("msg", "Invalid value"),
                "type": err.get("type", "value_error"),
            }
            for err in exc.errors()
        ]
        return _build_problem_response(
            request,
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            error_type="https://api.placement.local/problems/request-validation-error",
            title="Request Validation Failed",
            detail="One or more request parameters failed validation.",
            extra={"errors": errors},
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_exception(
        request: Request,
        exc: StarletteHTTPException,
    ) -> JSONResponse:
        detail = exc.detail if isinstance(exc.detail, str) else "HTTP error occurred."
        return _build_problem_response(
            request,
            status_code=exc.status_code,
            error_type=f"https://api.placement.local/problems/http-{exc.status_code}",
            title=f"HTTP {exc.status_code}",
            detail=detail,
            headers=dict(exc.headers) if exc.headers else None,
        )

    @app.exception_handler(Exception)
    async def handle_unhandled_exception(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("unhandled_exception", error=str(exc))
        return _build_problem_response(
            request,
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            error_type="https://api.placement.local/problems/internal-error",
            title="Internal Server Error",
            detail="An unexpected internal error occurred.",
        )
