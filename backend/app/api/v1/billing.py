from fastapi import APIRouter, Depends, Header, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, limiter
from app.core.database import get_db
from app.core.exceptions import ValidationDomainError
from app.models.user import User
from app.schemas.billing import (
    BillingStatusResponse,
    CreateOrderRequest,
    CreateOrderResponse,
    DemoRechargeRequest,
    VerifyPaymentRequest,
    WebhookAckResponse,
)
from app.services.billing_service import BillingService

router = APIRouter(prefix="/billing", tags=["billing"])

_MAX_WEBHOOK_BODY_BYTES = 1_048_576  # 1 MiB


async def _read_bounded_body(request: Request) -> bytes:
    """Read raw webhook payload while rejecting oversized bodies (>1 MiB)."""
    content_length = request.headers.get("content-length")
    if content_length:
        try:
            if int(content_length) > _MAX_WEBHOOK_BODY_BYTES:
                raise ValidationDomainError("Webhook payload exceeds maximum allowed size.")
        except ValueError:
            pass
    raw_body = await request.body()
    if len(raw_body) > _MAX_WEBHOOK_BODY_BYTES:
        raise ValidationDomainError("Webhook payload exceeds maximum allowed size.")
    return raw_body


@router.get(
    "/status",
    response_model=BillingStatusResponse,
    status_code=status.HTTP_200_OK,
)
async def get_billing_status(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> BillingStatusResponse:
    """Return active recharge timeline, credit balance, plans, and recent orders."""
    return await BillingService(db).get_billing_status(current_user)


@router.post(
    "/create-order",
    response_model=CreateOrderResponse,
    status_code=status.HTTP_201_CREATED,
)
@limiter.limit("10/minute")
async def create_order(
    request: Request,
    payload: CreateOrderRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CreateOrderResponse:
    """Create a Cashfree checkout order for a server-authoritative recharge pack."""
    return await BillingService(db).create_order(current_user, payload.plan_id)


@router.post(
    "/verify",
    response_model=BillingStatusResponse,
    status_code=status.HTTP_200_OK,
)
@limiter.limit("10/minute")
async def verify_payment(
    request: Request,
    payload: VerifyPaymentRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> BillingStatusResponse:
    """Verify Cashfree order status server-to-server and activate/extend the recharge timeline."""
    return await BillingService(db).verify_cashfree_order(current_user, payload)


@router.post(
    "/webhook/cashfree",
    response_model=WebhookAckResponse,
    status_code=status.HTTP_200_OK,
)
async def cashfree_webhook(
    request: Request,
    x_webhook_signature: str | None = Header(default=None, alias="x-webhook-signature"),
    x_webhook_timestamp: str | None = Header(default=None, alias="x-webhook-timestamp"),
    db: AsyncSession = Depends(get_db),
) -> WebhookAckResponse:
    """Server-to-server Cashfree PAYMENT_SUCCESS_WEBHOOK with HMAC-SHA256 verification."""
    raw_body = await _read_bounded_body(request)
    return await BillingService(db).handle_cashfree_webhook(
        raw_body, x_webhook_signature, x_webhook_timestamp
    )



@router.post(
    "/dev-recharge",
    response_model=BillingStatusResponse,
    status_code=status.HTTP_200_OK,
)
async def dev_sandbox_recharge(
    payload: DemoRechargeRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> BillingStatusResponse:
    """Development-only instant recharge (strictly rejected in ENV=production)."""
    return await BillingService(db).activate_dev_recharge(current_user, payload.plan_id)
