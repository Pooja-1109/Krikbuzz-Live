# Krikbuzz Live

A full-stack live cricket match centre built with **JavaScript (ES Modules)** as a monorepo (`frontend/` and `backend/`).

> **Current Status:** Production-ready full-stack competition build verified against **Supabase PostgreSQL 17.12**, **CricketData / CricAPI**, **Google Gemini**, and **GNews API**. Automated backend (`26/26` files, `119/119` tests) and frontend (`4/4` files, `17/17` tests) suites use fast in-memory repositories. Optional **Redis pub/sub (`G1`)** is implemented and unit-tested with a mock broker (*not yet tested against a live Redis server*). **AI Innings Summaries (`G2`)** are implemented, grounded, and exposed at `GET /api/matches/:id/summaries`. External provider feeds (`CricketData`, `Gemini`, `GNews`) are subject to provider rate limits and daily quotas; clean fallbacks and circuit-breaker cooldowns handle outages honestly. Cloud deployment remains unstarted.

---

## 1. Project Overview

Krikbuzz Live pairs a clean, responsive React + Vite + Tailwind CSS interface with an Express 5 + native WebSocket (`ws`) backend. It delivers real-time simulated ball-by-ball updates, reconnect replay without gaps or duplicates, over predictions with leaderboard rankings, moderated fan chat, AI commentary (with template fallback), and a grounded **Ask the Match** assistant.

## 2. Implemented Features

- **Authentication & Roles:** Signup (`201`), login (`200`), current user (`GET /api/auth/me`), `bcrypt` password hashing, HS256 JWT tokens, `requireAuth` / `requireRole` middleware, and admin role assignment via `ADMIN_EMAILS`.
- **Pure Cricket Scoring Engine:** Deterministic delivery engine (`backend/src/domain/scoring.js`) supporting runs (`0–6`), wides, no-balls, byes, leg-byes, wickets, strike rotation, overs, run rate, required run rate, target, partnerships, last six balls, and innings/match completion.
- **Real Cricket Data, Squads & Statistical Predictions (CricketData / CricAPI):** Backend-only adapter (`backend/src/services/cricketData/` + `backend/src/domain/cricketNormalizer.js` + `backend/src/domain/matchPrediction.js`) serving live/upcoming/completed real fixtures with strict `LIVE` / `UPCOMING` / `COMPLETED` / `UNKNOWN` classification (excluding tossed/ambiguous fixtures from `UPCOMING`), 120 s caching, request coalescing, `/squad` lookup (honestly reporting unannounced squads), and transparent statistical win-probability calculations (`[5%, 95%]` clamped logistic model for live 2nd-innings chases; official result only for completed matches; insufficient-data messaging for upcoming matches). Never mixed with the internal `DEMO` simulator.
- **Real Cricket News (GNews API):** Backend-only adapter (`backend/src/services/news/service.js`) authenticating via `X-Api-Key` header with 30-minute caching (`NEWS_CACHE_TTL_MS=1800000`), request coalescing, deduplication, cricket-relevance filtering (excluding unrelated movie/entertainment reviews), newest-first sorting, stale `429` cache fallback, and explicit free-plan 12-hour delay disclosure.
- **Real Gemini AI Features (`backend/src/services/realMatchAiService.js` + `askService.js`):**
  - **AI Match Insights** (`GET /api/cricket/insights`), **AI Match Analysis** (`GET /api/cricket/matches/:id/analysis`), **Prediction Explanations** (`GET /api/cricket/matches/:id/prediction`), and **Ask the Match** chat (`POST /api/cricket/matches/:id/ask`).
  - Cached by match-state digest, grounded in verified match facts, with explicit source badges (`Gemini analysis`, `Match facts`, `Fallback`, `Data unavailable`).
  - Background simulator AI commentary is disabled by default (`SIM_AI_COMMENTARY=false`) to prevent exhausting LLM API quotas.
- **Demo Match Simulator & Match APIs:** Server-side simulator driving the clearly labelled `DEMO` match (`India vs Australia`) at `SIM_INTERVAL_MS` (≤ 3000 ms), rolling over cycles after completion, with admin controls (`start`, `pause`, `step`, `reset`) and REST endpoints for match list, match details, and ball replay (`?since=`).
- **Native WebSocket Hub & Replay:** Built on `ws` (`noServer: true` on `/ws?matchId=<id>&since=<seq>`). Features initial snapshots, per-match 1,000-delivery ring buffer, contiguous `mergeReplay`, single-stringify broadcast, 25 s heartbeat pings, and 1 MB slow-client backpressure termination. No Socket.IO dependency.
- **Over Predictions & Leaderboard:** Bucket predictions (`0-5`, `6-10`, `11+`), strict server-side open/locked window checks, duplicate protection (`409 PREDICTION_DUPLICATE`), idempotent scoring on `over_end` (10 pts exact, 3 pts adjacent), live WebSocket updates, and deterministic leaderboard ordering.
- **Moderated Fan Chat:** Chronological history (`GET /api/matches/:id/chat`, latest 50), authenticated posting (`POST /api/matches/:id/chat`), sliding-window rate limiter (`5` messages / `10 s` per user with `Retry-After`), LLM moderation with local normalized blocklist/spam fallback (`422 MESSAGE_BLOCKED`), plain-text React rendering, and live WebSocket broadcast.
- **AI Commentary & Ask the Match:**
  - Non-blocking asynchronous commentary queue (concurrency `2`, max pending `50`, `4 s` timeout), strict `validateCommentary`, and deterministic template fallback.
  - Fact-sheet builder (`backend/src/domain/factSheet.js`), numeric grounding validator (`backend/src/domain/grounding.js`), deterministic intent router, prompt-injection wrapping, IP rate limiter (`10` / `60 s`), refusal for unsupported questions, and grounded template fallback.
- **Responsive Accessible Frontend:**
  - Deep-navy sports-broadcast UI (lime + cyan accents) with pill-style responsive `Navbar`, real-photo hero carousel, split-arena **VS Upcoming Match Cards** with live countdowns and interactive **Match Preview Modal**, dedicated **`/news`** and **`/credits`** pages, real **Match Centre** with `Statistical Prediction`, `AI Match Analysis`, and modern **Ask the Match** chat thread (`Retry` + typing indicator), `Login`, and `Signup`.
  - No public Demo/Simulator banners or dev `"API connected"` badges on the public Home UI.
  - Strict dev CORS support for `http://localhost:5173` and `http://localhost:5174` (exact origin allowlist required in production; wildcard `*` stripped).
  - Live `useMatchFeed` hook, `feedReducer`, jittered exponential backoff WebSocket client, accessible `aria-live` announcements, and mobile safe-area bottom navigation.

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
| `GET` | `/api/cricket/insights` | Public | Real-match slate summary (cached Gemini + fallback) |
| `GET` | `/api/cricket/matches` | Public | Real CricketData matches grouped (`live`, `upcoming`, `completed`, `unknown`), cached |
| `GET` | `/api/cricket/matches/:id` | Public | Single real CricketData match summary (no invented commentary/scorecard) |
| `GET` | `/api/cricket/matches/:id/squad` | Public | Confirmed squad list (only when `hasSquad === true`) |
| `GET` | `/api/cricket/matches/:id/prediction` | Public | Statistical prediction + grounded Gemini explanation |
| `GET` | `/api/cricket/matches/:id/analysis` | Public | Verified match facts + calculations + Gemini analysis |
| `POST` | `/api/cricket/matches/:id/ask` | Public (IP limited) | Grounded real-match Ask the Match Q&A |
| `GET` | `/api/news` | Public | Filtered GNews cricket headlines (30-min cache, `X-Api-Key` header) |
| `GET` | `/api/matches` | Public | List demo simulator matches with live score summary |
| `GET` | `/api/matches/:id` | Public | Match details & scoreboard snapshot |
| `GET` | `/api/matches/:id/balls?since=0` | Public | Ball replay in ascending `seq` order |
| `GET` | `/api/matches/:id/summaries` | Public | Persisted 3-highlight innings summaries |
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
- `LLM_API_KEY` / `LLM_MODEL` *(backend-only; verified live with `gemini-3-flash-preview`)*
- `SIM_AI_COMMENTARY` *(default `false` — keeps background simulator from consuming LLM quota)*
- `CRICKET_DATA_PROVIDER` (`cricketdata` | `none`) / `CRICKET_API_KEY` / `CRICKET_API_BASE_URL` / `CRICKET_CACHE_TTL_MS`
- `NEWS_API_PROVIDER` (`gnews` | `none`) / `NEWS_API_KEY` / `NEWS_API_BASE_URL` / `NEWS_CACHE_TTL_MS` *(default `1800000` = 30 min)*
- `REDIS_URL` *(optional — reserved for Task 14 horizontal scaling)*
- `VITE_API_URL` *(optional frontend override; leave blank in dev to use Vite proxy; set to deployed backend origin in production if hosted separately)*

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

- **External LLM:** Verified live with **Gemini (`gemini-3-flash-preview`)** for Match Insights, Match Analysis, Match Preview, and Ask the Match (`gemini-flash-lite-latest` hit HTTP `429` daily free-tier quota during testing). Safe fallbacks handle quota/network errors automatically.
- **GNews Free Plan:** Non-commercial use, 100 requests/day, max 10 articles/request, and a 12-hour article delay (disclosed on Home and `/news`).
- **Live External Cricket Data:** Integrated via CricketData/CricAPI (free-tier quota `100` hits/day, `120 s` server cache). Summary endpoints do not include ball-by-ball commentary, individual player scorecards, or historical form; unavailable sections are honestly marked.
- **Redis & Bonus Features (not yet started):** Redis pub/sub bus and leader lock (Task 14 in `tasks.md`), innings summaries, offline PWA / push notifications / voice Ask (Task 15), and cloud deployment verification (Task 17).
- **Note on Prisma CLI + root `.env`:** At runtime, `backend/src/config/env.js` loads root `.env` automatically; when running Prisma CLI migrations manually from `backend/`, pass root `.env` variables in the environment so credentials remain in a single gitignored root `.env` file.

### Image Credits (Wikimedia Commons, local WebP — full list at `/credits`)
- `hero-action.webp` — The Gabba international cricket match by Panthus (`CC0`)
- `hero-stadium.webp` — *Lord's Cricket Ground.jpg* by Shryta234 (`CC BY-SA 4.0`, cropped)
- `match-wankhede.webp` — *Wankhede stadium.jpg* by Manas46951 (`CC BY-SA 4.0`)
- `stadium-mcg.webp` — *Melbourne Cricket Ground, west remote view 20230219 1.jpg* by DXR (`CC BY-SA 4.0`)
- `cricket-ball.webp` — *Cricket ball on grass.jpg* by Matthew Bowden, www.digitallyrefreshing.com (`Attribution`)
