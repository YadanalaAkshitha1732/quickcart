"""API router configuration."""

from fastapi import APIRouter

from app.api.v1.routes import auth, health, stores, products, cart, orders, payments, invoices, checkout_passes, exit_verification, users, audit, devices, admin, product_manager

api_router = APIRouter()

api_router.include_router(health.router, prefix="/health", tags=["health"])
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(users.router, prefix="/users", tags=["users"])
api_router.include_router(stores.router, prefix="/stores", tags=["stores"])
api_router.include_router(products.router, prefix="/stores/{store_id}/products", tags=["products"])
api_router.include_router(product_manager.router, prefix="/products", tags=["product-manager"])
api_router.include_router(cart.router, prefix="/cart", tags=["cart"])
api_router.include_router(orders.router, prefix="/orders", tags=["orders"])
api_router.include_router(payments.router, prefix="/payments", tags=["payments"])
api_router.include_router(invoices.router, prefix="/invoices", tags=["invoices"])
api_router.include_router(checkout_passes.router, prefix="/checkout-passes", tags=["checkout-passes"])
api_router.include_router(exit_verification.router, prefix="/exit", tags=["exit-verification"])
api_router.include_router(audit.router, prefix="/audit", tags=["audit"])
api_router.include_router(devices.router, prefix="/devices", tags=["devices"])
api_router.include_router(admin.router, prefix="/admin", tags=["admin"])