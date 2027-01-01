import base64
import hashlib
import hmac
import json
import math
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

import httpx
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import (
    AuthenticationError,
    AuthorizationError,
    ExternalServiceError,
    NotFoundError,
    ValidationDomainError,
)
from app.core.logging import get_logger
from app.models.billing import PaymentOrderStatus, PaymentProvider
from app.models.user import User
from app.repositories.billing_repo import BillingRepository
from app.repositories.user_repo import UserRepository
from app.schemas.billing import (
    BillingStatusResponse,
    CreateOrderResponse,
    PaymentOrderResponse,
    RechargePlanResponse,
    VerifyPaymentRequest,
    WebhookAckResponse,
)

logger = get_logger("app.services.billing")

_WEBHOOK_MAX_AGE_SECONDS = 300
_billing_http_client: httpx.AsyncClient | None = None


def get_billing_http_client() -> httpx.AsyncClient:
    """Return a shared persistent AsyncClient for outbound payment gateway calls."""
    global _billing_http_client
    if _billing_http_client is None or _billing_http_client.is_closed:
        _billing_http_client = httpx.AsyncClient(
            timeout=httpx.Timeout(10.0, connect=5.0),
            limits=httpx.Limits(max_connections=20, max_keepalive_connections=10),
        )
    return _billing_http_client


async def close_billing_http_client() -> None:
    """Close the shared billing AsyncClient gracefully during application shutdown."""
    global _billing_http_client
    if _billing_http_client is not None and not _billing_http_client.is_closed:
        await _billing_http_client.aclose()
    _billing_http_client = None


@dataclass(frozen=True, slots=True)
class RechargePlanDef:
    plan_id: str
    name: str
    description: str
    amount_paise: int
    currency: str
    duration_days: int
    credits_granted: int
    badge: str | None = None


RECHARGE_PLANS: dict[str, RechargePlanDef] = {
    "starter_30d": RechargePlanDef(
        plan_id="starter_30d",
        name="₹99 AI Top-Up Pass",
        description=(
            "Unlock AI Readiness evaluations, 65-company pgvector match, "
            "and Mock Interviews for 30 days."
        ),
        amount_paise=9900,
        currency="INR",
        duration_days=30,
        credits_granted=100,
        badge="Single Plan",
    ),
}


def _compute_hmac_sha256_hex(secret: str, payload: bytes) -> str:
    return hmac.new(secret.encode("utf-8"), payload, hashlib.sha256).hexdigest()


def _compute_cashfree_webhook_signature(secret: str, timestamp: str, raw_body: bytes) -> str:
    """Compute Cashfree Base64(HMAC-SHA256(timestamp + raw_body, client_secret))."""
    signed_payload = timestamp.encode("utf-8") + raw_body
    digest = hmac.new(secret.encode("utf-8"), signed_payload, hashlib.sha256).digest()
    return base64.b64encode(digest).decode("utf-8")


def _validate_webhook_timestamp(
    timestamp_raw: str,
    *,
    now: datetime | None = None,
    max_age_seconds: int = _WEBHOOK_MAX_AGE_SECONDS,
) -> None:
    """Reject stale or malformed Cashfree webhook timestamps outside ±max_age_seconds."""
    cleaned = timestamp_raw.strip()
    event_ts: float | None = None

    try:
        numeric = float(cleaned)
        # Cashfree sends Unix epoch milliseconds (13 digits); support seconds too.
        event_ts = numeric / 1000.0 if numeric > 1e11 else numeric
    except ValueError:
        try:
            dt = datetime.fromisoformat(cleaned.replace("Z", "+00:00"))
            event_ts = dt.timestamp()
        except ValueError as exc:
            raise AuthenticationError("Invalid x-webhook-timestamp header.") from exc

    current_ts = (now or datetime.now(UTC)).timestamp()
    if abs(current_ts - event_ts) > max_age_seconds:
        raise AuthenticationError("Cashfree webhook timestamp is outside the allowed window.")


def _parse_json_object(raw_body: bytes, provider_name: str) -> dict[str, Any]:
    """Decode a UTF-8 JSON object webhook payload or raise ValidationDomainError."""
    try:
        parsed = json.loads(raw_body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ValidationDomainError(f"Invalid JSON payload in {provider_name} webhook.") from exc
    if not isinstance(parsed, dict):
        raise ValidationDomainError(f"Expected a JSON object in {provider_name} webhook.")
    return parsed


def _rupees_to_paise(amount: Any) -> int | None:
    """Safely convert a Cashfree decimal rupee amount to integer paise."""
    if amount is None:
        return None
    try:
        return round(float(amount) * 100)
    except (TypeError, ValueError):
        return None


class BillingService:
    """Handles Cashfree Payments recharges and premium timelines."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = BillingRepository(session)
        self.user_repo = UserRepository(session)

    def _get_plan(self, plan_id: str) -> RechargePlanDef:
        plan = RECHARGE_PLANS.get(plan_id)
        if plan is None:
            raise ValidationDomainError(f"Unknown recharge plan '{plan_id}'.")
        return plan

    def _cashfree_headers(self) -> dict[str, str]:
        return {
            "x-api-version": settings.CASHFREE_API_VERSION,
            "x-client-id": settings.CASHFREE_CLIENT_ID.strip(),
            "x-client-secret": settings.CASHFREE_CLIENT_SECRET.strip(),
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

    async def get_billing_status(self, user: User) -> BillingStatusResponse:
        now = datetime.now(UTC)
        is_active = user.premium_expires_at is not None and user.premium_expires_at > now
        days_remaining = (
            max(0, math.ceil((user.premium_expires_at - now).total_seconds() / 86400))
            if is_active and user.premium_expires_at is not None
            else 0
        )
        balance = await self.repo.get_credit_balance(user.id)
        orders = await self.repo.list_user_orders(user.id)

        return BillingStatusResponse(
            plan_tier=user.plan_tier if is_active else "free",
            is_premium_active=is_active,
            premium_expires_at=user.premium_expires_at,
            days_remaining=days_remaining,
            credit_balance=balance,
            cashfree_configured=settings.cashfree_configured,
            cashfree_mode=settings.CASHFREE_ENV,
            dev_sandbox_enabled=not settings.is_production,
            kulhad_url=settings.KULHAD_URL,
            plans=[
                RechargePlanResponse(
                    plan_id=p.plan_id,
                    name=p.name,
                    description=p.description,
                    amount_paise=p.amount_paise,
                    currency=p.currency,
                    duration_days=p.duration_days,
                    credits_granted=p.credits_granted,
                    badge=p.badge,
                )
                for p in RECHARGE_PLANS.values()
            ],
            recent_orders=[PaymentOrderResponse.model_validate(o) for o in orders],
        )

    async def create_order(self, user: User, plan_id: str) -> CreateOrderResponse:
        plan = self._get_plan(plan_id)
        order_id = f"ao_{user.id.hex[:8]}_{uuid.uuid4().hex[:12]}"

        if settings.cashfree_configured:
            order_amount = round(plan.amount_paise / 100, 2)
            frontend_origin = (
                settings.allowed_origins_list[0].rstrip("/")
                if settings.allowed_origins_list
                else "http://localhost:3000"
            )
            payload: dict[str, Any] = {
                "order_id": order_id,
                "order_amount": order_amount,
                "order_currency": plan.currency,
                "customer_details": {
                    "customer_id": str(user.id),
                    "customer_name": (user.full_name or "Place-U Student")[:100],
                    "customer_email": user.email,
                    "customer_phone": "9999999999",
                },
                "order_meta": {
                    "return_url": f"{frontend_origin}/billing?order_id={{order_id}}",
                },
                "order_note": f"Place-U {plan.name}",
                "order_tags": {
                    "user_id": str(user.id),
                    "plan_id": plan.plan_id,
                },
            }

            try:
                client = get_billing_http_client()
                resp = await client.post(
                    f"{settings.cashfree_base_url}/orders",
                    headers=self._cashfree_headers(),
                    json=payload,
                )
                resp.raise_for_status()
                cf_data: dict[str, Any] = resp.json()
                cf_order_id = str(cf_data.get("order_id") or order_id)
                payment_session_id = str(cf_data["payment_session_id"])
            except Exception as exc:
                logger.error("cashfree_order_create_failed", error=str(exc))
                raise ExternalServiceError(
                    "Unable to create Cashfree checkout order. Please try again."
                ) from exc

            await self.repo.create_order(
                user_id=user.id,
                provider=PaymentProvider.CASHFREE,
                plan_id=plan.plan_id,
                provider_order_id=cf_order_id,
                amount_paise=plan.amount_paise,
                currency=plan.currency,
                duration_days=plan.duration_days,
                credits_granted=plan.credits_granted,
            )
            await self.session.commit()
            return CreateOrderResponse(
                order_id=cf_order_id,
                payment_session_id=payment_session_id,
                cashfree_mode=settings.CASHFREE_ENV,
                amount_paise=plan.amount_paise,
                currency=plan.currency,
                plan_id=plan.plan_id,
                is_sandbox=False,
            )

        if settings.is_production:
            raise ExternalServiceError(
                "Payment gateway is not configured. "
                "Set CASHFREE_CLIENT_ID and CASHFREE_CLIENT_SECRET."
            )

        sandbox_order_id = f"order_sandbox_{uuid.uuid4().hex[:12]}"
        await self.repo.create_order(
            user_id=user.id,
            provider=PaymentProvider.DEV_SANDBOX,
            plan_id=plan.plan_id,
            provider_order_id=sandbox_order_id,
            amount_paise=plan.amount_paise,
            currency=plan.currency,
            duration_days=plan.duration_days,
            credits_granted=plan.credits_granted,
        )
        await self.session.commit()
        return CreateOrderResponse(
            order_id=sandbox_order_id,
            payment_session_id=f"session_sandbox_{uuid.uuid4().hex[:12]}",
            cashfree_mode="sandbox",
            amount_paise=plan.amount_paise,
            currency=plan.currency,
            plan_id=plan.plan_id,
            is_sandbox=True,
        )

    async def verify_cashfree_order(
        self,
        user: User,
        payload: VerifyPaymentRequest,
    ) -> BillingStatusResponse:
        """Authoritatively verify a Cashfree order server-to-server and fulfill if PAID."""
        if not settings.cashfree_configured:
            raise ValidationDomainError("Cashfree credentials are not configured on this server.")

        order = await self.repo.get_order_by_provider_id(payload.order_id.strip())
        if order is None or order.user_id != user.id:
            raise NotFoundError("Payment order not found for this account.")

        if order.status == PaymentOrderStatus.PAID:
            return await self.get_billing_status(user)

        try:
            client = get_billing_http_client()
            order_resp = await client.get(
                f"{settings.cashfree_base_url}/orders/{order.provider_order_id}",
                headers=self._cashfree_headers(),
            )
            order_resp.raise_for_status()
            cf_order: dict[str, Any] = order_resp.json()

            payments_resp = await client.get(
                f"{settings.cashfree_base_url}/orders/{order.provider_order_id}/payments",
                headers=self._cashfree_headers(),
            )
            payments_data: list[dict[str, Any]] = (
                payments_resp.json()
                if payments_resp.status_code == 200 and isinstance(payments_resp.json(), list)
                else []
            )
        except Exception as exc:
            logger.error(
                "cashfree_order_verify_failed",
                order_id=order.provider_order_id,
                error=str(exc),
            )
            raise ExternalServiceError(
                "Unable to verify payment status with Cashfree. Please try again."
            ) from exc

        order_status = str(cf_order.get("order_status", "")).strip().upper()
        if order_status != "PAID":
            raise ValidationDomainError(
                f"Payment for order {order.provider_order_id} is not completed yet "
                f"(status: {order_status or 'UNKNOWN'})."
            )

        paid_amount_paise = _rupees_to_paise(cf_order.get("order_amount"))
        paid_currency = str(cf_order.get("order_currency") or "").strip().upper()
        if paid_amount_paise is not None and paid_amount_paise != order.amount_paise:
            raise ValidationDomainError("Verified Cashfree order amount does not match plan price.")
        if paid_currency and paid_currency != order.currency.upper():
            raise ValidationDomainError("Verified Cashfree order currency does not match plan.")

        successful_payment = next(
            (
                p
                for p in payments_data
                if str(p.get("payment_status", "")).strip().upper() == "SUCCESS"
            ),
            None,
        )
        cf_payment_id = str(
            (successful_payment or {}).get("cf_payment_id")
            or cf_order.get("cf_order_id")
            or order.provider_order_id
        ).strip()

        await self._fulfill_order_idempotent(
            user=user,
            order_provider_id=order.provider_order_id,
            payment_id=cf_payment_id,
            idempotency_key=f"order_fulfill_{order.provider_order_id}",
        )
        return await self.get_billing_status(user)

    async def handle_cashfree_webhook(
        self,
        raw_body: bytes,
        signature: str | None,
        timestamp: str | None,
    ) -> WebhookAckResponse:
        secret = settings.cashfree_webhook_secret
        if not secret:
            raise ValidationDomainError(
                "CASHFREE_WEBHOOK_SECRET (or CASHFREE_CLIENT_SECRET) is not configured."
            )
        if not signature or not timestamp:
            raise AuthenticationError(
                "Missing x-webhook-signature or x-webhook-timestamp header."
            )

        _validate_webhook_timestamp(timestamp)

        expected = _compute_cashfree_webhook_signature(secret, timestamp.strip(), raw_body)
        if not hmac.compare_digest(expected, signature.strip()):
            raise AuthenticationError("Invalid Cashfree webhook signature.")

        event = _parse_json_object(raw_body, "Cashfree")
        event_type = str(event.get("type") or "").strip().upper()
        if event_type not in {"PAYMENT_SUCCESS_WEBHOOK", "PAYMENT_SUCCESS"}:
            return WebhookAckResponse(status="ignored", processed=False)

        data: dict[str, Any] = event.get("data") if isinstance(event.get("data"), dict) else {}
        order_entity: dict[str, Any] = (
            data.get("order") if isinstance(data.get("order"), dict) else {}
        )
        payment_entity: dict[str, Any] = (
            data.get("payment") if isinstance(data.get("payment"), dict) else {}
        )

        payment_status = str(payment_entity.get("payment_status") or "").strip().upper()
        if payment_status and payment_status != "SUCCESS":
            return WebhookAckResponse(status="ignored", processed=False)

        order_id = str(order_entity.get("order_id") or "").strip()
        payment_id = str(payment_entity.get("cf_payment_id") or "").strip()
        if not order_id or not payment_id:
            return WebhookAckResponse(status="missing_order_or_payment_id", processed=False)

        order = await self.repo.get_order_by_provider_id(order_id)
        if order is None:
            logger.warning("cashfree_webhook_unknown_order", order_id=order_id)
            return WebhookAckResponse(status="order_not_found", processed=False)

        captured_paise = _rupees_to_paise(
            payment_entity.get("payment_amount")
            if payment_entity.get("payment_amount") is not None
            else order_entity.get("order_amount")
        )
        captured_currency = str(
            payment_entity.get("payment_currency") or order_entity.get("order_currency") or ""
        ).strip().upper()
        if captured_paise is not None and captured_paise != order.amount_paise:
            logger.warning(
                "cashfree_webhook_amount_mismatch",
                order_id=order_id,
                expected=order.amount_paise,
                received=captured_paise,
            )
            return WebhookAckResponse(status="amount_mismatch", processed=False)
        if captured_currency and captured_currency != order.currency.upper():
            logger.warning(
                "cashfree_webhook_currency_mismatch",
                order_id=order_id,
                expected=order.currency,
                received=captured_currency,
            )
            return WebhookAckResponse(status="currency_mismatch", processed=False)

        user = await self.user_repo.get_by_id(order.user_id)
        if user is None:
            return WebhookAckResponse(status="user_not_found", processed=False)

        processed = await self._fulfill_order_idempotent(
            user=user,
            order_provider_id=order.provider_order_id,
            payment_id=payment_id,
            idempotency_key=f"order_fulfill_{order.provider_order_id}",
        )
        return WebhookAckResponse(
            status="credited" if processed else "already_processed",
            processed=processed,
        )

    async def activate_dev_recharge(
        self,
        user: User,
        plan_id: str,
    ) -> BillingStatusResponse:
        """Development-only instant recharge to test premium timeline gating locally."""
        if settings.is_production:
            raise AuthorizationError("Sandbox recharge is disabled in production.")

        plan = self._get_plan(plan_id)
        now = datetime.now(UTC)
        tx_id = uuid.uuid4().hex[:12]

        await self.repo.create_order(
            user_id=user.id,
            provider=PaymentProvider.DEV_SANDBOX,
            plan_id=plan.plan_id,
            provider_order_id=f"dev_order_{tx_id}",
            provider_payment_id=f"dev_pay_{tx_id}",
            amount_paise=plan.amount_paise,
            currency=plan.currency,
            duration_days=plan.duration_days,
            credits_granted=plan.credits_granted,
            status=PaymentOrderStatus.PAID,
            paid_at=now,
        )
        await self.repo.add_ledger_entry_idempotent(
            user_id=user.id,
            delta=plan.credits_granted,
            reason=f"recharge:{plan.plan_id}",
            idempotency_key=f"dev_pay_{tx_id}",
        )
        await self.repo.extend_user_premium_timeline(
            user,
            duration_days=plan.duration_days,
            now=now,
        )
        await self.session.commit()
        logger.info("dev_recharge_activated", user_id=str(user.id), plan_id=plan.plan_id)
        return await self.get_billing_status(user)

    async def _fulfill_order_idempotent(
        self,
        *,
        user: User,
        order_provider_id: str,
        payment_id: str,
        idempotency_key: str,
    ) -> bool:
        order = await self.repo.get_order_by_provider_id(order_provider_id, for_update=True)
        if order is None or order.status == PaymentOrderStatus.PAID:
            return False

        inserted = await self.repo.add_ledger_entry_idempotent(
            user_id=user.id,
            delta=order.credits_granted,
            reason=f"recharge:{order.plan_id}",
            idempotency_key=idempotency_key,
        )
        if not inserted:
            return False

        now = datetime.now(UTC)
        await self.repo.mark_order_paid(order, provider_payment_id=payment_id, paid_at=now)
        await self.repo.extend_user_premium_timeline(
            user,
            duration_days=order.duration_days,
            now=now,
        )
        await self.session.commit()
        logger.info(
            "recharge_order_fulfilled",
            user_id=str(user.id),
            order_id=order_provider_id,
            duration_days=order.duration_days,
        )
        return True
