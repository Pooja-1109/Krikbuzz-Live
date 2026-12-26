import { useCallback, useEffect, useState } from "react";
import {
  fetchPushPublicKey,
  subscribePush,
  unsubscribePush,
} from "../services/api.js";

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

export function useWicketAlerts({ matchId = "all" } = {}) {
  const supported = isPushSupported();
  const [status, setStatus] = useState(() => {
    if (!supported) return "unsupported";
    if (Notification.permission === "denied") return "denied";
    return "checking";
  });
  const [publicKey, setPublicKey] = useState(null);
  const [configured, setConfigured] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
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

        const registration = await navigator.serviceWorker.getRegistration("/");
        const existingSub = await registration?.pushManager?.getSubscription();
        if (!active) return;

        setStatus(existingSub ? "enabled" : "disabled");
      } catch (err) {
        if (err.name === "AbortError" || !active) return;
        setStatus(Notification.permission === "denied" ? "denied" : "disabled");
        setError(
          err.status === 404
            ? "Push notification endpoint not found on the backend. Restart or redeploy the backend server."
            : "Unable to check notification status right now."
        );
      }
    }

    hydrate();
    return () => {
      active = false;
      controller.abort();
    };
  }, [supported]);

  const enable = useCallback(async () => {
    if (!supported) {
      setStatus("unsupported");
      return false;
    }
    if (!configured || !publicKey) {
      setStatus("not-configured");
      setError("Wicket push alerts are not configured on this server yet.");
      return false;
    }

    setBusy(true);
    setError("");
    try {
      // Request permission strictly inside user click handler
      const permission = await Notification.requestPermission();
      if (permission === "denied") {
        setStatus("denied");
        setError("Notifications are blocked in your browser settings.");
        return false;
      }
      if (permission !== "granted") {
        setStatus("disabled");
        return false;
      }

      let registration = await navigator.serviceWorker.getRegistration("/");
      if (!registration) {
        registration = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
        });
      }
      const readyReg = await navigator.serviceWorker.ready;
      let subscription = await readyReg.pushManager.getSubscription();
      if (!subscription) {
        subscription = await readyReg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }

      const json = subscription.toJSON();
      await subscribePush({
        matchId,
        endpoint: json.endpoint,
        keys: {
          p256dh: json.keys?.p256dh,
          auth: json.keys?.auth,
        },
      });

      setStatus("enabled");
      return true;
    } catch (err) {
      setError(err.message || "Could not enable wicket push alerts.");
      setStatus(Notification.permission === "denied" ? "denied" : "disabled");
      return false;
    } finally {
      setBusy(false);
    }
  }, [supported, configured, publicKey, matchId]);

  const disable = useCallback(async () => {
    if (!supported) return false;
    setBusy(true);
    setError("");
    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager?.getSubscription();
      if (subscription) {
        await unsubscribePush(subscription.endpoint).catch(() => {});
        await subscription.unsubscribe().catch(() => {});
      }
      setStatus("disabled");
      return true;
    } catch (err) {
      setError(err.message || "Could not turn off wicket alerts.");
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
    enable,
    disable,
  };
}
