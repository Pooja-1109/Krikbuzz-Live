import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createRng } from "../src/domain/deliveryGenerator.js";
import { createEventBus } from "../src/events/bus.js";
import { createMemoryRepos } from "../src/repositories/index.js";
import { createPredictionService } from "../src/services/predictionService.js";
import { createSimulator } from "../src/services/simulator.js";

const TEST_SECRET = "prediction-test-jwt-secret-123456";

async function setupPredictionApp({ oversLimit = 2, seed = 42 } = {}) {
  const repos = createMemoryRepos();
  const bus = createEventBus();
  const events = [];
  bus.subscribe((_matchId, ev) => events.push(ev));

  const simulator = createSimulator({
    repos,
    bus,
    matchId: "demo",
    oversLimit,
    intervalMs: 2500,
    autoRestart: true,
    rng: createRng(seed),
  });
  await simulator.boot();

  const predictionService = createPredictionService({ repos, simulator, bus });
  const detach = predictionService.attachToBus();

  const app = createApp({
    repos,
    bus,
    simulator,
    predictionService,
    authConfig: { jwtSecret: TEST_SECRET, bcryptRounds: 4 },
  });

  const u1 = await request(app).post("/api/auth/signup").send({
    name: "Asha",
    email: "asha@example.com",
    password: "Password123!",
  });
  const u2 = await request(app).post("/api/auth/signup").send({
    name: "Rohan",
    email: "rohan@example.com",
    password: "Password123!",
  });

  return {
    app,
    repos,
    bus,
    simulator,
    predictionService,
    events,
    detach,
    u1Token: u1.body.token,
    u2Token: u2.body.token,
    u1User: u1.body.user,
    u2User: u2.body.user,
  };
}

describe("Predictions & Leaderboard API contract", () => {
  it("supports open check, valid submission, auth checks, validation, unknown match, and duplicates", async () => {
    const { app, u1Token, u2Token, detach } = await setupPredictionApp();
    try {
      const openRes = await request(app).get("/api/matches/demo/predictions/open");
      expect(openRes.status).toBe(200);
      expect(openRes.body).toMatchObject({
        cycle: 1,
        innings: 1,
        over: 0,
        open: true,
      });

      const unauth = await request(app)
        .post("/api/matches/demo/predictions")
        .send({ innings: 1, over: 0, bucket: "6-10" });
      expect(unauth.status).toBe(401);

      const unknownMatch = await request(app)
        .post("/api/matches/nope/predictions")
        .set("Authorization", `Bearer ${u1Token}`)
        .send({ innings: 1, over: 0, bucket: "6-10" });
      expect(unknownMatch.status).toBe(404);

      const badBucket = await request(app)
        .post("/api/matches/demo/predictions")
        .set("Authorization", `Bearer ${u1Token}`)
        .send({ innings: 1, over: 0, bucket: "100+" });
      expect(badBucket.status).toBe(400);

      const notOpen = await request(app)
        .post("/api/matches/demo/predictions")
        .set("Authorization", `Bearer ${u1Token}`)
        .send({ innings: 1, over: 1, bucket: "6-10" });
      expect(notOpen.status).toBe(409);
      expect(notOpen.body.error.code).toBe("PREDICTION_NOT_OPEN");

      const ok1 = await request(app)
        .post("/api/matches/demo/predictions")
        .set("Authorization", `Bearer ${u1Token}`)
        .send({ innings: 1, over: 0, bucket: "6-10", userId: "spoofed-id" });
      expect(ok1.status).toBe(201);
      expect(ok1.body.prediction.bucket).toBe("6-10");
      expect(ok1.body.prediction.userId).not.toBe("spoofed-id");

      const dup = await request(app)
        .post("/api/matches/demo/predictions")
        .set("Authorization", `Bearer ${u1Token}`)
        .send({ innings: 1, over: 0, bucket: "11+" });
      expect(dup.status).toBe(409);
      expect(dup.body.error.code).toBe("PREDICTION_DUPLICATE");

      // Another user only sees their own predictions
      const mine2 = await request(app)
        .get("/api/matches/demo/predictions/me")
        .set("Authorization", `Bearer ${u2Token}`);
      expect(mine2.status).toBe(200);
      expect(mine2.body.predictions).toHaveLength(0);
    } finally {
      detach();
    }
  });

  it("handles concurrent duplicate submissions so at most one row is stored", async () => {
    const { app, u1Token, detach } = await setupPredictionApp();
    try {
      const attempts = Array.from({ length: 15 }, () =>
        request(app)
          .post("/api/matches/demo/predictions")
          .set("Authorization", `Bearer ${u1Token}`)
          .send({ innings: 1, over: 0, bucket: "0-5" })
      );

      const results = await Promise.all(attempts);
      const createdCount = results.filter((r) => r.status === 201).length;
      const dupCount = results.filter(
        (r) => r.status === 409 && r.body.error.code === "PREDICTION_DUPLICATE"
      ).length;

      expect(createdCount).toBe(1);
      expect(dupCount).toBe(14);
    } finally {
      detach();
    }
  });

  it("locks window on first ball, scores on over_end, publishes WS events, and updates leaderboard", async () => {
    const { app, simulator, events, u1Token, u2Token, detach } =
      await setupPredictionApp({ oversLimit: 2, seed: 42 });

    try {
      // Empty leaderboard initially
      const emptyBoard = await request(app).get("/api/matches/demo/leaderboard");
      expect(emptyBoard.status).toBe(200);
      expect(emptyBoard.body.leaderboard).toEqual([]);

      await request(app)
        .post("/api/matches/demo/predictions")
        .set("Authorization", `Bearer ${u1Token}`)
        .send({ innings: 1, over: 0, bucket: "0-5" });
      await request(app)
        .post("/api/matches/demo/predictions")
        .set("Authorization", `Bearer ${u2Token}`)
        .send({ innings: 1, over: 0, bucket: "6-10" });

      // Bowl first ball -> window locks immediately
      await simulator.step();
      const lockedRes = await request(app)
        .post("/api/matches/demo/predictions")
        .set("Authorization", `Bearer ${u1Token}`)
        .send({ innings: 1, over: 0, bucket: "11+" });
      expect(lockedRes.status).toBe(409);
      expect(lockedRes.body.error.code).toBe("PREDICTION_LOCKED");

      expect(events.some((e) => e.type === "prediction_locked" && e.over === 0)).toBe(
        true
      );

      // Finish over 0
      let guard = 0;
      while (simulator.getSnapshot().legalBalls < 6 && guard < 20) {
        guard += 1;
        await simulator.step();
      }
      // Allow async bus subscriber scoring to settle
      await new Promise((r) => setTimeout(r, 30));

      expect(events.some((e) => e.type === "prediction_result" && e.over === 0)).toBe(
        true
      );
      expect(events.some((e) => e.type === "leaderboard")).toBe(true);
      expect(events.some((e) => e.type === "prediction_open" && e.over === 1)).toBe(
        true
      );

      const boardRes = await request(app).get("/api/matches/demo/leaderboard");
      expect(boardRes.status).toBe(200);
      expect(boardRes.body.leaderboard).toHaveLength(2);
      expect(boardRes.body.leaderboard[0].rank).toBe(1);
      expect(boardRes.body.leaderboard[0].points).toBeGreaterThanOrEqual(
        boardRes.body.leaderboard[1].points
      );

      const myRes = await request(app)
        .get("/api/matches/demo/predictions/me")
        .set("Authorization", `Bearer ${u1Token}`);
      expect(myRes.status).toBe(200);
      expect(myRes.body.predictions[0].scoredAt).not.toBeNull();
      expect(myRes.body.totalPoints).toBe(myRes.body.predictions[0].points);
    } finally {
      detach();
    }
  });
});
