import { AppError } from "../../utils/appError.js";

export function createMemoryDeliveryRepo(matchRepo = null) {
  let nextId = 1n;
  const rows = [];
  const seenKeys = new Set();

  return {
    async create(data) {
      const key = `${data.matchId}:${data.seq}`;
      if (seenKeys.has(key)) {
        throw new AppError(
          409,
          "UNIQUE_VIOLATION",
          `Delivery already exists for ${data.matchId} seq ${data.seq}`
        );
      }

      const delivery = {
        id: nextId++,
        matchId: data.matchId,
        seq: data.seq,
        cycle: data.cycle,
        innings: data.innings,
        over: data.over,
        ballInOver: data.ballInOver,
        batter: data.batter,
        nonStriker: data.nonStriker,
        bowler: data.bowler,
        runsBat: data.runsBat,
        extrasType: data.extrasType ?? null,
        extrasRuns: data.extrasRuns ?? 0,
        isWicket: Boolean(data.isWicket),
        dismissal: data.dismissal ?? null,
        playerOut: data.playerOut ?? null,
        commentary: data.commentary ?? null,
        createdAt: data.createdAt ? new Date(data.createdAt) : new Date(),
      };

      seenKeys.add(key);
      rows.push(delivery);

      if (matchRepo) {
        const existingMatch = await matchRepo.findById(data.matchId);
        if (existingMatch && delivery.seq > existingMatch.lastSeq) {
          await matchRepo.update(data.matchId, { lastSeq: delivery.seq });
        }
      }

      return { ...delivery };
    },

    async listSince(matchId, since = 0) {
      return rows
        .filter((d) => d.matchId === matchId && d.seq > since)
        .sort((a, b) => a.seq - b.seq)
        .map((d) => ({ ...d }));
    },

    async listByCycle(matchId, cycle) {
      return rows
        .filter((d) => d.matchId === matchId && d.cycle === cycle)
        .sort((a, b) => a.seq - b.seq)
        .map((d) => ({ ...d }));
    },

    async getMaxSeq(matchId) {
      let max = 0;
      for (const d of rows) {
        if (d.matchId === matchId && d.seq > max) max = d.seq;
      }
      return max;
    },

    async updateCommentary(matchId, seq, commentary) {
      const target = rows.find((d) => d.matchId === matchId && d.seq === seq);
      if (!target) return null;
      target.commentary = commentary;
      return { ...target };
    },
  };
}
