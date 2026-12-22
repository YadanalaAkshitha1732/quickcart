# Software Requirements Specification (SRS)

## QuickCart — Smart Scan & Go Checkout System

---

## 2.1 Functional Requirements

### 2.1.1 Authentication & Authorization

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-AUTH-01 | Users can register with email, phone, password, name | Must |
| FR-AUTH-02 | Users can login with email/password; receive JWT access + refresh tokens | Must |
| FR-AUTH-03 | Access tokens expire in 15 minutes; refresh tokens in 7 days | Must |
| FR-AUTH-04 | Passwords hashed with bcrypt (12 rounds); never logged | Must |
| FR-AUTH-05 | Role-based access control: CUSTOMER, SECURITY, ADMIN, PRODUCT_MANAGER, STORE_MANAGER | Must |
| FR-AUTH-06 | Store-scoped permissions for staff roles | Must |
| FR-AUTH-07 | Session invalidation on logout/password change | Must |
| FR-AUTH-08 | Route guards on frontend; backend enforces on every endpoint | Must |

### 2.1.2 Store & Catalog Management

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-CAT-01 | Admins can create/manage stores | Must |
| FR-CAT-02 | Product Managers can CRUD products (SKU, barcode, name, brand, category, tax category) | Must |
| FR-CAT-03 | Barcode must be unique across catalog | Must |
| FR-CAT-04 | Store-specific pricing and availability via StoreProduct | Must |
| FR-CAT-05 | Tax categories: EXEMPT (0%), ESSENTIAL (5%), STANDARD (12%), HIGH (18%), LUXURY (28%) | Must |
| FR-CAT-06 | Customers can browse catalog by store with search/filter | Must |
| FR-CAT-07 | Barcode lookup via camera scan or manual entry | Must |
| FR-CAT-08 | Product details show current price, stock, discounts | Must |

### 2.1.3 Cart Management

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-CART-01 | One active cart per customer per store | Must |
| FR-CART-02 | Add/update/remove items with quantity validation | Must |
| FR-CART-03 | Server recalculates totals on every cart change | Must |
| FR-CART-04 | Quantity validated against store stock (if tracked) | Should |
| FR-CART-05 | Discounts applied per store product configuration | Must |
| FR-CART-06 | Tax calculated per product tax category | Must |
| FR-CART-07 | Cart persists across sessions (via JWT) | Should |

### 2.1.4 Checkout & Orders

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-ORD-01 | Checkout validates cart, creates order with PENDING status | Must |
| FR-ORD-02 | Order items are immutable snapshots (name, SKU, barcode, price, tax, discount, qty) | Must |
| FR-ORD-03 | Idempotency key prevents duplicate orders | Must |
| FR-ORD-04 | Inventory reservation at checkout (if tracked) | Should |
| FR-ORD-05 | Order status transitions: PENDING → PAID → (REFUNDED/CANCELLED) | Must |
| FR-ORD-06 | Customers can view own order history | Must |
| FR-ORD-07 | Staff can view orders for their store (per role) | Must |

### 2.1.5 Payments

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-PAY-01 | Payment provider abstraction (DEMO, RAZORPAY, STRIPE, PHONEPE) | Must |
| FR-PAY-02 | Payment states: PENDING, PROCESSING, SUCCEEDED, FAILED, CANCELLED, REFUNDED, PARTIALLY_REFUNDED, EXPIRED | Must |
| FR-PAY-03 | DEMO mode clearly labeled; deterministic test behavior | Must |
| FR-PAY-04 | Webhook verification with provider signatures | Must |
| FR-PAY-05 | Idempotent webhook processing (unique provider_event_id) | Must |
| FR-PAY-06 | Payment amount/currency/order must match expected values | Must |
| FR-PAY-07 | No client-side payment success marking | Must |
| FR-PAY-08 | Refunds supported (full/partial) with status tracking | Should |

### 2.1.6 Invoices

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-INV-01 | Invoice generated ONLY after payment SUCCEEDED | Must |
| FR-INV-02 | Invoice contains immutable order snapshots | Must |
| FR-INV-03 | Unique invoice number (INV-YYYYMMDDHHMMSS-XXXX) | Must |
| FR-INV-04 | Customer can download/view invoice | Must |
| FR-INV-05 | Invoice reflects prices at order time, not current catalog prices | Must |

### 2.1.7 Checkout Pass (QR)

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-QR-01 | Cryptographically random token (URL-safe, 32+ bytes entropy) | Must |
| FR-QR-02 | Token hashed with SHA-256 for storage; plaintext never stored | Must |
| FR-QR-03 | Pass states: ACTIVE, USED, EXPIRED, REVOKED | Must |
| FR-QR-04 | Configurable expiry (default 24 hours) | Must |
| FR-QR-05 | QR code contains only token reference, no sensitive data | Must |
| FR-QR-06 | Reissue flow for expired passes (if order still paid, not used) | Should |

### 2.1.8 Exit Verification

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-EXIT-01 | Security staff scan QR via camera or manual token entry | Must |
| FR-EXIT-02 | Backend validates: token hash, store, expiry, order status, payment status, pass status | Must |
| FR-EXIT-03 | Atomic claim: concurrent scans → only one succeeds | Must |
| FR-EXIT-04 | Results: AUTHORIZED, DENIED_INVALID, DENIED_EXPIRED, DENIED_USED, DENIED_UNPAID, DENIED_CANCELLED, DENIED_REVOKED, DENIED_STORE_MISMATCH, ERROR | Must |
| FR-EXIT-05 | Exit log records: staff/device ID, result, reason, timestamp, correlation ID | Must |
| FR-EXIT-06 | Network failure → fail closed (deny exit) | Must |
| FR-EXIT-07 | Staff sees minimal bill details on success; clear rejection reason on failure | Must |

### 2.1.9 Reporting & Audit

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-RPT-01 | Store Manager: sales totals, checkout times, failed payments, exit metrics | Must |
| FR-RPT-02 | Admin: system health, user management, audit logs | Must |
| FR-RPT-03 | Audit events: login, role changes, price changes, checkout, payment, invoice, QR, exit | Must |
| FR-RPT-04 | Audit log pagination, filtering, store scoping | Must |
| FR-RPT-05 | Health endpoint (/health) for monitoring | Must |

---

## 2.2 Non-Functional Requirements

### 2.2.1 Performance

| ID | Requirement | Target |
|----|-------------|--------|
| NFR-PERF-01 | API response time (p95) | < 200ms |
| NFR-PERF-02 | QR verification latency | < 100ms |
| NFR-PERF-03 | Page load time (PWA) | < 3s on 3G |
| NFR-PERF-04 | Concurrent users (single store) | 500+ |
| NFR-PERF-05 | Database query optimization | Indexes on all FKs, search fields |

### 2.2.2 Security

| ID | Requirement | Detail |
|----|-------------|--------|
| NFR-SEC-01 | HTTPS everywhere (production) | TLS 1.2+ |
| NFR-SEC-02 | Password hashing | bcrypt, 12 rounds |
| NFR-SEC-03 | JWT signing | RS256 or HS256 with strong secret |
| NFR-SEC-04 | CORS | Restricted to frontend origin |
| NFR-SEC-05 | Rate limiting | Login: 5/min; QR verify: 30/min |
| NFR-SEC-06 | Input validation | Pydantic schemas on all endpoints |
| NFR-SEC-07 | SQL injection prevention | ORM parameterization only |
| NFR-SEC-08 | XSS prevention | React auto-escaping; CSP headers |
| NFR-SEC-09 | Secrets management | .env only; never in repo or frontend |
| NFR-SEC-10 | Audit log integrity | Append-only; restricted deletion |

### 2.2.3 Reliability

| ID | Requirement | Target |
|----|-------------|--------|
| NFR-REL-01 | Uptime (single instance) | 99.5% |
| NFR-REL-02 | Database backup frequency | Daily |
| NFR-REL-03 | Graceful degradation | Read-only mode if payment provider down |
| NFR-REL-04 | Idempotency | All mutating operations |
| NFR-REL-05 | Error handling | Structured error responses; no stack traces |

### 2.2.4 Usability

| ID | Requirement | Detail |
|----|-------------|--------|
| NFR-USE-01 | Mobile-first responsive design | Breakpoints: 320px, 768px, 1024px |
| NFR-USE-02 | Accessibility | WCAG 2.1 AA; semantic HTML; keyboard nav |
| NFR-USE-03 | Loading states | Skeletons/spinners on all async operations |
| NFR-USE-04 | Error messages | User-friendly; actionable; no technical jargon |
| NFR-USE-05 | Demo mode labeling | Clear "DEMO MODE" banner on payment screens |

### 2.2.5 Maintainability

| ID | Requirement | Detail |
|----|-------------|--------|
| NFR-MAI-01 | Code coverage (backend) | > 80% unit + integration |
| NFR-MAI-02 | E2E test coverage | Critical paths: login→exit |
| NFR-MAI-03 | Database migrations | Alembic; versioned; reproducible |
| NFR-MAI-04 | API versioning | /api/v1/ prefix; backward compatible |
| NFR-MAI-05 | Logging | Structured (JSON); correlation IDs |

---

## 2.3 Interface Requirements

### 2.3.1 External Interfaces

| Interface | Protocol | Purpose |
|-----------|----------|---------|
| Payment Provider (Demo) | HTTP/JSON | Simulated payment flow |
| Payment Provider (Production) | HTTP/JSON + Webhooks | Real payments (future) |
| Barcode Scanner Library | JS/WASM | Camera-based scanning |
| QR Code Generator | Python library | Server-side QR generation |

### 2.3.2 Internal Interfaces

| Component | Interface |
|-----------|-----------|
| Frontend ↔ Backend | REST API (JSON) |
| Backend ↔ Database | SQLAlchemy ORM (async) |
| Backend ↔ Auth | JWT tokens in Authorization header |

---

## 2.4 Data Requirements

### 2.4.1 Data Retention

| Data Type | Retention Period |
|-----------|------------------|
| Orders & Invoices | 7 years (tax compliance) |
| Payments & Refunds | 7 years |
| Checkout Passes & Exit Logs | 2 years |
| Audit Logs | 3 years |
| User Sessions | 30 days after expiry |
| Cart Data | 7 days abandoned |

### 2.4.2 Data Privacy

- No storage of payment credentials (PAN, CVV, UPI PIN)
- Email/phone hashed in logs where possible
- Right to deletion implemented for non-financial data
- Audit logs retain minimal PII

---

## 2.5 System Architecture Constraints

- **Monolithic backend** (FastAPI) — no microservices for MVP
- **Single database** — MySQL (prod) / SQLite (dev)
- **Stateless API** — horizontal scaling ready
- **PWA frontend** — installable, offline-capable for cached catalog

---

*Document Version: 1.0*  
*Last Updated: 2026-10-19*  
*Project: QuickCart — Smart Scan & Go*