import { createOpenAiCompatibleProvider } from "./openaiCompatible.js";

export function createGroqProvider({
  apiKey,
  model = "llama-3.1-8b-instant",
  fetchImpl = fetch,
}) {
  return createOpenAiCompatibleProvider({
    name: "groq",
    endpoint: "https://api.groq.com/openai/v1/chat/completions",
    apiKey,
    model,
    fetchImpl,
  });
}
