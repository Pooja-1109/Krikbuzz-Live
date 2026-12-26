import { createMemoryChatRepo } from "./chatRepo.js";
import { createMemoryDeliveryRepo } from "./deliveryRepo.js";
import { createMemoryMatchRepo } from "./matchRepo.js";
import { createMemoryPredictionRepo } from "./predictionRepo.js";
import { createMemoryPushSubscriptionRepo } from "./pushSubscriptionRepo.js";
import { createMemorySummaryRepo } from "./summaryRepo.js";
import { createMemoryUserRepo } from "./userRepo.js";

export function createMemoryRepos() {
  const matches = createMemoryMatchRepo();
  const users = createMemoryUserRepo();
  const deliveries = createMemoryDeliveryRepo(matches);
  const predictions = createMemoryPredictionRepo();
  const chat = createMemoryChatRepo();
  const summaries = createMemorySummaryRepo();
  const pushSubscriptions = createMemoryPushSubscriptionRepo();

  return {
    users,
    matches,
    deliveries,
    predictions,
    chat,
    summaries,
    pushSubscriptions,
  };
}
