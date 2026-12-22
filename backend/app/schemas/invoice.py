"""Invoice schemas."""

from datetime import datetime
from typing import Optional, List
from uuid import UUID
from decimal import Decimal

from pydantic import BaseModel, Field, ConfigDict


class InvoiceItemResponse(BaseModel):
    """Invoice item response."""
    model_config = ConfigDict(from_attributes=True)

    product_sku: str
    product_barcode: str
    product_name: str
    product_unit: str
    product_brand: Optional[str]
    product_category: Optional[str]
    unit_price: Decimal
    compare_at_price: Optional[Decimal]
    quantity: int
    discount_per_item: Decimal
    tax_rate: Decimal
    tax_amount: Decimal
    line_total: Decimal


class InvoiceResponse(BaseModel):
    """Invoice response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    invoice_number: str
    order_id: UUID
    customer_name: str
    customer_email: Optional[str]
    customer_phone: Optional[str]
    store_name: str
    store_address: Optional[str]
    store_gstin: Optional[str]
    subtotal: Decimal
    discount_total: Decimal
    tax_total: Decimal
    total: Decimal
    currency: str
    payment_method: Optional[str]
    payment_reference: Optional[str]
    items: List[InvoiceItemResponse]
    issued_at: datetime
    created_at: datetime