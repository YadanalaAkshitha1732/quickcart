"""CheckoutPass model."""

import enum
from datetime import datetime, timezone
from typing import Optional, List
from uuid import UUID, uuid4

from sqlalchemy import (
    String,
    DateTime,
    ForeignKey,
    Index,
    Enum as SQLEnum,
    UniqueConstraint,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.core.config import settings


class CheckoutPassStatus(str, enum.Enum):
    """Checkout pass status."""
    ACTIVE = "active"
    USED = "used"
    EXPIRED = "expired"
    REVOKED = "revoked"


class CheckoutPass(Base):
    """Checkout pass - single-use QR token for exit verification."""
    __tablename__ = "checkout_passes"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    order_id: Mapped[UUID] = mapped_column(ForeignKey("orders.id", ondelete="RESTRICT"), unique=True, nullable=False)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)  # SHA-256 hex
    encrypted_token: Mapped[Optional[str]] = mapped_column(Text, nullable=True)  # Encrypted raw token for owner retrieval
    status: Mapped[CheckoutPassStatus] = mapped_column(
        SQLEnum(CheckoutPassStatus),
        default=CheckoutPassStatus.ACTIVE,
        nullable=False,
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    revoked_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    revoked_reason: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    qr_code_url: Mapped[Optional[str]] = mapped_column(String(2048), nullable=True)  # Data URL for QR code
    used_by_staff_id: Mapped[Optional[UUID]] = mapped_column(ForeignKey("users.id"), nullable=True)
    used_by_device_id: Mapped[Optional[UUID]] = mapped_column(ForeignKey("devices.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    # Relationships
    order: Mapped["Order"] = relationship(back_populates="checkout_pass")
    used_by_staff: Mapped[Optional["User"]] = relationship(foreign_keys=[used_by_staff_id])
    used_by_device: Mapped[Optional["Device"]] = relationship(foreign_keys=[used_by_device_id])
    exit_logs: Mapped[List["ExitLog"]] = relationship(back_populates="checkout_pass")

    # Indexes
    __table_args__ = (
        Index("ix_checkout_passes_order_id", "order_id"),
        Index("ix_checkout_passes_status", "status"),
        Index("ix_checkout_passes_expires_at", "expires_at"),
    )

    @property
    def is_valid(self) -> bool:
        now = datetime.now(timezone.utc)
        expires_at = self.expires_at
        # Handle both naive and aware datetimes
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        return (
            self.status == CheckoutPassStatus.ACTIVE
            and expires_at > now
        )

    @property
    def is_expired(self) -> bool:
        now = datetime.now(timezone.utc)
        expires_at = self.expires_at
        # Handle both naive and aware datetimes
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        return now >= expires_at

    def __repr__(self) -> str:
        return f"<CheckoutPass(id={self.id}, order_id={self.order_id}, status={self.status}, expires_at={self.expires_at})>"