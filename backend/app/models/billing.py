import enum
import uuid
from datetime import datetime

from sqlalchemy import DateTime, Enum, ForeignKey, Index, Integer, String, desc
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class PaymentProvider(enum.StrEnum):
    CASHFREE = "cashfree"
    KULHAD = "kulhad"
    DEV_SANDBOX = "dev_sandbox"


class PaymentOrderStatus(enum.StrEnum):
    PENDING = "pending"
    PAID = "paid"
    FAILED = "failed"
    REFUNDED = "refunded"


class PaymentOrder(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Tracks every Cashfree, Kulhad UPI, or dev-sandbox recharge order."""

    __tablename__ = "payment_orders"
    __table_args__ = (Index("ix_payment_orders_user_created", "user_id", desc("created_at")),)

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    provider: Mapped[PaymentProvider] = mapped_column(
        Enum(
            PaymentProvider,
            name="payment_provider_enum",
            values_callable=lambda e: [m.value for m in e],
        ),
        nullable=False,
    )
    plan_id: Mapped[str] = mapped_column(String(64), nullable=False)
    provider_order_id: Mapped[str] = mapped_column(
        String(128),
        unique=True,
        nullable=False,
        index=True,
    )
    provider_payment_id: Mapped[str | None] = mapped_column(
        String(128),
        unique=True,
        nullable=True,
    )
    amount_paise: Mapped[int] = mapped_column(Integer, nullable=False)
    currency: Mapped[str] = mapped_column(String(8), nullable=False, default="INR")
    duration_days: Mapped[int] = mapped_column(Integer, nullable=False)
    credits_granted: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[PaymentOrderStatus] = mapped_column(
        Enum(
            PaymentOrderStatus,
            name="payment_order_status_enum",
            values_callable=lambda e: [m.value for m in e],
        ),
        nullable=False,
        default=PaymentOrderStatus.PENDING,
    )
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class CreditLedger(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Append-only idempotent credit ledger for recharges and premium feature usage."""

    __tablename__ = "credit_ledger"
    __table_args__ = (Index("ix_credit_ledger_user_created", "user_id", desc("created_at")),)

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    delta: Mapped[int] = mapped_column(Integer, nullable=False)
    reason: Mapped[str] = mapped_column(String(64), nullable=False)
    idempotency_key: Mapped[str] = mapped_column(
        String(160),
        unique=True,
        nullable=False,
        index=True,
    )
