"""API dependencies for authentication, authorization, and common parameters."""

from datetime import datetime
from typing import Optional, List
from uuid import UUID
from fastapi import Depends, Header, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.security import decode_token, TokenPayload
from app.core.exceptions import UnauthorizedException, ForbiddenException, NotFoundException
from app.models.user import User, UserStatus, RoleName, Role
from app.models.store import Store
from app.models.device import Device, DeviceStatus


async def get_current_user(
    request: Request,
    authorization: Optional[str] = Header(None),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Get current authenticated user from JWT token."""
    if not authorization:
        raise UnauthorizedException("Missing authorization header")

    try:
        scheme, token = authorization.split()
        if scheme.lower() != "bearer":
            raise UnauthorizedException("Invalid authentication scheme")
    except ValueError:
        raise UnauthorizedException("Invalid authorization header format")

    try:
        payload = decode_token(token)
    except ValueError as e:
        raise UnauthorizedException(str(e))

    if payload.type != "access":
        raise UnauthorizedException("Invalid token type")

    # Get user from database
    result = await db.execute(
        select(User).where(User.id == UUID(payload.sub))
    )
    user = result.scalar_one_or_none()

    if not user:
        raise UnauthorizedException("User not found")

    if user.status != UserStatus.ACTIVE:
        raise UnauthorizedException(f"Account is {user.status.value}")

    # Attach token payload to request state for later use
    request.state.token_payload = payload
    request.state.current_user = user

    return user


async def get_current_user_optional(
    request: Request,
    authorization: Optional[str] = Header(None),
    db: AsyncSession = Depends(get_db),
) -> Optional[User]:
    """Get current user if authenticated, otherwise None."""
    if not authorization:
        return None

    try:
        return await get_current_user(request, authorization, db)
    except (UnauthorizedException, ValueError):
        return None


def require_roles(*required_roles: RoleName):
    """Dependency factory for role-based access control using primary role."""
    async def role_checker(
        current_user: User = Depends(get_current_user),
        db: AsyncSession = Depends(get_db),
    ) -> User:
        # Get user's primary role
        if current_user.role_id:
            result = await db.execute(
                select(Role.name).where(Role.id == current_user.role_id)
            )
            primary_role = result.scalar_one_or_none()
            user_roles = [primary_role] if primary_role else []
        else:
            user_roles = []

        # Check if user has any of the required roles
        if not any(role in user_roles for role in required_roles):
            raise ForbiddenException(
                f"Required role(s): {', '.join(r.value for r in required_roles)}"
            )

        return current_user

    return role_checker


def require_store_access(
    store_id_param: str = "store_id",
    allow_admin: bool = True,
):
    """Dependency factory for store-scoped access control using primary role/store."""
    async def store_checker(
        request: Request,
        current_user: User = Depends(get_current_user),
        db: AsyncSession = Depends(get_db),
    ) -> User:
        # Get store_id from path or query params
        store_id_str = request.path_params.get(store_id_param) or request.query_params.get(store_id_param)
        if not store_id_str:
            raise ForbiddenException("Store context required")

        try:
            store_id = UUID(store_id_str)
        except ValueError:
            raise ForbiddenException("Invalid store ID")

        # Get user's primary role and store
        primary_role = None
        if current_user.role_id:
            result = await db.execute(
                select(Role.name).where(Role.id == current_user.role_id)
            )
            primary_role = result.scalar_one_or_none()

        # Check if user has admin role (global access)
        if allow_admin and primary_role == RoleName.ADMIN:
            return current_user

        # Check if user's primary store matches requested store
        if current_user.store_id != store_id:
            raise ForbiddenException("Access denied for this store")

        # Store store_id in request state
        request.state.store_id = store_id

        return current_user

    return store_checker


async def get_current_store(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Store:
    """Get current store from request context or user's primary store."""
    store_id = getattr(request.state, "store_id", None)

    if not store_id:
        # Try to get from token payload
        token_payload = getattr(request.state, "token_payload", None)
        if token_payload and token_payload.store_id:
            store_id = UUID(token_payload.store_id)

    if not store_id:
        # Get user's primary store
        store_id = current_user.store_id

    if not store_id:
        raise ForbiddenException("No store context available")

    result = await db.execute(select(Store).where(Store.id == store_id))
    store = result.scalar_one_or_none()

    if not store:
        raise NotFoundException("Store", store_id)

    return store


async def get_current_device(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> Device:
    """Authenticate device via API key."""
    auth_header = request.headers.get("X-Device-Auth")
    if not auth_header:
        raise UnauthorizedException("Missing device authentication")

    try:
        device_id, api_key = auth_header.split(":", 1)
    except ValueError:
        raise UnauthorizedException("Invalid device authentication format")

    from app.core.security import hash_checkout_token
    api_key_hash = hash_checkout_token(api_key)  # Reuse SHA-256 hashing

    result = await db.execute(
        select(Device)
        .where(Device.device_id == device_id, Device.api_key_hash == api_key_hash)
    )
    device = result.scalar_one_or_none()

    if not device:
        raise UnauthorizedException("Invalid device credentials")

    if device.status != DeviceStatus.ACTIVE:
        raise UnauthorizedException(f"Device is {device.status.value}")

    # Update last seen
    device.last_seen_at = datetime.utcnow()
    device.last_ip = request.client.host if request.client else None
    await db.commit()

    request.state.device = device
    return device


async def require_security_staff(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Verify current user is security staff with store scope using primary role."""
    # Get user's primary role
    primary_role = None
    if current_user.role_id:
        result = await db.execute(
            select(Role.name).where(Role.id == current_user.role_id)
        )
        primary_role = result.scalar_one_or_none()

    is_security = primary_role == RoleName.SECURITY
    is_admin = primary_role == RoleName.ADMIN

    if not (is_security or is_admin):
        raise ForbiddenException("Security staff access required")

    # For security staff, store scope is their primary store
    # For admin, no store restriction
    if is_security and current_user.store_id:
        current_user._security_store_ids = {current_user.store_id}
    else:
        current_user._security_store_ids = set()

    current_user._is_admin = is_admin

    return current_user


async def require_staff_access(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Verify current user has staff role (security, admin, product_manager, store_manager) using primary role."""
    primary_role = None
    if current_user.role_id:
        result = await db.execute(
            select(Role.name).where(Role.id == current_user.role_id)
        )
        primary_role = result.scalar_one_or_none()

    staff_roles = {RoleName.SECURITY, RoleName.ADMIN, RoleName.PRODUCT_MANAGER, RoleName.STORE_MANAGER}
    if primary_role not in staff_roles:
        raise ForbiddenException("Staff access required")

    # Attach store scope for non-admin staff
    if primary_role != RoleName.ADMIN and current_user.store_id:
        current_user._staff_store_ids = {current_user.store_id}
    else:
        current_user._staff_store_ids = set()

    current_user._primary_role = primary_role
    current_user._is_admin = (primary_role == RoleName.ADMIN)

    return current_user


# Common role dependencies
require_customer = require_roles(RoleName.CUSTOMER)
require_security = require_roles(RoleName.SECURITY)
require_admin = require_roles(RoleName.ADMIN)
require_product_manager = require_roles(RoleName.PRODUCT_MANAGER)
require_store_manager = require_roles(RoleName.STORE_MANAGER)

# Staff roles (security + admin + managers)
require_staff = require_roles(
    RoleName.SECURITY,
    RoleName.ADMIN,
    RoleName.PRODUCT_MANAGER,
    RoleName.STORE_MANAGER,
)

# Management roles (admin + managers)
require_management = require_roles(
    RoleName.ADMIN,
    RoleName.PRODUCT_MANAGER,
    RoleName.STORE_MANAGER,
)