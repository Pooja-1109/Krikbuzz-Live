# 🏏 Krikbuzz Live

**Every Ball. Every Moment.**

A real-time cricket match centre built to bring live scores, ball-by-ball commentary, AI-powered cricket insights, over predictions, and fan interaction into one fast, responsive platform.

![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?logo=javascript&logoColor=black)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express%205-339933?logo=node.js&logoColor=white)
![WebSocket](https://img.shields.io/badge/WebSocket-Native%20ws-B7F34A?logoColor=black)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20Prisma-3ECF8E?logo=supabase&logoColor=white)
![Gemini AI](https://img.shields.io/badge/Gemini%20AI-Grounded%20Q%26A-8E75B2?logo=googlegemini&logoColor=white)

---

## Table of Contents

- [Project Overview](#project-overview)
- [Key Features](#key-features)
- [Screenshots](#screenshots)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [How Real-Time Updates Work](#how-real-time-updates-work)
- [Demo vs Official Match Data](#demo-vs-official-match-data)
- [Installation and Setup](#installation-and-setup)
- [Environment Variables](#environment-variables)
- [API Documentation](#api-documentation)
- [Testing & Verification](#testing--verification)
- [Project Structure](#project-structure)
- [Future Improvements](#future-improvements)
- [Author](#author)

---

## Project Overview

Cricket fans follow matches on their phones and expect instant scores, crisp commentary, and lively fan interaction the moment a ball is bowled. When thousands of fans open the same match screen simultaneously, polling falls behind, dropped connections miss balls, and static scorecards feel lifeless.

**Krikbuzz Live** solves this with a full-stack **JavaScript ES-module monorepo** featuring:

- A **native WebSocket hub (`ws`)** with contiguous sequence numbers and automatic reconnect replay so fans never miss a delivery.
- A **persistent PostgreSQL backend (Supabase + Prisma 6)** with clean repository abstraction (in-memory repositories remain available for tests and zero-DB local runs).
- **Real official match data** from **CricketData.org / CricAPI** strictly separated from the **20-over simulated India vs Australia Live Demo**.
- **Grounded AI features** powered by **Gemini** (with deterministic template fallbacks so scores and stats are never fabricated).

---

## Key Features

### ✅ Implemented & Verified

- **Full-Screen Cricket Stadium Slider (`/`):** Edge-to-edge auto-rotating 5-slide stadium showcase with arrows, indicator dots, touch swipe, headline, action buttons, and dynamic Live / Upcoming / Results counters — zero vertical scrolling on desktop or mobile.
- **Clean 6-Item Navigation:** `Home`, `Live`, `Live Demo` (distinctive pill), `Upcoming`, `Results`, and `News` — with Predictions and Leaderboard neatly tucked inside Live Demo.
- **Official Real-World Matches (`/live`, `/upcoming`, `/results`):** Powered exclusively by **CricketData.org / CricAPI** with server-side caching, request coalescing, quota cooldown protection, `/match_info` live enrichment, `/match_scorecard` normalization, IST (`Asia/Kolkata`) time conversion, and strict filtering of past/TBC/TBD fixtures.
- **Official Cricket News (`/news`):** Powered by **GNews API** with backend caching, deduplication, and cricket relevance filtering.
- **20-Over Simulated Live Demo (`/demo`):** Always-live **India vs Australia** T20 match driven by the backend simulator (1 delivery every ~2.5s), full player names, crisp SVG country flags, team-coloured player avatars, automatic innings transitions, and continuous looping.
- **Real-Time Scoreboard & Full Scorecards:** Prominent striker, non-striker, and bowler cards (`R`, `B`, `4s`, `6s`, `SR`, `O`, `M`, `R`, `W`, `Econ`), `CRR`, `RRR`, target, partnership, fall of wickets, and last 6 balls.
- **Readable Ball-by-Ball Commentary:** Colour-coded timeline cards highlighting `LATEST`, `FOUR`, `SIX`, `WICKET`, `EXTRA`, and `DOT BALL`, with filter pills (`All`, `Boundaries`, `Wickets`).
- **Native WebSocket Hub & Reconnect Replay:** Sequence-numbered broadcasts (`seq`), in-memory ring buffer, and automatic REST gap replay (`/api/matches/:id/balls?since=...`) so reconnecting fans catch up without duplicates or gaps.
- **Optional Redis Pub/Sub Scaling:** Multi-instance event bus via `ioredis` when `REDIS_URL` is configured (falls back cleanly to single-instance event bus when unset).
- **Authentication & Role-Based Access:** Bcrypt password hashing, JWT authentication, `fan` and `admin` roles, `ADMIN_EMAILS` allowlist, and protected endpoints.
- **Over Predictions & Scoring:** Two-step card selection + explicit Submit button inside Live Demo; server-side locking when ball 1 is bowled; duplicate prevention (`409` + DB unique constraint); scoring `10 pts` exact, `3 pts` adjacent, `0 pts` miss.
- **Fan Leaderboard:** Top-3 podium cards, monogram avatars, total points, exact hits, total predictions, accuracy %, active streak, and logged-in user highlight (includes an idempotent seed script for 12 clearly labeled `(Demo)` fan accounts).
- **Real-Time Fan Chat:** WebSocket-broadcast chat persisted in Supabase PostgreSQL with user avatars, timestamps, `5 messages / 10s` rate limiting (`429`), and AI/local moderation (`422`).
- **Ask the Match (AI Assistant):** Grounded Q&A using a deterministic match fact sheet + **Gemini** (automatically falls back to grounded templates if unavailable or if an LLM invents numbers).
- **AI Innings Summaries:** Generates 3 grounded highlights at innings completion (`GET /api/matches/:id/summaries`).
- **Responsive Design:** Verified cleanly across mobile (`375px`), tablet (`768px`), laptop (`1366×768`), and desktop (`1440×900`).

> **Note:** Predictions and Leaderboard rank-movement arrows and Today/Overall filter tabs are intentionally omitted because the database stores per-match scored predictions without historical rank snapshots.

---

## Screenshots

| Home — Full-Screen Stadium Slider | Live Demo — 20-Over Scoreboard & Commentary |
| --- | --- |
| ![Home full-screen slider](screenshots/home-slider.png) | ![Live Demo 20-over scoreboard and commentary](screenshots/live-demo-scoreboard-commentary.png) |

| Live Demo — Batting & Bowling Scorecard | Live Demo — Over Predictions |
| --- | --- |
| ![Live Demo scorecard](screenshots/live-demo-scorecard.png) | ![Live Demo predictions](screenshots/live-demo-predictions.png) |

| Live Demo — Top-3 Podium & Leaderboard | Live Demo — Real-Time Fan Chat |
| --- | --- |
| ![Live Demo leaderboard](screenshots/live-demo-leaderboard.png) | ![Live Demo fan chat](screenshots/live-demo-chat.png) |

| Live Demo — Ask the Match (AI) | Official Upcoming Matches (IST) |
| --- | --- |
| ![Live Demo Ask the Match](screenshots/live-demo-ask-ai.png) | ![Official upcoming matches](screenshots/upcoming-real-matches.png) |

---

## Technology Stack

| Layer | Technologies Actually Used |
| --- | --- |
| **Frontend** | React 19, Vite 6, Tailwind CSS 4, React Router 7, Lucide React (JavaScript ES Modules / JSX) |
| **Backend** | Node.js, Express 5, native WebSocket (`ws`), Zod validation, dotenv, CORS |
| **Database & ORM** | Supabase PostgreSQL, Prisma 6.19 (`@prisma/client`), plus in-memory repository fallback for tests |
| **Auth & Security** | JWT (`jsonwebtoken`), `bcrypt` password hashing, server-side rate limiting & moderation |
| **AI / LLM** | Google Gemini via configurable LLM adapter (`LLM_PROVIDER=gemini`) with grounded fact-sheet guardrails |
| **External Data** | CricketData.org / CricAPI (official live, upcoming, completed, scorecards, squads), GNews API (cricket news) |
| **Optional Scaling** | Redis pub/sub adapter (`ioredis`) activated when `REDIS_URL` is configured |
| **Testing** | Vitest 5, fast-check (property-based tests), Supertest, React Testing Library, jsdom |

*Zero TypeScript/TSX anywhere — 100% readable JavaScript ES modules.*

---

## Architecture

```mermaid
flowchart LR
  User["Fan (Browser / Phone)"] --> FE["React 19 + Vite Frontend"]
  FE -->|"REST JSON (/api)"| API["Express 5 API"]
  FE <-->|"Native WebSocket (/ws)"| HUB["WebSocket Hub (ws)"]

  API --> REPO["Repository Abstraction"]
  REPO --> DB[("Supabase PostgreSQL\n(Prisma 6)")]

  SIM["20-Over Demo Simulator\n(matchId=demo)"] -->|"Score + Persist"| REPO
  SIM -->|"Publish Events"| BUS["Event Bus\n(In-Memory / Optional Redis)"]
  BUS --> HUB
  BUS --> PRED["Prediction Scorer\n& Commentary"]

  API --> CD["CricketData.org / CricAPI\n(Cache + Coalescing)"]
  API --> GN["GNews API\n(30m+ Cache)"]
  API --> LLM["Gemini AI Adapter\n(Commentary / Ask / Moderation)"]
```

---

## How Real-Time Updates Work

1. **Delivery Generation:** The backend simulator (`backend/src/services/simulator.js`) generates a realistic cricket delivery every `SIM_INTERVAL_MS` (`2500ms` by default, capped `<= 3000ms`).
2. **Scoring & Monotonic Sequence:** The pure deterministic scoring engine (`backend/src/domain/scoring.js`) calculates runs, wickets, legal balls, overs, maidens, strike rotation, partnership, fall of wickets, run rates, and target chase state. Each delivery receives a strictly increasing `seq` number.
3. **Persistence First:** The delivery is saved to PostgreSQL (via Prisma repository) **before** updating live state and broadcasting.
4. **WebSocket Broadcast:** The native `ws` hub pushes the serialized ball + scoreboard snapshot immediately to every subscribed client in milliseconds — commentary generation runs asynchronously and never delays score delivery.
5. **Client Update:** Connected frontends deduplicate by `seq`, update the scoreboard/commentary live, and announce each new ball politely via an `aria-live` region.
6. **Zero-Gap Reconnect Replay:** On disconnect/reconnect, clients pass their last seen `seq`. The backend replays missed deliveries in ascending order from the ring buffer / REST endpoint (`GET /api/matches/:id/balls?since=<seq>`) before resuming live events.

---

## Demo vs Official Match Data

| Aspect | Official Matches (`/live`, `/upcoming`, `/results`) | Live Demo (`/demo`) |
| --- | --- | --- |
| **Source** | **CricketData.org / CricAPI** (sole official provider) | Built-in backend simulator (`matchId=demo`) |
| **Labeling** | Official CricketData Live / Fixtures / Results | Clearly marked **`DEMO LIVE · SIMULATED`** |
| **Mixes Data?** | **Never** — demo match is strictly excluded | Isolated under `/api/matches/demo` |
| **Purpose** | Real-world scores, IST schedule, results & scorecards | Always-live 20-over T20 showcase for WS replay, predictions, chat & AI |

---

## Installation and Setup

### Prerequisites
- **Node.js 20+** (tested on Node.js v24)
- **npm 10+** (workspaces enabled)
- Optional: a **Supabase PostgreSQL** project (or local PostgreSQL), **CricketData.org** API key, **GNews** API key, and **Gemini** API key.

### 1. Clone & Install

```bash
git clone https://github.com/Pooja-1109/Krikbuzz-Live.git
cd Krikbuzz-Live
npm install
```

*(npm workspaces automatically install both `frontend/` and `backend/` dependencies.)*

### 2. Configure Environment Variables

Copy `.env.example` to `.env` in the repository root and fill in your credentials (never commit `.env`):

```powershell
Copy-Item .env.example .env
```

### 3. Database Setup & Prisma Migrations (PostgreSQL / Supabase)

```bash
npm run prisma:generate --workspace=backend
npx prisma migrate deploy --schema=backend/prisma/schema.prisma
```

*(Optional)* Seed 12 clearly labeled demo fan accounts + historical demo predictions for the Live Demo leaderboard (idempotent — safe to run repeatedly):

```bash
node backend/scripts/seedDemoFans.js
```

*(Optional)* Seed an admin user (requires `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`):

```bash
npm run seed:admin --workspace=backend
```

### 4. Run in Development

Start both backend and frontend together from the repository root:

```bash
npm run dev
```

Or run them separately:

```bash
npm run dev:backend   # http://localhost:5000
npm run dev:frontend  # http://localhost:5173
```

### Local URLs
- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:5000/api`
- **Health Check:** `http://localhost:5000/api/health`
- **WebSocket:** `ws://localhost:5000/ws?matchId=demo`

---

## Environment Variables

Exact variable names read by `backend/src/config/env.js` (placeholders only in `.env.example`):

| Variable | Description | Default |
| --- | --- | --- |
| `PORT` | Backend HTTP port | `5000` |
| `NODE_ENV` | `development` \| `production` \| `test` | `development` |
| `CORS_ORIGIN` | Allowed frontend origin(s), comma-separated | `http://localhost:5173` |
| `DATABASE_URL` | Pooled PostgreSQL connection string (Supabase port `6543`) | *(optional in dev)* |
| `DIRECT_URL` | Direct PostgreSQL URL for Prisma migrations (port `5432`) | *(optional)* |
| `JWT_SECRET` | Secret for signing JWT tokens (min 16 chars) | *(ephemeral in dev)* |
| `JWT_TTL` | Token expiration | `12h` |
| `ADMIN_EMAILS` | Comma-separated emails granted `admin` role on signup | `""` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Optional credentials for `seed:admin` script | *(blank)* |
| `DEMO_OVERS` | Simulator overs setting (live `"demo"` runs 20-over T20) | `5` |
| `SIM_INTERVAL_MS` | Delay between simulated balls (`100`–`3000` ms) | `2500` |
| `SIMULATOR_ENABLED` | Set `false` on secondary horizontally-scaled nodes | `true` |
| `LLM_PROVIDER` | `gemini` \| `groq` \| `openrouter` \| `none` | `none` |
| `LLM_API_KEY` | API key for the configured LLM provider (e.g., Gemini key) | *(blank)* |
| `LLM_MODEL` | Model identifier (e.g., `gemini-flash-lite-latest`) | *(provider default)* |
| `SIM_AI_COMMENTARY` | Enable LLM calls for background simulator commentary | `false` |
| `REDIS_URL` | Optional Redis URL for horizontal WS pub/sub scaling | *(blank)* |
| `CRICKET_DATA_PROVIDER` | `cricketdata` \| `none` | `cricketdata` |
| `CRICKET_API_BASE_URL` | CricketData / CricAPI base URL | `https://api.cricapi.com/v1` |
| `CRICKET_API_KEY` | CricketData.org API key (backend only) | *(blank)* |
| `CRICKET_CACHE_TTL_MS` | Match-list cache duration in ms | `300000` |
| `CRICKET_POLL_INTERVAL_MS` | Optional background poll interval (`0` = on-demand) | `0` |
| `CRICKET_UPCOMING_WINDOW_DAYS` | Optional IST upcoming day filter (`0` = all future) | `0` |
| `NEWS_API_PROVIDER` | `gnews` \| `none` | `gnews` |
| `NEWS_API_BASE_URL` | GNews API base URL | `https://gnews.io/api/v4` |
| `NEWS_API_KEY` | GNews API key (backend only) | *(blank)* |
| `NEWS_CACHE_TTL_MS` | News cache TTL in ms | `1800000` |
| `VITE_API_URL` | Optional frontend API origin override (blank uses Vite proxy) | `""` |

---

## API Documentation

### System & Auth
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server health status (`{ status: "ok" }`) |
| `POST` | `/api/auth/signup` | Public | Create user (`{ name, email, password }`) |
| `POST` | `/api/auth/login` | Public | Login and receive JWT (`{ email, password }`) |
| `GET` | `/api/auth/me` | JWT | Current authenticated user profile |

### Simulated Match & Interactive Features (`/api/matches`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/matches` | Public | List simulated matches (`demo`) |
| `GET` | `/api/matches/:id` | Public | Match details and live scoreboard snapshot |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Public | Replay deliveries with `seq > since` |
| `GET` | `/api/matches/:id/summaries` | Public | AI / fact-based innings highlights |
| `POST` | `/api/matches/:id/simulate` | Admin | Control simulator (`start`, `pause`, `step`, `reset`) |
| `GET` | `/api/matches/:id/predictions/open` | Public | Current prediction window status |
| `GET` | `/api/matches/:id/predictions/me` | JWT | Logged-in user's predictions & total points |
| `POST` | `/api/matches/:id/predictions` | JWT | Submit prediction (`{ innings, over, bucket }`: `0-5` \| `6-10` \| `11+`) |
| `GET` | `/api/matches/:id/leaderboard` | Public | Ranked leaderboard (points, exact, total, accuracy %, streak) |
| `GET` | `/api/matches/:id/chat` | Public | Recent chat history (latest 50 messages) |
| `POST` | `/api/matches/:id/chat` | JWT | Post moderated chat message (`5 / 10s` rate limit; `422` if blocked) |
| `POST` | `/api/matches/:id/ask` | Public | Grounded Q&A (`{ question }`) |

### Official CricketData & News
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/cricket/matches` | Public | Cached live, upcoming, completed, delayed & unknown matches |
| `GET` | `/api/cricket/matches/:id` | Public | Detailed match info (enriched via `/match_info` + scorecard) |
| `GET` | `/api/cricket/matches/:id/scorecard` | Public | Normalized official scorecard (`/match_scorecard`) |
| `GET` | `/api/cricket/matches/:id/squad` | Public | Announced team squads (`/match_squad`) |
| `GET` | `/api/cricket/matches/:id/prediction` | Public | Statistical win probability / projection |
| `GET` | `/api/cricket/matches/:id/analysis` | Public | Grounded match analysis |
| `GET` | `/api/cricket/insights` | Public | Real-match insights feed |
| `POST` | `/api/cricket/matches/:id/ask` | Public | Grounded Q&A for official matches |
| `GET` | `/api/news` | Public | Cached, filtered cricket news from GNews |

---

## Testing & Verification

Run the full test suite and production build from the root folder:

```bash
npm test         # Runs all backend + frontend Vitest suites
npm run build    # Vite production build
```

Latest verified local results:
- **Backend:** `26 / 26` test files, **`124 / 124`** tests passed (including property-based tests and a **50-client WebSocket load test**: avg latency `~2.8–4.1 ms`, max `< 20 ms`, `0` missing, `0` duplicates).
- **Frontend:** `4 / 4` test files, **`17 / 17`** tests passed.
- **Production build:** `vite build` succeeded cleanly.
- **Security:** Zero `.env` secrets, API keys, or TypeScript files committed.

---

## Project Structure

```text
Krikbuzz-Live/
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   ├── scripts/
│   │   └── seedDemoFans.js       # Idempotent 12-fan leaderboard seed
│   └── src/
│       ├── config/env.js         # Zod env validation
│       ├── controllers/          # HTTP request handlers
│       ├── db/prisma.js          # Prisma client singleton
│       ├── domain/               # Pure scoring, normalizer, factSheet, buckets
│       ├── events/               # In-memory & optional Redis pub/sub bus
│       ├── middleware/           # Auth, role checks, error handler, logger
│       ├── repositories/         # Prisma & in-memory repository layers
│       ├── routes/               # Express route definitions
│       ├── services/             # Simulator, CricketData, GNews, LLM, chat, ask, predictions
│       ├── socket/hub.js         # Native ws hub + ring buffer replay
│       ├── app.js                # DI Express app factory
│       └── server.js             # Entry point & graceful shutdown
├── frontend/
│   └── src/
│       ├── assets/images/        # Local optimized stadium photographs (.webp)
│       ├── components/           # Navbar, Footer, match cards, Match Centre panels
│       ├── context/              # AuthContext, LanguageContext
│       ├── domain/               # feedReducer, match insights helpers
│       ├── hooks/                # useMatchFeed, useRealCricketData, useBackendHealth
│       ├── layouts/MainLayout.jsx
│       ├── pages/                # Home, Live, Upcoming, Results, News, Demo, RealMatchCentre, Auth
│       ├── services/             # api.js, liveSocket.js
│       └── styles/index.css      # Tailwind CSS v4 theme tokens
├── screenshots/                  # Verified app screenshots
├── .env.example                  # Blank placeholder environment template
├── .gitignore
├── package.json                  # npm workspaces root
└── README.md
```

---

## Future Improvements

- Persistent historical leaderboard snapshots for daily / weekly / all-time tabs and rank-movement indicators.
- Push notifications for wickets, innings breaks, and match starts.
- Progressive Web App (PWA) installability and offline scoreboard view.
- Admin dashboard UI for live simulator controls and chat moderation logs.
- Multi-instance load testing with live Redis pub/sub enabled.

---

## Author

**Pooja Admane**

GitHub: [https://github.com/Pooja-1109](https://github.com/Pooja-1109)
