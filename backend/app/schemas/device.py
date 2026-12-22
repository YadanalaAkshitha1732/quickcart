"""Device schemas."""

from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, Field, ConfigDict

from app.models.device import DeviceStatus, DeviceType


class DeviceResponse(BaseModel):
    """Device response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    store_id: UUID
    store_name: Optional[str] = None
    device_id: str
    name: str
    device_type: DeviceType
    status: DeviceStatus
    last_seen_at: Optional[datetime]
    last_ip: Optional[str]
    firmware_version: Optional[str]
    location: Optional[str]
    metadata: Optional[dict]
    created_at: datetime
    updated_at: datetime


class DeviceCreate(BaseModel):
    """Create device."""
    store_id: UUID
    device_id: str = Field(min_length=1, max_length=100, pattern=r"^[A-Z0-9_-]+$")
    name: str = Field(min_length=1, max_length=200)
    device_type: DeviceType
    api_key: str = Field(min_length=32, max_length=128)  # Will be hashed
    location: Optional[str] = Field(default=None, max_length=200)
    metadata: Optional[dict] = None


class DeviceUpdate(BaseModel):
    """Update device."""
    name: Optional[str] = Field(default=None, min_length=1, max_length=200)
    device_type: Optional[DeviceType] = None
    status: Optional[DeviceStatus] = None
    location: Optional[str] = Field(default=None, max_length=200)
    firmware_version: Optional[str] = Field(default=None, max_length=50)
    metadata: Optional[dict] = None


class DeviceAuthRequest(BaseModel):
    """Device authentication request."""
    device_id: str
    api_key: str