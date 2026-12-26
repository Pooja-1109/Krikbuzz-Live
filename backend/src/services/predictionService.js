import { z } from "zod";
import { BUCKETS, bucketOf, pointsFor } from "../domain/buckets.js";
import { decidePredictionWindow, getOpenOver } from "../domain/predictionWindow.js";
import { foldDeliveries } from "../domain/scoring.js";
import { formatZodError } from "../middleware/validate.js";
import { AppError, isUniqueConstraintError } from "../utils/appError.js";

export const predictionSchema = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(0).max(49),
  bucket: z.enum(BUCKETS),
});

/**
 * Pure leaderboard ranking helper:
 * - Aggregates total points, prediction counts, exact hits, accuracy %, and current exact streak
 * - Tracks earliest time the user reached that total (latest scoredAt among point-earning predictions)
 * - Orders by points DESC, reachedAt ASC, userId ASC (deterministic tie-break)
 */
export function computeLeaderboard(scoredPredictions = [], userNameMap = new Map()) {
  const totals = new Map();

  for (const p of scoredPredictions) {
    if (!p || p.scoredAt === null || p.scoredAt === undefined) continue;
    const pts = Number.isFinite(p.points) ? p.points : 0;
    const scoredTime =
      typeof p.scoredAt === "number"
        ? p.scoredAt
        : p.scoredAt instanceof Date
          ? p.scoredAt.getTime()
          : Date.parse(p.scoredAt);

    let entry = totals.get(p.userId);
    if (!entry) {
      entry = {
        userId: p.userId,
        points: 0,
        reachedAt: 0,
        totalPredictions: 0,
        correctPredictions: 0,
        history: [],
      };
      totals.set(p.userId, entry);
    }

    entry.points += pts;
    entry.totalPredictions += 1;
    if (pts === 10) entry.correctPredictions += 1;
    entry.history.push({
      pts,
      ts: Number.isFinite(scoredTime) ? scoredTime : 0,
      over: Number.isFinite(p.over) ? p.over : 0,
      innings: Number.isFinite(p.innings) ? p.innings : 0,
    });
    if (pts > 0 && Number.isFinite(scoredTime) && scoredTime > entry.reachedAt) {
      entry.reachedAt = scoredTime;
    }
  }

  const ordered = [...totals.values()].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (a.reachedAt !== b.reachedAt) return a.reachedAt - b.reachedAt;
    return String(a.userId).localeCompare(String(b.userId));
  });

  return ordered.map((entry, idx) => {
    const recentFirst = [...entry.history].sort((a, b) => {
      if (b.ts !== a.ts) return b.ts - a.ts;
      if (b.innings !== a.innings) return b.innings - a.innings;
      return b.over - a.over;
    });
    let currentStreak = 0;
    for (const item of recentFirst) {
      if (item.pts === 10) currentStreak += 1;
      else break;
    }
    const accuracy =
      entry.totalPredictions > 0
        ? Math.round((entry.correctPredictions / entry.totalPredictions) * 100)
        : 0;

    return {
      rank: idx + 1,
      userId: entry.userId,
      name: userNameMap.get(entry.userId) || "Fan",
      points: entry.points,
      correctPredictions: entry.correctPredictions,
      totalPredictions: entry.totalPredictions,
      accuracy,
      currentStreak,
    };
  });
}

export function createPredictionService({ repos, simulator = null, bus = null }) {
  // Tracks which overs already emitted prediction_locked so we emit once per over
  const lockedOvers = new Set();

  function publish(matchId, event) {
    if (bus && typeof bus.publish === "function") {
      bus.publish(matchId, event);
    }
  }

  async function getMatchState(matchId) {
    const match = await repos.matches.findById(matchId);
    if (!match) {
      throw new AppError(404, "MATCH_NOT_FOUND", `Match '${matchId}' was not found`);
    }

    if (simulator && simulator.matchId === matchId) {
      const snap = simulator.getSnapshot();
      if (snap) return { match, state: snap };
    }

    const cycleDeliveries = await repos.deliveries.listByCycle(matchId, match.cycle);
    const state = foldDeliveries(
      {
        id: match.id,
        teamA: match.teamA,
        teamB: match.teamB,
        oversLimit: match.oversLimit,
        cycle: match.cycle,
      },
      cycleDeliveries
    );
    state.status = match.status;
    return { match, state };
  }

  async function getOpenStatus(matchId) {
    const { state } = await getMatchState(matchId);
    return getOpenOver(state);
  }

  async function submitPrediction({ userId, matchId, payload }) {
    const parsed = predictionSchema.safeParse(payload ?? {});
    if (!parsed.success) {
      throw formatZodError(parsed.error);
    }

    const { innings, over, bucket } = parsed.data;
    const { match, state } = await getMatchState(matchId);

    const decision = decidePredictionWindow(state, { innings, over });
    if (decision === "LOCKED") {
      throw new AppError(
        409,
        "PREDICTION_LOCKED",
        `Prediction window for innings ${innings}, over ${over} is locked`
      );
    }
    if (decision === "NOT_OPEN") {
      throw new AppError(
        409,
        "PREDICTION_NOT_OPEN",
        `Prediction window for innings ${innings}, over ${over} is not open yet`
      );
    }

    try {
      const prediction = await repos.predictions.create({
        userId,
        matchId: match.id,
        cycle: state.cycle ?? match.cycle,
        innings,
        over,
        bucket,
      });
      return prediction;
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new AppError(
          409,
          "PREDICTION_DUPLICATE",
          `You already submitted a prediction for innings ${innings}, over ${over}`
        );
      }
      throw err;
    }
  }

  async function getUserPredictions(userId, matchId) {
    const match = await repos.matches.findById(matchId);
    if (!match) {
      throw new AppError(404, "MATCH_NOT_FOUND", `Match '${matchId}' was not found`);
    }

    const predictions = await repos.predictions.listByUserAndMatch(userId, matchId);
    const totalPoints = predictions.reduce(
      (sum, p) => sum + (Number.isFinite(p.points) ? p.points : 0),
      0
    );

    return { predictions, totalPoints };
  }

  async function getLeaderboard(matchId, { limit = null } = {}) {
    const match = await repos.matches.findById(matchId);
    if (!match) {
      throw new AppError(404, "MATCH_NOT_FOUND", `Match '${matchId}' was not found`);
    }

    const scored = await repos.predictions.listAllScoredByMatch(matchId);
    const userIds = [...new Set(scored.map((p) => p.userId))];
    const users =
      userIds.length > 0 && typeof repos.users.findByIds === "function"
        ? await repos.users.findByIds(userIds)
        : await Promise.all(userIds.map((id) => repos.users.findById(id)));

    const nameMap = new Map();
    for (const u of users) {
      if (u) nameMap.set(u.id, u.name);
    }

    const ranked = computeLeaderboard(scored, nameMap);
    return Number.isInteger(limit) && limit > 0 ? ranked.slice(0, limit) : ranked;
  }

  async function scoreOver({ matchId, cycle, innings, over, runs, scoredAt = new Date() }) {
    const winningBucket = bucketOf(runs);
    const updatedCount = await repos.predictions.scoreOver(
      matchId,
      cycle,
      innings,
      over,
      (predictedBucket) => pointsFor(predictedBucket, winningBucket),
      scoredAt
    );

    return {
      matchId,
      cycle,
      innings,
      over,
      runs,
      bucket: winningBucket,
      updatedCount,
    };
  }

  async function sweepUnscoredOvers(matchId) {
    if (typeof repos.predictions.listUnscoredOvers !== "function") return 0;
    const match = await repos.matches.findById(matchId);
    if (!match) return 0;

    const unscoredOvers = await repos.predictions.listUnscoredOvers(matchId);
    if (unscoredOvers.length === 0) return 0;

    let scoredTotal = 0;
    for (const entry of unscoredOvers) {
      const deliveries = await repos.deliveries.listByCycle(matchId, entry.cycle);
      if (deliveries.length === 0) continue;
      const state = foldDeliveries(
        {
          id: match.id,
          teamA: match.teamA,
          teamB: match.teamB,
          oversLimit: match.oversLimit,
          cycle: entry.cycle,
        },
        deliveries
      );

      const isEarlierCycle = entry.cycle < match.cycle;
      const isEarlierInnings =
        entry.cycle === match.cycle && entry.innings < state.innings;
      const isEarlierOver =
        entry.cycle === match.cycle &&
        entry.innings === state.innings &&
        entry.over < Math.floor(state.legalBalls / 6);
      const isCompletedInnings =
        entry.cycle === match.cycle &&
        entry.innings === state.innings &&
        state.inningsComplete;

      if (isEarlierCycle || isEarlierInnings || isEarlierOver || isCompletedInnings) {
        const overTotal = deliveries
          .filter((d) => d.innings === entry.innings && d.over === entry.over)
          .reduce((sum, d) => sum + (d.runsBat ?? 0) + (d.extrasRuns ?? 0), 0);

        const res = await scoreOver({
          matchId,
          cycle: entry.cycle,
          innings: entry.innings,
          over: entry.over,
          runs: overTotal,
        });
        scoredTotal += res.updatedCount;
      }
    }

    return scoredTotal;
  }

  function attachToBus() {
    if (!bus || typeof bus.subscribe !== "function") return () => {};

    return bus.subscribe(async (matchId, event) => {
      try {
        if (event?.type === "ball") {
          const lockKey = `${matchId}:${event.cycle}:${event.innings}:${event.over}`;
          if (!lockedOvers.has(lockKey)) {
            lockedOvers.add(lockKey);
            publish(matchId, {
              type: "prediction_locked",
              matchId,
              cycle: event.cycle,
              innings: event.innings,
              over: event.over,
            });
          }
          return;
        }

        if (event?.type === "over_end") {
          const result = await scoreOver({
            matchId,
            cycle: event.cycle,
            innings: event.innings,
            over: event.over,
            runs: event.runs,
          });

          publish(matchId, {
            type: "prediction_result",
            matchId,
            cycle: result.cycle,
            innings: result.innings,
            over: result.over,
            runs: result.runs,
            bucket: result.bucket,
          });

          const top = await getLeaderboard(matchId, { limit: 10 });
          publish(matchId, {
            type: "leaderboard",
            matchId,
            top,
          });

          if (!event.inningsComplete) {
            publish(matchId, {
              type: "prediction_open",
              matchId,
              cycle: event.cycle,
              innings: event.innings,
              over: event.over + 1,
            });
          }
        }
      } catch (err) {
        console.error(`[predictions:${matchId}] event error:`, err.message);
      }
    });
  }

  return {
    getOpenStatus,
    submitPrediction,
    getUserPredictions,
    getLeaderboard,
    scoreOver,
    sweepUnscoredOvers,
    attachToBus,
  };
}
