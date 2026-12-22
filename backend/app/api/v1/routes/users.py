"""User management routes (admin)."""

from typing import Optional, List
from uuid import UUID
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.security import hash_password
from app.api.v1.deps import require_admin, require_management
from app.models.user import User, UserStatus, Role, UserRole, RoleName
from app.models.store import Store
from app.schemas.user import (
    UserResponse,
    UserCreate,
    UserUpdate,
    RoleResponse,
    UserRoleCreate,
    UserRoleResponse,
)
from app.schemas.common import PaginatedResponse, PaginationParams

router = APIRouter()


@router.get("", response_model=PaginatedResponse[UserResponse])
async def list_users(
    pagination: PaginationParams = Depends(),
    status: Optional[UserStatus] = None,
    role: Optional[RoleName] = None,
    search: Optional[str] = None,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """List users with pagination and filters (admin only)."""
    query = select(User).options(selectinload(User.user_roles).selectinload(UserRole.role))

    if status:
        query = query.where(User.status == status)
    if search:
        query = query.where(
            (User.email.ilike(f"%{search}%")) |
            (User.first_name.ilike(f"%{search}%")) |
            (User.last_name.ilike(f"%{search}%"))
        )
    if role:
        query = query.join(UserRole).join(Role).where(Role.name == role)

    # Count total
    count_query = select(func.count()).select_from(query.subquery())
    total = await db.scalar(count_query)

    # Paginate
    query = query.order_by(User.created_at.desc())
    query = query.offset(pagination.offset).limit(pagination.page_size)
    result = await db.execute(query)
    users = result.scalars().all()

    return PaginatedResponse(
        items=[UserResponse.model_validate(u) for u in users],
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
        total_pages=(total + pagination.page_size - 1) // pagination.page_size,
        has_next=pagination.page * pagination.page_size < total,
        has_prev=pagination.page > 1,
    )


@router.get("/roles", response_model=List[RoleResponse])
async def list_roles(
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """List all roles."""
    result = await db.execute(select(Role).order_by(Role.name))
    roles = result.scalars().all()
    return [RoleResponse.model_validate(r) for r in roles]


@router.post("", response_model=UserResponse, status_code=201)
async def create_user(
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

    # Create user
    user = User(
        email=data.email,
        phone=data.phone,
        password_hash=hash_password(data.password),
        first_name=data.first_name,
        last_name=data.last_name,
        status=UserStatus.ACTIVE,
        email_verified=True,  # Admin created
    )
    db.add(user)
    await db.flush()

    # Assign roles
    for role_data in data.roles:
        result = await db.execute(select(Role).where(Role.name == role_data.role_name))
        role = result.scalar_one_or_none()
        if not role:
            from app.core.exceptions import ValidationException
            raise ValidationException(f"Role {role_data.role_name} not found")

        user_role = UserRole(
            user_id=user.id,
            role_id=role.id,
            store_id=role_data.store_id,
            assigned_by=current_user.id,
        )
        db.add(user_role)

    await db.commit()
    await db.refresh(user)
    return UserResponse.model_validate(user)


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(
    user_id: UUID,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Get user by ID."""
    result = await db.execute(
        select(User)
        .options(selectinload(User.user_roles).selectinload(UserRole.role))
        .where(User.id == user_id)
    )
    user = result.scalar_one_or_none()
    if not user:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("User", user_id)
    return UserResponse.model_validate(user)


@router.patch("/{user_id}", response_model=UserResponse)
async def update_user(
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
    for field, value in update_data.items():
        setattr(user, field, value)

    await db.commit()
    await db.refresh(user)
    return UserResponse.model_validate(user)


@router.post("/{user_id}/roles", response_model=UserRoleResponse, status_code=201)
async def assign_role(
    user_id: UUID,
    data: UserRoleCreate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Assign role to user."""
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

    # Check if already assigned
    from app.models.user import UserRole
    result = await db.execute(
        select(UserRole).where(
            UserRole.user_id == user_id,
            UserRole.role_id == role.id,
            UserRole.store_id == data.store_id,
        )
    )
    if result.scalar_one_or_none():
        from app.core.exceptions import ConflictException
        raise ConflictException("Role already assigned")

    user_role = UserRole(
        user_id=user_id,
        role_id=role.id,
        store_id=data.store_id,
        assigned_by=current_user.id,
    )
    db.add(user_role)
    await db.commit()
    await db.refresh(user_role)

    return UserRoleResponse(
        id=user_role.id,
        user_id=user_role.user_id,
        role_id=user_role.role_id,
        role_name=role.name,
        store_id=user_role.store_id,
        store_name=None,
        assigned_by=user_role.assigned_by,
        assigned_at=user_role.assigned_at,
    )


@router.delete("/{user_id}/roles/{role_id}")
async def remove_role(
    user_id: UUID,
    role_id: UUID,
    store_id: Optional[UUID] = Query(None),
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Remove role from user."""
    from app.models.user import UserRole
    result = await db.execute(
        select(UserRole).where(
            UserRole.user_id == user_id,
            UserRole.role_id == role_id,
            UserRole.store_id == store_id,
        )
    )
    user_role = result.scalar_one_or_none()
    if not user_role:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("UserRole", f"user={user_id}, role={role_id}")

    await db.delete(user_role)
    await db.commit()
    return {"message": "Role removed"}