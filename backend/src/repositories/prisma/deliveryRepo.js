import { AppError } from "../../utils/appError.js";

export function createPrismaDeliveryRepo(prisma) {
  return {
    async create(data) {
      try {
        // Atomic batch transaction avoids interactive transaction timeouts
        // during transient pooler latency spikes.
        const [delivery] = await prisma.$transaction([
          prisma.delivery.create({
            data: {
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
            },
          }),
          prisma.match.update({
            where: { id: data.matchId },
            data: { lastSeq: data.seq },
          }),
        ]);
        return delivery;
      } catch (err) {
        if (err?.code === "P2002") {
          throw new AppError(
            409,
            "UNIQUE_VIOLATION",
            `Delivery already exists for ${data.matchId} seq ${data.seq}`
          );
        }
        throw err;
      }
    },

    listSince(matchId, since = 0) {
      return prisma.delivery.findMany({
        where: { matchId, seq: { gt: since } },
        orderBy: { seq: "asc" },
      });
    },

    listByCycle(matchId, cycle) {
      return prisma.delivery.findMany({
        where: { matchId, cycle },
        orderBy: { seq: "asc" },
      });
    },

    async getMaxSeq(matchId) {
      const result = await prisma.delivery.aggregate({
        where: { matchId },
        _max: { seq: true },
      });
      return result._max.seq ?? 0;
    },

    async updateCommentary(matchId, seq, commentary) {
      return prisma.delivery.update({
        where: { matchId_seq: { matchId, seq } },
        data: { commentary },
      });
    },
  };
}
