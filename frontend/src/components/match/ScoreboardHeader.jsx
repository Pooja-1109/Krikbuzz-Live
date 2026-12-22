import { TeamCrest } from "../TeamCrest.jsx";

function getBallClass(ball) {
  if (ball === "W") return "bg-coral text-white font-bold";
  if (ball === "6") return "bg-lime text-green-deep font-bold";
  if (ball === "4") return "bg-white/20 text-lime font-bold";
  return "bg-white/10 text-white/90";
}

export function ScoreboardHeader({ match }) {
  return (
    <section className="rounded-xl bg-green-deep text-white overflow-hidden">
      <div className="p-5 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/75">
          <span className="font-mono font-semibold text-lime uppercase">
            {match.format} · {match.series} · {match.title}
          </span>
          <span className="font-mono">{match.statusLabel} · Preview</span>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:items-center">
          {[match.teams.first, match.teams.second].map((team) => (
            <div key={team.code} className="flex items-center gap-3.5">
              <TeamCrest code={team.code} size="lg" onDark />
              <div className="min-w-0">
                <p className="text-sm font-medium text-white/80 truncate">
                  {team.name}
                  {team.isBatting && (
                    <span className="ml-2 font-mono text-[10px] text-lime uppercase">
                      Batting
                    </span>
                  )}
                </p>
                <div className="flex items-baseline gap-2 tabular-nums">
                  {team.score === "Yet to bat" ? (
                    <span className="text-sm text-white/60">Yet to bat</span>
                  ) : (
                    <>
                      <span
                        className={`font-broadcast text-4xl sm:text-5xl font-extrabold leading-none ${
                          team.isBatting ? "text-lime" : "text-white"
                        }`}
                      >
                        {team.score}
                      </span>
                      <span className="font-mono text-xs text-white/65">
                        ({team.overs})
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-4 border-t border-white/15">
          <div className="space-y-1">
            <p className="text-sm sm:text-base font-bold text-amber">
              {match.summaryLine}
            </p>
            <p className="font-mono text-xs text-white/70 tabular-nums">
              CRR {match.crr} · RRR {match.rrr}
              {match.partnership !== "—" && ` · Partnership ${match.partnership}`}
            </p>
          </div>

          {match.recentBalls.length > 0 && (
            <div className="flex items-center gap-1.5">
              {match.recentBalls.map((ball, idx) => (
                <span
                  key={`${ball}-${idx}`}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-sm font-mono text-xs tabular-nums ${getBallClass(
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

      {(match.batters.length > 0 || match.bowler) && (
        <div className="bg-black/20 px-5 sm:px-7 py-3.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs font-mono text-white/80 tabular-nums">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            {match.batters.map((b) => (
              <span key={b.name}>
                <strong className="text-white font-sans font-semibold">
                  {b.name}
                  {b.onStrike ? "*" : ""}
                </strong>{" "}
                <span className="text-lime font-bold">{b.runs}</span> ({b.balls})
              </span>
            ))}
          </div>
          {match.bowler && (
            <span>
              <strong className="text-white font-sans font-semibold">
                {match.bowler.name}
              </strong>{" "}
              {match.bowler.overs}-{match.bowler.runs}-{match.bowler.wickets}{" "}
              <span className="text-white/60">(econ {match.bowler.econ})</span>
            </span>
          )}
        </div>
      )}
    </section>
  );
}
