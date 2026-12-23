export const DEFAULT_RING_BUFFER_CAPACITY = 1000;

/**
 * Pure replay merge helper:
 * - Keeps only ball events with seq > since
 * - Deduplicates by seq (preferring the first seen entry, i.e. replayed)
 * - Sorts ball events in strictly ascending seq order
 * - Appends non-ball pending events after replayed/pending balls in arrival order
 */
export function mergeReplay(replayed = [], pending = [], since = 0) {
  const safeReplayed = Array.isArray(replayed) ? replayed : [];
  const safePending = Array.isArray(pending) ? pending : [];
  const safeSince = Number.isInteger(since) && since >= 0 ? since : 0;

  const ballsBySeq = new Map();
  const nonBalls = [];

  for (const event of safeReplayed) {
    if (!event) continue;
    if (event.type === "ball" && Number.isInteger(event.seq)) {
      if (event.seq > safeSince && !ballsBySeq.has(event.seq)) {
        ballsBySeq.set(event.seq, event);
      }
    }
  }

  for (const event of safePending) {
    if (!event) continue;
    if (event.type === "ball" && Number.isInteger(event.seq)) {
      if (event.seq > safeSince && !ballsBySeq.has(event.seq)) {
        ballsBySeq.set(event.seq, event);
      }
    } else {
      nonBalls.push(event);
    }
  }

  const orderedBalls = [...ballsBySeq.values()].sort((a, b) => a.seq - b.seq);
  return [...orderedBalls, ...nonBalls];
}

export function createRingBuffer(capacity = DEFAULT_RING_BUFFER_CAPACITY) {
  if (!Number.isInteger(capacity) || capacity < 1) {
    throw new Error(`Ring buffer capacity must be a positive integer (got ${capacity})`);
  }

  const buffers = new Map();

  function getOrCreate(matchId) {
    let entry = buffers.get(matchId);
    if (!entry) {
      entry = { items: [], seqSet: new Set() };
      buffers.set(matchId, entry);
    }
    return entry;
  }

  return {
    capacity,

    push(matchId, event) {
      if (!event || !Number.isInteger(event.seq)) return false;
      const entry = getOrCreate(matchId);

      // Ignore duplicate sequence numbers already buffered
      if (entry.seqSet.has(event.seq)) return false;

      // Insert in ascending seq order (fast path: append at end)
      const last = entry.items[entry.items.length - 1];
      if (!last || event.seq > last.seq) {
        entry.items.push(event);
      } else {
        const insertAt = entry.items.findIndex((item) => item.seq > event.seq);
        entry.items.splice(insertAt === -1 ? entry.items.length : insertAt, 0, event);
      }
      entry.seqSet.add(event.seq);

      while (entry.items.length > capacity) {
        const evicted = entry.items.shift();
        entry.seqSet.delete(evicted.seq);
      }

      return true;
    },

    getOldestSeq(matchId) {
      const entry = buffers.get(matchId);
      if (!entry || entry.items.length === 0) return null;
      return entry.items[0].seq;
    },

    getLatestSeq(matchId) {
      const entry = buffers.get(matchId);
      if (!entry || entry.items.length === 0) return null;
      return entry.items[entry.items.length - 1].seq;
    },

    getSince(matchId, since = 0) {
      const entry = buffers.get(matchId);
      if (!entry || entry.items.length === 0) {
        return { balls: [], needsFallback: true };
      }

      const oldestSeq = entry.items[0].seq;
      const needsFallback = oldestSeq > since + 1;
      const balls = entry.items.filter((item) => item.seq > since);
      return { balls, needsFallback };
    },

    size(matchId) {
      return buffers.get(matchId)?.items.length ?? 0;
    },

    clear(matchId) {
      if (matchId === undefined) {
        buffers.clear();
      } else {
        buffers.delete(matchId);
      }
    },
  };
}
