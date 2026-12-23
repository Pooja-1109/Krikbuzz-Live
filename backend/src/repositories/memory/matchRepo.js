import { AppError } from "../../utils/appError.js";

export function createMemoryMatchRepo() {
  const byId = new Map();

  return {
    async create(data) {
      if (byId.has(data.id)) {
        throw new AppError(409, "UNIQUE_VIOLATION", `Match ${data.id} already exists`);
      }

      const match = {
        id: data.id,
        teamA: data.teamA,
        teamB: data.teamB,
        oversLimit: data.oversLimit,
        cycle: data.cycle ?? 1,
        status: data.status ?? "live",
        lastSeq: data.lastSeq ?? 0,
      };
      byId.set(match.id, match);
      return { ...match };
    },

    async upsert(data) {
      const existing = byId.get(data.id);
      if (existing) {
        return { ...existing };
      }
      return this.create(data);
    },

    async findById(id) {
      const match = byId.get(id);
      return match ? { ...match } : null;
    },

    async list() {
      return [...byId.values()].map((m) => ({ ...m }));
    },

    async update(id, patch) {
      const existing = byId.get(id);
      if (!existing) return null;
      const updated = { ...existing, ...patch };
      byId.set(id, updated);
      return { ...updated };
    },
  };
}
