# AckStatus - Low-Level Design

## 1. Project Structure

```
ackstatus/
├── docker-compose.yml
├── .env.example
├── HLD.md
├── LLD.md
│
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── alembic.ini
│   ├── alembic/
│   │   ├── env.py
│   │   └── versions/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                  ← FastAPI app entry, lifespan events
│   │   ├── config.py                ← Settings from .env (pydantic-settings)
│   │   │
│   │   ├── models/                  ← SQLAlchemy ORM models
│   │   │   ├── __init__.py
│   │   │   ├── base.py              ← declarative base, audit mixins
│   │   │   ├── shop.py
│   │   │   ├── tenant_settings.py   ← feature flags per shop (superadmin)
│   │   │   ├── user.py
│   │   │   ├── customer.py          ← customer profiles
│   │   │   ├── order.py
│   │   │   ├── order_status_log.py
│   │   │   └── broadcast.py         ← broadcast messages + delivery log
│   │   │
│   │   ├── schemas/                 ← Pydantic request/response schemas
│   │   │   ├── __init__.py
│   │   │   ├── auth.py
│   │   │   ├── order.py
│   │   │   ├── shop.py
│   │   │   ├── customer.py
│   │   │   ├── analytics.py
│   │   │   ├── broadcast.py
│   │   │   ├── superadmin.py
│   │   │   └── common.py
│   │   │
│   │   ├── routes/                  ← API route handlers
│   │   │   ├── __init__.py
│   │   │   ├── auth.py
│   │   │   ├── orders.py
│   │   │   ├── shop.py
│   │   │   ├── customers.py         ← customer lookup, history, notes
│   │   │   ├── agents.py            ← agent CRUD, permissions
│   │   │   ├── analytics.py         ← charts data endpoints
│   │   │   ├── broadcasts.py        ← broadcast create, status
│   │   │   ├── receipts.py          ← PDF generation endpoints
│   │   │   ├── superadmin.py        ← tenant management, feature flags
│   │   │   └── internal.py          ← internal API for Messenger Service
│   │   │
│   │   ├── services/                ← Business logic layer
│   │   │   ├── __init__.py
│   │   │   ├── order_service.py
│   │   │   ├── encryption.py
│   │   │   ├── otp.py
│   │   │   ├── order_code.py
│   │   │   ├── messenger_client.py
│   │   │   ├── timezone.py
│   │   │   ├── receipt.py           ← PDF receipt generation
│   │   │   ├── feature_flags.py     ← two-level feature flag checks
│   │   │   └── pricing.py           ← order total calculation, discounts
│   │   │
│   │   ├── middleware/
│   │   │   ├── __init__.py
│   │   │   ├── auth.py              ← JWT verification, role checks
│   │   │   └── permissions.py       ← per-agent permission checks
│   │   │
│   │   ├── tasks/
│   │   │   ├── __init__.py
│   │   │   ├── archive.py           ← auto-archive background job
│   │   │   └── broadcast.py         ← background broadcast sender
│   │   │
│   │   └── db.py                    ← engine, session factory
│   │
│   └── tests/
│
├── messenger/                         ← Node.js messaging microservice
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   ├── src/
│   │   ├── index.ts
│   │   ├── config.ts
│   │   ├── api.ts                     ← POST /send, POST /broadcast, GET /health
│   │   ├── inbound-handler.ts
│   │   ├── channels/
│   │   │   ├── index.ts
│   │   │   ├── console.ts
│   │   │   └── telegram.ts
│   │   └── types.ts
│   └── tests/
│
├── frontend/                           ← Shop dashboard
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── pages/
│       │   ├── Login.tsx
│       │   ├── Dashboard.tsx
│       │   ├── NewOrder.tsx
│       │   ├── OrderDetail.tsx
│       │   ├── Archive.tsx
│       │   ├── Customers.tsx          ← customer list + search
│       │   ├── CustomerDetail.tsx     ← order history, notes
│       │   ├── Agents.tsx             ← agent management (owner only)
│       │   ├── Analytics.tsx          ← charts (owner only)
│       │   ├── Broadcasts.tsx         ← send + history (owner only)
│       │   └── Settings.tsx
│       └── ...
│
├── superadmin/                         ← Superadmin dashboard
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── pages/
│       │   ├── Login.tsx
│       │   ├── Shops.tsx              ← list/create/edit shops
│       │   ├── ShopDetail.tsx         ← view shop, toggle features
│       │   └── GlobalAnalytics.tsx
│       └── ...
│
└── docs/
    └── proposal.md
```

---

## 2. Database Schema

### Common Audit Columns (on ALL tables)

| Column | Type | Description |
|--------|------|-------------|
| `created_at` | TIMESTAMP WITH TZ, NOT NULL, default now() | When created |
| `created_by` | UUID, FK → users.id, NULLABLE | Who created (null for system) |
| `updated_at` | TIMESTAMP WITH TZ, NOT NULL, auto-update | Last update |
| `updated_by` | UUID, FK → users.id, NULLABLE | Who last updated |

### 2.1 shops

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | PK, default uuid4 | |
| `name` | VARCHAR(255) | NOT NULL | Shop display name |
| `phone` | VARCHAR(20) | | Shop contact number |
| `address` | TEXT | | Shop address |
| `steps` | JSONB | NOT NULL | Ordered workflow steps |
| `item_types` | JSONB | NOT NULL | `[{"name": "Shirt", "price": 30}, {"name": "Saree", "price": 100}]` |
| `currency` | VARCHAR(10) | NOT NULL, default `'INR'` | Currency code |
| `owner_settings` | JSONB | NOT NULL, default `'{}'` | Owner-level toggles (what agents can do, etc.) |
| `is_active` | BOOLEAN | NOT NULL, default true | Superadmin can disable |
| + audit columns |

### 2.2 tenant_settings (superadmin-controlled)

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | PK, default uuid4 | |
| `shop_id` | UUID | FK → shops.id, UNIQUE, NOT NULL | One-to-one with shop |
| `plan` | VARCHAR(20) | NOT NULL, default `'standard'` | `'basic'`, `'standard'`, `'premium'` |
| `features_enabled` | JSONB | NOT NULL | Feature flags — ceiling for this shop |
| `max_agents` | INTEGER | NOT NULL, default 5 | Max agent accounts |
| `max_orders_per_day` | INTEGER | NOT NULL, default 0 | 0 = unlimited |
| + audit columns |

**Default `features_enabled`:**
```json
{
  "pricing": true,
  "discounts_percentage": true,
  "discounts_flat": true,
  "discounts_per_item": false,
  "receipts": true,
  "customer_history": true,
  "analytics": true,
  "broadcasts": true,
  "otp": false,
  "agent_management": true,
  "telegram": true
}
```

### 2.3 users

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | PK, default uuid4 | |
| `shop_id` | UUID | FK → shops.id, NOT NULL | |
| `username` | VARCHAR(100) | UNIQUE, NOT NULL | Login username |
| `password_hash` | VARCHAR(255) | NOT NULL | bcrypt hashed |
| `role` | VARCHAR(20) | NOT NULL, default `'agent'` | `'superadmin'`, `'owner'`, `'agent'` |
| `permissions` | JSONB | NOT NULL, default all-on | Per-agent permission overrides |
| `is_active` | BOOLEAN | NOT NULL, default true | Owner can disable |
| + audit columns |

**Default `permissions` for agent:**
```json
{
  "can_create_orders": true,
  "can_advance_status": true,
  "can_handle_pickup": true,
  "can_apply_discounts": false,
  "can_view_customer_history": true,
  "can_view_phone": true
}
```

### 2.4 customers

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | PK, default uuid4 | |
| `shop_id` | UUID | FK → shops.id, NOT NULL | |
| `phone` | BYTEA | NOT NULL | AES-256-GCM encrypted |
| `phone_hash` | VARCHAR(64) | NOT NULL, INDEX | SHA-256 hash for lookups without decrypting |
| `name` | VARCHAR(255) | NOT NULL | |
| `notes` | TEXT | | Shop notes ("prefers starch", "VIP") |
| `telegram_chat_id` | VARCHAR(50) | | For notifications + broadcasts |
| `total_orders` | INTEGER | NOT NULL, default 0 | Running count |
| `first_order_at` | TIMESTAMP WITH TZ | | |
| `last_order_at` | TIMESTAMP WITH TZ | | |
| + audit columns |

**Indexes:**
- `idx_customers_shop_phone_hash` — on `(shop_id, phone_hash)` for fast returning-customer lookup

### 2.5 orders

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | PK, default uuid4 | |
| `shop_id` | UUID | FK → shops.id, NOT NULL | |
| `customer_id` | UUID | FK → customers.id, NOT NULL | Link to customer profile |
| `order_code` | VARCHAR(10) | UNIQUE, NOT NULL | Human-readable code |
| `items` | JSONB | NULLABLE | `[{"type": "Shirt", "qty": 3, "price": 30, "discount": 0}]` |
| `items_note` | TEXT | | Special instructions |
| `subtotal` | DECIMAL(10,2) | NOT NULL, default 0 | Sum of items before discount |
| `discount_type` | VARCHAR(20) | NULLABLE | `'percentage'`, `'flat'`, `null` |
| `discount_value` | DECIMAL(10,2) | NULLABLE | The discount amount or percentage |
| `total` | DECIMAL(10,2) | NOT NULL, default 0 | Final amount after discount |
| `payment_status` | VARCHAR(20) | NOT NULL, default `'unpaid'` | `'unpaid'`, `'partial'`, `'paid'` |
| `payment_method` | VARCHAR(20) | NULLABLE | `'cash'`, `'upi'`, `'card'`, `'other'` |
| `payment_amount` | DECIMAL(10,2) | NULLABLE | Amount actually paid |
| `current_step` | INTEGER | NOT NULL, default 0 | Index into shop.steps |
| `otp_hash` | VARCHAR(255) | NULLABLE | |
| `status` | VARCHAR(20) | NOT NULL, default `'active'` | `'active'`, `'completed'`, `'archived'` |
| `estimated_at` | TIMESTAMP WITH TZ | | |
| `completed_at` | TIMESTAMP WITH TZ | | |
| `archived_at` | TIMESTAMP WITH TZ | | |
| + audit columns |

**Indexes:**
- `idx_orders_order_code` — UNIQUE on `order_code`
- `idx_orders_shop_status` — on `(shop_id, status)`
- `idx_orders_customer_id` — on `customer_id` (customer history lookups)
- `idx_orders_created_at` — on `created_at`

### 2.6 order_status_log

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | PK, default uuid4 | |
| `order_id` | UUID | FK → orders.id, NOT NULL | |
| `from_step` | INTEGER | NOT NULL | |
| `to_step` | INTEGER | NOT NULL | |
| `changed_by` | UUID | FK → users.id, NOT NULL | |
| `changed_at` | TIMESTAMP WITH TZ | NOT NULL, default now() | |

### 2.7 broadcasts

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | PK, default uuid4 | |
| `shop_id` | UUID | FK → shops.id, NOT NULL | |
| `message` | TEXT | NOT NULL | The broadcast text |
| `audience_filter` | JSONB | NOT NULL | `{"days_since_last_order": 30}` |
| `total_recipients` | INTEGER | NOT NULL, default 0 | How many matched |
| `sent_count` | INTEGER | NOT NULL, default 0 | Successfully sent |
| `failed_count` | INTEGER | NOT NULL, default 0 | Failed to send |
| `status` | VARCHAR(20) | NOT NULL, default `'pending'` | `'pending'`, `'sending'`, `'completed'` |
| + audit columns |

---

## 3. API Specification

### 3.1 Authentication

#### `POST /api/auth/login`
Same as current. JWT payload now includes `permissions` for agents.

**JWT Payload:**
```json
{
  "sub": "user-uuid",
  "shop_id": "shop-uuid",
  "role": "owner",
  "permissions": {"can_create_orders": true, ...},
  "exp": 1713484800
}
```

### 3.2 Orders
Same as current, extended with:
- `POST /api/orders` — now accepts `items` with prices, calculates subtotal/total
- `POST /api/orders/{code}/payment` — record payment (amount, method)
- `POST /api/orders/{code}/discount` — apply discount (type, value)
- All responses include pricing fields (`subtotal`, `discount_type`, `discount_value`, `total`, `payment_status`)

### 3.3 Customers

#### `GET /api/customers`
List customers with search by name.

#### `GET /api/customers/lookup?phone=9876543210`
Look up by phone number (uses phone_hash). Returns customer profile + recent orders if exists.

#### `GET /api/customers/{id}`
Customer detail with full order history.

#### `PATCH /api/customers/{id}/notes`
Update customer notes. Owner or agents with `can_view_customer_history`.

### 3.4 Agents (Owner only)

#### `GET /api/agents`
List all agents for the shop.

#### `POST /api/agents`
Create new agent. Request: `{ username, password, permissions }`.

#### `PATCH /api/agents/{id}`
Update agent permissions or disable. Request: `{ permissions, is_active }`.

#### `DELETE /api/agents/{id}`
Soft-delete (set `is_active = false`).

### 3.5 Analytics (Owner only, toggleable)

#### `GET /api/analytics/orders?range=week`
Returns order counts grouped by day/week/month.

#### `GET /api/analytics/revenue?range=month`
Returns revenue grouped by day/week/month.

#### `GET /api/analytics/items?range=month`
Returns most popular items with quantities.

#### `GET /api/analytics/agents?range=week`
Returns per-agent order counts and activity.

#### `GET /api/analytics/hours?range=month`
Returns order counts by hour of day.

### 3.6 Broadcasts (Owner only, toggleable)

#### `POST /api/broadcasts`
Create and send a broadcast. Request:
```json
{
  "message": "20% off this weekend!",
  "audience": {"days_since_last_order": 30}
}
```
Returns immediately with broadcast ID. Sending happens in background.

#### `GET /api/broadcasts`
List past broadcasts with delivery stats.

#### `GET /api/broadcasts/{id}`
Broadcast detail with sent/failed counts.

### 3.7 Receipts

#### `GET /api/orders/{code}/receipt`
Download PDF receipt for an order. Works at any order stage.
- At creation: items, prices, total, QR code, estimated time
- After completion: same + payment details, discount, completion date

### 3.8 Superadmin

#### `POST /api/superadmin/login`
Separate auth endpoint for superadmin.

#### `GET /api/superadmin/shops`
List all shops with status.

#### `POST /api/superadmin/shops`
Create a new shop + owner account + tenant_settings.

#### `GET /api/superadmin/shops/{id}`
Shop detail with tenant_settings, agent count, order stats.

#### `PATCH /api/superadmin/shops/{id}/settings`
Update tenant_settings (feature flags, plan, limits).

#### `PATCH /api/superadmin/shops/{id}/toggle`
Enable/disable a shop.

#### `GET /api/superadmin/analytics`
Global analytics across all shops.

### 3.9 Internal (Messenger Service)
Same as current, plus:

#### `POST /api/internal/broadcast-recipients`
Returns list of `{chat_id, channel}` for a broadcast's audience filter.

### 3.10 Feature Flag Enforcement

Every API endpoint that maps to a toggleable feature checks:
1. `tenant_settings.features_enabled[feature]` — is this feature allowed for this shop?
2. `user.permissions[permission]` — does this agent have permission?

If either is false → `403 Forbidden` with `{"detail": "Feature not available"}`.

---

## 4. Service Layer Detail

### 4.1 Feature Flags Service (`services/feature_flags.py`)

```python
class FeatureFlagService:
    async def is_enabled(self, shop_id: UUID, feature: str) -> bool:
        """Check if a feature is enabled for a shop (superadmin level)."""

    async def check_permission(self, user: dict, permission: str) -> bool:
        """Check if the current user has a specific permission."""

    async def require_feature(self, shop_id: UUID, feature: str):
        """FastAPI dependency — raises 403 if feature is disabled."""
```

### 4.2 Pricing Service (`services/pricing.py`)

```python
class PricingService:
    def calculate_order_total(
        self, items: list[dict], discount_type: str | None, discount_value: float | None
    ) -> tuple[float, float]:
        """Returns (subtotal, total) after applying discount."""

    def apply_item_discount(self, items: list[dict], item_index: int) -> list[dict]:
        """Zero out the price for a specific item."""
```

### 4.3 Receipt Service (`services/receipt.py`)

```python
class ReceiptService:
    def generate_pdf(self, order: Order, shop: Shop, customer: Customer) -> bytes:
        """Generate a PDF receipt. Content varies based on order status."""
```

### 4.4 Other Services
Encryption, OTP, Order Code, Messenger Client, Timezone — same as current.

---

## 5. Authentication & Authorization

### Three Auth Levels

| Role | Scope | Auth |
|------|-------|------|
| Superadmin | Platform-wide | Separate JWT (`SUPERADMIN_SECRET`) |
| Owner | Shop-wide | Standard JWT |
| Agent | Shop, permission-limited | Standard JWT with `permissions` claim |

### Permission Check Flow

```
Request arrives
    → JWT decoded → role extracted
    → If superadmin endpoint: verify superadmin JWT
    → If shop endpoint:
        → Verify shop_id matches JWT
        → Check tenant_settings.features_enabled[feature]
        → Check user.permissions[permission]
        → If all pass: proceed
        → If any fail: 403
```

---

## 6. Background Tasks

### Auto-Archive Job
Same as current. Runs daily at 02:00 AM.

### Broadcast Sender

```python
async def send_broadcast(broadcast_id: UUID):
    """
    1. Fetch broadcast + audience filter
    2. Query customers matching filter (e.g., last_order_at >= 30 days ago)
    3. Filter to those with a telegram_chat_id
    4. Send messages via messenger service with 1-second delay between each
    5. Update sent_count / failed_count on broadcast record
    6. Set status to 'completed'
    """
```

---

## 7. Frontend Pages

### Shop Dashboard (existing + new)

| Page | Access | New? |
|------|--------|------|
| Login | All | No |
| Dashboard | All | Updated (pricing in table) |
| New Order | Agents + Owner | Updated (pricing, customer auto-fill) |
| Order Detail | Agents + Owner | Updated (payment, discount, receipt download) |
| Archive | Agents + Owner | No |
| **Customers** | Agents (if permitted) + Owner | **New** |
| **Customer Detail** | Agents (if permitted) + Owner | **New** |
| **Agents** | Owner only | **New** |
| **Analytics** | Owner only | **New** |
| **Broadcasts** | Owner only | **New** |
| Settings | Owner only | Updated (item prices, agent permissions) |

### Superadmin Dashboard (new app)

| Page | Description |
|------|-------------|
| Login | Superadmin auth |
| Shops | List all shops, create new |
| Shop Detail | View/edit shop, toggle features, set plan |
| Global Analytics | Cross-shop metrics |

---

## 8. Build Order (Implementation Sequence)

| Phase | Tasks | Dependencies |
|-------|-------|-------------|
| **16. Audit Trail** | Add `created_by`, `updated_by` to all models + base mixin | None |
| **17. Customer Management** | Customer model, phone_hash lookups, auto-fill, history, notes | Phase 16 |
| **18. Pricing & Billing** | Item prices in shop config, order subtotal/total/discount/payment fields | Phase 16 |
| **19. Receipt Generation** | PDF service, receipt download endpoint, frontend buttons | Phase 18 |
| **20. Agent Management** | Agent CRUD endpoints, per-agent permissions, owner UI | Phase 16 |
| **21. Feature Flags** | tenant_settings table, feature_flags service, middleware checks | Phase 16 |
| **22. Superadmin Dashboard** | Superadmin auth, shop CRUD, tenant settings UI | Phase 21 |
| **23. Analytics** | Analytics endpoints, chart data aggregation, Analytics page with charts | Phase 17, 18 |
| **24. Broadcast Messaging** | Broadcast model, background sender, audience filtering, Broadcasts page | Phase 17 |
| **25. Frontend Updates** | Update NewOrder (auto-fill, pricing), OrderDetail (payment, receipt), Dashboard (totals) | Phase 17, 18, 19 |
| **26. Testing** | Unit tests for pricing, feature flags, receipts. Integration tests for new endpoints | Phase 18-24 |
| **27. Polish** | Loading states, error handling, mobile responsiveness across all new pages | Phase 25 |
