# Design Document: Krikbuzz Live

## Overview

Krikbuzz Live extends the Stage 1 monorepo (React 19 + Vite frontend, Express 5 backend, plain JavaScript ES modules) into a real-time match centre. The backend records simulated deliveries for the `demo` match, derives the scoreboard, fans events out over a native WebSocket hub, and runs predictions, chat and AI features around that feed.

### Key Decisions

| Decision | Choice | Reason |
| :--- | :--- | :--- |
| Language | JavaScript (ESM), Node 20+ | Matches the existing codebase. |
| WebSocket | `ws` library on the same HTTP server, path `/ws` | The contract requires a native WebSocket; Socket.IO uses its own protocol. Socket.IO is removed. |
| Storage | PostgreSQL via Prisma | Already planned in ARCHITECTURE.md; unique constraints enforce Seq and one-prediction rules. |
| Data access | Repository interfaces with Prisma and in-memory implementations | Unit and contract tests run without a database; one integration suite runs on Postgres. |
| Auth | bcrypt (cost 10) + JWT (HS256, 12 h) | Stateless Bearer tokens, simple to verify on HTTP and WS. |
| Seq authority | The single Simulator writer assigns Seq in memory, persisted with a unique `(matchId, seq)` index | Only the Simulator writes deliveries; leader lock guarantees one writer when scaled. |
| Write-then-broadcast | A delivery is committed to Postgres before it is published | Replay from the Store can never miss a ball that a live client already saw. |
| Replay source | In-memory ring buffer (last 1,000 deliveries per match), falling back to Postgres | Reconnect storms hit memory, not the database. |
| Fan-out | One `JSON.stringify` per event, same string sent to every socket | Keeps fan-out cost linear in sockets, not in serialisation. |
| LLM | Provider adapter (`gemini`, `groq`, `openrouter`, `none`) using `fetch` | Swappable via env; `none` gives deterministic templates for tests and outages. |
| AI grounding | Fact_Sheet + number validator + template fallback | The LLM only rephrases numbers we computed; any unknown number is rejected. |
| Scaling | Optional Redis pub/sub + Redis leader lock + Redis rate limiter | Enabled when `REDIS_URL` is set (Requirement 19). |
| Tests | Vitest, Supertest, fast-check, `ws` client, React Testing Library | One runner for backend and frontend; fast-check for properties. |

## Architecture

```mermaid
flowchart LR
  subgraph Client[Web_Client - React PWA]
    UI[Match Centre UI]
    Feed[feedReducer]
    WSC[WS client with backoff]
  end
  subgraph Node[API_Server instance]
    REST[Express /api routes]
    Hub[WS_Hub /ws]
    Bus[Event Bus]
    Sim[Simulator - leader only]
    Eng[Scoring_Engine]
    Pred[Prediction_Service]
    Chat[Chat_Service]
    Comm[Commentary_Service]
    Ask[Ask_Service]
    Sum[Summary_Service]
    Ring[Ring buffer]
  end
  PG[(PostgreSQL)]
  R[(Redis - optional)]
  LLM[LLM_Provider]
  UI --> REST
  WSC <--> Hub
  Sim --> Eng --> PG
  Sim --> Bus
  Bus --> Hub
  Bus --> Pred
  Bus --> Comm
  Bus --> Sum
  Bus <--> R
  Chat --> Bus
  Comm --> LLM
  Ask --> LLM
  Chat --> LLM
  Sum --> LLM
  Hub --> Ring
  Ring --> PG
  REST --> PG
```

### Ball Lifecycle (hot path)

```mermaid
sequenceDiagram
  participant Sim as Simulator
  participant Eng as Scoring_Engine
  participant DB as Postgres
  participant Bus as Event Bus / Redis
  participant Hub as WS_Hub
  participant Pred as Prediction_Service
  participant Comm as Commentary_Service
  Sim->>Eng: nextDelivery(state)
  Eng-->>Sim: delivery + new state (seq = last + 1)
  Sim->>DB: INSERT delivery (unique matchId, seq)
  Sim->>Bus: publish {type: ball}
  Bus->>Hub: ball event
  Hub->>Hub: stringify once, send to all sockets of match
  Bus->>Pred: lock over / score over
  Bus->>Comm: enqueue commentary (async)
  Comm-->>Bus: publish {type: commentary, seq}
```

The Simulator awaits only the insert (single-digit milliseconds on a local Postgres) before publishing. Commentary, prediction scoring and summaries run after the publish and never delay the Ball_Message (Requirement 16.3).

### Reconnect Replay

When a socket connects with `since = s`:

1. The hub registers the socket in the match room in state `replaying` with an empty `pending` queue. Live events for this socket go into `pending` instead of the wire.
2. The hub reads deliveries with `seq > s` from the ring buffer. If the ring buffer's oldest seq is greater than `s + 1`, it reads the gap from Postgres.
3. It sends the replayed deliveries in ascending order and records `lastSent`.
4. It drains `pending`, sending only ball events with `seq > lastSent` (non-ball events are sent as-is), then switches the socket to `live`.

Because registration happens before the read, and deliveries are committed before publish, every delivery is either in the read result or in `pending`. The `seq > lastSent` filter removes overlap. The pure function `mergeReplay(replayed, pending, since)` implements steps 3–4 and is the subject of Property 6.

On the client, `feedReducer` applies a ball only when `seq === lastSeq + 1`, ignores `seq <= lastSeq`, and on `seq > lastSeq + 1` fetches `GET /balls?since=lastSeq` before continuing (Requirement 11.5, 11.6). Reconnect uses exponential backoff with full jitter (0.5 s base, 15 s cap) so 100,000 clients do not reconnect in the same second.

## Components and Interfaces

### Backend Layout

```text
backend/src/
  config/env.js              # + DATABASE_URL, JWT_SECRET, JWT_TTL, ADMIN_EMAILS, LLM_*, REDIS_URL, DEMO_OVERS
  db/prisma.js               # Prisma client singleton
  repositories/              # userRepo, matchRepo, deliveryRepo, predictionRepo, chatRepo, summaryRepo
    memory/                  # in-memory implementations for tests
  domain/
    scoring.js               # pure Scoring_Engine
    buckets.js               # bucketOf, pointsFor
    predictionWindow.js      # pure lock/open decision
    replay.js                # mergeReplay
    rateLimiter.js           # sliding window (memory + redis)
    grounding.js             # extractNumbers, isGrounded
    factSheet.js             # buildFactSheet(match, deliveries)
  services/
    authService.js  simulator.js  predictionService.js  chatService.js
    commentaryService.js  askService.js  summaryService.js  pushService.js
    llm/ (provider.js, gemini.js, groq.js, openrouter.js, none.js)
  events/bus.js              # local EventEmitter; redisBus.js when REDIS_URL set
  socket/hub.js              # ws server, rooms, heartbeat, backpressure, replay
  middleware/ auth.js (requireAuth, requireRole) validate.js rateLimit.js
  routes/ controllers/       # auth, matches, balls, predictions, leaderboard, chat, ask, simulate, summaries, push
```

### REST Interface

All errors use `{ "error": { "code": "STRING", "message": "..." } }`. Request bodies are validated with Zod.

| Method and path | Auth | Success | Errors | Req |
| :--- | :--- | :--- | :--- | :--- |
| `GET /api/health` | none | 200 `{status:"ok"}` | | 1.1 |
| `POST /api/auth/signup` | none | 201 `{token,user}` | 400, 409 | 2 |
| `POST /api/auth/login` | none | 200 `{token,user}` | 400, 401 | 3.1–3.2 |
| `GET /api/auth/me` | Bearer | 200 `{user}` | 401 | 3.6 |
| `GET /api/matches` | none | 200 `{matches:[...]}` | | 5.1–5.2 |
| `GET /api/matches/:id` | none | 200 `{match, scoreboard, lastSeq}` | 404 | 5.3 |
| `GET /api/matches/:id/balls?since=` | none | 200 `{balls:[...]}` | 400, 404 | 7 |
| `POST /api/matches/:id/predictions` | fan/admin | 201 `{prediction}` | 400, 401, 404, 409 | 13 |
| `GET /api/matches/:id/predictions/me` | fan/admin | 200 `{predictions, totalPoints}` | 401 | 13.11 |
| `GET /api/matches/:id/predictions/open` | none | 200 `{innings, over, open}` | 404 | 13 |
| `GET /api/matches/:id/leaderboard` | none | 200 `{leaderboard:[...]}` | 404 | 14.5 |
| `GET /api/matches/:id/chat` | none | 200 `{messages:[...]}` (last 50) | 404 | 15.9 |
| `POST /api/matches/:id/chat` | fan/admin | 201 `{message}` | 400, 401, 422, 429 | 15 |
| `POST /api/matches/:id/ask` | none (IP rate-limited) | 200 `{answer}` | 400, 429 | 17 |
| `POST /api/matches/:id/simulate` | admin | 200 `{simulator}` | 401, 403 | 9.7–9.9 |
| `GET /api/matches/:id/summaries` | none | 200 `{summaries:[...]}` | 404 | 20.4 |
| `POST /api/push/subscribe` | none | 201 | 400 | 21 |

Auth middleware: `requireAuth` verifies the JWT signature and expiry, then loads the user from the repository so that a deleted user or a changed role takes effect immediately (4.3). `requireRole('admin')` returns 403 for other roles.

Admin provisioning: at signup, the role is `admin` only if the lower-cased email is in `ADMIN_EMAILS`; a seed script also creates `ADMIN_EMAIL`/`ADMIN_PASSWORD` from env when set (4.1). Any `role` field in the body is stripped by the Zod schema (2.6).

### WebSocket Interface

Endpoint: `GET /ws?matchId=<id>&since=<seq>` upgraded by `ws` with `noServer: true` on the existing HTTP server. Unknown `matchId` or invalid `since` → the hub sends `{type:"error",code}` and closes with code 4404 or 4400 (10.2). Connections need no token (10.10).

Server → client messages (each has `type`):

| type | Payload | Req |
| :--- | :--- | :--- |
| `snapshot` | `{matchId, lastSeq, scoreboard}` sent first when `since` is absent | 11.3 |
| `ball` | `{seq, matchId, cycle, innings, over, ball, display:"15.2", batter, bowler, runs, extras:{type,runs}, wicket:{kind,playerOut}|null, scoreboard}` | 10.5 |
| `commentary` | `{seq, text, source:"llm"|"template"}` | 16.4 |
| `prediction_locked` / `prediction_open` | `{cycle, innings, over}` | 13.9–13.10 |
| `prediction_result` | `{cycle, innings, over, runs, bucket}` | 14.7 |
| `leaderboard` | `{top:[...10]}` | 14.7 |
| `chat` | `{id, userName, text, createdAt}` | 15.4 |
| `innings_summary` | `{cycle, innings, highlights:[3]}` | 20.3 |

Hub internals:

- `rooms: Map<matchId, Set<ClientState>>`, where `ClientState = {ws, mode:'replaying'|'live', pending:[], lastSent}`.
- Heartbeat: `ping` every 25 s; a socket that has not sent `pong` since the previous ping is terminated (10.8).
- Backpressure: before each send, if `ws.bufferedAmount > 1 MB` the socket is terminated (10.9).
- Per-socket non-ball events (chat, leaderboard) are not replayed; the client loads them via REST on connect.

### Scoring_Engine (`domain/scoring.js`)

Pure functions, no I/O:

- `initialState(matchConfig)` → empty scoreboard for cycle, innings 1.
- `applyDelivery(state, delivery)` → new state. Updates innings runs (bat + extras), wickets (excluding `retired`), legal balls (not wide, not no-ball), batter runs and balls faced (all except wides), bowler legal balls, runs conceded (bat + wides + no-balls, not byes or leg-byes) and wickets (not run-outs), partnerships, last six balls, and over runs.
- `foldDeliveries(config, deliveries)` = `deliveries.reduce(applyDelivery, initialState(config))`, used on restart and in tests (8.8).
- `oversDisplay(legalBalls)` → `` `${floor(b/6)}.${b%6}` ``; `runRate(runs, legalBalls)` → `legalBalls === 0 ? "0.00" : (runs*6/legalBalls).toFixed(2)`.
- `inningsOver(state)` → true when legal balls equal `overs*6`, wickets reach 10, or innings 2 runs reach the target (8.9).

### Simulator (`services/simulator.js`)

- Ticks every `SIM_INTERVAL_MS` (default 2,500 ms, validated `<= 3000`) with `setTimeout` chaining so a slow insert never causes overlapping ticks (9.2).
- `generateDelivery(state, rng)` picks an outcome from a weighted table (dot 35%, 1 run 30%, 2 runs 8%, 3 runs 1%, 4 runs 11%, 6 runs 5%, wicket 5%, wide 3%, no-ball 2%) using a seedable RNG, with two fixed squads for India and Australia (9.3).
- After each delivery it publishes `ball`, then publishes `over_end`, `innings_end` or `match_end` events derived from the engine state.
- On `match_end` it waits one interval and starts a new cycle (`cycle + 1`, innings 1) while continuing Seq (9.5).
- On boot it loads deliveries of the latest cycle and folds them to rebuild state; `lastSeq` comes from `MAX(seq)` (9.6).
- `DEMO_OVERS` (default 5) sets overs per innings so a full cycle takes about 30 minutes and innings-end features are visible during a demo (9.4).
- Controls: `start`, `pause`, `step` (one delivery now), `reset` (start a new cycle at the next tick; Seq keeps increasing) (9.7).
- With Redis, the instance acquires `SET sim:leader:<matchId> <instanceId> NX PX 10000` and renews every 3 s; only the holder ticks (9.10, 19.4).

### Prediction_Service

- `predictionWindow.decide(state, {innings, over})` returns `OPEN`, `LOCKED` or `NOT_OPEN`. The open over is `(innings = current, over = floor(legalBalls/6))` when the current over has no delivery yet. An over that already has a delivery, or any earlier over, is `LOCKED`. Any later over or other innings is `NOT_OPEN` (13.4, 13.5, 13.8).
- `submit` runs `decide` against the Simulator's in-memory state (read from the leader through Redis key `match:<id>:state` when scaled), then inserts with a unique `(userId, matchId, cycle, innings, over)` index. A unique violation maps to 409 `PREDICTION_DUPLICATE` (13.6, 13.7).
- On `over_end`, `scoreOver` computes the over's runs, `bucketOf(runs)` (0–5, 6–10, 11+), and updates predictions with `UPDATE ... SET points = CASE ... WHERE scoredAt IS NULL` inside one transaction, so repeated calls after a restart award nothing twice (14.2, 14.3). A restart sweep scores any finished over with unscored predictions.
- `pointsFor(predicted, actual)` → 10 if equal, 3 if `|index(predicted) - index(actual)| === 1`, else 0.
- Leaderboard: `SELECT userId, SUM(points), MAX(scoredAt of the last point-earning prediction)` grouped by user, ordered by points desc then that timestamp asc (14.5, 14.6). The top 10 is cached and pushed as a `leaderboard` event after each over.

### Chat_Service

Pipeline for `POST /chat`: validate (trim, 1–280 chars) → rate limit → moderate → insert → publish `chat`.

- Rate limit: `rateLimiter.hit(key, now)` with a sliding log of timestamps per user (limit 5, window 10,000 ms). Every attempt that passes validation counts, including attempts later blocked by moderation (15.6). On the 6th attempt it returns `{allowed:false, retryAfterMs}` and the route sends 429 with `Retry-After` in whole seconds, rounded up (15.5). The Redis version uses a sorted set with `ZREMRANGEBYSCORE` + `ZADD` + `ZCARD` in one `MULTI` (19.3).
- Moderation: `moderate(text)` asks the LLM_Provider for JSON `{allowed:boolean, category}` with a 1,500 ms timeout. On timeout, error or unparsable output it calls `localBlocklist(text)`, which matches a normalised word list (case-folded, common leetspeak mapped, repeated letters collapsed) and a spam rule (same message 3 times in the window or more than 3 links) (15.7, 15.8). Blocked → 422 `{code:"MESSAGE_BLOCKED", reason: category}`.
- The client renders text with React text nodes only (15.10).

### Commentary_Service

- Subscribes to `ball` events and pushes jobs into a queue with concurrency 2 and max length 50. When full it drops the oldest pending LLM job and uses the template line for it, so the queue never grows without bound (16.6).
- Prompt input is only `{display, bowler, batter, runs, extras, wicket, score, wickets, target?}` (16.2), with a system instruction asking for one sentence under 160 characters and no numbers other than those given.
- `validateCommentary(text, delivery)` rejects text that is empty, longer than 160 characters, more than one sentence, mentions a wicket word ("out", "wicket", "bowled", "caught", "lbw") when there is no wicket, mentions "four"/"six"/"boundary" when the runs do not match, or contains any number not in the input (16.5, 16.7).
- `templateLine(delivery)` builds a deterministic line, for example `"Cummins to Yadav, FOUR, driven through the covers."` Templates pick a phrase by `seq % variants` so lines vary without randomness.
- The result is saved to `Delivery.commentary` and published as `commentary`. LLM timeout is 4 s.

### Ask_Service

1. Validate question (1–300 chars) and apply the IP limiter (10 per minute) (17.8, 17.9).
2. `buildFactSheet(match, deliveries)` computes: current score, overs, run rate, required rate, target, batter cards, bowler cards, top scorer, top wicket-taker, boundaries (4s, 6s), extras by type, partnerships, fall of wickets, per-over runs and the last three overs. Numbers are stored as plain values.
3. `routeIntent(question)` uses keyword rules to map common questions (top scorer, top wicket-taker, score, run rate, required rate, a named player, extras, boundaries, last N overs, partnership) to a fact key. Questions about careers, other matches, weather, venues, future outcomes or betting map to `UNSUPPORTED` (17.3, 17.4).
4. If the intent is `UNSUPPORTED`, return the Refusal_Answer: "I can only answer from this match's recorded balls, and that isn't in the data."
5. Otherwise, call the LLM with the Fact_Sheet as JSON, the question inside `<question>` tags marked as untrusted data, and an instruction to answer only from the facts or reply `UNANSWERABLE` (17.7). The LLM output is parsed as JSON `{answerable, answer}`.
6. `isGrounded(answer, factSheet)` extracts every number (integers, decimals, `x/y` scores, `O.B` overs) and checks each against the set of numbers present in the Fact_Sheet (including their formatted forms). If any number is missing, or the LLM says `UNANSWERABLE` for a routed intent, or the LLM fails, the service returns `templateAnswer(intent, factSheet)`, or the Refusal_Answer when no template exists (17.5, 17.6).

### Summary_Service

On `innings_end`, build the innings Fact_Sheet and ask the LLM for JSON `{highlights:[string,string,string]}`. If the array length is not 3 or any highlight fails `isGrounded`, use `templateHighlights(factSheet)`: top scorer, best bowling figures, and the highest-scoring over (20.1, 20.2). Store in `InningsSummary` and publish `innings_summary` (20.3).

### LLM Adapter

`llm.complete({system, user, json, timeoutMs})` → `{text}` or throws. Implementations use `fetch` with `AbortSignal.timeout`. `LLM_PROVIDER=none` throws immediately, so every caller exercises its fallback. Provider keys are read from env only and never logged.

### Event Bus and Redis Scaling

- `bus.publish(matchId, event)` and `bus.subscribe(handler)`. The local bus is an `EventEmitter`.
- With `REDIS_URL`, `redisBus` publishes `JSON.stringify(event)` to channel `match:<id>` and every instance (including the publisher) receives it only through the subscription, so each instance delivers each event exactly once to its local sockets (19.1, 19.2). The hub's per-socket `lastSent` seq check drops any duplicate ball.
- Only the Simulator leader runs the Prediction_Service scorer, Commentary_Service and Summary_Service subscribers, so each over is scored once and each ball gets one commentary line.
- The leader writes the current scoreboard to `match:<id>:state` after each ball so follower instances can serve snapshots and prediction window checks.

### Web_Client

```text
frontend/src/
  services/ api.js (fetch wrapper, token header, error parsing) liveSocket.js (connect, backoff, since)
  state/ feedReducer.js (pure: apply ball, dedupe, gap detection) authContext.jsx
  hooks/ useMatchFeed.js usePredictions.js useChat.js useAsk.js useOnlineStatus.js
  pages/ HomePage.jsx MatchCentrePage.jsx LoginPage.jsx SignupPage.jsx
  components/match/ existing panels rewired to live data, + StateViews (Loading, Empty, Error)
  pwa/ manifest.webmanifest, sw.js (vite-plugin-pwa)
```

- `useMatchFeed(matchId)` loads `GET /api/matches/:id` and `GET /balls?since=0` (last 120 balls shown), then opens the socket with `since = lastSeq`. It keeps `lastSeq` in a ref and passes it on every reconnect (11.4).
- The existing panels (`ScoreboardHeader`, `CommentaryPanel`, `PredictionsPanel`, `LeaderboardPanel`, `FanChatPanel`, `AskMatchPanel`) keep their layout and switch from `previewMatches.js` to hook data (12.5). Other preview fixtures remain on the home page, labelled as previews.
- A visually hidden `aria-live="polite"` region announces "4 runs. India 148 for 4 after 15.2 overs" once per applied ball (18.7). Tabs use `role="tablist"` with arrow-key navigation (18.5).
- Prediction buttons are disabled with the reason shown when the window is locked; 409/422/429 messages appear inline under the triggering control (18.9).
- Token is stored in `localStorage` and attached as `Authorization: Bearer` (18.8).

## Data Models

Prisma schema (PostgreSQL):

```prisma
enum Role { fan admin }

model User {
  id           String   @id @default(cuid())
  email        String   @unique            // stored lower-cased
  name         String
  passwordHash String
  role         Role     @default(fan)
  createdAt    DateTime @default(now())
}

model Match {
  id         String   @id                 // "demo"
  teamA      String
  teamB      String
  oversLimit Int
  cycle      Int      @default(1)
  status     String                      // live | paused | completed
  lastSeq    Int      @default(0)
}

model Delivery {
  id          BigInt   @id @default(autoincrement())
  matchId     String
  seq         Int
  cycle       Int
  innings     Int
  over        Int                         // zero-based
  ballInOver  Int                         // legal-ball index after this delivery, 0-6
  batter      String
  nonStriker  String
  bowler      String
  runsBat     Int
  extrasType  String?                     // wide | noball | bye | legbye
  extrasRuns  Int      @default(0)
  isWicket    Boolean  @default(false)
  dismissal   String?                     // bowled | caught | lbw | runout | stumped
  playerOut   String?
  commentary  String?
  createdAt   DateTime @default(now())
  @@unique([matchId, seq])
  @@index([matchId, cycle, innings, over])
}
```

```prisma
model Prediction {
  id        String    @id @default(cuid())
  userId    String
  matchId   String
  cycle     Int
  innings   Int
  over      Int
  bucket    String                      // "0-5" | "6-10" | "11+"
  points    Int?
  scoredAt  DateTime?
  createdAt DateTime  @default(now())
  @@unique([userId, matchId, cycle, innings, over])
  @@index([matchId, cycle, innings, over])
}

model ChatMessage {
  id        String   @id @default(cuid())
  matchId   String
  userId    String
  text      String
  createdAt DateTime @default(now())
  @@index([matchId, createdAt])
}

model InningsSummary {
  id         String   @id @default(cuid())
  matchId    String
  cycle      Int
  innings    Int
  highlights Json                        // string[3]
  source     String                      // llm | template
  createdAt  DateTime @default(now())
  @@unique([matchId, cycle, innings])
}

model PushSubscription {
  id        String @id @default(cuid())
  matchId   String
  endpoint  String @unique
  keys      Json
}
```

`Match.lastSeq` is updated in the same transaction as each delivery insert so a restart reads it in one query.

## Error Handling

| Situation | Behaviour |
| :--- | :--- |
| Zod validation failure | 400 `VALIDATION_ERROR` with the failing field path. |
| Missing, invalid or expired token | 401 `UNAUTHORIZED`. Same message for wrong email and wrong password. |
| Role mismatch | 403 `FORBIDDEN`. |
| Unknown match | 404 `MATCH_NOT_FOUND` (REST); WS close 4404. |
| Prediction locked / not open / duplicate | 409 with `PREDICTION_LOCKED`, `PREDICTION_NOT_OPEN`, `PREDICTION_DUPLICATE`. |
| Chat blocked | 422 `MESSAGE_BLOCKED` with category. |
| Rate limited (chat, ask) | 429 `RATE_LIMITED` + `Retry-After`. |
| Delivery insert fails | The Simulator logs, does not publish, keeps the same Seq and retries on the next tick, so Seq stays contiguous. |
| LLM failure or timeout | Template commentary, blocklist moderation, template answers, template highlights. Never surfaces as a 5xx. |
| Redis down | Bus logs and reconnects; the instance keeps serving its local sockets. The Simulator stops ticking if it cannot renew the leader lock, to avoid two writers. |
| Slow or dead socket | Terminated by backpressure or heartbeat; the client reconnects with `since`. |
| Unexpected error | Existing `errorHandler` returns 500 `INTERNAL_ERROR` without a stack trace in production. |

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system: a formal statement about what the system should do. Properties bridge human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Seq is contiguous from 1

*For any* sequence of simulator ticks, including failed inserts, pauses, resets, cycle rollovers and a restart that rebuilds state from stored deliveries, the stored Seq values of a match are exactly `1..n` with no gaps or duplicates.

**Validates: Requirements 6.2, 6.3, 9.5, 9.6**

### Property 2: Ball replay returns exactly the later balls in order

*For any* stored list of deliveries and any non-negative integer `since`, `GET /balls?since` returns exactly the deliveries with `seq > since`, in ascending Seq order, each serialised with the same function used for Ball_Messages.

**Validates: Requirements 7.1, 7.4**

### Property 3: Scoreboard matches a reference model

*For any* valid list of deliveries, the Scoring_Engine's runs, wickets, legal balls, Overs_Display, Run_Rate, batter runs and balls faced, bowler balls, runs conceded and wickets, and second-innings target, runs required and balls remaining equal those computed by an independent, straightforward reference implementation in the test.

**Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 17.2**

### Property 4: Incremental state equals replayed state

*For any* valid list of deliveries and any split point `k`, applying the deliveries one at a time to the live state gives a state deep-equal to `foldDeliveries` over the same list, and continuing from `foldDeliveries(first k)` gives the same final state.

**Validates: Requirements 8.8, 9.6**

### Property 5: Simulated deliveries are valid and innings end correctly

*For any* RNG seed and overs limit, every delivery from `generateDelivery` has non-negative runs, a known extras type or none, a dismissed batter who is currently at the crease, and no over exceeds 6 Legal_Deliveries; each innings ends exactly when the overs are complete, 10 wickets fall, or the target is passed, whichever comes first.

**Validates: Requirements 8.9, 9.3**

### Property 6: Reconnect replay merges without gaps or duplicates

*For any* stored deliveries, any `since`, and any interleaving of live ball events arriving during the replay (including duplicates of replayed balls), the messages `mergeReplay` sends to the client are exactly the deliveries with `seq > since` up to the latest, in strictly increasing Seq order, each exactly once.

**Validates: Requirements 10.3, 10.6, 11.1, 11.2, 19.2**

### Property 7: Client feed applies each ball once and in order

*For any* sequence of Ball_Messages delivered to `feedReducer` with duplicates, reordering and gaps, followed by gap-fill fetches, the applied ball list is strictly increasing by Seq with no duplicates, and the client's scoreboard equals the server scoreboard at its highest applied Seq.

**Validates: Requirements 11.5, 11.6**

### Property 8: User responses never expose credentials

*For any* valid signup input, the `user` object returned by signup, login and `/auth/me` contains `id`, `email`, `name` and `role`, has role `fan` unless the email is allowlisted regardless of any `role` in the request, and contains no `password` or `passwordHash` field.

**Validates: Requirements 2.2, 2.6, 4.1**

### Property 9: Tampered or expired tokens are rejected

*For any* issued token, any single-character modification of it, a token signed with a different secret, or a token whose expiry is in the past, `requireAuth` responds with 401; the unmodified, unexpired token is accepted.

**Validates: Requirements 3.4, 3.5**

### Property 10: Prediction window decision

*For any* scoreboard state and any requested `(innings, over)`, `predictionWindow.decide` returns `OPEN` only for the current innings' next over when it has no delivery yet, `LOCKED` for an over that has started or finished, and `NOT_OPEN` otherwise; and for any sequence of submissions by one user, at most one prediction per `(cycle, innings, over)` is stored and later attempts return `PREDICTION_DUPLICATE`.

**Validates: Requirements 13.1, 13.4, 13.5, 13.6, 13.8**

### Property 11: Over scoring awards the right points

*For any* over (complete or cut short by the innings ending) and any set of predictions for it, the winning Bucket is the bucket containing the over's total runs including extras, each prediction gets 10 points if its bucket matches, 3 if it is an Adjacent_Bucket, and 0 otherwise.

**Validates: Requirements 14.1, 14.2, 14.4**

### Property 12: Over scoring is idempotent

*For any* over and set of predictions, running `scoreOver` once or any number of additional times (simulating restarts) leaves every prediction with the same points and every user with the same total.

**Validates: Requirements 14.3**

### Property 13: Leaderboard ordering

*For any* set of scored predictions, the leaderboard lists each user once, with total points equal to the sum of their prediction points, sorted by points descending, with ties ordered by the earlier time the user reached that total, and ranks numbered from 1.

**Validates: Requirements 14.5, 14.6**

### Property 14: Chat rate limiter matches a sliding window

*For any* sequence of message attempt timestamps for one user, the limiter allows an attempt exactly when fewer than 5 counted attempts fall in the preceding 10,000 ms, and every rejection's `retryAfterMs` equals the time until the oldest counted attempt leaves the window.

**Validates: Requirements 15.5, 15.6**

### Property 15: Commentary is consistent with the delivery

*For any* delivery and any LLM output (including empty text, overlong text, wrong runs, invented wickets or extra numbers, or a thrown error), the final commentary line is a single sentence of at most 160 characters that mentions a wicket only if the delivery is a wicket and contains no number absent from the delivery input.

**Validates: Requirements 16.1, 16.5, 16.7**

### Property 16: Ask answers never contain ungrounded numbers

*For any* Fact_Sheet, question, and LLM output, every number in the answer returned by the Ask_Service appears in the Fact_Sheet; and for any question routed to `UNSUPPORTED` the answer is the Refusal_Answer.

**Validates: Requirements 17.4, 17.5, 17.6**

### Property 17: Innings summaries have three grounded highlights

*For any* completed innings and any LLM output, the stored summary has exactly 3 highlights and every number in them appears in that innings' Fact_Sheet.

**Validates: Requirements 20.1, 20.2**

## Testing Strategy

### Tools

- **Vitest** for backend and frontend tests (`npm test` runs both with `vitest --run`).
- **fast-check** for property tests. Each property test runs at least 100 iterations (`numRuns: 100`), is tagged `// Feature: krikbuzz-live, Property N: <title>`, and maps one-to-one to a property above.
- **Supertest** for REST contract tests against `createApp({repos: memoryRepos, llm: stubLlm})`.
- **ws** client for WebSocket integration and the 50-client load test.
- **React Testing Library** + `jsdom` for components; `@axe-core/react` checks in development.

### Test Layers

| Layer | Scope | Req |
| :--- | :--- | :--- |
| Property tests | P1–P17 on pure modules (`scoring`, `buckets`, `predictionWindow`, `replay`, `rateLimiter`, `grounding`, `commentary` validator, `feedReducer`) | see properties |
| Unit examples | Signup/login validation, admin allowlist, simulate actions, moderation with stubbed LLM verdicts, blocklist fallback, prompt-injection questions, template lines | 2, 3, 4, 9.7, 15.7, 15.8, 17.7 |
| Contract tests | Every endpoint in the required contract: status codes, body shapes, 400/401/403/404/409/422/429 paths | 1–5, 7, 13–15, 17, 24.1 |
| Integration (Postgres) | Prisma repos, unique constraints under concurrent duplicate predictions, restart resume, scoring sweep | 6.1, 6.3, 9.6, 13.7, 14.3 |
| WebSocket integration | Connect with/without `since`, replay before live, unknown match close, heartbeat, backpressure termination | 10, 11 |
| Load test | 50 clients on one match, 20 balls at 2.5 s, assert every client gets every seq and `receivedAt - createdAt < 1000 ms`; runnable against the live URL via `LOAD_URL` | 10.4, 24.3 |
| Redis integration | Two instances on different ports sharing Redis; a client on each receives every ball once; only one simulator ticks | 19 |
| Component tests | Loading/empty/error states, inline 409/422/429 messages, live region text, keyboard tab navigation, plain-text chat rendering | 12, 15.10, 18 |
| Manual checks | 360 px / 768 px / 1440 px layouts, screen reader pass, PWA offline, push, voice | 18.1, 21–23 |

UI rendering, PWA, push and voice behaviours use example and manual tests instead of property tests, because their correctness depends on browser APIs and layout rather than input ranges.

## Scaling Notes: What Breaks First at 100,000 Fans

1. **Single-process socket fan-out.** One Node process can hold tens of thousands of idle sockets, but sending each ball to 100,000 sockets in under a second stalls the event loop and the 1 s target fails first. Mitigation: shard sockets across instances behind a load balancer with Redis pub/sub (Requirement 19), roughly 10,000–20,000 sockets per instance.
2. **Reconnect storms.** A network blip drops thousands of clients at once. Jittered backoff spreads reconnects, and the ring buffer serves replays from memory so Postgres is not hit 100,000 times.
3. **Chat volume.** At 100,000 fans the chat becomes unreadable and fan-out cost grows with messages × sockets. Mitigation: shard chat into rooms of about 1,000 fans and cap the broadcast rate per room.
4. **LLM rate limits and cost.** Commentary is one call per ball (fixed), but Ask scales with fans. Mitigation: per-user limits, caching answers by `(intent, lastSeq)`, and template answers for common intents.
5. **Single Redis channel.** All instances receive every event; this is fine for ball events but chat should move to per-room channels.
