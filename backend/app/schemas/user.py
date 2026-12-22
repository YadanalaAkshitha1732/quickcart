"""User and Role schemas."""

from datetime import datetime
from typing import Optional, List
from uuid import UUID

from pydantic import BaseModel, Field, EmailStr, ConfigDict, computed_field

from app.models.user import UserStatus, RoleName


class RoleResponse(BaseModel):
    """Role response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: RoleName
    description: Optional[str]
    created_at: datetime


class UserRoleCreate(BaseModel):
    """Create user-role assignment."""
    role_name: RoleName
    store_id: Optional[UUID] = None


class UserRoleResponse(BaseModel):
    """User-role assignment response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    role_id: UUID
    role_name: RoleName
    store_id: Optional[UUID]
    store_name: Optional[str] = None
    assigned_by: Optional[UUID]
    assigned_at: datetime


class UserResponse(BaseModel):
    """User response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: EmailStr
    phone: Optional[str]
    first_name: str
    last_name: str
    full_name: str
    status: UserStatus
    email_verified: bool
    phone_verified: bool
    last_login_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime
    # roles not included by default to avoid lazy loading issues
    # Use separate endpoint /me/roles for role details


class UserWithRolesResponse(UserResponse):
    """User response with roles included."""
    model_config = ConfigDict(from_attributes=True, serialize_defaults=True)

    roles: List[RoleName] = []


class UserRoleDetail(BaseModel):
    """Detailed user-role assignment for admin user list."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    role_id: UUID
    name: RoleName
    store_id: Optional[UUID] = None
    store_name: Optional[str] = None


class AdminUserResponse(UserResponse):
    """User response for admin list with primary role and store assignment."""
    model_config = ConfigDict(from_attributes=True, serialize_defaults=True)

    role_id: Optional[UUID] = None
    role_name: Optional[RoleName] = None
    store_id: Optional[UUID] = None
    store_name: Optional[str] = None

    @computed_field
    @property
    def is_active(self) -> bool:
        """Frontend compatibility: boolean is_active from status."""
        return self.status == UserStatus.ACTIVE


class UserCreate(BaseModel):
    """Create user (admin)."""
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    phone: Optional[str] = Field(default=None, pattern=r"^\+?[1-9]\d{1,14}$")
    role_id: Optional[UUID] = None
    role_name: Optional[RoleName] = None
    store_id: Optional[UUID] = None


class UserUpdate(BaseModel):
    """Update user."""
    first_name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    last_name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    phone: Optional[str] = Field(default=None, pattern=r"^\+?[1-9]\d{1,14}$")
    status: Optional[UserStatus] = None
    email_verified: Optional[bool] = None
    phone_verified: Optional[bool] = None
    role_id: Optional[UUID] = None
    role_name: Optional[RoleName] = None
    store_id: Optional[UUID] = None