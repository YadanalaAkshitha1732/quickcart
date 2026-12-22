"""Order and OrderItem models."""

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
    Integer,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class OrderStatus(str, enum.Enum):
    """Order status."""
    PENDING = "pending"  # Created, awaiting payment
    PAID = "paid"  # Payment confirmed
    FAILED = "failed"  # Payment failed (can be retried)
    CANCELLED = "cancelled"  # Cancelled before payment
    REFUNDED = "refunded"  # Fully refunded
    PARTIALLY_REFUNDED = "partially_refunded"  # Partially refunded
    EXPIRED = "expired"  # Payment expired


class Order(Base):
    """Order model."""
    __tablename__ = "orders"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    order_number: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    customer_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    store_id: Mapped[UUID] = mapped_column(ForeignKey("stores.id", ondelete="RESTRICT"), nullable=False)
    status: Mapped[OrderStatus] = mapped_column(
        SQLEnum(OrderStatus),
        default=OrderStatus.PENDING,
        nullable=False,
    )
    subtotal: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    discount_total: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"), nullable=False)
    tax_total: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"), nullable=False)
    total: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    paid_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    cancelled_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    cancelled_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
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
    customer: Mapped["User"] = relationship(back_populates="orders")
    store: Mapped["Store"] = relationship(back_populates="orders")
    items: Mapped[List["OrderItem"]] = relationship(back_populates="order", cascade="all, delete-orphan")
    payments: Mapped[List["Payment"]] = relationship(back_populates="order")
    invoice: Mapped[Optional["Invoice"]] = relationship(back_populates="order", uselist=False)
    checkout_pass: Mapped[Optional["CheckoutPass"]] = relationship(back_populates="order", uselist=False)

    # Indexes
    __table_args__ = (
        Index("ix_orders_customer_id", "customer_id"),
        Index("ix_orders_store_id", "store_id"),
        Index("ix_orders_status", "status"),
        Index("ix_orders_created_at", "created_at"),
    )

    @property
    def is_paid(self) -> bool:
        return self.status == OrderStatus.PAID

    @property
    def can_be_paid(self) -> bool:
        return self.status in [OrderStatus.PENDING, OrderStatus.FAILED]

    @property
    def can_be_cancelled(self) -> bool:
        return self.status in [OrderStatus.PENDING, OrderStatus.FAILED]

    def __repr__(self) -> str:
        return f"<Order(id={self.id}, order_number={self.order_number}, status={self.status}, total={self.total})>"


class OrderItem(Base):
    """Order item - immutable snapshot of product at time of order."""
    __tablename__ = "order_items"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    order_id: Mapped[UUID] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), nullable=False)
    product_id: Mapped[UUID] = mapped_column(ForeignKey("products.id", ondelete="RESTRICT"), nullable=False)
    store_product_id: Mapped[UUID] = mapped_column(ForeignKey("store_products.id", ondelete="RESTRICT"), nullable=False)
    # Immutable snapshots
    product_sku: Mapped[str] = mapped_column(String(100), nullable=False)
    product_barcode: Mapped[str] = mapped_column(String(100), nullable=False)
    product_name: Mapped[str] = mapped_column(String(200), nullable=False)
    product_unit: Mapped[str] = mapped_column(String(50), nullable=False)
    product_brand: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    product_category: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    product_tax_category: Mapped[str] = mapped_column(String(50), nullable=False)
    unit_price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    compare_at_price: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 2), nullable=True)
    quantity: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    discount_per_item: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"), nullable=False)
    tax_rate: Mapped[Decimal] = mapped_column(Numeric(5, 4), nullable=False)
    tax_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    line_total: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    # Relationships
    order: Mapped["Order"] = relationship(back_populates="items")
    product: Mapped["Product"] = relationship()
    store_product: Mapped["StoreProduct"] = relationship()

    # Indexes
    __table_args__ = (
        Index("ix_order_items_order_id", "order_id"),
        Index("ix_order_items_product_id", "product_id"),
    )

    def __repr__(self) -> str:
        return f"<OrderItem(order_id={self.order_id}, product={self.product_name}, qty={self.quantity}, total={self.line_total})>"