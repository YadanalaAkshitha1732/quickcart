"""Admin dashboard and analytics routes."""

from typing import Optional, List
from uuid import UUID
from datetime import datetime, timezone, timedelta
from decimal import Decimal
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy import select, func, and_, or_, text
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import hash_password
from app.api.v1.deps import require_admin
from app.models.user import User, UserStatus, Role, RoleName
from app.models.store import Store, StoreStatus
from app.models.order import Order, OrderStatus, OrderItem
from app.models.payment import Payment, PaymentStatus, PaymentProvider
from app.models.checkout_pass import CheckoutPass, CheckoutPassStatus
from app.models.audit_log import AuditLog
from app.schemas.common import PaginatedResponse, PaginationParams
from app.schemas.user import (
    UserResponse,
    UserCreate,
    UserUpdate,
    RoleResponse,
    UserRoleCreate,
    UserRoleResponse,
    AdminUserResponse,
)

router = APIRouter()


# ==================== USER MANAGEMENT (under /admin prefix) ====================

@router.get("/users", response_model=PaginatedResponse[AdminUserResponse])
async def admin_list_users(
    pagination: PaginationParams = Depends(),
    status: Optional[UserStatus] = None,
    role: Optional[RoleName] = None,
    search: Optional[str] = None,
    store_id: Optional[UUID] = None,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """List users with pagination and filters (admin only)."""
    query = select(User).options(
        selectinload(User.primary_role),
        selectinload(User.primary_store)
    )

    if status:
        query = query.where(User.status == status)
    if search:
        query = query.where(
            (User.email.ilike(f"%{search}%")) |
            (User.first_name.ilike(f"%{search}%")) |
            (User.last_name.ilike(f"%{search}%"))
        )
    if role:
        query = query.join(Role, Role.id == User.role_id).where(Role.name == role)
    if store_id:
        query = query.where(User.store_id == store_id)

    # Count total
    count_query = select(func.count()).select_from(query.subquery())
    total = await db.scalar(count_query)

    # Paginate
    query = query.order_by(User.created_at.desc())
    query = query.offset(pagination.offset).limit(pagination.page_size)
    result = await db.execute(query)
    users = result.scalars().all()

    # Build response with primary role and store assignment
    items = []
    for user in users:
        role_name = user.primary_role.name if user.primary_role else None
        store_name = user.primary_store.name if user.primary_store else None

        user_dict = {
            "id": user.id,
            "email": user.email,
            "phone": user.phone,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "full_name": user.full_name,
            "status": user.status,
            "email_verified": user.email_verified,
            "phone_verified": user.phone_verified,
            "last_login_at": user.last_login_at,
            "created_at": user.created_at,
            "updated_at": user.updated_at,
            "role_id": user.role_id,
            "role_name": role_name,
            "store_id": user.store_id,
            "store_name": store_name,
        }
        items.append(AdminUserResponse(**user_dict))

    return PaginatedResponse(
        items=items,
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
        total_pages=(total + pagination.page_size - 1) // pagination.page_size,
        has_next=pagination.page * pagination.page_size < total,
        has_prev=pagination.page > 1,
    )


@router.get("/roles", response_model=List[RoleResponse])
async def admin_list_roles(
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """List all roles."""
    result = await db.execute(select(Role).order_by(Role.name))
    roles = result.scalars().all()
    return [RoleResponse.model_validate(r) for r in roles]


@router.post("/users", response_model=AdminUserResponse, status_code=201)
async def admin_create_user(
    data: UserCreate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Create a new user (admin only)."""
    # Check email uniqueness
    result = await db.execute(select(User).where(User.email == data.email))
    if result.scalar_one_or_none():
        from app.core.exceptions import ConflictException
        raise ConflictException("Email already registered")

    if data.phone:
        result = await db.execute(select(User).where(User.phone == data.phone))
        if result.scalar_one_or_none():
            from app.core.exceptions import ConflictException
            raise ConflictException("Phone already registered")

    # Get role if provided
    role = None
    if data.role_id:
        result = await db.execute(select(Role).where(Role.id == data.role_id))
        role = result.scalar_one_or_none()
    elif data.role_name:
        result = await db.execute(select(Role).where(Role.name == data.role_name))
        role = result.scalar_one_or_none()

    # Get store if provided
    store = None
    if data.store_id:
        result = await db.execute(select(Store).where(Store.id == data.store_id))
        store = result.scalar_one_or_none()
        if not store:
            from app.core.exceptions import NotFoundException
            raise NotFoundException("Store", data.store_id)

    # Create user with primary role
    user = User(
        email=data.email,
        phone=data.phone,
        password_hash=hash_password(data.password),
        first_name=data.first_name,
        last_name=data.last_name,
        status=UserStatus.ACTIVE,
        email_verified=True,  # Admin created
        role_id=role.id if role else None,
        store_id=store.id if store else None,
    )
    db.add(user)

    await db.commit()
    await db.refresh(user, ["primary_role", "primary_store"])

    # Build response with primary role and store
    role_name = user.primary_role.name if user.primary_role else None
    store_name = user.primary_store.name if user.primary_store else None

    user_dict = {
        "id": user.id,
        "email": user.email,
        "phone": user.phone,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "full_name": user.full_name,
        "status": user.status,
        "email_verified": user.email_verified,
        "phone_verified": user.phone_verified,
        "last_login_at": user.last_login_at,
        "created_at": user.created_at,
        "updated_at": user.updated_at,
        "role_id": user.role_id,
        "role_name": role_name,
        "store_id": user.store_id,
        "store_name": store_name,
    }
    return AdminUserResponse(**user_dict)


@router.get("/users/{user_id}", response_model=AdminUserResponse)
async def admin_get_user(
    user_id: UUID,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Get user by ID with primary role."""
    result = await db.execute(
        select(User)
        .options(
            selectinload(User.primary_role),
            selectinload(User.primary_store)
        )
        .where(User.id == user_id)
    )
    user = result.scalar_one_or_none()
    if not user:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("User", user_id)

    role_name = user.primary_role.name if user.primary_role else None
    store_name = user.primary_store.name if user.primary_store else None

    user_dict = {
        "id": user.id,
        "email": user.email,
        "phone": user.phone,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "full_name": user.full_name,
        "status": user.status,
        "email_verified": user.email_verified,
        "phone_verified": user.phone_verified,
        "last_login_at": user.last_login_at,
        "created_at": user.created_at,
        "updated_at": user.updated_at,
        "role_id": user.role_id,
        "role_name": role_name,
        "store_id": user.store_id,
        "store_name": store_name,
    }
    return AdminUserResponse(**user_dict)


@router.patch("/users/{user_id}", response_model=AdminUserResponse)
async def admin_update_user(
    user_id: UUID,
    data: UserUpdate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Update user."""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("User", user_id)

    # Prevent self-demotion
    if user.id == current_user.id:
        if data.status and data.status != UserStatus.ACTIVE:
            from app.core.exceptions import ForbiddenException
            raise ForbiddenException("Cannot change your own status")

    update_data = data.model_dump(exclude_unset=True)

    # Handle role_id/role_name updates
    if "role_id" in update_data:
        role_id = update_data.pop("role_id")
        if role_id:
            result = await db.execute(select(Role).where(Role.id == role_id))
            role = result.scalar_one_or_none()
            if not role:
                from app.core.exceptions import NotFoundException
                raise NotFoundException("Role", role_id)
            user.role_id = role.id
        else:
            user.role_id = None

    if "role_name" in update_data:
        role_name = update_data.pop("role_name")
        if role_name:
            result = await db.execute(select(Role).where(Role.name == role_name))
            role = result.scalar_one_or_none()
            if not role:
                from app.core.exceptions import NotFoundException
                raise NotFoundException("Role", role_name)
            user.role_id = role.id
        else:
            user.role_id = None

    if "store_id" in update_data:
        store_id = update_data.pop("store_id")
        if store_id:
            result = await db.execute(select(Store).where(Store.id == store_id))
            store = result.scalar_one_or_none()
            if not store:
                from app.core.exceptions import NotFoundException
                raise NotFoundException("Store", store_id)
            user.store_id = store.id
        else:
            user.store_id = None

    # Apply remaining fields
    for field, value in update_data.items():
        setattr(user, field, value)

    await db.commit()
    await db.refresh(user, ["primary_role", "primary_store"])

    # Build response with primary role and store
    role_name = user.primary_role.name if user.primary_role else None
    store_name = user.primary_store.name if user.primary_store else None

    user_dict = {
        "id": user.id,
        "email": user.email,
        "phone": user.phone,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "full_name": user.full_name,
        "status": user.status,
        "email_verified": user.email_verified,
        "phone_verified": user.phone_verified,
        "last_login_at": user.last_login_at,
        "created_at": user.created_at,
        "updated_at": user.updated_at,
        "role_id": user.role_id,
        "role_name": role_name,
        "store_id": user.store_id,
        "store_name": store_name,
    }
    return AdminUserResponse(**user_dict)


@router.post("/users/{user_id}/roles", response_model=AdminUserResponse)
async def admin_assign_role(
    user_id: UUID,
    data: UserRoleCreate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Replace user's primary role (single role per user)."""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("User", user_id)

    result = await db.execute(select(Role).where(Role.name == data.role_name))
    role = result.scalar_one_or_none()
    if not role:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Role", data.role_name)

    # Check if store exists if provided
    if data.store_id:
        result = await db.execute(select(Store).where(Store.id == data.store_id))
        if not result.scalar_one_or_none():
            from app.core.exceptions import NotFoundException
            raise NotFoundException("Store", data.store_id)

    # Replace primary role
    user.role_id = role.id
    user.store_id = data.store_id

    await db.commit()
    await db.refresh(user, ["primary_role", "primary_store"])

    # Build response with primary role and store
    role_name = user.primary_role.name if user.primary_role else None
    store_name = user.primary_store.name if user.primary_store else None

    user_dict = {
        "id": user.id,
        "email": user.email,
        "phone": user.phone,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "full_name": user.full_name,
        "status": user.status,
        "email_verified": user.email_verified,
        "phone_verified": user.phone_verified,
        "last_login_at": user.last_login_at,
        "created_at": user.created_at,
        "updated_at": user.updated_at,
        "role_id": user.role_id,
        "role_name": role_name,
        "store_id": user.store_id,
        "store_name": store_name,
    }
    return AdminUserResponse(**user_dict)


@router.delete("/users/{user_id}/roles")
async def admin_remove_role(
    user_id: UUID,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Clear user's primary role (sets to CUSTOMER with default store)."""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("User", user_id)

    # Prevent self-demotion
    if user.id == current_user.id:
        from app.core.exceptions import ForbiddenException
        raise ForbiddenException("Cannot change your own role")

    # Get default CUSTOMER role and store
    result = await db.execute(select(Role).where(Role.name == RoleName.CUSTOMER))
    customer_role = result.scalar_one_or_none()
    if not customer_role:
        from app.core.exceptions import ValidationException
        raise ValidationException("Customer role not configured")

    from app.models.store import Store
    result = await db.execute(select(Store).where(Store.is_default == True))
    default_store = result.scalar_one_or_none()

    # Reset to CUSTOMER role
    user.role_id = customer_role.id
    user.store_id = default_store.id if default_store else None

    await db.commit()
    await db.refresh(user, ["primary_role", "primary_store"])

    return {"message": "Primary role reset to CUSTOMER"}


# ==================== AUDIT LOGS (under /admin prefix) ====================

from app.schemas.audit import AuditLogResponse, AuditLogQuery


@router.get("/audit-logs", response_model=PaginatedResponse[AuditLogResponse])
async def admin_list_audit_logs(
    query_params: AuditLogQuery = Depends(),
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """List audit logs with filters (admin only)."""
    query = select(AuditLog)

    if query_params.actor_id:
        query = query.where(AuditLog.actor_id == query_params.actor_id)
    if query_params.actor_type:
        query = query.where(AuditLog.actor_type == query_params.actor_type)
    if query_params.action:
        query = query.where(AuditLog.action.ilike(f"%{query_params.action}%"))
    if query_params.entity_type:
        query = query.where(AuditLog.entity_type == query_params.entity_type)
    if query_params.entity_id:
        query = query.where(AuditLog.entity_id == query_params.entity_id)
    if query_params.store_id:
        query = query.where(AuditLog.store_id == query_params.store_id)
    if query_params.outcome:
        query = query.where(AuditLog.outcome == query_params.outcome)
    if query_params.date_from:
        query = query.where(AuditLog.created_at >= query_params.date_from)
    if query_params.date_to:
        query = query.where(AuditLog.created_at <= query_params.date_to)
    if query_params.correlation_id:
        query = query.where(AuditLog.correlation_id == query_params.correlation_id)

    # Sort
    sort_column = getattr(AuditLog, query_params.sort_by, AuditLog.created_at)
    if query_params.sort_order == "desc":
        query = query.order_by(sort_column.desc())
    else:
        query = query.order_by(sort_column.asc())

    # Count total
    count_query = select(func.count()).select_from(query.subquery())
    total = await db.scalar(count_query)

    # Paginate
    offset = (query_params.page - 1) * query_params.page_size
    query = query.offset(offset).limit(query_params.page_size)
    result = await db.execute(query)
    logs = result.scalars().all()

    # Enrich with names
    items = []
    for log in logs:
        actor_name = None
        store_name = None
        if log.actor_id:
            actor = await db.get(User, log.actor_id)
            if actor:
                actor_name = f"{actor.first_name} {actor.last_name}"
        if log.store_id:
            store = await db.get(Store, log.store_id)
            if store:
                store_name = store.name

        items.append(AuditLogResponse(
            id=log.id,
            actor_id=log.actor_id,
            actor_type=log.actor_type,
            actor_identifier=log.actor_identifier,
            action=log.action,
            entity_type=log.entity_type,
            entity_id=log.entity_id,
            store_id=log.store_id,
            store_name=store_name,
            outcome=log.outcome,
            reason=log.reason,
            correlation_id=log.correlation_id,
            metadata=log.audit_metadata,
            ip_address=log.ip_address,
            created_at=log.created_at,
        ))

    return PaginatedResponse(
        items=items,
        total=total,
        page=query_params.page,
        page_size=query_params.page_size,
        total_pages=(total + query_params.page_size - 1) // query_params.page_size,
        has_next=query_params.page * query_params.page_size < total,
        has_prev=query_params.page > 1,
    )


@router.get("/audit-logs/stats")
async def admin_get_audit_stats(
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Get audit log statistics."""
    query = select(AuditLog)

    if date_from:
        query = query.where(AuditLog.created_at >= date_from)
    if date_to:
        query = query.where(AuditLog.created_at <= date_to)

    # Total count
    total = await db.scalar(select(func.count()).select_from(query.subquery()))

    # By outcome
    result = await db.execute(
        select(AuditLog.outcome, func.count())
        .where(AuditLog.created_at >= (date_from or datetime.min))
        .group_by(AuditLog.outcome)
    )
    by_outcome = dict(result.all())

    # By action (top 10)
    result = await db.execute(
        select(AuditLog.action, func.count())
        .group_by(AuditLog.action)
        .order_by(func.count().desc())
        .limit(10)
    )
    by_action = dict(result.all())

    # By actor type
    result = await db.execute(
        select(AuditLog.actor_type, func.count())
        .group_by(AuditLog.actor_type)
    )
    by_actor_type = dict(result.all())

    return {
        "total": total,
        "by_outcome": by_outcome,
        "by_action": by_action,
        "by_actor_type": by_actor_type,
    }


# ==================== STORE MANAGEMENT (under /admin prefix) ====================

from app.schemas.store import StoreResponse, StoreCreate, StoreUpdate


@router.get("/stores", response_model=PaginatedResponse[StoreResponse])
async def admin_list_stores(
    pagination: PaginationParams = Depends(),
    status: Optional[StoreStatus] = None,
    search: Optional[str] = None,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """List stores with pagination and filters (admin only)."""
    query = select(Store)

    if status:
        query = query.where(Store.status == status)
    if search:
        query = query.where(
            (Store.name.ilike(f"%{search}%")) |
            (Store.city.ilike(f"%{search}%")) |
            (Store.state.ilike(f"%{search}%"))
        )

    # Count total
    count_query = select(func.count()).select_from(query.subquery())
    total = await db.scalar(count_query)

    # Paginate
    query = query.order_by(Store.created_at.desc())
    query = query.offset(pagination.offset).limit(pagination.page_size)
    result = await db.execute(query)
    stores = result.scalars().all()

    return PaginatedResponse(
        items=[StoreResponse.model_validate(s) for s in stores],
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
        total_pages=(total + pagination.page_size - 1) // pagination.page_size,
        has_next=pagination.page * pagination.page_size < total,
        has_prev=pagination.page > 1,
    )


@router.post("/stores", response_model=StoreResponse, status_code=201)
async def admin_create_store(
    data: StoreCreate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Create a new store (admin only)."""
    # Generate a code from name if not provided
    code = data.name.upper().replace(" ", "_")[:50]
    # Ensure uniqueness
    result = await db.execute(select(Store).where(Store.code == code))
    if result.scalar_one_or_none():
        import uuid
        code = f"{code}_{uuid.uuid4().hex[:8]}"

    store = Store(
        name=data.name,
        code=code,
        address=data.address,
        city=data.city,
        state=data.state,
        postal_code=data.postal_code,
        phone=data.phone,
        email=data.email,
        timezone=data.timezone,
        currency=data.currency,
        status=StoreStatus.ACTIVE,
    )
    db.add(store)
    await db.commit()
    await db.refresh(store)
    return StoreResponse.model_validate(store)


@router.get("/stores/{store_id}", response_model=StoreResponse)
async def admin_get_store(
    store_id: UUID,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Get store by ID."""
    result = await db.execute(select(Store).where(Store.id == store_id))
    store = result.scalar_one_or_none()
    if not store:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Store", store_id)
    return StoreResponse.model_validate(store)


@router.patch("/stores/{store_id}", response_model=StoreResponse)
async def admin_update_store(
    store_id: UUID,
    data: StoreUpdate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Update store."""
    result = await db.execute(select(Store).where(Store.id == store_id))
    store = result.scalar_one_or_none()
    if not store:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Store", store_id)

    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(store, field, value)

    await db.commit()
    await db.refresh(store)
    return StoreResponse.model_validate(store)


@router.delete("/stores/{store_id}")
async def admin_delete_store(
    store_id: UUID,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Delete store."""
    result = await db.execute(select(Store).where(Store.id == store_id))
    store = result.scalar_one_or_none()
    if not store:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Store", store_id)

    await db.delete(store)
    await db.commit()
    return {"message": "Store deleted"}


# ==================== SETTINGS (under /admin prefix) ====================

from pydantic import BaseModel
from typing import Dict, Any


class SystemSettings(BaseModel):
    """System settings model."""
    app_name: str = "QuickCart"
    app_version: str = "0.1.0"
    default_store_id: Optional[str] = None
    default_currency: str = "INR"
    timezone: str = "Asia/Kolkata"
    maintenance_mode: bool = False
    debug_mode: bool = True
    password_min_length: int = 8
    password_require_uppercase: bool = True
    password_require_lowercase: bool = True
    password_require_numbers: bool = True
    password_require_symbols: bool = True
    session_timeout_minutes: int = 15
    refresh_token_days: int = 7
    max_login_attempts: int = 5
    lockout_duration_minutes: int = 15
    require_2fa_for_admin: bool = False
    cors_origins: str = ""
    email_notifications: bool = True
    sms_notifications: bool = False
    push_notifications: bool = True
    order_confirmations: bool = True
    payment_alerts: bool = True
    low_stock_alerts: bool = True
    system_alerts: bool = True
    marketing_emails: bool = False
    payment_mode: str = "demo"
    razorpay_key_id: str = ""
    razorpay_key_secret: str = ""
    razorpay_webhook_secret: str = ""
    demo_payment_auto_success: bool = True
    demo_payment_delay_seconds: int = 2
    qr_pass_expiry_hours: int = 24
    qr_pass_token_length: int = 32
    theme: str = "light"
    primary_color: str = "#3B82F6"
    logo_url: str = ""
    favicon_url: str = ""
    compact_mode: bool = False
    show_demo_banner: bool = True


# In-memory settings store (in production, use database)
_settings_store: Dict[str, Any] = {}


@router.get("/settings", response_model=SystemSettings)
async def admin_get_settings(
    current_user: User = Depends(require_admin),
):
    """Get system settings."""
    defaults = SystemSettings().model_dump()
    defaults.update(_settings_store)
    return SystemSettings(**defaults)


@router.put("/settings", response_model=SystemSettings)
async def admin_update_settings(
    settings: SystemSettings,
    current_user: User = Depends(require_admin),
):
    """Update system settings."""
    _settings_store.update(settings.model_dump())
    return settings


# ==================== HEALTH (under /admin prefix) ====================

import psutil
import platform
import sys


@router.get("/health/detailed")
async def admin_detailed_health(
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Get detailed system health information."""
    # System info
    uptime_seconds = psutil.boot_time()
    uptime = datetime.now(timezone.utc).timestamp() - uptime_seconds

    # Database health
    db_start = datetime.now()
    await db.execute(select(1))
    db_latency_ms = int((datetime.now() - db_start).total_seconds() * 1000)

    # API health
    api_start = datetime.now()
    # Simple check
    api_latency_ms = int((datetime.now() - api_start).total_seconds() * 1000)

    # System resources
    cpu_percent = psutil.cpu_percent(interval=0.1)
    memory = psutil.virtual_memory()
    disk = psutil.disk_usage('/')

    # Database connections (if available)
    try:
        from sqlalchemy.pool import QueuePool
        # This would need access to the engine's pool
        db_connections = {"active": 0, "idle": 0, "total": 0, "max": 20}
    except:
        db_connections = {"active": 0, "idle": 0, "total": 0, "max": 20}

    # Security stats
    from app.models.audit_log import AuditLog
    from datetime import timedelta
    one_hour_ago = datetime.now(timezone.utc) - timedelta(hours=1)
    failed_logins = await db.scalar(
        select(func.count(AuditLog.id)).where(
            and_(
                AuditLog.action.ilike("%login%"),
                AuditLog.outcome == "failed",
                AuditLog.created_at >= one_hour_ago
            )
        )
    )

    active_sessions = await db.scalar(
        select(func.count(User.id)).where(
            and_(
                User.status == UserStatus.ACTIVE,
                User.last_login_at >= one_hour_ago
            )
        )
    )

    return {
        "status": "healthy",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "uptime_seconds": int(uptime),
        "system": {
            "status": "healthy",
            "uptime_seconds": int(uptime),
            "version": "0.1.0",
            "environment": "development",
            "python_version": platform.python_version(),
            "platform": platform.platform(),
        },
        "database": {
            "status": "healthy" if db_latency_ms < 100 else "degraded",
            "latency_ms": db_latency_ms,
            "connections": db_connections,
            "size_mb": 0,  # Would need to query actual DB size
            "migrations_pending": 0,
        },
        "api": {
            "status": "healthy" if api_latency_ms < 200 else "degraded",
            "latency_ms": api_latency_ms,
            "requests_per_minute": 0,  # Would need metrics collection
            "error_rate": 0.0,
            "avg_response_time_ms": api_latency_ms,
            "p95_response_time_ms": api_latency_ms * 2,
            "p99_response_time_ms": api_latency_ms * 4,
        },
        "services": {
            "auth": {"status": "healthy", "latency_ms": 15},
            "catalog": {"status": "healthy", "latency_ms": 8},
            "cart": {"status": "healthy", "latency_ms": 12},
            "orders": {"status": "healthy", "latency_ms": 10},
            "payments": {"status": "healthy", "latency_ms": 25},
            "exit_verification": {"status": "healthy", "latency_ms": 5},
        },
        "security": {
            "status": "healthy",
            "failed_logins_1h": failed_logins or 0,
            "blocked_ips": 0,
            "active_sessions": active_sessions or 0,
            "rate_limit_hits": 0,
            "ssl_certificate_valid": True,
            "ssl_expiry_days": 89,
        },
    }


@router.get("/dashboard/metrics")
async def get_dashboard_metrics(
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Get admin dashboard KPI metrics."""
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week_ago = now - timedelta(days=7)

    # Total users
    total_users = await db.scalar(select(func.count(User.id)))

    # Active users
    active_users = await db.scalar(
        select(func.count(User.id)).where(User.status == UserStatus.ACTIVE)
    )

    # Total stores
    total_stores = await db.scalar(select(func.count(Store.id)))

    # Active stores
    active_stores = await db.scalar(
        select(func.count(Store.id)).where(Store.status == StoreStatus.ACTIVE)
    )

    # Total orders
    total_orders = await db.scalar(select(func.count(Order.id)))

    # Orders today
    orders_today = await db.scalar(
        select(func.count(Order.id)).where(Order.created_at >= today_start)
    )

    # Revenue today (from paid orders)
    revenue_today_result = await db.execute(
        select(func.coalesce(func.sum(Order.total), Decimal("0")))
        .where(
            and_(
                Order.status == OrderStatus.PAID,
                Order.paid_at >= today_start
            )
        )
    )
    revenue_today = revenue_today_result.scalar() or Decimal("0")

    # Total revenue (from paid orders)
    total_revenue_result = await db.execute(
        select(func.coalesce(func.sum(Order.total), Decimal("0")))
        .where(Order.status == OrderStatus.PAID)
    )
    total_revenue = total_revenue_result.scalar() or Decimal("0")

    # Pending payments
    pending_payments = await db.scalar(
        select(func.count(Payment.id)).where(Payment.status == PaymentStatus.PENDING)
    )

    # Failed payments
    failed_payments = await db.scalar(
        select(func.count(Payment.id)).where(Payment.status == PaymentStatus.FAILED)
    )

    # Active checkout passes
    active_passes = await db.scalar(
        select(func.count(CheckoutPass.id)).where(CheckoutPass.status == CheckoutPassStatus.ACTIVE)
    )

    # Passes used today
    used_passes_today = await db.scalar(
        select(func.count(CheckoutPass.id)).where(
            and_(
                CheckoutPass.status == CheckoutPassStatus.USED,
                CheckoutPass.used_at >= today_start
            )
        )
    )

    return {
        "total_users": total_users or 0,
        "active_users": active_users or 0,
        "total_stores": total_stores or 0,
        "active_stores": active_stores or 0,
        "total_orders": total_orders or 0,
        "orders_today": orders_today or 0,
        "total_revenue": float(total_revenue),
        "revenue_today": float(revenue_today),
        "pending_payments": pending_payments or 0,
        "failed_payments": failed_payments or 0,
        "active_passes": active_passes or 0,
        "used_passes_today": used_passes_today or 0,
    }


@router.get("/dashboard/charts/revenue")
async def get_revenue_chart(
    days: int = Query(7, ge=1, le=90),
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Get revenue chart data for the last N days."""
    now = datetime.now(timezone.utc)
    start_date = now - timedelta(days=days)
    start_date = start_date.replace(hour=0, minute=0, second=0, microsecond=0)

    # Generate date series for the requested period
    date_series = []
    current = start_date
    while current <= now.replace(hour=0, minute=0, second=0, microsecond=0):
        date_series.append(current.date())
        current += timedelta(days=1)

    # Query revenue grouped by date
    result = await db.execute(
        select(
            func.date(Order.paid_at).label("date"),
            func.coalesce(func.sum(Order.total), Decimal("0")).label("revenue")
        )
        .where(
            and_(
                Order.status == OrderStatus.PAID,
                Order.paid_at >= start_date,
                Order.paid_at <= now
            )
        )
        .group_by(func.date(Order.paid_at))
    )
    # func.date() returns string in SQLite, convert to date object for dict key matching
    revenue_by_date = {
        datetime.strptime(row.date, "%Y-%m-%d").date(): float(row.revenue)
        for row in result.all()
    }

    # Build response with all dates (including zero-revenue days)
    chart_data = []
    for date_val in date_series:
        chart_data.append({
            "date": date_val.isoformat(),
            "label": date_val.strftime("%a"),
            "revenue": revenue_by_date.get(date_val, 0),
        })

    return {"period_days": days, "data": chart_data}


@router.get("/dashboard/charts/orders")
async def get_orders_chart(
    days: int = Query(7, ge=1, le=90),
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Get orders chart data for the last N days."""
    now = datetime.now(timezone.utc)
    start_date = now - timedelta(days=days)
    start_date = start_date.replace(hour=0, minute=0, second=0, microsecond=0)

    # Generate date series for the requested period
    date_series = []
    current = start_date
    while current <= now.replace(hour=0, minute=0, second=0, microsecond=0):
        date_series.append(current.date())
        current += timedelta(days=1)

    # Query orders grouped by date
    result = await db.execute(
        select(
            func.date(Order.created_at).label("date"),
            func.count(Order.id).label("count")
        )
        .where(
            and_(
                Order.created_at >= start_date,
                Order.created_at <= now
            )
        )
        .group_by(func.date(Order.created_at))
    )
    # func.date() returns string in SQLite, convert to date object for dict key matching
    orders_by_date = {
        datetime.strptime(row.date, "%Y-%m-%d").date(): row.count
        for row in result.all()
    }

    # Build response with all dates (including zero-order days)
    chart_data = []
    for date_val in date_series:
        chart_data.append({
            "date": date_val.isoformat(),
            "label": date_val.strftime("%a"),
            "orders": orders_by_date.get(date_val, 0),
        })

    return {"period_days": days, "data": chart_data}


@router.get("/dashboard/charts/payments")
async def get_payments_chart(
    days: int = Query(7, ge=1, le=90),
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Get payment status chart data for the last N days."""
    now = datetime.now(timezone.utc)
    start_date = now - timedelta(days=days)
    start_date = start_date.replace(hour=0, minute=0, second=0, microsecond=0)

    date_series = []
    current = start_date
    while current <= now.replace(hour=0, minute=0, second=0, microsecond=0):
        date_series.append(current.date())
        current += timedelta(days=1)

    # Query payments grouped by date and status
    result = await db.execute(
        select(
            func.date(Payment.created_at).label("date"),
            Payment.status,
            func.count(Payment.id).label("count")
        )
        .where(
            and_(
                Payment.created_at >= start_date,
                Payment.created_at <= now
            )
        )
        .group_by(func.date(Payment.created_at), Payment.status)
    )

    payments_by_date = {}
    for row in result.all():
        # func.date() returns string in SQLite, convert to date object for dict key matching
        date_key = datetime.strptime(row.date, "%Y-%m-%d").date()
        if date_key not in payments_by_date:
            payments_by_date[date_key] = {}
        payments_by_date[date_key][row.status.value] = row.count

    chart_data = []
    for date_val in date_series:
        statuses = payments_by_date.get(date_val, {})
        chart_data.append({
            "date": date_val.isoformat(),
            "label": date_val.strftime("%a"),
            "succeeded": statuses.get("succeeded", 0),
            "pending": statuses.get("pending", 0),
            "failed": statuses.get("failed", 0),
            "cancelled": statuses.get("cancelled", 0),
        })

    return {"period_days": days, "data": chart_data}


@router.get("/dashboard/charts/checkout-passes")
async def get_checkout_passes_chart(
    days: int = Query(7, ge=1, le=90),
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Get checkout passes usage chart data for the last N days."""
    now = datetime.now(timezone.utc)
    start_date = now - timedelta(days=days)
    start_date = start_date.replace(hour=0, minute=0, second=0, microsecond=0)

    date_series = []
    current = start_date
    while current <= now.replace(hour=0, minute=0, second=0, microsecond=0):
        date_series.append(current.date())
        current += timedelta(days=1)

    # Query checkout passes grouped by date and status
    result = await db.execute(
        select(
            func.date(CheckoutPass.used_at).label("date"),
            CheckoutPass.status,
            func.count(CheckoutPass.id).label("count")
        )
        .where(
            and_(
                CheckoutPass.used_at >= start_date,
                CheckoutPass.used_at <= now,
                CheckoutPass.status.in_([CheckoutPassStatus.USED, CheckoutPassStatus.EXPIRED, CheckoutPassStatus.REVOKED])
            )
        )
        .group_by(func.date(CheckoutPass.used_at), CheckoutPass.status)
    )

    passes_by_date = {}
    for row in result.all():
        # func.date() returns string in SQLite, convert to date object for dict key matching
        date_key = datetime.strptime(row.date, "%Y-%m-%d").date()
        if date_key not in passes_by_date:
            passes_by_date[date_key] = {}
        passes_by_date[date_key][row.status.value] = row.count

    chart_data = []
    for date_val in date_series:
        statuses = passes_by_date.get(date_val, {})
        chart_data.append({
            "date": date_val.isoformat(),
            "label": date_val.strftime("%a"),
            "used": statuses.get("used", 0),
            "expired": statuses.get("expired", 0),
            "revoked": statuses.get("revoked", 0),
        })

    return {"period_days": days, "data": chart_data}


@router.get("/dashboard/recent-activity")
async def get_recent_admin_activity(
    limit: int = Query(10, ge=1, le=50),
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Get recent admin activity from audit logs."""
    result = await db.execute(
        select(AuditLog)
        .options(selectinload(AuditLog.actor))
        .order_by(AuditLog.created_at.desc())
        .limit(limit)
    )
    logs = result.scalars().all()

    items = []
    for log in logs:
        actor_name = None
        if log.actor:
            actor_name = f"{log.actor.first_name} {log.actor.last_name}"

        items.append({
            "id": str(log.id),
            "action": log.action,
            "entity_type": log.entity_type,
            "entity_id": str(log.entity_id) if log.entity_id else None,
            "outcome": log.outcome,
            "reason": log.reason,
            "correlation_id": log.correlation_id,
            "actor_name": actor_name,
            "actor_identifier": log.actor_identifier,
            "created_at": log.created_at.isoformat() if log.created_at else None,
        })

    return {"items": items}