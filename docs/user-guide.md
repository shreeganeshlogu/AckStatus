# AckStatus — Complete User Guide

This guide covers every feature of the system across all three user roles: Superadmin (platform owner), Shop Owner, and Shop Agent.

---

## Table of Contents

1. [Getting Started](#1-getting-started)
2. [Superadmin Dashboard](#2-superadmin-dashboard)
3. [Shop Dashboard — Login & Navigation](#3-shop-dashboard--login--navigation)
4. [Creating Orders](#4-creating-orders)
5. [Managing Orders](#5-managing-orders)
6. [Customer Management](#6-customer-management)
7. [Pricing, Discounts & Payments](#7-pricing-discounts--payments)
8. [Receipts](#8-receipts)
9. [Telegram Bot — Customer Side](#9-telegram-bot--customer-side)
10. [Agent Management](#10-agent-management)
11. [Analytics](#11-analytics)
12. [Broadcast Messaging](#12-broadcast-messaging)
13. [Settings](#13-settings)
14. [Superadmin — Feature Flags](#14-superadmin--feature-flags)

---

## 1. Getting Started

### System URLs

| Dashboard | URL | Who uses it |
|-----------|-----|-------------|
| Shop Dashboard | http://localhost:3000 | Shop Owner & Agents |
| Superadmin Dashboard | http://localhost:3001 | Platform Owner (you) |

### Default Credentials

| Role | Username | Password |
|------|----------|----------|
| Shop Owner | `admin` | `changeme123` |
| Superadmin | `superadmin` | `superadmin123` |

### Starting the System

```bash
# Start all services
docker compose up -d

# Stop all services
docker compose down

# Stop and delete all data (fresh start)
docker compose down -v
```

### First-Time Setup Checklist

1. Log into the **Superadmin Dashboard** (http://localhost:3001)
2. Review the default shop that was auto-created
3. Log into the **Shop Dashboard** (http://localhost:3000)
4. Go to **Settings** and configure:
   - Workflow steps (e.g., Received → Washing → Drying → Ready)
   - Item types with prices (e.g., Shirt ₹30, Saree ₹100)
5. Create your first test order
6. Test the Telegram bot by scanning the QR code

---

## 2. Superadmin Dashboard

**URL:** http://localhost:3001
**Login:** `superadmin` / `superadmin123`

The Superadmin Dashboard is for the platform owner (you). It controls which shops exist and what features each shop can use.

### Viewing All Shops

After login, you see the shops list showing:
- Shop name and phone
- Plan (Basic / Standard / Premium)
- Number of agents
- Total orders
- Active/Inactive status

### Creating a New Shop

1. Click **"+ Create Shop"**
2. Fill in:
   - **Shop Name** — e.g., "Pink Laundry"
   - **Phone** — Shop contact number
   - **Address** — Shop address
   - **Owner Username** — Login for the shop owner (e.g., "pink_admin")
   - **Owner Password** — Password for the shop owner
   - **Plan** — Basic, Standard, or Premium
3. Click **"Create"**

The shop, its owner account, and default settings are created instantly. The owner can now log into the Shop Dashboard with those credentials.

### Managing a Shop

Click on any shop name to see its detail page:

- **Shop Info** — Name, address, phone, active status
- **Plan** — Change between Basic / Standard / Premium
- **Max Agents** — Limit how many agents this shop can create
- **Feature Flags** — Toggle individual features on/off:
  - Pricing, Discounts (percentage, flat, per-item), Receipts
  - Customer History, Analytics, Broadcasts
  - OTP at pickup, Agent Management, Telegram
- **Toggle Active/Inactive** — Disable a shop entirely (their login stops working)

Click **"Save Settings"** after making changes. Changes take effect immediately — no restart needed.

---

## 3. Shop Dashboard — Login & Navigation

**URL:** http://localhost:3000

### Login

Enter your username and password. If your shop has been disabled by the superadmin, you'll see "Shop is disabled."

### Navigation Bar

After login, you'll see these links (some are owner-only):

| Link | Who sees it | What it does |
|------|-------------|-------------|
| Dashboard | Everyone | Order list with stats and filters |
| New Order | Everyone | Create a new order |
| Customers | Everyone | Customer list and history |
| Archive | Everyone | Past completed/archived orders |
| Agents | Owner only | Manage shop agents |
| Analytics | Owner only | Charts and reports |
| Broadcasts | Owner only | Send messages to customers |
| Settings | Owner only | Shop configuration |

---

## 4. Creating Orders

### Step-by-Step

1. Click **"New Order"** or **"+ New Order"** from the dashboard

2. **Enter Phone Number** (10 digits)
   - If this customer has ordered before, their name auto-fills and you see:
     > "Returning customer: Rahul Kumar (5 orders) — prefers extra starch"
   - If new customer, the name field stays empty

3. **Enter Customer Name**
   - Auto-filled for returning customers, editable if needed

4. **Select Items**
   - Each item type shows its name and price (e.g., "Shirt ₹40")
   - Tap **+** to add, **-** to remove, or type the quantity directly
   - Running total updates live: "5 items — INR 250.00"

5. **Add Special Instructions** (optional)
   - Free text for notes like "handle saree with care" or "stain on collar"

6. **Set Estimated Completion** (optional)
   - Quick-pick buttons: "2 hrs", "4 hrs", "6 hrs", "Tomorrow 10AM", "Tomorrow 6PM"
   - Or use the date/time picker for a custom time
   - "Clear" button removes the estimate

7. **Review Total** — shown at the bottom before submitting

8. Click **"Create Order"**

### After Order Creation

You'll see:
- **Order Code** (e.g., ACK-7X3M)
- **Customer details** and items summary
- **Total amount**
- **OTP** (if OTP is enabled)
- **Telegram QR Code** — ask the customer to scan this to receive updates
- **Download Receipt** — PDF receipt for the customer
- **Copy Link** — copy the Telegram deep link

### Customer QR Flow

1. Show the QR code to the customer
2. Customer scans with their phone camera
3. Telegram opens automatically
4. Bot sends a welcome message with order details
5. Customer will now receive notifications at every status change

---

## 5. Managing Orders

### Dashboard Overview

The dashboard shows:

**Stats Cards** (top)
- One card per workflow step showing count (e.g., "3 Received", "5 Washing")
- Click a card to filter the table to just that step
- "Completed Today" card with count
- "Revenue Today" card (if pricing is enabled)

**Orders Table**
- Columns: Order Code, Customer, Items, Status, Created, Estimated
- Color-coded status badges matching the step
- **OVERDUE** tag on orders past their estimated time (in red)
- Click any order code to open its detail page

### Search & Filters

**Search Box** — Type a customer name ("Rahul") or order code ("ACK-7X") to find matching orders instantly.

**Filters Panel** (click "Filters" button to expand):
- **Status** — Active, Completed, or Archived
- **Step** — Filter by specific step (e.g., only "Washing" orders)
- **Date Range** — From/To date pickers
- **Sort** — Newest First, Oldest First, Due Soonest, Due Latest
- **Clear All** — Reset all filters

### Order Detail Page

Click any order to see full details:
- Customer info (name, phone)
- Items with quantities
- Pricing breakdown (subtotal, discount, total)
- Payment status (Unpaid / Partial / Paid)
- Visual step progress bar
- Status history with timestamps and who made each change

### Advancing Order Status

1. Open the order detail page
2. Click **"Advance to: [Next Step]"** (e.g., "Advance to: Washing")
3. Customer receives a Telegram notification automatically
4. On the final step ("Ready for Pickup"), the customer gets: "Your laundry is ready for pickup!"

### Pickup / Completing an Order

1. Customer arrives at the shop
2. Open the order detail page
3. If OTP is enabled: enter the OTP the customer provides
4. Click **"Pickup"**
5. Order moves to "Completed" status
6. Customer receives a completion notification

---

## 6. Customer Management

### Customer List

Navigate to **Customers** to see all customers who have placed orders.

- **Search** by customer name
- Each row shows: Name, Phone, Total Orders, Last Order Date, Telegram status
- Click a customer name to see their full profile

### Customer Detail

Shows:
- **Profile** — Name, phone, total orders, first/last order dates, Telegram connection status
- **Notes** — Free text field for the shop to add notes (e.g., "VIP", "prefers extra starch", "handles with care")
  - Edit notes and click **"Save Notes"**
- **Order History** — Full list of past orders with: code, items, total, payment status, order status, date

### Returning Customer Auto-Fill

When creating a new order:
1. Enter the phone number
2. If the customer exists, their name auto-fills
3. A green bar appears: "Returning customer: Rahul Kumar (5 orders)"
4. Customer notes are shown (if any)

---

## 7. Pricing, Discounts & Payments

### Item Pricing

Each item type has a price set in **Settings → Item Types & Pricing**. When creating an order:
- Prices are pulled from the shop config automatically
- Total = sum of (quantity × price) for each item
- The running total shows live as you add items

### Applying Discounts

On the order detail page, click **"Discount"**:

1. Select type:
   - **Percentage** — e.g., 10 means 10% off
   - **Flat Amount** — e.g., 50 means ₹50 off
2. Enter the value
3. Click **"Apply"**
4. The total recalculates immediately

*Note: Discount features can be toggled on/off by the superadmin.*

### Recording Payments

On the order detail page, click **"Record Payment"**:

1. **Amount** — defaults to the order total, editable
2. **Method** — Cash, UPI, Card, or Other
3. Click **"Save"**

Payment status updates:
- Full amount paid → **PAID**
- Partial amount → **PARTIAL**
- Not yet paid → **UNPAID**

Payment status badges appear on the dashboard and order detail.

---

## 8. Receipts

### Downloading a Receipt

Available at two moments:

1. **At order creation** — "Download Receipt" button on the success screen
2. **Anytime** — "Receipt PDF" button on the order detail page

### What's on the Receipt

- Shop name, address, phone
- Order code
- Customer name and phone
- Items table with quantities and prices
- Subtotal, discount (if applied), total
- Payment status and method (if paid)
- Estimated completion time
- QR code linking to the Telegram bot
- Date and time
- "Thank you for your business!" footer

The receipt is a PDF file that opens in a new tab. Print it or save it.

---

## 9. Telegram Bot — Customer Side

### How Customers Connect

1. **At the shop:** Customer scans the QR code shown after order creation
2. **Or clicks the link:** `t.me/YourBot?start=ACK-7X3M`
3. Telegram opens and the bot sends a welcome message:
   > "Welcome! Your order has been registered.
   > Order: ACK-7X3M
   > Shop: Quick Wash Laundry
   > Status: Received (Step 1 of 4)
   > I'll send you updates as your order progresses."

### What Customers Can Do

**Check status** — Send `status` to see all active orders, or `status ACK-7X3M` for a specific order.

**Say hello** — Send `hi`, `hello`, `hey`, etc. The bot responds with a greeting and available commands.

**Get help** — Send `help` to see the command list.

### Notifications They Receive

- **Order received** — After order creation (if they've connected)
- **Status update** — At each step ("Your laundry is now being washed")
- **Ready for pickup** — At the final step ("Your laundry is ready for pickup!")
- **Completed** — After pickup ("Thank you for choosing Quick Wash Laundry!")
- **Broadcasts** — Promotional messages from the shop owner

### What If the Customer Doesn't Have Telegram?

The order still works normally through the shop dashboard. The customer just won't receive notifications — they'll need to call or visit to check status. The system is designed to work with or without Telegram.

---

## 10. Agent Management

*Owner only. Must be enabled in Feature Flags.*

### Viewing Agents

Navigate to **Agents**. Each agent card shows:
- Username
- Status (Active / Disabled)
- Current permissions

### Creating an Agent

1. Click **"+ Add Agent"**
2. Enter username and password
3. Click **"Create"**

The agent can now log in at http://localhost:3000 with those credentials.

### Setting Permissions

Click **"Edit Permissions"** on any agent to toggle:

| Permission | What it controls |
|-----------|-----------------|
| Create Orders | Can create new orders |
| Advance Status | Can move orders to the next step |
| Handle Pickup | Can complete orders at pickup |
| Apply Discounts | Can add discounts to orders |
| View Customer History | Can see customer profiles and past orders |
| View Phone Numbers | Can see decrypted phone numbers |

Click **"Save"** after changing permissions.

### Disabling an Agent

Click **"Disable"** to prevent an agent from logging in. Their account isn't deleted — click **"Enable"** to reactivate them.

### Audit Trail

Every action in the system tracks who did it:
- Order created by [agent name]
- Status advanced by [agent name]
- Payment recorded by [agent name]
- Each status change logged with timestamp and agent

The owner can see all this in the order detail page under "Status History."

---

## 11. Analytics

*Owner only. Must be enabled in Feature Flags.*

Navigate to **Analytics**. Select a time range: Today, Week, Month, or Quarter.

### Available Charts

| Chart | What it shows |
|-------|-------------|
| **Orders** | Bar chart — orders per day |
| **Revenue** | Line chart — revenue per day (from paid orders) |
| **Popular Items** | Horizontal bar chart — most commonly ordered items |
| **Busiest Hours** | Bar chart — which hours of the day get the most orders |
| **Agent Activity** | Table — which agent created the most orders |

All charts update when you change the time range.

---

## 12. Broadcast Messaging

*Owner only. Must be enabled in Feature Flags.*

Broadcasts let you send a message to all past customers who are connected on Telegram.

### Sending a Broadcast

1. Navigate to **Broadcasts**
2. Click **"+ New Broadcast"**
3. **Type your message** — e.g., "20% off this weekend! Visit Quick Wash Laundry."
4. **Select audience** — Customers who ordered in the last: 7 / 30 / 60 / 90 days
5. Click **"Send Broadcast"**

The broadcast sends in the background. You don't need to wait.

### Delivery Tracking

Each broadcast shows:
- Message text
- Audience filter (e.g., "last 30 days")
- Status: Pending → Sending → Completed
- Delivery count: "Sent 45/50, 5 failed"

Failed means the customer either blocked the bot or their Telegram account is unavailable.

### Rate Limiting

Messages are sent with a 1-second delay between each to avoid Telegram's rate limits. A broadcast to 100 customers takes about 2 minutes.

---

## 13. Settings

*Owner only.*

Navigate to **Settings** to configure your shop.

### Shop Info

View-only section showing:
- Shop name, phone, address
- Currency (INR)
- OTP Required (Yes/No)
- Auto Archive (days)
- Telegram bot username

*These are set via environment configuration or by the superadmin.*

### Workflow Steps

Define the steps an order goes through:
1. Add steps: Click **"+ Add Step"**
2. Rename steps: Edit the text field
3. Remove steps: Click **"Remove"** (minimum 2 steps)
4. Reorder: Steps are ordered top-to-bottom
5. Click **"Save Steps"**

**Example steps:** Received → Sorting → Washing → Drying → Ironing → Ready for Pickup

*Changing steps doesn't affect existing orders — they keep their current step index.*

### Item Types & Pricing

Define what items the shop handles and their prices:
1. Each row has: Item Name + Price
2. Add new items: Click **"+ Add Item"**
3. Set prices: Enter the price in the currency field
4. Remove items: Click **"Remove"**
5. Click **"Save Items"**

**Example:**
| Item | Price |
|------|-------|
| T-Shirt | 30 |
| Shirt | 40 |
| Pants | 40 |
| Saree | 100 |
| Bedsheet | 60 |
| Blanket | 150 |

---

## 14. Superadmin — Feature Flags

Feature flags let the superadmin control what each shop can use. This is useful for:
- **Plan differentiation** — Basic plan gets fewer features, Premium gets everything
- **Gradual rollout** — Enable new features for specific shops
- **Troubleshooting** — Disable a problematic feature for one shop

### Available Flags

| Flag | What it controls |
|------|-----------------|
| `pricing` | Item prices, subtotals, totals on orders |
| `discounts_percentage` | Percentage-based discounts |
| `discounts_flat` | Flat amount discounts |
| `discounts_per_item` | Per-item discount waivers |
| `receipts` | PDF receipt generation |
| `customer_history` | Customer profiles, notes, order history |
| `analytics` | Analytics page with charts |
| `broadcasts` | Broadcast messaging to customers |
| `otp` | OTP verification at pickup |
| `agent_management` | Owner ability to create/manage agents |
| `telegram` | Telegram notifications and bot |

### How Flags Work

Two levels:
1. **Superadmin sets the ceiling** — What the shop CAN use
2. **Owner configures within that ceiling** — What's actually active

If the superadmin disables "analytics" for a shop, the owner won't see the Analytics page at all, regardless of their own settings.

### Changing Flags

1. Open the **Superadmin Dashboard** (http://localhost:3001)
2. Click on a shop
3. Toggle checkboxes for each feature
4. Click **"Save Settings"**
5. Changes take effect immediately — no restart needed

---

## Quick Reference

### Keyboard Shortcuts

None — the system is designed for touch/mouse use on phones and tablets.

### Order Lifecycle

```
Created (Active, Step 0)
    → Step 1 → Step 2 → ... → Final Step
    → Pickup → Completed
    → (after 7 days) → Archived
```

### Order Statuses

| Status | Meaning |
|--------|---------|
| Active | In progress, visible on dashboard |
| Completed | Picked up by customer |
| Archived | Auto-archived after 7 days (configurable) |

### Payment Statuses

| Status | Meaning |
|--------|---------|
| Unpaid | No payment recorded |
| Partial | Paid less than the total |
| Paid | Paid in full |

### User Roles

| Role | What they can do |
|------|-----------------|
| Superadmin | Manage shops, feature flags, plans |
| Owner | Everything in their shop + agents, analytics, broadcasts, settings |
| Agent | Create orders, advance status, handle pickup (permissions configurable) |
