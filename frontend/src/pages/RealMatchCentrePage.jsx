import {
  Activity,
  ArrowLeft,
  CalendarDays,
  Info,
  MapPin,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AskMatchPanel } from "../components/match/AskMatchPanel.jsx";
import { ErrorView, LoadingView } from "../components/StateViews.jsx";
import { TeamCrest } from "../components/TeamCrest.jsx";
import {
  askRealMatchQuestion,
  fetchRealCricketAnalysis,
  fetchRealCricketMatch,
  fetchRealCricketPrediction,
} from "../services/api.js";
import { createLiveSocket } from "../services/liveSocket.js";

const REAL_MATCH_SUGGESTIONS = [
  "What is the current score?",
  "Which team is batting?",
  "What is the required run rate?",
  "How many wickets have fallen?",
  "Who has scored the most runs?",
  "What factors could influence the result?",
  "What is the match status?",
];

function formatMatchDate(dateTimeGMT, date) {
  if (dateTimeGMT) {
    const iso = String(dateTimeGMT).includes("Z")
      ? dateTimeGMT
      : `${dateTimeGMT}Z`;
    const parsed = new Date(iso);
    if (!Number.isNaN(parsed.getTime())) {
      return `${parsed.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "UTC",
      })} GMT`;
    }
    return `${dateTimeGMT} GMT`;
  }
  return date || "";
}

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

function AiBadge({ source, errorCode }) {
  if (source === "gemini") {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm bg-lime px-2 py-0.5 font-mono text-[10px] font-bold text-canvas uppercase">
        <Sparkles className="h-3 w-3" />
        Gemini analysis
      </span>
    );
  }
  if (errorCode === "quota_exceeded") {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm bg-surface-elevated border border-amber/30 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber uppercase">
        Fallback (Gemini quota reached)
      </span>
    );
  }
  if (errorCode) {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm bg-surface-elevated border border-line px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-muted uppercase">
        Fallback (Gemini unavailable)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-sm bg-cyan-soft border border-cyan/30 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan uppercase">
      Match facts
    </span>
  );
}

export function RealMatchCentrePage() {
  const { matchId } = useParams();
  const [match, setMatch] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [prediction, setPrediction] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  const loadAi = useCallback(async (signal) => {
    setAiLoading(true);
    try {
      const [predRes, analRes] = await Promise.allSettled([
        fetchRealCricketPrediction(matchId, signal),
        fetchRealCricketAnalysis(matchId, signal),
      ]);
      if (signal?.aborted) return;
      if (predRes.status === "fulfilled") setPrediction(predRes.value);
      if (analRes.status === "fulfilled") setAnalysis(analRes.value);
    } finally {
      if (!signal?.aborted) setAiLoading(false);
    }
  }, [matchId]);

  const load = useCallback(async (signal) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchRealCricketMatch(matchId, signal);
      setMatch(res.match || null);
      setLastUpdated(res.lastUpdated || null);
      if (res.match) {
        loadAi(signal);
      }
    } catch (err) {
      if (err.name === "AbortError") return;
      setError(err.message || "Unable to load match data from provider.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [matchId, loadAi]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);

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
            loadAi();
          }
        }
      },
    });
    socket.connect();

    return () => {
      controller.abort();
      socket.close();
    };
  }, [matchId, load, loadAi]);

  const probEntries = prediction?.winProbability
    ? Object.entries(prediction.winProbability)
    : [];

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
          <LoadingView message="Loading match details..." />
        ) : error && !match ? (
          <ErrorView message={error} onRetry={() => load()} />
        ) : match ? (
          <>
            {/* Verified Match Facts Scoreboard */}
            <section className="rounded-2xl border border-line bg-gradient-to-br from-[#102033] via-surface to-surface p-5 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="rounded-sm bg-cyan-soft border border-cyan/30 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan uppercase">
                    Match facts
                  </span>
                  <span className="font-mono font-semibold text-ink-secondary uppercase">
                    {match.matchType?.toUpperCase() || "MATCH"}
                  </span>
                </div>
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
                  No score totals have been published for this match yet.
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
                      {formatMatchDate(match.dateTimeGMT, match.date)}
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

            {/* Statistical Prediction + AI Match Analysis Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="relative overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-[#122645] via-surface to-[#0c1a2e] p-5 sm:p-6 space-y-4 shadow-[0_10px_28px_rgba(3,9,20,0.4)]">
                <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-lime to-cyan" />
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-lime" />
                    <h2 className="text-base font-bold text-white">
                      Statistical Prediction
                    </h2>
                  </div>
                  {prediction && (
                    <AiBadge
                      source={prediction.aiSource}
                      errorCode={prediction.aiErrorCode}
                    />
                  )}
                </div>

                {aiLoading && !prediction ? (
                  <p className="text-xs text-ink-muted">Evaluating match data...</p>
                ) : prediction ? (
                  <div className="space-y-4 text-sm">
                    {prediction.stage === "COMPLETED" ? (
                      <div className="rounded-lg border border-line bg-canvas/70 p-4 space-y-1">
                        <p className="font-mono text-[10px] uppercase text-ink-muted">
                          Official Final Result
                        </p>
                        <p className="font-bold text-lime text-base">
                          {prediction.finalResult}
                        </p>
                        <p className="text-xs text-ink-secondary">
                          Future winner predictions are disabled for completed matches.
                        </p>
                      </div>
                    ) : probEntries.length === 2 ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-lime">
                            {probEntries[0][0]} · {probEntries[0][1]}%
                          </span>
                          <span className="text-cyan">
                            {probEntries[1][0]} · {probEntries[1][1]}%
                          </span>
                        </div>
                        <div className="h-3 w-full overflow-hidden rounded-full bg-canvas flex">
                          <div
                            className="bg-lime transition-all duration-500"
                            style={{ width: `${probEntries[0][1]}%` }}
                          />
                          <div
                            className="bg-cyan transition-all duration-500"
                            style={{ width: `${probEntries[1][1]}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-ink-muted">
                          <span>Estimated edge: {prediction.predictedWinner}</span>
                          <span>Prediction confidence: {prediction.confidence}</span>
                        </div>
                      </div>
                    ) : prediction.projectedTotal ? (
                      <div className="rounded-lg border border-line bg-canvas/70 p-4 space-y-1">
                        <p className="font-mono text-[10px] uppercase text-cyan">
                          Estimated 1st-innings projection
                        </p>
                        <p className="font-broadcast text-3xl font-extrabold text-lime tabular-nums">
                          {prediction.projectedTotal.low}–{prediction.projectedTotal.high}
                        </p>
                        <p className="text-xs text-ink-secondary">
                          {prediction.message}
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-lg border border-line bg-canvas/70 p-4 space-y-1">
                        <span className="inline-block rounded-sm bg-surface-elevated px-2 py-0.5 font-mono text-[10px] text-ink-muted uppercase">
                          Data unavailable
                        </span>
                        <p className="text-sm font-semibold text-white">
                          {prediction.message}
                        </p>
                      </div>
                    )}

                    {prediction.explanation &&
                      prediction.explanation !== prediction.message && (
                        <p className="text-xs text-ink-secondary leading-relaxed">
                          {prediction.explanation}
                        </p>
                      )}

                    {prediction.factors?.length > 0 && (
                      <ul className="space-y-1 text-xs text-ink-secondary list-disc list-inside">
                        {prediction.factors.map((f) => (
                          <li key={f}>{f}</li>
                        ))}
                      </ul>
                    )}

                    <div className="pt-2 border-t border-line flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
                      <span>{prediction.disclaimer}</span>
                      <span className="font-mono">
                        Data completeness: {prediction.dataCompleteness?.score || "—"}
                      </span>
                    </div>
                  </div>
                ) : null}
              </section>

              <section className="relative overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-[#102644] via-surface to-[#0c1a2e] p-5 sm:p-6 space-y-4 shadow-[0_10px_28px_rgba(3,9,20,0.4)]">
                <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-cyan to-lime" />
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-cyan" />
                    <h2 className="text-base font-bold text-white">
                      AI Match Analysis
                    </h2>
                  </div>
                  {analysis && (
                    <AiBadge
                      source={analysis.aiSource}
                      errorCode={analysis.aiErrorCode}
                    />
                  )}
                </div>

                {aiLoading && !analysis ? (
                  <p className="text-xs text-ink-muted">Generating match analysis...</p>
                ) : analysis ? (
                  <div className="space-y-3 text-xs leading-relaxed">
                    <p className="text-sm text-white">{analysis.analysis.summary}</p>
                    <div className="grid grid-cols-1 gap-2.5">
                      <div className="rounded-lg bg-canvas/60 border border-line p-3">
                        <p className="font-mono text-[10px] uppercase text-lime mb-1">
                          Batting Position
                        </p>
                        <p className="text-ink-secondary">
                          {analysis.analysis.battingPosition}
                        </p>
                      </div>
                      <div className="rounded-lg bg-canvas/60 border border-line p-3">
                        <p className="font-mono text-[10px] uppercase text-cyan mb-1">
                          Bowling &amp; Pressure
                        </p>
                        <p className="text-ink-secondary">
                          {analysis.analysis.pressure} {analysis.analysis.bowlingPosition}
                        </p>
                      </div>
                      <div className="rounded-lg bg-canvas/60 border border-line p-3">
                        <p className="font-mono text-[10px] uppercase text-ink-muted mb-1">
                          Turning Points
                        </p>
                        <p className="text-ink-muted">
                          {analysis.analysis.turningPoints}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : null}
              </section>
            </div>

            {/* Real Ask the Match powered by Gemini + CricketData Fact Sheet */}
            <AskMatchPanel
              matchId={match.id}
              askFn={askRealMatchQuestion}
              suggestions={REAL_MATCH_SUGGESTIONS}
            />

            <section className="rounded-xl border border-line bg-surface p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Info className="h-4 w-4 text-cyan shrink-0" />
                Data Unavailable From Provider
              </div>
              <p className="text-xs text-ink-secondary leading-relaxed">
                Only verified fields returned by CricketData are shown. Ball-by-ball
                commentary, batting &amp; bowling scorecards, individual player
                statistics, fall of wickets, partnerships, and historical team
                form are not included in the summary feed and are never invented.
              </p>
            </section>
          </>
        ) : null}
      </div>
    </div>
  );
}
