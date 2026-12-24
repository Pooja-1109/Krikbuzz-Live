import { ArrowLeft, CalendarDays, Info, MapPin, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ErrorView, LoadingView } from "../components/StateViews.jsx";
import { TeamCrest } from "../components/TeamCrest.jsx";
import { fetchRealCricketMatch } from "../services/api.js";
import { createLiveSocket } from "../services/liveSocket.js";

function teamAbbrev(name) {
  const words = String(name || "TM").trim().split(/\s+/);
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.slice(0, 3).map((w) => w[0]).join("").toUpperCase();
}

function statusPillClass(cls) {
  if (cls === "LIVE") return "bg-lime text-canvas font-bold";
  if (cls === "UPCOMING") return "bg-cyan-soft text-cyan border border-cyan/30 font-semibold";
  if (cls === "COMPLETED") return "bg-surface-elevated text-ink-secondary font-semibold";
  return "bg-surface-elevated text-amber font-semibold";
}

export function RealMatchCentrePage() {
  const { matchId } = useParams();
  const [match, setMatch] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (signal) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchRealCricketMatch(matchId, signal);
      setMatch(res.match || null);
      setLastUpdated(res.lastUpdated || null);
    } catch (err) {
      if (err.name === "AbortError") return;
      setError(err.message || "Unable to load match data from provider.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);

    // Subscribe to real provider updates (zero fake balls, zero simulator mixing)
    const socket = createLiveSocket({
      matchId: "live-feed",
      getSince: () => null,
      onEvent: (event) => {
        if (
          (event.type === "real_snapshot" || event.type === "real_matches_update") &&
          Array.isArray(event.matches)
        ) {
          const found = event.matches.find((m) => m.id === matchId);
          if (found) {
            setMatch(found);
            if (event.lastUpdated) setLastUpdated(event.lastUpdated);
          }
        }
      },
    });
    socket.connect();

    return () => {
      controller.abort();
      socket.close();
    };
  }, [matchId, load]);

  return (
    <div className="bg-canvas text-ink">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan hover:text-lime transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Matches
          </Link>

          <button
            type="button"
            onClick={() => load()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink-secondary hover:border-lime hover:text-white transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>

        {loading && !match ? (
          <LoadingView message="Loading real match data from CricketData..." />
        ) : error && !match ? (
          <ErrorView message={error} onRetry={() => load()} />
        ) : match ? (
          <>
            <section className="rounded-2xl border border-line bg-gradient-to-br from-[#102033] via-surface to-surface p-5 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono font-semibold text-cyan uppercase">
                  CricketData Provider · {match.matchType?.toUpperCase() || "MATCH"}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-0.5 font-mono text-[10px] tracking-wider ${statusPillClass(
                    match.classification
                  )}`}
                >
                  {match.classification === "LIVE" && (
                    <span className="h-1.5 w-1.5 rounded-full bg-canvas animate-pulse-live" />
                  )}
                  {match.classification}
                </span>
              </div>

              <h1 className="font-broadcast text-3xl sm:text-4xl font-extrabold text-white uppercase leading-tight">
                {match.name}
              </h1>

              {match.teams?.length > 0 && (
                <div className="flex flex-wrap items-center gap-4">
                  {match.teams.map((team) => (
                    <div key={team} className="flex items-center gap-2.5">
                      <TeamCrest code={teamAbbrev(team)} size="md" />
                      <span className="text-sm font-semibold text-white">
                        {team}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {match.scores?.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  {match.scores.map((s, idx) => (
                    <div
                      key={`${s.inning || idx}-${idx}`}
                      className="rounded-xl border border-line bg-canvas/70 p-4 space-y-1 tabular-nums"
                    >
                      <p className="text-xs text-ink-secondary">
                        {s.inning || `Innings ${idx + 1}`}
                      </p>
                      <p className="flex items-baseline gap-2">
                        <span className="font-broadcast text-4xl font-extrabold text-lime leading-none">
                          {s.runs ?? "—"}
                          {s.wickets !== null && s.wickets !== undefined
                            ? `/${s.wickets}`
                            : ""}
                        </span>
                        {s.overs !== null && s.overs !== undefined && (
                          <span className="font-mono text-xs text-ink-muted">
                            ({s.overs} ov)
                          </span>
                        )}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-lg border border-line bg-canvas/50 px-4 py-3 text-sm text-ink-muted">
                  No score data has been published by the provider for this match yet.
                </p>
              )}

              <div className="pt-4 border-t border-line space-y-2 text-sm">
                <p className="font-bold text-amber">{match.status}</p>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-secondary">
                  {match.venue && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-cyan" />
                      {match.venue}
                    </span>
                  )}
                  {(match.dateTimeGMT || match.date) && (
                    <span className="inline-flex items-center gap-1.5 font-mono">
                      <CalendarDays className="h-3.5 w-3.5 text-cyan" />
                      {match.dateTimeGMT ? `${match.dateTimeGMT} GMT` : match.date}
                    </span>
                  )}
                  {lastUpdated && (
                    <span className="font-mono text-ink-muted">
                      Last updated:{" "}
                      {new Date(lastUpdated).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })}
                    </span>
                  )}
                </div>
              </div>
            </section>

            {/* Honest unavailable-sections disclosure (zero invented data) */}
            <section className="rounded-xl border border-line bg-surface p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Info className="h-4 w-4 text-cyan shrink-0" />
                Unavailable Sections for This Provider Match
              </div>
              <p className="text-xs text-ink-secondary leading-relaxed">
                The configured CricketData/CricAPI summary endpoint provides match
                status, teams, venue, schedule, and innings score totals only. To
                avoid inventing match facts, the following sections are not shown
                for this match:
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-ink-muted list-disc list-inside">
                <li>Ball-by-ball commentary</li>
                <li>Detailed batting &amp; bowling scorecards</li>
                <li>Individual player statistics</li>
                <li>Fall of wickets &amp; partnerships</li>
              </ul>
              <p className="text-xs text-ink-secondary pt-2 border-t border-line">
                Want to explore full ball-by-ball commentary, predictions, fan
                chat, and Ask the Match?{" "}
                <Link
                  to="/matches/demo"
                  className="font-semibold text-lime hover:underline"
                >
                  Open the DEMO simulator match →
                </Link>
              </p>
            </section>
          </>
        ) : null}
      </div>
    </div>
  );
}
