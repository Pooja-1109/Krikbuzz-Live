import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  buildCommentaryInput,
  checkCommentary,
  MAX_COMMENTARY_LENGTH,
  templateLine,
  validateCommentary,
} from "../src/domain/commentary.js";
import { createEventBus } from "../src/events/bus.js";
import { createMemoryRepos } from "../src/repositories/index.js";
import { createCommentaryService } from "../src/services/commentaryService.js";
import { createStubLlm } from "../src/services/llm/provider.js";

const ballEventArb = fc
  .record({
    seq: fc.integer({ min: 1, max: 500 }),
    over: fc.integer({ min: 0, max: 19 }),
    ball: fc.integer({ min: 0, max: 5 }),
    batter: fc.constantFrom("R. Sharma", "S. Yadav", "H. Pandya", "T. Head"),
    bowler: fc.constantFrom("P. Cummins", "M. Starc", "J. Bumrah", "A. Zampa"),
    kind: fc.constantFrom("dot", "single", "two", "four", "six", "wide", "noball", "wicket"),
    score: fc.integer({ min: 0, max: 240 }),
    wickets: fc.integer({ min: 0, max: 10 }),
    target: fc.option(fc.integer({ min: 50, max: 250 }), { nil: null }),
  })
  .map(({ seq, over, ball, batter, bowler, kind, score, wickets, target }) => {
    const base = {
      type: "ball",
      matchId: "demo",
      seq,
      over,
      ball,
      display: `${over}.${ball}`,
      batter,
      bowler,
      runs: 0,
      runsBat: 0,
      extras: { type: null, runs: 0 },
      wicket: null,
      scoreboard: { runs: score, wickets, target },
    };

    if (kind === "single") return { ...base, runs: 1, runsBat: 1 };
    if (kind === "two") return { ...base, runs: 2, runsBat: 2 };
    if (kind === "four") return { ...base, runs: 4, runsBat: 4 };
    if (kind === "six") return { ...base, runs: 6, runsBat: 6 };
    if (kind === "wide") return { ...base, extras: { type: "wide", runs: 1 } };
    if (kind === "noball") return { ...base, extras: { type: "noball", runs: 1 } };
    if (kind === "wicket")
      return { ...base, wicket: { kind: "caught", playerOut: batter } };
    return base;
  });

const llmOutputArb = fc.oneof(
  fc.constant(""),
  fc.constant("a".repeat(200)),
  fc.constant("Good ball. Another sentence follows."),
  fc.constant("OUT! Bowled him cleanly for a huge wicket!"),
  fc.constant("Smashed for a massive SIX into the crowd!"),
  fc.constant("Crisp FOUR racing to the boundary!"),
  fc.constant("That takes his career tally to 9999 runs!"),
  fc.constant("No run, a quiet dot ball."),
  fc.constant("Solid shot right off the middle."),
  fc.constant(null)
);

// Feature: krikbuzz-live, Property 15: Commentary is consistent with the delivery
describe("Property 15: Commentary is consistent with the delivery", () => {
  it("always produces a valid single sentence <= 160 chars matching delivery facts", async () => {
    await fc.assert(
      fc.asyncProperty(
        ballEventArb,
        llmOutputArb,
        fc.boolean(),
        async (ballEvent, llmText, shouldThrow) => {
          const repos = createMemoryRepos();
          const bus = createEventBus();
          const emitted = [];
          bus.subscribe((_m, ev) => {
            if (ev.type === "commentary") emitted.push(ev);
          });

          const llm = createStubLlm(async () => {
            if (shouldThrow) throw new Error("Provider error");
            return { text: llmText };
          });

          const service = createCommentaryService({
            repos,
            llm,
            bus,
            timeoutMs: 200,
          });
          service.attachToBus();

          bus.publish("demo", ballEvent);
          await new Promise((r) => setTimeout(r, 5));
          service.stop();
          bus.close();

          expect(emitted).toHaveLength(1);
          const line = emitted[0].text;
          expect(line.length).toBeGreaterThan(0);
          expect(line.length).toBeLessThanOrEqual(MAX_COMMENTARY_LENGTH);
          expect(checkCommentary(line, ballEvent)).toEqual({
            valid: true,
            reason: null,
          });
          expect(validateCommentary(templateLine(ballEvent), ballEvent)).toBe(true);
        }
      ),
      { numRuns: 150 }
    );
  });
});

describe("Commentary validation & bounded queue", () => {
  it("rejects invented wickets, wrong boundaries, unsupported numbers, and multi-sentence outputs", () => {
    const dotBall = {
      seq: 1,
      display: "0.1",
      bowler: "P. Cummins",
      batter: "R. Sharma",
      runs: 0,
      extras: { type: null, runs: 0 },
      wicket: null,
      scoreboard: { runs: 0, wickets: 0, target: null },
    };

    expect(validateCommentary("", dotBall)).toBe(false);
    expect(validateCommentary("x".repeat(161), dotBall)).toBe(false);
    expect(validateCommentary("Defended well. Next ball soon.", dotBall)).toBe(false);
    expect(validateCommentary("Big wicket fallen!", dotBall)).toBe(false);
    expect(validateCommentary("Driven for FOUR!", dotBall)).toBe(false);
    expect(validateCommentary("Hits a huge SIX!", dotBall)).toBe(false);
    expect(validateCommentary("14 runs scored already.", dotBall)).toBe(false);
    expect(validateCommentary("R. Sharma defends 0.1 calmly.", dotBall)).toBe(true);

    const input = buildCommentaryInput(dotBall);
    expect(Object.keys(input).sort()).toEqual([
      "batter",
      "bowler",
      "display",
      "extras",
      "runs",
      "score",
      "wicket",
      "wickets",
    ]);
  });

  it("caps pending queue at maxQueueSize and falls back oldest dropped job to template", async () => {
    const repos = createMemoryRepos();
    const bus = createEventBus();
    const emitted = [];
    bus.subscribe((_m, ev) => {
      if (ev.type === "commentary") emitted.push(ev);
    });

    let activeCalls = 0;
    let maxActiveSeen = 0;
    const resolvers = [];

    const llm = createStubLlm(() => {
      activeCalls += 1;
      maxActiveSeen = Math.max(maxActiveSeen, activeCalls);
      return new Promise((resolve) => {
        resolvers.push(() => {
          activeCalls -= 1;
          resolve({ text: "Crisp defensive stroke back to the bowler." });
        });
      });
    });

    const service = createCommentaryService({
      repos,
      llm,
      bus,
      concurrency: 2,
      maxQueueSize: 3,
      timeoutMs: 2000,
    });
    service.attachToBus();

    // Publish 7 balls while first 2 LLM calls stay pending -> oldest queued jobs drop to template!
    for (let seq = 1; seq <= 7; seq += 1) {
      bus.publish("demo", {
        type: "ball",
        matchId: "demo",
        seq,
        display: `0.${seq % 6}`,
        bowler: "P. Cummins",
        batter: "R. Sharma",
        runs: 0,
        extras: { type: null, runs: 0 },
        wicket: null,
        scoreboard: { runs: 0, wickets: 0 },
      });
    }

    expect(maxActiveSeen).toBe(2);
    expect(service.getStats().pending).toBe(3);

    // Release all pending LLM calls cleanly
    while (resolvers.length > 0 || service.getStats().active > 0) {
      const done = resolvers.shift();
      if (done) done();
      await new Promise((r) => setTimeout(r, 10));
    }

    service.stop();
    bus.close();

    // Every single delivery 1..7 gets exactly one commentary event (2 dropped -> template)
    expect(emitted).toHaveLength(7);
    expect(new Set(emitted.map((e) => e.seq)).size).toBe(7);
    expect(emitted.some((e) => e.source === "template")).toBe(true);
    expect(emitted.some((e) => e.source === "llm")).toBe(true);
  });
});
