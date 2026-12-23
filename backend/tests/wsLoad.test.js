import http from "node:http";
import { describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { createApp } from "../src/app.js";
import { createRng } from "../src/domain/deliveryGenerator.js";
import { createEventBus } from "../src/events/bus.js";
import { createMemoryRepos } from "../src/repositories/index.js";
import { createSimulator } from "../src/services/simulator.js";
import { createWsHub } from "../src/socket/hub.js";

const CLIENT_COUNT = 50;
const BALL_COUNT = 20;
const MAX_LATENCY_MS = 1000;

describe("50-client WebSocket load test", () => {
  it(
    "delivers every ball event to 50 concurrent clients within 1 second with zero gaps or duplicates",
    async () => {
      const startedAt = Date.now();
      const externalUrl = process.env.LOAD_URL;

      let cleanup = async () => {};
      let wsUrl = externalUrl;
      let publishedTimes = new Map();
      let publishBall = null;

      if (!externalUrl) {
        const repos = createMemoryRepos();
        const bus = createEventBus();
        const simulator = createSimulator({
          repos,
          bus,
          matchId: "demo",
          oversLimit: 10,
          intervalMs: 2500,
          autoRestart: true,
          rng: createRng(2026),
        });
        const app = createApp({ repos, bus, simulator });
        const server = http.createServer(app);
        const wsHub = createWsHub({ server, repos, bus, simulator });

        await simulator.boot();
        await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
        const { port } = server.address();
        wsUrl = `ws://127.0.0.1:${port}/ws?matchId=demo`;

        bus.subscribe((_matchId, event) => {
          if (event.type === "ball" && !publishedTimes.has(event.seq)) {
            publishedTimes.set(event.seq, Date.now());
          }
        });

        publishBall = () => simulator.step();
        cleanup = async () => {
          simulator.stop();
          await wsHub.close();
          bus.close();
          await new Promise((resolve) => server.close(resolve));
        };
      }

      const clients = [];
      const latencies = [];
      let duplicateCount = 0;

      try {
        for (let i = 0; i < CLIENT_COUNT; i += 1) {
          const ws = new WebSocket(wsUrl);
          const clientState = { ws, receivedSeqs: [], seen: new Set(), snapshotReady: false };

          ws.on("message", (raw) => {
            const receivedAt = Date.now();
            const msg = JSON.parse(raw.toString());
            if (msg.type === "snapshot") {
              clientState.snapshotReady = true;
              return;
            }
            if (msg.type === "ball") {
              if (clientState.seen.has(msg.seq)) {
                duplicateCount += 1;
                return;
              }
              clientState.seen.add(msg.seq);
              clientState.receivedSeqs.push(msg.seq);
              const sentAt = publishedTimes.get(msg.seq) ?? Date.parse(msg.createdAt);
              if (Number.isFinite(sentAt)) {
                latencies.push(Math.max(0, receivedAt - sentAt));
              }
            }
          });

          clients.push(clientState);
        }

        await Promise.all(
          clients.map(
            (c) =>
              new Promise((resolve, reject) => {
                c.ws.once("open", resolve);
                c.ws.once("error", reject);
              })
          )
        );

        // Wait for all 50 snapshots before publishing test balls
        const waitForSnapshots = async () => {
          const deadline = Date.now() + 5000;
          while (Date.now() < deadline) {
            if (clients.every((c) => c.snapshotReady)) return;
            await new Promise((r) => setTimeout(r, 15));
          }
          throw new Error("Timed out waiting for initial snapshots from all 50 clients");
        };
        await waitForSnapshots();

        if (publishBall) {
          for (let b = 0; b < BALL_COUNT; b += 1) {
            await publishBall();
            await new Promise((r) => setTimeout(r, 35));
          }
        }

        const expectedMinBalls = externalUrl ? 1 : BALL_COUNT;
        const deadline = Date.now() + (externalUrl ? 15000 : 5000);
        while (Date.now() < deadline) {
          if (clients.every((c) => c.receivedSeqs.length >= expectedMinBalls)) {
            break;
          }
          await new Promise((r) => setTimeout(r, 20));
        }

        const missingPerClient = clients.map((c) =>
          Math.max(0, expectedMinBalls - c.receivedSeqs.length)
        );
        const totalMissing = missingPerClient.reduce((acc, n) => acc + n, 0);
        const maxLatency = latencies.length ? Math.max(...latencies) : 0;
        const minLatency = latencies.length ? Math.min(...latencies) : 0;
        const avgLatency = latencies.length
          ? Number((latencies.reduce((a, b) => a + b, 0) / latencies.length).toFixed(2))
          : 0;
        const durationMs = Date.now() - startedAt;

        console.log(
          "WS_LOAD_METRICS:",
          JSON.stringify({
            target: externalUrl ? "LOAD_URL" : "local",
            clients: clients.length,
            eventsPublished: externalUrl ? "external" : BALL_COUNT,
            minReceivedPerClient: Math.min(...clients.map((c) => c.receivedSeqs.length)),
            maxReceivedPerClient: Math.max(...clients.map((c) => c.receivedSeqs.length)),
            totalMissing,
            duplicateCount,
            minLatencyMs: minLatency,
            avgLatencyMs: avgLatency,
            maxLatencyMs: maxLatency,
            durationMs,
          })
        );

        expect(clients).toHaveLength(CLIENT_COUNT);
        expect(totalMissing).toBe(0);
        expect(duplicateCount).toBe(0);
        expect(maxLatency).toBeLessThan(MAX_LATENCY_MS);
      } finally {
        for (const c of clients) {
          try {
            c.ws.close();
          } catch {
            c.ws.terminate();
          }
        }
        await cleanup();
      }
    },
    30000
  );
});
