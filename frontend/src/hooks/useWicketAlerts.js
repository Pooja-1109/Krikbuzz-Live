import { useCallback, useEffect, useState } from "react";
import {
  fetchPushPublicKey,
  subscribePush,
  unsubscribePush,
} from "../services/api.js";
import { detectIos, detectStandalone } from "./usePwaInstall.js";

export function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function keysMatch(existingSub, expectedKeyBytes) {
  const rawKey = existingSub?.options?.applicationServerKey;
  if (!rawKey) return true; // Browser omitted key metadata — reuse cautiously
  const existingBytes = new Uint8Array(rawKey);
  if (existingBytes.length !== expectedKeyBytes.length) return false;
  for (let i = 0; i < existingBytes.length; i += 1) {
    if (existingBytes[i] !== expectedKeyBytes[i]) return false;
  }
  return true;
}

function friendlyPushError(err) {
  if (err?.code === "PUSH_NOT_CONFIGURED" || err?.status === 503) {
    return "Wicket alerts are temporarily unavailable while push notifications are being set up on the server.";
  }
  if (err?.status === 404) {
    return "Wicket alerts are not available on this server yet. Please try again after deployment.";
  }
  if (/permission|denied/i.test(String(err?.message || ""))) {
    return "Notifications are blocked in your browser settings.";
  }
  return "Could not update wicket alerts right now. Please try again.";
}

export function useWicketAlerts({ matchId = "all" } = {}) {
  const supported = isPushSupported();
  // On iPhone/iPad, Web Push only works when opened from the Home Screen (standalone mode)
  const isIosBrowserTab = detectIos() && !detectStandalone();
  const [status, setStatus] = useState(() => {
    if (isIosBrowserTab) return "ios-install-required";
    if (!supported) return "unsupported";
    if (Notification.permission === "denied") return "denied";
    return "checking";
  });
  const [publicKey, setPublicKey] = useState(null);
  const [configured, setConfigured] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (isIosBrowserTab) {
      setStatus("ios-install-required");
      return undefined;
    }
    if (!supported) {
      setStatus("unsupported");
      return undefined;
    }

    const controller = new AbortController();
    let active = true;

    async function hydrate() {
      try {
        const keyRes = await fetchPushPublicKey(controller.signal);
        if (!active) return;

        if (!keyRes?.configured || !keyRes?.publicKey) {
          setConfigured(false);
          setPublicKey(null);
          setStatus("not-configured");
          return;
        }

        setConfigured(true);
        setPublicKey(keyRes.publicKey);

        if (Notification.permission === "denied") {
          setStatus("denied");
          return;
        }

        const registration = await navigator.serviceWorker.getRegistration();
        const existingSub = await registration?.pushManager?.getSubscription();
        if (!active) return;

        setStatus(existingSub ? "enabled" : "disabled");
      } catch (err) {
        if (err.name === "AbortError" || !active) return;
        setStatus(Notification.permission === "denied" ? "denied" : "disabled");
        setError(friendlyPushError(err));
      }
    }

    hydrate();
    return () => {
      active = false;
      controller.abort();
    };
  }, [supported, isIosBrowserTab]);

  const enable = useCallback(async () => {
    if (isIosBrowserTab) {
      setStatus("ios-install-required");
      return false;
    }
    if (!supported) {
      setStatus("unsupported");
      return false;
    }
    if (!configured || !publicKey) {
      setStatus("not-configured");
      setNotice("");
      setError("Wicket alerts are temporarily unavailable while push notifications are being set up on the server.");
      return false;
    }

    setBusy(true);
    setError("");
    setNotice("");
    try {
      // Request permission strictly after user click
      const permission = await Notification.requestPermission();
      if (permission === "denied") {
        setStatus("denied");
        setError("Notifications are blocked in your browser settings.");
        return false;
      }
      if (permission !== "granted") {
        setStatus("disabled");
        setNotice("Permission was dismissed. Tap Enable Wicket Alerts whenever you're ready.");
        return false;
      }

      let registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        registration = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
        });
      }
      const readyReg = await navigator.serviceWorker.ready;
      const keyBytes = urlBase64ToUint8Array(publicKey);
      let subscription = await readyReg.pushManager.getSubscription();

      // Rotate stale subscription if server VAPID public key changed
      if (subscription && !keysMatch(subscription, keyBytes)) {
        await unsubscribePush(subscription.endpoint).catch(() => {});
        await subscription.unsubscribe().catch(() => {});
        subscription = null;
      }

      if (!subscription) {
        subscription = await readyReg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBytes,
        });
      }

      const json = subscription.toJSON();
      const saveRes = await subscribePush({
        matchId,
        endpoint: json.endpoint,
        keys: {
          p256dh: json.keys?.p256dh,
          auth: json.keys?.auth,
        },
      });

      if (!saveRes?.subscribed) {
        throw new Error("Subscription could not be saved.");
      }

      setStatus("enabled");
      setNotice("Wicket alerts enabled! You'll be notified when a real wicket falls.");
      return true;
    } catch (err) {
      setError(friendlyPushError(err));
      setStatus(Notification.permission === "denied" ? "denied" : "disabled");
      return false;
    } finally {
      setBusy(false);
    }
  }, [supported, isIosBrowserTab, configured, publicKey, matchId]);

  const disable = useCallback(async () => {
    if (!supported) return false;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager?.getSubscription();
      if (subscription) {
        await unsubscribePush(subscription.endpoint).catch(() => {});
        await subscription.unsubscribe().catch(() => {});
      }
      setStatus("disabled");
      setNotice("Wicket alerts turned off for this device.");
      return true;
    } catch (err) {
      setError(friendlyPushError(err));
      return false;
    } finally {
      setBusy(false);
    }
  }, [supported]);

  return {
    supported,
    configured,
    status,
    busy,
    error,
    notice,
    enable,
    disable,
  };
}
