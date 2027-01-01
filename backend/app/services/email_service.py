import httpx

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger("app.services.email")


async def send_password_reset_email(
    *,
    to_email: str,
    full_name: str,
    reset_url: str,
) -> bool:
    """Send a password reset email via Resend; log safely in non-production when unconfigured."""
    api_key = settings.RESEND_API_KEY.strip()
    if not api_key:
        if settings.is_production:
            logger.warning("resend_not_configured_in_production", email=to_email)
        else:
            logger.info("dev_password_reset_link", email=to_email, reset_url=reset_url)
        return False

    html_body = (
        f"<p>Hi {full_name},</p>"
        "<p>We received a request to reset your Place-U password. "
        f'Click the link below within {settings.PASSWORD_RESET_EXPIRE_MINUTES} minutes:</p>'
        f'<p><a href="{reset_url}">Reset your Place-U password</a></p>'
        "<p>If you didn't request this, you can safely ignore this email.</p>"
    )

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": settings.EMAIL_FROM,
                    "to": [to_email],
                    "subject": "Reset your Place-U password",
                    "html": html_body,
                },
            )
            resp.raise_for_status()
            logger.info("password_reset_email_sent", email=to_email)
            return True
    except Exception as exc:
        logger.error("password_reset_email_failed", email=to_email, error=str(exc))
        return False
