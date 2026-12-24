import { useState } from "react";
import { EmptyView } from "../StateViews.jsx";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "boundaries", label: "Boundaries" },
  { key: "wickets", label: "Wickets" },
];

function formatBadge(ball) {
  if (ball.wicket) return "W";
  if (ball.extras?.type === "wide") return "Wd";
  if (ball.extras?.type === "noball") return "Nb";
  if (ball.extras?.type === "bye") return `B${ball.extras.runs}`;
  if (ball.extras?.type === "legbye") return `Lb${ball.extras.runs}`;
  return String(ball.runs ?? 0);
}

function getBadgeClass(ball) {
  if (ball.wicket) return "bg-coral text-white font-bold";
  if (ball.runs === 6) return "bg-lime text-canvas font-bold";
  if (ball.runs === 4) return "bg-cyan text-canvas font-bold";
  return "bg-surface-elevated text-ink-secondary font-semibold";
}

function formatHeadline(ball) {
  if (ball.wicket) {
    return `${ball.bowler} to ${ball.batter} — OUT (${ball.wicket.kind}, ${ball.wicket.playerOut})`;
  }
  if (ball.extras?.type) {
    const extraLabel =
      ball.extras.type === "noball" ? "no-ball" : ball.extras.type;
    return `${ball.bowler} to ${ball.batter} — ${extraLabel}${
      ball.runs ? ` + ${ball.runs} off bat` : ""
    }`;
  }
  if (ball.runs === 6) return `${ball.bowler} to ${ball.batter} — SIX`;
  if (ball.runs === 4) return `${ball.bowler} to ${ball.batter} — FOUR`;
  if (ball.runs === 0) return `${ball.bowler} to ${ball.batter} — dot ball`;
  return `${ball.bowler} to ${ball.batter} — ${ball.runs} run${
    ball.runs === 1 ? "" : "s"
  }`;
}

export function CommentaryPanel({ balls = [] }) {
  const [filter, setFilter] = useState("all");

  const ordered = [...balls].reverse();
  const items = ordered.filter((ball) => {
    if (filter === "boundaries") return ball.runs === 4 || ball.runs === 6;
    if (filter === "wickets") return Boolean(ball.wicket);
    return true;
  });

  return (
    <div className="rounded-xl bg-surface border border-line overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-line">
        <h2 className="text-base font-bold text-white">
          Ball-by-Ball Commentary
        </h2>

        <div
          className="flex items-center gap-1"
          role="group"
          aria-label="Filter commentary"
        >
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                filter === f.key
                  ? "bg-lime text-canvas"
                  : "text-ink-secondary hover:bg-surface-elevated hover:text-white"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {balls.length === 0 ? (
        <div className="p-4">
          <EmptyView
            title="Waiting for first ball"
            message="Live deliveries and AI commentary will appear here automatically."
          />
        </div>
      ) : items.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-ink-muted">
          No {filter} recorded yet.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((ball, idx) => (
            <li
              key={ball.seq}
              className={`flex gap-3.5 px-5 py-4 ${
                idx === 0 ? "animate-fade-in bg-surface-elevated/35" : ""
              }`}
            >
              <div className="flex flex-col items-center gap-1.5 w-11 shrink-0">
                <span className="font-mono text-xs text-ink-muted tabular-nums">
                  {ball.display}
                </span>
                <span
                  className={`inline-flex h-7 min-w-7 px-1 items-center justify-center rounded-md font-mono text-xs ${getBadgeClass(
                    ball
                  )}`}
                >
                  {formatBadge(ball)}
                </span>
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold text-white">
                  {formatHeadline(ball)}
                </p>
                {ball.commentary ? (
                  <p className="text-sm text-ink-secondary leading-relaxed">
                    {ball.commentary}
                  </p>
                ) : (
                  <p className="text-xs italic text-ink-muted">
                    Generating commentary...
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
