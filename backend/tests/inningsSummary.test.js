import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createEventBus } from "../src/events/bus.js";
import { createMemoryRepos } from "../src/repositories/index.js";
import { createSimulator } from "../src/services/simulator.js";
import { createSummaryService } from "../src/services/summaryService.js";

describe("G2: AI Innings Summary & Ask previous_over", () => {
  it("generates and persists exactly 3 grounded highlights when an innings ends and serves GET /api/matches/:id/summaries", async () => {
    const repos = createMemoryRepos();
    const bus = createEventBus();
    const summaryEvents = [];
    bus.subscribe((_m, ev) => {
      if (ev.type === "innings_summary") summaryEvents.push(ev);
    });

    const summaryService = createSummaryService({
      repos,
      bus,
      aiEnabled: false,
    });
    const detach = summaryService.attachToBus();

    const simulator = createSimulator({
      repos,
      bus,
      matchId: "demo",
      oversLimit: 1,
      autoRestart: false,
    });
    await simulator.boot();

    // Advance until innings 1 ends
    for (let i = 0; i < 20; i += 1) {
      const res = await simulator.step();
      if (res.scoreboard?.inningsComplete && res.scoreboard?.innings === 1) break;
    }

    await new Promise((r) => setTimeout(r, 40));

    const app = createApp({ repos, bus, simulator, summaryService });
    const res = await request(app).get("/api/matches/demo/summaries");
    expect(res.status).toBe(200);
    expect(res.body.summaries).toHaveLength(1);
    expect(res.body.summaries[0].highlights).toHaveLength(3);
    expect(res.body.summaries[0].source).toBe("template");
    expect(summaryEvents).toHaveLength(1);

    // Ask the Match: "What happened in the previous over?"
    const askRes = await request(app)
      .post("/api/matches/demo/ask")
      .send({ question: "What happened in the previous over?" });
    expect(askRes.status).toBe(200);
    expect(askRes.body.answer).toMatch(/In Over \d+, \d+ runs were scored/i);

    detach();
    bus.close();
  });

  it("falls back honestly to template source when LLM returns ungrounded highlights", async () => {
    const repos = createMemoryRepos();
    const bus = createEventBus();
    const badLlm = {
      name: "gemini",
      async complete() {
        return {
          text: JSON.stringify({
            highlights: [
              "Player X scored 999 runs.",
              "Totally invented stat 888.",
              "Magic number 777.",
            ],
          }),
        };
      },
    };
    const summaryService = createSummaryService({
      repos,
      llm: badLlm,
      bus,
      aiEnabled: true,
    });
    const simulator = createSimulator({ repos, bus, matchId: "demo", oversLimit: 1 });
    await simulator.boot();
    for (let i = 0; i < 12; i += 1) {
      const r = await simulator.step();
      if (r.scoreboard?.inningsComplete) break;
    }
    const saved = await summaryService.generateForInnings({
      matchId: "demo",
      cycle: 1,
      innings: 1,
    });
    expect(saved.highlights).toHaveLength(3);
    expect(saved.source).toBe("template");
    expect(saved.highlights.join(" ")).not.toContain("999");
    bus.close();
  });
});
