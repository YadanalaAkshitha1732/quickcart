"""Device routes."""

from typing import Optional, List
from uuid import UUID
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import hash_checkout_token, generate_correlation_id
from app.api.v1.deps import require_admin, require_management, require_staff_access
from app.models.device import Device, DeviceStatus, DeviceType
from app.models.store import Store
from app.models.audit_log import AuditLog
from app.models.user import User, Role, RoleName
from sqlalchemy.orm import selectinload
from app.schemas.device import DeviceResponse, DeviceCreate, DeviceUpdate, DeviceAuthRequest
from app.schemas.common import PaginatedResponse, PaginationParams

router = APIRouter()


@router.get("", response_model=PaginatedResponse[DeviceResponse])
async def list_devices(
    pagination: PaginationParams = Depends(),
    store_id: Optional[UUID] = None,
    status: Optional[DeviceStatus] = None,
    device_type: Optional[DeviceType] = None,
    current_user: User = Depends(require_management),
    db: AsyncSession = Depends(get_db),
):
    """List devices (management only)."""
    # Get user's primary role for store access
    primary_role = None
    if current_user.role_id:
        result = await db.execute(
            select(Role.name).where(Role.id == current_user.role_id)
        )
        primary_role = result.scalar_one_or_none()

    is_admin = primary_role == RoleName.ADMIN
    user_store_ids = set()
    if not is_admin and current_user.store_id:
        user_store_ids.add(current_user.store_id)

    query = select(Device).options(selectinload(Device.store))

    if store_id:
        if not is_admin and store_id not in user_store_ids:
            from app.core.exceptions import ForbiddenException
            raise ForbiddenException("Access denied for this store")
        query = query.where(Device.store_id == store_id)
    elif user_store_ids:
        query = query.where(Device.store_id.in_(user_store_ids))

    if status:
        query = query.where(Device.status == status)
    if device_type:
        query = query.where(Device.device_type == device_type)

    count_query = select(func.count()).select_from(query.subquery())
    total = await db.scalar(count_query)

    query = query.order_by(Device.created_at.desc())
    query = query.offset(pagination.offset).limit(pagination.page_size)
    result = await db.execute(query)
    devices = result.scalars().all()

    items = []
    for device in devices:
        items.append(DeviceResponse(
            id=device.id,
            store_id=device.store_id,
            store_name=device.store.name if device.store else None,
            device_id=device.device_id,
            name=device.name,
            device_type=device.device_type,
            status=device.status,
            last_seen_at=device.last_seen_at,
            last_ip=device.last_ip,
            firmware_version=device.firmware_version,
            location=device.location,
            metadata=device.metadata,
            created_at=device.created_at,
            updated_at=device.updated_at,
        ))

    return PaginatedResponse(
        items=items,
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
        total_pages=(total + pagination.page_size - 1) // pagination.page_size,
        has_next=pagination.page * pagination.page_size < total,
        has_prev=pagination.page > 1,
    )


@router.get("/{device_id}", response_model=DeviceResponse)
async def get_device(
    device_id: UUID,
    current_user: User = Depends(require_management),
    db: AsyncSession = Depends(get_db),
):
    """Get device by ID."""
    result = await db.execute(
        select(Device).options(selectinload(Device.store)).where(Device.id == device_id)
    )
    device = result.scalar_one_or_none()
    if not device:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Device", device_id)
    return DeviceResponse.model_validate(device)


@router.post("", response_model=DeviceResponse, status_code=201)
async def create_device(
    data: DeviceCreate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Register a new device (admin only)."""
    # Verify store
    result = await db.execute(select(Store).where(Store.id == data.store_id))
    if not result.scalar_one_or_none():
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Store", data.store_id)

    # Check device_id uniqueness
    result = await db.execute(select(Device).where(Device.device_id == data.device_id))
    if result.scalar_one_or_none():
        from app.core.exceptions import ConflictException
        raise ConflictException("Device ID already registered")

    # Hash API key
    api_key_hash = hash_checkout_token(data.api_key)

    device = Device(
        store_id=data.store_id,
        device_id=data.device_id,
        name=data.name,
        device_type=data.device_type,
        api_key_hash=api_key_hash,
        location=data.location,
        metadata=data.metadata,
        status=DeviceStatus.ACTIVE,
    )
    db.add(device)
    await db.commit()
    await db.refresh(device)

    # Audit log
    audit = AuditLog(
        actor_id=current_user.id,
        actor_type="user",
        actor_identifier=current_user.email,
        action="device.registered",
        entity_type="device",
        entity_id=device.id,
        store_id=device.store_id,
        outcome="success",
        correlation_id=generate_correlation_id(),
    )
    db.add(audit)
    await db.commit()

    return DeviceResponse.model_validate(device)


@router.patch("/{device_id}", response_model=DeviceResponse)
async def update_device(
    device_id: UUID,
    data: DeviceUpdate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Update device."""
    result = await db.execute(select(Device).where(Device.id == device_id))
    device = result.scalar_one_or_none()
    if not device:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Device", device_id)

    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(device, field, value)

    await db.commit()
    await db.refresh(device)

    return DeviceResponse.model_validate(device)


@router.post("/auth", response_model=dict)
async def authenticate_device(
    data: DeviceAuthRequest,
    db: AsyncSession = Depends(get_db),
):
    """Authenticate device with device_id and API key."""
    correlation_id = generate_correlation_id()

    api_key_hash = hash_checkout_token(data.api_key)

    result = await db.execute(
        select(Device).where(
            Device.device_id == data.device_id,
            Device.api_key_hash == api_key_hash,
        )
    )
    device = result.scalar_one_or_none()

    if not device:
        # Audit failed attempt
        audit = AuditLog(
            actor_id=None,
            actor_type="device",
            actor_identifier=data.device_id,
            action="device.auth_failed",
            entity_type="device",
            entity_id=None,
            store_id=None,
            outcome="failure",
            reason="Invalid credentials",
            correlation_id=correlation_id,
        )
        db.add(audit)
        await db.commit()

        from app.core.exceptions import UnauthorizedException
        raise UnauthorizedException("Invalid device credentials")

    if device.status != DeviceStatus.ACTIVE:
        from app.core.exceptions import UnauthorizedException
        raise UnauthorizedException(f"Device is {device.status.value}")

    # Update last seen
    from datetime import datetime, timezone
    device.last_seen_at = datetime.now(timezone.utc)
    await db.commit()

    # Audit log
    audit = AuditLog(
        actor_id=None,
        actor_type="device",
        actor_identifier=device.device_id,
        action="device.auth_success",
        entity_type="device",
        entity_id=device.id,
        store_id=device.store_id,
        outcome="success",
        correlation_id=correlation_id,
    )
    db.add(audit)
    await db.commit()

    return {
        "device_id": device.device_id,
        "store_id": str(device.store_id),
        "device_type": device.device_type.value,
        "status": device.status.value,
    }