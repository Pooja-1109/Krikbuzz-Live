import { useCallback, useEffect, useState } from "react";

function detectStandalone() {
  if (typeof window === "undefined") return false;
  const displayModeStandalone =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  const iosStandalone = window.navigator?.standalone === true;
  return Boolean(displayModeStandalone || iosStandalone);
}

function detectIos() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /iphone|ipad|ipod/i.test(ua);
}

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(detectStandalone);
  const [isIos] = useState(detectIos);
  const [installOutcome, setInstallOutcome] = useState(null);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    function handleBeforeInstall(event) {
      // Prevent browser mini-infobar so our UI Install App button controls timing
      event.preventDefault();
      setDeferredPrompt(event);
    }

    function handleAppInstalled() {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setInstallOutcome("accepted");
    }

    const media =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(display-mode: standalone)")
        : null;

    function handleDisplayModeChange(e) {
      if (e.matches) {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);
    media?.addEventListener?.("change", handleDisplayModeChange);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
      media?.removeEventListener?.("change", handleDisplayModeChange);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (isInstalled) return "installed";
    if (!deferredPrompt) return isIos ? "ios-guide" : "manual-guide";

    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      const outcome = choice?.outcome || "dismissed";
      setInstallOutcome(outcome);
      if (outcome === "accepted") {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return outcome;
    } catch {
      return "manual-guide";
    }
  }, [deferredPrompt, isInstalled, isIos]);

  return {
    canPromptInstall: Boolean(deferredPrompt) && !isInstalled,
    isInstalled,
    isIos,
    installOutcome,
    promptInstall,
  };
}
