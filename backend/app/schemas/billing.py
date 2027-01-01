import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.billing import PaymentOrderStatus, PaymentProvider


class RechargePlanResponse(BaseModel):
    """Server-authoritative recharge pack definition."""

    plan_id: str
    name: str
    description: str
    amount_paise: int
    currency: str
    duration_days: int
    credits_granted: int
    badge: str | None = None


class PaymentOrderResponse(BaseModel):
    """Serialized recharge order history record."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    provider: PaymentProvider
    plan_id: str
    provider_order_id: str
    amount_paise: int
    currency: str
    duration_days: int
    credits_granted: int
    status: PaymentOrderStatus
    paid_at: datetime | None
    created_at: datetime


class BillingStatusResponse(BaseModel):
    """Current user's recharge timeline, credit balance, available packs, and history."""

    plan_tier: str
    is_premium_active: bool
    premium_expires_at: datetime | None
    days_remaining: int
    credit_balance: int
    cashfree_configured: bool
    cashfree_mode: Literal["sandbox", "production"]
    dev_sandbox_enabled: bool
    kulhad_url: str
    plans: list[RechargePlanResponse]
    recent_orders: list[PaymentOrderResponse]


class CreateOrderRequest(BaseModel):
    """Initiate a Cashfree checkout order for a server-defined recharge plan."""

    plan_id: str = Field(..., min_length=2, max_length=64)


class CreateOrderResponse(BaseModel):
    """Order details returned to open the Cashfree JS SDK v3 Checkout modal."""

    order_id: str
    payment_session_id: str
    cashfree_mode: Literal["sandbox", "production"]
    amount_paise: int
    currency: str
    plan_id: str
    is_sandbox: bool


class VerifyPaymentRequest(BaseModel):
    """Client callback payload carrying Cashfree order_id for server-to-server verification."""

    order_id: str = Field(..., min_length=4, max_length=128)


class DemoRechargeRequest(BaseModel):
    """Development-only instant recharge request (strictly disabled in production)."""

    plan_id: str = Field(..., min_length=2, max_length=64)


class WebhookAckResponse(BaseModel):
    """Standard webhook processing acknowledgement."""

    status: str
    processed: bool
