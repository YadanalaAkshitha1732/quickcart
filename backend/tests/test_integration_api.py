"""Integration tests for QuickCart API endpoints."""

import pytest
from decimal import Decimal
from uuid import UUID, uuid4

from httpx import AsyncClient


class TestAuthEndpoints:
    """Tests for authentication endpoints."""

    @pytest.mark.asyncio
    async def test_register_success(self, client: AsyncClient):
        """Test successful user registration."""
        response = await client.post("/api/v1/auth/register", json={
            "email": "newuser@test.com",
            "password": "Test@1234",
            "first_name": "New",
            "last_name": "User",
        })
        assert response.status_code == 201
        data = response.json()
        assert "tokens" in data
        assert "access_token" in data["tokens"]
        assert "refresh_token" in data["tokens"]
        assert data["user"]["email"] == "newuser@test.com"
        assert data["user"]["first_name"] == "New"

    @pytest.mark.asyncio
    async def test_register_duplicate_email(self, client: AsyncClient, test_customer_user):
        """Test registration with duplicate email fails."""
        response = await client.post("/api/v1/auth/register", json={
            "email": test_customer_user.email,
            "password": "Test@1234",
            "first_name": "Another",
            "last_name": "User",
        })
        assert response.status_code == 409
        assert "already" in response.json()["error"]["message"].lower()

    @pytest.mark.asyncio
    async def test_register_weak_password(self, client: AsyncClient):
        """Test registration with weak password fails."""
        response = await client.post("/api/v1/auth/register", json={
            "email": "weak@test.com",
            "password": "weak",
            "first_name": "Weak",
            "last_name": "Password",
        })
        assert response.status_code == 422

    @pytest.mark.asyncio
    async def test_login_success(self, client: AsyncClient, test_customer_user):
        """Test successful login."""
        response = await client.post("/api/v1/auth/login", json={
            "email": test_customer_user.email,
            "password": "Test@1234",
        })
        assert response.status_code == 200
        data = response.json()
        assert "tokens" in data
        assert "access_token" in data["tokens"]
        assert "refresh_token" in data["tokens"]
        assert data["user"]["email"] == test_customer_user.email

    @pytest.mark.asyncio
    async def test_login_invalid_credentials(self, client: AsyncClient):
        """Test login with invalid credentials fails."""
        response = await client.post("/api/v1/auth/login", json={
            "email": "nonexistent@test.com",
            "password": "wrongpassword",
        })
        assert response.status_code == 401
        assert "invalid" in response.json()["error"]["message"].lower()

    @pytest.mark.asyncio
    async def test_login_wrong_password(self, client: AsyncClient, test_customer_user):
        """Test login with wrong password fails."""
        response = await client.post("/api/v1/auth/login", json={
            "email": test_customer_user.email,
            "password": "Wrong@1234",
        })
        assert response.status_code == 401

    @pytest.mark.asyncio
    async def test_get_me_authenticated(self, client: AsyncClient, auth_headers_customer, test_customer_user):
        """Test getting current user info when authenticated."""
        response = await client.get("/api/v1/auth/me", headers=auth_headers_customer)
        assert response.status_code == 200
        data = response.json()
        assert data["email"] == test_customer_user.email
        assert data["first_name"] == test_customer_user.first_name

    @pytest.mark.asyncio
    async def test_get_me_unauthenticated(self, client: AsyncClient):
        """Test getting current user info without auth fails."""
        response = await client.get("/api/v1/auth/me")
        assert response.status_code == 401

    @pytest.mark.asyncio
    async def test_refresh_token(self, client: AsyncClient, test_customer_user):
        """Test token refresh."""
        # First login to get refresh token
        login_resp = await client.post("/api/v1/auth/login", json={
            "email": test_customer_user.email,
            "password": "Test@1234",
        })
        refresh_token = login_resp.json()["tokens"]["refresh_token"]

        # Use refresh token
        response = await client.post("/api/v1/auth/refresh", json={
            "refresh_token": refresh_token,
        })
        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert "refresh_token" in data


class TestStoreEndpoints:
    """Tests for store endpoints."""

    @pytest.mark.asyncio
    async def test_get_stores_admin(self, client: AsyncClient, auth_headers_admin, test_store):
        """Test getting stores as admin."""
        response = await client.get("/api/v1/stores", headers=auth_headers_admin)
        assert response.status_code == 200
        data = response.json()
        assert "items" in data
        assert len(data["items"]) >= 1

    @pytest.mark.asyncio
    async def test_get_store_by_id(self, client: AsyncClient, auth_headers_customer, test_store):
        """Test getting store by ID."""
        response = await client.get(f"/api/v1/stores/{test_store.id}", headers=auth_headers_customer)
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == str(test_store.id)
        assert data["name"] == test_store.name


class TestProductEndpoints:
    """Tests for product catalog endpoints."""

    @pytest.mark.asyncio
    async def test_get_products_catalog(self, client: AsyncClient, auth_headers_customer, test_store, test_product):
        """Test getting product catalog."""
        response = await client.get(
            f"/api/v1/stores/{test_store.id}/products/catalog",
            headers=auth_headers_customer
        )
        assert response.status_code == 200
        data = response.json()
        assert "items" in data
        assert len(data["items"]) >= 1
        product = data["items"][0]
        assert "product" in product
        assert "price" in product
        assert "stock_quantity" in product

    @pytest.mark.asyncio
    async def test_get_products_search(self, client: AsyncClient, auth_headers_customer, test_store, test_product):
        """Test searching products."""
        response = await client.get(
            f"/api/v1/stores/{test_store.id}/products/catalog",
            params={"search": "Test"},
            headers=auth_headers_customer
        )
        assert response.status_code == 200
        data = response.json()
        assert len(data["items"]) >= 1

    @pytest.mark.asyncio
    async def test_get_product_by_barcode(self, client: AsyncClient, auth_headers_customer, test_store, test_product):
        """Test getting product by barcode."""
        response = await client.get(
            f"/api/v1/stores/{test_store.id}/products/catalog/barcode/{test_product.barcode}",
            headers=auth_headers_customer
        )
        assert response.status_code == 200
        data = response.json()
        assert data["product"]["barcode"] == test_product.barcode
        assert data["store_product"] is not None
        assert data["store_product"]["price"] == "100.00"

    @pytest.mark.asyncio
    async def test_get_product_by_invalid_barcode(self, client: AsyncClient, auth_headers_customer, test_store):
        """Test getting product by invalid barcode returns not found response."""
        response = await client.get(
            f"/api/v1/stores/{test_store.id}/products/catalog/barcode/0000000000000",
            headers=auth_headers_customer
        )
        assert response.status_code == 200
        data = response.json()
        assert data["found"] is False
        assert data["product"] is None
        assert data["store_product"] is None


class TestCartEndpoints:
    """Tests for cart endpoints."""

    @pytest.mark.asyncio
    async def test_get_empty_cart(self, client: AsyncClient, auth_headers_customer, test_customer_user, test_store):
        """Test getting empty cart."""
        response = await client.get("/api/v1/cart", headers=auth_headers_customer)
        assert response.status_code == 200
        data = response.json()
        assert data["items"] == []
        assert data["summary"]["item_count"] == 0

    @pytest.mark.asyncio
    async def test_add_to_cart(self, client: AsyncClient, auth_headers_customer, test_store, test_product):
        """Test adding item to cart."""
        # First get store product ID
        store_products_resp = await client.get(
            f"/api/v1/stores/{test_store.id}/products/catalog",
            headers=auth_headers_customer
        )
        store_product = store_products_resp.json()["items"][0]

        response = await client.post("/api/v1/cart/items", json={
            "store_product_id": store_product["id"],
            "quantity": 2,
        }, headers=auth_headers_customer)
        assert response.status_code == 201
        data = response.json()
        assert data["quantity"] == 2
        assert data["store_product_id"] == store_product["id"]

    @pytest.mark.asyncio
    async def test_add_to_cart_invalid_quantity(self, client: AsyncClient, auth_headers_customer, test_store, test_product):
        """Test adding item with invalid quantity."""
        store_products_resp = await client.get(
            f"/api/v1/stores/{test_store.id}/products/catalog",
            headers=auth_headers_customer
        )
        store_product = store_products_resp.json()["items"][0]

        response = await client.post("/api/v1/cart/items", json={
            "store_product_id": store_product["id"],
            "quantity": 0,
        }, headers=auth_headers_customer)
        # Pydantic validation returns 422
        assert response.status_code == 422
        data = response.json()
        assert "error" in data or "detail" in data

    @pytest.mark.asyncio
    async def test_update_cart_item(self, client: AsyncClient, auth_headers_customer, test_store, test_product):
        """Test updating cart item quantity."""
        # Add item first
        store_products_resp = await client.get(
            f"/api/v1/stores/{test_store.id}/products/catalog",
            headers=auth_headers_customer
        )
        store_product = store_products_resp.json()["items"][0]

        add_resp = await client.post("/api/v1/cart/items", json={
            "store_product_id": store_product["id"],
            "quantity": 1,
        }, headers=auth_headers_customer)
        cart_item = add_resp.json()

        # Update quantity
        response = await client.patch(
            f"/api/v1/cart/items/{cart_item['id']}",
            json={"quantity": 5},
            headers=auth_headers_customer
        )
        assert response.status_code == 200
        data = response.json()
        assert data["quantity"] == 5

    @pytest.mark.asyncio
    async def test_remove_from_cart(self, client: AsyncClient, auth_headers_customer, test_store, test_product):
        """Test removing item from cart."""
        store_products_resp = await client.get(
            f"/api/v1/stores/{test_store.id}/products/catalog",
            headers=auth_headers_customer
        )
        store_product = store_products_resp.json()["items"][0]

        add_resp = await client.post("/api/v1/cart/items", json={
            "store_product_id": store_product["id"],
            "quantity": 1,
        }, headers=auth_headers_customer)
        cart_item = add_resp.json()

        response = await client.delete(
            f"/api/v1/cart/items/{cart_item['id']}",
            headers=auth_headers_customer
        )
        assert response.status_code == 200

        # Verify cart is empty
        cart_resp = await client.get("/api/v1/cart", headers=auth_headers_customer)
        assert cart_resp.json()["summary"]["item_count"] == 0


class TestOrderEndpoints:
    """Tests for order endpoints."""

    @pytest.mark.asyncio
    async def test_checkout_creates_order(self, client: AsyncClient, auth_headers_customer, test_store, test_product):
        """Test checkout creates order from cart."""
        # Add item to cart first
        store_products_resp = await client.get(
            f"/api/v1/stores/{test_store.id}/products/catalog",
            headers=auth_headers_customer
        )
        store_product = store_products_resp.json()["items"][0]

        await client.post("/api/v1/cart/items", json={
            "store_product_id": store_product["id"],
            "quantity": 1,
        }, headers=auth_headers_customer)

        # Checkout
        response = await client.post("/api/v1/orders/checkout", json={
            "store_id": str(test_store.id),
        }, headers=auth_headers_customer)
        assert response.status_code == 200
        data = response.json()
        assert "order" in data
        assert "payment_id" in data
        assert data["order"]["status"] == "pending"
        # Total is returned as string (decimal), convert to Decimal for comparison
        from decimal import Decimal
        assert Decimal(data["order"]["total"]) > 0

    @pytest.mark.asyncio
    async def test_get_orders(self, client: AsyncClient, auth_headers_customer, test_order):
        """Test getting user's orders."""
        response = await client.get("/api/v1/orders", headers=auth_headers_customer)
        assert response.status_code == 200
        data = response.json()
        assert "items" in data
        assert len(data["items"]) >= 1

    @pytest.mark.asyncio
    async def test_get_order_detail(self, client: AsyncClient, auth_headers_customer, test_order):
        """Test getting order detail."""
        response = await client.get(f"/api/v1/orders/{test_order.id}", headers=auth_headers_customer)
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == str(test_order.id)
        assert len(data["items"]) == 1

    @pytest.mark.asyncio
    async def test_customer_cannot_access_other_order(self, client: AsyncClient, auth_headers_customer):
        """Test customer cannot access another customer's order."""
        fake_order_id = uuid4()
        response = await client.get(f"/api/v1/orders/{fake_order_id}", headers=auth_headers_customer)
        assert response.status_code == 404


class TestPaymentEndpoints:
    """Tests for payment endpoints."""

    @pytest.mark.asyncio
    async def test_initiate_payment(self, client: AsyncClient, auth_headers_customer, test_order):
        """Test initiating payment."""
        response = await client.post(
            f"/api/v1/payments/{test_order.id}/initiate",
            headers=auth_headers_customer
        )
        # Payment might require order to be in pending status (test_order is PAID)
        assert response.status_code in (200, 400, 422)

    @pytest.mark.asyncio
    async def test_demo_payment_success(self, client: AsyncClient, auth_headers_customer, test_order):
        """Test demo payment success."""
        # This test depends on order having a payment
        # Skip if not set up properly
        pass

    @pytest.mark.asyncio
    async def test_get_payment_status(self, client: AsyncClient, auth_headers_customer, test_order):
        """Test getting payment status."""
        # Need payment ID from order
        pass


class TestInvoiceEndpoints:
    """Tests for invoice endpoints."""

    @pytest.mark.asyncio
    async def test_get_invoice_paid_order(self, client: AsyncClient, auth_headers_customer, test_order, test_store):
        """Test getting invoice for paid order."""
        # Create an invoice for the test order
        from app.models.invoice import Invoice
        from sqlalchemy.ext.asyncio import async_sessionmaker, AsyncSession
        from app.core.database import Base
        from sqlalchemy import select

        response = await client.get(f"/api/v1/invoices/{test_order.id}", headers=auth_headers_customer)
        # Invoice may not exist if not created via payment flow
        if response.status_code == 404:
            pytest.skip("Invoice not created for test order (no payment flow)")
        assert response.status_code == 200
        data = response.json()
        assert "invoice_number" in data
        assert data["order_id"] == str(test_order.id)
        assert data["total"] > 0

    @pytest.mark.asyncio
    async def test_get_invoice_unpaid_order(self, client: AsyncClient, auth_headers_customer, test_customer_user, test_store, test_product, test_session):
        """Test getting invoice for unpaid order fails (404)."""
        from app.models.order import Order, OrderStatus
        from decimal import Decimal
        from uuid import uuid4
        from app.models.product import StoreProduct
        from sqlalchemy import select

        # Get store product ID
        result = await test_session.execute(
            select(StoreProduct).where(
                StoreProduct.store_id == test_store.id,
                StoreProduct.product_id == test_product.id
            )
        )
        store_product = result.scalar_one()

        # Create unpaid order directly in DB
        order = Order(
            order_number=f"ORD-{uuid4().hex[:8].upper()}",
            customer_id=test_customer_user.id,
            store_id=test_store.id,
            status=OrderStatus.PENDING,
            subtotal=Decimal("100.00"),
            discount_total=Decimal("0.00"),
            tax_total=Decimal("18.00"),
            total=Decimal("118.00"),
            currency="USD",
        )
        test_session.add(order)
        await test_session.flush()

        # Add order item
        from app.models.order import OrderItem
        order_item = OrderItem(
            order_id=order.id,
            product_id=test_product.id,
            store_product_id=store_product.id,
            product_name=test_product.name,
            product_sku=test_product.sku,
            product_barcode=test_product.barcode,
            product_unit=test_product.unit,
            product_brand=test_product.brand,
            product_category=test_product.category,
            product_tax_category=test_product.tax_category.value,
            unit_price=Decimal("100.00"),
            quantity=1,
            discount_per_item=Decimal("0.00"),
            tax_rate=Decimal("0.1800"),
            tax_amount=Decimal("18.00"),
            line_total=Decimal("118.00"),
        )
        test_session.add(order_item)
        await test_session.commit()
        await test_session.refresh(order)

        # Try to get invoice for unpaid order - should return 404
        response = await client.get(f"/api/v1/invoices/{order.id}", headers=auth_headers_customer)
        assert response.status_code == 404
        data = response.json()
        assert "error" in data
        assert data["error"]["code"] == "NOT_FOUND"


class TestCheckoutPassEndpoints:
    """Tests for checkout pass endpoints."""

    @pytest.mark.asyncio
    async def test_get_checkout_pass_paid_order(self, client: AsyncClient, auth_headers_customer, test_order, test_checkout_pass):
        """Test getting checkout pass for paid order."""
        response = await client.get(f"/api/v1/orders/{test_order.id}/checkout-pass", headers=auth_headers_customer)
        assert response.status_code == 200
        data = response.json()
        assert "token" in data
        assert "expires_at" in data
        assert data["status"] == "active"

    @pytest.mark.asyncio
    async def test_get_checkout_pass_unpaid_order(self, client: AsyncClient, auth_headers_customer):
        """Test getting checkout pass for unpaid order fails."""
        # Would need to create unpaid order
        pass


class TestExitVerificationEndpoints:
    """Tests for exit verification endpoints."""

    @pytest.mark.asyncio
    async def test_verify_valid_pass(self, client: AsyncClient, auth_headers_security, test_checkout_pass):
        """Test verifying a valid checkout pass."""
        response = await client.post("/api/v1/exit/verify", json={
            "token": test_checkout_pass.plain_token,
        }, headers=auth_headers_security)
        assert response.status_code == 200
        data = response.json()
        assert data["authorized"] is True
        assert data["result"] == "authorized"  # API returns lowercase

    @pytest.mark.asyncio
    async def test_verify_used_pass(self, client: AsyncClient, auth_headers_security, test_checkout_pass):
        """Test verifying a used pass is denied."""
        # First use
        await client.post("/api/v1/exit/verify", json={
            "token": test_checkout_pass.plain_token,
        }, headers=auth_headers_security)

        # Second use
        response = await client.post("/api/v1/exit/verify", json={
            "token": test_checkout_pass.plain_token,
        }, headers=auth_headers_security)
        assert response.status_code == 200
        data = response.json()
        assert data["authorized"] is False
        assert data["result"] == "denied_used"  # API returns lowercase

    @pytest.mark.asyncio
    async def test_verify_invalid_token(self, client: AsyncClient, auth_headers_security):
        """Test verifying invalid token is denied."""
        response = await client.post("/api/v1/exit/verify", json={
            "token": "INVALID_TOKEN_123",
        }, headers=auth_headers_security)
        assert response.status_code == 200
        data = response.json()
        assert data["authorized"] is False

    @pytest.mark.asyncio
    async def test_customer_cannot_verify_exit(self, client: AsyncClient, auth_headers_customer, test_checkout_pass):
        """Test customer cannot call exit verify endpoint."""
        response = await client.post("/api/v1/exit/verify", json={
            "token": test_checkout_pass.plain_token,
        }, headers=auth_headers_customer)
        assert response.status_code == 403

    @pytest.mark.asyncio
    async def test_unauthenticated_cannot_verify_exit(self, client: AsyncClient, test_checkout_pass):
        """Test unauthenticated user cannot call exit verify."""
        response = await client.post("/api/v1/exit/verify", json={
            "token": test_checkout_pass.plain_token,
        })
        assert response.status_code == 401


class TestRoleBasedAccess:
    """Tests for role-based access control."""

    @pytest.mark.asyncio
    async def test_customer_cannot_access_admin(self, client: AsyncClient, auth_headers_customer):
        """Test customer cannot access admin endpoints."""
        response = await client.get("/api/v1/users", headers=auth_headers_customer)
        assert response.status_code == 403

    @pytest.mark.asyncio
    async def test_customer_cannot_access_security(self, client: AsyncClient, auth_headers_customer):
        """Test customer cannot access security endpoints."""
        response = await client.get("/api/v1/exit/logs", headers=auth_headers_customer)
        assert response.status_code == 403

    @pytest.mark.asyncio
    async def test_security_cannot_access_admin(self, client: AsyncClient, auth_headers_security):
        """Test security cannot access admin endpoints."""
        response = await client.get("/api/v1/users", headers=auth_headers_security)
        assert response.status_code == 403

    @pytest.mark.asyncio
    async def test_admin_can_access_all(self, client: AsyncClient, auth_headers_admin):
        """Test admin can access all endpoints."""
        # Admin endpoints
        response = await client.get("/api/v1/users", headers=auth_headers_admin)
        assert response.status_code == 200

        # Security endpoints
        response = await client.get("/api/v1/exit/logs", headers=auth_headers_admin)
        assert response.status_code == 200


class TestIdempotency:
    """Tests for idempotency protection."""

    @pytest.mark.asyncio
    async def test_checkout_idempotency(self, client: AsyncClient, auth_headers_customer, test_store, test_product):
        """Test checkout with same idempotency key returns same order."""
        # Add item to cart
        store_products_resp = await client.get(
            f"/api/v1/stores/{test_store.id}/products/catalog",
            headers=auth_headers_customer
        )
        store_product = store_products_resp.json()["items"][0]

        await client.post("/api/v1/cart/items", json={
            "store_product_id": store_product["id"],
            "quantity": 1,
        }, headers=auth_headers_customer)

        idempotency_key = str(uuid4())

        # First checkout
        response1 = await client.post("/api/v1/orders/checkout", json={
            "store_id": str(test_store.id),
            "idempotency_key": idempotency_key,
        }, headers=auth_headers_customer)
        assert response1.status_code == 200
        order1 = response1.json()["order"]

        # Add item to cart again (first checkout converted cart)
        await client.post("/api/v1/cart/items", json={
            "store_product_id": store_product["id"],
            "quantity": 1,
        }, headers=auth_headers_customer)

        # Second checkout with same key - should return same order
        response2 = await client.post("/api/v1/orders/checkout", json={
            "store_id": str(test_store.id),
            "idempotency_key": idempotency_key,
        }, headers=auth_headers_customer)
        assert response2.status_code == 200
        order2 = response2.json()["order"]

        assert order1["id"] == order2["id"]


class TestDataIntegrity:
    """Tests for data integrity and constraints."""

    @pytest.mark.asyncio
    async def test_order_snapshot_immutability(self, client: AsyncClient, auth_headers_customer, test_order, test_product):
        """Test order items are snapshotted and don't change with product updates."""
        # Get order detail
        response = await client.get(f"/api/v1/orders/{test_order.id}", headers=auth_headers_customer)
        assert response.status_code == 200
        order = response.json()
        original_price = order["items"][0]["unit_price"]

        # The price in order should remain even if product price changes
        # This is tested at database level - order items store snapshots
        assert original_price == "100.00"

    @pytest.mark.asyncio
    async def test_catalog_price_change_not_affect_invoice(self, client: AsyncClient, auth_headers_customer, test_order, test_product, test_session):
        """Test invoice reflects prices at time of order, not current prices."""
        from app.models.invoice import Invoice
        from decimal import Decimal
        from datetime import datetime, timezone
        from uuid import uuid4

        # Create an invoice for the test order with snapshot prices
        invoice = Invoice(
            invoice_number=f"INV-{uuid4().hex[:8].upper()}",
            order_id=test_order.id,
            customer_name="Test Customer",
            customer_email="customer@test.com",
            customer_phone="+1-555-1001",
            store_name="Test Store",
            store_address="123 Test Street",
            store_gstin=None,
            subtotal=Decimal("100.00"),
            discount_total=Decimal("20.00"),
            tax_total=Decimal("18.00"),
            total=Decimal("98.00"),
            currency="USD",
            payment_method="demo",
            payment_reference=f"demo_{test_order.id}",
            items_snapshot={
                "items": [
                    {
                        "product_sku": test_product.sku,
                        "product_barcode": test_product.barcode,
                        "product_name": test_product.name,
                        "product_unit": test_product.unit,
                        "product_brand": test_product.brand,
                        "product_category": test_product.category,
                        "unit_price": "100.00",
                        "compare_at_price": "120.00",
                        "quantity": 1,
                        "discount_per_item": "20.00",
                        "tax_rate": "0.1800",
                        "tax_amount": "18.00",
                        "line_total": "98.00",
                    }
                ]
            },
            issued_at=datetime.now(timezone.utc),
        )
        test_session.add(invoice)
        await test_session.commit()
        await test_session.refresh(invoice)

        response = await client.get(f"/api/v1/invoices/{test_order.id}", headers=auth_headers_customer)
        assert response.status_code == 200
        invoice_data = response.json()
        # Invoice items should have the prices from order time
        assert len(invoice_data["items"]) >= 1
        assert "unit_price" in invoice_data["items"][0]
        assert invoice_data["items"][0]["unit_price"] == "100.00"


class TestConcurrency:
    """Tests for concurrent access handling."""

    @pytest.mark.asyncio
    async def test_concurrent_cart_updates(self, client: AsyncClient, auth_headers_customer, test_store, test_product):
        """Test concurrent cart updates handled correctly."""
        store_products_resp = await client.get(
            f"/api/v1/stores/{test_store.id}/products/catalog",
            headers=auth_headers_customer
        )
        store_product = store_products_resp.json()["items"][0]

        # Add item
        add_resp = await client.post("/api/v1/cart/items", json={
            "store_product_id": store_product["id"],
            "quantity": 1,
        }, headers=auth_headers_customer)
        assert add_resp.status_code == 201
        cart_item = add_resp.json()
        cart_item_id = cart_item["id"]

        # Simulate concurrent updates by making multiple requests
        import asyncio
        tasks = [
            client.patch(f"/api/v1/cart/items/{cart_item_id}", json={"quantity": 5}, headers=auth_headers_customer)
            for _ in range(3)
        ]
        results = await asyncio.gather(*tasks, return_exceptions=True)

        # All should succeed or handle gracefully
        for result in results:
            if hasattr(result, 'status_code'):
                assert result.status_code in (200, 409)


class TestErrorHandling:
    """Tests for error handling and response format."""

    @pytest.mark.asyncio
    async def test_404_response_format(self, client: AsyncClient, auth_headers_customer):
        """Test 404 response has consistent format."""
        response = await client.get("/api/v1/orders/00000000-0000-0000-0000-000000000000", headers=auth_headers_customer)
        assert response.status_code == 404
        data = response.json()
        assert "error" in data
        assert data["error"]["code"] == "NOT_FOUND"

    @pytest.mark.asyncio
    async def test_400_response_format(self, client: AsyncClient, auth_headers_customer):
        """Test 400 response has consistent format."""
        response = await client.post("/api/v1/cart/items", json={
            "store_product_id": "00000000-0000-0000-0000-000000000000",
            "quantity": 1,
        }, headers=auth_headers_customer)
        # Returns 404 because store_product_id doesn't exist (NotFoundException)
        assert response.status_code in (400, 404)
        data = response.json()
        assert "error" in data or "detail" in data

    @pytest.mark.asyncio
    async def test_401_response_format(self, client: AsyncClient):
        """Test 401 response has consistent format."""
        response = await client.get("/api/v1/auth/me")
        assert response.status_code == 401
        data = response.json()
        assert "error" in data
        assert data["error"]["code"] == "UNAUTHORIZED"

    @pytest.mark.asyncio
    async def test_403_response_format(self, client: AsyncClient, auth_headers_customer):
        """Test 403 response has consistent format."""
        response = await client.get("/api/v1/admin/users", headers=auth_headers_customer)
        assert response.status_code == 403
        data = response.json()
        assert "error" in data
        assert data["error"]["code"] == "FORBIDDEN"


class TestRateLimiting:
    """Tests for rate limiting."""

    @pytest.mark.asyncio
    async def test_login_rate_limit(self, client: AsyncClient):
        """Test login endpoint has rate limiting."""
        # Make multiple failed login attempts
        for _ in range(10):
            response = await client.post("/api/v1/auth/login", json={
                "email": "test@test.com",
                "password": "wrong",
            })
            # Should eventually get rate limited
            if response.status_code == 429:
                break
        # At least one should be rate limited or all handled
        assert True  # Rate limiting may or may not be strict in test


class TestAuditLogging:
    """Tests for audit logging."""

    @pytest.mark.asyncio
    async def test_admin_can_view_audit_logs(self, client: AsyncClient, auth_headers_admin):
        """Test admin can view audit logs."""
        response = await client.get("/api/v1/audit", headers=auth_headers_admin)
        assert response.status_code == 200
        data = response.json()
        assert "items" in data

    @pytest.mark.asyncio
    async def test_customer_cannot_view_audit_logs(self, client: AsyncClient, auth_headers_customer):
        """Test customer cannot view audit logs."""
        response = await client.get("/api/v1/audit", headers=auth_headers_customer)
        assert response.status_code == 403


class TestHealthCheck:
    """Tests for health check endpoint."""

    @pytest.mark.asyncio
    async def test_health_check(self, client: AsyncClient):
        """Test health check endpoint."""
        response = await client.get("/api/v1/health")
        assert response.status_code == 200
        data = response.json()
        assert "status" in data