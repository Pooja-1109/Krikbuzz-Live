import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import {
  classifyCricketMatch,
  computeMatchFreshness,
  groupMatchesByClassification,
  isConfirmedUpcomingMatch,
  isPlaceholderTeamName,
  normalizeCricketMatch,
  pickNewerMatchRecord,
  upgradeCricapiImageUrl,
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
import { createCricketDataClient } from "../src/services/cricketData/client.js";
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
    const grouped = groupMatchesByClassification(
      [
        { id: "u1", classification: "UNKNOWN" },
        { id: "u2", classification: "UNKNOWN" },
        {
          id: "up1",
          source: "cricketdata",
          classification: "UPCOMING",
          teams: ["India", "England"],
          dateTimeGMT: "2026-12-27T10:00:00Z",
        },
      ],
      Date.parse("2026-12-25T05:00:00Z")
    );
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

  it("filters TBC, TBD, duplicate-team, past, and non-cricketdata matches from confirmed upcoming", () => {
    const nowMs = Date.parse("2026-12-25T05:00:00Z");

    expect(isPlaceholderTeamName("TBC")).toBe(true);
    expect(isPlaceholderTeamName("tbd")).toBe(true);
    expect(isPlaceholderTeamName("Unknown")).toBe(true);
    expect(isPlaceholderTeamName("India")).toBe(false);

    const validFuture = {
      id: "ok-1",
      source: "cricketdata",
      classification: "UPCOMING",
      teams: ["Indonesia Women", "Philippines Women"],
      dateTimeGMT: "2026-12-29T01:30:00Z",
    };
    const tbcFixture = {
      id: "tbc-1",
      source: "cricketdata",
      classification: "UPCOMING",
      teams: ["Tbc", "Tbc"],
      dateTimeGMT: "2027-01-10T04:00:00Z",
    };
    const pastFixture = {
      id: "past-1",
      source: "cricketdata",
      classification: "UPCOMING",
      teams: ["India", "Australia"],
      dateTimeGMT: "2026-12-24T04:00:00Z",
    };
    const sameTeam = {
      id: "same-1",
      source: "cricketdata",
      classification: "UPCOMING",
      teams: ["India", "India"],
      dateTimeGMT: "2026-12-29T04:00:00Z",
    };
    const simFixture = {
      id: "sim-1",
      source: "simulator",
      classification: "UPCOMING",
      teams: ["India", "England"],
      dateTimeGMT: "2026-12-29T04:00:00Z",
    };

    expect(isConfirmedUpcomingMatch(validFuture, nowMs)).toBe(true);
    expect(isConfirmedUpcomingMatch(tbcFixture, nowMs)).toBe(false);
    expect(isConfirmedUpcomingMatch(pastFixture, nowMs)).toBe(false);
    expect(isConfirmedUpcomingMatch(sameTeam, nowMs)).toBe(false);
    expect(isConfirmedUpcomingMatch(simFixture, nowMs)).toBe(false);

    const grouped = groupMatchesByClassification(
      [validFuture, tbcFixture, pastFixture, sameTeam, simFixture],
      nowMs
    );
    expect(grouped.upcoming).toHaveLength(1);
    expect(grouped.upcoming[0].id).toBe("ok-1");
    expect(grouped.unknown).toHaveLength(4);
  });

  it("upgrades cricapi thumbnail URLs to w=240 and strips generic icon512 placeholders", () => {
    expect(
      upgradeCricapiImageUrl("https://g.cricapi.com/iapi/661-637873698140793668.webp?w=48", 240)
    ).toBe("https://g.cricapi.com/iapi/661-637873698140793668.webp?w=240");
    expect(upgradeCricapiImageUrl("https://h.cricapi.com/img/icon512.png", 240)).toBeNull();
    expect(upgradeCricapiImageUrl("", 240)).toBeNull();
  });

  it("standardizes Gemini analysis prompts to simple clear English even when a non-English lang param is passed", async () => {
    const prompts = [];
    const mockGemini = createGeminiProvider({
      apiKey: "secret-key-test",
      model: "gemini-3-flash-preview",
      fetchImpl: async (_url, init) => {
        const body = JSON.parse(init.body);
        prompts.push(body?.systemInstruction?.parts?.[0]?.text || "");
        return {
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
                          summary: "India are well placed in the chase.",
                          battingPosition: "India have 7 wickets in hand.",
                          bowlingPressure: "Australia need quick wickets.",
                          turningPoints: "The next 4 overs are decisive.",
                        }),
                      },
                    ],
                  },
                },
              ],
            };
          },
        };
      },
    });

    const svc = createRealMatchAiService({ llm: mockGemini });
    const en = await svc.getAnalysis(LIVE_CHASE_MATCH, "en");
    const hiIgnored = await svc.getAnalysis(LIVE_CHASE_MATCH, "hi");
    const mrIgnored = await svc.getAnalysis(LIVE_CHASE_MATCH, "mr");

    expect(en.analysis.summary).toContain("well placed");
    expect(hiIgnored.analysis.summary).toContain("well placed");
    expect(mrIgnored.analysis.summary).toContain("well placed");
    expect(en.lang).toBe("en");
    expect(hiIgnored.lang).toBe("en");
    expect(mrIgnored.lang).toBe("en");
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toMatch(/simple, clear, understandable English/i);
  });

  it("classifies DELAYED matches, preserves toss info, and flags stale overdue live T20 matches", () => {
    const delayedRaw = {
      id: "d-1",
      name: "India vs England, 1st T20I",
      matchType: "t20",
      status: "Play delayed due to rain",
      matchStarted: true,
      matchEnded: false,
      score: [{ r: 45, w: 1, o: 5.2, inning: "India Inning 1" }],
      tossWinner: "england",
      tossChoice: "bowl",
    };
    const norm = normalizeCricketMatch(delayedRaw, "2026-12-25T06:00:00Z");
    expect(norm.classification).toBe("DELAYED");
    expect(norm.tossWinner).toBe("england");
    expect(norm.tossChoice).toBe("bowl");

    const overdueLiveT20 = {
      id: "stale-t20",
      matchType: "t20",
      classification: "LIVE",
      dateTimeGMT: "2026-12-25T02:30:00",
    };
    const freshness = computeMatchFreshness(overdueLiveT20, {
      scoreChangedAt: "2026-12-25T06:10:00Z",
      nowMs: Date.parse("2026-12-25T06:28:00Z"),
    });
    expect(freshness.isDataStale).toBe(true);
    expect(freshness.staleReason).toBe("past_expected_duration");
    expect(freshness.elapsedMinutesSinceStart).toBe(238);
    expect(freshness.scoreAgeMinutes).toBe(18);
  });

  it("handles numeric DOMException.code (TimeoutError=23) without throwing startsWith TypeError", async () => {
    const client = createCricketDataClient({
      apiKey: "test-key",
      retries: 0,
      fetchImpl: async () => {
        const err = new Error("The operation timed out");
        err.name = "TimeoutError";
        err.code = 23; // Numeric DOMException.TIMEOUT_ERR!
        throw err;
      },
    });
    await expect(client.getCurrentMatches(0)).rejects.toMatchObject({
      code: "CRICKET_API_TIMEOUT",
      status: 504,
      message: "The operation timed out",
    });
  });

  it("removes stale matches from grouped.live when upstream fetch fails after caching", async () => {
    let shouldFail = false;
    let now = Date.parse("2026-12-25T06:00:00Z");
    const svc = createCricketDataService({
      provider: "cricketdata",
      apiKey: "mock-key",
      cacheTtlMs: 1000,
      retries: 0,
      nowFn: () => now,
      fetchImpl: async (url) => {
        if (shouldFail) {
          const err = new Error("Network down");
          err.code = 23;
          throw err;
        }
        return {
          ok: true,
          status: 200,
          async json() {
            return {
              status: "success",
              data: String(url).includes("/currentMatches")
                ? [
                    {
                      id: "m-live",
                      name: "India vs England, 1st T20I",
                      matchType: "t20",
                      status: "India need 20 off 12 balls",
                      matchStarted: true,
                      matchEnded: false,
                      dateTimeGMT: "2026-12-25T05:00:00",
                      teams: ["India", "England"],
                      score: [{ r: 150, w: 4, o: 18, inning: "India Inning 1" }],
                    },
                  ]
                : [],
            };
          },
        };
      },
    });

    const first = await svc.getMatches();
    expect(first.stale).toBe(false);
    expect(first.grouped.live).toHaveLength(1);

    // Expire cache and simulate upstream failure -> must NOT show stale LIVE card!
    shouldFail = true;
    now += 5000;
    const staleResp = await svc.getMatches();
    expect(staleResp.stale).toBe(true);
    expect(staleResp.grouped.live).toHaveLength(0);
    expect(staleResp.error.message).not.toMatch(/startsWith/i);
  });

  it("never overwrites a newer verified /match_info score with a lagging /currentMatches score", async () => {
    const newer = {
      id: "m-1",
      classification: "LIVE",
      status: "Uzbekistan need 120 runs",
      tossWinner: "uzbekistan",
      tossChoice: "bowl",
      scores: [
        { inning: "Thailand Inning 1", runs: 138, wickets: 7, overs: 20 },
        { inning: "Uzbekistan Inning 1", runs: 19, wickets: 0, overs: 2 },
      ],
    };
    const lagging = {
      id: "m-1",
      classification: "LIVE",
      status: "Uzbekistan opt to bowl",
      tossWinner: null,
      tossChoice: null,
      scores: [{ inning: "Thailand Inning 1", runs: 101, wickets: 5, overs: 15 }],
    };
    const differentId = {
      id: "m-2",
      classification: "COMPLETED",
      status: "Different match",
      scores: [{ inning: "X", runs: 300, wickets: 1, overs: 50 }],
    };

    const picked = pickNewerMatchRecord(lagging, newer);
    expect(picked.scores).toHaveLength(2);
    expect(picked.scores[0].runs).toBe(138);
    expect(picked.tossWinner).toBe("uzbekistan");

    // Never merges two different match IDs
    const safeDiff = pickNewerMatchRecord(differentId, newer);
    expect(safeDiff.id).toBe("m-1");
  });
});
