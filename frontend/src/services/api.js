const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

function friendlyNetworkError(err) {
  const msg = String(err?.message || "");
  if (/failed to fetch|networkerror|load failed/i.test(msg)) {
    return new Error(
      "Unable to reach the server right now. Please check that the backend is running and try again."
    );
  }
  return err;
}

function isRawJsErrorMessage(msg = "") {
  return /is not a function|cannot read propert|is not defined|unexpected token|undefined is not/i.test(
    String(msg)
  );
}

export async function fetchJson(endpoint, options = {}) {
  const { token, headers, ...rest } = options;
  const url = `${API_BASE}${endpoint}`;

  let response;
  try {
    response = await fetch(url, {
      headers: {
        Accept: "application/json",
        ...(rest.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      ...rest,
    });
  } catch (err) {
    if (err.name === "AbortError") throw err;
    throw friendlyNetworkError(err);
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const rawMessage = data?.error?.message;
    let safeMessage;
    if (!rawMessage || isRawJsErrorMessage(rawMessage)) {
      safeMessage =
        response.status >= 500
          ? "Something went wrong. Please try again."
          : `Request failed (HTTP ${response.status}).`;
    } else if (/cors origin/i.test(rawMessage)) {
      safeMessage =
        "Unable to connect from this app address. Please check server CORS configuration.";
    } else {
      safeMessage = rawMessage;
    }
    const error = new Error(safeMessage);
    error.status = response.status;
    error.code = typeof data?.error?.code === "string" ? data.error.code : "REQUEST_FAILED";
    throw error;
  }

  return data;
}

export function getHealthStatus(signal) {
  return fetchJson("/api/health", { signal });
}

export function signupUser(payload) {
  return fetchJson("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function loginUser(payload) {
  return fetchJson("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchCurrentUser(token, signal) {
  return fetchJson("/api/auth/me", { token, signal });
}

export function fetchOpenPrediction(matchId, signal) {
  return fetchJson(`/api/matches/${encodeURIComponent(matchId)}/predictions/open`, {
    signal,
  });
}

export function submitPrediction(matchId, payload, token) {
  return fetchJson(`/api/matches/${encodeURIComponent(matchId)}/predictions`, {
    method: "POST",
    token,
    body: JSON.stringify(payload),
  });
}

export function fetchMyPredictions(matchId, token, signal) {
  return fetchJson(`/api/matches/${encodeURIComponent(matchId)}/predictions/me`, {
    token,
    signal,
  });
}

export function fetchLeaderboard(matchId, signal) {
  return fetchJson(`/api/matches/${encodeURIComponent(matchId)}/leaderboard`, {
    signal,
  });
}

export function fetchMatches(signal) {
  return fetchJson("/api/matches", { signal });
}

export function fetchMatchDetail(matchId, signal) {
  return fetchJson(`/api/matches/${encodeURIComponent(matchId)}`, { signal });
}

export function fetchMatchBalls(matchId, since = 0, signal) {
  return fetchJson(
    `/api/matches/${encodeURIComponent(matchId)}/balls?since=${encodeURIComponent(since)}`,
    { signal }
  );
}

export function fetchMatchSummaries(matchId, signal) {
  return fetchJson(`/api/matches/${encodeURIComponent(matchId)}/summaries`, {
    signal,
  });
}

export function fetchChatHistory(matchId, signal) {
  return fetchJson(`/api/matches/${encodeURIComponent(matchId)}/chat`, {
    signal,
  });
}

export function postChatMessage(matchId, payload, token) {
  return fetchJson(`/api/matches/${encodeURIComponent(matchId)}/chat`, {
    method: "POST",
    token,
    body: JSON.stringify(payload),
  });
}

export function askMatchQuestion(matchId, question, lang = "en") {
  return fetchJson(`/api/matches/${encodeURIComponent(matchId)}/ask`, {
    method: "POST",
    body: JSON.stringify({ question, lang }),
  });
}

export function fetchRealCricketMatches(signal) {
  return fetchJson("/api/cricket/matches", { signal });
}

export function fetchRealCricketMatch(matchId, signal, { refresh = false } = {}) {
  const qs = refresh ? "?refresh=1" : "";
  return fetchJson(`/api/cricket/matches/${encodeURIComponent(matchId)}${qs}`, {
    signal,
  });
}

export function fetchRealCricketInsights(signal, lang = "en") {
  return fetchJson(`/api/cricket/insights?lang=${encodeURIComponent(lang)}`, { signal });
}

export function fetchRealCricketPrediction(matchId, signal, lang = "en") {
  return fetchJson(
    `/api/cricket/matches/${encodeURIComponent(matchId)}/prediction?lang=${encodeURIComponent(lang)}`,
    { signal }
  );
}

export function fetchRealCricketAnalysis(matchId, signal, lang = "en") {
  return fetchJson(
    `/api/cricket/matches/${encodeURIComponent(matchId)}/analysis?lang=${encodeURIComponent(lang)}`,
    { signal }
  );
}

export function fetchRealCricketSquad(matchId, signal) {
  return fetchJson(`/api/cricket/matches/${encodeURIComponent(matchId)}/squad`, {
    signal,
  });
}

export function askRealMatchQuestion(matchId, question, lang = "en") {
  return fetchJson(`/api/cricket/matches/${encodeURIComponent(matchId)}/ask`, {
    method: "POST",
    body: JSON.stringify({ question, lang }),
  });
}

export function fetchCricketNews(signal) {
  return fetchJson("/api/news", { signal });
}

export function fetchPushPublicKey(signal) {
  return fetchJson("/api/push/public-key", { signal });
}

export function subscribePush(payload) {
  return fetchJson("/api/push/subscribe", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function unsubscribePush(endpoint) {
  return fetchJson("/api/push/unsubscribe", {
    method: "POST",
    body: JSON.stringify({ endpoint }),
  });
}
