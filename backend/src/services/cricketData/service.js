import {
  computeMatchesDigest,
  groupMatchesByClassification,
  mergeCricketMatches,
  normalizeCricketMatch,
} from "../../domain/cricketNormalizer.js";
import { createCricketDataClient } from "./client.js";

export const REAL_FEED_ROOM = "live-feed";

export function createCricketDataService({
  provider = "none",
  apiKey = undefined,
  baseUrl = "https://api.cricapi.com/v1",
  cacheTtlMs = 120_000,
  pollIntervalMs = 0,
  timeoutMs = 8000,
  retries = 1,
  fetchImpl = fetch,
  bus = null,
  nowFn = () => Date.now(),
} = {}) {
  const isConfigured =
    String(provider || "").trim().toLowerCase() === "cricketdata" &&
    Boolean(apiKey);

  const client = isConfigured
    ? createCricketDataClient({ apiKey, baseUrl, timeoutMs, retries, fetchImpl })
    : null;

  let cache = null;
  let lastDigest = null;
  let inFlight = null;
  let pollTimer = null;
  const squadCache = new Map();

  function buildPayload({ matches, fetchedAt, quota = null, stale = false, error = null }) {
    return {
      provider: isConfigured ? "cricketdata" : "none",
      configured: isConfigured,
      lastUpdated: fetchedAt,
      stale,
      quota,
      error,
      grouped: groupMatchesByClassification(matches),
      matches,
    };
  }

  async function fetchFresh() {
    const fetchedAt = new Date(nowFn()).toISOString();

    const [currentRes, scheduleRes] = await Promise.allSettled([
      client.getCurrentMatches(0),
      client.getMatches(0),
    ]);

    if (currentRes.status === "rejected" && scheduleRes.status === "rejected") {
      throw currentRes.reason || scheduleRes.reason;
    }

    const currentRaw =
      currentRes.status === "fulfilled" && Array.isArray(currentRes.value?.data)
        ? currentRes.value.data
        : [];
    const scheduleRaw =
      scheduleRes.status === "fulfilled" && Array.isArray(scheduleRes.value?.data)
        ? scheduleRes.value.data
        : [];

    const currentNorm = currentRaw
      .map((r) => normalizeCricketMatch(r, fetchedAt))
      .filter(Boolean);
    const scheduleNorm = scheduleRaw
      .map((r) => normalizeCricketMatch(r, fetchedAt))
      .filter(Boolean);

    const matches = mergeCricketMatches(currentNorm, scheduleNorm);
    const info =
      (currentRes.status === "fulfilled" ? currentRes.value?.info : null) ||
      (scheduleRes.status === "fulfilled" ? scheduleRes.value?.info : null);

    const quota = info
      ? {
          hitsToday: info.hitsToday ?? null,
          hitsLimit: info.hitsLimit ?? null,
        }
      : null;

    const partialWarning =
      currentRes.status === "rejected"
        ? currentRes.reason?.message || "Partial failure fetching currentMatches"
        : scheduleRes.status === "rejected"
          ? scheduleRes.reason?.message || "Partial failure fetching matches schedule"
          : null;

    const payload = buildPayload({
      matches,
      fetchedAt,
      quota,
      stale: false,
      error: partialWarning ? { code: "CRICKET_API_PARTIAL", message: partialWarning } : null,
    });

    cache = {
      expiresAt: nowFn() + cacheTtlMs,
      payload,
    };

    const nextDigest = computeMatchesDigest(matches);
    if (lastDigest !== nextDigest) {
      lastDigest = nextDigest;
      if (bus && typeof bus.publish === "function") {
        bus.publish(REAL_FEED_ROOM, {
          type: "real_matches_update",
          provider: payload.provider,
          lastUpdated: payload.lastUpdated,
          grouped: payload.grouped,
          matches: payload.matches,
        });
      }
    }

    return payload;
  }

  async function getMatches({ forceRefresh = false } = {}) {
    if (!isConfigured) {
      return buildPayload({
        matches: [],
        fetchedAt: null,
        error: {
          code: "CRICKET_API_NOT_CONFIGURED",
          message:
            "Real cricket data provider is not configured. Set CRICKET_DATA_PROVIDER=cricketdata and CRICKET_API_KEY in backend .env.",
        },
      });
    }

    if (!forceRefresh && cache && nowFn() < cache.expiresAt) {
      return cache.payload;
    }

    // Coalesce concurrent requests from multiple visitors into ONE upstream fetch
    if (inFlight) {
      return inFlight;
    }

    inFlight = fetchFresh()
      .catch((err) => {
        const errorInfo = {
          code: err?.code || "CRICKET_API_ERROR",
          message: err?.message || "Failed to fetch live cricket data",
        };

        if (cache) {
          return {
            ...cache.payload,
            stale: true,
            error: errorInfo,
          };
        }

        return buildPayload({
          matches: [],
          fetchedAt: null,
          stale: false,
          error: errorInfo,
        });
      })
      .finally(() => {
        inFlight = null;
      });

    return inFlight;
  }

  async function getMatchById(matchId) {
    if (!isConfigured) {
      return { match: null, configured: false, error: "CRICKET_API_NOT_CONFIGURED" };
    }

    const listPayload = await getMatches();
    const cached = listPayload.matches.find((m) => m.id === matchId);
    if (cached) {
      return {
        match: cached,
        configured: true,
        lastUpdated: listPayload.lastUpdated,
        stale: listPayload.stale,
        error: listPayload.error,
      };
    }

    try {
      const res = await client.getMatchInfo(matchId);
      const fetchedAt = new Date(nowFn()).toISOString();
      const match = res?.data ? normalizeCricketMatch(res.data, fetchedAt) : null;
      return {
        match,
        configured: true,
        lastUpdated: fetchedAt,
        stale: false,
        error: null,
      };
    } catch (err) {
      return {
        match: null,
        configured: true,
        lastUpdated: null,
        stale: false,
        error: {
          code: err?.code || "CRICKET_API_ERROR",
          message: err?.message || "Could not load match details",
        },
      };
    }
  }

  function getCachedSnapshot() {
    if (cache) return cache.payload;
    return buildPayload({ matches: [], fetchedAt: null });
  }

  function startPolling() {
    if (!isConfigured || !pollIntervalMs || pollIntervalMs < 15_000 || pollTimer) {
      return;
    }
    pollTimer = setInterval(() => {
      getMatches({ forceRefresh: true }).catch(() => {});
    }, pollIntervalMs);
    if (typeof pollTimer.unref === "function") {
      pollTimer.unref();
    }
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  async function getMatchSquad(matchId) {
    if (!isConfigured) {
      return { configured: false, announced: false, squads: [], error: "CRICKET_API_NOT_CONFIGURED" };
    }

    const cached = squadCache.get(matchId);
    if (cached && nowFn() < cached.expiresAt) {
      return cached.payload;
    }

    const detail = await getMatchById(matchId);
    const hasSquadFlag = Boolean(detail?.match?.capabilities?.providerFlags?.hasSquad);
    if (!detail.match || !hasSquadFlag) {
      const payload = {
        configured: true,
        announced: false,
        squads: [],
        message: "Squad has not been announced yet.",
      };
      squadCache.set(matchId, { expiresAt: nowFn() + cacheTtlMs * 5, payload });
      return payload;
    }

    try {
      const res = await client.getMatchSquad(matchId);
      const rawSquads = Array.isArray(res?.data) ? res.data : [];
      const squads = rawSquads
        .filter((s) => s && typeof s === "object" && Array.isArray(s.players) && s.players.length > 0)
        .map((s) => ({
          teamName: String(s.teamName || "Team").trim(),
          shortname: s.shortname ? String(s.shortname).trim() : null,
          img:
            typeof s.img === "string" && /^https?:\/\//i.test(s.img) && !s.img.includes("icon512.png")
              ? s.img
              : null,
          players: s.players
            .filter((p) => p && p.name)
            .map((p) => ({
              id: p.id ? String(p.id) : String(p.name),
              name: String(p.name).trim(),
              role: p.role ? String(p.role).trim() : null,
              battingStyle: p.battingStyle ? String(p.battingStyle).trim() : null,
              bowlingStyle: p.bowlingStyle ? String(p.bowlingStyle).trim() : null,
              country: p.country ? String(p.country).trim() : null,
              img:
                typeof p.playerImg === "string" &&
                /^https?:\/\//i.test(p.playerImg) &&
                !p.playerImg.includes("icon512.png")
                  ? p.playerImg
                  : null,
            })),
        }));

      const payload = {
        configured: true,
        announced: squads.length > 0,
        squads,
        message: squads.length > 0 ? null : "Squad has not been announced yet.",
      };
      squadCache.set(matchId, { expiresAt: nowFn() + cacheTtlMs * 5, payload });
      return payload;
    } catch {
      return {
        configured: true,
        announced: false,
        squads: [],
        message: "Squad information is currently unavailable.",
      };
    }
  }

  return {
    isConfigured,
    getMatches,
    getMatchById,
    getMatchSquad,
    getCachedSnapshot,
    startPolling,
    stopPolling,
  };
}
