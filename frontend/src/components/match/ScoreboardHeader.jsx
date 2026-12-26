import { Clock, WifiOff } from "lucide-react";
import stadiumBg from "../../assets/images/match-wankhede.webp";
import { useLanguage } from "../../context/LanguageContext.jsx";
import { formatOfflineTimestamp } from "../../services/offlineScorecard.js";
import { WicketAlertsPanel } from "../WicketAlertsPanel.jsx";

function playerInitials(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function PlayerAvatar({ name, team, size = "md" }) {
  const isIndia = team === "India";
  const bg = isIndia
    ? "from-[#1d4ed8] to-[#0284c7] border-[#38bdf8]/60"
    : team === "Australia"
      ? "from-[#15803d] to-[#ca8a04] border-[#facc15]/60"
      : "from-[#203B68] to-[#7655D9] border-[#35D5E8]/50";
  const dim =
    size === "lg"
      ? "h-11 w-11 text-sm"
      : size === "sm"
        ? "h-7 w-7 text-[10px]"
        : "h-9 w-9 text-xs";
  return (
    <span
      className={`inline-flex ${dim} shrink-0 items-center justify-center rounded-full border bg-gradient-to-br ${bg} font-mono font-extrabold text-white shadow`}
      aria-hidden="true"
    >
      {playerInitials(name)}
    </span>
  );
}

export function CountryFlag({ team, size = "lg" }) {
  const dim = size === "lg" ? "h-14 w-20 sm:h-16 sm:w-24" : "h-10 w-14";

  if (team === "India") {
    return (
      <div
        className={`${dim} shrink-0 overflow-hidden rounded-xl border-2 border-[#38bdf8]/60 shadow-lg bg-white`}
        role="img"
        aria-label="India flag"
      >
        <svg viewBox="0 0 90 60" className="h-full w-full">
          <rect width="90" height="20" y="0" fill="#FF9933" />
          <rect width="90" height="20" y="20" fill="#FFFFFF" />
          <rect width="90" height="20" y="40" fill="#138808" />
          <circle cx="45" cy="30" r="7" fill="none" stroke="#000080" strokeWidth="1.8" />
          <circle cx="45" cy="30" r="2" fill="#000080" />
        </svg>
      </div>
    );
  }

  if (team === "Australia") {
    return (
      <div
        className={`${dim} shrink-0 overflow-hidden rounded-xl border-2 border-[#facc15]/60 shadow-lg bg-[#012169]`}
        role="img"
        aria-label="Australia flag"
      >
        <svg viewBox="0 0 90 60" className="h-full w-full">
          <rect width="90" height="60" fill="#012169" />
          {/* Canton */}
          <rect width="45" height="30" fill="#012169" />
          <path d="M0,0 L45,30 M45,0 L0,30" stroke="#FFFFFF" strokeWidth="6" />
          <path d="M0,0 L45,30 M45,0 L0,30" stroke="#C8102E" strokeWidth="2.5" />
          <path d="M22.5,0 V30 M0,15 H45" stroke="#FFFFFF" strokeWidth="9" />
          <path d="M22.5,0 V30 M0,15 H45" stroke="#C8102E" strokeWidth="5" />
          {/* Stars */}
          <circle cx="22.5" cy="45" r="4.5" fill="#FFFFFF" />
          <circle cx="66" cy="14" r="2.8" fill="#FFFFFF" />
          <circle cx="77" cy="24" r="2.6" fill="#FFFFFF" />
          <circle cx="67" cy="35" r="2.8" fill="#FFFFFF" />
          <circle cx="57" cy="26" r="2.4" fill="#FFFFFF" />
          <circle cx="73" cy="44" r="2.2" fill="#FFFFFF" />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`${dim} shrink-0 flex items-center justify-center rounded-xl border-2 border-[#35D5E8]/50 bg-[#203B68] font-broadcast text-xl font-extrabold text-white`}
    >
      {String(team || "TM").slice(0, 3).toUpperCase()}
    </div>
  );
}

function getBallClass(label) {
  if (label === "W" || String(label).includes("+W")) {
    return "bg-[#FF713D] text-white font-extrabold ring-1 ring-[#FF713D]/60";
  }
  if (label === "6") {
    return "bg-[#B7F34A] text-[#101B35] font-extrabold ring-1 ring-[#B7F34A]/60";
  }
  if (label === "4") {
    return "bg-[#35D5E8] text-[#101B35] font-extrabold ring-1 ring-[#35D5E8]/60";
  }
  if (String(label).includes("Wd") || String(label).includes("Nb")) {
    return "bg-[#F2B544] text-[#101B35] font-extrabold";
  }
  return "bg-white/12 text-white ring-1 ring-white/15";
}

function ConnectionPill({ status, isOffline = false, t }) {
  if (isOffline) {
    return (
      <span
        role="status"
        className="inline-flex items-center gap-1.5 rounded-full bg-amber/20 border border-amber/60 px-3 py-1 font-mono text-[11px] font-bold text-amber uppercase"
      >
        <WifiOff className="h-3 w-3" aria-hidden="true" />
        Offline
      </span>
    );
  }
  if (status === "connected") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#101B35]/80 border border-[#B7F34A]/50 px-3 py-1 font-mono text-[11px] font-bold text-[#B7F34A]">
        <span className="h-2 w-2 rounded-full bg-[#B7F34A] animate-pulse-live" aria-hidden="true" />
        {t("status.connected")}
      </span>
    );
  }
  if (status === "reconnecting") {
    return (
      <span
        role="status"
        className="inline-flex items-center gap-1.5 rounded-full bg-[#101B35]/80 border border-[#F2B544]/50 px-3 py-1 font-mono text-[11px] font-semibold text-[#F2B544]"
      >
        <span className="h-2 w-2 rounded-full bg-[#F2B544]" aria-hidden="true" />
        {t("status.reconnecting")}
      </span>
    );
  }
  if (status === "disconnected") {
    return (
      <span
        role="status"
        className="inline-flex items-center gap-1.5 rounded-full bg-[#101B35]/80 border border-[#FF713D]/50 px-3 py-1 font-mono text-[11px] font-semibold text-[#FF713D]"
      >
        <span className="h-2 w-2 rounded-full bg-[#FF713D]" aria-hidden="true" />
        {t("status.disconnected")}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#101B35]/80 border border-white/15 px-3 py-1 font-mono text-[11px] text-[#C3CEE0]">
      {t("status.connecting")}
    </span>
  );
}

export function ScoreboardHeader({
  scoreboard,
  connectionStatus = "connecting",
  isOffline = false,
  lastUpdatedAt = null,
  matchId = "demo",
}) {
  const { t, locale } = useLanguage();
  if (!scoreboard) return null;

  const activeBatters = Object.values(scoreboard.batters || {}).filter(
    (b) =>
      !b.out &&
      (b.name === scoreboard.striker || b.name === scoreboard.nonStriker)
  );
  const currentBowler = scoreboard.currentBowler
    ? scoreboard.bowlers?.[scoreboard.currentBowler] || null
    : null;
  const oversLimit = scoreboard.oversLimit ?? 20;

  return (
    <section className="relative overflow-hidden rounded-3xl border border-[#35D5E8]/35 bg-[#172747] shadow-[0_18px_46px_rgba(10,18,40,0.5)]">
      <img
        src={stadiumBg}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-22"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#101B35]/94 via-[#172747]/88 to-[#203B68]/82"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#B7F34A] via-[#35D5E8] to-[#7655D9]"
        aria-hidden="true"
      />

      <div className="relative z-10 p-5 sm:p-7 space-y-5">
        {/* Top Broadcast Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {isOffline ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber px-3 py-0.5 font-mono text-[10px] font-extrabold text-[#101B35] uppercase tracking-wider">
                <WifiOff className="h-3 w-3" aria-hidden="true" />
                Offline · Saved Scorecard
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F2B544] px-3 py-0.5 font-mono text-[10px] font-extrabold text-[#101B35] uppercase tracking-wider">
                Demo Live · Simulated
              </span>
            )}
            <span className="rounded-full bg-[#35D5E8]/15 border border-[#35D5E8]/40 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#35D5E8] uppercase">
              T20 · {oversLimit} Overs
            </span>
            <span className="font-mono font-semibold text-white uppercase">
              {scoreboard.teamA} vs {scoreboard.teamB} ·{" "}
              {t("match.inningsLabel", { n: scoreboard.innings })}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <WicketAlertsPanel
              variant="scoreboard"
              matchId={matchId}
              matchLabel={`${scoreboard.teamA} vs ${scoreboard.teamB}`}
            />
            <ConnectionPill status={connectionStatus} isOffline={isOffline} t={t} />
          </div>
        </div>

        {isOffline && lastUpdatedAt && (
          <p className="inline-flex w-fit items-center gap-1.5 rounded-full border border-amber/35 bg-amber/10 px-3 py-1 font-mono text-[11px] text-[#f4d89e]">
            <Clock className="h-3 w-3 text-amber shrink-0" />
            Last updated: {formatOfflineTimestamp(lastUpdatedAt, locale)}
          </p>
        )}

        {/* Main Team vs Team Score Row */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <CountryFlag team={scoreboard.battingTeam} size="lg" />
            <div className="min-w-0">
              <p className="text-lg sm:text-xl font-extrabold text-white flex flex-wrap items-center gap-2">
                <span>{scoreboard.battingTeam}</span>
                <span className="rounded-full bg-[#B7F34A]/20 border border-[#B7F34A]/45 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#B7F34A] uppercase">
                  {scoreboard.status === "completed"
                    ? t("status.final")
                    : t("status.batting")}
                </span>
              </p>
              <div
                key={scoreboard.lastSeq}
                className="flex items-baseline gap-3 tabular-nums animate-score-pop mt-1"
              >
                <span className="font-broadcast text-5xl sm:text-7xl font-extrabold leading-none text-[#B7F34A]">
                  {scoreboard.runs}/{scoreboard.wickets}
                </span>
                <span className="font-mono text-base sm:text-lg font-semibold text-white/90">
                  ({scoreboard.overs} / {oversLimit} ov)
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 sm:text-right">
            <div>
              <p className="font-mono uppercase text-[10px] text-[#C3CEE0]">
                {t("status.bowling")}
              </p>
              <p className="text-lg sm:text-xl font-extrabold text-white">
                {scoreboard.bowlingTeam}
              </p>
            </div>
            <CountryFlag team={scoreboard.bowlingTeam} size="sm" />
          </div>
        </div>

        {/* Rates, Target, Partnership & Last 6 Balls */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-4 border-t border-white/12">
          <div className="space-y-1">
            {scoreboard.result ? (
              <p className="text-base sm:text-lg font-extrabold text-[#F2B544]">
                {scoreboard.result}
              </p>
            ) : scoreboard.innings === 2 && scoreboard.target !== null ? (
              <p className="text-base sm:text-lg font-extrabold text-[#F2B544]">
                {t("match.targetLine", {
                  target: scoreboard.target,
                  runs: scoreboard.runsRequired,
                  balls: scoreboard.ballsRemaining,
                })}
              </p>
            ) : (
              <p className="text-sm sm:text-base font-semibold text-white">
                {scoreboard.battingTeam} setting the target · {oversLimit}-over simulated T20
              </p>
            )}
            <p className="font-mono text-xs sm:text-sm text-[#DCE6F5] tabular-nums">
              CRR <strong className="text-white">{scoreboard.runRate}</strong>
              {scoreboard.requiredRunRate !== null ? (
                <>
                  {" "}
                  · RRR{" "}
                  <strong className="text-[#F2B544]">{scoreboard.requiredRunRate}</strong>
                </>
              ) : null}
              {scoreboard.partnership ? (
                <>
                  {" "}
                  · Partnership{" "}
                  <strong className="text-[#B7F34A]">
                    {scoreboard.partnership.runs} ({scoreboard.partnership.balls})
                  </strong>
                </>
              ) : null}
            </p>
          </div>

          {scoreboard.lastSixBalls?.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-2"
              aria-label="Last six deliveries"
            >
              <span className="font-mono text-[10px] uppercase text-[#C3CEE0] mr-1">
                Last 6
              </span>
              {scoreboard.lastSixBalls.map((ball, idx) => (
                <span
                  key={`${ball}-${idx}`}
                  className={`inline-flex h-9 min-w-9 px-2 items-center justify-center rounded-full font-mono text-xs sm:text-sm tabular-nums ${getBallClass(
                    ball
                  )}`}
                >
                  {ball}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* PROMINENT BATTER & BOWLER CARDS */}
        {(activeBatters.length > 0 || currentBowler) && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-2">
            {/* Batters at crease */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeBatters.map((b) => {
                const isStriker = b.name === scoreboard.striker;
                const sr = b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : "0.0";
                return (
                  <div
                    key={b.name}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 ${
                      isStriker
                        ? "border-[#B7F34A]/55 bg-[#101B35]/85"
                        : "border-white/12 bg-[#101B35]/65"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PlayerAvatar name={b.name} team={scoreboard.battingTeam} size="lg" />
                      <div className="min-w-0">
                        <p className="text-sm sm:text-base font-bold text-white truncate">
                          {b.name}
                          {isStriker && <span className="ml-1 text-[#B7F34A]">*</span>}
                        </p>
                        <p className="font-mono text-[11px] text-[#C3CEE0] tabular-nums">
                          {b.fours ?? 0}×4 · {b.sixes ?? 0}×6 · SR {sr}
                        </p>
                      </div>
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <p className="font-broadcast text-2xl sm:text-3xl font-extrabold text-[#B7F34A] leading-none">
                        {b.runs}
                      </p>
                      <p className="font-mono text-[11px] text-[#C3CEE0]">({b.balls}b)</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Current Bowler Card */}
            {currentBowler && (
              <div className="lg:col-span-5 flex items-center justify-between gap-3 rounded-2xl border border-[#35D5E8]/45 bg-[#101B35]/85 p-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <PlayerAvatar name={currentBowler.name} team={scoreboard.bowlingTeam} size="lg" />
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] font-bold uppercase text-[#35D5E8]">
                      Current Bowler
                    </p>
                    <p className="text-sm sm:text-base font-bold text-white truncate">
                      {currentBowler.name}
                    </p>
                    <p className="font-mono text-[11px] text-[#C3CEE0] tabular-nums">
                      Econ {currentBowler.economy} · M {currentBowler.maidens ?? 0}
                    </p>
                  </div>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <p className="font-broadcast text-2xl sm:text-3xl font-extrabold text-[#35D5E8] leading-none">
                    {currentBowler.wickets}/{currentBowler.runsConceded}
                  </p>
                  <p className="font-mono text-[11px] text-[#C3CEE0]">
                    {currentBowler.overs} ov
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
