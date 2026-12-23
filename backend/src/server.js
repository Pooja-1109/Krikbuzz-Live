import crypto from "node:crypto";
import http from "node:http";
import bcrypt from "bcrypt";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { disconnectPrisma, getPrismaClient } from "./db/prisma.js";
import { createMemoryRepos, createPrismaRepos } from "./repositories/index.js";
import { createSimulator } from "./services/simulator.js";
import { initializeSocket } from "./socket/index.js";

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

if (!env.DATABASE_URL) {
  await seedAdminIfConfigured(repos);
}

const simulator = createSimulator({
  repos,
  matchId: "demo",
  teamA: "India",
  teamB: "Australia",
  oversLimit: env.DEMO_OVERS,
  intervalMs: env.SIM_INTERVAL_MS,
  autoRestart: true,
});

await simulator.boot();
await simulator.start();

const app = createApp({
  repos,
  simulator,
  authConfig: { jwtSecret },
});
const server = http.createServer(app);
const io = initializeSocket(server);

server.listen(env.PORT, () => {
  console.log(
    `Krikbuzz Live backend listening on http://localhost:${env.PORT} (${env.NODE_ENV})`
  );
  console.log(`Health endpoint: http://localhost:${env.PORT}/api/health`);
  console.log(
    `Demo match simulator running (matchId=demo, overs=${env.DEMO_OVERS}, interval=${env.SIM_INTERVAL_MS}ms)`
  );
  console.log(`Allowed CORS origins: ${env.allowedOrigins.join(", ")}`);
});

async function shutdown(signal) {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  simulator.stop();
  io.close();
  await disconnectPrisma();
  server.close(() => {
    console.log("HTTP server closed.");
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
