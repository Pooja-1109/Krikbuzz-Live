import { foldDeliveries } from "./scoring.js";

function computeFallOfWickets(deliveries = []) {
  const fow = [];
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;

  for (const d of deliveries) {
    runs += (d.runsBat ?? 0) + (d.extrasRuns ?? 0);
    const isLegal = d.extrasType !== "wide" && d.extrasType !== "noball";
    if (isLegal) legalBalls += 1;

    if (d.isWicket && d.dismissal !== "retired") {
      wickets += 1;
      fow.push({
        wicketNumber: wickets,
        score: runs,
        over: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
        playerOut: d.playerOut || d.batter || "Unknown",
        dismissal: d.dismissal || "out",
        bowler: d.bowler || null,
      });
    }
  }

  return fow;
}

function computePartnerships(deliveries = []) {
  const partnerships = [];
  let current = { runs: 0, balls: 0, active: true };

  for (const d of deliveries) {
    current.runs += (d.runsBat ?? 0) + (d.extrasRuns ?? 0);
    if (d.extrasType !== "wide") {
      current.balls += 1;
    }

    if (d.isWicket) {
      partnerships.push({ ...current, active: false });
      current = { runs: 0, balls: 0, active: true };
    }
  }

  if (deliveries.length > 0 && (current.runs > 0 || current.balls > 0 || partnerships.length > 0)) {
    partnerships.push(current);
  }

  return partnerships;
}

/**
 * Builds a pure, deterministic Fact Sheet strictly from stored match & delivery data.
 * Never trusts client-supplied statistics or invents missing player values.
 */
export function buildFactSheet(match, deliveries = []) {
  if (!match || typeof match !== "object") {
    throw new Error("Match record is required to build a Fact Sheet");
  }

  const orderedDeliveries = [...deliveries].sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));
  const state = foldDeliveries(
    {
      id: match.id,
      teamA: match.teamA,
      teamB: match.teamB,
      oversLimit: match.oversLimit,
      cycle: match.cycle ?? 1,
    },
    orderedDeliveries
  );

  const currentInningsDeliveries = orderedDeliveries.filter(
    (d) => (d.innings ?? 1) === state.innings
  );

  const batters = Object.values(state.batters).map((b) => ({
    name: b.name,
    runs: b.runs,
    balls: b.balls,
    fours: b.fours,
    sixes: b.sixes,
    out: b.out,
    dismissal: b.dismissal,
  }));

  const bowlers = Object.values(state.bowlers).map((w) => ({
    name: w.name,
    overs: w.overs,
    legalBalls: w.legalBalls,
    runsConceded: w.runsConceded,
    wickets: w.wickets,
    economy: w.economy,
    figures: `${w.wickets}/${w.runsConceded}`,
  }));

  const currentBatters = batters.filter((b) => {
    if (b.out) return false;
    return b.name === state.striker || b.name === state.nonStriker;
  });

  const currentBowler =
    bowlers.find((w) => w.name === state.currentBowler) || null;

  const topScorer =
    batters.length > 0
      ? [...batters].sort((a, b) => b.runs - a.runs || a.balls - b.balls || a.name.localeCompare(b.name))[0]
      : null;

  const wicketTakers = bowlers.filter((w) => w.wickets > 0);
  const topWicketTaker =
    wicketTakers.length > 0
      ? [...wicketTakers].sort(
          (a, b) =>
            b.wickets - a.wickets ||
            a.runsConceded - b.runsConceded ||
            a.name.localeCompare(b.name)
        )[0]
      : null;

  const fours = batters.reduce((sum, b) => sum + b.fours, 0);
  const sixes = batters.reduce((sum, b) => sum + b.sixes, 0);

  const perOverRuns = Object.entries(state.overRuns)
    .map(([over, runs]) => ({
      over: Number(over),
      displayOver: Number(over) + 1,
      runs,
    }))
    .sort((a, b) => a.over - b.over);

  const lastThreeOvers = perOverRuns.slice(-3);

  return {
    matchId: match.id,
    teamA: match.teamA,
    teamB: match.teamB,
    cycle: state.cycle,
    innings: state.innings,
    battingTeam: state.battingTeam,
    bowlingTeam: state.bowlingTeam,
    status: state.status === "completed" ? "completed" : match.status || state.status,
    inningsComplete: state.inningsComplete,
    score: state.runs,
    wickets: state.wickets,
    scoreDisplay: `${state.runs}/${state.wickets}`,
    legalBalls: state.legalBalls,
    overs: state.overs,
    runRate: state.runRate,
    target: state.target,
    runsRequired: state.runsRequired,
    ballsRemaining: state.ballsRemaining,
    requiredRunRate: state.requiredRunRate,
    currentBatters,
    currentBowler,
    batters,
    bowlers,
    topScorer,
    topWicketTaker,
    boundaries: {
      fours,
      sixes,
      total: fours + sixes,
    },
    extras: { ...state.extras },
    partnership: { ...state.partnership },
    partnerships: computePartnerships(currentInningsDeliveries),
    fallOfWickets: computeFallOfWickets(currentInningsDeliveries),
    perOverRuns,
    lastThreeOvers,
    winner: state.winner,
    result: state.result,
    lastSeq: state.lastSeq,
  };
}
