"""Checkout pass routes."""

from typing import Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from datetime import datetime, timezone, timedelta
from app.core.database import get_db
from app.core.security import generate_correlation_id, generate_checkout_token, hash_checkout_token, encrypt_checkout_token, decrypt_checkout_token
from app.api.v1.deps import get_current_user, get_current_store
from app.models.checkout_pass import CheckoutPass, CheckoutPassStatus
from app.models.order import Order, OrderStatus
from app.models.store import Store
from app.models.audit_log import AuditLog
from app.models.user import User
from app.schemas.checkout_pass import CheckoutPassResponse
from app.schemas.common import PaginatedResponse, PaginationParams
import qrcode
import io
import base64

router = APIRouter()


def generate_qr_code(data: str) -> str:
    """Generate QR code as base64 data URL."""
    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=10,
        border=4,
    )
    qr.add_data(data)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    buffer.seek(0)
    img_base64 = base64.b64encode(buffer.getvalue()).decode()
    return f"data:image/png;base64,{img_base64}"


@router.get("/order/{order_id}", response_model=CheckoutPassResponse)
async def get_checkout_pass(
    order_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get checkout pass for a paid order (customer only)."""
    result = await db.execute(
        select(CheckoutPass)
        .options(selectinload(CheckoutPass.order))
        .where(CheckoutPass.order_id == order_id)
    )
    checkout_pass = result.scalar_one_or_none()

    # Eagerly load store for expiry config
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.store))
        .where(Order.id == order_id)
    )
    order = result.scalar_one_or_none()
    if not order:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Order", order_id)

    # Check ownership
    if order.customer_id != current_user.id:
        from app.core.exceptions import ForbiddenException
        raise ForbiddenException("Access denied")

    # Only allow for paid orders
    if order.status != OrderStatus.PAID:
        from app.core.exceptions import ValidationException
        raise ValidationException("Checkout pass only available for paid orders")

    if not checkout_pass:
        # Create new checkout pass
        correlation_id = generate_correlation_id()
        token = generate_checkout_token()
        token_hash = hash_checkout_token(token)
        encrypted_token = encrypt_checkout_token(token)

        # Generate QR code data URL for the token
        qr_data = f"quickcart://exit/{token}"
        qr_code_url = generate_qr_code(qr_data)

        checkout_pass = CheckoutPass(
            order_id=order.id,
            token_hash=token_hash,
            encrypted_token=encrypted_token,
            status=CheckoutPassStatus.ACTIVE,
            expires_at=order.store.checkout_pass_expiry if hasattr(order.store, 'checkout_pass_expiry') else None,
            qr_code_url=qr_code_url,
        )
        if not checkout_pass.expires_at:
            from datetime import datetime, timezone, timedelta
            checkout_pass.expires_at = datetime.now(timezone.utc) + timedelta(hours=24)

        db.add(checkout_pass)
        await db.commit()
        await db.refresh(checkout_pass)

        # Audit log
        audit = AuditLog(
            actor_id=current_user.id,
            actor_type="user",
            actor_identifier=current_user.email,
            action="checkout_pass.created",
            entity_type="checkout_pass",
            entity_id=checkout_pass.id,
            store_id=order.store_id,
            outcome="success",
            correlation_id=correlation_id,
        )
        db.add(audit)
        await db.commit()

        qr_data = f"quickcart://exit/{token}"
        qr_code_url = generate_qr_code(qr_data)

        return CheckoutPassResponse(
            id=checkout_pass.id,
            order_id=checkout_pass.order_id,
            order_number=order.order_number,
            token=token,  # Only returned once at creation
            qr_code_url=qr_code_url,
            status=checkout_pass.status,
            expires_at=checkout_pass.expires_at,
            used_at=checkout_pass.used_at,
            created_at=checkout_pass.created_at,
        )

    # Return existing pass (without token for security)
    qr_code_url = checkout_pass.qr_code_url or generate_qr_code(f"quickcart://exit/{checkout_pass.id}")

    return CheckoutPassResponse(
        id=checkout_pass.id,
        order_id=checkout_pass.order_id,
        order_number=order.order_number,
        token="***hidden***",  # Don't expose token again
        qr_code_url=qr_code_url,
        status=checkout_pass.status,
        expires_at=checkout_pass.expires_at,
        used_at=checkout_pass.used_at,
        created_at=checkout_pass.created_at,
    )


@router.post("/order/{order_id}/token", response_model=dict)
async def get_checkout_pass_token(
    order_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get the checkout pass token for the authenticated customer (owner only)."""
    result = await db.execute(
        select(CheckoutPass)
        .options(selectinload(CheckoutPass.order))
        .where(CheckoutPass.order_id == order_id)
    )
    checkout_pass = result.scalar_one_or_none()

    # Eagerly load store for expiry config
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.store))
        .where(Order.id == order_id)
    )
    order = result.scalar_one_or_none()
    if not order:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Order", order_id)

    # Check ownership
    if order.customer_id != current_user.id:
        from app.core.exceptions import ForbiddenException
        raise ForbiddenException("Access denied")

    # Only allow for paid orders
    if order.status != OrderStatus.PAID:
        from app.core.exceptions import ValidationException
        raise ValidationException("Checkout pass only available for paid orders")

    if not checkout_pass:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("CheckoutPass for order", order_id)

    if not checkout_pass.encrypted_token:
        from app.core.exceptions import ValidationException
        raise ValidationException("Token not available for this pass (created before encryption was added)")

    # Decrypt and return the token
    token = decrypt_checkout_token(checkout_pass.encrypted_token)

    # Verify the token matches the hash
    if hash_checkout_token(token) != checkout_pass.token_hash:
        from app.core.exceptions import ValidationException
        raise ValidationException("Token verification failed")

    # Audit log
    correlation_id = generate_correlation_id()
    audit = AuditLog(
        actor_id=current_user.id,
        actor_type="user",
        actor_identifier=current_user.email,
        action="checkout_pass.token_retrieved",
        entity_type="checkout_pass",
        entity_id=checkout_pass.id,
        store_id=order.store_id,
        outcome="success",
        correlation_id=correlation_id,
    )
    db.add(audit)
    await db.commit()

    return {"token": token}


@router.post("/{pass_id}/revoke")
async def revoke_checkout_pass(
    pass_id: UUID,
    reason: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Revoke checkout pass (admin/security)."""
    from app.api.v1.deps import require_staff

    result = await db.execute(select(CheckoutPass).where(CheckoutPass.id == pass_id))
    checkout_pass = result.scalar_one_or_none()
    if not checkout_pass:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("CheckoutPass", pass_id)

    if checkout_pass.status != CheckoutPassStatus.ACTIVE:
        from app.core.exceptions import ValidationException
        raise ValidationException("Pass is not active")

    correlation_id = generate_correlation_id()

    checkout_pass.status = CheckoutPassStatus.REVOKED
    checkout_pass.revoked_at = datetime.now(timezone.utc)
    checkout_pass.revoked_reason = reason

    await db.commit()

    # Audit log
    audit = AuditLog(
        actor_id=current_user.id,
        actor_type="user",
        actor_identifier=current_user.email,
        action="checkout_pass.revoked",
        entity_type="checkout_pass",
        entity_id=checkout_pass.id,
        store_id=checkout_pass.order.store_id if checkout_pass.order else None,
        outcome="success",
        correlation_id=correlation_id,
        metadata={"reason": reason},
    )
    db.add(audit)
    await db.commit()

    return {"message": "Checkout pass revoked"}