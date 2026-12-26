const COMPLETED_RE =
  /\bwon by\b|\bmatch tied\b|\bno result\b|\babandoned\b|\bmatch drawn\b|\bdraw\b|\bcalled off\b|\bwalkover\b|\bmatch ended\b|\bcancelled\b|\bcanceled\b/i;

const DELAYED_RE =
  /\b(rain\s+delay|match\s+delayed|play\s+delayed|start\s+delayed|toss\s+delayed|delayed\s+due|bad\s+light|wet\s+outfield|interrupted|rain\s+stops?\s+play|covers\s+are\s+on|match\s+reduced.*delay)\b/i;

const UPCOMING_RE =
  /\bmatch not started\b|\bmatch starts at\b|\bstarts at\b|\bupcoming\b|\bscheduled\b/i;

const ACTIVE_PLAY_RE =
  /\bin progress\b|\blive\b|\bneed\b|\bneeds\b|\btrail\b|\blead\b|\binnings break\b|\bstumps\b|\blunch\b|\btea\b|\bdrinks\b|\bopt to\b|\belected to\b|\bchose to\b|\bbat first\b|\bbowl first\b|\bday\s+\d+\b|\bsession\b|\brequired\b|\bwon the toss\b/i;

/**
 * Strictly classifies a CricketData/CricAPI match without assuming every
 * entry in /currentMatches is LIVE. Ambiguous states always become UNKNOWN.
 * Supported states: LIVE, UPCOMING, COMPLETED, DELAYED, UNKNOWN.
 */
export function classifyCricketMatch(raw) {
  if (!raw || typeof raw !== "object") return "UNKNOWN";

  const status = String(raw.status || "").trim();
  const started = raw.matchStarted === true;
  const ended = raw.matchEnded === true;
  const hasScore = Array.isArray(raw.score) && raw.score.length > 0;

  if (ended || COMPLETED_RE.test(status)) {
    return "COMPLETED";
  }

  // Explicit provider delay / interruption state (never inferred solely from clock)
  if (DELAYED_RE.test(status)) {
    return "DELAYED";
  }

  // Conflicting signals (e.g., matchStarted=true with "Match starts at...") -> UNKNOWN
  if (started && UPCOMING_RE.test(status)) {
    return "UNKNOWN";
  }

  if (UPCOMING_RE.test(status) || (raw.matchStarted === false && raw.matchEnded === false)) {
    // Conflicting toss/active-play status or published scores despite matchStarted=false -> UNKNOWN
    if (raw.matchStarted === false && (hasScore || ACTIVE_PLAY_RE.test(status))) {
      return "UNKNOWN";
    }
    return "UPCOMING";
  }

  if (started && !ended) {
    if (hasScore || ACTIVE_PLAY_RE.test(status)) {
      return "LIVE";
    }
    return "UNKNOWN";
  }

  return "UNKNOWN";
}

const EXPECTED_MAX_DURATION_MIN = {
  t10: 120,
  t20: 210,
  t20i: 210,
  odi: 540,
  list_a: 540,
};

export function normalizeGmtIso(value) {
  const raw = String(value || "").trim();
  if (!raw) return null;
  const isoBody = raw.includes("T") ? raw : raw.replace(" ", "T");
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoBody)) return `${isoBody}T23:59:59Z`;
  return /(?:Z|[+-]\d{2}:?\d{2})$/i.test(isoBody) ? isoBody : `${isoBody}Z`;
}

function parseMatchTimestampMs(match) {
  const iso = normalizeGmtIso(match?.dateTimeGMT || match?.date);
  if (!iso) return NaN;
  return Date.parse(iso);
}

/**
 * Computes honest freshness/staleness metadata for a live/delayed match without
 * altering the provider's official status or inventing scores.
 */
export function computeMatchFreshness(
  match,
  { scoreChangedAt = null, staleCache = false, nowMs = Date.now() } = {}
) {
  const startIso = match?.dateTimeGMT ? normalizeGmtIso(match.dateTimeGMT) : null;
  const startMs = startIso ? Date.parse(startIso) : NaN;
  const elapsedMinutesSinceStart =
    !Number.isNaN(startMs) && startMs <= nowMs
      ? Math.round((nowMs - startMs) / 60_000)
      : null;

  const changedMs = scoreChangedAt ? Date.parse(scoreChangedAt) : NaN;
  const scoreAgeMinutes =
    !Number.isNaN(changedMs) && changedMs <= nowMs
      ? Math.round((nowMs - changedMs) / 60_000)
      : null;

  if (staleCache) {
    return {
      scoreChangedAt,
      scoreAgeMinutes,
      elapsedMinutesSinceStart,
      isDataStale: true,
      staleReason: "cached_error",
    };
  }

  if (match?.classification === "LIVE") {
    const maxMin = EXPECTED_MAX_DURATION_MIN[match.matchType] ?? null;
    if (maxMin && elapsedMinutesSinceStart !== null && elapsedMinutesSinceStart > maxMin) {
      return {
        scoreChangedAt,
        scoreAgeMinutes,
        elapsedMinutesSinceStart,
        isDataStale: true,
        staleReason: "past_expected_duration",
      };
    }
    if (scoreAgeMinutes !== null && scoreAgeMinutes >= 15) {
      return {
        scoreChangedAt,
        scoreAgeMinutes,
        elapsedMinutesSinceStart,
        isDataStale: true,
        staleReason: "no_score_updates",
      };
    }
  }

  return {
    scoreChangedAt,
    scoreAgeMinutes,
    elapsedMinutesSinceStart,
    isDataStale: match?.classification === "DELAYED",
    staleReason: match?.classification === "DELAYED" ? "provider_delayed" : null,
  };
}

const PLACEHOLDER_TEAM_RE =
  /^(tbc|tbd|tba|tb[cda]\b.*|team\s+[ab12]|unknown|n\/a|none|null|to be (?:decided|confirmed|announced)|winner\b.*|loser\b.*|qualifier\b.*|\?+|-+)$/i;

export function isPlaceholderTeamName(name) {
  const clean = String(name || "").trim();
  if (!clean || clean.length < 2) return true;
  return PLACEHOLDER_TEAM_RE.test(clean);
}

/**
 * Strict guard ensuring Upcoming Matches contains ONLY real CricketData
 * future fixtures with two confirmed, non-placeholder teams.
 */
export function isConfirmedUpcomingMatch(match, nowMs = Date.now()) {
  if (!match || typeof match !== "object") return false;
  if (match.source !== "cricketdata") return false;
  if (match.classification !== "UPCOMING") return false;
  const teams = Array.isArray(match.teams) ? match.teams : [];
  if (teams.length < 2) return false;
  if (isPlaceholderTeamName(teams[0]) || isPlaceholderTeamName(teams[1])) {
    return false;
  }
  if (teams[0].trim().toLowerCase() === teams[1].trim().toLowerCase()) {
    return false;
  }
  const targetMs = parseMatchTimestampMs(match);
  if (!Number.isNaN(targetMs) && targetMs <= nowMs) {
    return false;
  }
  return true;
}

export function upgradeCricapiImageUrl(url, size = 240) {
  if (typeof url !== "string" || !/^https?:\/\//i.test(url)) return null;
  if (url.includes("icon512.png")) return null;
  if (url.includes("g.cricapi.com/iapi/")) {
    try {
      const parsed = new URL(url);
      parsed.searchParams.set("w", String(size));
      return parsed.toString();
    } catch {
      return url;
    }
  }
  return url;
}

function normalizeTeamInfo(teamInfo) {
  if (!Array.isArray(teamInfo)) return [];
  return teamInfo
    .filter((t) => t && typeof t === "object")
    .map((t) => ({
      name: t.name ? String(t.name).trim() : null,
      shortname: t.shortname ? String(t.shortname).trim() : null,
      img: upgradeCricapiImageUrl(t.img, 240),
    }));
}

function normalizeScores(score) {
  if (!Array.isArray(score)) return [];
  return score
    .filter((s) => s && typeof s === "object")
    .map((s) => ({
      runs: Number.isFinite(Number(s.r)) ? Number(s.r) : null,
      wickets: Number.isFinite(Number(s.w)) ? Number(s.w) : null,
      overs: Number.isFinite(Number(s.o)) ? Number(s.o) : null,
      inning: s.inning ? String(s.inning).trim() : null,
    }));
}

function toFiniteOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

/**
 * Normalizes CricAPI /match_scorecard payload into the UI-ready scorecard shape
 * without inventing missing player stats or totals.
 */
export function normalizeCricketScorecard(raw) {
  const list = Array.isArray(raw?.scorecard) ? raw.scorecard : [];
  if (list.length === 0) return null;

  const innings = list
    .filter((inn) => inn && typeof inn === "object")
    .map((inn, idx) => {
      const batting = Array.isArray(inn.batting)
        ? inn.batting
            .filter((b) => b && (b.batsman?.name || b.name))
            .map((b) => ({
              name: String(b.batsman?.name || b.name).trim(),
              dismissal:
                b["dismissal-text"] || b.dismissalText || b.dismissal || null,
              runs: toFiniteOrNull(b.r) ?? 0,
              balls: toFiniteOrNull(b.b) ?? 0,
              fours: toFiniteOrNull(b["4s"]) ?? 0,
              sixes: toFiniteOrNull(b["6s"]) ?? 0,
              sr: toFiniteOrNull(b.sr),
            }))
        : [];

      const bowling = Array.isArray(inn.bowling)
        ? inn.bowling
            .filter((w) => w && (w.bowler?.name || w.name))
            .map((w) => ({
              name: String(w.bowler?.name || w.name).trim(),
              overs: toFiniteOrNull(w.o),
              maidens: toFiniteOrNull(w.m) ?? 0,
              runs: toFiniteOrNull(w.r) ?? 0,
              wickets: toFiniteOrNull(w.w) ?? 0,
              econ: toFiniteOrNull(w.eco ?? w.econ),
            }))
        : [];

      const extrasObj = inn.extras && typeof inn.extras === "object" ? inn.extras : null;
      const extrasTotal = extrasObj
        ? toFiniteOrNull(extrasObj.t ?? extrasObj.total)
        : toFiniteOrNull(inn.extras);
      const totalsObj = inn.totals && typeof inn.totals === "object" ? inn.totals : null;
      const battingRuns = totalsObj
        ? toFiniteOrNull(totalsObj.R ?? totalsObj.r)
        : null;

      return {
        inning: inn.inning ? String(inn.inning).trim() : String(idx + 1),
        battingRuns,
        extras: extrasTotal,
        batting,
        bowling,
      };
    })
    .filter((inn) => inn.batting.length > 0 || inn.bowling.length > 0);

  return innings.length > 0 ? { innings } : null;
}

export function normalizeCricketMatch(raw, fetchedAt = new Date().toISOString()) {
  if (!raw || typeof raw !== "object" || !raw.id) return null;

  const teams = Array.isArray(raw.teams)
    ? raw.teams.map((t) => String(t).trim()).filter(Boolean)
    : [];
  const scores = normalizeScores(raw.score);
  const classification = classifyCricketMatch(raw);

  return {
    id: String(raw.id),
    source: "cricketdata",
    name: raw.name ? String(raw.name).trim() : teams.join(" vs ") || "Unknown match",
    matchType: raw.matchType ? String(raw.matchType).trim().toLowerCase() : null,
    status: raw.status ? String(raw.status).trim() : "Status unavailable",
    classification,
    venue: raw.venue ? String(raw.venue).trim() : null,
    date: raw.date ? String(raw.date).trim() : null,
    dateTimeGMT: raw.dateTimeGMT ? String(raw.dateTimeGMT).trim() : null,
    teams,
    teamInfo: normalizeTeamInfo(raw.teamInfo),
    scores,
    hasScore: scores.length > 0,
    tossWinner: raw.tossWinner ? String(raw.tossWinner).trim() : null,
    tossChoice: raw.tossChoice ? String(raw.tossChoice).trim().toLowerCase() : null,
    matchWinner: raw.matchWinner ? String(raw.matchWinner).trim() : null,
    matchStarted: typeof raw.matchStarted === "boolean" ? raw.matchStarted : null,
    matchEnded: typeof raw.matchEnded === "boolean" ? raw.matchEnded : null,
    seriesId: raw.series_id ? String(raw.series_id) : null,
    capabilities: {
      ballByBall: false,
      scorecard: false,
      playerStats: false,
      partnerships: false,
      commentary: false,
      providerFlags: {
        bbbEnabled: Boolean(raw.bbbEnabled),
        hasSquad: Boolean(raw.hasSquad),
        fantasyEnabled: Boolean(raw.fantasyEnabled),
      },
    },
    fetchedAt,
  };
}

/**
 * Deduplicates matches from /currentMatches and /matches by provider ID,
 * preferring the entry with score data (or /currentMatches first).
 */
export function mergeCricketMatches(currentMatches = [], scheduleMatches = []) {
  const byId = new Map();

  for (const m of currentMatches) {
    if (m && m.id) byId.set(m.id, m);
  }

  for (const m of scheduleMatches) {
    if (!m || !m.id) continue;
    const existing = byId.get(m.id);
    if (!existing) {
      byId.set(m.id, m);
    } else if (!existing.hasScore && m.hasScore) {
      byId.set(m.id, m);
    }
  }

  return [...byId.values()];
}

export function groupMatchesByClassification(matches = [], nowMs = Date.now()) {
  const grouped = {
    live: [],
    delayed: [],
    upcoming: [],
    completed: [],
    unknown: [],
  };

  for (const m of matches) {
    if (m.classification === "LIVE") grouped.live.push(m);
    else if (m.classification === "DELAYED") grouped.delayed.push(m);
    else if (m.classification === "UPCOMING") {
      if (isConfirmedUpcomingMatch(m, nowMs)) {
        grouped.upcoming.push(m);
      } else {
        grouped.unknown.push(m);
      }
    } else if (m.classification === "COMPLETED") grouped.completed.push(m);
    else grouped.unknown.push(m);
  }

  // Sort upcoming earliest first, completed most recent first (using parsed epoch ms)
  grouped.upcoming.sort((a, b) => {
    const am = parseMatchTimestampMs(a);
    const bm = parseMatchTimestampMs(b);
    if (Number.isNaN(am) && Number.isNaN(bm)) return 0;
    if (Number.isNaN(am)) return 1;
    if (Number.isNaN(bm)) return -1;
    return am - bm;
  });
  grouped.completed.sort((a, b) => {
    const am = parseMatchTimestampMs(a);
    const bm = parseMatchTimestampMs(b);
    if (Number.isNaN(am) && Number.isNaN(bm)) return 0;
    if (Number.isNaN(am)) return 1;
    if (Number.isNaN(bm)) return -1;
    return bm - am;
  });

  return grouped;
}

function oversToTotalBalls(overs) {
  const num = Number(overs);
  if (!Number.isFinite(num) || num < 0) return 0;
  const whole = Math.floor(num);
  const part = Math.round((num - whole) * 10);
  return part >= 0 && part <= 5 ? whole * 6 + part : Math.round(num * 6);
}

/**
 * Pure monotonic progress tuple for a normalized cricket match:
 * [isCompleted, inningsCount, totalBalls, totalRuns, totalWickets].
 */
export function matchProgressTuple(match) {
  if (!match || typeof match !== "object") return [0, 0, 0, 0, 0];
  const scores = Array.isArray(match.scores) ? match.scores : [];
  const isCompleted = match.classification === "COMPLETED" ? 1 : 0;
  const inningsCount = scores.length;
  let totalBalls = 0;
  let totalRuns = 0;
  let totalWickets = 0;
  for (const s of scores) {
    totalBalls += oversToTotalBalls(s?.overs);
    totalRuns += Number.isFinite(Number(s?.runs)) ? Number(s.runs) : 0;
    totalWickets += Number.isFinite(Number(s?.wickets)) ? Number(s.wickets) : 0;
  }
  return [isCompleted, inningsCount, totalBalls, totalRuns, totalWickets];
}

/**
 * Safely chooses the newer match record for the EXACT same match ID so a
 * lagging /currentMatches response never overwrites a newer verified
 * /match_info score. Preserves toss fields when the newer entry omits them.
 */
export function pickNewerMatchRecord(candidate, existing) {
  if (!existing) return candidate;
  if (!candidate) return existing;
  if (String(candidate.id) !== String(existing.id)) return existing;

  const a = matchProgressTuple(candidate);
  const b = matchProgressTuple(existing);

  let cmp = 0;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) {
      cmp = a[i] > b[i] ? 1 : -1;
      break;
    }
  }

  const winner = cmp >= 0 ? candidate : existing;
  const other = cmp >= 0 ? existing : candidate;

  return {
    ...winner,
    tossWinner: winner.tossWinner || other.tossWinner || null,
    tossChoice: winner.tossChoice || other.tossChoice || null,
    matchWinner: winner.matchWinner || other.matchWinner || null,
  };
}

/**
 * Deterministic digest used to detect meaningful match-state changes before
 * publishing WebSocket updates (ignores fetchedAt/quota metadata).
 */
export function computeMatchesDigest(matches = []) {
  return matches
    .map((m) =>
      JSON.stringify([
        m.id,
        m.classification,
        m.status,
        m.scores.map((s) => [s.inning, s.runs, s.wickets, s.overs]),
      ])
    )
    .sort()
    .join("|");
}
