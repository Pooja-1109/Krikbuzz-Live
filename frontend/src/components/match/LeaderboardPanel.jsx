import { useCallback, useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext.jsx";
import { fetchLeaderboard } from "../../services/api.js";
import { EmptyView, ErrorView, LoadingView } from "../StateViews.jsx";

export function LeaderboardPanel({ matchId = "demo", liveRows = null }) {
  const { t } = useLanguage();
  const [rows, setRows] = useState(liveRows ?? []);
  const [loading, setLoading] = useState(!liveRows);
  const [error, setError] = useState("");

  useEffect(() => {
    if (Array.isArray(liveRows)) {
      setRows(liveRows);
      setLoading(false);
    }
  }, [liveRows]);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchLeaderboard(matchId);
      setRows(data.leaderboard || []);
    } catch (err) {
      setError(err.message || t("leaderboard.error"));
    } finally {
      setLoading(false);
    }
  }, [matchId, t]);

  useEffect(() => {
    if (!Array.isArray(liveRows)) {
      loadLeaderboard();
    }
  }, [liveRows, loadLeaderboard]);

  if (loading) return <LoadingView message={t("leaderboard.loading")} />;
  if (error) return <ErrorView message={error} onRetry={loadLeaderboard} />;

  return (
    <div className="rounded-xl bg-surface border border-line overflow-hidden">
      <div className="flex items-baseline justify-between gap-2 px-5 py-4 border-b border-line">
        <h2 className="text-base font-bold text-white">{t("leaderboard.title")}</h2>
        <button
          type="button"
          onClick={loadLeaderboard}
          className="font-mono text-[11px] font-semibold text-cyan hover:text-lime transition-colors"
        >
          {t("home.refresh")}
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="p-4">
          <EmptyView
            title={t("leaderboard.emptyTitle")}
            message={t("leaderboard.emptyMessage")}
          />
        </div>
      ) : (
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="font-mono text-[10px] tracking-wider text-ink-muted uppercase border-b border-line bg-canvas/50">
              <th className="px-5 py-2.5">#</th>
              <th className="px-2 py-2.5">{t("leaderboard.player")}</th>
              <th className="px-5 py-2.5 text-right">{t("leaderboard.pts")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line text-sm tabular-nums">
            {rows.map((row) => (
              <tr
                key={row.userId}
                className={row.rank === 1 ? "bg-surface-elevated/70" : ""}
              >
                <td className="px-5 py-3 font-mono font-bold text-lime">
                  {row.rank}
                </td>
                <td className="px-2 py-3 font-semibold text-white">
                  {row.name}
                </td>
                <td className="px-5 py-3 text-right font-mono font-bold text-cyan">
                  {row.points}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
