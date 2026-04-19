# AckStatus - High-Level Design

## 1. Overview

AckStatus is an order acknowledgment, status tracking, and billing system for small shops. Customers receive real-time notifications (via Telegram, with support for WhatsApp/Slack/Discord) about their order status. Shop owners manage orders, pricing, customers, and agents through a web dashboard.

**Primary use case:** Laundry shops replacing physical token systems with digital status tracking and billing.

**Deployment model:** Single-tenant per shop (clone + deploy). Architecture is designed for future multi-tenant migration with a superadmin dashboard.

---

## 2. Actors

| Actor | Interface | Description |
|-------|-----------|-------------|
| Superadmin | Superadmin Dashboard | Platform owner. Manages shops/tenants, controls feature flags per shop, sets plan limits |
| Shop Owner | Shop Dashboard | Configures shop settings, manages agents + permissions, views analytics, sends broadcasts |
| Shop Agent | Shop Dashboard | Creates orders, updates status, handles pickup (permissions controlled by owner) |
| Customer | Telegram / WhatsApp / Slack / Discord | Receives notifications, checks order status, receives broadcasts |
| System | Background Jobs | Auto-archives old orders, sends scheduled broadcasts |

---

## 3. Core Workflows

### 3.1 Customer Drop-off

```
Customer arrives at shop
        │
        ▼
Shop Agent opens dashboard
        │
        ▼
Enters: phone (required), name (required)
  → If returning customer: auto-fills name, shows order history
  → Selects items from item picker (Shirt x3, Pants x2, etc.)
  → Adds special instructions (optional)
  → Sets estimated completion time (quick-pick or custom)
        │
        ▼
System generates unique Order ID (e.g., ACK-7X3M)
System auto-calculates order total from item prices
        │
        ▼
[If OTP_REQUIRED enabled] System generates 6-digit OTP, stores hash
        │
        ▼
System sends acknowledgment to customer (via Telegram/configured channel):
  - Order ID, Shop name, Items + Total, OTP (if enabled)
  - Estimated completion time
  - Instructions to check status
        │
        ▼
Order status set to Step 1 (e.g., "Received")
Receipt available for download (PDF) with QR code
```

### 3.2 Status Updates (Shop Side)

```
Shop Agent opens dashboard
        │
        ▼
Views list of active orders (searchable by name/code, filterable by step/date)
        │
        ▼
Selects an order → Advances to next step
        │
        ▼
System sends push notification to customer:
  "Order ACK-7X3M: Now at 'Washing' (Step 2 of 4)"
        │
        ▼
[On final step] System sends:
  "Your laundry ACK-7X3M is ready for pickup!"
```

### 3.3 Status Check (Customer Side)

```
Customer sends message to bot: "status" or "status ACK-7X3M"
        │
        ▼
[If "status" with no code]
  → System looks up all active orders for this customer's chat_id
  → If 1 order: shows full status
  → If multiple: shows list
        │
        ▼
[If "status ACK-7X3M"]
  → System looks up specific order
  → Replies with current status
```

### 3.4 Pickup & Payment

```
Customer arrives at shop
        │
        ▼
Shop Agent enters Order ID on dashboard
        │
        ▼
[If OTP enabled] → Customer provides OTP → System verifies
        │
        ▼
Agent records payment: amount, method (cash/UPI/card), discount (if any)
        │
        ▼
Order marked as "Completed"
        │
        ▼
Final receipt available (PDF) with payment details
System sends completion notification to customer
```

### 3.5 Broadcast Messaging

```
Owner opens Broadcast page
        │
        ▼
Selects audience: last 30 / 60 / 90 days / custom range
        │
        ▼
Types message (e.g., "20% off this weekend!")
        │
        ▼
System sends to all matching customers in background (non-blocking)
        │
        ▼
Owner sees delivery status: "Sent 45/50, 5 failed"
```

### 3.6 Auto-Archive

```
Background job runs daily
        │
        ▼
Finds orders older than AUTO_ARCHIVE_DAYS (default: 7)
  that are still active or completed
        │
        ▼
Marks them as "archived"
```

---

## 4. Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                            DOCKER COMPOSE                              │
│                                                                        │
│  ┌───────────────┐  ┌────────────┐  ┌────────────────┐  ┌──────────┐  │
│  │  Superadmin    │  │  Frontend   │  │    Backend     │  │PostgreSQL│  │
│  │  Dashboard     │  │  (React)    │──▶  (FastAPI)    │──▶          │  │
│  │  (React)       │  │  :3000      │  │  :8000        │  │  :5432   │  │
│  │  :3001         │──▶             │  └──────┬────────┘  └──────────┘  │
│  └───────────────┘  └────────────┘          │                          │
│                                              ▼                          │
│                                     ┌────────────────┐                 │
│                                     │   Messenger    │                 │
│                                     │   Service      │                 │
│                                     │   :4000        │                 │
│                                     └───────┬────────┘                 │
│                                             │                          │
│                                ┌────────────┼────────────┐             │
│                                ▼            ▼            ▼             │
│                          ┌──────────┐ ┌──────────┐ ┌──────────┐       │
│                          │ Telegram │ │  Slack   │ │ Discord  │       │
│                          │ (grammY) │ │  (Bolt)  │ │(discord. │       │
│                          │          │ │          │ │   js)    │       │
│                          └──────────┘ └──────────┘ └──────────┘       │
│                                                                        │
└─────────────────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility |
|-----------|---------------|
| **Superadmin Dashboard (React)** | Tenant management, feature flags per shop, plan/tier control, global analytics |
| **Shop Frontend (React + Vite)** | Shop dashboard — orders, billing, customers, agents, analytics, broadcasts, settings |
| **Backend (FastAPI)** | REST API, business logic, encryption, JWT auth, feature flag enforcement, PDF generation, background jobs |
| **PostgreSQL** | Persistent storage with encrypted PII, audit trail on all tables |
| **Messenger Service (Node.js)** | Multi-channel messaging — outbound notifications, inbound status checks, broadcast delivery |
| **Background Scheduler** | Auto-archive, scheduled broadcasts |

---

## 5. Tech Stack

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| Backend | Python 3.12 + FastAPI | Fast development, excellent library ecosystem |
| ORM | SQLAlchemy 2.0 | Mature, async support, good migration tooling |
| Migrations | Alembic | Standard for SQLAlchemy, proper schema versioning |
| Database | PostgreSQL 16 | Reliable, JSONB for flexible config, full-text search |
| Shop Frontend | React 18 + Vite + TypeScript | Simple SPA, fast build tooling |
| Superadmin Frontend | React 18 + Vite + TypeScript | Separate app, same stack |
| Auth | JWT (access tokens) | Stateless, role-based (superadmin / owner / agent) |
| Encryption | AES-256-GCM (cryptography lib) | Industry standard for phone numbers at rest |
| PDF Generation | ReportLab or WeasyPrint | Receipt/invoice PDF generation |
| Charts | Recharts or Chart.js | Analytics visualizations |
| Containerization | Docker Compose | Single command deployment |
| Messenger Service | Node.js + TypeScript | Native runtime for channel libraries |
| Telegram | grammY | Lightweight Telegram Bot API framework |

---

## 6. Security Approach

| Concern | Approach |
|---------|----------|
| Phone numbers at rest | AES-256-GCM column-level encryption in application layer |
| Customer names | Stored as plaintext for fast search |
| OTP storage | bcrypt hashed, never stored in plaintext |
| Encryption key | Stored in environment variable, never in code or DB |
| Dashboard auth | Username + password (bcrypt hashed), JWT access tokens |
| Role-based access | Three roles: superadmin, owner, agent. Per-agent permissions configurable by owner |
| API security | All endpoints behind JWT auth except messenger internal API |
| Messenger ↔ Backend | Internal API secured via shared secret (`MESSENGER_API_KEY`) |
| Audit trail | All tables have `created_by`, `created_at`, `updated_by`, `updated_at` |
| Feature flags | Two-level: superadmin sets ceiling per shop, owner configures within ceiling |
| HTTPS | Handled at reverse proxy / deployment level |

---

## 7. Configuration Strategy

### Two-Level Feature Flags

```
Superadmin sets what a shop CAN use (tenant_settings table)
        ↓
Owner configures what IS active + what agents can access (shop_settings JSONB)
        ↓
Agent sees only what they're allowed to
```

Feature flags are stored as JSONB in the database, modifiable at runtime without restart.

### Toggleable Features

| Feature | Controlled By | Default |
|---------|--------------|---------|
| OTP at pickup | Superadmin + Owner | Off |
| Pricing/billing | Superadmin | On |
| Discounts (percentage) | Superadmin | On |
| Discounts (flat) | Superadmin | On |
| Discounts (per-item) | Superadmin | Off |
| Receipt generation | Superadmin | On |
| Customer history | Superadmin | On |
| Analytics | Superadmin | On |
| Broadcast messaging | Superadmin | On |
| Telegram notifications | Superadmin | On |
| Agent management | Superadmin | On |

### Environment Config (.env)

| Config | Purpose | Example |
|--------|---------|---------|
| `SHOP_NAME` | Displayed in notifications | `"Quick Wash Laundry"` |
| `SHOP_STEPS` | Workflow steps (JSON array) | `'["Received","Washing","Drying","Ready"]'` |
| `ENCRYPTION_KEY` | AES-256 key for PII | `<32-byte base64>` |
| `MESSENGER_URL` | Messenger service URL | `http://messenger:4000` |
| `MESSENGER_API_KEY` | Shared secret for backend ↔ messenger | `<random>` |
| `CHANNELS_ENABLED` | Which channels to activate | `console,telegram` |
| `TIMEZONE` | Shop timezone for all displayed dates | `Asia/Kolkata` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://...` |
| `SUPERADMIN_SECRET` | JWT secret for superadmin auth | `<random>` |

---

## 8. Pricing & Billing Design

### Item Pricing

- Each item type has a configurable price set by the shop owner
- `item_types` on shop stores: `[{"name": "Shirt", "price": 30}, {"name": "Saree", "price": 100}]`
- Order total auto-calculated: sum of (qty × price) for each item

### Discounts (Toggleable by Superadmin)

- **Percentage discount**: 10% off total
- **Flat discount**: INR 50 off
- **Per-item discount**: Waive charge for specific item (e.g., stained shirt, no charge)

### Payment Tracking

- Payment status: `unpaid` / `partial` / `paid`
- Payment method: `cash` / `upi` / `card` / `other`
- Payment recorded at pickup or anytime before

---

## 9. Customer Management

- **Customer table**: phone (encrypted), name, notes, first_order_at, last_order_at, total_orders
- **Returning customer detection**: When agent enters phone number, system checks for existing customer → auto-fills name, shows history
- **Customer notes**: Shop can add notes ("prefers extra starch", "VIP")
- **Order history**: Full list of past orders per customer
- **Broadcast targeting**: Filter customers by last order date range

---

## 10. Messenger Service Design

Same architecture as before — lightweight Node.js microservice with pluggable channel adapters. Extended with:

- **Broadcast endpoint**: `POST /broadcast` — sends a message to a list of chat_ids in background
- **Delivery tracking**: Returns send success/failure per recipient
- **Rate limiting**: 1-second delay between messages to avoid platform throttling

---

## 11. Superadmin Dashboard

Separate React app (:3001) for platform management.

### Pages

| Page | Description |
|------|-------------|
| Login | Superadmin auth (separate JWT) |
| Shops | List all shops, create/edit/disable shops |
| Shop Detail | View shop config, orders, agents. Toggle features. Set plan tier |
| Tenant Settings | Per-shop feature flags (JSONB editor) |
| Global Analytics | Orders across all shops, active shops, revenue |

### Tenant Settings Table

| Field | Type | Description |
|-------|------|-------------|
| `shop_id` | UUID FK | Which shop |
| `features_enabled` | JSONB | `{"pricing": true, "discounts_pct": true, "discounts_flat": true, "discounts_item": false, "analytics": true, "broadcasts": true, "receipts": true, "customer_history": true, "otp": false}` |
| `max_agents` | INT | Max agents this shop can have |
| `max_orders_per_day` | INT | Optional daily limit (0 = unlimited) |
| `plan` | VARCHAR | `"basic"` / `"standard"` / `"premium"` |

---

## 12. Analytics (Owner-Only, Toggleable)

| Metric | Chart Type |
|--------|-----------|
| Orders per day/week/month | Line/bar chart |
| Revenue per day/week/month | Line/bar chart |
| Average time from received to ready | Single number + trend |
| Most popular items | Horizontal bar chart |
| Busiest hours | Heatmap or bar chart |
| Agent activity | Table (who processed how many orders) |

Time range filter: Today / This Week / This Month / Custom range.

---

## 13. Agent Management

- Owner creates/edits/disables agents from the dashboard
- Each agent has individual login credentials
- Per-agent permissions (configurable by owner):

| Permission | Description | Default |
|-----------|-------------|---------|
| `can_create_orders` | Create new orders | On |
| `can_advance_status` | Move orders to next step | On |
| `can_handle_pickup` | Complete orders at pickup | On |
| `can_apply_discounts` | Apply discounts to orders | Off |
| `can_view_customer_history` | See customer past orders | On |
| `can_view_phone` | See decrypted phone numbers | On |

- Audit: Every action tracked with `created_by` / `updated_by`
- Owner sees agent activity in analytics

---

## 14. Receipt Generation

### Two Receipt Moments

1. **At order creation** — Items, quantities, prices, total, QR code (Telegram deep link), estimated completion
2. **At pickup/completion** — Same + payment details, discount applied, completion date

### Format

- Generated as PDF server-side
- Downloadable from dashboard (button on order detail + order creation success screen)
- Contains: shop name/address/phone, order code, customer name, items table, total, discount, payment, QR code, date/time

---

## 15. Audit Trail

All database tables include:

| Column | Type | Description |
|--------|------|-------------|
| `created_at` | TIMESTAMP WITH TZ | When record was created |
| `created_by` | UUID FK → users | Who created it |
| `updated_at` | TIMESTAMP WITH TZ | Last update time |
| `updated_by` | UUID FK → users | Who last updated it |

---

## 16. Deployment Model

```
Per shop deployment (current):

  Server / VPS
  ├── docker-compose.yml
  ├── .env (shop-specific config)
  └── Containers:
      ├── ackstatus-superadmin  (port 3001)
      ├── ackstatus-frontend    (port 3000)
      ├── ackstatus-backend     (port 8000)
      ├── ackstatus-messenger   (port 4000)
      └── ackstatus-db          (port 5432, volume-mounted)
```

Future multi-tenant: single backend instance serves all shops, isolated by `shop_id` on every query.
