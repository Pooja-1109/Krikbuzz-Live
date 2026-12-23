export function createPrismaChatRepo(prisma) {
  return {
    create({ matchId, userId, text }) {
      return prisma.chatMessage.create({
        data: { matchId, userId, text },
      });
    },

    async listRecent(matchId, limit = 50) {
      const latest = await prisma.chatMessage.findMany({
        where: { matchId },
        orderBy: { createdAt: "desc" },
        take: limit,
      });
      return latest.reverse();
    },
  };
}
