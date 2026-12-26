import { ArrowRight, Trophy } from "lucide-react";
import { Link } from "react-router-dom";
import { LeaderboardPanel } from "../components/match/LeaderboardPanel.jsx";
import { useMatchFeed } from "../hooks/useMatchFeed.js";

export function LeaderboardPage() {
  const { leaderboard } = useMatchFeed("demo");

  return (
    <div className="bg-canvas text-ink">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        <header className="relative overflow-hidden rounded-3xl border border-purple/35 bg-gradient-to-r from-[#1e1848] via-[#172747] to-[#113142] p-6 sm:p-8 shadow-[0_16px_40px_rgba(3,9,20,0.48)]">
          <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-purple/25 blur-3xl" aria-hidden="true" />
          <div className="relative flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-amber/15 border border-amber/40 px-3 py-1 font-mono text-[11px] font-bold text-amber uppercase">
                <Trophy className="h-3.5 w-3.5" />
                Live Predictor Rankings
              </span>
              <h1 className="font-broadcast text-3xl sm:text-5xl font-extrabold uppercase text-white leading-none">
                Leaderboard
              </h1>
              <p className="text-xs sm:text-sm text-[#C3CEE0] max-w-xl">
                Real rankings computed strictly from scored predictions in the simulated Demo Match — showing points, exact hits, accuracy percentage, total predictions, and active streaks.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/predictions"
                className="inline-flex items-center gap-1.5 rounded-full bg-lime px-4 py-2 text-xs font-extrabold text-[#101B35] hover:bg-[#a6e635] transition-colors"
              >
                Make a Prediction
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                to="/demo"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:border-cyan hover:text-cyan transition-colors"
              >
                Open Demo Live
              </Link>
            </div>
          </div>
        </header>

        <LeaderboardPanel matchId="demo" liveRows={leaderboard} />
      </div>
    </div>
  );
}
