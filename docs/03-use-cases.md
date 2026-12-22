# Use-Case Diagram and Descriptions

## QuickCart — Smart Scan & Go Checkout System

---

## 3.1 Use-Case Diagram

```mermaid
useCaseDiagram
    package "QuickCart System" {
        actor Customer
        actor "Security Staff"
        actor "Product Manager"
        actor "Store Manager"
        actor Admin
        
        usecase "Register/Login" as UC1
        usecase "Select Store" as UC2
        usecase "Browse Catalog" as UC3
        usecase "Scan Barcode" as UC4
        usecase "Search Products" as UC5
        usecase "View Product Details" as UC6
        usecase "Manage Cart" as UC7
        usecase "Checkout" as UC8
        usecase "Process Payment" as UC9
        usecase "View Invoice" as UC10
        usecase "View QR Pass" as UC11
        usecase "Order History" as UC12
        usecase "Scan Exit QR" as UC13
        usecase "Verify Exit Pass" as UC14
        usecase "Manage Products" as UC15
        usecase "Manage Pricing/Inventory" as UC16
        usecase "View Store Reports" as UC17
        usecase "Manage Users/Roles" as UC18
        usecase "View Audit Logs" as UC19
        usecase "System Configuration" as UC20
    }
    
    Customer --> UC1
    Customer --> UC2
    Customer --> UC3
    Customer --> UC4
    Customer --> UC5
    Customer --> UC6
    Customer --> UC7
    Customer --> UC8
    Customer --> UC9
    Customer --> UC10
    Customer --> UC11
    Customer --> UC12
    
    "Security Staff" --> UC1
    "Security Staff" --> UC13
    "Security Staff" --> UC14
    
    "Product Manager" --> UC1
    "Product Manager" --> UC15
    "Product Manager" --> UC16
    
    "Store Manager" --> UC1
    "Store Manager" --> UC17
    "Store Manager" --> UC19
    
    Admin --> UC1
    Admin --> UC18
    Admin --> UC19
    Admin --> UC20
```

---

## 3.2 Use-Case Descriptions

### 3.2.1 Customer Use Cases

#### UC-01: Register/Login
**Actor:** Customer  
**Precondition:** User has valid email/phone  
**Main Flow:**
1. User opens app → sees login/register screen
2. User enters email, password, name (register) or email/password (login)
3. System validates credentials
4. System returns JWT access + refresh tokens
5. User redirected to store selection / dashboard

**Alternate Flows:**
- 2a. Invalid credentials → show error "Invalid email or password"
- 2b. Account suspended → show "Account suspended, contact support"
- 2c. Email already registered (register) → show "Email already in use"

**Postcondition:** User authenticated with valid tokens

---

#### UC-02: Select Store
**Actor:** Customer  
**Precondition:** Authenticated customer  
**Main Flow:**
1. System shows available stores (or auto-assigns default)
2. Customer selects store
3. System scopes all subsequent operations to selected store
4. Redirect to catalog/home

**Alternate Flows:**
- 1a. Only one store → auto-select and skip

---

#### UC-03: Browse Catalog
**Actor:** Customer  
**Precondition:** Store selected  
**Main Flow:**
1. System fetches paginated product list for store
2. Display products with name, price, image, discount badge
3. Support infinite scroll / pagination
4. Filter by category, search by name

---

#### UC-04: Scan Barcode
**Actor:** Customer  
**Precondition:** Camera permission granted  
**Main Flow:**
1. Customer taps "Scan" button
2. Camera opens; user points at barcode
3. Library detects barcode; sends to backend
4. Backend looks up product by barcode + store
5. Display product details modal
6. Customer can add to cart

**Alternate Flows:**
- 2a. Camera denied → show manual barcode entry
- 4a. Barcode not found → show "Product not found" with manual search link
- 4b. Product inactive → show "Not available"

---

#### UC-05: Search Products
**Actor:** Customer  
**Precondition:** Store selected  
**Main Flow:**
1. Customer types in search box
2. Debounced API call to backend search
3. Display matching products
4. Empty state if no results

---

#### UC-06: View Product Details
**Actor:** Customer  
**Precondition:** Product selected from catalog or scan  
**Main Flow:**
1. Display modal with: name, brand, category, unit, price, compare-at price, discount %, tax category, stock status, description
2. Quantity selector (+/- buttons)
3. "Add to Cart" button
4. Server validates stock on add

---

#### UC-07: Manage Cart
**Actor:** Customer  
**Precondition:** Items in cart  
**Main Flow:**
1. Display cart items with: product image, name, unit price, quantity, line total
2. Quantity controls (+/-) with server validation
3. Remove item (swipe or button)
4. Show server-calculated summary: subtotal, discount, tax, total
5. Persist across app restarts

**Business Rules:**
- Quantity > 0 and ≤ available stock
- Price always from server (StoreProduct)
- Discounts auto-applied from store product config

---

#### UC-08: Checkout
**Actor:** Customer  
**Precondition:** Cart has items  
**Main Flow:**
1. Customer taps "Checkout"
2. Backend revalidates all cart items (price, stock, availability)
3. Create Order with PENDING status
4. Generate idempotency key
5. Return order + payment initiation data
6. Redirect to payment screen

**Alternate Flows:**
- 2a. Item unavailable → show error, return to cart
- 2b. Price changed → show updated total, confirm
- 2c. Stock insufficient → show max available

---

#### UC-09: Process Payment
**Actor:** Customer  
**Precondition:** Order created (PENDING)  
**Main Flow:**
1. Display payment options (DEMO mode badge visible)
2. Customer selects payment method
3. System initiates payment with provider
4. **DEMO:** Show "Simulate Success / Fail" buttons
5. **Real:** Redirect to provider checkout
6. On provider callback/webhook:
   - Verify signature
   - Check amount, currency, order match
   - Idempotent processing
   - If SUCCEEDED: mark order PAID, generate invoice, create QR pass
   - If FAILED: mark order FAILED, allow retry

**Critical Rules:**
- NEVER trust client-side success
- ALWAYS verify webhook signature
- Payment SUCCEEDED → only then generate invoice + QR

---

#### UC-10: View Invoice
**Actor:** Customer  
**Precondition:** Order PAID  
**Main Flow:**
1. Customer taps "View Invoice" from order history or success screen
2. Display: invoice number, date, store, items (with snapshots), subtotal, discount, tax, total, payment method
3. Download as PDF (future) / print

---

#### UC-11: View QR Pass
**Actor:** Customer  
**Precondition:** Order PAID, invoice generated  
**Main Flow:**
1. Display QR code with token
2. Show expiry timestamp (countdown)
3. Show status: ACTIVE / USED / EXPIRED / REVOKED
4. "Save to wallet" / screenshot option
5. Refresh button (if near expiry and eligible for reissue)

---

#### UC-12: Order History
**Actor:** Customer  
**Precondition:** Authenticated customer  
**Main Flow:**
1. List orders with: order number, date, status, total, item count
2. Filter by status (All, Pending, Paid, Cancelled, Refunded)
3. Tap to view details (items, invoice, QR pass)
4. Pagination for large histories

---

### 3.2.2 Security Staff Use Cases

#### UC-13: Scan Exit QR
**Actor:** Security Staff  
**Precondition:** Authenticated security staff  
**Main Flow:**
1. Staff opens scanner screen
2. Camera scans customer's QR code
3. Or manual token entry (fallback)
4. Submit token to backend `/api/v1/exit/verify`
5. Display large result: ✅ AUTHORIZED or ❌ DENIED with reason

**Alternate Flows:**
- 2a. Camera not available → manual entry mode
- 5a. Network error → show "Verification unavailable — contact supervisor"

---

#### UC-14: Verify Exit Pass (Backend)
**Actor:** System (triggered by Security Staff)  
**Precondition:** Valid token submitted  
**Main Flow:**
1. Backend receives token
2. Hash token → lookup CheckoutPass
3. Verify: pass exists, ACTIVE, not expired, order PAID, not cancelled/refunded, store matches
4. Atomic update: set pass USED, record used_at, used_by_staff_id
5. Create ExitLog with AUTHORIZED
6. Return success + minimal bill details (store, total, item count, timestamp)

**Alternate Flows:**
- 3a. Pass not found → DENIED_INVALID
- 3b. Pass EXPIRED → DENIED_EXPIRED
- 3c. Pass USED → DENIED_USED
- 3d. Order not PAID → DENIED_UNPAID
- 3e. Order CANCELLED/REFUNDED → DENIED_CANCELLED
- 3f. Pass REVOKED → DENIED_REVOKED
- 3g. Store mismatch → DENIED_STORE_MISMATCH
- 4a. DB error → ERROR (fail closed)

---

### 3.2.3 Product Manager Use Cases

#### UC-15: Manage Products
**Actor:** Product Manager  
**Precondition:** Authenticated PM  
**Main Flow:**
1. List products with search, filter, pagination
2. Create new: SKU, barcode (unique), name, brand, category, tax category, unit, description
3. Edit existing: update fields (barcode immutable after create)
4. Activate/Deactivate products
5. Bulk import/export (future)

**Business Rules:**
- Barcode globally unique
- SKU unique
- Tax category from predefined enum

---

#### UC-16: Manage Pricing & Inventory
**Actor:** Product Manager  
**Precondition:** Product exists  
**Main Flow:**
1. For each store: set price, compare-at price, cost price
2. Set stock quantity, min/max levels
3. Set availability dates
4. View stock alerts (low stock)

---

### 3.2.4 Store Manager Use Cases

#### UC-17: View Store Reports
**Actor:** Store Manager  
**Precondition:** Authenticated SM for assigned store  
**Main Flow:**
1. Dashboard shows: today's sales, paid orders, avg checkout time, exit verifications
2. Date range selector
3. Charts: sales trend, payment success rate, exit auth rate
4. Export CSV (if permission granted)
5. Exception list: failed payments, denied exits, suspicious activity

---

### 3.2.5 Admin Use Cases

#### UC-18: Manage Users & Roles
**Actor:** Admin  
**Main Flow:**
1. List all users with roles, status, last login
2. Create staff accounts (security, PM, SM)
3. Assign roles with optional store scope
4. Suspend/activate users
5. Reset passwords / revoke sessions

---

#### UC-19: View Audit Logs
**Actor:** Admin, Store Manager  
**Main Flow:**
1. Paginated, filterable audit log view
2. Filters: date range, actor, action, entity type, store, result
3. Correlation ID linking related events
4. Sensitive data redacted in UI

---

#### UC-20: System Configuration
**Actor:** Admin  
**Main Flow:**
1. Configure: QR expiry, tax rates, payment providers, rate limits
2. Feature flags
3. Store settings (timezone, currency, default store)

---

*Document Version: 1.0*  
*Last Updated: 2026-10-19*  
*Project: QuickCart — Smart Scan & Go*