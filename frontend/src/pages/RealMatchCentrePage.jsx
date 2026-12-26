import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  Clock,
  Flame,
  MapPin,
  RefreshCw,
  Shield,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AskMatchPanel } from "../components/match/AskMatchPanel.jsx";
import {
  OfflineEmptyState,
  OfflineScorecardNotice,
} from "../components/OfflineScorecardNotice.jsx";
import { ErrorView, LoadingView } from "../components/StateViews.jsx";
import { TeamCrest } from "../components/TeamCrest.jsx";
import { WicketAlertsPanel } from "../components/WicketAlertsPanel.jsx";
import {
  findVerifiedTeamLogo,
  parseMatchLabel,
  parseTournament,
  pickStadiumBackdrop,
  teamShortCode,
} from "../components/UpcomingMatchCard.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";
import {
  askRealMatchQuestion,
  fetchRealCricketAnalysis,
  fetchRealCricketMatch,
  fetchRealCricketPrediction,
  fetchRealCricketSquad,
} from "../services/api.js";
import { createLiveSocket } from "../services/liveSocket.js";
import {
  loadRealMatchDetail,
  saveRealMatchDetail,
} from "../services/offlineScorecard.js";

function parseGmtDate(dateTimeGMT) {
  if (!dateTimeGMT) return null;
  const rawIso = String(dateTimeGMT).trim();
  const body = rawIso.includes("T") ? rawIso : rawIso.replace(" ", "T");
  const iso = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(body) ? body : `${body}Z`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatLocalDateTime(dateTimeGMT, date, locale) {
  const parsed = parseGmtDate(dateTimeGMT);
  if (!parsed) return date || "";
  return `${parsed.toLocaleString(locale || "en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })} IST`;
}

function formatClockTime(isoString, locale) {
  if (!isoString) return "";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return "";
  return `${parsed.toLocaleTimeString(locale || "en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  })} IST`;
}

function statusPillMeta(cls, isStale, isOfflineSnapshot = false) {
  if (isOfflineSnapshot) {
    return {
      cls: "bg-amber text-[#101B35] font-extrabold",
      dot: null,
      labelOverride: "OFFLINE",
    };
  }
  if (cls === "LIVE" && !isStale) {
    return {
      cls: "bg-lime text-canvas font-extrabold shadow-[0_0_18px_rgba(182,240,66,0.4)]",
      dot: "bg-canvas animate-pulse-live",
      labelKey: "status.LIVE",
    };
  }
  if (cls === "LIVE" && isStale) {
    return {
      cls: "bg-amber/20 text-amber border border-amber/40 font-bold",
      dot: "bg-amber",
      labelKey: "status.DELAYED",
    };
  }
  if (cls === "DELAYED") {
    return {
      cls: "bg-amber/20 text-amber border border-amber/40 font-bold",
      dot: "bg-amber",
      labelKey: "status.DELAYED",
    };
  }
  if (cls === "UPCOMING") {
    return {
      cls: "bg-cyan/15 text-cyan border border-cyan/35 font-bold",
      dot: null,
      labelKey: "status.UPCOMING",
    };
  }
  if (cls === "COMPLETED") {
    return {
      cls: "bg-white/15 text-white border border-white/20 font-bold",
      dot: null,
      labelKey: "status.COMPLETED",
    };
  }
  return {
    cls: "bg-surface-elevated text-amber border border-amber/25 font-semibold",
    dot: null,
    labelKey: "status.UNKNOWN",
  };
}

function capitalizeTeam(raw = "") {
  return String(raw || "")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function findTeamScore(scores = [], teamName = "") {
  const lower = String(teamName || "").toLowerCase();
  if (!lower) return null;
  return scores.find((s) => String(s?.inning || "").toLowerCase().includes(lower)) || null;
}

function AiBadge({ source, errorCode, t }) {
  if (source === "gemini") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-lime px-2.5 py-0.5 font-mono text-[10px] font-bold text-canvas uppercase">
        <Sparkles className="h-3 w-3" />
        {t("match.geminiAnalysis")}
      </span>
    );
  }
  if (errorCode === "quota_exceeded") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber/15 border border-amber/35 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-amber uppercase">
        {t("match.fallbackShort")}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-cyan/15 border border-cyan/30 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-cyan uppercase">
      {t("match.matchFacts")}
    </span>
  );
}

function BroadcastTeamVisual({ teamName, teamInfo, accentClass, glowClass }) {
  const [imgFailed, setImgFailed] = useState(false);
  const logoUrl = findVerifiedTeamLogo(teamName, teamInfo);

  if (logoUrl && !imgFailed) {
    return (
      <div
        className={`h-24 w-24 sm:h-28 sm:w-28 rounded-3xl p-2 bg-white/95 border-2 overflow-hidden flex items-center justify-center ${accentClass} ${glowClass}`}
      >
        <img
          src={logoUrl}
          alt={`${teamName} logo`}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain rounded-2xl"
        />
      </div>
    );
  }

  return (
    <div
      className={`h-24 w-24 sm:h-28 sm:w-28 rounded-3xl bg-gradient-to-br from-[#132b50] to-[#08172d] border-2 flex items-center justify-center ${accentClass} ${glowClass}`}
    >
      <TeamCrest code={teamShortCode(teamName, teamInfo)} size="lg" />
    </div>
  );
}

function VerifiedPlayerAvatar({ player }) {
  const [failed, setFailed] = useState(false);
  if (!player?.img || failed) return null;
  return (
    <div className="shrink-0 w-24 rounded-2xl border border-white/12 bg-[#0a1b34]/85 p-2 text-center space-y-1.5">
      <div className="mx-auto h-14 w-14 overflow-hidden rounded-full border border-cyan/40 bg-surface-elevated">
        <img
          src={player.img}
          alt={player.name}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
      <p className="text-[11px] font-semibold text-white truncate">{player.name}</p>
      {player.role && (
        <p className="text-[9px] font-mono uppercase text-cyan truncate">{player.role}</p>
      )}
    </div>
  );
}

export function RealMatchCentrePage() {
  const { matchId } = useParams();
  const { t, lang, locale } = useLanguage();
  const [match, setMatch] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [prediction, setPrediction] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [squadPlayersWithPhotos, setSquadPlayersWithPhotos] = useState([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [isOfflineSnapshot, setIsOfflineSnapshot] = useState(false);
  const [savedSnapshotAt, setSavedSnapshotAt] = useState(null);

  const loadAi = useCallback(
    async (signal) => {
      setAiLoading(true);
      try {
        const [predRes, analRes] = await Promise.allSettled([
          fetchRealCricketPrediction(matchId, signal, lang),
          fetchRealCricketAnalysis(matchId, signal, lang),
        ]);
        if (signal?.aborted) return;
        if (predRes.status === "fulfilled") setPrediction(predRes.value);
        if (analRes.status === "fulfilled") setAnalysis(analRes.value);
      } finally {
        if (!signal?.aborted) setAiLoading(false);
      }
    },
    [matchId, lang]
  );

  const load = useCallback(
    async (signal, { refresh = false } = {}) => {
      if (refresh) setRefreshing(true);
      else setLoading(true);
      setError("");

      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        const saved = loadRealMatchDetail(matchId);
        if (saved?.match) {
          setMatch(saved.match);
          setLastUpdated(saved.lastUpdated || saved.savedAt);
          setSavedSnapshotAt(saved.savedAt || saved.lastUpdated);
          setIsOfflineSnapshot(true);
        } else {
          setIsOfflineSnapshot(true);
          setError("No saved scorecard available offline for this match.");
        }
        setLoading(false);
        setRefreshing(false);
        return;
      }

      try {
        const res = await fetchRealCricketMatch(matchId, signal, { refresh });
        const nextMatch = res.match || null;
        const fetchedAt = res.lastUpdated || new Date().toISOString();
        setMatch(nextMatch);
        setLastUpdated(fetchedAt);
        setIsOfflineSnapshot(false);
        setSavedSnapshotAt(fetchedAt);
        if (nextMatch) {
          saveRealMatchDetail(matchId, {
            match: nextMatch,
            lastUpdated: fetchedAt,
          });
        }
      } catch (err) {
        if (err.name === "AbortError") return;
        const saved =
          err.code !== "CRICKET_API_QUOTA" && err.status !== 404
            ? loadRealMatchDetail(matchId)
            : null;
        if (saved?.match) {
          setMatch(saved.match);
          setLastUpdated(saved.lastUpdated || saved.savedAt);
          setSavedSnapshotAt(saved.savedAt || saved.lastUpdated);
          setIsOfflineSnapshot(true);
        } else {
          setIsOfflineSnapshot(false);
          setError(
            err.code === "CRICKET_API_QUOTA" || err.status === 429
              ? "Match updates are temporarily paused due to provider limits. Please try again in a few minutes."
              : err.status === 404
                ? "This match could not be found."
                : "Official match data is temporarily unavailable. Please try again shortly."
          );
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [matchId]
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);

    // Fetch real confirmed squad portraits ONLY if provider exposes hasSquad
    fetchRealCricketSquad(matchId, controller.signal)
      .then((res) => {
        if (res?.announced && Array.isArray(res.squads)) {
          const players = res.squads
            .flatMap((s) => s.players || [])
            .filter((p) => p?.img && !/icon512/i.test(p.img))
            .slice(0, 10);
          setSquadPlayersWithPhotos(players);
        } else {
          setSquadPlayersWithPhotos([]);
        }
      })
      .catch(() => setSquadPlayersWithPhotos([]));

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
            setMatch((prev) => {
              const merged = {
                ...found,
                tossWinner: found.tossWinner || prev?.tossWinner || null,
                tossChoice: found.tossChoice || prev?.tossChoice || null,
                freshness: found.freshness || prev?.freshness || null,
                scorecard: found.scorecard || prev?.scorecard || null,
              };
              saveRealMatchDetail(matchId, {
                match: merged,
                lastUpdated: event.lastUpdated || new Date().toISOString(),
              });
              return merged;
            });
            setIsOfflineSnapshot(false);
            if (event.lastUpdated) setLastUpdated(event.lastUpdated);
          }
        }
      },
    });
    if (typeof navigator === "undefined" || navigator.onLine !== false) {
      socket.connect();
    }

    function handleOnline() {
      load(undefined, { refresh: true });
      socket.reconnectNow?.();
    }
    function handleOffline() {
      setIsOfflineSnapshot(true);
    }

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      controller.abort();
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      socket.close();
    };
  }, [matchId, load]);

  useEffect(() => {
    if (!match?.id) return;
    const controller = new AbortController();
    loadAi(controller.signal);
    return () => controller.abort();
  }, [match?.id, loadAi]);

  const calcs = prediction?.metrics || analysis?.calculations || null;
  const probEntries = prediction?.winProbability
    ? Object.entries(prediction.winProbability)
    : [];

  const adaptiveSuggestions = useMemo(() => {
    if (match?.classification === "COMPLETED") return t("ask.realSuggestionsCompleted");
    if (match?.classification === "UPCOMING") return t("ask.realSuggestionsUpcoming");
    if (calcs?.isChaseInProgress) return t("ask.realSuggestionsChase");
    return t("ask.realSuggestions");
  }, [match?.classification, calcs?.isChaseInProgress, t]);

  const confidenceLabel =
    prediction?.confidence === "high"
      ? t("match.confidenceHigh")
      : prediction?.confidence === "moderate"
        ? t("match.confidenceModerate")
        : t("match.confidenceLow");

  const backdrop = pickStadiumBackdrop(match?.id || "");
  const tournament = parseTournament(match?.name || "");
  const matchLabel = parseMatchLabel(match?.name || "");
  const freshness = match?.freshness || null;
  const isStale = Boolean(freshness?.isDataStale) || isOfflineSnapshot;
  const pill = statusPillMeta(match?.classification, isStale, isOfflineSnapshot);

  const scores = Array.isArray(match?.scores) ? match.scores : [];
  const team1 = match?.teams?.[0] || "Team 1";
  const team2 = match?.teams?.[1] || "Team 2";
  const score1 = findTeamScore(scores, team1);
  const score2 = findTeamScore(scores, team2);
  const activeScore = scores.length > 0 ? scores[scores.length - 1] : null;
  const isTeam1Batting =
    match?.classification === "LIVE" &&
    calcs?.battingTeam?.toLowerCase() === team1.toLowerCase();
  const isTeam2Batting =
    match?.classification === "LIVE" &&
    calcs?.battingTeam?.toLowerCase() === team2.toLowerCase();

  const tossText =
    match?.tossWinner && match?.tossChoice
      ? t("match.tossWonChoice", {
          team: capitalizeTeam(match.tossWinner),
          choice:
            match.tossChoice === "bat" ? t("match.tossBat") : t("match.tossBowl"),
        })
      : null;

  const staleMessage = useMemo(() => {
    if (!isStale) return null;
    if (freshness.staleReason === "past_expected_duration") {
      return t("match.stalePastDuration", {
        mins: freshness.elapsedMinutesSinceStart ?? 0,
      });
    }
    if (freshness.staleReason === "no_score_updates") {
      return t("match.staleNoUpdates", {
        mins: freshness.scoreAgeMinutes ?? 0,
      });
    }
    if (freshness.staleReason === "cached_error") {
      return t("match.staleCachedError");
    }
    if (freshness.staleReason === "provider_delayed") {
      return t("match.staleProviderDelayed");
    }
    return null;
  }, [freshness, isStale, t]);

  return (
    <div className="bg-canvas text-ink">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6">
        {/* Top Navigation Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan hover:text-lime transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t("match.backToMatches")}
          </Link>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => {
              load(undefined, { refresh: true });
              loadAi();
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-surface px-4 py-1.5 text-xs font-semibold text-white hover:border-lime hover:text-lime disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? t("match.refreshing") : t("home.refresh")}
          </button>
        </div>

        {loading && !match ? (
          <LoadingView message={t("match.loadingMatchDetails")} />
        ) : isOfflineSnapshot && !match ? (
          <OfflineEmptyState onRetry={() => load(undefined, { refresh: true })} />
        ) : error && !match ? (
          <ErrorView message={error} onRetry={() => load()} />
        ) : match ? (
          <>
            {isOfflineSnapshot && (
              <OfflineScorecardNotice
                savedAt={savedSnapshotAt || lastUpdated}
                isSyncing={refreshing}
                locale={locale}
                label="Saved Official Scorecard"
                onRetry={() => {
                  load(undefined, { refresh: true });
                  loadAi();
                }}
              />
            )}

            {/* 1. MAIN BROADCAST VS SCOREBOARD (Hero Section) */}
            <section
              id="scoreboard"
              className="relative overflow-hidden rounded-3xl border border-cyan/25 bg-[#091a34] shadow-[0_22px_58px_rgba(2,8,20,0.7)]"
            >
              <img
                src={backdrop.src}
                alt={backdrop.alt}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40"
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#061836]/92 via-[#0e2d5c]/80 to-[#081d30]/94"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-lime via-cyan to-[#3b82f6]"
                aria-hidden="true"
              />

              <div className="relative z-10 p-5 sm:p-8 lg:p-10 space-y-7">
                {/* Top Broadcast Header */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    {match.matchType && (
                      <span className="rounded-full bg-lime px-3 py-0.5 font-mono text-[10px] font-extrabold text-canvas uppercase">
                        {match.matchType.toUpperCase()}
                      </span>
                    )}
                    {matchLabel && (
                      <span className="rounded-full bg-white/12 border border-white/20 px-3 py-0.5 text-[11px] font-semibold text-white">
                        {matchLabel}
                      </span>
                    )}
                    {tournament && (
                      <span className="text-xs sm:text-sm font-semibold text-cyan truncate max-w-[260px] sm:max-w-lg">
                        {tournament}
                      </span>
                    )}
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 font-mono text-[11px] tracking-wider uppercase ${pill.cls}`}
                  >
                    {pill.dot && <span className={`h-2 w-2 rounded-full ${pill.dot}`} />}
                    {pill.labelOverride || t(pill.labelKey)}
                  </span>
                </div>

                {/* TEAM 1  ---  VS  ---  TEAM 2 BROADCAST HERO */}
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-6 sm:gap-4 lg:gap-8 rounded-2xl border border-white/12 bg-[#061428]/65 p-5 sm:p-7 backdrop-blur-sm">
                  {/* TEAM 1 */}
                  <div className="flex flex-col items-center text-center gap-2.5 min-w-0">
                    <BroadcastTeamVisual
                      teamName={team1}
                      teamInfo={match.teamInfo}
                      accentClass={isTeam1Batting ? "border-lime" : "border-lime/65"}
                      glowClass={
                        isTeam1Batting
                          ? "shadow-[0_0_28px_rgba(182,240,66,0.3)]"
                          : "shadow-[0_8px_24px_rgba(2,8,20,0.45)]"
                      }
                    />
                    <div className="space-y-1 min-w-0">
                      <p className="text-base sm:text-xl font-extrabold text-white leading-tight break-words">
                        {team1}
                      </p>
                      {isTeam1Batting && (
                        <span className="inline-block rounded-full bg-lime/15 border border-lime/40 px-2.5 py-0.5 font-mono text-[10px] font-bold text-lime uppercase">
                          {t("status.batting")}
                        </span>
                      )}
                    </div>
                    {score1 ? (
                      <div className="tabular-nums space-y-0.5">
                        <p className="font-broadcast text-5xl sm:text-6xl font-extrabold text-lime leading-none tracking-tight">
                          {score1.runs ?? "—"}
                          {score1.wickets !== null && score1.wickets !== undefined
                            ? `/${score1.wickets}`
                            : ""}
                        </p>
                        {score1.overs !== null && score1.overs !== undefined && (
                          <p className="font-mono text-xs sm:text-sm font-semibold text-white/80">
                            {score1.overs} ov
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="font-mono text-xs text-ink-muted pt-1">
                        {t("match.yetToBat")}
                      </p>
                    )}
                  </div>

                  {/* EXACT CENTER VS EMBLEM */}
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full border-2 border-cyan/50 bg-gradient-to-br from-[#1d4ed8] via-[#0ea5e9] to-[#22d3ee] shadow-[0_0_28px_rgba(56,189,248,0.4)]">
                      <span className="font-broadcast text-2xl sm:text-3xl font-black italic text-white leading-none pr-0.5">
                        VS
                      </span>
                    </div>
                    {scores.length > 0 && (
                      <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white uppercase whitespace-nowrap">
                        {scores.length >= 2
                          ? t("match.secondInnShort")
                          : t("match.firstInnShort")}
                      </span>
                    )}
                  </div>

                  {/* TEAM 2 */}
                  <div className="flex flex-col items-center text-center gap-2.5 min-w-0">
                    <BroadcastTeamVisual
                      teamName={team2}
                      teamInfo={match.teamInfo}
                      accentClass={isTeam2Batting ? "border-cyan" : "border-cyan/65"}
                      glowClass={
                        isTeam2Batting
                          ? "shadow-[0_0_28px_rgba(56,189,248,0.3)]"
                          : "shadow-[0_8px_24px_rgba(2,8,20,0.45)]"
                      }
                    />
                    <div className="space-y-1 min-w-0">
                      <p className="text-base sm:text-xl font-extrabold text-white leading-tight break-words">
                        {team2}
                      </p>
                      {isTeam2Batting && (
                        <span className="inline-block rounded-full bg-cyan/15 border border-cyan/40 px-2.5 py-0.5 font-mono text-[10px] font-bold text-cyan uppercase">
                          {t("status.batting")}
                        </span>
                      )}
                    </div>
                    {score2 ? (
                      <div className="tabular-nums space-y-0.5">
                        <p className="font-broadcast text-5xl sm:text-6xl font-extrabold text-cyan leading-none tracking-tight">
                          {score2.runs ?? "—"}
                          {score2.wickets !== null && score2.wickets !== undefined
                            ? `/${score2.wickets}`
                            : ""}
                        </p>
                        {score2.overs !== null && score2.overs !== undefined && (
                          <p className="font-mono text-xs sm:text-sm font-semibold text-white/80">
                            {score2.overs} ov
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="font-mono text-xs text-ink-muted pt-1">
                        {t("match.yetToBat")}
                      </p>
                    )}
                  </div>
                </div>

                {/* Verified Confirmed Squad Player Portraits (ONLY when provider supplies real player photos) */}
                {squadPlayersWithPhotos.length > 0 && (
                  <div className="space-y-2.5">
                    <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan">
                      <Users className="h-3.5 w-3.5" />
                      {t("match.confirmedSquadTitle")}
                    </p>
                    <div className="flex gap-2.5 overflow-x-auto pb-1">
                      {squadPlayersWithPhotos.map((player) => (
                        <VerifiedPlayerAvatar key={player.id} player={player} />
                      ))}
                    </div>
                  </div>
                )}

                {/* Symmetric 4-Tile Verified Metrics Strip */}
                {calcs &&
                  (calcs.currentRunRate !== null ||
                    calcs.target !== null ||
                    calcs.inningsCount > 0) && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {calcs.currentRunRate !== null && (
                        <div className="rounded-xl border border-cyan/25 bg-[#081c36]/85 px-4 py-3 text-center">
                          <p className="font-mono text-[10px] uppercase text-ink-muted">
                            {t("match.currentRunRate")}
                          </p>
                          <p className="font-broadcast text-2xl sm:text-3xl font-extrabold text-cyan tabular-nums">
                            {calcs.currentRunRate.toFixed(2)}
                          </p>
                        </div>
                      )}
                      {calcs.target !== null && (
                        <div className="rounded-xl border border-amber/25 bg-[#081c36]/85 px-4 py-3 text-center">
                          <p className="font-mono text-[10px] uppercase text-ink-muted">
                            {t("match.target")}
                          </p>
                          <p className="font-broadcast text-2xl sm:text-3xl font-extrabold text-amber tabular-nums">
                            {calcs.target}
                          </p>
                        </div>
                      )}
                      {calcs.requiredRunRate !== null && (
                        <div className="rounded-xl border border-coral/25 bg-[#081c36]/85 px-4 py-3 text-center">
                          <p className="font-mono text-[10px] uppercase text-ink-muted">
                            {t("match.requiredRunRate")}
                          </p>
                          <p className="font-broadcast text-2xl sm:text-3xl font-extrabold text-coral tabular-nums">
                            {calcs.requiredRunRate.toFixed(2)}
                          </p>
                        </div>
                      )}
                      {calcs.inningsCount > 0 && (
                        <div className="rounded-xl border border-lime/25 bg-[#081c36]/85 px-4 py-3 text-center">
                          <p className="font-mono text-[10px] uppercase text-ink-muted">
                            {t("match.innings")}
                          </p>
                          <p className="font-broadcast text-2xl sm:text-3xl font-extrabold text-lime tabular-nums">
                            {calcs.inningsCount}
                          </p>
                        </div>
                      )}
                      {calcs.target === null &&
                        activeScore &&
                        activeScore.wickets !== null &&
                        activeScore.wickets !== undefined && (
                          <div className="rounded-xl border border-white/15 bg-[#081c36]/85 px-4 py-3 text-center">
                            <p className="font-mono text-[10px] uppercase text-ink-muted">
                              {t("match.wicketsLeft")}
                            </p>
                            <p className="font-broadcast text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
                              {Math.max(0, 10 - activeScore.wickets)}
                            </p>
                          </div>
                        )}
                      {calcs.target === null && match.matchType && (
                        <div className="rounded-xl border border-amber/25 bg-[#081c36]/85 px-4 py-3 text-center">
                          <p className="font-mono text-[10px] uppercase text-ink-muted">
                            {t("match.format")}
                          </p>
                          <p className="font-broadcast text-2xl sm:text-3xl font-extrabold text-amber uppercase">
                            {match.matchType}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                {/* Status, Stale Notice & Venue/Time/Toss Footer */}
                <div className="space-y-3 pt-4 border-t border-white/12">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p
                      className={`text-sm sm:text-base font-bold ${
                        match.classification === "COMPLETED" ? "text-lime" : "text-amber"
                      }`}
                    >
                      {match.status}
                    </p>
                    {lastUpdated && (
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-secondary">
                        <Clock className="h-3.5 w-3.5 text-cyan" />
                        {t("match.lastChecked")}: {formatClockTime(lastUpdated, locale)}
                        {freshness?.scoreChangedAt &&
                          formatClockTime(freshness.scoreChangedAt, locale) !==
                            formatClockTime(lastUpdated, locale) && (
                            <span className="text-ink-muted">
                              · {t("match.lastScoreChange")}:{" "}
                              {formatClockTime(freshness.scoreChangedAt, locale)}
                            </span>
                          )}
                      </span>
                    )}
                  </div>

                  {staleMessage && (
                    <div
                      role="status"
                      className="flex items-start gap-2.5 rounded-xl border border-amber/35 bg-amber/10 px-4 py-2.5 text-xs text-amber"
                    >
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <div>
                        <strong className="font-bold">{t("match.staleTitle")}:</strong>{" "}
                        {staleMessage}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-ink-secondary">
                    {match.venue && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-cyan shrink-0" />
                        {match.venue}
                      </span>
                    )}
                    {(match.dateTimeGMT || match.date) && (
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5 text-lime shrink-0" />
                        {formatLocalDateTime(match.dateTimeGMT, match.date, locale)}{" "}
                        <span className="text-ink-muted">{t("upcoming.localSuffix")}</span>
                      </span>
                    )}
                    {tossText && (
                      <span className="inline-flex items-center gap-1.5 text-white/90">
                        <Trophy className="h-3.5 w-3.5 text-amber shrink-0" />
                        {tossText}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* 2. ASK THE MATCH — AI (Purple/Blue/Cyan identity) */}
            <section id="ask-the-match">
              <AskMatchPanel
                matchId={match.id}
                askFn={askRealMatchQuestion}
                suggestions={
                  Array.isArray(adaptiveSuggestions) ? adaptiveSuggestions : undefined
                }
              />
            </section>

            {/* 3. MATCH PREDICTION (Blue/Lime/Cyan identity) */}
            <section
              id="prediction"
              className="relative overflow-hidden rounded-3xl border border-lime/25 bg-gradient-to-br from-[#0e263f] via-[#0e1f3a] to-[#0a162b] p-5 sm:p-7 space-y-5 shadow-[0_14px_38px_rgba(3,9,20,0.48)]"
            >
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-lime via-[#22d3ee] to-[#3b82f6]"
                aria-hidden="true"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-lime/15 border border-lime/30 text-lime">
                    <TrendingUp className="h-4 w-4" />
                  </span>
                  <h2 className="font-broadcast text-xl sm:text-2xl font-extrabold text-white uppercase tracking-wide">
                    {t("match.statisticalPrediction")}
                  </h2>
                </div>
                {prediction && (
                  <AiBadge
                    source={prediction.aiSource}
                    errorCode={prediction.aiErrorCode}
                    t={t}
                  />
                )}
              </div>

              {aiLoading && !prediction ? (
                <p className="text-xs text-ink-muted">{t("match.evaluatingData")}</p>
              ) : prediction ? (
                <div className="space-y-4">
                  {prediction.stage === "COMPLETED" ? (
                    <div className="rounded-2xl border border-lime/25 bg-lime/5 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="space-y-1">
                        <p className="font-mono text-[10px] font-bold uppercase text-lime">
                          {t("match.officialResult")}
                        </p>
                        <p className="text-lg font-extrabold text-white">
                          {prediction.finalResult}
                        </p>
                      </div>
                      <span className="text-xs text-ink-secondary sm:text-right max-w-xs">
                        {t("match.completedNoPredict")}
                      </span>
                    </div>
                  ) : probEntries.length === 2 ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-3 items-end">
                        <div>
                          <p className="text-xs font-semibold text-ink-secondary truncate">
                            {probEntries[0][0]}
                          </p>
                          <p className="font-broadcast text-4xl font-extrabold text-lime tabular-nums leading-none mt-1">
                            {probEntries[0][1]}%
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-semibold text-ink-secondary truncate">
                            {probEntries[1][0]}
                          </p>
                          <p className="font-broadcast text-4xl font-extrabold text-cyan tabular-nums leading-none mt-1">
                            {probEntries[1][1]}%
                          </p>
                        </div>
                      </div>
                      <div className="h-4 w-full overflow-hidden rounded-full bg-[#061124] flex border border-white/10">
                        <div
                          className="bg-gradient-to-r from-[#8bd61f] to-lime transition-all duration-700"
                          style={{ width: `${probEntries[0][1]}%` }}
                        />
                        <div
                          className="bg-gradient-to-r from-cyan to-[#3b82f6] transition-all duration-700"
                          style={{ width: `${probEntries[1][1]}%` }}
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="rounded-full bg-lime/15 border border-lime/30 px-3 py-1 font-semibold text-lime">
                          {t("match.estimatedEdge")} {prediction.predictedWinner}
                        </span>
                        <span className="font-mono text-ink-secondary">
                          {t("match.confidenceLabel")}{" "}
                          <strong className="text-white uppercase">{confidenceLabel}</strong>
                        </span>
                      </div>
                    </div>
                  ) : prediction.projectedTotal ? (
                    <div className="rounded-2xl border border-cyan/25 bg-[#081a32]/85 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div>
                        <p className="font-mono text-[10px] font-bold uppercase text-cyan mb-1">
                          {t("match.firstInnProjection")}
                        </p>
                        <p className="font-broadcast text-4xl sm:text-5xl font-extrabold text-lime tabular-nums leading-none">
                          {prediction.projectedTotal.low}–{prediction.projectedTotal.high}
                        </p>
                      </div>
                      <div className="space-y-1 max-w-sm">
                        <span className="inline-block rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[10px] text-white uppercase">
                          {t("match.confidenceLabel")} {confidenceLabel}
                        </span>
                        <p className="text-xs text-ink-secondary leading-relaxed">
                          {prediction.message}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#09172c] px-4 py-2.5 text-xs text-ink-secondary">
                      <Target className="h-4 w-4 text-cyan shrink-0" />
                      {prediction.message}
                    </p>
                  )}

                  {prediction.explanation &&
                    prediction.explanation !== prediction.message && (
                      <p className="text-sm text-white/90 leading-relaxed">
                        {prediction.explanation}
                      </p>
                    )}

                  {prediction.factors?.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {prediction.factors.map((f) => (
                        <span
                          key={f}
                          className="rounded-full border border-white/12 bg-white/5 px-3 py-1 text-xs text-ink-secondary"
                        >
                          {f}
                        </span>
                      ))}
                    </div>
                  )}

                  <p className="pt-2 border-t border-white/10 text-[11px] text-ink-muted">
                    {prediction.disclaimer}
                  </p>
                </div>
              ) : null}
            </section>

            {/* 4. AI MATCH ANALYSIS (Orange/Blue/Amber distinct insights layout) */}
            <section
              id="analysis"
              className="relative overflow-hidden rounded-3xl border border-amber/20 bg-gradient-to-br from-[#19213c] via-[#101c34] to-[#0a1628] p-5 sm:p-7 space-y-5 shadow-[0_14px_38px_rgba(3,9,20,0.48)]"
            >
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#f97316] via-amber to-cyan"
                aria-hidden="true"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber/15 border border-amber/30 text-amber">
                    <Activity className="h-4 w-4" />
                  </span>
                  <h2 className="font-broadcast text-xl sm:text-2xl font-extrabold text-white uppercase tracking-wide">
                    {t("match.aiAnalysis")}
                  </h2>
                </div>
                {analysis && (
                  <AiBadge
                    source={analysis.aiSource}
                    errorCode={analysis.aiErrorCode}
                    t={t}
                  />
                )}
              </div>

              {aiLoading && !analysis ? (
                <p className="text-xs text-ink-muted">{t("match.generatingAnalysis")}</p>
              ) : analysis ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm leading-relaxed">
                  <div className="rounded-2xl border border-[#3b82f6]/35 bg-[#112a52]/55 p-4 space-y-2">
                    <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase text-cyan">
                      <Flame className="h-3.5 w-3.5" />
                      {t("match.matchSituation")}
                    </div>
                    <p className="text-white/95">{analysis.analysis.summary}</p>
                  </div>

                  {analysis.analysis.battingPosition && (
                    <div className="rounded-2xl border border-lime/30 bg-[#123030]/50 p-4 space-y-2">
                      <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase text-lime">
                        <TrendingUp className="h-3.5 w-3.5" />
                        {t("match.battingPerf")}
                      </div>
                      <p className="text-ink-secondary">{analysis.analysis.battingPosition}</p>
                    </div>
                  )}

                  {(analysis.analysis.pressure || analysis.analysis.bowlingPosition) && (
                    <div className="rounded-2xl border border-[#f97316]/30 bg-[#311f28]/45 p-4 space-y-2">
                      <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase text-amber">
                        <Shield className="h-3.5 w-3.5" />
                        {t("match.bowlingPerf")}
                      </div>
                      <p className="text-ink-secondary">
                        {[analysis.analysis.pressure, analysis.analysis.bowlingPosition]
                          .filter(Boolean)
                          .join(" ")}
                      </p>
                    </div>
                  )}

                  {analysis.analysis.keyFactors?.length > 0 && (
                    <div className="rounded-2xl border border-indigo-400/25 bg-[#1d234a]/50 p-4 space-y-2">
                      <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase text-[#c4b5fd]">
                        <Sparkles className="h-3.5 w-3.5" />
                        {t("match.keyObservations")}
                      </div>
                      <ul className="space-y-1.5 text-ink-secondary list-disc list-inside">
                        {analysis.analysis.keyFactors.slice(0, 4).map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : null}
            </section>

            {/* 5. ADDITIONAL MATCH INFORMATION (Compact facts only) */}
            <WicketAlertsPanel
              matchId={match.id}
              matchLabel={match.name || `${team1} vs ${team2}`}
            />

            <section
              id="match-info"
              className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-6 space-y-4"
            >
              <h2 className="font-broadcast text-lg sm:text-xl font-extrabold text-white uppercase tracking-wide">
                {t("match.matchInfo")}
              </h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                {tournament && (
                  <div className="rounded-xl bg-canvas/55 border border-line p-3.5 space-y-1">
                    <dt className="font-mono text-[10px] uppercase text-ink-muted">
                      {t("match.tournament")}
                    </dt>
                    <dd className="font-semibold text-white">{tournament}</dd>
                  </div>
                )}
                {match.matchType && (
                  <div className="rounded-xl bg-canvas/55 border border-line p-3.5 space-y-1">
                    <dt className="font-mono text-[10px] uppercase text-ink-muted">
                      {t("match.format")}
                    </dt>
                    <dd className="font-semibold text-white uppercase">
                      {match.matchType}
                    </dd>
                  </div>
                )}
                {match.venue && (
                  <div className="rounded-xl bg-canvas/55 border border-line p-3.5 space-y-1">
                    <dt className="font-mono text-[10px] uppercase text-ink-muted">
                      {t("match.venue")}
                    </dt>
                    <dd className="font-semibold text-white">{match.venue}</dd>
                  </div>
                )}
                {(match.dateTimeGMT || match.date) && (
                  <div className="rounded-xl bg-canvas/55 border border-line p-3.5 space-y-1">
                    <dt className="font-mono text-[10px] uppercase text-ink-muted">
                      {t("match.startTime")}
                    </dt>
                    <dd className="font-semibold text-white">
                      {formatLocalDateTime(match.dateTimeGMT, match.date, locale)}{" "}
                      <span className="text-ink-muted font-normal">
                        {t("upcoming.localSuffix")}
                      </span>
                    </dd>
                  </div>
                )}
                {tossText && (
                  <div className="rounded-xl bg-canvas/55 border border-line p-3.5 space-y-1">
                    <dt className="font-mono text-[10px] uppercase text-ink-muted">
                      {t("match.toss")}
                    </dt>
                    <dd className="font-semibold text-white">{tossText}</dd>
                  </div>
                )}
                {lastUpdated && (
                  <div className="rounded-xl bg-canvas/55 border border-line p-3.5 space-y-1">
                    <dt className="font-mono text-[10px] uppercase text-ink-muted">
                      {t("match.lastChecked")}
                    </dt>
                    <dd className="font-mono font-semibold text-cyan">
                      {formatClockTime(lastUpdated, locale)}
                    </dd>
                  </div>
                )}
              </dl>
            </section>

            {/* Real Provider Scorecard (rendered only when verified innings data exists) */}
            {Array.isArray(match.scorecard?.innings) && match.scorecard.innings.length > 0 && (
              <section
                id="provider-scorecard"
                className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                  <h2 className="font-broadcast text-2xl font-extrabold text-white uppercase">
                    Official Scorecard
                  </h2>
                  {isOfflineSnapshot && (
                    <span className="inline-flex items-center rounded-full bg-amber px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#101B35] uppercase tracking-wider">
                      Offline · Saved
                    </span>
                  )}
                </div>

                {match.scorecard.innings.map((inn) => (
                  <div key={inn.inning} className="space-y-4">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-bold text-white">
                        Innings {inn.inning}
                      </span>
                      <span className="font-mono text-xs text-lime tabular-nums">
                        {inn.battingRuns !== null ? `${inn.battingRuns} runs` : ""}
                        {inn.extras !== null ? ` · Extras: ${inn.extras}` : ""}
                      </span>
                    </div>

                    {inn.batting?.length > 0 && (
                      <div className="overflow-x-auto rounded-xl border border-line">
                        <table className="w-full text-left text-xs tabular-nums">
                          <thead className="bg-surface-elevated text-ink-muted font-mono uppercase text-[10px]">
                            <tr>
                              <th className="px-3 py-2">Batter</th>
                              <th className="px-2 py-2 text-right">R</th>
                              <th className="px-2 py-2 text-right">B</th>
                              <th className="px-2 py-2 text-right">4s</th>
                              <th className="px-2 py-2 text-right">6s</th>
                              <th className="px-3 py-2 text-right">SR</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line">
                            {inn.batting.map((b, idx) => (
                              <tr key={`${b.name}-${idx}`} className="bg-canvas/40">
                                <td className="px-3 py-2">
                                  <p className="font-semibold text-white">{b.name}</p>
                                  {b.dismissal && (
                                    <p className="text-[11px] text-ink-muted">{b.dismissal}</p>
                                  )}
                                </td>
                                <td className="px-2 py-2 text-right font-bold text-lime">{b.runs}</td>
                                <td className="px-2 py-2 text-right text-ink-secondary">{b.balls}</td>
                                <td className="px-2 py-2 text-right text-ink-secondary">{b.fours}</td>
                                <td className="px-2 py-2 text-right text-ink-secondary">{b.sixes}</td>
                                <td className="px-3 py-2 text-right font-mono text-ink-secondary">{b.sr || "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {inn.bowling?.length > 0 && (
                      <div className="overflow-x-auto rounded-xl border border-line">
                        <table className="w-full text-left text-xs tabular-nums">
                          <thead className="bg-surface-elevated text-ink-muted font-mono uppercase text-[10px]">
                            <tr>
                              <th className="px-3 py-2">Bowler</th>
                              <th className="px-2 py-2 text-right">O</th>
                              <th className="px-2 py-2 text-right">M</th>
                              <th className="px-2 py-2 text-right">R</th>
                              <th className="px-2 py-2 text-right">W</th>
                              <th className="px-3 py-2 text-right">Econ</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line">
                            {inn.bowling.map((w, idx) => (
                              <tr key={`${w.name}-${idx}`} className="bg-canvas/40">
                                <td className="px-3 py-2 font-semibold text-white">{w.name}</td>
                                <td className="px-2 py-2 text-right text-ink-secondary">{w.overs ?? "—"}</td>
                                <td className="px-2 py-2 text-right text-ink-secondary">{w.maidens}</td>
                                <td className="px-2 py-2 text-right text-ink-secondary">{w.runs}</td>
                                <td className="px-2 py-2 text-right font-bold text-coral">{w.wickets}</td>
                                <td className="px-3 py-2 text-right font-mono text-ink-secondary">{w.econ ?? "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ))}
              </section>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
