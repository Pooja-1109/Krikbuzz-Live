import { ArrowUpRight, Clock } from "lucide-react";
import { Link } from "react-router-dom";
import { SafeImage } from "./SafeImage.jsx";
import { TeamCrest } from "./TeamCrest.jsx";

function formatCountdown(startsAtIso) {
  if (!startsAtIso) return null;
  const diffMs = Date.parse(startsAtIso) - Date.now();
  if (!Number.isFinite(diffMs) || diffMs <= 0) return null;
  const totalHours = Math.floor(diffMs / 3_600_000);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days > 0) return `Starts in ${days}d ${hours}h`;
  return `Starts in ${Math.max(1, hours)}h`;
}

export function MatchCard({ match, showImage = false }) {
  const countdown =
    match.category === "upcoming" ? formatCountdown(match.startsAtIso) : null;

  return (
    <Link
      to={match.category === "upcoming" ? "/#matches" : "/matches/demo"}
      className="group flex flex-col overflow-hidden rounded-xl bg-surface border border-line transition-colors hover:border-cyan/60"
    >
      {showImage && (
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-surface-elevated">
          <SafeImage
            src={match.image}
            alt={match.imageAlt}
            className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-surface/90 via-transparent to-transparent" />
          <span className="absolute top-3 left-3 rounded-sm bg-canvas/85 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-cyan uppercase">
            {match.scope}
          </span>
          {countdown && (
            <span className="absolute bottom-2.5 right-3 inline-flex items-center gap-1 rounded-sm bg-canvas/90 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber">
              <Clock className="h-3 w-3" />
              {countdown}
            </span>
          )}
        </div>
      )}

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5 gap-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-mono font-semibold text-ink-secondary uppercase truncate">
              {match.format} · {match.title}
            </span>
            <span
              className={`shrink-0 font-mono text-[11px] font-medium ${
                match.category === "upcoming" ? "text-amber" : "text-ink-muted"
              }`}
            >
              {match.statusLabel}
            </span>
          </div>

          <div className="space-y-2.5">
            {[match.teams.first, match.teams.second].map((team) => (
              <div
                key={team.code}
                className="flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <TeamCrest code={team.code} size="sm" />
                  <span className="text-sm font-semibold text-white truncate">
                    {team.name}
                  </span>
                </div>
                <span className="font-mono text-xs text-ink-muted shrink-0">
                  {team.score}
                </span>
              </div>
            ))}
          </div>

          <p className="text-xs text-ink-muted truncate">
            {match.venue} · {match.dateTime}
          </p>
        </div>

        <div className="pt-3 border-t border-line flex items-center justify-between gap-2 text-xs text-ink-secondary">
          <span className="truncate">{match.summaryLine}</span>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-lime transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </div>
      </div>
    </Link>
  );
}
