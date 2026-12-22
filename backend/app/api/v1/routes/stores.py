"""Store routes."""

from datetime import datetime, timezone, timedelta
from typing import Optional, List
from uuid import UUID
from decimal import Decimal
from fastapi import APIRouter, Depends, Query, Path
from sqlalchemy import select, func, and_, case, cast, Numeric
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload, joinedload

from app.core.database import get_db
from app.api.v1.deps import (
    require_admin,
    require_management,
    require_customer,
    get_current_store,
    get_current_user,
    require_store_manager,
    require_staff_access,
)
from app.models.store import Store, StoreStatus
from app.models.user import User, UserStatus, RoleName, Role, UserRole
from app.models.order import Order, OrderItem, OrderStatus
from app.models.payment import Payment, PaymentStatus, PaymentProvider
from app.models.exit_log import ExitLog, ExitResult
from app.models.audit_log import AuditLog
from app.schemas.store import (
    StoreResponse,
    StoreCreate,
    StoreUpdate,
    StoreDashboardResponse,
    StoreOrdersResponse,
    StoreTransactionsResponse,
    StoreRevenueResponse,
    OrderTransactionResponse,
    PaymentTransactionResponse,
    RevenueOverview,
    DailyRevenuePoint,
    RevenueByCategory,
    RevenueByPaymentMethod,
)
from app.schemas.common import PaginatedResponse, PaginationParams
from app.schemas.user import UserResponse

router = APIRouter()


@router.get("", response_model=PaginatedResponse[StoreResponse])
async def list_stores(
    pagination: PaginationParams = Depends(),
    status: Optional[StoreStatus] = None,
    search: Optional[str] = None,
    current_user: User = Depends(require_management),
    db: AsyncSession = Depends(get_db),
):
    """List stores (management only)."""
    query = select(Store)

    if status:
        query = query.where(Store.status == status)
    if search:
        query = query.where(
            (Store.name.ilike(f"%{search}%")) |
            (Store.code.ilike(f"%{search}%")) |
            (Store.city.ilike(f"%{search}%"))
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


@router.get("/{store_id}", response_model=StoreResponse)
async def get_store(
    store_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get store by ID (any authenticated user)."""
    result = await db.execute(select(Store).where(Store.id == store_id))
    store = result.scalar_one_or_none()
    if not store:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Store", store_id)
    return StoreResponse.model_validate(store)


@router.post("", response_model=StoreResponse, status_code=201)
async def create_store(
    data: StoreCreate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Create a new store (admin only)."""
    # Check code uniqueness
    result = await db.execute(select(Store).where(Store.code == data.code))
    if result.scalar_one_or_none():
        from app.core.exceptions import ConflictException
        raise ConflictException("Store code already exists")

    store = Store(**data.model_dump())
    db.add(store)
    await db.commit()
    await db.refresh(store)
    return StoreResponse.model_validate(store)


@router.patch("/{store_id}", response_model=StoreResponse)
async def update_store(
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


@router.get("/current", response_model=StoreResponse)
async def get_current_store_info(
    store: Store = Depends(get_current_store),
):
    """Get current store info from context."""
    return StoreResponse.model_validate(store)


# ============================================================================
# Store Manager Reporting Endpoints
# ============================================================================

@router.get("/{store_id}/reports/dashboard")
async def get_store_dashboard(
    store_id: UUID,
    date_from: Optional[datetime] = Query(None),
    date_to: Optional[datetime] = Query(None),
    current_user: User = Depends(require_staff_access),
    db: AsyncSession = Depends(get_db),
):
    """Get store dashboard KPIs and charts (staff with store scope)."""
    # Import inside function to avoid any scoping issues
    from app.schemas.store import DashboardKPIResponse, HourlySalesPoint, TopCategory, PaymentMethodBreakdown, RecentOrder
    print(f"DEBUG: DashboardKPIResponse = {DashboardKPIResponse}")
    # Verify store access for non-admin staff
    primary_role = None
    if current_user.role_id:
        result = await db.execute(
            select(Role.name).where(Role.id == current_user.role_id)
        )
        primary_role = result.scalar_one_or_none()

    is_admin = primary_role == RoleName.ADMIN
    if not is_admin and current_user.store_id != store_id:
        from app.core.exceptions import ForbiddenException
        raise ForbiddenException("Access denied for this store")

    # Build date filter
    now = datetime.now(timezone.utc)
    if date_from is None:
        date_from = now.replace(hour=0, minute=0, second=0, microsecond=0)
    if date_to is None:
        date_to = now

    # Base query for orders in date range
    base_order_query = select(Order).options(
        selectinload(Order.items)
    ).where(
        Order.store_id == store_id,
        Order.created_at >= date_from,
        Order.created_at <= date_to,
    )

    # Get all orders for calculations
    result = await db.execute(base_order_query)
    all_orders = result.scalars().all()

    # KPI calculations
    paid_orders = [o for o in all_orders if o.status == OrderStatus.PAID]
    total_sales = sum((o.total for o in paid_orders), Decimal("0.00"))
    total_orders = len(all_orders)
    avg_order_value = total_sales / total_orders if total_orders > 0 else Decimal("0.00")

    # Unique customers
    customer_ids = set(o.customer_id for o in paid_orders)
    customers_served = len(customer_ids)

    # Items sold
    items_sold = 0
    for order in paid_orders:
        for item in order.items:
            items_sold += item.quantity

    # Payment success rate
    # Get payments for these orders
    order_ids = [o.id for o in all_orders]
    if order_ids:
        result = await db.execute(
            select(Payment).where(Payment.order_id.in_(order_ids))
        )
        payments = result.scalars().all()
        succeeded = len([p for p in payments if p.status == PaymentStatus.SUCCEEDED])
        total_payments = len(payments)
        payment_success_rate = (succeeded / total_payments * 100) if total_payments > 0 else 0.0
    else:
        payment_success_rate = 0.0

    items_per_order = items_sold / total_orders if total_orders > 0 else 0.0
    revenue_per_customer = total_sales / customers_served if customers_served > 0 else Decimal("0.00")

    kpis = DashboardKPIResponse(
        total_sales=total_sales,
        total_orders=total_orders,
        avg_order_value=avg_order_value,
        customers_served=customers_served,
        items_sold=items_sold,
        payment_success_rate=round(payment_success_rate, 1),
        items_per_order=round(items_per_order, 1),
        revenue_per_customer=revenue_per_customer,
    )

    # Hourly sales - group by hour
    hourly_data: dict[int, dict] = {}
    for order in paid_orders:
        hour = order.created_at.hour
        if hour not in hourly_data:
            hourly_data[hour] = {"sales": Decimal("0.00"), "orders": 0}
        hourly_data[hour]["sales"] += order.total
        hourly_data[hour]["orders"] += 1

    hourly_sales = []
    for hour in sorted(hourly_data.keys()):
        hourly_sales.append(HourlySalesPoint(
            hour=f"{hour:02d}:00",
            sales=hourly_data[hour]["sales"],
            orders=hourly_data[hour]["orders"],
        ))

    # Top categories by sales
    category_sales: dict[str, dict] = {}
    for order in paid_orders:
        for item in order.items:
            cat = item.product_category or "Uncategorized"
            if cat not in category_sales:
                category_sales[cat] = {"sales": Decimal("0.00"), "orders": set()}
            category_sales[cat]["sales"] += item.line_total
            category_sales[cat]["orders"].add(order.id)

    top_categories = []
    for cat, data in sorted(category_sales.items(), key=lambda x: x[1]["sales"], reverse=True)[:10]:
        top_categories.append(TopCategory(
            name=cat,
            sales=data["sales"],
            orders=len(data["orders"]),
        ))

    # Payment methods breakdown
    method_data: dict[str, dict] = {}
    if order_ids:
        result = await db.execute(
            select(Payment).where(Payment.order_id.in_(order_ids), Payment.status == PaymentStatus.SUCCEEDED)
        )
        succeeded_payments = result.scalars().all()
        total_amount = sum((p.amount for p in succeeded_payments), Decimal("0.00"))

        for p in succeeded_payments:
            method = p.method or "Unknown"
            if method not in method_data:
                method_data[method] = {"count": 0, "amount": Decimal("0.00")}
            method_data[method]["count"] += 1
            method_data[method]["amount"] += p.amount

        payment_methods = []
        for method, data in sorted(method_data.items(), key=lambda x: x[1]["amount"], reverse=True):
            percentage = (float(data["amount"]) / float(total_amount) * 100) if total_amount > 0 else 0.0
            payment_methods.append(PaymentMethodBreakdown(
                method=method,
                count=data["count"],
                amount=data["amount"],
                percentage=round(percentage, 1),
            ))
    else:
        payment_methods = []

    # Recent orders (last 10)
    recent_orders_query = (
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.store_id == store_id, Order.created_at >= date_from, Order.created_at <= date_to)
        .order_by(Order.created_at.desc())
        .limit(10)
    )
    result = await db.execute(recent_orders_query)
    recent_order_objs = result.scalars().all()

    recent_orders = []
    for order in recent_order_objs:
        # Get customer name
        result = await db.execute(
            select(User).where(User.id == order.customer_id)
        )
        customer = result.scalar_one_or_none()
        customer_name = customer.full_name if customer else "Unknown"
        customer_email = customer.email if customer else None

        # Get payment method from payment record
        result = await db.execute(
            select(Payment).where(Payment.order_id == order.id).order_by(Payment.created_at.desc()).limit(1)
        )
        payment = result.scalar_one_or_none()

        recent_orders.append(RecentOrder(
            id=order.id,
            order_number=order.order_number,
            customer_name=customer_name,
            customer_email=customer_email,
            items=len(order.items),
            total=order.total,
            payment_method=payment.method if payment else None,
            payment_status=payment.status.value if payment else "pending",
            order_status=order.status.value,
            created_at=order.created_at,
        ))

    return StoreDashboardResponse(
        kpis=kpis,
        hourly_sales=hourly_sales,
        top_categories=top_categories,
        payment_methods=payment_methods,
        recent_orders=recent_orders,
    )


@router.get("/{store_id}/reports/orders", response_model=StoreOrdersResponse)
async def get_store_orders_report(
    store_id: UUID,
    pagination: PaginationParams = Depends(),
    status: Optional[OrderStatus] = Query(None),
    payment_status: Optional[PaymentStatus] = Query(None),
    date_from: Optional[datetime] = Query(None),
    date_to: Optional[datetime] = Query(None),
    search: Optional[str] = Query(None),
    current_user: User = Depends(require_staff_access),
    db: AsyncSession = Depends(get_db),
):
    """Get store orders report with filtering and pagination."""
    # Verify store access
    primary_role = None
    if current_user.role_id:
        result = await db.execute(
            select(Role.name).where(Role.id == current_user.role_id)
        )
        primary_role = result.scalar_one_or_none()

    is_admin = primary_role == RoleName.ADMIN
    if not is_admin and current_user.store_id != store_id:
        from app.core.exceptions import ForbiddenException
        raise ForbiddenException("Access denied for this store")

    # Build query
    query = select(Order).options(
        selectinload(Order.items),
        selectinload(Order.payments),
    ).where(Order.store_id == store_id)

    if status:
        query = query.where(Order.status == status)
    if date_from:
        query = query.where(Order.created_at >= date_from)
    if date_to:
        query = query.where(Order.created_at <= date_to)
    if search:
        query = query.where(Order.order_number.ilike(f"%{search}%"))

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
        # Get customer info
        result = await db.execute(
            select(User).where(User.id == order.customer_id)
        )
        customer = result.scalar_one_or_none()

        # Get latest payment
        latest_payment = None
        if order.payments:
            latest_payment = max(order.payments, key=lambda p: p.created_at)

        items.append(OrderTransactionResponse(
            id=order.id,
            order_number=order.order_number,
            customer_name=customer.full_name if customer else "Unknown",
            customer_email=customer.email if customer else None,
            customer_phone=customer.phone if customer else None,
            store_id=order.store_id,
            store_name="",  # Will be filled if needed
            order_status=order.status.value,
            payment_status=latest_payment.status.value if latest_payment else "pending",
            payment_method=latest_payment.method if latest_payment else None,
            payment_provider=latest_payment.provider.value if latest_payment else None,
            items_count=len(order.items),
            subtotal=order.subtotal,
            discount_total=order.discount_total,
            tax_total=order.tax_total,
            total=order.total,
            currency=order.currency,
            created_at=order.created_at,
            paid_at=latest_payment.paid_at if latest_payment else None,
        ))

    return StoreOrdersResponse(
        items=items,
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
        total_pages=(total + pagination.page_size - 1) // pagination.page_size,
        has_next=pagination.page * pagination.page_size < total,
        has_prev=pagination.page > 1,
    )


@router.get("/{store_id}/reports/transactions", response_model=StoreTransactionsResponse)
async def get_store_transactions_report(
    store_id: UUID,
    pagination: PaginationParams = Depends(),
    status: Optional[PaymentStatus] = Query(None),
    method: Optional[str] = Query(None),
    provider: Optional[PaymentProvider] = Query(None),
    date_from: Optional[datetime] = Query(None),
    date_to: Optional[datetime] = Query(None),
    current_user: User = Depends(require_staff_access),
    db: AsyncSession = Depends(get_db),
):
    """Get store payment transactions report with filtering and pagination."""
    # Verify store access
    primary_role = None
    if current_user.role_id:
        result = await db.execute(
            select(Role.name).where(Role.id == current_user.role_id)
        )
        primary_role = result.scalar_one_or_none()

    is_admin = primary_role == RoleName.ADMIN
    if not is_admin and current_user.store_id != store_id:
        from app.core.exceptions import ForbiddenException
        raise ForbiddenException("Access denied for this store")

    # Build query joining payments with orders for store scoping
    query = (
        select(Payment)
        .join(Order, Payment.order_id == Order.id)
        .options(
            selectinload(Payment.order),
            selectinload(Payment.customer),
        )
        .where(Order.store_id == store_id)
    )

    if status:
        query = query.where(Payment.status == status)
    if method:
        query = query.where(Payment.method == method)
    if provider:
        query = query.where(Payment.provider == provider)
    if date_from:
        query = query.where(Payment.created_at >= date_from)
    if date_to:
        query = query.where(Payment.created_at <= date_to)

    # Count total
    count_query = select(func.count()).select_from(query.subquery())
    total = await db.scalar(count_query)

    # Paginate
    query = query.order_by(Payment.created_at.desc())
    query = query.offset(pagination.offset).limit(pagination.page_size)
    result = await db.execute(query)
    payments = result.scalars().all()

    items = []
    for payment in payments:
        order = payment.order
        customer = payment.customer

        items.append(PaymentTransactionResponse(
            id=payment.id,
            order_id=payment.order_id,
            order_number=order.order_number if order else "Unknown",
            customer_name=customer.full_name if customer else "Unknown",
            amount=payment.amount,
            currency=payment.currency,
            provider=payment.provider.value,
            method=payment.method or "Unknown",
            status=payment.status.value,
            gateway_reference=payment.provider_payment_id,
            created_at=payment.created_at,
            paid_at=payment.paid_at,
            refunded_at=payment.refunded_at,
            refunded_amount=payment.refunded_amount,
        ))

    return StoreTransactionsResponse(
        items=items,
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
        total_pages=(total + pagination.page_size - 1) // pagination.page_size,
        has_next=pagination.page * pagination.page_size < total,
        has_prev=pagination.page > 1,
    )


@router.get("/{store_id}/reports/revenue", response_model=StoreRevenueResponse)
async def get_store_revenue_report(
    store_id: UUID,
    date_from: Optional[datetime] = Query(None),
    date_to: Optional[datetime] = Query(None),
    current_user: User = Depends(require_staff_access),
    db: AsyncSession = Depends(get_db),
):
    """Get store revenue report."""
    # Verify store access
    primary_role = None
    if current_user.role_id:
        result = await db.execute(
            select(Role.name).where(Role.id == current_user.role_id)
        )
        primary_role = result.scalar_one_or_none()

    is_admin = primary_role == RoleName.ADMIN
    if not is_admin and current_user.store_id != store_id:
        from app.core.exceptions import ForbiddenException
        raise ForbiddenException("Access denied for this store")

    # Build date filter
    now = datetime.now(timezone.utc)
    if date_from is None:
        date_from = now - timedelta(days=30)
    if date_to is None:
        date_to = now

    # Get paid orders in date range
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(
            Order.store_id == store_id,
            Order.status == OrderStatus.PAID,
            Order.created_at >= date_from,
            Order.created_at <= date_to,
        )
    )
    paid_orders = result.scalars().all()

    # Revenue calculations
    gross_revenue = sum((o.total for o in paid_orders), Decimal("0.00"))
    total_orders = len(paid_orders)

    # Refunds - from payments with refunded amounts
    order_ids = [o.id for o in paid_orders]
    refunds = Decimal("0.00")
    tax_collected = Decimal("0.00")
    if order_ids:
        result = await db.execute(
            select(Payment).where(Payment.order_id.in_(order_ids))
        )
        payments = result.scalars().all()
        refunds = sum((p.refunded_amount for p in payments), Decimal("0.00"))
        tax_collected = sum((o.tax_total for o in paid_orders), Decimal("0.00"))

    net_revenue = gross_revenue - refunds
    avg_daily_revenue = gross_revenue / max(1, (date_to - date_from).days)
    revenue_per_customer = gross_revenue / max(1, len(set(o.customer_id for o in paid_orders)))
    revenue_per_order = gross_revenue / max(1, total_orders)

    overview = RevenueOverview(
        gross_revenue=gross_revenue,
        net_revenue=net_revenue,
        refunds=refunds,
        tax_collected=tax_collected,
        avg_daily_revenue=avg_daily_revenue,
        revenue_per_customer=revenue_per_customer,
        revenue_per_order=revenue_per_order,
    )

    # Daily revenue
    daily_data: dict[str, dict] = {}
    for order in paid_orders:
        date_key = order.created_at.strftime("%Y-%m-%d")
        if date_key not in daily_data:
            daily_data[date_key] = {"gross": Decimal("0.00"), "net": Decimal("0.00"), "refunds": Decimal("0.00"), "orders": 0, "tax": Decimal("0.00")}
        daily_data[date_key]["gross"] += order.total
        daily_data[date_key]["orders"] += 1
        daily_data[date_key]["tax"] += order.tax_total

    daily_revenue = []
    for date_key in sorted(daily_data.keys()):
        daily_revenue.append(DailyRevenuePoint(
            date=date_key,
            gross=daily_data[date_key]["gross"],
            net=daily_data[date_key]["gross"],  # Simplified - no per-day refund breakdown
            refunds=daily_data[date_key]["refunds"],
            orders=daily_data[date_key]["orders"],
            tax=daily_data[date_key]["tax"],
        ))

    # Revenue by category
    category_revenue: dict[str, dict] = {}
    for order in paid_orders:
        for item in order.items:
            cat = item.product_category or "Uncategorized"
            if cat not in category_revenue:
                category_revenue[cat] = {"revenue": Decimal("0.00"), "orders": set()}
            category_revenue[cat]["revenue"] += item.line_total
            category_revenue[cat]["orders"].add(order.id)

    revenue_by_category = []
    for cat, data in sorted(category_revenue.items(), key=lambda x: x[1]["revenue"], reverse=True):
        revenue_by_category.append(RevenueByCategory(
            category=cat,
            revenue=data["revenue"],
            orders=len(data["orders"]),
        ))

    # Revenue by payment method
    method_revenue: dict[str, dict] = {}
    if order_ids:
        result = await db.execute(
            select(Payment).where(Payment.order_id.in_(order_ids), Payment.status == PaymentStatus.SUCCEEDED)
        )
        succeeded_payments = result.scalars().all()
        total_amount = sum((p.amount for p in succeeded_payments), Decimal("0.00"))

        for p in succeeded_payments:
            method = p.method or "Unknown"
            if method not in method_revenue:
                method_revenue[method] = {"revenue": Decimal("0.00"), "fee": Decimal("0.00")}
            method_revenue[method]["revenue"] += p.amount

        revenue_by_payment_method = []
        for method, data in sorted(method_revenue.items(), key=lambda x: x[1]["revenue"], reverse=True):
            percentage = (float(data["revenue"]) / float(total_amount) * 100) if total_amount > 0 else 0.0
            revenue_by_payment_method.append(RevenueByPaymentMethod(
                method=method,
                revenue=data["revenue"],
                percentage=round(percentage, 1),
                fee=data["fee"],
                net_revenue=data["revenue"] - data["fee"],
            ))
    else:
        revenue_by_payment_method = []

    return StoreRevenueResponse(
        overview=overview,
        daily_revenue=daily_revenue,
        revenue_by_category=revenue_by_category,
        revenue_by_payment_method=revenue_by_payment_method,
    )


@router.get("/{store_id}/staff", response_model=PaginatedResponse[UserResponse])
async def get_store_staff(
    store_id: UUID,
    pagination: PaginationParams = Depends(),
    role: Optional[RoleName] = Query(None),
    status: Optional[UserStatus] = Query(None),
    search: Optional[str] = Query(None),
    current_user: User = Depends(require_staff_access),
    db: AsyncSession = Depends(get_db),
):
    """List staff members for a store (store managers and above)."""
    # Verify store access for non-admin staff
    primary_role = None
    if current_user.role_id:
        result = await db.execute(
            select(Role.name).where(Role.id == current_user.role_id)
        )
        primary_role = result.scalar_one_or_none()

    is_admin = primary_role == RoleName.ADMIN
    if not is_admin and current_user.store_id != store_id:
        from app.core.exceptions import ForbiddenException
        raise ForbiddenException("Access denied for this store")

    # Build query joining users with their roles at this store
    query = (
        select(User)
        .options(selectinload(User.user_roles).selectinload(UserRole.role))
        .join(UserRole, User.id == UserRole.user_id)
        .join(Role, UserRole.role_id == Role.id)
        .where(UserRole.store_id == store_id)
        .distinct()
    )

    if status:
        query = query.where(User.status == status)
    if role:
        query = query.where(Role.name == role)
    if search:
        query = query.where(
            (User.email.ilike(f"%{search}%")) |
            (User.first_name.ilike(f"%{search}%")) |
            (User.last_name.ilike(f"%{search}%"))
        )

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