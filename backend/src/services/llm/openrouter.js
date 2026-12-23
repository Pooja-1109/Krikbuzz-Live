import { createOpenAiCompatibleProvider } from "./openaiCompatible.js";

export function createOpenRouterProvider({
  apiKey,
  model = "google/gemini-2.0-flash-001",
  fetchImpl = fetch,
}) {
  return createOpenAiCompatibleProvider({
    name: "openrouter",
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    apiKey,
    model,
    fetchImpl,
  });
}
