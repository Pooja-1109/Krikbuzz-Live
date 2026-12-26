import { ArrowRight, CalendarDays, Radio, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { LiveScoreCard } from "../components/LiveScoreCard.jsx";
import { OfflineScorecardNotice } from "../components/OfflineScorecardNotice.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";
import { useRealCricketData } from "../hooks/useRealCricketData.js";

export function LiveMatchesPage() {
  const { locale } = useLanguage();
  const { data, loading, isQuotaLimited, isUnavailable, refresh } =
    useRealCricketData();

  const liveMatches = data.grouped?.live || [];
  const lastUpdatedLabel = data.lastUpdated
    ? new Date(data.lastUpdated).toLocaleTimeString(locale || "en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <div className="bg-canvas text-ink">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        {/* Page Header */}
        <header className="relative overflow-hidden rounded-3xl border border-lime/25 bg-gradient-to-r from-[#0e2642] via-[#102447] to-[#0f2b3c] p-6 sm:p-8 shadow-[0_16px_40px_rgba(3,9,20,0.48)]">
          <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-lime/15 blur-3xl" aria-hidden="true" />
          <div className="relative flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-lime/15 border border-lime/40 px-3 py-1 font-mono text-[11px] font-bold text-lime uppercase">
                <span className="h-2 w-2 rounded-full bg-lime animate-pulse-live" />
                Official CricketData Live
              </span>
              <h1 className="font-broadcast text-3xl sm:text-5xl font-extrabold uppercase text-white leading-none">
                Live Matches
              </h1>
              <p className="text-xs sm:text-sm text-ink-secondary max-w-xl">
                Confirmed in-progress international and domestic cricket matches updated strictly from CricketData. Simulated matches remain strictly separated in Demo Live.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono">
              {lastUpdatedLabel && (
                <span className="rounded-full border border-white/12 bg-black/25 px-3 py-1.5 text-ink-secondary">
                  Updated {lastUpdatedLabel}
                  {data.stale ? " (stale)" : ""}
                </span>
              )}
              <button
                type="button"
                onClick={refresh}
                className="inline-flex items-center gap-1.5 rounded-full border border-lime/40 bg-lime/12 px-4 py-1.5 font-sans font-bold text-lime hover:bg-lime hover:text-canvas transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
            </div>
          </div>
        </header>

        {data.offlineSnapshot ? (
          <OfflineScorecardNotice
            savedAt={data.lastUpdated}
            locale={locale}
            label="Saved Match Schedule"
            onRetry={refresh}
          />
        ) : data.stale && liveMatches.length === 0 ? (
          <div className="rounded-xl border border-amber/30 bg-amber/10 px-4 py-3 text-xs text-amber">
            Showing cached provider state{lastUpdatedLabel ? ` from ${lastUpdatedLabel}` : ""}. Cached scores are never marked as LIVE while live refreshes pause.
          </div>
        ) : null}

        {loading && data.matches.length === 0 ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="h-56 rounded-2xl border border-line bg-surface animate-pulse"
              />
            ))}
          </div>
        ) : liveMatches.length === 0 ? (
          <div className="rounded-3xl border border-line bg-gradient-to-br from-[#0f203b] to-[#0b162a] p-8 sm:p-10 text-center space-y-4">
            <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan/15 border border-cyan/30 text-cyan">
              <Radio className="h-6 w-6" />
            </span>
            <div className="space-y-1.5">
              <h2 className="font-broadcast text-2xl sm:text-3xl font-extrabold text-white uppercase">
                No live matches right now
              </h2>
              <p className="text-sm text-ink-secondary max-w-md mx-auto">
                {isQuotaLimited
                  ? "Official live updates are temporarily paused due to provider quota limits. Check upcoming fixtures or explore Demo Live."
                  : isUnavailable
                    ? "Official live data is temporarily unavailable. Check upcoming fixtures or explore Demo Live."
                    : "Check upcoming fixtures or explore Demo Live."}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link
                to="/upcoming"
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/20 px-5 py-2 text-xs font-bold text-white hover:border-cyan hover:text-cyan transition-colors"
              >
                <CalendarDays className="h-4 w-4" />
                Upcoming Fixtures
              </Link>
              <Link
                to="/demo"
                className="inline-flex items-center gap-1.5 rounded-full bg-lime px-5 py-2 text-xs font-extrabold text-canvas hover:bg-lime-dim transition-colors"
              >
                Explore Demo Live
                <ArrowRight className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={refresh}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink-secondary hover:border-lime hover:text-white transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {liveMatches.map((m) => (
              <LiveScoreCard key={m.id} match={m} lastUpdated={data.lastUpdated} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
