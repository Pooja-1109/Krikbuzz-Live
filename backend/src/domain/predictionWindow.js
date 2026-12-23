/**
 * Pure prediction window evaluator driven strictly by recorded server state.
 * Never trusts client timestamps.
 */
export function getOpenOver(state) {
  if (!state || state.inningsComplete || state.status === "completed") {
    return {
      cycle: state?.cycle ?? 1,
      innings: state?.innings ?? 1,
      over: state ? Math.floor(state.legalBalls / 6) : 0,
      open: false,
      reason: "INNINGS_COMPLETE",
    };
  }

  const currentOver = Math.floor(state.legalBalls / 6);
  const hasDeliveryInOver = (state.currentOverDeliveries ?? 0) > 0;

  if (hasDeliveryInOver) {
    return {
      cycle: state.cycle ?? 1,
      innings: state.innings,
      over: currentOver,
      open: false,
      reason: "PREDICTION_LOCKED",
    };
  }

  return {
    cycle: state.cycle ?? 1,
    innings: state.innings,
    over: currentOver,
    open: true,
    reason: "OPEN",
  };
}

export function decidePredictionWindow(state, { innings, over }) {
  if (!state) return "NOT_OPEN";

  const currentInnings = state.innings;
  const currentOver = Math.floor(state.legalBalls / 6);
  const hasDeliveryInOver = (state.currentOverDeliveries ?? 0) > 0;

  if (innings < currentInnings) {
    return "LOCKED";
  }
  if (innings > currentInnings) {
    return "NOT_OPEN";
  }

  // Same innings
  if (over < currentOver) {
    return "LOCKED";
  }
  if (over > currentOver) {
    return "NOT_OPEN";
  }

  // Exactly the current over
  if (state.inningsComplete || state.status === "completed" || hasDeliveryInOver) {
    return "LOCKED";
  }

  return "OPEN";
}
