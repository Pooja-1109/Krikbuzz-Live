import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { createEventBus } from "../src/events/bus.js";
import { createMemoryRepos } from "../src/repositories/index.js";
import { createAskService } from "../src/services/askService.js";
import { createPushService } from "../src/services/pushService.js";
import { createSimulator } from "../src/services/simulator.js";

describe("Regression fixes — Live Demo resync, Ask Match grounding, Push VAPID guard", () => {
  it("resyncs simulator automatically on UNIQUE_VIOLATION instead of freezing forever", async () => {
    const repos = createMemoryRepos();
    const bus = createEventBus();
    const events = [];
    bus.subscribe((_matchId, evt) => events.push(evt));

    const sim = createSimulator({
      repos,
      bus,
      matchId: "demo",
      teamA: "India",
      teamB: "Australia",
      oversLimit: 20,
      intervalMs: 1000,
    });
    await sim.boot();
    await sim.step(); // seq 1
    expect(sim.getStatus().lastSeq).toBe(1);

    // Simulate another instance (or post-timeout commit) writing seq 2 directly to DB
    await repos.deliveries.create({
      matchId: "demo",
      seq: 2,
      cycle: 1,
      innings: 1,
      over: 0,
      ballInOver: 2,
      batter: "Rohit Sharma",
      nonStriker: "Yashasvi Jaiswal",
      bowler: "Mitchell Starc",
      runsBat: 4,
      extrasType: null,
      extrasRuns: 0,
      isWicket: false,
      dismissal: null,
      playerOut: null,
    });

    // Next tick tries seq 2 -> hits UNIQUE_VIOLATION -> must auto-resync to seq 2 and emit snapshot
    const resyncResult = await sim.step();
    expect(resyncResult.skipped).toBe(true);
    expect(resyncResult.reason).toBe("RESYNCED");
    expect(sim.getStatus().lastSeq).toBe(2);
    expect(events.some((e) => e.type === "snapshot" && e.lastSeq === 2)).toBe(true);

    // Subsequent tick must succeed with seq 3 (NOT stay stuck!)
    const nextResult = await sim.step();
    expect(nextResult.ball?.seq).toBe(3);
    expect(sim.getStatus().lastSeq).toBe(3);
  });

  it("serves authoritative DB scoreboard when DB is ahead of in-memory simulator", async () => {
    const repos = createMemoryRepos();
    const sim = createSimulator({
      repos,
      matchId: "demo",
      teamA: "India",
      teamB: "Australia",
      oversLimit: 20,
    });
    await sim.boot();
    await sim.step(); // seq 1

    // External writer advances DB to seq 2 with 6 runs
    await repos.deliveries.create({
      matchId: "demo",
      seq: 2,
      cycle: 1,
      innings: 1,
      over: 0,
      ballInOver: 2,
      batter: "Rohit Sharma",
      nonStriker: "Yashasvi Jaiswal",
      bowler: "Mitchell Starc",
      runsBat: 6,
      extrasType: null,
      extrasRuns: 0,
      isWicket: false,
      dismissal: null,
      playerOut: null,
    });

    const app = createApp({ repos, simulator: sim });
    const res = await request(app).get("/api/matches/demo");
    expect(res.status).toBe(200);
    expect(res.body.lastSeq).toBe(2);
    expect(res.body.scoreboard.lastSeq).toBe(2);
  });

  it("answers factual Ask Match questions deterministically from DB without calling LLM", async () => {
    const repos = createMemoryRepos();
    await repos.matches.upsert({
      id: "demo",
      teamA: "India",
      teamB: "Australia",
      oversLimit: 20,
      cycle: 1,
      status: "live",
      lastSeq: 0,
    });
    await repos.deliveries.create({
      matchId: "demo",
      seq: 1,
      cycle: 1,
      innings: 1,
      over: 0,
      ballInOver: 1,
      batter: "Rohit Sharma",
      nonStriker: "Yashasvi Jaiswal",
      bowler: "Pat Cummins",
      runsBat: 4,
      extrasType: null,
      extrasRuns: 0,
      isWicket: false,
    });
    await repos.deliveries.create({
      matchId: "demo",
      seq: 2,
      cycle: 1,
      innings: 1,
      over: 0,
      ballInOver: 2,
      batter: "Rohit Sharma",
      nonStriker: "Yashasvi Jaiswal",
      bowler: "Pat Cummins",
      runsBat: 0,
      extrasType: null,
      extrasRuns: 0,
      isWicket: true,
      dismissal: "caught",
      playerOut: "Rohit Sharma",
    });

    // Mock LLM that would hallucinate a wrong score if called
    const hallucinatingLlm = {
      name: "mock-bad-llm",
      complete: vi.fn(async () => ({
        text: JSON.stringify({ answerable: true, answer: "Score is 999/9." }),
      })),
    };

    const askService = createAskService({ repos, llm: hallucinatingLlm });

    const scoreRes = await askService.ask({
      matchId: "demo",
      payload: { question: "What is the current score?" },
    });
    expect(scoreRes.source).toBe("calculated");
    expect(scoreRes.answer).toContain("4/1");
    expect(scoreRes.answer).toContain("0.2 overs");
    expect(scoreRes.meta.lastSeq).toBe(2);
    expect(hallucinatingLlm.complete).not.toHaveBeenCalled();

    const wktRes = await askService.ask({
      matchId: "demo",
      payload: { question: "How many wickets have fallen?" },
    });
    expect(wktRes.answer).toContain("1 wicket has fallen");

    const oversRes = await askService.ask({
      matchId: "demo",
      payload: { question: "How many overs have been played?" },
    });
    expect(oversRes.answer).toContain("0.2 overs");

    const lastWktRes = await askService.ask({
      matchId: "demo",
      payload: { question: "Who took the last wicket?" },
    });
    expect(lastWktRes.answer).toContain("Rohit Sharma");
    expect(lastWktRes.answer).toContain("Pat Cummins");
    expect(hallucinatingLlm.complete).not.toHaveBeenCalled();
  });

  it("reports configured=false when VAPID keys are invalid", () => {
    const repos = createMemoryRepos();
    const badWp = {
      setVapidDetails: vi.fn(() => {
        throw new Error("Invalid public key");
      }),
      sendNotification: vi.fn(),
    };
    const pushService = createPushService({
      repos,
      vapidPublicKey: "bad",
      vapidPrivateKey: "bad",
      webPushClient: badWp,
    });
    expect(pushService.isConfigured()).toBe(false);
    expect(pushService.getPublicKey()).toEqual({
      configured: false,
      publicKey: null,
    });
  });
});
