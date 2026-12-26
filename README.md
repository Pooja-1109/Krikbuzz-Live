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
![PWA](https://img.shields.io/badge/PWA-Installable%20%2B%20Offline-5A0FC8?logo=pwa&logoColor=white)

---

## Table of Contents

- [Project Overview](#project-overview)
- [Key Features](#key-features)
- [Screenshots](#screenshots)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [How Real-Time Updates Work](#how-real-time-updates-work)
- [PWA, Wicket Alerts & Voice Ask Match](#pwa-wicket-alerts--voice-ask-match)
- [Demo vs Official Match Data](#demo-vs-official-match-data)
- [Installation and Setup](#installation-and-setup)
- [Deployment (Vercel + Render)](#deployment-vercel--render)
- [Environment Variables](#environment-variables)
- [API Documentation](#api-documentation)
- [Testing & Verification](#testing--verification)
- [Project Structure](#project-structure)
- [Known Limitations & Verification Scope](#known-limitations--verification-scope)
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
- **Clean 6-Item Navigation (Desktop & Mobile):** `Home`, `Live`, `Live Demo` (distinctive pill), `Upcoming`, `Results`, and `News` — available in the navbar, mobile bottom navigation bar (`Home`, `Live`, `Demo`, `Upcoming`, `Results`, `News`), and footer, with Predictions and Leaderboard neatly tucked inside Live Demo.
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
- **Ask the Match (AI Assistant) & Voice Input:** Grounded Q&A using a deterministic match fact sheet (`source: "calculated"` with live `meta` snapshot `{ matchId, cycle, innings, overs, score, lastSeq, asOf }`) + **Gemini** for open-ended `factors` questions (automatically rejects invented numbers). Includes browser-native **Voice Ask the Match** (`SpeechRecognition` / `webkitSpeechRecognition`) with editable transcript review before sending and full text fallback.
- **AI Innings Summaries:** Generates 3 grounded highlights at innings completion (`GET /api/matches/:id/summaries`).
- **Installable PWA & Offline Scorecard:** Web App Manifest (`192×192`, `512×512`, and `maskable 512×512` PNG icons) + vanilla JS Service Worker (`sw.js`) that caches the public shell/assets while strictly bypassing `/api/*`, `/ws`, and authenticated requests. Saves only allowlisted public scorecard fields to `localStorage` with an `OFFLINE` notice and exact last-updated timestamp (never marks stale offline data as `LIVE`).
- **Real-Time Wicket Push Notifications:** VAPID Web Push (`web-push`) backed by the `PushSubscription` database table. Compact **`Alert Wicket` / `Alerts On`** pill inside the Live Demo scoreboard header (plus full card on Real Match Centre) that alerts only on real wicket events — with bounded deduplication and automatic cleanup of expired `404`/`410` subscriptions.
- **Responsive Design:** Designed for mobile (`360px`–`430px`), tablet (`768px`), laptop (`1366×768`), and desktop (`1440×900`) viewports, including safe-area insets.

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

| Live Demo — Ask the Match (Voice + Text AI) | Official Upcoming Matches (IST — Previous Capture) |
| --- | --- |
| ![Live Demo Ask the Match with Voice input](screenshots/live-demo-ask-ai.png) | ![Official upcoming matches — previous capture](screenshots/upcoming-real-matches.png) |

| Mobile Home — Install Icon & 6-Item Nav (`News`) | Mobile Live Demo — Scoreboard & Wicket Alert Pill |
| --- | --- |
| ![Mobile Home with install icon and News bottom nav](screenshots/mobile-home.png) | ![Mobile Live Demo scoreboard with compact wicket alert pill](screenshots/mobile-demo-scoreboard.png) |

> **Screenshot notes:** The desktop & mobile Live Demo screenshots show the compact wicket-alert bell pill integrated inside the scoreboard header (it displays `Unavailable` locally when `VAPID_*` keys are unset in `.env`, and switches to `Alert Wicket` / `Alerts On` when configured on the deployment host). *Official Upcoming Matches* is a **previous capture** from when CricketData API quota was available and shows the earlier navbar (`Demo Live` without `Install App`), fixture disclaimer text, and `Credits` footer link prior to the latest UI cleanup; live official feeds pause honestly when provider limits are reached.

---

## Technology Stack

| Layer | Technologies Actually Used |
| --- | --- |
| **Frontend** | React 19, Vite 6, Tailwind CSS 4, React Router 7, Lucide React (JavaScript ES Modules / JSX) |
| **Backend** | Node.js, Express 5, native WebSocket (`ws`), Zod validation, dotenv, CORS |
| **Database & ORM** | Supabase PostgreSQL, Prisma 6.19 (`@prisma/client`), plus in-memory repository fallback for tests |
| **Auth & Security** | JWT (`jsonwebtoken`), `bcrypt` password hashing, server-side rate limiting & moderation |
| **AI / LLM** | Google Gemini via configurable LLM adapter (`LLM_PROVIDER=gemini`) with deterministic fact-sheet guardrails |
| **Voice Input** | Browser-native `SpeechRecognition` / `webkitSpeechRecognition` with editable transcript review |
| **PWA & Offline** | Web App Manifest, Service Worker (`sw.js`), allowlisted `localStorage` offline scorecard |
| **Push Notifications** | `web-push` (VAPID) + browser Push API persisted in PostgreSQL `PushSubscription` |
| **External Data** | CricketData.org / CricAPI (official live, upcoming, completed, scorecards, squads), GNews API (cricket news) |
| **Optional Scaling** | Redis pub/sub adapter (`ioredis`) activated when `REDIS_URL` is configured (unit-tested only) |
| **Testing** | Vitest 5, fast-check (property-based tests), Supertest, React Testing Library, jsdom |

*Zero TypeScript/TSX anywhere — 100% readable JavaScript ES modules.*

---

## Architecture

```mermaid
flowchart LR
  User["Fan (Browser / Phone)"] --> FE["React 19 + Vite Frontend<br/>(+ Voice Ask Match)"]
  FE --> SW["Service Worker (sw.js)<br/>+ Offline Scorecard"]
  FE -->|"REST JSON (/api)"| API["Express 5 API"]
  FE <-->|"Native WebSocket (/ws)"| HUB["WebSocket Hub (ws)"]

  API --> REPO["Repository Abstraction"]
  REPO --> DB[("Supabase PostgreSQL<br/>(Prisma 6)")]

  SIM["20-Over Demo Simulator<br/>(matchId=demo)"] -->|"Score + Persist"| REPO
  SIM -->|"Publish Events"| BUS["Event Bus<br/>(In-Memory / Optional Redis)"]
  BUS --> HUB
  BUS --> PRED["Prediction Scorer<br/>& Commentary"]
  BUS --> PUSH["Web Push Service<br/>(VAPID Wicket Alerts)"]
  PUSH -.->|"Push Event"| SW

  API --> CD["CricketData.org / CricAPI<br/>(Cache + Coalescing)"]
  API --> GN["GNews API<br/>(30m+ Cache)"]
  API --> LLM["Gemini AI Adapter<br/>(Commentary / Ask / Moderation)"]
```

---

## How Real-Time Updates Work

1. **Delivery Generation:** The backend simulator (`backend/src/services/simulator.js`) generates a realistic cricket delivery every `SIM_INTERVAL_MS` (`2500ms` by default, capped `<= 3000ms`).
2. **Scoring & Monotonic Sequence:** The pure deterministic scoring engine (`backend/src/domain/scoring.js`) calculates runs, wickets, legal balls, overs, maidens, strike rotation, partnership, fall of wickets, run rates, and target chase state. Each delivery receives a strictly increasing `seq` number.
3. **Persistence First:** The delivery is saved atomically to PostgreSQL (via a batch Prisma `$transaction`) **before** updating live state and broadcasting. If another process advances `lastSeq` (`409` / `P2002`), the simulator automatically resyncs from the database and publishes a fresh `snapshot`.
4. **WebSocket Broadcast:** The native `ws` hub pushes the serialized ball + scoreboard snapshot immediately to every subscribed client in milliseconds — commentary generation and wicket push dispatches run asynchronously and never delay score delivery.
5. **Client Update:** Connected frontends deduplicate by `seq`, update the scoreboard/commentary live, and announce each new ball politely via an `aria-live` region.
6. **Zero-Gap Reconnect Replay:** On disconnect/reconnect, clients pass their last seen `seq`. The backend replays missed deliveries in ascending order from the ring buffer / REST endpoint (`GET /api/matches/:id/balls?since=<seq>`) before resuming live events.

---

## PWA, Wicket Alerts & Voice Ask Match

### Installable PWA & Offline Scorecard
- `frontend/public/manifest.webmanifest` defines standalone metadata (`name: "Krikbuzz Live"`, `short_name: "Krikbuzz"`, `192×192`, `512×512`, and `maskable 512×512` PNG icons, shortcuts).
- `usePwaInstall.js` captures `beforeinstallprompt` at startup (`main.jsx`) so Android Chrome/Edge invokes the native install prompt directly; iOS Safari shows `Share → Add to Home Screen → Add`.
- `frontend/public/sw.js` caches only the public app shell and static assets, **strictly bypassing** `/api/*`, `/ws`, non-`GET` requests, and requests containing an `Authorization` header.
- `frontend/src/services/offlineScorecard.js` stores only allowlisted public scorecard fields in `localStorage` (no passwords, tokens, emails, chat, or predictions) and displays an `OFFLINE` banner with the exact last-updated timestamp instead of showing stale scores as `LIVE`.

### Real-Time Wicket Push Notifications
- Clicking **`Alert Wicket`** inside the Live Demo scoreboard header (or the card in Real Match Centre) requests browser permission, subscribes via `PushManager`, and stores the endpoint + keys via `POST /api/push/subscribe`.
- `backend/src/services/pushService.js` listens to real wicket events on the event bus (`ball.wicket` and live `real_matches_update` deltas), deduplicates notifications, dispatches VAPID-signed payloads via `web-push`, and automatically deletes expired `404`/`410` subscriptions.
- On iOS Safari (16.4+), Web Push requires adding the app to the Home Screen first; `useWicketAlerts.js` detects this and guides the user.

### Voice Ask the Match
- Inside `AskMatchPanel.jsx`, tapping the microphone activates `useVoiceInput.js` (browser-native `SpeechRecognition` / `webkitSpeechRecognition`).
- Recognized speech is placed into the **editable** question box and **never auto-submitted**, so users can verify or edit it before calling the existing grounded `/ask` endpoint.
- Denied microphone permissions or unsupported browsers degrade gracefully to normal text input.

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

> **Tip when sharing Supabase with a deployed backend:** If your Render production backend is already running the simulator against the same Supabase database, set `SIMULATOR_ENABLED=false` in your local `.env` so only one simulator writes new balls to `matchId="demo"`.

---

## Deployment (Vercel + Render)

- **Frontend (Vercel):** Set project root to `frontend/`. `frontend/vercel.json` configures SPA rewrites, serves `/sw.js` with `Cache-Control: no-cache, no-store, must-revalidate`, and serves `/manifest.webmanifest` with `Content-Type: application/manifest+json; charset=utf-8`. Set `VITE_API_URL` and `VITE_WS_URL` in Vercel to point at your Render backend origin.
- **Backend (Render):** Deploy `backend/` with `npm run start --workspace=backend` (after `prisma generate` and `prisma migrate deploy`). Configure `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `CORS_ORIGIN` (your Vercel origin), `CRICKET_API_KEY`, `NEWS_API_KEY`, `LLM_PROVIDER` / `LLM_API_KEY` / `LLM_MODEL`, and `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` on Render. Never expose backend keys or `VAPID_PRIVATE_KEY` to the frontend.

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
| `NEWS_CACHE_TTL_MS` | News cache TTL in ms | `1800000` |
| `VAPID_PUBLIC_KEY` | Public VAPID key for Web Push wicket alerts (`npx web-push generate-vapid-keys`) | *(blank)* |
| `VAPID_PRIVATE_KEY` | Private VAPID key for signing Web Push payloads (backend only) | *(blank)* |
| `VAPID_SUBJECT` | Contact URI for VAPID (`mailto:` auto-prefixed on bare emails) | `mailto:alerts@krikbuzz.live` |
| `VITE_API_URL` | Optional frontend API origin override (blank uses Vite `/api` proxy) | `""` |
| `VITE_WS_URL` | Optional frontend WebSocket origin override (blank uses Vite `/ws` proxy) | `""` |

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
| `POST` | `/api/matches/:id/ask` | Public | Grounded Q&A (`{ question }` → `{ answer, source, meta }`) |

### Push Notifications (`/api/push`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/push/public-key` | Public | Returns `{ configured, publicKey }` for browser PushManager subscription |
| `POST` | `/api/push/subscribe` | Public | Saves or updates a Web Push subscription (`{ matchId, endpoint, keys }`) |
| `POST` | `/api/push/unsubscribe` | Public | Removes a stored Web Push subscription by `{ endpoint }` |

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
- **Backend:** `28 / 28` test files, **`135 / 135`** tests passed (including property-based tests, push notification tests, simulator resync / Ask Match regression tests, and a **50-client WebSocket load test**).
- **Frontend:** `10 / 10` test files, **`48 / 48`** tests passed (including PWA installability, offline scorecard, wicket alerts, and Voice Ask Match tests).
- **Production build:** `vite build` succeeded cleanly (`dist/` bundle generated).
- **Codebase checks:** `0` TypeScript/TSX files anywhere in the repository; zero `.env` secrets or API keys committed.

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
│   ├── src/
│   │   ├── config/env.js         # Zod env validation
│   │   ├── controllers/          # 9 HTTP handlers (incl. pushController.js)
│   │   ├── db/prisma.js          # Prisma client singleton
│   │   ├── domain/               # Pure scoring, normalizer, factSheet, buckets, grounding
│   │   ├── events/               # In-memory & optional Redis pub/sub bus
│   │   ├── middleware/           # Auth, role checks, error handler, logger
│   │   ├── repositories/         # 7 Prisma & 7 in-memory repositories (incl. pushSubscriptionRepo.js)
│   │   ├── routes/               # Express routes (auth, health, match, cricket, news, push)
│   │   ├── services/             # Simulator, CricketData, GNews, LLM, chat, ask, predictions, pushService.js
│   │   ├── socket/hub.js         # Native ws hub + ring buffer replay
│   │   ├── app.js                # DI Express app factory
│   │   └── server.js             # Entry point & graceful shutdown
│   └── tests/                    # 28 Vitest test files
├── frontend/
│   ├── public/
│   │   ├── icons/                # PNG icons (192, 512, maskable, apple-touch) + favicon.svg
│   │   ├── manifest.webmanifest  # Standalone PWA manifest
│   │   └── sw.js                 # Service Worker (shell/assets cache + Web Push handler)
│   ├── src/
│   │   ├── assets/images/        # Local optimized stadium photographs (.webp)
│   │   ├── components/           # Navbar, Footer, MobileBottomNav, InstallAppButton, OfflineBanner, OfflineScorecardNotice, WicketAlertsPanel, match panels
│   │   ├── context/              # AuthContext, LanguageContext
│   │   ├── domain/               # feedReducer, match insights helpers
│   │   ├── hooks/                # useMatchFeed, useRealCricketData, useBackendHealth, useNetworkStatus, usePwaInstall, useVoiceInput, useWicketAlerts
│   │   ├── layouts/MainLayout.jsx
│   │   ├── pages/                # Home, Live, Upcoming, Results, News, Demo, RealMatchCentre, Auth
│   │   ├── services/             # api.js, liveSocket.js, offlineScorecard.js, registerSw.js, previewMatches.js
│   │   └── styles/index.css      # Tailwind CSS v4 theme tokens
│   └── vercel.json               # Headers for sw.js & manifest.webmanifest + SPA rewrite
├── screenshots/                  # Verified app screenshots
├── .env.example                  # Blank placeholder environment template
├── .gitignore
├── ARCHITECTURE.md               # Detailed system architecture & Mermaid diagrams
├── package.json                  # npm workspaces root
└── README.md
```

---

## Known Limitations & Verification Scope

- **Redis Pub/Sub (`backend/src/events/redisBus.js`):** Unit-tested with an in-memory broker (`backend/tests/redisBus.test.js`), **not** live-tested against a deployed Redis server or multi-node cluster.
- **Physical device checks:** Automated Vitest/jsdom suites cover PWA install prompts, Service Worker rules, offline scorecards, Web Push subscription/dispatch, and Voice input logic. Live physical Android/iPhone push delivery (requiring `VAPID_*` keys on Render), native OS install prompts, and live acoustic microphone capture were not physically executed inside this automated environment.
- **External API quotas:** CricketData.org, Gemini AI, and GNews API (free plan enforces a 12-hour article delay and 100 req/day) are subject to provider limits and uptime. When unavailable, the UI degrades cleanly with honest error/empty states and zero invented data.

---

## Future Improvements

- Persistent historical leaderboard snapshots for daily / weekly / all-time tabs and rank-movement indicators.
- Admin dashboard UI for live simulator controls and chat moderation logs.
- Multi-instance load testing with live Redis pub/sub enabled.

---

## Author

**Pooja Admane**

GitHub: [https://github.com/Pooja-1109](https://github.com/Pooja-1109)
