"""Payment and PaymentEvent models."""

import enum
from datetime import datetime, timezone
from typing import Optional, List
from uuid import UUID, uuid4
from decimal import Decimal

from sqlalchemy import (
    String,
    DateTime,
    ForeignKey,
    Index,
    Enum as SQLEnum,
    Numeric,
    Text,
    UniqueConstraint,
    JSON,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class PaymentStatus(str, enum.Enum):
    """Payment status."""
    PENDING = "pending"
    PROCESSING = "processing"
    SUCCEEDED = "succeeded"
    FAILED = "failed"
    CANCELLED = "cancelled"
    REFUNDED = "refunded"
    PARTIALLY_REFUNDED = "partially_refunded"
    EXPIRED = "expired"


class PaymentProvider(str, enum.Enum):
    """Payment provider."""
    DEMO = "demo"
    RAZORPAY = "razorpay"
    STRIPE = "stripe"
    PHONEPE = "phonepe"


class Payment(Base):
    """Payment model."""
    __tablename__ = "payments"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    order_id: Mapped[UUID] = mapped_column(ForeignKey("orders.id", ondelete="RESTRICT"), nullable=False)
    customer_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    provider: Mapped[PaymentProvider] = mapped_column(
        SQLEnum(PaymentProvider),
        default=PaymentProvider.DEMO,
        nullable=False,
    )
    provider_payment_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    provider_order_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    idempotency_key: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)
    status: Mapped[PaymentStatus] = mapped_column(
        SQLEnum(PaymentStatus),
        default=PaymentStatus.PENDING,
        nullable=False,
    )
    method: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)  # card, upi, netbanking, wallet
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    failure_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    failure_code: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    paid_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    refunded_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    refunded_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"), nullable=False)
    payment_metadata: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)  # Provider-specific data
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    # Relationships
    order: Mapped["Order"] = relationship(back_populates="payments")
    customer: Mapped["User"] = relationship(back_populates="payments")
    events: Mapped[List["PaymentEvent"]] = relationship(back_populates="payment", cascade="all, delete-orphan")

    # Indexes
    __table_args__ = (
        Index("ix_payments_order_id", "order_id"),
        Index("ix_payments_customer_id", "customer_id"),
        Index("ix_payments_status", "status"),
    )

    @property
    def is_successful(self) -> bool:
        return self.status == PaymentStatus.SUCCEEDED

    @property
    def is_final(self) -> bool:
        return self.status in [
            PaymentStatus.SUCCEEDED,
            PaymentStatus.FAILED,
            PaymentStatus.CANCELLED,
            PaymentStatus.REFUNDED,
            PaymentStatus.EXPIRED,
        ]

    @property
    def can_be_refunded(self) -> bool:
        return self.status == PaymentStatus.SUCCEEDED and self.refunded_amount < self.amount

    def __repr__(self) -> str:
        return f"<Payment(id={self.id}, order_id={self.order_id}, provider={self.provider}, status={self.status}, amount={self.amount})>"


class PaymentEvent(Base):
    """Payment webhook/events for audit trail."""
    __tablename__ = "payment_events"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    payment_id: Mapped[UUID] = mapped_column(ForeignKey("payments.id", ondelete="CASCADE"), nullable=False)
    provider: Mapped[PaymentProvider] = mapped_column(SQLEnum(PaymentProvider), nullable=False)
    provider_event_id: Mapped[str] = mapped_column(String(100), nullable=False)
    event_type: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False)
    payload: Mapped[dict] = mapped_column(JSON, nullable=False)  # Sanitized payload
    processed: Mapped[bool] = mapped_column(default=False, nullable=False)
    processed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    processing_error: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    # Relationships
    payment: Mapped["Payment"] = relationship(back_populates="events")

    # Constraints
    __table_args__ = (
        UniqueConstraint("provider", "provider_event_id", name="uq_provider_event"),
        Index("ix_payment_events_payment_id", "payment_id"),
        Index("ix_payment_events_provider_event_id", "provider_event_id"),
        Index("ix_payment_events_processed", "processed"),
    )

    def __repr__(self) -> str:
        return f"<PaymentEvent(payment_id={self.payment_id}, provider={self.provider}, event={self.event_type})>"