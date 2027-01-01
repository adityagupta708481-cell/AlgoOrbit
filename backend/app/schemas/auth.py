import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class RegisterRequest(BaseModel):
    """Payload for new student account registration."""

    email: str = Field(..., min_length=5, max_length=320)
    password: str = Field(..., min_length=8, max_length=128)
    full_name: str = Field(..., min_length=2, max_length=150)

    @field_validator("email")
    @classmethod
    def validate_and_normalize_email(cls, value: str) -> str:
        normalized = value.strip().lower()
        if "@" not in normalized or "." not in normalized.split("@")[-1]:
            msg = "Please provide a valid email address."
            raise ValueError(msg)
        return normalized

    @field_validator("full_name")
    @classmethod
    def strip_full_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            msg = "Full name must be at least 2 characters."
            raise ValueError(msg)
        return cleaned


class LoginRequest(BaseModel):
    """Payload for email/password authentication."""

    email: str = Field(..., min_length=5, max_length=320)
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class ForgotPasswordRequest(BaseModel):
    """Payload to initiate a single-use password reset link via email."""

    email: str = Field(..., min_length=5, max_length=320)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        normalized = value.strip().lower()
        if "@" not in normalized or "." not in normalized.split("@")[-1]:
            msg = "Please provide a valid email address."
            raise ValueError(msg)
        return normalized


class ResetPasswordRequest(BaseModel):
    """Payload to complete a password reset using a single-use token."""

    token: str = Field(..., min_length=16, max_length=256)
    new_password: str = Field(..., min_length=8, max_length=128)


class UserProfileUpdateRequest(BaseModel):
    """Payload for updating academic and onboarding profile fields."""

    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    college: str | None = Field(default=None, max_length=200)
    branch: str | None = Field(default=None, max_length=120)
    graduation_year: int | None = Field(default=None, ge=2020, le=2035)
    target_tier: Literal["tier1_product", "mid_tier", "services"] | None = None
    onboarding_completed: bool | None = None


class UserResponse(BaseModel):
    """Serialized public user profile returned to clients."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    full_name: str
    college: str | None
    branch: str | None
    graduation_year: int | None
    target_tier: str | None
    onboarding_completed: bool
    is_active: bool
    plan_tier: str
    premium_expires_at: datetime | None
    is_premium_active: bool
    created_at: datetime


class AuthTokenResponse(BaseModel):
    """Authentication response carrying the in-memory access token and user profile."""

    access_token: str
    token_type: Literal["bearer"] = "bearer"  # noqa: S105
    expires_in: int
    user: UserResponse


class MessageResponse(BaseModel):
    """Simple confirmation payload."""

    message: str
