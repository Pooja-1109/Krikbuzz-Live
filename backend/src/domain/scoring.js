export const EXTRAS_TYPES = ["wide", "noball", "bye", "legbye"];
export const DISMISSAL_TYPES = [
  "bowled",
  "caught",
  "lbw",
  "runout",
  "stumped",
  "retired",
];

const EXTRAS_SET = new Set(EXTRAS_TYPES);
const DISMISSAL_SET = new Set(DISMISSAL_TYPES);
const NON_BOWLER_DISMISSALS = new Set(["runout", "retired"]);

export function isLegalDelivery(delivery) {
  return delivery.extrasType !== "wide" && delivery.extrasType !== "noball";
}

export function oversDisplay(legalBalls) {
  const safeBalls = Math.max(0, Math.trunc(legalBalls));
  return `${Math.floor(safeBalls / 6)}.${safeBalls % 6}`;
}

export function runRate(runs, legalBalls) {
  if (!legalBalls || legalBalls <= 0) return "0.00";
  return ((runs * 6) / legalBalls).toFixed(2);
}

export function requiredRunRate(runsRequired, ballsRemaining) {
  if (runsRequired === null || runsRequired === undefined) return null;
  if (runsRequired <= 0) return "0.00";
  if (!ballsRemaining || ballsRemaining <= 0) return null;
  return ((runsRequired * 6) / ballsRemaining).toFixed(2);
}

export function formatBallLabel(delivery) {
  if (delivery.isWicket) {
    if (delivery.dismissal === "retired") return "Ret";
    if (delivery.extrasType === "wide") return "Wd+W";
    if (delivery.extrasType === "noball") return "Nb+W";
    return "W";
  }

  const extrasRuns = delivery.extrasRuns ?? 0;
  const runsBat = delivery.runsBat ?? 0;

  if (delivery.extrasType === "wide") {
    return extrasRuns > 1 ? `Wd${extrasRuns}` : "Wd";
  }
  if (delivery.extrasType === "noball") {
    const total = runsBat + extrasRuns;
    return total > 1 ? `Nb+${total - 1}` : "Nb";
  }
  if (delivery.extrasType === "bye") {
    return `B${extrasRuns}`;
  }
  if (delivery.extrasType === "legbye") {
    return `Lb${extrasRuns}`;
  }
  return String(runsBat);
}

export function validateDelivery(delivery) {
  if (!delivery || typeof delivery !== "object") {
    throw new Error("Delivery must be an object");
  }

  const {
    batter,
    nonStriker,
    bowler,
    runsBat = 0,
    extrasType = null,
    extrasRuns = 0,
    isWicket = false,
    dismissal = null,
    playerOut = null,
  } = delivery;

  if (typeof batter !== "string" || !batter.trim()) {
    throw new Error("Delivery must include a non-empty batter name");
  }
  if (typeof bowler !== "string" || !bowler.trim()) {
    throw new Error("Delivery must include a non-empty bowler name");
  }
  if (nonStriker !== undefined && nonStriker !== null && (typeof nonStriker !== "string" || !nonStriker.trim())) {
    throw new Error("nonStriker must be a non-empty string when provided");
  }

  if (!Number.isInteger(runsBat) || runsBat < 0 || runsBat > 6) {
    throw new Error(`Invalid runsBat: ${runsBat} (must be integer 0–6)`);
  }
  if (!Number.isInteger(extrasRuns) || extrasRuns < 0) {
    throw new Error(`Invalid extrasRuns: ${extrasRuns} (must be non-negative integer)`);
  }

  if (extrasType !== null && extrasType !== undefined) {
    if (!EXTRAS_SET.has(extrasType)) {
      throw new Error(`Invalid extrasType: ${extrasType}`);
    }
    if ((extrasType === "wide" || extrasType === "noball") && extrasRuns < 1) {
      throw new Error(`${extrasType} delivery must have at least 1 extra run`);
    }
    if (extrasType !== "noball" && runsBat > 0) {
      throw new Error(`Cannot score runsBat on a ${extrasType} delivery`);
    }
  } else if (extrasRuns > 0) {
    throw new Error("extrasRuns must be 0 when extrasType is null");
  }

  if (isWicket) {
    if (!DISMISSAL_SET.has(dismissal)) {
      throw new Error(`Invalid dismissal type: ${dismissal}`);
    }
    if (typeof playerOut !== "string" || !playerOut.trim()) {
      throw new Error("Wicket delivery must specify playerOut");
    }
  }
}

export function inningsOver(state) {
  const maxBalls = state.oversLimit * 6;
  if (state.legalBalls >= maxBalls) return true;
  if (state.wickets >= 10) return true;
  if (state.innings === 2 && state.target !== null && state.runs >= state.target) {
    return true;
  }
  return false;
}

export function initialState(matchConfig = {}) {
  const oversLimit = matchConfig.oversLimit ?? 5;
  if (!Number.isInteger(oversLimit) || oversLimit < 1 || oversLimit > 50) {
    throw new Error(`Invalid oversLimit: ${oversLimit}`);
  }

  const teamA = matchConfig.teamA ?? "India";
  const teamB = matchConfig.teamB ?? "Australia";

  return {
    matchId: matchConfig.id ?? matchConfig.matchId ?? "demo",
    teamA,
    teamB,
    oversLimit,
    cycle: matchConfig.cycle ?? 1,
    innings: 1,
    battingTeam: teamA,
    bowlingTeam: teamB,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: "0.0",
    runRate: "0.00",
    target: null,
    runsRequired: null,
    ballsRemaining: oversLimit * 6,
    requiredRunRate: null,
    striker: null,
    nonStriker: null,
    currentBowler: null,
    batters: {},
    bowlers: {},
    extras: { total: 0, wide: 0, noball: 0, bye: 0, legbye: 0 },
    partnership: { runs: 0, balls: 0 },
    fallOfWickets: [],
    overRuns: {},
    currentOverBowlerRuns: 0,
    currentOverDeliveries: 0,
    lastSixBalls: [],
    completedInnings: [],
    inningsComplete: false,
    status: "live",
    winner: null,
    result: null,
    lastSeq: 0,
  };
}

export function startNextInnings(state) {
  const summary = {
    innings: state.innings,
    battingTeam: state.battingTeam,
    bowlingTeam: state.bowlingTeam,
    runs: state.runs,
    wickets: state.wickets,
    legalBalls: state.legalBalls,
    overs: state.overs,
    runRate: state.runRate,
    extras: { ...state.extras },
  };

  const target = state.runs + 1;
  const maxBalls = state.oversLimit * 6;

  return {
    ...state,
    innings: state.innings + 1,
    battingTeam: state.bowlingTeam,
    bowlingTeam: state.battingTeam,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: "0.0",
    runRate: "0.00",
    target,
    runsRequired: target,
    ballsRemaining: maxBalls,
    requiredRunRate: requiredRunRate(target, maxBalls),
    striker: null,
    nonStriker: null,
    currentBowler: null,
    batters: {},
    bowlers: {},
    extras: { total: 0, wide: 0, noball: 0, bye: 0, legbye: 0 },
    partnership: { runs: 0, balls: 0 },
    fallOfWickets: [],
    overRuns: {},
    currentOverBowlerRuns: 0,
    currentOverDeliveries: 0,
    lastSixBalls: [],
    completedInnings: [...state.completedInnings, summary],
    inningsComplete: false,
    status: "live",
  };
}

function createBatterLine(name) {
  return { name, runs: 0, balls: 0, fours: 0, sixes: 0, out: false, dismissal: null };
}

function createBowlerLine(name) {
  return {
    name,
    legalBalls: 0,
    maidens: 0,
    overs: "0.0",
    runsConceded: 0,
    wickets: 0,
    economy: "0.00",
  };
}

function runsCrossedForStrike(delivery) {
  const runsBat = delivery.runsBat ?? 0;
  const extrasRuns = delivery.extrasRuns ?? 0;
  if (delivery.extrasType === "wide") return Math.max(0, extrasRuns - 1);
  if (delivery.extrasType === "noball") return runsBat;
  if (delivery.extrasType === "bye" || delivery.extrasType === "legbye") return extrasRuns;
  return runsBat;
}

export function applyDelivery(currentState, rawDelivery) {
  validateDelivery(rawDelivery);

  const delivery = {
    ...rawDelivery,
    runsBat: rawDelivery.runsBat ?? 0,
    extrasType: rawDelivery.extrasType ?? null,
    extrasRuns: rawDelivery.extrasRuns ?? 0,
    isWicket: Boolean(rawDelivery.isWicket),
    dismissal: rawDelivery.isWicket ? rawDelivery.dismissal : null,
    playerOut: rawDelivery.isWicket ? rawDelivery.playerOut : null,
  };

  let base = currentState;
  if (delivery.innings === 2 && base.innings === 1) {
    base = startNextInnings(base);
  } else if (base.inningsComplete) {
    throw new Error(`Cannot apply delivery: innings ${base.innings} is already complete`);
  }

  const legal = isLegalDelivery(delivery);
  const totalRunsOnBall = delivery.runsBat + delivery.extrasRuns;
  const countsAsWicket = delivery.isWicket && delivery.dismissal !== "retired";
  const countsForBowlerWicket =
    delivery.isWicket && !NON_BOWLER_DISMISSALS.has(delivery.dismissal);
  const bowlerRuns =
    delivery.runsBat +
    (delivery.extrasType === "wide" || delivery.extrasType === "noball"
      ? delivery.extrasRuns
      : 0);
  const ballFacedByBatter = delivery.extrasType !== "wide";

  const runs = base.runs + totalRunsOnBall;
  const wickets = base.wickets + (countsAsWicket ? 1 : 0);
  const legalBalls = base.legalBalls + (legal ? 1 : 0);
  const overIndex =
    delivery.over !== undefined && delivery.over !== null
      ? delivery.over
      : Math.floor(base.legalBalls / 6);

  // Clone batters & bowlers maps cleanly so applyDelivery stays pure
  const batters = { ...base.batters };
  const batterLine = {
    ...(batters[delivery.batter] || createBatterLine(delivery.batter)),
  };
  batterLine.runs += delivery.runsBat;
  if (ballFacedByBatter) batterLine.balls += 1;
  if (delivery.runsBat === 4) batterLine.fours += 1;
  if (delivery.runsBat === 6) batterLine.sixes += 1;
  batters[delivery.batter] = batterLine;

  if (delivery.isWicket && delivery.playerOut) {
    const outLine = {
      ...(batters[delivery.playerOut] || createBatterLine(delivery.playerOut)),
      out: true,
      dismissal: delivery.dismissal,
    };
    batters[delivery.playerOut] = outLine;
  }

  const bowlers = { ...base.bowlers };
  const bowlerLine = {
    ...(bowlers[delivery.bowler] || createBowlerLine(delivery.bowler)),
  };
  if (legal) bowlerLine.legalBalls += 1;
  bowlerLine.overs = oversDisplay(bowlerLine.legalBalls);
  bowlerLine.runsConceded += bowlerRuns;
  if (countsForBowlerWicket) bowlerLine.wickets += 1;
  bowlerLine.economy = runRate(bowlerLine.runsConceded, bowlerLine.legalBalls);
  bowlers[delivery.bowler] = bowlerLine;

  const extras = { ...base.extras };
  if (delivery.extrasType) {
    extras.total += delivery.extrasRuns;
    extras[delivery.extrasType] += delivery.extrasRuns;
  }

  const overRuns = {
    ...base.overRuns,
    [overIndex]: (base.overRuns[overIndex] ?? 0) + totalRunsOnBall,
  };

  const partnership = delivery.isWicket
    ? { runs: 0, balls: 0 }
    : {
        runs: base.partnership.runs + totalRunsOnBall,
        balls: base.partnership.balls + (ballFacedByBatter ? 1 : 0),
      };

  const completedOver = legal && legalBalls > 0 && legalBalls % 6 === 0;
  const nextOverBowlerRuns = (base.currentOverBowlerRuns ?? 0) + bowlerRuns;
  if (completedOver && nextOverBowlerRuns === 0) {
    bowlerLine.maidens = (bowlerLine.maidens ?? 0) + 1;
  }
  const currentOverBowlerRuns = completedOver ? 0 : nextOverBowlerRuns;
  const currentOverDeliveries = completedOver ? 0 : base.currentOverDeliveries + 1;

  const fallOfWickets = countsAsWicket
    ? [
        ...(base.fallOfWickets || []),
        {
          wicketNumber: wickets,
          score: runs,
          overs: oversDisplay(legalBalls),
          batter: delivery.playerOut || delivery.batter,
          dismissal: delivery.dismissal,
        },
      ]
    : base.fallOfWickets || [];

  // Determine striker/non-striker after strike rotation & over end swap
  let striker = delivery.batter;
  let nonStriker = delivery.nonStriker ?? base.nonStriker;
  if (runsCrossedForStrike(delivery) % 2 === 1 && nonStriker) {
    [striker, nonStriker] = [nonStriker, striker];
  }
  if (completedOver && nonStriker) {
    [striker, nonStriker] = [nonStriker, striker];
  }

  const lastSixBalls = [...base.lastSixBalls, formatBallLabel(delivery)].slice(-6);
  const maxBalls = base.oversLimit * 6;
  const ballsRemaining = Math.max(0, maxBalls - legalBalls);
  const runsRequired =
    base.innings === 2 && base.target !== null
      ? Math.max(0, base.target - runs)
      : null;

  const nextState = {
    ...base,
    runs,
    wickets,
    legalBalls,
    overs: oversDisplay(legalBalls),
    runRate: runRate(runs, legalBalls),
    runsRequired,
    ballsRemaining,
    requiredRunRate: requiredRunRate(runsRequired, ballsRemaining),
    striker,
    nonStriker,
    currentBowler: delivery.bowler,
    batters,
    bowlers,
    extras,
    partnership,
    fallOfWickets,
    overRuns,
    currentOverBowlerRuns,
    currentOverDeliveries,
    lastSixBalls,
    lastSeq: delivery.seq ?? base.lastSeq + 1,
  };

  nextState.inningsComplete = inningsOver(nextState);

  if (nextState.innings === 2 && nextState.inningsComplete) {
    nextState.status = "completed";
    const firstInningsRuns = nextState.target - 1;
    if (nextState.runs >= nextState.target) {
      const wicketsLeft = 10 - nextState.wickets;
      nextState.winner = nextState.battingTeam;
      nextState.result = `${nextState.battingTeam} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? "" : "s"}`;
    } else if (nextState.runs === firstInningsRuns) {
      nextState.winner = null;
      nextState.result = "Match tied";
    } else {
      const margin = firstInningsRuns - nextState.runs;
      nextState.winner = nextState.bowlingTeam;
      nextState.result = `${nextState.bowlingTeam} won by ${margin} run${margin === 1 ? "" : "s"}`;
    }
  }

  return nextState;
}

export function foldDeliveries(matchConfig, deliveries) {
  let state = initialState(matchConfig);
  for (const delivery of deliveries) {
    state = applyDelivery(state, delivery);
  }
  return state;
}

export function toScoreboardSnapshot(state) {
  return {
    matchId: state.matchId,
    teamA: state.teamA,
    teamB: state.teamB,
    cycle: state.cycle,
    innings: state.innings,
    oversLimit: state.oversLimit,
    battingTeam: state.battingTeam,
    bowlingTeam: state.bowlingTeam,
    runs: state.runs,
    wickets: state.wickets,
    legalBalls: state.legalBalls,
    overs: state.overs,
    runRate: state.runRate,
    target: state.target,
    runsRequired: state.runsRequired,
    ballsRemaining: state.ballsRemaining,
    requiredRunRate: state.requiredRunRate,
    partnership: state.partnership,
    fallOfWickets: state.fallOfWickets || [],
    currentOverDeliveries: state.currentOverDeliveries,
    lastSixBalls: state.lastSixBalls,
    extras: state.extras,
    batters: state.batters,
    bowlers: state.bowlers,
    striker: state.striker,
    nonStriker: state.nonStriker,
    currentBowler: state.currentBowler,
    status: state.status,
    inningsComplete: state.inningsComplete,
    winner: state.winner,
    result: state.result,
    lastSeq: state.lastSeq,
  };
}
