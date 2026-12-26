import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { parseEnv } from "../src/config/env.js";
import { createMemoryRepos, createPrismaRepos } from "../src/repositories/index.js";
import { AppError, isUniqueConstraintError } from "../src/utils/appError.js";

describe("Backend foundation — HTTP & error contract", () => {
  it("GET /api/health returns 200 { status: 'ok' }", async () => {
    const app = createApp({ repos: createMemoryRepos() });
    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("returns standardized 404 error shape for unknown routes", async () => {
    const app = createApp({ repos: createMemoryRepos() });
    const res = await request(app).get("/api/does-not-exist");

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({
      error: {
        code: "NOT_FOUND",
        message: expect.stringContaining("/api/does-not-exist"),
      },
    });
  });

  it("returns standardized 400 VALIDATION_ERROR for malformed JSON", async () => {
    const app = createApp({ repos: createMemoryRepos() });
    const res = await request(app)
      .post("/api/health")
      .set("Content-Type", "application/json")
      .send("{bad-json");

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid JSON request body",
      },
    });
  });

  it("attaches injected { repos, llm, bus } dependencies onto app.locals", () => {
    const repos = createMemoryRepos();
    const llm = { complete: async () => ({ text: "stub" }) };
    const bus = { publish: () => {}, subscribe: () => {} };

    const app = createApp({ repos, llm, bus });

    expect(app.locals.repos).toBe(repos);
    expect(app.locals.llm).toBe(llm);
    expect(app.locals.bus).toBe(bus);
  });

  it("recognizes Prisma P2002 and in-memory UNIQUE_VIOLATION errors", () => {
    expect(isUniqueConstraintError({ code: "P2002" })).toBe(true);
    expect(isUniqueConstraintError(new AppError(409, "UNIQUE_VIOLATION", "dup"))).toBe(true);
    expect(isUniqueConstraintError(new Error("other"))).toBe(false);
  });
});

describe("Environment validation (Zod)", () => {
  it("applies safe defaults and parses comma-separated lists", () => {
    const result = parseEnv({
      CORS_ORIGIN: "http://localhost:5173, https://example.com ",
      ADMIN_EMAILS: " Admin@Example.com , op@example.com ",
    });

    expect(result.success).toBe(true);
    expect(result.data.PORT).toBe(5000);
    expect(result.data.JWT_TTL).toBe("12h");
    expect(result.data.LLM_PROVIDER).toBe("none");
    expect(result.data.DEMO_OVERS).toBe(5);
    expect(result.data.SIM_INTERVAL_MS).toBe(2500);
    expect(result.data.allowedOrigins).toEqual([
      "http://localhost:5173",
      "https://example.com",
      "http://localhost:5174",
      "http://127.0.0.1:5173",
      "http://127.0.0.1:5174",
    ]);
    expect(result.data.adminEmails).toEqual([
      "admin@example.com",
      "op@example.com",
    ]);
  });

  it("rejects SIM_INTERVAL_MS above 3000 ms", () => {
    const result = parseEnv({ SIM_INTERVAL_MS: "3500" });
    expect(result.success).toBe(false);
  });

  it("rejects unsupported LLM_PROVIDER values", () => {
    const result = parseEnv({ LLM_PROVIDER: "unknown-provider" });
    expect(result.success).toBe(false);
  });

  it("rejects JWT_SECRET shorter than 16 characters when supplied", () => {
    const result = parseEnv({ JWT_SECRET: "short" });
    expect(result.success).toBe(false);
  });
});

describe("Repository layer", () => {
  it("exposes matching keys for memory and Prisma repositories", () => {
    const mem = createMemoryRepos();
    const prismaMock = {};
    const db = createPrismaRepos(prismaMock);

    expect(Object.keys(db).sort()).toEqual(Object.keys(mem).sort());
    expect(Object.keys(mem).sort()).toEqual([
      "chat",
      "deliveries",
      "matches",
      "predictions",
      "pushSubscriptions",
      "summaries",
      "users",
    ]);
  });

  it("enforces unique email (case-insensitive) in memory userRepo", async () => {
    const repos = createMemoryRepos();
    const created = await repos.users.create({
      email: "Fan@Example.com",
      name: "Fan",
      passwordHash: "hash",
    });

    expect(created.email).toBe("fan@example.com");
    await expect(
      repos.users.create({
        email: "fan@example.com",
        name: "Duplicate",
        passwordHash: "hash2",
      })
    ).rejects.toMatchObject({ code: "UNIQUE_VIOLATION", statusCode: 409 });
  });

  it("enforces unique (matchId, seq) and updates match.lastSeq", async () => {
    const repos = createMemoryRepos();
    await repos.matches.create({
      id: "demo",
      teamA: "India",
      teamB: "Australia",
      oversLimit: 5,
    });

    const baseBall = {
      matchId: "demo",
      cycle: 1,
      innings: 1,
      over: 0,
      ballInOver: 1,
      batter: "S. Yadav",
      nonStriker: "H. Pandya",
      bowler: "P. Cummins",
      runsBat: 4,
    };

    await repos.deliveries.create({ ...baseBall, seq: 1 });
    await repos.deliveries.create({ ...baseBall, seq: 2, ballInOver: 2 });

    expect(await repos.deliveries.getMaxSeq("demo")).toBe(2);
    expect((await repos.matches.findById("demo")).lastSeq).toBe(2);
    expect((await repos.deliveries.listSince("demo", 1)).map((d) => d.seq)).toEqual([2]);

    await expect(
      repos.deliveries.create({ ...baseBall, seq: 2 })
    ).rejects.toMatchObject({ code: "UNIQUE_VIOLATION" });
  });

  it("enforces unique prediction key and scores each over once", async () => {
    const repos = createMemoryRepos();
    await repos.predictions.create({
      userId: "u1",
      matchId: "demo",
      cycle: 1,
      innings: 1,
      over: 0,
      bucket: "6-10",
    });

    await expect(
      repos.predictions.create({
        userId: "u1",
        matchId: "demo",
        cycle: 1,
        innings: 1,
        over: 0,
        bucket: "11+",
      })
    ).rejects.toMatchObject({ code: "UNIQUE_VIOLATION" });

    const firstScore = await repos.predictions.scoreOver("demo", 1, 1, 0, () => 10);
    const secondScore = await repos.predictions.scoreOver("demo", 1, 1, 0, () => 0);
    const saved = await repos.predictions.listByUserAndMatch("u1", "demo");

    expect(firstScore).toBe(1);
    expect(secondScore).toBe(0);
    expect(saved[0].points).toBe(10);
  });

  it("returns recent chat messages chronologically and enforces unique summaries", async () => {
    const repos = createMemoryRepos();
    await repos.chat.create({ matchId: "demo", userId: "u1", text: "first" });
    await repos.chat.create({ matchId: "demo", userId: "u2", text: "second" });
    await repos.chat.create({ matchId: "demo", userId: "u1", text: "third" });

    const recent = await repos.chat.listRecent("demo", 2);
    expect(recent.map((m) => m.text)).toEqual(["second", "third"]);

    await repos.summaries.create({
      matchId: "demo",
      cycle: 1,
      innings: 1,
      highlights: ["a", "b", "c"],
      source: "template",
    });
    await expect(
      repos.summaries.create({
        matchId: "demo",
        cycle: 1,
        innings: 1,
        highlights: ["x", "y", "z"],
        source: "template",
      })
    ).rejects.toMatchObject({ code: "UNIQUE_VIOLATION" });
  });
});
