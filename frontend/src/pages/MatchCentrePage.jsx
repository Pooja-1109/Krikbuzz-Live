import { ArrowLeft, Radio, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { AskMatchPanel } from "../components/match/AskMatchPanel.jsx";
import { CommentaryPanel } from "../components/match/CommentaryPanel.jsx";
import { FanChatPanel } from "../components/match/FanChatPanel.jsx";
import { LeaderboardPanel } from "../components/match/LeaderboardPanel.jsx";
import { PredictionsPanel } from "../components/match/PredictionsPanel.jsx";
import { ScoreboardHeader } from "../components/match/ScoreboardHeader.jsx";
import { ScorecardPanel } from "../components/match/ScorecardPanel.jsx";
import {
  OfflineEmptyState,
  OfflineScorecardNotice,
} from "../components/OfflineScorecardNotice.jsx";
import { SafeImage } from "../components/SafeImage.jsx";
import { ErrorView, LoadingView } from "../components/StateViews.jsx";
import { WicketAlertsPanel } from "../components/WicketAlertsPanel.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";
import { useMatchFeed } from "../hooks/useMatchFeed.js";
import { fetchMatches, fetchMatchSummaries } from "../services/api.js";
import { HERO_IMAGE } from "../services/previewMatches.js";

const TAB_KEYS = [
  "commentary",
  "predictions",
  "scorecard",
  "leaderboard",
  "chat",
  "ask",
];

function computeOverSummary(balls = []) {
  const byKey = new Map();
  for (const b of balls) {
    const key = `${b.cycle ?? 1}-${b.innings ?? 1}-${b.over ?? 0}`;
    const entry = byKey.get(key) || {
      key,
      innings: b.innings ?? 1,
      over: (b.over ?? 0) + 1,
      runs: 0,
      wickets: 0,
    };
    entry.runs += (b.runs ?? 0) + (b.extras?.runs ?? 0);
    if (b.wicket) entry.wickets += 1;
    byKey.set(key, entry);
  }
  return [...byKey.values()].slice(-8);
}

export function MatchCentrePage() {
  const { t } = useLanguage();
  const { matchId } = useParams();
  const [searchParams] = useSearchParams();
  const activeMatchId = matchId || "demo";
  const initialTab = TAB_KEYS.includes(searchParams.get("tab"))
    ? searchParams.get("tab")
    : "commentary";

  const tabs = [
    { key: "commentary", label: t("tabs.commentary") },
    { key: "predictions", label: t("tabs.predictions") },
    { key: "scorecard", label: t("tabs.scorecard") },
    { key: "leaderboard", label: t("tabs.leaderboard") },
    { key: "chat", label: t("tabs.chat") },
    { key: "ask", label: t("tabs.ask") },
  ];

  const [activeTab, setActiveTab] = useState(initialTab);
  const [availableMatches, setAvailableMatches] = useState([]);
  const [summaries, setSummaries] = useState([]);
  const tabRefs = useRef([]);

  useEffect(() => {
    const requested = searchParams.get("tab");
    if (requested && TAB_KEYS.includes(requested)) {
      setActiveTab(requested);
    }
  }, [searchParams]);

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
    isOffline,
    isOfflineSnapshot,
    savedSnapshotAt,
    lastUpdatedAt,
    isSyncing,
    retry,
    dispatch,
  } = useMatchFeed(activeMatchId);

  const showingOffline = isOffline || isOfflineSnapshot;
  const offlineTimestamp = savedSnapshotAt || lastUpdatedAt;

  const overSummary = useMemo(() => computeOverSummary(balls), [balls]);

  useEffect(() => {
    const controller = new AbortController();
    fetchMatches(controller.signal)
      .then((res) => {
        if (Array.isArray(res?.matches)) {
          setAvailableMatches(res.matches);
        }
      })
      .catch(() => {
        // Non-fatal
      });
    fetchMatchSummaries(activeMatchId, controller.signal)
      .then((res) => {
        if (Array.isArray(res?.summaries)) {
          setSummaries(res.summaries);
        }
      })
      .catch(() => {
        // Non-fatal
      });
    return () => controller.abort();
  }, [activeMatchId]);

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % tabs.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = tabs[nextIndex];
      setActiveTab(nextTab.key);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <div className="bg-canvas text-ink">
      {/* Polite screen-reader region announcing each new delivery exactly once */}
      <div
        className="sr-only"
        aria-live="polite"
        aria-atomic="true"
        data-testid="ball-live-region"
      >
        {lastAnnouncement}
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
        {/* Top bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan hover:text-lime transition-colors w-fit"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t("match.allMatches")}
          </Link>

          {availableMatches.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {availableMatches.map((item) => (
                <Link
                  key={item.id}
                  to={`/matches/${item.id}`}
                  className={`shrink-0 rounded-lg px-3 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
                    item.id === activeMatchId
                      ? "bg-lime text-canvas"
                      : "bg-surface border border-line text-ink-secondary hover:border-cyan hover:text-white"
                  }`}
                >
                  {item.teamA} v {item.teamB}
                </Link>
              ))}
            </div>
          )}
        </div>

        {loading && !scoreboard ? (
          <LoadingView message={t("match.loadingLiveData")} />
        ) : showingOffline && !scoreboard ? (
          <OfflineEmptyState onRetry={retry} />
        ) : error && !scoreboard ? (
          <div className="space-y-4">
            <ErrorView message={error} onRetry={retry} />
            {activeMatchId !== "demo" && (
              <p className="text-center text-xs text-ink-secondary">
                {t("match.lookingForDemo")}{" "}
                <Link
                  to="/matches/demo"
                  className="font-semibold text-lime hover:underline"
                >
                  {t("match.openDemoMatch")}
                </Link>
              </p>
            )}
          </div>
        ) : (
          <>
            {showingOffline && (
              <OfflineScorecardNotice
                savedAt={offlineTimestamp}
                isSyncing={isSyncing}
                onRetry={retry}
                label="Saved Match Scorecard"
              />
            )}

            <div id="demo-scoreboard" className="scroll-mt-20">
              <ScoreboardHeader
                scoreboard={scoreboard}
                connectionStatus={connectionStatus}
                isOffline={showingOffline}
                lastUpdatedAt={offlineTimestamp}
              />
            </div>

            {/* Over-by-over summary strip */}
            {overSummary.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
                <span className="shrink-0 font-mono text-[10px] font-bold uppercase tracking-wider text-ink-muted mr-1">
                  {t("match.overs")}
                </span>
                {overSummary.map((ov) => (
                  <div
                    key={ov.key}
                    className="shrink-0 rounded-lg border border-line bg-surface px-3 py-1.5 font-mono text-xs tabular-nums flex items-center gap-2"
                  >
                    <span className="text-ink-muted">
                      I{ov.innings}.{ov.over}
                    </span>
                    <span className="font-bold text-white">{ov.runs}</span>
                    {ov.wickets > 0 && (
                      <span className="text-coral font-bold">
                        {ov.wickets}W
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Keyboard-accessible tab bar + Live Score jump */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-line pb-3">
              <a
                href="#demo-scoreboard"
                className="shrink-0 whitespace-nowrap rounded-lg bg-[#203B68]/85 border border-[#35D5E8]/40 px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-semibold text-[#35D5E8] hover:border-[#B7F34A] hover:text-[#B7F34A] transition-colors"
              >
                Live Score
              </a>
              <div
                className="flex flex-wrap sm:flex-nowrap items-center gap-1.5"
                role="tablist"
                aria-label={t("tabs.ariaLabel")}
              >
              {tabs.map((tab, idx) => {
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
                    className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-semibold transition-colors ${
                      isSelected
                        ? "bg-lime text-canvas"
                        : "bg-surface border border-line text-ink-secondary hover:border-cyan hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
              </div>
            </div>

            {/* Two-Column Content Area */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
              <div
                id={`panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`tab-${activeTab}`}
                className="lg:col-span-8 animate-fade-in"
                key={activeTab}
              >
                {activeTab === "commentary" && (
                  <CommentaryPanel balls={balls} />
                )}
                {activeTab === "scorecard" && (
                  <ScorecardPanel
                    scoreboard={scoreboard}
                    isOffline={showingOffline}
                    lastUpdatedAt={offlineTimestamp}
                  />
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
                <div className="overflow-hidden rounded-xl bg-surface border border-line">
                  <div className="aspect-[16/10] w-full bg-surface-elevated">
                    <SafeImage
                      src={HERO_IMAGE.src}
                      alt={HERO_IMAGE.alt}
                      className="h-full w-full"
                    />
                  </div>
                  <div className="p-4 space-y-2 text-sm">
                    <p className="font-bold text-white">
                      {scoreboard?.teamA} vs {scoreboard?.teamB}
                    </p>
                    <p className="flex items-center gap-1.5 text-xs text-ink-secondary">
                      <Radio className="h-3.5 w-3.5 shrink-0 text-lime" />
                      {t("match.demoSimulatorFeed")}
                    </p>
                    <p className="text-xs text-ink-muted pt-2 border-t border-line font-mono tabular-nums">
                      {t("scorecard.extras")} {scoreboard?.extras?.total ?? 0} (wd{" "}
                      {scoreboard?.extras?.wide ?? 0}, nb{" "}
                      {scoreboard?.extras?.noball ?? 0}, b{" "}
                      {scoreboard?.extras?.bye ?? 0}, lb{" "}
                      {scoreboard?.extras?.legbye ?? 0})
                    </p>
                  </div>
                </div>

                <p className="rounded-xl border border-line bg-surface px-4 py-3 text-xs leading-relaxed text-ink-muted">
                  {t("match.demoDisclaimer")}
                </p>

                <WicketAlertsPanel
                  matchId={activeMatchId}
                  matchLabel={`${scoreboard?.teamA || "India"} vs ${scoreboard?.teamB || "Australia"}`}
                />

                {summaries.length > 0 && (
                  <div className="rounded-xl border border-cyan/30 bg-surface p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white uppercase tracking-wide">
                        <Sparkles className="h-3.5 w-3.5 text-cyan" />
                        Innings Summary
                      </span>
                      <span className="font-mono text-[10px] text-ink-muted uppercase">
                        {summaries[summaries.length - 1].source === "llm"
                          ? "AI Summary"
                          : "Match Facts"}
                      </span>
                    </div>
                    <p className="font-mono text-[10px] text-cyan">
                      Cycle {summaries[summaries.length - 1].cycle} · Innings{" "}
                      {summaries[summaries.length - 1].innings}
                    </p>
                    <ul className="space-y-1.5 text-xs text-ink-secondary leading-relaxed list-disc pl-4">
                      {(summaries[summaries.length - 1].highlights || []).map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </aside>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
