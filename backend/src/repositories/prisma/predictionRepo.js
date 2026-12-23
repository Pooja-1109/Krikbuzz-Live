import { AppError } from "../../utils/appError.js";

export function createPrismaPredictionRepo(prisma) {
  return {
    async create(data) {
      try {
        return await prisma.prediction.create({
          data: {
            userId: data.userId,
            matchId: data.matchId,
            cycle: data.cycle,
            innings: data.innings,
            over: data.over,
            bucket: data.bucket,
          },
        });
      } catch (err) {
        if (err?.code === "P2002") {
          throw new AppError(
            409,
            "UNIQUE_VIOLATION",
            "Prediction already exists for this over"
          );
        }
        throw err;
      }
    },

    listByUserAndMatch(userId, matchId) {
      return prisma.prediction.findMany({
        where: { userId, matchId },
        orderBy: { createdAt: "asc" },
      });
    },

    listByOver(matchId, cycle, innings, over) {
      return prisma.prediction.findMany({
        where: { matchId, cycle, innings, over },
      });
    },

    async scoreOver(matchId, cycle, innings, over, pointsFn, scoredAt = new Date()) {
      return prisma.$transaction(async (tx) => {
        const unscored = await tx.prediction.findMany({
          where: { matchId, cycle, innings, over, scoredAt: null },
        });

        let updatedCount = 0;
        for (const row of unscored) {
          const result = await tx.prediction.updateMany({
            where: { id: row.id, scoredAt: null },
            data: { points: pointsFn(row.bucket), scoredAt },
          });
          updatedCount += result.count;
        }
        return updatedCount;
      });
    },

    listAllScoredByMatch(matchId) {
      return prisma.prediction.findMany({
        where: { matchId, scoredAt: { not: null } },
      });
    },

    listUnscoredOvers(matchId) {
      return prisma.prediction.findMany({
        where: { matchId, scoredAt: null },
        select: { cycle: true, innings: true, over: true },
        distinct: ["cycle", "innings", "over"],
      });
    },
  };
}
