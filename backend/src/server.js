import crypto from "node:crypto";
import http from "node:http";
import bcrypt from "bcrypt";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { disconnectPrisma, getPrismaClient } from "./db/prisma.js";
import { createEventBus } from "./events/bus.js";
import { createMemoryRepos, createPrismaRepos } from "./repositories/index.js";
import { createPredictionService } from "./services/predictionService.js";
import { createChatService } from "./services/chatService.js";
import { createCommentaryService } from "./services/commentaryService.js";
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
const bus = createEventBus();

if (!env.DATABASE_URL) {
  await seedAdminIfConfigured(repos);
}

const simulator = createSimulator({
  repos,
  bus,
  matchId: "demo",
  teamA: "India",
  teamB: "Australia",
  oversLimit: env.DEMO_OVERS,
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
const cricketService = createCricketDataService({
  provider: env.CRICKET_DATA_PROVIDER,
  apiKey: env.CRICKET_API_KEY,
  baseUrl: env.CRICKET_API_BASE_URL,
  cacheTtlMs: env.CRICKET_CACHE_TTL_MS,
  pollIntervalMs: env.CRICKET_POLL_INTERVAL_MS,
  bus,
});
const detachPredictions = predictionService.attachToBus();
const detachCommentary = commentaryService.attachToBus();

const app = createApp({
  repos,
  llm,
  bus,
  simulator,
  predictionService,
  chatService,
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

await simulator.boot();
await predictionService.sweepUnscoredOvers("demo");
await simulator.start();
cricketService.startPolling();

server.listen(env.PORT, () => {
  console.log(
    `Krikbuzz Live backend listening on http://localhost:${env.PORT} (${env.NODE_ENV})`
  );
  console.log(`Health endpoint: http://localhost:${env.PORT}/api/health`);
  console.log(`WebSocket endpoint: ws://localhost:${env.PORT}/ws?matchId=demo`);
  console.log(
    `Demo match simulator running (matchId=demo, overs=${env.DEMO_OVERS}, interval=${env.SIM_INTERVAL_MS}ms)`
  );
  console.log(`Allowed CORS origins: ${env.allowedOrigins.join(", ")}`);
});

async function shutdown(signal) {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  cricketService.stopPolling();
  simulator.stop();
  detachCommentary();
  detachPredictions();
  await wsHub.close();
  bus.close();
  await disconnectPrisma();
  server.close(() => {
    console.log("HTTP server closed.");
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
