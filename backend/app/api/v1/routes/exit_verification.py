"""Exit verification routes for security staff."""

from uuid import UUID
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.security import (
    generate_correlation_id,
    hash_checkout_token,
    verify_checkout_token,
)
from app.api.v1.deps import get_current_user, get_current_store, require_security_staff
from app.models.user import User
from app.models.checkout_pass import CheckoutPass, CheckoutPassStatus
from app.models.exit_log import ExitLog, ExitResult
from app.models.order import Order, OrderStatus
from app.models.audit_log import AuditLog
from app.schemas.exit_verification import (
    ExitVerifyRequest,
    ExitVerifyResponse,
    ExitLogResponse,
)
from app.schemas.common import PaginatedResponse, PaginationParams

router = APIRouter()


@router.post("/verify", response_model=ExitVerifyResponse)
async def verify_exit_pass(
    data: ExitVerifyRequest,
    current_user: User = Depends(require_security_staff),
    db: AsyncSession = Depends(get_db),
):
    """Verify and claim a checkout pass for exit authorization.

    This endpoint atomically verifies the pass and marks it as used.
    Only security staff (or admin) can access this endpoint.
    """
    correlation_id = generate_correlation_id()

    # Hash the provided token
    token_hash = hash_checkout_token(data.token)

    # Atomically fetch and lock the checkout pass
    result = await db.execute(
        select(CheckoutPass)
        .options(
            selectinload(CheckoutPass.order)
            .selectinload(Order.store),
            selectinload(CheckoutPass.order)
            .selectinload(Order.customer),
        )
        .where(CheckoutPass.token_hash == token_hash)
        .with_for_update()  # Lock the row for atomic claim
    )
    checkout_pass = result.scalar_one_or_none()

    # Default denial response
    exit_log = ExitLog(
        checkout_pass_id=None,
        order_id=None,
        staff_id=current_user.id,
        device_id=data.device_id,
        result=ExitResult.DENIED_INVALID,
        reason="Invalid checkout pass",
        token_provided=True,
        correlation_id=correlation_id,
        exit_metadata={"scanner_input": "qr" if data.token.startswith("qr:") else "manual"},
    )

    if not checkout_pass:
        exit_log.result = ExitResult.DENIED_INVALID
        db.add(exit_log)
        await db.commit()

        return ExitVerifyResponse(
            authorized=False,
            result="denied_invalid",
            reason="Invalid checkout pass",
            order_number=None,
            total=None,
            currency=None,
            customer_name=None,
        )

    exit_log.checkout_pass_id = checkout_pass.id
    exit_log.order_id = checkout_pass.order_id

    # Check pass status
    if checkout_pass.status == CheckoutPassStatus.USED:
        exit_log.result = ExitResult.DENIED_USED
        exit_log.reason = "Checkout pass already used"
        db.add(exit_log)
        await db.commit()

        return ExitVerifyResponse(
            authorized=False,
            result="denied_used",
            reason="Checkout pass already used",
            order_number=checkout_pass.order.order_number if checkout_pass.order else None,
            total=None,
            currency=None,
            customer_name=None,
        )

    if checkout_pass.status == CheckoutPassStatus.REVOKED:
        exit_log.result = ExitResult.DENIED_REVOKED
        exit_log.reason = "Checkout pass revoked"
        db.add(exit_log)
        await db.commit()

        return ExitVerifyResponse(
            authorized=False,
            result="denied_revoked",
            reason="Checkout pass revoked",
            order_number=checkout_pass.order.order_number if checkout_pass.order else None,
            total=None,
            currency=None,
            customer_name=None,
        )

    if checkout_pass.status == CheckoutPassStatus.EXPIRED or checkout_pass.is_expired:
        exit_log.result = ExitResult.DENIED_EXPIRED
        exit_log.reason = "Checkout pass expired"
        db.add(exit_log)
        await db.commit()

        return ExitVerifyResponse(
            authorized=False,
            result="denied_expired",
            reason="Checkout pass expired",
            order_number=checkout_pass.order.order_number if checkout_pass.order else None,
            total=None,
            currency=None,
            customer_name=None,
        )

    # Check order status
    order = checkout_pass.order
    if not order:
        exit_log.result = ExitResult.DENIED_INVALID
        exit_log.reason = "Associated order not found"
        db.add(exit_log)
        await db.commit()

        return ExitVerifyResponse(
            authorized=False,
            result="denied_invalid",
            reason="Associated order not found",
            order_number=None,
            total=None,
            currency=None,
            customer_name=None,
        )

    # Verify store scope for security staff
    store_ids = getattr(current_user, '_security_store_ids', set())
    is_admin = getattr(current_user, '_is_admin', False)

    if not is_admin and store_ids and order.store_id not in store_ids:
        exit_log.result = ExitResult.DENIED_STORE_MISMATCH
        exit_log.reason = "Pass not valid for this store"
        db.add(exit_log)
        await db.commit()

        return ExitVerifyResponse(
            authorized=False,
            result="denied_store_mismatch",
            reason="Pass not valid for this store",
            order_number=order.order_number,
            total=None,
            currency=None,
            customer_name=None,
        )

    if order.status != OrderStatus.PAID:
        exit_log.result = ExitResult.DENIED_UNPAID
        exit_log.reason = "Order payment not completed"
        db.add(exit_log)
        await db.commit()

        return ExitVerifyResponse(
            authorized=False,
            result="denied_unpaid",
            reason="Order payment not completed",
            order_number=order.order_number,
            total=None,
            currency=None,
            customer_name=None,
        )

    # All checks passed - authorize exit
    checkout_pass.status = CheckoutPassStatus.USED
    checkout_pass.used_at = datetime.now(timezone.utc)
    checkout_pass.used_by_staff_id = current_user.id
    checkout_pass.used_by_device_id = data.device_id

    exit_log.result = ExitResult.AUTHORIZED
    exit_log.reason = "Exit authorized"

    db.add(exit_log)
    await db.commit()

    # Audit log
    audit = AuditLog(
        actor_id=current_user.id,
        actor_type="user",
        actor_identifier=current_user.email,
        action="exit.verified",
        entity_type="checkout_pass",
        entity_id=checkout_pass.id,
        store_id=order.store_id,
        outcome="success",
        correlation_id=correlation_id,
        metadata={
            "order_number": order.order_number,
            "exit_result": "AUTHORIZED",
        },
    )
    db.add(audit)
    await db.commit()

    # Return minimal bill details for verification
    customer_name = None
    if order.customer:
        customer_name = f"{order.customer.first_name} {order.customer.last_name}"

    return ExitVerifyResponse(
        authorized=True,
        result=ExitResult.AUTHORIZED,
        reason="Exit authorized",
        order_number=order.order_number,
        total=order.total,
        currency=order.currency,
        customer_name=customer_name,
        pass_expires_at=checkout_pass.expires_at,
    )


@router.get("/logs", response_model=PaginatedResponse[ExitLogResponse])
async def list_exit_logs(
    pagination: PaginationParams = Depends(),
    result: str = None,
    start_date: datetime = None,
    end_date: datetime = None,
    current_user: User = Depends(require_security_staff),
    db: AsyncSession = Depends(get_db),
):
    """List exit verification logs (security staff/admin only)."""
    from app.models.exit_log import ExitLog, ExitResult
    from app.models.checkout_pass import CheckoutPass
    from app.models.order import Order
    from sqlalchemy import func, or_
    from app.schemas.common import PaginatedResponse

    store_ids = getattr(current_user, '_security_store_ids', set())
    is_admin = getattr(current_user, '_is_admin', False)

    query = select(ExitLog).options(
        selectinload(ExitLog.checkout_pass).selectinload(CheckoutPass.order)
    )

    # Apply store scope for non-admin
    # Use LEFT JOIN to include logs with NULL checkout_pass_id (invalid token attempts)
    if not is_admin and store_ids:
        query = query.outerjoin(CheckoutPass, ExitLog.checkout_pass_id == CheckoutPass.id)\
            .outerjoin(Order, CheckoutPass.order_id == Order.id)\
            .where(or_(
                Order.store_id.in_(store_ids),
                ExitLog.checkout_pass_id.is_(None)  # Include invalid token attempts
            ))

    if result:
        try:
            # Frontend sends uppercase (e.g., "AUTHORIZED"), backend enum values are lowercase
            exit_result = ExitResult(result.lower())
            query = query.where(ExitLog.result == exit_result)
        except ValueError:
            pass

    if start_date:
        query = query.where(ExitLog.verified_at >= start_date)
    if end_date:
        query = query.where(ExitLog.verified_at <= end_date)

    # Count total - create a separate count query with the same joins/filters
    count_query = select(func.count(ExitLog.id))
    if not is_admin and store_ids:
        count_query = count_query.outerjoin(CheckoutPass, ExitLog.checkout_pass_id == CheckoutPass.id)\
            .outerjoin(Order, CheckoutPass.order_id == Order.id)\
            .where(or_(
                Order.store_id.in_(store_ids),
                ExitLog.checkout_pass_id.is_(None)
            ))
    if result:
        try:
            exit_result = ExitResult(result.lower())
            count_query = count_query.where(ExitLog.result == exit_result)
        except ValueError:
            pass
    if start_date:
        count_query = count_query.where(ExitLog.verified_at >= start_date)
    if end_date:
        count_query = count_query.where(ExitLog.verified_at <= end_date)

    total = await db.scalar(count_query)

    # Paginate
    query = query.order_by(ExitLog.verified_at.desc())
    query = query.offset(pagination.offset).limit(pagination.page_size)
    result = await db.execute(query)
    logs = result.scalars().all()

    items = []
    for log in logs:
        order = log.checkout_pass.order if log.checkout_pass else None
        items.append(ExitLogResponse(
            id=log.id,
            checkout_pass_id=log.checkout_pass_id,
            order_id=log.order_id,
            order_number=order.order_number if order else None,
            staff_id=log.staff_id,
            device_id=log.device_id,
            result=log.result.value,
            reason_code=log.reason,
            created_at=log.verified_at,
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


@router.post("/passes/{pass_id}/revoke", response_model=dict)
async def revoke_checkout_pass(
    pass_id: UUID,
    reason: str,
    current_user: User = Depends(require_security_staff),
    db: AsyncSession = Depends(get_db),
):
    """Revoke a checkout pass (admin/security only)."""
    correlation_id = generate_correlation_id()

    result = await db.execute(
        select(CheckoutPass)
        .options(selectinload(CheckoutPass.order))
        .where(CheckoutPass.id == pass_id)
    )
    checkout_pass = result.scalar_one_or_none()
    if not checkout_pass:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Checkout pass not found"
        )

    # Check store scope
    store_ids = getattr(current_user, '_security_store_ids', set())
    is_admin = getattr(current_user, '_is_admin', False)
    order = checkout_pass.order

    if not is_admin and store_ids and order and order.store_id not in store_ids:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied for this store"
        )

    if checkout_pass.status == CheckoutPassStatus.USED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot revoke already used pass"
        )

    checkout_pass.status = CheckoutPassStatus.REVOKED
    checkout_pass.revoked_at = datetime.now(timezone.utc)
    checkout_pass.revoked_reason = reason

    # Audit log
    audit = AuditLog(
        actor_id=current_user.id,
        actor_type="user",
        actor_identifier=current_user.email,
        action="checkout_pass.revoked",
        entity_type="checkout_pass",
        entity_id=checkout_pass.id,
        store_id=order.store_id if order else None,
        outcome="success",
        correlation_id=correlation_id,
        metadata={"reason": reason},
    )
    db.add(audit)
    await db.commit()

    return {"message": "Checkout pass revoked", "pass_id": str(pass_id)}