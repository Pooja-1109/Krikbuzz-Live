import { Download, Monitor, Share, Smartphone, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePwaInstall } from "../hooks/usePwaInstall.js";

function InstallGuideModal({ mode, onClose }) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const isIos = mode === "ios-guide";
  const isAndroid = mode === "android-guide";

  const modal = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060d1f]/80 p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-guide-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl border border-cyan/30 bg-gradient-to-br from-[#172747] via-[#101B35] to-[#0c162c] p-5 sm:p-6 shadow-[0_24px_60px_rgba(2,8,20,0.75)] space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-lime via-cyan to-purple"
          aria-hidden="true"
        />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-lime/15 border border-lime/40 text-lime">
              {isIos || isAndroid ? (
                <Smartphone className="h-5 w-5" />
              ) : (
                <Download className="h-5 w-5" />
              )}
            </span>
            <div className="min-w-0">
              <h2
                id="install-guide-title"
                className="font-broadcast text-2xl font-extrabold uppercase text-white leading-none"
              >
                Install Krikbuzz Live
              </h2>
              <p className="mt-1 text-xs text-ink-secondary">
                {isAndroid
                  ? "Install via Chrome on Android"
                  : isIos
                    ? "Install via Safari on iPhone / iPad"
                    : "Home-screen launch & offline scorecard access"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close install instructions"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-ink-secondary hover:border-lime hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isIos ? (
          <div className="space-y-3 text-sm text-ink-secondary">
            <p className="text-xs text-[#cfeef5] leading-relaxed">
              On iPhone and iPad, installation must happen through <strong className="text-white">Safari</strong>.
            </p>
            <ol className="space-y-2.5">
              <li className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#0b152a]/75 p-3">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan/20 font-mono text-xs font-bold text-cyan">
                  1
                </span>
                <span>
                  Open this page in <strong className="text-white">Safari</strong> and tap the{" "}
                  <strong className="text-white inline-flex items-center gap-1">
                    <Share className="h-3.5 w-3.5 text-cyan" /> Share
                  </strong>{" "}
                  button.
                </span>
              </li>
              <li className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#0b152a]/75 p-3">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan/20 font-mono text-xs font-bold text-cyan">
                  2
                </span>
                <span>
                  Tap <strong className="text-white">Add to Home Screen</strong>.
                </span>
              </li>
              <li className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#0b152a]/75 p-3">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-lime/20 font-mono text-xs font-bold text-lime">
                  3
                </span>
                <span>
                  Tap <strong className="text-white">Add</strong> to install Krikbuzz Live.
                </span>
              </li>
            </ol>
          </div>
        ) : isAndroid ? (
          <ol className="space-y-2.5 text-sm text-ink-secondary">
            <li className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#0b152a]/75 p-3">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-lime/20 font-mono text-xs font-bold text-lime">
                1
              </span>
              <span>
                Tap the <strong className="text-white">Chrome menu (⋮)</strong> in the top-right corner.
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#0b152a]/75 p-3">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan/20 font-mono text-xs font-bold text-cyan">
                2
              </span>
              <span>
                Tap <strong className="text-white">Install app</strong>.
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#0b152a]/75 p-3">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-lime/20 font-mono text-xs font-bold text-lime">
                3
              </span>
              <span>
                Confirm by tapping <strong className="text-white">Install</strong>.
              </span>
            </li>
          </ol>
        ) : (
          <div className="space-y-3 text-xs sm:text-sm text-ink-secondary">
            <div className="rounded-xl border border-white/10 bg-[#0b152a]/75 p-3.5 space-y-1.5">
              <p className="inline-flex items-center gap-1.5 font-bold text-white">
                <Monitor className="h-4 w-4 text-cyan" />
                Desktop (Chrome / Edge)
              </p>
              <p>
                Click the <strong className="text-white">Install</strong> icon in the address bar, or open the browser menu (<strong className="text-white">⋮</strong>) and choose <strong className="text-white">Install Krikbuzz Live</strong>.
              </p>
            </div>
            <p className="text-[11px] text-ink-muted">
              One-tap install prompts appear automatically over HTTPS when supported by your browser.
            </p>
          </div>
        )}

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-full bg-lime px-6 py-2 text-xs font-extrabold text-canvas hover:bg-lime-dim transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );

  // Portal to document.body so header backdrop-blur never traps fixed positioning
  return typeof document !== "undefined" ? createPortal(modal, document.body) : modal;
}

export function InstallAppButton({ variant = "navbar", onAfterClick = null }) {
  const { isInstalled, canPromptInstall, promptInstall } = usePwaInstall();
  const [guideMode, setGuideMode] = useState(null);

  // Do NOT display the install button when already installed
  if (isInstalled) {
    return null;
  }

  async function handleClick() {
    const result = await promptInstall();
    if (
      result === "ios-guide" ||
      result === "android-guide" ||
      result === "desktop-guide"
    ) {
      setGuideMode(result);
    } else {
      onAfterClick?.();
    }
  }

  const baseClass =
    variant === "mobile"
      ? "flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-cyan/40 bg-gradient-to-r from-[#203B68] to-[#172747] px-4 py-2.5 text-sm font-bold text-white hover:border-lime hover:text-lime transition-colors"
      : variant === "icon"
        ? "inline-flex h-10 w-10 items-center justify-center rounded-full border border-cyan/40 bg-cyan/12 text-cyan hover:border-lime hover:text-lime transition-colors"
        : variant === "compact"
          ? "inline-flex min-h-10 items-center gap-1.5 rounded-full border border-cyan/45 bg-cyan/12 px-3 py-1.5 text-xs font-bold text-cyan hover:bg-cyan hover:text-canvas transition-colors whitespace-nowrap"
          : "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-cyan/45 bg-cyan/12 px-2.5 lg:px-3 py-1.5 text-[11px] lg:text-xs font-bold text-cyan hover:border-lime hover:bg-lime/15 hover:text-lime transition-all";

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Install Krikbuzz Live app"
        data-install-ready={canPromptInstall ? "true" : "false"}
        className={baseClass}
      >
        <Download className={variant === "icon" ? "h-4 w-4 shrink-0" : "h-3.5 w-3.5 shrink-0"} />
        {variant !== "icon" && (
          <span>
            {variant === "navbar" ? (
              <>
                Install<span className="hidden xl:inline"> App</span>
              </>
            ) : (
              "Install App"
            )}
          </span>
        )}
      </button>

      {guideMode && (
        <InstallGuideModal
          mode={guideMode}
          onClose={() => {
            setGuideMode(null);
            onAfterClick?.();
          }}
        />
      )}
    </>
  );
}
