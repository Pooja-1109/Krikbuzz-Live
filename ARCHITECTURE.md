# Architecture — Krikbuzz Live

This document describes the **actual Stage 1 architecture** currently implemented in this repository and clearly separates it from the **planned architecture** for future stages.

---

## 1. Current Architecture (Stage 1 — Implemented)

Krikbuzz Live is organized as an **npm workspaces monorepo** using **JavaScript ES Modules** (`"type": "module"`) across the root, frontend, and backend.

```text
Browser (React 19 + Vite + Tailwind CSS + React Router)
   │
   ├── Static Preview Data  ──► frontend/src/services/previewMatches.js
   ├── Local WebP Images    ──► frontend/src/assets/images/*.webp
   │
   └── GET /api/health (proxied via Vite in dev to :5000)
          │
          ▼
HTTP Server (Node.js)
   ├── Express 5 App (backend/src/app.js)
   │      ├── CORS middleware (env.allowedOrigins)
   │      ├── express.json({ limit: "1mb" })
   │      ├── requestLogger
   │      ├── /api routes ──► healthRoutes ──► healthController
   │      ├── notFound (404 JSON)
   │      └── errorHandler (centralized JSON errors)
   │
   └── Socket.IO Server (backend/src/socket/index.js)
          └── Connection / disconnect logging only (no rooms/events yet)
```

---

## 2. Frontend & Backend Responsibilities

### Frontend (`frontend/`)
- **Routing (`App.jsx`):** Defines `/`, `/matches/:matchId`, and wildcard 404 fallback inside `MainLayout`.
- **Layout (`layouts/MainLayout.jsx`):** Persistent `Navbar`, active route `<Outlet />`, `Footer`, and mobile `MobileBottomNav`. Calls `useBackendHealth` once on mount.
- **Health Check (`hooks/useBackendHealth.js` + `services/api.js`):** Sends `GET /api/health` (relative `/api` in dev via Vite proxy, or `VITE_API_URL` override) to display accurate backend status.
- **Pages:**
  - `HomePage.jsx`: Hero photograph, featured demo match card, and filterable upcoming/recent match listing.
  - `MatchCentrePage.jsx`: Focused scoreboard header, match switcher, single-panel tab bar (`Commentary`, `Predictions`, `Leaderboard`, `Fan Chat`, `Ask the Match`), and venue sidebar card.
  - `NotFoundPage.jsx`: Simple 404 route.
- **Components:** Reusable UI units (`BrandMark`, `TeamCrest`, `SafeImage`, `MatchCard`, `Navbar`, `Footer`, `MobileBottomNav`) and match-specific panels under `components/match/`.
- **Preview Data (`services/previewMatches.js`):** Static cricket match snapshots clearly separated from network calls so they can be replaced cleanly with API calls later.

### Backend (`backend/`)
- **`config/env.js`:** Loads `.env` (backend-level or root fallback) and validates `NODE_ENV`, `PORT`, and `CORS_ORIGIN` using Zod. Exits fast if invalid.
- **`app.js`:** Configures Express 5 (disables `x-powered-by`), CORS whitelist, JSON body parsing, request logging, `/api` router, 404 handler, and centralized error handler.
- **`server.js`:** Wraps Express in a Node `http.Server`, attaches Socket.IO, listens on `env.PORT`, and registers graceful `SIGINT`/`SIGTERM` shutdown.
- **`routes/` & `controllers/`:** Currently expose `GET /api/health` returning `{"status":"ok"}`.
- **`services/` & `utils/`:** Reserved empty directories (`.gitkeep`) for Stage 2+ domain logic and shared helpers.

---

## 3. Current API Request Flow

1. Frontend calls `getHealthStatus(signal)` in `frontend/src/services/api.js`.
2. In development, Vite proxies `/api/*` to `http://localhost:5000` (configured in `frontend/vite.config.js`).
3. Express runs `cors` → `express.json` → `requestLogger` → `routes/index.js` → `routes/healthRoutes.js` → `controllers/healthController.js`.
4. `healthController` responds with HTTP `200` and `{"status":"ok"}`.
5. `requestLogger` writes method, path, status code, and duration on response finish.
6. Unknown paths hit `notFound` (`404` JSON); thrown errors pass to `errorHandler`.

---

## 4. Socket.IO Foundation (Current)

- Initialized in `backend/src/socket/index.js` with the same `env.allowedOrigins` CORS list as Express.
- Handles `connection` and `disconnect` events and logs socket IDs.
- **No** rooms, authentication middleware, commentary broadcasts, chat messages, or prediction events are implemented yet.

---

## 5. Planned Architecture (Future Stages — Not Yet Implemented)

```text
React Frontend (REST + socket.io-client)
   │
   ├── REST API (/api/auth, /api/matches, /api/predictions, /api/ai)
   │      ├── Zod request validation
   │      ├── JWT + bcrypt auth middleware
   │      └── Service layer (matches, predictions, leaderboard, Gemini AI)
   │
   ├── Socket.IO Rooms (match:<id>)
   │      ├── ball:update / score:update
   │      ├── prediction:locked / prediction:result
   │      └── chat:message
   │
   └── PostgreSQL + Prisma ORM
          ├── User, Match, Innings, BallEvent
          ├── Prediction, LeaderboardEntry
          └── ChatMessage
```

Future additions will plug into the existing `backend/src/services/`, `controllers/`, `routes/`, and `socket/` folders without restructuring Stage 1.
