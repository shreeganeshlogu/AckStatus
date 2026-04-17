# AckStatus

A simple order tracking system for small shops. Customers get real-time status updates on Telegram instead of calling the shop or making wasted trips.

Built for a laundry shop, but works for any business that takes orders and delivers later.

## How it works

1. Customer drops off laundry
2. Shop agent creates an order on the dashboard
3. Customer scans a QR code to connect on Telegram
4. Shop advances the order through steps (Received → Washing → Drying → Ready)
5. Customer gets a Telegram notification at each step
6. Customer can also message the bot anytime to check status

## What's inside

- **Dashboard** — Create orders, track status, search by name/code, filter by step/date
- **Telegram Bot** — Sends notifications, responds to status checks, no app install needed
- **Item Picker** — Configurable item types with quantities (shirts, pants, sarees, etc.)
- **QR Deep Links** — Customer scans QR → Telegram opens → bot registers them automatically
- **Encrypted Phone Numbers** — Customer phone numbers are AES-256 encrypted in the database

## Tech stack

| Component | Technology |
|-----------|-----------|
| Backend | Python, FastAPI, SQLAlchemy, PostgreSQL |
| Frontend | React, TypeScript, Vite |
| Messenger | Node.js, grammY (Telegram), Express |
| Infrastructure | Docker Compose |

## Quick start

```bash
# Clone
git clone https://github.com/shreeganeshlogu/AckStatus.git
cd AckStatus

# Copy env and fill in your values
cp .env.example .env
# Edit .env — set ENCRYPTION_KEY, JWT_SECRET, MESSENGER_API_KEY, TELEGRAM_BOT_TOKEN

# Run
docker compose up -d

# Open
# Dashboard: http://localhost:3000
# Login: admin / changeme123
```

## Configuration

Everything is in `.env`. Key settings:

- `SHOP_NAME` — Your shop's name
- `SHOP_STEPS` — Workflow steps as JSON array
- `TELEGRAM_BOT_TOKEN` — From @BotFather on Telegram
- `TELEGRAM_BOT_USERNAME` — Your bot's username
- `OTP_REQUIRED` — Set to `true` if you want OTP verification at pickup
- `TIMEZONE` — Defaults to `Asia/Kolkata`

Item types and workflow steps are also configurable from the Settings page in the dashboard.

## Deployment

Each shop gets its own instance. To deploy for a new client:

1. Clone the repo
2. Update `.env` with shop-specific values
3. Create a new Telegram bot via @BotFather
4. Run `docker compose up -d`

That's it.

## Design docs

- [HLD.md](HLD.md) — High-level architecture and design decisions
- [LLD.md](LLD.md) — Database schema, API spec, service details
