import { ArrowUpRight, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext.jsx";
import { TeamCrest } from "./TeamCrest.jsx";

function badgeMeta(classification, t) {
  if (classification === "LIVE") {
    return {
      label: t("status.LIVE"),
      cls: "bg-lime text-canvas font-bold",
      dot: true,
    };
  }
  if (classification === "DELAYED") {
    return {
      label: t("status.DELAYED"),
      cls: "bg-amber/20 text-amber border border-amber/35 font-semibold",
      dot: false,
    };
  }
  if (classification === "UPCOMING") {
    return {
      label: t("status.UPCOMING"),
      cls: "bg-cyan-soft text-cyan border border-cyan/30 font-semibold",
      dot: false,
    };
  }
  if (classification === "COMPLETED") {
    return {
      label: t("status.COMPLETED"),
      cls: "bg-surface-elevated text-ink-secondary font-semibold",
      dot: false,
    };
  }
  return {
    label: t("status.UNKNOWN"),
    cls: "bg-surface-elevated text-amber font-semibold",
    dot: false,
  };
}

function teamAbbrev(name) {
  const words = String(name || "TM").trim().split(/\s+/);
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.slice(0, 3).map((w) => w[0]).join("").toUpperCase();
}

function formatScore(score) {
  if (!score) return "—";
  const runs = score.runs ?? "—";
  const wickets = score.wickets !== null && score.wickets !== undefined ? `/${score.wickets}` : "";
  const overs = score.overs !== null && score.overs !== undefined ? ` (${score.overs} ov)` : "";
  return `${runs}${wickets}${overs}`;
}

export function RealMatchCard({ match }) {
  const { t } = useLanguage();
  const badge = badgeMeta(match.classification, t);
  const teamNames = match.teams?.length ? match.teams : [match.name];

  return (
    <Link
      to={`/live/${encodeURIComponent(match.id)}`}
      className="group flex flex-col justify-between rounded-xl border border-line bg-surface p-4 sm:p-5 gap-4 transition-colors hover:border-cyan/60"
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-mono font-semibold text-ink-muted uppercase truncate">
            {match.matchType ? match.matchType.toUpperCase() : "MATCH"}
            {match.date ? ` · ${match.date}` : ""}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 shrink-0 rounded-sm px-2 py-0.5 font-mono text-[10px] tracking-wider ${badge.cls}`}
          >
            {badge.dot && (
              <span className="h-1.5 w-1.5 rounded-full bg-canvas animate-pulse-live" />
            )}
            {badge.label}
          </span>
        </div>

        <h3 className="text-sm font-bold text-white leading-snug line-clamp-2">
          {match.name}
        </h3>

        {match.scores?.length > 0 ? (
          <div className="space-y-2 rounded-lg bg-canvas/60 border border-line p-3 tabular-nums">
            {match.scores.map((s, idx) => (
              <div
                key={`${s.inning || idx}-${idx}`}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <span className="text-ink-secondary truncate">
                  {s.inning || t("match.inningsLabel", { n: idx + 1 })}
                </span>
                <span className="font-mono font-bold text-lime shrink-0">
                  {formatScore(s)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {teamNames.slice(0, 2).map((team) => (
              <div key={team} className="flex items-center gap-2.5">
                <TeamCrest code={teamAbbrev(team)} size="sm" />
                <span className="text-sm font-medium text-white truncate">
                  {team}
                </span>
              </div>
            ))}
          </div>
        )}

        {match.venue && (
          <p className="flex items-center gap-1.5 text-xs text-ink-muted truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-cyan" />
            <span className="truncate">{match.venue}</span>
          </p>
        )}
      </div>

      <div className="pt-3 border-t border-line flex items-center justify-between gap-2 text-xs">
        <span className="text-amber font-medium truncate">{match.status}</span>
        <ArrowUpRight className="h-4 w-4 shrink-0 text-lime transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </div>
    </Link>
  );
}
