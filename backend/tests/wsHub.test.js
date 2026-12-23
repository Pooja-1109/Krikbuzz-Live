import http from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { createApp } from "../src/app.js";
import { createRng } from "../src/domain/deliveryGenerator.js";
import { createEventBus } from "../src/events/bus.js";
import { createMemoryRepos } from "../src/repositories/index.js";
import { createSimulator } from "../src/services/simulator.js";
import { createWsHub } from "../src/socket/hub.js";

const cleanups = [];

afterEach(async () => {
  while (cleanups.length > 0) {
    const fn = cleanups.pop();
    await fn();
  }
});

async function startTestServer({
  oversLimit = 2,
  intervalMs = 200,
  ringBufferCapacity = 1000,
  heartbeatIntervalMs = 25000,
} = {}) {
  const repos = createMemoryRepos();
  const bus = createEventBus();
  const simulator = createSimulator({
    repos,
    bus,
    matchId: "demo",
    oversLimit,
    intervalMs,
    autoRestart: true,
    rng: createRng(17),
  });

  const app = createApp({ repos, bus, simulator });
  const server = http.createServer(app);
  const wsHub = createWsHub({
    server,
    repos,
    bus,
    simulator,
    ringBufferCapacity,
    heartbeatIntervalMs,
  });

  await simulator.boot();

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseUrl = `ws://127.0.0.1:${port}/ws`;

  cleanups.push(async () => {
    simulator.stop();
    await wsHub.close();
    bus.close();
    await new Promise((resolve) => server.close(resolve));
  });

  return { repos, bus, simulator, wsHub, server, baseUrl };
}

function connectWs(url) {
  const ws = new WebSocket(url);
  const messages = [];

  ws.on("message", (raw) => {
    messages.push(JSON.parse(raw.toString()));
  });

  const opened = new Promise((resolve, reject) => {
    ws.once("open", resolve);
    ws.once("error", reject);
  });

  const closed = new Promise((resolve) => {
    ws.once("close", (code, reason) => resolve({ code, reason: reason.toString() }));
  });

  return { ws, messages, opened, closed };
}

function waitFor(predicate, timeoutMs = 2000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const check = () => {
      if (predicate()) return resolve();
      if (Date.now() > deadline) return reject(new Error("Timed out waiting for condition"));
      setTimeout(check, 15);
    };
    check();
  });
}

describe("Native WebSocket Hub (/ws)", () => {
  it("sends initial snapshot without since and streams subsequent live balls", async () => {
    const { simulator, baseUrl } = await startTestServer();
    await simulator.step();
    await simulator.step();

    const client = connectWs(`${baseUrl}?matchId=demo`);
    await client.opened;
    await waitFor(() => client.messages.length >= 1);

    expect(client.messages[0].type).toBe("snapshot");
    expect(client.messages[0].matchId).toBe("demo");
    expect(client.messages[0].lastSeq).toBe(2);
    expect(client.messages[0].scoreboard.lastSeq).toBe(2);

    await simulator.step();
    await waitFor(() => client.messages.some((m) => m.type === "ball" && m.seq === 3));

    const balls = client.messages.filter((m) => m.type === "ball");
    expect(balls.map((b) => b.seq)).toEqual([3]);
    client.ws.close();
  });

  it("replays all deliveries with since=0 in ascending sequence order", async () => {
    const { simulator, baseUrl } = await startTestServer();
    await simulator.step();
    await simulator.step();
    await simulator.step();

    const client = connectWs(`${baseUrl}?matchId=demo&since=0`);
    await client.opened;
    await waitFor(() => client.messages.filter((m) => m.type === "ball").length === 3);

    const seqs = client.messages.filter((m) => m.type === "ball").map((b) => b.seq);
    expect(seqs).toEqual([1, 2, 3]);
    client.ws.close();
  });

  it("replays only later events for non-zero since before live events without duplicates", async () => {
    const { simulator, baseUrl } = await startTestServer();
    await simulator.step();
    await simulator.step();
    await simulator.step();
    await simulator.step();

    const client = connectWs(`${baseUrl}?matchId=demo&since=2`);
    await client.opened;
    await waitFor(() => client.messages.filter((m) => m.type === "ball").length === 2);

    await simulator.step();
    await simulator.step();
    await waitFor(() => client.messages.filter((m) => m.type === "ball").length === 4);

    const seqs = client.messages.filter((m) => m.type === "ball").map((b) => b.seq);
    expect(seqs).toEqual([3, 4, 5, 6]);
    expect(new Set(seqs).size).toBe(seqs.length);
    client.ws.close();
  });

  it("falls back to repository when since is older than the ring buffer", async () => {
    const { simulator, baseUrl, wsHub } = await startTestServer({ ringBufferCapacity: 2 });
    for (let i = 0; i < 5; i += 1) {
      await simulator.step();
    }
    expect(wsHub.ringBuffer.size("demo")).toBe(2);
    expect(wsHub.ringBuffer.getOldestSeq("demo")).toBe(4);

    const client = connectWs(`${baseUrl}?matchId=demo&since=1`);
    await client.opened;
    await waitFor(() => client.messages.filter((m) => m.type === "ball").length === 4);

    const seqs = client.messages.filter((m) => m.type === "ball").map((b) => b.seq);
    expect(seqs).toEqual([2, 3, 4, 5]);
    client.ws.close();
  });

  it("closes with 4404 for missing or unknown matchId and 4400 for invalid since", async () => {
    const { baseUrl } = await startTestServer();

    const missingMatch = connectWs(baseUrl);
    const missingClose = await missingMatch.closed;
    expect(missingClose.code).toBe(4404);

    const unknownMatch = connectWs(`${baseUrl}?matchId=nonexistent`);
    const unknownClose = await unknownMatch.closed;
    expect(unknownClose.code).toBe(4404);

    const badSince = connectWs(`${baseUrl}?matchId=demo&since=-5`);
    const badClose = await badSince.closed;
    expect(badClose.code).toBe(4400);

    const alphaSince = connectWs(`${baseUrl}?matchId=demo&since=abc`);
    const alphaClose = await alphaSince.closed;
    expect(alphaClose.code).toBe(4400);
  });

  it("delivers automatic simulator ticks to connected clients and survives disconnects/reconnects", async () => {
    const { simulator, baseUrl, wsHub } = await startTestServer({ intervalMs: 120 });

    const c1 = connectWs(`${baseUrl}?matchId=demo`);
    const c2 = connectWs(`${baseUrl}?matchId=demo`);
    await Promise.all([c1.opened, c2.opened]);

    await simulator.start();
    await waitFor(() => c1.messages.filter((m) => m.type === "ball").length >= 2, 2000);

    // Disconnect c1 — c2 must keep receiving live balls uninterrupted
    const lastSeenByC1 = Math.max(
      ...c1.messages.filter((m) => m.type === "ball").map((b) => b.seq)
    );
    c1.ws.close();
    await c1.closed;

    await waitFor(
      () => c2.messages.filter((m) => m.type === "ball").length >= lastSeenByC1 + 2,
      2000
    );

    // Reconnect c1 with since = lastSeenByC1 — zero gaps, zero duplicates
    const c1Re = connectWs(`${baseUrl}?matchId=demo&since=${lastSeenByC1}`);
    await c1Re.opened;
    await waitFor(() => c1Re.messages.filter((m) => m.type === "ball").length >= 2, 2000);
    simulator.stop();

    const replayedSeqs = c1Re.messages.filter((m) => m.type === "ball").map((b) => b.seq);
    expect(replayedSeqs[0]).toBe(lastSeenByC1 + 1);
    for (let i = 1; i < replayedSeqs.length; i += 1) {
      expect(replayedSeqs[i]).toBe(replayedSeqs[i - 1] + 1);
    }

    c2.ws.close();
    c1Re.ws.close();
    await waitFor(() => wsHub.getClientCount() === 0, 1000);
  });

  it("closes all open sockets cleanly on hub shutdown", async () => {
    const { baseUrl, wsHub } = await startTestServer();
    const client = connectWs(`${baseUrl}?matchId=demo`);
    await client.opened;
    expect(wsHub.getClientCount("demo")).toBe(1);

    await wsHub.close();
    const closeInfo = await client.closed;
    expect(closeInfo.code).toBe(1001);
    expect(wsHub.getClientCount()).toBe(0);
  });
});
