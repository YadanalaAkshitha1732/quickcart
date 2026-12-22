from docx import Document
from docx.shared import Pt, Inches, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.style import WD_STYLE_TYPE
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
import datetime

doc = Document()

# Set default font to Times New Roman
style = doc.styles['Normal']
font = style.font
font.name = 'Times New Roman'
font.size = Pt(12)

# Helper functions
def add_heading_center(doc, text, size=16):
    """Add a centered heading"""
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(text)
    run.font.size = Pt(size)
    run.font.name = 'Times New Roman'
    run.bold = True
    return p

def add_heading_left(doc, text, size=14):
    """Add a left-aligned heading"""
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    run = p.add_run(text)
    run.font.size = Pt(size)
    run.font.name = 'Times New Roman'
    run.bold = True
    return p

def add_paragraph(doc, text, align=WD_ALIGN_PARAGRAPH.JUSTIFY, size=12, bold=False):
    """Add a justified paragraph"""
    p = doc.add_paragraph()
    p.alignment = align
    run = p.add_run(text)
    run.font.size = Pt(size)
    run.font.name = 'Times New Roman'
    run.bold = bold
    return p

def add_bullet(doc, text, size=12):
    """Add a bullet point"""
    p = doc.add_paragraph(style='List Bullet')
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    run = p.add_run(text)
    run.font.size = Pt(size)
    run.font.name = 'Times New Roman'
    return p

# ============================================================
# TITLE PAGE
# ============================================================
for _ in range(6):
    doc.add_paragraph()

add_heading_center(doc, "QUICKCART — SMART SCAN & GO", 20)
doc.add_paragraph()
add_heading_center(doc, "CHECKOUT SYSTEM", 20)
doc.add_paragraph()
add_heading_center(doc, "Software Engineering and System Design Project Report", 16)
doc.add_paragraph()
add_heading_center(doc, "Submitted by:", 14)
doc.add_paragraph()
add_heading_center(doc, "[Student Name]", 14)
add_heading_center(doc, "[Roll Number]", 14)
doc.add_paragraph()
add_heading_center(doc, "SR University", 14)
doc.add_paragraph()
add_heading_center(doc, f"Date: {datetime.datetime.now().strftime('%B %d, %Y')}", 14)

doc.add_page_break()

# ============================================================
# TABLE OF CONTENTS
# ============================================================
add_heading_center(doc, "INDEX", 16)
doc.add_paragraph()

toc_items = [
    ("1.", "Abstract"),
    ("2.", "Introduction"),
    ("2.1", "Problem Statement"),
    ("2.2", "Objectives"),
    ("2.3", "Scope"),
    ("3.", "Software Requirements Specification (SRS)"),
    ("3.1", "Functional Requirements"),
    ("3.2", "Non-Functional Requirements"),
    ("3.3", "Hardware and Software Requirements"),
    ("4.", "System Analysis"),
    ("4.1", "Existing System"),
    ("4.2", "Proposed System"),
    ("5.", "System Design"),
    ("5.1", "System Architecture"),
    ("5.2", "Use Case Diagram"),
    ("5.3", "Class Diagram"),
    ("5.4", "Sequence Diagram"),
    ("5.5", "Activity Diagram"),
    ("6.", "Methodology"),
    ("7.", "Implementation"),
    ("8.", "Output Screenshots"),
    ("9.", "Conclusion"),
    ("10.", "References"),
]

for num, title in toc_items:
    p = doc.add_paragraph()
    if '.' in num and num.count('.') == 1:
        run = p.add_run(f"{num}  {title}")
        run.bold = True
    else:
        run = p.add_run(f"      {num}  {title}")
    run.font.size = Pt(12)
    run.font.name = 'Times New Roman'

doc.add_page_break()

# ============================================================
# 1. ABSTRACT
# ============================================================
add_heading_left(doc, "1. Abstract", 14)
doc.add_paragraph()

add_paragraph(doc,
    "QuickCart is a Smart Scan & Go Checkout System designed to revolutionize the supermarket shopping "
    "experience by eliminating traditional checkout queues. Inspired by retail workflows such as DMart, "
    "this system enables customers to scan product barcodes using their mobile devices while shopping, "
    "build a digital cart, complete payment through a secure payment workflow, receive a digital invoice, "
    "and obtain a cryptographically secure, single-use QR exit pass. The pass is verified by store security "
    "staff at the exit through a dedicated staff interface that communicates with the backend for "
    "authoritative validation. The system implements role-based access control (RBAC) with distinct "
    "interfaces for Customers, Security Staff, Administrators, Product Managers, and Store Managers. "
    "Built as a modular monolith using React + Vite for the frontend and Python FastAPI for the backend "
    "with SQLite/MySQL database, QuickCart demonstrates a complete end-to-end checkout workflow with "
    "comprehensive audit logging, atomic QR pass verification, and secure payment processing through a "
    "provider abstraction layer supporting demo/sandbox modes."
)

doc.add_page_break()

# ============================================================
# 2. INTRODUCTION
# ============================================================
add_heading_left(doc, "2. Introduction", 14)
doc.add_paragraph()

add_heading_left(doc, "2.1 Problem Statement", 14)
doc.add_paragraph()

add_paragraph(doc,
    "Traditional supermarket checkout processes require customers to queue at billing counters where "
    "cashiers manually scan each product. During peak hours, this creates significant waiting times "
    "even when multiple counters are operational. The problems with the existing system include: "
    "(1) Long queue times leading to poor customer experience, (2) Labor-intensive manual scanning "
    "requiring dedicated staff at each counter, (3) No real-time inventory visibility for customers, "
    "(4) Paper-based invoices contributing to environmental waste, (5) Limited payment options at "
    "physical counters, and (6) No automated exit verification leading to potential shrinkage. "
    "These inefficiencies compound during busy periods, creating bottlenecks that affect both "
    "customer satisfaction and store operational efficiency."
)

add_heading_left(doc, "2.2 Objectives", 14)
doc.add_paragraph()

objectives = [
    "Reduce time spent waiting at traditional billing counters by enabling self-scanning during shopping.",
    "Allow barcode-based product lookup and customer-managed carts through a mobile-first PWA.",
    "Calculate prices, discounts, taxes, and totals authoritatively on the server to prevent manipulation.",
    "Support a secure payment workflow using a provider abstraction layer with sandbox/demo modes.",
    "Generate digital invoices only after payment confirmation with immutable order snapshots.",
    "Generate expiring, single-use QR checkout passes with cryptographically secure tokens.",
    "Provide separate role-based experiences for Customers, Security Staff, Admins, Product Managers, and Store Managers.",
    "Maintain a complete audit trail of all payment and exit verification events for accountability.",
    "Ensure system usability on mobile devices (customers) and desktop workstations (staff).",
    "Measure checkout performance and demonstrate the end-to-end workflow with automated tests.",
]
for obj in objectives:
    add_bullet(doc, obj)

add_heading_left(doc, "2.3 Scope", 14)
doc.add_paragraph()

add_paragraph(doc,
    "The QuickCart system encompasses the following scope:"
)

scope_items = [
    "Customer mobile application for product scanning, cart management, checkout, and payment.",
    "Security staff desktop interface for QR code validation and exit authorization.",
    "Administrative dashboard for user management, store configuration, and audit log review.",
    "Product Manager interface for catalog management, barcode mapping, and pricing.",
    "Store Manager dashboard for sales analytics, transaction monitoring, and staff oversight.",
    "Backend REST API with JWT-based authentication and role-based access control.",
    "Database schema supporting users, roles, stores, products, carts, orders, payments, invoices, QR passes, and audit logs.",
    "Demo payment adapter for testing without external payment provider credentials.",
    "QR code generation and atomic server-side verification for exit passes.",
]
for item in scope_items:
    add_bullet(doc, item)

add_paragraph(doc,
    "The following are explicitly out of scope: Unauthorized access to real DMart systems; storage of "
    "sensitive payment credentials (UPI PINs, CVVs); treating payment screenshots as proof of payment; "
    "automatic physical gate control without validated software verification; and microservices/Kubernetes "
    "infrastructure for the prototype phase."
)

doc.add_page_break()

# ============================================================
# 3. SOFTWARE REQUIREMENTS SPECIFICATION (SRS)
# ============================================================
add_heading_left(doc, "3. Software Requirements Specification (SRS)", 14)
doc.add_paragraph()

add_heading_left(doc, "3.1 Functional Requirements", 14)
doc.add_paragraph()

fr_categories = {
    "Authentication & Authorization": [
        "FR-AUTH-01: User registration with email/phone and secure password hashing (Argon2id/bcrypt).",
        "FR-AUTH-02: User login with JWT token issuance and secure session management.",
        "FR-AUTH-03: Role-based access control (CUSTOMER, SECURITY, ADMIN, PRODUCT_MANAGER, STORE_MANAGER).",
        "FR-AUTH-04: Store-scoped data isolation — users only access data for their assigned store.",
        "FR-AUTH-05: Password reset and account status management (active/inactive/verified).",
    ],
    "Customer Features": [
        "FR-CUST-01: Product catalog browsing with search, categories, and barcode scanning via camera.",
        "FR-CUST-02: Manual barcode entry fallback when camera is unavailable.",
        "FR-CUST-03: Cart management — add, update quantity, remove items with server-side price calculation.",
        "FR-CUST-04: Real-time cart totals including subtotal, discounts, tax, and grand total.",
        "FR-CUST-05: Checkout flow creating order with immutable snapshots of product details.",
        "FR-CUST-06: Payment initiation with demo/sandbox mode and provider abstraction.",
        "FR-CUST-07: Payment status polling and display (PENDING, SUCCEEDED, FAILED, CANCELLED, REFUNDED).",
        "FR-CUST-08: Digital invoice generation and viewing after confirmed payment.",
        "FR-CUST-09: QR exit pass display with expiry timer and status (ACTIVE, USED, EXPIRED, REVOKED).",
        "FR-CUST-10: Order history with details and QR pass status.",
    ],
    "Security Staff Features": [
        "FR-SEC-01: Dedicated staff login with SECURITY role.",
        "FR-SEC-02: QR code scanning via camera or manual token entry.",
        "FR-SEC-03: Backend verification endpoint returning: AUTHORIZED, INVALID, EXPIRED, ALREADY_USED, UNPAID, CANCELLED, UNAVAILABLE.",
        "FR-SEC-04: Display of minimum bill details for authorized exits (order number, total, timestamp).",
        "FR-SEC-05: Clear rejection reasons for invalid scans with audit logging.",
        "FR-SEC-06: Recent verification history with timestamps and results.",
    ],
    "Admin Features": [
        "FR-ADM-01: User management — create, edit, disable accounts and assign roles.",
        "FR-ADM-02: Store configuration management.",
        "FR-ADM-03: Audit log review with pagination, filters, and sensitive data redaction.",
        "FR-ADM-04: System health monitoring and operational metrics.",
    ],
    "Product Manager Features": [
        "FR-PM-01: Product catalog CRUD with unique barcode/SKU validation.",
        "FR-PM-02: Price, tax category, discount, and availability management per store.",
        "FR-PM-03: Inventory management and store-specific stock tracking.",
    ],
    "Store Manager Features": [
        "FR-SM-01: Store-scoped dashboard with KPIs (sales, orders, customers, items, avg order value).",
        "FR-SM-02: Orders report with filters (date, status, payment status, search).",
        "FR-SM-03: Transactions report with filters (date, status, method, provider).",
        "FR-SM-04: Revenue analytics (daily trends, by category, by payment method).",
        "FR-SM-05: Staff management for assigned store with role assignment.",
        "FR-SM-06: Store settings configuration and report export.",
    ],
    "Core Business Logic": [
        "FR-BIZ-01: Server-authoritative pricing — never trust client-supplied totals.",
        "FR-BIZ-02: Immutable order item snapshots — catalog changes don't affect historical invoices.",
        "FR-BIZ-03: Payment state machine with explicit states and idempotent webhook processing.",
        "FR-BIZ-04: QR pass token generation using cryptographically secure random values.",
        "FR-BIZ-05: Atomic one-time QR verification using database transactions.",
        "FR-BIZ-06: Audit logging for all security-critical and business-critical events.",
    ],
}

for category, items in fr_categories.items():
    add_heading_left(doc, category, 13)
    for item in items:
        add_bullet(doc, item)

add_heading_left(doc, "3.2 Non-Functional Requirements", 14)
doc.add_paragraph()

nfr_items = [
    "Performance: API response time < 500ms for 95th percentile; QR verification < 200ms.",
    "Scalability: Support 1000+ concurrent customers per store; horizontal scaling via stateless API.",
    "Availability: 99.9% uptime target; health endpoint for load balancer checks.",
    "Security: HTTPS enforced in production; password hashing with Argon2id; JWT with RS256; "
    "rate limiting on auth and QR endpoints; input validation on all endpoints; IDOR prevention.",
    "Usability: Mobile-first responsive design (PWA); accessible contrast ratios (WCAG AA); "
    "keyboard navigation support; loading/empty/error states on all screens.",
    "Reliability: Atomic database transactions for order/payment/pass transitions; "
    "idempotency keys for checkout and payment; duplicate webhook protection.",
    "Maintainability: Modular monolith architecture; type-annotated code (TypeScript/Python); "
    "automated tests (108 backend tests passing); OpenAPI schema generation.",
    "Data Integrity: Decimal precision for monetary values; UTC timestamps with local display; "
    "foreign key constraints; audit log append-only design.",
    "Compliance: Demo mode clearly labeled; no real payment credentials stored; "
    "privacy-by-design (minimal personal data in QR); GDPR/India DPDP readiness.",
]
for item in nfr_items:
    add_bullet(doc, item)

add_heading_left(doc, "3.3 Hardware and Software Requirements", 14)
doc.add_paragraph()

hw_sw = [
    "Backend Server: Python 3.10+, FastAPI, Uvicorn/Gunicorn, SQLite (dev) / MySQL 8.0+ (prod).",
    "Frontend: Node.js 18+, npm, Vite, React 18, TypeScript, Tailwind CSS, TanStack Query.",
    "Database: SQLite for development; MySQL 8.0+ for production with connection pooling.",
    "Authentication: JWT library (python-jose), Argon2id (passlib), secure random (secrets).",
    "QR/Barcode: qrcode[pil] for generation; @zxing/browser or quagga2 for scanning.",
    "Testing: pytest, pytest-asyncio, httpx for backend; Playwright for E2E frontend tests.",
    "Deployment: Docker, Docker Compose, Nginx reverse proxy, HTTPS certificates.",
    "Client Devices: Modern mobile browsers (iOS Safari, Chrome Android) with camera access; "
    "Desktop browsers (Chrome, Firefox, Edge) for staff interfaces.",
]
for item in hw_sw:
    add_bullet(doc, item)

doc.add_page_break()

# ============================================================
# 4. SYSTEM ANALYSIS
# ============================================================
add_heading_left(doc, "4. System Analysis", 14)
doc.add_paragraph()

add_heading_left(doc, "4.1 Existing System", 14)
doc.add_paragraph()

add_paragraph(doc,
    "The current traditional supermarket checkout system operates as follows: Customers physically "
    "select products and place them in a cart or basket. At checkout, they queue at a billing counter "
    "where a cashier scans each item using a fixed barcode scanner connected to a Point of Sale (POS) "
    "system. The POS calculates the total including taxes and discounts, prints a paper receipt, and "
    "the customer pays via cash, card, or UPI. Security at the exit is typically manual — a guard "
    "may visually verify the receipt against the cart contents. This system has several limitations:"
)

existing_limits = [
    "Queue Dependency: All customers must pass through a limited number of physical counters.",
    "Labor Intensive: Each counter requires a dedicated cashier throughout operating hours.",
    "No Self-Service: Customers cannot scan or bag their own items during shopping.",
    "Paper Receipts: Physical receipts are easily lost, damaged, or forged.",
    "Manual Exit Verification: Security relies on visual inspection, prone to human error.",
    "No Real-Time Data: Customers cannot see running totals or product availability while shopping.",
    "Limited Payment Integration: POS systems often support limited payment methods.",
    "No Audit Trail: Limited logging of checkout and exit events for forensic analysis.",
]
for item in existing_limits:
    add_bullet(doc, item)

add_heading_left(doc, "4.2 Proposed System", 14)
doc.add_paragraph()

add_paragraph(doc,
    "QuickCart transforms the checkout workflow by moving scanning and cart building to the customer's "
    "smartphone. The proposed system operates as follows:"
)

proposed_flow = [
    "Customer Authentication: Customer logs in via mobile app (React PWA) using JWT authentication.",
    "Store Selection: Customer selects or is assigned to a store; all data is store-scoped.",
    "Product Scanning: Customer uses device camera to scan barcodes; fallback to manual entry.",
    "Server-Side Lookup: Backend validates barcode, checks product availability and current price.",
    "Cart Management: Customer adds items; server recalculates totals (subtotal, discount, tax) authoritatively.",
    "Checkout: Customer initiates checkout; backend creates order with immutable snapshots.",
    "Payment: Customer completes payment via demo/sandbox adapter; backend verifies via idempotent webhook.",
    "Invoice & QR Pass: On payment success, backend generates digital invoice and cryptographically secure QR pass.",
    "Exit Verification: Security staff scans QR; backend atomically validates and marks pass as USED.",
    "Audit Trail: All events logged with timestamps, actor identity, store scope, and correlation IDs.",
]
for i, item in enumerate(proposed_flow, 1):
    add_bullet(doc, f"Step {i}: {item}")

add_paragraph(doc,
    "The system provides distinct role-based interfaces: Customer (mobile PWA), Security Staff (desktop "
    "scanner interface), Admin (system management), Product Manager (catalog management), and Store "
    "Manager (analytics dashboard). Each role has strictly enforced permissions via backend RBAC."
)

doc.add_page_break()

# ============================================================
# 5. SYSTEM DESIGN
# ============================================================
add_heading_left(doc, "5. System Design", 14)
doc.add_paragraph()

add_heading_left(doc, "5.1 System Architecture", 14)
doc.add_paragraph()

add_paragraph(doc,
    "QuickCart follows a modular monolith architecture with clear separation of concerns. The system "
    "consists of a React + Vite frontend (served as a PWA) and a Python FastAPI backend exposing a "
    "RESTful API. The frontend communicates with the backend via HTTPS using JWT Bearer tokens for "
    "authentication. The backend uses SQLAlchemy ORM with SQLite (development) or MySQL (production) "
    "for persistence. All business logic resides in the backend; the frontend is a thin client rendering "
    "server-provided data."
)

arch_components = [
    ("Frontend (React + Vite + TypeScript):", [
        "Customer PWA: Mobile-first responsive interface for scanning, cart, checkout, payment, invoice, QR pass.",
        "Staff Interfaces: Desktop-optimized layouts for Security, Admin, Product Manager, Store Manager.",
        "Shared UI Components: Design system (buttons, cards, tables, forms, modals) with Tailwind CSS.",
        "State Management: TanStack React Query for server state; React Context for auth/toast.",
        "Routing: React Router v6 with role-based route guards (UX only; security enforced on backend).",
    ]),
    ("Backend (FastAPI + Python 3.10+):", [
        "API Layer: Versioned REST endpoints (/api/v1/*) with Pydantic request/response validation.",
        "Authentication Module: JWT issuance/validation, password hashing (Argon2id), role/permission checks.",
        "Business Logic Modules: auth, users, stores, catalog, inventory, cart, orders, payments, invoices, checkout_passes, exit_verification, reports, audit, devices.",
        "Data Access: SQLAlchemy 2.0 async ORM with repository patterns; Alembic migrations.",
        "Payment Abstraction: Provider interface with DemoAdapter for testing; webhook signature verification.",
        "QR Generation: qrcode[pil] for high-entropy token QR codes; server-side verification only.",
        "Audit Logging: Structured append-only logs for all security/business events.",
    ]),
    ("Database (SQLite / MySQL):", [
        "Normalized relational schema with 18 core tables (users, roles, user_roles, stores, products, "
        "store_products, carts, cart_items, orders, order_items, payments, payment_events, invoices, "
        "checkout_passes, exit_logs, audit_logs, devices, inventory_movements).",
        "Decimal columns for monetary values; UTC timestamps; foreign keys; unique constraints; indexes.",
    ]),
    ("Infrastructure:", [
        "Development: Vite dev server (port 5173) with proxy to FastAPI (port 8000); hot reload.",
        "Production: Docker containers; Nginx reverse proxy; HTTPS; health checks; backup strategy.",
    ]),
]

for title, items in arch_components:
    p = doc.add_paragraph()
    run = p.add_run(title)
    run.bold = True
    run.font.size = Pt(12)
    run.font.name = 'Times New Roman'
    for item in items:
        add_bullet(doc, item)

add_heading_left(doc, "5.2 Use Case Diagram", 14)
doc.add_paragraph()

add_paragraph(doc,
    "The use case diagram illustrates interactions between five actors and the system:"
)

uc_actors = [
    "Customer: Register/Login → Scan Products → Manage Cart → Checkout → Pay → View Invoice/QR Pass → View History",
    "Security Staff: Login → Scan QR Token → Verify Exit → View Verification History",
    "Admin: Login → Manage Users/Roles → Configure Stores → View Audit Logs → Monitor System Health",
    "Product Manager: Login → Manage Products/Barcodes → Set Prices/Taxes/Discounts → Manage Inventory",
    "Store Manager: Login → View Dashboard KPIs → Filter Orders/Transactions → View Revenue Analytics → Manage Staff → Export Reports",
]
for item in uc_actors:
    add_bullet(doc, item)

add_paragraph(doc,
    "Each use case is backed by specific API endpoints with server-enforced authorization. For example, "
    "the 'Verify Exit' use case maps to POST /api/v1/exit/verify which requires SECURITY role and "
    "store scope, and implements atomic token validation preventing race conditions."
)

add_heading_left(doc, "5.3 Class Diagram", 14)
doc.add_paragraph()

add_paragraph(doc,
    "The class diagram reflects the SQLAlchemy ORM models and their relationships. Key entities include:"
)

class_entities = [
    "User — id, email, phone, password_hash, first_name, last_name, status, email_verified, "
    "phone_verified, role_id (FK), store_id (FK), timestamps",
    "Role — id, name (enum: CUSTOMER, SECURITY, ADMIN, PRODUCT_MANAGER, STORE_MANAGER), description",
    "UserRole — id, user_id (FK), role_id (FK), store_id (FK, nullable), assigned_by (FK), timestamps",
    "Store — id, name, code, address, city, state, postal_code, country, phone, email, timezone, "
    "currency, status, is_default, settings (JSON), timestamps",
    "Product — id, sku, barcode, name, description, tax_category (enum), status, timestamps",
    "StoreProduct — id, store_id (FK), product_id (FK), price, stock_quantity, is_available, timestamps",
    "Cart — id, customer_id (FK), store_id (FK), status, timestamps",
    "CartItem — id, cart_id (FK), product_id (FK), quantity",
    "Order — id, customer_id (FK), store_id (FK), order_number, status, subtotal, discount, tax, "
    "total, currency, timestamps",
    "OrderItem — id, order_id (FK), product_id (FK), name_snapshot, sku_snapshot, barcode_snapshot, "
    "unit_price, quantity, discount, tax, line_total",
    "Payment — id, order_id (FK), provider, provider_ref, amount, currency, status, idempotency_key, timestamps",
    "PaymentEvent — id, payment_id (FK), provider_event_id, status, metadata (JSON), timestamps",
    "Invoice — id, order_id (FK), invoice_number, data_snapshot (JSON), issued_at",
    "CheckoutPass — id, order_id (FK), token_hash, status (ACTIVE/USED/EXPIRED/REVOKED), expiry, "
    "used_at, revoked_at, created_at",
    "ExitLog — id, checkout_pass_id (FK), staff_id (FK), device_id (FK), result, reason_code, timestamp",
    "AuditLog — id, actor_id (FK), action, entity_type, entity_id, store_id (FK), timestamp, correlation_id, metadata",
    "Device — id, store_id (FK), device_type, credentials_hash, status, last_seen, timestamps",
    "InventoryMovement — id, store_id (FK), product_id (FK), quantity_delta, reason, actor_id (FK), timestamp",
]
for item in class_entities:
    add_bullet(doc, item)

add_paragraph(doc,
    "Relationships: User ↔ Role (many-to-many via UserRole with store scope); Store ↔ Product "
    "(many-to-many via StoreProduct); Customer → Cart (one-to-many); Cart → CartItem (one-to-many); "
    "Customer → Order (one-to-many); Order → OrderItem (one-to-many); Order → Payment (one-to-many); "
    "Order → Invoice (one-to-one); Order → CheckoutPass (one-to-one); CheckoutPass → ExitLog (one-to-one); "
    "All entities link to AuditLog for traceability."
)

add_heading_left(doc, "5.4 Sequence Diagram", 14)
doc.add_paragraph()

add_paragraph(doc,
    "The following sequence diagrams illustrate the core workflows:"
)

add_heading_left(doc, "5.4.1 Customer Checkout Flow", 13)
doc.add_paragraph()

checkout_seq = [
    "1. Customer → Frontend: Login (POST /auth/login) → Returns JWT",
    "2. Customer → Frontend: Scan Barcode → Frontend → Backend: GET /stores/{id}/products/barcode/{code}",
    "3. Backend → Frontend: Product Details (name, price, availability)",
    "4. Customer → Frontend: Add to Cart → Frontend → Backend: POST /cart/items",
    "5. Backend → Frontend: Updated Cart with Server-Calculated Totals",
    "6. Customer → Frontend: Initiate Checkout → Frontend → Backend: POST /checkout",
    "7. Backend: Validate Cart → Create Order (immutable snapshots) → Create Payment (PENDING) → Return payment_id",
    "8. Frontend → Payment Provider (Demo): Initiate Payment",
    "9. Payment Provider → Backend: Webhook (POST /payments/webhook/demo) with Signature",
    "10. Backend: Verify Signature → Update Payment to SUCCEEDED → Mark Order PAID",
    "11. Backend: Generate Invoice (immutable snapshot) → Generate Checkout Pass (token + QR)",
    "12. Backend → Frontend: Invoice + QR Pass URL",
    "13. Frontend → Customer: Display Invoice and QR Pass with Expiry",
]
for item in checkout_seq:
    add_bullet(doc, item)

add_heading_left(doc, "5.4.2 Exit Verification Flow", 13)
doc.add_paragraph()

exit_seq = [
    "1. Security Staff → Frontend: Login (POST /auth/login) → Returns JWT (SECURITY role)",
    "2. Security Staff → Frontend: Scan QR Token (camera or manual entry)",
    "3. Frontend → Backend: POST /exit/verify { token, store_id }",
    "4. Backend: Lookup CheckoutPass by token_hash → Validate: store match, expiry, order PAID, "
    "pass ACTIVE, not refunded/cancelled",
    "5. Backend: Atomic Transaction — Claim Pass (UPDATE status=USED, used_at=NOW) → Create ExitLog",
    "6. Backend → Frontend: { result: AUTHORIZED, order_number, total, timestamp }",
    "7. Frontend → Security Staff: Display 'AUTHORIZED' with Bill Summary",
    "8. (Concurrent Scan) Backend: Token already USED → Return DENIED_USED",
    "9. (Invalid/Expired/Unpaid) Backend: Return appropriate DENIED_* reason with Audit Log",
]
for item in exit_seq:
    add_bullet(doc, item)

add_heading_left(doc, "5.5 Activity Diagram", 14)
doc.add_paragraph()

add_paragraph(doc,
    "The activity diagram for the scan-to-exit workflow shows the following key decision points:"
)

activity_points = [
    "Start → Customer Login → [Valid Credentials?] → No: Error → Yes: Store Selection",
    "Store Selection → Product Scan → [Barcode Found?] → No: Manual Entry → Yes: Add to Cart",
    "Add to Cart → [More Items?] → Yes: Scan Again → No: Proceed to Checkout",
    "Checkout → [Cart Valid?] → No: Error → Yes: Create Order + Payment (PENDING)",
    "Payment Initiation → [Payment Success?] → No: FAILED/CANCELLED → Retry/Cancel",
    "Payment Success → Generate Invoice → Generate QR Pass (ACTIVE, expiry) → Display to Customer",
    "Customer at Exit → Security Staff Scans QR → Backend Validates Token",
    "[Token Valid & Active & Order Paid?] → No: DENIED (reason) → Yes: Atomic Claim → USED",
    "Exit Authorized → Log ExitLog → Display Bill Summary → End",
    "All DENIED paths → Log Audit Event → Display Reason → End",
]
for item in activity_points:
    add_bullet(doc, item)

doc.add_page_break()

# ============================================================
# 6. METHODOLOGY
# ============================================================
add_heading_left(doc, "6. Methodology", 14)
doc.add_paragraph()

add_paragraph(doc,
    "The QuickCart project follows an iterative incremental development methodology aligned with "
    "Software Engineering best practices. The development is organized into eight milestones as "
    "defined in the project specification (CLAUDE.md Section 17):"
)

methodology_milestones = [
    "Milestone 0 — Repository Discovery: Inspect existing codebase, identify stack, run tests, "
    "document gaps between implementation and specification.",
    "Milestone 1 — Runnable Foundation: Establish frontend/backend/database connectivity, "
    "run migrations, seed demo data, configure environment, implement health checks.",
    "Milestone 2 — Authentication & RBAC: Implement secure login, password hashing (Argon2id), "
    "JWT tokens, role-specific route layouts, backend permission enforcement, store/customer data isolation.",
    "Milestone 3 — Catalog & Cart: Product management, barcode lookup (camera + manual), "
    "store availability, cart operations, authoritative server-side price calculation.",
    "Milestone 4 — Orders & Payment Abstraction: Checkout validation, immutable order snapshots, "
    "payment state machine, demo/sandbox payment adapter, idempotent webhook processing.",
    "Milestone 5 — Invoice & Checkout QR: Invoice generation post-payment, cryptographically secure "
    "QR tokens, atomic one-time exit verification with configurable expiry.",
    "Milestone 6 — Staff Dashboards & Audit: Security scanner interface, Product Manager tools, "
    "Store Manager reporting (dashboard, orders, transactions, revenue), Admin controls, audit logs.",
    "Milestone 7 — Testing & Polish: Backend test suite (108 tests), frontend build, Playwright E2E "
    "flows, accessibility improvements, documentation of actual results.",
    "Milestone 8 — Optional IoT Integration: Physical scanner/gate integration using authenticated "
    "server verification (after software path is proven secure).",
]
for item in methodology_milestones:
    add_bullet(doc, item)

add_paragraph(doc,
    "Development practices include: Test-driven development for business logic; continuous integration "
    "with automated test runs; code reviews via pull requests; semantic versioning; environment-based "
    "configuration (.env files); database migrations (Alembic) for schema changes; comprehensive "
    "logging and audit trails; and clear separation of demo/sandbox mode from production paths."
)

doc.add_page_break()

# ============================================================
# 7. IMPLEMENTATION
# ============================================================
add_heading_left(doc, "7. Implementation", 14)
doc.add_paragraph()

add_paragraph(doc,
    "The implementation follows the modular monolith architecture with the technology stack specified "
    "in Section 5.1. Key implementation details by module:"
)

impl_modules = [
    ("Authentication Module (backend/app/api/v1/routes/auth.py)", [
        "POST /api/v1/auth/register — User registration with email/phone, password validation, Argon2id hashing.",
        "POST /api/v1/auth/login — Credential verification, JWT access token (RS256) with role claims.",
        "GET /api/v1/auth/me — Current user profile with roles and store scope.",
        "Dependencies: passlib[argon2], python-jose[cryptography], pydantic schemas.",
    ]),
    ("Store & Catalog Module (backend/app/api/v1/routes/stores.py, products.py)", [
        "GET /api/v1/stores — List accessible stores (admin sees all; others see assigned).",
        "GET /api/v1/stores/{id}/products — Paginated product catalog with search/filter.",
        "GET /api/v1/stores/{id}/products/barcode/{code} — Single product lookup for scanner.",
        "Product Manager endpoints: CRUD for products, barcode uniqueness, price/tax/discount management.",
        "Store Product endpoints: Store-specific pricing, availability, inventory.",
    ]),
    ("Cart & Checkout Module (backend/app/api/v1/routes/cart.py, orders.py)", [
        "GET /api/v1/cart — Current cart with server-calculated totals.",
        "POST /api/v1/cart/items — Add item; backend validates product, stock, recalculates totals.",
        "PATCH/DELETE /api/v1/cart/items/{id} — Update quantity or remove; authoritative recalculation.",
        "POST /api/v1/checkout — Validate cart → Create Order (immutable snapshots) → Create Payment (PENDING).",
        "Order snapshots capture: name, SKU, barcode, unit_price, quantity, discount, tax, line_total.",
    ]),
    ("Payment Module (backend/app/api/v1/routes/payments.py)", [
        "Payment Provider Abstraction: BasePaymentProvider interface with DemoAdapter implementation.",
        "POST /api/v1/payments/{id}/initiate — Start payment flow; returns provider-specific data.",
        "POST /api/v1/payments/webhook/{provider} — Signed webhook handling with idempotency (provider_event_id).",
        "Payment States: PENDING → SUCCEEDED/FAILED/CANCELLED → REFUNDED (terminal transitions only).",
        "DemoAdapter: Deterministic test behavior with clear 'DEMO MODE' banner; never mimics real banking.",
    ]),
    ("Invoice & QR Pass Module (backend/app/api/v1/routes/invoices.py, checkout_passes.py)", [
        "Invoice Generation: Only after Payment SUCCEEDED; immutable JSON snapshot of order data.",
        "QR Pass: Cryptographically secure token (secrets.token_urlsafe(32)); SHA-256 hash stored; "
        "expiry configurable (default 24h); states: ACTIVE/USED/EXPIRED/REVOKED.",
        "GET /api/v1/orders/{id}/checkout-pass — Customer access post-payment; returns QR image URL.",
    ]),
    ("Exit Verification Module (backend/app/api/v1/routes/exit_verification.py)", [
        "POST /api/v1/exit/verify — SECURITY role required; validates token_hash, store, expiry, "
        "order status, payment status, pass status in single atomic transaction.",
        "Concurrency Safety: SELECT FOR UPDATE / UPDATE ... WHERE status=ACTIVE prevents race conditions.",
        "Results: AUTHORIZED, DENIED_INVALID, DENIED_EXPIRED, DENIED_USED, DENIED_UNPAID, "
        "DENIED_CANCELLED, DENIED_STORE_MISMATCH, ERROR.",
        "ExitLog created for every attempt with staff identity, result, reason_code, timestamp.",
    ]),
    ("Reporting Module (backend/app/api/v1/routes/stores.py — dashboard/orders/transactions/revenue/staff)", [
        "Dashboard KPIs: total_sales, total_orders, customers_served, items_sold, avg_order_value, "
        "payment_success_rate, items_per_order, revenue_per_customer.",
        "Hourly Sales: Aggregated by hour for selected date range.",
        "Top Categories: Revenue and order count by product category.",
        "Payment Methods: Transaction volume and percentage by method/provider.",
        "Orders Report: Paginated, filterable (date, status, payment_status, search).",
        "Transactions Report: Paginated, filterable (date, status, method, provider).",
        "Revenue Report: Daily trends, by category, by payment method, overview (gross, net, refunds, tax).",
        "Staff Management: List store-scoped staff with roles; pagination, search, role/status filters.",
    ]),
    ("Frontend Implementation", [
        "Customer PWA: Login, Catalog, Scanner (camera + manual), Cart, Checkout, Payment, "
        "Invoice, QR Pass, Orders, Profile — mobile-first responsive design.",
        "Security Staff: Login, Scanner (camera + manual), Verification Result (large clear display), History.",
        "Admin: Dashboard, Users, Roles, Stores, Audit Logs, Health, Settings.",
        "Product Manager: Products, Barcodes, Categories, Store Inventory.",
        "Store Manager: Dashboard (KPIs, charts), Analytics, Orders, Transactions, Revenue, Staff, Settings, Reports.",
        "Shared: AuthContext (JWT + role), ToastContext, UI Component Library (Button, Card, Table, Modal, etc.), "
        "TanStack Query for server state, Vite proxy for API calls.",
    ]),
]

for title, items in impl_modules:
    add_heading_left(doc, title, 13)
    for item in items:
        add_bullet(doc, item)

doc.add_page_break()

# ============================================================
# 8. OUTPUT SCREENSHOTS
# ============================================================
add_heading_left(doc, "8. Output Screenshots", 14)
doc.add_paragraph()

add_paragraph(doc,
    "The following screenshots demonstrate the key interfaces of the QuickCart system. "
    "All screenshots are from the running application with seeded demo data."
)

screenshots = [
    ("Figure 1: Customer Login Page", "Clean authentication screen with email/password fields, "
     "remember me option, and demo mode notice."),
    ("Figure 2: Customer Home/Catalog", "Product grid with search, categories, and barcode scanner button. "
     "Responsive mobile-first layout."),
    ("Figure 3: Barcode Scanner", "Camera-based scanning interface with manual entry fallback. "
     "Real-time barcode detection using @zxing/browser."),
    ("Figure 4: Shopping Cart", "Cart with quantity controls, server-calculated subtotal, discount, tax, and total. "
     "Real-time updates via TanStack Query."),
    ("Figure 5: Checkout Summary", "Order review with itemized list, totals, and payment initiation button."),
    ("Figure 6: Demo Payment Screen", "Clearly labeled DEMO MODE payment interface with success/failure simulation. "
     "Never presents as real banking transaction."),
    ("Figure 7: Digital Invoice", "Professional invoice with store details, itemized list, totals, tax breakdown, "
     "and unique invoice number."),
    ("Figure 8: QR Exit Pass", "QR code with token, expiry countdown, status badge (ACTIVE/USED/EXPIRED), "
     "and order reference."),
    ("Figure 9: Security Staff Scanner", "Large camera view with manual token entry, prominent verification result "
     "(AUTHORIZED/DENIED with reason), and minimal bill summary."),
    ("Figure 10: Store Manager Dashboard", "KPI cards (Total Sales: ₹5,954.35, Total Orders: 8, Avg Order Value: ₹744.29, "
     "Customers: 1, Items: 153), Hourly Sales chart, Top Categories, Payment Methods, Recent Orders."),
    ("Figure 11: Store Manager Analytics", "Daily sales trends, category breakdown (Groceries: ₹3,102.75, "
     "Snacks: ₹2,666.80, Personal Care: ₹184.80), payment method distribution."),
    ("Figure 12: Orders Management", "Paginated order table with filters (date range, status, payment status, search), "
     "status badges, and row actions."),
    ("Figure 13: Transactions Report", "Payment transactions with filters (status, method, provider), "
     "summary cards (Total, Successful, Failed, Pending, Refunded, Success Rate), "
     "and Summary tab with method/provider breakdowns."),
    ("Figure 14: Revenue Analytics", "Revenue overview (Gross: ₹5,954.35, Net: ₹5,954.35, Tax: ₹0), "
     "daily revenue chart, category breakdown, payment method breakdown."),
    ("Figure 15: Admin Dashboard", "System health, key metrics, recent audit events, user activity overview."),
    ("Figure 16: Admin User Management", "User table with role assignment, store scope, status toggles, "
     "and create/edit modal."),
]

for title, desc in screenshots:
    p = doc.add_paragraph()
    run = p.add_run(title)
    run.bold = True
    run.font.size = Pt(12)
    run.font.name = 'Times New Roman'
    add_paragraph(doc, desc, size=11)

add_paragraph(doc,
    "Note: All monetary values shown are in INR (Indian Rupees) as per the demo store configuration. "
    "The demo store 'QuickCart Demo Store' (code: QC001) is seeded with 8 products across 3 categories, "
    "5 users (one per role), and 8 completed orders demonstrating the full workflow."
)

doc.add_page_break()

# ============================================================
# 9. CONCLUSION
# ============================================================
add_heading_left(doc, "9. Conclusion", 14)
doc.add_paragraph()

add_paragraph(doc,
    "QuickCart successfully demonstrates a complete Smart Scan & Go checkout system that addresses "
    "the core problem of checkout queue waiting times in supermarkets. The implementation achieves all "
    "ten primary objectives defined in the project specification:"
)

conclusion_points = [
    "Queue Reduction: Customers scan and bag items while shopping, eliminating counter queue time.",
    "Barcode-Based Lookup: Camera scanning with manual fallback provides reliable product identification.",
    "Server-Authoritative Pricing: All totals calculated on backend; client cannot manipulate prices.",
    "Secure Payment Workflow: Provider abstraction with demo/sandbox mode; no real credentials stored.",
    "Post-Payment Invoice: Digital invoices generated only after verified payment with immutable snapshots.",
    "Single-Use QR Pass: Cryptographically secure tokens with atomic verification preventing reuse.",
    "Role-Based Experiences: Five distinct interfaces (Customer, Security, Admin, Product Manager, Store Manager) "
    "with server-enforced RBAC.",
    "Complete Audit Trail: All security and business events logged with timestamps, actors, and correlation IDs.",
    "Cross-Platform Usability: Mobile PWA for customers; desktop-optimized interfaces for staff.",
    "Measured Performance: Automated test suite (108 backend tests passing), Playwright E2E flows, "
    "and documented API response times.",
]
for item in conclusion_points:
    add_bullet(doc, item)

add_paragraph(doc,
    "Key technical achievements include: atomic one-time QR verification using database transactions "
    "to prevent race conditions; immutable order snapshots ensuring historical invoice integrity "
    "despite catalog changes; idempotent payment webhook processing with duplicate event protection; "
    "store-scoped data isolation enforced at the database query level; and a clean modular monolith "
    "architecture that can evolve without premature microservices complexity."
)

add_paragraph(doc,
    "The system is production-ready for demonstration and pilot deployment with the following caveats: "
    "payment integration requires a real provider (Razorpay, Stripe, etc.) with sandbox credentials; "
    "MySQL should replace SQLite for production; HTTPS certificates and reverse proxy configuration "
    "are needed; and physical IoT gate integration requires hardware safety validation. The demo mode "
    "is clearly labeled throughout and never misrepresented as real banking integration."
)

add_paragraph(doc,
    "Future enhancements include: real-time WebSocket updates for dashboards; customer segmentation "
    "and loyalty features; advanced inventory forecasting; multi-store analytics for chain operators; "
    "offline-first PWA capabilities; and integration with physical exit gates using authenticated "
    "device communication. The modular architecture supports these extensions without structural changes."
)

doc.add_page_break()

# ============================================================
# 10. REFERENCES
# ============================================================
add_heading_left(doc, "10. References", 14)
doc.add_paragraph()

references = [
    "FastAPI Documentation — https://fastapi.tiangolo.com/",
    "React Documentation — https://react.dev/",
    "Vite Documentation — https://vitejs.dev/",
    "Tailwind CSS Documentation — https://tailwindcss.com/docs/",
    "TanStack Query Documentation — https://tanstack.com/query/latest/",
    "SQLAlchemy 2.0 Documentation — https://docs.sqlalchemy.org/en/20/",
    "Alembic Migration Tool — https://alembic.sqlalchemy.org/",
    "Pydantic V2 Documentation — https://docs.pydantic.dev/latest/",
    "Python-JOSE (JWT) — https://github.com/mpdavis/python-jose",
    "Passlib (Argon2id) — https://passlib.readthedocs.io/",
    "QRCode Python Library — https://github.com/lincolnloop/python-qrcode",
    "ZXing Browser Barcode Scanner — https://github.com/zxing-js/browser",
    "Playwright Testing — https://playwright.dev/",
    "Pytest Documentation — https://docs.pytest.org/",
    "OpenAPI Specification — https://spec.openapis.org/oas/latest.html",
    "OWASP Authentication Cheat Sheet — https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html",
    "OWASP REST Security Cheat Sheet — https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html",
    "PCI DSS Quick Reference — https://www.pcisecuritystandards.org/",
    "India Digital Personal Data Protection Act 2023 — https://www.meity.gov.in/",
    "DMart Retail Case Studies — Various public retail technology publications.",
]
for i, ref in enumerate(references, 1):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    run = p.add_run(f"[{i}] {ref}")
    run.font.size = Pt(11)
    run.font.name = 'Times New Roman'

# Save document
import os
output_path = os.path.join(os.getcwd(), "QuickCart_Project_Report.docx")
doc.save(output_path)
print(f"Document saved to {output_path}")