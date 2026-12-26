import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { createInitialFeedState, feedReducer } from "../domain/feedReducer.js";
import {
  fetchChatHistory,
  fetchLeaderboard,
  fetchMatchBalls,
  fetchMatchDetail,
  fetchOpenPrediction,
} from "../services/api.js";
import { createLiveSocket } from "../services/liveSocket.js";
import {
  loadDemoScorecard,
  saveDemoScorecard,
} from "../services/offlineScorecard.js";

export function useMatchFeed(matchId) {
  const [state, dispatch] = useReducer(feedReducer, undefined, createInitialFeedState);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== "undefined" && typeof navigator.onLine === "boolean"
      ? !navigator.onLine
      : false
  );
  const [isOfflineSnapshot, setIsOfflineSnapshot] = useState(false);
  const [savedSnapshotAt, setSavedSnapshotAt] = useState(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const lastSeqRef = useRef(0);
  const scoreboardRef = useRef(null);
  const ballsRef = useRef([]);
  const lastUpdatedAtRef = useRef(null);
  const replayInFlightRef = useRef(false);
  const lastSaveMsRef = useRef(0);
  const socketRef = useRef(null);

  useEffect(() => {
    lastSeqRef.current = state.lastSeq;
    scoreboardRef.current = state.scoreboard;
    ballsRef.current = state.balls;
  }, [state.lastSeq, state.scoreboard, state.balls]);

  useEffect(() => {
    lastUpdatedAtRef.current = lastUpdatedAt;
  }, [lastUpdatedAt]);

  // Persist sanitized public scorecard updates (throttled to avoid storage thrashing)
  useEffect(() => {
    if (!state.scoreboard || isOfflineSnapshot || isOffline) return;
    const now = Date.now();
    if (now - lastSaveMsRef.current < 1200 && state.balls.length > 0) {
      return;
    }
    lastSaveMsRef.current = now;
    const timestamp = new Date(now).toISOString();
    setLastUpdatedAt(timestamp);
    saveDemoScorecard(matchId, {
      scoreboard: state.scoreboard,
      balls: state.balls,
      lastSeq: state.lastSeq,
      savedAt: timestamp,
    });
  }, [matchId, state.scoreboard, state.balls, state.lastSeq, isOfflineSnapshot, isOffline]);

  const hydrateFromOffline = useCallback(() => {
    const saved = loadDemoScorecard(matchId);
    if (!saved?.scoreboard) return false;
    dispatch({
      type: "INIT",
      scoreboard: saved.scoreboard,
      balls: saved.recentBalls || [],
      lastSeq: saved.lastSeq ?? 0,
      chatMessages: [],
      leaderboard: [],
      predictionOpen: null,
    });
    dispatch({ type: "SET_CONNECTION", status: "disconnected" });
    lastSeqRef.current = saved.lastSeq ?? 0;
    setIsOfflineSnapshot(true);
    setSavedSnapshotAt(saved.savedAt || null);
    setLastUpdatedAt(saved.savedAt || null);
    setError("");
    return true;
  }, [matchId]);

  const loadInitial = useCallback(
    async (signal) => {
      setLoading(true);
      setError("");

      // Fast offline path: show saved public scorecard right away
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setIsOffline(true);
        const restored = hydrateFromOffline();
        if (!restored) {
          setIsOfflineSnapshot(true);
          setSavedSnapshotAt(null);
          setError("No saved scorecard available offline.");
        }
        setLoading(false);
        return;
      }

      try {
        const chatPromise = fetchChatHistory(matchId, signal).catch(() => ({ messages: [] }));
        const boardPromise = fetchLeaderboard(matchId, signal).catch(() => ({ leaderboard: [] }));
        const openPromise = fetchOpenPrediction(matchId, signal).catch(() => null);

        const detail = await fetchMatchDetail(matchId, signal);
        const initialSince = Math.max(0, (detail.lastSeq ?? 0) - 60);
        const ballsRes = await fetchMatchBalls(matchId, initialSince, signal);

        const [chatRes, boardRes, openRes] = await Promise.all([
          chatPromise,
          boardPromise,
          openPromise,
        ]);

        const fetchedAt = new Date().toISOString();
        const balls = ballsRes.balls || [];
        const resolvedSeq = detail.lastSeq ?? 0;

        dispatch({
          type: "INIT",
          scoreboard: detail.scoreboard,
          balls,
          lastSeq: resolvedSeq,
          chatMessages: chatRes.messages || [],
          leaderboard: boardRes.leaderboard || [],
          predictionOpen: openRes,
        });
        lastSeqRef.current = resolvedSeq;
        setIsOffline(false);
        setIsOfflineSnapshot(false);
        setSavedSnapshotAt(fetchedAt);
        setLastUpdatedAt(fetchedAt);
        lastSaveMsRef.current = Date.now();
        saveDemoScorecard(matchId, {
          scoreboard: detail.scoreboard,
          balls,
          lastSeq: resolvedSeq,
          savedAt: fetchedAt,
        });
      } catch (err) {
        if (err.name === "AbortError") return;
        const restored = hydrateFromOffline();
        if (!restored) {
          setIsOfflineSnapshot(false);
          setError(err.message || "Unable to load live match data.");
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [matchId, hydrateFromOffline]
  );

  const syncAfterReconnect = useCallback(async () => {
    if (replayInFlightRef.current) return;
    replayInFlightRef.current = true;
    setIsSyncing(true);
    setError("");
    const controller = new AbortController();

    try {
      const detail = await fetchMatchDetail(matchId, controller.signal);
      const prevCycle = scoreboardRef.current?.cycle ?? null;
      const nextCycle = detail.scoreboard?.cycle ?? null;
      const prevSeq = lastSeqRef.current;
      const hasExisting = Boolean(scoreboardRef.current);

      if (hasExisting && prevCycle !== null && nextCycle === prevCycle && detail.lastSeq >= prevSeq) {
        // Recover missed deliveries strictly using existing sequence-number replay
        const replayRes = await fetchMatchBalls(matchId, prevSeq, controller.signal);
        const missedBalls = replayRes.balls || [];
        if (missedBalls.length > 0) {
          dispatch({ type: "REPLAY_LOADED", balls: missedBalls });
        } else if (detail.scoreboard) {
          dispatch({
            type: "WS_EVENT",
            event: {
              type: "snapshot",
              scoreboard: detail.scoreboard,
              lastSeq: detail.lastSeq ?? prevSeq,
            },
          });
        }

        // Refresh companion panels without resetting deduplicated ball state
        fetchChatHistory(matchId, controller.signal)
          .then((res) => dispatch({ type: "SET_CHAT_HISTORY", messages: res.messages || [] }))
          .catch(() => {});
        fetchLeaderboard(matchId, controller.signal)
          .then((res) => dispatch({ type: "SET_LEADERBOARD", leaderboard: res.leaderboard || [] }))
          .catch(() => {});
        fetchOpenPrediction(matchId, controller.signal)
          .then((res) => dispatch({ type: "SET_PREDICTION_OPEN", predictionOpen: res }))
          .catch(() => {});

        const syncedAt = new Date().toISOString();
        setIsOffline(false);
        setIsOfflineSnapshot(false);
        setSavedSnapshotAt(syncedAt);
        setLastUpdatedAt(syncedAt);
        lastSaveMsRef.current = Date.now();
        saveDemoScorecard(matchId, {
          scoreboard: detail.scoreboard,
          balls: [...ballsRef.current, ...missedBalls],
          lastSeq: Math.max(prevSeq, detail.lastSeq ?? 0),
          savedAt: syncedAt,
        });
      } else {
        // Fresh load if no cached scorecard exists or simulator rolled to a new cycle
        await loadInitial(controller.signal);
      }

      // Immediately resume live WebSocket with current sequence cursor
      socketRef.current?.reconnectNow?.();
    } catch {
      // Remain honest about offline/saved status if server is still unreachable
      if (scoreboardRef.current) {
        setIsOfflineSnapshot(true);
      }
    } finally {
      replayInFlightRef.current = false;
      setIsSyncing(false);
    }
  }, [matchId, loadInitial]);

  // Initial REST hydration + native WebSocket subscription
  useEffect(() => {
    const controller = new AbortController();
    let socket = null;

    loadInitial(controller.signal).then(() => {
      if (controller.signal.aborted) return;
      socket = createLiveSocket({
        matchId,
        getSince: () => lastSeqRef.current,
        onStatusChange: (status) => {
          dispatch({ type: "SET_CONNECTION", status });
          if (status === "connected") {
            setIsOfflineSnapshot(false);
          }
        },
        onEvent: (event) => {
          dispatch({ type: "WS_EVENT", event });
        },
      });
      socketRef.current = socket;
      if (typeof navigator === "undefined" || navigator.onLine !== false) {
        socket.connect();
      }
    });

    return () => {
      controller.abort();
      if (socket) socket.close();
      socketRef.current = null;
    };
  }, [matchId, loadInitial]);

  // React to browser online/offline transitions
  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    function handleOffline() {
      setIsOffline(true);
      if (scoreboardRef.current) {
        const snapshotAt = new Date().toISOString();
        const resolvedSaved = lastUpdatedAtRef.current || snapshotAt;
        setIsOfflineSnapshot(true);
        setSavedSnapshotAt((prev) => prev || resolvedSaved);
        saveDemoScorecard(matchId, {
          scoreboard: scoreboardRef.current,
          balls: ballsRef.current,
          lastSeq: lastSeqRef.current,
          savedAt: resolvedSaved,
        });
      }
      dispatch({ type: "SET_CONNECTION", status: "disconnected" });
    }

    function handleOnline() {
      setIsOffline(false);
      syncAfterReconnect();
    }

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [matchId, syncAfterReconnect]);

  // Automatic REST gap replay whenever feedReducer detects a missing sequence
  useEffect(() => {
    if (state.gapNeededFrom === null || replayInFlightRef.current) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    replayInFlightRef.current = true;
    const controller = new AbortController();

    fetchMatchBalls(matchId, state.gapNeededFrom, controller.signal)
      .then((res) => {
        dispatch({ type: "REPLAY_LOADED", balls: res.balls || [] });
      })
      .catch(() => {
        // Next WS reconnect/event will retry replay
      })
      .finally(() => {
        replayInFlightRef.current = false;
      });

    return () => {
      controller.abort();
    };
  }, [matchId, state.gapNeededFrom]);

  const retry = useCallback(() => {
    if (scoreboardRef.current) {
      syncAfterReconnect();
      return;
    }
    const controller = new AbortController();
    loadInitial(controller.signal).then(() => {
      if (typeof navigator === "undefined" || navigator.onLine !== false) {
        socketRef.current?.reconnectNow?.();
      }
    });
  }, [syncAfterReconnect, loadInitial]);

  return {
    ...state,
    loading,
    error,
    isOffline,
    isOfflineSnapshot,
    savedSnapshotAt,
    lastUpdatedAt,
    isSyncing,
    retry,
    dispatch,
  };
}
