const BASE_BACKOFF_MS = 500;
const MAX_BACKOFF_MS = 15_000;

export function buildWsUrl(matchId, since = null) {
  const configured = (import.meta.env.VITE_WS_URL || "").replace(/\/$/, "");
  let origin;

  if (configured) {
    origin = configured;
  } else if (typeof window !== "undefined") {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    origin = `${protocol}//${window.location.host}`;
  } else {
    origin = "ws://localhost:5173";
  }

  const params = new URLSearchParams({ matchId });
  if (Number.isInteger(since) && since >= 0) {
    params.set("since", String(since));
  }
  return `${origin}/ws?${params.toString()}`;
}

export function createLiveSocket({
  matchId,
  getSince = () => null,
  onEvent = () => {},
  onStatusChange = () => {},
  WebSocketImpl = typeof WebSocket !== "undefined" ? WebSocket : null,
  randomFn = Math.random,
}) {
  let ws = null;
  let closedByUser = false;
  let reconnectTimer = null;
  let attempt = 0;
  let status = "disconnected";
  let hasConnectedOnce = false;

  function setStatus(next) {
    if (status === next) return;
    status = next;
    onStatusChange(next);
  }

  function clearReconnectTimer() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  }

  function scheduleReconnect() {
    if (closedByUser) return;
    clearReconnectTimer();
    const expDelay = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** attempt);
    const delay = Math.floor(randomFn() * expDelay); // Full jitter
    attempt += 1;
    setStatus("reconnecting");
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      openSocket();
    }, delay);
  }

  function openSocket() {
    if (closedByUser || !WebSocketImpl) return;
    // Prevent duplicate concurrent sockets
    if (
      ws &&
      (ws.readyState === WebSocketImpl.CONNECTING ||
        ws.readyState === WebSocketImpl.OPEN)
    ) {
      return;
    }

    const since = hasConnectedOnce ? getSince() : getSince();
    const url = buildWsUrl(matchId, Number.isInteger(since) && since >= 0 ? since : null);
    setStatus(hasConnectedOnce ? "reconnecting" : "connecting");

    const socket = new WebSocketImpl(url);
    ws = socket;

    socket.onopen = () => {
      if (ws !== socket || closedByUser) return;
      attempt = 0;
      hasConnectedOnce = true;
      setStatus("connected");
    };

    socket.onmessage = (event) => {
      if (ws !== socket || closedByUser) return;
      try {
        const parsed = JSON.parse(event.data);
        if (parsed && typeof parsed === "object") {
          onEvent(parsed);
        }
      } catch {
        // Ignore malformed WebSocket messages safely
      }
    };

    socket.onerror = () => {
      // onclose handles reconnect scheduling
    };

    socket.onclose = () => {
      if (ws !== socket) return;
      ws = null;
      if (closedByUser) {
        setStatus("disconnected");
        return;
      }
      scheduleReconnect();
    };
  }

  return {
    connect() {
      closedByUser = false;
      openSocket();
    },

    close() {
      closedByUser = true;
      clearReconnectTimer();
      const current = ws;
      ws = null;
      if (current) {
        current.onopen = null;
        current.onmessage = null;
        current.onerror = null;
        current.onclose = null;
        try {
          current.close();
        } catch {
          // Ignore close error
        }
      }
      setStatus("disconnected");
    },

    getStatus() {
      return status;
    },

    reconnectNow() {
      if (closedByUser || !WebSocketImpl) return;
      clearReconnectTimer();
      const current = ws;
      if (current && current.readyState === WebSocketImpl.OPEN) {
        return;
      }
      if (current && current.readyState === WebSocketImpl.CONNECTING) {
        return;
      }
      attempt = 0;
      openSocket();
    },
  };
}
