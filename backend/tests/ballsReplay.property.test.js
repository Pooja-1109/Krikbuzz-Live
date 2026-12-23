import * as fc from "fast-check";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createMemoryRepos } from "../src/repositories/index.js";

// Feature: krikbuzz-live, Property 2: Ball replay returns exactly the later balls in order
describe("Property 2: Ball replay returns exactly the later balls in order", () => {
  it("returns every stored delivery with seq > since in ascending Seq order", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 30 }),
        fc.integer({ min: 0, max: 35 }),
        async (count, since) => {
          const repos = createMemoryRepos();
          await repos.matches.create({
            id: "demo",
            teamA: "India",
            teamB: "Australia",
            oversLimit: 10,
          });

          for (let seq = 1; seq <= count; seq += 1) {
            await repos.deliveries.create({
              matchId: "demo",
              seq,
              cycle: 1,
              innings: 1,
              over: Math.floor((seq - 1) / 6),
              ballInOver: ((seq - 1) % 6) + 1,
              batter: "S. Yadav",
              nonStriker: "H. Pandya",
              bowler: "P. Cummins",
              runsBat: seq % 5 === 0 ? 4 : 1,
            });
          }

          const app = createApp({ repos });
          const res = await request(app).get(`/api/matches/demo/balls?since=${since}`);

          expect(res.status).toBe(200);
          const seqs = res.body.balls.map((b) => b.seq);
          const expected = [];
          for (let s = since + 1; s <= count; s += 1) expected.push(s);
          expect(seqs).toEqual(expected);

          for (const ball of res.body.balls) {
            expect(ball.type).toBe("ball");
            expect(ball.matchId).toBe("demo");
            expect(typeof ball.display).toBe("string");
            expect(ball.extras).toHaveProperty("type");
            expect(ball.extras).toHaveProperty("runs");
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
