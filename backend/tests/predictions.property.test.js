import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { BUCKETS, bucketOf, pointsFor } from "../src/domain/buckets.js";
import { decidePredictionWindow } from "../src/domain/predictionWindow.js";
import { createMemoryRepos } from "../src/repositories/index.js";
import {
  computeLeaderboard,
  createPredictionService,
} from "../src/services/predictionService.js";

// Feature: krikbuzz-live, Property 10: Prediction window decision
describe("Property 10: Prediction window decision", () => {
  it("returns OPEN only for the current innings next unbowled over, LOCKED for started/past, NOT_OPEN for future", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(1, 2),
        fc.integer({ min: 0, max: 24 }),
        fc.integer({ min: 0, max: 6 }),
        fc.boolean(),
        fc.constantFrom(1, 2),
        fc.integer({ min: 0, max: 6 }),
        (curInn, legalBalls, curOverDeliveries, inningsComplete, reqInn, reqOver) => {
          const state = {
            innings: curInn,
            legalBalls,
            currentOverDeliveries: curOverDeliveries,
            inningsComplete,
            status: inningsComplete && curInn === 2 ? "completed" : "live",
          };
          const curOver = Math.floor(legalBalls / 6);
          const actual = decidePredictionWindow(state, {
            innings: reqInn,
            over: reqOver,
          });

          let expected;
          if (reqInn < curInn || (reqInn === curInn && reqOver < curOver)) {
            expected = "LOCKED";
          } else if (reqInn > curInn || (reqInn === curInn && reqOver > curOver)) {
            expected = "NOT_OPEN";
          } else {
            expected =
              inningsComplete || curOverDeliveries > 0 ? "LOCKED" : "OPEN";
          }

          expect(actual).toBe(expected);
        }
      ),
      { numRuns: 150 }
    );
  });
});

// Feature: krikbuzz-live, Property 11: Over scoring awards the right points
describe("Property 11: Over scoring awards the right points", () => {
  it("awards 10 for exact bucket, 3 for adjacent, 0 otherwise, and never negative", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 40 }),
        fc.constantFrom(...BUCKETS),
        (overRuns, predicted) => {
          const winning = bucketOf(overRuns);
          const pts = pointsFor(predicted, winning);

          if (overRuns <= 5) expect(winning).toBe("0-5");
          else if (overRuns <= 10) expect(winning).toBe("6-10");
          else expect(winning).toBe("11+");

          const dist = Math.abs(BUCKETS.indexOf(predicted) - BUCKETS.indexOf(winning));
          const expected = dist === 0 ? 10 : dist === 1 ? 3 : 0;
          expect(pts).toBe(expected);
          expect(pts).toBeGreaterThanOrEqual(0);
        }
      ),
      { numRuns: 150 }
    );
  });
});

// Feature: krikbuzz-live, Property 12: Over scoring is idempotent
describe("Property 12: Over scoring is idempotent", () => {
  it("scoring the same over any number of times yields identical points and totals", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 24 }),
        fc.array(fc.constantFrom(...BUCKETS), { minLength: 1, maxLength: 8 }),
        fc.integer({ min: 2, max: 5 }),
        async (overRuns, buckets, repeatCount) => {
          const repos = createMemoryRepos();
          await repos.matches.create({
            id: "demo",
            teamA: "India",
            teamB: "Australia",
            oversLimit: 5,
          });
          const service = createPredictionService({ repos });

          for (let i = 0; i < buckets.length; i += 1) {
            await repos.predictions.create({
              userId: `u-${i}`,
              matchId: "demo",
              cycle: 1,
              innings: 1,
              over: 0,
              bucket: buckets[i],
            });
          }

          await service.scoreOver({
            matchId: "demo",
            cycle: 1,
            innings: 1,
            over: 0,
            runs: overRuns,
          });
          const afterFirst = await repos.predictions.listByOver("demo", 1, 1, 0);

          for (let r = 1; r < repeatCount; r += 1) {
            const repeat = await service.scoreOver({
              matchId: "demo",
              cycle: 1,
              innings: 1,
              over: 0,
              runs: overRuns + r * 5, // Must remain ignored because already scored!
            });
            expect(repeat.updatedCount).toBe(0);
          }

          const afterMany = await repos.predictions.listByOver("demo", 1, 1, 0);
          expect(afterMany.map((p) => p.points)).toEqual(afterFirst.map((p) => p.points));
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: krikbuzz-live, Property 13: Leaderboard ordering
describe("Property 13: Leaderboard ordering", () => {
  it("lists each user once, sorted by points DESC then earliest reachedAt ASC with 1-based ranks", () => {
    const scoredPredArb = fc.record({
      userId: fc.constantFrom("u1", "u2", "u3", "u4", "u5"),
      points: fc.constantFrom(0, 3, 10),
      scoredAt: fc.integer({ min: 1_700_000_000_000, max: 1_700_000_100_000 }),
    });

    fc.assert(
      fc.property(fc.array(scoredPredArb, { minLength: 0, maxLength: 40 }), (rows) => {
        const names = new Map([
          ["u1", "Asha"],
          ["u2", "Dev"],
          ["u3", "Meera"],
          ["u4", "Rohan"],
          ["u5", "Sara"],
        ]);
        const board = computeLeaderboard(rows, names);

        // Unique users & 1-based ranks
        expect(new Set(board.map((r) => r.userId)).size).toBe(board.length);
        expect(board.map((r) => r.rank)).toEqual(
          Array.from({ length: board.length }, (_, i) => i + 1)
        );

        // Verify deterministic ordering and totals
        const expectedTotals = new Map();
        const expectedReached = new Map();
        for (const r of rows) {
          expectedTotals.set(r.userId, (expectedTotals.get(r.userId) ?? 0) + r.points);
          if (r.points > 0) {
            expectedReached.set(
              r.userId,
              Math.max(expectedReached.get(r.userId) ?? 0, r.scoredAt)
            );
          } else if (!expectedReached.has(r.userId)) {
            expectedReached.set(r.userId, 0);
          }
        }

        for (let i = 0; i < board.length; i += 1) {
          expect(board[i].points).toBe(expectedTotals.get(board[i].userId));
          if (i > 0) {
            const prev = board[i - 1];
            const cur = board[i];
            expect(prev.points).toBeGreaterThanOrEqual(cur.points);
            if (prev.points === cur.points) {
              expect(expectedReached.get(prev.userId)).toBeLessThanOrEqual(
                expectedReached.get(cur.userId)
              );
            }
          }
        }
      }),
      { numRuns: 150 }
    );
  });
});
