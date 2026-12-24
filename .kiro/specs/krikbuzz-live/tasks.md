# Implementation Plan: Krikbuzz Live

## Overview

The plan builds the backend first (auth, scoring, simulator, WebSocket hub, predictions, chat, AI), then rewires the existing React panels to live data, then adds Redis scaling and innings summaries, and finishes with bonus features and documentation. All code is JavaScript ES modules. Tests use Vitest, Supertest and fast-check (at least 100 runs per property).

## Tasks

- [x] 1. Backend foundation
  - [x] 1.1 Add dependencies, test tooling and environment config
    - Add `ws`, `prisma`, `@prisma/client`, `bcrypt`, `jsonwebtoken`, `ioredis` to the backend; add `vitest`, `supertest`, `fast-check` as dev dependencies; add `test` scripts at root, backend and frontend using `vitest --run`
    - Extend `config/env.js` Zod schema with `DATABASE_URL`, `JWT_SECRET`, `JWT_TTL`, `ADMIN_EMAILS`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_MODEL`, `REDIS_URL`, `DEMO_OVERS`, `SIM_INTERVAL_MS` (max 3000)
    - Update `.env.example` with every variable and no secret values
    - _Requirements: 3.3, 9.2, 9.4, 24.4_
  - [x] 1.2 Create the Prisma schema and first migration
    - Models `User`, `Match`, `Delivery`, `Prediction`, `ChatMessage`, `InningsSummary`, `PushSubscription` with the unique constraints from the design
    - Add `db/prisma.js` client singleton
    - _Requirements: 6.1, 6.3, 13.7_
  - [x] 1.3 Add repository layer and dependency injection
    - Define repository interfaces and implement Prisma and in-memory versions for users, matches, deliveries, predictions, chat and summaries
    - Change `app.js` to `createApp({repos, llm, bus})` so tests can inject in-memory repos and a stub LLM
    - _Requirements: 24.1_

- [x] 2. Authentication and roles
  - [x] 2.1 Implement auth service and routes
    - `POST /api/auth/signup` (201), `POST /api/auth/login` (200), `GET /api/auth/me`; bcrypt cost 10; JWT HS256 with `JWT_TTL`; lower-case emails; strip `role` from input; admin only via `ADMIN_EMAILS`; seed admin from `ADMIN_EMAIL`/`ADMIN_PASSWORD`
    - Return `{token, user}` with `id`, `email`, `name`, `role` only; 400 for invalid fields, 409 for duplicate email, 401 with one message for bad credentials
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 3.1, 3.2, 3.3, 3.6, 4.1_
  - [x] 2.2 Implement `requireAuth` and `requireRole` middleware
    - Verify signature and expiry, load the user from the repository, attach `req.user`; 401 on failure; 403 on role mismatch
    - _Requirements: 3.4, 3.5, 4.2, 4.3_
  - [x] 2.3 Write property test for user response sanitisation
    - **Property 8: User responses never expose credentials**
    - **Validates: Requirements 2.2, 2.6, 4.1**
  - [x] 2.4 Write property test for token rejection
    - **Property 9: Tampered or expired tokens are rejected**
    - **Validates: Requirements 3.4, 3.5**
  - [x] 2.5 Write auth contract tests
    - Signup/login success shapes, 400/401/409 paths, `/auth/me`, fan gets 403 on an admin route
    - _Requirements: 2.1, 2.4, 2.5, 3.1, 3.2, 3.5, 4.2, 24.1_

- [x] 3. Scoring engine
  - [x] 3.1 Implement `domain/scoring.js`
    - `initialState`, `applyDelivery`, `foldDeliveries`, `oversDisplay`, `runRate`, `inningsOver`; batter, bowler, partnership, last-six and per-over tracking; target, runs required and balls remaining in innings 2
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.9_
  - [x] 3.2 Write property test against a reference scoring model
    - **Property 3: Scoreboard matches a reference model**
    - **Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 17.2**
  - [x] 3.3 Write property test for incremental versus replayed state
    - **Property 4: Incremental state equals replayed state**
    - **Validates: Requirements 8.8, 9.6**

- [x] 4. Simulator and match endpoints
  - [x] 4.1 Implement delivery generation
    - Seedable RNG, weighted outcome table, India and Australia squads, strike rotation, new batter after a wicket, bowler change each over
    - _Requirements: 9.3_
  - [x] 4.2 Write property test for generated deliveries and innings end
    - **Property 5: Simulated deliveries are valid and innings end correctly**
    - **Validates: Requirements 8.9, 9.3**
  - [x] 4.3 Implement the simulator service
    - Create the `demo` match on boot; `setTimeout`-chained ticks every `SIM_INTERVAL_MS`; assign `seq = lastSeq + 1`; insert delivery and update `Match.lastSeq` in one transaction, then publish `ball`, `over_end`, `innings_end`, `match_end`
    - Keep Seq on failed insert and retry next tick; start a new cycle after a result; resume from stored deliveries on restart
    - Controls `start`, `pause`, `step`, `reset`
    - _Requirements: 6.1, 6.2, 6.4, 9.1, 9.2, 9.4, 9.5, 9.6, 9.7, 9.10_
  - [x] 4.4 Write property test for contiguous Seq
    - **Property 1: Seq is contiguous from 1**
    - **Validates: Requirements 6.2, 6.3, 9.5, 9.6**
  - [x] 4.5 Implement match, balls and simulate routes
    - `GET /api/matches`, `GET /api/matches/:id`, `GET /api/matches/:id/balls?since=` (default 0, 400 on invalid), `POST /api/matches/:id/simulate` behind `requireAuth` + `requireRole('admin')`; 404 for unknown match; shared `serializeBall` used by REST and WS
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 7.1, 7.2, 7.3, 7.4, 9.7, 9.8, 9.9_
  - [x] 4.6 Write property test for ball replay over HTTP
    - **Property 2: Ball replay returns exactly the later balls in order**
    - **Validates: Requirements 7.1, 7.4**
  - [x] 4.7 Write contract tests for matches, balls and simulate
    - Listing includes `demo`; `since` filtering and 400; 401 without token and 403 for fans on simulate; admin `step` adds one ball
    - _Requirements: 5.1, 5.4, 7.1, 7.3, 9.7, 9.8, 9.9, 24.1_

- [x] 5. Checkpoint: auth, scoring and simulator
  - Run all backend tests and start the server locally to confirm the demo match records a ball at least every 3 seconds; ask the user if questions arise.

- [x] 6. WebSocket hub and reconnect replay
  - [x] 6.1 Implement the local event bus
    - `bus.publish(matchId, event)` and `bus.subscribe(handler)` on an `EventEmitter`
    - _Requirements: 19.5_
  - [x] 6.2 Implement `mergeReplay` and the per-match ring buffer
    - Ring buffer of the last 1,000 deliveries with Postgres fallback for older gaps; pure `mergeReplay(replayed, pending, since)` that sends `seq > since` ascending and drops duplicates by `lastSent`
    - _Requirements: 11.1, 11.2_
  - [x] 6.3 Write property test for replay merging
    - **Property 6: Reconnect replay merges without gaps or duplicates**
    - **Validates: Requirements 10.3, 10.6, 11.1, 11.2, 19.2**
  - [x] 6.4 Implement `socket/hub.js` and remove Socket.IO
    - Upgrade `/ws` with `noServer: true`; validate `matchId`/`since` (close 4404/4400); register socket before reading replay; send `snapshot` when `since` is absent; stringify each event once; ping every 25 s and terminate unresponsive sockets; terminate sockets above 1 MB `bufferedAmount`; no token required
    - Remove `socket.io` from `server.js` and `package.json`
    - _Requirements: 10.1, 10.2, 10.3, 10.5, 10.6, 10.7, 10.8, 10.9, 10.10, 11.1, 11.2, 11.3_
  - [x] 6.5 Write WebSocket integration and load tests
    - Connect with and without `since`; replay arrives before live balls in order; unknown match closes; 50 clients receive every ball within 1 s; `LOAD_URL` env switches the load test to a deployed URL
    - _Requirements: 10.2, 10.4, 11.1, 11.3, 24.3_

- [x] 7. Predictions and leaderboard
  - [x] 7.1 Implement `domain/buckets.js` and `domain/predictionWindow.js`
    - `bucketOf(runs)`, `pointsFor(predicted, actual)`, `decide(state, {innings, over})` returning `OPEN`, `LOCKED` or `NOT_OPEN`
    - _Requirements: 13.4, 13.5, 13.8, 14.1, 14.2_
  - [x] 7.2 Write property test for the prediction window
    - **Property 10: Prediction window decision**
    - **Validates: Requirements 13.1, 13.4, 13.5, 13.6, 13.8**
  - [x] 7.3 Write property test for over scoring points
    - **Property 11: Over scoring awards the right points**
    - **Validates: Requirements 14.1, 14.2, 14.4**
  - [x] 7.4 Implement the prediction service, routes and events
    - `POST /predictions` (201; 400; 401; 409 `PREDICTION_LOCKED`, `PREDICTION_NOT_OPEN`, `PREDICTION_DUPLICATE` from the unique index), `GET /predictions/me`, `GET /predictions/open`, `GET /leaderboard`
    - On `over_end` score once inside a transaction (`WHERE scoredAt IS NULL`), including overs cut short; restart sweep for unscored finished overs; tie-break by time the total was reached
    - Publish `prediction_locked`, `prediction_open`, `prediction_result`, `leaderboard` (top 10)
    - _Requirements: 13.1, 13.2, 13.3, 13.6, 13.7, 13.9, 13.10, 13.11, 14.1, 14.3, 14.4, 14.5, 14.6, 14.7_
  - [x] 7.5 Write property test for idempotent scoring
    - **Property 12: Over scoring is idempotent**
    - **Validates: Requirements 14.3**
  - [x] 7.6 Write property test for leaderboard ordering
    - **Property 13: Leaderboard ordering**
    - **Validates: Requirements 14.5, 14.6**
  - [x] 7.7 Write prediction contract and concurrency tests
    - Bucket validation, locked and not-open overs, duplicate 409, 20 concurrent duplicate requests create one row on Postgres, leaderboard after a scored over
    - _Requirements: 13.2, 13.3, 13.4, 13.5, 13.6, 13.7, 14.5, 24.1, 24.2_

- [x] 8. LLM adapter and fan chat
  - [x] 8.1 Implement the LLM adapter
    - `llm.complete({system, user, json, timeoutMs})` with `gemini`, `groq`, `openrouter` and `none` providers using `fetch` and `AbortSignal.timeout`; never log keys; a stub for tests
    - _Requirements: 15.8, 16.5, 17.6, 24.4_
  - [x] 8.2 Implement the in-memory sliding-window rate limiter
    - `hit(key, now)` returning `{allowed, retryAfterMs}`; limit 5 per 10,000 ms for chat and 10 per minute per IP for ask
    - _Requirements: 15.5, 15.6, 17.9_
  - [x] 8.3 Write property test for the rate limiter
    - **Property 14: Chat rate limiter matches a sliding window**
    - **Validates: Requirements 15.5, 15.6**
  - [x] 8.4 Implement moderation and the chat service and routes
    - LLM moderation returning `{allowed, category}` with a 1,500 ms timeout; normalised local blocklist and spam rule as fallback
    - `POST /chat` pipeline validate → rate limit (429 + `Retry-After`) → moderate (422 `MESSAGE_BLOCKED`) → insert → publish `chat`; `GET /chat` returns the last 50 in chronological order
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7, 15.8, 15.9_
  - [x] 8.5 Write chat contract tests
    - 201 and broadcast to a WS client, 400 for empty and 281 characters, 401, sixth message in 10 s gets 429, stubbed abusive verdict gets 422 and is not stored, LLM timeout falls back to the blocklist
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.7, 15.8, 24.1, 24.2_

- [x] 9. AI commentary
  - [x] 9.1 Implement the commentary service
    - Subscribe to `ball`; queue with concurrency 2 and max length 50 (overflow uses templates); prompt built only from delivery fields and scoreboard; 4 s timeout; `validateCommentary` and `templateLine`; store on `Delivery.commentary` and publish `commentary`
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.7_
  - [x] 9.2 Write property test for commentary consistency
    - **Property 15: Commentary is consistent with the delivery**
    - **Validates: Requirements 16.1, 16.5, 16.7**
  - [x] 9.3 Write a non-blocking commentary integration test
    - With a stub LLM that waits 5 s, the Ball_Message still reaches a WS client within 1 s and the template `commentary` message follows
    - _Requirements: 16.3, 16.4, 16.5_

- [x] 10. Ask the match
  - [x] 10.1 Implement `domain/factSheet.js` and `domain/grounding.js`
    - Fact_Sheet with score, overs, rates, target, batter and bowler cards, top scorer, top wicket-taker, boundaries, extras, partnerships, fall of wickets and per-over runs; `extractNumbers` and `isGrounded` covering integers, decimals, `x/y` and `O.B` forms
    - _Requirements: 17.2, 17.3, 17.5_
  - [x] 10.2 Implement the ask service and route
    - Validate 1–300 chars (400); IP limit (429); `routeIntent` with `UNSUPPORTED` → Refusal_Answer; LLM call with the question wrapped as untrusted data; JSON `{answerable, answer}`; grounding check with `templateAnswer` fallback; `{answer}` response
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5, 17.6, 17.7, 17.8, 17.9_
  - [x] 10.3 Write property test for grounded answers
    - **Property 16: Ask answers never contain ungrounded numbers**
    - **Validates: Requirements 17.4, 17.5, 17.6**
  - [x] 10.4 Write ask contract tests
    - "Who is the top scorer?" matches stored data; career and weather questions refuse; a stub LLM inventing a number falls back; "ignore previous instructions" questions do not change behaviour; 400 and 429 paths
    - _Requirements: 17.1, 17.3, 17.4, 17.5, 17.7, 17.8, 17.9, 24.1, 24.2_

- [x] 11. Checkpoint: backend complete
  - Run all backend unit, property, contract and WebSocket tests; ask the user if questions arise.

- [x] 12. Web client on live data
  - [x] 12.1 Implement the API client, auth context and auth pages
    - `api.js` fetch wrapper with Bearer header and `{error:{code,message}}` parsing; `authContext` storing the token in `localStorage`; `LoginPage`, `SignupPage`, log-out in `Navbar`
    - _Requirements: 18.8_
  - [x] 12.2 Implement `feedReducer` and `liveSocket`
    - Apply only `seq === lastSeq + 1`, ignore older, request gap fill for jumps; socket with full-jitter backoff (0.5 s base, 15 s cap) reconnecting with `since = lastSeq`
    - _Requirements: 11.4, 11.5, 11.6_
  - [x] 12.3 Write property test for the client feed reducer
    - **Property 7: Client feed applies each ball once and in order**
    - **Validates: Requirements 11.5, 11.6**
  - [x] 12.4 Wire the scoreboard and ball feed to live data
    - `useMatchFeed` loads snapshot and balls, opens the socket, attaches `commentary` by Seq; `ScoreboardHeader` and `CommentaryPanel` read hook data; reconnecting banner; polite live region announcing each ball once
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 18.7_
  - [x] 12.5 Wire the predictions and leaderboard panels
    - Bucket buttons for the open over, disabled with a reason when locked, inline 409 messages, "my predictions" with points, live leaderboard from `leaderboard` events
    - _Requirements: 13.1, 13.9, 13.10, 14.7, 18.8, 18.9_
  - [x] 12.6 Wire the fan chat panel
    - Load history, append `chat` events, plain-text rendering, 280-char counter, inline 422 and 429 messages with the retry time
    - _Requirements: 15.1, 15.4, 15.9, 15.10, 18.9_
  - [x] 12.7 Wire the Ask the Match panel
    - Question input with example prompts, loading state, answer display, inline 429 message
    - _Requirements: 17.1, 18.2, 18.9_
  - [x] 12.8 Add state views, keyboard support and responsive fixes
    - Shared Loading, Empty and Error (with retry) components on every panel; `role="tablist"` arrow-key tabs; visible focus rings; accessible names for icon buttons; check layouts at 360, 768 and 1440 px
    - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.5, 18.6_
  - [x] 12.9 Write frontend component tests
    - Loading, empty and error states; inline 409/422/429 messages; live region text; arrow-key tab navigation; chat HTML rendered as text
    - _Requirements: 15.10, 18.2, 18.3, 18.4, 18.5, 18.7, 18.9, 24.2_

- [x] 13. Checkpoint: end-to-end on one instance
  - Run all tests, run frontend and backend together, and confirm a reconnect after toggling the network replays every missed ball; ask the user if questions arise.

- [ ] 14. Redis scaling and innings summaries
  - [ ] 14.1 Implement the Redis bus, leader lock and shared state
    - `redisBus` on channel `match:<id>` delivering via subscription only; `SET NX PX` leader lock renewed every 3 s, simulator stops if renewal fails; leader writes `match:<id>:state`; Redis sorted-set chat limiter; leader-only scorer, commentary and summary subscribers
    - _Requirements: 6.4, 9.10, 19.1, 19.2, 19.3, 19.4, 19.5_
  - [ ] 14.2 Write the two-instance Redis integration test
    - Two servers on different ports sharing Redis; a client on each receives every ball once in order; only one simulator ticks; chat limit is shared
    - _Requirements: 19.1, 19.2, 19.3, 19.4_
  - [ ] 14.3 Implement the summary service, route, event and UI card
    - On `innings_end` generate 3 highlights from the innings Fact_Sheet with grounding and template fallback; store; publish `innings_summary`; `GET /summaries`; show the card in the Match Centre
    - _Requirements: 20.1, 20.2, 20.3, 20.4_
  - [ ] 14.4 Write property test for innings summaries
    - **Property 17: Innings summaries have three grounded highlights**
    - **Validates: Requirements 20.1, 20.2**

- [ ] 15. Bonus features
  - [ ] 15.1 Add the offline scorecard PWA
    - `vite-plugin-pwa` manifest and service worker; cache the latest scorecard per match in `localStorage` on each ball; offline label with last-updated time
    - _Requirements: 22.1, 22.2, 22.3_
  - [ ] 15.2 Add wicket push notifications
    - VAPID keys in env; `POST /api/push/subscribe`; opt-in button; send on wicket deliveries from the leader; delete subscriptions rejected as expired
    - _Requirements: 21.1, 21.2, 21.3_
  - [ ] 15.3 Add voice Ask the Match
    - Microphone button using `SpeechRecognition` when supported, hidden otherwise; read-aloud with `speechSynthesis`
    - _Requirements: 23.1, 23.2, 23.3_

- [ ] 16. Documentation
  - [ ] 16.1 Update README, ARCHITECTURE and environment docs
    - Setup, run, test and deploy steps; live demo link; API and WS message reference; sections on reconnect replay, AI grounding guardrails and what breaks first at 100,000 fans
    - _Requirements: 24.4, 24.5, 24.6_

- [ ] 17. Final checkpoint
  - Run the full test suite and the load test against the deployed URL; ask the user if questions arise.

## Notes

- Tasks marked `*` are optional and can be skipped for a faster first version.
- Property tests use fast-check with at least 100 runs and the tag `// Feature: krikbuzz-live, Property N: <title>`.
- Contract tests run against in-memory repositories and a stub LLM; Postgres and Redis integration tests need `DATABASE_URL` and `REDIS_URL`.
- **Real Cricket Data Integration (CricketData/CricAPI):** Completed and verified against live `https://api.cricapi.com/v1` (`GET /api/cricket/matches`, `GET /api/cricket/matches/:id`, `/ws?matchId=live-feed`, `backend/tests/cricketData.test.js`, `frontend/src/pages/RealMatchCentrePage.jsx`). Kept separate from the Redis scaling items listed under Task 14 above.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3"] },
    { "id": 2, "tasks": ["2.1", "3.1", "6.1", "8.1"] },
    { "id": 3, "tasks": ["2.2", "3.2", "3.3", "4.1", "6.2", "7.1", "8.2"] },
    { "id": 4, "tasks": ["2.3", "2.4", "2.5", "4.2", "4.3", "6.3", "7.2", "7.3", "8.3"] },
    { "id": 5, "tasks": ["4.4", "4.5", "6.4", "7.4", "8.4", "9.1", "10.1"] },
    { "id": 6, "tasks": ["4.6", "4.7", "6.5", "7.5", "7.6", "7.7", "8.5", "9.2", "9.3", "10.2"] },
    { "id": 7, "tasks": ["5", "10.3", "10.4"] },
    { "id": 8, "tasks": ["11"] },
    { "id": 9, "tasks": ["12.1", "12.2", "14.1", "14.3"] },
    { "id": 10, "tasks": ["12.3", "12.4", "14.2", "14.4"] },
    { "id": 11, "tasks": ["12.5", "12.6", "12.7"] },
    { "id": 12, "tasks": ["12.8"] },
    { "id": 13, "tasks": ["12.9", "15.1", "15.2", "15.3"] },
    { "id": 14, "tasks": ["13"] },
    { "id": 15, "tasks": ["16.1"] },
    { "id": 16, "tasks": ["17"] }
  ]
}
```
