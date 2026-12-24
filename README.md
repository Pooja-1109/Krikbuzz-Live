# Krikbuzz Live

A full-stack live cricket match centre built with **JavaScript (ES Modules)** as a monorepo (`frontend/` and `backend/`).

> **Current Status:** Tasks **1–13** are complete and verified. Runtime persistence is verified against **Supabase PostgreSQL 17.12** (`DATABASE_URL` pooled + `DIRECT_URL` migrations, initial migration `20261224082126_init`), while automated unit/contract/property tests continue using fast **in-memory repositories** and demo mode works cleanly whenever `DATABASE_URL` is omitted. External LLM live calls (`LLM_API_KEY`), Redis horizontal scaling, bonus features, and cloud deployment remain pending.

---

## 1. Project Overview

Krikbuzz Live pairs a clean, responsive React + Vite + Tailwind CSS interface with an Express 5 + native WebSocket (`ws`) backend. It delivers real-time simulated ball-by-ball updates, reconnect replay without gaps or duplicates, over predictions with leaderboard rankings, moderated fan chat, AI commentary (with template fallback), and a grounded **Ask the Match** assistant.

## 2. Implemented Features

- **Authentication & Roles:** Signup (`201`), login (`200`), current user (`GET /api/auth/me`), `bcrypt` password hashing, HS256 JWT tokens, `requireAuth` / `requireRole` middleware, and admin role assignment via `ADMIN_EMAILS`.
- **Pure Cricket Scoring Engine:** Deterministic delivery engine (`backend/src/domain/scoring.js`) supporting runs (`0–6`), wides, no-balls, byes, leg-byes, wickets, strike rotation, overs, run rate, required run rate, target, partnerships, last six balls, and innings/match completion.
- **Real Cricket Data API (CricketData / CricAPI):** Backend-only adapter (`backend/src/services/cricketData/` + `backend/src/domain/cricketNormalizer.js`) serving `GET /api/cricket/matches` and `GET /api/cricket/matches/:id` with strict `LIVE` / `UPCOMING` / `COMPLETED` / `UNKNOWN` classification, 120 s caching, concurrent request coalescing, HTTP-200 failure/quota detection, key redaction, and separate `/ws?matchId=live-feed` change-only broadcasts. Never mixed with the `DEMO` simulator match.
- **Demo Match Simulator & Match APIs:** Server-side simulator driving the clearly labelled `DEMO` match (`India vs Australia`) at `SIM_INTERVAL_MS` (≤ 3000 ms), rolling over cycles after completion, with admin controls (`start`, `pause`, `step`, `reset`) and REST endpoints for match list, match details, and ball replay (`?since=`).
- **Native WebSocket Hub & Replay:** Built on `ws` (`noServer: true` on `/ws?matchId=<id>&since=<seq>`). Features initial snapshots, per-match 1,000-delivery ring buffer, contiguous `mergeReplay`, single-stringify broadcast, 25 s heartbeat pings, and 1 MB slow-client backpressure termination. No Socket.IO dependency.
- **Over Predictions & Leaderboard:** Bucket predictions (`0-5`, `6-10`, `11+`), strict server-side open/locked window checks, duplicate protection (`409 PREDICTION_DUPLICATE`), idempotent scoring on `over_end` (10 pts exact, 3 pts adjacent), live WebSocket updates, and deterministic leaderboard ordering.
- **Moderated Fan Chat:** Chronological history (`GET /api/matches/:id/chat`, latest 50), authenticated posting (`POST /api/matches/:id/chat`), sliding-window rate limiter (`5` messages / `10 s` per user with `Retry-After`), LLM moderation with local normalized blocklist/spam fallback (`422 MESSAGE_BLOCKED`), plain-text React rendering, and live WebSocket broadcast.
- **AI Commentary & Ask the Match:**
  - Non-blocking asynchronous commentary queue (concurrency `2`, max pending `50`, `4 s` timeout), strict `validateCommentary`, and deterministic template fallback.
  - Fact-sheet builder (`backend/src/domain/factSheet.js`), numeric grounding validator (`backend/src/domain/grounding.js`), deterministic intent router, prompt-injection wrapping, IP rate limiter (`10` / `60 s`), refusal for unsupported questions, and grounded template fallback.
- **Responsive Accessible Frontend:**
  - Dark-navy sports-broadcast UI (lime + cyan accents) with local licensed WebP cricket photography (`Home` hero carousel, horizontal live strip, category filters, `Match Centre` with live `Scorecard` tab, `Login`, `Signup`).
  - Live `useMatchFeed` hook, `feedReducer` (contiguous sequence application + automatic REST gap fill), full-jitter exponential backoff WebSocket client, shared `LoadingView` / `EmptyView` / `ErrorView` (with retry), polite `aria-live` ball announcements, keyboard arrow-key tab navigation, visible focus rings, and mobile safe-area bottom navigation.

## 3. Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 6, JavaScript (ES Modules), Tailwind CSS 4, React Router 7, Lucide React |
| **Backend** | Node.js, Express 5, JavaScript (ES Modules), native `ws`, Zod 3, bcrypt, jsonwebtoken, dotenv, cors |
| **Database Layer** | Repository abstraction with **Prisma 6.19.3 / Supabase PostgreSQL 17.12** (verified) and **in-memory** fallback for tests/demo mode |
| **Optional LLM Adapters** | `none` (default), `gemini`, `groq`, `openrouter` (backend-only via `fetch` + `AbortSignal.timeout`) |
| **Testing** | Vitest, Supertest, `fast-check`, React Testing Library, `jest-dom`, `jsdom` |
| **Language** | JavaScript ES Modules only (`0` TypeScript/TSX files) |

## 4. Architecture

```text
React Frontend (Vite + Tailwind)
  ├── REST via services/api.js (Bearer JWT, /api/*)
  └── Native WebSocket via services/liveSocket.js (/ws?matchId=demo&since=N)
        │
Express 5 Backend (createApp({ repos, llm, bus, ... }))
  ├── Auth, Match, Prediction, Chat & Ask routes/controllers
  ├── Pure domain modules (scoring, replay, buckets, predictionWindow,
  │     rateLimiter, moderation, commentary, factSheet, grounding)
  ├── Services (simulator, predictionService, chatService,
  │     commentaryService, askService, llm adapters)
  ├── Local EventEmitter bus (backend/src/events/bus.js)
  ├── Native ws hub + 1,000-ball ring buffer (backend/src/socket/hub.js)
  └── Repository layer (in-memory default | Prisma/PostgreSQL ready)
```

## 5. Folder Structure

```text
krikbuzz-live/
├── .env.example
├── .gitignore
├── ARCHITECTURE.md
├── package.json
├── README.md
├── backend/
│   ├── package.json
│   ├── prisma/schema.prisma
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── config/env.js
│   │   ├── controllers/
│   │   ├── db/prisma.js
│   │   ├── domain/
│   │   ├── events/bus.js
│   │   ├── middleware/
│   │   ├── repositories/
│   │   │   ├── memory/
│   │   │   └── prisma/
│   │   ├── routes/
│   │   ├── scripts/seedAdmin.js
│   │   ├── services/
│   │   │   └── llm/
│   │   ├── socket/hub.js
│   │   └── utils/
│   └── tests/
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── assets/images/
        ├── components/
        │   └── match/
        ├── context/AuthContext.jsx
        ├── domain/feedReducer.js
        ├── hooks/
        ├── layouts/MainLayout.jsx
        ├── pages/
        ├── services/
        └── styles/index.css
```

## 6. Key API & WebSocket Endpoints

| Protocol / Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server health (`{"status":"ok"}`) |
| `POST` | `/api/auth/signup` | Public | Register fan (or admin if in `ADMIN_EMAILS`) |
| `POST` | `/api/auth/login` | Public | Issue JWT token |
| `GET` | `/api/auth/me` | Bearer JWT | Return current sanitized user |
| `GET` | `/api/cricket/matches` | Public | Real CricketData matches grouped (`live`, `upcoming`, `completed`, `unknown`), cached |
| `GET` | `/api/cricket/matches/:id` | Public | Single real CricketData match summary (no invented commentary/scorecard) |
| `GET` | `/api/matches` | Public | List demo simulator matches with live score summary |
| `GET` | `/api/matches/:id` | Public | Match details & scoreboard snapshot |
| `GET` | `/api/matches/:id/balls?since=0` | Public | Ball replay in ascending `seq` order |
| `POST` | `/api/matches/:id/simulate` | Admin JWT | Simulator controls (`start`, `pause`, `step`, `reset`) |
| `GET` | `/api/matches/:id/predictions/open` | Public | Current prediction window status |
| `POST` | `/api/matches/:id/predictions` | Bearer JWT | Submit over prediction |
| `GET` | `/api/matches/:id/predictions/me` | Bearer JWT | Authenticated user's predictions & points |
| `GET` | `/api/matches/:id/leaderboard` | Public | Ranked leaderboard |
| `GET` | `/api/matches/:id/chat` | Public | Latest 50 chat messages (chronological) |
| `POST` | `/api/matches/:id/chat` | Bearer JWT | Rate-limited, moderated chat post |
| `POST` | `/api/matches/:id/ask` | Public (IP limited) | Grounded match Q&A |
| `WS` | `/ws?matchId=demo&since=<seq>` | Public | Snapshot, live events, and reconnect replay |

## 7. Environment Setup

Create a single gitignored **root `.env`** file (do not place real secrets in `.env.example`):

- `PORT` (default `5000`)
- `NODE_ENV` (`development` | `production` | `test`)
- `CORS_ORIGIN` (default `http://localhost:5173`)
- `DATABASE_URL` *(Supabase pooled connection string, port `6543`, `?pgbouncer=true`; omit in dev to use in-memory mode)*
- `DIRECT_URL` *(Supabase direct connection string, port `5432`, used by Prisma migrations)*
- `JWT_SECRET` *(≥ 16 chars; ephemeral dev secret generated if omitted in dev)*
- `JWT_TTL` (default `12h`)
- `ADMIN_EMAILS` *(comma-separated admin allowlist)*
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` *(optional seed script credentials)*
- `DEMO_OVERS` (default `5`)
- `SIM_INTERVAL_MS` (default `2500`, max `3000`)
- `LLM_PROVIDER` (`none` | `gemini` | `groq` | `openrouter`, default `none`)
- `LLM_API_KEY` / `LLM_MODEL` *(backend-only, optional)*
- `VITE_API_URL` *(optional frontend override; leave blank in dev to use Vite proxy)*

> **Security Note:** Do not store API keys inside `.env.example`. If any provider key was placed in `.env.example`, move it to root `.env`, clear `.env.example`, and rotate the key.

## 8. Installation, Run & Test Commands

Prerequisites: **Node.js 20+** and **npm**. On Windows PowerShell, use `npm.cmd`.

```bash
# Install dependencies
npm.cmd install

# Run backend and frontend together in development
npm.cmd run dev

# Or run separately
npm.cmd run dev:backend     # http://localhost:5000
npm.cmd run dev:frontend    # http://localhost:5173

# Run all backend and frontend tests (unit, contract, property, WS load, UI)
npm.cmd test

# Build frontend for production
npm.cmd run build

# Start backend in production/standard mode
npm.cmd start
```

When PostgreSQL is configured in root `.env`:

```bash
npm.cmd exec --workspace=backend prisma migrate dev --name init
npm.cmd run prisma:generate --workspace=backend
npm.cmd run seed:admin --workspace=backend
```

## 9. Demo Mode Explanation

When `DATABASE_URL` is omitted in development, the backend runs with **in-memory repositories** and starts the simulated `demo` match (`India vs Australia`) automatically. Scores, commentary, predictions, leaderboard rankings, and fan chat are completely real end-to-end inside the running server, and reset on restart. When `LLM_PROVIDER=none` (or when an external LLM fails/times out), commentary, Ask the Match, and moderation use deterministic local fallbacks so match delivery is never blocked.

## 10. Current Limitations

- **External LLM:** Adapters for `gemini`, `groq`, and `openrouter` are implemented and fallback-tested via stubs; live external provider verification is pending a configured `LLM_API_KEY`.
- **Live External Cricket Data:** Integrated via CricketData/CricAPI (`GET /api/cricket/matches` & `/api/cricket/matches/:id`, free-tier quota `100` hits/day, `120 s` server cache). Summary endpoints return scores, status, venue, and schedule only — ball-by-ball commentary and detailed scorecards for real matches are honestly marked unavailable.
- **Redis & Bonus Features (not yet started):** Redis pub/sub bus and leader lock (Task 14 in `tasks.md`), innings summaries, offline PWA / push notifications / voice Ask (Task 15), and cloud deployment verification (Task 17).
- **Note on Prisma CLI + root `.env`:** At runtime, `backend/src/config/env.js` loads root `.env` automatically; when running Prisma CLI migrations manually from `backend/`, pass root `.env` variables in the environment so credentials remain in a single gitignored root `.env` file.

### Image Credits (Wikimedia Commons, local WebP)
- `hero-stadium.webp` — *Lord's Cricket Ground.jpg* by Shryta234 (`CC BY-SA 4.0`, cropped)
- `match-wankhede.webp` — *Wankhede stadium.jpg* by Manas46951 (`CC BY-SA 4.0`)
- `stadium-mcg.webp` — *Melbourne Cricket Ground, west remote view 20230219 1.jpg* by DXR (`CC BY-SA 4.0`)
- `cricket-ball.webp` — *Cricket ball on grass.jpg* by Matthew Bowden, www.digitallyrefreshing.com (`Attribution`)
