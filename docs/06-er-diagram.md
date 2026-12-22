# ER Diagram and Relational Schema

## QuickCart — Smart Scan & Go Checkout System

---

## 6.1 Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : assigned
    STORES ||--o{ USER_ROLES : scopes
    STORES ||--o{ PRODUCTS : "store_products"
    PRODUCTS ||--o{ STORE_PRODUCTS : priced_in
    USERS ||--o{ CARTS : owns
    STORES ||--o{ CARTS : scoped_to
    CARTS ||--o{ CART_ITEMS : contains
    STORE_PRODUCTS ||--o{ CART_ITEMS : references
    USERS ||--o{ ORDERS : places
    STORES ||--o{ ORDERS : at_store
    ORDERS ||--o{ ORDER_ITEMS : contains
    PRODUCTS ||--o{ ORDER_ITEMS : snapshots
    STORE_PRODUCTS ||--o{ ORDER_ITEMS : references
    ORDERS ||--o| PAYMENTS : has
    USERS ||--o{ PAYMENTS : pays
    PAYMENTS ||--o{ PAYMENT_EVENTS : logs
    ORDERS ||--o| INVOICES : generates
    ORDERS ||--o| CHECKOUT_PASSES : creates
    CHECKOUT_PASSES ||--o{ EXIT_LOGS : verified_by
    USERS ||--o{ EXIT_LOGS : verified_by_staff
    DEVICES ||--o{ EXIT_LOGS : verified_by_device
    USERS ||--o{ AUDIT_LOGS : actor
    STORES ||--o{ AUDIT_LOGS : scoped_to
    
    USERS {
        uuid id PK
        string email UK
        string phone UK
        string password_hash
        string first_name
        string last_name
        enum status
        boolean email_verified
        boolean phone_verified
        datetime last_login_at
        int failed_login_attempts
        datetime locked_until
        datetime created_at
        datetime updated_at
    }
    
    ROLES {
        uuid id PK
        enum name UK
        string description
        datetime created_at
    }
    
    USER_ROLES {
        uuid id PK
        uuid user_id FK
        uuid role_id FK
        uuid store_id FK
        uuid assigned_by FK
        datetime assigned_at
    }
    
    STORES {
        uuid id PK
        string name
        string code UK
        string address
        string city
        string state
        string postal_code
        string phone
        string email
        string timezone
        string currency
        enum status
        boolean is_default
        datetime created_at
        datetime updated_at
    }
    
    PRODUCTS {
        uuid id PK
        string sku UK
        string barcode UK
        string name
        string description
        string brand
        string category
        string subcategory
        string unit
        enum tax_category
        enum status
        string image_url
        json attributes
        datetime created_at
        datetime updated_at
    }
    
    STORE_PRODUCTS {
        uuid id PK
        uuid store_id FK
        uuid product_id FK
        decimal price
        decimal compare_at_price
        decimal cost_price
        int stock_quantity
        int reserved_quantity
        int min_stock_level
        int max_stock_level
        boolean is_available
        datetime available_from
        datetime available_until
        datetime created_at
        datetime updated_at
    }
    
    CARTS {
        uuid id PK
        uuid customer_id FK
        uuid store_id FK
        enum status
        string session_id
        datetime created_at
        datetime updated_at
    }
    
    CART_ITEMS {
        uuid id PK
        uuid cart_id FK
        uuid store_product_id FK
        int quantity
        datetime created_at
        datetime updated_at
    }
    
    ORDERS {
        uuid id PK
        string order_number UK
        uuid customer_id FK
        uuid store_id FK
        enum status
        decimal subtotal
        decimal discount_total
        decimal tax_total
        decimal total
        string currency
        string notes
        datetime paid_at
        datetime cancelled_at
        string cancelled_reason
        datetime created_at
        datetime updated_at
    }
    
    ORDER_ITEMS {
        uuid id PK
        uuid order_id FK
        uuid product_id FK
        uuid store_product_id FK
        string product_sku
        string product_barcode
        string product_name
        string product_unit
        string product_brand
        string product_category
        string product_tax_category
        decimal unit_price
        decimal compare_at_price
        int quantity
        decimal discount_per_item
        decimal tax_rate
        decimal tax_amount
        decimal line_total
        datetime created_at
    }
    
    PAYMENTS {
        uuid id PK
        uuid order_id FK
        uuid customer_id FK
        enum provider
        string provider_payment_id
        string provider_order_id
        string idempotency_key UK
        decimal amount
        string currency
        enum status
        string method
        string description
        string failure_reason
        string failure_code
        datetime paid_at
        datetime expires_at
        datetime refunded_at
        decimal refunded_amount
        json payment_metadata
        datetime created_at
        datetime updated_at
    }
    
    PAYMENT_EVENTS {
        uuid id PK
        uuid payment_id FK
        enum provider
        string provider_event_id
        string event_type
        string status
        json payload
        boolean processed
        datetime processed_at
        string processing_error
        datetime created_at
    }
    
    INVOICES {
        uuid id PK
        uuid order_id FK UK
        string invoice_number UK
        json invoice_data
        datetime issued_at
        datetime created_at
    }
    
    CHECKOUT_PASSES {
        uuid id PK
        uuid order_id FK UK
        string token_hash UK
        enum status
        datetime expires_at
        datetime used_at
        datetime revoked_at
        string revoked_reason
        uuid used_by_staff_id FK
        uuid used_by_device_id FK
        datetime created_at
    }
    
    EXIT_LOGS {
        uuid id PK
        uuid checkout_pass_id FK
        uuid order_id FK
        uuid staff_id FK
        uuid device_id FK
        enum result
        string reason
        boolean token_provided
        datetime verified_at
        string correlation_id
        json exit_metadata
    }
    
    DEVICES {
        uuid id PK
        string name
        uuid store_id FK
        string device_type
        string credential_hash
        enum status
        datetime last_seen_at
        datetime created_at
        datetime updated_at
    }
    
    AUDIT_LOGS {
        uuid id PK
        uuid actor_id FK
        string action
        string entity_type
        uuid entity_id
        uuid store_id FK
        datetime timestamp
        string correlation_id
        json metadata
    }
```

---

## 6.2 Relational Schema (SQL)

```sql
-- Users table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(20) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'active',
    email_verified BOOLEAN NOT NULL DEFAULT false,
    phone_verified BOOLEAN NOT NULL DEFAULT false,
    last_login_at TIMESTAMPTZ,
    failed_login_attempts INT NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_users_email ON users(email);
CREATE INDEX ix_users_status ON users(status);

-- Roles table
CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(30) UNIQUE NOT NULL,  -- CUSTOMER, SECURITY, ADMIN, PRODUCT_MANAGER, STORE_MANAGER
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- User-Roles association with store scope
CREATE TABLE user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    store_id UUID REFERENCES stores(id) ON DELETE SET NULL,
    assigned_by UUID REFERENCES users(id),
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, role_id, store_id)
);

CREATE INDEX ix_user_roles_user_id ON user_roles(user_id);
CREATE INDEX ix_user_roles_role_id ON user_roles(role_id);
CREATE INDEX ix_user_roles_store_id ON user_roles(store_id);

-- Stores table
CREATE TABLE stores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(200) NOT NULL,
    code VARCHAR(20) UNIQUE NOT NULL,
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    postal_code VARCHAR(20),
    phone VARCHAR(20),
    email VARCHAR(255),
    timezone VARCHAR(50) NOT NULL DEFAULT 'UTC',
    currency VARCHAR(3) NOT NULL DEFAULT 'INR',
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    is_default BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_stores_status ON stores(status);

-- Products master catalog
CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sku VARCHAR(100) UNIQUE NOT NULL,
    barcode VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    brand VARCHAR(100),
    category VARCHAR(100),
    subcategory VARCHAR(100),
    unit VARCHAR(50) NOT NULL DEFAULT 'pcs',
    tax_category VARCHAR(20) NOT NULL DEFAULT 'standard',  -- exempt, essential, standard, high, luxury
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    image_url VARCHAR(500),
    attributes JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_products_status ON products(status);
CREATE INDEX ix_products_category ON products(category);
CREATE INDEX ix_products_barcode ON products(barcode);

-- Store-specific product pricing and inventory
CREATE TABLE store_products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    price DECIMAL(10,2) NOT NULL,
    compare_at_price DECIMAL(10,2),
    cost_price DECIMAL(10,2),
    stock_quantity INT NOT NULL DEFAULT 0,
    reserved_quantity INT NOT NULL DEFAULT 0,
    min_stock_level INT NOT NULL DEFAULT 0,
    max_stock_level INT,
    is_available BOOLEAN NOT NULL DEFAULT true,
    available_from TIMESTAMPTZ,
    available_until TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(store_id, product_id)
);

CREATE INDEX ix_store_products_store_id ON store_products(store_id);
CREATE INDEX ix_store_products_product_id ON store_products(product_id);
CREATE INDEX ix_store_products_is_available ON store_products(is_available);

-- Carts
CREATE TABLE carts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    session_id VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_carts_customer_id ON carts(customer_id);
CREATE INDEX ix_carts_store_id ON carts(store_id);
CREATE INDEX ix_carts_status ON carts(status);

-- Cart Items
CREATE TABLE cart_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cart_id UUID NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
    store_product_id UUID NOT NULL REFERENCES store_products(id) ON DELETE CASCADE,
    quantity INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_cart_items_cart_id ON cart_items(cart_id);
CREATE INDEX ix_cart_items_store_product_id ON cart_items(store_product_id);

-- Orders
CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number VARCHAR(50) UNIQUE NOT NULL,
    customer_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    store_id UUID NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',  -- pending, paid, cancelled, refunded, partially_refunded, expired
    subtotal DECIMAL(10,2) NOT NULL,
    discount_total DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    tax_total DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    total DECIMAL(10,2) NOT NULL,
    currency VARCHAR(3) NOT NULL DEFAULT 'INR',
    notes TEXT,
    paid_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    cancelled_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_orders_customer_id ON orders(customer_id);
CREATE INDEX ix_orders_store_id ON orders(store_id);
CREATE INDEX ix_orders_status ON orders(status);
CREATE INDEX ix_orders_created_at ON orders(created_at);

-- Order Items (immutable snapshots)
CREATE TABLE order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    store_product_id UUID NOT NULL REFERENCES store_products(id) ON DELETE RESTRICT,
    product_sku VARCHAR(100) NOT NULL,
    product_barcode VARCHAR(100) NOT NULL,
    product_name VARCHAR(200) NOT NULL,
    product_unit VARCHAR(50) NOT NULL,
    product_brand VARCHAR(100),
    product_category VARCHAR(100),
    product_tax_category VARCHAR(20) NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    compare_at_price DECIMAL(10,2),
    quantity INT NOT NULL DEFAULT 1,
    discount_per_item DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    tax_rate DECIMAL(5,4) NOT NULL,
    tax_amount DECIMAL(10,2) NOT NULL,
    line_total DECIMAL(10,2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_order_items_order_id ON order_items(order_id);
CREATE INDEX ix_order_items_product_id ON order_items(product_id);

-- Payments
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
    customer_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    provider VARCHAR(20) NOT NULL DEFAULT 'demo',  -- demo, razorpay, stripe, phonepe
    provider_payment_id VARCHAR(100),
    provider_order_id VARCHAR(100),
    idempotency_key VARCHAR(100) UNIQUE NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    currency VARCHAR(3) NOT NULL DEFAULT 'INR',
    status VARCHAR(20) NOT NULL DEFAULT 'pending',  -- pending, processing, succeeded, failed, cancelled, refunded, partially_refunded, expired
    method VARCHAR(50),  -- card, upi, netbanking, wallet
    description TEXT,
    failure_reason TEXT,
    failure_code VARCHAR(50),
    paid_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    refunded_at TIMESTAMPTZ,
    refunded_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    payment_metadata JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_payments_order_id ON payments(order_id);
CREATE INDEX ix_payments_customer_id ON payments(customer_id);
CREATE INDEX ix_payments_status ON payments(status);
CREATE INDEX ix_payments_provider_payment_id ON payments(provider_payment_id);

-- Payment Events (webhook audit)
CREATE TABLE payment_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
    provider VARCHAR(20) NOT NULL,
    provider_event_id VARCHAR(100) NOT NULL,
    event_type VARCHAR(100) NOT NULL,
    status VARCHAR(50) NOT NULL,
    payload JSONB NOT NULL,
    processed BOOLEAN NOT NULL DEFAULT false,
    processed_at TIMESTAMPTZ,
    processing_error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(provider, provider_event_id)
);

CREATE INDEX ix_payment_events_payment_id ON payment_events(payment_id);
CREATE INDEX ix_payment_events_provider_event_id ON payment_events(provider_event_id);
CREATE INDEX ix_payment_events_processed ON payment_events(processed);

-- Invoices
CREATE TABLE invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL UNIQUE REFERENCES orders(id) ON DELETE RESTRICT,
    invoice_number VARCHAR(50) UNIQUE NOT NULL,
    invoice_data JSONB NOT NULL,
    issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_invoices_order_id ON invoices(order_id);

-- Checkout Passes
CREATE TABLE checkout_passes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL UNIQUE REFERENCES orders(id) ON DELETE RESTRICT,
    token_hash VARCHAR(64) UNIQUE NOT NULL,  -- SHA-256 hex
    status VARCHAR(20) NOT NULL DEFAULT 'active',  -- active, used, expired, revoked
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    revoked_reason VARCHAR(500),
    used_by_staff_id UUID REFERENCES users(id),
    used_by_device_id UUID REFERENCES devices(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_checkout_passes_order_id ON checkout_passes(order_id);
CREATE INDEX ix_checkout_passes_status ON checkout_passes(status);
CREATE INDEX ix_checkout_passes_expires_at ON checkout_passes(expires_at);
CREATE INDEX ix_checkout_passes_token_hash ON checkout_passes(token_hash);

-- Exit Logs
CREATE TABLE exit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    checkout_pass_id UUID REFERENCES checkout_passes(id) ON DELETE RESTRICT,
    order_id UUID REFERENCES orders(id) ON DELETE RESTRICT,
    staff_id UUID REFERENCES users(id),
    device_id UUID REFERENCES devices(id),
    result VARCHAR(30) NOT NULL,  -- authorized, denied_invalid, denied_expired, denied_used, denied_unpaid, denied_cancelled, denied_revoked, denied_store_mismatch, error
    reason TEXT,
    token_provided BOOLEAN NOT NULL DEFAULT false,
    verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    correlation_id VARCHAR(100),
    exit_metadata JSONB
);

CREATE INDEX ix_exit_logs_checkout_pass_id ON exit_logs(checkout_pass_id);
CREATE INDEX ix_exit_logs_order_id ON exit_logs(order_id);
CREATE INDEX ix_exit_logs_staff_id ON exit_logs(staff_id);
CREATE INDEX ix_exit_logs_result ON exit_logs(result);
CREATE INDEX ix_exit_logs_verified_at ON exit_logs(verified_at);

-- Devices (IoT scanners/gates)
CREATE TABLE devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    device_type VARCHAR(30) NOT NULL,  -- scanner, gate
    credential_hash VARCHAR(255) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    last_seen_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_devices_store_id ON devices(store_id);
CREATE INDEX ix_devices_status ON devices(status);

-- Audit Logs
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID,
    store_id UUID REFERENCES stores(id),
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    correlation_id VARCHAR(100),
    metadata JSONB
);

CREATE INDEX ix_audit_logs_actor_id ON audit_logs(actor_id);
CREATE INDEX ix_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX ix_audit_logs_store_id ON audit_logs(store_id);
CREATE INDEX ix_audit_logs_timestamp ON audit_logs(timestamp);
CREATE INDEX ix_audit_logs_correlation_id ON audit_logs(correlation_id);

-- Inventory Movements (optional)
CREATE TABLE inventory_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    quantity_delta INT NOT NULL,
    reason VARCHAR(50) NOT NULL,  -- sale, return, adjustment, reservation, release
    actor_id UUID REFERENCES users(id),
    reference_type VARCHAR(50),  -- order, manual, transfer
    reference_id UUID,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_inventory_movements_store_product ON inventory_movements(store_id, product_id);
CREATE INDEX ix_inventory_movements_timestamp ON inventory_movements(timestamp);
```

---

## 6.3 Key Design Decisions

### 6.3.1 Decimal for Money
All monetary columns use `DECIMAL(10,2)` or `DECIMAL(5,4)` for tax rates. Never use `FLOAT` or `DOUBLE PRECISION`.

### 6.3.2 Immutable Order Snapshots
`order_items` captures complete product state at order time:
- Product identity (SKU, barcode, name, unit, brand, category, tax_category)
- Pricing (unit_price, compare_at_price, discount_per_item)
- Calculated fields (tax_rate, tax_amount, line_total)

Later catalog changes **never** affect historical invoices.

### 6.3.3 Single-Use QR Enforcement
`checkout_passes.token_hash` stores SHA-256 hash, never plaintext.
Atomic claim uses `SELECT FOR UPDATE` in transaction to prevent race conditions.

### 6.3.4 Idempotency
- `payments.idempotency_key` prevents duplicate checkout
- `payment_events.provider_event_id` prevents duplicate webhook processing

### 6.3.5 Store Scoping
All data access filtered by store via:
- `user_roles.store_id` for staff
- `carts.store_id`, `orders.store_id` for customers
- Row-level security policies (future enhancement)

### 6.3.6 Soft Deletes for Audit
Critical tables use status enums instead of hard deletes:
- `orders.status`: cancelled, refunded
- `checkout_passes.status`: revoked, expired
- `products.status`: discontinued

---

## 6.4 Indexing Strategy

| Table | Critical Indexes |
|-------|------------------|
| users | email (unique), status |
| user_roles | (user_id, role_id, store_id) unique |
| products | barcode (unique), sku (unique), status, category |
| store_products | (store_id, product_id) unique, is_available |
| carts | customer_id, store_id, status |
| orders | customer_id, store_id, status, created_at |
| order_items | order_id, product_id |
| payments | order_id, status, provider_payment_id |
| payment_events | (provider, provider_event_id) unique, processed |
| checkout_passes | token_hash (unique), order_id (unique), status, expires_at |
| exit_logs | checkout_pass_id, order_id, result, verified_at |
| audit_logs | actor_id, (entity_type, entity_id), timestamp, correlation_id |

---

*Document Version: 1.0*  
*Last Updated: 2026-10-19*  
*Project: QuickCart — Smart Scan & Go*