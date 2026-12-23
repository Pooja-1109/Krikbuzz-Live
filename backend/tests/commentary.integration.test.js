import http from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { createApp } from "../src/app.js";
import { createRng } from "../src/domain/deliveryGenerator.js";
import { createEventBus } from "../src/events/bus.js";
import { createMemoryRepos } from "../src/repositories/index.js";
import { createCommentaryService } from "../src/services/commentaryService.js";
import { createStubLlm } from "../src/services/llm/provider.js";
import { createSimulator } from "../src/services/simulator.js";
import { createWsHub } from "../src/socket/hub.js";

const cleanups = [];

afterEach(async () => {
  while (cleanups.length > 0) {
    await cleanups.pop()();
  }
});

function waitFor(predicate, timeoutMs = 2000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const check = () => {
      if (predicate()) return resolve();
      if (Date.now() > deadline) return reject(new Error("Timed out"));
      setTimeout(check, 15);
    };
    check();
  });
}

describe("Non-blocking AI commentary integration (/ws)", () => {
  it("delivers ball within 1 s even when stub LLM waits 5 s, then publishes and stores template commentary", async () => {
    const repos = createMemoryRepos();
    const bus = createEventBus();
    const pendingTimers = [];

    // Stub LLM simulating a real 5-second stall
    const slowLlm = createStubLlm(
      () =>
        new Promise((resolve) => {
          const t = setTimeout(
            () => resolve({ text: "Too late commentary." }),
            5000
          );
          if (typeof t.unref === "function") t.unref();
          pendingTimers.push(t);
        })
    );

    const simulator = createSimulator({
      repos,
      bus,
      matchId: "demo",
      oversLimit: 5,
      rng: createRng(11),
    });
    const commentaryService = createCommentaryService({
      repos,
      llm: slowLlm,
      bus,
      timeoutMs: 250, // Fast timeout cap so test suite finishes quickly while proving 5s stall handling
    });
    commentaryService.attachToBus();

    const app = createApp({ repos, llm: slowLlm, bus, simulator });
    const server = http.createServer(app);
    const wsHub = createWsHub({ server, repos, bus, simulator });

    await simulator.boot();
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=demo`);
    const messages = [];
    ws.on("message", (raw) => messages.push(JSON.parse(raw.toString())));

    cleanups.push(async () => {
      for (const t of pendingTimers) clearTimeout(t);
      simulator.stop();
      commentaryService.stop();
      ws.close();
      await wsHub.close();
      bus.close();
      await new Promise((resolve) => server.close(resolve));
    });

    await new Promise((resolve) => ws.once("open", resolve));
    await waitFor(() => messages.some((m) => m.type === "snapshot"));

    // Ball 1 must reach WS client in well under 1 second despite 5s LLM stall
    const t0 = Date.now();
    await simulator.step();
    await waitFor(() => messages.some((m) => m.type === "ball" && m.seq === 1));
    const ballLatency = Date.now() - t0;
    expect(ballLatency).toBeLessThan(1000);

    // Ball 2 must not be blocked by Ball 1's stalled LLM call
    await simulator.step();
    await waitFor(() => messages.some((m) => m.type === "ball" && m.seq === 2));

    // Template commentary must follow after timeout for both balls
    await waitFor(
      () =>
        messages.filter((m) => m.type === "commentary").length === 2,
      2000
    );

    const comm1 = messages.find((m) => m.type === "commentary" && m.seq === 1);
    expect(comm1.matchId).toBe("demo");
    expect(comm1.source).toBe("template");
    expect(comm1.text.length).toBeGreaterThan(0);

    const stored = await repos.deliveries.listSince("demo", 0);
    expect(stored[0].commentary).toBe(comm1.text);
  });

  it("publishes and stores validated AI commentary when LLM responds quickly", async () => {
    const repos = createMemoryRepos();
    const bus = createEventBus();

    const fastLlm = createStubLlm(async ({ user }) => {
      const data = JSON.parse(user);
      if (data.wicket) {
        return { text: `${data.bowler} strikes as ${data.wicket.playerOut} departs!` };
      }
      if (data.runs === 6) {
        return { text: `${data.batter} smashes a towering SIX off ${data.bowler}!` };
      }
      if (data.runs === 4) {
        return { text: `${data.batter} drives ${data.bowler} cleanly for FOUR!` };
      }
      return { text: `${data.bowler} bowls tight to ${data.batter}.` };
    });

    const simulator = createSimulator({
      repos,
      bus,
      matchId: "demo",
      oversLimit: 5,
      rng: createRng(21),
    });
    const commentaryService = createCommentaryService({
      repos,
      llm: fastLlm,
      bus,
      timeoutMs: 1000,
    });
    commentaryService.attachToBus();

    const app = createApp({ repos, llm: fastLlm, bus, simulator });
    const server = http.createServer(app);
    const wsHub = createWsHub({ server, repos, bus, simulator });

    await simulator.boot();
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=demo`);
    const messages = [];
    ws.on("message", (raw) => messages.push(JSON.parse(raw.toString())));

    cleanups.push(async () => {
      simulator.stop();
      commentaryService.stop();
      ws.close();
      await wsHub.close();
      bus.close();
      await new Promise((resolve) => server.close(resolve));
    });

    await new Promise((resolve) => ws.once("open", resolve));
    await waitFor(() => messages.some((m) => m.type === "snapshot"));

    await simulator.step();
    await waitFor(() => messages.some((m) => m.type === "commentary" && m.seq === 1));

    const comm = messages.find((m) => m.type === "commentary" && m.seq === 1);
    expect(comm.source).toBe("llm");
    const stored = await repos.deliveries.listSince("demo", 0);
    expect(stored[0].commentary).toBe(comm.text);
  });
});
