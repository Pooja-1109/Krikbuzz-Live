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
          const httpErr = new Error(`Gemini API returned HTTP ${response.status}`);
          httpErr.httpStatus = response.status;
          throw httpErr;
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

        return { text, model, provider: "gemini" };
      } catch (err) {
        const wrapped = new Error(sanitizeProviderError(err?.message, apiKey));
        wrapped.httpStatus = err?.httpStatus ?? null;
        wrapped.code =
          err?.name === "TimeoutError"
            ? "LLM_TIMEOUT"
            : err?.httpStatus === 429
              ? "LLM_QUOTA_EXCEEDED"
              : err?.httpStatus === 503
                ? "LLM_UNAVAILABLE"
                : err?.httpStatus === 401 || err?.httpStatus === 403
                  ? "LLM_AUTH_ERROR"
                  : "LLM_ERROR";
        throw wrapped;
      }
    },
  };
}
