import crypto from "node:crypto";

export function createMemoryChatRepo() {
  const rows = [];

  return {
    async create({ matchId, userId, text, createdAt }) {
      const message = {
        id: crypto.randomUUID(),
        matchId,
        userId,
        text,
        createdAt: createdAt ? new Date(createdAt) : new Date(),
      };
      rows.push(message);
      return { ...message };
    },

    async listRecent(matchId, limit = 50) {
      return rows
        .filter((m) => m.matchId === matchId)
        .slice(-limit)
        .map((m) => ({ ...m }));
    },
  };
}
