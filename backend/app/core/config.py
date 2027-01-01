from functools import lru_cache
from typing import Literal

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_INSECURE_SECRET_KEYS = frozenset(
    {
        "",
        "replace-with-64-char-hex-secret",
        "changeme",
        "secret",
    }
)


class Settings(BaseSettings):
    """Application settings loaded from environment variables and .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    # Runtime
    ENV: Literal["development", "staging", "production"] = "development"
    LOG_LEVEL: str = "INFO"
    ALLOWED_ORIGINS: str = "http://localhost:3000"
    EMBEDDED_ARQ_WORKER: bool = False

    # Database & Cache
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/placement_db"
    DB_POOL_SIZE: int = Field(default=15, ge=1, le=100)
    DB_MAX_OVERFLOW: int = Field(default=25, ge=0, le=200)
    DB_POOL_TIMEOUT: int = Field(default=15, ge=1, le=120)
    REDIS_URL: str = "redis://localhost:6379/0"

    # Security
    SECRET_KEY: str = "replace-with-64-char-hex-secret"  # noqa: S105
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=15, ge=1)
    REFRESH_TOKEN_EXPIRE_DAYS: int = Field(default=7, ge=1)
    PASSWORD_RESET_EXPIRE_MINUTES: int = Field(default=30, ge=5, le=120)
    COOKIE_SECURE: bool = False

    # Transactional Email (Resend)
    RESEND_API_KEY: str = ""
    EMAIL_FROM: str = "Place-U <noreply@place-u.app>"

    # Scraping & Rate Limits
    SYNC_COOLDOWN_SECONDS: int = Field(default=600, ge=0)
    GITHUB_TOKEN: str = ""

    # AI Engine
    EMBEDDING_MODEL: str = "sentence-transformers/all-MiniLM-L6-v2"
    LLM_PROVIDER: Literal["none", "openai", "gemini", "groq", "ollama"] = "none"
    LLM_API_KEY: str = ""
    LLM_MODEL: str = ""
    HF_OFFLINE_FALLBACK: bool = True

    # Billing (Cashfree Payments + Kulhad UPI)
    CASHFREE_CLIENT_ID: str = ""
    CASHFREE_CLIENT_SECRET: str = ""
    CASHFREE_WEBHOOK_SECRET: str = ""
    CASHFREE_ENV: Literal["sandbox", "production"] = "sandbox"
    CASHFREE_API_VERSION: str = "2025-01-01"
    KULHAD_URL: str = "https://kulhad.co/place-u"
    KULHAD_WEBHOOK_SECRET: str = ""

    @property
    def allowed_origins_list(self) -> list[str]:
        """Parse comma-separated ALLOWED_ORIGINS into a clean list."""
        return [origin.strip() for origin in self.ALLOWED_ORIGINS.split(",") if origin.strip()]

    @property
    def is_production(self) -> bool:
        return self.ENV == "production"

    @property
    def cashfree_configured(self) -> bool:
        return bool(self.CASHFREE_CLIENT_ID.strip() and self.CASHFREE_CLIENT_SECRET.strip())

    @property
    def cashfree_base_url(self) -> str:
        if self.CASHFREE_ENV == "production":
            return "https://api.cashfree.com/pg"
        return "https://sandbox.cashfree.com/pg"

    @property
    def cashfree_webhook_secret(self) -> str:
        """Return explicit webhook secret if set, otherwise fall back to Cashfree Client Secret."""
        return (self.CASHFREE_WEBHOOK_SECRET or self.CASHFREE_CLIENT_SECRET).strip()

    @model_validator(mode="after")
    def validate_production_security(self) -> "Settings":
        """Fail fast if insecure defaults are present in production."""
        if self.ENV == "production":
            stripped_key = self.SECRET_KEY.strip()
            if stripped_key in _INSECURE_SECRET_KEYS or len(stripped_key) < 32:
                msg = (
                    "SECRET_KEY must be set to a strong secret (>=32 chars) "
                    "and must not use a default placeholder when ENV=production."
                )
                raise ValueError(msg)
            if not self.COOKIE_SECURE:
                msg = "COOKIE_SECURE must be True when ENV=production."
                raise ValueError(msg)
        return self


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached Settings instance."""
    return Settings()


settings = get_settings()
