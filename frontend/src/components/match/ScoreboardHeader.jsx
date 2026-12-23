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
  if (label === "W" || String(label).includes("+W")) return "bg-coral text-white font-bold";
  if (label === "6") return "bg-lime text-green-deep font-bold";
  if (label === "4") return "bg-white/20 text-lime font-bold";
  return "bg-white/10 text-white/90";
}

function ConnectionPill({ status }) {
  if (status === "connected") {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-lime">
        <span className="h-2 w-2 rounded-full bg-lime" aria-hidden="true" />
        Live
      </span>
    );
  }
  if (status === "reconnecting") {
    return (
      <span
        role="status"
        className="inline-flex items-center gap-1.5 font-mono text-[11px] text-amber"
      >
        <span className="h-2 w-2 rounded-full bg-amber" aria-hidden="true" />
        Reconnecting...
      </span>
    );
  }
  if (status === "disconnected") {
    return (
      <span
        role="status"
        className="inline-flex items-center gap-1.5 font-mono text-[11px] text-coral"
      >
        <span className="h-2 w-2 rounded-full bg-coral" aria-hidden="true" />
        Disconnected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-white/70">
      Connecting...
    </span>
  );
}

export function ScoreboardHeader({ scoreboard, connectionStatus = "connecting" }) {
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
    <section className="rounded-xl bg-green-deep text-white overflow-hidden">
      <div className="p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/75">
          <span className="font-mono font-semibold text-lime uppercase">
            {scoreboard.teamA} vs {scoreboard.teamB} · Innings {scoreboard.innings} · Cycle {scoreboard.cycle}
          </span>
          <ConnectionPill status={connectionStatus} />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <TeamCrest code={battingCode} size="lg" onDark />
            <div className="min-w-0">
              <p className="text-sm font-medium text-white/80 truncate">
                {scoreboard.battingTeam}{" "}
                <span className="ml-1.5 font-mono text-[10px] text-lime uppercase">
                  {scoreboard.status === "completed" ? "Final" : "Batting"}
                </span>
              </p>
              <div className="flex items-baseline gap-2.5 tabular-nums">
                <span className="font-broadcast text-5xl sm:text-6xl font-extrabold leading-none text-lime">
                  {scoreboard.runs}/{scoreboard.wickets}
                </span>
                <span className="font-mono text-sm text-white/70">
                  ({scoreboard.overs} ov)
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-white/75 sm:text-right">
            <div>
              <p className="font-mono uppercase text-[10px] text-white/55">
                Bowling
              </p>
              <p className="font-semibold text-white">{scoreboard.bowlingTeam}</p>
            </div>
            <TeamCrest code={bowlingCode} size="sm" onDark />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-4 border-t border-white/15">
          <div className="space-y-1">
            {scoreboard.result ? (
              <p className="text-sm sm:text-base font-bold text-amber">
                {scoreboard.result}
              </p>
            ) : scoreboard.innings === 2 && scoreboard.target !== null ? (
              <p className="text-sm sm:text-base font-bold text-amber">
                Target {scoreboard.target} · Need {scoreboard.runsRequired} off{" "}
                {scoreboard.ballsRemaining} balls
              </p>
            ) : (
              <p className="text-sm font-semibold text-white/85">
                Simulated demo match · Innings {scoreboard.innings} in progress
              </p>
            )}
            <p className="font-mono text-xs text-white/70 tabular-nums">
              CRR {scoreboard.runRate}
              {scoreboard.requiredRunRate !== null
                ? ` · RRR ${scoreboard.requiredRunRate}`
                : ""}
              {scoreboard.partnership
                ? ` · Partnership ${scoreboard.partnership.runs} (${scoreboard.partnership.balls})`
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
                  className={`inline-flex h-8 min-w-8 px-1.5 items-center justify-center rounded-sm font-mono text-xs tabular-nums ${getBallClass(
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
        <div className="bg-black/20 px-5 sm:px-7 py-3.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs font-mono text-white/80 tabular-nums">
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
              {currentBowler.overs}-{currentBowler.runsConceded}-
              {currentBowler.wickets}{" "}
              <span className="text-white/60">
                (econ {currentBowler.economy})
              </span>
            </span>
          )}
        </div>
      )}
    </section>
  );
}
