# Architecture — Krikbuzz Live

**Every Ball. Every Moment.**

Krikbuzz Live is a full-stack, real-time cricket match centre built strictly with **JavaScript ES Modules** (`"type": "module"`) inside an npm workspaces monorepo (`frontend/` and `backend/`).

> **Architecture Summary**
> - **Two strictly separated match feeds:** Official real-world matches from **CricketData.org / CricAPI** (`/api/cricket/*`) and an always-live **20-over simulated India vs Australia demo match** (`/api/matches/demo`).
> - **Sub-second live updates:** Native WebSocket hub (`ws`) with monotonic sequence numbers (`seq`), a 1,000-ball ring buffer, and PostgreSQL fallback replay.
> - **Grounded AI & Voice Q&A:** Async commentary queue (`concurrency=2`, `4s` timeout), deterministic factual answers (`source: "calculated"` + `meta`) with LLM guardrails for Ask the Match, browser-native Voice input (`SpeechRecognition`), and AI chat moderation with local blocklist fallback.
> - **Installable PWA & Wicket Alerts:** Vanilla JS Service Worker (`sw.js`) with strict `/api` bypass, allowlisted offline scorecard persistence, and VAPID Web Push (`web-push`) backed by `PushSubscription` in PostgreSQL.
> - **Swappable persistence & optional scaling:** Repository abstraction supports **Supabase PostgreSQL (Prisma 6)** and an **in-memory fallback** for tests; **Redis pub/sub** (`ioredis`) is optional and unit-tested only (not live-tested against a deployed Redis instance).

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Technology Stack](#2-technology-stack)
3. [High-Level Architecture](#3-high-level-architecture)
4. [Live Match Data Flow](#4-live-match-data-flow)
5. [AI & Voice Architecture](#5-ai--voice-architecture)
6. [Predictions and Leaderboard](#6-predictions-and-leaderboard)
7. [Fan Chat and Moderation](#7-fan-chat-and-moderation)
8. [Real Cricket Data Integration](#8-real-cricket-data-integration)
9. [PWA, Offline Scorecard & Web Push Architecture](#9-pwa-offline-scorecard--web-push-architecture)
10. [Database Architecture](#10-database-architecture)
11. [WebSocket Replay and Reconnection](#11-websocket-replay-and-reconnection)
12. [Optional Redis Scaling](#12-optional-redis-scaling)
13. [Scaling to 100,000 Concurrent Fans](#13-scaling-to-100000-concurrent-fans)
14. [Project Folder Structure](#14-project-folder-structure)

---

## 1. Project Overview

Cricket fans frequently follow live matches on mobile connections that drop and reconnect. Simple polling struggles with rapid updates, loses deliveries during reconnects, and cannot provide interactive chat or instant over predictions cleanly.

Krikbuzz Live addresses these challenges by combining:
- **Deterministic scoring** separated from HTTP, database, and UI code (`backend/src/domain/scoring.js`).
- **Persistence before broadcast** so every live ball receives a unique, contiguous sequence number (`seq`) stored in PostgreSQL before fans see it.
- **Zero-gap reconnect replay** over native WebSockets (`ws`) using `?since=<seq>`.
- **Honest AI and external data handling** where LLM outputs are verified against stored match facts and external API limits degrade cleanly without inventing scores.

---

## 2. Technology Stack

| Layer | Technology | Role in Krikbuzz Live |
| --- | --- | --- |
| Frontend | React 19, Vite 6 | SPA UI and fast dev/production bundling |
| Styling & UI | Tailwind CSS 4, Lucide React | Responsive layout and sports-broadcast theme |
| Routing | React Router 7 | Client routes (`/`, `/live`, `/demo`, `/upcoming`, `/results`, `/news`, auth) |
| Backend | Node.js, Express 5 | Dependency-injected REST API (`createApp`) |
| Realtime | Native WebSocket (`ws`, `noServer: true`) | Low-latency fan-out, heartbeat ping, reconnect replay |
| Validation | Zod | Request body and startup environment validation |
| Database | Supabase PostgreSQL | Persistent storage for users, matches, balls, predictions, chat, summaries |
| ORM | Prisma 6.19 (`@prisma/client`) | Schema migrations, atomic transactions, unique constraints |
| Fallback Storage | In-memory repositories | Automated tests and local runs without `DATABASE_URL` |
| Auth | JWT (`jsonwebtoken`), `bcrypt` | Stateless authentication and `fan` / `admin` role checks |
| AI / LLM | Configurable adapter (`gemini`, `groq`, `openrouter`, `none`) | Commentary, Ask the Match, Innings Summaries, Chat Moderation |
| Official Match Data | CricketData.org / CricAPI | Sole external provider for real live, upcoming, completed, and scorecard data |
| Cricket News | GNews API | Cached cricket news feed (free tier: 12-hour delay, 100 req/day) |
| PWA & Offline | Web App Manifest, Service Worker (`sw.js`), `localStorage` | Standalone installability, app-shell caching, allowlisted offline scorecard |
| Push Notifications | `web-push` (VAPID) + browser Push API | Real wicket alerts stored in `PushSubscription` (no ordinary-ball spam) |
| Voice Input | Browser-native `SpeechRecognition` / `webkitSpeechRecognition` | Editable spoken questions for Ask the Match with text fallback |
| Optional Scaling | Redis pub/sub (`ioredis`) | Cross-instance WebSocket event sharing when `REDIS_URL` is set (unit-tested only) |
| Testing | Vitest 5, fast-check, Supertest, Testing Library | Unit, property-based, API, WebSocket load, PWA, push, voice, and UI tests |

---

## 3. High-Level Architecture

The frontend communicates over REST (`/api/*`) and native WebSockets (`/ws`). Inside the backend, Express routes delegate to controllers, which coordinate pure domain logic and application services. All storage access passes through a repository abstraction so Prisma and in-memory implementations share the same contract.

```mermaid
flowchart TB
  classDef frontend fill:#1e3a8a,stroke:#38bdf8,stroke-width:2px,color:#f8fafc
  classDef backend fill:#1e293b,stroke:#818cf8,stroke-width:2px,color:#f8fafc
  classDef database fill:#064e3b,stroke:#34d399,stroke-width:2px,color:#f8fafc
  classDef external fill:#3b0764,stroke:#c084fc,stroke-width:2px,color:#f8fafc
  classDef optional fill:#334155,stroke:#94a3b8,stroke-width:2px,stroke-dasharray: 5 5,color:#e2e8f0

  subgraph FE["Frontend — frontend/src & public"]
    UI["React 19 + Vite 6 + Tailwind 4<br/>React Router 7 + Voice Input"]:::frontend
    REST_C["services/api.js<br/>(Bearer JWT)"]:::frontend
    WS_C["services/liveSocket.js<br/>(Auto-reconnect + replay)"]:::frontend
    SW["Service Worker (public/sw.js)<br/>+ offlineScorecard.js"]:::frontend
    UI --> REST_C
    UI --> WS_C
    UI --> SW
  end

  subgraph BE["Backend — Node.js + Express 5"]
    ROUTES["Routes & Controllers<br/>(/health /auth /matches /cricket /news /push)"]:::backend
    SERVICES["Application Services<br/>(simulator, predictions, chat, ask, push,<br/>commentary, summary, cricketData, news)"]:::backend
    DOMAIN["Pure Domain Logic<br/>(scoring, replay, factSheet,<br/>grounding, moderation, normalizer)"]:::backend
    BUS["Event Bus<br/>(events/bus.js)"]:::backend
    REDIS["Optional Redis Pub/Sub<br/>(events/redisBus.js — unit-tested only)"]:::optional
    HUB["Native WebSocket Hub<br/>(socket/hub.js — ws)"]:::backend
    REPO["Repository Abstraction<br/>(repositories/index.js — 7 repos)"]:::backend

    ROUTES --> SERVICES
    SERVICES --> DOMAIN
    SERVICES --> REPO
    SERVICES --> BUS
    BUS <--> REDIS
    BUS --> HUB
  end

  subgraph DB["Persistence"]
    PG[("Supabase PostgreSQL<br/>via Prisma 6.19")]:::database
    MEM[("In-Memory Fallback<br/>(Tests / No DB)")]:::database
  end

  subgraph EXT["External Services (Quota-Limited)"]
    CD["CricketData.org / CricAPI<br/>(Official Matches)"]:::external
    LLM["AI Provider Adapter<br/>(Gemini / Groq / OpenRouter)"]:::external
    GN["GNews API<br/>(Cricket News)"]:::external
    WP["Browser Push Services<br/>(VAPID Web Push)"]:::external
  end

  REST_C -->|"REST JSON (/api)"| ROUTES
  WS_C <-->|"ws://.../ws?matchId=..."| HUB
  REPO --> PG
  REPO -.->|"Fallback"| MEM
  SERVICES --> CD
  SERVICES --> LLM
  SERVICES --> GN
  SERVICES --> WP
  WP -.->|"push event"| SW
```

---

## 4. Live Match Data Flow

The simulated **India vs Australia** demo match (`matchId=demo`, 20 overs per innings) runs strictly inside the backend simulator (`backend/src/services/simulator.js`). Every ball is scored deterministically and persisted **before** publishing, guaranteeing that reconnecting fans never see an uncommitted or out-of-order score.

```mermaid
flowchart LR
  classDef backend fill:#1e293b,stroke:#818cf8,stroke-width:2px,color:#f8fafc
  classDef database fill:#064e3b,stroke:#34d399,stroke-width:2px,color:#f8fafc
  classDef frontend fill:#1e3a8a,stroke:#38bdf8,stroke-width:2px,color:#f8fafc

  SIM["Simulator<br/>(SIM_INTERVAL_MS <= 3000ms)"]:::backend
  SCORE["Pure Scoring Engine<br/>(applyDelivery)"]:::backend
  DB[("PostgreSQL<br/>Delivery + Match.lastSeq")]:::database
  BUS["Event Bus<br/>(ball / over_end / innings_end)"]:::backend
  HUB["WebSocket Hub<br/>(1,000-ball Ring Buffer)"]:::backend
  FANS["Connected Fans<br/>(liveSocket.js)"]:::frontend
  REPLAY["REST Replay Fallback<br/>(GET /balls?since=seq)"]:::backend

  SIM --> SCORE --> DB --> BUS --> HUB --> FANS
  FANS -.->|"Gap or reconnect (?since=seq)"| HUB
  HUB -.->|"If older than buffer"| REPLAY
  REPLAY -.-> DB
```

**Key guarantees:**
- One delivery receives one strictly increasing `seq` per match (`@@unique([matchId, seq])`).
- The simulator commits in-memory scoreboard state **only after** `repos.deliveries.create()` succeeds via an atomic batch Prisma `$transaction([...])`.
- If a unique-constraint conflict (`409` / `P2002`) occurs (for example, another process advanced the match), `simulator.js` automatically resyncs via `boot()` and publishes a fresh `snapshot` instead of looping on a stale `seq`.
- `matchController.js` folds authoritative database deliveries when the DB `lastSeq`/`cycle` is ahead of in-memory simulator state.
- `socket/hub.js` serializes each outbound event **once** per broadcast and terminates slow clients whose `bufferedAmount` exceeds `1 MB`.
- If a client disconnects and reconnects, it sends `?since=<lastSeq>` to recover missed balls in ascending `seq` order.

---

## 5. AI & Voice Architecture

AI features use a single provider adapter (`backend/src/services/llm/provider.js`) supporting `gemini`, `groq`, `openrouter`, or `none`. All AI pathways are strictly **non-blocking** or **fact-grounded** so an unavailable or rate-limited LLM never breaks scoring or invents cricket statistics.

### 5A. Async Commentary Queue

Commentary generation runs off the critical path. Even if the LLM is slow, disabled (`SIM_AI_COMMENTARY=false`), or exceeds its `4s` timeout, the live score has already been broadcast and a deterministic template commentary line fills in cleanly.

```mermaid
flowchart LR
  classDef backend fill:#1e293b,stroke:#818cf8,stroke-width:2px,color:#f8fafc
  classDef external fill:#3b0764,stroke:#c084fc,stroke-width:2px,color:#f8fafc
  classDef database fill:#064e3b,stroke:#34d399,stroke-width:2px,color:#f8fafc
  classDef frontend fill:#1e3a8a,stroke:#38bdf8,stroke-width:2px,color:#f8fafc

  BALL["Ball Event<br/>(from Event Bus)"]:::backend
  QUEUE["Bounded Async Queue<br/>(max=50, concurrency=2)"]:::backend
  LLM["LLM Adapter<br/>(4s timeout)"]:::external
  VALID["Fact Validator<br/>(validateCommentary)"]:::backend
  TPL["Template Fallback<br/>(templateLine)"]:::backend
  DB[("Update Delivery<br/>.commentary")]:::database
  UI["WS Broadcast -><br/>CommentaryPanel"]:::frontend

  BALL -->|"Fire & forget"| QUEUE
  QUEUE --> LLM
  LLM --> VALID
  VALID -->|"Valid"| DB
  VALID -->|"Invalid / Timeout"| TPL
  QUEUE -.->|"Overflow / aiEnabled=false"| TPL
  TPL --> DB
  DB --> UI
```

### 5B. Ask the Match (Grounded Q&A)

Ask the Match computes a fresh Fact Sheet directly from stored match deliveries (covering `score`, `wickets`, `overs`, `run_rate`, `required_run_rate`, `target`, `current_batters`, `current_bowler`, `top_scorer`, `top_wicket_taker`, `boundaries`, `extras`, `partnerships`, `last_wicket`, `fall_of_wickets`, `previous_over`, `per_over`, `status`, and `player`).

- **Factual intents** return deterministic calculated answers (`source: "calculated"`) with a live `meta` snapshot (`{ matchId, cycle, innings, overs, score, lastSeq, asOf }`) so numbers stay consistent with the scoreboard and never hallucinate.
- **Open-ended `factors` questions** call the configured LLM adapter behind strict number-grounding verification (`domain/grounding.js`). Any response introducing a number missing from the Fact Sheet is rejected and replaced with a safe grounded fallback.
- **Unsupported questions** return an honest refusal (`source: "unavailable"`) rather than guessing.

```mermaid
flowchart LR
  classDef frontend fill:#1e3a8a,stroke:#38bdf8,stroke-width:2px,color:#f8fafc
  classDef backend fill:#1e293b,stroke:#818cf8,stroke-width:2px,color:#f8fafc
  classDef database fill:#064e3b,stroke:#34d399,stroke-width:2px,color:#f8fafc
  classDef external fill:#3b0764,stroke:#c084fc,stroke-width:2px,color:#f8fafc

  Q["Fan Question<br/>(POST /ask, <=300 chars)"]:::frontend
  FS["Fact Sheet Builder<br/>(domain/factSheet.js)"]:::backend
  DB[("Stored Match<br/>Deliveries")]:::database
  DET["Deterministic Intent Answer<br/>(source: calculated + meta)"]:::backend
  LLM["LLM Adapter<br/>(Open-ended factors only)"]:::external
  GRD["Number Grounding Check<br/>(domain/grounding.js)"]:::backend
  SAFE["Safe Fallback<br/>or Honest Refusal"]:::backend
  ANS["Grounded Answer<br/>(source badge + snapshot)"]:::frontend

  Q --> FS
  DB --> FS
  FS -->|"Factual intent"| DET --> ANS
  FS -->|"Open-ended factors"| LLM --> GRD
  GRD -->|"Verified"| ANS
  GRD -->|"Invented # / Error"| SAFE --> ANS
```

### 5C. Voice Ask the Match Flow

Voice input (`frontend/src/hooks/useVoiceInput.js`) layers directly on top of the existing `AskMatchPanel.jsx` and **never** creates a separate AI backend or auto-submits unreviewed speech.

```mermaid
flowchart LR
  classDef frontend fill:#1e3a8a,stroke:#38bdf8,stroke-width:2px,color:#f8fafc
  classDef backend fill:#1e293b,stroke:#818cf8,stroke-width:2px,color:#f8fafc

  MIC["User Taps Mic<br/>(AskMatchPanel.jsx)"]:::frontend
  SR["Browser SpeechRecognition<br/>(or webkitSpeechRecognition)"]:::frontend
  EDIT["Editable Input Review<br/>(No auto-submit)"]:::frontend
  TEXT["Text Fallback<br/>(If denied / unsupported)"]:::frontend
  API["POST /api/matches/:id/ask<br/>or /api/cricket/matches/:id/ask"]:::backend
  OUT["Grounded Answer +<br/>Live Snapshot Footer"]:::frontend

  MIC --> SR --> EDIT --> API --> OUT
  SR -.->|"Denied / Unsupported"| TEXT --> API
```

> **Innings Summaries (`summaryService.js`):** On each `innings_end` event, the backend asynchronously generates exactly `3` factual highlights (`source: "llm"` or `"template"`), stores them in `InningsSummary`, broadcasts `innings_summary`, and serves `GET /api/matches/:id/summaries`.

---

## 6. Predictions and Leaderboard

Fans predict the total run bucket (`0-5`, `6-10`, or `11+`) for the upcoming over inside Live Demo. Validation, locking, duplicate prevention, and scoring are enforced entirely on the server and database.

```mermaid
flowchart LR
  classDef frontend fill:#1e3a8a,stroke:#38bdf8,stroke-width:2px,color:#f8fafc
  classDef backend fill:#1e293b,stroke:#818cf8,stroke-width:2px,color:#f8fafc
  classDef database fill:#064e3b,stroke:#34d399,stroke-width:2px,color:#f8fafc

  SUB["Fan Selects Bucket<br/>(0-5 / 6-10 / 11+)"]:::frontend
  VAL["JWT + Window Check<br/>(predictionWindow.js)"]:::backend
  LOCK["Locks on Ball 1<br/>(409 PREDICTION_LOCKED)"]:::backend
  SAVE[("PostgreSQL Unique<br/>(user,match,cycle,inn,over)")]:::database
  OVER["over_end Event"]:::backend
  SCORE["Transactional Scoring<br/>(10 exact / 3 adjacent / 0)"]:::backend
  LB["Leaderboard Broadcast<br/>(points, exact, acc %, streak)"]:::frontend

  SUB --> VAL
  VAL -->|"OPEN"| SAVE
  VAL -->|"Started / Past"| LOCK
  OVER --> SCORE
  SAVE --> SCORE
  SCORE --> SAVE
  SCORE --> LB
```

- **Duplicate prevention:** Enforced both in application logic and via PostgreSQL `@@unique([userId, matchId, cycle, innings, over])` (returns `409 PREDICTION_DUPLICATE`).
- **Idempotent scoring:** `scoreOver()` only scores rows where `scoredAt` is `null`.
- **Leaderboard tie-breaking:** Ordered by `points DESC`, earliest timestamp reaching that total (`reachedAt ASC`), then `userId ASC`.
- **Demo leaderboard seed:** `backend/scripts/seedDemoFans.js` optionally inserts 12 clearly labeled `(Demo)` fan accounts in historical cycle `0` without blocking live cycle overs.

---

## 7. Fan Chat and Moderation

Fan Chat applies rate limiting **before** moderation or storage, ensuring abusive floods cannot bypass limits or burn LLM quota. React renders all chat text as plain text (no HTML injection).

```mermaid
flowchart LR
  classDef frontend fill:#1e3a8a,stroke:#38bdf8,stroke-width:2px,color:#f8fafc
  classDef backend fill:#1e293b,stroke:#818cf8,stroke-width:2px,color:#f8fafc
  classDef external fill:#3b0764,stroke:#c084fc,stroke-width:2px,color:#f8fafc
  classDef database fill:#064e3b,stroke:#34d399,stroke-width:2px,color:#f8fafc

  MSG["Authenticated Message<br/>(POST /chat, <=280 chars)"]:::frontend
  RL["Sliding Rate Limiter<br/>(5 msgs / 10s per user)"]:::backend
  MOD["AI Moderation<br/>(LLM Adapter)"]:::external
  LOCAL["Local Blocklist Fallback<br/>(profanity, spam, links)"]:::backend
  REJ["429 RATE_LIMITED<br/>or 422 MESSAGE_BLOCKED"]:::backend
  DB[("Save ChatMessage<br/>in PostgreSQL")]:::database
  WS["WebSocket Broadcast<br/>-> Connected Fans"]:::frontend

  MSG --> RL
  RL -->|"Exceeded"| REJ
  RL -->|"Allowed"| MOD
  MOD -->|"Timeout / Disabled"| LOCAL
  MOD -->|"Blocked"| REJ
  LOCAL -->|"Blocked"| REJ
  MOD -->|"Safe"| DB
  LOCAL -->|"Safe"| DB
  DB --> WS
```

---

## 8. Real Cricket Data Integration

Official real-world matches come exclusively from **CricketData.org / CricAPI** and are **never mixed** with the simulated `demo` match. News comes from **GNews API** via a dedicated cached service (`backend/src/services/news/service.js`, `30 min` cache, cricket relevance filtering, `X-Api-Key` header).

```mermaid
flowchart LR
  classDef external fill:#3b0764,stroke:#c084fc,stroke-width:2px,color:#f8fafc
  classDef backend fill:#1e293b,stroke:#818cf8,stroke-width:2px,color:#f8fafc
  classDef frontend fill:#1e3a8a,stroke:#38bdf8,stroke-width:2px,color:#f8fafc

  API["CricketData.org / CricAPI<br/>(/currentMatches /matches<br/>/match_info /match_scorecard)"]:::external
  CLIENT["Resilient Client<br/>(Timeout, retry, key redaction)"]:::backend
  NORM["Normalizer & Classifier<br/>(LIVE / UPCOMING / COMPLETED<br/>/ DELAYED / UNKNOWN)"]:::backend
  CACHE["Cache + Coalescing<br/>(5m live, 15m schedule,<br/>429 circuit breaker)"]:::backend
  CTRL["Express API<br/>(/api/cricket/*)"]:::backend
  FE["Official Pages<br/>(/live /upcoming /results)"]:::frontend

  API --> CLIENT --> NORM --> CACHE --> CTRL --> FE
```

- **Strict upcoming filtering:** Excludes past dates (`dateTimeGMT` and `date`-only) plus placeholder teams (`TBC`, `TBD`, `TBA`, `Winner of ...`).
- **Stale-live protection:** When upstream calls fail or hit quota limits, cached scores are **never** shown with a fresh `LIVE` badge (moved to `UNKNOWN` on backend and cleared from `live` on frontend).
- **External API limitation:** CricketData, Gemini, and GNews rely on provider uptime and free-tier daily quotas; when unavailable, the UI shows friendly error/empty states with zero fabricated matches.

---

## 9. PWA, Offline Scorecard & Web Push Architecture

### 9A. PWA Service Worker & Offline Scorecard

The frontend ships an installable PWA configuration (`frontend/public/manifest.webmanifest` with `192x192`, `512x512`, and `maskable 512x512` PNG icons) and a zero-dependency Service Worker (`frontend/public/sw.js`). On Vercel, `frontend/vercel.json` serves `sw.js` with `no-cache, no-store, must-revalidate` and `manifest.webmanifest` with `application/manifest+json`.

```mermaid
flowchart LR
  classDef frontend fill:#1e3a8a,stroke:#38bdf8,stroke-width:2px,color:#f8fafc
  classDef backend fill:#1e293b,stroke:#818cf8,stroke-width:2px,color:#f8fafc
  classDef database fill:#064e3b,stroke:#34d399,stroke-width:2px,color:#f8fafc

  APP["React App<br/>(useMatchFeed / RealMatchCentre)"]:::frontend
  SW["Service Worker<br/>(public/sw.js — v3)"]:::frontend
  CACHE[("Cache Storage<br/>Shell + Static Assets")]:::database
  LS[("localStorage<br/>offlineScorecard.js Allowlist")]:::database
  API["Backend API & WS<br/>(/api/* & /ws)"]:::backend

  APP -->|"Static assets & navigation"| SW
  SW --> CACHE
  APP -.->|"BYPASSED by SW"| API
  APP -->|"Save public scorecard only"| LS
  LS -.->|"Offline fallback + timestamp<br/>(Never marked LIVE)"| APP
```

**Security & correctness rules:**
- `sw.js` strictly bypasses `/api/*`, `/ws`, non-`GET` requests, and any request containing an `Authorization` header.
- `offlineScorecard.js` filters every saved record through an explicit field allowlist (no passwords, JWTs, emails, user IDs, predictions, or chat messages) and never displays cached data with a fresh `LIVE` badge.
- `usePwaInstall.js` captures `beforeinstallprompt` at module load time (`main.jsx`) so Android Chrome/Edge triggers the native install prompt directly, while iOS Safari displays `Share -> Add to Home Screen -> Add`.

### 9B. Web Push Subscription & Wicket Notification Flow

Real-time wicket alerts reuse the existing `PushSubscription` database table and `EventBus` via `backend/src/services/pushService.js` (`web-push` with VAPID keys). No ordinary balls or simulated fake alerts are sent.

```mermaid
flowchart LR
  classDef frontend fill:#1e3a8a,stroke:#38bdf8,stroke-width:2px,color:#f8fafc
  classDef backend fill:#1e293b,stroke:#818cf8,stroke-width:2px,color:#f8fafc
  classDef database fill:#064e3b,stroke:#34d399,stroke-width:2px,color:#f8fafc
  classDef external fill:#3b0764,stroke:#c084fc,stroke-width:2px,color:#f8fafc

  BTN["User Clicks Alert Wicket<br/>(ScoreboardHeader / RealMatchCentre)"]:::frontend
  KEY["GET /api/push/public-key"]:::backend
  PERM["Notification Permission +<br/>PushManager.subscribe()"]:::frontend
  SUB["POST /api/push/subscribe"]:::backend
  DB[("PushSubscription<br/>(PostgreSQL / Memory)")]:::database
  EVT["Wicket Event on EventBus<br/>(ball.wicket or real delta)"]:::backend
  PUSH["pushService.js<br/>(Dedupe Set + 404/410 cleanup)"]:::backend
  WP["Browser Push Service<br/>(VAPID-signed)"]:::external
  SW["Service Worker push event -><br/>showNotification + click nav"]:::frontend

  BTN --> KEY --> PERM --> SUB --> DB
  EVT --> PUSH
  DB --> PUSH
  PUSH --> WP --> SW
```

- **UI states:** Inside the Live Demo scoreboard header (`ScoreboardHeader.jsx`), a compact `WicketAlertsPanel` (`variant="scoreboard"`) toggles between `Alert Wicket` and `Alerts On` (plus blocked/unsupported states). `RealMatchCentrePage.jsx` renders the full wicket alerts card.
- **iOS check:** `useWicketAlerts.js` detects iOS browsers not running in standalone Home Screen mode and guides users accordingly (iOS 16.4+ requires Home Screen installation for Web Push).
- **Hygiene:** Bounded in-memory deduplication (`MAX_SENT_KEYS = 500`) prevents duplicate notifications, and `404` / `410` push responses automatically remove expired subscriptions from storage.
- **Verification note:** Automated unit and component tests cover `pushService`, `/api/push/*`, and `useWicketAlerts`. Physical Android/iPhone device push delivery depends on valid `VAPID_*` keys configured on the deployment host (Render) and has not been physically executed inside this automated environment.

---

## 10. Database Architecture

Schema defined in `backend/prisma/schema.prisma` (Supabase PostgreSQL, Prisma `6.19.3`). All relations currently use scalar foreign key IDs with explicit indexes and composite unique constraints for fast replay and safe concurrency.

```mermaid
erDiagram
  User {
    String id PK
    String email UK
    String name
    String passwordHash
    Role role
    DateTime createdAt
  }

  Match {
    String id PK
    String teamA
    String teamB
    Int oversLimit
    Int cycle
    String status
    Int lastSeq
  }

  Delivery {
    BigInt id PK
    String matchId "unique with seq"
    Int seq
    Int cycle
    Int innings
    Int over
    Int ballInOver
    String batter
    String nonStriker
    String bowler
    Int runsBat
    String extrasType
    Int extrasRuns
    Boolean isWicket
    String commentary
  }

  Prediction {
    String id PK
    String userId "unique group"
    String matchId "unique group"
    Int cycle "unique group"
    Int innings "unique group"
    Int over "unique group"
    String bucket
    Int points
    DateTime scoredAt
  }

  ChatMessage {
    String id PK
    String matchId "indexed with createdAt"
    String userId
    String text
    DateTime createdAt
  }

  InningsSummary {
    String id PK
    String matchId "unique with cycle, innings"
    Int cycle
    Int innings
    Json highlights
    String source
  }

  PushSubscription {
    String id PK
    String matchId
    String endpoint UK
    Json keys
  }
```

> **Active schema note:** All 7 tables above are actively used by the application, including `PushSubscription`, which stores Web Push endpoints and encryption keys for real-time wicket alerts via `backend/src/services/pushService.js`.

<details>
<summary><strong>Repository Abstraction Details (Prisma vs In-Memory)</strong></summary>

Both `backend/src/repositories/prisma/` and `backend/src/repositories/memory/` implement the exact same 7 repositories (`users`, `matches`, `deliveries`, `predictions`, `chat`, `summaries`, `pushSubscriptions`) exported from `backend/src/repositories/index.js`:

- `deliveryRepo.js` — atomic batch `$transaction([...])` creation + `Match.lastSeq` bump, `listByCycle`, `listSince`, `updateCommentary`, `getMaxSeq`.
- `predictionRepo.js` — unique constraint enforcement, `scoreOver` idempotent update, `listAllScoredByMatch`, `listUnscoredOvers`.
- `pushSubscriptionRepo.js` — upsert/remove Web Push subscriptions by unique `endpoint` and list by `matchId`.
- `userRepo.js`, `matchRepo.js`, `chatRepo.js`, `summaryRepo.js`.

When `DATABASE_URL` is set, `server.js` selects Prisma repositories; in automated tests (or local dev without `DATABASE_URL`), it cleanly injects in-memory repositories.

</details>

---

## 11. WebSocket Replay and Reconnection

To guarantee a fan who loses mobile signal never misses a ball or receives duplicates, the WebSocket hub (`backend/src/socket/hub.js`) registers reconnecting sockets in **`replaying` mode before reading historical data**. Any live deliveries arriving mid-replay are queued into `client.pending`, merged, deduplicated by `seq`, sorted ascending, and drained before switching back to `live`.

```mermaid
sequenceDiagram
  participant C as Client (liveSocket.js)
  participant H as WebSocket Hub (ws)
  participant R as Ring Buffer (1,000 balls)
  participant DB as PostgreSQL (listSince)

  C->>H: Connect /ws?matchId=demo&since=40
  H->>H: Set client.mode = "replaying"
  H->>R: getSince("demo", 40)
  alt Older than ring buffer
    R-->>H: needsFallback = true
    H->>DB: listSince("demo", 40)
    DB-->>H: Stored deliveries (seq > 40)
  else Covered by buffer
    R-->>H: Buffered ball events (seq > 40)
  end
  Note over H: Live ball #44 arrives -> queued in client.pending
  H->>H: mergeReplay(replayed, pending, 40) + dedup
  H-->>C: Send balls 41, 42, 43, 44 (ascending)
  H->>H: Set client.mode = "live"
  H-->>C: Resume normal live delivery (#45+)
```

- **Heartbeat:** Server pings every `25s`; unresponsive sockets are terminated and cleaned up.
- **Rooms:** `demo` simulator updates and `live-feed` real CricketData updates live in separate rooms.
- **REST Safety Net:** Frontend `useMatchFeed.js` also triggers `GET /api/matches/:id/balls?since=<gap>` if `feedReducer` detects a sequence gap.

---

## 12. Optional Redis Scaling

When `REDIS_URL` is provided, `backend/src/events/redisBus.js` wraps the local event bus with `ioredis` pub/sub on channel `krikbuzz:match_events`:

- Every outbound event is delivered immediately to local WebSocket clients and published to Redis tagged with `origin: instanceId`.
- Other backend instances forward inbound events to their local WebSocket rooms.
- The originating instance drops its own echo (`envelope.origin === instanceId`) to prevent duplicate deliveries.
- Secondary instances should set `SIMULATOR_ENABLED=false` so only one simulator generates balls.
- On Redis disconnects or publish errors, the server logs a warning and continues operating in single-instance mode.

> **Honest status / testing limitation:** `redisBus.js` is unit-tested with an in-memory pub/sub broker (`backend/tests/redisBus.test.js`), **but has not yet been live-tested against a deployed Redis server or multi-node production cluster.** Redis is **not** assumed to be running in production.

---

## 13. Scaling to 100,000 Concurrent Fans

At 100,000 concurrent fans, these bottlenecks appear first:

1. **Single-node WebSocket fan-out & memory:** One Node.js process hits file descriptor, RAM, and JSON send-loop CPU limits.
2. **PostgreSQL reconnect storms:** Thousands of phones reconnecting after a brief network drop can spike `listSince` queries simultaneously.
3. **Process-local state drift:** In-memory caches (`cricketData`, `news`), rate limiters (`rateLimiter.js`), and the 1,000-ball ring buffer diverge across multiple nodes.

**Recommended scaling path:**
- Deploy multiple stateless WebSocket/API instances behind a load balancer with **Redis pub/sub** (`REDIS_URL`) and `SIMULATOR_ENABLED=false` on replicas.
- Cache REST snapshots (`/api/cricket/matches`, `/api/matches/:id/balls?since=...`) behind a **CDN / shared Redis cache** with PostgreSQL read replicas.
- Move chat and Ask the Match rate limiters to **Redis-backed sliding windows**.
- Add **jittered exponential backoff** on client WebSocket reconnects to smooth traffic spikes.

---

## 14. Project Folder Structure

```text
Krikbuzz-Live/
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   ├── scripts/
│   │   └── seedDemoFans.js           # Idempotent 12-fan demo leaderboard seed
│   ├── src/
│   │   ├── config/env.js             # Zod environment validation
│   │   ├── controllers/              # 9 handlers (auth, health, match, cricket, news, chat, ask, prediction, push)
│   │   ├── db/prisma.js              # Prisma client singleton
│   │   ├── domain/                   # Pure deterministic logic (13 modules)
│   │   │   ├── buckets.js
│   │   │   ├── commentary.js
│   │   │   ├── cricketNormalizer.js
│   │   │   ├── deliveryGenerator.js
│   │   │   ├── factSheet.js
│   │   │   ├── grounding.js
│   │   │   ├── inningsSummary.js
│   │   │   ├── matchPrediction.js
│   │   │   ├── moderation.js
│   │   │   ├── predictionWindow.js
│   │   │   ├── rateLimiter.js
│   │   │   ├── replay.js
│   │   │   └── scoring.js
│   │   ├── events/
│   │   │   ├── bus.js                # Single-instance event bus
│   │   │   └── redisBus.js           # Optional ioredis pub/sub wrapper (unit-tested only)
│   │   ├── middleware/               # Auth, role checks, validation, error handler, logger
│   │   ├── repositories/
│   │   │   ├── index.js
│   │   │   ├── memory/               # 7 in-memory repositories + index
│   │   │   └── prisma/               # 7 Prisma repositories + index
│   │   ├── routes/                   # 6 mounted Express 5 routers + index
│   │   ├── services/
│   │   │   ├── cricketData/          # CricAPI client + cached service + circuit breaker
│   │   │   ├── llm/                  # provider.js (gemini, groq, openrouter, none)
│   │   │   ├── news/                 # GNews adapter
│   │   │   ├── askService.js
│   │   │   ├── authService.js
│   │   │   ├── chatService.js
│   │   │   ├── commentaryService.js
│   │   │   ├── predictionService.js
│   │   │   ├── pushService.js        # VAPID Web Push wicket alert dispatcher
│   │   │   ├── realMatchAiService.js
│   │   │   ├── simulator.js
│   │   │   └── summaryService.js
│   │   ├── socket/hub.js             # Native ws hub, heartbeat & ring-buffer replay
│   │   ├── utils/                    # appError.js, serializeBall.js
│   │   ├── app.js                    # Dependency-injected createApp() factory
│   │   └── server.js                 # Server startup, simulator boot & graceful shutdown
│   └── tests/                        # 28 Vitest test files (unit, property, load, push)
├── frontend/
│   ├── public/
│   │   ├── icons/                    # PNG (192, 512, maskable, apple-touch) + favicon.svg
│   │   ├── manifest.webmanifest      # Standalone PWA manifest
│   │   └── sw.js                     # Service Worker (shell/assets cache + push handler)
│   ├── src/
│   │   ├── assets/images/            # Optimized local stadium .webp photos
│   │   ├── components/
│   │   │   ├── match/                # ScoreboardHeader, Scorecard, Commentary, Predictions, Leaderboard, Chat, Ask (+ Voice)
│   │   │   └── ...                   # Navbar, Footer, MobileBottomNav, InstallAppButton, OfflineBanner, OfflineScorecardNotice, WicketAlertsPanel
│   │   ├── context/                  # AuthContext, LanguageContext
│   │   ├── domain/                   # feedReducer, matchInsights
│   │   ├── hooks/                    # useMatchFeed, useRealCricketData, useBackendHealth, useNetworkStatus, usePwaInstall, useVoiceInput, useWicketAlerts
│   │   ├── layouts/MainLayout.jsx
│   │   ├── pages/                    # Home, Live, Upcoming, Results, News, Demo, RealMatchCentre, Auth, etc.
│   │   ├── services/                 # api.js, liveSocket.js, offlineScorecard.js, registerSw.js, previewMatches.js
│   │   └── styles/index.css          # Tailwind CSS v4 theme tokens
│   └── vercel.json                   # Headers for sw.js & manifest.webmanifest + SPA rewrite
├── screenshots/                      # Verified app screenshots
├── .env.example                      # Blank environment variable template
├── .gitignore
├── ARCHITECTURE.md                   # This document
├── README.md
└── package.json                      # npm workspaces root
```
