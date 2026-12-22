"""Order routes."""

from typing import Optional, List
from uuid import UUID
from decimal import Decimal
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload, joinedload

from app.core.database import get_db
from app.core.security import (
    generate_correlation_id,
    generate_order_number,
    decrypt_checkout_token,
    hash_checkout_token,
)
from app.api.v1.deps import get_current_user, get_current_store, require_staff_access
from app.models.cart import Cart, CartItem, CartStatus
from app.models.order import Order, OrderItem, OrderStatus
from app.models.product import StoreProduct, Product
from app.models.payment import Payment, PaymentStatus, PaymentProvider
from app.models.store import Store
from app.models.user import User, RoleName
from app.models.checkout_pass import CheckoutPass, CheckoutPassStatus
from app.models.invoice import Invoice
from app.models.audit_log import AuditLog
from app.schemas.order import (
    OrderResponse,
    OrderSummary,
    CheckoutRequest,
    CheckoutResponse,
    CheckoutPassResponse,
    RetryPaymentRequest,
    RetryPaymentResponse,
)
from app.schemas.checkout_pass import CheckoutPassTokenResponse
from app.schemas.payment import PaymentResponse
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


def calculate_order_totals(cart: Cart) -> tuple:
    """Calculate order totals from cart (server-authoritative)."""
    subtotal = Decimal("0.00")
    discount_total = Decimal("0.00")
    tax_total = Decimal("0.00")

    for item in cart.items:
        if not item.store_product or not item.store_product.product:
            continue

        quantity = item.quantity
        unit_price = item.store_product.price  # Current price
        item_subtotal = unit_price * quantity

        # Calculate discount
        item_discount = Decimal("0.00")
        if item.store_product.compare_at_price and item.store_product.compare_at_price > unit_price:
            item_discount = (item.store_product.compare_at_price - unit_price) * quantity

        # Calculate tax
        tax_rate = item.store_product.product.tax_rate
        taxable_amount = item_subtotal - item_discount
        item_tax = (taxable_amount * tax_rate).quantize(Decimal("0.01"))

        subtotal += item_subtotal
        discount_total += item_discount
        tax_total += item_tax

    total = (subtotal - discount_total + tax_total).quantize(Decimal("0.01"))
    return (
        subtotal.quantize(Decimal("0.01")),
        discount_total.quantize(Decimal("0.01")),
        tax_total.quantize(Decimal("0.01")),
        total,
    )


@router.post("/checkout", response_model=CheckoutResponse)
async def checkout(
    data: CheckoutRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Checkout - create order from cart and initiate payment."""
    correlation_id = generate_correlation_id()

    # Get store
    from app.models.store import Store
    result = await db.execute(select(Store).where(Store.id == data.store_id))
    store = result.scalar_one_or_none()
    if not store:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Store", data.store_id)

    # Generate idempotency key early to check for existing payment
    from app.core.security import generate_idempotency_key
    idempotency_key = data.idempotency_key or generate_idempotency_key()

    # Check for existing payment with same idempotency key (idempotency protection)
    result = await db.execute(
        select(Payment)
        .options(selectinload(Payment.order).selectinload(Order.items))
        .where(Payment.idempotency_key == idempotency_key)
    )
    existing_payment = result.scalar_one_or_none()
    if existing_payment:
        # Return existing order and payment info
        order = existing_payment.order
        if order:
            # Reload order with items
            result = await db.execute(
                select(Order)
                .options(selectinload(Order.items))
                .where(Order.id == order.id)
            )
            order = result.scalar_one()

            # Audit log for idempotent request
            audit = AuditLog(
                actor_id=current_user.id,
                actor_type="user",
                actor_identifier=current_user.email,
                action="order.checkout_idempotent",
                entity_type="order",
                entity_id=order.id,
                store_id=store.id,
                outcome="success",
                correlation_id=correlation_id,
                metadata={
                    "order_number": order.order_number,
                    "idempotency_key": idempotency_key,
                },
            )
            db.add(audit)
            await db.commit()

            # Build response for existing order
            order_data = {
                "id": order.id,
                "order_number": order.order_number,
                "customer_id": order.customer_id,
                "store_id": order.store_id,
                "status": order.status,
                "subtotal": order.subtotal,
                "discount_total": order.discount_total,
                "tax_total": order.tax_total,
                "total": order.total,
                "currency": order.currency,
                "notes": order.notes,
                "paid_at": order.paid_at,
                "cancelled_at": order.cancelled_at,
                "cancelled_reason": order.cancelled_reason,
                "items": [
                    {
                        "id": item.id,
                        "order_id": item.order_id,
                        "product_id": item.product_id,
                        "store_product_id": item.store_product_id,
                        "product_sku": item.product_sku,
                        "product_barcode": item.product_barcode,
                        "product_name": item.product_name,
                        "product_unit": item.product_unit,
                        "product_brand": item.product_brand,
                        "product_category": item.product_category,
                        "product_tax_category": item.product_tax_category,
                        "unit_price": item.unit_price,
                        "compare_at_price": item.compare_at_price,
                        "quantity": item.quantity,
                        "discount_per_item": item.discount_per_item,
                        "tax_rate": item.tax_rate,
                        "tax_amount": item.tax_amount,
                        "line_total": item.line_total,
                        "created_at": item.created_at,
                    }
                    for item in order.items
                ],
                "created_at": order.created_at,
                "updated_at": order.updated_at,
            }

            if existing_payment.provider == PaymentProvider.DEMO:
                payment_url = f"/payments/{existing_payment.id}/demo"
            else:
                payment_url = None

            return CheckoutResponse(
                order=OrderResponse.model_validate(order_data),
                payment_id=existing_payment.id,
                payment_client_token=None,
                payment_url=payment_url,
                requires_payment=existing_payment.status == PaymentStatus.PENDING,
            )

    # Get active cart
    result = await db.execute(
        select(Cart)
        .options(
            selectinload(Cart.items)
            .joinedload(CartItem.store_product)
            .joinedload(StoreProduct.product)
        )
        .where(
            Cart.customer_id == current_user.id,
            Cart.store_id == store.id,
            Cart.status == CartStatus.ACTIVE,
        )
    )
    cart = result.scalar_one_or_none()

    if not cart or not cart.items:
        from app.core.exceptions import ValidationException
        raise ValidationException("Cart is empty")

    # Verify all items still available and recalculate prices
    # Lock StoreProduct rows to prevent race conditions between checkout and payment
    for item in cart.items:
        if not item.store_product or not item.store_product.is_available:
            from app.core.exceptions import ValidationException
            raise ValidationException(f"Product {item.store_product.product.name if item.store_product else 'unknown'} is no longer available")

        # Reload store_product with FOR UPDATE lock to prevent concurrent checkout/payment conflicts
        sp_result = await db.execute(
            select(StoreProduct)
            .where(StoreProduct.id == item.store_product_id)
            .with_for_update()
        )
        locked_store_product = sp_result.scalar_one_or_none()
        if not locked_store_product:
            from app.core.exceptions import ValidationException
            raise ValidationException("Product no longer available")

        # Validate against total stock (locked row)
        if item.quantity > locked_store_product.stock_quantity:
            from app.core.exceptions import ValidationException
            raise ValidationException(
                f"Insufficient stock for {locked_store_product.product.name}. "
                f"Total stock: {locked_store_product.stock_quantity}, requested: {item.quantity}"
            )

    # Calculate totals
    subtotal, discount_total, tax_total, total = calculate_order_totals(cart)

    # Create order
    order = Order(
        order_number=generate_order_number(),
        customer_id=current_user.id,
        store_id=store.id,
        status=OrderStatus.PENDING,
        subtotal=subtotal,
        discount_total=discount_total,
        tax_total=tax_total,
        total=total,
        currency=store.currency,
        notes=data.notes,
    )
    db.add(order)
    await db.flush()

    # Create order items (immutable snapshots)
    for item in cart.items:
        sp = item.store_product
        product = sp.product

        # Calculate line totals
        line_subtotal = sp.price * item.quantity
        line_discount = Decimal("0.00")
        if sp.compare_at_price and sp.compare_at_price > sp.price:
            line_discount = (sp.compare_at_price - sp.price) * item.quantity

        tax_rate = product.tax_rate
        taxable = line_subtotal - line_discount
        tax_amount = (taxable * tax_rate).quantize(Decimal("0.01"))
        line_total = (line_subtotal - line_discount + tax_amount).quantize(Decimal("0.01"))

        order_item = OrderItem(
            order_id=order.id,
            product_id=product.id,
            store_product_id=sp.id,
            product_sku=product.sku,
            product_barcode=product.barcode,
            product_name=product.name,
            product_unit=product.unit,
            product_brand=product.brand,
            product_category=product.category,
            product_tax_category=product.tax_category.value,
            unit_price=sp.price,
            compare_at_price=sp.compare_at_price,
            quantity=item.quantity,
            discount_per_item=(sp.compare_at_price - sp.price) if sp.compare_at_price and sp.compare_at_price > sp.price else Decimal("0.00"),
            tax_rate=tax_rate,
            tax_amount=tax_amount,
            line_total=line_total,
        )
        db.add(order_item)

    # Create payment record
    payment = Payment(
        order_id=order.id,
        customer_id=current_user.id,
        provider=PaymentProvider.DEMO,  # Default to demo, can be overridden
        idempotency_key=idempotency_key,
        amount=total,
        currency=store.currency,
        status=PaymentStatus.PENDING,
        description=f"Order {order.order_number}",
        expires_at=datetime.now(timezone.utc).replace(hour=23, minute=59, second=59),  # End of day
    )
    db.add(payment)

    # Update cart status
    cart.status = CartStatus.CONVERTED

    # Release reservations (will be handled by payment flow)
    for item in cart.items:
        if item.store_product:
            item.store_product.reserved_quantity = max(
                0, item.store_product.reserved_quantity - item.quantity
            )

    await db.commit()

    # Reload order with items for response
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.id == order.id)
    )
    order = result.scalar_one()

    await db.refresh(payment)

    # Audit log
    audit = AuditLog(
        actor_id=current_user.id,
        actor_type="user",
        actor_identifier=current_user.email,
        action="order.created",
        entity_type="order",
        entity_id=order.id,
        store_id=store.id,
        outcome="success",
        correlation_id=correlation_id,
        metadata={
            "order_number": order.order_number,
            "total": str(total),
            "item_count": len(cart.items),
        },
    )
    db.add(audit)
    await db.commit()

    # Manually construct response to avoid lazy-loading issues
    order_data = {
        "id": order.id,
        "order_number": order.order_number,
        "customer_id": order.customer_id,
        "store_id": order.store_id,
        "status": order.status,
        "subtotal": order.subtotal,
        "discount_total": order.discount_total,
        "tax_total": order.tax_total,
        "total": order.total,
        "currency": order.currency,
        "notes": order.notes,
        "paid_at": order.paid_at,
        "cancelled_at": order.cancelled_at,
        "cancelled_reason": order.cancelled_reason,
        "items": [
            {
                "id": item.id,
                "order_id": item.order_id,
                "product_id": item.product_id,
                "store_product_id": item.store_product_id,
                "product_sku": item.product_sku,
                "product_barcode": item.product_barcode,
                "product_name": item.product_name,
                "product_unit": item.product_unit,
                "product_brand": item.product_brand,
                "product_category": item.product_category,
                "product_tax_category": item.product_tax_category,
                "unit_price": item.unit_price,
                "compare_at_price": item.compare_at_price,
                "quantity": item.quantity,
                "discount_per_item": item.discount_per_item,
                "tax_rate": item.tax_rate,
                "tax_amount": item.tax_amount,
                "line_total": item.line_total,
                "created_at": item.created_at,
            }
            for item in order.items
        ],
        "created_at": order.created_at,
        "updated_at": order.updated_at,
    }

    # For demo mode, return payment initiation info
    if payment.provider == PaymentProvider.DEMO:
        payment_url = f"/payments/{payment.id}/demo"
    else:
        payment_url = None

    return CheckoutResponse(
        order=OrderResponse.model_validate(order_data),
        payment_id=payment.id,
        payment_client_token=None,
        payment_url=payment_url,
        requires_payment=payment.status == PaymentStatus.PENDING,
    )


@router.post("/{order_id}/retry-payment", response_model=RetryPaymentResponse)
async def retry_payment(
    order_id: UUID,
    data: RetryPaymentRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Retry payment for an existing pending order."""
    correlation_id = generate_correlation_id()

    # Get order
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items).joinedload(OrderItem.store_product).joinedload(StoreProduct.product))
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

    # Order must be pending (not paid, not cancelled)
    if order.status != OrderStatus.PENDING:
        from app.core.exceptions import ValidationException
        raise ValidationException("Only pending orders can be retried")

    # Verify store matches
    if order.store_id != data.store_id:
        from app.core.exceptions import ValidationException
        raise ValidationException("Store mismatch")

    # Verify all items still available
    for item in order.items:
        if not item.store_product or not item.store_product.is_available:
            from app.core.exceptions import ValidationException
            raise ValidationException(f"Product {item.store_product.product.name if item.store_product else 'unknown'} is no longer available")

        # Reload store_product with FOR UPDATE lock to prevent concurrent checkout/payment conflicts
        sp_result = await db.execute(
            select(StoreProduct)
            .where(StoreProduct.id == item.store_product_id)
            .with_for_update()
        )
        locked_store_product = sp_result.scalar_one_or_none()
        if not locked_store_product:
            from app.core.exceptions import ValidationException
            raise ValidationException("Product no longer available")

        # Validate against total stock (locked row)
        if item.quantity > locked_store_product.stock_quantity:
            from app.core.exceptions import ValidationException
            raise ValidationException(
                f"Insufficient stock for {locked_store_product.product.name}. "
                f"Total stock: {locked_store_product.stock_quantity}, requested: {item.quantity}"
            )

    # Get store
    from app.models.store import Store
    result = await db.execute(select(Store).where(Store.id == order.store_id))
    store = result.scalar_one_or_none()
    if not store:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Store", order.store_id)

    # Check for existing PENDING payment for this order
    from app.models.payment import Payment, PaymentStatus
    result = await db.execute(
        select(Payment)
        .where(Payment.order_id == order.id, Payment.status == PaymentStatus.PENDING)
    )
    existing_pending_payment = result.scalar_one_or_none()

    if existing_pending_payment:
        # Reuse existing pending payment
        payment = existing_pending_payment
        payment.idempotency_key = data.idempotency_key or payment.idempotency_key
        payment.expires_at = datetime.now(timezone.utc).replace(hour=23, minute=59, second=59)
    else:
        # Create new payment record
        from app.core.security import generate_idempotency_key
        idempotency_key = data.idempotency_key or generate_idempotency_key()

        payment = Payment(
            order_id=order.id,
            customer_id=current_user.id,
            provider=PaymentProvider.DEMO,
            idempotency_key=idempotency_key,
            amount=order.total,
            currency=store.currency,
            status=PaymentStatus.PENDING,
            description=f"Order {order.order_number} (retry)",
            expires_at=datetime.now(timezone.utc).replace(hour=23, minute=59, second=59),
        )
        db.add(payment)

    await db.commit()
    await db.refresh(payment)

    # Reload order with items for response
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.id == order.id)
    )
    order = result.scalar_one()

    # Manually construct response to avoid lazy-loading issues
    order_data = {
        "id": order.id,
        "order_number": order.order_number,
        "customer_id": order.customer_id,
        "store_id": order.store_id,
        "status": order.status,
        "subtotal": order.subtotal,
        "discount_total": order.discount_total,
        "tax_total": order.tax_total,
        "total": order.total,
        "currency": order.currency,
        "notes": order.notes,
        "paid_at": order.paid_at,
        "cancelled_at": order.cancelled_at,
        "cancelled_reason": order.cancelled_reason,
        "items": [
            {
                "id": item.id,
                "order_id": item.order_id,
                "product_id": item.product_id,
                "store_product_id": item.store_product_id,
                "product_sku": item.product_sku,
                "product_barcode": item.product_barcode,
                "product_name": item.product_name,
                "product_unit": item.product_unit,
                "product_brand": item.product_brand,
                "product_category": item.product_category,
                "product_tax_category": item.product_tax_category,
                "unit_price": item.unit_price,
                "compare_at_price": item.compare_at_price,
                "quantity": item.quantity,
                "discount_per_item": item.discount_per_item,
                "tax_rate": item.tax_rate,
                "tax_amount": item.tax_amount,
                "line_total": item.line_total,
                "created_at": item.created_at,
            }
            for item in order.items
        ],
        "created_at": order.created_at,
        "updated_at": order.updated_at,
    }

    # For demo mode, return payment initiation info
    if payment.provider == PaymentProvider.DEMO:
        payment_url = f"/payments/{payment.id}/demo"
    else:
        payment_url = None

    # Audit log
    audit = AuditLog(
        actor_id=current_user.id,
        actor_type="user",
        actor_identifier=current_user.email,
        action="payment.retry",
        entity_type="payment",
        entity_id=payment.id,
        store_id=store.id,
        outcome="success",
        correlation_id=correlation_id,
        metadata={
            "order_number": order.order_number,
            "total": str(order.total),
            "retry": True,
        },
    )
    db.add(audit)
    await db.commit()

    return RetryPaymentResponse(
        order=OrderResponse.model_validate(order_data),
        payment_id=payment.id,
        payment_client_token=None,
        payment_url=payment_url,
        requires_payment=payment.status == PaymentStatus.PENDING,
    )


@router.get("", response_model=PaginatedResponse[OrderSummary])
async def list_orders(
    pagination: PaginationParams = Depends(),
    status: Optional[OrderStatus] = None,
    store_id: Optional[UUID] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List current user's orders."""
    from app.schemas.common import PaginatedResponse
    from app.models.user import Role

    # Get user's primary role
    primary_role = None
    if current_user.role_id:
        result = await db.execute(
            select(Role.name).where(Role.id == current_user.role_id)
        )
        primary_role = result.scalar_one_or_none()

    # Staff roles that can view store orders
    staff_roles = {RoleName.SECURITY, RoleName.ADMIN, RoleName.PRODUCT_MANAGER, RoleName.STORE_MANAGER}
    is_staff = primary_role in staff_roles
    is_admin = primary_role == RoleName.ADMIN

    # Staff store scope (primary store for non-admin staff)
    user_store_ids = set()
    if not is_admin and current_user.store_id:
        user_store_ids.add(current_user.store_id)

    query = select(Order).options(selectinload(Order.items))

    if is_staff and store_id:
        # Staff viewing store orders
        if store_id not in user_store_ids and not is_admin:
            from app.core.exceptions import ForbiddenException
            raise ForbiddenException("Access denied for this store")
        query = query.where(Order.store_id == store_id)
    else:
        # Customer viewing own orders
        query = query.where(Order.customer_id == current_user.id)

    if status:
        query = query.where(Order.status == status)

    # Count total
    count_query = select(func.count()).select_from(query.subquery())
    total = await db.scalar(count_query)

    # Paginate
    query = query.order_by(Order.created_at.desc())
    query = query.offset(pagination.offset).limit(pagination.page_size)
    result = await db.execute(query)
    orders = result.scalars().all()

    items = []
    for order in orders:
        items.append(OrderSummary(
            id=order.id,
            order_number=order.order_number,
            status=order.status,
            total=order.total,
            currency=order.currency,
            item_count=len(order.items),
            created_at=order.created_at,
            paid_at=order.paid_at,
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


@router.get("/{order_id}", response_model=OrderResponse)
async def get_order(
    order_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get order by ID."""
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.id == order_id)
    )
    order = result.scalar_one_or_none()
    if not order:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Order", order_id)

    # Check ownership using primary role
    from app.models.user import Role

    primary_role = None
    if current_user.role_id:
        result = await db.execute(
            select(Role.name).where(Role.id == current_user.role_id)
        )
        primary_role = result.scalar_one_or_none()

    is_admin = primary_role == RoleName.ADMIN
    user_stores = set()
    if not is_admin and current_user.store_id:
        user_stores.add(current_user.store_id)

    if not is_admin and order.customer_id != current_user.id:
        if order.store_id not in user_stores:
            from app.core.exceptions import ForbiddenException
            raise ForbiddenException("Access denied")

    return OrderResponse.model_validate(order)


@router.get("/{order_id}/checkout-pass", response_model=CheckoutPassResponse)
async def get_checkout_pass(
    order_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get checkout pass for a paid order (customer only)."""
    # Get order
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.customer))
        .where(Order.id == order_id)
    )
    order = result.scalar_one_or_none()
    if not order:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Order", order_id)

    # Only the customer who placed the order can access the pass
    if order.customer_id != current_user.id:
        from app.core.exceptions import ForbiddenException
        raise ForbiddenException("Access denied")

    # Order must be paid
    if order.status != OrderStatus.PAID:
        from app.core.exceptions import ValidationException
        raise ValidationException("Order is not paid")

    # Get checkout pass
    result = await db.execute(
        select(CheckoutPass).where(CheckoutPass.order_id == order.id)
    )
    checkout_pass = result.scalar_one_or_none()
    if not checkout_pass:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("CheckoutPass", order.id)

    # Get invoice
    result = await db.execute(
        select(Invoice).where(Invoice.order_id == order.id)
    )
    invoice = result.scalar_one_or_none()

    # Generate QR code URL if not present
    qr_code_url = checkout_pass.qr_code_url
    if not qr_code_url and checkout_pass.encrypted_token:
        # Decrypt token to generate QR code
        token = decrypt_checkout_token(checkout_pass.encrypted_token)
        qr_data = f"quickcart://exit/{token}"
        qr_code_url = generate_qr_code(qr_data)
    elif not qr_code_url:
        # Fallback: generate QR code with pass ID (won't work for verification but provides an image)
        qr_code_url = generate_qr_code(f"quickcart://exit/{checkout_pass.id}")

    return CheckoutPassResponse(
        order_id=order.id,
        order_number=order.order_number,
        token=None,  # Token only returned at payment success, not stored
        qr_code_url=qr_code_url,
        status=checkout_pass.status.value,
        expires_at=checkout_pass.expires_at,
        invoice_number=invoice.invoice_number if invoice else None,
        issued_at=checkout_pass.created_at,
    )


@router.post("/{order_id}/checkout-pass/token", response_model=CheckoutPassTokenResponse)
async def get_checkout_pass_token(
    order_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get the checkout pass token for the authenticated customer (owner only)."""
    # Get order
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.customer))
        .where(Order.id == order_id)
    )
    order = result.scalar_one_or_none()
    if not order:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Order", order_id)

    # Only the customer who placed the order can access the token
    if order.customer_id != current_user.id:
        from app.core.exceptions import ForbiddenException
        raise ForbiddenException("Access denied")

    # Order must be paid
    if order.status != OrderStatus.PAID:
        from app.core.exceptions import ValidationException
        raise ValidationException("Order is not paid")

    # Get checkout pass
    result = await db.execute(
        select(CheckoutPass).where(CheckoutPass.order_id == order.id)
    )
    checkout_pass = result.scalar_one_or_none()
    if not checkout_pass:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("CheckoutPass", order.id)

    if not checkout_pass.encrypted_token:
        from app.core.exceptions import ValidationException
        raise ValidationException("Token not available for this pass (created before encryption was added)")

    # Decrypt and return the token
    from app.core.security import decrypt_checkout_token, hash_checkout_token
    token = decrypt_checkout_token(checkout_pass.encrypted_token)

    # Verify the token matches the hash
    if hash_checkout_token(token) != checkout_pass.token_hash:
        from app.core.exceptions import ValidationException
        raise ValidationException("Token verification failed")

    # Audit log
    from app.core.security import generate_correlation_id
    from app.models.audit_log import AuditLog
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

    return CheckoutPassTokenResponse(token=token)


@router.post("/{order_id}/cancel", response_model=OrderResponse)
async def cancel_order(
    order_id: UUID,
    reason: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Cancel order (if still pending)."""
    correlation_id = generate_correlation_id()

    result = await db.execute(select(Order).where(Order.id == order_id))
    order = result.scalar_one_or_none()
    if not order:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Order", order_id)

    if order.customer_id != current_user.id:
        from app.core.exceptions import ForbiddenException
        raise ForbiddenException("Access denied")

    if order.status != OrderStatus.PENDING:
        from app.core.exceptions import ValidationException
        raise ValidationException("Only pending orders can be cancelled")

    order.status = OrderStatus.CANCELLED
    order.cancelled_at = datetime.now(timezone.utc)
    order.cancelled_reason = reason

    # Cancel associated payments
    result = await db.execute(
        select(Payment).where(Payment.order_id == order.id)
    )
    payments = result.scalars().all()
    for payment in payments:
        if payment.status == PaymentStatus.PENDING:
            payment.status = PaymentStatus.CANCELLED

    await db.commit()
    await db.refresh(order)

    # Audit log
    audit = AuditLog(
        actor_id=current_user.id,
        actor_type="user",
        actor_identifier=current_user.email,
        action="order.cancelled",
        entity_type="order",
        entity_id=order.id,
        store_id=order.store_id,
        outcome="success",
        correlation_id=correlation_id,
        metadata={"reason": reason},
    )
    db.add(audit)
    await db.commit()

    return OrderResponse.model_validate(order)