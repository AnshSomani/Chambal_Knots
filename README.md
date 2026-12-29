# 🧶 Chambal Knots

**Direct-to-Consumer (B2C) e-commerce platform for an independent handmade crochet studio based in Kota, Rajasthan.**

> *Freelance Full-Stack Engineering Project — architected and built to run at **$0/month fixed infrastructure cost** on serverless free tiers without sacrificing payment integrity, inventory safety, or security.*

![JavaScript ESM](https://img.shields.io/badge/JavaScript-ESM%20Pure%20JS-F7DF1E?style=flat-square&logo=javascript&logoColor=1F2421)
![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-339933?style=flat-square&logo=node.js&logoColor=white)
![React 18 + Vite](https://img.shields.io/badge/React%2018-Vite%20+%20Tailwind-61DAFB?style=flat-square&logo=react&logoColor=1F2421)
![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16%20(raw%20pg)-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-Upstash%20TLS-DC382D?style=flat-square&logo=redis&logoColor=white)
![Razorpay](https://img.shields.io/badge/Payments-Razorpay-0C2451?style=flat-square)

---

## About the Project

**Chambal Knots** sells small-batch, hand-crocheted totes, home decor, wearables, and keepsakes crafted in Kota, Rajasthan. Unlike standard retail stores, an independent artisan studio faces two real-world operational constraints:

1. **Finite Ready-to-Ship pieces:** Many items are one-of-one (`stock = 1`). Concurrent checkouts must never oversell the same piece.
2. **Manual production capacity:** Made-to-Order pieces require hours of handwork. The store enforces an **active order cap** and a **studio pause toggle** so the artisan is never overwhelmed — while keeping Ready-to-Ship items purchasable.

This platform solves both problems cleanly with transactional PostgreSQL locking, automated reservation expiry, verified payment webhooks, and a warm Rajasthani-inspired storefront (`#FAF7F2` linen, `#B85D3B` terracotta, `#1F2421` charcoal, `#6B7F6E` sage).

---

## Key Features

### Storefront (Guest & Registered Customers)
- **Catalog & Variants:** Filter by category, availability (`Ready to Ship` vs. `Made to Order`), price range, search, and sort with URL-synced state.
- **Product Detail:** Variant colour/size picker, live availability badges (`1-of-1`, stock count, or lead time), care instructions, and optional custom colour/size notes for Made-to-Order items.
- **Guest → Auth Cart Merge:** Persistent `localStorage` guest bag automatically merges via `POST /api/cart/merge` on login/register, clamping quantities to live stock and surfacing warnings via toast notifications.
- **Checkout & Payments:** Saved shipping addresses (with Indian 6-digit pincode & mobile validation), server-recalculated totals in integer paise, and Razorpay Standard Checkout (UPI, Cards, Netbanking).
- **Order Tracking:** Customer order history with visual status timeline (`PAID` → `CRAFTING` → `PACKED` → `SHIPPED` → `DELIVERED`) plus courier and AWB tracking display.
- **Global Capacity Banner:** Automatically displays studio vacation pauses or `"Made-to-Order batch full — Ready-to-Ship items still available"`.

### Artisan Admin Studio (`/admin`)
- **Overview:** Revenue KPI (`PAID`–`DELIVERED`), active MTO queue usage vs. cap, total orders, low-stock alerts (`≤ 2` left), and one-click store pause toggle.
- **Orders:** Status-filterable queue with expandable item/custom-note/address details, guarded state-transition buttons matching the backend allowlist, and mandatory Courier + AWB entry when marking orders `SHIPPED`.
- **Products & Inventory:** Full create/edit/archive/restore catalog management, inline variant editor (showing `reserved_qty` read-only), and **direct browser-to-Cloudinary signed image uploads**.
- **Settings:** Live controls for `is_accepting_orders`, custom pause banner message, `max_active_mto_orders`, free-shipping threshold, and flat shipping fee.

---

## Engineering Highlights

- **Oversell Prevention:** `POST /api/orders/checkout` locks `artisan_settings` and requested `product_variants` in deterministic ascending UUID order (`SELECT ... ORDER BY id ASC FOR UPDATE`), reserving stock for **15 minutes**. An automated **5-minute sweeper** (`FOR UPDATE SKIP LOCKED`) releases expired reservations.
- **Zero Client-Side Price Trust:** Checkout accepts only `variant_id`, `quantity`, `custom_note`, and `address_id`. All prices, shipping, and totals are stored and computed strictly in **integer paise** from PostgreSQL.
- **Idempotent Payment Webhooks:** `express.raw({ type: 'application/json' })` is mounted on `/api/webhooks/razorpay` *before* `express.json()`. Signatures are verified with `crypto.timingSafeEqual`, and events are deduplicated inside the same transaction via `webhook_events` (`x-razorpay-event-id`).
- **Version-Key Redis Cache-Aside:** Uses `catalog:version` (`INCR` on mutations) and deterministic query hashes (`catalog:products:v{ver}:{queryHash}`) for O(1) invalidation — **never** uses `KEYS *` or `SCAN`.
- **Auth & Refresh Hygiene:** 15-minute JWT access tokens held strictly in React memory + 7-day SHA-256 hashed refresh tokens in PostgreSQL sent via `HttpOnly` cookies (`SameSite=None; Secure` in prod). Includes rotation, **reuse detection**, and a **single-flight Axios interceptor** safe under React 18 `StrictMode`.
- **Rate Limiting & Security:** Atomic Lua fixed-window Redis rate limiters (`auth: 10/min`, `checkout: 20/min`, `global: 120/min`), `trust proxy = 1` for real client IPs behind Render, explicit CORS allowlist, `helmet`, Zod validation, and parameterized SQL (`pg`) everywhere.

---

## Architecture

```mermaid
flowchart LR
  User["Customer / Artisan Browser"] -->|"HTTPS (SPA)"| Vercel["Vercel<br/>(React 18 + Vite + Tailwind)"]
  Vercel -->|"REST API + HttpOnly Cookie"| Render["Render<br/>(Node.js 22 + Express 5)"]
  Render -->|"Raw SQL (pg Pool)"| Neon["Neon<br/>(Serverless PostgreSQL 16)"]
  Render -->|"TLS Cache & Rate Limits"| Upstash["Upstash<br/>(Redis)"]
  Render -->|"Order Creation"| Razorpay["Razorpay<br/>(INR Checkout)"]
  Razorpay -->|"Signed Webhook (raw body)"| Render
  Render -->|"Paid / Shipped Emails"| Resend["Resend"]
  User -->|"Signed Direct Upload"| Cloudinary["Cloudinary CDN"]
  Render -.->|"API Sign Params"| User
```

---

## Tech Stack

| Layer | Technology | Hosting (Free Tier) |
| :--- | :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS, React Router v6, TanStack Query, Axios, `lucide-react`, `react-hot-toast` (Pure JS) | Vercel |
| **Backend API** | Node.js 22 (ESM, Pure JS), Express 5, Zod, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, `cookie-parser` | Render |
| **Database** | PostgreSQL 16 (`pg` raw parameterized SQL + SQL migrations) | Neon |
| **Cache & Rate Limit** | Redis 7 (`ioredis` over TLS) | Upstash |
| **Media CDN** | Cloudinary SDK (Server-Signed Direct Browser Uploads) | Cloudinary |
| **Payments** | Razorpay Standard Checkout + HMAC-SHA256 Webhooks | Razorpay |
| **Email** | Resend API | Resend |
| **Local Dev** | Docker Compose (`postgres:16-alpine`, `redis:7-alpine`) | Local Machine |

---

## Repository Structure

```text
chambal-knots/
├── docker-compose.yml          # Local PostgreSQL 16 (5433) + Redis 7 (6380)
├── DEPLOYMENT.md               # Step-by-step free-tier production deployment guide
├── GEMINI.md                   # Master architecture, SRS & engineering rules
├── server/
│   ├── package.json
│   ├── .env.example
│   └── src/
│       ├── app.js              # Express setup (raw webhook mounted before express.json)
│       ├── server.js           # Boot, graceful shutdown & 5-min reservation sweeper
│       ├── config/             # env.js (Zod), db.js (Neon pg Pool), redis.js (TLS)
│       ├── db/                 # migrations/001_init.sql, migrate.js, seed.js
│       ├── middleware/         # auth, requireAdmin, rateLimit, validate, errorHandler
│       ├── modules/            # auth, addresses, catalog, cart, orders, webhooks, admin
│       └── utils/              # asyncHandler, cache, cloudinary, email, razorpay
└── client/
    ├── package.json
    ├── vercel.json             # SPA fallback rewrite rule
    ├── .env.example
    └── src/
        ├── api/                # tokenStore (in-memory), axios (single-flight), services
        ├── context/            # AuthContext, CartContext (safe guest merge)
        ├── hooks/              # useStoreStatus
        ├── components/         # Navbar, Footer, CapacityBanner, CartDrawer, ProductCard, ProtectedRoute
        ├── pages/              # Home, Shop, ProductDetail, Cart, Checkout, Orders, Login, Register
        │   └── admin/          # AdminLayout, AdminOverview, AdminOrders, AdminProducts, AdminSettings
        └── utils/              # formatINR.js
```

---

## Local Development Setup

### Prerequisites
- Node.js `>= 22`
- Docker Desktop (for local PostgreSQL 16 and Redis 7)

### 1. Start Databases
```bash
docker compose up -d --wait
```
> Local Docker Compose maps PostgreSQL to **`5433`** and Redis to **`6380`** to avoid colliding with default host installations on `5432`/`6379`.

### 2. Configure & Boot Backend
```bash
cd server
cp .env.example .env
# Generate strong random JWT secrets in server/.env:
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

npm install
npm run migrate
npm run seed
npm run dev
```
The API runs at **`http://localhost:5000`** (`GET /api/health` checks both PostgreSQL and Redis).

> **Seeded Dev Admin Account:** `artisan@chambalknots.in` / `ChambalAdmin@123` (development only — override with `SEED_ADMIN_EMAIL` & `SEED_ADMIN_PASSWORD` in production).

### 3. Configure & Boot Frontend
```bash
cd client
cp .env.example .env
npm install
npm run dev
```
The storefront runs at **`http://localhost:5173`** and the Admin Studio is at **`http://localhost:5173/admin`**.

---

## Core API Overview

| Group | Endpoints |
| :--- | :--- |
| **Health** | `GET /api/health` |
| **Auth** | `POST /api/auth/register`, `/login`, `/refresh`, `/logout`, `GET /api/auth/me` |
| **Catalog** | `GET /api/categories`, `GET /api/store/status`, `GET /api/products`, `GET /api/products/:slug` |
| **Cart & Addresses** | `GET/POST/PATCH/DELETE /api/cart`, `POST /api/cart/merge`, `GET/POST/DELETE /api/addresses` |
| **Orders** | `POST /api/orders/checkout`, `POST /api/orders/verify`, `GET /api/orders`, `GET /api/orders/:id` |
| **Webhooks** | `POST /api/webhooks/razorpay` *(raw body HMAC-SHA256 verified)* |
| **Admin** | `POST /api/admin/uploads/sign`, `GET/POST/PATCH/DELETE /api/admin/products`, variant CRUD, `GET /api/admin/orders`, `PATCH /api/admin/orders/:id/status`, `PATCH /api/admin/settings` |

---

## Deployment

See **[DEPLOYMENT.md](./DEPLOYMENT.md)** for the full step-by-step free-tier deployment guide covering:
- **Neon** pooled PostgreSQL + migrations & seed
- **Upstash** TLS Redis (`rediss://`)
- **Cloudinary** signed direct uploads
- **Razorpay** API keys + `/api/webhooks/razorpay` setup
- **Resend** order & shipping emails
- **Render** backend deployment + optional `cron-job.org` keep-alive (9 AM–11 PM IST)
- **Vercel** frontend deployment with SPA fallback (`client/vercel.json`)

---

## Author

Built as a freelance full-stack project for **Chambal Knots** (Kota, Rajasthan) by **Ansh Somani**.
