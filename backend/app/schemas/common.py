"""Common schemas for pagination, responses, errors."""

from datetime import datetime
from typing import Generic, TypeVar, Optional, List, Any
from uuid import UUID
from decimal import Decimal

from pydantic import BaseModel, Field, ConfigDict


T = TypeVar("T")


class PaginatedResponse(BaseModel, Generic[T]):
    """Paginated list response."""
    model_config = ConfigDict(from_attributes=True)

    items: List[T]
    total: int
    page: int
    page_size: int
    total_pages: int
    has_next: bool
    has_prev: bool


class MessageResponse(BaseModel):
    """Simple message response."""
    message: str
    success: bool = True


class ErrorResponse(BaseModel):
    """Error response."""
    error: dict


class HealthResponse(BaseModel):
    """Health check response."""
    status: str
    version: str
    environment: str
    timestamp: datetime
    database: str
    redis: Optional[str] = None


# Query parameters
class PaginationParams(BaseModel):
    """Pagination query parameters."""
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size


class SortParams(BaseModel):
    """Sorting query parameters."""
    sort_by: Optional[str] = None
    sort_order: str = Field(default="desc", pattern="^(asc|desc)$")


class DateRangeParams(BaseModel):
    """Date range query parameters."""
    date_from: Optional[datetime] = None
    date_to: Optional[datetime] = None


# Common filters
class StoreScopeParams(BaseModel):
    """Store scope parameter for multi-store queries."""
    store_id: Optional[UUID] = None


# Money handling
class MoneyField(BaseModel):
    """Money field with currency."""
    amount: Decimal = Field(ge=0, decimal_places=2)
    currency: str = Field(default="INR", min_length=3, max_length=3)

    def __str__(self) -> str:
        return f"{self.amount} {self.currency}"


# Base models with common config
class BaseSchema(BaseModel):
    """Base schema with common config."""
    model_config = ConfigDict(
        from_attributes=True,
        populate_by_name=True,
        str_strip_whitespace=True,
    )


class TimestampMixin(BaseModel):
    """Mixin for created/updated timestamps."""
    created_at: datetime
    updated_at: datetime


class IDMixin(BaseModel):
    """Mixin for UUID ID."""
    id: UUID