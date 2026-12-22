"""Authentication routes."""

from datetime import datetime, timezone
from typing import Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    create_refresh_token,
    decode_token,
    generate_correlation_id,
)
from app.core.exceptions import (
    UnauthorizedException,
    ConflictException,
    ValidationException,
    ForbiddenException,
)
from app.api.v1.deps import get_current_user, get_current_user_optional
from app.models.user import User, UserStatus, Role, RoleName
from app.models.audit_log import AuditLog
from app.schemas.auth import (
    LoginRequest,
    LoginResponse,
    RegisterRequest,
    RegisterResponse,
    RefreshTokenRequest,
    ChangePasswordRequest,
    Token,
)
from app.schemas.user import UserResponse, UserWithRolesResponse

router = APIRouter()


async def create_audit_log(
    db: AsyncSession,
    actor_id: Optional[UUID],
    actor_type: str,
    actor_identifier: str,
    action: str,
    entity_type: str,
    entity_id: Optional[UUID],
    store_id: Optional[UUID],
    outcome: str,
    reason: Optional[str] = None,
    correlation_id: Optional[str] = None,
    metadata: Optional[dict] = None,
    request: Optional[Request] = None,
):
    """Create audit log entry."""
    ip = None
    user_agent = None
    if request:
        ip = request.client.host if request.client else None
        user_agent = request.headers.get("user-agent")

    audit = AuditLog(
        actor_id=actor_id,
        actor_type=actor_type,
        actor_identifier=actor_identifier,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        store_id=store_id,
        outcome=outcome,
        reason=reason,
        correlation_id=correlation_id,
        metadata=metadata,
        ip_address=ip,
        user_agent=user_agent,
    )
    db.add(audit)


@router.post("/register", response_model=RegisterResponse, status_code=status.HTTP_201_CREATED)
async def register(
    request: Request,
    data: RegisterRequest,
    db: AsyncSession = Depends(get_db),
):
    """Register a new customer."""
    correlation_id = generate_correlation_id()

    # Check if email exists
    result = await db.execute(select(User).where(User.email == data.email))
    if result.scalar_one_or_none():
        await create_audit_log(
            db, None, "user", data.email, "user.register", "user", None, None,
            "failure", "Email already registered", correlation_id, request=request
        )
        raise ConflictException("Email already registered")

    # Check if phone exists
    if data.phone:
        result = await db.execute(select(User).where(User.phone == data.phone))
        if result.scalar_one_or_none():
            await create_audit_log(
                db, None, "user", data.phone, "user.register", "user", None, None,
                "failure", "Phone already registered", correlation_id, request=request
            )
            raise ConflictException("Phone already registered")

    # Get default customer role
    result = await db.execute(select(Role).where(Role.name == RoleName.CUSTOMER))
    customer_role = result.scalar_one_or_none()
    if not customer_role:
        raise ValidationException("Customer role not configured")

    # Get default store
    from app.models.store import Store
    result = await db.execute(select(Store).where(Store.is_default == True))
    default_store = result.scalar_one_or_none()

    # Create user with primary role
    user = User(
        email=data.email,
        phone=data.phone,
        password_hash=hash_password(data.password),
        first_name=data.first_name,
        last_name=data.last_name,
        status=UserStatus.ACTIVE,
        role_id=customer_role.id,
        store_id=default_store.id if default_store else None,
    )
    db.add(user)

    await db.commit()
    await db.refresh(user)

    # Create tokens with single primary role
    access_token = create_access_token(
        user_id=user.id,
        email=user.email,
        roles=[RoleName.CUSTOMER],
        store_id=default_store.id if default_store else None,
    )
    refresh_token = create_refresh_token(
        user_id=user.id,
        email=user.email,
        roles=[RoleName.CUSTOMER],
        store_id=default_store.id if default_store else None,
    )

    await create_audit_log(
        db, user.id, "user", user.email, "user.register", "user", user.id, None,
        "success", None, correlation_id, request=request
    )

    return RegisterResponse(
        user=UserResponse.model_validate(user),
        tokens=Token(
            access_token=access_token,
            refresh_token=refresh_token,
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        ),
    )


@router.post("/login")
async def login(
    request: Request,
    data: LoginRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """Login user and return tokens."""
    correlation_id = generate_correlation_id()

    # Find user by email
    result = await db.execute(select(User).where(User.email == data.email))
    user = result.scalar_one_or_none()

    if not user:
        await create_audit_log(
            db, None, "user", data.email, "user.login", "user", None, None,
            "failure", "Invalid credentials", correlation_id, request=request
        )
        raise UnauthorizedException("Invalid credentials")

    # Check account status
    if user.status != UserStatus.ACTIVE:
        await create_audit_log(
            db, user.id, "user", user.email, "user.login", "user", user.id, None,
            "failure", f"Account is {user.status.value}", correlation_id, request=request
        )
        raise UnauthorizedException(f"Account is {user.status.value}")

    # Verify password
    if not verify_password(data.password, user.password_hash):
        # Increment failed attempts
        user.failed_login_attempts += 1
        if user.failed_login_attempts >= 5:
            from datetime import timedelta
            user.locked_until = datetime.now(timezone.utc) + timedelta(minutes=15)
        await db.commit()

        await create_audit_log(
            db, user.id, "user", user.email, "user.login", "user", user.id, None,
            "failure", "Invalid credentials", correlation_id, request=request
        )
        raise UnauthorizedException("Invalid credentials")

    # Reset failed attempts on successful login
    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login_at = datetime.now(timezone.utc)
    await db.commit()

    # Get user's primary role
    primary_role_name = None
    primary_store_id = user.store_id

    if user.role_id:
        result = await db.execute(select(Role).where(Role.id == user.role_id))
        primary_role = result.scalar_one_or_none()
        if primary_role:
            primary_role_name = primary_role.name

    # Create tokens with single primary role
    roles = [primary_role_name] if primary_role_name else [RoleName.CUSTOMER]
    access_token = create_access_token(
        user_id=user.id,
        email=user.email,
        roles=roles,
        store_id=primary_store_id,
    )
    refresh_token = create_refresh_token(
        user_id=user.id,
        email=user.email,
        roles=roles,
        store_id=primary_store_id,
    )

    await create_audit_log(
        db, user.id, "user", user.email, "user.login", "user", user.id, primary_store_id,
        "success", None, correlation_id, request=request
    )

    # Create response with single role
    user_response = UserResponse.model_validate(user)
    single_role = roles[0].value if roles else RoleName.CUSTOMER.value

    # Return dict directly to ensure role is included
    result = {
        "user": user_response.model_dump(mode='json'),
        "role": single_role,
        "tokens": {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "token_type": "bearer",
            "expires_in": settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        },
    }

    return result


@router.post("/refresh", response_model=Token)
async def refresh_token(
    request: Request,
    data: RefreshTokenRequest,
    db: AsyncSession = Depends(get_db),
):
    """Refresh access token using refresh token."""
    try:
        payload = decode_token(data.refresh_token)
    except ValueError as e:
        raise UnauthorizedException(str(e))

    if payload.type != "refresh":
        raise UnauthorizedException("Invalid token type")

    # Get user
    result = await db.execute(select(User).where(User.id == UUID(payload.sub)))
    user = result.scalar_one_or_none()

    if not user or user.status != UserStatus.ACTIVE:
        raise UnauthorizedException("User not found or inactive")

    # Get user's primary role
    primary_role_name = None
    primary_store_id = user.store_id

    if user.role_id:
        result = await db.execute(select(Role).where(Role.id == user.role_id))
        primary_role = result.scalar_one_or_none()
        if primary_role:
            primary_role_name = primary_role.name

    # Create new tokens with single primary role
    roles = [primary_role_name] if primary_role_name else [RoleName.CUSTOMER]
    access_token = create_access_token(
        user_id=user.id,
        email=user.email,
        roles=roles,
        store_id=primary_store_id,
    )
    refresh_token = create_refresh_token(
        user_id=user.id,
        email=user.email,
        roles=roles,
        store_id=primary_store_id,
    )

    return Token(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


@router.post("/logout", response_model=dict)
async def logout(
    request: Request,
    current_user: User = Depends(get_current_user),
):
    """Logout (client should discard tokens)."""
    correlation_id = generate_correlation_id()

    from app.core.database import get_db
    async for db in get_db():
        await create_audit_log(
            db, current_user.id, "user", current_user.email, "user.logout", "user",
            current_user.id, None, "success", None, correlation_id, request=request
        )
        break

    return {"message": "Logged out successfully"}


@router.get("/me")
async def get_me(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get current user profile with primary role and store_id."""

    # Get user's primary role
    primary_role_name = None
    primary_store_id = current_user.store_id

    if current_user.role_id:
        result = await db.execute(select(Role).where(Role.id == current_user.role_id))
        primary_role = result.scalar_one_or_none()
        if primary_role:
            primary_role_name = primary_role.name

    single_role = primary_role_name.value if primary_role_name else RoleName.CUSTOMER.value

    # Build user response with primary role and store_id
    user_data = UserResponse.model_validate(current_user)
    result_dict = {
        **user_data.model_dump(mode='json'),
        "role": single_role,
        "store_id": str(primary_store_id) if primary_store_id else None
    }
    return result_dict


@router.post("/change-password", response_model=dict)
async def change_password(
    request: Request,
    data: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Change password."""
    correlation_id = generate_correlation_id()

    if not verify_password(data.current_password, current_user.password_hash):
        await create_audit_log(
            db, current_user.id, "user", current_user.email, "user.change_password",
            "user", current_user.id, None, "failure", "Current password incorrect",
            correlation_id, request=request
        )
        raise ValidationException("Current password is incorrect")

    current_user.password_hash = hash_password(data.new_password)
    await db.commit()

    await create_audit_log(
        db, current_user.id, "user", current_user.email, "user.change_password",
        "user", current_user.id, None, "success", None, correlation_id, request=request
    )

    return {"message": "Password changed successfully"}