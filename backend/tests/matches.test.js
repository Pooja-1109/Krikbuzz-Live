import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createRng } from "../src/domain/deliveryGenerator.js";
import { createMemoryRepos } from "../src/repositories/index.js";
import { createSimulator } from "../src/services/simulator.js";

const TEST_SECRET = "match-test-jwt-secret-1234567890";

async function setupMatchApp({
  oversLimit = 1,
  intervalMs = 100,
  autoRestart = true,
  seed = 7,
} = {}) {
  const repos = createMemoryRepos();
  const events = [];
  const bus = { publish: (_matchId, event) => events.push(event) };
  const simulator = createSimulator({
    repos,
    bus,
    matchId: "demo",
    oversLimit,
    intervalMs,
    autoRestart,
    rng: createRng(seed),
  });
  await simulator.boot();

  const app = createApp({
    repos,
    bus,
    simulator,
    authConfig: {
      jwtSecret: TEST_SECRET,
      adminEmails: ["admin@example.com"],
      bcryptRounds: 4,
    },
  });

  const fanRes = await request(app).post("/api/auth/signup").send({
    name: "Fan",
    email: "fan@example.com",
    password: "Password123!",
  });
  const adminRes = await request(app).post("/api/auth/signup").send({
    name: "Admin",
    email: "admin@example.com",
    password: "Password123!",
  });

  return {
    app,
    repos,
    simulator,
    events,
    fanToken: fanRes.body.token,
    adminToken: adminRes.body.token,
  };
}

describe("Match APIs and Demo Simulator", () => {
  it("GET /api/matches lists demo match and GET /api/matches/:id returns snapshot or 404", async () => {
    const { app } = await setupMatchApp();

    const listRes = await request(app).get("/api/matches");
    expect(listRes.status).toBe(200);
    expect(listRes.body.matches).toHaveLength(1);
    expect(listRes.body.matches[0]).toMatchObject({
      id: "demo",
      teamA: "India",
      teamB: "Australia",
      status: "live",
      score: {
        runs: 0,
        wickets: 0,
        overs: "0.0",
        runRate: "0.00",
      },
    });

    const detailRes = await request(app).get("/api/matches/demo");
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.lastSeq).toBe(0);
    expect(detailRes.body.scoreboard.matchId).toBe("demo");

    const missingRes = await request(app).get("/api/matches/unknown-id");
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error.code).toBe("MATCH_NOT_FOUND");
  });

  it("GET /api/matches/:id/balls supports since filtering and rejects invalid since with 400", async () => {
    const { app, adminToken } = await setupMatchApp();

    await request(app)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ action: "step" });
    await request(app)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ action: "step" });

    const allRes = await request(app).get("/api/matches/demo/balls");
    expect(allRes.status).toBe(200);
    expect(allRes.body.balls.map((b) => b.seq)).toEqual([1, 2]);

    const sinceRes = await request(app).get("/api/matches/demo/balls?since=1");
    expect(sinceRes.status).toBe(200);
    expect(sinceRes.body.balls.map((b) => b.seq)).toEqual([2]);

    const badNeg = await request(app).get("/api/matches/demo/balls?since=-1");
    expect(badNeg.status).toBe(400);
    const badText = await request(app).get("/api/matches/demo/balls?since=abc");
    expect(badText.status).toBe(400);
    const missingMatch = await request(app).get("/api/matches/nope/balls");
    expect(missingMatch.status).toBe(404);
  });

  it("POST /api/matches/:id/simulate enforces 401/403 and supports start, pause, step, reset", async () => {
    const { app, fanToken, adminToken, simulator } = await setupMatchApp();

    const noAuth = await request(app).post("/api/matches/demo/simulate");
    expect(noAuth.status).toBe(401);

    const asFan = await request(app)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ action: "step" });
    expect(asFan.status).toBe(403);

    const stepRes = await request(app)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});
    expect(stepRes.status).toBe(200);
    expect(stepRes.body.simulator.lastSeq).toBe(1);
    expect(stepRes.body.ball.seq).toBe(1);

    const badAction = await request(app)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ action: "explode" });
    expect(badAction.status).toBe(400);

    const startRes = await request(app)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ action: "start" });
    expect(startRes.status).toBe(200);
    expect(startRes.body.simulator.running).toBe(true);

    const pauseRes = await request(app)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ action: "pause" });
    expect(pauseRes.status).toBe(200);
    expect(pauseRes.body.simulator.running).toBe(false);

    const resetRes = await request(app)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ action: "reset" });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.simulator.cycle).toBe(2);
    expect(resetRes.body.simulator.lastSeq).toBe(1);

    simulator.stop();
  });

  it("advances deliveries automatically on interval and emits lifecycle events", async () => {
    const { simulator, events } = await setupMatchApp({ intervalMs: 100 });
    await simulator.start();

    await new Promise((resolve) => setTimeout(resolve, 360));
    simulator.stop();

    const status = simulator.getStatus();
    expect(status.lastSeq).toBeGreaterThanOrEqual(2);
    expect(events.filter((e) => e.type === "ball").length).toBe(status.lastSeq);
  });

  it("stops automatically after match completion when autoRestart is false", async () => {
    const { simulator, events } = await setupMatchApp({
      oversLimit: 1,
      autoRestart: false,
      seed: 123,
    });

    await simulator.start();
    let safety = 0;
    while (simulator.getSnapshot().status !== "completed" && safety < 50) {
      safety += 1;
      await simulator.step();
    }

    expect(simulator.getSnapshot().status).toBe("completed");
    expect(simulator.getStatus().running).toBe(false);
    expect(events.some((e) => e.type === "innings_end" && e.innings === 1)).toBe(true);
    expect(events.some((e) => e.type === "match_end")).toBe(true);
    const seqAtEnd = simulator.getStatus().lastSeq;
    const skipped = await simulator.step();
    expect(skipped.skipped).toBe(true);
    expect(simulator.getStatus().lastSeq).toBe(seqAtEnd);
  });

  it("rolls over to a new cycle continuing Seq when autoRestart is true", async () => {
    const { simulator } = await setupMatchApp({
      oversLimit: 1,
      autoRestart: true,
      seed: 99,
    });

    let safety = 0;
    while (simulator.getStatus().cycle < 2 && safety < 50) {
      safety += 1;
      await simulator.step();
    }

    expect(simulator.getStatus().cycle).toBe(2);
    expect(simulator.getSnapshot().innings).toBe(1);
    expect(simulator.getStatus().lastSeq).toBeGreaterThan(2);
  });

  it("resumes cleanly from stored deliveries after restart without duplicating Seq", async () => {
    const repos = createMemoryRepos();
    const sim1 = createSimulator({
      repos,
      matchId: "demo",
      oversLimit: 2,
      rng: createRng(55),
    });
    await sim1.boot();
    await sim1.step();
    await sim1.step();
    await sim1.step();
    const beforeSnapshot = sim1.getSnapshot();
    sim1.stop();

    const sim2 = createSimulator({
      repos,
      matchId: "demo",
      oversLimit: 2,
      rng: createRng(55),
    });
    await sim2.boot();
    expect(sim2.getSnapshot().runs).toBe(beforeSnapshot.runs);
    expect(sim2.getSnapshot().legalBalls).toBe(beforeSnapshot.legalBalls);
    expect(sim2.getStatus().lastSeq).toBe(3);

    const next = await sim2.step();
    expect(next.ball.seq).toBe(4);
  });
});
