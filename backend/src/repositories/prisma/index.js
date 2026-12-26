import { createPrismaChatRepo } from "./chatRepo.js";
import { createPrismaDeliveryRepo } from "./deliveryRepo.js";
import { createPrismaMatchRepo } from "./matchRepo.js";
import { createPrismaPredictionRepo } from "./predictionRepo.js";
import { createPrismaPushSubscriptionRepo } from "./pushSubscriptionRepo.js";
import { createPrismaSummaryRepo } from "./summaryRepo.js";
import { createPrismaUserRepo } from "./userRepo.js";

export function createPrismaRepos(prisma) {
  return {
    users: createPrismaUserRepo(prisma),
    matches: createPrismaMatchRepo(prisma),
    deliveries: createPrismaDeliveryRepo(prisma),
    predictions: createPrismaPredictionRepo(prisma),
    chat: createPrismaChatRepo(prisma),
    summaries: createPrismaSummaryRepo(prisma),
    pushSubscriptions: createPrismaPushSubscriptionRepo(prisma),
  };
}
