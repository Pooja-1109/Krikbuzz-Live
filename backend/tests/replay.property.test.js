import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createRingBuffer, mergeReplay } from "../src/domain/replay.js";
import { createEventBus } from "../src/events/bus.js";

// Feature: krikbuzz-live, Property 6: Reconnect replay merges without gaps or duplicates
describe("Property 6: Reconnect replay merges without gaps or duplicates", () => {
  it("merges overlapping, duplicated, and out-of-order replay/pending events in ascending unique seq order", () => {
    const ballEventArb = fc
      .integer({ min: 1, max: 40 })
      .map((seq) => ({ type: "ball", seq, marker: `b-${seq}` }));

    const pendingEventArb = fc.oneof(
      ballEventArb,
      fc.constantFrom(
        { type: "over_end", over: 0 },
        { type: "innings_end", innings: 1 },
        { type: "match_end", result: "India won" }
      )
    );

    fc.assert(
      fc.property(
        fc.array(ballEventArb, { minLength: 0, maxLength: 35 }),
        fc.array(pendingEventArb, { minLength: 0, maxLength: 25 }),
        fc.integer({ min: 0, max: 42 }),
        (replayed, pending, since) => {
          const merged = mergeReplay(replayed, pending, since);
          const mergedBalls = merged.filter((e) => e.type === "ball");
          const mergedNonBalls = merged.filter((e) => e.type !== "ball");

          const expectedSeqSet = new Set();
          for (const ev of [...replayed, ...pending]) {
            if (ev.type === "ball" && ev.seq > since) {
              expectedSeqSet.add(ev.seq);
            }
          }
          const expectedSeqs = [...expectedSeqSet].sort((a, b) => a - b);

          expect(mergedBalls.map((e) => e.seq)).toEqual(expectedSeqs);

          // Ensure strictly increasing unique seq values
          for (let i = 1; i < mergedBalls.length; i += 1) {
            expect(mergedBalls[i].seq).toBeGreaterThan(mergedBalls[i - 1].seq);
          }

          // Non-ball pending events follow after replay balls
          const expectedNonBalls = pending.filter((e) => e.type !== "ball");
          expect(mergedNonBalls).toEqual(expectedNonBalls);
          expect(merged.slice(0, mergedBalls.length)).toEqual(mergedBalls);
        }
      ),
      { numRuns: 150 }
    );
  });

  it("handles empty/nullish inputs safely", () => {
    expect(mergeReplay([], [], 0)).toEqual([]);
    expect(mergeReplay(null, undefined, 5)).toEqual([]);
  });
});

describe("Ring buffer", () => {
  it("evicts oldest items at capacity and flags fallback when since precedes oldest seq", () => {
    const rb = createRingBuffer(3);
    rb.push("demo", { type: "ball", seq: 1 });
    rb.push("demo", { type: "ball", seq: 2 });
    rb.push("demo", { type: "ball", seq: 3 });
    rb.push("demo", { type: "ball", seq: 4 });
    rb.push("demo", { type: "ball", seq: 4 }); // duplicate ignored

    expect(rb.size("demo")).toBe(3);
    expect(rb.getOldestSeq("demo")).toBe(2);
    expect(rb.getLatestSeq("demo")).toBe(4);

    const exactHit = rb.getSince("demo", 1);
    expect(exactHit.needsFallback).toBe(false);
    expect(exactHit.balls.map((b) => b.seq)).toEqual([2, 3, 4]);

    const gapHit = rb.getSince("demo", 0);
    expect(gapHit.needsFallback).toBe(true);
    expect(gapHit.balls.map((b) => b.seq)).toEqual([2, 3, 4]);

    const unknownMatch = rb.getSince("missing", 0);
    expect(unknownMatch.needsFallback).toBe(true);
    expect(unknownMatch.balls).toEqual([]);
  });
});

describe("Local event bus", () => {
  it("delivers events to multiple subscribers and cleans up on unsubscribe/close", () => {
    const bus = createEventBus();
    const a = [];
    const b = [];
    const unsubA = bus.subscribe((matchId, ev) => a.push({ matchId, ev }));
    bus.subscribe((matchId, ev) => b.push({ matchId, ev }));

    bus.publish("demo", { type: "ball", seq: 1 });
    unsubA();
    bus.publish("demo", { type: "ball", seq: 2 });

    expect(a).toHaveLength(1);
    expect(b).toHaveLength(2);
    expect(bus.listenerCount()).toBe(1);

    bus.close();
    expect(bus.listenerCount()).toBe(0);
  });
});
