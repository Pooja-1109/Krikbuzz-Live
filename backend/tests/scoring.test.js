import { describe, expect, it } from "vitest";
import {
  applyDelivery,
  foldDeliveries,
  initialState,
  inningsOver,
  oversDisplay,
  runRate,
  startNextInnings,
} from "../src/domain/scoring.js";

const BASE_MATCH = { id: "demo", teamA: "India", teamB: "Australia", oversLimit: 2 };

function ball(overrides = {}) {
  return {
    seq: 1,
    innings: 1,
    over: 0,
    batter: "S. Yadav",
    nonStriker: "H. Pandya",
    bowler: "P. Cummins",
    runsBat: 0,
    extrasType: null,
    extrasRuns: 0,
    isWicket: false,
    dismissal: null,
    playerOut: null,
    ...overrides,
  };
}

describe("Cricket scoring engine — unit tests", () => {
  it("formats overs and run rate safely including before first legal delivery", () => {
    expect(oversDisplay(0)).toBe("0.0");
    expect(oversDisplay(5)).toBe("0.5");
    expect(oversDisplay(6)).toBe("1.0");
    expect(oversDisplay(92)).toBe("15.2");
    expect(runRate(0, 0)).toBe("0.00");
    expect(runRate(12, 6)).toBe("12.00");
    expect(runRate(148, 92)).toBe("9.65");
  });

  it("handles wides, no-balls, byes, and leg-byes according to cricket laws", () => {
    let state = initialState(BASE_MATCH);

    // Wide (1 extra) — does NOT count as legal ball or ball faced, charged to bowler
    state = applyDelivery(state, ball({ seq: 1, extrasType: "wide", extrasRuns: 1 }));
    expect(state.runs).toBe(1);
    expect(state.legalBalls).toBe(0);
    expect(state.overs).toBe("0.0");
    expect(state.batters["S. Yadav"].balls).toBe(0);
    expect(state.bowlers["P. Cummins"].runsConceded).toBe(1);
    expect(state.bowlers["P. Cummins"].legalBalls).toBe(0);

    // No-ball + FOUR off the bat — 5 total runs, illegal ball, batter gets 4 & 1 ball faced
    state = applyDelivery(
      state,
      ball({ seq: 2, runsBat: 4, extrasType: "noball", extrasRuns: 1 })
    );
    expect(state.runs).toBe(6);
    expect(state.legalBalls).toBe(0);
    expect(state.batters["S. Yadav"].runs).toBe(4);
    expect(state.batters["S. Yadav"].balls).toBe(1);
    expect(state.batters["S. Yadav"].fours).toBe(1);
    expect(state.bowlers["P. Cummins"].runsConceded).toBe(6);

    // Bye (2) — legal ball, NOT charged to bowler, batter faces 1 ball
    state = applyDelivery(state, ball({ seq: 3, extrasType: "bye", extrasRuns: 2 }));
    expect(state.runs).toBe(8);
    expect(state.legalBalls).toBe(1);
    expect(state.bowlers["P. Cummins"].runsConceded).toBe(6);
    expect(state.bowlers["P. Cummins"].legalBalls).toBe(1);

    // Leg-bye (1) — legal ball, NOT charged to bowler, odd run rotates strike
    state = applyDelivery(state, ball({ seq: 4, extrasType: "legbye", extrasRuns: 1 }));
    expect(state.runs).toBe(9);
    expect(state.legalBalls).toBe(2);
    expect(state.bowlers["P. Cummins"].runsConceded).toBe(6);
    expect(state.striker).toBe("H. Pandya");
    expect(state.extras).toEqual({ total: 5, wide: 1, noball: 1, bye: 2, legbye: 1 });
  });

  it("handles wickets, run-outs, and retirements accurately", () => {
    let state = initialState(BASE_MATCH);

    // Caught — counts as innings wicket AND bowler wicket
    state = applyDelivery(
      state,
      ball({ seq: 1, isWicket: true, dismissal: "caught", playerOut: "S. Yadav" })
    );
    expect(state.wickets).toBe(1);
    expect(state.bowlers["P. Cummins"].wickets).toBe(1);
    expect(state.batters["S. Yadav"].out).toBe(true);

    // Run-out — counts as innings wicket, NOT credited to bowler
    state = applyDelivery(
      state,
      ball({
        seq: 2,
        batter: "R. Sharma",
        nonStriker: "H. Pandya",
        isWicket: true,
        dismissal: "runout",
        playerOut: "H. Pandya",
      })
    );
    expect(state.wickets).toBe(2);
    expect(state.bowlers["P. Cummins"].wickets).toBe(1);
    expect(state.batters["H. Pandya"].out).toBe(true);

    // Retired — NOT counted in innings wickets or bowler wickets
    state = applyDelivery(
      state,
      ball({
        seq: 3,
        batter: "R. Sharma",
        isWicket: true,
        dismissal: "retired",
        playerOut: "R. Sharma",
      })
    );
    expect(state.wickets).toBe(2);
    expect(state.bowlers["P. Cummins"].wickets).toBe(1);
  });

  it("rotates strike on odd runs and swaps again at end of over", () => {
    let state = initialState(BASE_MATCH);

    // Ball 1: single swaps Yadav -> Pandya
    state = applyDelivery(state, ball({ seq: 1, runsBat: 1 }));
    expect(state.striker).toBe("H. Pandya");

    // Balls 2-5: dot balls by Pandya
    for (let i = 2; i <= 5; i += 1) {
      state = applyDelivery(
        state,
        ball({ seq: i, batter: "H. Pandya", nonStriker: "S. Yadav", runsBat: 0 })
      );
    }

    // Ball 6: single swaps Pandya -> Yadav, then over-end swap returns Yadav -> Pandya!
    state = applyDelivery(
      state,
      ball({ seq: 6, batter: "H. Pandya", nonStriker: "S. Yadav", runsBat: 1 })
    );
    expect(state.overs).toBe("1.0");
    expect(state.striker).toBe("H. Pandya");
    expect(state.currentOverDeliveries).toBe(0);
  });

  it("transitions innings, tracks target/RRR, and ends match cleanly", () => {
    let state = initialState({ ...BASE_MATCH, oversLimit: 1 });

    // Innings 1: 6 legal balls scoring 10
    const inn1 = [4, 0, 2, 1, 3, 0];
    inn1.forEach((runsBat, i) => {
      state = applyDelivery(state, ball({ seq: i + 1, runsBat }));
    });
    expect(state.inningsComplete).toBe(true);
    expect(state.runs).toBe(10);

    // Transition to innings 2 (target 11)
    state = startNextInnings(state);
    expect(state.innings).toBe(2);
    expect(state.battingTeam).toBe("Australia");
    expect(state.target).toBe(11);
    expect(state.runsRequired).toBe(11);
    expect(state.ballsRemaining).toBe(6);

    // Chase down target in 2 balls (6 + 6 = 12 >= 11)
    state = applyDelivery(
      state,
      ball({ seq: 7, innings: 2, batter: "T. Head", bowler: "J. Bumrah", runsBat: 6 })
    );
    expect(state.runsRequired).toBe(5);
    expect(state.ballsRemaining).toBe(5);
    expect(inningsOver(state)).toBe(false);

    state = applyDelivery(
      state,
      ball({ seq: 8, innings: 2, batter: "T. Head", bowler: "J. Bumrah", runsBat: 6 })
    );
    expect(state.inningsComplete).toBe(true);
    expect(state.status).toBe("completed");
    expect(state.winner).toBe("Australia");
    expect(state.result).toBe("Australia won by 10 wickets");
  });

  it("rejects invalid deliveries safely and preserves immutability", () => {
    const start = initialState(BASE_MATCH);

    expect(() => applyDelivery(start, ball({ runsBat: -1 }))).toThrow();
    expect(() => applyDelivery(start, ball({ runsBat: 7 }))).toThrow();
    expect(() => applyDelivery(start, ball({ extrasType: "unknown", extrasRuns: 1 }))).toThrow();
    expect(() => applyDelivery(start, ball({ extrasType: "wide", extrasRuns: 0 }))).toThrow();
    expect(() => applyDelivery(start, ball({ extrasType: "wide", extrasRuns: 1, runsBat: 2 }))).toThrow();
    expect(() => applyDelivery(start, ball({ extrasRuns: 1 }))).toThrow();
    expect(() => applyDelivery(start, ball({ isWicket: true, dismissal: "caught" }))).toThrow();
    expect(() => applyDelivery(start, ball({ batter: "" }))).toThrow();

    // Verify original state was never mutated
    const next = applyDelivery(start, ball({ runsBat: 4 }));
    expect(start.runs).toBe(0);
    expect(next.runs).toBe(4);
  });

  it("keeps lastSixBalls capped at the six most recent balls", () => {
    const deliveries = [0, 1, 2, 3, 4, 6, 0].map((runsBat, i) =>
      ball({ seq: i + 1, runsBat, over: Math.floor(i / 6) })
    );
    const state = foldDeliveries(BASE_MATCH, deliveries);
    expect(state.lastSixBalls).toEqual(["1", "2", "3", "4", "6", "0"]);
  });
});
