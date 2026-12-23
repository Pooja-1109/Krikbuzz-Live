import crypto from "node:crypto";
import { AppError } from "../../utils/appError.js";

export function createMemoryPredictionRepo() {
  const rows = [];
  const uniqueKeys = new Set();

  return {
    async create(data) {
      const key = `${data.userId}:${data.matchId}:${data.cycle}:${data.innings}:${data.over}`;
      if (uniqueKeys.has(key)) {
        throw new AppError(
          409,
          "UNIQUE_VIOLATION",
          "Prediction already exists for this over"
        );
      }

      const prediction = {
        id: crypto.randomUUID(),
        userId: data.userId,
        matchId: data.matchId,
        cycle: data.cycle,
        innings: data.innings,
        over: data.over,
        bucket: data.bucket,
        points: null,
        scoredAt: null,
        createdAt: new Date(),
      };

      uniqueKeys.add(key);
      rows.push(prediction);
      return { ...prediction };
    },

    async listByUserAndMatch(userId, matchId) {
      return rows
        .filter((p) => p.userId === userId && p.matchId === matchId)
        .sort((a, b) => a.createdAt - b.createdAt)
        .map((p) => ({ ...p }));
    },

    async listByOver(matchId, cycle, innings, over) {
      return rows
        .filter(
          (p) =>
            p.matchId === matchId &&
            p.cycle === cycle &&
            p.innings === innings &&
            p.over === over
        )
        .map((p) => ({ ...p }));
    },

    async scoreOver(matchId, cycle, innings, over, pointsFn, scoredAt = new Date()) {
      let updatedCount = 0;
      for (const p of rows) {
        if (
          p.matchId === matchId &&
          p.cycle === cycle &&
          p.innings === innings &&
          p.over === over &&
          p.scoredAt === null
        ) {
          p.points = pointsFn(p.bucket);
          p.scoredAt = new Date(scoredAt);
          updatedCount += 1;
        }
      }
      return updatedCount;
    },

    async listAllScoredByMatch(matchId) {
      return rows
        .filter((p) => p.matchId === matchId && p.scoredAt !== null)
        .map((p) => ({ ...p }));
    },

    async listUnscoredOvers(matchId) {
      const seen = new Set();
      const overs = [];
      for (const p of rows) {
        if (p.matchId === matchId && p.scoredAt === null) {
          const key = `${p.cycle}:${p.innings}:${p.over}`;
          if (!seen.has(key)) {
            seen.add(key);
            overs.push({ cycle: p.cycle, innings: p.innings, over: p.over });
          }
        }
      }
      return overs;
    },
  };
}
