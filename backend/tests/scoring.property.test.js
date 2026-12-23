import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  applyDelivery,
  foldDeliveries,
  initialState,
  oversDisplay,
  runRate,
} from "../src/domain/scoring.js";

const MATCH_CONFIG = {
  id: "demo",
  teamA: "India",
  teamB: "Australia",
  oversLimit: 20,
};

const deliveryArb = fc
  .record({
    batter: fc.constantFrom("S. Yadav", "H. Pandya", "R. Sharma", "V. Kohli"),
    nonStriker: fc.constantFrom("K. Rahul", "R. Jadeja", "S. Gill"),
    bowler: fc.constantFrom("P. Cummins", "M. Starc", "A. Zampa"),
    kind: fc.constantFrom(
      "bat",
      "wide",
      "noball",
      "bye",
      "legbye",
      "wicket",
      "runout",
      "retired"
    ),
    batRuns: fc.constantFrom(0, 1, 2, 3, 4, 6),
    extraAmount: fc.integer({ min: 1, max: 4 }),
  })
  .map(({ batter, nonStriker, bowler, kind, batRuns, extraAmount }) => {
    const base = {
      innings: 1,
      batter,
      nonStriker,
      bowler,
      runsBat: 0,
      extrasType: null,
      extrasRuns: 0,
      isWicket: false,
      dismissal: null,
      playerOut: null,
    };

    if (kind === "bat") return { ...base, runsBat: batRuns };
    if (kind === "wide") return { ...base, extrasType: "wide", extrasRuns: extraAmount };
    if (kind === "noball")
      return { ...base, runsBat: batRuns, extrasType: "noball", extrasRuns: 1 };
    if (kind === "bye") return { ...base, extrasType: "bye", extrasRuns: extraAmount };
    if (kind === "legbye") return { ...base, extrasType: "legbye", extrasRuns: extraAmount };
    if (kind === "wicket")
      return { ...base, isWicket: true, dismissal: "caught", playerOut: batter };
    if (kind === "runout")
      return { ...base, isWicket: true, dismissal: "runout", playerOut: nonStriker };
    return { ...base, isWicket: true, dismissal: "retired", playerOut: batter };
  });

function stopBeforeInningsEnd(deliveries, maxOvers = 20) {
  const valid = [];
  let legal = 0;
  let wickets = 0;
  for (let i = 0; i < deliveries.length; i += 1) {
    if (legal >= maxOvers * 6 || wickets >= 10) break;
    const d = { ...deliveries[i], seq: i + 1, over: Math.floor(legal / 6) };
    valid.push(d);
    if (d.extrasType !== "wide" && d.extrasType !== "noball") legal += 1;
    if (d.isWicket && d.dismissal !== "retired") wickets += 1;
  }
  return valid;
}

// Independent straightforward reference implementation
function referenceCompute(deliveries) {
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  const batters = new Map();
  const bowlers = new Map();

  for (const d of deliveries) {
    runs += d.runsBat + d.extrasRuns;
    if (d.isWicket && d.dismissal !== "retired") wickets += 1;
    const isLegal = d.extrasType !== "wide" && d.extrasType !== "noball";
    if (isLegal) legalBalls += 1;

    const bat = batters.get(d.batter) || { runs: 0, balls: 0 };
    bat.runs += d.runsBat;
    if (d.extrasType !== "wide") bat.balls += 1;
    batters.set(d.batter, bat);

    const bowl = bowlers.get(d.bowler) || { legalBalls: 0, runsConceded: 0, wickets: 0 };
    if (isLegal) bowl.legalBalls += 1;
    bowl.runsConceded +=
      d.runsBat +
      (d.extrasType === "wide" || d.extrasType === "noball" ? d.extrasRuns : 0);
    if (d.isWicket && d.dismissal !== "runout" && d.dismissal !== "retired") {
      bowl.wickets += 1;
    }
    bowlers.set(d.bowler, bowl);
  }

  return {
    runs,
    wickets,
    legalBalls,
    overs: oversDisplay(legalBalls),
    runRate: runRate(runs, legalBalls),
    batters,
    bowlers,
  };
}

// Feature: krikbuzz-live, Property 3: Scoreboard matches a reference model
describe("Property 3: Scoreboard matches a reference model", () => {
  it("matches an independent reference implementation over random valid delivery sequences", () => {
    fc.assert(
      fc.property(fc.array(deliveryArb, { minLength: 0, maxLength: 60 }), (rawList) => {
        const deliveries = stopBeforeInningsEnd(rawList, MATCH_CONFIG.oversLimit);
        const actual = foldDeliveries(MATCH_CONFIG, deliveries);
        const ref = referenceCompute(deliveries);

        expect(actual.runs).toBe(ref.runs);
        expect(actual.wickets).toBe(ref.wickets);
        expect(actual.legalBalls).toBe(ref.legalBalls);
        expect(actual.overs).toBe(ref.overs);
        expect(actual.runRate).toBe(ref.runRate);

        for (const [name, bRef] of ref.batters.entries()) {
          expect(actual.batters[name].runs).toBe(bRef.runs);
          expect(actual.batters[name].balls).toBe(bRef.balls);
        }
        for (const [name, wRef] of ref.bowlers.entries()) {
          expect(actual.bowlers[name].legalBalls).toBe(wRef.legalBalls);
          expect(actual.bowlers[name].runsConceded).toBe(wRef.runsConceded);
          expect(actual.bowlers[name].wickets).toBe(wRef.wickets);
        }
      }),
      { numRuns: 150 }
    );
  });
});

// Feature: krikbuzz-live, Property 4: Incremental state equals replayed state
describe("Property 4: Incremental state equals replayed state", () => {
  it("produces deep-equal state whether applied incrementally or split and replayed", () => {
    fc.assert(
      fc.property(
        fc.array(deliveryArb, { minLength: 0, maxLength: 50 }),
        fc.integer({ min: 0, max: 50 }),
        (rawList, rawSplit) => {
          const deliveries = stopBeforeInningsEnd(rawList, MATCH_CONFIG.oversLimit);
          const split = Math.min(rawSplit, deliveries.length);

          let incremental = initialState(MATCH_CONFIG);
          for (const d of deliveries) {
            incremental = applyDelivery(incremental, d);
          }

          const folded = foldDeliveries(MATCH_CONFIG, deliveries);
          expect(incremental).toEqual(folded);

          let resumed = foldDeliveries(MATCH_CONFIG, deliveries.slice(0, split));
          for (const d of deliveries.slice(split)) {
            resumed = applyDelivery(resumed, d);
          }
          expect(resumed).toEqual(folded);
        }
      ),
      { numRuns: 150 }
    );
  });
});
