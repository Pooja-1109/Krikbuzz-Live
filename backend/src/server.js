import crypto from "node:crypto";
import http from "node:http";
import bcrypt from "bcrypt";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { disconnectPrisma, getPrismaClient } from "./db/prisma.js";
import { createEventBus } from "./events/bus.js";
import { createRedisEventBus } from "./events/redisBus.js";
import { createMemoryRepos, createPrismaRepos } from "./repositories/index.js";
import { createPredictionService } from "./services/predictionService.js";
import { createPushService } from "./services/pushService.js";
import { createChatService } from "./services/chatService.js";
import { createCommentaryService } from "./services/commentaryService.js";
import { createSummaryService } from "./services/summaryService.js";
import { createCricketDataService } from "./services/cricketData/service.js";
import { createLlmProvider } from "./services/llm/provider.js";
import { createSimulator } from "./services/simulator.js";
import { createWsHub } from "./socket/hub.js";

function buildRepos() {
  if (env.DATABASE_URL) {
    console.log("Using PostgreSQL repositories via Prisma.");
    return createPrismaRepos(getPrismaClient());
  }

  if (env.NODE_ENV === "production") {
    console.error("DATABASE_URL is required in production.");
    process.exit(1);
  }

  console.warn(
    "[warn] DATABASE_URL not set — using in-memory repositories (data resets on restart; Postgres persistence pending)."
  );
  return createMemoryRepos();
}

function resolveJwtSecret() {
  if (env.JWT_SECRET) {
    return env.JWT_SECRET;
  }

  if (env.NODE_ENV === "production") {
    console.error("JWT_SECRET is required in production.");
    process.exit(1);
  }

  console.warn(
    "[warn] JWT_SECRET not set — generated an ephemeral development secret (tokens reset on restart)."
  );
  return crypto.randomBytes(32).toString("hex");
}

async function seedAdminIfConfigured(repos) {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) return;
  const email = env.ADMIN_EMAIL.trim().toLowerCase();
  const existing = await repos.users.findByEmail(email);
  if (existing) return;

  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 10);
  await repos.users.create({
    email,
    name: "Admin",
    passwordHash,
    role: "admin",
  });
  console.log(`[seed] Created admin account for ${email}`);
}

const repos = buildRepos();
const jwtSecret = resolveJwtSecret();

let bus;
if (env.REDIS_URL) {
  const redisBus = createRedisEventBus({ redisUrl: env.REDIS_URL });
  try {
    await redisBus.init();
    bus = redisBus;
    console.log("Using Redis pub/sub event bus for horizontal WebSocket scaling.");
  } catch (err) {
    console.warn(
      `[redis] failed to initialize (${err?.message || "unknown error"}) — falling back to single-instance event bus.`
    );
    await redisBus.close().catch(() => {});
    bus = createEventBus();
  }
} else {
  bus = createEventBus();
}

if (!env.DATABASE_URL) {
  await seedAdminIfConfigured(repos);
}

const simulator = createSimulator({
  repos,
  bus,
  matchId: "demo",
  teamA: "India",
  teamB: "Australia",
  oversLimit: 20,
  intervalMs: env.SIM_INTERVAL_MS,
  autoRestart: true,
});

const llm = createLlmProvider({
  provider: env.LLM_PROVIDER,
  apiKey: env.LLM_API_KEY,
  model: env.LLM_MODEL,
});
const predictionService = createPredictionService({ repos, simulator, bus });
const chatService = createChatService({ repos, llm, bus });
const commentaryService = createCommentaryService({
  repos,
  llm,
  bus,
  aiEnabled: env.SIM_AI_COMMENTARY,
});
const summaryService = createSummaryService({
  repos,
  llm,
  bus,
  aiEnabled: env.SIM_AI_COMMENTARY,
});
const pushService = createPushService({
  repos,
  bus,
  vapidPublicKey: env.VAPID_PUBLIC_KEY,
  vapidPrivateKey: env.VAPID_PRIVATE_KEY,
  vapidSubject: env.VAPID_SUBJECT,
});
const cricketService = createCricketDataService({
  provider: env.CRICKET_DATA_PROVIDER,
  apiKey: env.CRICKET_API_KEY,
  baseUrl: env.CRICKET_API_BASE_URL,
  cacheTtlMs: env.CRICKET_CACHE_TTL_MS,
  scheduleCacheTtlMs: Math.max(env.CRICKET_CACHE_TTL_MS * 3, 900_000),
  pollIntervalMs: env.CRICKET_POLL_INTERVAL_MS,
  upcomingWindowDays: env.CRICKET_UPCOMING_WINDOW_DAYS,
  bus,
});
const detachPredictions = predictionService.attachToBus();
const detachCommentary = commentaryService.attachToBus();
const detachSummaries = summaryService.attachToBus();
const detachPush = pushService.attachToBus();

const app = createApp({
  repos,
  llm,
  bus,
  simulator,
  predictionService,
  chatService,
  summaryService,
  pushService,
  cricketService,
  authConfig: { jwtSecret },
});
const server = http.createServer(app);
const wsHub = createWsHub({
  server,
  repos,
  bus,
  simulator,
  cricketService,
});

function sanitizeDbError(err) {
  return String(err?.message || err || "Unknown database error")
    .replace(/postgres(?:ql)?:\/\/\S+/gi, "[REDACTED_DB_URL]")
    .replace(/\s+/g, " ")
    .trim();
}

let shuttingDown = false;
let simRetryTimer = null;
let simBootAttempt = 0;
const SIM_RETRY_DELAYS_MS = [2000, 4000, 8000, 15000, 30000];

function clearSimRetryTimer() {
  if (simRetryTimer) {
    clearTimeout(simRetryTimer);
    simRetryTimer = null;
  }
}

async function bootSimulatorWithRetry() {
  if (shuttingDown) return;
  simBootAttempt += 1;
  try {
    await simulator.boot();
    await predictionService.sweepUnscoredOvers("demo");
    await simulator.start();
    simBootAttempt = 0;
    const status = simulator.getStatus();
    console.log(
      `Demo match simulator running (matchId=demo, overs=${status.oversLimit}, interval=${env.SIM_INTERVAL_MS}ms)`
    );
  } catch (err) {
    if (shuttingDown) return;
    const delayMs =
      SIM_RETRY_DELAYS_MS[
        Math.min(simBootAttempt - 1, SIM_RETRY_DELAYS_MS.length - 1)
      ];
    console.warn(
      `[db] Simulator boot attempt ${simBootAttempt} failed (${sanitizeDbError(err)}). Retrying in ${delayMs / 1000}s without switching persistence.`
    );
    clearSimRetryTimer();
    simRetryTimer = setTimeout(() => {
      simRetryTimer = null;
      void bootSimulatorWithRetry();
    }, delayMs);
    if (typeof simRetryTimer.unref === "function") {
      simRetryTimer.unref();
    }
  }
}

server.on("error", (err) => {
  if (err?.code === "EADDRINUSE") {
    console.error(
      `Port ${env.PORT} is already in use. Stop the existing backend process on port ${env.PORT} or set a different PORT in .env.`
    );
    process.exit(1);
  }
  console.error("HTTP server error:", sanitizeDbError(err));
  process.exit(1);
});

cricketService.startPolling();

server.listen(env.PORT, () => {
  console.log(
    `Krikbuzz Live backend listening on http://localhost:${env.PORT} (${env.NODE_ENV})`
  );
  console.log(`Health endpoint: http://localhost:${env.PORT}/api/health`);
  console.log(`WebSocket endpoint: ws://localhost:${env.PORT}/ws?matchId=demo`);
  console.log(`Allowed CORS origins: ${env.allowedOrigins.join(", ")}`);
  console.log(
    pushService.isConfigured()
      ? "Web Push notifications enabled (VAPID keys loaded)."
      : "Web Push notifications disabled — set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY to enable wicket alerts."
  );
  // Start simulator asynchronously so a transient DB outage never crashes the server
  if (env.SIMULATOR_ENABLED) {
    void bootSimulatorWithRetry();
  } else {
    console.log("Simulator disabled on this instance (SIMULATOR_ENABLED=false).");
  }
});

async function shutdown(signal) {
  shuttingDown = true;
  clearSimRetryTimer();
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  cricketService.stopPolling();
  simulator.stop();
  detachPush();
  detachSummaries();
  detachCommentary();
  detachPredictions();
  await wsHub.close();
  await bus.close();
  await disconnectPrisma();
  server.close(() => {
    console.log("HTTP server closed.");
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
