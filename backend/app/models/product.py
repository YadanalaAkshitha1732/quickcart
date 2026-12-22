"""Product and StoreProduct models."""

import enum
from datetime import datetime, timezone
from typing import Optional, List
from uuid import UUID, uuid4
from decimal import Decimal

from sqlalchemy import (
    String,
    Boolean,
    DateTime,
    Text,
    ForeignKey,
    Index,
    UniqueConstraint,
    Enum as SQLEnum,
    Numeric,
    Integer,
    JSON,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class ProductStatus(str, enum.Enum):
    """Product status."""
    ACTIVE = "active"
    INACTIVE = "inactive"
    DISCONTINUED = "discontinued"


class TaxCategory(str, enum.Enum):
    """Tax categories for Indian GST."""
    EXEMPT = "exempt"  # 0%
    ESSENTIAL = "essential"  # 5%
    STANDARD = "standard"  # 12%
    HIGH = "high"  # 18%
    LUXURY = "luxury"  # 28%


TAX_RATES = {
    TaxCategory.EXEMPT: Decimal("0.00"),
    TaxCategory.ESSENTIAL: Decimal("0.05"),
    TaxCategory.STANDARD: Decimal("0.12"),
    TaxCategory.HIGH: Decimal("0.18"),
    TaxCategory.LUXURY: Decimal("0.28"),
}


class Product(Base):
    """Product master catalog."""
    __tablename__ = "products"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    sku: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    barcode: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    brand: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    category: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    subcategory: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    unit: Mapped[str] = mapped_column(String(50), default="pcs", nullable=False)  # pcs, kg, l, etc.
    tax_category: Mapped[TaxCategory] = mapped_column(
        SQLEnum(TaxCategory),
        default=TaxCategory.STANDARD,
        nullable=False,
    )
    status: Mapped[ProductStatus] = mapped_column(
        SQLEnum(ProductStatus),
        default=ProductStatus.ACTIVE,
        nullable=False,
    )
    image_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    attributes: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)  # JSON for flexible attributes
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
    store_products: Mapped[List["StoreProduct"]] = relationship(back_populates="product", cascade="all, delete-orphan")

    # Indexes
    __table_args__ = (
        Index("ix_products_status", "status"),
        Index("ix_products_category", "category"),
    )

    @property
    def tax_rate(self) -> Decimal:
        return TAX_RATES.get(self.tax_category, Decimal("0.18"))

    @property
    def is_active(self) -> bool:
        return self.status == ProductStatus.ACTIVE

    def __repr__(self) -> str:
        return f"<Product(id={self.id}, sku={self.sku}, barcode={self.barcode}, name={self.name})>"


class StoreProduct(Base):
    """Store-specific product pricing and inventory."""
    __tablename__ = "store_products"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    store_id: Mapped[UUID] = mapped_column(ForeignKey("stores.id", ondelete="CASCADE"), nullable=False)
    product_id: Mapped[UUID] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    compare_at_price: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 2), nullable=True)
    cost_price: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 2), nullable=True)
    stock_quantity: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    reserved_quantity: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    min_stock_level: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    max_stock_level: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    is_available: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    available_from: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    available_until: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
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
    store: Mapped["Store"] = relationship(back_populates="products")
    product: Mapped["Product"] = relationship(back_populates="store_products")
    cart_items: Mapped[List["CartItem"]] = relationship(back_populates="store_product")

    # Constraints
    __table_args__ = (
        UniqueConstraint("store_id", "product_id", name="uq_store_product"),
        Index("ix_store_products_store_id", "store_id"),
        Index("ix_store_products_product_id", "product_id"),
        Index("ix_store_products_is_available", "is_available"),
    )

    @property
    def available_quantity(self) -> int:
        return max(0, self.stock_quantity - self.reserved_quantity)

    @property
    def is_in_stock(self) -> bool:
        return self.available_quantity > 0

    @property
    def discount_percentage(self) -> Optional[Decimal]:
        if self.compare_at_price and self.compare_at_price > self.price:
            return ((self.compare_at_price - self.price) / self.compare_at_price * 100).quantize(Decimal("0.01"))
        return None

    @property
    def effective_price(self) -> Decimal:
        return self.price

    def __repr__(self) -> str:
        return f"<StoreProduct(store_id={self.store_id}, product_id={self.product_id}, price={self.price})>"