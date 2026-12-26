import { ArrowRight, RefreshCw, Trophy } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CompletedMatchCard } from "../components/CompletedMatchCard.jsx";
import { OfflineScorecardNotice } from "../components/OfflineScorecardNotice.jsx";
import { parseTournament } from "../components/UpcomingMatchCard.jsx";
import { useRealCricketData } from "../hooks/useRealCricketData.js";

export function ResultsPage() {
  const { data, loading, isQuotaLimited, isUnavailable, refresh } =
    useRealCricketData();

  const [formatFilter, setFormatFilter] = useState("all");
  const [seriesFilter, setSeriesFilter] = useState("all");

  const completed = data.grouped?.completed || [];
  const formats = useMemo(
    () => [...new Set(completed.map((m) => m.matchType).filter(Boolean))],
    [completed]
  );
  const tournaments = useMemo(
    () => [...new Set(completed.map((m) => parseTournament(m.name)).filter(Boolean))].sort(),
    [completed]
  );

  const filtered = useMemo(() => {
    return completed.filter((m) => {
      if (formatFilter !== "all" && m.matchType !== formatFilter) return false;
      if (seriesFilter !== "all" && parseTournament(m.name) !== seriesFilter) {
        return false;
      }
      return true;
    });
  }, [completed, formatFilter, seriesFilter]);

  return (
    <div className="bg-canvas text-ink">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        <header className="relative overflow-hidden rounded-3xl border border-purple/30 bg-gradient-to-r from-[#1a1540] via-[#132145] to-[#1a1838] p-6 sm:p-8 shadow-[0_16px_40px_rgba(3,9,20,0.48)]">
          <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-purple/25 blur-3xl" aria-hidden="true" />
          <div className="relative flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-amber/15 border border-amber/40 px-3 py-1 font-mono text-[11px] font-bold text-amber uppercase">
                <Trophy className="h-3.5 w-3.5" />
                Official Final Results
              </span>
              <h1 className="font-broadcast text-3xl sm:text-5xl font-extrabold uppercase text-white leading-none">
                Match Results
              </h1>
              <p className="text-xs sm:text-sm text-ink-secondary max-w-xl">
                Completed matches ordered newest first with official final scores and results from CricketData.
              </p>
            </div>

            <button
              type="button"
              onClick={refresh}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/8 px-4 py-1.5 text-xs font-semibold text-white hover:border-amber hover:text-amber transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </header>

        {data.offlineSnapshot && (
          <OfflineScorecardNotice
            savedAt={data.lastUpdated}
            label="Saved Match Results"
            onRetry={refresh}
          />
        )}

        {completed.length > 0 && (formats.length > 1 || tournaments.length > 1) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {["all", ...formats].map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormatFilter(fmt)}
                  className={`rounded-full px-3 py-1 font-mono text-[11px] font-bold uppercase transition-colors ${
                    formatFilter === fmt
                      ? "bg-white text-canvas"
                      : "bg-canvas border border-line text-ink-secondary hover:text-white"
                  }`}
                >
                  {fmt === "all" ? "All Formats" : fmt}
                </button>
              ))}
            </div>

            {tournaments.length > 1 && (
              <label className="text-xs text-ink-muted">
                <span className="sr-only">Filter by tournament</span>
                <select
                  value={seriesFilter}
                  onChange={(e) => setSeriesFilter(e.target.value)}
                  className="rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs text-white focus:border-cyan focus:outline-none max-w-[240px]"
                >
                  <option value="all">All Tournaments</option>
                  {tournaments.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}

        {loading && completed.length === 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-52 rounded-2xl border border-line bg-surface animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-3xl border border-line bg-gradient-to-br from-[#0f203b] to-[#0b162a] p-8 sm:p-10 text-center space-y-4">
            <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-purple/20 border border-purple/35 text-amber">
              <Trophy className="h-6 w-6" />
            </span>
            <div className="space-y-1.5">
              <h2 className="font-broadcast text-2xl sm:text-3xl font-extrabold text-white uppercase">
                No verified results available
              </h2>
              <p className="text-sm text-ink-secondary max-w-md mx-auto">
                {isQuotaLimited
                  ? "Official results are temporarily paused due to provider quota limits."
                  : isUnavailable
                    ? "Official results are temporarily unavailable. Please try again shortly."
                    : "Completed official scorecards will appear here once finalized."}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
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
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((m) => (
              <CompletedMatchCard key={m.id} match={m} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
