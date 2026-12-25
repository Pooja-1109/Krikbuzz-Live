# Architecture — Krikbuzz Live

This document reflects the **current implemented architecture** of Krikbuzz Live (`main` branch), using **JavaScript ES Modules** (`"type": "module"`) across the `frontend/` and `backend/` npm workspaces.

---

## 1. High-Level System Architecture

```text
Browser (React 19 + Vite 6 + Tailwind CSS 4 + React Router 7)
  ├── REST API via frontend/src/services/api.js (Bearer JWT, /api/*)
  └── Native WebSocket via frontend/src/services/liveSocket.js
        ├── /ws?matchId=demo&since=<seq>   (Demo simulator stream + replay)
        └── /ws?matchId=live-feed          (Real CricketData updates)
              │
              ▼
Node.js + Express 5 Backend (backend/src/server.js, backend/src/app.js)
  ├── REST Routes (/api/health, /api/auth, /api/matches, /api/cricket, /api/news)
  ├── Pure Domain Modules (backend/src/domain/)
  │     ├── scoring.js, deliveryGenerator.js, replay.js
  │     ├── buckets.js, predictionWindow.js, rateLimiter.js
  │     ├── moderation.js, commentary.js, factSheet.js, grounding.js
  │     ├── inningsSummary.js, cricketNormalizer.js, matchPrediction.js
  ├── Application Services (backend/src/services/)
  │     ├── authService.js, simulator.js, predictionService.js
  │     ├── chatService.js, commentaryService.js, summaryService.js
  │     ├── askService.js, realMatchAiService.js
  │     ├── cricketData/ (client.js + service.js with quota circuit breaker)
  │     ├── news/ (GNews adapter with 30-min cache + relevance filter)
  │     └── llm/ (none | gemini | groq | openrouter)
  ├── Event Bus (bus.js in-memory | redisBus.js optional ioredis pub/sub)
  ├── Native WebSocket Hub (backend/src/socket/hub.js, ws, noServer: true)
  └── Repository Layer (backend/src/repositories/)
        ├── prisma/ (Supabase PostgreSQL 17.12 via Prisma 6.19.3)
        └── memory/ (tests & local no-DATABASE_URL fallback)
```

---

## 2. Core Data Flows

### Live Scoring & Sequence Replay (M2 + M3)
1. `simulator.js` runs every `SIM_INTERVAL_MS` (default `2500 ms`) when `SIMULATOR_ENABLED=true`.
2. Pure `applyDelivery()` in `domain/scoring.js` validates cricket rules (legal balls, wides, no-balls, byes, leg-byes, wickets, strike rotation, overs, run rate, innings/match completion).
3. `prisma/deliveryRepo.js` persists the delivery and updates `Match.lastSeq` atomically inside a transaction (`@@unique([matchId, seq])`).
4. Only after persistence succeeds does the simulator publish `{ type: "ball", seq, ... }` to the event bus.
5. `socket/hub.js` stringifies each event **once**, pushes to a per-match 1,000-ball ring buffer, and fans out to connected sockets (25 s heartbeat ping, 1 MB slow-client termination).
6. Reconnecting clients pass `?since=<lastSeq>`. The hub enters `replaying` mode, merges missed balls from the ring buffer / PostgreSQL with any live balls arriving during replay, deduplicates by `seq`, and sends strictly ordered events before switching back to `live`.

### Predictions & Leaderboard (M4)
- Allowed buckets: `0-5`, `6-10`, `11+`.
- One prediction per `(userId, matchId, cycle, innings, over)` enforced by a PostgreSQL unique constraint.
- Window locks when the first ball of the over is bowled (`409 PREDICTION_LOCKED`).
- On `over_end`, predictions score transactionally (`10` exact, `3` adjacent, `0` otherwise) and emit `prediction_result` + `leaderboard`.

### Fan Chat & AI Moderation (M5)
- Sliding-window rate limit (`5` messages / `10 s` per user) runs before moderation.
- LLM moderator classifies untrusted text; on timeout/error/disabled, `localBlocklistCheck()` blocks profanity, slurs, floods, repeated spam, and link spam (`422 MESSAGE_BLOCKED`).
- Safe messages are saved and broadcast in realtime; React renders all messages as plain text.

### Async AI Commentary, Ask the Match & Innings Summaries (M6 + G2)
- **Commentary (`commentaryService.js`):** Bounded async queue (`concurrency=2`, `4 s` timeout) so scoring/WS broadcasts never wait for the LLM. Stored via `updateCommentary` and labeled `source: "llm"` or `"template"`.
- **Ask the Match (`askService.js`):** Deterministic `factSheet.js` calculates every number from stored balls (including `previous_over`). `grounding.js` verifies every number in any LLM answer appears in the Fact Sheet; otherwise it refuses or falls back to a deterministic template.
- **Innings Summary (`summaryService.js`):** Triggers asynchronously on `innings_end` to generate exactly 3 factual highlights (`source: "llm"` or `"template"`), persists in `InningsSummary`, broadcasts `innings_summary`, and serves `GET /api/matches/:id/summaries`.

### Optional Redis Horizontal Scaling (G1)
- When `REDIS_URL` is configured, `backend/src/events/redisBus.js` publishes outbound events tagged with `origin: instanceId` to a Redis pub/sub channel.
- Other instances deliver those events to their local WebSocket rooms while the sender drops its own echo (zero duplicates).
- Redis disconnects log warnings and fall back gracefully to single-instance delivery.
- Secondary instances should set `SIMULATOR_ENABLED=false` so only one simulator generates deliveries.
- *Status note:* Unit-tested with an in-memory pub/sub broker (`backend/tests/redisBus.test.js`); **not yet live-tested against a deployed Redis server**.

### Real Cricket Data & News (Bonus)
- **CricketData (`services/cricketData/`):** Strictly separated from the `demo` simulator. Enforces `LIVE` / `UPCOMING` / `COMPLETED` / `DELAYED` / `UNKNOWN` classification, TBC/placeholder exclusion, monotonic `/match_info` enrichment, request coalescing, `5 min` live cache / `15 min` schedule cache, and a quota cooldown circuit breaker on `429` / `"Blocked for N minutes"`.
- **GNews (`services/news/service.js`):** Authenticates via `X-Api-Key`, caches for `30 min`, filters for genuine cricket articles, deduplicates URLs, and discloses the free-plan 12-hour delay.
- External APIs (`CricketData`, `Gemini`, `GNews`) are subject to free-tier quotas/rate limits and degrade honestly without inventing fake data.

---

## 3. What Breaks First at 100,000 Concurrent Fans
1. Single-node RAM/file descriptors and WebSocket fan-out CPU saturate first.
2. PostgreSQL read/write contention rises during mass reconnect replay storms.
3. Single-process in-memory rate limiters and caches drift across multiple instances.
- **Mitigation path:** Multiple WebSocket nodes behind a load balancer with Redis pub/sub, PostgreSQL read replicas + CDN caching for REST endpoints, Redis-backed distributed rate limiting, and jittered reconnect backoff.
