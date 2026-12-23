export const CHAT_RATE_LIMIT = { limit: 5, windowMs: 10_000 };
export const ASK_RATE_LIMIT = { limit: 10, windowMs: 60_000 };

export function createRateLimiter({
  limit,
  windowMs,
  maxKeys = 10_000,
} = {}) {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error(`Invalid rate limit: ${limit}`);
  }
  if (!Number.isInteger(windowMs) || windowMs < 1) {
    throw new Error(`Invalid windowMs: ${windowMs}`);
  }

  const hitsByKey = new Map();

  function pruneStaleKeys(now) {
    const cutoff = now - windowMs;
    for (const [key, timestamps] of hitsByKey.entries()) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        hitsByKey.delete(key);
      } else if (fresh.length !== timestamps.length) {
        hitsByKey.set(key, fresh);
      }
    }
  }

  return {
    limit,
    windowMs,

    hit(key, now = Date.now()) {
      const safeKey = String(key);
      const cutoff = now - windowMs;

      if (hitsByKey.size > maxKeys && !hitsByKey.has(safeKey)) {
        pruneStaleKeys(now);
        // Hard cap fallback: evict oldest inserted key if still above maxKeys
        if (hitsByKey.size > maxKeys) {
          const oldestKey = hitsByKey.keys().next().value;
          hitsByKey.delete(oldestKey);
        }
      }

      const existing = hitsByKey.get(safeKey) || [];
      const active = existing.filter((ts) => ts > cutoff);

      if (active.length >= limit) {
        hitsByKey.set(safeKey, active);
        const retryAfterMs = Math.max(0, active[0] + windowMs - now);
        return { allowed: false, retryAfterMs };
      }

      active.push(now);
      hitsByKey.set(safeKey, active);
      return { allowed: true, retryAfterMs: 0 };
    },

    size() {
      return hitsByKey.size;
    },

    clear() {
      hitsByKey.clear();
    },
  };
}
