import crypto from "node:crypto";

export function createMemoryPushSubscriptionRepo() {
  const byEndpoint = new Map();

  return {
    async upsert({ matchId = "all", endpoint, keys }) {
      const existing = byEndpoint.get(endpoint);
      const record = {
        id: existing?.id ?? crypto.randomUUID(),
        matchId: String(matchId || "all"),
        endpoint: String(endpoint),
        keys,
      };
      byEndpoint.set(record.endpoint, record);
      return { ...record };
    },

    async deleteByEndpoint(endpoint) {
      return byEndpoint.delete(String(endpoint));
    },

    async listForMatch(matchId) {
      const target = String(matchId || "all");
      const matches = [];
      for (const record of byEndpoint.values()) {
        if (record.matchId === "all" || record.matchId === target) {
          matches.push({ ...record });
        }
      }
      return matches;
    },

    async listAll() {
      return [...byEndpoint.values()].map((r) => ({ ...r }));
    },

    async count() {
      return byEndpoint.size;
    },
  };
}
