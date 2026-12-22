import { useState } from "react";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "boundaries", label: "Boundaries" },
  { key: "wickets", label: "Wickets" },
];

function getBadgeClass(type) {
  if (type === "wicket") return "bg-coral text-white font-bold";
  if (type === "six") return "bg-lime text-green-deep font-bold";
  if (type === "four") return "bg-green text-white font-bold";
  return "bg-cream text-ink-secondary font-semibold";
}

export function CommentaryPanel({ commentary }) {
  const [filter, setFilter] = useState("all");

  const items = commentary.filter((entry) => {
    if (filter === "boundaries") return entry.type === "four" || entry.type === "six";
    if (filter === "wickets") return entry.type === "wicket";
    return true;
  });

  return (
    <div className="rounded-xl bg-white border border-rule overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-rule">
        <h2 className="text-base font-bold text-green-deep">
          Ball-by-Ball Commentary{" "}
          <span className="ml-1 font-mono text-[11px] font-normal text-ink-muted">
            (preview)
          </span>
        </h2>

        <div className="flex items-center gap-1" role="tablist" aria-label="Filter commentary">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                filter === f.key
                  ? "bg-green text-white"
                  : "text-ink-secondary hover:bg-cream"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-ink-muted">
          No {filter} in this demo snapshot.
        </p>
      ) : (
        <ul className="divide-y divide-rule">
          {items.map((entry) => (
            <li key={entry.id} className="flex gap-3.5 px-5 py-4">
              <div className="flex flex-col items-center gap-1.5 w-11 shrink-0">
                <span className="font-mono text-xs text-ink-muted tabular-nums">
                  {entry.over}
                </span>
                <span
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-sm font-mono text-xs ${getBadgeClass(
                    entry.type
                  )}`}
                >
                  {entry.badge}
                </span>
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-semibold text-ink">
                  {entry.headline}
                </p>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  {entry.detail}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
