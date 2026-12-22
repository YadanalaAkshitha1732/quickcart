# Sequence Diagrams

## QuickCart — Smart Scan & Go Checkout System

---

## 5.1 Checkout, Payment Confirmation, QR Creation

```mermaid
sequenceDiagram
    autonumber
    actor Customer
    participant FE as Frontend (React)
    participant BE as Backend (FastAPI)
    participant DB as Database
    participant PP as Payment Provider (Demo)
    
    %% Checkout
    Customer->>FE: Tap "Checkout"
    FE->>BE: POST /api/v1/orders/checkout\n{store_id, idempotency_key}
    BE->>DB: BEGIN TRANSACTION
    BE->>DB: Validate cart items (price, stock, availability)
    BE->>DB: Create Order (PENDING)
    BE->>DB: Snapshot cart items → OrderItems
    BE->>DB: Calculate totals (subtotal, discount, tax, total)
    BE->>DB: Reserve inventory (if tracked)
    BE->>DB: Create Payment record (PENDING, provider=DEMO)
    BE->>DB: COMMIT
    BE-->>FE: {order, payment_id}
    FE-->>Customer: Show Payment Screen
    
    %% Payment - DEMO Mode
    Customer->>FE: Tap "Simulate Success"
    FE->>BE: POST /api/v1/payments/{payment_id}/initiate
    BE->>DB: Update Payment: PROCESSING
    BE->>DB: Update Payment: SUCCEEDED, paid_at=now
    BE->>DB: Update Order: PAID, paid_at=now
    BE->>DB: Generate Invoice (immutable snapshot)
    BE->>DB: Generate CheckoutPass (token, hash, expiry)
    BE->>DB: COMMIT
    BE-->>FE: {payment_status: "succeeded", invoice, checkout_pass}
    FE-->>Customer: Show Success + QR Code
    
    %% Real Provider Flow (Reference)
    Note over FE,PP: Real Provider Flow (Not implemented in MVP)
    Customer->>FE: Select Real Provider
    FE->>BE: POST /api/v1/payments/{payment_id}/initiate
    BE->>PP: Create Provider Order
    PP-->>BE: Provider Order ID + Checkout URL
    BE-->>FE: Redirect URL
    FE->>Customer: Redirect to Provider
    Customer->>PP: Complete Payment
    PP->>BE: POST /api/v1/payments/webhook/{provider}\n(signed payload)
    BE->>BE: Verify Signature
    BE->>BE: Check Idempotency (provider_event_id)
    BE->>BE: Verify Amount/Currency/Order Match
    BE->>DB: Update Payment: SUCCEEDED
    BE->>DB: Update Order: PAID
    BE->>DB: Generate Invoice + CheckoutPass
    BE-->>PP: 200 OK
```

---

## 5.2 Exit QR Validation

```mermaid
sequenceDiagram
    autonumber
    actor Customer
    actor Staff as Security Staff
    participant Scanner as Scanner UI
    participant BE as Backend (FastAPI)
    participant DB as Database
    
    Customer->>Staff: Shows QR Pass on phone
    Staff->>Scanner: Opens scanner / manual entry
    Scanner->>Scanner: Scan QR or enter token
    Staff->>Scanner: Submit token
    Scanner->>BE: POST /api/v1/exit/verify\n{token: "abc123..."}
    
    BE->>BE: hash = SHA256(token)
    BE->>DB: SELECT * FROM checkout_passes WHERE token_hash = hash
    BE->>DB: Pass not found?
    BE-->>Scanner: {authorized: false, result: "DENIED_INVALID"}
    
    Note over BE,DB: Pass Found - Continue Validation
    
    BE->>DB: Check pass.status == 'active'
    alt Pass not active
        BE-->>Scanner: {authorized: false, result: "DENIED_USED/EXPIRED/REVOKED"}
    else Pass active
        BE->>DB: Check pass.expires_at > NOW()
        alt Expired
            BE-->>Scanner: {authorized: false, result: "DENIED_EXPIRED"}
        else Not expired
            BE->>DB: SELECT order FROM orders WHERE id = pass.order_id
            BE->>DB: Check order.status == 'paid'
            alt Order not paid
                BE-->>Scanner: {authorized: false, result: "DENIED_UNPAID"}
            else Order paid
                BE->>DB: Check order.status NOT IN ('cancelled','refunded')
                alt Cancelled/Refunded
                    BE-->>Scanner: {authorized: false, result: "DENIED_CANCELLED"}
                else Valid order
                    BE->>DB: Check order.store_id == staff.store_id
                    alt Store mismatch
                        BE-->>Scanner: {authorized: false, result: "DENIED_STORE_MISMATCH"}
                    else Store matches
                        Note over BE,DB: ATOMIC CLAIM - Critical Section
                        BE->>DB: BEGIN TRANSACTION (SERIALIZABLE/SELECT FOR UPDATE)
                        BE->>DB: SELECT * FROM checkout_passes WHERE id = pass.id FOR UPDATE
                        BE->>DB: Re-check pass.status == 'active'
                        alt Race condition - already used
                            BE->>DB: ROLLBACK
                            BE-->>Scanner: {authorized: false, result: "DENIED_USED"}
                        else Still active
                            BE->>DB: UPDATE checkout_passes SET status='used', used_at=NOW(), used_by_staff_id=staff.id
                            BE->>DB: INSERT INTO exit_logs (checkout_pass_id, order_id, staff_id, result='authorized', ...)
                            BE->>DB: COMMIT
                            BE->>DB: SELECT minimal bill details (store, total, item_count)
                            BE-->>Scanner: {authorized: true, result: "AUTHORIZED", bill_summary: {...}}
                        end
                    end
                end
            end
        end
    end
    
    Scanner-->>Staff: Show Result (Large ✅/❌)
    Staff-->>Customer: Allow exit / Deny with reason
```

---

## 5.3 Barcode Scanning & Product Lookup

```mermaid
sequenceDiagram
    autonumber
    actor Customer
    participant FE as Frontend (React)
    participant BE as Backend (FastAPI)
    participant DB as Database
    
    Customer->>FE: Tap "Scan Barcode"
    FE->>FE: Request camera permission
    alt Permission granted
        FE->>FE: Start camera stream
        FE->>FE: Detect barcode (QuaggaJS / ZXing)
        FE->>FE: Extract barcode string
    else Permission denied
        FE->>Customer: Show manual entry fallback
        Customer->>FE: Enter barcode manually
    end
    
    FE->>BE: GET /api/v1/stores/{store_id}/products/catalog/barcode/{barcode}
    BE->>DB: SELECT p.*, sp.price, sp.stock_quantity\nFROM products p\nJOIN store_products sp ON p.id = sp.product_id\nWHERE p.barcode = ? AND sp.store_id = ? AND p.status = 'active' AND sp.is_available = true
    
    alt Product found
        BE-->>FE: {product: {...}, price: "100.00", stock: 50, discount: 10}
        FE->>FE: Show Product Modal with details
        FE->>Customer: "Add to Cart" button
        Customer->>FE: Tap "Add to Cart" (qty: 2)
        FE->>BE: POST /api/v1/cart/items\n{store_product_id, quantity: 2}
        BE->>DB: Upsert cart_item
        BE->>DB: Recalculate cart totals
        BE-->>FE: Updated cart with totals
        FE-->>Customer: Cart updated
    else Product not found
        BE-->>FE: 404 Not Found
        FE-->>Customer: "Product not found" + search link
    end
```

---

## 5.4 Cart Operations

```mermaid
sequenceDiagram
    autonumber
    actor Customer
    participant FE as Frontend (React)
    participant BE as Backend (FastAPI)
    participant DB as Database
    
    %% Get Cart
    Customer->>FE: Open Cart Page
    FE->>BE: GET /api/v1/cart
    BE->>DB: SELECT cart + items + store_products + products
    BE->>BE: Recalculate all line totals server-side
    BE-->>FE: {items: [...], summary: {subtotal, discount, tax, total}}
    FE-->>Customer: Render Cart
    
    %% Update Quantity
    Customer->>FE: Tap "+" on item (qty: 1→2)
    FE->>FE: Optimistic UI update
    FE->>BE: PATCH /api/v1/cart/items/{item_id}\n{quantity: 2}
    BE->>DB: SELECT store_product for item
    BE->>BE: Validate quantity (1-99, <= stock)
    BE->>DB: UPDATE cart_item SET quantity = 2
    BE->>BE: Recalculate cart totals
    BE-->>FE: Updated cart
    FE->>FE: Confirm UI (or revert on error)
    
    %% Remove Item
    Customer->>FE: Swipe delete / Tap trash
    FE->>BE: DELETE /api/v1/cart/items/{item_id}
    BE->>DB: DELETE FROM cart_items WHERE id = ?
    BE->>BE: Recalculate cart totals
    BE-->>FE: Updated cart (or empty cart)
    FE-->>Customer: Item removed
```

---

## 5.5 Admin User Management

```mermaid
sequenceDiagram
    autonumber
    actor Admin
    participant FE as Admin Dashboard
    participant BE as Backend (FastAPI)
    participant DB as Database
    
    Admin->>FE: Open User Management
    FE->>BE: GET /api/v1/admin/users?page=1&limit=20
    BE->>DB: SELECT users with roles, store scopes
    BE-->>FE: Paginated user list
    FE-->>Admin: Render User Table
    
    %% Create Staff
    Admin->>FE: Click "Add Staff"
    FE->>Admin: Modal: email, name, role, store
    Admin->>FE: Submit
    FE->>BE: POST /api/v1/admin/users\n{email, name, role: "SECURITY", store_id, temp_password}
    BE->>DB: Check email unique
    BE->>DB: Hash password (bcrypt)
    BE->>DB: INSERT user
    BE->>DB: INSERT user_role (user_id, role_id, store_id)
    BE->>DB: INSERT audit_log (actor=admin, action=CREATE_USER, target=user)
    BE-->>FE: Created user + temp password
    FE-->>Admin: Show credentials (one-time)
    
    %% Assign Role
    Admin->>FE: Edit user → Change role
    FE->>BE: PATCH /api/v1/admin/users/{user_id}\n{roles: ["SECURITY", "STORE_MANAGER"], store_id}
    BE->>DB: UPDATE user_roles (delete old, insert new)
    BE->>DB: INSERT audit_log (actor=admin, action=UPDATE_ROLES, target=user)
    BE-->>FE: Updated user
    FE-->>Admin: Confirmation
```

---

*Document Version: 1.0*  
*Last Updated: 2026-10-19*  
*Project: QuickCart — Smart Scan & Go*