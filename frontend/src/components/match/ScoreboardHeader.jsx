import { useLanguage } from "../../context/LanguageContext.jsx";
import { TeamCrest } from "../TeamCrest.jsx";

function teamCode(name) {
  const map = {
    India: "IND",
    Australia: "AUS",
    England: "ENG",
    "South Africa": "SA",
    "New Zealand": "NZ",
    Pakistan: "PAK",
    "Sri Lanka": "SL",
    "West Indies": "WI",
  };
  return map[name] || String(name || "TM").slice(0, 3).toUpperCase();
}

function getBallClass(label) {
  if (label === "W" || String(label).includes("+W")) {
    return "bg-coral text-white font-bold";
  }
  if (label === "6") return "bg-lime text-canvas font-bold";
  if (label === "4") return "bg-cyan text-canvas font-bold";
  return "bg-surface-elevated text-ink-secondary";
}

function ConnectionPill({ status, t }) {
  if (status === "connected") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-canvas/70 border border-lime/40 px-2.5 py-0.5 font-mono text-[11px] font-bold text-lime">
        <span className="h-1.5 w-1.5 rounded-full bg-lime animate-pulse-live" aria-hidden="true" />
        {t("status.connected")}
      </span>
    );
  }
  if (status === "reconnecting") {
    return (
      <span
        role="status"
        className="inline-flex items-center gap-1.5 rounded-full bg-canvas/70 border border-amber/40 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-amber" aria-hidden="true" />
        {t("status.reconnecting")}
      </span>
    );
  }
  if (status === "disconnected") {
    return (
      <span
        role="status"
        className="inline-flex items-center gap-1.5 rounded-full bg-canvas/70 border border-coral/40 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-coral"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-coral" aria-hidden="true" />
        {t("status.disconnected")}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-canvas/70 border border-line px-2.5 py-0.5 font-mono text-[11px] text-ink-muted">
      {t("status.connecting")}
    </span>
  );
}

export function ScoreboardHeader({ scoreboard, connectionStatus = "connecting" }) {
  const { t } = useLanguage();
  if (!scoreboard) return null;

  const battingCode = teamCode(scoreboard.battingTeam);
  const bowlingCode = teamCode(scoreboard.bowlingTeam);
  const activeBatters = Object.values(scoreboard.batters || {}).filter(
    (b) =>
      !b.out &&
      (b.name === scoreboard.striker || b.name === scoreboard.nonStriker)
  );
  const currentBowler = scoreboard.currentBowler
    ? scoreboard.bowlers?.[scoreboard.currentBowler] || null
    : null;

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="bg-gradient-to-br from-[#102033] via-surface to-surface p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-mono font-semibold text-cyan uppercase">
            {scoreboard.teamA} vs {scoreboard.teamB} ·{" "}
            <span className="whitespace-nowrap">
              {t("match.inningsLabel", { n: scoreboard.innings })}
            </span>{" "}
            ·{" "}
            <span className="whitespace-nowrap">
              {t("match.cycleLabel", { n: scoreboard.cycle })}
            </span>{" "}
            <span className="text-ink-muted whitespace-nowrap">
              · {t("match.demoTag")}
            </span>
          </span>
          <ConnectionPill status={connectionStatus} t={t} />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <TeamCrest code={battingCode} size="lg" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink-secondary truncate">
                {scoreboard.battingTeam}{" "}
                <span className="ml-1.5 font-mono text-[10px] font-bold text-lime uppercase">
                  {scoreboard.status === "completed"
                    ? t("status.final")
                    : t("status.batting")}
                </span>
              </p>
              <div
                key={scoreboard.lastSeq}
                className="flex items-baseline gap-2.5 tabular-nums animate-score-pop"
              >
                <span className="font-broadcast text-5xl sm:text-6xl font-extrabold leading-none text-lime">
                  {scoreboard.runs}/{scoreboard.wickets}
                </span>
                <span className="font-mono text-sm text-ink-muted">
                  ({scoreboard.overs} ov)
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-ink-secondary sm:text-right">
            <div>
              <p className="font-mono uppercase text-[10px] text-ink-muted">
                {t("status.bowling")}
              </p>
              <p className="font-semibold text-white">{scoreboard.bowlingTeam}</p>
            </div>
            <TeamCrest code={bowlingCode} size="sm" />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-4 border-t border-line">
          <div className="space-y-1">
            {scoreboard.result ? (
              <p className="text-sm sm:text-base font-bold text-amber">
                {scoreboard.result}
              </p>
            ) : scoreboard.innings === 2 && scoreboard.target !== null ? (
              <p className="text-sm sm:text-base font-bold text-amber">
                {t("match.targetLine", {
                  target: scoreboard.target,
                  runs: scoreboard.runsRequired,
                  balls: scoreboard.ballsRemaining,
                })}
              </p>
            ) : (
              <p className="text-sm font-semibold text-ink-secondary">
                {t("match.demoInProgress", { innings: scoreboard.innings })}
              </p>
            )}
            <p className="font-mono text-xs text-ink-muted tabular-nums">
              CRR <span className="text-white">{scoreboard.runRate}</span>
              {scoreboard.requiredRunRate !== null ? (
                <>
                  {" "}
                  · RRR{" "}
                  <span className="text-amber">{scoreboard.requiredRunRate}</span>
                </>
              ) : null}
              {scoreboard.partnership
                ? ` · ${t("match.partnership")} ${scoreboard.partnership.runs} (${scoreboard.partnership.balls})`
                : ""}
            </p>
          </div>

          {scoreboard.lastSixBalls?.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-1.5"
              aria-label="Last six deliveries"
            >
              {scoreboard.lastSixBalls.map((ball, idx) => (
                <span
                  key={`${ball}-${idx}`}
                  className={`inline-flex h-8 min-w-8 px-1.5 items-center justify-center rounded-md font-mono text-xs tabular-nums ${getBallClass(
                    ball
                  )}`}
                >
                  {ball}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {(activeBatters.length > 0 || currentBowler) && (
        <div className="border-t border-line bg-canvas/60 px-5 sm:px-7 py-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs font-mono text-ink-secondary tabular-nums">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            {activeBatters.map((b) => (
              <span key={b.name}>
                <strong className="text-white font-sans font-semibold">
                  {b.name}
                  {b.name === scoreboard.striker ? "*" : ""}
                </strong>{" "}
                <span className="text-lime font-bold">{b.runs}</span> ({b.balls})
              </span>
            ))}
          </div>
          {currentBowler && (
            <span>
              <strong className="text-white font-sans font-semibold">
                {currentBowler.name}
              </strong>{" "}
              <span className="text-cyan">
                {currentBowler.overs}-{currentBowler.runsConceded}-
                {currentBowler.wickets}
              </span>{" "}
              <span className="text-ink-muted">
                (econ {currentBowler.economy})
              </span>
            </span>
          )}
        </div>
      )}
    </section>
  );
}
