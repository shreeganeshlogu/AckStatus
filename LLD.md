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
│   │   │   ├── base.py              ← declarative base, common mixins
│   │   │   ├── shop.py
│   │   │   ├── user.py
│   │   │   ├── order.py
│   │   │   └── order_status_log.py
│   │   │
│   │   ├── schemas/                 ← Pydantic request/response schemas
│   │   │   ├── __init__.py
│   │   │   ├── auth.py
│   │   │   ├── order.py
│   │   │   ├── shop.py
│   │   │   └── common.py
│   │   │
│   │   ├── routes/                  ← API route handlers
│   │   │   ├── __init__.py
│   │   │   ├── auth.py
│   │   │   ├── orders.py
│   │   │   ├── shop.py
│   │   │   └── internal.py          ← internal API for Messenger Service
│   │   │
│   │   ├── services/                ← Business logic layer
│   │   │   ├── __init__.py
│   │   │   ├── order_service.py
│   │   │   ├── encryption.py
│   │   │   ├── otp.py
│   │   │   ├── order_code.py
│   │   │   └── messenger_client.py  ← HTTP client to call Messenger Service
│   │   │
│   │   ├── middleware/
│   │   │   ├── __init__.py
│   │   │   └── auth.py              ← JWT verification dependency
│   │   │
│   │   ├── tasks/
│   │   │   ├── __init__.py
│   │   │   └── archive.py           ← auto-archive background job
│   │   │
│   │   └── db.py                    ← engine, session factory
│   │
│   └── tests/
│       ├── conftest.py
│       ├── test_orders.py
│       ├── test_auth.py
│       ├── test_encryption.py
│       └── test_otp.py
│
├── messenger/                         ← Node.js messaging microservice
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   ├── src/
│   │   ├── index.ts                   ← Express app entry
│   │   ├── config.ts                  ← env loading
│   │   ├── api.ts                     ← HTTP routes (POST /send, GET /health)
│   │   ├── inbound-handler.ts         ← rule-based message parsing + backend lookup
│   │   ├── channels/
│   │   │   ├── index.ts               ← channel registry
│   │   │   ├── base.ts               ← ChannelAdapter interface
│   │   │   ├── console.ts            ← dev: logs to stdout
│   │   │   ├── whatsapp.ts           ← Baileys adapter
│   │   │   ├── telegram.ts           ← grammY adapter
│   │   │   ├── slack.ts              ← Bolt adapter
│   │   │   └── discord.ts            ← discord.js adapter
│   │   └── types.ts
│   └── tests/
│       ├── inbound-handler.test.ts
│       └── api.test.ts
│
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── index.html
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── api/
│       │   └── client.ts             ← axios instance, auth interceptor
│       ├── pages/
│       │   ├── Login.tsx
│       │   ├── Dashboard.tsx          ← order list + daily stats
│       │   ├── NewOrder.tsx           ← create order form
│       │   ├── OrderDetail.tsx        ← view + advance status + pickup
│       │   ├── Archive.tsx            ← past orders
│       │   └── Settings.tsx           ← shop config
│       ├── components/
│       │   ├── OrderCard.tsx
│       │   ├── StatusStepper.tsx      ← visual step progress
│       │   ├── ProtectedRoute.tsx
│       │   └── Layout.tsx
│       ├── hooks/
│       │   └── useAuth.ts
│       ├── types/
│       │   └── index.ts
│       └── utils/
│           └── format.ts
│
└── nginx/                             ← optional reverse proxy config
    └── default.conf
```

---

## 2. Database Schema

### 2.1 shops

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | PK, default uuid4 | Shop unique identifier |
| `name` | VARCHAR(255) | NOT NULL | Shop display name |
| `phone` | VARCHAR(20) | | Shop contact number |
| `address` | TEXT | | Shop address |
| `steps` | JSONB | NOT NULL, default `'["Received","In Progress","Ready for Pickup"]'` | Ordered workflow steps |
| `item_types` | JSONB | NOT NULL, default `'["T-Shirt","Shirt","Pants","Shorts","Saree","Bedsheet","Towel","Blanket"]'` | Configurable item types for order item picker |
| `created_at` | TIMESTAMP WITH TZ | NOT NULL, default now() | |
| `updated_at` | TIMESTAMP WITH TZ | NOT NULL, auto-update | |

### 2.2 users

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | PK, default uuid4 | |
| `shop_id` | UUID | FK → shops.id, NOT NULL | |
| `username` | VARCHAR(100) | UNIQUE, NOT NULL | Login username |
| `password_hash` | VARCHAR(255) | NOT NULL | bcrypt hashed password |
| `role` | VARCHAR(20) | NOT NULL, default `'agent'` | `'owner'` or `'agent'` |
| `is_active` | BOOLEAN | NOT NULL, default true | Soft disable |
| `created_at` | TIMESTAMP WITH TZ | NOT NULL, default now() | |

### 2.3 orders

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | PK, default uuid4 | |
| `shop_id` | UUID | FK → shops.id, NOT NULL | |
| `order_code` | VARCHAR(10) | UNIQUE, NOT NULL | Human-readable code e.g. `ACK-7X3M` |
| `customer_phone` | BYTEA | NOT NULL | AES-256-GCM encrypted |
| `customer_name` | VARCHAR(255) | NOT NULL | Plaintext for fast search |
| `items` | JSONB | NULLABLE | Structured items `[{"type": "Shirt", "qty": 3}, ...]` |
| `items_note` | TEXT | | Special instructions / free text notes |
| `current_step` | INTEGER | NOT NULL, default 0 | Index into shop.steps array |
| `otp_hash` | VARCHAR(255) | NULLABLE | bcrypt hash of OTP, null if OTP disabled |
| `status` | VARCHAR(20) | NOT NULL, default `'active'` | `'active'`, `'completed'`, `'archived'` |
| `estimated_at` | TIMESTAMP WITH TZ | | Estimated completion time |
| `created_at` | TIMESTAMP WITH TZ | NOT NULL, default now() | |
| `updated_at` | TIMESTAMP WITH TZ | NOT NULL, auto-update | |
| `completed_at` | TIMESTAMP WITH TZ | | When marked completed |
| `archived_at` | TIMESTAMP WITH TZ | | When archived |

**Indexes:**
- `idx_orders_order_code` — UNIQUE on `order_code` (fast lookup for status checks)
- `idx_orders_shop_status` — on `(shop_id, status)` (dashboard listing)
- `idx_orders_created_at` — on `created_at` (archive job filtering)

### 2.4 order_status_log

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | PK, default uuid4 | |
| `order_id` | UUID | FK → orders.id, NOT NULL | |
| `from_step` | INTEGER | NOT NULL | Previous step index |
| `to_step` | INTEGER | NOT NULL | New step index |
| `changed_by` | UUID | FK → users.id, NOT NULL | Who made the change |
| `changed_at` | TIMESTAMP WITH TZ | NOT NULL, default now() | |

---

## 3. API Specification

### 3.1 Authentication

#### `POST /api/auth/login`

**Request:**
```json
{
  "username": "shopowner",
  "password": "securepass123"
}
```

**Response (200):**
```json
{
  "access_token": "eyJhbG...",
  "token_type": "bearer",
  "user": {
    "id": "uuid",
    "username": "shopowner",
    "role": "owner"
  }
}
```

**Response (401):**
```json
{
  "detail": "Invalid credentials"
}
```

**Token:** JWT with payload `{ sub: user_id, shop_id, role, exp }`. Expiry: 24 hours.

---

### 3.2 Orders

All order endpoints require `Authorization: Bearer <token>` header.

#### `POST /api/orders`

Create a new order.

**Request:**
```json
{
  "customer_phone": "9876543210",
  "customer_name": "Rahul Kumar",
  "items_note": "3 shirts, 2 pants, 1 bedsheet",
  "estimated_at": "2026-04-18T14:00:00Z"
}
```

**Processing:**
1. Validate phone format (10 digits)
2. Generate unique order code: `ACK-` + 4 alphanumeric chars (uppercase, no ambiguous chars like 0/O, 1/I/L)
3. Encrypt `customer_phone` and `customer_name` with AES-256
4. If `OTP_REQUIRED=true`: generate 6-digit OTP, bcrypt hash it, store hash
5. Save order with `current_step=0`, `status='active'`
6. Send WhatsApp acknowledgment via notification service
7. Return response

**Response (201):**
```json
{
  "id": "uuid",
  "order_code": "ACK-7X3M",
  "customer_name": "Rahul Kumar",
  "customer_phone": "9876543210",
  "items_note": "3 shirts, 2 pants, 1 bedsheet",
  "current_step": 0,
  "current_step_name": "Received",
  "total_steps": 4,
  "status": "active",
  "otp": "482159",
  "estimated_at": "2026-04-18T14:00:00Z",
  "created_at": "2026-04-17T10:00:00Z"
}
```

> **Note:** `otp` field is returned ONLY in the create response (for the agent to note/print). It is never stored in plaintext and never returned again. Field is absent if `OTP_REQUIRED=false`.

#### `GET /api/orders`

List orders for the shop.

**Query params:**
- `status` — filter by `active`, `completed`, `archived` (default: `active`)
- `page` — page number (default: 1)
- `per_page` — items per page (default: 20, max: 100)
- `search` — search by order code (plaintext search on `order_code` column)

**Response (200):**
```json
{
  "items": [
    {
      "id": "uuid",
      "order_code": "ACK-7X3M",
      "customer_name": "Rahul Kumar",
      "items_note": "3 shirts, 2 pants, 1 bedsheet",
      "current_step": 1,
      "current_step_name": "Washing",
      "total_steps": 4,
      "status": "active",
      "estimated_at": "2026-04-18T14:00:00Z",
      "created_at": "2026-04-17T10:00:00Z"
    }
  ],
  "total": 45,
  "page": 1,
  "per_page": 20
}
```

> **Note:** `customer_phone` is NOT returned in list responses to minimize decryption overhead. Only returned in detail view.

#### `GET /api/orders/{order_code}`

Get full order detail including decrypted phone.

**Response (200):**
```json
{
  "id": "uuid",
  "order_code": "ACK-7X3M",
  "customer_name": "Rahul Kumar",
  "customer_phone": "9876543210",
  "items_note": "3 shirts, 2 pants, 1 bedsheet",
  "current_step": 1,
  "current_step_name": "Washing",
  "total_steps": 4,
  "steps": ["Received", "Washing", "Drying", "Ready for Pickup"],
  "status": "active",
  "otp_required": true,
  "estimated_at": "2026-04-18T14:00:00Z",
  "created_at": "2026-04-17T10:00:00Z",
  "updated_at": "2026-04-17T11:30:00Z",
  "status_log": [
    {
      "from_step": 0,
      "to_step": 1,
      "from_step_name": "Received",
      "to_step_name": "Washing",
      "changed_by": "shopowner",
      "changed_at": "2026-04-17T11:30:00Z"
    }
  ]
}
```

#### `PATCH /api/orders/{order_code}/step`

Advance order to next step.

**Request:**
```json
{}
```

> No body needed — always advances by 1. Prevents skipping steps.

**Processing:**
1. Validate order exists and is `active`
2. Validate `current_step < total_steps - 1` (not already at last step)
3. Increment `current_step`
4. Create `order_status_log` entry
5. Send WhatsApp notification to customer
6. If now at last step, notification says "Ready for Pickup"

**Response (200):**
```json
{
  "order_code": "ACK-7X3M",
  "current_step": 2,
  "current_step_name": "Drying",
  "total_steps": 4,
  "message": "Status updated to: Drying (Step 3 of 4)"
}
```

**Response (400) — already at last step:**
```json
{
  "detail": "Order is already at the final step. Use pickup endpoint to complete."
}
```

#### `POST /api/orders/{order_code}/pickup`

Mark order as completed (pickup).

**Request (when OTP_REQUIRED=true):**
```json
{
  "otp": "482159"
}
```

**Request (when OTP_REQUIRED=false):**
```json
{}
```

**Processing:**
1. Validate order exists and is `active`
2. If `OTP_REQUIRED=true`: verify provided OTP against stored hash
3. Set `status='completed'`, `completed_at=now()`
4. Send WhatsApp confirmation: "Order ACK-7X3M completed. Thank you!"

**Response (200):**
```json
{
  "order_code": "ACK-7X3M",
  "status": "completed",
  "completed_at": "2026-04-18T16:00:00Z",
  "message": "Order marked as completed"
}
```

**Response (400) — wrong OTP:**
```json
{
  "detail": "Invalid OTP"
}
```

---

### 3.3 Shop Configuration

#### `GET /api/shop`

**Response (200):**
```json
{
  "id": "uuid",
  "name": "Quick Wash Laundry",
  "phone": "9998887770",
  "address": "123 Main Street",
  "steps": ["Received", "Washing", "Drying", "Ready for Pickup"],
  "otp_required": false,
  "auto_archive_days": 7
}
```

#### `PATCH /api/shop/steps`

Update workflow steps. Only allowed by `owner` role.

**Request:**
```json
{
  "steps": ["Received", "Washing", "Ironing", "Ready for Pickup"]
}
```

**Validation:**
- Minimum 2 steps required
- Maximum 10 steps
- Existing active orders remain on their current step index (no retroactive change)

**Response (200):**
```json
{
  "steps": ["Received", "Washing", "Ironing", "Ready for Pickup"],
  "message": "Steps updated. Active orders are not affected."
}
```

---

### 3.4 Internal Status Lookup (called by Messenger Service)

#### `GET /api/internal/status/{order_code}`

Called by the Messenger Service when a customer sends a status check message. Secured via `X-API-Key` header (shared secret).

**Response (200) — active order:**
```json
{
  "order_code": "ACK-7X3M",
  "status": "active",
  "current_step": 1,
  "current_step_name": "Washing",
  "total_steps": 4,
  "shop_name": "Quick Wash Laundry",
  "estimated_at": "2026-04-18T14:00:00Z"
}
```

**Response (200) — completed order:**
```json
{
  "order_code": "ACK-7X3M",
  "status": "completed",
  "current_step_name": "Ready for Pickup",
  "shop_name": "Quick Wash Laundry",
  "completed_at": "2026-04-18T16:00:00Z"
}
```

**Response (404):**
```json
{
  "detail": "Order not found"
}
```

---

### 3.5 Messenger Service API (Node.js :4000)

#### `POST /send`

Send an outbound message to a customer. Called by the Backend.

**Request:**
```json
{
  "channel": "whatsapp",
  "recipient": "919876543210",
  "message": "Your laundry has been received at Quick Wash Laundry.\nOrder ID: ACK-7X3M"
}
```

**Response (200):**
```json
{
  "success": true,
  "channel": "whatsapp",
  "message_id": "optional-provider-message-id"
}
```

**Response (400) — channel not enabled:**
```json
{
  "success": false,
  "error": "Channel 'telegram' is not enabled"
}
```

**Auth:** `X-API-Key` header with `MESSENGER_API_KEY`.

#### `GET /health`

**Response (200):**
```json
{
  "status": "ok",
  "channels": {
    "whatsapp": "connected",
    "telegram": "connected",
    "slack": "disconnected",
    "discord": "not_configured"
  }
}
```

#### Inbound Message Handling (no API — internal)

When a message arrives on any channel, the Messenger Service processes it internally:

1. Extract message text and sender identifier
2. Apply rule-based pattern matching:
   - Regex: `/^\s*status\s+([A-Z0-9]{3}-[A-Z0-9]{4})\s*$/i`
   - Match → call `GET http://backend:8000/api/internal/status/{code}`
   - Format response and reply on the same channel
3. No match → reply with help text:
   `"Send 'status <ORDER_CODE>' to check your order. Example: status ACK-7X3M"`

---

## 4. Service Layer Detail

### 4.1 Encryption Service (`services/encryption.py`)

```python
class EncryptionService:
    """AES-256-GCM encryption for PII fields."""

    def __init__(self, key: bytes):
        # key: 32-byte key from ENCRYPTION_KEY env var (base64 decoded)
        pass

    def encrypt(self, plaintext: str) -> bytes:
        # 1. Generate random 12-byte nonce
        # 2. Encrypt with AES-256-GCM
        # 3. Return nonce + ciphertext + tag as single bytes value
        pass

    def decrypt(self, data: bytes) -> str:
        # 1. Split nonce (12 bytes) + ciphertext + tag (16 bytes)
        # 2. Decrypt with AES-256-GCM
        # 3. Return plaintext string
        pass
```

**Why GCM?** Provides both encryption and authentication (tamper detection) in one pass.

### 4.2 OTP Service (`services/otp.py`)

```python
class OTPService:
    """Generate and verify OTPs."""

    def generate(self) -> tuple[str, str]:
        # Returns (plaintext_otp, bcrypt_hash)
        # OTP: 6 random digits
        pass

    def verify(self, plaintext: str, hashed: str) -> bool:
        # bcrypt.checkpw comparison
        pass
```

### 4.3 Order Code Generator (`services/order_code.py`)

```python
CHARSET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"  # no 0,1,O,I,L

def generate_order_code() -> str:
    # Returns "ACK-" + 4 random chars from CHARSET
    # Example: "ACK-7X3M"
    # Collision handling: retry if code exists in DB (unlikely with 30^4 = 810,000 combinations)
    pass
```

### 4.4 Messenger Client (`services/messenger_client.py`)

HTTP client that the Backend uses to send messages via the Messenger Service.

```python
import httpx
from app.config import settings

class MessengerClient:
    """HTTP client for the Messenger Service."""

    def __init__(self):
        self.base_url = settings.MESSENGER_URL  # e.g. "http://messenger:4000"
        self.api_key = settings.MESSENGER_API_KEY
        self.default_channel = settings.DEFAULT_CHANNEL  # e.g. "whatsapp"

    async def send_message(
        self, recipient: str, message: str, channel: str | None = None
    ) -> bool:
        """Send a message via the Messenger Service."""
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{self.base_url}/send",
                json={
                    "channel": channel or self.default_channel,
                    "recipient": recipient,
                    "message": message,
                },
                headers={"X-API-Key": self.api_key},
                timeout=10.0,
            )
            return response.status_code == 200 and response.json().get("success")
```

If `MESSENGER_URL` is not set (dev mode), falls back to console logging.

### 4.5 Notification Messages

Templates used by `order_service.py`:

**On order creation:**
```
Your laundry has been received at {shop_name}.
Order ID: {order_code}
{otp_line}
Estimated ready: {estimated_at}
Track status: send "status {order_code}" to this number.
```

**On status update:**
```
Order {order_code} update: {step_name} (Step {current} of {total})
```

**On ready for pickup (last step):**
```
Your laundry {order_code} is ready for pickup at {shop_name}!
{otp_line}
```

**On completion:**
```
Order {order_code} picked up. Thank you for choosing {shop_name}!
```

---

## 5. Authentication Detail

### JWT Structure

**Payload:**
```json
{
  "sub": "user-uuid",
  "shop_id": "shop-uuid",
  "role": "owner",
  "exp": 1713484800
}
```

**Flow:**
1. `POST /api/auth/login` → validate credentials → return JWT
2. All subsequent requests include `Authorization: Bearer <token>`
3. FastAPI dependency (`middleware/auth.py`) decodes and validates token
4. Expired/invalid token → 401 response

**Password hashing:** bcrypt with default rounds (12).

**Token expiry:** 24 hours (configurable via `JWT_EXPIRY_HOURS` env var).

---

## 6. Background Tasks

### Auto-Archive Job

```python
# tasks/archive.py

async def archive_old_orders():
    """
    Runs daily. Archives orders where:
    - status is 'active' or 'completed'
    - created_at < now() - AUTO_ARCHIVE_DAYS

    Sets status='archived', archived_at=now()
    """
    pass
```

**Scheduling:** Using APScheduler with AsyncIOScheduler, started in FastAPI lifespan event.

Runs at: `02:00 AM` daily (configurable).

---

## 7. Frontend Pages

### 7.1 Login (`/login`)

- Username + password form
- Stores JWT in localStorage
- Redirects to dashboard on success

### 7.2 Dashboard (`/`)

- Shows count of active orders at each step (summary cards)
- Table of active orders: order code, customer name, current step (visual stepper), created time, estimated time
- Search bar (by order code)
- "New Order" button
- Click row → OrderDetail page

### 7.3 New Order (`/orders/new`)

- Form: phone (required), name (required), items/notes (optional), estimated time (optional)
- On submit: shows success with order code and OTP (if enabled)
- Print/copy button for the acknowledgment

### 7.4 Order Detail (`/orders/:code`)

- Full order info with decrypted phone and name
- Visual step progress bar
- "Advance Status" button (disabled if at last step)
- "Mark as Picked Up" button (shows OTP input if OTP enabled)
- Status history log

### 7.5 Archive (`/archive`)

- Table of archived/completed orders
- Date range filter
- Search by order code

### 7.6 Settings (`/settings`)

- View/edit shop name, phone, address
- View/edit workflow steps
- Owner-only access

---

## 8. Environment Configuration

### `.env.example`

```env
# === Shop Configuration ===
SHOP_NAME="Quick Wash Laundry"
SHOP_PHONE="9998887770"
SHOP_ADDRESS="123 Main Street"
SHOP_STEPS='["Received","Washing","Drying","Ready for Pickup"]'

# === Security ===
ENCRYPTION_KEY=           # Generate: python -c "from cryptography.fernet import Fernet; import base64, os; print(base64.b64encode(os.urandom(32)).decode())"
JWT_SECRET=               # Generate: python -c "import secrets; print(secrets.token_hex(32))"
JWT_EXPIRY_HOURS=24
OTP_REQUIRED=false

# === Database ===
DATABASE_URL=postgresql+asyncpg://ackstatus:ackstatus@db:5432/ackstatus
POSTGRES_USER=ackstatus
POSTGRES_PASSWORD=ackstatus
POSTGRES_DB=ackstatus

# === Messenger Service ===
MESSENGER_URL=http://messenger:4000
MESSENGER_API_KEY=          # Generate: python -c "import secrets; print(secrets.token_hex(32))"
DEFAULT_CHANNEL=whatsapp
CHANNELS_ENABLED=whatsapp   # Comma-separated: whatsapp,telegram,slack,discord,console

# === WhatsApp (Baileys) ===
# Auth is via QR code on first run (interactive). Session persists in volume.

# === Telegram (optional) ===
# TELEGRAM_BOT_TOKEN=       # From @BotFather

# === Slack (optional) ===
# SLACK_BOT_TOKEN=
# SLACK_APP_TOKEN=          # For Socket Mode

# === Discord (optional) ===
# DISCORD_BOT_TOKEN=

# === Timezone ===
TIMEZONE=Asia/Kolkata    # All dates displayed in this timezone. Stored as UTC in DB.

# === Archive ===
AUTO_ARCHIVE_DAYS=7

# === App ===
BACKEND_PORT=8000
FRONTEND_PORT=3000
DEBUG=false

# === Default Admin (created on first run) ===
DEFAULT_ADMIN_USERNAME=admin
DEFAULT_ADMIN_PASSWORD=changeme123
```

---

## 9. Docker Compose Structure

```yaml
services:
  db:
    image: postgres:16-alpine
    volumes:
      - pgdata:/var/lib/postgresql/data
    environment:
      - POSTGRES_USER
      - POSTGRES_PASSWORD
      - POSTGRES_DB
    ports:
      - "5432:5432"

  backend:
    build: ./backend
    depends_on:
      - db
    environment:
      - DATABASE_URL
      - ENCRYPTION_KEY
      - JWT_SECRET
      - OTP_REQUIRED
      - MESSENGER_URL
      - MESSENGER_API_KEY
      - DEFAULT_CHANNEL
      - SHOP_NAME
      # ... all env vars
    ports:
      - "${BACKEND_PORT:-8000}:8000"

  messenger:
    build: ./messenger
    depends_on:
      - backend
    environment:
      - MESSENGER_API_KEY
      - CHANNELS_ENABLED
      - BACKEND_URL=http://backend:8000
      - TELEGRAM_BOT_TOKEN
      - SLACK_BOT_TOKEN
      - SLACK_APP_TOKEN
      - DISCORD_BOT_TOKEN
    volumes:
      - messenger_auth:/app/auth    # Persists WhatsApp session, etc.
    ports:
      - "${MESSENGER_PORT:-4000}:4000"

  frontend:
    build: ./frontend
    depends_on:
      - backend
    ports:
      - "${FRONTEND_PORT:-3000}:3000"

volumes:
  pgdata:
  messenger_auth:
```

---

## 10. Messenger Service Detail

### Channel Adapter Interface

```typescript
// channels/base.ts
export interface ChannelAdapter {
  name: string;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  sendMessage(recipient: string, message: string): Promise<{ messageId?: string }>;
  isConnected(): boolean;
  onMessage(handler: (msg: InboundMessage) => Promise<void>): void;
}

export interface InboundMessage {
  channel: string;        // "whatsapp" | "telegram" | "slack" | "discord"
  sender: string;         // phone number, user ID, etc.
  text: string;
  raw?: unknown;          // original message object from the library
}
```

### Channel Registry

```typescript
// channels/index.ts
const registry = new Map<string, ChannelAdapter>();

export function registerChannel(adapter: ChannelAdapter): void {
  registry.set(adapter.name, adapter);
}

export function getChannel(name: string): ChannelAdapter | undefined {
  return registry.get(name);
}

export function getAllChannels(): ChannelAdapter[] {
  return [...registry.values()];
}
```

Channels are activated at startup based on `CHANNELS_ENABLED` env var. Missing credentials for an enabled channel → warning log + skip.

### Inbound Handler (Rule-Based)

```typescript
// inbound-handler.ts
const STATUS_PATTERN = /^\s*status\s+([A-Z0-9]{3}-[A-Z0-9]{4})\s*$/i;

export async function handleInbound(msg: InboundMessage): Promise<string> {
  const match = msg.text.match(STATUS_PATTERN);

  if (!match) {
    return `Send "status <ORDER_CODE>" to check your order.\nExample: status ACK-7X3M`;
  }

  const orderCode = match[1].toUpperCase();
  const response = await fetch(
    `${BACKEND_URL}/api/internal/status/${orderCode}`,
    { headers: { "X-API-Key": MESSENGER_API_KEY } }
  );

  if (response.status === 404) {
    return `Order ${orderCode} not found. Please check your order code.`;
  }

  const data = await response.json();

  if (data.status === "active") {
    return `Order ${orderCode}: ${data.current_step_name} (Step ${data.current_step + 1} of ${data.total_steps})\nShop: ${data.shop_name}`;
  }

  if (data.status === "completed") {
    return `Order ${orderCode} was completed on ${data.completed_at}.\nThank you for choosing ${data.shop_name}!`;
  }

  return `Order ${orderCode} has been archived.`;
}
```

### WhatsApp Adapter (Baileys)

```typescript
// channels/whatsapp.ts
import makeWASocket, { useMultiFileAuthState } from 'baileys';

export class WhatsAppAdapter implements ChannelAdapter {
  name = 'whatsapp';
  private sock: ReturnType<typeof makeWASocket> | null = null;
  private messageHandler: ((msg: InboundMessage) => Promise<void>) | null = null;

  async connect(): Promise<void> {
    const { state, saveCreds } = await useMultiFileAuthState('./auth/whatsapp');
    this.sock = makeWASocket({ auth: state });
    this.sock.ev.on('creds.update', saveCreds);
    this.sock.ev.on('messages.upsert', ({ messages }) => {
      // Parse and forward to inbound handler
    });
  }

  async sendMessage(recipient: string, message: string) {
    const jid = `${recipient}@s.whatsapp.net`;
    await this.sock!.sendMessage(jid, { text: message });
    return {};
  }

  // ... isConnected, disconnect, onMessage
}
```

---

## 11. Error Handling Strategy

### Backend API Errors

| Scenario | HTTP Code | Response |
|----------|-----------|----------|
| Invalid credentials | 401 | `{"detail": "Invalid credentials"}` |
| Expired/missing token | 401 | `{"detail": "Token expired"}` |
| Invalid/missing API key (internal) | 401 | `{"detail": "Invalid API key"}` |
| Insufficient role | 403 | `{"detail": "Owner access required"}` |
| Order not found | 404 | `{"detail": "Order not found"}` |
| Invalid OTP | 400 | `{"detail": "Invalid OTP"}` |
| Already at last step | 400 | `{"detail": "Order is already at the final step"}` |
| Order not active | 400 | `{"detail": "Order is not active"}` |
| Messenger unreachable | 502 | `{"detail": "Messaging service unavailable"}` |
| Validation error | 422 | Pydantic default validation errors |
| Server error | 500 | `{"detail": "Internal server error"}` |

### Messenger Service Errors

| Scenario | HTTP Code | Response |
|----------|-----------|----------|
| Channel not enabled | 400 | `{"success": false, "error": "Channel not enabled"}` |
| Channel disconnected | 503 | `{"success": false, "error": "Channel disconnected"}` |
| Invalid API key | 401 | `{"success": false, "error": "Unauthorized"}` |
| Send failed | 500 | `{"success": false, "error": "Failed to deliver message"}` |

**Resilience:** If the Messenger Service is down, the Backend still works fully (dashboard, order management). Notifications queue up or fail silently with a warning log. No customer-facing degradation on the dashboard side.

---

## 12. Build Order (Implementation Sequence)

| Phase | Tasks | Dependencies |
|-------|-------|-------------|
| **1. Skeleton** | Project structure, docker-compose, .env.example, FastAPI app, React app, Messenger app | None |
| **2. Database** | SQLAlchemy models, Alembic migrations, DB connection | Phase 1 |
| **3. Services** | Encryption, OTP, order code generator, messenger client (console fallback) | Phase 1 |
| **4. Auth** | User model, login endpoint, JWT middleware, default admin seeding | Phase 2 |
| **5. Order API** | Create, list, detail, advance step, pickup, internal status endpoint | Phase 2, 3, 4 |
| **6. Messenger - Core** | Express app, channel registry, channel adapter interface, console adapter, HTTP API (POST /send, GET /health) | Phase 1 |
| **7. Messenger - Inbound** | Rule-based inbound handler, backend status lookup integration | Phase 5, 6 |
| **8. Messenger - WhatsApp** | Baileys adapter (send + receive) | Phase 6, 7 |
| **9. Frontend - Auth** | Login page, auth context, protected routes, API client | Phase 4 |
| **10. Frontend - Orders** | Dashboard, new order, order detail, archive pages | Phase 5, 9 |
| **11. Frontend - Settings** | Settings page, step configuration | Phase 5, 9 |
| **12. Background Jobs** | Auto-archive scheduler | Phase 2 |
| **13. Messenger - Extra Channels** | Telegram (grammY), Slack (Bolt), Discord (discord.js) adapters | Phase 8 |
| **14. Testing** | Unit tests for services, integration tests for API, messenger handler tests | Phase 5, 7 |
| **15. Polish** | Error handling, loading states, mobile responsiveness | Phase 10, 11 |
