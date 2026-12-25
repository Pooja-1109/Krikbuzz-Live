import {
  ArrowRight,
  MessageSquare,
  Radio,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import stadiumMcgImg from "../assets/images/stadium-mcg.webp";
import { fetchMatchDetail } from "../services/api.js";
import { createLiveSocket } from "../services/liveSocket.js";
import { SafeImage } from "./SafeImage.jsx";

function ballChipStyle(label) {
  const s = String(label || "").toUpperCase();
  if (s === "W") return "bg-coral text-white ring-coral/60";
  if (s === "6") return "bg-lime text-canvas ring-lime/60";
  if (s === "4") return "bg-cyan text-canvas ring-cyan/60";
  if (s.includes("WD") || s.includes("NB")) return "bg-amber text-canvas ring-amber/60";
  if (s === "0") return "bg-white/12 text-white/75 ring-white/15";
  return "bg-white/20 text-white ring-white/25";
}

function teamCode(name = "") {
  const words = String(name).trim().split(/\s+/);
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.slice(0, 3).map((w) => w[0]).join("").toUpperCase();
}

export function FeaturedDemoMatchCard({ onStatusUpdate }) {
  const [scoreboard, setScoreboard] = useState(null);
  const [wsStatus, setWsStatus] = useState("connecting");
  const [loading, setLoading] = useState(true);
  const [flash, setFlash] = useState(false);
  const lastSeqRef = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    let socket = null;
    let flashTimer = null;

    fetchMatchDetail("demo", controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        if (res?.scoreboard) {
          setScoreboard(res.scoreboard);
          lastSeqRef.current = res.lastSeq ?? res.scoreboard.lastSeq ?? 0;
          onStatusUpdate?.(res.scoreboard);
        }
      })
      .catch(() => {
        // Non-fatal: card hides gracefully if simulator backend is offline
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    socket = createLiveSocket({
      matchId: "demo",
      getSince: () => lastSeqRef.current,
      onStatusChange: (status) => {
        setWsStatus(status);
      },
      onEvent: (event) => {
        if (event?.type === "snapshot" && event.scoreboard) {
          setScoreboard(event.scoreboard);
          lastSeqRef.current = event.lastSeq ?? event.scoreboard.lastSeq ?? 0;
          onStatusUpdate?.(event.scoreboard);
          return;
        }
        if (event?.type === "ball" && event.scoreboard) {
          if (Number.isInteger(event.seq) && event.seq <= lastSeqRef.current) return;
          lastSeqRef.current = event.seq ?? lastSeqRef.current;
          setScoreboard(event.scoreboard);
          onStatusUpdate?.(event.scoreboard);
          setFlash(true);
          if (flashTimer) clearTimeout(flashTimer);
          flashTimer = setTimeout(() => setFlash(false), 600);
        }
      },
    });
    socket.connect();

    return () => {
      controller.abort();
      if (flashTimer) clearTimeout(flashTimer);
      socket?.close();
    };
  }, [onStatusUpdate]);

  if (loading && !scoreboard) {
    return (
      <div
        aria-hidden="true"
        className="h-48 rounded-3xl border border-line bg-surface animate-pulse"
      />
    );
  }

  if (!scoreboard) return null;

  const batting = scoreboard.battingTeam || scoreboard.teamA || "Team A";
  const bowling = scoreboard.bowlingTeam || scoreboard.teamB || "Team B";
  const lastSix = Array.isArray(scoreboard.lastSixBalls) ? scoreboard.lastSixBalls : [];
  const strikerObj = scoreboard.striker ? scoreboard.batters?.[scoreboard.striker] : null;
  const nonStrikerObj = scoreboard.nonStriker ? scoreboard.batters?.[scoreboard.nonStriker] : null;
  const bowlerObj = scoreboard.currentBowler ? scoreboard.bowlers?.[scoreboard.currentBowler] : null;

  return (
    <article
      aria-label="Simulated live demo match"
      className="relative overflow-hidden rounded-3xl border border-cyan/35 bg-gradient-to-br from-[#0e2347] via-[#131f49] to-[#0c2638] shadow-[0_18px_46px_rgba(3,9,20,0.52)]"
    >
      {/* Stadium backdrop */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <SafeImage
          src={stadiumMcgImg}
          alt=""
          className="h-full w-full opacity-22"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#091833]/96 via-[#101e46]/88 to-[#0a2334]/92" />
        <div className="absolute -left-16 -bottom-16 h-56 w-56 rounded-full bg-purple/25 blur-3xl" />
        <div className="absolute -right-12 -top-16 h-56 w-56 rounded-full bg-cyan/20 blur-3xl" />
      </div>

      {/* Top accent strip */}
      <div
        className="relative h-1 w-full bg-gradient-to-r from-lime via-cyan to-purple"
        aria-hidden="true"
      />

      <div className="relative p-5 sm:p-6 lg:p-7 space-y-5">
        {/* Top Labels: CLEAR Demo Match Distinction */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lime px-3 py-1 font-mono text-[11px] font-extrabold tracking-wider text-canvas uppercase shadow-[0_0_18px_rgba(182,240,66,0.35)]">
              <span className="h-2 w-2 rounded-full bg-canvas animate-pulse-live" />
              Simulated Live
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber/50 bg-amber/15 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-amber uppercase">
              Demo Match
            </span>
            <span className="rounded-full border border-white/15 bg-white/8 px-2.5 py-0.5 font-mono text-[10px] text-ink-secondary">
              Innings {scoreboard.innings ?? 1} · {scoreboard.oversLimit ?? 5}-over T5
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-muted">
            <Radio
              className={`h-3.5 w-3.5 ${
                wsStatus === "connected" ? "text-lime" : "text-amber"
              }`}
            />
            {wsStatus === "connected" ? "WebSocket stream active" : "Reconnecting..."}
          </span>
        </div>

        {/* Main Score Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Scoreboard */}
          <div className="lg:col-span-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-white/12 bg-[#071225]/75 p-4 sm:p-5 backdrop-blur-sm">
            <div className="space-y-2.5 min-w-0">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-lime to-[#84cc16] font-broadcast text-lg font-extrabold text-canvas shadow">
                  {teamCode(batting)}
                </span>
                <div className="min-w-0">
                  <p className="text-lg sm:text-xl font-extrabold text-white truncate">
                    {batting}
                  </p>
                  <p className="font-mono text-[11px] text-cyan uppercase tracking-wide">
                    Batting · vs {bowling}
                  </p>
                </div>
              </div>

              {(strikerObj || bowlerObj) && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary font-mono tabular-nums">
                  {strikerObj && (
                    <span>
                      <strong className="text-white">{scoreboard.striker}*</strong>{" "}
                      {strikerObj.runs} ({strikerObj.balls})
                    </span>
                  )}
                  {nonStrikerObj && (
                    <span>
                      {scoreboard.nonStriker} {nonStrikerObj.runs} ({nonStrikerObj.balls})
                    </span>
                  )}
                  {bowlerObj && (
                    <span className="text-cyan">
                      {scoreboard.currentBowler} {bowlerObj.wickets}/{bowlerObj.runsConceded} ({bowlerObj.overs})
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="shrink-0 sm:text-right tabular-nums">
              <p
                className={`font-broadcast text-5xl sm:text-6xl font-extrabold leading-none transition-colors ${
                  flash ? "text-cyan" : "text-lime"
                }`}
              >
                {scoreboard.runs ?? 0}/{scoreboard.wickets ?? 0}
              </p>
              <p className="mt-1 font-mono text-xs text-white/90">
                {scoreboard.overs ?? "0.0"} ov · RR{" "}
                <strong className="text-cyan">{scoreboard.runRate ?? "0.00"}</strong>
              </p>
              {scoreboard.target && (
                <p className="mt-0.5 font-mono text-[11px] text-amber">
                  Target {scoreboard.target} · Need {scoreboard.runsRequired} off{" "}
                  {scoreboard.ballsRemaining}
                </p>
              )}
            </div>
          </div>

          {/* Last 6 Balls + Actions */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                Recent Balls (Ball #{lastSeqRef.current})
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {lastSix.length === 0 ? (
                  <span className="text-xs text-ink-muted">Awaiting next delivery...</span>
                ) : (
                  lastSix.map((ball, idx) => (
                    <span
                      key={`${lastSeqRef.current}-${idx}`}
                      className={`inline-flex h-9 min-w-9 px-2 items-center justify-center rounded-full ring-1 font-mono text-xs font-extrabold tabular-nums ${ballChipStyle(ball)}`}
                    >
                      {ball}
                    </span>
                  ))
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/matches/demo"
                className="inline-flex items-center gap-1.5 rounded-full bg-lime px-4 py-2 text-xs sm:text-sm font-extrabold text-canvas shadow-[0_6px_18px_rgba(182,240,66,0.3)] hover:bg-lime-dim transition-colors"
              >
                Open Match Centre
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/matches/demo?tab=predictions"
                className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/8 px-3 py-2 text-xs font-semibold text-white hover:border-coral hover:text-coral transition-colors"
              >
                <Target className="h-3.5 w-3.5" />
                Predict
              </Link>
              <Link
                to="/matches/demo?tab=chat"
                className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/8 px-3 py-2 text-xs font-semibold text-white hover:border-cyan hover:text-cyan transition-colors"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Chat
              </Link>
              <Link
                to="/matches/demo?tab=ask"
                className="inline-flex items-center gap-1 rounded-full border border-purple/40 bg-purple/15 px-3 py-2 text-xs font-semibold text-white hover:border-purple hover:bg-purple/30 transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5 text-cyan" />
                Ask AI
              </Link>
            </div>
          </div>
        </div>

        {/* Clear honesty caption */}
        <p className="flex items-center gap-1.5 text-[11px] text-ink-muted border-t border-white/10 pt-3">
          <Trophy className="h-3.5 w-3.5 shrink-0 text-amber" />
          <span>
            Built-in simulated match powering WebSocket replay, predictions, chat moderation, and AI commentary. Strictly separate from official CricketData matches below.
          </span>
        </p>
      </div>
    </article>
  );
}
