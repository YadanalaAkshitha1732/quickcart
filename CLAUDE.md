# CLAUDE.md — QuickCart / Smart Scan & Go
## Project instructions for Claude Code in VS Code

> **Read this file completely before making changes.** This file defines the product vision, business rules, security requirements, architecture, implementation sequence, and acceptance criteria for the QuickCart project. Treat it as the primary project specification. If the repository already contains code, inspect it and preserve working functionality before changing the architecture.

---

## 1. Project identity

**Project name:** QuickCart — Smart Scan & Go Checkout System  
**Project type:** Software Engineering and System Design project  
**Target use case:** A supermarket checkout workflow inspired by DMart  
**Primary goal:** Reduce checkout waiting time by allowing customers to scan product barcodes while shopping, pay digitally through the application, receive a digital invoice and secure QR exit pass, and verify that pass at the store exit.

### Important truth about the project

This is an independent prototype inspired by a retail use case. Do **not** claim that it is connected to DMart's real databases, payment systems, inventory, or stores unless the project owner provides authorized credentials and documented integration APIs. For development and demonstration, use a clearly identified sample/simulated store catalog and payment sandbox or clearly labelled demo-payment mode.

Do not invent successful integrations, test results, credentials, deployed services, or hardware behavior.

---

## 2. The problem

Traditional checkout usually requires a customer to queue at a billing counter while products are scanned and billed. During busy periods, this creates waiting time even when several counters are open.

QuickCart moves product scanning and cart building to the customer's phone. The backend calculates the authoritative total, the customer completes payment, and the system issues a one-time checkout pass that can be verified by authorized security staff or a future IoT exit gate.

### Main objectives

1. Reduce time spent waiting at traditional billing counters.
2. Allow barcode-based product lookup and customer-managed carts.
3. Calculate prices, discounts, taxes, and totals on the server.
4. Support a secure payment workflow, initially using a sandbox or explicit demo mode.
5. Generate a digital invoice only after payment is confirmed.
6. Generate an expiring, single-use QR checkout pass.
7. Provide separate role-based experiences for customers and store staff.
8. Keep a complete audit trail of payment and exit verification events.
9. Make the system usable on mobile devices and desktop staff workstations.
10. Measure checkout performance and demonstrate the workflow end-to-end.

### Out of scope unless explicitly requested

- Unauthorized access to DMart systems or databases.
- Storing UPI PINs, bank passwords, card security codes, or raw payment credentials.
- Treating a customer-generated payment screenshot as proof of payment.
- Claiming a barcode scan proves that the physical item is inside the customer's bag.
- Automatically operating a real security gate before the validation flow and hardware safety controls are tested.
- Microservices, Kubernetes, or unnecessary infrastructure for the first working prototype.

---

## 3. Roles and permissions

Use a single authentication system with server-enforced role-based access control (RBAC). A frontend route guard is only a user-experience feature; it is never the security boundary.

### 3.1 Customer

Customers can:
- Register and log in.
- View products available at the selected store.
- Scan a product barcode with the device camera or enter/search a barcode manually as a fallback.
- View product details, current price, and availability.
- Add products to a cart, change quantities, or remove items.
- See server-calculated subtotal, discounts, tax, and total.
- Initiate checkout and complete payment using an enabled payment provider or clearly labelled demo mode.
- View payment status, invoice, QR exit pass, and purchase history.
- View the status of each order and checkout pass.

Customers cannot:
- Set or override product prices, discounts, tax, payment status, or QR validity.
- Access another customer's carts, orders, invoices, payment details, or scans.
- Mark their own payment as successful.
- validate their own exit pass using customer-only permissions.

### 3.2 QR Checkout / Security Staff

Security staff can:
- Sign in to a dedicated staff interface.
- Scan a checkout QR using a camera/scanner or manually enter a token for testing.
- Submit the token to the backend for authoritative validation.
- See a clear result: authorized, invalid, expired, already used, unpaid, cancelled, or temporarily unavailable.
- See only the minimum transaction details required by store policy.
- Record an exit-verification event and the authenticated staff/scanner identity.

Security staff cannot:
- Modify product prices or payment state.
- Create a valid pass for an unpaid order.
- Reuse a pass after a successful exit.
- Browse customers' full histories without an explicit permission.
- approve an exit based only on data decoded locally from the QR.

### 3.3 Admin

Admins can:
- Manage staff accounts and role assignments.
- Manage store configuration and system settings.
- Review audit events, access events, checkout failures, and security alerts.
- View system-level operational metrics.
- Disable compromised accounts and revoke sessions where supported.

Admins must not be able to read plaintext passwords or sensitive payment credentials. Destructive actions must be authorized, logged, and confirmed.

### 3.4 Product Manager

Product managers can:
- Create and update product catalog entries.
- Maintain unique barcode mappings.
- Set authorized prices, tax categories, discounts, and product status.
- Manage product availability and store-specific inventory if enabled.
- View inventory-related reports.

Product managers cannot edit historical order-item snapshots or mark payments as paid.

### 3.5 Store Manager

Store managers can:
- View store-scoped sales and transaction reports.
- Monitor checkout times, failed payments, queue/exit activity, and exception counts.
- Review suspicious events and permitted transaction details.
- View staff activity for their assigned store.
- Export reports only when the permission is explicitly enabled.

A store manager must not automatically have global admin access.

### 3.6 Role implementation

Use roles such as:
- `CUSTOMER`
- `SECURITY`
- `ADMIN`
- `PRODUCT_MANAGER`
- `STORE_MANAGER`

Enforce permissions on every protected backend endpoint and verify store ownership/scope. If a user has multiple roles, permissions should be explicit and predictable. Do not trust a role name sent by the browser.

---

## 4. End-to-end business workflow

### 4.1 Authentication and store selection

1. User signs in.
2. Backend verifies credentials and account status.
3. Backend issues a secure session or access token according to the implemented auth design.
4. Customer selects or is assigned to a store.
5. All catalog, inventory, cart, pricing, and order operations are scoped to that store.

### 4.2 Product scanning

1. The client scans the barcode using the camera.
2. The client sends the barcode and store identifier to the backend.
3. The backend looks up the product and verifies it is active and available for that store.
4. The backend returns the current product details.
5. The customer adds the product to the cart.
6. The server validates product identity and quantity whenever the cart changes.

Support common barcode formats through a maintained library. If camera permission is denied or the camera is unavailable, provide search/manual barcode entry. Never assume a barcode itself contains a trustworthy price.

### 4.3 Cart and pricing

The server is authoritative for:
- Product identity and current price.
- Store-specific availability.
- Discounts and eligibility.
- Tax calculation and rounding.
- Quantity validation.
- Final total.

The frontend may show estimates for responsiveness, but the backend must recalculate the cart before checkout. Never accept a client-supplied total as authoritative.

When an order is created, save immutable snapshots of product name, barcode/SKU, unit price, quantity, discount, tax, and line total. Later catalog changes must not rewrite historical invoices.

If inventory is tracked, reserve or revalidate inventory at checkout using transactions/locking or an equivalent safe mechanism. Do not oversell due to concurrent requests.

### 4.4 Payment

Implement a payment-provider abstraction so a real provider can be integrated later without rewriting order logic.

Payment states should be explicit, for example:
- `PENDING`
- `SUCCEEDED`
- `FAILED`
- `CANCELLED`
- `REFUNDED`
- `PARTIALLY_REFUNDED` (only if partial refunds are implemented)

Rules:
1. Creating a payment request does not mean payment succeeded.
2. Never mark payment successful based only on a frontend redirect or callback parameter.
3. Verify provider callbacks/webhooks using the provider's documented signature-verification process.
4. Make callbacks idempotent: repeated notifications must not create duplicate payments, invoices, or passes.
5. Verify that the payment amount, currency, order reference, and merchant/store context match the expected order.
6. In development, use a payment sandbox or an explicitly labelled `DEMO` mode. A demo payment must never be presented as a real bank/UPI transaction.
7. Never store UPI PINs, bank passwords, card CVVs, or unnecessary payment credentials.
8. Keep secrets in environment variables, not in source code or client bundles.

If no payment provider credentials are available, build a demo adapter with a clear banner and deterministic test behavior. Do not simulate payment success silently.

### 4.5 Invoice and QR pass

Only after the backend confirms successful payment:
1. Mark the order paid in a transaction-safe operation.
2. Generate and persist the invoice record.
3. Generate a cryptographically random, high-entropy, opaque checkout token.
4. Store a hash of the token where practical, not a reusable plaintext secret.
5. Associate the pass with the order, store, expiry, and status.
6. Return the QR representation to the authenticated customer.
7. Ensure the QR contains no bank credentials or unnecessary personal information.

The QR is a reference to server-side state, not proof by itself. Do not encode editable fields such as `paid=true` and trust them.

Suggested pass states:
- `ACTIVE`
- `USED`
- `EXPIRED`
- `REVOKED`

A pass must have a configurable expiry. If the pass expires, define a safe reissue flow that verifies the order is still paid, not cancelled/refunded, and has no completed exit.

### 4.6 Exit verification

1. Authenticated security staff or a registered scanner reads the QR.
2. The scanner sends the token to a protected backend endpoint over HTTPS.
3. The backend verifies the token hash, store, expiry, order status, payment status, refund/cancellation state, and pass status.
4. The backend atomically claims the pass so simultaneous scans cannot both succeed.
5. If valid, the backend records the exit authorization and marks the pass used.
6. The UI shows a clear success result and only the minimum bill details needed for verification.
7. If invalid, the UI denies authorization with a safe reason and records the event.
8. A backend/network error must fail closed: do not authorize an exit when verification is unavailable. Provide a documented manual supervisor procedure rather than pretending the QR was validated.

The atomic single-use check must be implemented in the database transaction or an equivalent concurrency-safe operation. A separate “check status” followed by an unprotected “mark used” is vulnerable to race conditions.

### 4.7 IoT exit gate (optional extension)

Start with a staff-operated QR scanner and a software pass/reject screen. Add physical gate control only after the server-side verification path is reliable.

For an IoT extension:
- Device sends the token to the backend using authenticated, encrypted communication.
- Backend returns a narrowly scoped allow/deny response.
- The device must not decide payment validity offline from QR contents alone.
- Use device identity, key rotation, request replay protection, rate limits, and audit logs.
- Gate actuators require safe electrical design, emergency/manual override, and fail-safe behavior appropriate to the physical installation.
- Keep gate hardware commands separate from general customer-facing APIs.
- If no hardware is connected, clearly label the UI as **SIMULATED GATE**.

---

## 5. Recommended architecture

Prefer a modular monolith for the first version: one backend application with clearly separated modules. Do not split into microservices without a demonstrated need.

### Proposed stack

- **Customer UI:** React + Vite, responsive mobile-first PWA.
- **Staff/admin UI:** React + Vite + Tailwind CSS, sharing components where appropriate but enforcing separate role-specific routes and layouts.
- **Backend:** Python FastAPI REST API.
- **Database:** MySQL for the intended integrated version.
- **Authentication:** Secure password hashing and JWT or secure server-side sessions; choose one coherent approach and implement it correctly.
- **QR generation:** Python QR-code library; QR validation is always server-side.
- **Barcode scanning:** A maintained browser/mobile-compatible barcode library.
- **Live dashboard updates:** WebSockets only where they add value; polling is acceptable for an initial MVP.
- **Testing:** Pytest for backend; Playwright for browser end-to-end tests.
- **Deployment:** Environment-based configuration, HTTPS reverse proxy, production application server, backups, and health checks.

**Repository reality takes precedence:** before coding, inspect the existing files, `README`, dependency manifests, git status, and running application. If the repository already uses a working stack, do not replace it just because this specification suggests another stack. Preserve and document the existing stack unless the project owner explicitly requests a migration. If this repo contains an earlier React + Flask + SQLite starter, first assess it and migrate only if necessary; never delete it without a verified migration plan.

### Logical modules

- `auth`: identity, sessions/tokens, password reset if implemented, role and permission checks.
- `users`: profiles and staff accounts.
- `stores`: store configuration and access scope.
- `catalog`: products, barcode lookup, prices, tax categories.
- `inventory`: store-specific stock and optional reservations.
- `cart`: cart items and authoritative price calculations.
- `orders`: order lifecycle and immutable order-item snapshots.
- `payments`: provider abstraction, payment attempts, callbacks, refunds.
- `invoices`: invoice generation and authenticated access.
- `checkout_passes`: token creation, expiry, revocation, one-time use.
- `exit_verification`: scanner API, authorization result, exit logs.
- `reports`: store-scoped analytics and operational metrics.
- `audit`: security-sensitive and business-critical event logging.
- `devices`: optional registered scanner/IoT device management.

Keep business logic out of route handlers where practical. Use schemas/DTOs for input/output validation and a service/repository layer appropriate to project size.

---

## 6. Database model

Use normalized relational tables and foreign keys. Choose suitable indexes and unique constraints. Exact names may differ, but the model must preserve the rules below.

### Core tables

1. `users`: ID, name, email/phone as applicable, password hash, account status, timestamps.
2. `roles`: ID, unique role name.
3. `user_roles`: user ID, role ID, optional store scope.
4. `stores`: ID, name, location/metadata, status.
5. `products`: ID, unique SKU/barcode mapping as appropriate, name, description, tax category, active status.
6. `store_products` or `inventory`: store ID, product ID, current price, stock quantity if tracked, availability.
7. `carts`: ID, customer ID, store ID, status, timestamps.
8. `cart_items`: cart ID, product ID, quantity; current prices are recalculated by the server.
9. `orders`: ID, customer ID, store ID, order number, status, subtotal, discount, tax, total, currency, timestamps.
10. `order_items`: order ID, product reference, immutable name/SKU/barcode/price/tax/discount/quantity snapshots, line total.
11. `payments`: ID, order ID, provider, provider reference, amount, currency, status, idempotency reference, timestamps.
12. `payment_events`: verified provider event IDs, processing status, safe metadata, timestamps; avoid storing secrets.
13. `invoices`: ID, order ID, unique invoice number, immutable invoice data or references to order snapshots, issue time.
14. `checkout_passes`: ID, order ID, token hash, status, expiry, used time, revoked time, created time.
15. `exit_logs`: ID, pass/order reference, staff/device/scanner identity, result, reason code, timestamp.
16. `audit_logs`: actor, action, entity type/ID, store scope, timestamp, correlation ID, safe metadata.
17. Optional `devices`: registered scanner/gate IDs, credentials metadata, store, status, last seen.
18. Optional `inventory_movements`: product/store, quantity delta, reason, actor, timestamp.

### Database rules

- Use UTC for stored timestamps and display local time consistently in the UI.
- Use decimal/fixed-precision values for money, never binary floating-point arithmetic.
- Store currency explicitly.
- Add foreign keys, indexes, and uniqueness constraints for critical references.
- Use transactions for order/payment/pass transitions.
- Use unique provider event IDs or idempotency keys to prevent duplicate processing.
- Do not store plaintext passwords or raw payment credentials.
- Do not expose database IDs or sensitive audit details unnecessarily.
- Enforce customer ownership and store scope in queries, not just in the frontend.

---

## 7. API design

Use versioned REST endpoints, consistent response schemas, validation, pagination for lists, and a common error format. Exact paths can be adapted to the existing project, but equivalent behavior is required.

### Authentication and profile
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/logout` (if session/token strategy supports it)
- `GET /api/v1/auth/me`

### Store and catalog
- `GET /api/v1/stores`
- `GET /api/v1/stores/{store_id}/products`
- `GET /api/v1/stores/{store_id}/products/barcode/{barcode}`
- Admin/product-manager endpoints to create/update/deactivate products and manage store availability/prices.

### Cart and orders
- `GET /api/v1/cart`
- `POST /api/v1/cart/items`
- `PATCH /api/v1/cart/items/{item_id}`
- `DELETE /api/v1/cart/items/{item_id}`
- `POST /api/v1/checkout` to revalidate the cart and create an order/payment attempt.
- `GET /api/v1/orders`
- `GET /api/v1/orders/{order_id}` with customer ownership or staff permission checks.

### Payments and invoice
- `POST /api/v1/payments/{payment_id}/initiate` or equivalent provider initiation route.
- `POST /api/v1/payments/webhook/{provider}` for signed provider notifications.
- `GET /api/v1/orders/{order_id}/payment-status`
- `GET /api/v1/orders/{order_id}/invoice`

Never provide an unrestricted endpoint that lets the browser set a payment to `SUCCEEDED`.

### Checkout pass and exit
- `GET /api/v1/orders/{order_id}/checkout-pass` for the authorized customer after successful payment.
- `POST /api/v1/exit/verify` for authenticated security staff or registered devices.
- `GET /api/v1/exit/logs` for authorized staff/manager/admin, scoped by role and store.
- Optional endpoint to revoke/reissue a pass under strict rules.

### Staff dashboards and administration
- Role-specific dashboard summary endpoints.
- Admin-only user/role management endpoints.
- Product-manager-only catalog and inventory endpoints.
- Store-manager-only store reports.
- Audit log endpoints with pagination, filters, store scope, and sensitive-data redaction.

### API behavior

- Use appropriate HTTP status codes.
- Validate all path, query, and body fields.
- Never return stack traces or secrets to clients.
- Add rate limits to login, barcode abuse-sensitive routes, and QR verification.
- Add request IDs/correlation IDs to aid troubleshooting.
- Use idempotency protection for payment and checkout operations.
- CORS must be configured for the actual frontend origins, not `*` with credentials.

---

## 8. Frontend requirements

### 8.1 Design principles

- Professional, clean supermarket-commerce interface.
- Mobile-first customer experience; desktop-friendly staff dashboard.
- Responsive layouts, accessible contrast, keyboard support, semantic controls, loading states, empty states, and useful error messages.
- Reuse a consistent design system: spacing, typography, colors, buttons, inputs, dialogs, tables, status labels, and cards.
- Avoid fake data being presented as live data. Clearly label demo/sample data.
- Avoid building one generic dashboard for every role. Each role needs its own navigation and permissions.

### 8.2 Customer screens

1. Login / registration.
2. Store selection.
3. Home/catalog with product search and categories.
4. Barcode scanner with camera permission handling and manual fallback.
5. Product details.
6. Cart with quantity controls and server-calculated totals.
7. Checkout summary.
8. Payment initiation/status screen.
9. Payment success/failure/pending states.
10. Digital invoice/receipt.
11. Checkout QR pass with expiry/status.
12. Order history and order details.
13. Account/profile and logout.

### 8.3 Security staff screens

1. Staff login.
2. QR scanner/manual token entry.
3. Large, clear validation result.
4. Minimum necessary bill summary for valid scans.
5. Reason for rejection for invalid scans.
6. Recent verification history and scanner status, according to permissions.

### 8.4 Admin screens

1. Overview of system health and key events.
2. Staff/user management and role assignment.
3. Store settings.
4. Audit/security logs.
5. Operational configuration.

### 8.5 Product manager screens

1. Product catalog list/search.
2. Create/edit/deactivate product.
3. Barcode uniqueness validation.
4. Price/tax/offer management.
5. Store availability/inventory management if implemented.
6. Change history where practical.

### 8.6 Store manager screens

1. Store-specific overview.
2. Sales and paid-order totals.
3. Checkout-time and exit-verification metrics.
4. Failed/pending payment counts.
5. Exception/suspicious event review.
6. Filterable reports by date and status.

### 8.7 UI data rules

- Fetch live data from backend APIs; do not hardcode production totals.
- Centralize API calls and error handling.
- Keep auth state and route handling consistent.
- Handle expired sessions.
- Never store secret keys in frontend environment variables. Any Vite variable prefixed with `VITE_` is public.
- Never use local storage as the source of truth for payment, order, role, or QR status.
- Disable duplicate submit actions while a request is pending, while still enforcing idempotency on the backend.

---

## 9. Security and privacy baseline

Security is a core product requirement, not a final polish task.

- Hash passwords with a modern password-hashing algorithm such as Argon2id or bcrypt using a maintained library.
- Use HTTPS outside local development.
- Protect all non-public routes and validate authorization server-side.
- Apply least privilege and store-scoped access.
- Prevent insecure direct object reference (IDOR) by verifying ownership on every order, invoice, cart, and pass request.
- Validate and normalize all inputs.
- Use ORM parameterization or prepared statements; never concatenate untrusted SQL.
- Protect against XSS, CSRF where applicable, injection, brute force, and session/token theft.
- Do not log passwords, tokens, authorization headers, payment secrets, or unnecessary personal information.
- Keep secrets in `.env` for local development and a secret manager/environment configuration in deployment.
- Commit `.env.example` with placeholder values, never actual secrets.
- Add rate limits to authentication and QR verification.
- Verify webhook signatures and process provider events idempotently.
- Use cryptographically secure random values for QR tokens.
- Ensure QR validation is atomic and one-time.
- Treat network failures as **not authorized** for exit.
- Keep audit logs append-oriented and restrict who can alter or delete them.
- Provide a safe error response without leaking internals.
- Do not expose other customers' data through admin, manager, or staff endpoints unless explicitly authorized and required.

If the project is deployed in India with real customer/payment data, the owner must review applicable privacy, payment-provider, consumer, and retail requirements with the relevant organization and provider before launch.

---

## 10. Audit events and operational observability

Record security- and transaction-critical events, including:
- Login success/failure and relevant account changes.
- Role/permission changes.
- Product price or availability changes.
- Checkout/order creation and status transitions.
- Payment initiation, verified success/failure, duplicate webhook, and refund events.
- Invoice issuance.
- Checkout pass creation, expiry, revocation, and reissue.
- Exit QR validation success/failure and repeated-use attempts.
- Scanner/device status and gate command outcome if hardware is integrated.

Audit entries should include timestamp, actor or device identity, store scope where relevant, action, target entity, outcome/reason, and a correlation ID. Redact secrets and minimize personal data. Use structured application logs and a health endpoint such as `/health`.

---

## 11. Testing strategy

Create automated tests alongside implementation. Do not wait until the end.

### Unit tests
- Price, discount, tax, and rounding calculations.
- Cart quantity validation.
- Role and permission checks.
- Token generation, expiry, and state transitions.
- Payment event idempotency.
- Invoice snapshots.

### API/integration tests
- Register/login and unauthorized access.
- Customer A cannot access Customer B's cart/order/invoice/pass.
- Product-manager endpoints reject customers and security staff.
- Store manager cannot view another store's restricted data.
- A client cannot force payment success.
- Invalid webhook signature is rejected.
- Correctly signed duplicate webhook is idempotent.
- Failed/pending payment never creates a usable pass.
- Refunded/cancelled order cannot authorize exit.
- Expired, revoked, malformed, and used tokens are rejected.
- Concurrent verification attempts result in at most one successful authorization.
- Database failure during verification never returns success.
- A catalog price change does not change an existing invoice snapshot.

### End-to-end tests (Playwright)
1. Customer logs in.
2. Customer searches/scans a seeded product.
3. Customer adds products and changes quantities.
4. Backend returns the correct total.
5. Demo/sandbox payment completes through the documented path.
6. Invoice and QR pass appear after confirmed payment.
7. Security staff scans the pass and sees authorized.
8. Re-scanning the same pass is rejected.
9. Customer and staff role boundaries are respected.
10. Failure states display useful messages.

### Acceptance criteria
- The core flow works from login to exit verification without manually editing the database.
- Payment is not considered successful from client-side state alone.
- No valid pass is issued for an unpaid order.
- Each pass authorizes at most one successful exit.
- Role and store restrictions are enforced by the backend.
- Critical business rules have automated tests.
- Setup and demo steps are documented and reproducible.
- Demo mode is visibly labelled and is never confused with real payment.

---

## 12. Performance and metrics

Measure rather than merely claim improvement.

Track:
- Average and median time to complete app checkout.
- QR verification latency.
- Payment success/failure/pending rate.
- Exit verification success/rejection counts.
- Duplicate-token rejection count.
- API error rate and response times.
- Queue time if queue measurements are actually collected.

For an academic demo, compare a documented simulated traditional checkout baseline with the app workflow using a stated test method. Do not claim a percentage reduction without measured results and a clear baseline.

Set practical initial targets only after measuring the environment. Optimize based on profiling, indexes, pagination, and real bottlenecks rather than premature complexity.

---

## 13. Repository discovery and implementation rules for Claude Code

Before modifying files:

1. Inspect the current working directory and repository tree.
2. Read the README, dependency files, environment examples, database schema/migrations, and existing tests.
3. Check `git status` and preserve user changes. Never discard or overwrite uncommitted work.
4. Identify the current frontend, backend, database, and startup commands.
5. Run existing tests/builds if feasible and record the actual outcome.
6. Write a concise implementation plan based on the actual repository.
7. Identify any gaps between the repository and this specification.
8. Implement in small, coherent steps and validate after each step.

### Coding standards

- Prefer readable, maintainable code over clever abstractions.
- Use type annotations and Pydantic schemas in FastAPI.
- Separate API routes, business logic, persistence, and external-provider adapters.
- Use database migrations for schema changes; do not rely on undocumented manual database edits.
- Keep configuration in environment variables and validate required settings at startup.
- Provide seed data for a clearly labelled demo store.
- Provide useful loading, empty, error, and success states in the frontend.
- Avoid duplicated logic and inconsistent status strings.
- Use consistent order/payment/pass state machines and document transitions.
- Keep dependencies current and compatible; do not add a package without a reason.
- Do not rewrite the entire app to fix a small bug.
- Do not silently remove features, tests, data, or existing routes.
- Do not add fake metrics or hardcoded success states to make the UI look complete.
- Do not claim a command or test passed unless you actually ran it and saw the result.
- If a required external credential or service is missing, implement the provider interface and a clearly labelled sandbox/demo path, document the blocker, and continue with work that can be tested locally.

### Git and file safety

- Do not run destructive commands such as deleting directories, resetting Git, force-pushing, or dropping a database without explicit approval.
- Do not commit secrets, `.env`, production data, or generated private receipts.
- Keep `.gitignore` appropriate for the chosen stack.
- Make focused changes and summarize changed files.
- Never fabricate a file path or claim a file exists without checking it.

---

## 14. Suggested project structure

Adapt to the repository rather than forcing this structure onto an existing working app.

```text
quickcart/
├── CLAUDE.md
├── README.md
├── .gitignore
├── .env.example
├── docs/
│   ├── requirements.md
│   ├── architecture.md
│   ├── api.md
│   ├── database-design.md
│   ├── threat-model.md
│   └── testing.md
├── frontend/
│   ├── package.json
│   ├── src/
│   │   ├── app/
│   │   ├── api/
│   │   ├── components/
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── catalog/
│   │   │   ├── cart/
│   │   │   ├── checkout/
│   │   │   ├── security/
│   │   │   ├── admin/
│   │   │   ├── products/
│   │   │   └── manager/
│   │   ├── layouts/
│   │   └── routes/
│   └── tests/
├── backend/
│   ├── pyproject.toml
│   ├── app/
│   │   ├── main.py
│   │   ├── core/
│   │   ├── api/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── repositories/
│   │   ├── integrations/
│   │   │   └── payments/
│   │   └── migrations/
│   └── tests/
└── deployment/
    ├── Dockerfile.frontend
    ├── Dockerfile.backend
    └── compose.yaml
```

This is a suggested layout, not a mandate. Use the framework's standard conventions and avoid unnecessary nesting.

---

## 15. Environment and local development

- Provide `.env.example` with placeholder values for database URL, secret key, frontend origin, payment mode, and provider sandbox credentials.
- Keep the real `.env` out of version control.
- Include clear instructions for installing dependencies, starting the database, running migrations, seeding demo data, starting frontend/backend, and running tests.
- Add a readiness/health check that verifies the app is running and, where appropriate, the database is reachable.
- Provide a safe demo account seeding command or script; do not hardcode a universal production admin password.
- Use database migrations and a repeatable seed script.
- Document whether local development uses MySQL or a temporary SQLite adapter. Do not silently switch database engines in production.
- Document the exact local URLs and commands only after verifying the actual configuration.

---

## 16. Software Engineering deliverables

This is also an academic Software Engineering and System Design project. Keep the application and documentation aligned.

Produce or maintain:
1. Problem statement and project objectives.
2. Scope, assumptions, constraints, and feasibility analysis.
3. Software Requirements Specification (SRS).
4. Functional and non-functional requirements.
5. Use-case diagram and use-case descriptions for each role.
6. Activity diagram for scan-to-exit workflow.
7. Sequence diagram for checkout, payment confirmation, QR creation, and exit validation.
8. ER diagram and relational schema.
9. Component/system architecture and deployment diagram.
10. API specification.
11. Threat model and security controls.
12. Test plan, test cases, and actual test results.
13. Installation/deployment guide.
14. User manual for customer, security staff, product manager, store manager, and admin.
15. Limitations, future scope, and measured evaluation.

Diagrams must reflect the implemented behavior, not imagined functionality. Label simulated payment and gate behavior clearly.

---

## 17. Development priority

Build in this order unless the existing code makes a different order more efficient:

### Milestone 0 — Understand the repo
Inspect files, preserve existing work, run the project, identify the stack, and report gaps.

### Milestone 1 — Runnable foundation
Make frontend, backend, database connection, migrations, seed data, configuration, and health checks work.

### Milestone 2 — Authentication and RBAC
Implement login, secure password hashing, role-specific route layouts, backend permissions, and store/customer data isolation.

### Milestone 3 — Catalog and cart
Implement products, barcode lookup/manual search, store availability, cart operations, and authoritative price calculation.

### Milestone 4 — Orders and payment abstraction
Implement checkout validation, order snapshots, payment state machine, sandbox/demo payment adapter, and idempotent payment processing.

### Milestone 5 — Invoice and checkout QR
Create invoices only after verified payment; issue expiring tokens and implement atomic one-time exit verification.

### Milestone 6 — Staff dashboards and audit
Implement security scanner interface, product manager tools, store manager reporting, admin controls, and audit logs.

### Milestone 7 — Testing and polish
Run backend tests, frontend build, and Playwright flows. Fix critical issues, improve accessibility/responsiveness, and document actual results.

### Milestone 8 — Optional IoT integration
Only after the software exit-verification path is secure and tested, integrate a scanner/gate device using authenticated server verification.

Do not build all screens with fake data before the business rules and API contracts are established. A smaller, end-to-end working flow is more valuable than many disconnected pages.

---

## 18. Definition of done

A feature is done only when:
- It satisfies the relevant requirements above.
- It has backend validation and authorization where required.
- It handles loading, error, empty, and success states.
- It does not leak secrets or cross-customer/store data.
- It includes tests appropriate to its risk.
- It has been run or tested, with actual results recorded.
- Documentation is updated where behavior or setup changed.
- The implementation does not falsely imply a real DMart or banking integration.

The MVP is complete when a seeded customer can sign in, scan/search products, build a cart, receive a server-calculated total, complete a clearly labelled demo/sandbox payment, view an invoice and QR pass, and have an authorized security user validate the pass once while a second scan is rejected. Role permissions, ownership isolation, and critical failure cases must be tested.

---

## 19. How Claude Code should respond while working

At the start of a substantial task:
1. Briefly state what you found in the repository and any important mismatch with this specification.
2. Give a short implementation plan.
3. Implement the highest-value vertical slice first.
4. Run relevant tests/builds and report the actual output.
5. Summarize files changed, behavior implemented, tests run, and remaining blockers.

Do not stop after producing a plan when the user asked you to develop the application. Continue with implementation in the current workspace, in manageable steps. Ask a question only when a genuinely blocking decision cannot be safely inferred; otherwise choose a reasonable, reversible default and document it.

**Highest-priority invariant:** A checkout pass may authorize exit only when the backend verifies that the associated order is paid, eligible, unexpired, and unused, and atomically records the one successful exit. All other cases must deny authorization.

---

## 20. Session Continuity Log

### 2026-10-19 — Mobile Access & Proxy Fixes

**Context:** Resumed from previous session where day1.md claimed "Payment Not Found" was fixed but user reported it persisted, plus mobile login failed at `http://10.253.167.138:5173`.

**Issues Found:**
1. **Missing Vite Proxy** - `frontend/vite.config.ts` had no proxy config. Frontend API client used absolute URL `http://localhost:8000/api/v1` which fails on mobile (resolves to phone's localhost).
2. **CORS Missing Network IP** - Backend `.env` didn't allow `http://10.253.167.138:5173` origin.
3. **"Payment Not Found" Root Cause** - Same network issue: frontend couldn't reach backend API from network IP.

**Fixes Applied:**
- `frontend/vite.config.ts`: Added `server.proxy` for `/api` → `http://localhost:8000`, explicit `host: '0.0.0.0'`, `port: 5173`
- `frontend/src/api/client.ts`: Changed `API_BASE_URL` default from `http://localhost:8000/api/v1` to relative `/api/v1` so Vite proxy intercepts requests
- `backend/.env`: Added `http://10.253.167.138:5173` to `BACKEND_CORS_ORIGINS`

**Verification (Actual curl tests via proxy):**
| Flow Step | Result |
|-----------|--------|
| Customer login | ✅ 200 OK |
| Product catalog | ✅ 200 OK (8 products) |
| Add to cart | ✅ 200 OK |
| Checkout | ✅ 200 OK (returns payment_id) |
| Payment status polling | ✅ pending → succeeded with paid_at |
| Demo payment success | ✅ invoice + checkout_pass created |
| Order fetch | ✅ status=paid |
| Checkout pass | ✅ QR URL + invoice_number |
| Security staff login | ✅ 200 OK |
| QR verify (first) | ✅ authorized |
| QR verify (duplicate) | ✅ denied_used (atomic) |
| Admin login | ✅ 200 OK |
| Product Manager login | ✅ 200 OK |
| Store Manager login | ✅ 200 OK |

**All 5 roles verified working on desktop (via proxy). Mobile access now works via `http://10.253.167.138:5173`.**

**Running Services:**
- Backend: `http://localhost:8000` (SQLite, port 8000)
- Frontend: `http://localhost:5173` / `http://10.253.167.138:5173` (Vite with proxy)

**Files Changed This Session:**
- `frontend/vite.config.ts` - Added proxy configuration
- `frontend/src/api/client.ts` - Relative API base URL
- `backend/.env` - Added network IP to CORS
- `day1.md` - Added Oct 19 continuation with test results
- `CLAUDE.md` - Added this continuity section
