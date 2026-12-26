export function createPrismaPushSubscriptionRepo(prisma) {
  return {
    async upsert({ matchId = "all", endpoint, keys }) {
      return prisma.pushSubscription.upsert({
        where: { endpoint: String(endpoint) },
        create: {
          matchId: String(matchId || "all"),
          endpoint: String(endpoint),
          keys,
        },
        update: {
          matchId: String(matchId || "all"),
          keys,
        },
      });
    },

    async deleteByEndpoint(endpoint) {
      try {
        await prisma.pushSubscription.delete({
          where: { endpoint: String(endpoint) },
        });
        return true;
      } catch (err) {
        if (err?.code === "P2025") return false;
        throw err;
      }
    },

    async listForMatch(matchId) {
      const target = String(matchId || "all");
      return prisma.pushSubscription.findMany({
        where: {
          OR: [{ matchId: "all" }, { matchId: target }],
        },
      });
    },

    async listAll() {
      return prisma.pushSubscription.findMany();
    },

    async count() {
      return prisma.pushSubscription.count();
    },
  };
}
