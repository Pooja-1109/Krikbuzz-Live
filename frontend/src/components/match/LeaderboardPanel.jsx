import { PREVIEW_LEADERBOARD } from "../../services/previewMatches.js";

export function LeaderboardPanel() {
  return (
    <div className="rounded-xl bg-white border border-rule overflow-hidden">
      <div className="flex items-baseline justify-between gap-2 px-5 py-4 border-b border-rule">
        <h2 className="text-base font-bold text-green-deep">Leaderboard</h2>
        <span className="font-mono text-[11px] text-ink-muted">
          Demo rows
        </span>
      </div>

      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="font-mono text-[10px] tracking-wider text-ink-muted uppercase border-b border-rule">
            <th className="px-5 py-2.5">#</th>
            <th className="px-2 py-2.5">Player</th>
            <th className="px-2 py-2.5 text-right">Streak</th>
            <th className="px-5 py-2.5 text-right">Pts</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-rule text-sm tabular-nums">
          {PREVIEW_LEADERBOARD.map((row) => (
            <tr
              key={row.rank}
              className={row.rank === 1 ? "bg-green-soft/60" : ""}
            >
              <td className="px-5 py-3 font-mono font-bold text-green">
                {row.rank}
              </td>
              <td className="px-2 py-3 font-semibold text-ink">{row.handle}</td>
              <td className="px-2 py-3 text-right font-mono text-xs text-coral font-semibold">
                {row.streak}
              </td>
              <td className="px-5 py-3 text-right font-mono font-bold text-green-deep">
                {row.points}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
