import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { parseEnv } from "../src/config/env.js";
import { createMemoryRepos } from "../src/repositories/index.js";
import { createCricketDataService } from "../src/services/cricketData/service.js";
import { createLlmProvider } from "../src/services/llm/provider.js";
import { createNewsService, isCricketRelevant } from "../src/services/news/service.js";

const SAMPLE_REAL_MATCH = {
  id: "real-test-1",
  name: "Services vs Haryana, Group B, Vijay Hazare Trophy Elite 2026-27",
  matchType: "odi",
  status: "Services won by 80 runs",
  venue: "Alur Ground",
  date: "2026-12-24",
  dateTimeGMT: "2026-12-24T03:30:00",
  teams: ["Services", "Haryana"],
  score: [
    { r: 367, w: 8, o: 50, inning: "Services Inning 1" },
    { r: 287, w: 10, o: 40.5, inning: "Haryana Inning 1" },
  ],
  matchStarted: true,
  matchEnded: true,
};

function mockCricketService() {
  return createCricketDataService({
    provider: "cricketdata",
    apiKey: "mock-cricket-key",
    fetchImpl: async (url) => ({
      ok: true,
      status: 200,
      async json() {
        return {
          status: "success",
          data: url.includes("/currentMatches") ? [SAMPLE_REAL_MATCH] : [],
          info: { hitsToday: 1, hitsLimit: 100 },
        };
      },
    }),
  });
}

describe("Production Refinements — CORS, News, and Real-Match Ask", () => {
  it("allows localhost:5173 and localhost:5174 in development CORS and blocks wildcard/unknown in production", async () => {
    const devParsed = parseEnv({ NODE_ENV: "development", CORS_ORIGIN: "http://localhost:5173" });
    expect(devParsed.data.allowedOrigins).toContain("http://localhost:5173");
    expect(devParsed.data.allowedOrigins).toContain("http://localhost:5174");

    const prodParsed = parseEnv({
      NODE_ENV: "production",
      CORS_ORIGIN: "https://krikbuzz.example.com, *",
    });
    expect(prodParsed.data.allowedOrigins).toEqual(["https://krikbuzz.example.com"]);

    const app = createApp({
      repos: createMemoryRepos(),
      cricketService: mockCricketService(),
      authConfig: { jwtSecret: "cors-test-jwt-secret-min-32-chars!" },
    });

    const preflight5174 = await request(app)
      .options("/api/auth/signup")
      .set("Origin", "http://localhost:5174")
      .set("Access-Control-Request-Method", "POST");
    expect(preflight5174.status).toBe(204);
    expect(preflight5174.headers["access-control-allow-origin"]).toBe(
      "http://localhost:5174"
    );
    expect(preflight5174.headers["access-control-allow-credentials"]).toBe("true");

    const blocked = await request(app)
      .get("/api/health")
      .set("Origin", "https://evil.example.org");
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe("FORBIDDEN");
  });

  it("handles unconfigured GNews cleanly, uses X-Api-Key header, coalesces, deduplicates, sorts, caches, and redacts keys", async () => {
    const unconfApp = createApp({
      repos: createMemoryRepos(),
      newsService: createNewsService({ provider: "gnews" }),
    });
    const rUnconf = await request(unconfApp).get("/api/news");
    expect(rUnconf.status).toBe(503);
    expect(rUnconf.body.error.code).toBe("NEWS_API_NOT_CONFIGURED");

    let clock = 1_700_000_000_000;
    let calls = 0;
    let shouldFail = false;
    let lastRequestUrl = "";
    let lastRequestHeaders = {};

    const svc = createNewsService({
      provider: "gnews",
      apiKey: "secret-gnews-key-123",
      cacheTtlMs: 1_800_000,
      nowFn: () => clock,
      fetchImpl: async (url, opts) => {
        calls += 1;
        lastRequestUrl = String(url);
        lastRequestHeaders = opts?.headers || {};
        if (shouldFail) return { ok: false, status: 429 };
        await new Promise((resolve) => setTimeout(resolve, 10));
        return {
          ok: true,
          status: 200,
          async json() {
            return {
              articles: [
                {
                  title: "Older cricket match headline",
                  description: "",
                  content: "Truncated body text",
                  url: "https://example.com/1",
                  image: null,
                  publishedAt: "2026-12-23T00:00:00Z",
                  source: { name: "Source A", url: "https://example.com" },
                },
                {
                  title: "Newer IPL cricket headline",
                  description: "d2",
                  content: "Newer body text",
                  url: "https://example.com/2",
                  image: "https://example.com/img2.jpg",
                  publishedAt: "2026-12-23T12:00:00Z",
                  source: { name: "Source B", url: "https://sourceb.example" },
                },
                {
                  title: "Newer IPL cricket headline",
                  description: "duplicate title",
                  url: "https://example.com/2-dup",
                  publishedAt: "2026-12-23T11:00:00Z",
                  source: { name: "Source C" },
                },
                {
                  title: "Duplicate URL cricket headline",
                  description: "duplicate url",
                  url: "https://example.com/1",
                  publishedAt: "2026-12-23T05:00:00Z",
                  source: { name: "Source D" },
                },
              ],
            };
          },
        };
      },
    });

    // Request coalescing: two concurrent calls hit GNews only once
    const [first, concurrent] = await Promise.all([
      svc.getCricketNews(),
      svc.getCricketNews(),
    ]);
    expect(calls).toBe(1);
    expect(first.articles).toHaveLength(2);
    expect(concurrent.articles).toHaveLength(2);
    expect(first.articles[0].title).toBe("Newer IPL cricket headline");
    expect(first.articles[0].content).toBe("Newer body text");
    expect(first.articles[0].source.url).toBe("https://sourceb.example");
    // Missing image & missing description preserved honestly
    expect(first.articles[1].image).toBeNull();
    expect(first.articles[1].description).toBe("");
    // Key sent via X-Api-Key header, NEVER in URL
    expect(lastRequestHeaders["X-Api-Key"]).toBe("secret-gnews-key-123");
    expect(lastRequestUrl).not.toContain("secret-gnews-key-123");
    expect(lastRequestUrl).not.toContain("apikey=");
    expect(lastRequestUrl).toContain("country=in");
    expect(lastRequestUrl).toContain("lang=en");
    expect(lastRequestUrl).toContain("max=10");
    expect(first.quota.requestsToday).toBe(1);
    expect(first.quota.cacheTtlMs).toBe(1_800_000);
    expect(JSON.stringify(first)).not.toContain("secret-gnews-key-123");

    // Within 30-min TTL -> cached
    clock += 60_000;
    await svc.getCricketNews();
    expect(calls).toBe(1);

    // After TTL with 429 -> stale cache returned safely
    shouldFail = true;
    clock += 1_800_000;
    const stale = await svc.getCricketNews();
    expect(stale.stale).toBe(true);
    expect(stale.articles).toHaveLength(2);
    expect(stale.error.code).toBe("NEWS_API_QUOTA");
    expect(stale.quota.requestsToday).toBe(2);
  });

  it("handles GNews empty response, invalid key (401), and cold quota exhaustion (429)", async () => {
    const emptyApp = createApp({
      repos: createMemoryRepos(),
      newsService: createNewsService({
        provider: "gnews",
        apiKey: "valid-key",
        fetchImpl: async () => ({
          ok: true,
          status: 200,
          async json() {
            return { articles: [] };
          },
        }),
      }),
    });
    const rEmpty = await request(emptyApp).get("/api/news");
    expect(rEmpty.status).toBe(200);
    expect(rEmpty.body.articles).toEqual([]);

    const authFailApp = createApp({
      repos: createMemoryRepos(),
      newsService: createNewsService({
        provider: "gnews",
        apiKey: "bad-secret-token",
        fetchImpl: async () => ({ ok: false, status: 401 }),
      }),
    });
    const rAuth = await request(authFailApp).get("/api/news");
    expect(rAuth.status).toBe(502);
    expect(rAuth.body.error.code).toBe("NEWS_API_AUTH");
    expect(JSON.stringify(rAuth.body)).not.toContain("bad-secret-token");

    const quotaApp = createApp({
      repos: createMemoryRepos(),
      newsService: createNewsService({
        provider: "gnews",
        apiKey: "quota-secret-token",
        fetchImpl: async () => ({ ok: false, status: 429 }),
      }),
    });
    const rQuota = await request(quotaApp).get("/api/news");
    expect(rQuota.status).toBe(429);
    expect(rQuota.body.error.code).toBe("NEWS_API_QUOTA");
    expect(JSON.stringify(rQuota.body)).not.toContain("quota-secret-token");
  });

  it("filters out movie reviews and unrelated articles while returning empty list when none are cricket-relevant", async () => {
    const movieReview = {
      title: "ADHURE HUM ADHURE TUM is a breezy relationship drama",
      description: "Adhure Hum Adhure Tum Movie Review 2026: Critics Rating /5. Star Cast: Imran Khan, Bhumi Satish Pednekkar.",
      url: "https://www.bollywoodhungama.com/movie/adhure-hum-adhure-tum/critic-review/adhure-hum-adhure-tum-movie-review/",
      source: { name: "Bollywood Hungama" },
    };
    const validCricket = {
      title: "Naman Dhir fined 15% of match fee for ICC Code of Conduct breach",
      description: "Awarded one demerit point for Level 1 breach in Rajkot T20I.",
      url: "https://www.thehindu.com/sport/cricket/naman-dhir-fined/article71850380.ece",
      source: { name: "The Hindu" },
    };
    const validSportsYearEnder = {
      title: "Year Ender 2026: Sooryavanshi's Madness, Gambhir's Presser & Gukesh's Hard Launch!",
      description: "From MS Dhoni's silent IPL retirement to Vaibhav Sooryavanshi's records.",
      url: "https://www.outlookindia.com/sports/others/most-viral-sports-moments-2026",
      source: { name: "Outlook India" },
    };

    expect(isCricketRelevant(movieReview)).toBe(false);
    expect(isCricketRelevant(validCricket)).toBe(true);
    expect(isCricketRelevant(validSportsYearEnder)).toBe(true);

    // When GNews returns ONLY irrelevant items, /api/news returns HTTP 200 with articles: []
    const onlyIrrelevantApp = createApp({
      repos: createMemoryRepos(),
      newsService: createNewsService({
        provider: "gnews",
        apiKey: "test-key",
        fetchImpl: async () => ({
          ok: true,
          status: 200,
          async json() {
            return { articles: [movieReview] };
          },
        }),
      }),
    });
    const res = await request(onlyIrrelevantApp).get("/api/news");
    expect(res.status).toBe(200);
    expect(res.body.articles).toEqual([]);
  });

  it("answers all 6 real-match Ask questions honestly and falls back safely on LLM error", async () => {
    const brokenLlm = createLlmProvider({
      provider: "gemini",
      apiKey: "secret-gemini-key",
      fetchImpl: async () => ({ ok: false, status: 503 }),
    });

    const app = createApp({
      repos: createMemoryRepos(),
      llm: brokenLlm,
      cricketService: mockCricketService(),
    });

    const ask = async (question, ip) =>
      request(app)
        .post(`/api/cricket/matches/${SAMPLE_REAL_MATCH.id}/ask`)
        .set("X-Forwarded-For", ip)
        .send({ question });

    const r1 = await ask("What is the current score?", "10.0.0.1");
    expect(r1.status).toBe(200);
    expect(r1.body.answer).toContain("367/8");
    expect(r1.body.answer).toContain("287/10");

    const r2 = await ask("Which team is batting?", "10.0.0.2");
    expect(r2.status).toBe(200);
    expect(r2.body.answer).toMatch(/completed.*no team is currently batting/i);

    const r3 = await ask("Who is the top scorer?", "10.0.0.3");
    expect(r3.status).toBe(200);
    expect(r3.body.answer).toMatch(/not available/i);

    const r4 = await ask("How many overs have been completed?", "10.0.0.4");
    expect(r4.status).toBe(200);
    expect(r4.body.answer).toContain("50");

    const r5 = await ask("What is the match status?", "10.0.0.5");
    expect(r5.status).toBe(200);
    expect(r5.body.answer).toContain("Services won by 80 runs");

    const r6 = await ask("What is the weather tomorrow?", "10.0.0.6");
    expect(r6.status).toBe(200);
    expect(r6.body.answer).toContain("I can answer questions about this match");

    expect(JSON.stringify([r1.body, r2.body, r3.body, r4.body, r5.body, r6.body])).not.toContain(
      "secret-gemini-key"
    );
  });
});
