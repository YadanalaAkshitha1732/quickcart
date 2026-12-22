"""Cart and CartItem models."""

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
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class CartStatus(str, enum.Enum):
    """Cart status."""
    ACTIVE = "active"
    CONVERTED = "converted"  # Converted to order
    ABANDONED = "abandoned"
    EXPIRED = "expired"


class Cart(Base):
    """Shopping cart."""
    __tablename__ = "carts"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    customer_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    store_id: Mapped[UUID] = mapped_column(ForeignKey("stores.id", ondelete="CASCADE"), nullable=False)
    status: Mapped[CartStatus] = mapped_column(
        SQLEnum(CartStatus),
        default=CartStatus.ACTIVE,
        nullable=False,
    )
    session_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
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
    customer: Mapped["User"] = relationship(back_populates="carts")
    store: Mapped["Store"] = relationship(back_populates="carts")
    items: Mapped[List["CartItem"]] = relationship(back_populates="cart", cascade="all, delete-orphan")

    # Indexes
    __table_args__ = (
        Index("ix_carts_customer_id", "customer_id"),
        Index("ix_carts_store_id", "store_id"),
        Index("ix_carts_status", "status"),
        Index("ix_carts_session_id", "session_id"),
    )

    @property
    def is_active(self) -> bool:
        return self.status == CartStatus.ACTIVE

    def __repr__(self) -> str:
        return f"<Cart(id={self.id}, customer_id={self.customer_id}, status={self.status})>"


class CartItem(Base):
    """Cart item with quantity."""
    __tablename__ = "cart_items"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    cart_id: Mapped[UUID] = mapped_column(ForeignKey("carts.id", ondelete="CASCADE"), nullable=False)
    store_product_id: Mapped[UUID] = mapped_column(ForeignKey("store_products.id", ondelete="CASCADE"), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    unit_price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)  # Snapshot at add time
    added_at: Mapped[datetime] = mapped_column(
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
    cart: Mapped["Cart"] = relationship(back_populates="items")
    store_product: Mapped["StoreProduct"] = relationship(back_populates="cart_items")

    # Constraints
    __table_args__ = (
        UniqueConstraint("cart_id", "store_product_id", name="uq_cart_store_product"),
        Index("ix_cart_items_cart_id", "cart_id"),
    )

    @property
    def line_total(self) -> Decimal:
        return self.unit_price * self.quantity

    def __repr__(self) -> str:
        return f"<CartItem(cart_id={self.cart_id}, product_id={self.store_product_id}, qty={self.quantity})>"