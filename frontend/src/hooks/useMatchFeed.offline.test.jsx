import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearOfflineScorecards, saveDemoScorecard } from "../services/offlineScorecard.js";
import { useMatchFeed } from "./useMatchFeed.js";

const apiMocks = vi.hoisted(() => ({
  fetchMatchDetail: vi.fn(),
  fetchMatchBalls: vi.fn(),
  fetchChatHistory: vi.fn(),
  fetchLeaderboard: vi.fn(),
  fetchOpenPrediction: vi.fn(),
}));

const socketState = vi.hoisted(() => ({
  reconnectNow: vi.fn(),
  close: vi.fn(),
  onEvent: null,
  onStatusChange: null,
  getSince: null,
}));

vi.mock("../services/api.js", () => ({
  fetchMatchDetail: apiMocks.fetchMatchDetail,
  fetchMatchBalls: apiMocks.fetchMatchBalls,
  fetchChatHistory: apiMocks.fetchChatHistory,
  fetchLeaderboard: apiMocks.fetchLeaderboard,
  fetchOpenPrediction: apiMocks.fetchOpenPrediction,
}));

vi.mock("../services/liveSocket.js", () => ({
  createLiveSocket: ({ onEvent, onStatusChange, getSince }) => {
    socketState.onEvent = onEvent;
    socketState.onStatusChange = onStatusChange;
    socketState.getSince = getSince;
    return {
      connect: vi.fn(() => onStatusChange?.("connected")),
      close: socketState.close,
      reconnectNow: socketState.reconnectNow,
      getStatus: () => "connected",
    };
  },
}));

const makeScoreboard = (runs, seq, cycle = 2) => ({
  matchId: "demo",
  teamA: "India",
  teamB: "Australia",
  cycle,
  innings: 1,
  oversLimit: 20,
  battingTeam: "India",
  bowlingTeam: "Australia",
  runs,
  wickets: 0,
  legalBalls: seq,
  overs: `${Math.floor(seq / 6)}.${seq % 6}`,
  runRate: "8.00",
  lastSeq: seq,
  batters: {},
  bowlers: {},
  extras: { total: 0, wide: 0, noball: 0, bye: 0, legbye: 0 },
});

function setNavigatorOnline(value) {
  Object.defineProperty(window.navigator, "onLine", {
    configurable: true,
    get: () => value,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  clearOfflineScorecards();
  setNavigatorOnline(true);

  apiMocks.fetchChatHistory.mockResolvedValue({ messages: [] });
  apiMocks.fetchLeaderboard.mockResolvedValue({ leaderboard: [] });
  apiMocks.fetchOpenPrediction.mockResolvedValue({ open: true });
});

afterEach(() => {
  cleanup();
  clearOfflineScorecards();
  setNavigatorOnline(true);
});

describe("useMatchFeed offline & reconnect replay", () => {
  it("loads saved scorecard offline with exact timestamp and NEVER marks as connected", async () => {
    const savedAt = "2026-12-26T15:10:20.000Z";
    saveDemoScorecard("demo", {
      scoreboard: makeScoreboard(42, 30, 2),
      balls: [{ seq: 30, display: "5.0", batter: "Rohit Sharma", bowler: "Pat Cummins", runs: 2, extras: { type: null, runs: 0 }, wicket: null }],
      lastSeq: 30,
      savedAt,
    });
    setNavigatorOnline(false);

    const { result } = renderHook(() => useMatchFeed("demo"));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.isOffline).toBe(true);
    expect(result.current.isOfflineSnapshot).toBe(true);
    expect(result.current.savedSnapshotAt).toBe(savedAt);
    expect(result.current.scoreboard?.runs).toBe(42);
    expect(result.current.connectionStatus).toBe("disconnected");
    expect(apiMocks.fetchMatchDetail).not.toHaveBeenCalled();
  });

  it("shows empty offline state when no scorecard was previously saved", async () => {
    setNavigatorOnline(false);

    const { result } = renderHook(() => useMatchFeed("demo"));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.isOfflineSnapshot).toBe(true);
    expect(result.current.scoreboard).toBeNull();
    expect(result.current.savedSnapshotAt).toBeNull();
  });

  it("reconnects on online event, replays missed deliveries without duplicates, and calls reconnectNow", async () => {
    // Initial online hydration up to seq 2
    apiMocks.fetchMatchDetail.mockResolvedValueOnce({
      scoreboard: makeScoreboard(5, 2, 2),
      lastSeq: 2,
    });
    apiMocks.fetchMatchBalls.mockResolvedValueOnce({
      balls: [
        { type: "ball", seq: 1, runs: 1, extras: { type: null, runs: 0 }, wicket: null, scoreboard: makeScoreboard(1, 1, 2) },
        { type: "ball", seq: 2, runs: 4, extras: { type: null, runs: 0 }, wicket: null, scoreboard: makeScoreboard(5, 2, 2) },
      ],
    });

    const { result } = renderHook(() => useMatchFeed("demo"));

    await waitFor(() => {
      expect(result.current.lastSeq).toBe(2);
    });

    // Drop offline
    act(() => {
      setNavigatorOnline(false);
      window.dispatchEvent(new Event("offline"));
    });

    expect(result.current.isOffline).toBe(true);
    expect(result.current.isOfflineSnapshot).toBe(true);

    // Come back online while backend moved to seq 4 (includes duplicate seq 2!)
    apiMocks.fetchMatchDetail.mockResolvedValueOnce({
      scoreboard: makeScoreboard(11, 4, 2),
      lastSeq: 4,
    });
    apiMocks.fetchMatchBalls.mockResolvedValueOnce({
      balls: [
        { type: "ball", seq: 2, runs: 4, extras: { type: null, runs: 0 }, wicket: null, scoreboard: makeScoreboard(5, 2, 2) },
        { type: "ball", seq: 3, runs: 0, extras: { type: null, runs: 0 }, wicket: null, scoreboard: makeScoreboard(5, 3, 2) },
        { type: "ball", seq: 4, runs: 6, extras: { type: null, runs: 0 }, wicket: null, scoreboard: makeScoreboard(11, 4, 2) },
      ],
    });

    act(() => {
      setNavigatorOnline(true);
      window.dispatchEvent(new Event("online"));
    });

    await waitFor(() => {
      expect(result.current.lastSeq).toBe(4);
    });

    expect(apiMocks.fetchMatchBalls).toHaveBeenLastCalledWith("demo", 2, expect.any(AbortSignal));
    expect(result.current.balls.map((b) => b.seq)).toEqual([1, 2, 3, 4]);
    expect(result.current.scoreboard?.runs).toBe(11);
    expect(result.current.isOfflineSnapshot).toBe(false);
    expect(socketState.reconnectNow).toHaveBeenCalledTimes(1);
  });
});
