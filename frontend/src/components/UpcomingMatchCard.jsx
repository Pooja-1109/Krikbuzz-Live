import { ArrowUpRight, CalendarDays, Clock, MapPin } from "lucide-react";
import heroActionImg from "../assets/images/hero-action.webp";
import heroStadiumImg from "../assets/images/hero-stadium.webp";
import matchWankhedeImg from "../assets/images/match-wankhede.webp";
import mcgStadiumImg from "../assets/images/stadium-mcg.webp";
import { SafeImage } from "./SafeImage.jsx";

const STADIUM_BACKDROPS = [
  { src: matchWankhedeImg, alt: "Wankhede Stadium floodlit backdrop" },
  { src: heroActionImg, alt: "The Gabba international cricket ground backdrop" },
  { src: heroStadiumImg, alt: "Lord's Cricket Ground outfield backdrop" },
  { src: mcgStadiumImg, alt: "Melbourne Cricket Ground exterior backdrop" },
];

export function pickStadiumBackdrop(matchId = "") {
  let hash = 0;
  const s = String(matchId || "");
  for (let i = 0; i < s.length; i += 1) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return STADIUM_BACKDROPS[hash % STADIUM_BACKDROPS.length];
}

export function parseTournament(name = "") {
  const parts = String(name || "").split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 3) return parts.slice(2).join(", ");
  if (parts.length === 2) return parts[1];
  return "";
}

export function parseMatchLabel(name = "") {
  const parts = String(name || "").split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) return parts[1];
  return "";
}

export function teamShortCode(teamName, teamInfo = []) {
  const info = teamInfo.find(
    (t) => t?.name && t.name.toLowerCase() === String(teamName || "").toLowerCase()
  );
  if (info?.shortname) return info.shortname.slice(0, 4).toUpperCase();
  const words = String(teamName || "TM").trim().split(/\s+/);
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.slice(0, 3).map((w) => w[0]).join("").toUpperCase();
}

export function findVerifiedTeamLogo(teamName, teamInfo = []) {
  const info = teamInfo.find(
    (t) => t?.name && t.name.toLowerCase() === String(teamName || "").toLowerCase()
  );
  if (
    info?.img &&
    /^https?:\/\//i.test(info.img) &&
    !info.img.includes("icon512.png")
  ) {
    return info.img;
  }
  return null;
}

export function formatLocalStart(dateTimeGMT, fallbackDate) {
  if (dateTimeGMT) {
    const iso = String(dateTimeGMT).includes("Z")
      ? dateTimeGMT
      : `${dateTimeGMT}Z`;
    const parsed = new Date(iso);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    }
  }
  return fallbackDate || "Schedule TBC";
}

export function computeCountdown(dateTimeGMT, nowMs = Date.now()) {
  if (!dateTimeGMT) return null;
  const iso = String(dateTimeGMT).includes("Z")
    ? dateTimeGMT
    : `${dateTimeGMT}Z`;
  const targetMs = Date.parse(iso);
  if (Number.isNaN(targetMs)) return null;
  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) return null;
  const totalMin = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `In ${days}d ${hours}h`;
  if (hours > 0) return `In ${hours}h ${mins}m`;
  return `In ${Math.max(1, mins)}m`;
}

function CircularTeamEmblem({ name, teamInfo, accent = "lime" }) {
  const logo = findVerifiedTeamLogo(name, teamInfo);
  const code = teamShortCode(name, teamInfo);
  const ringClass =
    accent === "lime"
      ? "ring-lime/55 shadow-[0_0_24px_rgba(182,240,66,0.22)]"
      : "ring-cyan/55 shadow-[0_0_24px_rgba(56,189,248,0.22)]";
  const crestGrad =
    accent === "lime"
      ? "from-[#17362b] via-[#122b3d] to-[#0d1c30]"
      : "from-[#132f4f] via-[#152843] to-[#0d1c30]";

  if (logo) {
    return (
      <span
        className={`relative h-16 w-16 sm:h-[74px] sm:w-[74px] inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white ring-2 ${ringClass} p-1.5 transition-transform duration-300 group-hover:scale-105`}
      >
        <SafeImage
          src={logo}
          alt={`${name} team logo`}
          className="h-full w-full rounded-full object-contain"
        />
      </span>
    );
  }

  return (
    <span
      className={`relative h-16 w-16 sm:h-[74px] sm:w-[74px] inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${crestGrad} ring-2 ${ringClass} font-broadcast text-xl sm:text-2xl font-extrabold tracking-wider text-white transition-transform duration-300 group-hover:scale-105`}
      aria-hidden="true"
    >
      {code}
    </span>
  );
}

export function UpcomingMatchCard({ match, onSelect, onTeamClick }) {
  const backdrop = pickStadiumBackdrop(match.id);
  const teams =
    match.teams?.length >= 2
      ? match.teams
      : [match.teams?.[0] || "TBC", "TBC"];
  const team1 = teams[0];
  const team2 = teams[1];
  const tournament = parseTournament(match.name);
  const matchLabel = parseMatchLabel(match.name);
  const localTime = formatLocalStart(match.dateTimeGMT, match.date);
  const countdown = computeCountdown(match.dateTimeGMT);
  const formatLabel = match.matchType ? match.matchType.toUpperCase() : "MATCH";

  function handleKeyDown(e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect?.(match);
    }
  }

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onSelect?.(match)}
      onKeyDown={handleKeyDown}
      aria-label={`Preview ${match.name}`}
      className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-line/90 bg-gradient-to-br from-[#0f223d] via-[#0d1c33] to-[#0a1628] shadow-[0_10px_28px_rgba(3,9,20,0.45)] transition-all duration-300 hover:-translate-y-1 hover:border-lime/65 hover:shadow-[0_18px_40px_rgba(3,9,20,0.65)] focus:outline-none focus-visible:ring-2 focus-visible:ring-lime cursor-pointer"
    >
      {/* Atmospheric Verified Stadium Backdrop */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <SafeImage
          src={backdrop.src}
          alt=""
          className="h-full w-full opacity-50 transition-transform duration-700 ease-out group-hover:scale-110"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#081326]/85 via-[#09162b]/65 to-[#071121]/95" />
        {/* Dual team ambient glow */}
        <div className="absolute -left-10 top-1/2 -translate-y-1/2 h-40 w-40 rounded-full bg-lime/15 blur-3xl transition-opacity duration-500 group-hover:opacity-100 opacity-70" />
        <div className="absolute -right-10 top-1/2 -translate-y-1/2 h-40 w-40 rounded-full bg-cyan/15 blur-3xl transition-opacity duration-500 group-hover:opacity-100 opacity-70" />
      </div>

      {/* Accent top bar */}
      <div
        className="relative h-[3px] w-full bg-gradient-to-r from-lime via-cyan to-lime/50 opacity-80"
        aria-hidden="true"
      />

      <div className="relative flex flex-1 flex-col justify-between p-4 sm:p-5 gap-4">
        {/* Top Row: Format, Match Label, Countdown */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center rounded-md bg-lime px-2 py-0.5 font-mono text-[10px] font-bold text-canvas uppercase tracking-wide">
                {formatLabel}
              </span>
              {matchLabel && (
                <span className="inline-flex items-center rounded-md bg-[#0a172c]/80 border border-white/15 px-2 py-0.5 font-mono text-[10px] font-medium text-ink-secondary truncate max-w-[165px]">
                  {matchLabel}
                </span>
              )}
            </div>
            {tournament && (
              <p className="text-[11px] font-semibold text-white/90 line-clamp-1 drop-shadow">
                {tournament}
              </p>
            )}
          </div>

          {countdown ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-cyan/15 border border-cyan/40 px-2.5 py-0.5 font-mono text-[10px] font-bold text-cyan whitespace-nowrap">
              <Clock className="h-3 w-3" />
              {countdown}
            </span>
          ) : (
            <span className="shrink-0 rounded-full bg-cyan/15 border border-cyan/40 px-2.5 py-0.5 font-mono text-[10px] font-bold text-cyan uppercase">
              {match.classification}
            </span>
          )}
        </div>

        {/* Central Broadcast VS Arena */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3 py-3">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTeamClick?.(match, team1);
            }}
            className="flex flex-col items-center gap-2.5 text-center rounded-xl p-2 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-1 focus-visible:ring-lime"
            aria-label={`View ${team1} fixture preview`}
          >
            <CircularTeamEmblem name={team1} teamInfo={match.teamInfo} accent="lime" />
            <span className="text-sm sm:text-base font-extrabold text-white leading-tight line-clamp-2 drop-shadow">
              {team1}
            </span>
          </button>

          {/* Monumental VS emblem */}
          <div className="relative flex flex-col items-center justify-center px-1">
            <span className="inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-[#0b192e]/95 to-[#152d4f]/95 border border-white/20 px-3 py-1.5 shadow-[0_6px_20px_rgba(0,0,0,0.5)]">
              <span className="font-broadcast text-3xl sm:text-4xl font-extrabold italic tracking-tight bg-gradient-to-br from-lime via-white to-cyan bg-clip-text text-transparent leading-none pr-0.5">
                VS
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTeamClick?.(match, team2);
            }}
            className="flex flex-col items-center gap-2.5 text-center rounded-xl p-2 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-1 focus-visible:ring-cyan"
            aria-label={`View ${team2} fixture preview`}
          >
            <CircularTeamEmblem name={team2} teamInfo={match.teamInfo} accent="cyan" />
            <span className="text-sm sm:text-base font-extrabold text-white leading-tight line-clamp-2 drop-shadow">
              {team2}
            </span>
          </button>
        </div>

        {/* Footer Info Strip */}
        <div className="space-y-2 rounded-xl bg-[#071120]/75 border border-white/10 px-3.5 py-2.5 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-white/90">
            <span className="inline-flex items-center gap-1.5 truncate">
              <CalendarDays className="h-3.5 w-3.5 shrink-0 text-cyan" />
              <span className="truncate">{localTime}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-lime font-semibold whitespace-nowrap">
              Preview
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </div>
          {match.venue && (
            <p className="flex items-center gap-1.5 text-[11px] text-ink-secondary truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-amber" />
              <span className="truncate">{match.venue}</span>
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

export function UpcomingCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="h-72 rounded-2xl border border-line bg-surface p-5 flex flex-col justify-between animate-pulse"
    >
      <div className="flex justify-between">
        <div className="h-5 w-24 rounded-md bg-surface-elevated" />
        <div className="h-5 w-16 rounded-full bg-surface-elevated" />
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-4">
        <div className="flex flex-col items-center gap-2.5">
          <div className="h-16 w-16 rounded-full bg-surface-elevated" />
          <div className="h-4 w-20 rounded bg-surface-elevated" />
        </div>
        <div className="h-10 w-12 rounded-xl bg-surface-elevated" />
        <div className="flex flex-col items-center gap-2.5">
          <div className="h-16 w-16 rounded-full bg-surface-elevated" />
          <div className="h-4 w-20 rounded bg-surface-elevated" />
        </div>
      </div>
      <div className="space-y-1.5 rounded-xl bg-surface-elevated/60 p-3">
        <div className="h-3 w-3/4 rounded bg-surface-elevated" />
        <div className="h-3 w-1/2 rounded bg-surface-elevated" />
      </div>
    </div>
  );
}
