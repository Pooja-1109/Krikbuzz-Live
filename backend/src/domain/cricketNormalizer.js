const COMPLETED_RE =
  /\bwon by\b|\bmatch tied\b|\bno result\b|\babandoned\b|\bmatch drawn\b|\bdraw\b|\bcalled off\b|\bwalkover\b|\bmatch ended\b|\bcancelled\b|\bcanceled\b/i;

const UPCOMING_RE =
  /\bmatch not started\b|\bmatch starts at\b|\bstarts at\b|\bupcoming\b|\bscheduled\b|\btoss\b.*\bdelayed\b/i;

const ACTIVE_PLAY_RE =
  /\bin progress\b|\blive\b|\bneed\b|\bneeds\b|\btrail\b|\blead\b|\binnings break\b|\bstumps\b|\blunch\b|\btea\b|\bdrinks\b|\brain delay\b|\bbad light\b|\bopt to\b|\belected to\b|\bchose to\b|\bbat first\b|\bbowl first\b|\bday\s+\d+\b|\bsession\b|\brequired\b|\bwon the toss\b/i;

/**
 * Strictly classifies a CricketData/CricAPI match without assuming every
 * entry in /currentMatches is LIVE. Ambiguous states always become UNKNOWN.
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

function normalizeTeamInfo(teamInfo) {
  if (!Array.isArray(teamInfo)) return [];
  return teamInfo
    .filter((t) => t && typeof t === "object")
    .map((t) => ({
      name: t.name ? String(t.name).trim() : null,
      shortname: t.shortname ? String(t.shortname).trim() : null,
      img: typeof t.img === "string" && /^https?:\/\//i.test(t.img) ? t.img : null,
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

export function groupMatchesByClassification(matches = []) {
  const grouped = {
    live: [],
    upcoming: [],
    completed: [],
    unknown: [],
  };

  for (const m of matches) {
    if (m.classification === "LIVE") grouped.live.push(m);
    else if (m.classification === "UPCOMING") grouped.upcoming.push(m);
    else if (m.classification === "COMPLETED") grouped.completed.push(m);
    else grouped.unknown.push(m);
  }

  // Sort upcoming earliest first, completed most recent first
  grouped.upcoming.sort((a, b) =>
    String(a.dateTimeGMT || a.date || "").localeCompare(
      String(b.dateTimeGMT || b.date || "")
    )
  );
  grouped.completed.sort((a, b) =>
    String(b.dateTimeGMT || b.date || "").localeCompare(
      String(a.dateTimeGMT || a.date || "")
    )
  );

  return grouped;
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
