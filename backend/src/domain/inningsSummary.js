import { foldDeliveries } from "./scoring.js";

/**
 * Generates EXACTLY 3 grounded factual highlights for a completed innings
 * strictly from stored match & delivery data. Never invents stats or players.
 */
export function buildDeterministicHighlights(match, deliveries = [], targetInnings = 1) {
  const inningsDeliveries = [...deliveries]
    .filter((d) => (d.innings ?? 1) === targetInnings)
    .sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));

  const state = foldDeliveries(
    {
      id: match.id,
      teamA: match.teamA,
      teamB: match.teamB,
      oversLimit: match.oversLimit,
      cycle: match.cycle ?? 1,
    },
    deliveries.filter((d) => (d.innings ?? 1) <= targetInnings)
  );

  // Highlight 1: Final innings score, overs, and run rate
  const h1 = `${state.battingTeam} finished Innings ${targetInnings} on ${state.runs}/${state.wickets} in ${state.overs} overs (run rate ${state.runRate}).`;

  // Highlight 2: Batting highlight (top scorer + boundary count)
  const batters = Object.values(state.batters);
  const fours = batters.reduce((s, b) => s + b.fours, 0);
  const sixes = batters.reduce((s, b) => s + b.sixes, 0);
  const topScorer = batters.length
    ? [...batters].sort((a, b) => b.runs - a.runs || a.balls - b.balls || a.name.localeCompare(b.name))[0]
    : null;
  const h2 = topScorer
    ? `${topScorer.name} top-scored with ${topScorer.runs} off ${topScorer.balls} balls; the innings included ${fours} fours and ${sixes} sixes.`
    : `No batter statistics were recorded across ${inningsDeliveries.length} deliveries.`;

  // Highlight 3: Bowling / highest over highlight
  const bowlers = Object.values(state.bowlers);
  const topWicketTaker = bowlers.filter((w) => w.wickets > 0).sort(
    (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded || a.name.localeCompare(b.name)
  )[0];

  const overEntries = Object.entries(state.overRuns).map(([ov, runs]) => ({
    displayOver: Number(ov) + 1,
    runs,
  }));
  const peakOver = overEntries.length
    ? [...overEntries].sort((a, b) => b.runs - a.runs || a.displayOver - b.displayOver)[0]
    : null;

  const h3 = topWicketTaker
    ? `${topWicketTaker.name} led the bowling with ${topWicketTaker.wickets}/${topWicketTaker.runsConceded} in ${topWicketTaker.overs} overs (extras: ${state.extras.total}).`
    : peakOver
      ? `Over ${peakOver.displayOver} was the highest-scoring over with ${peakOver.runs} runs (extras: ${state.extras.total}).`
      : `Total extras conceded in the innings: ${state.extras.total}.`;

  return [h1, h2, h3];
}
