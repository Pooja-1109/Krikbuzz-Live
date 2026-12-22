import { ArrowLeft, MapPin } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AskMatchPanel } from "../components/match/AskMatchPanel.jsx";
import { CommentaryPanel } from "../components/match/CommentaryPanel.jsx";
import { FanChatPanel } from "../components/match/FanChatPanel.jsx";
import { LeaderboardPanel } from "../components/match/LeaderboardPanel.jsx";
import { PredictionsPanel } from "../components/match/PredictionsPanel.jsx";
import { ScoreboardHeader } from "../components/match/ScoreboardHeader.jsx";
import { SafeImage } from "../components/SafeImage.jsx";
import {
  getFeaturedMatch,
  getMatchById,
  PREVIEW_MATCHES,
} from "../services/previewMatches.js";

const TABS = [
  { key: "commentary", label: "Commentary" },
  { key: "predictions", label: "Predictions" },
  { key: "leaderboard", label: "Leaderboard" },
  { key: "chat", label: "Fan Chat" },
  { key: "ask", label: "Ask the Match" },
];

export function MatchCentrePage() {
  const { matchId } = useParams();
  const [activeTab, setActiveTab] = useState("commentary");

  const match = getMatchById(matchId) || getFeaturedMatch();
  const isFallback = Boolean(matchId && !getMatchById(matchId));

  return (
    <div className="bg-cream">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Top bar: back link + compact match switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-green hover:underline w-fit"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Matches
          </Link>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {PREVIEW_MATCHES.map((item) => (
              <Link
                key={item.id}
                to={`/matches/${item.id}`}
                className={`shrink-0 rounded-md px-3 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
                  item.id === match.id
                    ? "bg-green text-lime"
                    : "bg-white border border-rule text-ink-secondary hover:border-green"
                }`}
              >
                {item.teams.second.code} v {item.teams.first.code}
              </Link>
            ))}
          </div>
        </div>

        {isFallback && (
          <p className="rounded-md bg-coral-soft px-4 py-2.5 text-xs text-[#b83f12]">
            Match “{matchId}” was not found. Showing the featured demo match.
          </p>
        )}

        {/* Focused Cricket-Green Scoreboard */}
        <ScoreboardHeader match={match} />

        {/* Unified clean tab bar */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-rule pb-3"
          role="tablist"
          aria-label="Match Centre sections"
        >
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`shrink-0 rounded-md px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                activeTab === tab.key
                  ? "bg-green text-white"
                  : "text-ink-secondary hover:bg-cream-dark"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Simple Two-Column Content Area */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-8">
            {activeTab === "commentary" && (
              <CommentaryPanel commentary={match.commentary} />
            )}
            {activeTab === "predictions" && <PredictionsPanel />}
            {activeTab === "leaderboard" && <LeaderboardPanel />}
            {activeTab === "chat" && <FanChatPanel />}
            {activeTab === "ask" && <AskMatchPanel />}
          </div>

          <aside className="lg:col-span-4 space-y-4">
            <div className="overflow-hidden rounded-xl bg-white border border-rule">
              <div className="aspect-[16/10] w-full bg-cream-dark">
                <SafeImage
                  src={match.image}
                  alt={match.imageAlt}
                  className="h-full w-full"
                />
              </div>
              <div className="p-4 space-y-2 text-sm">
                <p className="font-bold text-green-deep">{match.series}</p>
                <p className="flex items-center gap-1.5 text-xs text-ink-secondary">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-green" />
                  {match.venue}
                </p>
                <p className="text-xs text-ink-muted pt-2 border-t border-rule">
                  {match.toss}
                </p>
              </div>
            </div>

            <p className="rounded-lg bg-cream-dark px-4 py-3 text-xs leading-relaxed text-ink-secondary">
              Stage 1 UI preview — scores, commentary, predictions, leaderboard,
              chat, and AI insights are static and not connected to realtime
              services yet.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
