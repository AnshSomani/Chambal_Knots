# Chambal Knots — Master Architecture, SRS & Antigravity Guide

> **How to use this file:** Place `GEMINI.md` in the root of your `chambal-knots/` workspace. Antigravity will automatically load the Engineering Rules and Architecture as workspace context. Then, copy and paste the **Step-by-Step Implementation Prompts** (Section 6) one by one in **Planning Mode**.

---

## 1. Antigravity Engineering Rules (STRICT)

### 1.1 Tech Stack & Language
- **Language:** PURE JAVASCRIPT (ES6+ ESM, `"type": "module"`) ONLY across both backend and frontend. **NEVER generate TypeScript (`.ts`/`.tsx`) files or `tsconfig.json`.**
- **Backend:** Node.js 22+, Express 5, `pg` (raw parameterized SQL — NO Prisma/Sequelize/TypeORM), `ioredis`, `zod`, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, `cookie-parser`, `razorpay`, `cloudinary`, `resend`.
- **Frontend:** React 18+ (Vite), Tailwind CSS, React Router v6, TanStack React Query, Axios, `lucide-react`, `react-hot-toast`.
- **Money Representation:** Store and calculate ALL monetary values in **integer paise** (e.g., ₹499 = `49900`). Format to INR (`₹`) strictly in the frontend UI. Never use floating-point arithmetic for prices.

### 1.2 Repository Structure (DO NOT DEVIATE)
```text
chambal-knots/
├── docker-compose.yml          # Local Postgres 16 + Redis 7
├── GEMINI.md
├── server/
│   ├── package.json
│   ├── .env.example
│   ├── src/
│   │   ├── app.js              # Express app setup (raw body mounted BEFORE express.json)
│   │   ├── server.js           # Boot, graceful shutdown, reservation sweeper
│   │   ├── config/             # env.js (Zod validated), db.js (pg Pool), redis.js
│   │   ├── db/migrations/      # Numbered .sql files + migrate.js runner + seed.js
│   │   ├── middleware/         # auth.js, requireAdmin.js, rateLimit.js, validate.js, errorHandler.js
│   │   ├── modules/            # auth/, catalog/, cart/, orders/, webhooks/, admin/
│   │   │   └── <module>/       # routes.js, controller.js, service.js, repo.js, schema.js
│   │   └── utils/              # asyncHandler.js, cache.js, email.js, cloudinary.js
└── client/
    ├── package.json
    ├── .env.example
    ├── index.html
    └── src/
        ├── api/                # axios client with silent refresh interceptor
        ├── context/            # AuthContext, CartContext (guest merge support)
        ├── components/         # Navbar, ProductCard, CapacityBanner, ProtectedRoute
        ├── pages/              # Home, Shop, ProductDetail, Cart, Checkout, Orders, Login, Admin/*
        └── utils/              # formatINR.js
```

### 1.3 Non-Negotiable Engineering & Security Guardrails
1. **SQL Injection & Concurrency:** Every `pg` query MUST use parameterized placeholders (`$1, $2`). Checkout stock reservation MUST run inside a single `BEGIN ... COMMIT` transaction locking `product_variants` with `SELECT ... FROM product_variants WHERE id = ANY($1) ORDER BY id ASC FOR UPDATE`.
2. **Never Trust Client Totals:** `POST /api/orders/checkout` accepts only `variant_id`, `quantity`, `custom_note`, and `address_id`. Recalculate subtotal, shipping, and total strictly from PostgreSQL.
3. **Webhook Integrity:** Mount `express.raw({ type: 'application/json' })` specifically on `/api/webhooks/razorpay` BEFORE `express.json()`. Verify `X-Razorpay-Signature` with `crypto.timingSafeEqual`. Deduplicate via `INSERT INTO webhook_events (event_id, event_type) ... ON CONFLICT DO NOTHING` using `x-razorpay-event-id`.
4. **Auth Hygiene:** Access token (15m) returned in JSON and held in React memory; Refresh token (7d) stored as SHA-256 hash in PostgreSQL and sent as `httpOnly`, `secure` (prod), `sameSite: 'lax'` cookie. Rotate refresh token on every `/refresh` call.
5. **Free-Tier Optimization:** Never use Redis `KEYS *` or `SCAN`. Use version-key cache invalidation (`catalog:version`). Configure `pg.Pool` with `max: 5`, `idleTimeoutMillis: 30000`, `connectionTimeoutMillis: 10000` for Neon scale-to-zero compatibility.
6. **UI Aesthetic:** Warm artisanal Rajasthani-inspired craft palette—off-white/linen background (`#FAF7F2`), terracotta/clay primary (`#B85D3B`), deep indigo/charcoal text (`#1F2421`), soft sage accents (`#6B7F6E`). Mobile-first responsive design.

### 1.4 Agent Execution & Safety Protocol
- **Phased Delivery:** Build strictly one phase at a time. At the end of each phase, summarize files created, provide the exact verification command, and WAIT for user confirmation before starting the next phase.
- **No Destructive Auto-Execution:** Never run destructive shell commands (`rm -rf`, `DROP DATABASE`, git force-push) without explicit user approval.
- **Env Safety:** Never hardcode secrets or read/commit `.env`. Only maintain `.env.example` with placeholder keys.
- **Test Before Declaring Done:** Verify migrations run cleanly, server boots without syntax errors, and `npm run build` succeeds for the Vite frontend.

---

## 2. Business Requirement Document & SRS

### 2.1 Product Vision & Domain Constraints
**Chambal Knots** is a direct-to-consumer (B2C) e-commerce platform for an independent handmade crochet studio based in Kota, Rajasthan.
- **Finite Ready-to-Ship Inventory:** Many pieces are one-of-one (`stock = 1`). Concurrent checkouts must never oversell.
- **Artisan Production Capacity:** Made-to-order items require manual hours. The platform enforces a **weekly/active order cap** and a **Store Vacation/Queue Pause** toggle.

### 2.2 User Roles
- **Guest Shopper:** Browse catalog, filter by category/availability, view product details, manage persistent local cart, read care instructions.
- **Registered Customer:** Saved shipping addresses, UPI/Card/Netbanking checkout, custom color/size notes on made-to-order items, order status tracking.
- **Solo Artisan (Admin):** Full CRUD for products/variants/images, inventory adjustments, order status transitions (`PAID` → `CRAFTING` → `PACKED` → `SHIPPED` → `DELIVERED`), AWB tracking entry, global capacity controls.

### 2.3 Functional Requirements
- **FR-1 (Catalog & Variants):** Support `READY_TO_SHIP` (strict stock) and `MADE_TO_ORDER` (lead time in days + yarn color/size variants). Filter by category, price range, availability, and search.
- **FR-2 (Cart & Reservation):** Synced DB cart for logged-in users; `localStorage` guest cart merged on login. Reserve `READY_TO_SHIP` stock for **15 minutes** at checkout initiation.
- **FR-3 (Payments & Webhooks):** Razorpay (INR). Server creates Razorpay order using DB prices only. Finalize via verified server-to-server webhooks (`payment.captured`, `payment.failed`) with idempotent deduplication.
- **FR-4 (Order Lifecycle):** `PENDING_PAYMENT` → `PAID` → `CRAFTING` → `PACKED` → `SHIPPED` (courier + AWB) → `DELIVERED` / `CANCELLED` / `EXPIRED` / `REFUNDED`. Automated emails on `PAID` and `SHIPPED`.
- **FR-5 (Artisan Capacity Guardrails):** `artisan_settings` controls `is_accepting_orders` and `max_active_mto_orders`. When MTO cap is reached, disable "Add to Cart" for MTO items and show a "Next batch opens soon" banner while keeping ready-to-ship items purchasable.
- **FR-6 (Auth & Security):** Email + password (`bcryptjs`, cost 12), 15m JWT access token, 7d HttpOnly refresh token with rotation, RBAC (`CUSTOMER`, `ADMIN`).
- **FR-7 (Admin Dashboard):** Revenue/order KPIs, low-stock alerts, crafting queue sorted by promised ship date, one-click status & AWB updates, signed direct multi-image upload to Cloudinary.

### 2.4 Out of Scope (v1)
Multi-vendor marketplace, real-time chat, automated Shiprocket label API, Cash-on-Delivery (COD).

---

## 3. Production Architecture & Free-Tier Stack

| Layer | Technology | Free-Tier Provider |
| :--- | :--- | :--- |
| **Frontend** | React (Vite) + Tailwind CSS + TanStack Query (Pure JS) | Vercel or Cloudflare Pages |
| **Backend API** | Node.js 22 (ESM, Pure JS) + Express 5 + Zod | Render (Web Service) |
| **Database** | PostgreSQL 16 (`pg`, raw SQL) | Neon (Serverless Postgres) |
| **Cache & Rate Limit** | Redis (`ioredis` over TLS) | Upstash |
| **Media CDN** | Cloudinary SDK (Signed Direct Uploads) | Cloudinary |
| **Payments** | Razorpay Standard Checkout + Webhooks | Razorpay |
| **Email** | Resend API | Resend |
| **Local Dev** | Docker Compose (`postgres:16`, `redis:7`) | Local Machine |

### 3.1 Redis Key & Caching Strategy
- `catalog:version` — Incremented on any admin product/inventory mutation (avoids `KEYS *` / `SCAN`).
- `catalog:products:v{ver}:{queryHash}` — **TTL: 300s**. Caches paginated catalog responses.
- `product:detail:{slug}` — **TTL: 300s**. Deleted (`DEL`) on product update or order confirmation.
- `artisan:settings` — **TTL: 60s**. Caches store pause state & shipping thresholds.
- `rl:{ip}:{routeGroup}` — **TTL: 60s**. Rate limits: 10 req/min on `/api/auth/*`, 20 req/min on `/api/orders/checkout`, 120 req/min global.

### 3.2 REST API Surface
- **Health:** `GET /api/health`
- **Auth:** `POST /api/auth/register`, `/login`, `/refresh`, `/logout`, `GET /api/auth/me`
- **Catalog:** `GET /api/products`, `GET /api/products/:slug`, `GET /api/categories`, `GET /api/store/status`
- **Cart & Addresses:** `GET/POST/PATCH/DELETE /api/cart`, `POST /api/cart/merge`, `GET/POST/DELETE /api/addresses`
- **Orders:** `POST /api/orders/checkout`, `POST /api/orders/verify`, `GET /api/orders`, `GET /api/orders/:id`
- **Webhooks:** `POST /api/webhooks/razorpay`
- **Admin:** `POST/PATCH/DELETE /api/admin/products`, `POST /api/admin/uploads/sign`, `GET /api/admin/orders`, `PATCH /api/admin/orders/:id/status`, `PATCH /api/admin/settings`

---

## 4. PostgreSQL Schema (`001_init.sql`)

```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'CUSTOMER' CHECK (role IN ('CUSTOMER', 'ADMIN')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE refresh_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  display_order INT NOT NULL DEFAULT 0
);

CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT NOT NULL,
  care_instructions TEXT,
  fulfillment_type TEXT NOT NULL CHECK (fulfillment_type IN ('READY_TO_SHIP', 'MADE_TO_ORDER')),
  lead_time_days INT NOT NULL DEFAULT 2,
  base_price_paise INT NOT NULL CHECK (base_price_paise > 0),
  images JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku TEXT UNIQUE NOT NULL,
  color TEXT NOT NULL,
  size TEXT NOT NULL DEFAULT 'Standard',
  price_paise INT NOT NULL CHECK (price_paise > 0),
  stock_qty INT NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  reserved_qty INT NOT NULL DEFAULT 0 CHECK (reserved_qty >= 0),
  CHECK (reserved_qty <= stock_qty OR stock_qty = 0)
);

CREATE TABLE addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  line1 TEXT NOT NULL,
  line2 TEXT,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  pincode TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  quantity INT NOT NULL CHECK (quantity > 0),
  custom_note TEXT,
  UNIQUE (user_id, variant_id)
);

CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id),
  status TEXT NOT NULL CHECK (status IN (
    'PENDING_PAYMENT', 'PAID', 'CRAFTING', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'EXPIRED', 'REFUNDED'
  )),
  subtotal_paise INT NOT NULL,
  shipping_paise INT NOT NULL DEFAULT 0,
  total_paise INT NOT NULL,
  shipping_address JSONB NOT NULL,
  razorpay_order_id TEXT UNIQUE,
  razorpay_payment_id TEXT UNIQUE,
  courier_name TEXT,
  tracking_number TEXT,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES product_variants(id) ON DELETE SET NULL,
  product_title TEXT NOT NULL,
  variant_label TEXT NOT NULL,
  fulfillment_type TEXT NOT NULL,
  unit_price_paise INT NOT NULL,
  quantity INT NOT NULL,
  custom_note TEXT
);

CREATE TABLE webhook_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE artisan_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  is_accepting_orders BOOLEAN NOT NULL DEFAULT TRUE,
  pause_message TEXT,
  max_active_mto_orders INT NOT NULL DEFAULT 10,
  free_shipping_threshold_paise INT NOT NULL DEFAULT 149900,
  flat_shipping_paise INT NOT NULL DEFAULT 7900
);

CREATE INDEX idx_products_category_active ON products(category_id, is_active);
CREATE INDEX idx_orders_user_created ON orders(user_id, created_at DESC);
CREATE INDEX idx_orders_status_expires ON orders(status, expires_at) WHERE status = 'PENDING_PAYMENT';
```

---

## 5. Environment Variables Reference

### `server/.env.example`
```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/chambal_knots
REDIS_URL=redis://localhost:6379
JWT_ACCESS_SECRET=replace_with_64_char_random_hex
JWT_REFRESH_SECRET=replace_with_64_char_random_hex
RAZORPAY_KEY_ID=rzp_test_xxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxx
RAZORPAY_WEBHOOK_SECRET=xxxxxxxx
CLOUDINARY_CLOUD_NAME=xxxxxxxx
CLOUDINARY_API_KEY=xxxxxxxx
CLOUDINARY_API_SECRET=xxxxxxxx
RESEND_API_KEY=re_xxxxxxxx
EMAIL_FROM=orders@chambalknots.in
```

### `client/.env.example`
```env
VITE_API_URL=http://localhost:5000/api
VITE_RAZORPAY_KEY_ID=rzp_test_xxxxxxxx
```

---

## 6. Step-by-Step Implementation Prompts (Run One by One in Antigravity)

> **Tip:** Keep Antigravity in **Planning Mode** for each prompt. Review its plan, approve it, and verify the phase works before pasting the next prompt.

### Prompt 1 — Phase 1: Scaffold, Docker, DB Migrations & Seed
```text
Read GEMINI.md completely. Let's execute PHASE 1 only.
1. Scaffold the monorepo structure (server/ and client/ with Pure JavaScript ESM, no TypeScript).
2. Create docker-compose.yml for local PostgreSQL 16 and Redis 7.
3. In server/, create package.json, .env.example, src/config/env.js (Zod validated), src/config/db.js (pg Pool configured for Neon compatibility), src/config/redis.js (ioredis), src/middleware/errorHandler.js, src/utils/asyncHandler.js, and GET /api/health.
4. Create src/db/migrations/001_init.sql using the exact schema in GEMINI.md, plus src/db/migrate.js and src/db/seed.js (seeding 1 ADMIN artisan account, 5 crochet categories, artisan_settings row, and 6 realistic Chambal Knots products mixing READY_TO_SHIP and MADE_TO_ORDER with variants).
Present your plan first, wait for my approval, then build and verify that migrations, seeding, and /api/health all pass.
```

### Prompt 2 — Phase 2: Authentication, Rate Limiting & Addresses
```text
Phase 1 is verified. Now execute PHASE 2 only, strictly following GEMINI.md.
1. Implement Redis sliding/fixed-window rate limiter middleware (src/middleware/rateLimit.js) with route-specific limits (auth: 10/min, checkout: 20/min, global: 120/min).
2. Implement src/middleware/validate.js (Zod body/query/params validator), src/middleware/auth.js (JWT access token verification), and src/middleware/requireAdmin.js.
3. Build the Auth module (src/modules/auth/): POST /register, POST /login, POST /refresh (with SHA-256 hashed refresh token rotation in PostgreSQL and HttpOnly cookie), POST /logout, and GET /me.
4. Build the Addresses module (src/modules/addresses/): GET, POST, DELETE /api/addresses with Indian 6-digit pincode validation and default address handling.
Present your plan first, wait for my approval, then implement and verify all auth and address endpoints.
```

### Prompt 3 — Phase 3: Catalog, Redis Cache-Aside & Admin Product/Media CRUD
```text
Phase 2 is verified. Now execute PHASE 3 only, strictly following GEMINI.md.
1. Build src/utils/cache.js implementing version-key Redis cache-aside (catalog:version) so we never use KEYS * or SCAN.
2. Build the public Catalog module (src/modules/catalog/):
   - GET /api/categories
   - GET /api/store/status (returns is_accepting_orders, pause_message, active MTO count vs max_active_mto_orders, shipping thresholds)
   - GET /api/products (pagination, category slug, fulfillment_type, min/max price, search, sort; cached via Redis)
   - GET /api/products/:slug (product + variants; cached via Redis)
3. Build src/utils/cloudinary.js and Admin Product/Media endpoints (src/modules/admin/):
   - POST /api/admin/uploads/sign (returns signed Cloudinary upload params for direct browser upload)
   - POST/PATCH/DELETE /api/admin/products and variant management (invalidating catalog:version and product:detail:{slug} on every mutation).
Present your plan first, wait for my approval, then implement and verify cache hits/invalidations.
```

### Prompt 4 — Phase 4: Cart, Transactional Checkout, Razorpay Webhooks & Sweeper
```text
Phase 3 is verified. Now execute PHASE 4 only, strictly following GEMINI.md.
1. Build the Cart module (src/modules/cart/): GET/POST/PATCH/DELETE /api/cart and POST /api/cart/merge (merges guest localStorage cart on login).
2. Build the Orders module (src/modules/orders/):
   - POST /api/orders/checkout: Inside a single PostgreSQL transaction, check artisan_settings (store pause & MTO capacity cap), lock requested product_variants in ORDER BY id ASC FOR UPDATE, verify available stock (stock_qty - reserved_qty), increment reserved_qty, calculate totals strictly from DB prices in paise, create PENDING_PAYMENT order (expires_at = NOW() + 15m) + order_items, create Razorpay order, and commit.
   - POST /api/orders/verify: Verify Razorpay signature and call the shared idempotent order finalizer.
   - GET /api/orders and GET /api/orders/:id for customer order history.
3. Build the Webhooks module (src/modules/webhooks/):
   - Mount express.raw({ type: 'application/json' }) on /api/webhooks/razorpay BEFORE express.json().
   - Verify X-Razorpay-Signature with crypto.timingSafeEqual, deduplicate via webhook_events (x-razorpay-event-id), transition order to PAID, decrement stock_qty & reserved_qty, clear cart, invalidate cache, and trigger Resend email (src/utils/email.js).
4. Add the 5-minute Expired Reservation Sweeper in src/server.js to release reserved_qty on expired PENDING_PAYMENT orders, plus Admin order endpoints (GET /api/admin/orders, PATCH /api/admin/orders/:id/status, PATCH /api/admin/settings).
Present your plan first, wait for my approval, then implement and test the checkout + sweeper logic.
```

### Prompt 5 — Phase 5: React (Vite) Artisanal Storefront
```text
Phase 4 is verified. Now execute PHASE 5 only, strictly following GEMINI.md.
1. Setup client/ with React (Vite), Tailwind CSS (warm artisanal palette: #FAF7F2 linen, #B85D3B terracotta, #1F2421 charcoal, #6B7F6E sage), React Router v6, TanStack Query, Axios, lucide-react, and react-hot-toast.
2. Create src/api/axios.js with silent JWT refresh interceptor, src/utils/formatINR.js, src/context/AuthContext.jsx, and src/context/CartContext.jsx (supports guest localStorage cart + automatic merge on login).
3. Build mobile-first storefront pages & components:
   - Navbar, Footer, CapacityBanner (shows store pause or MTO queue full notice), ProductCard
   - Home (hero story for Chambal Knots Kota, featured categories, ready-to-ship highlights)
   - Shop (filters for category, Ready-to-Ship vs Made-to-Order, price, search)
   - ProductDetail (image gallery, variant color/size picker, custom note input for MTO, care instructions, stock badge)
   - Cart, Checkout (address selector/creator + Razorpay Checkout modal integration), Login/Register, and Customer Orders (visual status timeline + AWB tracking link).
Present your plan first, wait for my approval, then build and verify `npm run build` passes cleanly.
```

### Prompt 6 — Phase 6: Admin Dashboard UI & Deployment Checklist
```text
Phase 5 is verified. Now execute PHASE 6 only, strictly following GEMINI.md.
1. Build protected Admin routes (client/src/pages/Admin/) accessible only to role === 'ADMIN':
   - AdminDashboard: KPI cards (revenue, active orders, low-stock count, MTO queue usage) + quick toggle for is_accepting_orders and max_active_mto_orders.
   - AdminOrders: Filterable order table, status transition dropdown (PAID -> CRAFTING -> PACKED -> SHIPPED -> DELIVERED), and courier/AWB tracking modal.
   - AdminProducts: Create/edit/delete products & variants, plus drag-and-drop multi-image uploader that fetches a signature from /api/admin/uploads/sign and uploads directly to Cloudinary.
2. Add a concise DEPLOYMENT.md in the root with exact step-by-step free-tier deployment instructions for Neon, Upstash, Render, Vercel/Cloudflare Pages, and Razorpay webhook registration.
Present your plan first, wait for my approval, then build and verify both server boot and client `npm run build`.
```

---

## 7. Freelance Experience Resume Entry

**Freelance Full-Stack Software Engineer — Chambal Knots (B2C E-Commerce Platform)** | *Remote / Kota, Rajasthan* | *Month 2026 – Present*
- Architected and deployed a full-stack B2C e-commerce platform for an independent handmade crochet brand using **Node.js (Express), PostgreSQL, Redis, and React (Vite)**, engineered to operate at $0/month fixed infrastructure cost on serverless free tiers.
- Prevented overselling on one-of-one handmade inventory by implementing **15-minute checkout stock reservations** using PostgreSQL row-level locking (`SELECT ... FOR UPDATE`), an automated reservation sweeper, and an artisan weekly capacity cap for made-to-order items.
- Built an **idempotent Razorpay payment webhook pipeline** with raw-body HMAC-SHA256 signature verification and `x-razorpay-event-id` database deduplication, guaranteeing zero duplicate order confirmations under network retries.
- Cut catalog API latency via **Redis version-key cache-aside** invalidation, implemented **HttpOnly refresh token rotation** with RBAC, and offloaded media uploads directly from the browser to **Cloudinary** via server-signed URLs.