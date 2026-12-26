import { Award, Flame, Trophy } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import { useLanguage } from "../../context/LanguageContext.jsx";
import { fetchLeaderboard } from "../../services/api.js";
import { EmptyView, ErrorView, LoadingView } from "../StateViews.jsx";

function initials(name = "Fan") {
  const clean = String(name).replace(/\(Demo\)/i, "").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "FN";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function podiumStyle(rank) {
  if (rank === 1) {
    return "border-[#F2B544]/65 bg-gradient-to-br from-[#473819] via-[#242c4c] to-[#172747] shadow-[0_12px_28px_rgba(242,181,68,0.22)]";
  }
  if (rank === 2) {
    return "border-[#C3CEE0]/45 bg-gradient-to-br from-[#2a3856] to-[#172747]";
  }
  return "border-[#FF713D]/45 bg-gradient-to-br from-[#3c2734] to-[#172747]";
}

export function LeaderboardPanel({ matchId = "demo", liveRows = null }) {
  const { user } = useAuth();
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
    if (!Array.isArray(liveRows)) loadLeaderboard();
  }, [liveRows, loadLeaderboard]);

  if (loading) return <LoadingView message={t("leaderboard.loading")} />;
  if (error) return <ErrorView message={error} onRetry={loadLeaderboard} />;

  const topThree = rows.slice(0, 3);
  const hasDemoEntries = rows.some((r) => /\(Demo\)/i.test(r.name));

  return (
    <div className="space-y-5">
      {topThree.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {topThree.map((row) => {
            const isMe = user?.id && row.userId === user.id;
            return (
              <div
                key={row.userId}
                className={`relative rounded-2xl border p-4 text-center space-y-2 ${podiumStyle(
                  row.rank
                )} ${isMe ? "ring-2 ring-[#B7F34A]" : ""}`}
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="inline-flex items-center gap-1 font-extrabold text-[#F2B544]">
                    {row.rank === 1 ? (
                      <Trophy className="h-4 w-4" />
                    ) : (
                      <Award className="h-4 w-4" />
                    )}
                    #{row.rank}
                  </span>
                  {isMe && (
                    <span className="rounded-full bg-[#B7F34A] px-2 py-0.5 text-[9px] font-extrabold text-[#101B35]">
                      YOU
                    </span>
                  )}
                </div>

                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#7655D9] to-[#35D5E8] font-bold text-white shadow">
                  {initials(row.name)}
                </div>

                <p className="text-sm font-bold text-white truncate">{row.name}</p>
                <p className="font-broadcast text-3xl font-extrabold text-[#B7F34A] leading-none tabular-nums">
                  {row.points} <span className="text-xs font-mono text-[#C3CEE0]">PTS</span>
                </p>

                <div className="flex items-center justify-center gap-3 pt-1 text-[11px] font-mono text-[#C3CEE0] tabular-nums">
                  <span>{row.accuracy ?? 0}% acc</span>
                  <span>
                    {row.correctPredictions ?? 0}/{row.totalPredictions ?? 0} exact
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="rounded-2xl bg-[#172747] border border-white/12 overflow-hidden shadow-lg">
        <div className="flex items-baseline justify-between gap-2 px-5 py-4 border-b border-white/12 bg-[#203B68]/45">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">
              {t("leaderboard.title")}{" "}
              {rows.length > 0 && (
                <span className="ml-1 font-mono text-xs text-[#35D5E8]">
                  ({rows.length} fans)
                </span>
              )}
            </h2>
            <p className="text-xs text-[#C3CEE0]">
              Ranked by total points from persisted scored predictions
              {hasDemoEntries ? " · Demo fans are clearly marked (Demo)" : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={loadLeaderboard}
            className="font-mono text-[11px] font-semibold text-[#35D5E8] hover:text-[#B7F34A] transition-colors"
          >
            {t("home.refresh")}
          </button>
        </div>

        {rows.length === 0 ? (
          <div className="p-5">
            <EmptyView
              title={t("leaderboard.emptyTitle")}
              message={t("leaderboard.emptyMessage")}
            />
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-[#101B35]">
                <tr className="font-mono text-[10px] tracking-wider text-[#C3CEE0]/85 uppercase border-b border-white/12">
                  <th className="px-4 py-3">#</th>
                  <th className="px-3 py-3">{t("leaderboard.player")}</th>
                  <th className="px-2 py-3 text-right">Exact</th>
                  <th className="px-2 py-3 text-right">Total</th>
                  <th className="px-2 py-3 text-right">Acc %</th>
                  <th className="px-2 py-3 text-right">Streak</th>
                  <th className="px-4 py-3 text-right">{t("leaderboard.pts")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-sm tabular-nums">
                {rows.map((row) => {
                  const isMe = user?.id && row.userId === user.id;
                  return (
                    <tr
                      key={row.userId}
                      className={
                        isMe
                          ? "bg-[#B7F34A]/15 border-l-2 border-[#B7F34A]"
                          : row.rank === 1
                            ? "bg-[#F2B544]/8"
                            : "hover:bg-white/5"
                      }
                    >
                      <td className="px-4 py-3 font-mono font-bold text-[#B7F34A]">
                        #{row.rank}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#203B68] border border-white/15 font-mono text-[11px] font-bold text-white">
                            {initials(row.name)}
                          </span>
                          <span className="font-semibold text-white">
                            {row.name}
                            {isMe && (
                              <span className="ml-2 rounded-full bg-[#B7F34A] px-2 py-0.5 font-mono text-[9px] font-extrabold text-[#101B35] align-middle">
                                YOU
                              </span>
                            )}
                          </span>
                        </div>
                      </td>
                      <td className="px-2 py-3 text-right font-mono text-[#B7F34A]">
                        {row.correctPredictions ?? 0}
                      </td>
                      <td className="px-2 py-3 text-right font-mono text-[#C3CEE0]">
                        {row.totalPredictions ?? 0}
                      </td>
                      <td className="px-2 py-3 text-right font-mono text-[#35D5E8]">
                        {row.accuracy ?? 0}%
                      </td>
                      <td className="px-2 py-3 text-right font-mono text-[#FF713D]">
                        {(row.currentStreak ?? 0) > 0 ? (
                          <span className="inline-flex items-center gap-0.5 justify-end">
                            <Flame className="h-3.5 w-3.5" />
                            {row.currentStreak}
                          </span>
                        ) : (
                          "0"
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-extrabold text-white">
                        {row.points}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
