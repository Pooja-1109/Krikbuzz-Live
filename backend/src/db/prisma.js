import { PrismaClient } from "@prisma/client";

const GLOBAL_KEY = "__krikbuzzPrismaClient";

export function getPrismaClient() {
  if (!globalThis[GLOBAL_KEY]) {
    globalThis[GLOBAL_KEY] = new PrismaClient();
  }
  return globalThis[GLOBAL_KEY];
}

export async function disconnectPrisma() {
  const client = globalThis[GLOBAL_KEY];
  if (client) {
    await client.$disconnect();
    globalThis[GLOBAL_KEY] = undefined;
  }
}
