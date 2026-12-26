export function registerServiceWorker({ onUpdateReady } = {}) {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return () => {};
  }

  // Register in production builds (Vercel & `vite preview`).
  // Avoid caching fast-changing HMR modules during `vite dev`.
  if (!import.meta.env.PROD) {
    return () => {};
  }

  let active = true;

  const onLoad = () => {
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((registration) => {
        if (!active) return;

        if (registration.waiting && navigator.serviceWorker.controller) {
          onUpdateReady?.(registration);
        }

        registration.addEventListener("updatefound", () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener("statechange", () => {
            if (
              installing.state === "installed" &&
              navigator.serviceWorker.controller &&
              active
            ) {
              onUpdateReady?.(registration);
            }
          });
        });
      })
      .catch(() => {
        // Non-fatal: app continues working normally online without SW
      });
  };

  if (document.readyState === "complete") {
    onLoad();
  } else {
    window.addEventListener("load", onLoad, { once: true });
  }

  return () => {
    active = false;
    window.removeEventListener("load", onLoad);
  };
}
