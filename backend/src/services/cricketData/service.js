import {
  computeMatchesDigest,
  computeMatchFreshness,
  groupMatchesByClassification,
  isPlaceholderTeamName,
  mergeCricketMatches,
  normalizeCricketMatch,
  normalizeCricketScorecard,
  normalizeGmtIso,
  pickNewerMatchRecord,
  upgradeCricapiImageUrl,
} from "../../domain/cricketNormalizer.js";
import { createCricketDataClient } from "./client.js";

export const REAL_FEED_ROOM = "live-feed";

export function createCricketDataService({
  provider = "none",
  apiKey = undefined,
  baseUrl = "https://api.cricapi.com/v1",
  cacheTtlMs = 300_000,
  scheduleCacheTtlMs = null,
  pollIntervalMs = 0,
  upcomingWindowDays = 0,
  timeoutMs = 8000,
  retries = 1,
  fetchImpl = fetch,
  bus = null,
  nowFn = () => Date.now(),
} = {}) {
  const isConfigured =
    String(provider || "").trim().toLowerCase() === "cricketdata" &&
    Boolean(apiKey);

  const resolvedScheduleTtlMs =
    Number.isFinite(Number(scheduleCacheTtlMs)) && Number(scheduleCacheTtlMs) >= cacheTtlMs
      ? Number(scheduleCacheTtlMs)
      : cacheTtlMs;

  const client = isConfigured
    ? createCricketDataClient({ apiKey, baseUrl, timeoutMs, retries, fetchImpl })
    : null;

  let cache = null;
  let scheduleCache = null;
  let lastDigest = null;
  let inFlight = null;
  let pollTimer = null;
  let quotaCooldownUntil = 0;
  let quotaErrorCount = 0;
  let lastQuotaError = null;
  const squadCache = new Map();
  const scorecardCache = new Map();
  const matchInfoCache = new Map();
  const scoreChangeMap = new Map();
  const bestMatchMap = new Map();

  function getCooldownInfo(now = nowFn()) {
    if (quotaCooldownUntil <= now) return null;
    const retryAfterSeconds = Math.max(1, Math.ceil((quotaCooldownUntil - now) / 1000));
    return {
      nextRetryAt: new Date(quotaCooldownUntil).toISOString(),
      retryAfterSeconds,
      error: lastQuotaError,
    };
  }

  function recordQuotaCooldown(err, now = nowFn()) {
    quotaErrorCount += 1;
    const baseMs = Number.isFinite(err?.retryAfterMs) && err.retryAfterMs > 0
      ? err.retryAfterMs
      : Math.min(5 * 60_000 * 2 ** Math.min(quotaErrorCount - 1, 3), 30 * 60_000);
    quotaCooldownUntil = now + baseMs;
    lastQuotaError = {
      code: "CRICKET_API_QUOTA",
      message:
        "Live cricket data is temporarily paused due to provider rate limits. Please try again in a few minutes.",
      nextRetryAt: new Date(quotaCooldownUntil).toISOString(),
      retryAfterSeconds: Math.max(1, Math.ceil(baseMs / 1000)),
    };
    return lastQuotaError;
  }

  function clearQuotaCooldown() {
    quotaCooldownUntil = 0;
    quotaErrorCount = 0;
    lastQuotaError = null;
  }

  function saveBestMatch(incoming, fetchedAt) {
    if (!incoming?.id) return incoming;
    const prev = bestMatchMap.get(incoming.id) || null;
    const chosen = pickNewerMatchRecord(incoming, prev);
    const scoreChangedAt = trackScoreChange(chosen, fetchedAt);
    const freshness = computeMatchFreshness(chosen, {
      scoreChangedAt,
      staleCache: false,
      nowMs: nowFn(),
    });
    const stored = { ...chosen, freshness };
    bestMatchMap.set(incoming.id, stored);
    return stored;
  }

  function trackScoreChange(match, fetchedAt) {
    if (!match?.id) return null;
    const digest = JSON.stringify([
      match.classification,
      match.status,
      (match.scores || []).map((s) => [s.inning, s.runs, s.wickets, s.overs]),
    ]);
    const prev = scoreChangeMap.get(match.id);
    if (!prev || prev.digest !== digest) {
      const entry = { digest, changedAt: fetchedAt };
      scoreChangeMap.set(match.id, entry);
      return entry.changedAt;
    }
    return prev.changedAt;
  }

  function buildPayload({ matches, fetchedAt, quota = null, stale = false, error = null, nextRetryAt = null, retryAfterSeconds = null }) {
    const now = nowFn();
    const grouped = groupMatchesByClassification(matches, now);
    if (upcomingWindowDays > 0 && grouped.upcoming.length > 0) {
      const fmt = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
      const todayKey = fmt.format(new Date(now));
      const addDays = (key, days) => {
        const [y, m, d] = key.split("-").map(Number);
        return fmt.format(new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0)));
      };
      const startKey = addDays(todayKey, 1);
      const endKey = addDays(todayKey, upcomingWindowDays);
      grouped.upcoming = grouped.upcoming.filter((m) => {
        if (!m.dateTimeGMT && !m.date) return false;
        const iso = normalizeGmtIso(m.dateTimeGMT || m.date);
        const ms = iso ? Date.parse(iso) : NaN;
        if (Number.isNaN(ms)) return false;
        const k = fmt.format(new Date(ms));
        return k >= startKey && k <= endKey;
      });
    }
    // Stale-data protection: when provider is unreachable/stale, never keep
    // unverified matches in grouped.live with a fresh LIVE badge.
    if (stale && grouped.live.length > 0) {
      grouped.unknown = [
        ...grouped.live.map((m) => ({
          ...m,
          freshness: computeMatchFreshness(m, {
            scoreChangedAt: scoreChangeMap.get(m.id)?.changedAt || m.fetchedAt,
            staleCache: true,
            nowMs: now,
          }),
        })),
        ...grouped.unknown,
      ];
      grouped.live = [];
    }
    const excludedTbcCount = matches.filter(
      (m) =>
        m.classification === "UPCOMING" &&
        (!Array.isArray(m.teams) ||
          m.teams.length < 2 ||
          isPlaceholderTeamName(m.teams[0]) ||
          isPlaceholderTeamName(m.teams[1]))
    ).length;

    return {
      provider: isConfigured ? "cricketdata" : "none",
      configured: isConfigured,
      lastUpdated: fetchedAt,
      stale,
      quota,
      error,
      nextRetryAt,
      retryAfterSeconds,
      upcomingMeta: {
        eligibleCount: grouped.upcoming.length,
        excludedTbcCount,
        windowDays: upcomingWindowDays,
      },
      grouped,
      matches,
    };
  }

  async function fetchFresh() {
    const now = nowFn();
    const fetchedAt = new Date(now).toISOString();
    const reuseSchedule = scheduleCache && now < scheduleCache.expiresAt;

    const [currentRes, scheduleRes] = await Promise.allSettled([
      client.getCurrentMatches(0),
      reuseSchedule
        ? Promise.resolve({ data: scheduleCache.raw, info: scheduleCache.info })
        : client.getMatches(0),
    ]);

    if (currentRes.status === "rejected" && scheduleRes.status === "rejected") {
      throw currentRes.reason || scheduleRes.reason;
    }

    if (
      (currentRes.status === "rejected" &&
        currentRes.reason?.code === "CRICKET_API_QUOTA") ||
      (scheduleRes.status === "rejected" &&
        scheduleRes.reason?.code === "CRICKET_API_QUOTA")
    ) {
      throw currentRes.status === "rejected" &&
        currentRes.reason?.code === "CRICKET_API_QUOTA"
        ? currentRes.reason
        : scheduleRes.reason;
    }

    const currentRaw =
      currentRes.status === "fulfilled" && Array.isArray(currentRes.value?.data)
        ? currentRes.value.data
        : [];
    const scheduleRaw =
      scheduleRes.status === "fulfilled" && Array.isArray(scheduleRes.value?.data)
        ? scheduleRes.value.data
        : [];

    if (!reuseSchedule && scheduleRes.status === "fulfilled") {
      scheduleCache = {
        expiresAt: now + resolvedScheduleTtlMs,
        raw: scheduleRaw,
        info: scheduleRes.value?.info || null,
      };
    }

    clearQuotaCooldown();

    const currentNorm = currentRaw
      .map((r) => normalizeCricketMatch(r, fetchedAt))
      .filter(Boolean);
    const scheduleNorm = scheduleRaw
      .map((r) => normalizeCricketMatch(r, fetchedAt))
      .filter(Boolean);

    let matches = mergeCricketMatches(currentNorm, scheduleNorm).map((m) =>
      saveBestMatch(m, fetchedAt)
    );

    // Enrich up to 3 genuinely LIVE matches via /match_info so lagging
    // /currentMatches scores never fall behind Match Centre (respects cache TTL).
    const liveIds = matches
      .filter((m) => m.classification === "LIVE")
      .slice(0, 3)
      .map((m) => m.id);
    if (liveIds.length > 0 && typeof client.getMatchInfo === "function") {
      const enrichedResults = await Promise.allSettled(
        liveIds.map(async (id) => {
          const cachedInfo = matchInfoCache.get(id);
          if (cachedInfo && nowFn() < cachedInfo.expiresAt) {
            return cachedInfo.match;
          }
          const res = await client.getMatchInfo(id);
          const infoAt = new Date(nowFn()).toISOString();
          const norm = res?.data ? normalizeCricketMatch(res.data, infoAt) : null;
          if (!norm) return null;
          const stored = saveBestMatch(norm, infoAt);
          matchInfoCache.set(id, {
            expiresAt: nowFn() + Math.min(60_000, cacheTtlMs),
            fetchedMs: nowFn(),
            match: stored,
          });
          return stored;
        })
      );
      const byId = new Map(matches.map((m) => [m.id, m]));
      for (const r of enrichedResults) {
        if (r.status === "fulfilled" && r.value?.id) {
          byId.set(r.value.id, saveBestMatch(r.value, fetchedAt));
        }
      }
      matches = [...byId.values()];
    }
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
        ? "Live match scores are temporarily unavailable."
        : scheduleRes.status === "rejected"
          ? "Upcoming schedule is temporarily unavailable."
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
            "Live cricket data is currently unavailable. Please try again shortly.",
        },
      });
    }

    if (!forceRefresh && cache && nowFn() < cache.expiresAt) {
      return cache.payload;
    }

    // Circuit breaker: do NOT hammer CricketData while inside a provider 429/quota cooldown
    const cooldown = getCooldownInfo();
    if (cooldown) {
      if (cache) {
        return buildPayload({
          matches: cache.payload.matches,
          fetchedAt: cache.payload.lastUpdated,
          quota: cache.payload.quota,
          stale: true,
          error: cooldown.error,
          nextRetryAt: cooldown.nextRetryAt,
          retryAfterSeconds: cooldown.retryAfterSeconds,
        });
      }
      return buildPayload({
        matches: [],
        fetchedAt: null,
        stale: false,
        error: cooldown.error,
        nextRetryAt: cooldown.nextRetryAt,
        retryAfterSeconds: cooldown.retryAfterSeconds,
      });
    }

    // Coalesce concurrent requests from multiple visitors into ONE upstream fetch
    if (inFlight) {
      return inFlight;
    }

    inFlight = fetchFresh()
      .catch((err) => {
        console.error("CricketData fetch error:", err?.code || err?.name, err?.message);
        let errorInfo;
        let nextRetryAt = null;
        let retryAfterSeconds = null;

        if (err?.code === "CRICKET_API_QUOTA") {
          const cd = recordQuotaCooldown(err);
          errorInfo = { code: cd.code, message: cd.message };
          nextRetryAt = cd.nextRetryAt;
          retryAfterSeconds = cd.retryAfterSeconds;
        } else {
          errorInfo = {
            code: typeof err?.code === "string" ? err.code : "CRICKET_API_ERROR",
            message:
              "Unable to load live cricket matches right now. Please try again shortly.",
          };
        }

        if (cache) {
          return buildPayload({
            matches: cache.payload.matches,
            fetchedAt: cache.payload.lastUpdated,
            quota: cache.payload.quota,
            stale: true,
            error: errorInfo,
            nextRetryAt,
            retryAfterSeconds,
          });
        }

        return buildPayload({
          matches: [],
          fetchedAt: null,
          stale: false,
          error: errorInfo,
          nextRetryAt,
          retryAfterSeconds,
        });
      })
      .finally(() => {
        inFlight = null;
      });

    return inFlight;
  }

  async function getMatchScorecard(matchId, { forceRefresh = false } = {}) {
    if (!isConfigured) {
      return {
        configured: false,
        available: false,
        scorecard: null,
        error: "CRICKET_API_NOT_CONFIGURED",
      };
    }

    const now = nowFn();
    const cached = scorecardCache.get(matchId);
    if (!forceRefresh && cached && now < cached.expiresAt) {
      return cached.payload;
    }

    if (getCooldownInfo(now)) {
      return {
        configured: true,
        available: Boolean(cached?.payload?.scorecard),
        scorecard: cached?.payload?.scorecard || null,
        message: "Scorecard updates are temporarily paused due to provider rate limits.",
      };
    }

    if (typeof client.getMatchScorecard !== "function") {
      return {
        configured: true,
        available: false,
        scorecard: null,
        message: "Scorecard is not available for this match yet.",
      };
    }

    try {
      const res = await client.getMatchScorecard(matchId);
      const scorecard = res?.data ? normalizeCricketScorecard(res.data) : null;
      const payload = {
        configured: true,
        available: Boolean(scorecard),
        scorecard,
        message: scorecard ? null : "Detailed scorecard is not available for this match yet.",
      };
      scorecardCache.set(matchId, {
        expiresAt: now + Math.min(120_000, cacheTtlMs),
        payload,
      });
      return payload;
    } catch (err) {
      if (err?.code === "CRICKET_API_QUOTA") {
        recordQuotaCooldown(err, now);
      }
      return {
        configured: true,
        available: false,
        scorecard: null,
        message:
          err?.code === "CRICKET_API_QUOTA"
            ? "Scorecard updates are temporarily paused due to provider rate limits."
            : "Scorecard information is currently unavailable.",
      };
    }
  }

  async function getMatchById(matchId, { forceRefresh = false } = {}) {
    if (!isConfigured) {
      return { match: null, configured: false, error: "CRICKET_API_NOT_CONFIGURED" };
    }

    const now = nowFn();
    const minCooldownMs = Math.min(30_000, cacheTtlMs);
    const cachedInfo = matchInfoCache.get(matchId);

    const attachScorecard = async (baseMatch) => {
      if (!baseMatch) return baseMatch;
      if (baseMatch.classification === "UPCOMING") return baseMatch;
      const scRes = await getMatchScorecard(matchId, { forceRefresh });
      if (!scRes?.scorecard) return baseMatch;
      return {
        ...baseMatch,
        scorecard: scRes.scorecard,
        capabilities: {
          ...baseMatch.capabilities,
          scorecard: true,
        },
      };
    };

    // Return cached /match_info enrichment if fresh (and respects 30s refresh cooldown)
    if (
      cachedInfo &&
      ((!forceRefresh && now < cachedInfo.expiresAt) ||
        (forceRefresh && now - cachedInfo.fetchedMs < minCooldownMs))
    ) {
      const freshness = computeMatchFreshness(cachedInfo.match, {
        scoreChangedAt: trackScoreChange(cachedInfo.match, cachedInfo.match.fetchedAt),
        staleCache: false,
        nowMs: now,
      });
      const matchWithSc = await attachScorecard({ ...cachedInfo.match, freshness });
      return {
        match: matchWithSc,
        configured: true,
        lastUpdated: cachedInfo.match.fetchedAt,
        stale: freshness.isDataStale,
        error: null,
      };
    }

    // Attempt live /match_info for freshest score + tossWinner/tossChoice (unless in quota cooldown)
    if (!getCooldownInfo(now)) {
      try {
        const res = await client.getMatchInfo(matchId);
        const fetchedAt = new Date(now).toISOString();
        const rawMatch = res?.data ? normalizeCricketMatch(res.data, fetchedAt) : null;
        if (rawMatch) {
          const enriched = saveBestMatch(rawMatch, fetchedAt);
          matchInfoCache.set(matchId, {
            expiresAt: now + Math.min(60_000, cacheTtlMs),
            fetchedMs: now,
            match: enriched,
          });
          // Keep homepage list cache synchronized whenever /match_info is ahead!
          if (cache?.payload?.matches) {
            const updatedList = cache.payload.matches.map((m) =>
              m.id === matchId ? enriched : m
            );
            const nextDigest = computeMatchesDigest(updatedList);
            cache.payload = buildPayload({
              matches: updatedList,
              fetchedAt: cache.payload.lastUpdated || fetchedAt,
              quota: cache.payload.quota,
              stale: cache.payload.stale,
              error: cache.payload.error,
            });
            if (lastDigest !== nextDigest) {
              lastDigest = nextDigest;
              if (bus && typeof bus.publish === "function") {
                bus.publish(REAL_FEED_ROOM, {
                  type: "real_matches_update",
                  provider: cache.payload.provider,
                  lastUpdated: fetchedAt,
                  grouped: cache.payload.grouped,
                  matches: cache.payload.matches,
                });
              }
            }
          }
          const matchWithSc = await attachScorecard(enriched);
          return {
            match: matchWithSc,
            configured: true,
            lastUpdated: fetchedAt,
            stale: enriched.freshness.isDataStale,
            error: null,
          };
        }
      } catch (err) {
        if (err?.code === "CRICKET_API_QUOTA") {
          recordQuotaCooldown(err, now);
        }
        // Fall back to list cache below if /match_info fails or hits quota
      }
    }

    const listPayload = await getMatches();
    const listMatch = listPayload.matches.find((m) => m.id === matchId);
    if (listMatch) {
      const freshness = computeMatchFreshness(listMatch, {
        scoreChangedAt: scoreChangeMap.get(matchId)?.changedAt || listPayload.lastUpdated,
        staleCache: Boolean(listPayload.stale),
        nowMs: now,
      });
      return {
        match: { ...listMatch, freshness },
        configured: true,
        lastUpdated: listPayload.lastUpdated,
        stale: Boolean(listPayload.stale || freshness.isDataStale),
        error: listPayload.error,
      };
    }

    return {
      match: null,
      configured: true,
      lastUpdated: listPayload.lastUpdated,
      stale: Boolean(listPayload.stale),
      error: listPayload.error,
    };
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
          img: upgradeCricapiImageUrl(s.img, 240),
          players: s.players
            .filter((p) => p && p.name)
            .map((p) => ({
              id: p.id ? String(p.id) : String(p.name),
              name: String(p.name).trim(),
              role: p.role ? String(p.role).trim() : null,
              battingStyle: p.battingStyle ? String(p.battingStyle).trim() : null,
              bowlingStyle: p.bowlingStyle ? String(p.bowlingStyle).trim() : null,
              country: p.country ? String(p.country).trim() : null,
              img: upgradeCricapiImageUrl(p.playerImg, 240),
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
    getMatchScorecard,
    getMatchSquad,
    getCachedSnapshot,
    startPolling,
    stopPolling,
  };
}
