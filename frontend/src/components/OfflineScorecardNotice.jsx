import { Clock, RefreshCw, WifiOff } from "lucide-react";
import { formatOfflineTimestamp } from "../services/offlineScorecard.js";

export function OfflineScorecardNotice({
  savedAt,
  isSyncing = false,
  onRetry = null,
  locale = "en-IN",
  label = "Saved Scorecard",
}) {
  const formattedTime = formatOfflineTimestamp(savedAt, locale);

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-amber/40 bg-gradient-to-r from-[#2c221d]/90 via-[#221f35]/90 to-[#172747]/90 px-4 py-3.5 shadow-[0_10px_28px_rgba(3,9,20,0.4)]"
    >
      <div className="flex items-start gap-3 min-w-0">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber/18 border border-amber/40 text-amber">
          <WifiOff className="h-4 w-4" />
        </span>
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-amber px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#101B35] uppercase tracking-wider">
              Offline
            </span>
            <span className="text-xs sm:text-sm font-bold text-white">
              {label} — not live
            </span>
          </div>
          <p className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-[#f4d89e]">
            <Clock className="h-3.5 w-3.5 shrink-0 text-amber" />
            <span>Last updated: {formattedTime}</span>
          </p>
        </div>
      </div>

      {typeof onRetry === "function" && (
        <button
          type="button"
          disabled={isSyncing}
          onClick={onRetry}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-amber/45 bg-amber/15 px-4 py-1.5 text-xs font-bold text-amber hover:bg-amber hover:text-[#101B35] disabled:opacity-60 transition-colors"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
          {isSyncing ? "Syncing..." : "Reconnect"}
        </button>
      )}
    </div>
  );
}

export function OfflineEmptyState({
  title = "No saved scorecard available offline",
  message = "Connect to the internet once to view this match. Krikbuzz Live will automatically save the latest public scorecard on this device for offline access.",
  onRetry = null,
}) {
  return (
    <div
      role="status"
      className="rounded-3xl border border-amber/30 bg-gradient-to-br from-[#1b223d] via-[#131e36] to-[#0f172b] px-6 py-10 text-center space-y-4 shadow-[0_14px_38px_rgba(3,9,20,0.45)]"
    >
      <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-amber/15 border border-amber/35 text-amber">
        <WifiOff className="h-7 w-7" />
      </span>
      <div className="space-y-1.5 max-w-md mx-auto">
        <span className="inline-flex items-center rounded-full bg-amber px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#101B35] uppercase tracking-wider">
          Offline
        </span>
        <h2 className="font-broadcast text-2xl sm:text-3xl font-extrabold uppercase text-white">
          {title}
        </h2>
        <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">
          {message}
        </p>
      </div>
      {typeof onRetry === "function" && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-full bg-lime px-5 py-2 text-xs font-extrabold text-canvas hover:bg-lime-dim transition-colors"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Try Reconnecting
        </button>
      )}
    </div>
  );
}
