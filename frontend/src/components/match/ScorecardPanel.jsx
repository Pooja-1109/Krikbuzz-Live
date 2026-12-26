import { Clock, Users, WifiOff } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext.jsx";
import { formatOfflineTimestamp } from "../../services/offlineScorecard.js";
import { EmptyView } from "../StateViews.jsx";
import { PlayerAvatar } from "./ScoreboardHeader.jsx";

export function ScorecardPanel({
  scoreboard,
  isOffline = false,
  lastUpdatedAt = null,
}) {
  const { t, locale } = useLanguage();

  if (!scoreboard) {
    return (
      <EmptyView
        title={t("scorecard.noDataTitle")}
        message={t("scorecard.noDataMessage")}
      />
    );
  }

  const batters = Object.values(scoreboard.batters || {});
  const bowlers = Object.values(scoreboard.bowlers || {});
  const extras = scoreboard.extras || {};
  const fallOfWickets = Array.isArray(scoreboard.fallOfWickets)
    ? scoreboard.fallOfWickets
    : [];

  return (
    <div className="space-y-5">
      {isOffline && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber/35 bg-amber/10 px-4 py-2.5 text-xs text-[#f4d89e]"
        >
          <span className="inline-flex items-center gap-2 font-semibold">
            <WifiOff className="h-3.5 w-3.5 text-amber shrink-0" />
            <span className="rounded-full bg-amber px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#101B35] uppercase">
              Offline
            </span>
            Showing saved scorecard (not live)
          </span>
          {lastUpdatedAt && (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-amber">
              <Clock className="h-3 w-3" />
              {formatOfflineTimestamp(lastUpdatedAt, locale)}
            </span>
          )}
        </div>
      )}

      {scoreboard.partnership && (scoreboard.striker || scoreboard.nonStriker) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#35D5E8]/30 bg-gradient-to-r from-[#172747] to-[#203B68] px-5 py-3.5 text-sm">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#35D5E8]" />
            <span className="font-bold text-white">Current Partnership</span>
            <span className="text-[#DCE6F5]">
              {scoreboard.striker || "—"} &amp; {scoreboard.nonStriker || "—"}
            </span>
          </div>
          <span className="font-mono font-bold text-[#B7F34A] tabular-nums">
            {scoreboard.partnership.runs} runs ({scoreboard.partnership.balls} balls)
          </span>
        </div>
      )}

      {/* Batting Table */}
      <div className="rounded-2xl bg-[#172747] border border-white/12 overflow-hidden shadow-lg">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-3.5 border-b border-white/12 bg-[#203B68]/50">
          <h2 className="text-base sm:text-lg font-bold text-white">
            {t("scorecard.battingHeading", { team: scoreboard.battingTeam })}
          </h2>
          <span className="font-mono text-sm font-bold text-[#B7F34A] tabular-nums">
            {scoreboard.runs}/{scoreboard.wickets} ({scoreboard.overs} ov)
          </span>
        </div>

        {batters.length === 0 ? (
          <div className="p-4">
            <EmptyView
              title={t("scorecard.inningsYetTitle")}
              message={t("scorecard.inningsYetMessage")}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm tabular-nums">
              <thead>
                <tr className="font-mono text-[11px] uppercase tracking-wider text-[#C3CEE0]/85 border-b border-white/12 bg-[#101B35]/60">
                  <th className="px-5 py-3">{t("scorecard.batter")}</th>
                  <th className="px-2 py-3 text-right">R</th>
                  <th className="px-2 py-3 text-right">B</th>
                  <th className="px-2 py-3 text-right">4s</th>
                  <th className="px-2 py-3 text-right">6s</th>
                  <th className="px-5 py-3 text-right">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {batters.map((b) => {
                  const sr = b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : "0.0";
                  const onStrike = !b.out && b.name === scoreboard.striker;
                  return (
                    <tr
                      key={b.name}
                      className={onStrike ? "bg-[#203B68]/65" : "hover:bg-white/5"}
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <PlayerAvatar name={b.name} team={scoreboard.battingTeam} size="sm" />
                          <div>
                            <p className="font-semibold text-white">
                              {b.name}
                              {onStrike ? (
                                <span className="text-[#B7F34A] ml-0.5">*</span>
                              ) : null}
                            </p>
                            <p className="text-[11px] text-[#C3CEE0]/75">
                              {b.out ? b.dismissal || t("scorecard.out") : t("scorecard.notOut")}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-3 text-right font-mono font-bold text-[#B7F34A]">
                        {b.runs}
                      </td>
                      <td className="px-2 py-3 text-right font-mono text-[#DCE6F5]">
                        {b.balls}
                      </td>
                      <td className="px-2 py-3 text-right font-mono text-[#35D5E8]">
                        {b.fours ?? 0}
                      </td>
                      <td className="px-2 py-3 text-right font-mono text-[#B7F34A]">
                        {b.sixes ?? 0}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-white">
                        {sr}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-5 py-3 border-t border-white/12 bg-[#101B35]/60 flex flex-wrap items-center justify-between gap-2 text-xs text-[#C3CEE0] font-mono tabular-nums">
          <span>
            {t("scorecard.extras")}{" "}
            <strong className="text-white">{extras.total ?? 0}</strong> (wd{" "}
            {extras.wide ?? 0}, nb {extras.noball ?? 0}, b {extras.bye ?? 0}, lb{" "}
            {extras.legbye ?? 0})
          </span>
          <span>
            {t("scorecard.total")}{" "}
            <strong className="text-[#B7F34A]">
              {scoreboard.runs}/{scoreboard.wickets}
            </strong>
          </span>
        </div>
      </div>

      {fallOfWickets.length > 0 && (
        <div className="rounded-2xl bg-[#172747] border border-white/12 p-4 sm:p-5 space-y-2.5">
          <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#FF713D]">
            Fall of Wickets
          </h3>
          <div className="flex flex-wrap gap-2">
            {fallOfWickets.map((fow) => (
              <span
                key={`${fow.wicketNumber}-${fow.overs}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#FF713D]/35 bg-[#101B35]/70 px-3 py-1.5 text-xs font-mono tabular-nums"
              >
                <strong className="text-[#FF713D]">
                  {fow.wicketNumber}-{fow.score}
                </strong>
                <span className="text-white font-sans font-semibold">{fow.batter}</span>
                <span className="text-[#C3CEE0]/75">({fow.overs} ov)</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Bowling Table */}
      <div className="rounded-2xl bg-[#172747] border border-white/12 overflow-hidden shadow-lg">
        <div className="px-5 py-3.5 border-b border-white/12 bg-[#203B68]/50">
          <h2 className="text-base sm:text-lg font-bold text-white">
            {t("scorecard.bowlingHeading", { team: scoreboard.bowlingTeam })}
          </h2>
        </div>

        {bowlers.length === 0 ? (
          <div className="p-4">
            <EmptyView
              title={t("scorecard.noBowlingTitle")}
              message={t("scorecard.noBowlingMessage")}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm tabular-nums">
              <thead>
                <tr className="font-mono text-[11px] uppercase tracking-wider text-[#C3CEE0]/85 border-b border-white/12 bg-[#101B35]/60">
                  <th className="px-5 py-3">{t("scorecard.bowler")}</th>
                  <th className="px-2 py-3 text-right">O</th>
                  <th className="px-2 py-3 text-right">M</th>
                  <th className="px-2 py-3 text-right">R</th>
                  <th className="px-2 py-3 text-right">W</th>
                  <th className="px-5 py-3 text-right">Econ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {bowlers.map((bw) => (
                  <tr key={bw.name} className="hover:bg-white/5">
                    <td className="px-5 py-3 font-semibold text-white">
                      <div className="flex items-center gap-3">
                        <PlayerAvatar name={bw.name} team={scoreboard.bowlingTeam} size="sm" />
                        <span>{bw.name}</span>
                      </div>
                    </td>
                    <td className="px-2 py-3 text-right font-mono text-[#DCE6F5]">
                      {bw.overs}
                    </td>
                    <td className="px-2 py-3 text-right font-mono text-[#DCE6F5]">
                      {bw.maidens ?? 0}
                    </td>
                    <td className="px-2 py-3 text-right font-mono text-[#DCE6F5]">
                      {bw.runsConceded}
                    </td>
                    <td className="px-2 py-3 text-right font-mono font-bold text-[#FF713D]">
                      {bw.wickets}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-[#35D5E8]">
                      {bw.economy}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
