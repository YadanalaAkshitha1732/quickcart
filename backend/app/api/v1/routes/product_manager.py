"""Product Manager routes - dashboard and catalog management."""

from typing import Optional, List
from uuid import UUID
from datetime import datetime, timezone, timedelta
from decimal import Decimal
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy import select, func, or_, and_, text, distinct
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload, joinedload

from app.core.database import get_db
from app.api.v1.deps import require_product_manager
from app.models.product import Product, StoreProduct, ProductStatus, TaxCategory
from app.models.store import Store
from app.models.user import User
from app.models.order import Order, OrderStatus, OrderItem
from app.schemas.product import (
    ProductResponse,
    ProductCreate,
    ProductUpdate,
    StoreProductResponse,
    StoreProductCreate,
    StoreProductUpdate,
)
from app.schemas.common import PaginatedResponse, PaginationParams

router = APIRouter()


# ==================== PRODUCT MANAGER STORES ====================

@router.get("/stores")
async def get_stores(
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(require_product_manager),
    db: AsyncSession = Depends(get_db),
):
    """Get all stores for product manager."""
    query = select(Store).where(Store.status == "active")

    count_query = select(func.count()).select_from(query.subquery())
    total = await db.scalar(count_query)

    query = query.order_by(Store.created_at.desc())
    query = query.offset(pagination.offset).limit(pagination.page_size)
    result = await db.execute(query)
    stores = result.scalars().all()

    # Convert to simple format
    stores_data = []
    for store in stores:
        stores_data.append({
            "id": str(store.id),
            "name": store.name,
            "code": store.code,
            "address": store.address,
            "city": store.city,
            "state": store.state,
            "postal_code": store.postal_code,
            "phone": store.phone,
            "email": store.email,
            "gstin": store.gstin if hasattr(store, 'gstin') else None,
            "timezone": store.timezone,
            "status": store.status,
            "created_at": store.created_at.isoformat() if store.created_at else None,
            "updated_at": store.updated_at.isoformat() if store.updated_at else None,
        })

    return {
        "data": stores_data,
        "total": total,
        "page": pagination.page,
        "page_size": pagination.page_size,
        "total_pages": (total + pagination.page_size - 1) // pagination.page_size,
        "has_next": pagination.page * pagination.page_size < total,
        "has_prev": pagination.page > 1,
    }


# ==================== PRODUCT MANAGER MASTER PRODUCT CATALOG ====================

@router.get("/master", response_model=PaginatedResponse[ProductResponse])
async def list_master_products(
    pagination: PaginationParams = Depends(),
    status: Optional[ProductStatus] = None,
    category: Optional[str] = None,
    subcategory: Optional[str] = None,
    search: Optional[str] = None,
    current_user: User = Depends(require_product_manager),
    db: AsyncSession = Depends(get_db),
):
    """List master product catalog (global, not store-specific)."""
    query = select(Product)

    if status:
        query = query.where(Product.status == status)
    if category:
        query = query.where(Product.category == category)
    if subcategory:
        query = query.where(Product.subcategory == subcategory)
    if search:
        search_term = f"%{search}%"
        query = query.where(
            or_(
                Product.name.ilike(search_term),
                Product.sku.ilike(search_term),
                Product.barcode.ilike(search_term),
                Product.brand.ilike(search_term),
                Product.category.ilike(search_term),
            )
        )

    count_query = select(func.count()).select_from(query.subquery())
    total = await db.scalar(count_query)

    query = query.order_by(Product.created_at.desc())
    query = query.offset(pagination.offset).limit(pagination.page_size)
    result = await db.execute(query)
    products = result.scalars().all()

    return PaginatedResponse(
        items=[ProductResponse.model_validate(p) for p in products],
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
        total_pages=(total + pagination.page_size - 1) // pagination.page_size,
        has_next=pagination.page * pagination.page_size < total,
        has_prev=pagination.page > 1,
    )


@router.post("/master", response_model=ProductResponse, status_code=201)
async def create_master_product(
    data: ProductCreate,
    current_user: User = Depends(require_product_manager),
    db: AsyncSession = Depends(get_db),
):
    """Create a new product in master catalog."""
    # Check SKU uniqueness
    result = await db.execute(select(Product).where(Product.sku == data.sku))
    if result.scalar_one_or_none():
        from app.core.exceptions import ConflictException
        raise ConflictException("SKU already exists")

    # Check barcode uniqueness
    result = await db.execute(select(Product).where(Product.barcode == data.barcode))
    if result.scalar_one_or_none():
        from app.core.exceptions import ConflictException
        raise ConflictException("Barcode already exists")

    product = Product(**data.model_dump())
    db.add(product)
    await db.commit()
    await db.refresh(product)
    return ProductResponse.model_validate(product)


@router.get("/master/{product_id}", response_model=ProductResponse)
async def get_master_product(
    product_id: UUID,
    current_user: User = Depends(require_product_manager),
    db: AsyncSession = Depends(get_db),
):
    """Get master product by ID."""
    result = await db.execute(select(Product).where(Product.id == product_id))
    product = result.scalar_one_or_none()
    if not product:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Product", product_id)
    return ProductResponse.model_validate(product)


@router.patch("/master/{product_id}", response_model=ProductResponse)
async def update_master_product(
    product_id: UUID,
    data: ProductUpdate,
    current_user: User = Depends(require_product_manager),
    db: AsyncSession = Depends(get_db),
):
    """Update master product."""
    result = await db.execute(select(Product).where(Product.id == product_id))
    product = result.scalar_one_or_none()
    if not product:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Product", product_id)

    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(product, field, value)

    await db.commit()
    await db.refresh(product)
    return ProductResponse.model_validate(product)


@router.delete("/master/{product_id}", status_code=204)
async def delete_master_product(
    product_id: UUID,
    current_user: User = Depends(require_product_manager),
    db: AsyncSession = Depends(get_db),
):
    """Delete master product (only if not linked to any store)."""
    result = await db.execute(select(Product).where(Product.id == product_id))
    product = result.scalar_one_or_none()
    if not product:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Product", product_id)

    # Check if product is linked to any store
    result = await db.execute(select(StoreProduct).where(StoreProduct.product_id == product_id))
    if result.scalar_one_or_none():
        from app.core.exceptions import ConflictException
        raise ConflictException("Cannot delete product linked to stores. Remove from stores first.")

    await db.delete(product)
    await db.commit()


# ==================== PRODUCT MANAGER STORE PRODUCTS ====================

@router.get("/stores/{store_id}/products", response_model=PaginatedResponse[StoreProductResponse])
async def list_store_products(
    store_id: UUID,
    pagination: PaginationParams = Depends(),
    category: Optional[str] = None,
    search: Optional[str] = None,
    available_only: bool = True,
    current_user: User = Depends(require_product_manager),
    db: AsyncSession = Depends(get_db),
):
    """List products for a store with pricing and inventory."""
    # Verify store
    result = await db.execute(select(Store).where(Store.id == store_id))
    store = result.scalar_one_or_none()
    if not store:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Store", store_id)

    query = (
        select(StoreProduct)
        .options(joinedload(StoreProduct.product))
        .where(StoreProduct.store_id == store_id)
    )

    if available_only:
        query = query.where(StoreProduct.is_available == True)

    if category:
        query = query.join(Product).where(Product.category == category)

    if search:
        search_term = f"%{search}%"
        query = query.join(Product).where(
            or_(
                Product.name.ilike(search_term),
                Product.sku.ilike(search_term),
                Product.barcode.ilike(search_term),
                Product.brand.ilike(search_term),
            )
        )

    count_query = select(func.count()).select_from(query.subquery())
    total = await db.scalar(count_query)

    query = query.order_by(StoreProduct.created_at.desc())
    query = query.offset(pagination.offset).limit(pagination.page_size)
    result = await db.execute(query)
    store_products = result.scalars().all()

    items = [StoreProductResponse.model_validate(sp) for sp in store_products]

    return PaginatedResponse(
        items=items,
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
        total_pages=(total + pagination.page_size - 1) // pagination.page_size,
        has_next=pagination.page * pagination.page_size < total,
        has_prev=pagination.page > 1,
    )


@router.post("/stores/{store_id}/products", response_model=StoreProductResponse, status_code=201)
async def create_store_product(
    store_id: UUID,
    data: StoreProductCreate,
    current_user: User = Depends(require_product_manager),
    db: AsyncSession = Depends(get_db),
):
    """Add product to store with pricing and inventory."""
    # Verify store
    result = await db.execute(select(Store).where(Store.id == store_id))
    if not result.scalar_one_or_none():
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Store", store_id)

    # Verify product
    result = await db.execute(select(Product).where(Product.id == data.product_id))
    if not result.scalar_one_or_none():
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Product", data.product_id)

    # Check if already exists
    result = await db.execute(
        select(StoreProduct).where(
            StoreProduct.store_id == store_id,
            StoreProduct.product_id == data.product_id,
        )
    )
    if result.scalar_one_or_none():
        from app.core.exceptions import ConflictException
        raise ConflictException("Product already exists in this store")

    store_product = StoreProduct(store_id=store_id, **data.model_dump())
    db.add(store_product)
    await db.commit()
    await db.refresh(store_product)

    # Load product for response
    result = await db.execute(
        select(StoreProduct)
        .options(joinedload(StoreProduct.product))
        .where(StoreProduct.id == store_product.id)
    )
    sp = result.scalar_one()
    return StoreProductResponse.model_validate(sp)


@router.patch("/stores/{store_id}/products/{store_product_id}", response_model=StoreProductResponse)
async def update_store_product(
    store_id: UUID,
    store_product_id: UUID,
    data: StoreProductUpdate,
    current_user: User = Depends(require_product_manager),
    db: AsyncSession = Depends(get_db),
):
    """Update store product pricing/inventory."""
    result = await db.execute(
        select(StoreProduct)
        .options(joinedload(StoreProduct.product))
        .where(StoreProduct.id == store_product_id, StoreProduct.store_id == store_id)
    )
    store_product = result.scalar_one_or_none()
    if not store_product:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("StoreProduct", store_product_id)

    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(store_product, field, value)

    await db.commit()
    await db.refresh(store_product)
    return StoreProductResponse.model_validate(store_product)


@router.delete("/stores/{store_id}/products/{store_product_id}", status_code=204)
async def delete_store_product(
    store_id: UUID,
    store_product_id: UUID,
    current_user: User = Depends(require_product_manager),
    db: AsyncSession = Depends(get_db),
):
    """Remove product from store."""
    result = await db.execute(
        select(StoreProduct).where(StoreProduct.id == store_product_id, StoreProduct.store_id == store_id)
    )
    store_product = result.scalar_one_or_none()
    if not store_product:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("StoreProduct", store_product_id)

    await db.delete(store_product)
    await db.commit()


# ==================== PRODUCT MANAGER CATEGORIES ====================

@router.get("/categories")
async def get_categories(
    current_user: User = Depends(require_product_manager),
    db: AsyncSession = Depends(get_db),
):
    """Get all categories with product counts."""
    result = await db.execute(
        select(
            Product.category,
            Product.subcategory,
            func.count(Product.id).label("product_count"),
            func.count(Product.id).filter(Product.status == ProductStatus.ACTIVE).label("active_count"),
        )
        .where(Product.category.is_not(None))
        .group_by(Product.category, Product.subcategory)
        .order_by(Product.category, Product.subcategory)
    )
    categories = result.all()

    # Group by category
    grouped = {}
    for cat, subcat, total, active in categories:
        if cat not in grouped:
            grouped[cat] = {
                "name": cat,
                "product_count": 0,
                "active_count": 0,
                "subcategories": [],
            }
        grouped[cat]["product_count"] += total
        grouped[cat]["active_count"] += active
        if subcat:
            grouped[cat]["subcategories"].append({
                "name": subcat,
                "product_count": total,
                "active_count": active,
            })

    return {"data": list(grouped.values())}


@router.get("/categories/{category_name}/products", response_model=PaginatedResponse[ProductResponse])
async def get_products_by_category(
    category_name: str,
    pagination: PaginationParams = Depends(),
    status: Optional[ProductStatus] = None,
    subcategory: Optional[str] = None,
    current_user: User = Depends(require_product_manager),
    db: AsyncSession = Depends(get_db),
):
    """Get products in a specific category."""
    query = select(Product).where(Product.category == category_name)

    if status:
        query = query.where(Product.status == status)
    if subcategory:
        query = query.where(Product.subcategory == subcategory)

    count_query = select(func.count()).select_from(query.subquery())
    total = await db.scalar(count_query)

    query = query.order_by(Product.created_at.desc())
    query = query.offset(pagination.offset).limit(pagination.page_size)
    result = await db.execute(query)
    products = result.scalars().all()

    return PaginatedResponse(
        items=[ProductResponse.model_validate(p) for p in products],
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
        total_pages=(total + pagination.page_size - 1) // pagination.page_size,
        has_next=pagination.page * pagination.page_size < total,
        has_prev=pagination.page > 1,
    )


# ==================== PRODUCT MANAGER BARCODES ====================

@router.get("/barcodes")
async def list_barcodes(
    pagination: PaginationParams = Depends(),
    search: Optional[str] = None,
    type: Optional[str] = None,
    status: Optional[str] = None,
    current_user: User = Depends(require_product_manager),
    db: AsyncSession = Depends(get_db),
):
    """List all product barcodes with scan stats."""
    query = select(Product).where(Product.barcode.is_not(None))

    if search:
        search_term = f"%{search}%"
        query = query.where(
            or_(
                Product.barcode.ilike(search_term),
                Product.name.ilike(search_term),
                Product.sku.ilike(search_term),
            )
        )

    # For now, all barcodes are EAN-13 format
    # In future, we could add a barcode_type column to Product

    count_query = select(func.count()).select_from(query.subquery())
    total = await db.scalar(count_query)

    query = query.order_by(Product.created_at.desc())
    query = query.offset(pagination.offset).limit(pagination.page_size)
    result = await db.execute(query)
    products = result.scalars().all()

    # Build barcode data
    barcodes = []
    for product in products:
        barcodes.append({
            "id": str(product.id),
            "barcode": product.barcode,
            "type": "EAN13" if len(product.barcode) == 13 else "OTHER",
            "product_id": str(product.id),
            "product_name": product.name,
            "product_sku": product.sku,
            "is_primary": True,
            "status": product.status.value,
            "created_at": product.created_at.isoformat() if product.created_at else None,
            "last_scanned": None,  # Would need a separate scan log table
            "scan_count": 0,  # Would need a separate scan log table
        })

    return {
        "items": barcodes,
        "total": total,
        "page": pagination.page,
        "page_size": pagination.page_size,
        "total_pages": (total + pagination.page_size - 1) // pagination.page_size,
        "has_next": pagination.page * pagination.page_size < total,
        "has_prev": pagination.page > 1,
    }


@router.get("/barcodes/unassigned")
async def get_unassigned_barcodes(
    current_user: User = Depends(require_product_manager),
    db: AsyncSession = Depends(get_db),
):
    """Get barcodes that have been scanned but not linked to products.

    Note: This would require a separate scan log table. Returns empty for now.
    """
    return {"data": []}


# ==================== PRODUCT MANAGER DASHBOARD ENDPOINTS ====================

@router.get("/dashboard/metrics")
async def get_product_manager_dashboard_metrics(
    current_user: User = Depends(require_product_manager),
    db: AsyncSession = Depends(get_db),
):
    """Get Product Manager dashboard KPI metrics."""
    now = datetime.now(timezone.utc)
    week_ago = now - timedelta(days=7)

    # Total products (master catalog)
    total_products = await db.scalar(
        select(func.count(Product.id))
    )

    # Active products
    active_products = await db.scalar(
        select(func.count(Product.id)).where(Product.status == ProductStatus.ACTIVE)
    )

    # Total categories (distinct)
    total_categories = await db.scalar(
        select(func.count(func.distinct(Product.category))).where(Product.category.is_not(None))
    )

    # Total stores
    total_stores = await db.scalar(select(func.count(Store.id)))

    # Low stock items (across all stores) - stock <= min_stock_level and > 0
    low_stock_result = await db.execute(
        select(func.count(StoreProduct.id)).where(
            and_(
                StoreProduct.stock_quantity > 0,
                StoreProduct.stock_quantity <= StoreProduct.min_stock_level,
                StoreProduct.is_available == True
            )
        )
    )
    low_stock_items = low_stock_result.scalar() or 0

    # Out of stock items (across all stores) - stock = 0
    out_of_stock_result = await db.execute(
        select(func.count(StoreProduct.id)).where(
            and_(
                StoreProduct.stock_quantity == 0,
                StoreProduct.is_available == True
            )
        )
    )
    out_of_stock_items = out_of_stock_result.scalar() or 0

    # Recent products added (last 7 days)
    recent_products_count = await db.scalar(
        select(func.count(Product.id)).where(Product.created_at >= week_ago)
    )

    return {
        "total_products": total_products or 0,
        "active_products": active_products or 0,
        "total_categories": total_categories or 0,
        "total_stores": total_stores or 0,
        "low_stock_items": low_stock_items,
        "out_of_stock_items": out_of_stock_items,
        "recent_products_count": recent_products_count or 0,
    }


@router.get("/dashboard/category-performance")
async def get_product_manager_category_performance(
    days: int = Query(30, ge=1, le=365),
    current_user: User = Depends(require_product_manager),
    db: AsyncSession = Depends(get_db),
):
    """Get category performance based on order revenue."""
    now = datetime.now(timezone.utc)
    start_date = now - timedelta(days=days)
    start_date = start_date.replace(hour=0, minute=0, second=0, microsecond=0)

    # Get all categories with product counts
    category_stats_result = await db.execute(
        select(
            Product.category,
            func.count(Product.id).label("product_count")
        )
        .where(Product.category.is_not(None))
        .group_by(Product.category)
    )
    category_stats = category_stats_result.all()

    # Get revenue per category from paid orders
    revenue_result = await db.execute(
        select(
            OrderItem.product_category,
            func.coalesce(func.sum(OrderItem.line_total), Decimal("0")).label("revenue"),
            func.count(OrderItem.id).label("order_count")
        )
        .join(Order, Order.id == OrderItem.order_id)
        .where(
            and_(
                Order.status == OrderStatus.PAID,
                Order.paid_at >= start_date,
                Order.paid_at <= now,
                OrderItem.product_category.is_not(None)
            )
        )
        .group_by(OrderItem.product_category)
    )
    revenue_by_category = {
        row.product_category: {"revenue": float(row.revenue), "order_count": row.order_count}
        for row in revenue_result.all()
    }

    # Get previous period revenue for growth calculation
    prev_start = start_date - timedelta(days=days)
    prev_revenue_result = await db.execute(
        select(
            OrderItem.product_category,
            func.coalesce(func.sum(OrderItem.line_total), Decimal("0")).label("revenue")
        )
        .join(Order, Order.id == OrderItem.order_id)
        .where(
            and_(
                Order.status == OrderStatus.PAID,
                Order.paid_at >= prev_start,
                Order.paid_at < start_date,
                OrderItem.product_category.is_not(None)
            )
        )
        .group_by(OrderItem.product_category)
    )
    prev_revenue_by_category = {
        row.product_category: float(row.revenue)
        for row in prev_revenue_result.all()
    }

    # Build response
    performance_data = []
    for cat, product_count in category_stats:
        revenue_data = revenue_by_category.get(cat, {"revenue": 0, "order_count": 0})
        current_revenue = revenue_data["revenue"]
        prev_revenue = prev_revenue_by_category.get(cat, 0)

        # Calculate growth
        if prev_revenue > 0:
            growth_pct = ((current_revenue - prev_revenue) / prev_revenue) * 100
            growth = f"{growth_pct:+.1f}%"
        elif current_revenue > 0:
            growth = "+100%"
        else:
            growth = "0%"

        # Estimate margin (simplified - would need cost data for real margin)
        margin = "N/A"

        performance_data.append({
            "name": cat,
            "products": product_count,
            "revenue": current_revenue,
            "growth": growth,
            "margin": margin,
            "orders": revenue_data["order_count"]
        })

    # Sort by revenue descending
    performance_data.sort(key=lambda x: x["revenue"], reverse=True)

    return {"period_days": days, "data": performance_data}


@router.get("/dashboard/store-inventory")
async def get_product_manager_store_inventory(
    current_user: User = Depends(require_product_manager),
    db: AsyncSession = Depends(get_db),
):
    """Get store inventory summary across all stores."""
    # Get all stores
    stores_result = await db.execute(select(Store).where(Store.status == "active"))
    stores = stores_result.scalars().all()

    inventory_data = []
    for store in stores:
        # Total products in store
        total_products = await db.scalar(
            select(func.count(StoreProduct.id)).where(StoreProduct.store_id == store.id)
        )

        # Active products in store
        active_products = await db.scalar(
            select(func.count(StoreProduct.id)).where(
                and_(
                    StoreProduct.store_id == store.id,
                    StoreProduct.is_available == True
                )
            )
        )

        # Low stock
        low_stock = await db.scalar(
            select(func.count(StoreProduct.id)).where(
                and_(
                    StoreProduct.store_id == store.id,
                    StoreProduct.stock_quantity > 0,
                    StoreProduct.stock_quantity <= StoreProduct.min_stock_level,
                    StoreProduct.is_available == True
                )
            )
        )

        # Out of stock
        out_of_stock = await db.scalar(
            select(func.count(StoreProduct.id)).where(
                and_(
                    StoreProduct.store_id == store.id,
                    StoreProduct.stock_quantity == 0,
                    StoreProduct.is_available == True
                )
            )
        )

        # Inventory value (stock * price)
        value_result = await db.execute(
            select(func.coalesce(func.sum(StoreProduct.stock_quantity * StoreProduct.price), Decimal("0")))
            .where(StoreProduct.store_id == store.id)
        )
        inventory_value = float(value_result.scalar() or Decimal("0"))

        inventory_data.append({
            "store_id": str(store.id),
            "store": store.name,
            "total_products": total_products or 0,
            "active_products": active_products or 0,
            "low_stock": low_stock or 0,
            "out_of_stock": out_of_stock or 0,
            "value": inventory_value,
        })

    return {"data": inventory_data}


@router.get("/dashboard/recent-products")
async def get_product_manager_recent_products(
    limit: int = Query(10, ge=1, le=50),
    current_user: User = Depends(require_product_manager),
    db: AsyncSession = Depends(get_db),
):
    """Get recently added products."""
    result = await db.execute(
        select(Product)
        .options(selectinload(Product.store_products))
        .order_by(Product.created_at.desc())
        .limit(limit)
    )
    products = result.scalars().all()

    recent_data = []
    for product in products:
        # Get first store product for price/stock reference
        store_product = product.store_products[0] if product.store_products else None

        # Determine status based on stock
        status = "active"
        if store_product:
            if store_product.stock_quantity == 0:
                status = "out_of_stock"
            elif store_product.stock_quantity <= store_product.min_stock_level:
                status = "low_stock"

        recent_data.append({
            "id": str(product.id),
            "sku": product.sku,
            "name": product.name,
            "category": product.category or "Uncategorized",
            "price": float(store_product.price) if store_product else 0,
            "stock": store_product.stock_quantity if store_product else 0,
            "status": status,
            "created_at": product.created_at.isoformat() if product.created_at else None,
        })

    return {"data": recent_data}