# TwinOps — Deployment Guide

## Recommended Production Topology

- **Frontend:** Cloudflare Pages (static Vite production build from `frontend/dist`)
- **Backend:** Railway / Render / single Node.js container running `backend/dist/server.js` (single-process simulation scheduler ownership; do not scale to multiple replicas without external scheduler locking)
- **Database:** MongoDB Atlas (replica set required for multi-document ACID transactions)

## Required Environment Variables

See [.env.example](../.env.example) for the full list:

- `NODE_ENV=production`
- `PORT=4000`
- `CLIENT_ORIGIN=https://<your-frontend-domain>`
- `MONGODB_URI=<mongodb+srv-connection-string>`
- `JWT_SECRET=<strong-random-secret-32-plus-chars>`
- `COOKIE_SECURE=true`
- `COOKIE_SAME_SITE=none` (if frontend and backend are on separate origins) or `lax` (recommended same-site reverse proxy)
- `VITE_API_BASE_URL=https://<your-api-domain>/api/v1` (or `/api/v1` if proxied)
- `VITE_SOCKET_URL=https://<your-api-domain>` (or empty if same-origin)

## Build & Start Commands

```bash
npm ci
npm run build
npm run seed   # run once to ensure demo operator & 19 V5.1 assets exist
node backend/dist/server.js
```

## Health Check
- `GET /api/v1/health` returns `200` with `{ success: true, data: { status: "ok", database: "connected" } }`.
