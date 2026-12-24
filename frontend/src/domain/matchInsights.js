/**
 * Computes genuine, traceable insights strictly from real CricketData matches.
 * Never invents numbers, teams, or statistics.
 */
export function computeRealMatchInsights(matches = []) {
  if (!Array.isArray(matches) || matches.length === 0) {
    return {
      hasData: false,
      highestTotal: null,
      biggestRunWin: null,
      topSeries: [],
      counts: { live: 0, upcoming: 0, completed: 0, total: 0 },
    };
  }

  let highestTotal = null;
  let biggestRunWin = null;
  const seriesCounts = new Map();
  const counts = { live: 0, upcoming: 0, completed: 0, total: matches.length };

  for (const m of matches) {
    if (m.classification === "LIVE") counts.live += 1;
    else if (m.classification === "UPCOMING") counts.upcoming += 1;
    else if (m.classification === "COMPLETED") counts.completed += 1;

    // Extract tournament/series name from standard CricAPI comma-delimited name
    if (typeof m.name === "string" && m.name.includes(",")) {
      const parts = m.name.split(",").map((p) => p.trim()).filter(Boolean);
      const candidate = parts.length >= 3 ? parts.slice(-1)[0] : parts[parts.length - 1];
      const seriesLabel =
        /^\d{4}(-\d{2})?$/.test(candidate) && parts.length >= 2
          ? `${parts[parts.length - 2]}, ${candidate}`
          : candidate;
      if (seriesLabel && seriesLabel.length >= 4) {
        seriesCounts.set(seriesLabel, (seriesCounts.get(seriesLabel) || 0) + 1);
      }
    }

    // Track highest real innings score
    if (Array.isArray(m.scores)) {
      for (const s of m.scores) {
        if (typeof s.runs === "number" && s.runs > (highestTotal?.runs ?? -1)) {
          highestTotal = {
            matchId: m.id,
            matchName: m.name,
            inning: s.inning || "Innings",
            runs: s.runs,
            wickets: s.wickets,
            overs: s.overs,
          };
        }
      }
    }

    // Track biggest real margin by runs from completed status
    if (m.classification === "COMPLETED" && typeof m.status === "string") {
      const winMatch = m.status.match(/^(.+?)\s+won\s+by\s+(\d+)\s+runs?\b/i);
      if (winMatch) {
        const margin = Number.parseInt(winMatch[2], 10);
        if (Number.isFinite(margin) && margin > (biggestRunWin?.margin ?? -1)) {
          biggestRunWin = {
            matchId: m.id,
            matchName: m.name,
            winner: winMatch[1].trim(),
            margin,
            status: m.status,
          };
        }
      }
    }
  }

  const topSeries = [...seriesCounts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);

  return {
    hasData: Boolean(highestTotal || biggestRunWin || topSeries.length > 0),
    highestTotal,
    biggestRunWin,
    topSeries,
    counts,
  };
}
