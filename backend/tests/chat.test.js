import http from "node:http";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { createApp } from "../src/app.js";
import { createRng } from "../src/domain/deliveryGenerator.js";
import { createEventBus } from "../src/events/bus.js";
import { createMemoryRepos } from "../src/repositories/index.js";
import { createChatService } from "../src/services/chatService.js";
import { createLlmProvider, createStubLlm } from "../src/services/llm/provider.js";
import { createSimulator } from "../src/services/simulator.js";
import { createWsHub } from "../src/socket/hub.js";

const TEST_SECRET = "chat-test-jwt-secret-key-123456";
const cleanups = [];

afterEach(async () => {
  while (cleanups.length > 0) {
    await cleanups.pop()();
  }
});

async function setupChatApp({
  llm = createStubLlm(async () => ({
    text: JSON.stringify({ allowed: true, category: "clean" }),
  })),
  withWs = false,
  moderationTimeoutMs = 1500,
} = {}) {
  const repos = createMemoryRepos();
  const bus = createEventBus();
  const simulator = createSimulator({
    repos,
    bus,
    matchId: "demo",
    oversLimit: 5,
    rng: createRng(10),
  });
  await simulator.boot();

  const chatService = createChatService({
    repos,
    llm,
    bus,
    moderationTimeoutMs,
  });

  const app = createApp({
    repos,
    llm,
    bus,
    simulator,
    chatService,
    authConfig: { jwtSecret: TEST_SECRET, bcryptRounds: 4 },
  });

  let wsUrl = null;
  if (withWs) {
    const server = http.createServer(app);
    const wsHub = createWsHub({ server, repos, bus, simulator });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    wsUrl = `ws://127.0.0.1:${port}/ws?matchId=demo`;
    cleanups.push(async () => {
      simulator.stop();
      await wsHub.close();
      bus.close();
      await new Promise((resolve) => server.close(resolve));
    });
  } else {
    cleanups.push(async () => {
      simulator.stop();
      bus.close();
    });
  }

  const userRes = await request(app).post("/api/auth/signup").send({
    name: "Ananya",
    email: "ananya@example.com",
    password: "Password123!",
  });

  return {
    app,
    repos,
    bus,
    simulator,
    wsUrl,
    token: userRes.body.token,
    user: userRes.body.user,
  };
}

function openWs(url) {
  const ws = new WebSocket(url);
  const messages = [];
  ws.on("message", (raw) => messages.push(JSON.parse(raw.toString())));
  const opened = new Promise((resolve, reject) => {
    ws.once("open", resolve);
    ws.once("error", reject);
  });
  return { ws, messages, opened };
}

function waitFor(predicate, timeoutMs = 2000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const tick = () => {
      if (predicate()) return resolve();
      if (Date.now() > deadline) return reject(new Error("Timed out"));
      setTimeout(tick, 15);
    };
    tick();
  });
}

describe("Fan Chat API, Moderation & WebSocket Broadcast", () => {
  it("accepts valid message (201), stores it, ignores spoofed userId, hides private fields, and broadcasts over /ws", async () => {
    const { app, repos, simulator, wsUrl, token, user } = await setupChatApp({
      withWs: true,
    });
    const client = openWs(wsUrl);
    await client.opened;
    await waitFor(() => client.messages.some((m) => m.type === "snapshot"));

    const res = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({
        text: "  What a clean cover drive!  ",
        userId: "spoofed-user",
        userName: "FakeName",
        role: "admin",
      });

    expect(res.status).toBe(201);
    expect(res.body.message).toMatchObject({
      matchId: "demo",
      userId: user.id,
      userName: "Ananya",
      text: "What a clean cover drive!",
    });
    expect(res.body.message.email).toBeUndefined();
    expect(res.body.message.passwordHash).toBeUndefined();

    // Stored in repository
    const stored = await repos.chat.listRecent("demo", 10);
    expect(stored).toHaveLength(1);
    expect(stored[0].text).toBe("What a clean cover drive!");

    // Broadcast to connected native WS client
    await waitFor(() => client.messages.some((m) => m.type === "chat"));
    const chatEvent = client.messages.find((m) => m.type === "chat");
    expect(chatEvent.text).toBe("What a clean cover drive!");
    expect(chatEvent.userName).toBe("Ananya");
    expect(chatEvent.email).toBeUndefined();

    // Existing simulator ball events remain unaffected
    await simulator.step();
    await waitFor(() => client.messages.some((m) => m.type === "ball" && m.seq === 1));
    client.ws.close();
  });

  it("validates empty messages (400), >280 chars (400), unauthenticated (401), and unknown match (404)", async () => {
    const { app, token } = await setupChatApp();

    const empty = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "   " });
    expect(empty.status).toBe(400);

    const tooLong = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "a".repeat(281) });
    expect(tooLong.status).toBe(400);

    const unauth = await request(app)
      .post("/api/matches/demo/chat")
      .send({ text: "hello" });
    expect(unauth.status).toBe(401);

    const missingMatch = await request(app)
      .post("/api/matches/unknown-match/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "hello" });
    expect(missingMatch.status).toBe(404);
  });

  it("enforces 5 messages per 10 seconds with 429 and Retry-After header", async () => {
    const { app, token } = await setupChatApp();

    for (let i = 1; i <= 5; i += 1) {
      const ok = await request(app)
        .post("/api/matches/demo/chat")
        .set("Authorization", `Bearer ${token}`)
        .send({ text: `Great over number ${i}!` });
      expect(ok.status).toBe(201);
    }

    const sixth = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Sixth message should be limited" });

    expect(sixth.status).toBe(429);
    expect(sixth.body.error.code).toBe("RATE_LIMITED");
    expect(Number(sixth.headers["retry-after"])).toBeGreaterThanOrEqual(1);
  });

  it("blocks abusive LLM verdict (422), does not store, and does not broadcast", async () => {
    const abusiveLlm = createStubLlm(async () => ({
      text: JSON.stringify({ allowed: false, category: "abuse" }),
    }));
    const { app, repos, wsUrl, token } = await setupChatApp({
      llm: abusiveLlm,
      withWs: true,
    });
    const client = openWs(wsUrl);
    await client.opened;
    await waitFor(() => client.messages.some((m) => m.type === "snapshot"));

    const res = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "You are awful" });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("MESSAGE_BLOCKED");

    expect(await repos.chat.listRecent("demo", 10)).toHaveLength(0);
    await new Promise((r) => setTimeout(r, 40));
    expect(client.messages.some((m) => m.type === "chat")).toBe(false);
    client.ws.close();
  });

  it("falls back to local blocklist when LLM times out or is disabled", async () => {
    const slowLlm = createStubLlm(async () => {
      throw new Error("Simulated LLM timeout");
    });
    const { app, token } = await setupChatApp({
      llm: slowLlm,
      moderationTimeoutMs: 100,
    });

    const blocked = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "What an 1d10t decision!" });
    expect(blocked.status).toBe(422);
    expect(blocked.body.error.code).toBe("MESSAGE_BLOCKED");

    const allowed = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Killer yorker from Bumrah! Great attack." });
    expect(allowed.status).toBe(201);

    // Verify `none` provider also allows clean cricket chat cleanly
    const noneSetup = await setupChatApp({
      llm: createLlmProvider({ provider: "none" }),
    });
    const noneOk = await request(noneSetup.app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${noneSetup.token}`)
      .send({ text: "Superb boundary through extra cover!" });
    expect(noneOk.status).toBe(201);
  });

  it("GET /api/matches/:id/chat returns latest 50 messages in chronological order without private fields", async () => {
    const { app, repos, user } = await setupChatApp();

    for (let i = 1; i <= 55; i += 1) {
      await repos.chat.create({
        matchId: "demo",
        userId: user.id,
        text: `msg-${i}`,
        createdAt: new Date(1_700_000_000_000 + i * 1000),
      });
    }

    const res = await request(app).get("/api/matches/demo/chat");
    expect(res.status).toBe(200);
    expect(res.body.messages).toHaveLength(50);
    expect(res.body.messages[0].text).toBe("msg-6");
    expect(res.body.messages[49].text).toBe("msg-55");
    expect(res.body.messages[0].userName).toBe("Ananya");
    expect(res.body.messages[0].email).toBeUndefined();
    expect(res.body.messages[0].passwordHash).toBeUndefined();
  });
});
