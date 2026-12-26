import { AlertTriangle, ArrowUpRight, Clock, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext.jsx";
import { SafeImage } from "./SafeImage.jsx";
import {
  findVerifiedTeamLogo,
  parseTournament,
  pickStadiumBackdrop,
  teamShortCode,
} from "./UpcomingMatchCard.jsx";

function pickTeamScore(teamName, scores = [], index = 0) {
  if (!Array.isArray(scores) || scores.length === 0) return null;
  const lower = String(teamName || "").toLowerCase();
  const matched = scores.filter((s) =>
    String(s?.inning || "").toLowerCase().startsWith(lower)
  );
  if (matched.length > 0) return matched[matched.length - 1];
  return scores[index] || null;
}

function ScoreTeamBadge({ name, teamInfo, accent }) {
  const logo = findVerifiedTeamLogo(name, teamInfo);
  const code = teamShortCode(name, teamInfo);
  const ring =
    accent === "lime"
      ? "ring-lime/60 shadow-[0_0_18px_rgba(182,240,66,0.22)]"
      : "ring-cyan/60 shadow-[0_0_18px_rgba(34,211,238,0.22)]";

  if (logo) {
    return (
      <span
        className={`inline-flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5 ring-2 ${ring}`}
      >
        <SafeImage
          src={logo}
          alt={`${name} logo`}
          className="h-full w-full object-contain"
        />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#16345c] to-[#0b182e] ring-2 ${ring} font-broadcast text-xl font-extrabold text-white`}
      aria-hidden="true"
    >
      {code}
    </span>
  );
}

export function LiveScoreCard({ match, lastUpdated = null }) {
  const { locale } = useLanguage();
  const backdrop = pickStadiumBackdrop(match.id);
  const teams = match.teams?.length >= 2 ? match.teams : [match.name, ""];
  const team1 = teams[0];
  const team2 = teams[1];
  const score1 = pickTeamScore(team1, match.scores, 0);
  const score2 = team2 ? pickTeamScore(team2, match.scores, 1) : null;
  const tournament = parseTournament(match.name);
  const isStale = Boolean(match.freshness?.isDataStale);
  const currentInningIdx = match.scores?.length || 0;
  const updatedTime = match.fetchedAt || lastUpdated;
  const updatedLabel = updatedTime
    ? `${new Date(updatedTime).toLocaleTimeString(locale || "en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
      })} IST`
    : null;

  return (
    <Link
      to={`/live/${encodeURIComponent(match.id)}`}
      className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-cyan/30 bg-gradient-to-br from-[#0c2740] via-[#0d1f3c] to-[#0b2333] shadow-[0_14px_34px_rgba(3,9,20,0.5)] transition-all duration-300 hover:-translate-y-1 hover:border-lime/70 hover:shadow-[0_20px_42px_rgba(3,9,20,0.68)]"
    >
      {/* Subtle stadium atmosphere */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <SafeImage
          src={backdrop.src}
          alt=""
          className="h-full w-full opacity-22 transition-transform duration-700 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#092138]/92 via-[#0d1e3b]/90 to-[#0a2330]/95" />
        <div className="absolute -top-10 -left-10 h-40 w-40 rounded-full bg-lime/15 blur-3xl" />
        <div className="absolute -bottom-10 -right-10 h-44 w-44 rounded-full bg-cyan/18 blur-3xl" />
      </div>

      {/* Broadcast top accent bar */}
      <div
        className="relative h-1 w-full bg-gradient-to-r from-lime via-cyan to-electric"
        aria-hidden="true"
      />

      <div className="relative flex flex-1 flex-col justify-between p-5 sm:p-6 gap-5">
        {/* Header badges */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lime px-2.5 py-0.5 font-mono text-[10px] font-extrabold tracking-wider text-canvas uppercase shadow-[0_0_16px_rgba(182,240,66,0.35)]">
              <span className="h-1.5 w-1.5 rounded-full bg-canvas animate-pulse-live" />
              LIVE
            </span>
            <span className="rounded-full border border-cyan/35 bg-cyan/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-cyan uppercase">
              {match.matchType ? match.matchType.toUpperCase() : "MATCH"}
            </span>
            {currentInningIdx > 0 && (
              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] text-ink-secondary">
                Innings {currentInningIdx}
              </span>
            )}
          </div>

          {updatedLabel && (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-ink-muted">
              <Clock className="h-3 w-3 text-cyan" />
              Updated {updatedLabel}
            </span>
          )}
        </div>

        {tournament && (
          <p className="text-xs font-semibold text-cyan/95 line-clamp-1 -mt-2">
            {tournament}
          </p>
        )}

        {/* Prominent Broadcast Scoreboard Rows */}
        <div className="space-y-3 rounded-xl border border-white/12 bg-[#061121]/75 p-4 backdrop-blur-sm">
          {[
            { name: team1, score: score1, accent: "lime" },
            ...(team2 ? [{ name: team2, score: score2, accent: "cyan" }] : []),
          ].map((row, idx) => (
            <div
              key={`${row.name}-${idx}`}
              className={`flex items-center justify-between gap-3 ${
                idx === 1 ? "pt-3 border-t border-white/10" : ""
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <ScoreTeamBadge
                  name={row.name}
                  teamInfo={match.teamInfo}
                  accent={row.accent}
                />
                <div className="min-w-0">
                  <p className="text-sm sm:text-base font-extrabold text-white truncate">
                    {row.name}
                  </p>
                  <p className="font-mono text-[11px] text-ink-muted">
                    {row.score?.overs !== null && row.score?.overs !== undefined
                      ? `${row.score.overs} overs`
                      : row.score
                        ? "In play"
                        : "Yet to bat"}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-right tabular-nums">
                {row.score ? (
                  <p
                    className={`font-broadcast text-3xl sm:text-4xl font-extrabold leading-none ${
                      idx === match.scores.length - 1 ? "text-lime" : "text-white"
                    }`}
                  >
                    {row.score.runs ?? "—"}
                    {row.score.wickets !== null && row.score.wickets !== undefined
                      ? `/${row.score.wickets}`
                      : ""}
                  </p>
                ) : (
                  <p className="font-mono text-xs text-ink-muted">—</p>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Situation + Footer */}
        <div className="space-y-2.5">
          {isStale && (
            <div className="flex items-center gap-1.5 rounded-lg border border-amber/35 bg-amber/10 px-3 py-1.5 text-[11px] font-medium text-amber">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>Feed update may be delayed by provider</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <p className="text-xs sm:text-sm font-semibold text-amber line-clamp-1">
              {match.status}
            </p>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-lime/15 border border-lime/40 px-3 py-1 text-xs font-bold text-lime group-hover:bg-lime group-hover:text-canvas transition-colors">
              Match Centre
              <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </div>

          {match.venue && (
            <p className="flex items-center gap-1.5 text-xs text-ink-secondary truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-coral" />
              <span className="truncate">{match.venue}</span>
            </p>
          )}
        </div>
      </div>
    </Link>
  );
}
