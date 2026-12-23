import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createRng } from "../src/domain/deliveryGenerator.js";
import { createMemoryRepos } from "../src/repositories/index.js";
import { createSimulator } from "../src/services/simulator.js";

// Feature: krikbuzz-live, Property 1: Seq is contiguous from 1
describe("Property 1: Seq is contiguous from 1", () => {
  it("maintains contiguous 1..n Seq across ticks, failed inserts, pauses, resets, cycles, and restarts", async () => {
    const actionArb = fc.array(
      fc.constantFrom("step", "step", "step", "fail", "pause", "reset", "restart"),
      { minLength: 1, maxLength: 35 }
    );

    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 100_000 }), actionArb, async (seed, actions) => {
        const repos = createMemoryRepos();
        const rng = createRng(seed);
        let failNextInsert = false;

        // Wrap deliveries.create to simulate transient DB write failures
        const wrappedRepos = {
          ...repos,
          deliveries: {
            ...repos.deliveries,
            async create(data) {
              if (failNextInsert) {
                failNextInsert = false;
                throw new Error("Simulated transient write failure");
              }
              return repos.deliveries.create(data);
            },
          },
        };

        let sim = createSimulator({
          repos: wrappedRepos,
          matchId: "demo",
          oversLimit: 1,
          intervalMs: 2500,
          autoRestart: true,
          rng,
        });
        await sim.boot();

        for (const action of actions) {
          if (action === "step") {
            await sim.step();
          } else if (action === "fail") {
            failNextInsert = true;
            await expect(sim.step()).rejects.toThrow("Simulated transient write failure");
          } else if (action === "pause") {
            await sim.pause();
          } else if (action === "reset") {
            await sim.reset();
          } else if (action === "restart") {
            sim.stop();
            sim = createSimulator({
              repos: wrappedRepos,
              matchId: "demo",
              oversLimit: 1,
              intervalMs: 2500,
              autoRestart: true,
              rng,
            });
            await sim.boot();
          }
        }

        const stored = await repos.deliveries.listSince("demo", 0);
        const seqs = stored.map((d) => d.seq);
        const expected = Array.from({ length: stored.length }, (_, i) => i + 1);
        expect(seqs).toEqual(expected);
        expect(sim.getStatus().lastSeq).toBe(stored.length);
      }),
      { numRuns: 100 }
    );
  });
});
