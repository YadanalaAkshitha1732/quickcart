"""Security utilities: password hashing, JWT tokens, token generation."""

import secrets
import hashlib
from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any, List
from uuid import UUID
from cryptography.fernet import Fernet

from jose import jwt, JWTError
from passlib.context import CryptContext
from pydantic import BaseModel

from app.core.config import settings


# Password hashing context using bcrypt
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto", bcrypt__rounds=settings.PASSWORD_HASH_ROUNDS)


class TokenPayload(BaseModel):
    """JWT token payload structure."""
    sub: str  # user ID
    email: str
    roles: List[str]
    store_id: Optional[str] = None  # UUID as string
    exp: int
    iat: int
    type: str  # "access" or "refresh"
    jti: str  # unique token identifier


class TokenData(BaseModel):
    """Decoded token data for dependency injection."""
    user_id: UUID
    email: str
    roles: List[str]
    store_id: Optional[UUID] = None
    token_type: str
    jti: str


def hash_password(password: str) -> str:
    """Hash a password using bcrypt."""
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain password against a bcrypt hash."""
    return pwd_context.verify(plain_password, hashed_password)


def create_access_token(
    user_id: UUID,
    email: str,
    roles: List[str],
    store_id: Optional[UUID] = None,
    expires_delta: Optional[timedelta] = None,
) -> str:
    """Create a short-lived JWT access token."""
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)

    now = datetime.now(timezone.utc)
    jti = secrets.token_urlsafe(16)

    payload = {
        "sub": str(user_id),
        "email": email,
        "roles": roles,
        "store_id": str(store_id) if store_id else None,
        "exp": int(expire.timestamp()),
        "iat": int(now.timestamp()),
        "type": "access",
        "jti": jti,
    }

    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_refresh_token(
    user_id: UUID,
    email: str,
    roles: List[str],
    store_id: Optional[UUID] = None,
) -> str:
    """Create a long-lived JWT refresh token."""
    expire = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    now = datetime.now(timezone.utc)
    jti = secrets.token_urlsafe(16)

    payload = {
        "sub": str(user_id),
        "email": email,
        "roles": roles,
        "store_id": str(store_id) if store_id else None,
        "exp": int(expire.timestamp()),
        "iat": int(now.timestamp()),
        "type": "refresh",
        "jti": jti,
    }

    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> TokenPayload:
    """Decode and validate a JWT token."""
    try:
        payload = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.ALGORITHM],
        )
        return TokenPayload(**payload)
    except JWTError as e:
        raise ValueError(f"Invalid token: {str(e)}")


def decode_token_unsafe(token: str) -> Optional[Dict[str, Any]]:
    """Decode token without verification (for debugging/logging)."""
    try:
        return jwt.decode(token, options={"verify_signature": False})
    except JWTError:
        return None


def generate_checkout_token() -> str:
    """Generate a cryptographically secure random token for checkout passes."""
    return secrets.token_urlsafe(settings.CHECKOUT_PASS_TOKEN_LENGTH)


def hash_checkout_token(token: str) -> str:
    """Hash a checkout token for storage (using SHA-256)."""
    return hashlib.sha256(token.encode()).hexdigest()


def verify_checkout_token(token: str, token_hash: str) -> bool:
    """Verify a checkout token against its hash."""
    return hash_checkout_token(token) == token_hash


def generate_idempotency_key() -> str:
    """Generate a unique idempotency key for payment operations."""
    return secrets.token_urlsafe(32)


def generate_invoice_number() -> str:
    """Generate a unique invoice number."""
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    random_suffix = secrets.token_hex(4).upper()
    return f"INV-{timestamp}-{random_suffix}"


def generate_order_number() -> str:
    """Generate a unique order number."""
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    random_suffix = secrets.token_hex(3).upper()
    return f"ORD-{timestamp}-{random_suffix}"


def generate_correlation_id() -> str:
    """Generate a correlation ID for request tracing."""
    return secrets.token_urlsafe(16)


# Token encryption for checkout passes
def _get_fernet() -> Fernet:
    """Get Fernet cipher for token encryption using a derived key from SECRET_KEY."""
    # Derive a 32-byte key from SECRET_KEY for Fernet (which needs 32 bytes)
    key = hashlib.sha256(settings.SECRET_KEY.encode()).digest()
    import base64
    return Fernet(base64.urlsafe_b64encode(key))


def encrypt_checkout_token(token: str) -> str:
    """Encrypt a checkout token for storage."""
    fernet = _get_fernet()
    return fernet.encrypt(token.encode()).decode()


def decrypt_checkout_token(encrypted_token: str) -> str:
    """Decrypt a checkout token from storage."""
    fernet = _get_fernet()
    return fernet.decrypt(encrypted_token.encode()).decode()