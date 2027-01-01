import json
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime
from functools import lru_cache
from pathlib import Path
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import AuthenticationError, ConflictError, ValidationDomainError
from app.core.logging import get_logger
from app.core.security import (
    create_access_token,
    generate_password_reset_token,
    generate_refresh_token,
    hash_password_async,
    hash_password_reset_token,
    hash_refresh_token,
    verify_dummy_password_async,
    verify_password_async,
)
from app.models.user import User
from app.repositories.user_repo import UserRepository
from app.schemas.auth import (
    AuthTokenResponse,
    LoginRequest,
    RegisterRequest,
    UserProfileUpdateRequest,
    UserResponse,
)
from app.services.email_service import send_password_reset_email

logger = get_logger("app.services.auth")

_CS_SEED_PATH = Path(__file__).resolve().parent.parent / "data" / "cs_topics_seed.json"
_PWD_RESET_PREFIX = "pwd_reset:"  # noqa: S105


@lru_cache(maxsize=1)
def _load_cs_topics_seed() -> list[dict[str, str]]:
    """Load the static CS fundamentals seed syllabus once from disk."""
    with _CS_SEED_PATH.open("r", encoding="utf-8") as fh:
        data: list[dict[str, str]] = json.load(fh)
    return data


@dataclass(slots=True)
class AuthSessionResult:
    """Bundled auth response payload plus raw refresh token for HttpOnly cookie attachment."""

    response: AuthTokenResponse
    raw_refresh_token: str


class AuthService:
    """Business logic for registration, login, password reset, refresh tokens, and onboarding."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = UserRepository(session)

    async def register(
        self,
        payload: RegisterRequest,
        *,
        user_agent: str | None = None,
        ip_address: str | None = None,
    ) -> AuthSessionResult:
        existing = await self.repo.get_by_email(payload.email)
        if existing is not None:
            raise ConflictError("An account with this email already exists.")

        password_hash = await hash_password_async(payload.password)
        user = await self.repo.create_user(
            email=payload.email,
            password_hash=password_hash,
            full_name=payload.full_name,
        )
        await self.repo.seed_cs_topics_idempotent(user.id, _load_cs_topics_seed())

        result = await self._issue_session(
            user,
            user_agent=user_agent,
            ip_address=ip_address,
        )
        await self.session.commit()
        logger.info("user_registered", user_id=str(user.id))
        return result

    async def login(
        self,
        payload: LoginRequest,
        *,
        user_agent: str | None = None,
        ip_address: str | None = None,
    ) -> AuthSessionResult:
        user = await self.repo.get_by_email(payload.email)
        if user is None:
            await verify_dummy_password_async(payload.password)
            raise AuthenticationError("Invalid email or password.")

        if not await verify_password_async(payload.password, user.password_hash):
            raise AuthenticationError("Invalid email or password.")

        if not user.is_active:
            raise AuthenticationError("This account is inactive.")

        result = await self._issue_session(
            user,
            user_agent=user_agent,
            ip_address=ip_address,
        )
        await self.session.commit()
        logger.info("user_logged_in", user_id=str(user.id))
        return result

    async def request_password_reset(self, email: str, redis: Any) -> None:
        """Issue a single-use Redis-backed reset token and send email if account exists."""
        user = await self.repo.get_by_email(email)
        if user is None or not user.is_active:
            return

        raw_token, token_hash = generate_password_reset_token()
        ttl_seconds = settings.PASSWORD_RESET_EXPIRE_MINUTES * 60
        await redis.set(f"{_PWD_RESET_PREFIX}{token_hash}", str(user.id), ex=ttl_seconds)

        frontend_origin = (
            settings.allowed_origins_list[0].rstrip("/")
            if settings.allowed_origins_list
            else "http://localhost:3000"
        )
        reset_url = f"{frontend_origin}/reset-password?token={raw_token}"
        await send_password_reset_email(
            to_email=user.email,
            full_name=user.full_name,
            reset_url=reset_url,
        )
        logger.info("password_reset_requested", user_id=str(user.id))

    async def reset_password(self, raw_token: str, new_password: str, redis: Any) -> None:
        """Consume a single-use reset token, update Argon2id hash, and revoke active sessions."""
        token_hash = hash_password_reset_token(raw_token.strip())
        redis_key = f"{_PWD_RESET_PREFIX}{token_hash}"

        # Atomically read and delete reset token to prevent concurrent double-use (TOCTOU).
        if hasattr(redis, "getdel"):
            raw_user_id = await redis.getdel(redis_key)
        else:
            raw_user_id = await redis.get(redis_key)
            if raw_user_id:
                await redis.delete(redis_key)
        if not raw_user_id:
            raise ValidationDomainError("Password reset link is invalid or has expired.")
        user_id_str = (
            raw_user_id.decode("utf-8") if isinstance(raw_user_id, bytes) else str(raw_user_id)
        )
        try:
            user_id = uuid.UUID(user_id_str)
        except ValueError as exc:
            raise ValidationDomainError("Password reset link is invalid.") from exc

        user = await self.repo.get_by_id(user_id)
        if user is None or not user.is_active:
            raise ValidationDomainError("Account is unavailable.")

        new_hash = await hash_password_async(new_password)
        await self.repo.update_user(user, {"password_hash": new_hash})
        await self.repo.revoke_all_user_refresh_tokens(user.id)
        await self.session.commit()
        logger.info("password_reset_completed", user_id=str(user.id))

    async def refresh(
        self,
        raw_refresh_token: str | None,
        *,
        user_agent: str | None = None,
        ip_address: str | None = None,
    ) -> AuthSessionResult:
        if not raw_refresh_token:
            raise AuthenticationError("Refresh token is missing.")

        token_hash = hash_refresh_token(raw_refresh_token)
        stored_token = await self.repo.get_refresh_token_by_hash(token_hash, for_update=True)
        if stored_token is None:
            raise AuthenticationError("Invalid refresh token.")

        if stored_token.revoked_at is not None:
            revoked_count = await self.repo.revoke_all_user_refresh_tokens(stored_token.user_id)
            await self.session.commit()
            logger.warning(
                "refresh_token_replay_detected",
                user_id=str(stored_token.user_id),
                revoked_sessions=revoked_count,
            )
            raise AuthenticationError(
                "Refresh token reuse detected. All active sessions have been revoked."
            )

        now = datetime.now(UTC)
        if stored_token.expires_at <= now:
            await self.repo.revoke_refresh_token(stored_token)
            await self.session.commit()
            raise AuthenticationError("Refresh token has expired.")

        user = await self.repo.get_by_id(stored_token.user_id)
        if user is None or not user.is_active:
            await self.repo.revoke_refresh_token(stored_token)
            await self.session.commit()
            raise AuthenticationError("User account is unavailable.")

        await self.repo.revoke_refresh_token(stored_token)
        result = await self._issue_session(
            user,
            user_agent=user_agent,
            ip_address=ip_address,
        )
        await self.session.commit()
        return result

    async def logout(self, raw_refresh_token: str | None) -> None:
        if not raw_refresh_token:
            return

        token_hash = hash_refresh_token(raw_refresh_token)
        stored_token = await self.repo.get_refresh_token_by_hash(token_hash)
        if stored_token is not None and stored_token.revoked_at is None:
            await self.repo.revoke_refresh_token(stored_token)
            await self.session.commit()

    async def update_profile(
        self,
        user: User,
        payload: UserProfileUpdateRequest,
    ) -> UserResponse:
        updates = payload.model_dump(exclude_unset=True)
        if updates:
            user = await self.repo.update_user(user, updates)
            await self.session.commit()
        return UserResponse.model_validate(user)

    async def _issue_session(
        self,
        user: User,
        *,
        user_agent: str | None,
        ip_address: str | None,
    ) -> AuthSessionResult:
        access_token, expires_in = create_access_token(user.id)
        raw_refresh, refresh_hash, expires_at = generate_refresh_token()
        await self.repo.create_refresh_token(
            user_id=user.id,
            token_hash=refresh_hash,
            expires_at=expires_at,
            user_agent=user_agent,
            ip_address=ip_address,
        )
        response = AuthTokenResponse(
            access_token=access_token,
            expires_in=expires_in,
            user=UserResponse.model_validate(user),
        )
        return AuthSessionResult(response=response, raw_refresh_token=raw_refresh)
