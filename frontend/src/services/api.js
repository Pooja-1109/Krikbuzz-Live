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
