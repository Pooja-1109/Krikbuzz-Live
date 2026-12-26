/**
 * Offline Scorecard persistence layer (public match data only).
 *
 * Security guarantee:
 * Every record passes through a strict field allowlist before saving to localStorage.
 * Passwords, password hashes, JWT tokens, emails, user IDs, private predictions,
 * and chat messages are NEVER stored here.
 */

const DEMO_STORAGE_KEY = "krikbuzz_offline_demo_scorecards_v1";
const REAL_LIST_KEY = "krikbuzz_offline_real_matches_v1";
const REAL_DETAIL_KEY = "krikbuzz_offline_real_detail_v1";
const MAX_DEMO_MATCHES = 3;
const MAX_DEMO_BALLS = 18;
const MAX_REAL_DETAILS = 5;
const MAX_REAL_LIST = 40;

function readStorage(key) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return false;
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function removeStorage(key) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors
  }
}

function pickBatterMap(rawBatters) {
  if (!rawBatters || typeof rawBatters !== "object") return {};
  const result = {};
  for (const [key, b] of Object.entries(rawBatters)) {
    if (!b || typeof b !== "object") continue;
    result[key] = {
      name: String(b.name ?? key),
      runs: Number.isFinite(Number(b.runs)) ? Number(b.runs) : 0,
      balls: Number.isFinite(Number(b.balls)) ? Number(b.balls) : 0,
      fours: Number.isFinite(Number(b.fours)) ? Number(b.fours) : 0,
      sixes: Number.isFinite(Number(b.sixes)) ? Number(b.sixes) : 0,
      out: Boolean(b.out),
      dismissal: typeof b.dismissal === "string" ? b.dismissal : null,
    };
  }
  return result;
}

function pickBowlerMap(rawBowlers) {
  if (!rawBowlers || typeof rawBowlers !== "object") return {};
  const result = {};
  for (const [key, bw] of Object.entries(rawBowlers)) {
    if (!bw || typeof bw !== "object") continue;
    result[key] = {
      name: String(bw.name ?? key),
      legalBalls: Number.isFinite(Number(bw.legalBalls)) ? Number(bw.legalBalls) : 0,
      overs: bw.overs != null ? String(bw.overs) : "0.0",
      maidens: Number.isFinite(Number(bw.maidens)) ? Number(bw.maidens) : 0,
      runsConceded: Number.isFinite(Number(bw.runsConceded)) ? Number(bw.runsConceded) : 0,
      wickets: Number.isFinite(Number(bw.wickets)) ? Number(bw.wickets) : 0,
      economy: bw.economy != null ? String(bw.economy) : "0.00",
    };
  }
  return result;
}

export function sanitizeScoreboard(raw) {
  if (!raw || typeof raw !== "object") return null;
  const extras = raw.extras && typeof raw.extras === "object" ? raw.extras : {};
  const partnership =
    raw.partnership && typeof raw.partnership === "object"
      ? {
          runs: Number.isFinite(Number(raw.partnership.runs)) ? Number(raw.partnership.runs) : 0,
          balls: Number.isFinite(Number(raw.partnership.balls)) ? Number(raw.partnership.balls) : 0,
        }
      : null;

  return {
    matchId: raw.matchId != null ? String(raw.matchId) : null,
    teamA: raw.teamA != null ? String(raw.teamA) : "",
    teamB: raw.teamB != null ? String(raw.teamB) : "",
    cycle: Number.isFinite(Number(raw.cycle)) ? Number(raw.cycle) : 1,
    innings: Number.isFinite(Number(raw.innings)) ? Number(raw.innings) : 1,
    oversLimit: Number.isFinite(Number(raw.oversLimit)) ? Number(raw.oversLimit) : 20,
    battingTeam: raw.battingTeam != null ? String(raw.battingTeam) : "",
    bowlingTeam: raw.bowlingTeam != null ? String(raw.bowlingTeam) : "",
    runs: Number.isFinite(Number(raw.runs)) ? Number(raw.runs) : 0,
    wickets: Number.isFinite(Number(raw.wickets)) ? Number(raw.wickets) : 0,
    legalBalls: Number.isFinite(Number(raw.legalBalls)) ? Number(raw.legalBalls) : 0,
    overs: raw.overs != null ? String(raw.overs) : "0.0",
    runRate: raw.runRate != null ? String(raw.runRate) : "0.00",
    target: raw.target != null && Number.isFinite(Number(raw.target)) ? Number(raw.target) : null,
    runsRequired:
      raw.runsRequired != null && Number.isFinite(Number(raw.runsRequired))
        ? Number(raw.runsRequired)
        : null,
    ballsRemaining:
      raw.ballsRemaining != null && Number.isFinite(Number(raw.ballsRemaining))
        ? Number(raw.ballsRemaining)
        : null,
    requiredRunRate:
      raw.requiredRunRate != null ? String(raw.requiredRunRate) : null,
    partnership,
    currentOverDeliveries: Number.isFinite(Number(raw.currentOverDeliveries))
      ? Number(raw.currentOverDeliveries)
      : 0,
    lastSixBalls: Array.isArray(raw.lastSixBalls)
      ? raw.lastSixBalls.slice(-6).map((v) => String(v))
      : [],
    extras: {
      total: Number.isFinite(Number(extras.total)) ? Number(extras.total) : 0,
      wide: Number.isFinite(Number(extras.wide)) ? Number(extras.wide) : 0,
      noball: Number.isFinite(Number(extras.noball)) ? Number(extras.noball) : 0,
      bye: Number.isFinite(Number(extras.bye)) ? Number(extras.bye) : 0,
      legbye: Number.isFinite(Number(extras.legbye)) ? Number(extras.legbye) : 0,
    },
    batters: pickBatterMap(raw.batters),
    bowlers: pickBowlerMap(raw.bowlers),
    fallOfWickets: Array.isArray(raw.fallOfWickets)
      ? raw.fallOfWickets.slice(0, 10).map((f) => ({
          wicketNumber: Number(f?.wicketNumber ?? 0),
          score: Number(f?.score ?? 0),
          batter: String(f?.batter ?? ""),
          overs: String(f?.overs ?? "0.0"),
        }))
      : [],
    striker: typeof raw.striker === "string" ? raw.striker : null,
    nonStriker: typeof raw.nonStriker === "string" ? raw.nonStriker : null,
    currentBowler: typeof raw.currentBowler === "string" ? raw.currentBowler : null,
    status: typeof raw.status === "string" ? raw.status : "saved",
    inningsComplete: Boolean(raw.inningsComplete),
    winner: typeof raw.winner === "string" ? raw.winner : null,
    result: typeof raw.result === "string" ? raw.result : null,
    lastSeq: Number.isInteger(raw.lastSeq) ? raw.lastSeq : 0,
  };
}

export function sanitizeBall(raw) {
  if (!raw || typeof raw !== "object" || !Number.isInteger(raw.seq)) return null;
  const extras = raw.extras && typeof raw.extras === "object" ? raw.extras : {};
  const wicket =
    raw.wicket && typeof raw.wicket === "object"
      ? {
          kind: typeof raw.wicket.kind === "string" ? raw.wicket.kind : "out",
          playerOut:
            typeof raw.wicket.playerOut === "string" ? raw.wicket.playerOut : "",
        }
      : null;

  return {
    type: "ball",
    seq: raw.seq,
    cycle: Number.isFinite(Number(raw.cycle)) ? Number(raw.cycle) : 1,
    innings: Number.isFinite(Number(raw.innings)) ? Number(raw.innings) : 1,
    over: Number.isFinite(Number(raw.over)) ? Number(raw.over) : 0,
    ball: Number.isFinite(Number(raw.ball)) ? Number(raw.ball) : 0,
    display: raw.display != null ? String(raw.display) : "",
    batter: typeof raw.batter === "string" ? raw.batter : "",
    bowler: typeof raw.bowler === "string" ? raw.bowler : "",
    runs: Number.isFinite(Number(raw.runs)) ? Number(raw.runs) : 0,
    extras: {
      type: typeof extras.type === "string" ? extras.type : null,
      runs: Number.isFinite(Number(extras.runs)) ? Number(extras.runs) : 0,
    },
    wicket,
    commentary: typeof raw.commentary === "string" ? raw.commentary : null,
  };
}

function sanitizeRealScorecard(rawScorecard) {
  if (!rawScorecard || !Array.isArray(rawScorecard.innings)) return null;
  return {
    innings: rawScorecard.innings.slice(0, 4).map((inn) => ({
      inning: inn?.inning ?? "",
      battingRuns: inn?.battingRuns ?? null,
      extras: inn?.extras ?? null,
      batting: Array.isArray(inn?.batting)
        ? inn.batting.slice(0, 15).map((b) => ({
            name: String(b?.name ?? ""),
            dismissal: typeof b?.dismissal === "string" ? b.dismissal : "",
            runs: Number(b?.runs ?? 0),
            balls: Number(b?.balls ?? 0),
            fours: Number(b?.fours ?? 0),
            sixes: Number(b?.sixes ?? 0),
            sr: b?.sr != null ? String(b.sr) : "",
          }))
        : [],
      bowling: Array.isArray(inn?.bowling)
        ? inn.bowling.slice(0, 12).map((w) => ({
            name: String(w?.name ?? ""),
            overs: w?.overs ?? null,
            maidens: Number(w?.maidens ?? 0),
            runs: Number(w?.runs ?? 0),
            wickets: Number(w?.wickets ?? 0),
            econ: w?.econ ?? null,
          }))
        : [],
    })),
  };
}

export function sanitizeRealMatch(raw, { includeScorecard = false } = {}) {
  if (!raw || typeof raw !== "object" || !raw.id) return null;
  const base = {
    id: String(raw.id),
    name: typeof raw.name === "string" ? raw.name : "",
    matchType: typeof raw.matchType === "string" ? raw.matchType : null,
    status: typeof raw.status === "string" ? raw.status : "",
    venue: typeof raw.venue === "string" ? raw.venue : "",
    date: typeof raw.date === "string" ? raw.date : null,
    dateTimeGMT: typeof raw.dateTimeGMT === "string" ? raw.dateTimeGMT : null,
    teams: Array.isArray(raw.teams) ? raw.teams.slice(0, 2).map(String) : [],
    teamInfo: Array.isArray(raw.teamInfo)
      ? raw.teamInfo.slice(0, 4).map((t) => ({
          name: typeof t?.name === "string" ? t.name : "",
          shortname: typeof t?.shortname === "string" ? t.shortname : "",
          img:
            typeof t?.img === "string" && /^https?:\/\//i.test(t.img)
              ? t.img
              : null,
        }))
      : [],
    scores: Array.isArray(raw.scores)
      ? raw.scores.slice(0, 4).map((s) => ({
          inning: typeof s?.inning === "string" ? s.inning : "",
          runs: s?.runs ?? null,
          wickets: s?.wickets ?? null,
          overs: s?.overs ?? null,
        }))
      : [],
    classification:
      typeof raw.classification === "string" ? raw.classification : "UNKNOWN",
    matchWinner: typeof raw.matchWinner === "string" ? raw.matchWinner : null,
    tossWinner: typeof raw.tossWinner === "string" ? raw.tossWinner : null,
    tossChoice: typeof raw.tossChoice === "string" ? raw.tossChoice : null,
    fetchedAt: typeof raw.fetchedAt === "string" ? raw.fetchedAt : null,
  };

  if (includeScorecard && raw.scorecard) {
    base.scorecard = sanitizeRealScorecard(raw.scorecard);
  }
  return base;
}

export function saveDemoScorecard(
  matchId,
  { scoreboard, balls = [], lastSeq = 0, savedAt = new Date().toISOString() } = {}
) {
  if (!matchId || !scoreboard) return false;
  const cleanScoreboard = sanitizeScoreboard(scoreboard);
  if (!cleanScoreboard) return false;

  const cleanBalls = Array.isArray(balls)
    ? balls
        .map(sanitizeBall)
        .filter(Boolean)
        .sort((a, b) => a.seq - b.seq)
        .slice(-MAX_DEMO_BALLS)
    : [];

  const resolvedSeq = Math.max(
    Number.isInteger(lastSeq) ? lastSeq : 0,
    cleanScoreboard.lastSeq ?? 0,
    cleanBalls.length ? cleanBalls[cleanBalls.length - 1].seq : 0
  );

  const existing = readStorage(DEMO_STORAGE_KEY) || {};
  existing[String(matchId)] = {
    matchId: String(matchId),
    savedAt,
    lastSeq: resolvedSeq,
    scoreboard: { ...cleanScoreboard, lastSeq: resolvedSeq },
    recentBalls: cleanBalls,
  };

  // Keep only the most recently saved matches
  const pruned = Object.entries(existing)
    .sort(([, a], [, b]) => Date.parse(b?.savedAt || 0) - Date.parse(a?.savedAt || 0))
    .slice(0, MAX_DEMO_MATCHES);

  return writeStorage(DEMO_STORAGE_KEY, Object.fromEntries(pruned));
}

export function loadDemoScorecard(matchId) {
  if (!matchId) return null;
  const existing = readStorage(DEMO_STORAGE_KEY);
  if (!existing) return null;
  const entry = existing[String(matchId)];
  if (!entry || !entry.scoreboard) return null;
  return {
    matchId: String(entry.matchId || matchId),
    savedAt: entry.savedAt || null,
    lastSeq: Number.isInteger(entry.lastSeq) ? entry.lastSeq : 0,
    scoreboard: entry.scoreboard,
    recentBalls: Array.isArray(entry.recentBalls) ? entry.recentBalls : [],
  };
}

export function loadLatestDemoScorecard() {
  const existing = readStorage(DEMO_STORAGE_KEY);
  if (!existing) return null;
  const entries = Object.values(existing).filter((e) => e && e.scoreboard);
  if (entries.length === 0) return null;
  entries.sort((a, b) => Date.parse(b?.savedAt || 0) - Date.parse(a?.savedAt || 0));
  return entries[0];
}

export function saveRealMatchDetail(
  matchId,
  { match, lastUpdated = null, savedAt = new Date().toISOString() } = {}
) {
  if (!matchId || !match) return false;
  const clean = sanitizeRealMatch(match, { includeScorecard: true });
  if (!clean) return false;

  const existing = readStorage(REAL_DETAIL_KEY) || {};
  existing[String(matchId)] = {
    savedAt,
    lastUpdated: lastUpdated || savedAt,
    match: clean,
  };

  const pruned = Object.entries(existing)
    .sort(([, a], [, b]) => Date.parse(b?.savedAt || 0) - Date.parse(a?.savedAt || 0))
    .slice(0, MAX_REAL_DETAILS);

  return writeStorage(REAL_DETAIL_KEY, Object.fromEntries(pruned));
}

export function loadRealMatchDetail(matchId) {
  if (!matchId) return null;
  const existing = readStorage(REAL_DETAIL_KEY);
  if (!existing) return null;
  const entry = existing[String(matchId)];
  if (!entry || !entry.match) return null;
  return {
    savedAt: entry.savedAt || null,
    lastUpdated: entry.lastUpdated || entry.savedAt || null,
    match: entry.match,
  };
}

export function saveRealMatchesList({
  matches = [],
  lastUpdated = null,
  savedAt = new Date().toISOString(),
} = {}) {
  if (!Array.isArray(matches)) return false;
  const cleanList = matches
    .map((m) => sanitizeRealMatch(m, { includeScorecard: false }))
    .filter(Boolean)
    .slice(0, MAX_REAL_LIST);

  return writeStorage(REAL_LIST_KEY, {
    savedAt,
    lastUpdated: lastUpdated || savedAt,
    matches: cleanList,
  });
}

export function loadRealMatchesList() {
  const entry = readStorage(REAL_LIST_KEY);
  if (!entry || !Array.isArray(entry.matches)) return null;
  return {
    savedAt: entry.savedAt || null,
    lastUpdated: entry.lastUpdated || entry.savedAt || null,
    matches: entry.matches,
  };
}

export function groupOfflineMatches(matches = []) {
  // Cached offline data must NEVER be presented as confirmed LIVE
  const grouped = { live: [], upcoming: [], completed: [], delayed: [], unknown: [] };
  for (const raw of matches) {
    const cls = raw?.classification || "UNKNOWN";
    if (cls === "LIVE") {
      grouped.unknown.push({
        ...raw,
        classification: "UNKNOWN",
        freshness: { isDataStale: true, staleReason: "offline_cached" },
      });
    } else if (cls === "UPCOMING") {
      grouped.upcoming.push(raw);
    } else if (cls === "COMPLETED") {
      grouped.completed.push(raw);
    } else if (cls === "DELAYED") {
      grouped.delayed.push(raw);
    } else {
      grouped.unknown.push(raw);
    }
  }
  return grouped;
}

export function clearOfflineScorecards() {
  removeStorage(DEMO_STORAGE_KEY);
  removeStorage(REAL_LIST_KEY);
  removeStorage(REAL_DETAIL_KEY);
}

export function formatOfflineTimestamp(isoString, locale = "en-IN") {
  if (!isoString) return "Unknown time";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return "Unknown time";
  return `${parsed.toLocaleString(locale, {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })} IST`;
}
