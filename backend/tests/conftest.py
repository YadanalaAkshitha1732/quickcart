"""Pytest configuration and fixtures for QuickCart backend tests."""

import asyncio
from collections.abc import AsyncGenerator
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import settings
from app.core.database import Base, get_db
from app.core.security import hash_password, create_access_token, create_refresh_token
from app.main import app
from app.models.user import User, UserStatus, Role, RoleName, UserRole
from app.models.store import Store, StoreStatus
from app.models.product import Product, StoreProduct, ProductStatus, TaxCategory
from app.models.cart import Cart, CartStatus
from app.models.order import Order, OrderStatus
from app.models.payment import Payment, PaymentStatus
from app.models.checkout_pass import CheckoutPass, CheckoutPassStatus
from app.models.exit_log import ExitLog, ExitResult


# Test database URL (use in-memory SQLite for testing)
TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"


@pytest_asyncio.fixture(scope="session")
def event_loop():
    """Create an instance of the default event loop for the test session."""
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()


@pytest_asyncio.fixture(scope="session")
async def test_engine():
    """Create a test database engine."""
    engine = create_async_engine(TEST_DATABASE_URL, echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield engine
    await engine.dispose()


@pytest_asyncio.fixture(scope="function")
async def test_session(test_engine) -> AsyncGenerator[AsyncSession, None]:
    """Create a test database session."""
    async_session = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)
    async with async_session() as session:
        yield session


@pytest_asyncio.fixture(scope="function")
async def client(test_session: AsyncSession) -> AsyncGenerator[AsyncClient, None]:
    """Create an async test client with overridden database dependency."""

    async def override_get_db():
        yield test_session

    app.dependency_overrides[get_db] = override_get_db

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

    app.dependency_overrides.clear()


@pytest_asyncio.fixture(scope="session")
async def test_store(test_engine) -> Store:
    """Create a test store once per session."""
    from sqlalchemy.ext.asyncio import async_sessionmaker, AsyncSession
    async_session = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)
    async with async_session() as session:
        store = Store(
            name="Test Store",
            code="TEST001",
            address="123 Test Street",
            city="Test City",
            state="Test State",
            postal_code="12345",
            phone="+1-555-0000",
            email="test@store.com",
            timezone="UTC",
            currency="USD",
            status=StoreStatus.ACTIVE,
            is_default=True,
        )
        session.add(store)
        await session.commit()
        await session.refresh(store)
        return store


@pytest_asyncio.fixture(scope="session", autouse=True)
async def test_roles(test_engine) -> dict[RoleName, Role]:
    """Create test roles once per session (autouse for all tests)."""
    from sqlalchemy.ext.asyncio import async_sessionmaker, AsyncSession
    async_session = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)
    async with async_session() as session:
        roles = {}
        for role_name in RoleName:
            role = Role(name=role_name, description=f"{role_name.value} role")
            session.add(role)
            roles[role_name] = role
        await session.commit()
        for role in roles.values():
            await session.refresh(role)
        return roles


@pytest_asyncio.fixture(scope="session")
async def test_admin_user(test_engine, test_roles: dict[RoleName, Role]) -> User:
    """Create a test admin user once per session."""
    from sqlalchemy.ext.asyncio import async_sessionmaker, AsyncSession
    async_session = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)
    async with async_session() as session:
        user = User(
            email="admin@test.com",
            phone="+1-555-1000",
            password_hash=hash_password("Test@1234"),
            first_name="Test",
            last_name="Admin",
            status=UserStatus.ACTIVE,
            email_verified=True,
            phone_verified=True,
            role_id=test_roles[RoleName.ADMIN].id,
            store_id=None,
        )
        session.add(user)
        await session.commit()
        await session.refresh(user)
        return user


@pytest_asyncio.fixture(scope="session")
async def test_customer_user(test_engine, test_store: Store, test_roles: dict[RoleName, Role]) -> User:
    """Create a test customer user once per session."""
    from sqlalchemy.ext.asyncio import async_sessionmaker, AsyncSession
    async_session = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)
    async with async_session() as session:
        user = User(
            email="customer@test.com",
            phone="+1-555-1001",
            password_hash=hash_password("Test@1234"),
            first_name="Test",
            last_name="Customer",
            status=UserStatus.ACTIVE,
            email_verified=True,
            phone_verified=True,
            role_id=test_roles[RoleName.CUSTOMER].id,
            store_id=test_store.id,
        )
        session.add(user)
        await session.commit()
        await session.refresh(user)
        return user


@pytest_asyncio.fixture(scope="session")
async def test_security_user(test_engine, test_store: Store, test_roles: dict[RoleName, Role]) -> User:
    """Create a test security user once per session."""
    from sqlalchemy.ext.asyncio import async_sessionmaker, AsyncSession
    async_session = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)
    async with async_session() as session:
        user = User(
            email="security@test.com",
            phone="+1-555-1002",
            password_hash=hash_password("Test@1234"),
            first_name="Test",
            last_name="Security",
            status=UserStatus.ACTIVE,
            email_verified=True,
            phone_verified=True,
            role_id=test_roles[RoleName.SECURITY].id,
            store_id=test_store.id,
        )
        session.add(user)
        await session.commit()
        await session.refresh(user)
        return user


@pytest_asyncio.fixture(scope="session")
async def test_product(test_engine, test_store: Store) -> Product:
    """Create a test product once per session."""
    from sqlalchemy.ext.asyncio import async_sessionmaker, AsyncSession
    async_session = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)
    async with async_session() as session:
        product = Product(
            sku="TEST001",
            barcode="8901234567890",
            name="Test Product",
            description="A test product",
            brand="Test Brand",
            category="Test",
            subcategory="Test",
            unit="pcs",
            tax_category=TaxCategory.STANDARD,
            status=ProductStatus.ACTIVE,
        )
        session.add(product)
        await session.commit()
        await session.refresh(product)

        # Create store product
        store_product = StoreProduct(
            store_id=test_store.id,
            product_id=product.id,
            price=Decimal("100.00"),
            compare_at_price=Decimal("120.00"),
            cost_price=Decimal("70.00"),
            stock_quantity=100,
            min_stock_level=10,
            max_stock_level=500,
            is_available=True,
        )
        session.add(store_product)
        await session.commit()
        return product


@pytest_asyncio.fixture(scope="session")
async def test_customer_token(test_customer_user: User) -> str:
    """Create a test access token for customer."""
    return create_access_token(
        user_id=test_customer_user.id,
        email=test_customer_user.email,
        roles=[RoleName.CUSTOMER.value],
        store_id=test_customer_user.store_id,
    )


@pytest_asyncio.fixture(scope="session")
async def test_admin_token(test_admin_user: User) -> str:
    """Create a test access token for admin."""
    return create_access_token(
        user_id=test_admin_user.id,
        email=test_admin_user.email,
        roles=[RoleName.ADMIN.value],
        store_id=None,
    )


@pytest_asyncio.fixture(scope="session")
async def test_security_token(test_security_user: User) -> str:
    """Create a test access token for security."""
    return create_access_token(
        user_id=test_security_user.id,
        email=test_security_user.email,
        roles=[RoleName.SECURITY.value],
        store_id=test_security_user.store_id,
    )


@pytest_asyncio.fixture(scope="session")
async def auth_headers_customer(test_customer_token: str) -> dict[str, str]:
    """Create auth headers for customer."""
    return {"Authorization": f"Bearer {test_customer_token}"}


@pytest_asyncio.fixture(scope="session")
async def auth_headers_admin(test_admin_token: str) -> dict[str, str]:
    """Create auth headers for admin."""
    return {"Authorization": f"Bearer {test_admin_token}"}


@pytest_asyncio.fixture(scope="session")
async def auth_headers_security(test_security_token: str) -> dict[str, str]:
    """Create auth headers for security."""
    return {"Authorization": f"Bearer {test_security_token}"}


@pytest_asyncio.fixture(scope="session")
async def test_cart(test_engine, test_customer_user: User, test_store: Store) -> Cart:
    """Create a test cart once per session."""
    from sqlalchemy.ext.asyncio import async_sessionmaker, AsyncSession
    async_session = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)
    async with async_session() as session:
        cart = Cart(
            customer_id=test_customer_user.id,
            store_id=test_store.id,
            status=CartStatus.ACTIVE,
            session_id=f"session_{uuid4().hex[:16]}",
        )
        session.add(cart)
        await session.commit()
        await session.refresh(cart)
        return cart


@pytest_asyncio.fixture(scope="session")
async def test_order(test_engine, test_customer_user: User, test_store: Store, test_product: Product) -> Order:
    """Create a test order."""
    from sqlalchemy.ext.asyncio import async_sessionmaker, AsyncSession
    async_session = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)
    async with async_session() as session:
        order = Order(
            order_number=f"ORD-{uuid4().hex[:8].upper()}",
            customer_id=test_customer_user.id,
            store_id=test_store.id,
            status=OrderStatus.PAID,
            subtotal=Decimal("100.00"),
            discount_total=Decimal("20.00"),
            tax_total=Decimal("18.00"),
            total=Decimal("98.00"),
            currency="USD",
            paid_at=datetime.now(timezone.utc),
        )
        session.add(order)
        await session.flush()

        # Add order item - use correct field names from OrderItem model
        from app.models.order import OrderItem
        # Need store_product_id - let's get it
        from app.models.product import StoreProduct
        store_product = await session.execute(
            select(StoreProduct).where(
                StoreProduct.store_id == test_store.id,
                StoreProduct.product_id == test_product.id
            )
        )
        store_product_obj = store_product.scalar_one()

        order_item = OrderItem(
            order_id=order.id,
            product_id=test_product.id,
            store_product_id=store_product_obj.id,
            product_name=test_product.name,
            product_sku=test_product.sku,
            product_barcode=test_product.barcode,
            product_unit=test_product.unit,
            product_brand=test_product.brand,
            product_category=test_product.category,
            product_tax_category=test_product.tax_category.value,
            unit_price=Decimal("100.00"),
            quantity=1,
            discount_per_item=Decimal("20.00"),
            tax_rate=Decimal("0.1800"),
            tax_amount=Decimal("18.00"),
            line_total=Decimal("98.00"),
        )
        session.add(order_item)
        await session.commit()
        await session.refresh(order)
        return order


@pytest_asyncio.fixture(scope="session")
async def test_checkout_pass(test_engine, test_order: Order, test_store: Store) -> CheckoutPass:
    """Create a test checkout pass once per session."""
    from sqlalchemy.ext.asyncio import async_sessionmaker, AsyncSession
    async_session = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)
    from app.core.security import hash_checkout_token
    import secrets

    async with async_session() as session:
        token = secrets.token_urlsafe(32)
        token_hash = hash_checkout_token(token)

        pass_obj = CheckoutPass(
            order_id=test_order.id,
            token_hash=token_hash,
            status=CheckoutPassStatus.ACTIVE,
            expires_at=datetime.now(timezone.utc).replace(year=2099),  # Far future
        )
        session.add(pass_obj)
        await session.commit()
        await session.refresh(pass_obj)

        # Store the plain token for testing
        pass_obj.plain_token = token
        return pass_obj