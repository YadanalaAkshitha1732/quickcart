"""ExitLog model."""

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
    Text,
    JSON,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class ExitResult(str, enum.Enum):
    """Exit verification result."""
    AUTHORIZED = "authorized"
    DENIED_INVALID = "denied_invalid"  # Invalid token
    DENIED_EXPIRED = "denied_expired"  # Token expired
    DENIED_USED = "denied_used"  # Already used
    DENIED_UNPAID = "denied_unpaid"  # Order not paid
    DENIED_CANCELLED = "denied_cancelled"  # Order cancelled/refunded
    DENIED_REVOKED = "denied_revoked"  # Pass revoked
    DENIED_STORE_MISMATCH = "denied_store_mismatch"  # Wrong store
    ERROR = "error"  # System error


class ExitLog(Base):
    """Exit verification log."""
    __tablename__ = "exit_logs"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    checkout_pass_id: Mapped[Optional[UUID]] = mapped_column(ForeignKey("checkout_passes.id", ondelete="RESTRICT"), nullable=True)
    order_id: Mapped[Optional[UUID]] = mapped_column(ForeignKey("orders.id", ondelete="RESTRICT"), nullable=True)
    staff_id: Mapped[Optional[UUID]] = mapped_column(ForeignKey("users.id"), nullable=True)
    device_id: Mapped[Optional[UUID]] = mapped_column(ForeignKey("devices.id"), nullable=True)
    result: Mapped[ExitResult] = mapped_column(SQLEnum(ExitResult), nullable=False)
    reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    token_provided: Mapped[bool] = mapped_column(default=False, nullable=False)  # Was token provided?
    verified_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    correlation_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    exit_metadata: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)

    # Relationships
    checkout_pass: Mapped["CheckoutPass"] = relationship(back_populates="exit_logs")
    order: Mapped["Order"] = relationship()
    staff: Mapped[Optional["User"]] = relationship()
    device: Mapped[Optional["Device"]] = relationship()

    # Indexes
    __table_args__ = (
        Index("ix_exit_logs_checkout_pass_id", "checkout_pass_id"),
        Index("ix_exit_logs_order_id", "order_id"),
        Index("ix_exit_logs_staff_id", "staff_id"),
        Index("ix_exit_logs_result", "result"),
        Index("ix_exit_logs_verified_at", "verified_at"),
    )

    @property
    def is_authorized(self) -> bool:
        return self.result == ExitResult.AUTHORIZED

    def __repr__(self) -> str:
        return f"<ExitLog(id={self.id}, pass_id={self.checkout_pass_id}, result={self.result})>"