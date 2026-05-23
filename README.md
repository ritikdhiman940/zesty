# Zesty — MERN food delivery demo

Full-stack food ordering app (React + Vite + Tailwind, Express + MongoDB, optional Redis cache, Socket.io live order updates). Restaurants and menus are stored in **MongoDB** (manage with **MongoDB Compass** or the admin API).

## Prerequisites

- Node.js 20+ recommended
- MongoDB (local, Docker, or Atlas)
- Optional: Redis for API caching

## Quick start (development)

### 1. Backend

```bash
cd server
cp .env.example .env
# Edit .env — set MONGODB_URL and JWT_SECRET
npm install
npm run dev
```

API listens on **http://localhost:3001** by default.

Optional seed data:

```bash
npm run seed
```

### 2. Frontend

From the **repository root** (uses `.npmrc` with `legacy-peer-deps` for `vite-plugin-pwa` + Vite 8):

```bash
npm install
npm run dev
```

Vite runs on **http://localhost:5173** and proxies `/api` and `/socket.io` to the backend.

### Environment (frontend)

Copy `.env.example` to `.env` if you use the live tracking map:

```env
VITE_GOOGLE_MAPS_API_KEY=your_browser_key
```

Enable **Maps Embed API** in Google Cloud and restrict the key by HTTP referrer (e.g. `http://localhost:5173/*`).

Other optional vars:

```env
# Optional — defaults to same origin (works with Vite proxy)
# VITE_SOCKET_ORIGIN=http://localhost:3001
```

### Stripe + Google (server)

In `server/.env` add `STRIPE_SECRET_KEY` (`sk_test_...`), `STRIPE_WEBHOOK_SECRET`, `PUBLIC_APP_URL` (e.g. `http://localhost:5173`), and `GOOGLE_MAPS_API_KEY` (Geocoding API) so orders save map coordinates. Card/UPI uses **Stripe Checkout**; success returns to `/checkout/success`. For webhooks locally:

```bash
stripe listen --forward-to localhost:3001/api/payments/webhook
```

For production, point your hosted frontend at the real API URL (see below).

## Docker (API + Mongo + Redis)

```bash
docker compose up --build
```

This starts MongoDB, Redis, and the API. Run the Vite app on your machine with `npm run dev` and keep `vite.config.js` proxy targeting `http://localhost:3001`.

## Features (high level)

- **Roles:** customer, restaurant partner, delivery rider, platform admin
- JWT auth, saved addresses, server-synced cart & favorites, in-app notifications
- Stripe Checkout (card/UPI) + COD, coupon validation, server-side order pricing
- Socket.io (JWT-authenticated) for live order status, tracking, and notifications
- Restaurant panel: menu, orders, KYC, coupons, rider assignment, insights
- Rider panel: online/offline, pickup → deliver, GPS sharing, earnings dashboard
- Admin: users, restaurants, orders, riders/KYC, block accounts, platform settings
- Optional Redis caching; PWA in production builds

## Deployment

### Frontend — Vercel

1. Import the repo; root directory = project root.
2. Build: `npm run build` (see `vercel.json`).
3. Environment variables:
   - `VITE_GOOGLE_MAPS_API_KEY` — Maps Embed for tracking UI
   - `VITE_SOCKET_ORIGIN` — your API URL (e.g. `https://zesty-api.onrender.com`) if not same-origin
4. Point API CORS: set `CORS_ORIGINS` on the server to your Vercel URL(s).

### Backend — Render / Railway

1. Deploy `server/` (see `render.yaml` for Render).
2. Required env: `MONGODB_URL` (Atlas), `JWT_SECRET`, `PUBLIC_APP_URL` (Vercel URL).
3. Stripe: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (webhook URL → `/api/payments/webhook`).
4. Maps: `GOOGLE_MAPS_API_KEY` (Geocoding API).
5. Serve the built SPA from the same service (place `dist/` at repo root after `npm run build` in CI) **or** host frontend separately on Vercel only.

### MongoDB Atlas

Create a cluster, allow network access, use connection string in `MONGODB_URL`.

### Demo accounts (empty DB seed)

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@zesty.com | admin123 |
| Restaurant | restaurant@zesty.com | ZestyRestaurant!123 |
| Rider | rider@zesty.com | ZestyRider!123 |

## Scripts

| Location | Command | Description |
|----------|---------|-------------|
| Root | `npm run dev` | Vite dev server |
| Root | `npm run build` | Production frontend build |
| Root | `npm run lint` | ESLint |
| Root | `npm run format` | Prettier |
| `server/` | `npm run dev` | API with nodemon |
| `server/` | `npm start` | API (production) |
| `server/` | `npm run seed` | Sample data |

## Project layout

- `src/` — React app (pages, contexts, hooks, components)
- `server/` — Express API (MVC-style routes, Mongoose models in `db.js`)
- `docker-compose.yml` — local MongoDB + Redis + API

## License

Private / demo — adjust as needed.
