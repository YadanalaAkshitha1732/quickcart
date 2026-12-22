"""Checkout pass and exit verification schemas."""

from datetime import datetime
from typing import Optional
from uuid import UUID
from decimal import Decimal

from pydantic import BaseModel, Field, ConfigDict

from app.models.checkout_pass import CheckoutPassStatus
from app.models.exit_log import ExitResult


class CheckoutPassResponse(BaseModel):
    """Checkout pass response (for customer)."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    order_id: UUID
    order_number: str
    token: str  # Only returned once at creation
    qr_code_url: str  # Data URL for QR code image
    status: CheckoutPassStatus
    expires_at: datetime
    used_at: Optional[datetime]
    created_at: datetime


class CheckoutPassTokenResponse(BaseModel):
    """Checkout pass token response (for customer - secure retrieval)."""
    token: str


class CheckoutPassVerifyRequest(BaseModel):
    """Verify checkout pass request (for security staff)."""
    token: str = Field(min_length=1)
    staff_id: Optional[UUID] = None
    device_id: Optional[UUID] = None


class CheckoutPassVerifyResponse(BaseModel):
    """Verify checkout pass response."""
    authorized: bool
    result: ExitResult
    reason: Optional[str] = None
    order_number: Optional[str] = None
    customer_name: Optional[str] = None
    store_name: Optional[str] = None
    total: Optional[Decimal] = None
    currency: Optional[str] = None
    verified_at: datetime


class ExitLogResponse(BaseModel):
    """Exit log response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    checkout_pass_id: UUID
    order_id: UUID
    order_number: str
    staff_id: Optional[UUID]
    staff_name: Optional[str]
    device_id: Optional[UUID]
    device_name: Optional[str]
    result: ExitResult
    reason: Optional[str]
    verified_at: datetime