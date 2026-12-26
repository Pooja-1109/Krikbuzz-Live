/* Krikbuzz Live Service Worker (vanilla JS, zero dependencies)
 *
 * Security & correctness policy:
 * - Caches ONLY the public app shell, static hashed assets, icons, and fonts.
 * - NEVER caches /api/* responses, WebSocket traffic, POST/PUT/PATCH/DELETE,
 *   or any request carrying an Authorization header (no tokens/passwords/user data).
 * - Public offline scorecards are persisted separately by offlineScorecard.js
 *   with strict field allowlists and exact last-updated timestamps.
 */

const SHELL_CACHE = "krikbuzz-shell-v3";
const ASSET_CACHE = "krikbuzz-assets-v3";
const VALID_CACHES = new Set([SHELL_CACHE, ASSET_CACHE]);

const PRECACHE_URLS = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/icons/favicon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

const STATIC_EXT_RE = /\.(?:js|mjs|css|webp|png|jpg|jpeg|svg|gif|ico|woff2?|ttf)$/i;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((url) =>
            cache.add(new Request(url, { cache: "reload" }))
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !VALID_CACHES.has(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

function shouldBypass(request, url) {
  if (request.method !== "GET") return true;
  if (url.protocol !== "http:" && url.protocol !== "https:") return true;
  if (request.headers.has("authorization") || request.headers.has("Authorization")) {
    return true;
  }
  // Never intercept API endpoints or WebSocket upgrades
  if (url.pathname.startsWith("/api/") || url.pathname === "/api") return true;
  if (url.pathname.startsWith("/ws")) return true;
  return false;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (shouldBypass(request, url)) return;

  const isSameOrigin = url.origin === self.location.origin;

  // Navigation requests (SPA routes like /demo, /live, /live/:id, /matches/:id)
  if (request.mode === "navigate" && isSameOrigin) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === "basic") {
            const copy = response.clone();
            caches
              .open(SHELL_CACHE)
              .then((cache) => cache.put("/index.html", copy))
              .catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const shell = await caches.open(SHELL_CACHE);
          return (
            (await shell.match("/index.html")) ||
            (await shell.match("/")) ||
            new Response(
              "<!doctype html><html lang=\"en\"><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Krikbuzz Live — Offline</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#101B35;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:24px}h1{color:#B7F34A;margin:0 0 8px}p{color:#C3CEE0;max-width:360px}</style></head><body><main><h1>You are offline</h1><p>Reconnect once to load Krikbuzz Live and save the latest match scorecard for offline viewing.</p></main></body></html>",
              { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
            )
          );
        })
    );
    return;
  }

  // Same-origin static assets (hashed JS/CSS, WebP stadium images, manifest, icons)
  if (
    isSameOrigin &&
    (url.pathname.startsWith("/assets/") ||
      url.pathname.startsWith("/icons/") ||
      url.pathname === "/manifest.webmanifest" ||
      STATIC_EXT_RE.test(url.pathname))
  ) {
    event.respondWith(
      caches.open(ASSET_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) {
          // Refresh manifest in background so icon/name updates roll out smoothly
          if (url.pathname === "/manifest.webmanifest") {
            fetch(request)
              .then((fresh) => {
                if (fresh && fresh.ok) cache.put(request, fresh.clone());
              })
              .catch(() => {});
          }
          return cached;
        }
        try {
          const response = await fetch(request);
          if (response && response.ok && response.type === "basic") {
            cache.put(request, response.clone()).catch(() => {});
          }
          return response;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // Google Fonts stylesheets & font files for crisp offline typography
  if (
    url.hostname === "fonts.googleapis.com" ||
    url.hostname === "fonts.gstatic.com"
  ) {
    event.respondWith(
      caches.open(ASSET_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && (response.ok || response.type === "opaque")) {
              cache.put(request, response.clone()).catch(() => {});
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkPromise;
      })
    );
  }
});

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload = null;
  try {
    payload = event.data.json();
  } catch {
    return;
  }

  if (!payload || typeof payload !== "object" || !payload.title) return;

  const options = {
    body: typeof payload.body === "string" ? payload.body : "A wicket has fallen.",
    icon: payload.icon || "/icons/icon-192.png",
    badge: payload.badge || "/icons/icon-192.png",
    tag: typeof payload.tag === "string" ? payload.tag : undefined,
    renotify: false,
    vibrate: [150, 80, 150],
    data: payload.data && typeof payload.data === "object" ? payload.data : { url: "/demo" },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const rawUrl = event.notification?.data?.url || "/demo";
  let targetUrl;
  try {
    const resolved = new URL(rawUrl, self.location.origin);
    targetUrl =
      resolved.origin === self.location.origin
        ? resolved.href
        : new URL("/demo", self.location.origin).href;
  } catch {
    targetUrl = new URL("/demo", self.location.origin).href;
  }

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (client.url.startsWith(self.location.origin) && "focus" in client) {
            if ("navigate" in client && client.url !== targetUrl) {
              return client
                .navigate(targetUrl)
                .then((navClient) => (navClient || client).focus())
                .catch(() => self.clients.openWindow(targetUrl));
            }
            return client.focus();
          }
        }
        return self.clients.openWindow(targetUrl);
      })
  );
});
