import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import desc, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.billing import (
    CreditLedger,
    PaymentOrder,
    PaymentOrderStatus,
    PaymentProvider,
)
from app.core.exceptions import PaymentRequiredError
from app.models.user import User


class BillingRepository:
    """Pure async data-access layer for payment orders, credit ledger, and premium timeline."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create_order(
        self,
        *,
        user_id: uuid.UUID,
        provider: PaymentProvider,
        plan_id: str,
        provider_order_id: str,
        amount_paise: int,
        currency: str,
        duration_days: int,
        credits_granted: int,
        status: PaymentOrderStatus = PaymentOrderStatus.PENDING,
        provider_payment_id: str | None = None,
        paid_at: datetime | None = None,
    ) -> PaymentOrder:
        order = PaymentOrder(
            user_id=user_id,
            provider=provider,
            plan_id=plan_id,
            provider_order_id=provider_order_id,
            provider_payment_id=provider_payment_id,
            amount_paise=amount_paise,
            currency=currency,
            duration_days=duration_days,
            credits_granted=credits_granted,
            status=status,
            paid_at=paid_at,
        )
        self.session.add(order)
        await self.session.flush()
        await self.session.refresh(order)
        return order

    async def get_order_by_provider_id(
        self,
        provider_order_id: str,
        *,
        for_update: bool = False,
    ) -> PaymentOrder | None:
        stmt = select(PaymentOrder).where(PaymentOrder.provider_order_id == provider_order_id)
        if for_update:
            stmt = stmt.with_for_update()
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def mark_order_paid(
        self,
        order: PaymentOrder,
        *,
        provider_payment_id: str,
        paid_at: datetime,
    ) -> PaymentOrder:
        order.status = PaymentOrderStatus.PAID
        order.provider_payment_id = provider_payment_id
        order.paid_at = paid_at
        await self.session.flush()
        await self.session.refresh(order)
        return order

    async def list_user_orders(
        self,
        user_id: uuid.UUID,
        *,
        limit: int = 20,
    ) -> list[PaymentOrder]:
        stmt = (
            select(PaymentOrder)
            .where(PaymentOrder.user_id == user_id)
            .order_by(desc(PaymentOrder.created_at))
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def add_ledger_entry_idempotent(
        self,
        *,
        user_id: uuid.UUID,
        delta: int,
        reason: str,
        idempotency_key: str,
    ) -> bool:
        """Insert a credit ledger entry idempotently; returns True if newly inserted."""
        stmt = (
            pg_insert(CreditLedger)
            .values(
                user_id=user_id,
                delta=delta,
                reason=reason,
                idempotency_key=idempotency_key,
            )
            .on_conflict_do_nothing(index_elements=["idempotency_key"])
        )
        result = await self.session.execute(stmt)
        return bool(result.rowcount and result.rowcount > 0)

    async def get_credit_balance(self, user_id: uuid.UUID) -> int:
        stmt = select(func.coalesce(func.sum(CreditLedger.delta), 0)).where(
            CreditLedger.user_id == user_id
        )
        total = (await self.session.execute(stmt)).scalar_one()
        return int(total)

    async def extend_user_premium_timeline(
        self,
        user: User,
        *,
        duration_days: int,
        plan_tier: str = "pro",
        now: datetime | None = None,
    ) -> User:
        """Stack new recharge duration onto active timeline or start fresh from now."""
        # Lock user row so concurrent recharges/webhooks always stack instead of overwriting.
        locked = (
            await self.session.execute(
                select(User).where(User.id == user.id).with_for_update()
            )
        ).scalar_one()
        anchor = now or datetime.now(UTC)
        base = (
            locked.premium_expires_at
            if locked.premium_expires_at is not None and locked.premium_expires_at > anchor
            else anchor
        )
        locked.plan_tier = plan_tier
        locked.premium_expires_at = base + timedelta(days=duration_days)
        await self.session.flush()
        await self.session.refresh(locked)
        return locked

    async def consume_credits(
        self,
        user_id: uuid.UUID,
        *,
        cost: int,
        reason: str,
        idempotency_key: str,
    ) -> int:
        """Atomically lock the user row, verify balance, and debit credits from CreditLedger."""
        if cost <= 0:
            return await self.get_credit_balance(user_id)

        # Serialize concurrent credit debits for this user so balance can never go negative.
        lock_stmt = select(User.id).where(User.id == user_id).with_for_update()
        await self.session.execute(lock_stmt)

        balance = await self.get_credit_balance(user_id)
        if balance < cost:
            raise PaymentRequiredError(
                f"Insufficient AI credits. This action requires {cost} credits, "
                f"but you have {balance}. Top up on the Billing page to continue.",
                extra={"required_credits": cost, "credit_balance": balance},
            )

        inserted = await self.add_ledger_entry_idempotent(
            user_id=user_id,
            delta=-cost,
            reason=reason,
            idempotency_key=idempotency_key,
        )
        await self.session.flush()
        return balance - cost if inserted else balance
