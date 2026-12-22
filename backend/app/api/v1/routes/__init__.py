"""API routes package."""

from app.api.v1.routes import (
    auth,
    health,
    stores,
    products,
    cart,
    orders,
    payments,
    invoices,
    checkout_passes,
    exit_verification,
    users,
    audit,
    devices,
    admin,
    product_manager,
)

__all__ = [
    "auth",
    "health",
    "stores",
    "products",
    "cart",
    "orders",
    "payments",
    "invoices",
    "checkout_passes",
    "exit_verification",
    "users",
    "audit",
    "devices",
    "admin",
    "product_manager",
]