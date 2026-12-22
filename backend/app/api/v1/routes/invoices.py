"""Invoice routes."""

from typing import Optional
from uuid import UUID
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.api.v1.deps import get_current_user
from app.models.invoice import Invoice
from app.models.order import Order
from app.models.user import User, Role, RoleName
from app.schemas.invoice import InvoiceResponse, InvoiceItemResponse

router = APIRouter()


def _build_invoice_response(invoice: Invoice) -> InvoiceResponse:
    """Build InvoiceResponse from Invoice model including items from snapshot."""
    items = []
    if invoice.items_snapshot:
        for item_data in invoice.items_snapshot.get("items", []):
            items.append(InvoiceItemResponse(**item_data))

    return InvoiceResponse(
        id=invoice.id,
        invoice_number=invoice.invoice_number,
        order_id=invoice.order_id,
        customer_name=invoice.customer_name,
        customer_email=invoice.customer_email,
        customer_phone=invoice.customer_phone,
        store_name=invoice.store_name,
        store_address=invoice.store_address,
        store_gstin=invoice.store_gstin,
        subtotal=invoice.subtotal,
        discount_total=invoice.discount_total,
        tax_total=invoice.tax_total,
        total=invoice.total,
        currency=invoice.currency,
        payment_method=invoice.payment_method,
        payment_reference=invoice.payment_reference,
        items=items,
        issued_at=invoice.issued_at,
        created_at=invoice.created_at,
    )


@router.get("/{order_id}", response_model=InvoiceResponse)
async def get_invoice(
    order_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get invoice for an order."""
    result = await db.execute(
        select(Invoice)
        .options(selectinload(Invoice.order))
        .where(Invoice.order_id == order_id)
    )
    invoice = result.scalar_one_or_none()
    if not invoice:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Invoice", order_id)

    # Check access
    if invoice.order.customer_id != current_user.id:
        # Get user's primary role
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

        if not is_admin and invoice.order.store_id not in user_stores:
            from app.core.exceptions import ForbiddenException
            raise ForbiddenException("Access denied")

    return _build_invoice_response(invoice)


@router.get("/{order_id}/download")
async def download_invoice(
    order_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Download invoice as PDF (placeholder - returns JSON for now)."""
    result = await db.execute(
        select(Invoice)
        .options(selectinload(Invoice.order))
        .where(Invoice.order_id == order_id)
    )
    invoice = result.scalar_one_or_none()
    if not invoice:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Invoice", order_id)

    # Check access (same as above)
    if invoice.order.customer_id != current_user.id:
        # Get user's primary role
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

        if not is_admin and invoice.order.store_id not in user_stores:
            from app.core.exceptions import ForbiddenException
            raise ForbiddenException("Access denied")

    # Return invoice data (in production, generate PDF)
    return _build_invoice_response(invoice)