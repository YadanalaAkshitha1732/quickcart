#!/usr/bin/env python
"""Seed script for QuickCart demo data."""

import asyncio
from datetime import datetime, timezone
from decimal import Decimal
from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import async_session_maker, init_db
from app.core.security import hash_password
from app.models.user import User, UserStatus, Role, RoleName, UserRole
from app.models.store import Store, StoreStatus
from app.models.product import Product, StoreProduct, ProductStatus, TaxCategory
from app.models.cart import Cart, CartStatus


async def seed_data():
    """Seed the database with demo data."""
    async with async_session_maker() as db:
        # Check if data already exists
        result = await db.execute(select(Store))
        if result.scalar_one_or_none():
            print("Database already seeded, skipping...")
            return

        print("Seeding database...")

        # Create roles
        roles = {}
        for role_name in RoleName:
            role = Role(name=role_name, description=f"{role_name.value} role")
            db.add(role)
            roles[role_name] = role
        await db.flush()
        print("Created roles")

        # Create default store
        store = Store(
            name="QuickCart Demo Store",
            code="QC001",
            address="123 Main Street, Demo City",
            city="Demo City",
            state="Demo State",
            postal_code="123456",
            country="India",
            phone="+91-9876543210",
            email="store@quickcart.demo",
            timezone="Asia/Kolkata",
            currency="INR",
            status=StoreStatus.ACTIVE,
            is_default=True,
            settings={
                "gstin": "29ABCDE1234F1Z5",
                "receipt_footer": "Thank you for shopping with QuickCart!",
            },
        )
        db.add(store)
        await db.flush()
        print(f"Created store: {store.name} (ID: {store.id})")

        # Create admin user
        admin_user = User(
            email="admin@quickcart.demo",
            phone="+91-9876543211",
            password_hash=hash_password("Root@1234"),
            first_name="Admin",
            last_name="User",
            status=UserStatus.ACTIVE,
            email_verified=True,
            phone_verified=True,
            role_id=roles[RoleName.ADMIN].id,
            store_id=None,  # Global admin
        )
        db.add(admin_user)
        await db.flush()
        print(f"Created admin user: {admin_user.email} (ID: {admin_user.id})")

        # Assign admin role (global, no store scope)
        admin_role = UserRole(
            user_id=admin_user.id,
            role_id=roles[RoleName.ADMIN].id,
            store_id=None,  # Global admin
            assigned_by=admin_user.id,
        )
        db.add(admin_role)

        # Create product manager user
        pm_user = User(
            email="pm@quickcart.demo",
            phone="+91-9876543212",
            password_hash=hash_password("Root@1234"),
            first_name="Product",
            last_name="Manager",
            status=UserStatus.ACTIVE,
            email_verified=True,
            phone_verified=True,
            role_id=roles[RoleName.PRODUCT_MANAGER].id,
            store_id=store.id,
        )
        db.add(pm_user)
        await db.flush()

        pm_role = UserRole(
            user_id=pm_user.id,
            role_id=roles[RoleName.PRODUCT_MANAGER].id,
            store_id=store.id,
            assigned_by=admin_user.id,
        )
        db.add(pm_role)

        # Create store manager user
        sm_user = User(
            email="sm@quickcart.demo",
            phone="+91-9876543213",
            password_hash=hash_password("Root@1234"),
            first_name="Store",
            last_name="Manager",
            status=UserStatus.ACTIVE,
            email_verified=True,
            phone_verified=True,
            role_id=roles[RoleName.STORE_MANAGER].id,
            store_id=store.id,
        )
        db.add(sm_user)
        await db.flush()

        sm_role = UserRole(
            user_id=sm_user.id,
            role_id=roles[RoleName.STORE_MANAGER].id,
            store_id=store.id,
            assigned_by=admin_user.id,
        )
        db.add(sm_role)

        # Create security staff user
        sec_user = User(
            email="security@quickcart.demo",
            phone="+91-9876543214",
            password_hash=hash_password("Root@1234"),
            first_name="Security",
            last_name="Staff",
            status=UserStatus.ACTIVE,
            email_verified=True,
            phone_verified=True,
            role_id=roles[RoleName.SECURITY].id,
            store_id=store.id,
        )
        db.add(sec_user)
        await db.flush()

        sec_role = UserRole(
            user_id=sec_user.id,
            role_id=roles[RoleName.SECURITY].id,
            store_id=store.id,
            assigned_by=admin_user.id,
        )
        db.add(sec_role)

        # Create customer user
        customer_user = User(
            email="customer@quickcart.demo",
            phone="+91-9876543215",
            password_hash=hash_password("Root@1234"),
            first_name="Demo",
            last_name="Customer",
            status=UserStatus.ACTIVE,
            email_verified=True,
            phone_verified=True,
            role_id=roles[RoleName.CUSTOMER].id,
            store_id=store.id,
        )
        db.add(customer_user)
        await db.flush()

        cust_role = UserRole(
            user_id=customer_user.id,
            role_id=roles[RoleName.CUSTOMER].id,
            store_id=store.id,
            assigned_by=admin_user.id,
        )
        db.add(cust_role)

        print("Created users with roles")

        # Create demo products
        products_data = [
            {
                "sku": "GRO001",
                "barcode": "8901234567890",
                "name": "Organic Apples",
                "description": "Fresh organic apples, 1kg pack",
                "brand": "Nature's Best",
                "category": "Groceries",
                "subcategory": "Fruits",
                "unit": "kg",
                "tax_category": TaxCategory.ESSENTIAL,
                "image_url": None,
                "attributes": {"organic": True, "origin": "Himachal Pradesh"},
            },
            {
                "sku": "GRO002",
                "barcode": "8901234567891",
                "name": "Whole Wheat Bread",
                "description": "Fresh whole wheat bread, 400g",
                "brand": "Healthy Loaf",
                "category": "Groceries",
                "subcategory": "Bakery",
                "unit": "pcs",
                "tax_category": TaxCategory.ESSENTIAL,
                "image_url": None,
                "attributes": {"whole_grain": True},
            },
            {
                "sku": "GRO003",
                "barcode": "8901234567892",
                "name": "Milk 1L",
                "description": "Full cream milk, 1 liter",
                "brand": "Fresh Dairy",
                "category": "Groceries",
                "subcategory": "Dairy",
                "unit": "l",
                "tax_category": TaxCategory.ESSENTIAL,
                "image_url": None,
                "attributes": {"fat_content": "3.5%"},
            },
            {
                "sku": "SNK001",
                "barcode": "8901234567893",
                "name": "Potato Chips",
                "description": "Classic salted potato chips, 50g",
                "brand": "Crunchy's",
                "category": "Snacks",
                "subcategory": "Chips",
                "unit": "pcs",
                "tax_category": TaxCategory.HIGH,
                "image_url": None,
                "attributes": {"flavor": "salted"},
            },
            {
                "sku": "SNK002",
                "barcode": "8901234567894",
                "name": "Chocolate Bar",
                "description": "Dark chocolate bar, 100g",
                "brand": "Cocoa Delight",
                "category": "Snacks",
                "subcategory": "Chocolate",
                "unit": "pcs",
                "tax_category": TaxCategory.HIGH,
                "image_url": None,
                "attributes": {"cocoa_content": "70%"},
            },
            {
                "sku": "BEV001",
                "barcode": "8901234567895",
                "name": "Orange Juice 1L",
                "description": "Fresh orange juice, 1 liter",
                "brand": "Sunny Farms",
                "category": "Beverages",
                "subcategory": "Juices",
                "unit": "l",
                "tax_category": TaxCategory.STANDARD,
                "image_url": None,
                "attributes": {"no_added_sugar": True},
            },
            {
                "sku": "HOM001",
                "barcode": "8901234567896",
                "name": "Dish Soap 500ml",
                "description": "Lemon dish washing liquid, 500ml",
                "brand": "CleanHome",
                "category": "Household",
                "subcategory": "Cleaning",
                "unit": "pcs",
                "tax_category": TaxCategory.STANDARD,
                "image_url": None,
                "attributes": {"scent": "lemon"},
            },
            {
                "sku": "PER001",
                "barcode": "8901234567897",
                "name": "Toothpaste 100g",
                "description": "Fluoride toothpaste, 100g",
                "brand": "BrightSmile",
                "category": "Personal Care",
                "subcategory": "Oral Care",
                "unit": "pcs",
                "tax_category": TaxCategory.STANDARD,
                "image_url": None,
                "attributes": {"flavor": "mint"},
            },
        ]

        products = []
        for pdata in products_data:
            product = Product(
                sku=pdata["sku"],
                barcode=pdata["barcode"],
                name=pdata["name"],
                description=pdata["description"],
                brand=pdata["brand"],
                category=pdata["category"],
                subcategory=pdata["subcategory"],
                unit=pdata["unit"],
                tax_category=pdata["tax_category"],
                status=ProductStatus.ACTIVE,
                image_url=pdata["image_url"],
                attributes=pdata["attributes"],
            )
            db.add(product)
            products.append(product)

        await db.flush()
        print(f"Created {len(products)} products")

        # Create store products (pricing and inventory)
        store_products_data = [
            {"product": products[0], "price": Decimal("180.00"), "compare_at_price": Decimal("200.00"), "stock": 100},
            {"product": products[1], "price": Decimal("45.00"), "compare_at_price": None, "stock": 50},
            {"product": products[2], "price": Decimal("60.00"), "compare_at_price": None, "stock": 80},
            {"product": products[3], "price": Decimal("25.00"), "compare_at_price": Decimal("30.00"), "stock": 200},
            {"product": products[4], "price": Decimal("120.00"), "compare_at_price": None, "stock": 150},
            {"product": products[5], "price": Decimal("90.00"), "compare_at_price": None, "stock": 100},
            {"product": products[6], "price": Decimal("85.00"), "compare_at_price": None, "stock": 75},
            {"product": products[7], "price": Decimal("55.00"), "compare_at_price": None, "stock": 120},
        ]

        store_products = []
        for spdata in store_products_data:
            sp = StoreProduct(
                store_id=store.id,
                product_id=spdata["product"].id,
                price=spdata["price"],
                compare_at_price=spdata["compare_at_price"],
                cost_price=spdata["price"] * Decimal("0.7"),  # 30% margin
                stock_quantity=spdata["stock"],
                reserved_quantity=0,
                min_stock_level=10,
                max_stock_level=500,
                is_available=True,
            )
            db.add(sp)
            store_products.append(sp)

        await db.flush()
        print(f"Created {len(store_products)} store products")

        # Create empty cart for customer
        cart = Cart(
            customer_id=customer_user.id,
            store_id=store.id,
            status=CartStatus.ACTIVE,
            session_id=f"session_{uuid4().hex[:16]}",
        )
        db.add(cart)

        await db.commit()
        print("Database seeding completed!")

        print("\n=== Demo Credentials ===")
        print("Admin: admin@quickcart.demo / Root@1234")
        print("Product Manager: pm@quickcart.demo / Root@1234")
        print("Store Manager: sm@quickcart.demo / Root@1234")
        print("Security: security@quickcart.demo / Root@1234")
        print("Customer: customer@quickcart.demo / Root@1234")
        print(f"\nDefault Store ID: {store.id}")


if __name__ == "__main__":
    asyncio.run(init_db())
    asyncio.run(seed_data())