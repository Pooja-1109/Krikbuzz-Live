import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { SafeImage } from "./SafeImage.jsx";
import { TeamCrest } from "./TeamCrest.jsx";

export function MatchCard({ match, showImage = false }) {
  return (
    <Link
      to={`/matches/${match.id}`}
      className="group flex flex-col overflow-hidden rounded-lg bg-white border border-rule transition-colors hover:border-green/50"
    >
      {showImage && (
        <div className="aspect-[16/9] w-full overflow-hidden bg-cream-dark">
          <SafeImage
            src={match.image}
            alt={match.imageAlt}
            className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </div>
      )}

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5 gap-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-mono font-semibold text-green uppercase">
              {match.format} · {match.title}
            </span>
            <span
              className={`font-mono text-[11px] font-medium ${
                match.category === "upcoming"
                  ? "text-amber"
                  : match.category === "recent"
                    ? "text-ink-muted"
                    : "text-coral"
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
                  <span className="text-sm font-semibold text-ink truncate">
                    {team.name}
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5 shrink-0 tabular-nums">
                  <span
                    className={
                      team.score === "Yet to bat"
                        ? "text-xs text-ink-muted"
                        : "font-broadcast text-xl font-bold text-green-deep leading-none"
                    }
                  >
                    {team.score}
                  </span>
                  {team.score !== "Yet to bat" && (
                    <span className="font-mono text-[11px] text-ink-muted">
                      ({team.overs})
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-rule flex items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="truncate">{match.summaryLine}</span>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-green transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </div>
      </div>
    </Link>
  );
}
