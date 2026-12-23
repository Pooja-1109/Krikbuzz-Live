import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createRng, generateDelivery } from "../src/domain/deliveryGenerator.js";
import {
  applyDelivery,
  EXTRAS_TYPES,
  initialState,
  inningsOver,
  isLegalDelivery,
  startNextInnings,
} from "../src/domain/scoring.js";

// Feature: krikbuzz-live, Property 5: Simulated deliveries are valid and innings end correctly
describe("Property 5: Simulated deliveries are valid and innings end correctly", () => {
  it("generates valid cricket deliveries and ends every innings under the exact stop condition", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1_000_000 }),
        fc.integer({ min: 1, max: 10 }),
        (seed, oversLimit) => {
          const rng = createRng(seed);
          let state = initialState({
            id: "demo",
            teamA: "India",
            teamB: "Australia",
            oversLimit,
          });
          let seq = 0;

          // Play both innings completely
          for (const inningsNum of [1, 2]) {
            if (inningsNum === 2) {
              state = startNextInnings(state);
            }

            const legalPerOver = new Map();
            let guard = 0;

            while (!inningsOver(state)) {
              guard += 1;
              expect(guard).toBeLessThan(oversLimit * 20 + 50);

              const delivery = { ...generateDelivery(state, rng), seq: ++seq };

              expect(delivery.runsBat).toBeGreaterThanOrEqual(0);
              expect(delivery.extrasRuns).toBeGreaterThanOrEqual(0);
              if (delivery.extrasType !== null) {
                expect(EXTRAS_TYPES).toContain(delivery.extrasType);
              }
              if (delivery.isWicket) {
                expect([delivery.batter, delivery.nonStriker]).toContain(
                  delivery.playerOut
                );
              }

              if (isLegalDelivery(delivery)) {
                const count = (legalPerOver.get(delivery.over) ?? 0) + 1;
                expect(count).toBeLessThanOrEqual(6);
                legalPerOver.set(delivery.over, count);
              }

              state = applyDelivery(state, delivery);
            }

            const endedByOvers = state.legalBalls === oversLimit * 6;
            const endedByAllOut = state.wickets === 10;
            const endedByChase =
              inningsNum === 2 &&
              state.target !== null &&
              state.runs >= state.target;

            expect(endedByOvers || endedByAllOut || endedByChase).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
