import { useCallback, useEffect, useRef, useState } from "react";
import { fetchRealCricketMatches } from "../services/api.js";
import { createLiveSocket } from "../services/liveSocket.js";
import {
  groupOfflineMatches,
  loadRealMatchesList,
  saveRealMatchesList,
} from "../services/offlineScorecard.js";

const EMPTY_GROUPED = { live: [], upcoming: [], completed: [], delayed: [], unknown: [] };

export function useRealCricketData() {
  const [data, setData] = useState({
    provider: "cricketdata",
    configured: true,
    lastUpdated: null,
    stale: false,
    offlineSnapshot: false,
    error: null,
    nextRetryAt: null,
    grouped: EMPTY_GROUPED,
    matches: [],
  });
  const [loading, setLoading] = useState(true);
  const [requestError, setRequestError] = useState({ code: null, message: "" });
  const socketRef = useRef(null);

  const applyOfflineFallback = useCallback(() => {
    const saved = loadRealMatchesList();
    if (!saved || saved.matches.length === 0) return false;
    setData({
      provider: "cricketdata",
      configured: true,
      lastUpdated: saved.lastUpdated || saved.savedAt,
      stale: true,
      offlineSnapshot: true,
      error: {
        code: "OFFLINE_CACHE",
        message: "Showing saved match data from your last online visit.",
      },
      nextRetryAt: null,
      grouped: groupOfflineMatches(saved.matches),
      matches: saved.matches,
    });
    return true;
  }, []);

  const load = useCallback(
    async (signal) => {
      setLoading(true);
      setRequestError({ code: null, message: "" });

      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        applyOfflineFallback();
        setRequestError({
          code: "OFFLINE",
          message: "You are offline. Saved match data is shown without LIVE badges.",
        });
        setLoading(false);
        return;
      }

      try {
        const res = await fetchRealCricketMatches(signal);
        const matches = Array.isArray(res?.matches) ? res.matches : [];
        const isStale = Boolean(res?.stale);
        const lastUpdated = res?.lastUpdated || null;

        setData({
          provider: res?.provider || "cricketdata",
          configured: Boolean(res?.configured),
          lastUpdated,
          stale: isStale,
          offlineSnapshot: false,
          error: res?.error || null,
          nextRetryAt: res?.nextRetryAt || null,
          grouped: res?.grouped || EMPTY_GROUPED,
          matches,
        });

        if (matches.length > 0 && !isStale) {
          saveRealMatchesList({ matches, lastUpdated });
        }
      } catch (err) {
        if (err.name === "AbortError") return;
        const isQuota = err.code === "CRICKET_API_QUOTA" || err.status === 429;
        const isNotConf = err.code === "CRICKET_API_NOT_CONFIGURED";
        const restoredOffline = !isQuota && !isNotConf && applyOfflineFallback();

        if (!restoredOffline) {
          setData((prev) => {
            const prevLive = prev.grouped?.live || [];
            return {
              ...prev,
              configured: !isNotConf,
              stale: prev.matches.length > 0,
              offlineSnapshot: prev.matches.length > 0,
              grouped:
                prevLive.length > 0
                  ? {
                      ...prev.grouped,
                      live: [],
                      unknown: [
                        ...prevLive.map((m) => ({
                          ...m,
                          freshness: {
                            ...(m.freshness || {}),
                            isDataStale: true,
                            staleReason: "cached_error",
                          },
                        })),
                        ...(prev.grouped?.unknown || []),
                      ],
                    }
                  : prev.grouped,
              error: {
                code: isQuota
                  ? "CRICKET_API_QUOTA"
                  : isNotConf
                    ? "CRICKET_API_NOT_CONFIGURED"
                    : "CRICKET_API_ERROR",
                message: isQuota
                  ? "Live cricket data is temporarily paused due to provider rate limits. Please try again in a few minutes."
                  : "Official cricket data is temporarily unavailable. Please try again shortly.",
              },
            };
          });
        }

        setRequestError({
          code: isQuota
            ? "CRICKET_API_QUOTA"
            : isNotConf
              ? "CRICKET_API_NOT_CONFIGURED"
              : "CRICKET_API_ERROR",
          message: isQuota
            ? "Official feed is temporarily paused due to provider limits."
            : "Official cricket feed is temporarily unavailable.",
        });
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [applyOfflineFallback]
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);

    const socket = createLiveSocket({
      matchId: "live-feed",
      getSince: () => null,
      onEvent: (event) => {
        if (
          (event.type === "real_matches_update" ||
            (event.type === "real_snapshot" && event.lastUpdated)) &&
          event.grouped
        ) {
          const isStale = Boolean(event.stale);
          const nextGrouped =
            isStale && Array.isArray(event.grouped.live) && event.grouped.live.length > 0
              ? {
                  ...event.grouped,
                  live: [],
                  unknown: [...event.grouped.live, ...(event.grouped.unknown || [])],
                }
              : event.grouped;
          const nextMatches = Array.isArray(event.matches) ? event.matches : null;
          setData((prev) => ({
            ...prev,
            provider: event.provider || prev.provider,
            configured: true,
            lastUpdated: event.lastUpdated || prev.lastUpdated,
            stale: isStale,
            offlineSnapshot: false,
            error: event.error || null,
            grouped: nextGrouped,
            matches: nextMatches ?? prev.matches,
          }));
          if (nextMatches && nextMatches.length > 0 && !isStale) {
            saveRealMatchesList({ matches: nextMatches, lastUpdated: event.lastUpdated });
          }
        }
      },
    });
    socketRef.current = socket;
    if (typeof navigator === "undefined" || navigator.onLine !== false) {
      socket.connect();
    }

    function handleOnline() {
      load();
      socket.reconnectNow?.();
    }

    window.addEventListener("online", handleOnline);

    return () => {
      controller.abort();
      window.removeEventListener("online", handleOnline);
      socket.close();
      socketRef.current = null;
    };
  }, [load]);

  const isQuotaLimited =
    requestError.code === "CRICKET_API_QUOTA" ||
    data.error?.code === "CRICKET_API_QUOTA";
  const isNotConfigured =
    requestError.code === "CRICKET_API_NOT_CONFIGURED" || !data.configured;
  const isUnavailable = Boolean(requestError.message) || isNotConfigured;

  // Respectful 5-minute refresh; paused completely when quota-limited or unconfigured
  useEffect(() => {
    if (isNotConfigured) return undefined;
    if (isQuotaLimited) {
      const retryMs = data.nextRetryAt ? Date.parse(data.nextRetryAt) : NaN;
      if (!Number.isNaN(retryMs) && retryMs > Date.now()) {
        const waitMs = Math.min(retryMs - Date.now() + 2000, 30 * 60_000);
        const timer = setTimeout(() => {
          if (document.visibilityState === "visible" && navigator.onLine !== false) load();
        }, waitMs);
        return () => clearTimeout(timer);
      }
      return undefined;
    }

    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine !== false) load();
    }, 300_000);
    return () => clearInterval(timer);
  }, [isQuotaLimited, isNotConfigured, data.nextRetryAt, load]);

  return {
    data,
    loading,
    isQuotaLimited,
    isNotConfigured,
    isUnavailable,
    refresh: () => load(),
  };
}
