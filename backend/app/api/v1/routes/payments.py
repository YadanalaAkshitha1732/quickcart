"""Payment routes."""

from typing import Optional
from uuid import UUID
from datetime import datetime, timezone
from decimal import Decimal
from fastapi import APIRouter, Depends, Request, Query
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.config import settings
from app.core.security import (
    generate_correlation_id,
    hash_checkout_token,
    generate_checkout_token,
    encrypt_checkout_token,
)

import qrcode
import io
import base64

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
from app.api.v1.deps import get_current_user, get_current_store
from app.models.payment import Payment, PaymentEvent, PaymentStatus, PaymentProvider
from app.models.order import Order, OrderStatus
from app.models.checkout_pass import CheckoutPass, CheckoutPassStatus
from app.models.invoice import Invoice
from app.models.user import User
from app.models.audit_log import AuditLog
from app.schemas.payment import (
    PaymentResponse,
    PaymentInitiateRequest,
    PaymentInitiateResponse,
    PaymentStatusResponse,
    PaymentWebhookRequest,
    RefundRequest,
)
from app.schemas.common import PaginatedResponse, PaginationParams

router = APIRouter()


# Demo payment provider
class DemoPaymentProvider:
    """Demo payment provider for testing."""

    @staticmethod
    async def initiate_payment(payment: Payment, return_url: Optional[str] = None) -> PaymentInitiateResponse:
        """Initiate demo payment."""
        # In demo mode, we simulate immediate success or provide a test URL
        if settings.DEMO_PAYMENT_AUTO_SUCCESS:
            # Auto-success for testing
            return PaymentInitiateResponse(
                payment_id=payment.id,
                client_token="demo_token",
                payment_url=f"/payments/{payment.id}/demo/success",
                expires_at=payment.expires_at or datetime.now(timezone.utc),
            )
        else:
            # Return a test payment page URL
            return PaymentInitiateResponse(
                payment_id=payment.id,
                client_token="demo_token",
                payment_url=f"/payments/{payment.id}/demo",
                expires_at=payment.expires_at or datetime.now(timezone.utc),
            )

    @staticmethod
    async def process_payment(payment: Payment, success: bool = True) -> PaymentStatus:
        """Process demo payment."""
        if success:
            return PaymentStatus.SUCCEEDED
        return PaymentStatus.FAILED


async def handle_payment_success(
    db: AsyncSession,
    payment: Payment,
    provider_payment_id: str,
    correlation_id: str,
) -> str:
    """Handle successful payment - create invoice, checkout pass, deduct inventory. Returns the checkout token."""
    from app.core.security import generate_invoice_number, generate_checkout_token
    from app.models.checkout_pass import CheckoutPass, CheckoutPassStatus
    from app.models.invoice import Invoice
    from app.models.order import Order, OrderStatus, OrderItem
    from app.models.product import StoreProduct
    from sqlalchemy.orm import selectinload
    from sqlalchemy import select

    # Update payment
    payment.status = PaymentStatus.SUCCEEDED
    payment.provider_payment_id = provider_payment_id
    payment.paid_at = datetime.now(timezone.utc)
    payment.method = "demo"

    # Update order - load with relationships
    result = await db.execute(
        select(Order)
        .options(
            selectinload(Order.customer),
            selectinload(Order.store),
            selectinload(Order.items).joinedload(OrderItem.store_product),
        )
        .where(Order.id == payment.order_id)
    )
    order = result.scalar_one_or_none()
    checkout_token = None
    if order:
        order.status = OrderStatus.PAID
        order.paid_at = datetime.now(timezone.utc)

        # Deduct inventory from stock_quantity for each order item
        # Lock StoreProduct rows to prevent race conditions
        for item in order.items:
            if item.store_product_id:
                # Reload store_product with FOR UPDATE lock
                sp_result = await db.execute(
                    select(StoreProduct)
                    .where(StoreProduct.id == item.store_product_id)
                    .with_for_update()
                )
                store_product = sp_result.scalar_one_or_none()
                if store_product:
                    # Verify sufficient stock before deducting
                    if store_product.stock_quantity >= item.quantity:
                        store_product.stock_quantity -= item.quantity
                        # Audit log for stock deduction
                        audit = AuditLog(
                            actor_id=payment.customer_id,
                            actor_type="user",
                            actor_identifier=payment.customer.email if payment.customer else "system",
                            action="inventory.deducted",
                            entity_type="store_product",
                            entity_id=store_product.id,
                            store_id=order.store_id,
                            outcome="success",
                            correlation_id=correlation_id,
                            metadata={
                                "order_id": str(order.id),
                                "order_number": order.order_number,
                                "product_id": str(item.product_id),
                                "quantity_deducted": item.quantity,
                                "remaining_stock": store_product.stock_quantity,
                            },
                        )
                        db.add(audit)
                    else:
                        # This should not happen if checkout validation passed, but handle gracefully
                        from app.core.exceptions import ValidationException
                        raise ValidationException(
                            f"Insufficient stock for {item.product_name} at payment time. "
                            f"Available: {store_product.stock_quantity}, required: {item.quantity}"
                        )

        # Create invoice
        invoice = Invoice(
            invoice_number=generate_invoice_number(),
            order_id=order.id,
            customer_name=f"{order.customer.first_name} {order.customer.last_name}" if order.customer else "Customer",
            customer_email=order.customer.email if order.customer else None,
            customer_phone=order.customer.phone if order.customer else None,
            store_name=order.store.name if order.store else "Store",
            store_address=order.store.address if order.store else None,
            store_gstin=getattr(order.store, 'gstin', None) if order.store else None,
            subtotal=order.subtotal,
            discount_total=order.discount_total,
            tax_total=order.tax_total,
            total=order.total,
            currency=order.currency,
            payment_method=payment.method,
            payment_reference=provider_payment_id,
            items_snapshot={
                "items": [
                    {
                        "product_sku": item.product_sku,
                        "product_barcode": item.product_barcode,
                        "product_name": item.product_name,
                        "product_unit": item.product_unit,
                        "product_brand": item.product_brand,
                        "product_category": item.product_category,
                        "unit_price": str(item.unit_price),
                        "compare_at_price": str(item.compare_at_price) if item.compare_at_price else None,
                        "quantity": item.quantity,
                        "discount_per_item": str(item.discount_per_item),
                        "tax_rate": str(item.tax_rate),
                        "tax_amount": str(item.tax_amount),
                        "line_total": str(item.line_total),
                    }
                    for item in order.items
                ]
            },
            issued_at=datetime.now(timezone.utc),
        )
        db.add(invoice)

        # Create checkout pass
        checkout_token = generate_checkout_token()
        token_hash = hash_checkout_token(checkout_token)
        encrypted_token = encrypt_checkout_token(checkout_token)

        # Generate QR code for the checkout pass
        qr_data = f"quickcart://exit/{checkout_token}"
        qr_code_url = generate_qr_code(qr_data)

        checkout_pass = CheckoutPass(
            order_id=order.id,
            token_hash=token_hash,
            encrypted_token=encrypted_token,
            status=CheckoutPassStatus.ACTIVE,
            expires_at=datetime.now(timezone.utc).replace(hour=23, minute=59, second=59),  # Configurable
            qr_code_url=qr_code_url,
        )
        db.add(checkout_pass)

    await db.commit()
    return checkout_token


@router.post("/{payment_id}/initiate", response_model=PaymentInitiateResponse)
async def initiate_payment(
    payment_id: UUID,
    data: PaymentInitiateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Initiate payment for an order."""
    correlation_id = generate_correlation_id()

    result = await db.execute(
        select(Payment)
        .options(selectinload(Payment.order))
        .where(Payment.id == payment_id)
    )
    payment = result.scalar_one_or_none()
    if not payment:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Payment", payment_id)

    # Verify ownership
    if payment.customer_id != current_user.id:
        from app.core.exceptions import ForbiddenException
        raise ForbiddenException("Access denied")

    if payment.status != PaymentStatus.PENDING:
        from app.core.exceptions import ValidationException
        raise ValidationException("Payment is not in pending state")

    # Initiate with provider
    if payment.provider == PaymentProvider.DEMO:
        provider = DemoPaymentProvider()
        response = await provider.initiate_payment(payment, data.return_url)
    else:
        # Real provider integration would go here
        from app.core.exceptions import ValidationException
        raise ValidationException("Real payment provider not configured")

    # Audit log
    audit = AuditLog(
        actor_id=current_user.id,
        actor_type="user",
        actor_identifier=current_user.email,
        action="payment.initiated",
        entity_type="payment",
        entity_id=payment.id,
        store_id=payment.order.store_id if payment.order else None,
        outcome="success",
        correlation_id=correlation_id,
        metadata={"provider": payment.provider.value},
    )
    db.add(audit)
    await db.commit()

    return response


@router.post("/{payment_id}/demo/success")
async def demo_payment_success(
    payment_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Demo payment success endpoint."""
    correlation_id = generate_correlation_id()

    result = await db.execute(
        select(Payment)
        .options(selectinload(Payment.order))
        .where(Payment.id == payment_id)
    )
    payment = result.scalar_one_or_none()
    if not payment:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Payment", payment_id)

    if payment.customer_id != current_user.id:
        from app.core.exceptions import ForbiddenException
        raise ForbiddenException("Access denied")

    if payment.status != PaymentStatus.PENDING:
        from app.core.exceptions import ValidationException
        raise ValidationException("Payment already processed")

    # Process demo payment
    checkout_token = await handle_payment_success(
        db, payment, f"demo_{payment.id}", correlation_id
    )

    return {"message": "Payment successful", "payment_id": str(payment.id), "checkout_token": checkout_token}


@router.post("/{payment_id}/demo/fail")
async def demo_payment_fail(
    payment_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Demo payment failure endpoint."""
    correlation_id = generate_correlation_id()

    result = await db.execute(
        select(Payment)
        .options(selectinload(Payment.order))
        .where(Payment.id == payment_id)
    )
    payment = result.scalar_one_or_none()
    if not payment:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Payment", payment_id)

    if payment.customer_id != current_user.id:
        from app.core.exceptions import ForbiddenException
        raise ForbiddenException("Access denied")

    payment.status = PaymentStatus.FAILED
    payment.failure_reason = "Demo payment failed"
    payment.failure_code = "DEMO_FAILED"

    # Update order to FAILED status (allows retry)
    order = await db.get(Order, payment.order_id)
    if order:
        order.status = OrderStatus.FAILED

    await db.commit()

    # Audit log
    audit = AuditLog(
        actor_id=current_user.id,
        actor_type="user",
        actor_identifier=current_user.email,
        action="payment.failed",
        entity_type="payment",
        entity_id=payment.id,
        store_id=payment.order.store_id if payment.order else None,
        outcome="failure",
        correlation_id=correlation_id,
        metadata={"reason": "Demo payment failed"},
    )
    db.add(audit)
    await db.commit()

    return {"message": "Payment failed", "payment_id": str(payment.id)}


@router.get("/{payment_id}/status", response_model=PaymentStatusResponse)
async def get_payment_status(
    payment_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get payment status."""
    result = await db.execute(
        select(Payment)
        .options(selectinload(Payment.order))
        .where(Payment.id == payment_id)
    )
    payment = result.scalar_one_or_none()
    if not payment:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Payment", payment_id)

    if payment.customer_id != current_user.id:
        from app.core.exceptions import ForbiddenException
        raise ForbiddenException("Access denied")

    return PaymentStatusResponse(
        payment_id=payment.id,
        status=payment.status,
        order_id=payment.order_id,
        amount=payment.amount,
        currency=payment.currency,
        paid_at=payment.paid_at,
        failure_reason=payment.failure_reason,
    )


@router.post("/webhook/{provider}")
async def payment_webhook(
    provider: PaymentProvider,
    request: Request,
    data: PaymentWebhookRequest,
    db: AsyncSession = Depends(get_db),
):
    """Handle payment provider webhook."""
    # Verify signature (implementation depends on provider)
    # For demo, skip verification

    correlation_id = generate_correlation_id()

    # Check idempotency
    result = await db.execute(
        select(PaymentEvent).where(
            PaymentEvent.provider == provider,
            PaymentEvent.provider_event_id == data.event_id,
        )
    )
    existing = result.scalar_one_or_none()
    if existing:
        if existing.processed:
            return {"status": "already_processed"}
        # Process if not yet processed

    # Create event record
    event = PaymentEvent(
        payment_id=None,  # Will be set after finding payment
        provider=provider,
        provider_event_id=data.event_id,
        event_type=data.event_type,
        status="received",
        payload=data.payload,
    )
    db.add(event)
    await db.flush()

    # Find payment by provider reference
    provider_payment_id = data.payload.get("payment_id") or data.payload.get("id")
    result = await db.execute(
        select(Payment).where(Payment.provider_payment_id == provider_payment_id)
    )
    payment = result.scalar_one_or_none()

    if payment:
        event.payment_id = payment.id

        # Process based on event type
        if data.event_type in ["payment.captured", "payment.succeeded", "charge.succeeded"]:
            if payment.status == PaymentStatus.PENDING:
                await handle_payment_success(db, payment, provider_payment_id, correlation_id)
                event.status = "processed"
                event.processed = True
                event.processed_at = datetime.now(timezone.utc)
        elif data.event_type in ["payment.failed", "charge.failed"]:
            if payment.status == PaymentStatus.PENDING:
                payment.status = PaymentStatus.FAILED
                payment.failure_reason = data.payload.get("error_description", "Payment failed")
                payment.failure_code = data.payload.get("error_code", "FAILED")
                event.status = "processed"
                event.processed = True
                event.processed_at = datetime.now(timezone.utc)

    await db.commit()

    return {"status": "received"}


@router.post("/refund", response_model=PaymentResponse)
async def refund_payment(
    data: RefundRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Process refund (admin/management only)."""
    from app.api.v1.deps import require_management
    from app.models.order import Order, OrderItem
    from app.models.product import StoreProduct
    from sqlalchemy import select
    from sqlalchemy.orm import selectinload
    # This would need proper permission check
    correlation_id = generate_correlation_id()

    result = await db.execute(
        select(Payment)
        .options(selectinload(Payment.order).selectinload(Order.items).joinedload(OrderItem.store_product))
        .where(Payment.id == data.payment_id)
    )
    payment = result.scalar_one_or_none()
    if not payment:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Payment", data.payment_id)

    if not payment.can_be_refunded:
        from app.core.exceptions import ValidationException
        raise ValidationException("Payment cannot be refunded")

    refund_amount = data.amount or (payment.amount - payment.refunded_amount)

    # In real implementation, call provider refund API
    # For demo, just update records
    payment.refunded_amount += refund_amount
    payment.refunded_at = datetime.now(timezone.utc)
    if payment.refunded_amount >= payment.amount:
        payment.status = PaymentStatus.REFUNDED
    else:
        payment.status = PaymentStatus.PARTIALLY_REFUNDED

    # Restore stock for refunded items
    if payment.order and payment.order.items:
        for item in payment.order.items:
            if item.store_product_id and item.store_product:
                # Reload store_product with FOR UPDATE lock
                sp_result = await db.execute(
                    select(StoreProduct)
                    .where(StoreProduct.id == item.store_product_id)
                    .with_for_update()
                )
                store_product = sp_result.scalar_one_or_none()
                if store_product:
                    # Restore the quantity that was deducted
                    # For full refund, restore full quantity; for partial, calculate proportionally
                    if payment.refunded_amount >= payment.amount:
                        # Full refund - restore all items
                        quantity_to_restore = item.quantity
                    else:
                        # Partial refund - proportional restore (simplified)
                        # In reality, you'd track which specific items were refunded
                        quantity_to_restore = int(item.quantity * (refund_amount / payment.amount))

                    if quantity_to_restore > 0:
                        store_product.stock_quantity += quantity_to_restore
                        # Audit log for stock restoration
                        audit = AuditLog(
                            actor_id=current_user.id,
                            actor_type="user",
                            actor_identifier=current_user.email,
                            action="inventory.restored",
                            entity_type="store_product",
                            entity_id=store_product.id,
                            store_id=payment.order.store_id,
                            outcome="success",
                            correlation_id=correlation_id,
                            metadata={
                                "order_id": str(payment.order.id),
                                "order_number": payment.order.order_number,
                                "product_id": str(item.product_id),
                                "quantity_restored": quantity_to_restore,
                                "new_stock": store_product.stock_quantity,
                                "refund_amount": str(refund_amount),
                                "refund_type": "full" if payment.refunded_amount >= payment.amount else "partial",
                            },
                        )
                        db.add(audit)

    await db.commit()
    await db.refresh(payment)

    # Audit log
    audit = AuditLog(
        actor_id=current_user.id,
        actor_type="user",
        actor_identifier=current_user.email,
        action="payment.refunded",
        entity_type="payment",
        entity_id=payment.id,
        store_id=payment.order.store_id if payment.order else None,
        outcome="success",
        correlation_id=correlation_id,
        metadata={"refund_amount": str(refund_amount), "reason": data.reason},
    )
    db.add(audit)
    await db.commit()

    return PaymentResponse.model_validate(payment)