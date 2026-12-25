const DEFAULT_FORMAT_OVERS = {
  t20: 20,
  t20i: 20,
  odi: 50,
  list_a: 50,
  t10: 10,
};

export const PREDICTION_DISCLAIMER =
  "Statistical estimate based only on available match data. Cricket outcomes are uncertain and never guaranteed.";

export function oversToBalls(overs) {
  if (overs === null || overs === undefined) return null;
  const num = Number(overs);
  if (!Number.isFinite(num) || num < 0) return null;
  const whole = Math.floor(num);
  const ballPart = Math.round((num - whole) * 10);
  if (ballPart < 0 || ballPart > 5) {
    return Math.round(num * 6);
  }
  return whole * 6 + ballPart;
}

export function formatBallsToOvers(balls) {
  if (!Number.isFinite(balls) || balls < 0) return null;
  const whole = Math.floor(balls / 6);
  const rem = balls % 6;
  return `${whole}.${rem}`;
}

export function inferFormatOvers(matchType) {
  const key = String(matchType || "").trim().toLowerCase();
  return DEFAULT_FORMAT_OVERS[key] ?? null;
}

function matchInningToTeam(inningLabel, teams = []) {
  const label = String(inningLabel || "").toLowerCase();
  for (const team of teams) {
    if (team && label.includes(team.toLowerCase())) {
      return team;
    }
  }
  return null;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function logistic(x) {
  return 1 / (1 + Math.exp(-x));
}

export function extractMatchCalculations(match) {
  const scores = Array.isArray(match?.scores) ? match.scores : [];
  const teams = Array.isArray(match?.teams) ? match.teams : [];
  const oversLimit = inferFormatOvers(match?.matchType);
  const maxBalls = oversLimit ? oversLimit * 6 : null;

  const innings = scores.map((s, idx) => {
    const balls = oversToBalls(s.overs);
    const runs = Number.isFinite(Number(s.runs)) ? Number(s.runs) : null;
    const wickets = Number.isFinite(Number(s.wickets)) ? Number(s.wickets) : null;
    const crr = runs !== null && balls && balls > 0 ? round2((runs * 6) / balls) : null;
    const team = matchInningToTeam(s.inning, teams);
    return {
      index: idx + 1,
      inning: s.inning || `Innings ${idx + 1}`,
      team,
      runs,
      wickets,
      overs: s.overs ?? null,
      balls,
      currentRunRate: crr,
    };
  });

  const first = innings[0] || null;
  const second = innings[1] || null;

  let isChaseInProgress = false;
  let target = null;
  let runsRequired = null;
  let ballsRemaining = null;
  let wicketsInHand = null;
  let requiredRunRate = null;
  let currentRunRate = second?.currentRunRate ?? first?.currentRunRate ?? null;
  let battingTeam = null;
  let bowlingTeam = null;

  if (innings.length === 1 && first) {
    battingTeam = first.team;
    bowlingTeam =
      battingTeam && teams.length === 2
        ? teams.find((t) => t !== battingTeam) || null
        : null;
  } else if (innings.length >= 2 && first && second && first.runs !== null && second.runs !== null) {
    target = first.runs + 1;
    runsRequired = Math.max(0, target - second.runs);
    wicketsInHand = second.wickets !== null ? Math.max(0, 10 - second.wickets) : null;
    ballsRemaining =
      maxBalls !== null && second.balls !== null
        ? Math.max(0, maxBalls - second.balls)
        : null;

    if (
      match?.classification === "LIVE" &&
      ballsRemaining !== null &&
      ballsRemaining > 0 &&
      runsRequired > 0
    ) {
      requiredRunRate = round2((runsRequired * 6) / ballsRemaining);
    }

    battingTeam = second.team;
    bowlingTeam =
      battingTeam && teams.length === 2
        ? teams.find((t) => t !== battingTeam) || null
        : first.team;

    if (
      match?.classification === "LIVE" &&
      maxBalls !== null &&
      runsRequired > 0 &&
      ballsRemaining !== null &&
      wicketsInHand !== null &&
      wicketsInHand > 0
    ) {
      isChaseInProgress = true;
    }
  }

  return {
    oversLimit,
    maxBalls,
    inningsCount: innings.length,
    innings,
    battingTeam,
    bowlingTeam,
    isChaseInProgress,
    target,
    runsRequired,
    ballsRemaining,
    wicketsInHand,
    currentRunRate,
    requiredRunRate,
    totalWicketsFallen: innings.reduce(
      (sum, inn) => sum + (inn.wickets !== null ? inn.wickets : 0),
      0
    ),
  };
}

export function computeMatchPrediction(match, now = new Date().toISOString()) {
  const calcs = extractMatchCalculations(match);
  const teams = Array.isArray(match?.teams) ? match.teams : [];
  const dataCompleteness = {
    hasScores: calcs.inningsCount > 0,
    hasFormatOvers: calcs.oversLimit !== null,
    hasTeams: teams.length >= 2,
    hasBallByBall: false,
    hasPlayerStats: false,
    hasHistoricalForm: false,
    score:
      Math.round(
        ((calcs.inningsCount > 0 ? 1 : 0) +
          (calcs.oversLimit !== null ? 1 : 0) +
          (teams.length >= 2 ? 1 : 0)) /
          6 *
          100
      ) + "%",
  };

  if (!match || typeof match !== "object") {
    return {
      stage: "UNKNOWN",
      canPredict: false,
      predictedWinner: null,
      winProbability: null,
      projectedTotal: null,
      confidence: "none",
      message: "Insufficient data for a reliable prediction.",
      factors: [],
      metrics: calcs,
      dataCompleteness,
      disclaimer: PREDICTION_DISCLAIMER,
      computedAt: now,
    };
  }

  // Completed matches: NEVER predict a future winner
  if (match.classification === "COMPLETED") {
    return {
      stage: "COMPLETED",
      canPredict: false,
      predictedWinner: null,
      winProbability: null,
      projectedTotal: null,
      finalResult: match.status,
      confidence: "final",
      message: "Match completed — showing official final result.",
      factors: calcs.innings.map((inn) =>
        `${inn.inning}: ${inn.runs ?? "—"}${inn.wickets !== null ? `/${inn.wickets}` : ""}${inn.overs !== null ? ` (${inn.overs} ov)` : ""}`
      ),
      metrics: calcs,
      dataCompleteness,
      disclaimer: "Official match status reported by CricketData.",
      computedAt: now,
    };
  }

  // Upcoming matches: no historical form/head-to-head available
  if (match.classification === "UPCOMING") {
    return {
      stage: "UPCOMING",
      canPredict: false,
      predictedWinner: null,
      winProbability: null,
      projectedTotal: null,
      confidence: "none",
      message: "Prediction unavailable — insufficient historical data.",
      factors: [],
      metrics: calcs,
      dataCompleteness,
      disclaimer: PREDICTION_DISCLAIMER,
      computedAt: now,
    };
  }

  // DELAYED matches: pause prediction until play resumes
  if (match.classification === "DELAYED") {
    return {
      stage: "DELAYED",
      canPredict: false,
      predictedWinner: null,
      winProbability: null,
      projectedTotal: null,
      confidence: "none",
      message: "Match is currently delayed — prediction paused until play resumes.",
      factors: [],
      metrics: calcs,
      dataCompleteness,
      disclaimer: PREDICTION_DISCLAIMER,
      computedAt: now,
    };
  }

  // UNKNOWN matches: refuse to guess
  if (match.classification !== "LIVE") {
    return {
      stage: "UNKNOWN",
      canPredict: false,
      predictedWinner: null,
      winProbability: null,
      projectedTotal: null,
      confidence: "none",
      message: "Insufficient data for a reliable prediction.",
      factors: [],
      metrics: calcs,
      dataCompleteness,
      disclaimer: PREDICTION_DISCLAIMER,
      computedAt: now,
    };
  }

  // LIVE 2nd-innings chase with full limited-overs data -> transparent logistic model
  if (calcs.isChaseInProgress && calcs.battingTeam && calcs.bowlingTeam) {
    const second = calcs.innings[1];
    const progress =
      calcs.maxBalls && second.balls !== null
        ? Math.min(1, second.balls / calcs.maxBalls)
        : 0;

    // Transparent pressure model based solely on verified live chase fields:
    // - runRateGap: positive favors batting team (CRR > RRR), negative favors bowling
    // - wicketFactor: wickets in hand relative to remaining chase overs
    // - ballComfort: remaining balls relative to format length
    const rrr = calcs.requiredRunRate ?? 0;
    const crr = calcs.currentRunRate ?? rrr;
    const runRateGap = crr - rrr;
    const wicketBalance = (calcs.wicketsInHand - 5) * 0.28;
    const ballPressure = calcs.ballsRemaining <= 12 ? (calcs.runsRequired > calcs.ballsRemaining * 1.5 ? -0.9 : 0.4) : 0;
    const linearLogit = 0.42 * runRateGap + wicketBalance + ballPressure;

    // Clamp to [5, 95] so live probability never falsely claims 0% or 100%
    const rawChasePct = Math.round(logistic(linearLogit) * 100);
    const chasePct = Math.max(5, Math.min(95, rawChasePct));
    const bowlPct = 100 - chasePct;

    const predictedWinner = chasePct >= 50 ? calcs.battingTeam : calcs.bowlingTeam;
    const leadMargin = Math.abs(chasePct - 50);
    const confidence =
      progress >= 0.65 && leadMargin >= 20
        ? "high"
        : progress >= 0.25
          ? "moderate"
          : "low";

    const factors = [
      `Target: ${calcs.target} (${calcs.runsRequired} needed from ${calcs.ballsRemaining} balls)`,
      `Current run rate ${crr.toFixed(2)} vs required run rate ${rrr.toFixed(2)}`,
      `${calcs.battingTeam} have ${calcs.wicketsInHand} wicket${calcs.wicketsInHand === 1 ? "" : "s"} in hand`,
    ];

    return {
      stage: "LIVE_CHASE",
      canPredict: true,
      predictedWinner,
      winProbability: {
        [calcs.battingTeam]: chasePct,
        [calcs.bowlingTeam]: bowlPct,
      },
      projectedTotal: null,
      confidence,
      message: `${predictedWinner} currently hold the statistical edge based on live chase metrics.`,
      factors,
      metrics: calcs,
      dataCompleteness,
      disclaimer: PREDICTION_DISCLAIMER,
      computedAt: now,
    };
  }

  // LIVE 1st innings: only project total when format overs limit & >= 12 balls exist
  if (
    calcs.inningsCount === 1 &&
    calcs.oversLimit &&
    calcs.innings[0]?.balls >= 12 &&
    calcs.innings[0]?.currentRunRate !== null
  ) {
    const first = calcs.innings[0];
    const wicketsLost = first.wickets ?? 0;
    // Gentle resource adjustment for wickets lost so projection stays realistic
    const wicketAdj = Math.max(0.7, 1 - Math.max(0, wicketsLost - 2) * 0.04);
    const projectedMid = Math.round(first.currentRunRate * calcs.oversLimit * wicketAdj);
    const spread = first.balls < calcs.maxBalls * 0.35 ? 18 : 12;

    return {
      stage: "LIVE_FIRST_INNINGS",
      canPredict: false,
      predictedWinner: null,
      winProbability: null,
      projectedTotal: {
        low: Math.max(first.runs ?? 0, projectedMid - spread),
        mid: Math.max(first.runs ?? 0, projectedMid),
        high: Math.max(first.runs ?? 0, projectedMid + spread),
      },
      confidence: first.balls >= calcs.maxBalls * 0.5 ? "moderate" : "low",
      message:
        "Win probability requires a second-innings target. Showing estimated first-innings projected total only.",
      factors: [
        `Current score: ${first.runs}/${first.wickets ?? "—"} after ${first.overs} overs`,
        `Current run rate: ${first.currentRunRate.toFixed(2)} (${calcs.oversLimit}-over format)`,
      ],
      metrics: calcs,
      dataCompleteness,
      disclaimer: PREDICTION_DISCLAIMER,
      computedAt: now,
    };
  }

  return {
    stage: "LIVE_INSUFFICIENT",
    canPredict: false,
    predictedWinner: null,
    winProbability: null,
    projectedTotal: null,
    confidence: "none",
    message: "Insufficient data for a reliable prediction.",
    factors: [],
    metrics: calcs,
    dataCompleteness,
    disclaimer: PREDICTION_DISCLAIMER,
    computedAt: now,
  };
}

/**
 * Ensures Gemini's explanation text does not contradict the calculated winner
 * or assert unsupported certainty (e.g., "guaranteed").
 */
export function validatePredictionExplanation(text, prediction) {
  if (typeof text !== "string") return false;
  const clean = text.trim();
  if (!clean || clean.length < 15 || clean.length > 500) return false;
  if (/\bguaranteed?\b|\b100%\s+sure\b|\bcertain to win\b/i.test(clean)) {
    return false;
  }

  if (prediction?.canPredict && prediction.predictedWinner && prediction.winProbability) {
    const winner = prediction.predictedWinner;
    const loser = Object.keys(prediction.winProbability).find((t) => t !== winner);
    // Reject obvious contradiction ("<loser> are favored / likely to win")
    if (loser) {
      const escapedLoser = loser.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const contradictRe = new RegExp(
        `${escapedLoser}\\s+(?:is|are)\\s+(?:favou?red|likely to win|expected to win|ahead statistically)`,
        "i"
      );
      if (contradictRe.test(clean)) return false;
    }
  }

  return true;
}
