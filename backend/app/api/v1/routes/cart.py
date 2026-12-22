"""Cart routes."""

from typing import Optional, List
from uuid import UUID
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload, joinedload

from app.core.database import get_db
from app.core.security import generate_correlation_id
from app.api.v1.deps import get_current_user, get_current_store
from app.models.cart import Cart, CartItem, CartStatus
from app.models.product import StoreProduct, Product
from app.models.store import Store
from app.models.user import User
from app.models.audit_log import AuditLog
from app.schemas.cart import (
    CartResponse,
    CartItemResponse,
    CartItemCreate,
    CartItemUpdate,
    CartSummary,
)
from app.schemas.product import StoreProductResponse

router = APIRouter()


async def get_or_create_cart(
    db: AsyncSession,
    customer_id: UUID,
    store_id: UUID,
) -> Cart:
    """Get active cart or create new one."""
    result = await db.execute(
        select(Cart)
        .where(
            Cart.customer_id == customer_id,
            Cart.store_id == store_id,
            Cart.status == CartStatus.ACTIVE,
        )
        .options(selectinload(Cart.items).joinedload(CartItem.store_product).joinedload(StoreProduct.product))
    )
    cart = result.scalar_one_or_none()

    if not cart:
        cart = Cart(customer_id=customer_id, store_id=store_id, status=CartStatus.ACTIVE)
        db.add(cart)
        await db.flush()

    return cart


def calculate_cart_summary(cart: Cart) -> CartSummary:
    """Calculate cart totals (server-authoritative)."""
    item_count = 0
    subtotal = Decimal("0.00")
    discount_total = Decimal("0.00")
    estimated_tax = Decimal("0.00")

    for item in cart.items:
        if not item.store_product or not item.store_product.product:
            continue

        quantity = item.quantity
        unit_price = item.store_product.price  # Current price from store_product
        item_subtotal = unit_price * quantity

        # Calculate discount
        item_discount = Decimal("0.00")
        if item.store_product.compare_at_price and item.store_product.compare_at_price > unit_price:
            item_discount = (item.store_product.compare_at_price - unit_price) * quantity

        # Calculate tax
        tax_rate = item.store_product.product.tax_rate
        taxable_amount = item_subtotal - item_discount
        item_tax = (taxable_amount * tax_rate).quantize(Decimal("0.01"))

        item_count += quantity
        subtotal += item_subtotal
        discount_total += item_discount
        estimated_tax += item_tax

    return CartSummary(
        item_count=item_count,
        subtotal=subtotal.quantize(Decimal("0.01")),
        discount_total=discount_total.quantize(Decimal("0.01")),
        estimated_tax=estimated_tax.quantize(Decimal("0.01")),
        estimated_total=(subtotal - discount_total + estimated_tax).quantize(Decimal("0.01")),
        currency="INR",
    )


@router.get("", response_model=CartResponse)
async def get_cart(
    current_user: User = Depends(get_current_user),
    store: Store = Depends(get_current_store),
    db: AsyncSession = Depends(get_db),
):
    """Get current user's cart for the store."""
    cart = await get_or_create_cart(db, current_user.id, store.id)

    # Load items with store_product and product
    result = await db.execute(
        select(Cart)
        .where(Cart.id == cart.id)
        .options(
            selectinload(Cart.items)
            .joinedload(CartItem.store_product)
            .joinedload(StoreProduct.product)
        )
    )
    cart = result.scalar_one()

    # Build items with current prices
    items = []
    for item in cart.items:
        if item.store_product and item.store_product.product:
            # Update unit_price to current price
            item.unit_price = item.store_product.price
            items.append(CartItemResponse.model_validate(item))

    await db.commit()  # Save any price updates

    summary = calculate_cart_summary(cart)

    return CartResponse(
        id=cart.id,
        customer_id=cart.customer_id,
        store_id=cart.store_id,
        status=cart.status,
        session_id=cart.session_id,
        expires_at=cart.expires_at,
        items=items,
        summary=summary,
        created_at=cart.created_at,
        updated_at=cart.updated_at,
    )


@router.post("/items", response_model=CartItemResponse, status_code=201)
async def add_to_cart(
    data: CartItemCreate,
    current_user: User = Depends(get_current_user),
    store: Store = Depends(get_current_store),
    db: AsyncSession = Depends(get_db),
):
    """Add item to cart."""
    correlation_id = generate_correlation_id()

    # Verify store product exists and is available
    result = await db.execute(
        select(StoreProduct)
        .options(joinedload(StoreProduct.product))
        .where(StoreProduct.id == data.store_product_id, StoreProduct.store_id == store.id)
    )
    store_product = result.scalar_one_or_none()

    if not store_product:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Product", data.store_product_id)

    if not store_product.is_available:
        from app.core.exceptions import ValidationException
        raise ValidationException("Product is not available")

    if not store_product.is_in_stock:
        from app.core.exceptions import ValidationException
        raise ValidationException("Product is out of stock")

    if data.quantity > store_product.available_quantity:
        from app.core.exceptions import ValidationException
        raise ValidationException(
            f"Only {store_product.available_quantity} units available"
        )

    # Get or create cart
    cart = await get_or_create_cart(db, current_user.id, store.id)

    # Check if item already in cart
    result = await db.execute(
        select(CartItem).where(
            CartItem.cart_id == cart.id,
            CartItem.store_product_id == data.store_product_id,
        )
    )
    existing_item = result.scalar_one_or_none()

    if existing_item:
        # Update quantity
        new_quantity = existing_item.quantity + data.quantity
        if new_quantity > store_product.available_quantity:
            from app.core.exceptions import ValidationException
            raise ValidationException(
                f"Cannot add more. Only {store_product.available_quantity} units available"
            )
        existing_item.quantity = new_quantity
        existing_item.unit_price = store_product.price
        item = existing_item
    else:
        # Create new item
        item = CartItem(
            cart_id=cart.id,
            store_product_id=data.store_product_id,
            quantity=data.quantity,
            unit_price=store_product.price,
        )
        db.add(item)

    # Reserve inventory
    store_product.reserved_quantity += data.quantity

    await db.commit()
    await db.refresh(item)

    # Audit log
    audit = AuditLog(
        actor_id=current_user.id,
        actor_type="user",
        actor_identifier=current_user.email,
        action="cart.item_added",
        entity_type="cart_item",
        entity_id=item.id,
        store_id=store.id,
        outcome="success",
        correlation_id=correlation_id,
        metadata={
            "product_id": str(store_product.product_id),
            "quantity": data.quantity,
            "price": str(store_product.price),
        },
    )
    db.add(audit)
    await db.commit()

    # Load for response
    result = await db.execute(
        select(CartItem)
        .where(CartItem.id == item.id)
        .options(joinedload(CartItem.store_product).joinedload(StoreProduct.product))
    )
    item = result.scalar_one()

    return CartItemResponse.model_validate(item)


@router.patch("/items/{item_id}", response_model=CartItemResponse)
async def update_cart_item(
    item_id: UUID,
    data: CartItemUpdate,
    current_user: User = Depends(get_current_user),
    store: Store = Depends(get_current_store),
    db: AsyncSession = Depends(get_db),
):
    """Update cart item quantity."""
    correlation_id = generate_correlation_id()

    result = await db.execute(
        select(CartItem)
        .options(joinedload(CartItem.store_product).joinedload(StoreProduct.product))
        .join(Cart, CartItem.cart_id == Cart.id)
        .where(
            CartItem.id == item_id,
            Cart.customer_id == current_user.id,
            Cart.store_id == store.id,
        )
    )
    item = result.scalar_one_or_none()
    if not item:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("CartItem", item_id)

    if not item.store_product:
        from app.core.exceptions import ValidationException
        raise ValidationException("Product no longer available")

    store_product = item.store_product

    # Check availability
    # Calculate available considering current reservation
    available = store_product.available_quantity + item.quantity
    if data.quantity > available:
        from app.core.exceptions import ValidationException
        raise ValidationException(f"Only {available} units available")

    # Update reservation
    quantity_diff = data.quantity - item.quantity
    store_product.reserved_quantity += quantity_diff
    item.quantity = data.quantity
    item.unit_price = store_product.price  # Update to current price

    await db.commit()
    await db.refresh(item)

    # Audit log
    audit = AuditLog(
        actor_id=current_user.id,
        actor_type="user",
        actor_identifier=current_user.email,
        action="cart.item_updated",
        entity_type="cart_item",
        entity_id=item.id,
        store_id=store.id,
        outcome="success",
        correlation_id=correlation_id,
        metadata={"new_quantity": data.quantity},
    )
    db.add(audit)
    await db.commit()

    return CartItemResponse.model_validate(item)


@router.delete("/items/{item_id}", response_model=dict)
async def remove_from_cart(
    item_id: UUID,
    current_user: User = Depends(get_current_user),
    store: Store = Depends(get_current_store),
    db: AsyncSession = Depends(get_db),
):
    """Remove item from cart."""
    correlation_id = generate_correlation_id()

    result = await db.execute(
        select(CartItem)
        .options(joinedload(CartItem.store_product))
        .join(Cart, CartItem.cart_id == Cart.id)
        .where(
            CartItem.id == item_id,
            Cart.customer_id == current_user.id,
            Cart.store_id == store.id,
        )
    )
    item = result.scalar_one_or_none()
    if not item:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("CartItem", item_id)

    # Release reservation
    if item.store_product:
        item.store_product.reserved_quantity = max(
            0, item.store_product.reserved_quantity - item.quantity
        )

    product_id = item.store_product.product_id if item.store_product else None
    quantity = item.quantity

    await db.delete(item)
    await db.commit()

    # Audit log
    audit = AuditLog(
        actor_id=current_user.id,
        actor_type="user",
        actor_identifier=current_user.email,
        action="cart.item_removed",
        entity_type="cart_item",
        entity_id=item_id,
        store_id=store.id,
        outcome="success",
        correlation_id=correlation_id,
        metadata={"product_id": str(product_id) if product_id else None, "quantity": quantity},
    )
    db.add(audit)
    await db.commit()

    return {"message": "Item removed from cart"}


@router.delete("", response_model=dict)
async def clear_cart(
    current_user: User = Depends(get_current_user),
    store: Store = Depends(get_current_store),
    db: AsyncSession = Depends(get_db),
):
    """Clear all items from cart."""
    correlation_id = generate_correlation_id()

    result = await db.execute(
        select(Cart)
        .options(selectinload(Cart.items).joinedload(CartItem.store_product))
        .where(Cart.customer_id == current_user.id, Cart.store_id == store.id, Cart.status == CartStatus.ACTIVE)
    )
    cart = result.scalar_one_or_none()

    if cart:
        for item in cart.items:
            if item.store_product:
                item.store_product.reserved_quantity = max(
                    0, item.store_product.reserved_quantity - item.quantity
                )
            await db.delete(item)

        # Audit log
        audit = AuditLog(
            actor_id=current_user.id,
            actor_type="user",
            actor_identifier=current_user.email,
            action="cart.cleared",
            entity_type="cart",
            entity_id=cart.id,
            store_id=store.id,
            outcome="success",
            correlation_id=correlation_id,
        )
        db.add(audit)
        await db.commit()

    return {"message": "Cart cleared"}