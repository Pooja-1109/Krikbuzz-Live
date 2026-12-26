function sanitize(message, apiKey) {
  let text = String(message || "Cricket API request failed");
  if (apiKey && typeof apiKey === "string" && apiKey.length >= 4) {
    text = text.split(apiKey).join("[REDACTED]");
  }
  return text.replace(/apikey=[^&\s]+/gi, "apikey=[REDACTED]");
}

function isQuotaError(reason = "") {
  return /limit|quota|blocked|exceeded|hits/i.test(String(reason));
}

function parseRetryAfterMs(reason = "") {
  const minMatch = String(reason).match(/blocked\s+for\s+(\d+)\s*min/i);
  if (minMatch) return Number(minMatch[1]) * 60_000;
  const hrMatch = String(reason).match(/blocked\s+for\s+(\d+)\s*h(?:our|r)/i);
  if (hrMatch) return Number(hrMatch[1]) * 3_600_000;
  return null;
}

function isAuthError(reason = "") {
  return /invalid\s*api\s*key|unauthoriz|forbidden|key\s*not\s*found/i.test(
    String(reason)
  );
}

export function createCricketDataClient({
  apiKey,
  baseUrl = "https://api.cricapi.com/v1",
  timeoutMs = 8000,
  retries = 1,
  retryDelayMs = 300,
  fetchImpl = fetch,
} = {}) {
  const normalizedBase = String(baseUrl || "https://api.cricapi.com/v1").replace(
    /\/+$/,
    ""
  );

  async function request(endpoint, params = {}) {
    if (!apiKey) {
      const err = new Error("CRICKET_API_KEY is not configured");
      err.code = "CRICKET_API_NOT_CONFIGURED";
      err.status = 503;
      throw err;
    }

    const search = new URLSearchParams({ apikey: apiKey });
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== "") {
        search.set(k, String(v));
      }
    }
    const url = `${normalizedBase}/${endpoint.replace(/^\/+/, "")}?${search.toString()}`;

    let lastErr = null;
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        const res = await fetchImpl(url, {
          method: "GET",
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(timeoutMs),
        });

        if (res.status === 429) {
          const retryAfterHeader = Number(res.headers?.get?.("retry-after"));
          const err = new Error("CricketData API rate limit reached");
          err.code = "CRICKET_API_QUOTA";
          err.status = 429;
          if (Number.isFinite(retryAfterHeader) && retryAfterHeader > 0) {
            err.retryAfterMs = retryAfterHeader * 1000;
          }
          console.warn(
            `[cricketdata] GET /${endpoint} HTTP 429 rate limited`
          );
          throw err;
        }
        if (res.status === 401 || res.status === 403) {
          const err = new Error("CricketData API key rejected");
          err.code = "CRICKET_API_AUTH";
          err.status = res.status;
          console.warn(
            `[cricketdata] GET /${endpoint} HTTP ${res.status} auth rejected`
          );
          throw err;
        }
        if (!res.ok) {
          const err = new Error(`CricketData API returned HTTP ${res.status}`);
          err.code = res.status >= 500 ? "CRICKET_API_UPSTREAM" : "CRICKET_API_ERROR";
          err.status = res.status;
          console.warn(
            `[cricketdata] GET /${endpoint} HTTP ${res.status} upstream error`
          );
          if (res.status >= 500 && attempt < retries) {
            lastErr = err;
            await new Promise((r) => setTimeout(r, retryDelayMs * (attempt + 1)));
            continue;
          }
          throw err;
        }

        let json;
        try {
          json = await res.json();
        } catch {
          const err = new Error("CricketData API returned invalid JSON");
          err.code = "CRICKET_API_INVALID_JSON";
          err.status = 502;
          console.warn(
            `[cricketdata] GET /${endpoint} HTTP ${res.status} invalid JSON`
          );
          throw err;
        }

        const hitsToday = json?.info?.hitsToday ?? null;
        const hitsLimit = json?.info?.hitsLimit ?? null;

        // CricAPI reports quota / key / error states inside HTTP 200 JSON bodies
        if (json?.status !== "success") {
          const reason = sanitize(json?.reason || "Unknown provider failure", apiKey);
          const err = new Error(`CricketData API error: ${reason}`);
          err.info = json?.info ?? null;
          if (isQuotaError(reason)) {
            err.code = "CRICKET_API_QUOTA";
            err.status = 429;
            err.providerReason = reason;
            const parsedMs = parseRetryAfterMs(reason);
            if (parsedMs) err.retryAfterMs = parsedMs;
          } else if (isAuthError(reason)) {
            err.code = "CRICKET_API_AUTH";
            err.status = 502;
          } else {
            err.code = "CRICKET_API_ERROR";
            err.status = 502;
          }
          console.warn(
            `[cricketdata] GET /${endpoint} HTTP ${res.status} apiStatus=${json?.status ?? "unknown"} hits=${hitsToday ?? "?"}/${hitsLimit ?? "?"} reason=${reason}`
          );
          throw err;
        }

        return {
          data: Array.isArray(json.data) ? json.data : json.data ?? null,
          info: json.info ?? null,
        };
      } catch (err) {
        const isStringCode = typeof err?.code === "string";
        if (isStringCode && err.code.startsWith("CRICKET_API_")) {
          if (err.code === "CRICKET_API_UPSTREAM" && attempt < retries) {
            lastErr = err;
            await new Promise((r) => setTimeout(r, retryDelayMs * (attempt + 1)));
            continue;
          }
          throw err;
        }

        const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
        const wrapped = new Error(sanitize(err?.message, apiKey));
        wrapped.code = isTimeout ? "CRICKET_API_TIMEOUT" : "CRICKET_API_NETWORK";
        wrapped.status = isTimeout ? 504 : 502;
        lastErr = wrapped;

        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, retryDelayMs * (attempt + 1)));
          continue;
        }
      }
    }

    throw lastErr || new Error("CricketData API request failed");
  }

  return {
    getCurrentMatches(offset = 0) {
      return request("currentMatches", { offset });
    },
    getMatches(offset = 0) {
      return request("matches", { offset });
    },
    getMatchInfo(id) {
      return request("match_info", { id });
    },
    getMatchScorecard(id) {
      return request("match_scorecard", { id });
    },
    getMatchSquad(id) {
      return request("match_squad", { id });
    },
  };
}
