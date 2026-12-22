"""Store schemas."""

from datetime import datetime
from typing import Optional, List
from uuid import UUID
from decimal import Decimal

from pydantic import BaseModel, Field, EmailStr, ConfigDict

from app.models.store import StoreStatus


class StoreResponse(BaseModel):
    """Store response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    code: str
    address: Optional[str]
    city: Optional[str]
    state: Optional[str]
    postal_code: Optional[str]
    country: str
    phone: Optional[str]
    email: Optional[EmailStr]
    timezone: str
    currency: str
    status: StoreStatus
    is_default: bool
    settings: Optional[dict]
    created_at: datetime
    updated_at: datetime


class StoreCreate(BaseModel):
    """Create store."""
    name: str = Field(min_length=1, max_length=200)
    code: str = Field(min_length=1, max_length=50, pattern=r"^[A-Z0-9_-]+$")
    address: Optional[str] = None
    city: Optional[str] = Field(default=None, max_length=100)
    state: Optional[str] = Field(default=None, max_length=100)
    postal_code: Optional[str] = Field(default=None, max_length=20)
    country: str = Field(default="India", max_length=100)
    phone: Optional[str] = Field(default=None, max_length=20)
    email: Optional[EmailStr] = None
    timezone: str = Field(default="Asia/Kolkata", max_length=50)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    is_default: bool = False
    settings: Optional[dict] = None


class StoreUpdate(BaseModel):
    """Update store."""
    name: Optional[str] = Field(default=None, min_length=1, max_length=200)
    address: Optional[str] = None
    city: Optional[str] = Field(default=None, max_length=100)
    state: Optional[str] = Field(default=None, max_length=100)
    postal_code: Optional[str] = Field(default=None, max_length=20)
    phone: Optional[str] = Field(default=None, max_length=20)
    email: Optional[EmailStr] = None
    timezone: Optional[str] = Field(default=None, max_length=50)
    currency: Optional[str] = Field(default=None, min_length=3, max_length=3)
    status: Optional[StoreStatus] = None
    is_default: Optional[bool] = None
    settings: Optional[dict] = None


# ============================================================================
# Store Reporting Schemas
# ============================================================================

class DashboardKPIResponse(BaseModel):
    """Dashboard key performance indicators."""
    total_sales: Decimal
    total_orders: int
    avg_order_value: Decimal
    customers_served: int
    items_sold: int
    payment_success_rate: float
    items_per_order: float
    revenue_per_customer: Decimal


class HourlySalesPoint(BaseModel):
    """Hourly sales data point."""
    hour: str
    sales: Decimal
    orders: int


class TopCategory(BaseModel):
    """Top selling category."""
    name: str
    sales: Decimal
    orders: int
    growth: Optional[float] = None


class PaymentMethodBreakdown(BaseModel):
    """Payment method breakdown."""
    method: str
    count: int
    amount: Decimal
    percentage: float


class RecentOrder(BaseModel):
    """Recent order for dashboard."""
    id: UUID
    order_number: str
    customer_name: str
    customer_email: Optional[str]
    items: int
    total: Decimal
    payment_method: Optional[str]
    payment_status: str
    order_status: str
    created_at: datetime


class StoreDashboardResponse(BaseModel):
    """Store dashboard response."""
    kpis: DashboardKPIResponse
    hourly_sales: List[HourlySalesPoint]
    top_categories: List[TopCategory]
    payment_methods: List[PaymentMethodBreakdown]
    recent_orders: List[RecentOrder]


class OrderTransactionResponse(BaseModel):
    """Order/transaction response for reports."""
    id: UUID
    order_number: str
    customer_name: str
    customer_email: Optional[str]
    customer_phone: Optional[str]
    store_id: UUID
    store_name: str
    order_status: str
    payment_status: str
    payment_method: Optional[str]
    payment_provider: Optional[str]
    items_count: int
    subtotal: Decimal
    discount_total: Decimal
    tax_total: Decimal
    total: Decimal
    currency: str
    created_at: datetime
    paid_at: Optional[datetime]


class StoreOrdersResponse(BaseModel):
    """Store orders report response."""
    items: List[OrderTransactionResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
    has_next: bool
    has_prev: bool


class PaymentTransactionResponse(BaseModel):
    """Payment transaction response."""
    id: UUID
    order_id: UUID
    order_number: str
    customer_name: str
    amount: Decimal
    currency: str
    provider: str
    method: Optional[str]
    status: str
    gateway_reference: Optional[str]
    created_at: datetime
    paid_at: Optional[datetime]
    refunded_at: Optional[datetime]
    refunded_amount: Decimal


class StoreTransactionsResponse(BaseModel):
    """Store transactions report response."""
    items: List[PaymentTransactionResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
    has_next: bool
    has_prev: bool


class RevenueOverview(BaseModel):
    """Revenue overview metrics."""
    gross_revenue: Decimal
    net_revenue: Decimal
    refunds: Decimal
    tax_collected: Decimal
    avg_daily_revenue: Decimal
    revenue_per_customer: Decimal
    revenue_per_order: Decimal


class DailyRevenuePoint(BaseModel):
    """Daily revenue data point."""
    date: str
    gross: Decimal
    net: Decimal
    refunds: Decimal
    orders: int
    tax: Decimal


class RevenueByCategory(BaseModel):
    """Revenue by category."""
    category: str
    revenue: Decimal
    orders: int
    margin: Optional[float] = None
    growth: Optional[float] = None


class RevenueByPaymentMethod(BaseModel):
    """Revenue by payment method."""
    method: str
    revenue: Decimal
    percentage: float
    fee: Decimal
    net_revenue: Decimal


class StoreRevenueResponse(BaseModel):
    """Store revenue report response."""
    overview: RevenueOverview
    daily_revenue: List[DailyRevenuePoint]
    revenue_by_category: List[RevenueByCategory]
    revenue_by_payment_method: List[RevenueByPaymentMethod]