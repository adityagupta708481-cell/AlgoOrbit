from typing import Any

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_client_ip, get_current_user, limiter
from app.core.database import get_db
from app.core.redis import get_redis
from app.core.security import REFRESH_COOKIE_NAME, clear_refresh_cookie, set_refresh_cookie
from app.models.user import User
from app.schemas.auth import (
    AuthTokenResponse,
    ForgotPasswordRequest,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    ResetPasswordRequest,
    UserProfileUpdateRequest,
    UserResponse,
)
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


def _client_metadata(request: Request) -> tuple[str | None, str | None]:
    user_agent = request.headers.get("user-agent")
    ip_address = get_client_ip(request)
    return user_agent, ip_address


@router.post(
    "/register",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_201_CREATED,
)
@limiter.limit("5/minute")
async def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> AuthTokenResponse:
    """Register a new student account, seed CS topics, and issue initial tokens."""
    user_agent, ip_address = _client_metadata(request)
    result = await AuthService(db).register(
        payload,
        user_agent=user_agent,
        ip_address=ip_address,
    )
    set_refresh_cookie(response, result.raw_refresh_token)
    return result.response


@router.post(
    "/login",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_200_OK,
)
@limiter.limit("5/minute")
async def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> AuthTokenResponse:
    """Authenticate with email and password (rate-limited to 5 attempts/minute per IP)."""
    user_agent, ip_address = _client_metadata(request)
    result = await AuthService(db).login(
        payload,
        user_agent=user_agent,
        ip_address=ip_address,
    )
    set_refresh_cookie(response, result.raw_refresh_token)
    return result.response


@router.post(
    "/forgot-password",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
)
@limiter.limit("3/minute")
async def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    redis: Any = Depends(get_redis),
) -> MessageResponse:
    """Send a single-use password reset link if an account exists (non-enumerating)."""
    await AuthService(db).request_password_reset(payload.email, redis)
    return MessageResponse(
        message="If an account exists for that email, a password reset link has been sent."
    )


@router.post(
    "/reset-password",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
)
@limiter.limit("5/minute")
async def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
    redis: Any = Depends(get_redis),
) -> MessageResponse:
    """Reset password using a single-use token and revoke all existing sessions."""
    await AuthService(db).reset_password(payload.token, payload.new_password, redis)
    clear_refresh_cookie(response)
    return MessageResponse(message="Password updated successfully. Please sign in again.")


@router.post(
    "/refresh",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_200_OK,
)
@limiter.limit("20/minute")
async def refresh_token(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> AuthTokenResponse:
    """Rotate the HttpOnly refresh cookie and issue a fresh short-lived access token."""
    raw_token = request.cookies.get(REFRESH_COOKIE_NAME)
    user_agent, ip_address = _client_metadata(request)
    try:
        result = await AuthService(db).refresh(
            raw_token,
            user_agent=user_agent,
            ip_address=ip_address,
        )
    except Exception:
        clear_refresh_cookie(response)
        raise
    set_refresh_cookie(response, result.raw_refresh_token)
    return result.response

@router.post(
    "/logout",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
)
async def logout(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> MessageResponse:
    """Revoke the active refresh token and clear the HttpOnly refresh cookie."""
    raw_token = request.cookies.get(REFRESH_COOKIE_NAME)
    await AuthService(db).logout(raw_token)
    clear_refresh_cookie(response)
    return MessageResponse(message="Logged out successfully.")


@router.get(
    "/me",
    response_model=UserResponse,
    status_code=status.HTTP_200_OK,
)
async def get_me(
    current_user: User = Depends(get_current_user),
) -> UserResponse:
    """Return the authenticated student's profile."""
    return UserResponse.model_validate(current_user)


@router.patch(
    "/me",
    response_model=UserResponse,
    status_code=status.HTTP_200_OK,
)
async def update_me(
    payload: UserProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserResponse:
    """Update the authenticated student's academic and onboarding profile."""
    return await AuthService(db).update_profile(current_user, payload)
