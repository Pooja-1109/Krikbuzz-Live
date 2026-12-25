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
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import matchWankhedeImg from "../assets/images/match-wankhede.webp";
import { CompletedMatchCard } from "../components/CompletedMatchCard.jsx";
import { FeaturedDemoMatchCard } from "../components/FeaturedDemoMatchCard.jsx";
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

function CalmEmptyCard({ icon: Icon, title, message, action = null, light = false }) {
  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border px-5 py-4 ${
        light
          ? "border-[#dce4f0] bg-white text-[#425470]"
          : "border-white/10 bg-[#0d1c34]/80 text-ink-secondary"
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        {Icon && (
          <span
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              light ? "bg-[#e8effa] text-[#0c2348]" : "bg-white/8 text-cyan"
            }`}
            aria-hidden="true"
          >
            <Icon className="h-4 w-4" />
          </span>
        )}
        <div className="min-w-0">
          <p className={`text-sm font-semibold ${light ? "text-[#0b1a30]" : "text-white"}`}>
            {title}
          </p>
          {message && (
            <p className={`text-xs mt-0.5 ${light ? "text-[#51627f]" : "text-ink-muted"}`}>
              {message}
            </p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

function FormatFilterPills({ formats, selected, onSelect }) {
  if (formats.length <= 1) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by match format">
      {["all", ...formats].map((fmt) => {
        const active = selected === fmt;
        return (
          <button
            key={fmt}
            type="button"
            onClick={() => onSelect(fmt)}
            className={`rounded-full px-3 py-1 font-mono text-[11px] font-bold uppercase transition-colors ${
              active
                ? "bg-white text-canvas shadow"
                : "border border-white/12 bg-white/5 text-ink-secondary hover:border-cyan/50 hover:text-white"
            }`}
          >
            {fmt === "all" ? "All" : fmt.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}

function retryCountdownLabel(nextRetryAt) {
  if (!nextRetryAt) return null;
  const ms = Date.parse(nextRetryAt);
  if (Number.isNaN(ms)) return null;
  const mins = Math.max(1, Math.ceil((ms - Date.now()) / 60_000));
  return `retrying in ~${mins}m`;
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
  const [demoLiveActive, setDemoLiveActive] = useState(true);

  const [upcomingFilter, setUpcomingFilter] = useState("all");
  const [resultsFilter, setResultsFilter] = useState("all");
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
          ? "Official feed temporarily paused"
          : "Official feed temporarily unavailable",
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

  const isQuotaLimited =
    realError.code === "CRICKET_API_QUOTA" ||
    realData.error?.code === "CRICKET_API_QUOTA";
  const isProviderUnavailable =
    Boolean(realError.message) || !realData.configured;

  // Respectful 5-min polling; pauses automatically while provider rate limit is active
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

  const handleDemoUpdate = useCallback((sb) => {
    if (sb?.status) setDemoLiveActive(sb.status === "live");
  }, []);

  function scrollUpcoming(dir) {
    upcomingTrackRef.current?.scrollBy({ left: dir * 390, behavior: "smooth" });
  }

  const liveMatches = realData.grouped?.live || [];
  const upcomingMatches = realData.grouped?.upcoming || [];
  const completedMatches = realData.grouped?.completed || [];

  const upcomingFormats = useMemo(
    () => [...new Set(upcomingMatches.map((m) => m.matchType).filter(Boolean))],
    [upcomingMatches]
  );
  const filteredUpcoming = useMemo(
    () =>
      upcomingFilter === "all"
        ? upcomingMatches
        : upcomingMatches.filter((m) => m.matchType === upcomingFilter),
    [upcomingMatches, upcomingFilter]
  );

  const resultsFormats = useMemo(
    () => [...new Set(completedMatches.map((m) => m.matchType).filter(Boolean))],
    [completedMatches]
  );
  const filteredCompleted = useMemo(
    () =>
      resultsFilter === "all"
        ? completedMatches
        : completedMatches.filter((m) => m.matchType === resultsFilter),
    [completedMatches, resultsFilter]
  );
  const visibleCompleted = showAllCompleted
    ? filteredCompleted
    : filteredCompleted.slice(0, 6);

  const lastUpdatedLabel = realData.lastUpdated
    ? new Date(realData.lastUpdated).toLocaleTimeString(locale || "en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  const providerPillText = isQuotaLimited
    ? `Official feed paused${retryCountdownLabel(realData.nextRetryAt) ? ` · ${retryCountdownLabel(realData.nextRetryAt)}` : ""}`
    : isProviderUnavailable
      ? "Official feed temporarily unavailable"
      : realData.stale && lastUpdatedLabel
        ? `Cached snapshot (${lastUpdatedLabel})`
        : null;

  const topStory = newsState.articles[0] || null;
  const gridStories = newsState.articles.slice(1, 7);

  return (
    <div className="bg-canvas text-ink">
      {/* 1. VISUAL CRICKET HERO */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6">
        <div className="relative overflow-hidden rounded-3xl border border-white/12 bg-[#0a1830] shadow-[0_20px_50px_rgba(3,9,20,0.58)]">
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <SafeImage
              src={matchWankhedeImg}
              alt=""
              loading="eager"
              className="h-full w-full opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#060f22]/96 via-[#08152f]/78 to-[#060f22]/32" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#060f22]/85 via-transparent to-transparent" />
          </div>

          <div className="relative px-5 py-7 sm:px-9 sm:py-9 lg:px-11 lg:py-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-xl space-y-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full bg-lime/15 border border-lime/45 px-3 py-1 font-mono text-[11px] font-bold text-lime uppercase tracking-wider backdrop-blur-sm">
                  <span className="h-2 w-2 rounded-full bg-lime animate-pulse-live" />
                  {liveMatches.length > 0
                    ? `${liveMatches.length} Live Now`
                    : demoLiveActive
                      ? "Simulated Match Live"
                      : "Match Centre Online"}
                </span>

                {providerPillText && (
                  <button
                    type="button"
                    onClick={() => loadRealMatches()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#071224]/75 border border-white/15 px-3 py-1 font-mono text-[10px] text-ink-secondary hover:border-cyan hover:text-white transition-colors backdrop-blur-sm"
                    title="Retry checking official CricketData provider"
                  >
                    <Clock className="h-3 w-3 text-amber" />
                    <span>{providerPillText}</span>
                    <RefreshCw className="h-2.5 w-2.5 text-cyan" />
                  </button>
                )}
              </div>

              <h1 className="font-broadcast text-4xl sm:text-5xl lg:text-[62px] font-extrabold uppercase leading-[0.96] tracking-tight text-white">
                Every Ball.{" "}
                <span className="bg-gradient-to-r from-lime via-cyan to-white bg-clip-text text-transparent">
                  Every Moment.
                </span>
              </h1>

              <p className="text-sm sm:text-[15px] text-ink-secondary leading-relaxed max-w-lg">
                Track real-time ball-by-ball action, verified upcoming fixtures, official match results, and trusted cricket headlines in one fast broadcast hub.
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-2.5">
                <a
                  href="#live"
                  className="inline-flex items-center gap-1.5 rounded-full bg-lime px-5 py-2.5 text-xs sm:text-sm font-extrabold text-canvas shadow-[0_8px_22px_rgba(182,240,66,0.3)] hover:bg-lime-dim transition-colors"
                >
                  Live Matches
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href="#upcoming"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/12 border border-white/20 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-white/20 transition-colors backdrop-blur-sm"
                >
                  Upcoming
                </a>
                <a
                  href="#results"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-[#071224]/60 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:border-cyan hover:text-cyan transition-colors backdrop-blur-sm"
                >
                  Results
                </a>
              </div>
            </div>

            {/* Compact Live Slate Counters */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3 lg:w-auto shrink-0">
              <a
                href="#featured-demo"
                className="rounded-2xl border border-white/15 bg-[#071224]/72 px-3.5 py-2.5 text-center backdrop-blur-sm hover:border-lime/50 transition-colors"
              >
                <p className="font-broadcast text-2xl sm:text-3xl font-extrabold text-lime leading-none">
                  {liveMatches.length > 0 ? liveMatches.length : "1"}
                </p>
                <p className="mt-1 font-mono text-[10px] text-ink-secondary uppercase">
                  {liveMatches.length > 0 ? "Official Live" : "Demo Live"}
                </p>
              </a>
              <a
                href="#upcoming"
                className="rounded-2xl border border-white/15 bg-[#071224]/72 px-3.5 py-2.5 text-center backdrop-blur-sm hover:border-coral/50 transition-colors"
              >
                <p className="font-broadcast text-2xl sm:text-3xl font-extrabold text-white leading-none">
                  {upcomingMatches.length}
                </p>
                <p className="mt-1 font-mono text-[10px] text-ink-secondary uppercase">
                  Upcoming
                </p>
              </a>
              <a
                href="#news"
                className="rounded-2xl border border-white/15 bg-[#071224]/72 px-3.5 py-2.5 text-center backdrop-blur-sm hover:border-cyan/50 transition-colors"
              >
                <p className="font-broadcast text-2xl sm:text-3xl font-extrabold text-cyan leading-none">
                  {newsState.articles.length}
                </p>
                <p className="mt-1 font-mono text-[10px] text-ink-secondary uppercase">
                  Stories
                </p>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FEATURED ALWAYS-LIVE SIMULATED DEMO MATCH (Clearly separated!) */}
      <section
        id="featured-demo"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8 scroll-mt-20"
      >
        <FeaturedDemoMatchCard onStatusUpdate={handleDemoUpdate} />
      </section>

      {/* 3. LIVE MATCHES (Official Provider Only) */}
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
                Official CricketData verified live games only
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono text-ink-muted">
            {lastUpdatedLabel && !isQuotaLimited && (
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="h-44 rounded-2xl border border-line bg-surface animate-pulse" />
            <div className="hidden md:block h-44 rounded-2xl border border-line bg-surface animate-pulse" />
          </div>
        ) : liveMatches.length === 0 ? (
          <CalmEmptyCard
            icon={Radio}
            title="No official live matches right now"
            message={
              isQuotaLimited || isProviderUnavailable
                ? "Live provider data is temporarily unavailable. Explore the Simulated Live Demo Match above while updates reconnect."
                : "Confirmed in-progress international and league games will appear here automatically."
            }
            action={
              <Link
                to="/matches/demo"
                className="inline-flex items-center gap-1.5 rounded-full border border-lime/40 bg-lime/12 px-3.5 py-1.5 text-xs font-bold text-lime hover:bg-lime hover:text-canvas transition-colors"
              >
                Open Demo Live
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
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

      {/* 4. UPCOMING MATCHES (Verified Real Fixtures Only) */}
      <section
        id="upcoming"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 pb-12 space-y-4 scroll-mt-20"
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

          <div className="flex flex-wrap items-center gap-2.5">
            <FormatFilterPills
              formats={upcomingFormats}
              selected={upcomingFilter}
              onSelect={setUpcomingFilter}
            />
            {filteredUpcoming.length > 1 && (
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
        ) : filteredUpcoming.length === 0 ? (
          <CalmEmptyCard
            icon={CalendarDays}
            title="Upcoming schedule updating"
            message={
              isQuotaLimited || isProviderUnavailable
                ? "Verified future fixtures will populate once the official cricket provider is reachable again."
                : "Only confirmed future fixtures with announced teams are displayed here."
            }
          />
        ) : (
          <div
            ref={upcomingTrackRef}
            className="flex gap-5 overflow-x-auto pb-2 snap-x snap-mandatory no-scrollbar"
          >
            {filteredUpcoming.map((m) => (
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

      {/* 5. LATEST CRICKET NEWS — High-Contrast Light Editorial Magazine Band */}
      <section
        id="news"
        className="bg-[#f4f7fc] text-[#0b1a30] py-12 scroll-mt-20 border-y border-[#dce4f0]"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#0c2348] text-lime shadow">
                <Newspaper className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-broadcast text-2xl sm:text-3xl font-extrabold text-[#0b1a30] uppercase leading-none">
                  Latest Cricket News
                </h2>
                {newsState.configured && (
                  <p className="text-[11px] text-[#51627f] mt-0.5">
                    Trusted cricket publishers via GNews · Articles may be delayed up to 12 hours
                  </p>
                )}
              </div>
            </div>

            <Link
              to="/news"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0c2348] px-4 py-1.5 text-xs font-bold text-white hover:bg-electric transition-colors"
            >
              All Stories
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {newsState.loading && newsState.articles.length === 0 ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-64 rounded-2xl border border-[#dce4f0] bg-white animate-pulse"
                />
              ))}
            </div>
          ) : newsState.articles.length === 0 ? (
            <CalmEmptyCard
              light
              icon={Newspaper}
              title={
                !newsState.configured
                  ? "News feed not configured"
                  : newsState.error
                    ? "News temporarily unavailable"
                    : "No cricket news right now"
              }
              message={
                !newsState.configured
                  ? "Publisher headlines will appear once connected."
                  : newsState.error
                    ? "Please check back shortly for latest publisher stories."
                    : "Check back later for newly published cricket articles."
              }
              action={
                newsState.error ? (
                  <button
                    type="button"
                    onClick={() => loadNews()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0c2348] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-electric transition-colors"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry
                  </button>
                ) : null
              }
            />
          ) : (
            <div className="space-y-6">
              {topStory && <NewsCard article={topStory} variant="light" featured />}
              {gridStories.length > 0 && (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {gridStories.map((article) => (
                    <NewsCard key={article.id} article={article} variant="light" />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 6. RECENT MATCH RESULTS */}
      <section
        id="results"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 pb-14 space-y-4 scroll-mt-20"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-purple to-coral text-white shadow">
              <Trophy className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-broadcast text-2xl sm:text-3xl font-extrabold text-white uppercase leading-none">
                Recent Match Results
              </h2>
              <p className="text-[11px] text-ink-muted mt-0.5">
                Newest official finishes first
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <FormatFilterPills
              formats={resultsFormats}
              selected={resultsFilter}
              onSelect={setResultsFilter}
            />
            {filteredCompleted.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllCompleted((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-full border border-purple/40 bg-purple/12 px-3.5 py-1.5 text-xs font-semibold text-white hover:border-coral hover:text-coral transition-colors"
              >
                {showAllCompleted
                  ? "Show Less"
                  : `View All (${filteredCompleted.length})`}
              </button>
            )}
          </div>
        </div>

        {realLoading && completedMatches.length === 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-48 rounded-2xl border border-line bg-surface animate-pulse"
              />
            ))}
          </div>
        ) : filteredCompleted.length === 0 ? (
          <CalmEmptyCard
            icon={Trophy}
            title="No completed results loaded yet"
            message={
              isQuotaLimited || isProviderUnavailable
                ? "Recent official match results will appear automatically once the provider reconnects."
                : "Finished matches and official scorelines will appear here."
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleCompleted.map((m) => (
              <CompletedMatchCard key={m.id} match={m} />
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
