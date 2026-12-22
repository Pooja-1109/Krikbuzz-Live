const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export async function fetchJson(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      ...options.headers,
    },
    ...options,
  });

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  return response.json();
}

export function getHealthStatus(signal) {
  return fetchJson("/api/health", { signal });
}
