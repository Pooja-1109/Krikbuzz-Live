const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export async function fetchJson(endpoint, options = {}) {
  const { token, headers, ...rest } = options;
  const url = `${API_BASE}${endpoint}`;

  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      ...(rest.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    ...rest,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(
      data?.error?.message || `Request failed with status ${response.status}`
    );
    error.status = response.status;
    error.code = data?.error?.code || "REQUEST_FAILED";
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

export function askMatchQuestion(matchId, question) {
  return fetchJson(`/api/matches/${encodeURIComponent(matchId)}/ask`, {
    method: "POST",
    body: JSON.stringify({ question }),
  });
}

export function fetchRealCricketMatches(signal) {
  return fetchJson("/api/cricket/matches", { signal });
}

export function fetchRealCricketMatch(matchId, signal) {
  return fetchJson(`/api/cricket/matches/${encodeURIComponent(matchId)}`, {
    signal,
  });
}
