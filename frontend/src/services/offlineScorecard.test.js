import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  clearOfflineScorecards,
  formatOfflineTimestamp,
  groupOfflineMatches,
  loadDemoScorecard,
  loadLatestDemoScorecard,
  loadRealMatchDetail,
  loadRealMatchesList,
  saveDemoScorecard,
  saveRealMatchDetail,
  saveRealMatchesList,
} from "./offlineScorecard.js";

const SAMPLE_SCOREBOARD = {
  matchId: "demo",
  teamA: "India",
  teamB: "Australia",
  cycle: 3,
  innings: 1,
  oversLimit: 20,
  battingTeam: "India",
  bowlingTeam: "Australia",
  runs: 84,
  wickets: 2,
  legalBalls: 54,
  overs: "9.0",
  runRate: "9.33",
  target: null,
  runsRequired: null,
  ballsRemaining: 66,
  requiredRunRate: null,
  partnership: { runs: 32, balls: 20 },
  lastSixBalls: ["1", "4", "0", "2", "6", "1"],
  extras: { total: 4, wide: 2, noball: 1, bye: 0, legbye: 1 },
  batters: {
    "Virat Kohli": { name: "Virat Kohli", runs: 42, balls: 26, fours: 5, sixes: 1, out: false },
  },
  bowlers: {
    "Mitchell Starc": { name: "Mitchell Starc", legalBalls: 18, overs: "3.0", maidens: 0, runsConceded: 26, wickets: 1, economy: "8.67" },
  },
  striker: "Virat Kohli",
  nonStriker: "Suryakumar Yadav",
  currentBowler: "Mitchell Starc",
  status: "live",
  lastSeq: 54,
  // Sensitive fields that MUST NEVER be stored:
  password: "super-secret-password",
  passwordHash: "$2b$10$abcdef",
  token: "jwt-secret-token",
  email: "private@example.com",
  userId: "user-123",
  chatMessages: [{ text: "hello" }],
  predictions: [{ bucket: "6-10" }],
};

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  window.localStorage.clear();
});

describe("offlineScorecard service", () => {
  it("saves and restores a sanitized demo scorecard without private user data", () => {
    const savedAt = "2026-12-26T15:30:45.000Z";
    const ok = saveDemoScorecard("demo", {
      scoreboard: SAMPLE_SCOREBOARD,
      balls: [
        { seq: 53, display: "8.5", batter: "Virat Kohli", bowler: "Mitchell Starc", runs: 6, extras: { type: null, runs: 0 }, wicket: null, commentary: "Massive six!", secret: "nope" },
        { seq: 54, display: "9.0", batter: "Virat Kohli", bowler: "Mitchell Starc", runs: 1, extras: { type: null, runs: 0 }, wicket: null, commentary: "Single to cover." },
      ],
      lastSeq: 54,
      savedAt,
    });

    expect(ok).toBe(true);
    const rawJson = window.localStorage.getItem("krikbuzz_offline_demo_scorecards_v1");
    expect(rawJson).not.toContain("super-secret-password");
    expect(rawJson).not.toContain("$2b$10$abcdef");
    expect(rawJson).not.toContain("jwt-secret-token");
    expect(rawJson).not.toContain("private@example.com");
    expect(rawJson).not.toContain("user-123");
    expect(rawJson).not.toContain("chatMessages");
    expect(rawJson).not.toContain("predictions");
    expect(rawJson).not.toContain('"secret"');

    const loaded = loadDemoScorecard("demo");
    expect(loaded).not.toBeNull();
    expect(loaded.savedAt).toBe(savedAt);
    expect(loaded.lastSeq).toBe(54);
    expect(loaded.scoreboard.runs).toBe(84);
    expect(loaded.scoreboard.wickets).toBe(2);
    expect(loaded.recentBalls).toHaveLength(2);
    expect(loadLatestDemoScorecard()?.matchId).toBe("demo");
  });

  it("caps saved real match details to 5 most recent entries", () => {
    for (let i = 1; i <= 7; i += 1) {
      saveRealMatchDetail(`m-${i}`, {
        match: { id: `m-${i}`, name: `Match ${i}`, classification: "COMPLETED", teams: ["A", "B"] },
        savedAt: new Date(1_700_000_000_000 + i * 60_000).toISOString(),
      });
    }

    expect(loadRealMatchDetail("m-1")).toBeNull();
    expect(loadRealMatchDetail("m-2")).toBeNull();
    expect(loadRealMatchDetail("m-7")?.match.id).toBe("m-7");
    expect(loadRealMatchDetail("m-3")?.match.id).toBe("m-3");
  });

  it("never classifies cached offline matches as LIVE", () => {
    saveRealMatchesList({
      matches: [
        { id: "live-1", name: "Team A vs Team B", classification: "LIVE", token: "strip-me" },
        { id: "up-1", name: "Team C vs Team D", classification: "UPCOMING" },
        { id: "done-1", name: "Team E vs Team F", classification: "COMPLETED" },
      ],
      lastUpdated: "2026-12-26T15:00:00.000Z",
    });

    const raw = window.localStorage.getItem("krikbuzz_offline_real_matches_v1");
    expect(raw).not.toContain("strip-me");

    const loaded = loadRealMatchesList();
    const grouped = groupOfflineMatches(loaded.matches);
    expect(grouped.live).toHaveLength(0);
    expect(grouped.unknown).toHaveLength(1);
    expect(grouped.unknown[0].freshness?.staleReason).toBe("offline_cached");
    expect(grouped.upcoming).toHaveLength(1);
    expect(grouped.completed).toHaveLength(1);
  });

  it("returns null safely on corrupted localStorage JSON", () => {
    window.localStorage.setItem("krikbuzz_offline_demo_scorecards_v1", "{bad-json");
    expect(loadDemoScorecard("demo")).toBeNull();
    expect(loadLatestDemoScorecard()).toBeNull();
  });

  it("formats exact IST timestamp and clears all offline entries", () => {
    const label = formatOfflineTimestamp("2026-12-26T15:30:45.000Z", "en-IN");
    expect(label).toContain("2026");
    expect(label).toContain("IST");
    expect(label).toContain("45");

    saveDemoScorecard("demo", { scoreboard: SAMPLE_SCOREBOARD, lastSeq: 54 });
    clearOfflineScorecards();
    expect(loadDemoScorecard("demo")).toBeNull();
  });
});
