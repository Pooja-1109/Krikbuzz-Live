function sanitizeProviderError(message, apiKey) {
  let safe = String(message || "LLM request failed");
  if (apiKey && typeof apiKey === "string") {
    safe = safe.split(apiKey).join("[REDACTED]");
  }
  return safe;
}

export function createGeminiProvider({
  apiKey,
  model = "gemini-flash-lite-latest",
  fetchImpl = fetch,
}) {
  return {
    name: "gemini",
    async complete({ system = "", user = "", json = false, timeoutMs = 4000 }) {
      if (!apiKey) {
        const err = new Error("Gemini API key is not configured");
        err.code = "LLM_NOT_CONFIGURED";
        throw err;
      }

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const body = {
        contents: [{ role: "user", parts: [{ text: String(user) }] }],
        generationConfig: {
          temperature: 0.2,
          ...(json ? { responseMimeType: "application/json" } : {}),
        },
        ...(system
          ? { systemInstruction: { parts: [{ text: String(system) }] } }
          : {}),
      };

      try {
        const response = await fetchImpl(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(timeoutMs),
        });

        if (!response.ok) {
          throw new Error(`Gemini API returned HTTP ${response.status}`);
        }

        const data = await response.json();
        const text =
          data?.candidates?.[0]?.content?.parts
            ?.map((p) => p?.text || "")
            .join("")
            .trim() || "";

        if (!text) {
          throw new Error("Gemini API returned an empty response");
        }

        if (json) {
          JSON.parse(text);
        }

        return { text };
      } catch (err) {
        const wrapped = new Error(sanitizeProviderError(err?.message, apiKey));
        wrapped.code = err?.name === "TimeoutError" ? "LLM_TIMEOUT" : "LLM_ERROR";
        throw wrapped;
      }
    },
  };
}
