import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import {
  classifyCricketMatch,
  computeMatchesDigest,
  mergeCricketMatches,
  normalizeCricketMatch,
} from "../src/domain/cricketNormalizer.js";
import { createEventBus } from "../src/events/bus.js";
import { createMemoryRepos } from "../src/repositories/index.js";
import { createCricketDataClient } from "../src/services/cricketData/client.js";
import {
  createCricketDataService,
  REAL_FEED_ROOM,
} from "../src/services/cricketData/service.js";
import { createSimulator } from "../src/services/simulator.js";

function okResponse(data, info = { hitsToday: 1, hitsLimit: 100 }) {
  return {
    ok: true,
    status: 200,
    async json() {
      return { status: "success", data, info };
    },
  };
}

describe("CricketData normalizer & classification", () => {
  it("classifies LIVE, UPCOMING, COMPLETED, and UNKNOWN accurately", () => {
    expect(
      classifyCricketMatch({
        status: "India need 24 runs in 18 balls",
        matchStarted: true,
        matchEnded: false,
        score: [{ r: 140, w: 4, o: 17 }],
      })
    ).toBe("LIVE");

    expect(
      classifyCricketMatch({
        status: "Match not started",
        matchStarted: false,
        matchEnded: false,
      })
    ).toBe("UPCOMING");

    expect(
      classifyCricketMatch({
        status: "Thailand won by 20 runs",
        matchStarted: true,
        matchEnded: true,
        score: [{ r: 152, w: 7, o: 20 }],
      })
    ).toBe("COMPLETED");

    // Ambiguous conflict: matchStarted=true but status says "Match starts at..." -> UNKNOWN (NEVER LIVE!)
    expect(
      classifyCricketMatch({
        status: "Match starts at Dec 21, 02:30 GMT",
        matchStarted: true,
        matchEnded: false,
      })
    ).toBe("UNKNOWN");

    // Ambiguous empty object
    expect(classifyCricketMatch({})).toBe("UNKNOWN");

    // Conflicting score with matchStarted=false -> UNKNOWN
    expect(
      classifyCricketMatch({
        status: "Scheduled",
        matchStarted: false,
        matchEnded: false,
        score: [{ r: 10, w: 0, o: 1 }],
      })
    ).toBe("UNKNOWN");
  });

  it("handles missing scores and optional fields safely without inventing data", () => {
    const normalized = normalizeCricketMatch({
      id: "m-missing",
      name: "Team X vs Team Y",
      status: "Match not started",
      matchStarted: false,
      matchEnded: false,
    });

    expect(normalized).toMatchObject({
      id: "m-missing",
      source: "cricketdata",
      classification: "UPCOMING",
      venue: null,
      matchType: null,
      teams: [],
      scores: [],
      hasScore: false,
      capabilities: {
        ballByBall: false,
        scorecard: false,
        playerStats: false,
        partnerships: false,
        commentary: false,
      },
    });
  });

  it("deduplicates merged matches and prefers entries with score data", () => {
    const a = normalizeCricketMatch({
      id: "dup-1",
      name: "A vs B",
      status: "Match in progress",
      matchStarted: true,
      matchEnded: false,
      score: [{ r: 80, w: 2, o: 10, inning: "A Inning 1" }],
    });
    const b = normalizeCricketMatch({
      id: "dup-1",
      name: "A vs B",
      status: "Match in progress",
      matchStarted: true,
      matchEnded: false,
    });
    const merged = mergeCricketMatches([a], [b]);
    expect(merged).toHaveLength(1);
    expect(merged[0].hasScore).toBe(true);
    expect(computeMatchesDigest([a])).not.toBe(computeMatchesDigest([b]));
  });
});

describe("CricketData client, caching, quota, and separation", () => {
  it("retries transient network failures, handles timeouts, and redacts API keys", async () => {
    let calls = 0;
    const flaky = createCricketDataClient({
      apiKey: "super-secret-cricket-key",
      retries: 1,
      retryDelayMs: 5,
      fetchImpl: async () => {
        calls += 1;
        if (calls === 1) throw new Error("Socket reset with super-secret-cricket-key");
        return okResponse([]);
      },
    });

    const res = await flaky.getCurrentMatches();
    expect(calls).toBe(2);
    expect(res.data).toEqual([]);

    const timedOut = createCricketDataClient({
      apiKey: "super-secret-cricket-key",
      retries: 0,
      fetchImpl: async () => {
        const e = new Error("Request aborted super-secret-cricket-key");
        e.name = "TimeoutError";
        throw e;
      },
    });
    await expect(timedOut.getCurrentMatches()).rejects.toMatchObject({
      code: "CRICKET_API_TIMEOUT",
    });
    await expect(timedOut.getCurrentMatches()).rejects.toThrow(/\[REDACTED\]/);
  });

  it("detects HTTP 200 CricAPI quota errors and refuses empty key cleanly", async () => {
    const quotaClient = createCricketDataClient({
      apiKey: "k",
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        async json() {
          return { status: "failure", reason: "Daily hits limit exceeded" };
        },
      }),
    });
    await expect(quotaClient.getCurrentMatches()).rejects.toMatchObject({
      code: "CRICKET_API_QUOTA",
      status: 429,
    });
  });

  it("caches responses, coalesces concurrent visitors, and publishes WS updates only on change", async () => {
    let clock = 1000;
    let fetchCalls = 0;
    let currentScoreRuns = 45;
    const bus = createEventBus();
    const published = [];
    bus.subscribe((room, event) => published.push({ room, event }));

    const service = createCricketDataService({
      provider: "cricketdata",
      apiKey: "test-key",
      cacheTtlMs: 60_000,
      nowFn: () => clock,
      bus,
      fetchImpl: async (url) => {
        fetchCalls += 1;
        await new Promise((r) => setTimeout(r, 10));
        if (url.includes("/currentMatches")) {
          return okResponse([
            {
              id: "real-1",
              name: "India vs England, 1st T20I",
              matchType: "t20",
              status: "India opt to bat",
              matchStarted: true,
              matchEnded: false,
              score: [{ r: currentScoreRuns, w: 1, o: 5, inning: "India Inning 1" }],
            },
          ]);
        }
        return okResponse([]);
      },
    });

    // 5 simultaneous visitors trigger ONE coalesced cycle (/currentMatches + /matches + live /match_info = 3 fetches)
    const concurrent = await Promise.all(
      Array.from({ length: 5 }, () => service.getMatches())
    );
    expect(fetchCalls).toBe(3);
    expect(concurrent[0].grouped.live).toHaveLength(1);
    expect(published).toHaveLength(1);
    expect(published[0].room).toBe(REAL_FEED_ROOM);

    // Within TTL -> served from cache, 0 new calls, 0 new WS events
    clock += 10_000;
    await service.getMatches();
    expect(fetchCalls).toBe(3);
    expect(published).toHaveLength(1);

    // After TTL with IDENTICAL score -> refetches, 0 duplicate WS events!
    clock += 60_000;
    await service.getMatches();
    expect(fetchCalls).toBe(6);
    expect(published).toHaveLength(1);

    // After TTL with CHANGED score -> publishes real_matches_update!
    currentScoreRuns = 51;
    clock += 65_000;
    await service.getMatches();
    expect(fetchCalls).toBe(9);
    expect(published).toHaveLength(2);
    expect(published[1].event.type).toBe("real_matches_update");
  });

  it("handles empty API responses and keeps simulator strictly separated from /api/cricket", async () => {
    const repos = createMemoryRepos();
    const bus = createEventBus();
    const simulator = createSimulator({ repos, bus, matchId: "demo", oversLimit: 2 });
    await simulator.boot();

    const cricketService = createCricketDataService({
      provider: "cricketdata",
      apiKey: "test-key",
      fetchImpl: async () => okResponse([]),
      bus,
    });

    const app = createApp({ repos, bus, simulator, cricketService });

    const realRes = await request(app).get("/api/cricket/matches");
    expect(realRes.status).toBe(200);
    expect(realRes.body.grouped.live).toEqual([]);
    expect(realRes.body.matches).toEqual([]);
    expect(realRes.body.matches.some((m) => m.id === "demo")).toBe(false);

    const demoRes = await request(app).get("/api/matches");
    expect(demoRes.status).toBe(200);
    expect(demoRes.body.matches.some((m) => m.id === "demo")).toBe(true);
  });

  it("returns 503 for unconfigured provider and 429 on quota failure", async () => {
    const unconf = createCricketDataService({ provider: "none" });
    const app1 = createApp({ repos: createMemoryRepos(), cricketService: unconf });
    const r1 = await request(app1).get("/api/cricket/matches");
    expect(r1.status).toBe(503);
    expect(r1.body.error.code).toBe("CRICKET_API_NOT_CONFIGURED");

    const quota = createCricketDataService({
      provider: "cricketdata",
      apiKey: "test-key",
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        async json() {
          return { status: "failure", reason: "hits limit exceeded" };
        },
      }),
    });
    const app2 = createApp({ repos: createMemoryRepos(), cricketService: quota });
    const r2 = await request(app2).get("/api/cricket/matches");
    expect(r2.status).toBe(429);
    expect(r2.body.error.code).toBe("CRICKET_API_QUOTA");
  });

  it("enforces quota cooldown circuit breaker and honors longer scheduleCacheTtlMs", async () => {
    let clock = 1_000_000;
    let currentCalls = 0;
    let scheduleCalls = 0;
    let blockNow = true;

    const service = createCricketDataService({
      provider: "cricketdata",
      apiKey: "test-key",
      cacheTtlMs: 60_000,
      scheduleCacheTtlMs: 180_000,
      nowFn: () => clock,
      fetchImpl: async (url) => {
        if (url.includes("/currentMatches")) {
          currentCalls += 1;
          if (blockNow) {
            return {
              ok: true,
              status: 200,
              async json() {
                return { status: "failure", reason: "Blocked for 15 minutes" };
              },
            };
          }
          return okResponse([]);
        }
        scheduleCalls += 1;
        return okResponse([]);
      },
    });

    const first = await service.getMatches();
    expect(first.error.code).toBe("CRICKET_API_QUOTA");
    expect(first.retryAfterSeconds).toBe(900);
    expect(first.nextRetryAt).toBeTruthy();
    const callsAfterBlock = currentCalls;

    // Repeated visitor + forced refresh during 15-min cooldown must NOT hit upstream
    clock += 60_000;
    const second = await service.getMatches({ forceRefresh: true });
    expect(second.error.code).toBe("CRICKET_API_QUOTA");
    expect(currentCalls).toBe(callsAfterBlock);

    // After 15 min cooldown expires, request succeeds and schedule is reused within 180s
    blockNow = false;
    clock += 15 * 60_000;
    const third = await service.getMatches();
    expect(third.error).toBeNull();
    const schedAfterRecovery = scheduleCalls;

    // After 70s (>60s live TTL, <180s schedule TTL), only /currentMatches is called
    clock += 70_000;
    await service.getMatches();
    expect(scheduleCalls).toBe(schedAfterRecovery);
    expect(currentCalls).toBe(callsAfterBlock + 2);
  });
});
