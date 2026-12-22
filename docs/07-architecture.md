# Component/System Architecture and Deployment Diagram

## QuickCart — Smart Scan & Go Checkout System

---

## 7.1 High-Level Architecture

```mermaid
graph TB
    subgraph "Client Layer"
        CUST[Customer PWA<br/>React + Vite + TS]
        STAFF[Staff Dashboard<br/>React + Vite + TS]
        ADMIN[Admin Dashboard<br/>React + Vite + TS]
    end
    
    subgraph "API Gateway / Load Balancer"
        LB[NGINX / Cloudflare<br/>HTTPS Termination<br/>Rate Limiting]
    end
    
    subgraph "Application Layer"
        API[FastAPI Backend<br/>Python 3.11+]
        WS[WebSocket Server<br/>Optional: Real-time Updates]
    end
    
    subgraph "Data Layer"
        DB[(MySQL 8.0<br/>Primary)]
        REDIS[(Redis<br/>Sessions/Cache/Rate Limit)]
    end
    
    subgraph "External Services"
        PAY[Payment Providers<br/>Demo / Razorpay / Stripe]
        BARCODE[Barcode Lib<br/>QuaggaJS / ZXing]
        QR[QR Code Lib<br/>qrcode / python-qrcode]
    end
    
    CUST --> LB
    STAFF --> LB
    ADMIN --> LB
    
    LB --> API
    LB -.-> WS
    
    API --> DB
    API --> REDIS
    API --> PAY
    API --> QR
    
    CUST -.-> BARCODE
    STAFF -.-> BARCODE
```

---

## 7.2 Backend Module Architecture

```mermaid
graph TB
    subgraph "FastAPI Application"
        MAIN[main.py<br/>App Factory]
        
        subgraph "Core"
            CONFIG[config.py<br/>Settings Management]
            SECURITY[security.py<br/>JWT, Hashing, Tokens]
            DATABASE[database.py<br/>Async Engine, Session]
            EXCEPTIONS[exceptions.py<br/>Custom Exceptions]
            LOGGING[logging.py<br/>Structlog Config]
        end
        
        subgraph "API Routes (v1)"
            AUTH_ROUTES[auth.py<br/>Register, Login, Refresh, Me]
            STORE_ROUTES[stores.py<br/>CRUD, Catalog]
            PRODUCT_ROUTES[products.py<br/>CRUD, Barcode Lookup]
            CART_ROUTES[cart.py<br/>CRUD, Recalc]
            ORDER_ROUTES[orders.py<br/>Checkout, History]
            PAYMENT_ROUTES[payments.py<br/>Initiate, Webhooks]
            INVOICE_ROUTES[invoices.py<br/>View, Download]
            QR_ROUTES[checkout_passes.py<br/>Generate, Validate]
            EXIT_ROUTES[exit.py<br/>Verify, Logs]
            ADMIN_ROUTES[admin.py<br/>Users, Audit, Config]
        end
        
        subgraph "Models"
            USER_MODEL[user.py<br/>User, Role, UserRole]
            STORE_MODEL[store.py<br/>Store]
            PRODUCT_MODEL[product.py<br/>Product, StoreProduct]
            CART_MODEL[cart.py<br/>Cart, CartItem]
            ORDER_MODEL[order.py<br/>Order, OrderItem]
            PAYMENT_MODEL[payment.py<br/>Payment, PaymentEvent]
            INVOICE_MODEL[invoice.py<br/>Invoice]
            QR_MODEL[checkout_pass.py<br/>CheckoutPass]
            EXIT_MODEL[exit_log.py<br/>ExitLog]
            DEVICE_MODEL[device.py<br/>Device]
            AUDIT_MODEL[audit_log.py<br/>AuditLog]
        end
        
        subgraph "Schemas (Pydantic)"
            AUTH_SCHEMAS[auth.py]
            PRODUCT_SCHEMAS[product.py]
            CART_SCHEMAS[cart.py]
            ORDER_SCHEMAS[order.py]
            PAYMENT_SCHEMAS[payment.py]
            QR_SCHEMAS[checkout_pass.py]
            EXIT_SCHEMAS[exit_log.py]
            ADMIN_SCHEMAS[admin.py]
        end
        
        subgraph "Services (Business Logic)"
            AUTH_SVC[auth_service.py<br/>Register, Login, Tokens]
            CART_SVC[cart_service.py<br/>Add, Update, Recalc]
            ORDER_SVC[order_service.py<br/>Checkout, Idempotency]
            PAYMENT_SVC[payment_service.py<br/>Providers, Webhooks]
            QR_SVC[checkout_pass_service.py<br/>Generate, Validate, Claim]
            EXIT_SVC[exit_service.py<br/>Verify, Atomic Claim]
            INVENTORY_SVC[inventory_service.py<br/>Reserve, Release]
        end
        
        subgraph "Repositories (Data Access)"
            USER_REPO[user_repo.py]
            PRODUCT_REPO[product_repo.py]
            CART_REPO[cart_repo.py]
            ORDER_REPO[order_repo.py]
            PAYMENT_REPO[payment_repo.py]
            QR_REPO[checkout_pass_repo.py]
            EXIT_REPO[exit_repo.py]
        end
        
        subgraph "Integrations"
            PAYMENT_ADAPTERS[payments/<br/>base.py, demo.py, razorpay.py]
            BARCODE_SVC[barcode_service.py]
        end
        
        subgraph "Middleware"
            AUTH_MW[auth_middleware.py<br/>JWT Validation]
            RATE_LIMIT_MW[rate_limit.py]
            REQUEST_ID_MW[request_id.py]
            CORS_MW[cors.py]
        end
    end
```

---

## 7.3 Frontend Module Architecture

```mermaid
graph TB
    subgraph "React Application (Vite + TS + Tailwind v4)"
        MAIN[main.tsx<br/>App Entry]
        ROUTER[React Router v6<br/>ProtectedRoute RBAC]
        QUERY[TanStack Query v5<br/>Server State]
        
        subgraph "Shared"
            UI[ui/components/<br/>Button, Card, Input, Modal...]
            HOOKS[hooks/<br/>useAuth, useToast, useCart]
            API[api/<br/>axios instance, endpoints]
            TYPES[types/<br/>Shared TypeScript interfaces]
            UTILS[utils/<br/>formatters, validators]
        end
        
        subgraph "Features - Customer"
            AUTH_FEAT[auth/<br/>Login, Register]
            CATALOG_FEAT[catalog/<br/>ProductGrid, Scanner, Search]
            CART_FEAT[cart/<br/>CartPage, CartItem, Summary]
            CHECKOUT_FEAT[checkout/<br/>Checkout, Payment, Success]
            ORDERS_FEAT[orders/<br/>History, Detail, Invoice]
            PROFILE_FEAT[profile/<br/>Profile, Settings]
        end
        
        subgraph "Features - Security"
            SCANNER_FEAT[security/<br/>QRScanner, ManualEntry, Result]
        end
        
        subgraph "Features - Admin"
            USERS_FEAT[admin/users/<br/>List, Create, Edit, Roles]
            AUDIT_FEAT[admin/audit/<br/>Logs, Filters]
            CONFIG_FEAT[admin/config/<br/>Settings, FeatureFlags]
        end
        
        subgraph "Features - Product Manager"
            PRODUCTS_FEAT[products/<br/>List, Create, Edit, BulkImport]
            PRICING_FEAT[products/pricing/<br/>StorePricing, Inventory]
        end
        
        subgraph "Features - Store Manager"
            REPORTS_FEAT[manager/reports/<br/>Dashboard, Sales, Exits, Exceptions]
        end
        
        subgraph "Layouts"
            CUST_LAYOUT[CustomerLayout<br/>Bottom Nav, Header]
            STAFF_LAYOUT[StaffLayout<br/>Sidebar, Header]
            ADMIN_LAYOUT[AdminLayout<br/>Sidebar, Header]
        end
    end
```

---

## 7.4 Deployment Architecture

```mermaid
graph TB
    subgraph "Production Environment"
        subgraph "Load Balancer Tier"
            LB1[NGINX Primary]
            LB2[NGINX Secondary]
        end
        
        subgraph "Application Tier"
            APP1[FastAPI Instance 1<br/>Gunicorn + Uvicorn Workers]
            APP2[FastAPI Instance 2]
            APP3[FastAPI Instance N]
        end
        
        subgraph "Data Tier"
            DB_PRIMARY[(MySQL Primary<br/>Read/Write)]
            DB_REPLICA1[(MySQL Replica 1<br/>Read)]
            DB_REPLICA2[(MySQL Replica 2<br/>Read)]
            REDIS_CLUSTER[(Redis Cluster<br/>Sessions, Cache, Rate Limit)]
        end
        
        subgraph "Static Assets"
            CDN[CDN / Object Storage<br/>Frontend Build, Images]
        end
        
        subgraph "Monitoring"
            PROM[Prometheus]
            GRAF[Grafana]
            LOKI[Loki + Promtail<br/>Log Aggregation]
            ALERT[AlertManager]
        end
    end
    
    USERS[Users] --> LB1
    USERS --> LB2
    
    LB1 --> APP1
    LB1 --> APP2
    LB1 --> APP3
    LB2 --> APP1
    LB2 --> APP2
    LB2 --> APP3
    
    APP1 --> DB_PRIMARY
    APP2 --> DB_PRIMARY
    APP3 --> DB_PRIMARY
    
    APP1 -.-> DB_REPLICA1
    APP2 -.-> DB_REPLICA2
    
    APP1 --> REDIS_CLUSTER
    APP2 --> REDIS_CLUSTER
    APP3 --> REDIS_CLUSTER
    
    APP1 --> PROM
    APP2 --> PROM
    APP3 --> PROM
    
    APP1 --> LOKI
    APP2 --> LOKI
    APP3 --> LOKI
    
    CDN --> USERS
```

---

## 7.5 Development Environment (Docker Compose)

```yaml
# docker-compose.yml
version: '3.8'

services:
  # Database
  mysql:
    image: mysql:8.0
    environment:
      MYSQL_ROOT_PASSWORD: ${MYSQL_ROOT_PASSWORD}
      MYSQL_DATABASE: quickcart
      MYSQL_USER: ${MYSQL_USER}
      MYSQL_PASSWORD: ${MYSQL_PASSWORD}
    ports:
      - "3306:3306"
    volumes:
      - mysql_data:/var/lib/mysql
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "localhost"]
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  # Backend
  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    environment:
      DATABASE_URL: mysql+aiomysql://${MYSQL_USER}:${MYSQL_PASSWORD}@mysql:3306/quickcart
      REDIS_URL: redis://redis:6379/0
      SECRET_KEY: ${SECRET_KEY}
      ACCESS_TOKEN_EXPIRE_MINUTES: 15
      REFRESH_TOKEN_EXPIRE_DAYS: 7
      PASSWORD_HASH_ROUNDS: 12
      PAYMENT_PROVIDER: demo
      FRONTEND_ORIGIN: http://localhost:5173
    ports:
      - "8000:8000"
    depends_on:
      mysql:
        condition: service_healthy
      redis:
        condition: service_healthy
    volumes:
      - ./backend:/app
      - /app/.venv

  # Frontend
  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    environment:
      VITE_API_BASE_URL: http://localhost:8000/api/v1
    ports:
      - "5173:5173"
    depends_on:
      - backend
    volumes:
      - ./frontend:/app
      - /app/node_modules

  # Optional: Adminer for DB management
  adminer:
    image: adminer:4.8
    ports:
      - "8080:8080"
    depends_on:
      - mysql

volumes:
  mysql_data:
  redis_data:
```

---

## 7.6 Dockerfile Examples

### Backend Dockerfile
```dockerfile
# backend/Dockerfile
FROM python:3.11-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libmariadb-dev \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY pyproject.toml poetry.lock* ./
RUN pip install --no-cache-dir poetry && \
    poetry config virtualenvs.create false && \
    poetry install --only=main --no-interaction

# Copy application code
COPY . .

# Run migrations and start
CMD ["sh", "-c", "alembic upgrade head && gunicorn app.main:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000"]

EXPOSE 8000
```

### Frontend Dockerfile
```dockerfile
# frontend/Dockerfile
FROM node:20-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 5173
CMD ["nginx", "-g", "daemon off;"]
```

---

## 7.7 Network Ports

| Service | Port | Protocol | Purpose |
|---------|------|----------|---------|
| NGINX/Load Balancer | 80/443 | HTTP/HTTPS | Public ingress |
| FastAPI | 8000 | HTTP | Internal API |
| MySQL | 3306 | TCP | Database |
| Redis | 6379 | TCP | Cache/Sessions |
| Frontend Dev | 5173 | HTTP | Vite Dev Server |
| Adminer | 8080 | HTTP | DB Admin (dev only) |

---

## 7.8 Health Checks

```python
# Backend health endpoint
@app.get("/health")
async def health_check(db: AsyncSession = Depends(get_db)):
    checks = {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat(),
        "checks": {}
    }
    
    # Database
    try:
        await db.execute(text("SELECT 1"))
        checks["checks"]["database"] = "ok"
    except Exception as e:
        checks["checks"]["database"] = f"failed: {e}"
        checks["status"] = "degraded"
    
    # Redis
    try:
        await redis.ping()
        checks["checks"]["redis"] = "ok"
    except Exception as e:
        checks["checks"]["redis"] = f"failed: {e}"
        checks["status"] = "degraded"
    
    return checks
```

---

## 7.9 Configuration Management

```python
# app/core/config.py
class Settings(BaseSettings):
    # App
    APP_NAME: str = "QuickCart"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"  # development, staging, production
    DEBUG: bool = True
    
    # Database
    DATABASE_URL: str
    DATABASE_POOL_SIZE: int = 20
    DATABASE_MAX_OVERFLOW: int = 10
    
    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"
    
    # Security
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    PASSWORD_HASH_ROUNDS: int = 12
    
    # CORS
    FRONTEND_ORIGIN: str = "http://localhost:5173"
    ALLOWED_ORIGINS: List[str] = ["http://localhost:5173"]
    
    # Payment
    PAYMENT_PROVIDER: str = "demo"  # demo, razorpay, stripe
    PAYMENT_WEBHOOK_SECRET: Optional[str] = None
    
    # QR Pass
    CHECKOUT_PASS_TOKEN_LENGTH: int = 32
    CHECKOUT_PASS_EXPIRY_HOURS: int = 24
    
    # Rate Limiting
    RATE_LIMIT_LOGIN: str = "5/minute"
    RATE_LIMIT_QR_VERIFY: str = "30/minute"
    RATE_LIMIT_API: str = "100/minute"
    
    class Config:
        env_file = ".env"
        case_sensitive = True
```

---

*Document Version: 1.0*  
*Last Updated: 2026-10-19*  
*Project: QuickCart — Smart Scan & Go*