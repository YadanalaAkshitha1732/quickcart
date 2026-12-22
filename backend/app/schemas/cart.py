"""Cart schemas."""

from datetime import datetime
from typing import Optional, List
from uuid import UUID
from decimal import Decimal

from pydantic import BaseModel, Field, ConfigDict

from app.models.cart import CartStatus
from app.schemas.product import StoreProductResponse


class CartItemResponse(BaseModel):
    """Cart item response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    cart_id: UUID
    store_product_id: UUID
    quantity: int
    unit_price: Decimal
    line_total: Decimal
    store_product: StoreProductResponse
    added_at: datetime
    updated_at: datetime


class CartItemCreate(BaseModel):
    """Add item to cart."""
    store_product_id: UUID
    quantity: int = Field(default=1, ge=1, le=999)


class CartItemUpdate(BaseModel):
    """Update cart item quantity."""
    quantity: int = Field(ge=1, le=999)


class CartSummary(BaseModel):
    """Cart summary with totals."""
    item_count: int
    subtotal: Decimal
    discount_total: Decimal
    estimated_tax: Decimal
    estimated_total: Decimal
    currency: str = "INR"


class CartResponse(BaseModel):
    """Cart response with items and totals."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    customer_id: UUID
    store_id: UUID
    status: CartStatus
    session_id: Optional[str]
    expires_at: Optional[datetime]
    items: List[CartItemResponse] = []
    summary: CartSummary
    created_at: datetime
    updated_at: datetime