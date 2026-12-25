import crypto from "node:crypto";
import { createEventBus } from "./bus.js";

const DEFAULT_CHANNEL = "krikbuzz:match_events";

/**
 * Optional Redis pub/sub event bus for horizontal WebSocket scaling across
 * multiple backend instances.
 *
 * - Local subscribers receive events immediately (single-instance fast path).
 * - Outbound events are published to Redis tagged with `origin: instanceId`.
 * - Inbound events from the SAME `instanceId` are dropped to prevent duplicates.
 * - Redis disconnects log warnings and fall back gracefully to local delivery.
 */
export function createRedisEventBus({
  redisUrl = null,
  channel = DEFAULT_CHANNEL,
  instanceId = crypto.randomUUID(),
  pubClient = null,
  subClient = null,
  RedisClass = null,
} = {}) {
  const localBus = createEventBus();
  const ownsClients = !pubClient && !subClient && Boolean(redisUrl);
  let pub = pubClient;
  let sub = subClient;
  let ready = false;
  let closed = false;
  let redisSubscribed = false;

  async function init() {
    if (closed) return false;
    if (!pub && !sub) {
      if (!redisUrl) return false;
      const Ctor = RedisClass || (await import("ioredis")).default;
      const opts = {
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
        lazyConnect: false,
        retryStrategy: (times) => Math.min(times * 500, 5000),
      };
      pub = new Ctor(redisUrl, opts);
      sub = new Ctor(redisUrl, opts);
    }

    const onError = (role) => (err) => {
      ready = false;
      console.warn(`[redis:${role}] disconnected (${err?.message || "unknown error"}) — continuing single-instance.`);
    };

    pub.on?.("error", onError("pub"));
    sub.on?.("error", onError("sub"));
    pub.on?.("ready", () => {
      if (redisSubscribed) ready = true;
    });

    sub.on?.("message", (incomingChannel, raw) => {
      if (closed || incomingChannel !== channel) return;
      try {
        const envelope = JSON.parse(raw);
        if (!envelope || envelope.origin === instanceId) return;
        if (!envelope.matchId || !envelope.event) return;
        localBus.publish(envelope.matchId, envelope.event);
      } catch (err) {
        console.warn("[redis:sub] ignored malformed message:", err?.message);
      }
    });

    await sub.subscribe(channel);
    redisSubscribed = true;
    ready = true;
    return true;
  }

  function publish(matchId, event) {
    // Always deliver immediately to local WebSocket subscribers
    localBus.publish(matchId, event);

    if (closed || !pub || typeof pub.publish !== "function") return;
    try {
      const envelope = JSON.stringify({ origin: instanceId, matchId, event });
      const res = pub.publish(channel, envelope);
      if (res && typeof res.catch === "function") {
        res.catch((err) => {
          ready = false;
          console.warn("[redis:pub] publish failed:", err?.message || "unknown error");
        });
      }
    } catch (err) {
      ready = false;
      console.warn("[redis:pub] publish threw:", err?.message || "unknown error");
    }
  }

  function subscribe(handler) {
    return localBus.subscribe(handler);
  }

  function listenerCount() {
    return localBus.listenerCount();
  }

  function isReady() {
    return ready;
  }

  async function close() {
    closed = true;
    ready = false;
    localBus.close();
    if (ownsClients) {
      await Promise.allSettled([
        sub?.unsubscribe?.(channel),
        sub?.quit?.(),
        pub?.quit?.(),
      ]);
    }
  }

  return {
    instanceId,
    channel,
    init,
    publish,
    subscribe,
    listenerCount,
    isReady,
    close,
  };
}
