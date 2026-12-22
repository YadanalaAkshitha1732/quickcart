# Problem Statement and Project Objectives

## Project: QuickCart — Smart Scan & Go Checkout System

### 1.1 Problem Statement

Traditional supermarket checkout requires customers to queue at billing counters while products are scanned individually by cashiers. During peak hours, this creates significant waiting time even when multiple counters are operational. The conventional process involves:

- Physical queuing at checkout counters
- Manual scanning by staff (prone to human error)
- Cash/card payment processing delays
- Paper receipt generation
- Manual verification at store exits

This results in poor customer experience, increased operational costs, and reduced throughput during high-traffic periods.

### 1.2 Project Vision

QuickCart transforms the checkout experience by enabling customers to:
- **Scan products while shopping** using their smartphone camera
- **Build a virtual cart** with real-time server-calculated pricing
- **Pay digitally** through integrated payment providers (or demo mode)
- **Receive a digital invoice** immediately upon payment confirmation
- **Generate a secure, expiring QR checkout pass** for exit verification
- **Exit seamlessly** via staff-validated QR scanning

### 1.3 Primary Objectives

| Objective | Success Criteria |
|-----------|------------------|
| Reduce checkout waiting time | Measure and demonstrate time savings vs. traditional checkout |
| Enable barcode-based product lookup | Camera scanning + manual fallback working |
| Server-authoritative pricing | All totals calculated backend; client never trusted |
| Secure payment workflow | Demo/sandbox mode clearly labeled; no client-side payment confirmation |
| Digital invoice generation | Only after verified payment; immutable snapshots |
| Single-use QR exit pass | Cryptographically random token; atomic one-time validation |
| Role-based access control | 5 distinct roles with backend-enforced permissions |
| Complete audit trail | All critical events logged with correlation IDs |
| Mobile-first responsive UI | Works on phones, tablets, and desktop staff stations |
| End-to-end measurable workflow | Login → Scan → Cart → Pay → Invoice → QR → Exit verification |

### 1.4 Scope

**In Scope:**
- Customer mobile web app (PWA)
- Security staff desktop interface
- Admin, Product Manager, Store Manager dashboards
- REST API with versioned endpoints
- SQLite (dev) / MySQL (prod) database with Alembic migrations
- JWT authentication with refresh tokens
- Demo payment provider (clearly labeled)
- Barcode scanning via browser camera API
- QR code generation and validation

**Out of Scope (unless explicitly requested):**
- Real DMart database integration
- Real payment gateway integration (UPI, cards, wallets)
- Physical IoT gate hardware control
- Microservices architecture
- Native mobile apps (iOS/Android)
- Multi-language support
- Loyalty programs / coupons beyond basic discounts

### 1.5 Assumptions

1. Customers have smartphones with cameras and internet access
2. Store has WiFi coverage for customer app usage
3. Staff have desktop/tablet devices for exit verification
4. Demo mode is acceptable for academic demonstration
5. Single-store deployment for MVP (multi-store supported in data model)

### 1.6 Constraints

| Constraint | Detail |
|------------|--------|
| Technology | React + Vite + TypeScript + Tailwind v4 (frontend); FastAPI + SQLAlchemy (backend) |
| Database | MySQL for production; SQLite for development |
| Authentication | JWT (15min access / 7day refresh); bcrypt password hashing (12 rounds) |
| Security | HTTPS in production; server-side RBAC; no secrets in frontend |
| Performance | Sub-200ms API responses; QR verification < 100ms |
| Compliance | No storage of payment credentials; audit logging mandatory |

### 1.7 Stakeholders

| Stakeholder | Interest |
|-------------|----------|
| Customers | Faster checkout, digital receipts, purchase history |
| Security Staff | Simple QR verification, clear pass/fail signals |
| Store Managers | Sales reports, checkout metrics, exception monitoring |
| Product Managers | Catalog management, pricing control, inventory |
| Admins | User management, system config, audit logs |
| Developers | Clean architecture, testable code, clear documentation |

---

*Document Version: 1.0*  
*Last Updated: 2026-10-19*  
*Project: QuickCart — Smart Scan & Go*