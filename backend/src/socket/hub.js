import { WebSocket, WebSocketServer } from "ws";
import { createRingBuffer, mergeReplay } from "../domain/replay.js";
import { foldDeliveries, toScoreboardSnapshot } from "../domain/scoring.js";
import { REAL_FEED_ROOM } from "../services/cricketData/service.js";
import { serializeBall } from "../utils/serializeBall.js";

const DEFAULT_HEARTBEAT_MS = 25_000;
const DEFAULT_MAX_BUFFERED_BYTES = 1024 * 1024; // 1 MB

function parseWsParams(reqUrl) {
  const url = new URL(reqUrl || "/", "http://localhost");
  if (url.pathname !== "/ws") {
    return { isWsPath: false };
  }

  const matchId = url.searchParams.get("matchId")?.trim() || "";
  const rawSince = url.searchParams.get("since");

  if (rawSince === null) {
    return { isWsPath: true, matchId, hasSince: false, since: null, invalidSince: false };
  }

  if (!/^\d+$/.test(rawSince.trim())) {
    return { isWsPath: true, matchId, hasSince: true, since: null, invalidSince: true };
  }

  return {
    isWsPath: true,
    matchId,
    hasSince: true,
    since: Number.parseInt(rawSince.trim(), 10),
    invalidSince: false,
  };
}

function sendErrorAndClose(ws, closeCode, errorCode, message) {
  try {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "error", code: errorCode, message }));
    }
    ws.close(closeCode, errorCode);
  } catch {
    ws.terminate();
  }
}

export function createWsHub({
  server,
  repos,
  bus,
  simulator = null,
  cricketService = null,
  ringBufferCapacity = 1000,
  heartbeatIntervalMs = DEFAULT_HEARTBEAT_MS,
  maxBufferedAmount = DEFAULT_MAX_BUFFERED_BYTES,
}) {
  const wss = new WebSocketServer({ noServer: true });
  const ringBuffer = createRingBuffer(ringBufferCapacity);
  const rooms = new Map();

  function addClientToRoom(matchId, client) {
    let room = rooms.get(matchId);
    if (!room) {
      room = new Set();
      rooms.set(matchId, room);
    }
    room.add(client);
  }

  function removeClient(client) {
    if (!client.matchId) return;
    const room = rooms.get(client.matchId);
    if (!room) return;
    room.delete(client);
    if (room.size === 0) {
      rooms.delete(client.matchId);
    }
  }

  function sendSerialized(client, payload) {
    const { ws } = client;
    if (ws.readyState !== WebSocket.OPEN) return false;

    if (ws.bufferedAmount > maxBufferedAmount) {
      console.warn(
        `[ws] terminating slow client on match '${client.matchId}' (bufferedAmount=${ws.bufferedAmount})`
      );
      removeClient(client);
      ws.terminate();
      return false;
    }

    try {
      ws.send(payload);
      return true;
    } catch (err) {
      console.error("[ws] send failed:", err.message);
      removeClient(client);
      ws.terminate();
      return false;
    }
  }

  async function buildSnapshot(matchId, matchRecord) {
    let scoreboard = null;
    if (simulator && simulator.matchId === matchId) {
      scoreboard = simulator.getSnapshot();
    }

    if (!scoreboard) {
      const deliveries = await repos.deliveries.listByCycle(matchId, matchRecord.cycle);
      const folded = foldDeliveries(
        {
          id: matchRecord.id,
          teamA: matchRecord.teamA,
          teamB: matchRecord.teamB,
          oversLimit: matchRecord.oversLimit,
          cycle: matchRecord.cycle,
        },
        deliveries
      );
      folded.status = matchRecord.status;
      folded.lastSeq = Math.max(matchRecord.lastSeq ?? 0, folded.lastSeq ?? 0);
      scoreboard = toScoreboardSnapshot(folded);
    }

    return {
      type: "snapshot",
      matchId,
      lastSeq: scoreboard.lastSeq,
      scoreboard,
    };
  }

  // Subscribe once to the event bus and stringify each outbound event ONCE per broadcast
  const unsubscribe = bus.subscribe((matchId, event) => {
    if (event?.type === "ball") {
      ringBuffer.push(matchId, event);
    }

    const room = rooms.get(matchId);
    if (!room || room.size === 0) return;

    const payload = JSON.stringify(event);

    for (const client of [...room]) {
      if (client.mode === "replaying") {
        client.pending.push(event);
        continue;
      }

      if (event?.type === "ball" && Number.isInteger(event.seq)) {
        if (event.seq <= client.lastSent) continue;
        if (sendSerialized(client, payload)) {
          client.lastSent = event.seq;
        }
      } else {
        sendSerialized(client, payload);
      }
    }
  });

  async function handleConnection(ws, params) {
    const { matchId, hasSince, since, invalidSince } = params;

    ws.isAlive = true;
    ws.on("pong", () => {
      ws.isAlive = true;
    });

    const client = {
      ws,
      matchId,
      mode: "live",
      pending: [],
      lastSent: 0,
    };

    ws.on("error", (err) => {
      console.error(`[ws] socket error (${matchId || "unknown"}):`, err.message);
      removeClient(client);
    });

    ws.on("close", () => {
      removeClient(client);
    });

    if (!matchId) {
      sendErrorAndClose(ws, 4404, "MATCH_NOT_FOUND", "Query parameter 'matchId' is required");
      return;
    }

    // Dedicated real-provider feed room — strictly separated from simulator matches
    if (matchId === REAL_FEED_ROOM) {
      client.mode = "live";
      addClientToRoom(REAL_FEED_ROOM, client);
      const snapshot = cricketService?.getCachedSnapshot?.() ?? {
        provider: "none",
        configured: false,
        lastUpdated: null,
        grouped: { live: [], upcoming: [], completed: [], unknown: [] },
        matches: [],
      };
      sendSerialized(client, JSON.stringify({ type: "real_snapshot", ...snapshot }));
      return;
    }

    if (invalidSince) {
      sendErrorAndClose(
        ws,
        4400,
        "INVALID_SINCE",
        "Query parameter 'since' must be a non-negative integer"
      );
      return;
    }

    let matchRecord;
    try {
      matchRecord = await repos.matches.findById(matchId);
    } catch (err) {
      console.error("[ws] failed to load match:", err.message);
      sendErrorAndClose(ws, 1011, "INTERNAL_ERROR", "Failed to load match");
      return;
    }

    if (!matchRecord) {
      sendErrorAndClose(ws, 4404, "MATCH_NOT_FOUND", `Match '${matchId}' was not found`);
      return;
    }

    if (ws.readyState !== WebSocket.OPEN) return;

    if (!hasSince) {
      // Initial connection without `since`: send snapshot, then live events
      client.mode = "replaying";
      addClientToRoom(matchId, client);

      try {
        const snapshot = await buildSnapshot(matchId, matchRecord);
        if (ws.readyState !== WebSocket.OPEN) {
          removeClient(client);
          return;
        }
        client.lastSent = snapshot.lastSeq;
        sendSerialized(client, JSON.stringify(snapshot));

        // Drain any events that arrived while building the snapshot
        const drained = mergeReplay([], client.pending, client.lastSent);
        client.pending = [];
        for (const event of drained) {
          if (event.type === "ball" && Number.isInteger(event.seq)) {
            if (event.seq <= client.lastSent) continue;
            if (sendSerialized(client, JSON.stringify(event))) {
              client.lastSent = event.seq;
            }
          } else {
            sendSerialized(client, JSON.stringify(event));
          }
        }
        client.mode = "live";
      } catch (err) {
        console.error("[ws] snapshot failed:", err.message);
        removeClient(client);
        sendErrorAndClose(ws, 1011, "INTERNAL_ERROR", "Failed to build snapshot");
      }
      return;
    }

    // Reconnection with `since`: register in replaying mode BEFORE reading replay
    client.mode = "replaying";
    client.lastSent = since;
    addClientToRoom(matchId, client);

    try {
      const { balls: bufferedBalls, needsFallback } = ringBuffer.getSince(matchId, since);
      let replayedBalls = bufferedBalls;

      if (needsFallback && repos?.deliveries?.listSince) {
        const storedDeliveries = await repos.deliveries.listSince(matchId, since);
        const storedBalls = storedDeliveries.map((d) => serializeBall(d));
        // Merge stored fallback + buffered balls, preferring buffered (richer scoreboard payload)
        replayedBalls = mergeReplay(bufferedBalls, storedBalls, since).filter(
          (e) => e.type === "ball"
        );
      }

      if (ws.readyState !== WebSocket.OPEN) {
        removeClient(client);
        return;
      }

      const merged = mergeReplay(replayedBalls, client.pending, since);
      client.pending = [];

      for (const event of merged) {
        if (ws.readyState !== WebSocket.OPEN) break;
        if (event.type === "ball" && Number.isInteger(event.seq)) {
          if (event.seq <= client.lastSent) continue;
          if (sendSerialized(client, JSON.stringify(event))) {
            client.lastSent = event.seq;
          }
        } else {
          sendSerialized(client, JSON.stringify(event));
        }
      }

      // Drain any late arrivals queued while sending the replay batch
      while (client.pending.length > 0 && ws.readyState === WebSocket.OPEN) {
        const late = mergeReplay([], client.pending, client.lastSent);
        client.pending = [];
        for (const event of late) {
          if (event.type === "ball" && Number.isInteger(event.seq)) {
            if (event.seq <= client.lastSent) continue;
            if (sendSerialized(client, JSON.stringify(event))) {
              client.lastSent = event.seq;
            }
          } else {
            sendSerialized(client, JSON.stringify(event));
          }
        }
      }

      client.mode = "live";
    } catch (err) {
      console.error("[ws] replay failed:", err.message);
      removeClient(client);
      sendErrorAndClose(ws, 1011, "INTERNAL_ERROR", "Failed to replay missed balls");
    }
  }

  function handleUpgrade(req, socket, head) {
    const params = parseWsParams(req.url);
    if (!params.isWsPath) {
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      handleConnection(ws, params);
    });
  }

  server.on("upgrade", handleUpgrade);

  const heartbeatTimer = setInterval(() => {
    for (const room of rooms.values()) {
      for (const client of [...room]) {
        if (client.ws.readyState !== WebSocket.OPEN) {
          removeClient(client);
          continue;
        }
        if (client.ws.isAlive === false) {
          removeClient(client);
          client.ws.terminate();
          continue;
        }
        client.ws.isAlive = false;
        try {
          client.ws.ping();
        } catch {
          removeClient(client);
          client.ws.terminate();
        }
      }
    }
  }, heartbeatIntervalMs);

  if (typeof heartbeatTimer.unref === "function") {
    heartbeatTimer.unref();
  }

  function getClientCount(matchId) {
    if (matchId) return rooms.get(matchId)?.size ?? 0;
    let total = 0;
    for (const room of rooms.values()) total += room.size;
    return total;
  }

  function close() {
    clearInterval(heartbeatTimer);
    unsubscribe();
    server.off("upgrade", handleUpgrade);

    for (const room of rooms.values()) {
      for (const client of [...room]) {
        try {
          client.ws.close(1001, "SERVER_SHUTDOWN");
        } catch {
          client.ws.terminate();
        }
      }
    }
    rooms.clear();

    return new Promise((resolve) => {
      wss.close(() => resolve());
    });
  }

  return {
    wss,
    ringBuffer,
    getClientCount,
    close,
  };
}
