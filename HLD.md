# AckStatus - High-Level Design

## 1. Overview

AckStatus is a lightweight order acknowledgment and status tracking system for small shops. Customers receive notifications (via Telegram, with support for WhatsApp/Slack/Discord) about their order status and can check progress anytime without visiting the shop.

**Primary use case:** Laundry shops replacing physical token systems with digital status tracking.

**Deployment model:** Single-tenant. One instance per shop, containerized, independently deployable.

---

## 2. Actors

| Actor | Interface | Description |
|-------|-----------|-------------|
| Shop Owner | Web Dashboard | Configures shop settings, manages agents, views reports |
| Shop Agent | Web Dashboard | Creates orders, updates status, handles pickup |
| Customer | WhatsApp / Telegram / Slack / Discord | Receives notifications, checks order status |
| System | Background Jobs | Auto-archives old orders, sends notifications |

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
Enters: phone (required), name (required), items/notes (optional), estimated time (optional)
        │
        ▼
System generates unique Order ID (e.g., ACK-7X3M)
        │
        ▼
[If OTP_REQUIRED=true] System generates 6-digit OTP, stores hash
        │
        ▼
System sends acknowledgment to customer (via Telegram/configured channel):
  - Order ID
  - Shop name
  - OTP (if enabled)
  - Estimated completion time
  - Instructions to check status
        │
        ▼
Order status set to Step 1 (e.g., "Received")
```

### 3.2 Status Updates (Shop Side)

```
Shop Agent opens dashboard
        │
        ▼
Views list of active orders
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
Customer sends message to bot: "status ACK-7X3M"
        │
        ▼
System looks up order by code
        │
        ▼
System replies: "Order ACK-7X3M: Washing (Step 2 of 4)"
```

### 3.4 Pickup

```
Customer arrives at shop
        │
        ▼
Shop Agent enters Order ID on dashboard
        │
        ▼
[If OTP_REQUIRED=true]
  → Customer provides OTP
  → System verifies OTP hash
  → If mismatch: reject
        │
        ▼
[If OTP_REQUIRED=false]
  → Shop owner verifies customer identity personally
        │
        ▼
Order marked as "Completed"
        │
        ▼
Order moves to archive after confirmation
```

### 3.5 Auto-Archive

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
┌──────────────────────────────────────────────────────────────────┐
│                         DOCKER COMPOSE                           │
│                                                                  │
│  ┌────────────┐    ┌────────────────┐    ┌────────────┐          │
│  │  Frontend   │───▶│    Backend     │───▶│ PostgreSQL │          │
│  │  (React)    │    │   (FastAPI)    │    │            │          │
│  │  :3000      │    │   :8000        │    │  :5432     │          │
│  └────────────┘    └───────┬────────┘    └────────────┘          │
│                            │                                     │
│                            ▼                                     │
│                   ┌────────────────┐                             │
│                   │   Messenger    │  ← Node.js microservice     │
│                   │   Service      │                             │
│                   │   :4000        │                             │
│                   └───────┬────────┘                             │
│                           │                                      │
│              ┌────────────┼────────────┬──────────────┐          │
│              ▼            ▼            ▼              ▼          │
│        ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐     │
│        │ WhatsApp │ │ Telegram │ │  Slack   │ │ Discord  │     │
│        │ (Baileys)│ │ (grammY) │ │  (Bolt)  │ │(discord. │     │
│        │          │ │          │ │          │ │   js)    │     │
│        └──────────┘ └──────────┘ └──────────┘ └──────────┘     │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility |
|-----------|---------------|
| **Frontend (React + Vite)** | Shop dashboard SPA — order management, status updates, pickup verification, settings |
| **Backend (FastAPI)** | REST API, business logic, encryption/decryption of PII, JWT auth, background scheduling |
| **PostgreSQL** | Persistent storage with encrypted PII columns (phone, name) |
| **Messenger Service (Node.js)** | Lightweight messaging microservice. Handles outbound messages (send) and inbound messages (receive + rule-based reply). Uses the same libraries as NanoClaw: Baileys (WhatsApp), grammY (Telegram), Bolt (Slack), discord.js (Discord). No AI — purely rule-based pattern matching for inbound status checks. |
| **Background Scheduler** | Auto-archive job running daily |

---

## 5. Tech Stack

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| Backend | Python 3.12 + FastAPI | Fast development, excellent library ecosystem for encryption |
| ORM | SQLAlchemy 2.0 | Mature, async support, good migration tooling |
| Migrations | Alembic | Standard for SQLAlchemy projects |
| Database | PostgreSQL 16 | Reliable, JSONB support for flexible step config |
| Frontend | React 18 + Vite + TypeScript | Simple SPA, fast build tooling |
| Auth | JWT (access tokens) | Stateless, simple for single-tenant |
| Encryption | AES-256 (cryptography lib) | Industry standard for data at rest |
| OTP Hashing | bcrypt | One-way hash, standard for secrets |
| Containerization | Docker Compose | Single command deployment, easy cloning per shop |
| Messenger Service | Node.js + TypeScript | Same runtime as underlying channel libraries (Baileys, grammY, Bolt, discord.js) — no bridging overhead |
| WhatsApp | Baileys (via Messenger Service) | Same library NanoClaw uses, free, no API costs |
| Telegram | grammY (via Messenger Service) | Lightweight Telegram Bot API framework |
| Slack | Bolt (via Messenger Service) | Official Slack SDK, Socket Mode (no public URL needed) |
| Discord | discord.js (via Messenger Service) | Standard Discord bot library |

---

## 6. Security Approach

| Concern | Approach |
|---------|----------|
| Phone numbers at rest | AES-256-GCM column-level encryption in application layer |
| Customer names | Stored as plaintext for fast search (names alone are not uniquely identifying PII) |
| OTP storage | bcrypt hashed, never stored in plaintext |
| Encryption key | Stored in environment variable, never in code or DB |
| Dashboard auth | Username + password (bcrypt hashed), JWT access tokens |
| API security | All endpoints behind JWT auth except messenger internal API |
| Messenger ↔ Backend | Internal API secured via shared secret (`MESSENGER_API_KEY`) |
| HTTPS | Handled at reverse proxy / deployment level |

---

## 7. Configuration Strategy

All shop-specific configuration lives in `.env`:

| Config | Purpose | Example |
|--------|---------|---------|
| `SHOP_NAME` | Displayed in notifications | `"Quick Wash Laundry"` |
| `SHOP_STEPS` | Workflow steps (JSON array) | `'["Received","Washing","Drying","Ready"]'` |
| `OTP_REQUIRED` | Toggle OTP verification at pickup | `false` |
| `AUTO_ARCHIVE_DAYS` | Days before auto-archiving | `7` |
| `ENCRYPTION_KEY` | AES-256 key for PII | `<32-byte base64>` |
| `MESSENGER_URL` | Messenger service URL | `http://messenger:4000` |
| `MESSENGER_API_KEY` | Shared secret for backend ↔ messenger | `<random>` |
| `CHANNELS_ENABLED` | Which channels to activate | `console,telegram` |
| `TIMEZONE` | Shop timezone for all displayed dates | `Asia/Kolkata` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://...` |

**Cloning for a new shop** = copy repo + update `.env` + deploy container.

---

## 8. Messenger Service Design

A lightweight Node.js microservice that handles all channel communication. Uses the same libraries as NanoClaw (Baileys, grammY, Bolt, discord.js) but with **zero AI** — purely rule-based message handling.

### Architecture

```
                    ┌─────────────────────────────────┐
                    │       Messenger Service          │
                    │         (Node.js)                │
                    │                                  │
  Backend ────────▶ │  HTTP API (:4000)                │
  (send requests)   │    POST /send                    │
                    │    GET  /health                   │
                    │                                  │
                    │  Channel Registry                │
                    │    ├── WhatsApp (Baileys)        │
                    │    ├── Telegram (grammY)         │
                    │    ├── Slack (Bolt)              │
                    │    └── Discord (discord.js)      │
                    │                                  │
  Backend ◀──────── │  Inbound Handler                 │
  (webhook POST)    │    Rule-based pattern matching   │
                    │    "status ACK-7X3M" → lookup    │
                    └─────────────────────────────────┘
```

### Communication Flow

**Outbound (Backend → Messenger → Customer):**
1. Backend calls `POST http://messenger:4000/send` with `{ channel, recipient, message }`
2. Messenger routes to the correct channel adapter
3. Channel adapter delivers the message

**Inbound (Customer → Messenger → Backend → Messenger → Customer):**
1. Customer sends a message on any channel
2. Messenger receives it via channel listener
3. Messenger applies rule-based parsing (regex: `status <ORDER_CODE>`)
4. Messenger calls `GET http://backend:8000/api/internal/status/{code}` to look up the order
5. Messenger formats the response and replies on the same channel
6. Unrecognized messages get a help text reply

### Channel Adapters

Each channel is a pluggable adapter activated via `CHANNELS_ENABLED` env var:

| Channel | Library | Auth Method | Free? |
|---------|---------|-------------|-------|
| WhatsApp | Baileys | QR code / pairing code | Yes (personal number) |
| Telegram | grammY | Bot token from @BotFather | Yes |
| Slack | Bolt | Bot token + Socket Mode | Yes (free workspace) |
| Discord | discord.js | Bot token from Developer Portal | Yes |
| Console | built-in | None | Yes (dev only) |

**Adding a new channel** = implement the adapter interface + add to registry. No backend changes needed.

### Why a Separate Microservice?

- **Language alignment**: Baileys, grammY, Bolt, discord.js are all JavaScript/TypeScript libraries. Running them in Node.js is natural; wrapping them in Python would be fragile.
- **Isolation**: If WhatsApp disconnects or a channel crashes, the backend + dashboard stay up.
- **Simplicity**: The messenger does one thing — send and receive messages. The backend does everything else.
- **Reusability**: The messenger service could be reused for other projects beyond AckStatus.

---

## 9. Deployment Model

```
Per shop deployment:

  Server / VPS
  ├── docker-compose.yml
  ├── .env (shop-specific config)
  └── Containers:
      ├── ackstatus-frontend   (port 3000)
      ├── ackstatus-backend    (port 8000)
      ├── ackstatus-messenger  (port 4000)
      └── ackstatus-db         (port 5432, volume-mounted)
```

- Each shop gets its own isolated stack
- No shared database or infrastructure between shops
- Scaling: vertical (bigger server) is sufficient for 100+ orders/day
