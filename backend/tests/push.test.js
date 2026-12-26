import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { createEventBus } from "../src/events/bus.js";
import { createMemoryRepos } from "../src/repositories/index.js";
import {
  buildBallWicketPayload,
  createPushService,
} from "../src/services/pushService.js";

function makeFakeWebPush({ failWith = {} } = {}) {
  const sent = [];
  return {
    sent,
    setVapidDetails: vi.fn(),
    sendNotification: vi.fn(async (subscription, body, options) => {
      if (failWith[subscription.endpoint]) {
        const err = new Error("Push endpoint error");
        err.statusCode = failWith[subscription.endpoint];
        throw err;
      }
      sent.push({ subscription, payload: JSON.parse(body), options });
    }),
  };
}

function makeWicketBall({ seq = 10, cycle = 1, playerOut = "Rohit Sharma", kind = "caught", runs = 42, wickets = 1, overs = "5.2" } = {}) {
  return {
    type: "ball",
    seq,
    cycle,
    innings: 1,
    over: 5,
    ball: 2,
    display: overs,
    batter: playerOut,
    bowler: "Pat Cummins",
    runs: 0,
    extras: { type: null, runs: 0 },
    wicket: { kind, playerOut },
    scoreboard: {
      teamA: "India",
      teamB: "Australia",
      battingTeam: "India",
      bowlingTeam: "Australia",
      runs,
      wickets,
      overs,
      cycle,
      lastSeq: seq,
    },
  };
}

describe("Real-time Wicket Push Notifications", () => {
  it("exposes public key only and validates subscribe/unsubscribe endpoints", async () => {
    const repos = createMemoryRepos();
    const bus = createEventBus();
    const fakeWp = makeFakeWebPush();
    const pushService = createPushService({
      repos,
      bus,
      vapidPublicKey: "test-public-vapid-key",
      vapidPrivateKey: "test-private-vapid-secret",
      webPushClient: fakeWp,
    });
    const app = createApp({ repos, bus, pushService });

    const keyRes = await request(app).get("/api/push/public-key");
    expect(keyRes.status).toBe(200);
    expect(keyRes.body).toEqual({
      configured: true,
      publicKey: "test-public-vapid-key",
    });
    expect(JSON.stringify(keyRes.body)).not.toContain("test-private-vapid-secret");

    // Rejects insecure http non-localhost push endpoints
    const badRes = await request(app).post("/api/push/subscribe").send({
      matchId: "demo",
      endpoint: "http://evil.example/push",
      keys: { p256dh: "p256-key", auth: "auth-key" },
    });
    expect(badRes.status).toBe(400);

    // Accepts valid HTTPS push subscription
    const okRes = await request(app).post("/api/push/subscribe").send({
      matchId: "demo",
      endpoint: "https://fcm.googleapis.com/fcm/send/sub-1",
      keys: { p256dh: "p256-key-1", auth: "auth-key-1" },
    });
    expect(okRes.status).toBe(201);
    expect(okRes.body).toEqual({ subscribed: true, matchId: "demo" });
    expect(await repos.pushSubscriptions.count()).toBe(1);

    // Unsubscribes cleanly
    const unsubRes = await request(app).post("/api/push/unsubscribe").send({
      endpoint: "https://fcm.googleapis.com/fcm/send/sub-1",
    });
    expect(unsubRes.status).toBe(200);
    expect(unsubRes.body.unsubscribed).toBe(true);
    expect(await repos.pushSubscriptions.count()).toBe(0);
  });

  it("returns 503 PUSH_NOT_CONFIGURED when VAPID keys are missing", async () => {
    const repos = createMemoryRepos();
    const pushService = createPushService({ repos });
    const app = createApp({ repos, pushService });

    const keyRes = await request(app).get("/api/push/public-key");
    expect(keyRes.status).toBe(200);
    expect(keyRes.body).toEqual({ configured: false, publicKey: null });

    const subRes = await request(app).post("/api/push/subscribe").send({
      matchId: "demo",
      endpoint: "https://fcm.googleapis.com/fcm/send/sub-1",
      keys: { p256dh: "p256-key", auth: "auth-key" },
    });
    expect(subRes.status).toBe(503);
    expect(subRes.body.error.code).toBe("PUSH_NOT_CONFIGURED");
  });

  it("sends notification only for real wickets, includes match/team/batter/score, deduplicates, and ignores ordinary balls", async () => {
    const repos = createMemoryRepos();
    const bus = createEventBus();
    const fakeWp = makeFakeWebPush();
    const pushService = createPushService({
      repos,
      bus,
      vapidPublicKey: "pub",
      vapidPrivateKey: "priv",
      webPushClient: fakeWp,
    });

    await pushService.subscribe({
      matchId: "all",
      endpoint: "https://push.example/device-1",
      keys: { p256dh: "k1", auth: "a1" },
    });
    await pushService.subscribe({
      matchId: "demo",
      endpoint: "https://push.example/device-2",
      keys: { p256dh: "k2", auth: "a2" },
    });

    // Ordinary delivery (no wicket) -> ignored
    const ordinary = await pushService.notifyWicket("demo", {
      type: "ball",
      seq: 9,
      runs: 4,
      wicket: null,
    });
    expect(ordinary.ignored).toBe(true);
    expect(fakeWp.sent).toHaveLength(0);

    // Real wicket delivery -> sent to both devices
    const wicketEvent = makeWicketBall({ seq: 10 });
    const first = await pushService.notifyWicket("demo", wicketEvent);
    expect(first.ignored).toBe(false);
    expect(first.sent).toBe(2);
    expect(fakeWp.sent).toHaveLength(2);
    const payload = fakeWp.sent[0].payload;
    expect(payload.title).toContain("WICKET!");
    expect(payload.title).toContain("India");
    expect(payload.title).toContain("India vs Australia");
    expect(payload.body).toContain("Rohit Sharma");
    expect(payload.body).toContain("42/1 (5.2 ov)");
    expect(payload.data.url).toBe("/demo");

    // Duplicate same wicket -> suppressed
    const dup = await pushService.notifyWicket("demo", wicketEvent);
    expect(dup.ignored).toBe(true);
    expect(dup.reason).toBe("duplicate");
    expect(fakeWp.sent).toHaveLength(2);
  });

  it("automatically removes expired (410/404) push subscriptions", async () => {
    const repos = createMemoryRepos();
    const fakeWp = makeFakeWebPush({
      failWith: {
        "https://push.example/expired-410": 410,
        "https://push.example/missing-404": 404,
      },
    });
    const pushService = createPushService({
      repos,
      vapidPublicKey: "pub",
      vapidPrivateKey: "priv",
      webPushClient: fakeWp,
    });

    await pushService.subscribe({
      matchId: "demo",
      endpoint: "https://push.example/valid",
      keys: { p256dh: "k1", auth: "a1" },
    });
    await pushService.subscribe({
      matchId: "demo",
      endpoint: "https://push.example/expired-410",
      keys: { p256dh: "k2", auth: "a2" },
    });
    await pushService.subscribe({
      matchId: "demo",
      endpoint: "https://push.example/missing-404",
      keys: { p256dh: "k3", auth: "a3" },
    });

    const result = await pushService.notifyWicket("demo", makeWicketBall({ seq: 21 }));
    expect(result.sent).toBe(1);
    expect(result.failed).toBe(2);
    expect(result.removed).toBe(2);
    expect(await repos.pushSubscriptions.count()).toBe(1);
    const remaining = await repos.pushSubscriptions.listAll();
    expect(remaining[0].endpoint).toBe("https://push.example/valid");
  });

  it("detects live official match wicket increases without firing on baseline snapshot", async () => {
    const repos = createMemoryRepos();
    const fakeWp = makeFakeWebPush();
    const pushService = createPushService({
      repos,
      vapidPublicKey: "pub",
      vapidPrivateKey: "priv",
      webPushClient: fakeWp,
    });

    await pushService.subscribe({
      matchId: "all",
      endpoint: "https://push.example/real-sub",
      keys: { p256dh: "k", auth: "a" },
    });

    // Baseline snapshot — must NOT fire false wicket alert
    await pushService.handleRealMatchesUpdate({
      stale: false,
      matches: [
        {
          id: "m-101",
          name: "England vs South Africa",
          classification: "LIVE",
          scores: [{ inning: "England Inning 1", runs: 50, wickets: 1, overs: 6.2 }],
        },
      ],
    });
    expect(fakeWp.sent).toHaveLength(0);

    // Wicket increases 1 -> 2
    await pushService.handleRealMatchesUpdate({
      stale: false,
      matches: [
        {
          id: "m-101",
          name: "England vs South Africa",
          classification: "LIVE",
          scores: [{ inning: "England Inning 1", runs: 54, wickets: 2, overs: 7.0 }],
        },
      ],
    });
    expect(fakeWp.sent).toHaveLength(1);
    expect(fakeWp.sent[0].payload.title).toContain("England");
    expect(fakeWp.sent[0].payload.body).toContain("54/2 (7 ov)");
    expect(fakeWp.sent[0].payload.data.url).toBe("/live/m-101");

    // Repeated same score -> no duplicate
    await pushService.handleRealMatchesUpdate({
      stale: false,
      matches: [
        {
          id: "m-101",
          name: "England vs South Africa",
          classification: "LIVE",
          scores: [{ inning: "England Inning 1", runs: 54, wickets: 2, overs: 7.0 }],
        },
      ],
    });
    expect(fakeWp.sent).toHaveLength(1);
  });

  it("buildBallWicketPayload returns null for non-wicket events and proper URL for matchId", () => {
    expect(buildBallWicketPayload("demo", { type: "ball", seq: 1, wicket: null })).toBeNull();
    expect(buildBallWicketPayload("custom-1", makeWicketBall({ seq: 5 })).notification.data.url).toBe(
      "/matches/custom-1"
    );
  });

  it("normalizes bare email VAPID_SUBJECT and trims whitespace on VAPID keys", async () => {
    const { parseEnv } = await import("../src/config/env.js");
    const parsed = parseEnv({
      NODE_ENV: "production",
      VAPID_PUBLIC_KEY: "  pub-key-123  ",
      VAPID_PRIVATE_KEY: "  priv-key-456\n",
      VAPID_SUBJECT: "alerts@example.com",
    });
    expect(parsed.success).toBe(true);
    expect(parsed.data.VAPID_PUBLIC_KEY).toBe("pub-key-123");
    expect(parsed.data.VAPID_PRIVATE_KEY).toBe("priv-key-456");
    expect(parsed.data.VAPID_SUBJECT).toBe("mailto:alerts@example.com");
  });
});
