"""Device model for IoT scanners/gates."""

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
    Boolean,
    Text,
    UniqueConstraint,
    JSON,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class DeviceStatus(str, enum.Enum):
    """Device status."""
    ACTIVE = "active"
    INACTIVE = "inactive"
    MAINTENANCE = "maintenance"
    COMPROMISED = "compromised"


class DeviceType(str, enum.Enum):
    """Device type."""
    HANDHELD_SCANNER = "handheld_scanner"
    FIXED_SCANNER = "fixed_scanner"
    EXIT_GATE = "exit_gate"
    KIOSK = "kiosk"


class Device(Base):
    """Registered scanner/gate device."""
    __tablename__ = "devices"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    store_id: Mapped[UUID] = mapped_column(ForeignKey("stores.id", ondelete="CASCADE"), nullable=False)
    device_id: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)  # Hardware ID
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    device_type: Mapped[DeviceType] = mapped_column(SQLEnum(DeviceType), nullable=False)
    status: Mapped[DeviceStatus] = mapped_column(
        SQLEnum(DeviceStatus),
        default=DeviceStatus.ACTIVE,
        nullable=False,
    )
    api_key_hash: Mapped[str] = mapped_column(String(64), nullable=False)  # SHA-256 of API key
    last_seen_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    last_ip: Mapped[Optional[str]] = mapped_column(String(45), nullable=True)
    firmware_version: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    location: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)  # e.g., "Exit Gate A"
    device_metadata: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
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
    store: Mapped["Store"] = relationship(back_populates="devices")
    exit_logs: Mapped[List["ExitLog"]] = relationship(back_populates="device")

    # Indexes
    __table_args__ = (
        Index("ix_devices_store_id", "store_id"),
        Index("ix_devices_status", "status"),
        Index("ix_devices_device_type", "device_type"),
    )

    @property
    def is_active(self) -> bool:
        return self.status == DeviceStatus.ACTIVE

    def __repr__(self) -> str:
        return f"<Device(id={self.id}, device_id={self.device_id}, type={self.device_type}, status={self.status})>"