import { AppError } from "../../utils/appError.js";

export function createPrismaSummaryRepo(prisma) {
  return {
    async create({ matchId, cycle, innings, highlights, source }) {
      try {
        return await prisma.inningsSummary.create({
          data: { matchId, cycle, innings, highlights, source },
        });
      } catch (err) {
        if (err?.code === "P2002") {
          throw new AppError(
            409,
            "UNIQUE_VIOLATION",
            `Summary already exists for ${matchId}:${cycle}:${innings}`
          );
        }
        throw err;
      }
    },

    findByInnings(matchId, cycle, innings) {
      return prisma.inningsSummary.findUnique({
        where: { matchId_cycle_innings: { matchId, cycle, innings } },
      });
    },

    listByMatch(matchId) {
      return prisma.inningsSummary.findMany({
        where: { matchId },
        orderBy: [{ cycle: "asc" }, { innings: "asc" }],
      });
    },
  };
}
