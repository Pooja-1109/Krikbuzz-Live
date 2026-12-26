import { RefreshCw, Wifi, WifiOff } from "lucide-react";
import { useNetworkStatus } from "../hooks/useNetworkStatus.js";

export function OfflineBanner({ isHome = false }) {
  const { isOffline, justReconnected } = useNetworkStatus();

  if (!isOffline && !justReconnected) return null;

  if (isOffline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`${
          isHome ? "absolute top-[4.5rem] inset-x-4 z-30 mx-auto max-w-xl rounded-2xl border border-amber/50 shadow-2xl" : "relative z-30 border-b border-amber/35"
        } bg-gradient-to-r from-[#2c1f19]/95 via-[#251f33]/95 to-[#1b2238]/95 backdrop-blur-md`}
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6 lg:px-8 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber/20 border border-amber/40 text-amber">
              <WifiOff className="h-3.5 w-3.5" />
            </span>
            <span className="inline-flex shrink-0 items-center rounded-full bg-amber px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#101B35] uppercase tracking-wider">
              Offline
            </span>
            <p className="text-[#f8e7c5] font-medium truncate sm:whitespace-normal">
              No internet connection. Showing saved public scorecards where available.
            </p>
          </div>
          {!isHome && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber/45 bg-amber/15 px-3 py-1 font-semibold text-amber hover:bg-amber hover:text-[#101B35] transition-colors"
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`${
        isHome ? "absolute top-[4.5rem] inset-x-4 z-30 mx-auto max-w-md rounded-2xl border border-lime/50 shadow-2xl" : "relative z-30 border-b border-lime/35"
      } bg-gradient-to-r from-[#122e36]/95 via-[#10293d]/95 to-[#162747]/95 backdrop-blur-md`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-lime">
        <Wifi className="h-3.5 w-3.5 shrink-0" />
        <span>Back online — refreshing scorecard and syncing live updates.</span>
      </div>
    </div>
  );
}
