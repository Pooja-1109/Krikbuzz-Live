import { useLanguage } from "../../context/LanguageContext.jsx";
import { EmptyView } from "../StateViews.jsx";

export function ScorecardPanel({ scoreboard }) {
  const { t } = useLanguage();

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

  return (
    <div className="space-y-5">
      {/* Batting Table */}
      <div className="rounded-xl bg-surface border border-line overflow-hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-3.5 border-b border-line">
          <h2 className="text-base font-bold text-white">
            {t("scorecard.battingHeading", { team: scoreboard.battingTeam })}
          </h2>
          <span className="font-mono text-xs text-lime tabular-nums">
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
            <table className="w-full text-left border-collapse text-xs sm:text-sm tabular-nums">
              <thead>
                <tr className="font-mono text-[10px] uppercase tracking-wider text-ink-muted border-b border-line bg-canvas/50">
                  <th className="px-5 py-2.5">{t("scorecard.batter")}</th>
                  <th className="px-2 py-2.5 text-right">R</th>
                  <th className="px-2 py-2.5 text-right">B</th>
                  <th className="px-2 py-2.5 text-right">4s</th>
                  <th className="px-2 py-2.5 text-right">6s</th>
                  <th className="px-5 py-2.5 text-right">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {batters.map((b) => {
                  const sr = b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : "0.0";
                  const onStrike = !b.out && b.name === scoreboard.striker;
                  return (
                    <tr key={b.name} className={onStrike ? "bg-surface-elevated/60" : ""}>
                      <td className="px-5 py-3">
                        <p className="font-semibold text-white">
                          {b.name}
                          {onStrike ? (
                            <span className="text-lime ml-0.5">*</span>
                          ) : null}
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          {b.out ? b.dismissal || t("scorecard.out") : t("scorecard.notOut")}
                        </p>
                      </td>
                      <td className="px-2 py-3 text-right font-mono font-bold text-lime">
                        {b.runs}
                      </td>
                      <td className="px-2 py-3 text-right font-mono text-ink-secondary">
                        {b.balls}
                      </td>
                      <td className="px-2 py-3 text-right font-mono text-ink-secondary">
                        {b.fours ?? 0}
                      </td>
                      <td className="px-2 py-3 text-right font-mono text-ink-secondary">
                        {b.sixes ?? 0}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-cyan">
                        {sr}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-5 py-3 border-t border-line bg-canvas/40 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary font-mono tabular-nums">
          <span>
            {t("scorecard.extras")}{" "}
            <strong className="text-white">{extras.total ?? 0}</strong> (wd{" "}
            {extras.wide ?? 0}, nb {extras.noball ?? 0}, b {extras.bye ?? 0}, lb{" "}
            {extras.legbye ?? 0})
          </span>
          <span>
            {t("scorecard.total")}{" "}
            <strong className="text-lime">
              {scoreboard.runs}/{scoreboard.wickets}
            </strong>
          </span>
        </div>
      </div>

      {/* Bowling Table */}
      <div className="rounded-xl bg-surface border border-line overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line">
          <h2 className="text-base font-bold text-white">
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
            <table className="w-full text-left border-collapse text-xs sm:text-sm tabular-nums">
              <thead>
                <tr className="font-mono text-[10px] uppercase tracking-wider text-ink-muted border-b border-line bg-canvas/50">
                  <th className="px-5 py-2.5">{t("scorecard.bowler")}</th>
                  <th className="px-2 py-2.5 text-right">O</th>
                  <th className="px-2 py-2.5 text-right">R</th>
                  <th className="px-2 py-2.5 text-right">W</th>
                  <th className="px-5 py-2.5 text-right">Econ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {bowlers.map((bw) => (
                  <tr key={bw.name}>
                    <td className="px-5 py-3 font-semibold text-white">
                      {bw.name}
                    </td>
                    <td className="px-2 py-3 text-right font-mono text-ink-secondary">
                      {bw.overs}
                    </td>
                    <td className="px-2 py-3 text-right font-mono text-ink-secondary">
                      {bw.runsConceded}
                    </td>
                    <td className="px-2 py-3 text-right font-mono font-bold text-coral">
                      {bw.wickets}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-cyan">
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
