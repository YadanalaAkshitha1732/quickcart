"""Audit log schemas."""

from datetime import datetime
from typing import Optional, List
from uuid import UUID

from pydantic import BaseModel, Field, ConfigDict


class AuditLogResponse(BaseModel):
    """Audit log response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    actor_id: Optional[UUID]
    actor_type: str
    actor_identifier: str
    action: str
    entity_type: str
    entity_id: Optional[UUID]
    store_id: Optional[UUID]
    store_name: Optional[str] = None
    outcome: str
    reason: Optional[str]
    correlation_id: Optional[str]
    metadata: Optional[dict]
    ip_address: Optional[str]
    created_at: datetime


class AuditLogQuery(BaseModel):
    """Audit log query parameters."""
    actor_id: Optional[UUID] = None
    actor_type: Optional[str] = None
    action: Optional[str] = None
    entity_type: Optional[str] = None
    entity_id: Optional[UUID] = None
    store_id: Optional[UUID] = None
    outcome: Optional[str] = None
    date_from: Optional[datetime] = None
    date_to: Optional[datetime] = None
    correlation_id: Optional[str] = None
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)
    sort_by: str = Field(default="created_at")
    sort_order: str = Field(default="desc", pattern="^(asc|desc)$")