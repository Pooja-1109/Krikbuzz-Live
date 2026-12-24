import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Sparkles,
  Trophy,
  TrendingUp,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import heroActionImg from "../assets/images/hero-action.webp";
import heroStadiumImg from "../assets/images/hero-stadium.webp";
import mcgStadiumImg from "../assets/images/stadium-mcg.webp";
import { MatchPreviewModal } from "../components/MatchPreviewModal.jsx";
import { NewsCard } from "../components/NewsCard.jsx";
import { RealMatchCard } from "../components/RealMatchCard.jsx";
import { SafeImage } from "../components/SafeImage.jsx";
import { EmptyView, ErrorView, LoadingView } from "../components/StateViews.jsx";
import {
  UpcomingCardSkeleton,
  UpcomingMatchCard,
} from "../components/UpcomingMatchCard.jsx";
import { computeRealMatchInsights } from "../domain/matchInsights.js";
import {
  fetchCricketNews,
  fetchRealCricketInsights,
  fetchRealCricketMatches,
} from "../services/api.js";
import { createLiveSocket } from "../services/liveSocket.js";

const HERO_SLIDES = [
  {
    id: "real-scores",
    eyebrow: "International & Domestic Cricket",
    title: "Live scores, real results, zero noise.",
    subtitle:
      "Track verified match totals, upcoming schedules, completed results, and data-driven cricket insights in one sharp broadcast interface.",
    image: heroActionImg,
    alt: "International cricket match underway at The Gabba under clear skies",
    ctaLabel: "View Live Scores",
    ctaHref: "#live",
    secondaryLabel: "Upcoming Schedule",
    secondaryHref: "#upcoming",
  },
  {
    id: "insights",
    eyebrow: "Real Match Analytics",
    title: "Insights built strictly from real scores.",
    subtitle:
      "Explore highest team totals, largest victories, and active tournaments computed directly from live CricketData feeds.",
    image: heroStadiumImg,
    alt: "Lord's Cricket Ground pavilion and green outfield",
    ctaLabel: "Explore Insights",
    ctaHref: "#insights",
    secondaryLabel: "Recent Results",
    secondaryHref: "#results",
  },
  {
    id: "news",
    eyebrow: "Cricket Coverage",
    title: "Follow stories from trusted publishers.",
    subtitle:
      "Real headlines linked straight back to their original sources alongside grounded match Q&A on every fixture page.",
    image: mcgStadiumImg,
    alt: "Melbourne Cricket Ground exterior and light towers",
    ctaLabel: "Read Cricket News",
    ctaHref: "#news",
    secondaryLabel: "View Results",
    secondaryHref: "#results",
  },
];

export function HomePage() {
  const [slideIdx, setSlideIdx] = useState(0);
  const touchStartX = useRef(null);

  // Real CricketData state
  const [realData, setRealData] = useState({
    configured: true,
    lastUpdated: null,
    stale: false,
    error: null,
    grouped: { live: [], upcoming: [], completed: [], unknown: [] },
    matches: [],
  });
  const [realLoading, setRealLoading] = useState(true);
  const [realError, setRealError] = useState("");

  // Real GNews state
  const [newsState, setNewsState] = useState({
    configured: false,
    loading: true,
    articles: [],
    note: "",
    error: null,
    lastUpdated: null,
  });

  // Real Match Insights AI summary state
  const [aiInsights, setAiInsights] = useState(null);

  // Interactive Upcoming Match Preview modal state
  const [previewMatch, setPreviewMatch] = useState(null);
  const [previewFocusTeam, setPreviewFocusTeam] = useState(null);

  const loadRealMatches = useCallback(async (signal) => {
    setRealLoading(true);
    setRealError("");
    try {
      const data = await fetchRealCricketMatches(signal);
      setRealData({
        configured: Boolean(data?.configured),
        lastUpdated: data?.lastUpdated || null,
        stale: Boolean(data?.stale),
        error: data?.error || null,
        grouped: data?.grouped || { live: [], upcoming: [], completed: [], unknown: [] },
        matches: Array.isArray(data?.matches) ? data.matches : [],
      });
    } catch (err) {
      if (err.name === "AbortError") return;
      setRealError(err.message || "Unable to load live cricket matches.");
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
        note: data?.note || "",
        error: data?.error || null,
        lastUpdated: data?.lastUpdated || null,
      });
    } catch (err) {
      if (err.name === "AbortError") return;
      setNewsState({
        configured: err.code !== "NEWS_API_NOT_CONFIGURED",
        loading: false,
        articles: [],
        note: "GNews free plan articles may be delayed up to 12 hours.",
        error: { code: err.code, message: err.message },
        lastUpdated: null,
      });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadRealMatches(controller.signal);
    loadNews(controller.signal);
    fetchRealCricketInsights(controller.signal)
      .then((res) => {
        if (!controller.signal.aborted && res?.summary) setAiInsights(res);
      })
      .catch(() => {});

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

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 7000);
    return () => clearInterval(timer);
  }, []);

  const insights = useMemo(
    () => computeRealMatchInsights(realData.matches),
    [realData.matches]
  );

  function prevSlide() {
    setSlideIdx((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  }

  function nextSlide() {
    setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
  }

  function handleTouchStart(e) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e) {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 45) {
      if (delta < 0) nextSlide();
      else prevSlide();
    }
  }

  const activeSlide = HERO_SLIDES[slideIdx];
  const liveMatches = realData.grouped?.live || [];
  const upcomingMatches = realData.grouped?.upcoming || [];
  const completedMatches = realData.grouped?.completed || [];

  return (
    <div className="bg-canvas text-ink">
      {/* A. Hero Action Carousel */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7">
        <div
          className="relative overflow-hidden rounded-2xl border border-line bg-surface select-none"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div className="relative h-[340px] sm:h-[420px] lg:h-[460px] w-full">
            {HERO_SLIDES.map((slide, idx) => (
              <SafeImage
                key={slide.id}
                src={slide.image}
                alt={slide.alt}
                loading={idx === 0 ? "eager" : "lazy"}
                className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${
                  idx === slideIdx ? "opacity-100" : "opacity-0 pointer-events-none"
                }`}
              />
            ))}
            <div className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/55 to-canvas/10" />
            <div className="absolute inset-0 bg-gradient-to-r from-canvas/85 via-canvas/35 to-transparent" />
          </div>

          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-9 md:px-16 lg:p-11 lg:px-16 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
            <div className="max-w-2xl space-y-3 animate-fade-in" key={activeSlide.id}>
              <span className="inline-flex items-center gap-2 rounded-full bg-canvas/80 border border-line px-3 py-1 font-mono text-[11px] font-semibold tracking-wider text-lime uppercase">
                {activeSlide.eyebrow}
              </span>
              <h1 className="font-broadcast text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[0.95] text-white uppercase">
                {activeSlide.title}
              </h1>
              <p className="text-sm sm:text-base text-ink-secondary max-w-lg leading-relaxed">
                {activeSlide.subtitle}
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-3">
                <a
                  href={activeSlide.ctaHref}
                  className="inline-flex items-center gap-2 rounded-lg bg-lime px-5 py-2.5 text-sm font-bold text-canvas transition-colors hover:bg-lime-dim"
                >
                  {activeSlide.ctaLabel}
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href={activeSlide.secondaryHref}
                  className="inline-flex items-center rounded-lg border border-white/20 bg-canvas/70 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:border-cyan hover:text-cyan"
                >
                  {activeSlide.secondaryLabel}
                </a>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={prevSlide}
            aria-label="Previous slide"
            className="hidden md:inline-flex absolute left-3 top-1/2 -translate-y-1/2 h-9 w-9 items-center justify-center rounded-full bg-canvas/75 border border-line text-white hover:border-lime hover:text-lime transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={nextSlide}
            aria-label="Next slide"
            className="hidden md:inline-flex absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9 items-center justify-center rounded-full bg-canvas/75 border border-line text-white hover:border-lime hover:text-lime transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <div className="absolute bottom-3.5 right-4 flex items-center gap-1.5">
            {HERO_SLIDES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Go to slide ${idx + 1}`}
                aria-current={idx === slideIdx ? "true" : undefined}
                onClick={() => setSlideIdx(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  idx === slideIdx ? "w-6 bg-lime" : "w-1.5 bg-white/40 hover:bg-white/70"
                }`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* B. Live Matches (strictly real CricketData LIVE matches) */}
      <section
        id="live"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 space-y-5 scroll-mt-20"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-lime animate-pulse-live" />
            <h2 className="font-broadcast text-2xl sm:text-3xl font-extrabold text-white uppercase">
              Live Matches
            </h2>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono text-ink-muted">
            {realData.lastUpdated && (
              <span>
                Updated{" "}
                {new Date(realData.lastUpdated).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                {realData.stale ? " (cached)" : ""}
              </span>
            )}
            <button
              type="button"
              onClick={() => loadRealMatches()}
              className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2.5 py-1 text-ink-secondary hover:border-lime hover:text-white transition-colors"
            >
              <RefreshCw className="h-3 w-3" />
              Refresh
            </button>
          </div>
        </div>

        {realLoading ? (
          <div className="space-y-8">
            <LoadingView message="Loading live cricket matches..." />
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <UpcomingCardSkeleton />
              <UpcomingCardSkeleton />
              <UpcomingCardSkeleton />
            </div>
          </div>
        ) : realError ? (
          <ErrorView message={realError} onRetry={() => loadRealMatches()} />
        ) : !realData.configured ? (
          <ErrorView
            message="Live cricket data is currently unavailable."
            onRetry={() => loadRealMatches()}
          />
        ) : (
          <>
            {realData.error && (
              <p
                role="alert"
                className="rounded-lg border border-amber/30 bg-surface-elevated px-4 py-2.5 text-xs text-amber"
              >
                {realData.error.message}
              </p>
            )}

            {liveMatches.length === 0 ? (
              <EmptyView
                title="No live matches right now."
                message="Only confirmed in-progress matches appear here. Browse upcoming fixtures and recent results below."
              />
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {liveMatches.map((m) => (
                  <RealMatchCard key={m.id} match={m} />
                ))}
              </div>
            )}

            {/* C. Upcoming Matches */}
            <div id="upcoming" className="pt-8 space-y-4 scroll-mt-20">
              <div className="flex items-baseline justify-between gap-2 border-b border-line pb-3">
                <h2 className="font-broadcast text-2xl sm:text-3xl font-extrabold text-white uppercase">
                  Upcoming Matches
                </h2>
                <span className="font-mono text-xs text-ink-muted">
                  {upcomingMatches.length} scheduled
                </span>
              </div>

              {upcomingMatches.length === 0 ? (
                <EmptyView
                  title="No upcoming matches available right now."
                  message="Scheduled fixtures will appear here when published by the provider."
                />
              ) : (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {upcomingMatches.slice(0, 9).map((m) => (
                    <UpcomingMatchCard
                      key={m.id}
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
                  ))}
                </div>
              )}
            </div>

            {/* D. Completed Matches */}
            <div id="results" className="pt-8 space-y-4 scroll-mt-20">
              <div className="flex items-baseline justify-between gap-2 border-b border-line pb-3">
                <h2 className="font-broadcast text-2xl sm:text-3xl font-extrabold text-white uppercase">
                  Completed Results
                </h2>
                <span className="font-mono text-xs text-ink-muted">
                  {completedMatches.length} recent
                </span>
              </div>

              {completedMatches.length === 0 ? (
                <EmptyView
                  title="No completed results available."
                  message="Recent match results will appear here once finalized."
                />
              ) : (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {completedMatches.slice(0, 8).map((m) => (
                    <RealMatchCard key={m.id} match={m} />
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {/* E. Featured & Insights (100% derived from real CricketData matches!) */}
      <section
        id="insights"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 space-y-5 scroll-mt-20"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-4">
          <h2 className="font-broadcast text-2xl sm:text-3xl font-extrabold text-white uppercase">
            Featured &amp; Insights
          </h2>
          <span className="font-mono text-[11px] text-cyan uppercase">
            Computed from live match data
          </span>
        </div>

        {aiInsights?.summary && (
          <div className="relative overflow-hidden rounded-2xl border border-cyan/30 bg-gradient-to-r from-[#112747] via-[#10223d] to-[#0f263c] px-5 py-4 sm:px-6 sm:py-5 shadow-[0_10px_26px_rgba(3,9,20,0.4)]">
            <div
              className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-lime to-cyan"
              aria-hidden="true"
            />
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="font-mono text-[10px] uppercase tracking-wider text-cyan font-semibold">
                  Today&apos;s Cricket Slate Brief
                </p>
                <p className="text-sm text-white leading-relaxed">
                  {aiInsights.summary}
                </p>
              </div>
              <span
                className={`shrink-0 inline-flex items-center gap-1 self-start sm:self-center rounded-full px-3 py-1 font-mono text-[10px] uppercase font-bold ${
                  aiInsights.aiSource === "gemini"
                    ? "bg-lime text-canvas shadow-[0_4px_12px_rgba(182,240,66,0.25)]"
                    : "bg-surface-elevated text-ink-muted border border-line"
                }`}
              >
                {aiInsights.aiSource === "gemini" && (
                  <Sparkles className="h-3 w-3" />
                )}
                {aiInsights.aiSource === "gemini"
                  ? "Gemini analysis"
                  : aiInsights.aiErrorCode === "quota_exceeded"
                    ? "Fallback (quota)"
                    : "Computed summary"}
              </span>
            </div>
          </div>
        )}

        {!insights.hasData ? (
          <EmptyView
            title="No insights available yet."
            message="Match trends, highest totals, and active series appear automatically once match data is loaded."
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {insights.highestTotal ? (
              <Link
                to={`/live/${encodeURIComponent(insights.highestTotal.matchId)}`}
                className="group relative overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-[#122a42] to-surface p-5 space-y-3 hover:-translate-y-0.5 hover:border-lime/70 transition-all duration-300 shadow-[0_8px_24px_rgba(3,9,20,0.35)]"
              >
                <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-lime to-lime/30" />
                <div className="flex items-center gap-2 text-xs font-mono text-lime uppercase font-semibold">
                  <TrendingUp className="h-4 w-4" />
                  Highest Team Total
                </div>
                <p className="font-broadcast text-5xl font-extrabold text-white tabular-nums leading-none">
                  {insights.highestTotal.runs}
                  {insights.highestTotal.wickets !== null
                    ? `/${insights.highestTotal.wickets}`
                    : ""}
                </p>
                <div className="space-y-1 text-xs">
                  <p className="font-semibold text-ink-secondary">
                    {insights.highestTotal.inning}
                    {insights.highestTotal.overs !== null
                      ? ` (${insights.highestTotal.overs} ov)`
                      : ""}
                  </p>
                  <p className="text-ink-muted line-clamp-2">
                    {insights.highestTotal.matchName}
                  </p>
                </div>
              </Link>
            ) : null}

            {insights.biggestRunWin ? (
              <Link
                to={`/live/${encodeURIComponent(insights.biggestRunWin.matchId)}`}
                className="group relative overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-[#112847] to-surface p-5 space-y-3 hover:-translate-y-0.5 hover:border-cyan/70 transition-all duration-300 shadow-[0_8px_24px_rgba(3,9,20,0.35)]"
              >
                <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-cyan to-cyan/30" />
                <div className="flex items-center gap-2 text-xs font-mono text-cyan uppercase font-semibold">
                  <Trophy className="h-4 w-4" />
                  Biggest Run Victory
                </div>
                <p className="font-broadcast text-5xl font-extrabold text-white tabular-nums leading-none">
                  {insights.biggestRunWin.margin}{" "}
                  <span className="text-2xl text-cyan uppercase">runs</span>
                </p>
                <div className="space-y-1 text-xs">
                  <p className="font-semibold text-amber">
                    {insights.biggestRunWin.status}
                  </p>
                  <p className="text-ink-muted line-clamp-2">
                    {insights.biggestRunWin.matchName}
                  </p>
                </div>
              </Link>
            ) : null}

            <div className="relative overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-[#15243e] to-surface p-5 space-y-3 shadow-[0_8px_24px_rgba(3,9,20,0.35)]">
              <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-amber to-amber/30" />
              <p className="text-xs font-mono text-amber uppercase font-semibold">
                Active Tournaments
              </p>
              {insights.topSeries.length === 0 ? (
                <p className="text-xs text-ink-muted">No series data available.</p>
              ) : (
                <ul className="divide-y divide-line text-xs">
                  {insights.topSeries.map((series) => (
                    <li
                      key={series.name}
                      className="flex items-center justify-between gap-2 py-2"
                    >
                      <span className="text-ink-secondary truncate">
                        {series.name}
                      </span>
                      <span className="font-mono font-bold text-lime shrink-0 tabular-nums">
                        {series.count} match{series.count === 1 ? "" : "es"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>

      {/* F. Real Cricket News (GNews API — ZERO fake headlines!) */}
      <section
        id="news"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 space-y-5 scroll-mt-20"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line pb-4">
          <div className="space-y-1">
            <h2 className="font-broadcast text-2xl sm:text-3xl font-extrabold text-white uppercase">
              Cricket News
            </h2>
            {newsState.configured && (
              <p className="font-mono text-[11px] text-ink-muted">
                Source: GNews free plan · Articles may be delayed up to 12 hours (not breaking news)
              </p>
            )}
          </div>
          <Link
            to="/news"
            className="inline-flex items-center gap-1 text-xs font-semibold text-lime hover:text-cyan transition-colors"
          >
            View all news
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {newsState.loading ? (
          <LoadingView message="Loading cricket news..." />
        ) : !newsState.configured ? (
          <EmptyView
            title="No cricket news available right now."
            message="Real publisher headlines will appear here once a cricket news feed is connected."
          />
        ) : newsState.error && newsState.articles.length === 0 ? (
          <ErrorView
            message={newsState.error.message || "Unable to load cricket news right now."}
            onRetry={() => loadNews()}
          />
        ) : newsState.articles.length === 0 ? (
          <EmptyView
            title="No cricket news available right now."
            message="Check back later for newly published headlines from cricket sources."
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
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
