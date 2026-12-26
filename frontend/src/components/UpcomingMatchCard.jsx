import { ArrowUpRight, CalendarDays, Clock, MapPin } from "lucide-react";
import heroActionImg from "../assets/images/hero-action.webp";
import heroStadiumImg from "../assets/images/hero-stadium.webp";
import matchWankhedeImg from "../assets/images/match-wankhede.webp";
import mcgStadiumImg from "../assets/images/stadium-mcg.webp";
import { useLanguage } from "../context/LanguageContext.jsx";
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
  if (!info?.img || !/^https?:\/\//i.test(info.img) || info.img.includes("icon512.png")) {
    return null;
  }
  // Request crisp 240px thumbnail from CricAPI CDN (prevents blurry 48px upscaling)
  if (info.img.includes("g.cricapi.com/iapi/")) {
    try {
      const parsed = new URL(info.img);
      parsed.searchParams.set("w", "240");
      return parsed.toString();
    } catch {
      return info.img;
    }
  }
  return info.img;
}

function normalizeIsoTimestamp(value) {
  const s = String(value || "").trim();
  if (!s) return null;
  const isoBody = s.includes("T") ? s : s.replace(" ", "T");
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoBody)) return `${isoBody}T00:00:00Z`;
  return /(?:Z|[+-]\d{2}:?\d{2})$/i.test(isoBody) ? isoBody : `${isoBody}Z`;
}

export function formatLocalStart(dateTimeGMT, fallbackDate, locale = undefined, tbcLabel = "Schedule TBC") {
  if (dateTimeGMT) {
    const iso = normalizeIsoTimestamp(dateTimeGMT);
    const parsed = iso ? new Date(iso) : null;
    if (parsed && !Number.isNaN(parsed.getTime())) {
      const formatted = parsed.toLocaleString(locale || "en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
      return `${formatted} IST`;
    }
  }
  return fallbackDate || tbcLabel;
}

export function computeCountdown(dateTimeGMT, nowMs = Date.now(), t = null) {
  if (!dateTimeGMT) return null;
  const iso = normalizeIsoTimestamp(dateTimeGMT);
  const targetMs = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(targetMs)) return null;
  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) return null;
  const totalMin = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days > 0) return t ? t("upcoming.inDaysHours", { d: days, h: hours }) : `In ${days}d ${hours}h`;
  if (hours > 0) return t ? t("upcoming.inHoursMins", { h: hours, m: mins }) : `In ${hours}h ${mins}m`;
  return t ? t("upcoming.inMins", { m: Math.max(1, mins) }) : `In ${Math.max(1, mins)}m`;
}

function TeamHeroVisual({ name, teamInfo, accent = "coral" }) {
  const logo = findVerifiedTeamLogo(name, teamInfo);
  const code = teamShortCode(name, teamInfo);
  const ringClass =
    accent === "coral"
      ? "ring-coral/75 shadow-[0_0_28px_rgba(255,107,53,0.34)]"
      : "ring-cyan/75 shadow-[0_0_28px_rgba(34,211,238,0.34)]";
  const crestGrad =
    accent === "coral"
      ? "from-[#5e233b] via-[#342054] to-[#0f1f3d]"
      : "from-[#12487a] via-[#1c2f63] to-[#0d1d38]";

  if (logo) {
    return (
      <span
        className={`relative h-20 w-20 sm:h-24 sm:w-24 inline-flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white ring-2 ${ringClass} p-2 transition-transform duration-300 group-hover:scale-105`}
      >
        <SafeImage
          src={logo}
          alt={`${name} team logo`}
          className="h-full w-full object-contain"
        />
      </span>
    );
  }

  return (
    <span
      className={`relative h-20 w-20 sm:h-24 sm:w-24 inline-flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${crestGrad} ring-2 ${ringClass} font-broadcast text-2xl sm:text-3xl font-extrabold tracking-wider text-white transition-transform duration-300 group-hover:scale-105`}
      aria-hidden="true"
    >
      {code}
    </span>
  );
}

export function UpcomingMatchCard({ match, onSelect, onTeamClick }) {
  const { t, locale } = useLanguage();
  const backdrop = pickStadiumBackdrop(match.id);
  const teams = match.teams?.length >= 2 ? match.teams : [match.teams?.[0] || "", ""];
  const team1 = teams[0];
  const team2 = teams[1];
  const tournament = parseTournament(match.name);
  const matchLabel = parseMatchLabel(match.name);
  const localTime = formatLocalStart(
    match.dateTimeGMT,
    match.date,
    locale,
    t("upcoming.scheduleTbc")
  );
  const countdown = computeCountdown(match.dateTimeGMT, Date.now(), t);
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
      aria-label={t("upcoming.previewAria", { name: match.name })}
      className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-purple/35 bg-gradient-to-br from-[#1d1744] via-[#122249] to-[#0a1c38] shadow-[0_16px_38px_rgba(3,9,20,0.55)] transition-all duration-300 hover:-translate-y-1 hover:border-coral/80 hover:shadow-[0_24px_48px_rgba(3,9,20,0.72)] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan cursor-pointer"
    >
      {/* Vivid Stadium Background + Colourful Sports Event Gradient */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <SafeImage
          src={backdrop.src}
          alt=""
          className="h-full w-full opacity-55 transition-transform duration-700 ease-out group-hover:scale-110"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#17123d]/82 via-[#102046]/55 to-[#061124]/95" />
        <div className="absolute -left-14 top-1/2 -translate-y-1/2 h-48 w-48 rounded-full bg-coral/28 blur-3xl opacity-80 group-hover:opacity-100 transition-opacity" />
        <div className="absolute -right-14 top-1/2 -translate-y-1/2 h-48 w-48 rounded-full bg-cyan/25 blur-3xl opacity-80 group-hover:opacity-100 transition-opacity" />
      </div>

      {/* Vibrant top gradient bar */}
      <div
        className="relative h-1 w-full bg-gradient-to-r from-coral via-purple to-cyan"
        aria-hidden="true"
      />

      <div className="relative flex flex-1 flex-col justify-between p-4 sm:p-5 gap-5">
        {/* Top Metadata */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center rounded-md bg-gradient-to-r from-coral to-[#ff8b3d] px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-white uppercase tracking-wide shadow-[0_4px_12px_rgba(255,107,53,0.35)]">
                {formatLabel}
              </span>
              {matchLabel && (
                <span className="inline-flex items-center rounded-md bg-[#0a162d]/80 border border-white/15 px-2 py-0.5 font-mono text-[10px] font-medium text-white/95 truncate max-w-[165px]">
                  {matchLabel}
                </span>
              )}
            </div>
            {tournament && (
              <p className="text-[11px] font-semibold text-white/95 line-clamp-1 drop-shadow">
                {tournament}
              </p>
            )}
          </div>

          {countdown && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#0a162d]/88 border border-cyan/55 px-2.5 py-0.5 font-mono text-[10px] font-bold text-cyan whitespace-nowrap">
              <Clock className="h-3 w-3" />
              {countdown}
            </span>
          )}
        </div>

        {/* Central Split Team VS Arena */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3 py-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTeamClick?.(match, team1);
            }}
            className="flex flex-col items-center gap-2.5 text-center rounded-xl p-1.5 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-1 focus-visible:ring-coral"
            aria-label={t("upcoming.teamPreviewAria", { team: team1 })}
          >
            <TeamHeroVisual name={team1} teamInfo={match.teamInfo} accent="coral" />
            <span className="text-sm sm:text-base font-extrabold text-white leading-tight line-clamp-2 drop-shadow">
              {team1}
            </span>
          </button>

          <div className="flex flex-col items-center justify-center px-0.5">
            <span className="inline-flex items-center justify-center rounded-2xl bg-gradient-to-br from-[#21194a] to-[#0f2950] border border-white/25 px-3.5 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.55)]">
              <span className="font-broadcast text-3xl sm:text-4xl font-extrabold italic tracking-tight bg-gradient-to-br from-coral via-white to-cyan bg-clip-text text-transparent leading-none pr-0.5">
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
            className="flex flex-col items-center gap-2.5 text-center rounded-xl p-1.5 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-1 focus-visible:ring-cyan"
            aria-label={t("upcoming.teamPreviewAria", { team: team2 })}
          >
            <TeamHeroVisual name={team2} teamInfo={match.teamInfo} accent="cyan" />
            <span className="text-sm sm:text-base font-extrabold text-white leading-tight line-clamp-2 drop-shadow">
              {team2}
            </span>
          </button>
        </div>

        {/* Bottom Info & View Match Button */}
        <div className="space-y-2 rounded-2xl bg-[#071124]/82 border border-white/14 px-3 py-2.5 sm:px-3.5 sm:py-3 backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-white/95">
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5 shrink-0 text-cyan" />
              <span className="truncate">{localTime}</span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gradient-to-r from-electric to-purple px-2.5 sm:px-3 py-1 text-[11px] font-sans font-bold text-white whitespace-nowrap shadow-[0_4px_14px_rgba(59,130,246,0.35)] group-hover:from-coral group-hover:to-[#ff8b3d] transition-all">
              View Match
              <ArrowUpRight className="h-3.5 w-3.5" />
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
      className="h-80 rounded-2xl border border-line bg-surface p-5 flex flex-col justify-between animate-pulse"
    >
      <div className="flex justify-between">
        <div className="h-5 w-28 rounded-md bg-surface-elevated" />
        <div className="h-5 w-16 rounded-full bg-surface-elevated" />
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-4">
        <div className="flex flex-col items-center gap-2.5">
          <div className="h-20 w-20 rounded-2xl bg-surface-elevated" />
          <div className="h-4 w-20 rounded bg-surface-elevated" />
        </div>
        <div className="h-12 w-14 rounded-2xl bg-surface-elevated" />
        <div className="flex flex-col items-center gap-2.5">
          <div className="h-20 w-20 rounded-2xl bg-surface-elevated" />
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
