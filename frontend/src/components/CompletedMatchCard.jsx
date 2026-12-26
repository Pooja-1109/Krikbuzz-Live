import { ArrowUpRight, CalendarDays, Trophy } from "lucide-react";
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

function formatScoreValue(score) {
  if (!score) return "—";
  const runs = score.runs ?? "—";
  const wkts =
    score.wickets !== null && score.wickets !== undefined
      ? `/${score.wickets}`
      : "";
  return `${runs}${wkts}`;
}

function formatResultDate(match, locale) {
  const raw = match.dateTimeGMT
    ? (() => {
        const s = String(match.dateTimeGMT).trim();
        const body = s.includes("T") ? s : s.replace(" ", "T");
        return /(?:Z|[+-]\d{2}:?\d{2})$/i.test(body) ? body : `${body}Z`;
      })()
    : match.date;
  if (!raw) return "";
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return match.date || "";
  return parsed.toLocaleDateString(locale || "en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function ResultLogo({ name, teamInfo }) {
  const logo = findVerifiedTeamLogo(name, teamInfo);
  const code = teamShortCode(name, teamInfo);
  if (logo) {
    return (
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-1 ring-1 ring-white/30">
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
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-purple/40 to-electric/30 ring-1 ring-white/20 font-broadcast text-base font-extrabold text-white"
      aria-hidden="true"
    >
      {code}
    </span>
  );
}

export function CompletedMatchCard({ match }) {
  const { locale } = useLanguage();
  const backdrop = pickStadiumBackdrop(`${match.id}-res`);
  const teams = match.teams?.length >= 2 ? match.teams : [match.name, ""];
  const team1 = teams[0];
  const team2 = teams[1];
  const score1 = pickTeamScore(team1, match.scores, 0);
  const score2 = team2 ? pickTeamScore(team2, match.scores, 1) : null;
  const tournament = parseTournament(match.name);
  const dateLabel = formatResultDate(match, locale);
  const winnerLower = String(match.matchWinner || "").trim().toLowerCase();
  const statusLower = String(match.status || "").toLowerCase();
  const team1Lower = String(team1 || "").trim().toLowerCase();
  const team2Lower = String(team2 || "").trim().toLowerCase();
  const team1Won = Boolean(
    team1Lower &&
      ((winnerLower && winnerLower === team1Lower) ||
        statusLower.includes(`${team1Lower} won`))
  );
  const team2Won = Boolean(
    team2Lower &&
      ((winnerLower && winnerLower === team2Lower) ||
        statusLower.includes(`${team2Lower} won`))
  );

  return (
    <Link
      to={`/live/${encodeURIComponent(match.id)}`}
      className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-purple/30 bg-gradient-to-br from-[#19163a] via-[#101c37] to-[#1a1834] shadow-[0_12px_30px_rgba(3,9,20,0.48)] transition-all duration-300 hover:-translate-y-1 hover:border-coral/70 hover:shadow-[0_18px_38px_rgba(3,9,20,0.65)]"
    >
      {/* Stadium Backdrop + Rich Sports Gradient */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <SafeImage
          src={backdrop.src}
          alt=""
          className="h-full w-full opacity-28 transition-transform duration-700 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#17153b]/85 via-[#0d1930]/88 to-[#0a1224]/96" />
        <div className="absolute -top-10 -right-10 h-32 w-32 rounded-full bg-coral/18 blur-2xl" />
        <div className="absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-purple/22 blur-2xl" />
      </div>

      {/* Top Gradient Accent */}
      <div
        className="relative h-1 w-full bg-gradient-to-r from-purple via-coral to-amber"
        aria-hidden="true"
      />

      <div className="relative flex flex-1 flex-col justify-between p-4 sm:p-5 gap-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center rounded-md bg-gradient-to-r from-purple to-electric px-2 py-0.5 font-mono text-[10px] font-bold text-white uppercase">
                {match.matchType ? match.matchType.toUpperCase() : "MATCH"}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/8 px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-secondary uppercase">
                Final
              </span>
            </div>
            {tournament && (
              <p className="text-[11px] font-medium text-ink-secondary line-clamp-1">
                {tournament}
              </p>
            )}
          </div>
          {dateLabel && (
            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] text-ink-muted whitespace-nowrap">
              <CalendarDays className="h-3 w-3 text-coral" />
              {dateLabel}
            </span>
          )}
        </div>

        {/* Team Score Rows */}
        <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#071021]/72 p-3.5 backdrop-blur-sm tabular-nums">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <ResultLogo name={team1} teamInfo={match.teamInfo} />
              <span
                className={`text-sm font-bold truncate ${
                  team1Won ? "text-white" : "text-ink-secondary"
                }`}
              >
                {team1}
              </span>
            </div>
            <div className="shrink-0 text-right">
              <span
                className={`font-broadcast text-2xl font-extrabold leading-none ${
                  team1Won ? "text-amber" : "text-white"
                }`}
              >
                {formatScoreValue(score1)}
              </span>
              {score1?.overs !== null && score1?.overs !== undefined && (
                <span className="block font-mono text-[10px] text-ink-muted">
                  ({score1.overs} ov)
                </span>
              )}
            </div>
          </div>

          {team2 && (
            <div className="flex items-center justify-between gap-2.5 pt-2.5 border-t border-white/10">
              <div className="flex min-w-0 items-center gap-2.5">
                <ResultLogo name={team2} teamInfo={match.teamInfo} />
                <span
                  className={`text-sm font-bold truncate ${
                    team2Won ? "text-white" : "text-ink-secondary"
                  }`}
                >
                  {team2}
                </span>
              </div>
              <div className="shrink-0 text-right">
                <span
                  className={`font-broadcast text-2xl font-extrabold leading-none ${
                    team2Won ? "text-amber" : "text-white"
                  }`}
                >
                  {formatScoreValue(score2)}
                </span>
                {score2?.overs !== null && score2?.overs !== undefined && (
                  <span className="block font-mono text-[10px] text-ink-muted">
                    ({score2.overs} ov)
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Prominent Match Result Footer */}
        <div className="flex items-center justify-between gap-2 rounded-xl bg-gradient-to-r from-coral/18 via-amber/12 to-transparent border border-amber/25 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <Trophy className="h-3.5 w-3.5 shrink-0 text-amber" />
            <p className="text-xs font-bold text-amber line-clamp-1">
              {match.status}
            </p>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-white/80 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-coral" />
        </div>
      </div>
    </Link>
  );
}
