import { isLegalDelivery, oversDisplay } from "../domain/scoring.js";

export function formatDeliveryDisplay(delivery) {
  const legalInOver = Math.min(6, Math.max(0, delivery.ballInOver ?? 0));
  if (delivery.over !== undefined && delivery.over !== null) {
    return `${delivery.over}.${legalInOver}`;
  }
  return oversDisplay(legalInOver);
}

export function serializeBall(delivery, scoreboard = null) {
  const payload = {
    type: "ball",
    seq: delivery.seq,
    matchId: delivery.matchId,
    cycle: delivery.cycle,
    innings: delivery.innings,
    over: delivery.over,
    ball: delivery.ballInOver,
    display: formatDeliveryDisplay(delivery),
    legal: isLegalDelivery(delivery),
    batter: delivery.batter,
    nonStriker: delivery.nonStriker,
    bowler: delivery.bowler,
    runs: delivery.runsBat,
    runsBat: delivery.runsBat,
    extras: {
      type: delivery.extrasType ?? null,
      runs: delivery.extrasRuns ?? 0,
    },
    wicket: delivery.isWicket
      ? {
          kind: delivery.dismissal,
          playerOut: delivery.playerOut,
        }
      : null,
    commentary: delivery.commentary ?? null,
    createdAt:
      delivery.createdAt instanceof Date
        ? delivery.createdAt.toISOString()
        : delivery.createdAt,
  };

  if (scoreboard) {
    payload.scoreboard = scoreboard;
  }

  return payload;
}
