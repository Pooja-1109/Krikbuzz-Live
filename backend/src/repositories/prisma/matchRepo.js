import { AppError } from "../../utils/appError.js";

export function createPrismaMatchRepo(prisma) {
  return {
    async create(data) {
      try {
        return await prisma.match.create({
          data: {
            id: data.id,
            teamA: data.teamA,
            teamB: data.teamB,
            oversLimit: data.oversLimit,
            cycle: data.cycle ?? 1,
            status: data.status ?? "live",
            lastSeq: data.lastSeq ?? 0,
          },
        });
      } catch (err) {
        if (err?.code === "P2002") {
          throw new AppError(409, "UNIQUE_VIOLATION", `Match ${data.id} already exists`);
        }
        throw err;
      }
    },

    upsert(data) {
      return prisma.match.upsert({
        where: { id: data.id },
        update: {},
        create: {
          id: data.id,
          teamA: data.teamA,
          teamB: data.teamB,
          oversLimit: data.oversLimit,
          cycle: data.cycle ?? 1,
          status: data.status ?? "live",
          lastSeq: data.lastSeq ?? 0,
        },
      });
    },

    findById(id) {
      return prisma.match.findUnique({ where: { id } });
    },

    list() {
      return prisma.match.findMany({ orderBy: { id: "asc" } });
    },

    update(id, patch) {
      return prisma.match.update({ where: { id }, data: patch });
    },
  };
}
