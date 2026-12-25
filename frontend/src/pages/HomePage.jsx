import {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Newspaper,
  Radio,
  RefreshCw,
  Trophy,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import heroActionImg from "../assets/images/hero-action.webp";
import { CompletedMatchCard } from "../components/CompletedMatchCard.jsx";
import { LiveScoreCard } from "../components/LiveScoreCard.jsx";
import { MatchPreviewModal } from "../components/MatchPreviewModal.jsx";
import { NewsCard } from "../components/NewsCard.jsx";
import { SafeImage } from "../components/SafeImage.jsx";
import {
  UpcomingCardSkeleton,
  UpcomingMatchCard,
} from "../components/UpcomingMatchCard.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";
import { fetchCricketNews, fetchRealCricketMatches } from "../services/api.js";
import { createLiveSocket } from "../services/liveSocket.js";

function CompactStateNotice({ icon: Icon, title, message, tone = "neutral", action = null }) {
  const styles = {
    neutral: "border-line bg-[#0d1a30]/90 text-ink-secondary",
    amber: "border-amber/30 bg-amber/10 text-amber",
    cyan: "border-cyan/30 bg-cyan/10 text-cyan",
    coral: "border-coral/30 bg-coral/10 text-[#ff9f87]",
  };
  const iconStyles = {
    neutral: "bg-white/8 text-cyan",
    amber: "bg-amber/18 text-amber",
    cyan: "bg-cyan/18 text-cyan",
    coral: "bg-coral/18 text-coral",
  };
  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 sm:px-5 ${styles[tone] || styles.neutral}`}
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        {Icon && (
          <span
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconStyles[tone] || iconStyles.neutral}`}
            aria-hidden="true"
          >
            <Icon className="h-4 w-4" />
          </span>
        )}
        <div className="min-w-0 space-y-0.5">
          <p className="text-sm font-semibold text-white">{title}</p>
          {message && <p className="text-xs text-ink-secondary leading-relaxed">{message}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

function formatRetryWindow(nextRetryAt) {
  if (!nextRetryAt) return "";
  const ms = Date.parse(nextRetryAt);
  if (Number.isNaN(ms)) return "";
  const mins = Math.max(1, Math.ceil((ms - Date.now()) / 60_000));
  return ` Next automatic check in about ${mins} min.`;
}

export function HomePage() {
  const { locale } = useLanguage();
  const upcomingTrackRef = useRef(null);

  const [realData, setRealData] = useState({
    configured: true,
    lastUpdated: null,
    stale: false,
    error: null,
    nextRetryAt: null,
    grouped: { live: [], upcoming: [], completed: [], unknown: [] },
    matches: [],
  });
  const [realLoading, setRealLoading] = useState(true);
  const [realError, setRealError] = useState({ code: null, message: "" });
  const [showAllCompleted, setShowAllCompleted] = useState(false);

  const [newsState, setNewsState] = useState({
    configured: false,
    loading: true,
    articles: [],
    error: null,
    lastUpdated: null,
  });

  const [previewMatch, setPreviewMatch] = useState(null);
  const [previewFocusTeam, setPreviewFocusTeam] = useState(null);

  const loadRealMatches = useCallback(async (signal) => {
    setRealLoading(true);
    setRealError({ code: null, message: "" });
    try {
      const data = await fetchRealCricketMatches(signal);
      setRealData({
        configured: Boolean(data?.configured),
        lastUpdated: data?.lastUpdated || null,
        stale: Boolean(data?.stale),
        error: data?.error || null,
        nextRetryAt: data?.nextRetryAt || null,
        grouped: data?.grouped || { live: [], upcoming: [], completed: [], unknown: [] },
        matches: Array.isArray(data?.matches) ? data.matches : [],
      });
    } catch (err) {
      if (err.name === "AbortError") return;
      const isQuota = err.code === "CRICKET_API_QUOTA" || err.status === 429;
      setRealError({
        code: isQuota ? "CRICKET_API_QUOTA" : "CRICKET_API_ERROR",
        message: isQuota
          ? "Provider rate limit reached. Live cricket scores will resume automatically once the limit resets."
          : "Match provider is temporarily unavailable right now.",
      });
    } finally {
      if (!signal?.aborted) setRealLoading(false);
    }
  }, []);

  const loadNews = useCallback(async (signal) => {
    setNewsState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const data = await fetchCricketNews(signal);
      setNewsState({
        configured: Boolean(data?.configured),
        loading: false,
        articles: Array.isArray(data?.articles) ? data.articles : [],
        error: data?.error || null,
        lastUpdated: data?.lastUpdated || null,
      });
    } catch (err) {
      if (err.name === "AbortError") return;
      setNewsState({
        configured: err.code !== "NEWS_API_NOT_CONFIGURED",
        loading: false,
        articles: [],
        error: {
          code: typeof err.code === "string" ? err.code : "NEWS_API_ERROR",
          message: err.message || "Unable to load cricket news right now.",
        },
        lastUpdated: null,
      });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadRealMatches(controller.signal);
    loadNews(controller.signal);

    const socket = createLiveSocket({
      matchId: "live-feed",
      getSince: () => null,
      onEvent: (event) => {
        if (
          (event.type === "real_matches_update" ||
            (event.type === "real_snapshot" && event.lastUpdated)) &&
          event.grouped
        ) {
          setRealData((prev) => ({
            ...prev,
            configured: true,
            lastUpdated: event.lastUpdated || prev.lastUpdated,
            stale: Boolean(event.stale),
            error: event.error || null,
            grouped: event.grouped,
            matches: Array.isArray(event.matches) ? event.matches : prev.matches,
          }));
        }
      },
    });
    socket.connect();

    return () => {
      controller.abort();
      socket.close();
    };
  }, [loadRealMatches, loadNews]);

  // Respectful 5-minute refresh; pauses completely while rate-limited
  const isQuotaLimited =
    realError.code === "CRICKET_API_QUOTA" ||
    realData.error?.code === "CRICKET_API_QUOTA";
  const isProviderUnavailable =
    Boolean(realError.message) || !realData.configured;

  useEffect(() => {
    if (isQuotaLimited) {
      const retryMs = realData.nextRetryAt ? Date.parse(realData.nextRetryAt) : NaN;
      if (!Number.isNaN(retryMs) && retryMs > Date.now()) {
        const waitMs = Math.min(retryMs - Date.now() + 2000, 30 * 60_000);
        const onceTimer = setTimeout(() => {
          if (document.visibilityState === "visible") loadRealMatches();
        }, waitMs);
        return () => clearTimeout(onceTimer);
      }
      return undefined;
    }

    const refreshTimer = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadRealMatches();
      }
    }, 300_000);

    return () => clearInterval(refreshTimer);
  }, [isQuotaLimited, realData.nextRetryAt, loadRealMatches]);

  function scrollUpcoming(dir) {
    const el = upcomingTrackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 390, behavior: "smooth" });
  }

  const liveMatches = realData.grouped?.live || [];
  const upcomingMatches = realData.grouped?.upcoming || [];
  const completedMatches = realData.grouped?.completed || [];
  const visibleCompleted = showAllCompleted
    ? completedMatches
    : completedMatches.slice(0, 6);

  const retryAction = (
    <button
      type="button"
      onClick={() => loadRealMatches()}
      className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-xs font-semibold text-white hover:border-cyan hover:text-cyan transition-colors"
    >
      <RefreshCw className="h-3.5 w-3.5" />
      Retry
    </button>
  );

  const lastUpdatedLabel = realData.lastUpdated
    ? new Date(realData.lastUpdated).toLocaleTimeString(locale || "en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  const statusNote = isQuotaLimited
    ? `CricketData rate limit reached.${formatRetryWindow(realData.nextRetryAt)}`
    : realError.message
      ? realError.message
      : realData.stale && lastUpdatedLabel
        ? `Showing cached match data from ${lastUpdatedLabel} (live updates paused).`
        : null;

  return (
    <div className="bg-canvas text-ink pb-14">
      {/* Compact Vibrant Broadcast Header Strip */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-5">
        <div className="relative overflow-hidden rounded-3xl border border-purple/30 bg-gradient-to-r from-[#1c1442] via-[#132551] to-[#0c233f] shadow-[0_16px_40px_rgba(3,9,20,0.52)]">
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <SafeImage
              src={heroActionImg}
              alt=""
              loading="eager"
              className="h-full w-full opacity-32"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0e1030]/95 via-[#111d42]/80 to-[#0a1b34]/65" />
            <div className="absolute -left-20 -bottom-20 h-60 w-60 rounded-full bg-purple/30 blur-3xl" />
            <div className="absolute right-10 -top-20 h-56 w-56 rounded-full bg-coral/22 blur-3xl" />
          </div>

          <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4 px-5 py-6 sm:px-8 sm:py-7">
            <div className="space-y-2 max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1 font-mono text-[11px] font-semibold tracking-wider text-cyan uppercase backdrop-blur-sm">
                Krikbuzz Live · Match Centre
              </span>
              <h1 className="font-broadcast text-3xl sm:text-4xl lg:text-5xl font-extrabold uppercase leading-[1.02] text-white">
                Upcoming Battles, Live Scores &amp; Verified Results
              </h1>
              <p className="text-xs sm:text-sm text-ink-secondary max-w-xl leading-relaxed">
                Follow confirmed fixtures, real-time scoreboards, official match results, and cricket journalism — all powered by verified feeds.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <a
                href="#upcoming"
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-coral to-[#ff8b3d] px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-[0_6px_18px_rgba(255,107,53,0.35)] hover:opacity-95 transition-opacity"
              >
                Upcoming
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
              <a
                href="#live"
                className="inline-flex items-center gap-1.5 rounded-full border border-lime/50 bg-lime/12 px-4 py-2 text-xs sm:text-sm font-bold text-lime hover:bg-lime hover:text-canvas transition-colors"
              >
                <span className="h-2 w-2 rounded-full bg-lime animate-pulse-live" />
                Live ({liveMatches.length})
              </a>
              <Link
                to="/news"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:border-cyan hover:text-cyan transition-colors"
              >
                News
              </Link>
            </div>
          </div>
        </div>

        {/* Single Subtle Status Strip when Rate-Limited or Serving Cached Data */}
        {statusNote && (
          <div
            role="status"
            className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber/30 bg-amber/10 px-4 py-2.5 text-xs text-amber"
          >
            <span className="inline-flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>{statusNote}</span>
            </span>
            <button
              type="button"
              onClick={() => loadRealMatches()}
              className="inline-flex items-center gap-1 rounded-full border border-amber/40 bg-[#0b1629] px-3 py-1 text-[11px] font-semibold text-white hover:border-cyan hover:text-cyan transition-colors"
            >
              <RefreshCw className="h-3 w-3" />
              Refresh
            </button>
          </div>
        )}
      </section>

      {/* 1. UPCOMING MATCHES — Large Visual VS Event Carousel */}
      <section
        id="upcoming"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-9 space-y-4 scroll-mt-20"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-coral to-purple text-white shadow">
              <CalendarDays className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-broadcast text-2xl sm:text-3xl font-extrabold text-white uppercase leading-none">
                Upcoming Matches
              </h2>
              <p className="text-[11px] text-ink-muted mt-0.5">
                Confirmed fixtures only · Indian Standard Time (IST)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!realLoading && !isProviderUnavailable && upcomingMatches.length > 0 && (
              <span className="rounded-full border border-cyan/35 bg-cyan/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-cyan">
                {upcomingMatches.length} upcoming
              </span>
            )}
            {upcomingMatches.length > 1 && (
              <div className="hidden sm:flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => scrollUpcoming(-1)}
                  aria-label="Scroll upcoming matches left"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-white hover:border-coral hover:text-coral transition-colors"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollUpcoming(1)}
                  aria-label="Scroll upcoming matches right"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-white hover:border-coral hover:text-coral transition-colors"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {realLoading && upcomingMatches.length === 0 ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            <UpcomingCardSkeleton />
            <UpcomingCardSkeleton />
            <div className="hidden lg:block">
              <UpcomingCardSkeleton />
            </div>
          </div>
        ) : upcomingMatches.length === 0 ? (
          <CompactStateNotice
            icon={CalendarDays}
            tone={isQuotaLimited ? "amber" : isProviderUnavailable ? "coral" : "neutral"}
            title={
              isQuotaLimited
                ? "Upcoming fixtures paused briefly"
                : isProviderUnavailable
                  ? "Upcoming fixtures temporarily unavailable"
                  : "No upcoming fixtures scheduled"
            }
            message={
              isQuotaLimited
                ? "Waiting for the cricket data provider rate limit to reset. Confirmed fixtures will appear automatically."
                : isProviderUnavailable
                  ? "Could not reach the cricket schedule provider right now."
                  : "Confirmed future matches with announced teams will show here."
            }
            action={retryAction}
          />
        ) : (
          <div
            ref={upcomingTrackRef}
            className="flex gap-5 overflow-x-auto pb-2 snap-x snap-mandatory no-scrollbar"
          >
            {upcomingMatches.map((m) => (
              <div
                key={m.id}
                className="w-[88%] sm:w-[48%] lg:w-[32%] shrink-0 snap-start"
              >
                <UpcomingMatchCard
                  match={m}
                  onSelect={(selected) => {
                    setPreviewFocusTeam(null);
                    setPreviewMatch(selected);
                  }}
                  onTeamClick={(selected, teamName) => {
                    setPreviewFocusTeam(teamName);
                    setPreviewMatch(selected);
                  }}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. LIVE MATCHES — Side-by-Side Broadcast Scorecards */}
      <section
        id="live"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 space-y-4 scroll-mt-20"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-lime/15 border border-lime/40 text-lime">
              <Radio className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-broadcast text-2xl sm:text-3xl font-extrabold text-white uppercase leading-none">
                Live Matches
              </h2>
              <p className="text-[11px] text-ink-muted mt-0.5">
                Verified in-progress games only
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono text-ink-muted">
            {lastUpdatedLabel && (
              <span>
                Updated {lastUpdatedLabel}
                {realData.stale ? " (cached)" : ""}
              </span>
            )}
            <button
              type="button"
              onClick={() => loadRealMatches()}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1 text-ink-secondary hover:border-lime hover:text-lime transition-colors"
            >
              <RefreshCw className="h-3 w-3" />
              Refresh
            </button>
          </div>
        </div>

        {realLoading && realData.matches.length === 0 ? (
          <CompactStateNotice
            icon={Radio}
            tone="cyan"
            title="Checking live matches..."
            message="Fetching verified scoreboard updates from CricketData."
          />
        ) : liveMatches.length === 0 ? (
          <CompactStateNotice
            icon={Radio}
            tone={isQuotaLimited ? "amber" : isProviderUnavailable ? "coral" : "neutral"}
            title={
              isQuotaLimited
                ? "Live scores paused due to rate limit"
                : isProviderUnavailable
                  ? "Live scores temporarily unavailable"
                  : realData.stale
                    ? "Live status paused (showing cached data)"
                    : "No live matches right now"
            }
            message={
              isQuotaLimited
                ? "We never show cached or invented matches as live while the provider limit is active."
                : isProviderUnavailable
                  ? "Please try refreshing in a moment."
                  : realData.stale
                    ? "Waiting for a fresh provider check before displaying LIVE badges."
                    : "Check back when the next match gets underway."
            }
            action={isQuotaLimited || isProviderUnavailable ? retryAction : null}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {liveMatches.map((m) => (
              <LiveScoreCard
                key={m.id}
                match={m}
                lastUpdated={realData.lastUpdated}
              />
            ))}
          </div>
        )}
      </section>

      {/* 3. COMPLETED RESULTS — Colourful Result Cards (Before News!) */}
      <section
        id="results"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 space-y-4 scroll-mt-20"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-purple to-coral text-white shadow">
              <Trophy className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-broadcast text-2xl sm:text-3xl font-extrabold text-white uppercase leading-none">
                Completed Results
              </h2>
              <p className="text-[11px] text-ink-muted mt-0.5">
                Newest official finishes first
              </p>
            </div>
          </div>

          {completedMatches.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAllCompleted((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-full border border-purple/40 bg-purple/12 px-3.5 py-1.5 text-xs font-semibold text-white hover:border-coral hover:text-coral transition-colors"
            >
              {showAllCompleted
                ? "Show Less"
                : `View All (${completedMatches.length})`}
            </button>
          )}
        </div>

        {realLoading && completedMatches.length === 0 ? (
          <CompactStateNotice
            icon={Trophy}
            tone="cyan"
            title="Loading completed results..."
            message="Fetching recent finalized match scores."
          />
        ) : completedMatches.length === 0 ? (
          <CompactStateNotice
            icon={Trophy}
            tone={isQuotaLimited ? "amber" : isProviderUnavailable ? "coral" : "neutral"}
            title={
              isQuotaLimited
                ? "Completed results paused due to rate limit"
                : isProviderUnavailable
                  ? "Completed results temporarily unavailable"
                  : "No completed results yet"
            }
            message={
              isQuotaLimited
                ? "Official match results will load automatically once the provider limit resets."
                : isProviderUnavailable
                  ? "Could not reach the cricket results provider right now."
                  : "Finished matches and official scorelines will appear here."
            }
            action={isQuotaLimited || isProviderUnavailable ? retryAction : null}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleCompleted.map((m) => (
              <CompletedMatchCard key={m.id} match={m} />
            ))}
          </div>
        )}
      </section>

      {/* 4. LATEST CRICKET NEWS — Independent Editorial Feed */}
      <section
        id="news"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 space-y-4 scroll-mt-20"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-electric to-cyan text-white shadow">
              <Newspaper className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-broadcast text-2xl sm:text-3xl font-extrabold text-white uppercase leading-none">
                Latest Cricket News
              </h2>
              {newsState.configured && (
                <p className="text-[11px] text-ink-muted mt-0.5">
                  Source: GNews free plan · Articles may be delayed up to 12 hours
                </p>
              )}
            </div>
          </div>

          <Link
            to="/news"
            className="inline-flex items-center gap-1 rounded-full border border-cyan/35 bg-cyan/10 px-3.5 py-1.5 text-xs font-semibold text-cyan hover:bg-cyan hover:text-canvas transition-colors"
          >
            View All News
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {newsState.loading && newsState.articles.length === 0 ? (
          <CompactStateNotice
            icon={Newspaper}
            tone="cyan"
            title="Loading cricket news..."
            message="Fetching latest verified headlines from cricket publishers."
          />
        ) : !newsState.configured ? (
          <CompactStateNotice
            icon={Newspaper}
            title="News feed not configured"
            message="Publisher headlines will appear once a cricket news feed is connected."
          />
        ) : newsState.error && newsState.articles.length === 0 ? (
          <CompactStateNotice
            icon={Newspaper}
            tone="coral"
            title="News temporarily unavailable"
            message="Could not fetch cricket headlines right now. Match sections continue independently."
            action={
              <button
                type="button"
                onClick={() => loadNews()}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-xs font-semibold text-white hover:border-cyan hover:text-cyan transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            }
          />
        ) : newsState.articles.length === 0 ? (
          <CompactStateNotice
            icon={Newspaper}
            title="No news articles right now"
            message="Check back later for newly published cricket headlines."
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {newsState.articles.slice(0, 6).map((article) => (
              <NewsCard key={article.id} article={article} />
            ))}
          </div>
        )}
      </section>

      <MatchPreviewModal
        match={previewMatch}
        focusTeam={previewFocusTeam}
        onClose={() => {
          setPreviewMatch(null);
          setPreviewFocusTeam(null);
        }}
      />
    </div>
  );
}
