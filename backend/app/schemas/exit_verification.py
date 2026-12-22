"""Exit verification schemas."""

from datetime import datetime
from typing import Optional
from uuid import UUID
from decimal import Decimal

from pydantic import BaseModel, Field, ConfigDict


class ExitVerifyRequest(BaseModel):
    """Request to verify a checkout pass."""
    token: str = Field(..., description="Checkout pass token from QR code or manual entry")
    device_id: Optional[UUID] = Field(None, description="Optional device/scanner ID")


class ExitVerifyResponse(BaseModel):
    """Response from exit verification."""
    authorized: bool = Field(..., description="Whether exit is authorized")
    result: str = Field(..., description="Result code: authorized, invalid_token, already_used, expired, revoked, order_not_found, order_not_paid, store_mismatch")
    reason: str = Field(..., description="Human-readable reason")
    order_number: Optional[str] = Field(None, description="Order number (only for authorized or when order exists)")
    total: Optional[Decimal] = Field(None, description="Order total (only for authorized)")
    currency: Optional[str] = Field(None, description="Order currency (only for authorized)")
    customer_name: Optional[str] = Field(None, description="Customer name (only for authorized)")
    pass_expires_at: Optional[datetime] = Field(None, description="Pass expiry time")


class ExitLogResponse(BaseModel):
    """Exit log response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    checkout_pass_id: Optional[UUID]
    order_id: Optional[UUID]
    order_number: Optional[str]
    staff_id: UUID
    device_id: Optional[UUID]
    result: str
    reason_code: str
    created_at: datetime