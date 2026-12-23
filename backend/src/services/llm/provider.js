import { createGeminiProvider } from "./gemini.js";
import { createGroqProvider } from "./groq.js";
import { createNoneProvider } from "./none.js";
import { createOpenRouterProvider } from "./openrouter.js";

export function createLlmProvider({
  provider = "none",
  apiKey = undefined,
  model = undefined,
  fetchImpl = fetch,
} = {}) {
  const normalized = String(provider || "none").trim().toLowerCase();

  if (normalized === "gemini") {
    return createGeminiProvider({
      apiKey,
      model: model || undefined,
      fetchImpl,
    });
  }
  if (normalized === "groq") {
    return createGroqProvider({
      apiKey,
      model: model || undefined,
      fetchImpl,
    });
  }
  if (normalized === "openrouter") {
    return createOpenRouterProvider({
      apiKey,
      model: model || undefined,
      fetchImpl,
    });
  }

  return createNoneProvider();
}

export function createStubLlm(handler) {
  return {
    name: "stub",
    async complete(input) {
      return handler(input);
    },
  };
}
