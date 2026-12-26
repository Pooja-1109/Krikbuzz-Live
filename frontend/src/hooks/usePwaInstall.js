import { useCallback, useEffect, useState } from "react";

export function detectStandalone() {
  if (typeof window === "undefined") return false;
  const displayModeStandalone =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  const iosStandalone = window.navigator?.standalone === true;
  return Boolean(displayModeStandalone || iosStandalone);
}

export function detectIos() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isTouchMac =
    navigator.platform === "MacIntel" && (navigator.maxTouchPoints ?? 0) > 1;
  return /iphone|ipad|ipod/i.test(ua) || isTouchMac;
}

export function detectAndroid() {
  if (typeof navigator === "undefined") return false;
  return /android/i.test(navigator.userAgent || "");
}

// Single shared store so `beforeinstallprompt` is NEVER missed by late-mounting
// buttons (such as the mobile navigation drawer) or duplicated across hooks.
let sharedDeferredPrompt = null;
let listenersBound = false;
const subscribers = new Set();

function notifySubscribers() {
  for (const fn of subscribers) {
    fn();
  }
}

function handleGlobalBeforeInstall(event) {
  // Never capture Android-style native prompts on iOS/iPadOS
  if (detectIos()) return;
  event.preventDefault();
  sharedDeferredPrompt = event;
  notifySubscribers();
}

function handleGlobalAppInstalled() {
  sharedDeferredPrompt = null;
  notifySubscribers();
}

export function initPwaInstallListener() {
  if (typeof window === "undefined" || listenersBound) return;
  listenersBound = true;
  window.addEventListener("beforeinstallprompt", handleGlobalBeforeInstall);
  window.addEventListener("appinstalled", handleGlobalAppInstalled);
}

export function __resetPwaInstallStoreForTests() {
  sharedDeferredPrompt = null;
  notifySubscribers();
}

// Bind immediately when imported on the client so early `beforeinstallprompt` events are captured
initPwaInstallListener();

export function usePwaInstall() {
  const [, forceUpdate] = useState(0);
  const [isInstalled, setIsInstalled] = useState(detectStandalone);
  const isIos = detectIos();
  const isAndroid = detectAndroid();
  const [installOutcome, setInstallOutcome] = useState(null);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    initPwaInstallListener();

    const trigger = () => forceUpdate((n) => n + 1);
    subscribers.add(trigger);

    function onAppInstalled() {
      setIsInstalled(true);
      setInstallOutcome("accepted");
    }

    const media =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(display-mode: standalone)")
        : null;

    function handleDisplayModeChange(e) {
      if (e.matches) {
        sharedDeferredPrompt = null;
        setIsInstalled(true);
        notifySubscribers();
      }
    }

    window.addEventListener("appinstalled", onAppInstalled);
    media?.addEventListener?.("change", handleDisplayModeChange);

    return () => {
      subscribers.delete(trigger);
      window.removeEventListener("appinstalled", onAppInstalled);
      media?.removeEventListener?.("change", handleDisplayModeChange);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (isInstalled) return "installed";
    // Never show Android-style native prompt on iPhone/iPad
    if (isIos) return "ios-guide";

    const promptEvent = sharedDeferredPrompt;
    if (!promptEvent) {
      return isAndroid ? "android-guide" : "desktop-guide";
    }

    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      const outcome = choice?.outcome || "dismissed";
      setInstallOutcome(outcome);
      sharedDeferredPrompt = null;
      if (outcome === "accepted") {
        setIsInstalled(true);
      }
      notifySubscribers();
      return outcome;
    } catch {
      sharedDeferredPrompt = null;
      notifySubscribers();
      return isAndroid ? "android-guide" : "desktop-guide";
    }
  }, [isInstalled, isIos, isAndroid]);

  return {
    canPromptInstall: Boolean(sharedDeferredPrompt) && !isInstalled && !isIos,
    isInstalled,
    isIos,
    isAndroid,
    installOutcome,
    promptInstall,
  };
}
