import asyncio
import hashlib
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from fastapi import Response
from jwt import InvalidTokenError
from pwdlib import PasswordHash
from pwdlib.hashers.argon2 import Argon2Hasher

from app.core.config import settings
from app.core.exceptions import AuthenticationError

REFRESH_COOKIE_NAME = "refresh_token"
JWT_ALGORITHM = "HS256"

_password_hasher = PasswordHash((Argon2Hasher(),))
# Precomputed dummy Argon2id hash used to keep login timing constant when an email is unknown.
_DUMMY_PASSWORD_HASH = _password_hasher.hash("constant-time-dummy-password-not-usable")


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    return _password_hasher.hash(plain_password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against an Argon2id hash."""
    return _password_hasher.verify(plain_password, password_hash)


def verify_dummy_password(plain_password: str) -> None:
    """Execute a constant-time Argon2id verification when a user email is not found."""
    _password_hasher.verify(plain_password, _DUMMY_PASSWORD_HASH)


async def hash_password_async(plain_password: str) -> str:
    """Offload CPU-bound Argon2id hashing to a worker thread to keep the event loop responsive."""
    return await asyncio.to_thread(hash_password, plain_password)


async def verify_password_async(plain_password: str, password_hash: str) -> bool:
    """Offload CPU-bound Argon2id verification to a worker thread."""
    return await asyncio.to_thread(verify_password, plain_password, password_hash)


async def verify_dummy_password_async(plain_password: str) -> None:
    """Offload constant-time dummy Argon2id verification to a worker thread."""
    await asyncio.to_thread(verify_dummy_password, plain_password)


def generate_password_reset_token() -> tuple[str, str]:
    """Generate a single-use password reset token and its SHA-256 hex digest."""
    raw_token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    return raw_token, token_hash


def hash_password_reset_token(raw_token: str) -> str:
    """Compute SHA-256 hex digest for a raw password reset token."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def create_access_token(user_id: uuid.UUID) -> tuple[str, int]:
    """Create a short-lived signed JWT access token and return (token, expires_in_seconds)."""
    now = datetime.now(UTC)
    expires_delta = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    expires_at = now + expires_delta

    payload: dict[str, Any] = {
        "sub": str(user_id),
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": int(expires_at.timestamp()),
        "jti": str(uuid.uuid4()),
    }
    token = jwt.encode(payload, settings.SECRET_KEY, algorithm=JWT_ALGORITHM)
    return token, int(expires_delta.total_seconds())


def decode_access_token(token: str) -> uuid.UUID:
    """Validate a JWT access token and return the authenticated user UUID."""
    try:
        payload = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[JWT_ALGORITHM],
            options={"require": ["sub", "exp", "iat", "type"]},
        )
    except InvalidTokenError as exc:
        raise AuthenticationError("Invalid or expired access token.") from exc

    if payload.get("type") != "access":
        raise AuthenticationError("Invalid token type.")

    subject = payload.get("sub")
    if not isinstance(subject, str):
        raise AuthenticationError("Token subject is missing.")

    try:
        return uuid.UUID(subject)
    except ValueError as exc:
        raise AuthenticationError("Token subject is malformed.") from exc


def generate_refresh_token() -> tuple[str, str, datetime]:
    """Generate a cryptographically random refresh token, its SHA-256 hash, and expiry."""
    raw_token = secrets.token_urlsafe(48)
    token_hash = hash_refresh_token(raw_token)
    expires_at = datetime.now(UTC) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    return raw_token, token_hash, expires_at


def hash_refresh_token(raw_token: str) -> str:
    """Compute a SHA-256 hex digest for storing or looking up a refresh token."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def set_refresh_cookie(response: Response, raw_token: str) -> None:
    """Attach the rotating refresh token as an HttpOnly SameSite=Lax cookie."""
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=raw_token,
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
        path="/",
    )


def clear_refresh_cookie(response: Response) -> None:
    """Expire and remove the refresh token cookie."""
    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
        path="/",
    )
