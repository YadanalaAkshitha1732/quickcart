"""AuditLog model."""

from datetime import datetime, timezone
from typing import Optional, List
from uuid import UUID, uuid4

from sqlalchemy import (
    String,
    DateTime,
    ForeignKey,
    Index,
    Text,
    JSON,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class AuditLog(Base):
    """Audit log for security and business-critical events."""
    __tablename__ = "audit_logs"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    actor_id: Mapped[Optional[UUID]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    actor_type: Mapped[str] = mapped_column(String(50), nullable=False)  # user, device, system
    actor_identifier: Mapped[str] = mapped_column(String(255), nullable=False)  # email, device_id, etc.
    action: Mapped[str] = mapped_column(String(100), nullable=False)  # e.g., "order.created", "payment.succeeded"
    entity_type: Mapped[str] = mapped_column(String(50), nullable=False)  # order, payment, user, product, etc.
    entity_id: Mapped[Optional[UUID]] = mapped_column(nullable=True)
    store_id: Mapped[Optional[UUID]] = mapped_column(ForeignKey("stores.id", ondelete="SET NULL"), nullable=True)
    outcome: Mapped[str] = mapped_column(String(50), nullable=False)  # success, failure, error
    reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    correlation_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    audit_metadata: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)  # Safe metadata only
    ip_address: Mapped[Optional[str]] = mapped_column(String(45), nullable=True)
    user_agent: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    # Relationships
    actor: Mapped[Optional["User"]] = relationship()
    store: Mapped[Optional["Store"]] = relationship()

    # Indexes
    __table_args__ = (
        Index("ix_audit_logs_actor_id", "actor_id"),
        Index("ix_audit_logs_action", "action"),
        Index("ix_audit_logs_entity", "entity_type", "entity_id"),
        Index("ix_audit_logs_store_id", "store_id"),
        Index("ix_audit_logs_correlation_id", "correlation_id"),
        Index("ix_audit_logs_created_at", "created_at"),
    )

    def __repr__(self) -> str:
        return f"<AuditLog(id={self.id}, action={self.action}, entity={self.entity_type}:{self.entity_id}, outcome={self.outcome})>"