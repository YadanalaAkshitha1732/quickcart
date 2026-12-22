"""Product routes."""

from typing import Optional, List
from uuid import UUID
from datetime import datetime, timezone, timedelta
from decimal import Decimal
from fastapi import APIRouter, Depends, Query, Path
from sqlalchemy import select, func, or_, and_, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload, joinedload

from app.core.database import get_db
from app.api.v1.deps import require_product_manager, get_current_store, require_customer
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
    BarcodeLookupResponse,
)
from app.schemas.common import PaginatedResponse, PaginationParams

router = APIRouter()


@router.get("", response_model=PaginatedResponse[StoreProductResponse])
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
    # Verify store access
    result = await db.execute(select(Store).where(Store.id == store_id))
    store = result.scalar_one_or_none()
    if not store:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Store", store_id)

    query = (
        select(StoreProduct)
        .options(
            joinedload(StoreProduct.product)
        )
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

    # Count total
    count_query = select(func.count()).select_from(query.subquery())
    total = await db.scalar(count_query)

    # Paginate
    query = query.order_by(StoreProduct.created_at.desc())
    query = query.offset(pagination.offset).limit(pagination.page_size)
    result = await db.execute(query)
    store_products = result.scalars().all()

    # Convert to response with product details
    items = []
    for sp in store_products:
        item = StoreProductResponse(
            id=sp.id,
            store_id=sp.store_id,
            product_id=sp.product_id,
            product=ProductResponse.model_validate(sp.product),
            price=sp.price,
            compare_at_price=sp.compare_at_price,
            cost_price=sp.cost_price,
            stock_quantity=sp.stock_quantity,
            reserved_quantity=sp.reserved_quantity,
            available_quantity=sp.available_quantity,
            min_stock_level=sp.min_stock_level,
            max_stock_level=sp.max_stock_level,
            is_available=sp.is_available,
            is_in_stock=sp.is_in_stock,
            available_from=sp.available_from,
            available_until=sp.available_until,
            discount_percentage=sp.discount_percentage,
            effective_price=sp.effective_price,
            created_at=sp.created_at,
            updated_at=sp.updated_at,
        )
        items.append(item)

    return PaginatedResponse(
        items=items,
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
        total_pages=(total + pagination.page_size - 1) // pagination.page_size,
        has_next=pagination.page * pagination.page_size < total,
        has_prev=pagination.page > 1,
    )


@router.get("/barcode/{barcode}", response_model=BarcodeLookupResponse)
async def lookup_product_by_barcode(
    barcode: str,
    store_id: UUID,
    current_user: User = Depends(require_product_manager),
    db: AsyncSession = Depends(get_db),
):
    """Lookup product by barcode for a specific store."""
    # Find product by barcode
    result = await db.execute(
        select(Product).where(Product.barcode == barcode, Product.status == ProductStatus.ACTIVE)
    )
    product = result.scalar_one_or_none()

    if not product:
        return BarcodeLookupResponse(
            product=None,
            store_product=None,
            found=False,
        )

    # Find store-specific pricing/inventory
    result = await db.execute(
        select(StoreProduct)
        .where(StoreProduct.store_id == store_id, StoreProduct.product_id == product.id)
        .options(joinedload(StoreProduct.product))
    )
    store_product = result.scalar_one_or_none()

    return BarcodeLookupResponse(
        product=ProductResponse.model_validate(product),
        store_product=StoreProductResponse.model_validate(store_product) if store_product else None,
        found=True,
    )


# Product Manager: Master product catalog
@router.post("", response_model=ProductResponse, status_code=201)
async def create_product(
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


@router.get("/master", response_model=PaginatedResponse[ProductResponse])
async def list_master_products(
    pagination: PaginationParams = Depends(),
    status: Optional[ProductStatus] = None,
    category: Optional[str] = None,
    search: Optional[str] = None,
    current_user: User = Depends(require_product_manager),
    db: AsyncSession = Depends(get_db),
):
    """List master product catalog."""
    query = select(Product)

    if status:
        query = query.where(Product.status == status)
    if category:
        query = query.where(Product.category == category)
    if search:
        search_term = f"%{search}%"
        query = query.where(
            or_(
                Product.name.ilike(search_term),
                Product.sku.ilike(search_term),
                Product.barcode.ilike(search_term),
                Product.brand.ilike(search_term),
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


# Store-specific product pricing/inventory
@router.post("/store-products", response_model=StoreProductResponse, status_code=201)
async def create_store_product(
    data: StoreProductCreate,
    store_id: UUID,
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


@router.patch("/store-products/{store_product_id}", response_model=StoreProductResponse)
async def update_store_product(
    store_product_id: UUID,
    data: StoreProductUpdate,
    store_id: UUID,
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


# Customer-facing catalog endpoints
@router.get("/catalog", response_model=PaginatedResponse[StoreProductResponse])
async def browse_store_catalog(
    store_id: UUID,
    pagination: PaginationParams = Depends(),
    category: Optional[str] = None,
    search: Optional[str] = None,
    available_only: bool = True,
    current_user: User = Depends(require_customer),
    db: AsyncSession = Depends(get_db),
):
    """Browse products for a store (customer-facing)."""
    # Verify store exists and is active
    result = await db.execute(select(Store).where(Store.id == store_id, Store.status == "active"))
    store = result.scalar_one_or_none()
    if not store:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Store", store_id)

    query = (
        select(StoreProduct)
        .options(
            joinedload(StoreProduct.product)
        )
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

    # Count total
    count_query = select(func.count()).select_from(query.subquery())
    total = await db.scalar(count_query)

    # Paginate
    query = query.order_by(StoreProduct.created_at.desc())
    query = query.offset(pagination.offset).limit(pagination.page_size)
    result = await db.execute(query)
    store_products = result.scalars().all()

    # Convert to response with product details
    items = []
    for sp in store_products:
        item = StoreProductResponse(
            id=sp.id,
            store_id=sp.store_id,
            product_id=sp.product_id,
            product=ProductResponse.model_validate(sp.product),
            price=sp.price,
            compare_at_price=sp.compare_at_price,
            cost_price=sp.cost_price,
            stock_quantity=sp.stock_quantity,
            reserved_quantity=sp.reserved_quantity,
            available_quantity=sp.available_quantity,
            min_stock_level=sp.min_stock_level,
            max_stock_level=sp.max_stock_level,
            is_available=sp.is_available,
            is_in_stock=sp.is_in_stock,
            available_from=sp.available_from,
            available_until=sp.available_until,
            discount_percentage=sp.discount_percentage,
            effective_price=sp.effective_price,
            created_at=sp.created_at,
            updated_at=sp.updated_at,
        )
        items.append(item)

    return PaginatedResponse(
        items=items,
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
        total_pages=(total + pagination.page_size - 1) // pagination.page_size,
        has_next=pagination.page * pagination.page_size < total,
        has_prev=pagination.page > 1,
    )


@router.get("/catalog/barcode/{barcode}", response_model=BarcodeLookupResponse)
async def scan_product_barcode(
    barcode: str,
    store_id: UUID,
    current_user: User = Depends(require_customer),
    db: AsyncSession = Depends(get_db),
):
    """Scan product by barcode (customer-facing)."""
    # Find product by barcode
    result = await db.execute(
        select(Product).where(Product.barcode == barcode, Product.status == ProductStatus.ACTIVE)
    )
    product = result.scalar_one_or_none()

    if not product:
        return BarcodeLookupResponse(
            product=None,
            store_product=None,
            found=False,
        )

    # Find store-specific pricing/inventory
    result = await db.execute(
        select(StoreProduct)
        .where(StoreProduct.store_id == store_id, StoreProduct.product_id == product.id)
        .options(joinedload(StoreProduct.product))
    )
    store_product = result.scalar_one_or_none()

    if not store_product or not store_product.is_available:
        return BarcodeLookupResponse(
            product=ProductResponse.model_validate(product),
            store_product=None,
            found=True,
        )

    return BarcodeLookupResponse(
        product=ProductResponse.model_validate(product),
        store_product=StoreProductResponse.model_validate(store_product),
        found=True,
    )


@router.get("/catalog/categories")
async def get_categories(
    store_id: UUID,
    current_user: User = Depends(require_customer),
    db: AsyncSession = Depends(get_db),
):
    """Get available categories for a store."""
    result = await db.execute(
        select(Product.category)
        .join(StoreProduct, Product.id == StoreProduct.product_id)
        .where(StoreProduct.store_id == store_id, StoreProduct.is_available == True)
        .distinct()
    )
    categories = result.scalars().all()
    return {"categories": sorted(categories)}