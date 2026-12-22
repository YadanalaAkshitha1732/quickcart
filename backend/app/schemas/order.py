"""Order schemas."""

from datetime import datetime
from typing import Optional, List
from uuid import UUID
from decimal import Decimal

from pydantic import BaseModel, Field, ConfigDict

from app.models.order import OrderStatus
from app.schemas.product import ProductResponse


class OrderItemResponse(BaseModel):
    """Order item response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    order_id: UUID
    product_id: UUID
    store_product_id: UUID
    product_sku: str
    product_barcode: str
    product_name: str
    product_unit: str
    product_brand: Optional[str]
    product_category: Optional[str]
    product_tax_category: str
    unit_price: Decimal
    compare_at_price: Optional[Decimal]
    quantity: int
    discount_per_item: Decimal
    tax_rate: Decimal
    tax_amount: Decimal
    line_total: Decimal
    created_at: datetime


class OrderResponse(BaseModel):
    """Order response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    order_number: str
    customer_id: UUID
    store_id: UUID
    status: OrderStatus
    subtotal: Decimal
    discount_total: Decimal
    tax_total: Decimal
    total: Decimal
    currency: str
    notes: Optional[str]
    paid_at: Optional[datetime]
    cancelled_at: Optional[datetime]
    cancelled_reason: Optional[str]
    items: List[OrderItemResponse] = []
    created_at: datetime
    updated_at: datetime


class OrderSummary(BaseModel):
    """Order summary for lists."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    order_number: str
    status: OrderStatus
    total: Decimal
    currency: str
    item_count: int
    created_at: datetime
    paid_at: Optional[datetime]


class OrderCreate(BaseModel):
    """Create order (from cart)."""
    store_id: UUID
    notes: Optional[str] = None


class CheckoutRequest(BaseModel):
    """Checkout request."""
    store_id: UUID
    idempotency_key: Optional[str] = None
    notes: Optional[str] = None


class CheckoutResponse(BaseModel):
    """Checkout response with payment info."""
    order: OrderResponse
    payment_id: UUID
    payment_client_token: Optional[str] = None  # For payment provider SDK
    payment_url: Optional[str] = None  # Redirect URL for payment
    requires_payment: bool = True


class RetryPaymentRequest(BaseModel):
    """Retry payment request for existing pending order."""
    store_id: UUID
    idempotency_key: Optional[str] = None


class RetryPaymentResponse(BaseModel):
    """Retry payment response with payment info."""
    order: OrderResponse
    payment_id: UUID
    payment_client_token: Optional[str] = None
    payment_url: Optional[str] = None
    requires_payment: bool = True


class CheckoutPassResponse(BaseModel):
    """Checkout pass response with QR code info."""
    order_id: UUID
    order_number: str
    token: Optional[str] = None  # The actual token (only returned once on payment success)
    qr_code_url: str  # URL to get QR code image
    status: str
    expires_at: datetime
    invoice_number: Optional[str] = None
    issued_at: datetime