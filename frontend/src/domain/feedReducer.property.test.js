import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createInitialFeedState, feedReducer } from "./feedReducer.js";

function makeBall(seq) {
  return {
    type: "ball",
    seq,
    matchId: "demo",
    cycle: 1,
    innings: 1,
    over: Math.floor((seq - 1) / 6),
    ball: ((seq - 1) % 6) + 1,
    display: `${Math.floor((seq - 1) / 6)}.${((seq - 1) % 6) + 1}`,
    batter: "R. Sharma",
    bowler: "M. Starc",
    runs: seq % 4 === 0 ? 4 : 1,
    extras: { type: null, runs: 0 },
    wicket: null,
    scoreboard: {
      battingTeam: "India",
      runs: seq,
      wickets: 0,
      overs: `${Math.floor(seq / 6)}.${seq % 6}`,
    },
  };
}

// Feature: krikbuzz-live, Property 7: Client feed applies each ball once and in order
describe("Property 7: Client feed applies each ball once and in order", () => {
  it("applies sequential balls once, ignores duplicates/older, detects gaps, and merges replay cleanly", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 30 }),
        fc.array(fc.integer({ min: 1, max: 30 }), { minLength: 1, maxLength: 60 }),
        (totalBalls, deliveryOrder) => {
          const allBalls = Array.from({ length: totalBalls }, (_, i) =>
            makeBall(i + 1)
          );

          // Simulate messy WS arrival (duplicates, out-of-order, gaps)
          let state = createInitialFeedState();
          for (const seq of deliveryOrder) {
            state = feedReducer(state, { type: "WS_EVENT", event: allBalls[seq - 1] });
          }

          // Invariant 1: applied balls are strictly contiguous 1..lastSeq with zero duplicates
          const appliedSeqs = state.balls.map((b) => b.seq);
          expect(appliedSeqs).toEqual(
            Array.from({ length: state.lastSeq }, (_, i) => i + 1)
          );

          // Simulate REST replay gap fill covering any remaining deliveries
          if (state.gapNeededFrom !== null || state.lastSeq < totalBalls) {
            const since = state.lastSeq;
            const replay = allBalls.filter((b) => b.seq > since);
            state = feedReducer(state, { type: "REPLAY_LOADED", balls: replay });
          }

          // Invariant 2: final state equals clean sequential application of 1..totalBalls
          let expected = createInitialFeedState();
          for (const b of allBalls) {
            expected = feedReducer(expected, { type: "WS_EVENT", event: b });
          }

          expect(state.lastSeq).toBe(totalBalls);
          expect(state.balls.map((b) => b.seq)).toEqual(expected.balls.map((b) => b.seq));
          expect(state.scoreboard).toEqual(expected.scoreboard);
          expect(state.gapNeededFrom).toBeNull();
          expect(state.pendingBalls).toHaveLength(0);
        }
      ),
      { numRuns: 150 }
    );
  });

  it("attaches commentary to the matching delivery sequence without duplicating balls", () => {
    let state = createInitialFeedState();
    state = feedReducer(state, { type: "WS_EVENT", event: makeBall(1) });
    state = feedReducer(state, {
      type: "WS_EVENT",
      event: { type: "commentary", seq: 1, text: "Crisp shot!" },
    });
    state = feedReducer(state, { type: "WS_EVENT", event: makeBall(1) }); // duplicate

    expect(state.balls).toHaveLength(1);
    expect(state.balls[0].commentary).toBe("Crisp shot!");
  });
});
