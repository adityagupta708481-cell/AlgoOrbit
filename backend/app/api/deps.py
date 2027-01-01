from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.exceptions import AuthenticationError, PaymentRequiredError
from app.core.security import decode_access_token
from app.models.user import User
from app.repositories.user_repo import UserRepository


def get_client_ip(request: Request) -> str:
    """Resolve real client IP behind a reverse proxy without trusting spoofable leftmost hops."""
    cf_ip = request.headers.get("cf-connecting-ip", "").strip()
    if cf_ip:
        return cf_ip

    real_ip = request.headers.get("x-real-ip", "").strip()
    if real_ip:
        return real_ip

    forwarded_for = request.headers.get("x-forwarded-for", "")
    if forwarded_for:
        hops = [part.strip() for part in forwarded_for.split(",") if part.strip()]
        if hops:
            # Rightmost entry is appended by the trusted edge proxy (Render/Nginx/Cloudflare).
            return hops[-1]

    return get_remote_address(request)


limiter = Limiter(
    key_func=get_client_ip,
    storage_uri=settings.REDIS_URL if settings.is_production else "memory://",
)

_bearer_scheme = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Extract and validate the Bearer JWT access token and return the active User."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise AuthenticationError("Missing bearer access token.")

    user_id = decode_access_token(credentials.credentials)
    user = await UserRepository(db).get_by_id(user_id)
    if user is None or not user.is_active:
        raise AuthenticationError("Authenticated user no longer exists or is inactive.")
    return user


async def require_active_premium(
    current_user: User = Depends(get_current_user),
) -> User:
    """Enforce that premium AI features are accessible only within an active recharge timeline."""
    if not current_user.is_premium_active:
        raise PaymentRequiredError(
            "An active recharge pass is required to use this premium feature. "
            "Recharge on the Billing page to unlock access.",
            extra={
                "plan_tier": current_user.plan_tier,
                "premium_expires_at": (
                    current_user.premium_expires_at.isoformat()
                    if current_user.premium_expires_at
                    else None
                ),
            },
        )
    return current_user
