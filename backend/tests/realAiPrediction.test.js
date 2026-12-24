import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import {
  classifyCricketMatch,
  groupMatchesByClassification,
} from "../src/domain/cricketNormalizer.js";
import {
  computeMatchPrediction,
  oversToBalls,
  validatePredictionExplanation,
} from "../src/domain/matchPrediction.js";
import { createEventBus } from "../src/events/bus.js";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { createMemoryRepos } from "../src/repositories/index.js";
import { createCommentaryService } from "../src/services/commentaryService.js";
import { createCricketDataService } from "../src/services/cricketData/service.js";
import { createGeminiProvider } from "../src/services/llm/gemini.js";
import { createRealMatchAiService } from "../src/services/realMatchAiService.js";

const LIVE_CHASE_MATCH = {
  id: "live-chase-1",
  name: "India vs Australia, 2nd T20I",
  matchType: "t20",
  classification: "LIVE",
  status: "India need 36 runs in 24 balls",
  venue: "Wankhede Stadium",
  teams: ["India", "Australia"],
  scores: [
    { inning: "Australia Inning 1", runs: 180, wickets: 6, overs: 20 },
    { inning: "India Inning 1", runs: 145, wickets: 3, overs: 16 },
  ],
};

const LIVE_EARLY_MATCH = {
  id: "live-early-1",
  name: "England vs South Africa, 1st ODI",
  matchType: "odi",
  classification: "LIVE",
  status: "England opt to bat",
  teams: ["England", "South Africa"],
  scores: [{ inning: "England Inning 1", runs: 6, wickets: 0, overs: 1.2 }],
};

const COMPLETED_MATCH = {
  id: "comp-1",
  name: "Services vs Haryana",
  matchType: "odi",
  classification: "COMPLETED",
  status: "Services won by 80 runs",
  teams: ["Services", "Haryana"],
  scores: [
    { inning: "Services Inning 1", runs: 367, wickets: 8, overs: 50 },
    { inning: "Haryana Inning 1", runs: 287, wickets: 10, overs: 40.5 },
  ],
};

const UPCOMING_MATCH = {
  id: "up-1",
  name: "Thailand vs Uzbekistan, 3rd T20I",
  matchType: "t20",
  classification: "UPCOMING",
  status: "Match starts at Dec 25, 02:30 GMT",
  teams: ["Thailand", "Uzbekistan"],
  scores: [],
};

function makeCricketSvc(matches) {
  return createCricketDataService({
    provider: "cricketdata",
    apiKey: "mock-key",
    fetchImpl: async (url) => ({
      ok: true,
      status: 200,
      async json() {
        return {
          status: "success",
          data: String(url).includes("/currentMatches")
            ? matches.map((m) => ({
                id: m.id,
                name: m.name,
                matchType: m.matchType,
                status: m.status,
                venue: m.venue,
                teams: m.teams,
                score: m.scores.map((s) => ({
                  r: s.runs,
                  w: s.wickets,
                  o: s.overs,
                  inning: s.inning,
                })),
                matchStarted: m.classification !== "UPCOMING",
                matchEnded: m.classification === "COMPLETED",
              }))
            : [],
        };
      },
    }),
  });
}

describe("Statistical Predictions, Gemini AI, Ask & 500 Hardening", () => {
  it("converts cricket overs accurately and computes bounded logistic chase probabilities", () => {
    expect(oversToBalls(16)).toBe(96);
    expect(oversToBalls(16.3)).toBe(99);
    expect(oversToBalls(40.5)).toBe(245);

    const pred = computeMatchPrediction(LIVE_CHASE_MATCH);
    expect(pred.stage).toBe("LIVE_CHASE");
    expect(pred.canPredict).toBe(true);
    expect(pred.metrics.target).toBe(181);
    expect(pred.metrics.runsRequired).toBe(36);
    expect(pred.metrics.ballsRemaining).toBe(24);
    expect(pred.metrics.wicketsInHand).toBe(7);
    expect(pred.winProbability.India + pred.winProbability.Australia).toBe(100);
    expect(pred.winProbability.India).toBeGreaterThanOrEqual(5);
    expect(pred.winProbability.India).toBeLessThanOrEqual(95);
    expect(pred.disclaimer).toMatch(/never guaranteed/i);
  });

  it("handles insufficient data, upcoming, and completed matches honestly", () => {
    const early = computeMatchPrediction(LIVE_EARLY_MATCH);
    expect(early.canPredict).toBe(false);
    expect(early.winProbability).toBeNull();
    expect(early.message).toMatch(/Insufficient data/i);

    const up = computeMatchPrediction(UPCOMING_MATCH);
    expect(up.stage).toBe("UPCOMING");
    expect(up.canPredict).toBe(false);
    expect(up.message).toMatch(/insufficient historical data/i);

    const done = computeMatchPrediction(COMPLETED_MATCH);
    expect(done.stage).toBe("COMPLETED");
    expect(done.canPredict).toBe(false);
    expect(done.predictedWinner).toBeNull();
    expect(done.finalResult).toBe("Services won by 80 runs");
    expect(done.metrics.requiredRunRate).toBeNull();
  });

  it("validates Gemini explanation against contradictions and certainty claims", () => {
    const pred = computeMatchPrediction(LIVE_CHASE_MATCH);
    expect(validatePredictionExplanation("India are guaranteed to win this match easily.", pred)).toBe(false);
    expect(validatePredictionExplanation("Australia are favored to win from here with seven wickets left.", pred)).toBe(false);
    expect(
      validatePredictionExplanation(
        "India hold a solid edge because they have seven wickets in hand and need 36 from 24 balls.",
        pred
      )
    ).toBe(true);
  });

  it("classifies UNKNOWN strictly and never places it in UPCOMING or LIVE", () => {
    const unknown = { id: "u1", status: "Status unclear", matchStarted: true, matchEnded: false, score: [] };
    const tossedNotStarted = {
      id: "u2",
      status: "Match reduced to 45 overs due to rain - Australia Women opt to bowl",
      matchStarted: false,
      matchEnded: false,
      score: [],
    };
    expect(classifyCricketMatch(unknown)).toBe("UNKNOWN");
    expect(classifyCricketMatch(tossedNotStarted)).toBe("UNKNOWN");
    const grouped = groupMatchesByClassification([
      { id: "u1", classification: "UNKNOWN" },
      { id: "u2", classification: "UNKNOWN" },
      { id: "up1", classification: "UPCOMING" },
    ]);
    expect(grouped.live).toHaveLength(0);
    expect(grouped.upcoming).toHaveLength(1);
    expect(grouped.unknown).toHaveLength(2);
  });

  it("reports live Gemini source on success and explicit quota fallback on HTTP 429", async () => {
    const liveGemini = createGeminiProvider({
      apiKey: "secret-key-test",
      model: "gemini-3-flash-preview",
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        async json() {
          return {
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        explanation:
                          "India have seven wickets in hand while chasing 181, keeping the required rate manageable.",
                      }),
                    },
                  ],
                },
              },
            ],
          };
        },
      }),
    });

    const aiOk = createRealMatchAiService({ llm: liveGemini });
    const predOk = await aiOk.getPrediction(LIVE_CHASE_MATCH);
    expect(predOk.aiSource).toBe("gemini");
    expect(predOk.aiStatus).toBe("live_gemini");
    expect(predOk.model).toBe("gemini-3-flash-preview");

    const quotaGemini = createGeminiProvider({
      apiKey: "secret-key-test",
      model: "gemini-flash-lite-latest",
      fetchImpl: async () => ({ ok: false, status: 429 }),
    });

    const aiFail = createRealMatchAiService({ llm: quotaGemini });
    const predFail = await aiFail.getPrediction(LIVE_CHASE_MATCH);
    expect(predFail.aiSource).toBe("fallback");
    expect(predFail.aiErrorCode).toBe("quota_exceeded");
    expect(predFail.winProbability.India + predFail.winProbability.Australia).toBe(100);
  });

  it("answers all 7 Ask the Match questions honestly on a live chase match", async () => {
    const app = createApp({
      repos: createMemoryRepos(),
      cricketService: makeCricketSvc([LIVE_CHASE_MATCH]),
      llm: { name: "none" },
    });

    const ask = (q, ip) =>
      request(app)
        .post("/api/cricket/matches/live-chase-1/ask")
        .set("X-Forwarded-For", ip)
        .send({ question: q });

    const r1 = await ask("What is the current score?", "10.1.0.1");
    expect(r1.status).toBe(200);
    expect(r1.body.answer).toContain("145/3");

    const r2 = await ask("Which team is batting?", "10.1.0.2");
    expect(r2.body.answer).toContain("India");

    const r3 = await ask("What is the required run rate?", "10.1.0.3");
    expect(r3.body.answer).toContain("9.00");

    const r4 = await ask("How many wickets have fallen?", "10.1.0.4");
    expect(r4.body.answer).toContain("9 total wickets");

    const r5 = await ask("Who has scored the most runs?", "10.1.0.5");
    expect(r5.body.source).toBe("unavailable");
    expect(r5.body.answer).toMatch(/not available/i);

    const r6 = await ask("What factors could influence the result?", "10.1.0.6");
    expect(r6.body.answer).toMatch(/Target: 181/i);

    const r7 = await ask("What is the match status?", "10.1.0.7");
    expect(r7.body.answer).toContain("India need 36 runs in 24 balls");
  });

  it("skips LLM calls in commentaryService when aiEnabled is false", async () => {
    let llmCalls = 0;
    const bus = createEventBus();
    const svc = createCommentaryService({
      repos: createMemoryRepos(),
      bus,
      aiEnabled: false,
      llm: {
        async complete() {
          llmCalls += 1;
          return { text: "Should never run" };
        },
      },
    });
    const events = [];
    bus.subscribe((_, ev) => events.push(ev));
    svc.attachToBus();
    bus.publish("demo", {
      type: "ball",
      seq: 1,
      display: "0.1",
      batter: "A",
      bowler: "B",
      runs: 4,
      extras: { type: null, runs: 0 },
      wicket: null,
    });
    await new Promise((r) => setTimeout(r, 30));
    svc.stop();
    expect(llmCalls).toBe(0);
    expect(events.some((e) => e.type === "commentary" && e.source === "template")).toBe(true);
  });

  it("maps Prisma P2028 transaction timeouts to safe 503 DATABASE_UNAVAILABLE without leaking secrets", () => {
    let statusCode = 0;
    let body = null;
    const res = {
      set() {},
      status(c) {
        statusCode = c;
        return this;
      },
      json(payload) {
        body = payload;
      },
    };
    const prismaErr = new Error(
      "Transaction API error: Unable to start a transaction in the given time. postgresql://user:pass@host/db"
    );
    prismaErr.code = "P2028";
    errorHandler(prismaErr, {}, res, () => {});
    expect(statusCode).toBe(503);
    expect(body.error.code).toBe("DATABASE_UNAVAILABLE");
    expect(JSON.stringify(body)).not.toContain("pass@host");
  });
});
