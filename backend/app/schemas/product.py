"""Product schemas."""

from datetime import datetime
from typing import Optional, List
from uuid import UUID
from decimal import Decimal

from pydantic import BaseModel, Field, ConfigDict

from app.models.product import ProductStatus, TaxCategory


class ProductResponse(BaseModel):
    """Product response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    sku: str
    barcode: str
    name: str
    description: Optional[str]
    brand: Optional[str]
    category: Optional[str]
    subcategory: Optional[str]
    unit: str
    tax_category: TaxCategory
    tax_rate: Decimal
    status: ProductStatus
    image_url: Optional[str]
    attributes: Optional[dict]
    created_at: datetime
    updated_at: datetime


class ProductCreate(BaseModel):
    """Create product."""
    sku: str = Field(min_length=1, max_length=100, pattern=r"^[A-Z0-9_-]+$")
    barcode: str = Field(min_length=1, max_length=100)
    name: str = Field(min_length=1, max_length=200)
    description: Optional[str] = None
    brand: Optional[str] = Field(default=None, max_length=100)
    category: Optional[str] = Field(default=None, max_length=100)
    subcategory: Optional[str] = Field(default=None, max_length=100)
    unit: str = Field(default="pcs", max_length=50)
    tax_category: TaxCategory = TaxCategory.STANDARD
    image_url: Optional[str] = Field(default=None, max_length=500)
    attributes: Optional[dict] = None


class ProductUpdate(BaseModel):
    """Update product."""
    name: Optional[str] = Field(default=None, min_length=1, max_length=200)
    description: Optional[str] = None
    brand: Optional[str] = Field(default=None, max_length=100)
    category: Optional[str] = Field(default=None, max_length=100)
    subcategory: Optional[str] = Field(default=None, max_length=100)
    unit: Optional[str] = Field(default=None, max_length=50)
    tax_category: Optional[TaxCategory] = None
    status: Optional[ProductStatus] = None
    image_url: Optional[str] = Field(default=None, max_length=500)
    attributes: Optional[dict] = None


class StoreProductResponse(BaseModel):
    """Store product response with pricing and inventory."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    store_id: UUID
    product_id: UUID
    product: ProductResponse
    price: Decimal
    compare_at_price: Optional[Decimal]
    cost_price: Optional[Decimal]
    stock_quantity: int
    reserved_quantity: int
    available_quantity: int
    min_stock_level: int
    max_stock_level: Optional[int]
    is_available: bool
    is_in_stock: bool
    available_from: Optional[datetime]
    available_until: Optional[datetime]
    discount_percentage: Optional[Decimal]
    effective_price: Decimal
    created_at: datetime
    updated_at: datetime


class StoreProductCreate(BaseModel):
    """Create store product pricing/inventory."""
    product_id: UUID
    price: Decimal = Field(ge=0, decimal_places=2)
    compare_at_price: Optional[Decimal] = Field(default=None, ge=0, decimal_places=2)
    cost_price: Optional[Decimal] = Field(default=None, ge=0, decimal_places=2)
    stock_quantity: int = Field(default=0, ge=0)
    min_stock_level: int = Field(default=0, ge=0)
    max_stock_level: Optional[int] = Field(default=None, ge=0)
    is_available: bool = True
    available_from: Optional[datetime] = None
    available_until: Optional[datetime] = None


class StoreProductUpdate(BaseModel):
    """Update store product pricing/inventory."""
    price: Optional[Decimal] = Field(default=None, ge=0, decimal_places=2)
    compare_at_price: Optional[Decimal] = Field(default=None, ge=0, decimal_places=2)
    cost_price: Optional[Decimal] = Field(default=None, ge=0, decimal_places=2)
    stock_quantity: Optional[int] = Field(default=None, ge=0)
    min_stock_level: Optional[int] = Field(default=None, ge=0)
    max_stock_level: Optional[int] = Field(default=None, ge=0)
    is_available: Optional[bool] = None
    available_from: Optional[datetime] = None
    available_until: Optional[datetime] = None


class BarcodeLookupResponse(BaseModel):
    """Barcode lookup response."""
    product: Optional[ProductResponse] = None
    store_product: Optional[StoreProductResponse] = None
    found: bool