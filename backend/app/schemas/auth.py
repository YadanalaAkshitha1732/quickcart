"""Auth schemas."""

from datetime import datetime
from typing import Optional, List
from uuid import UUID

from pydantic import BaseModel, Field, EmailStr, ConfigDict

from app.schemas.user import UserResponse
from app.models.user import RoleName


class Token(BaseModel):
    """Token response."""
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int  # seconds


class TokenPayload(BaseModel):
    """Decoded token payload."""
    sub: str
    email: str
    roles: List[str]
    store_id: Optional[UUID] = None
    exp: int
    iat: int
    type: str
    jti: str


class LoginRequest(BaseModel):
    """Login request."""
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    remember_me: bool = False


class LoginResponse(BaseModel):
    """Login response."""
    model_config = ConfigDict(use_enum_values=True)

    user: UserResponse
    roles: List[RoleName] = []
    tokens: Token


class RegisterRequest(BaseModel):
    """Registration request."""
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    phone: Optional[str] = Field(default=None, pattern=r"^\+?[1-9]\d{1,14}$")


class RegisterResponse(BaseModel):
    """Registration response."""
    user: UserResponse
    tokens: Token
    message: str = "Registration successful. Please verify your email."


class RefreshTokenRequest(BaseModel):
    """Refresh token request."""
    refresh_token: str


class ChangePasswordRequest(BaseModel):
    """Change password request."""
    current_password: str = Field(min_length=8, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class ForgotPasswordRequest(BaseModel):
    """Forgot password request."""
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    """Reset password request."""
    token: str
    new_password: str = Field(min_length=8, max_length=128)