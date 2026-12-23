function sanitizeProviderError(message, apiKey) {
  let safe = String(message || "LLM request failed");
  if (apiKey && typeof apiKey === "string") {
    safe = safe.split(apiKey).join("[REDACTED]");
  }
  return safe;
}

export function createOpenAiCompatibleProvider({
  name,
  endpoint,
  apiKey,
  model,
  extraHeaders = {},
  fetchImpl = fetch,
}) {
  return {
    name,
    async complete({ system = "", user = "", json = false, timeoutMs = 4000 }) {
      if (!apiKey) {
        const err = new Error(`${name} API key is not configured`);
        err.code = "LLM_NOT_CONFIGURED";
        throw err;
      }

      const messages = [];
      if (system) messages.push({ role: "system", content: String(system) });
      messages.push({ role: "user", content: String(user) });

      const body = {
        model,
        messages,
        temperature: 0.2,
        ...(json ? { response_format: { type: "json_object" } } : {}),
      };

      try {
        const response = await fetchImpl(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
            ...extraHeaders,
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(timeoutMs),
        });

        if (!response.ok) {
          throw new Error(`${name} API returned HTTP ${response.status}`);
        }

        const data = await response.json();
        const text = data?.choices?.[0]?.message?.content?.trim?.() || "";

        if (!text) {
          throw new Error(`${name} API returned an empty response`);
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
