"""Payment schemas."""

from datetime import datetime
from typing import Optional
from uuid import UUID
from decimal import Decimal

from pydantic import BaseModel, Field, ConfigDict

from app.models.payment import PaymentStatus, PaymentProvider


class PaymentResponse(BaseModel):
    """Payment response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    order_id: UUID
    customer_id: UUID
    provider: PaymentProvider
    provider_payment_id: Optional[str]
    provider_order_id: Optional[str]
    idempotency_key: str
    amount: Decimal
    currency: str
    status: PaymentStatus
    method: Optional[str]
    description: Optional[str]
    failure_reason: Optional[str]
    failure_code: Optional[str]
    paid_at: Optional[datetime]
    expires_at: Optional[datetime]
    refunded_at: Optional[datetime]
    refunded_amount: Decimal
    metadata: Optional[dict]
    created_at: datetime
    updated_at: datetime


class PaymentCreate(BaseModel):
    """Create payment."""
    order_id: UUID
    provider: PaymentProvider = PaymentProvider.DEMO
    amount: Decimal = Field(gt=0, decimal_places=2)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    idempotency_key: str
    description: Optional[str] = None
    metadata: Optional[dict] = None


class PaymentInitiateRequest(BaseModel):
    """Initiate payment request."""
    payment_id: UUID
    return_url: Optional[str] = None


class PaymentInitiateResponse(BaseModel):
    """Initiate payment response."""
    payment_id: UUID
    client_token: Optional[str] = None
    payment_url: Optional[str] = None
    expires_at: datetime


class PaymentStatusResponse(BaseModel):
    """Payment status response."""
    payment_id: UUID
    status: PaymentStatus
    order_id: UUID
    amount: Decimal
    currency: str
    paid_at: Optional[datetime]
    failure_reason: Optional[str] = None


class PaymentWebhookRequest(BaseModel):
    """Payment webhook request (provider-specific)."""
    provider: PaymentProvider
    event_id: str
    event_type: str
    payload: dict


class RefundRequest(BaseModel):
    """Refund request."""
    payment_id: UUID
    amount: Optional[Decimal] = Field(default=None, gt=0, decimal_places=2)
    reason: str = Field(min_length=1, max_length=500)


class PaymentCreateForOrder(BaseModel):
    """Create payment for existing order."""
    order_id: UUID
    provider: PaymentProvider = PaymentProvider.DEMO
    idempotency_key: Optional[str] = None
    description: Optional[str] = None