import { ArrowLeft, MapPin } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AskMatchPanel } from "../components/match/AskMatchPanel.jsx";
import { CommentaryPanel } from "../components/match/CommentaryPanel.jsx";
import { FanChatPanel } from "../components/match/FanChatPanel.jsx";
import { LeaderboardPanel } from "../components/match/LeaderboardPanel.jsx";
import { PredictionsPanel } from "../components/match/PredictionsPanel.jsx";
import { ScoreboardHeader } from "../components/match/ScoreboardHeader.jsx";
import { SafeImage } from "../components/SafeImage.jsx";
import { ErrorView, LoadingView } from "../components/StateViews.jsx";
import { useMatchFeed } from "../hooks/useMatchFeed.js";
import { fetchMatches } from "../services/api.js";
import { HERO_IMAGE } from "../services/previewMatches.js";

const TABS = [
  { key: "commentary", label: "Commentary" },
  { key: "predictions", label: "Predictions" },
  { key: "leaderboard", label: "Leaderboard" },
  { key: "chat", label: "Fan Chat" },
  { key: "ask", label: "Ask the Match" },
];

export function MatchCentrePage() {
  const { matchId } = useParams();
  const activeMatchId = matchId || "demo";
  const [activeTab, setActiveTab] = useState("commentary");
  const [availableMatches, setAvailableMatches] = useState([]);
  const tabRefs = useRef([]);

  const {
    scoreboard,
    balls,
    chatMessages,
    leaderboard,
    predictionOpen,
    connectionStatus,
    lastAnnouncement,
    loading,
    error,
    retry,
    dispatch,
  } = useMatchFeed(activeMatchId);

  useEffect(() => {
    const controller = new AbortController();
    fetchMatches(controller.signal)
      .then((res) => {
        if (Array.isArray(res?.matches)) {
          setAvailableMatches(res.matches);
        }
      })
      .catch(() => {
        // Non-fatal: current match view still loads directly
      });
    return () => controller.abort();
  }, []);

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = TABS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = TABS[nextIndex];
      setActiveTab(nextTab.key);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <div className="bg-cream">
      {/* Polite screen-reader region announcing each new delivery exactly once */}
      <div
        className="sr-only"
        aria-live="polite"
        aria-atomic="true"
        data-testid="ball-live-region"
      >
        {lastAnnouncement}
      </div>

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Top bar: back link + live matches switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-green hover:underline w-fit"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Matches
          </Link>

          {availableMatches.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {availableMatches.map((item) => (
                <Link
                  key={item.id}
                  to={`/matches/${item.id}`}
                  className={`shrink-0 rounded-md px-3 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
                    item.id === activeMatchId
                      ? "bg-green text-lime"
                      : "bg-white border border-rule text-ink-secondary hover:border-green"
                  }`}
                >
                  {item.teamA} v {item.teamB}
                </Link>
              ))}
            </div>
          )}
        </div>

        {loading && !scoreboard ? (
          <LoadingView message="Loading live match data..." />
        ) : error && !scoreboard ? (
          <div className="space-y-4">
            <ErrorView message={error} onRetry={retry} />
            {activeMatchId !== "demo" && (
              <p className="text-center text-xs text-ink-secondary">
                Looking for the live simulated match?{" "}
                <Link
                  to="/matches/demo"
                  className="font-semibold text-green hover:underline"
                >
                  Open demo match
                </Link>
              </p>
            )}
          </div>
        ) : (
          <>
            {/* Focused Cricket-Green Scoreboard */}
            <ScoreboardHeader
              scoreboard={scoreboard}
              connectionStatus={connectionStatus}
            />

            {/* Keyboard-accessible tab bar */}
            <div
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-rule pb-3"
              role="tablist"
              aria-label="Match Centre sections"
            >
              {TABS.map((tab, idx) => {
                const isSelected = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    id={`tab-${tab.key}`}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    tabIndex={isSelected ? 0 : -1}
                    aria-selected={isSelected}
                    aria-controls={`panel-${tab.key}`}
                    onClick={() => setActiveTab(tab.key)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    className={`shrink-0 rounded-md px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                      isSelected
                        ? "bg-green text-white"
                        : "text-ink-secondary hover:bg-cream-dark"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Two-Column Content Area */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
              <div
                id={`panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`tab-${activeTab}`}
                className="lg:col-span-8"
              >
                {activeTab === "commentary" && (
                  <CommentaryPanel balls={balls} />
                )}
                {activeTab === "predictions" && (
                  <PredictionsPanel
                    matchId={activeMatchId}
                    livePredictionOpen={predictionOpen}
                  />
                )}
                {activeTab === "leaderboard" && (
                  <LeaderboardPanel
                    matchId={activeMatchId}
                    liveRows={leaderboard}
                  />
                )}
                {activeTab === "chat" && (
                  <FanChatPanel
                    matchId={activeMatchId}
                    messages={chatMessages}
                    onMessageSent={(message) =>
                      dispatch({ type: "ADD_CHAT_MESSAGE", message })
                    }
                  />
                )}
                {activeTab === "ask" && (
                  <AskMatchPanel matchId={activeMatchId} />
                )}
              </div>

              <aside className="lg:col-span-4 space-y-4">
                <div className="overflow-hidden rounded-xl bg-white border border-rule">
                  <div className="aspect-[16/10] w-full bg-cream-dark">
                    <SafeImage
                      src={HERO_IMAGE.src}
                      alt={HERO_IMAGE.alt}
                      className="h-full w-full"
                    />
                  </div>
                  <div className="p-4 space-y-2 text-sm">
                    <p className="font-bold text-green-deep">
                      {scoreboard?.teamA} vs {scoreboard?.teamB}
                    </p>
                    <p className="flex items-center gap-1.5 text-xs text-ink-secondary">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-green" />
                      Simulated demo match · Live feed
                    </p>
                    <p className="text-xs text-ink-muted pt-2 border-t border-rule">
                      Extras: {scoreboard?.extras?.total ?? 0} (wd{" "}
                      {scoreboard?.extras?.wide ?? 0}, nb{" "}
                      {scoreboard?.extras?.noball ?? 0}, b{" "}
                      {scoreboard?.extras?.bye ?? 0}, lb{" "}
                      {scoreboard?.extras?.legbye ?? 0})
                    </p>
                  </div>
                </div>

                <p className="rounded-lg bg-cream-dark px-4 py-3 text-xs leading-relaxed text-ink-secondary">
                  Scores, commentary, predictions, leaderboard, fan chat, and
                  Ask the Match are connected to the live backend API and native
                  WebSocket stream. Match deliveries are generated by the
                  server-side demo simulator.
                </p>
              </aside>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
