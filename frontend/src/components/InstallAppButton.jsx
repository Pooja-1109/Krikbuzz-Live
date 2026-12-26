import { CheckCircle2, Download, Monitor, Share, Smartphone, X } from "lucide-react";
import { useEffect, useState } from "react";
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060d1f]/80 p-4 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-guide-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-cyan/30 bg-gradient-to-br from-[#172747] via-[#101B35] to-[#0c162c] p-6 shadow-[0_24px_60px_rgba(2,8,20,0.75)] space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-lime via-cyan to-purple"
          aria-hidden="true"
        />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-lime/15 border border-lime/40 text-lime">
              {isIos ? <Smartphone className="h-5 w-5" /> : <Download className="h-5 w-5" />}
            </span>
            <div>
              <h2
                id="install-guide-title"
                className="font-broadcast text-2xl font-extrabold uppercase text-white leading-none"
              >
                Install Krikbuzz Live
              </h2>
              <p className="mt-1 text-xs text-ink-secondary">
                Fast app launch &amp; offline scorecard access
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close install instructions"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-ink-secondary hover:border-lime hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isIos ? (
          <ol className="space-y-3 text-sm text-ink-secondary">
            <li className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#0b152a]/75 p-3">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan/20 font-mono text-xs font-bold text-cyan">
                1
              </span>
              <span>
                Tap the <strong className="text-white inline-flex items-center gap-1"><Share className="h-3.5 w-3.5 text-cyan" /> Share</strong> button in Safari&apos;s toolbar.
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#0b152a]/75 p-3">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan/20 font-mono text-xs font-bold text-cyan">
                2
              </span>
              <span>
                Scroll down and choose <strong className="text-white">Add to Home Screen</strong>.
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#0b152a]/75 p-3">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-lime/20 font-mono text-xs font-bold text-lime">
                3
              </span>
              <span>
                Tap <strong className="text-white">Add</strong> to launch Krikbuzz Live full-screen.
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
            <div className="rounded-xl border border-white/10 bg-[#0b152a]/75 p-3.5 space-y-1.5">
              <p className="inline-flex items-center gap-1.5 font-bold text-white">
                <Smartphone className="h-4 w-4 text-lime" />
                Android (Chrome)
              </p>
              <p>
                Tap the browser menu (<strong className="text-white">⋮</strong>) and select <strong className="text-white">Add to Home screen</strong> or <strong className="text-white">Install app</strong>.
              </p>
            </div>
            <p className="text-[11px] text-ink-muted">
              Note: Native one-tap install prompts appear automatically over HTTPS in supported browsers once the app is eligible.
            </p>
          </div>
        )}

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-lime px-5 py-2 text-xs font-extrabold text-canvas hover:bg-lime-dim transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}

export function InstallAppButton({ variant = "navbar", onAfterClick = null }) {
  const { isInstalled, canPromptInstall, promptInstall } = usePwaInstall();
  const [guideMode, setGuideMode] = useState(null);

  async function handleClick() {
    const result = await promptInstall();
    if (result === "ios-guide" || result === "manual-guide") {
      setGuideMode(result);
    } else {
      onAfterClick?.();
    }
  }

  if (isInstalled) {
    if (variant === "navbar") {
      return (
        <span
          className="hidden xl:inline-flex items-center gap-1 rounded-full border border-lime/35 bg-lime/10 px-2.5 py-1 text-[11px] font-semibold text-lime whitespace-nowrap"
          title="Krikbuzz Live is installed"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          App Ready
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-lime/35 bg-lime/10 px-3 py-1.5 text-xs font-semibold text-lime">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Installed
      </span>
    );
  }

  const baseClass =
    variant === "mobile"
      ? "flex w-full items-center justify-center gap-2 rounded-xl border border-cyan/40 bg-gradient-to-r from-[#203B68] to-[#172747] px-4 py-2.5 text-sm font-bold text-white hover:border-lime hover:text-lime transition-colors"
      : variant === "compact"
        ? "inline-flex items-center gap-1.5 rounded-full border border-cyan/45 bg-cyan/12 px-3 py-1.5 text-xs font-bold text-cyan hover:bg-cyan hover:text-canvas transition-colors whitespace-nowrap"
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
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>
          {variant === "navbar" ? (
            <>
              Install<span className="hidden xl:inline"> App</span>
            </>
          ) : (
            "Install Krikbuzz Live"
          )}
        </span>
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
