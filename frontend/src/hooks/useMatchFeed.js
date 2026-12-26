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

export function useMatchFeed(matchId) {
  const [state, dispatch] = useReducer(feedReducer, undefined, createInitialFeedState);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const lastSeqRef = useRef(0);
  const replayInFlightRef = useRef(false);

  useEffect(() => {
    lastSeqRef.current = state.lastSeq;
  }, [state.lastSeq]);

  const loadInitial = useCallback(
    async (signal) => {
      setLoading(true);
      setError("");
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

        dispatch({
          type: "INIT",
          scoreboard: detail.scoreboard,
          balls: ballsRes.balls || [],
          lastSeq: detail.lastSeq ?? 0,
          chatMessages: chatRes.messages || [],
          leaderboard: boardRes.leaderboard || [],
          predictionOpen: openRes,
        });
        lastSeqRef.current = detail.lastSeq ?? 0;
      } catch (err) {
        if (err.name === "AbortError") return;
        setError(err.message || "Unable to load live match data.");
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [matchId]
  );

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
        },
        onEvent: (event) => {
          dispatch({ type: "WS_EVENT", event });
        },
      });
      socket.connect();
    });

    return () => {
      controller.abort();
      if (socket) socket.close();
    };
  }, [matchId, loadInitial]);

  // Automatic REST gap replay whenever feedReducer detects a missing sequence
  useEffect(() => {
    if (state.gapNeededFrom === null || replayInFlightRef.current) return;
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
    const controller = new AbortController();
    loadInitial(controller.signal);
  }, [loadInitial]);

  return {
    ...state,
    loading,
    error,
    retry,
    dispatch,
  };
}
