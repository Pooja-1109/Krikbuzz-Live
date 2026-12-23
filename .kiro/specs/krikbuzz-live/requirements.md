# Requirements Document

## Introduction

Krikbuzz Live is a real-time, mobile-first cricket match centre. Fans follow a live scoreboard and ball-by-ball feed, predict the runs in the next over, compete on a leaderboard, chat with other fans, and ask questions about the match that are answered from stored data. A built-in ball simulator keeps a demo match (id `demo`) permanently live.

The repository already contains a Stage 1 foundation: an npm-workspaces monorepo with a React 19 + Vite + Tailwind frontend that renders static preview data, and an Express 5 backend exposing `GET /api/health`. This spec covers everything needed to turn that foundation into the live product and to satisfy the external test contract (REST endpoints and a native WebSocket endpoint at `/ws`).

The external graders will run automated contract tests, connect 50 WebSocket clients to the live deployment, and ask during a walkthrough how reconnect replay works, how the AI is kept from inventing statistics, and what fails first at 100,000 fans.

## Glossary

- **API_Server**: The HTTP backend that serves every `/api/*` endpoint.
- **WS_Hub**: The WebSocket server at path `/ws` that streams match events to connected clients.
- **Simulator**: The backend component that generates deliveries for the demo match.
- **Scoring_Engine**: The backend component that derives scoreboard state (runs, wickets, overs, run rate, batter and bowler figures) from stored deliveries.
- **Prediction_Service**: The backend component that accepts, locks and scores over predictions.
- **Chat_Service**: The backend component that validates, rate-limits, moderates, stores and broadcasts chat messages.
- **Commentary_Service**: The backend component that produces one line of commentary per delivery.
- **Ask_Service**: The backend component that answers fan questions about a match.
- **Summary_Service**: The backend component that produces an innings summary when an innings ends.
- **LLM_Provider**: The external large language model API (for example Gemini, Groq or OpenRouter) used for commentary, question answering, moderation and summaries.
- **Store**: The persistent database holding users, matches, deliveries, predictions, chat messages and summaries.
- **Pub_Sub**: The Redis publish/subscribe channel used to share match events between WS_Hub instances.
- **Web_Client**: The React single-page application used by fans and admins.
- **Fan**: An authenticated user with role `fan`.
- **Admin**: An authenticated user with role `admin`.
- **Viewer**: Any person using the Web_Client or WS_Hub, authenticated or not.
- **Demo_Match**: The always-live simulated match with id `demo`.
- **Delivery**: One ball event, legal or not, recorded for a match.
- **Legal_Delivery**: A Delivery that is not a wide and not a no-ball. Only Legal_Deliveries count toward the six balls of an over.
- **Seq**: A positive integer assigned to each Delivery of a match. Seq values for a match start at 1 and increase by exactly 1 per Delivery, with no gaps and no reuse, including across Simulator loops.
- **Innings_Number**: The integer identifying an innings within the current match cycle, starting at 1.
- **Over_Number**: The zero-based index of an over within an innings. Over 0 contains balls displayed 0.1 to 0.6; over 5 contains balls 5.1 to 5.6.
- **Match_Cycle**: One complete simulated match of the Demo_Match from first ball to result. The Simulator starts a new Match_Cycle after each result.
- **Overs_Display**: The completed overs and Legal_Deliveries of the current over, formatted as `O.B` where B is from 0 to 5 (for example `15.2`).
- **Run_Rate**: Innings runs divided by (Legal_Deliveries bowled in the innings ÷ 6), rounded to two decimals, and `0.00` before the first Legal_Delivery.
- **Bucket**: One of the three run ranges for an over prediction: `0-5`, `6-10`, `11+`.
- **Adjacent_Bucket**: A Bucket next to another in the order `0-5`, `6-10`, `11+`. `6-10` is adjacent to both `0-5` and `11+`; `0-5` and `11+` are not adjacent to each other.
- **Prediction_Window**: The period during which predictions for a given over are accepted. It opens when the previous over ends (or when the innings starts, for over 0) and closes when the first Delivery of that over is recorded.
- **Bearer_Token**: A signed access token sent in the `Authorization: Bearer <token>` header.
- **Ball_Message**: A WebSocket JSON message with `"type": "ball"` and an integer `"seq"` that carries one Delivery.
- **Fact_Sheet**: A structured set of statistics computed by the Scoring_Engine from the Store for a match, used as the only source of numbers for AI answers and summaries.
- **Refusal_Answer**: A fixed answer stating that the stored match data cannot answer the question.

## Requirements

### Requirement 1: Health Check

**User Story:** As a grader, I want a health endpoint, so that I can confirm the deployment is up before running tests.

#### Acceptance Criteria

1. WHEN a client sends `GET /api/health`, THE API_Server SHALL respond with HTTP 200 and the JSON body `{ "status": "ok" }`.

### Requirement 2: Sign Up

**User Story:** As a fan, I want to create an account, so that I can predict, chat and appear on the leaderboard.

#### Acceptance Criteria

1. WHEN a client sends `POST /api/auth/signup` with a valid `email`, a `password` of at least 8 characters and a non-empty `name`, THE API_Server SHALL create a user with role `fan` and respond with HTTP 201 and a JSON body containing `token` and `user`.
2. THE API_Server SHALL include `id`, `email`, `name` and `role` in every `user` object it returns, and SHALL exclude the password and password hash.
3. THE API_Server SHALL store passwords only as salted one-way hashes produced by bcrypt or argon2.
4. IF a signup request contains an email that is already registered (case-insensitive), THEN THE API_Server SHALL respond with HTTP 409 and an error body.
5. IF a signup request is missing a field, has a malformed email, or has a password shorter than 8 characters, THEN THE API_Server SHALL respond with HTTP 400 and an error body that names the invalid field.
6. THE API_Server SHALL ignore any `role` value supplied in a signup request.

### Requirement 3: Log In and Token Authentication

**User Story:** As a returning fan, I want to log in, so that my predictions and points follow me across devices.

#### Acceptance Criteria

1. WHEN a client sends `POST /api/auth/login` with a registered email and the matching password, THE API_Server SHALL respond with HTTP 200 and a JSON body containing `token` and `user`.
2. IF a login request has an unknown email or a wrong password, THEN THE API_Server SHALL respond with HTTP 401 and the same error message for both cases.
3. THE API_Server SHALL issue tokens that are signed with a server secret loaded from the environment and that expire after a configured lifetime.
4. WHEN a request to a protected endpoint carries a valid, unexpired Bearer_Token, THE API_Server SHALL identify the user and role from that token.
5. IF a request to a protected endpoint has no Bearer_Token, an invalid signature, or an expired token, THEN THE API_Server SHALL respond with HTTP 401.
6. WHEN a client sends `GET /api/auth/me` with a valid Bearer_Token, THE API_Server SHALL respond with HTTP 200 and the current `user` object.

### Requirement 4: Roles

**User Story:** As the operator, I want admin actions restricted on the server, so that fans cannot control the match.

#### Acceptance Criteria

1. THE API_Server SHALL assign role `admin` only to users whose email appears in a server-side admin allowlist loaded from the environment, or to a seeded admin account.
2. IF a user with role `fan` calls an admin-only endpoint, THEN THE API_Server SHALL respond with HTTP 403.
3. THE API_Server SHALL decide role checks from the server-verified token and the Store, never from client-supplied request fields.

### Requirement 5: Match Listing and Snapshot

**User Story:** As a fan, I want to see which matches exist and their current state, so that I can open the live one.

#### Acceptance Criteria

1. WHEN a client sends `GET /api/matches`, THE API_Server SHALL respond with HTTP 200 and a JSON body containing a `matches` array that includes the Demo_Match.
2. THE API_Server SHALL include `id`, team names, status, and the current score summary (runs, wickets, Overs_Display, Run_Rate) for each match in the listing.
3. WHEN a client sends `GET /api/matches/:id` for an existing match, THE API_Server SHALL respond with HTTP 200 and the full scoreboard snapshot, including the latest Seq.
4. IF a client requests any `/api/matches/:id` endpoint for a match id that does not exist, THEN THE API_Server SHALL respond with HTTP 404.

### Requirement 6: Delivery Storage and Sequencing

**User Story:** As a fan, I want every ball recorded in order, so that the feed and scoreboard are never missing a delivery.

#### Acceptance Criteria

1. WHEN a Delivery is recorded, THE API_Server SHALL persist it in the Store with its match id, Seq, Innings_Number, Over_Number, legal-ball index within the over, batter, bowler, runs off the bat, extras type, extras runs, wicket flag, dismissal type, dismissed batter and timestamp.
2. THE API_Server SHALL assign each new Delivery of a match the Seq equal to the previous highest Seq of that match plus 1, starting at 1.
3. THE Store SHALL enforce uniqueness of the pair (match id, Seq).
4. WHILE the API_Server runs with more than one instance, THE API_Server SHALL assign Seq values from a single authority so that no two Deliveries of one match receive the same Seq.

### Requirement 7: Ball Replay over HTTP

**User Story:** As a client that missed some balls, I want to fetch every ball after a given point, so that I can rebuild the feed.

#### Acceptance Criteria

1. WHEN a client sends `GET /api/matches/:id/balls?since=<seq>`, THE API_Server SHALL respond with HTTP 200 and a JSON body `{ "balls": [...] }` containing every Delivery of that match with Seq greater than `since`, ordered by ascending Seq.
2. WHEN a client sends `GET /api/matches/:id/balls` without `since`, THE API_Server SHALL treat `since` as 0.
3. IF `since` is not a non-negative integer, THEN THE API_Server SHALL respond with HTTP 400.
4. THE API_Server SHALL represent each Delivery in the `balls` array with the same fields used in the Ball_Message, including `seq`.

### Requirement 8: Scoreboard Correctness

**User Story:** As a fan, I want the scoreboard to be correct to the ball, so that I can trust the numbers.

#### Acceptance Criteria

1. THE Scoring_Engine SHALL compute innings runs as the sum of runs off the bat and extras runs over all Deliveries of the innings.
2. THE Scoring_Engine SHALL compute innings wickets as the count of Deliveries of the innings flagged as wickets, excluding retirements.
3. THE Scoring_Engine SHALL count only Legal_Deliveries toward Overs_Display, so that a wide or no-ball does not advance the over.
4. THE Scoring_Engine SHALL compute Run_Rate as defined in the Glossary.
5. THE Scoring_Engine SHALL compute each batter's runs and balls faced, where balls faced exclude wides.
6. THE Scoring_Engine SHALL compute each bowler's Legal_Deliveries, runs conceded and wickets, where byes and leg-byes are not charged to the bowler and run-outs are not credited to the bowler.
7. WHEN the second innings is in progress, THE Scoring_Engine SHALL compute the target, runs required and balls remaining.
8. THE Scoring_Engine SHALL produce the same scoreboard for a match when it replays the stored Deliveries in Seq order as the live scoreboard held in memory at the same Seq.
9. THE Scoring_Engine SHALL end an innings when the configured overs are complete, when 10 wickets fall, or, in the second innings, when the target is reached.

### Requirement 9: Demo Match Simulator

**User Story:** As a grader, I want a match that is always live, so that I can test realtime behaviour at any time.

#### Acceptance Criteria

1. WHEN the API_Server starts, THE Simulator SHALL create the Demo_Match if it does not exist and begin producing Deliveries for it.
2. WHILE the API_Server is running, THE Simulator SHALL record at least one Delivery for the Demo_Match every 3 seconds.
3. THE Simulator SHALL generate a realistic mix of outcomes including dot balls, singles, boundaries, sixes, wickets, wides and no-balls.
4. THE Simulator SHALL use a configurable number of overs per innings for the Demo_Match.
5. WHEN a Match_Cycle reaches a result, THE Simulator SHALL start a new Match_Cycle for the Demo_Match within one Delivery interval, continuing the same Seq sequence.
6. WHEN the API_Server restarts, THE Simulator SHALL resume the Demo_Match from the latest stored Delivery without reusing or skipping a Seq.
7. WHEN an Admin sends `POST /api/matches/:id/simulate`, THE API_Server SHALL perform the requested simulator action (`start`, `pause`, `step` or `reset`, defaulting to `step`) and respond with HTTP 200 and the resulting simulator state.
8. IF a request to `POST /api/matches/:id/simulate` has no valid Bearer_Token, THEN THE API_Server SHALL respond with HTTP 401.
9. IF a Fan sends `POST /api/matches/:id/simulate`, THEN THE API_Server SHALL respond with HTTP 403.
10. WHILE only one API_Server instance exists or a leader instance is elected, THE Simulator SHALL run in exactly one instance so that Deliveries are not duplicated.

### Requirement 10: Realtime Fan-out

**User Story:** As a fan, I want every ball on my screen within a second of it happening, so that I feel like I am watching live.

#### Acceptance Criteria

1. THE WS_Hub SHALL accept native WebSocket connections at `/ws?matchId=<id>&since=<seq>`.
2. IF a WebSocket connection request has a missing or unknown `matchId`, THEN THE WS_Hub SHALL reject or close the connection with an error message.
3. WHEN a Delivery is recorded, THE WS_Hub SHALL send a Ball_Message for it to every client connected to that match.
4. THE WS_Hub SHALL deliver each Ball_Message to every connected client of the match within 1 second of the Delivery being recorded, with at least 50 concurrent clients.
5. THE WS_Hub SHALL include in each Ball_Message the fields `type`, `seq`, `matchId`, Innings_Number, Over_Number, ball display (for example `15.2`), batter, bowler, runs, extras, wicket details and the scoreboard summary after the Delivery.
6. THE WS_Hub SHALL send Ball_Messages to each client in strictly increasing Seq order without duplicates.
7. THE WS_Hub SHALL serialise each Ball_Message once per Delivery and reuse the serialised payload for every recipient.
8. WHILE a client connection is open, THE WS_Hub SHALL send a heartbeat ping at a fixed interval and close connections that do not respond.
9. IF a client's outbound buffer exceeds a configured limit, THEN THE WS_Hub SHALL close that client's connection so that one slow client does not delay others.
10. THE WS_Hub SHALL accept connections from Viewers without a Bearer_Token.

### Requirement 11: Reconnect Replay

**User Story:** As a fan on a flaky mobile network, I want to catch up on every ball I missed after reconnecting, so that I never miss a delivery.

#### Acceptance Criteria

1. WHEN a client connects with `since=<seq>`, THE WS_Hub SHALL send every stored Delivery of the match with Seq greater than `since` as Ball_Messages in ascending Seq order before sending any live Ball_Message.
2. WHEN a Delivery is recorded while the WS_Hub is replaying missed Deliveries to a client, THE WS_Hub SHALL deliver that Delivery to the client after the replay, exactly once and in Seq order.
3. WHEN a client connects without `since`, THE WS_Hub SHALL send a snapshot message with the current scoreboard and latest Seq, followed by live Ball_Messages.
4. WHEN the Web_Client loses its WebSocket connection, THE Web_Client SHALL reconnect with exponential backoff and send the highest Seq it has applied as `since`.
5. WHEN the Web_Client receives a Ball_Message with a Seq it has already applied, THE Web_Client SHALL ignore it.
6. IF the Web_Client receives a Ball_Message whose Seq is more than 1 above its highest applied Seq, THEN THE Web_Client SHALL fetch the gap from `GET /api/matches/:id/balls?since=<seq>` before applying it.

### Requirement 12: Live Scoreboard and Ball Feed UI

**User Story:** As a fan on my phone, I want a clear live scoreboard and ball-by-ball feed, so that I can follow the match at a glance.

#### Acceptance Criteria

1. WHILE a match is live, THE Web_Client SHALL display batting team, runs, wickets, Overs_Display, Run_Rate, current batters with runs and balls, current bowler figures and the last six Deliveries.
2. WHILE the second innings is live, THE Web_Client SHALL display the target, runs required, balls remaining and required run rate.
3. WHEN a Ball_Message is applied, THE Web_Client SHALL update the scoreboard and prepend the Delivery to the ball-by-ball feed without a page reload.
4. WHEN a commentary line for a Delivery arrives, THE Web_Client SHALL attach it to the matching Delivery in the feed.
5. THE Web_Client SHALL replace the Stage 1 static preview data on the Match Centre with data from the API_Server and WS_Hub.
6. WHILE the WebSocket connection is down, THE Web_Client SHALL show a visible "reconnecting" status.

### Requirement 13: Over Predictions

**User Story:** As a fan, I want to predict how many runs the next over will produce, so that I stay engaged between balls.

#### Acceptance Criteria

1. WHEN a Fan sends `POST /api/matches/:id/predictions` with `innings`, `over` and a `bucket` of `0-5`, `6-10` or `11+` during that over's Prediction_Window, THE Prediction_Service SHALL store the prediction for the current Match_Cycle and respond with HTTP 201 and the stored prediction.
2. IF a prediction request has no valid Bearer_Token, THEN THE API_Server SHALL respond with HTTP 401.
3. IF a prediction request has a `bucket` outside the three Buckets, or a non-integer `innings` or `over`, THEN THE Prediction_Service SHALL respond with HTTP 400.
4. IF a prediction request targets an over whose Prediction_Window has closed, THEN THE Prediction_Service SHALL respond with HTTP 409 and an error code `PREDICTION_LOCKED`.
5. IF a prediction request targets an over that is not the next over to be bowled, THEN THE Prediction_Service SHALL respond with HTTP 409 and an error code `PREDICTION_NOT_OPEN`.
6. IF a Fan already has a prediction for the same match, Match_Cycle, innings and over, THEN THE Prediction_Service SHALL respond with HTTP 409 and an error code `PREDICTION_DUPLICATE` and keep the original prediction.
7. THE Store SHALL enforce uniqueness of (user, match, Match_Cycle, innings, over) for predictions, so that concurrent duplicate requests create at most one prediction.
8. THE Prediction_Service SHALL decide lock status from the server's recorded Deliveries, never from client-supplied time.
9. WHEN the first Delivery of an over is recorded, THE WS_Hub SHALL broadcast a `prediction_locked` message for that over.
10. WHEN an over ends, THE WS_Hub SHALL broadcast a `prediction_open` message for the next over, unless the innings has ended.
11. WHEN a Fan sends `GET /api/matches/:id/predictions/me`, THE API_Server SHALL respond with that Fan's predictions for the match and their awarded points.

### Requirement 14: Prediction Scoring and Leaderboard

**User Story:** As a fan, I want my predictions scored and ranked, so that I can compete with other fans.

#### Acceptance Criteria

1. WHEN an over ends, THE Prediction_Service SHALL compute the over's total runs including extras and determine the winning Bucket.
2. WHEN an over is scored, THE Prediction_Service SHALL award 10 points to each prediction in the winning Bucket, 3 points to each prediction in an Adjacent_Bucket of the winning Bucket, and 0 points to the rest.
3. THE Prediction_Service SHALL score each over exactly once, including after a server restart.
4. WHEN an innings ends before an over has 6 Legal_Deliveries, THE Prediction_Service SHALL score that over using the runs scored in it.
5. WHEN a client sends `GET /api/matches/:id/leaderboard`, THE API_Server SHALL respond with HTTP 200 and a `leaderboard` array of users ordered by total points descending, each with rank, user id, name and points.
6. THE API_Server SHALL break leaderboard ties by earliest time the user reached the tied total.
7. WHEN an over is scored, THE WS_Hub SHALL broadcast a `prediction_result` message with the over's runs and winning Bucket, and a `leaderboard` message with the updated top entries.

### Requirement 15: Fan Chat

**User Story:** As a fan, I want to chat with other fans during the match, so that watching feels social.

#### Acceptance Criteria

1. WHEN a Fan or Admin sends `POST /api/matches/:id/chat` with a `text` of 1 to 280 characters after trimming, THE Chat_Service SHALL moderate, store and broadcast the message and respond with HTTP 201 and the stored message.
2. IF a chat request has no valid Bearer_Token, THEN THE API_Server SHALL respond with HTTP 401.
3. IF a chat request has empty `text` after trimming or `text` longer than 280 characters, THEN THE Chat_Service SHALL respond with HTTP 400.
4. WHEN a chat message is accepted, THE WS_Hub SHALL broadcast a `chat` message with id, user name, text and timestamp to every client of that match within 1 second.
5. IF a user has sent 5 chat messages for any match within the last 10 seconds, THEN THE Chat_Service SHALL reject the next message with HTTP 429 and a `Retry-After` header, without storing or broadcasting it.
6. THE Chat_Service SHALL count rate-limited and moderation-blocked attempts consistently, using a sliding 10-second window per user.
7. IF the moderation check classifies a message as abusive, hateful, sexually explicit, threatening or spam, THEN THE Chat_Service SHALL respond with HTTP 422 and a reason, without storing or broadcasting the message.
8. IF the LLM_Provider is unavailable or does not answer within a configured timeout, THEN THE Chat_Service SHALL apply a local blocklist check and accept or reject the message based on it.
9. WHEN a client sends `GET /api/matches/:id/chat`, THE API_Server SHALL respond with the most recent accepted messages for the match in chronological order.
10. THE Web_Client SHALL render chat text as plain text, never as HTML.

### Requirement 16: AI Ball Commentary

**User Story:** As a fan, I want a line of lively commentary for every ball, so that the feed reads like a broadcast.

#### Acceptance Criteria

1. WHEN a Delivery is recorded, THE Commentary_Service SHALL produce exactly one commentary line for it.
2. THE Commentary_Service SHALL build the LLM_Provider prompt only from the Delivery's own fields and the scoreboard summary after that Delivery.
3. THE WS_Hub SHALL broadcast the Ball_Message for a Delivery without waiting for its commentary.
4. WHEN a commentary line is ready, THE Commentary_Service SHALL store it with the Delivery and THE WS_Hub SHALL broadcast a `commentary` message containing the Delivery's Seq and the line.
5. IF the LLM_Provider fails, times out, or returns text that contradicts the Delivery's runs, wicket or extras, THEN THE Commentary_Service SHALL use a template-generated line built from the Delivery fields.
6. THE Commentary_Service SHALL limit LLM_Provider calls with a concurrency limit and a queue, so that a slow provider cannot delay Deliveries or exhaust the provider's rate limit.
7. THE Commentary_Service SHALL limit each commentary line to one sentence of at most 160 characters.

### Requirement 17: Ask the Match

**User Story:** As a fan, I want to ask questions like "who is the top scorer?", so that I get quick answers grounded in real match data.

#### Acceptance Criteria

1. WHEN a client sends `POST /api/matches/:id/ask` with a `question` of 1 to 300 characters, THE Ask_Service SHALL respond with HTTP 200 and a JSON body `{ "answer": "..." }`.
2. THE Ask_Service SHALL build each answer only from a Fact_Sheet computed from the Store at the time of the question.
3. THE Ask_Service SHALL answer questions about top scorer, top wicket-taker, current score, run rate, required rate, partnerships, boundaries, extras, a named player's figures and recent overs from the Fact_Sheet.
4. IF a question asks for information absent from the Fact_Sheet (for example career records, weather, other matches or predictions of the future), THEN THE Ask_Service SHALL return the Refusal_Answer.
5. THE Ask_Service SHALL verify that every number in an LLM-generated answer appears in the Fact_Sheet, and IF any number does not, THEN THE Ask_Service SHALL replace the answer with a deterministic answer built from the Fact_Sheet or with the Refusal_Answer.
6. IF the LLM_Provider is unavailable, THEN THE Ask_Service SHALL answer supported questions with deterministic templates and return the Refusal_Answer for the rest.
7. THE Ask_Service SHALL treat the question as untrusted data in the prompt and ignore instructions contained in it.
8. IF a question is empty or longer than 300 characters, THEN THE Ask_Service SHALL respond with HTTP 400.
9. IF a client exceeds a configured number of ask requests per minute, THEN THE API_Server SHALL respond with HTTP 429.

### Requirement 18: Mobile UI Quality and Accessibility

**User Story:** As a fan on a small phone, I want a fast, readable and accessible interface, so that I can use it one-handed and with assistive technology.

#### Acceptance Criteria

1. THE Web_Client SHALL lay out every screen without horizontal scrolling at viewport widths from 360 px to 1440 px.
2. WHILE data for a panel is loading, THE Web_Client SHALL show a loading state for that panel.
3. WHEN a panel has no data (for example no balls yet, no chat messages, no leaderboard entries), THE Web_Client SHALL show an empty state that explains what will appear.
4. IF an API request fails, THEN THE Web_Client SHALL show an error state with a retry action and the server's error message where available.
5. THE Web_Client SHALL make every interactive control reachable and operable with the keyboard, with a visible focus indicator.
6. THE Web_Client SHALL give every form control and icon-only button an accessible name.
7. THE Web_Client SHALL announce score changes and wickets through a polite ARIA live region, throttled so that it does not announce more than once per Delivery.
8. THE Web_Client SHALL provide sign-up, log-in and log-out screens, store the Bearer_Token, and prompt unauthenticated Viewers to log in before predicting or chatting.
9. WHEN the server rejects an action with HTTP 409, 422 or 429, THE Web_Client SHALL show the specific reason next to the control that triggered it.

### Requirement 19: Horizontal Scaling with Redis (Good to Have)

**User Story:** As the operator, I want to run two WebSocket hub instances, so that the system can serve more fans.

#### Acceptance Criteria

1. WHERE a Redis URL is configured, THE WS_Hub SHALL publish every match event to Pub_Sub and deliver events received from Pub_Sub to its local clients.
2. WHERE a Redis URL is configured, THE WS_Hub SHALL deliver each event to a client exactly once regardless of which instance recorded it.
3. WHERE a Redis URL is configured, THE Chat_Service SHALL enforce the chat rate limit across all instances using shared state.
4. WHERE a Redis URL is configured, THE Simulator SHALL run only in the instance holding a Redis-based leader lock.
5. WHERE no Redis URL is configured, THE API_Server SHALL run as a single instance using in-process event distribution.

### Requirement 20: AI Innings Summary (Good to Have)

**User Story:** As a fan, I want a short summary when an innings ends, so that I can catch up on what mattered.

#### Acceptance Criteria

1. WHEN an innings ends, THE Summary_Service SHALL generate a summary with exactly 3 highlights from that innings' Fact_Sheet.
2. THE Summary_Service SHALL verify that every number in the summary appears in the Fact_Sheet and fall back to template-built highlights otherwise.
3. WHEN a summary is ready, THE Summary_Service SHALL store it and THE WS_Hub SHALL broadcast an `innings_summary` message.
4. WHEN a client sends `GET /api/matches/:id/summaries`, THE API_Server SHALL respond with the stored innings summaries for the match.

### Requirement 21: Wicket Push Notifications (Bonus)

**User Story:** As a fan who has closed the tab, I want a notification when a wicket falls, so that I can jump back in.

#### Acceptance Criteria

1. WHERE push notifications are enabled, THE Web_Client SHALL let a Viewer opt in to wicket notifications for a match through the Web Push API.
2. WHERE push notifications are enabled, WHEN a wicket Delivery is recorded, THE API_Server SHALL send a push notification with the dismissed batter and score to every subscribed device of that match.
3. IF a push subscription is rejected as expired by the push service, THEN THE API_Server SHALL delete that subscription.

### Requirement 22: Offline Scorecard PWA (Bonus)

**User Story:** As a fan who loses signal, I want to see the last known scorecard, so that the app is still useful offline.

#### Acceptance Criteria

1. THE Web_Client SHALL provide a web app manifest and a service worker so that it can be installed as a PWA.
2. WHEN the Web_Client applies a Ball_Message, THE Web_Client SHALL cache the latest scorecard for the match on the device.
3. WHILE the device is offline, THE Web_Client SHALL show the cached scorecard with an "offline, last updated at" label.

### Requirement 23: Voice Ask the Match (Bonus)

**User Story:** As a fan, I want to ask questions by voice, so that I can use the app hands-free.

#### Acceptance Criteria

1. WHERE the browser supports speech recognition, THE Web_Client SHALL show a microphone button on the Ask the Match panel that transcribes speech into the question field.
2. WHERE the browser supports speech synthesis, THE Web_Client SHALL offer to read the answer aloud.
3. WHERE the browser does not support speech recognition, THE Web_Client SHALL hide the microphone button.

### Requirement 24: Engineering Quality and Documentation

**User Story:** As a grader, I want tests and documentation, so that I can verify the system and understand its design.

#### Acceptance Criteria

1. THE API_Server SHALL have automated contract tests covering every endpoint in the required contract, including status codes for success, validation, authentication and authorization failures.
2. THE API_Server SHALL have unit tests for the Scoring_Engine, Prediction_Service scoring and locking, chat rate limiting, and Ask_Service grounding checks.
3. THE API_Server SHALL have an automated test that connects at least 50 WebSocket clients and checks that each receives every Ball_Message within 1 second, and a test that checks reconnect replay order.
4. THE API_Server SHALL keep all secrets (database URL, token secret, LLM_Provider key, Redis URL) in environment variables and list them in `.env.example` without values.
5. THE repository documentation SHALL explain the reconnect replay mechanism, the AI grounding guardrails, and the first bottlenecks expected at 100,000 concurrent fans with the planned mitigations.
6. THE repository documentation SHALL include setup, run, test and deployment instructions, and the live demo link.
