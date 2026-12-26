import { useEffect, useRef, useState } from "react";

function readOnlineState() {
  if (typeof navigator === "undefined" || typeof navigator.onLine !== "boolean") {
    return true;
  }
  return navigator.onLine;
}

export function useNetworkStatus() {
  const [isOnline, setIsOnline] = useState(readOnlineState);
  const [justReconnected, setJustReconnected] = useState(false);
  const reconnectTimerRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    function handleOnline() {
      setIsOnline(true);
      setJustReconnected(true);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = setTimeout(() => {
        setJustReconnected(false);
        reconnectTimerRef.current = null;
      }, 4500);
    }

    function handleOffline() {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      setJustReconnected(false);
      setIsOnline(false);
    }

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
    };
  }, []);

  return {
    isOnline,
    isOffline: !isOnline,
    justReconnected,
  };
}
