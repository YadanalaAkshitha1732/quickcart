"""Store model."""

import enum
from datetime import datetime, timezone
from typing import Optional, List
from uuid import UUID, uuid4

from sqlalchemy import (
    String,
    Boolean,
    DateTime,
    Text,
    ForeignKey,
    Index,
    Enum as SQLEnum,
    JSON,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class StoreStatus(str, enum.Enum):
    """Store status."""
    ACTIVE = "active"
    INACTIVE = "inactive"
    MAINTENANCE = "maintenance"


class Store(Base):
    """Store model."""
    __tablename__ = "stores"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    code: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    city: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    state: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    postal_code: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    country: Mapped[str] = mapped_column(String(100), default="India", nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    timezone: Mapped[str] = mapped_column(String(50), default="Asia/Kolkata", nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)
    status: Mapped[StoreStatus] = mapped_column(
        SQLEnum(StoreStatus),
        default=StoreStatus.ACTIVE,
        nullable=False,
    )
    is_default: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    settings: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)  # JSON settings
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
    products: Mapped[List["StoreProduct"]] = relationship(back_populates="store", cascade="all, delete-orphan")
    carts: Mapped[List["Cart"]] = relationship(back_populates="store")
    orders: Mapped[List["Order"]] = relationship(back_populates="store")
    user_roles: Mapped[List["UserRole"]] = relationship()
    devices: Mapped[List["Device"]] = relationship(back_populates="store")

    # Indexes
    __table_args__ = (
        Index("ix_stores_status", "status"),
        Index("ix_stores_is_default", "is_default"),
    )

    @property
    def is_active(self) -> bool:
        return self.status == StoreStatus.ACTIVE

    def __repr__(self) -> str:
        return f"<Store(id={self.id}, name={self.name}, code={self.code})>"