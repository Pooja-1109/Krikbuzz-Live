export const SQUADS = {
  India: {
    batters: [
      "Rohit Sharma",
      "Yashasvi Jaiswal",
      "Suryakumar Yadav",
      "Virat Kohli",
      "Hardik Pandya",
      "Rishabh Pant",
      "Ravindra Jadeja",
      "Axar Patel",
      "Kuldeep Yadav",
      "Jasprit Bumrah",
      "Arshdeep Singh",
    ],
    bowlers: [
      "Jasprit Bumrah",
      "Arshdeep Singh",
      "Hardik Pandya",
      "Kuldeep Yadav",
      "Axar Patel",
    ],
  },
  Australia: {
    batters: [
      "Travis Head",
      "Mitchell Marsh",
      "David Warner",
      "Glenn Maxwell",
      "Marcus Stoinis",
      "Tim David",
      "Matthew Wade",
      "Pat Cummins",
      "Mitchell Starc",
      "Adam Zampa",
      "Josh Hazlewood",
    ],
    bowlers: [
      "Mitchell Starc",
      "Pat Cummins",
      "Josh Hazlewood",
      "Adam Zampa",
      "Glenn Maxwell",
    ],
  },
};

const DEFAULT_SQUAD = {
  batters: Array.from({ length: 11 }, (_, i) => `Batter ${i + 1}`),
  bowlers: Array.from({ length: 5 }, (_, i) => `Bowler ${i + 1}`),
};

const BOWLER_DISMISSALS = ["bowled", "caught", "lbw", "stumped"];

// Weighted cumulative probabilities matching design.md:
// dot 35%, 1: 30%, 2: 8%, 3: 1%, 4: 11%, 6: 5%, wicket: 5%, wide: 3%, no-ball: 2%
const OUTCOMES = [
  { max: 0.35, kind: "bat", runsBat: 0 },
  { max: 0.65, kind: "bat", runsBat: 1 },
  { max: 0.73, kind: "bat", runsBat: 2 },
  { max: 0.74, kind: "bat", runsBat: 3 },
  { max: 0.85, kind: "bat", runsBat: 4 },
  { max: 0.90, kind: "bat", runsBat: 6 },
  { max: 0.95, kind: "wicket" },
  { max: 0.98, kind: "wide" },
  { max: 1.0, kind: "noball" },
];

export function createRng(seed = 42) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getSquad(teamName) {
  return SQUADS[teamName] || DEFAULT_SQUAD;
}

function getNextAvailableBatter(squad, battersMap, excludeSet) {
  for (const name of squad.batters) {
    if (excludeSet.has(name)) continue;
    if (battersMap[name]?.out) continue;
    return name;
  }
  return squad.batters.find((n) => !excludeSet.has(n)) || squad.batters[0];
}

function resolveCreaseAndBowler(state) {
  const battingSquad = getSquad(state.battingTeam);
  const bowlingSquad = getSquad(state.bowlingTeam);
  const battersMap = state.batters || {};

  let striker =
    state.striker && !battersMap[state.striker]?.out ? state.striker : null;
  let nonStriker =
    state.nonStriker &&
    state.nonStriker !== striker &&
    !battersMap[state.nonStriker]?.out
      ? state.nonStriker
      : null;

  if (!striker) {
    striker = getNextAvailableBatter(
      battingSquad,
      battersMap,
      new Set(nonStriker ? [nonStriker] : [])
    );
  }
  if (!nonStriker) {
    nonStriker = getNextAvailableBatter(
      battingSquad,
      battersMap,
      new Set([striker])
    );
  }

  const overIndex = Math.floor(state.legalBalls / 6);
  const bowler = bowlingSquad.bowlers[overIndex % bowlingSquad.bowlers.length];

  return { striker, nonStriker, bowler, overIndex };
}

export function generateDelivery(state, rng = Math.random) {
  const { striker, nonStriker, bowler, overIndex } = resolveCreaseAndBowler(state);
  const legalSoFarInOver = state.legalBalls % 6;
  const roll = rng();
  const picked = OUTCOMES.find((o) => roll < o.max) || OUTCOMES[0];

  const base = {
    matchId: state.matchId,
    cycle: state.cycle,
    innings: state.innings,
    over: overIndex,
    ballInOver: legalSoFarInOver,
    batter: striker,
    nonStriker,
    bowler,
    runsBat: 0,
    extrasType: null,
    extrasRuns: 0,
    isWicket: false,
    dismissal: null,
    playerOut: null,
  };

  if (picked.kind === "bat") {
    return {
      ...base,
      ballInOver: legalSoFarInOver + 1,
      runsBat: picked.runsBat,
    };
  }

  if (picked.kind === "wide") {
    return {
      ...base,
      ballInOver: legalSoFarInOver,
      extrasType: "wide",
      extrasRuns: 1,
    };
  }

  if (picked.kind === "noball") {
    const batRuns = rng() < 0.35 ? 1 : rng() < 0.25 ? 4 : 0;
    return {
      ...base,
      ballInOver: legalSoFarInOver,
      runsBat: batRuns,
      extrasType: "noball",
      extrasRuns: 1,
    };
  }

  // Wicket delivery (legal ball)
  const isRunout = rng() < 0.12;
  if (isRunout) {
    return {
      ...base,
      ballInOver: legalSoFarInOver + 1,
      isWicket: true,
      dismissal: "runout",
      playerOut: rng() < 0.5 ? striker : nonStriker,
    };
  }

  const dismissal =
    BOWLER_DISMISSALS[Math.floor(rng() * BOWLER_DISMISSALS.length)] || "caught";
  return {
    ...base,
    ballInOver: legalSoFarInOver + 1,
    isWicket: true,
    dismissal,
    playerOut: striker,
  };
}
