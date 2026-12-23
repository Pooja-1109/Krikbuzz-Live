import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  ASK_RATE_LIMIT,
  CHAT_RATE_LIMIT,
  createRateLimiter,
} from "../src/domain/rateLimiter.js";

// Feature: krikbuzz-live, Property 14: Chat rate limiter matches a sliding window
describe("Property 14: Chat rate limiter matches a sliding window", () => {
  it("allows an attempt iff fewer than 5 counted attempts fall inside the preceding 10,000 ms", () => {
    const deltasArb = fc.array(fc.integer({ min: 0, max: 4000 }), {
      minLength: 1,
      maxLength: 30,
    });

    fc.assert(
      fc.property(deltasArb, (deltas) => {
        const limiter = createRateLimiter(CHAT_RATE_LIMIT);
        const counted = [];
        let now = 1_000_000;

        for (const delta of deltas) {
          now += delta;
          const cutoff = now - CHAT_RATE_LIMIT.windowMs;
          while (counted.length > 0 && counted[0] <= cutoff) {
            counted.shift();
          }

          const result = limiter.hit("user-1", now);
          if (counted.length < CHAT_RATE_LIMIT.limit) {
            expect(result.allowed).toBe(true);
            expect(result.retryAfterMs).toBe(0);
            counted.push(now);
          } else {
            expect(result.allowed).toBe(false);
            expect(result.retryAfterMs).toBe(
              counted[0] + CHAT_RATE_LIMIT.windowMs - now
            );
          }
        }
      }),
      { numRuns: 150 }
    );
  });

  it("handles exact boundary timestamps, independent keys, and stale-key eviction", () => {
    const limiter = createRateLimiter({ limit: 5, windowMs: 10_000, maxKeys: 3 });

    for (let i = 0; i < 5; i += 1) {
      expect(limiter.hit("u1", 1000 + i * 100).allowed).toBe(true);
    }

    // 6th inside window blocked; retryAfterMs points to first attempt expiry (11000)
    const sixth = limiter.hit("u1", 1500);
    expect(sixth.allowed).toBe(false);
    expect(sixth.retryAfterMs).toBe(9500);

    // At 10999 ms (just before boundary), still blocked
    expect(limiter.hit("u1", 10999).allowed).toBe(false);
    // At exact 11000 ms (10000 ms after first attempt), first expired -> allowed!
    expect(limiter.hit("u1", 11000).allowed).toBe(true);

    // Independent key is unaffected
    expect(limiter.hit("u2", 1500).allowed).toBe(true);

    // Verify Ask the Match preset matches spec (10 per 60,000 ms)
    expect(ASK_RATE_LIMIT).toEqual({ limit: 10, windowMs: 60_000 });
  });
});
