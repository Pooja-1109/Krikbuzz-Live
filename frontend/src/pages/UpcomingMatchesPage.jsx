import { ArrowRight, CalendarDays, RefreshCw } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MatchPreviewModal } from "../components/MatchPreviewModal.jsx";
import {
  parseTournament,
  UpcomingCardSkeleton,
  UpcomingMatchCard,
} from "../components/UpcomingMatchCard.jsx";
import { useRealCricketData } from "../hooks/useRealCricketData.js";

function istDateKey(isoStr) {
  if (!isoStr) return "";
  const raw = String(isoStr).trim();
  const norm = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw) ? raw : `${raw}Z`;
  const d = new Date(norm);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function UpcomingMatchesPage() {
  const { data, loading, isQuotaLimited, isUnavailable, refresh } =
    useRealCricketData();

  const [formatFilter, setFormatFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");
  const [seriesFilter, setSeriesFilter] = useState("all");
  const [previewMatch, setPreviewMatch] = useState(null);
  const [previewFocusTeam, setPreviewFocusTeam] = useState(null);

  const upcoming = data.grouped?.upcoming || [];

  const formats = useMemo(
    () => [...new Set(upcoming.map((m) => m.matchType).filter(Boolean))],
    [upcoming]
  );

  const tournaments = useMemo(
    () => [...new Set(upcoming.map((m) => parseTournament(m.name)).filter(Boolean))].sort(),
    [upcoming]
  );

  const todayIst = useMemo(() => istDateKey(new Date().toISOString()), []);
  const tomorrowIst = useMemo(
    () => istDateKey(new Date(Date.now() + 86_400_000).toISOString()),
    []
  );
  const weekEndIst = useMemo(
    () => istDateKey(new Date(Date.now() + 7 * 86_400_000).toISOString()),
    []
  );

  const filtered = useMemo(() => {
    return upcoming.filter((m) => {
      if (formatFilter !== "all" && m.matchType !== formatFilter) return false;
      if (seriesFilter !== "all" && parseTournament(m.name) !== seriesFilter) {
        return false;
      }
      if (dateFilter !== "all") {
        const key = istDateKey(m.dateTimeGMT || m.date);
        if (dateFilter === "today" && key !== todayIst) return false;
        if (dateFilter === "tomorrow" && key !== tomorrowIst) return false;
        if (dateFilter === "week" && (!key || key > weekEndIst)) return false;
      }
      return true;
    });
  }, [upcoming, formatFilter, dateFilter, seriesFilter, todayIst, tomorrowIst, weekEndIst]);

  return (
    <div className="bg-canvas text-ink">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        <header className="relative overflow-hidden rounded-3xl border border-purple/30 bg-gradient-to-r from-[#1c1442] via-[#132551] to-[#0d2240] p-6 sm:p-8 shadow-[0_16px_40px_rgba(3,9,20,0.48)]">
          <div className="pointer-events-none absolute -right-12 -bottom-12 h-48 w-48 rounded-full bg-coral/20 blur-3xl" aria-hidden="true" />
          <div className="relative flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-coral/15 border border-coral/40 px-3 py-1 font-mono text-[11px] font-bold text-coral uppercase">
                <CalendarDays className="h-3.5 w-3.5" />
                Verified Future Fixtures · IST
              </span>
              <h1 className="font-broadcast text-3xl sm:text-5xl font-extrabold uppercase text-white leading-none">
                Upcoming Matches
              </h1>
              <p className="text-xs sm:text-sm text-ink-secondary max-w-xl">
                Confirmed upcoming fixtures only. TBC/TBD placeholders, unknown statuses, and past matches are strictly excluded.
              </p>
            </div>

            <button
              type="button"
              onClick={refresh}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/8 px-4 py-1.5 text-xs font-semibold text-white hover:border-cyan hover:text-cyan transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </header>

        {/* Filters */}
        {upcoming.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { key: "all", label: "All Dates" },
                { key: "today", label: "Today" },
                { key: "tomorrow", label: "Tomorrow" },
                { key: "week", label: "Next 7 Days" },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setDateFilter(item.key)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    dateFilter === item.key
                      ? "bg-coral text-white"
                      : "bg-canvas border border-line text-ink-secondary hover:border-coral/60 hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              ))}

              {formats.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5 pl-2 border-l border-line">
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
                      {fmt === "all" ? "All" : fmt}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {tournaments.length > 1 && (
              <label className="flex items-center gap-2 text-xs text-ink-muted">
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

        {loading && upcoming.length === 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <UpcomingCardSkeleton />
            <UpcomingCardSkeleton />
            <UpcomingCardSkeleton />
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-3xl border border-line bg-gradient-to-br from-[#0f203b] to-[#0b162a] p-8 sm:p-10 text-center space-y-4">
            <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-coral/15 border border-coral/30 text-coral">
              <CalendarDays className="h-6 w-6" />
            </span>
            <div className="space-y-1.5">
              <h2 className="font-broadcast text-2xl sm:text-3xl font-extrabold text-white uppercase">
                {upcoming.length > 0
                  ? "No fixtures match your filters"
                  : "No confirmed upcoming fixtures right now"}
              </h2>
              <p className="text-sm text-ink-secondary max-w-md mx-auto">
                {upcoming.length > 0
                  ? "Reset the date, format, or tournament filters to view all verified fixtures."
                  : isQuotaLimited
                    ? "Upcoming fixture updates are temporarily paused due to provider limits."
                    : isUnavailable
                      ? "Official schedule data is temporarily unavailable. Check back shortly."
                      : "Only confirmed future fixtures with announced teams appear here."}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {upcoming.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setDateFilter("all");
                    setFormatFilter("all");
                    setSeriesFilter("all");
                  }}
                  className="rounded-full bg-coral px-5 py-2 text-xs font-bold text-white hover:opacity-90 transition-opacity"
                >
                  Clear Filters
                </button>
              ) : (
                <>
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
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((m) => (
              <UpcomingMatchCard
                key={m.id}
                match={m}
                onSelect={(selected) => {
                  setPreviewFocusTeam(null);
                  setPreviewMatch(selected);
                }}
                onTeamClick={(selected, teamName) => {
                  setPreviewFocusTeam(teamName);
                  setPreviewMatch(selected);
                }}
              />
            ))}
          </div>
        )}
      </div>

      <MatchPreviewModal
        match={previewMatch}
        focusTeam={previewFocusTeam}
        onClose={() => {
          setPreviewMatch(null);
          setPreviewFocusTeam(null);
        }}
      />
    </div>
  );
}
