import crypto from "node:crypto";
import { AppError } from "../../utils/appError.js";

export function createMemorySummaryRepo() {
  const rows = [];
  const uniqueKeys = new Set();

  return {
    async create({ matchId, cycle, innings, highlights, source }) {
      const key = `${matchId}:${cycle}:${innings}`;
      if (uniqueKeys.has(key)) {
        throw new AppError(
          409,
          "UNIQUE_VIOLATION",
          `Summary already exists for ${key}`
        );
      }

      const summary = {
        id: crypto.randomUUID(),
        matchId,
        cycle,
        innings,
        highlights: [...highlights],
        source,
        createdAt: new Date(),
      };

      uniqueKeys.add(key);
      rows.push(summary);
      return { ...summary };
    },

    async findByInnings(matchId, cycle, innings) {
      const target = rows.find(
        (s) => s.matchId === matchId && s.cycle === cycle && s.innings === innings
      );
      return target ? { ...target, highlights: [...target.highlights] } : null;
    },

    async listByMatch(matchId) {
      return rows
        .filter((s) => s.matchId === matchId)
        .sort((a, b) => a.cycle - b.cycle || a.innings - b.innings)
        .map((s) => ({ ...s, highlights: [...s.highlights] }));
    },
  };
}
