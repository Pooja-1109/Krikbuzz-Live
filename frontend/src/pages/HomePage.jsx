import { ArrowRight, ChevronLeft, ChevronRight, RefreshCw, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { RealMatchCard } from "../components/RealMatchCard.jsx";
import { SafeImage } from "../components/SafeImage.jsx";
import { EmptyView, ErrorView, LoadingView } from "../components/StateViews.jsx";
import { TeamCrest } from "../components/TeamCrest.jsx";
import { fetchMatchDetail, fetchRealCricketMatches } from "../services/api.js";
import { createLiveSocket } from "../services/liveSocket.js";
import { HERO_SLIDES, SAMPLE_EDITORIAL } from "../services/previewMatches.js";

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

function getBallClass(ball) {
  if (ball === "W" || String(ball).includes("+W")) {
    return "bg-coral text-white font-bold";
  }
  if (ball === "6") return "bg-lime text-canvas font-bold";
  if (ball === "4") return "bg-cyan text-canvas font-bold";
  return "bg-surface-elevated text-ink-secondary";
}

export function HomePage() {
  const [slideIdx, setSlideIdx] = useState(0);
  const [selectedArticle, setSelectedArticle] = useState(null);
  const touchStartX = useRef(null);

  // Real CricketData provider state (strictly separate from DEMO simulator!)
  const [realData, setRealData] = useState({
    configured: true,
    lastUpdated: null,
    stale: false,
    error: null,
    grouped: { live: [], upcoming: [], completed: [], unknown: [] },
  });
  const [realLoading, setRealLoading] = useState(true);
  const [realError, setRealError] = useState("");

  // Demo simulator state (always labelled DEMO)
  const [demoScore, setDemoScore] = useState(null);
  const [demoLoading, setDemoLoading] = useState(true);
  const [demoError, setDemoError] = useState("");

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
      });
    } catch (err) {
      if (err.name === "AbortError") return;
      setRealError(err.message || "Unable to fetch real cricket matches.");
    } finally {
      if (!signal?.aborted) setRealLoading(false);
    }
  }, []);

  const loadDemoMatch = useCallback(async (signal) => {
    setDemoLoading(true);
    setDemoError("");
    try {
      const detail = await fetchMatchDetail("demo", signal);
      setDemoScore(detail?.scoreboard || null);
    } catch (err) {
      if (err.name === "AbortError") return;
      setDemoError(err.message || "Could not load demo simulator match.");
    } finally {
      if (!signal?.aborted) setDemoLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadRealMatches(controller.signal);
    loadDemoMatch(controller.signal);

    // Subscribe to real provider WS updates (separate room from demo simulator!)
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
          }));
        }
      },
    });
    socket.connect();

    return () => {
      controller.abort();
      socket.close();
    };
  }, [loadRealMatches, loadDemoMatch]);

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 7000);
    return () => clearInterval(timer);
  }, []);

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
          <div className="relative h-[380px] sm:h-[440px] lg:h-[480px] w-full">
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
            <div className="absolute inset-0 bg-gradient-to-r from-canvas/80 via-canvas/30 to-transparent" />
          </div>

          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-9 md:px-16 lg:p-11 lg:px-16 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <div className="max-w-2xl space-y-3 animate-fade-in" key={activeSlide.id}>
              <div className="inline-flex items-center gap-2 rounded-full bg-canvas/80 border border-line px-3 py-1">
                {activeSlide.useLiveScore && (
                  <span className="h-2 w-2 rounded-full bg-lime animate-pulse-live" />
                )}
                <span className="font-mono text-[11px] font-semibold tracking-wider text-lime uppercase">
                  {activeSlide.eyebrow}
                </span>
              </div>

              <h1 className="font-broadcast text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[0.95] text-white uppercase">
                {activeSlide.title}
              </h1>
              <p className="text-sm sm:text-base text-ink-secondary max-w-lg leading-relaxed">
                {activeSlide.subtitle}
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-3">
                <Link
                  to={activeSlide.ctaTo}
                  className="inline-flex items-center gap-2 rounded-lg bg-lime px-5 py-2.5 text-sm font-bold text-canvas transition-colors hover:bg-lime-dim"
                >
                  {activeSlide.ctaLabel}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href={activeSlide.secondaryTo}
                  className="inline-flex items-center rounded-lg border border-white/20 bg-canvas/70 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:border-cyan hover:text-cyan"
                >
                  {activeSlide.secondaryLabel}
                </a>
              </div>
            </div>

            {/* Compact DEMO simulator overlay on Slide 1 (explicitly marked DEMO) */}
            {activeSlide.useLiveScore && demoScore && (
              <Link
                to="/matches/demo"
                className="hidden sm:block shrink-0 rounded-xl border border-line bg-canvas/90 p-4 min-w-[250px] hover:border-lime transition-colors"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono mb-2">
                  <span className="inline-flex items-center gap-1.5 font-bold text-amber">
                    DEMO SIMULATOR
                  </span>
                  <span className="text-ink-muted">Inn {demoScore.innings}</span>
                </div>
                <p className="text-sm font-semibold text-white">
                  {demoScore.battingTeam} vs {demoScore.bowlingTeam}
                </p>
                <p className="mt-1 flex items-baseline gap-2 tabular-nums">
                  <span className="font-broadcast text-3xl font-extrabold text-lime leading-none">
                    {demoScore.runs}/{demoScore.wickets}
                  </span>
                  <span className="font-mono text-xs text-ink-muted">
                    ({demoScore.overs} ov)
                  </span>
                </p>
              </Link>
            )}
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

      {/* B. REAL Live Matches (from CricketData/CricAPI ONLY — never mixed with simulator!) */}
      <section id="matches" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 space-y-5 scroll-mt-20">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-lime animate-pulse-live" />
            <h2 className="font-broadcast text-2xl sm:text-3xl font-extrabold text-white uppercase">
              Live Matches
            </h2>
            <span className="rounded-sm bg-surface-elevated border border-line px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan uppercase">
              CricketData
            </span>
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
          <LoadingView message="Fetching live cricket matches..." />
        ) : realError ? (
          <ErrorView message={realError} onRetry={() => loadRealMatches()} />
        ) : !realData.configured ? (
          <ErrorView
            message="Real cricket API is not configured on the backend."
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
                message="Only confirmed in-progress matches from CricketData appear here. Check upcoming and completed matches below, or try the Demo Simulator."
              />
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {liveMatches.map((m) => (
                  <RealMatchCard key={m.id} match={m} />
                ))}
              </div>
            )}

            {/* Upcoming Real Matches */}
            <div className="pt-6 space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-broadcast text-2xl font-extrabold text-white uppercase">
                  Upcoming Matches
                </h3>
                <span className="font-mono text-xs text-ink-muted">
                  {upcomingMatches.length} scheduled
                </span>
              </div>

              {upcomingMatches.length === 0 ? (
                <EmptyView
                  title="No upcoming matches returned"
                  message="The provider did not return upcoming fixtures in this window."
                />
              ) : (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {upcomingMatches.slice(0, 8).map((m) => (
                    <RealMatchCard key={m.id} match={m} />
                  ))}
                </div>
              )}
            </div>

            {/* Completed Real Matches */}
            <div className="pt-6 space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-broadcast text-2xl font-extrabold text-white uppercase">
                  Completed Matches
                </h3>
                <span className="font-mono text-xs text-ink-muted">
                  {completedMatches.length} recent
                </span>
              </div>

              {completedMatches.length === 0 ? (
                <EmptyView
                  title="No completed matches returned"
                  message="Recent results from CricketData will appear here."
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

      {/* C. Clearly Separated DEMO Simulator Practice Match */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <span className="rounded-sm bg-amber px-2 py-0.5 font-mono text-[10px] font-bold text-canvas uppercase">
              Demo
            </span>
            <h2 className="font-broadcast text-2xl sm:text-3xl font-extrabold text-white uppercase">
              Interactive Match Simulator
            </h2>
          </div>
          <span className="font-mono text-xs text-ink-muted">
            Simulated practice match (not real-world data)
          </span>
        </div>

        {demoLoading ? (
          <LoadingView message="Loading demo simulator..." />
        ) : demoError ? (
          <ErrorView message={demoError} onRetry={() => loadDemoMatch()} />
        ) : demoScore ? (
          <Link
            to="/matches/demo"
            className="group block rounded-2xl border border-amber/35 bg-surface p-5 sm:p-6 transition-colors hover:border-lime"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <span className="font-mono text-xs font-bold text-amber uppercase">
                DEMO · {demoScore.teamA} vs {demoScore.teamB} · Practice Match
              </span>
              <span className="font-mono text-xs text-ink-muted">
                Innings {demoScore.innings} · Cycle {demoScore.cycle}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="flex items-center gap-3.5">
                <TeamCrest code={teamCode(demoScore.battingTeam)} size="lg" />
                <div>
                  <p className="text-sm font-medium text-ink-secondary">
                    {demoScore.battingTeam} (Batting)
                  </p>
                  <p className="flex items-baseline gap-2 tabular-nums">
                    <span className="font-broadcast text-4xl font-extrabold text-lime leading-none">
                      {demoScore.runs}/{demoScore.wickets}
                    </span>
                    <span className="font-mono text-xs text-ink-muted">
                      ({demoScore.overs} ov)
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3.5">
                <TeamCrest code={teamCode(demoScore.bowlingTeam)} size="lg" />
                <div>
                  <p className="text-sm font-medium text-ink-secondary">
                    {demoScore.bowlingTeam} (Bowling)
                  </p>
                  <p className="font-mono text-xs text-ink-muted mt-1">
                    CRR {demoScore.runRate}
                    {demoScore.requiredRunRate !== null
                      ? ` · RRR ${demoScore.requiredRunRate}`
                      : ""}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-line flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                {(demoScore.lastSixBalls || []).map((ball, idx) => (
                  <span
                    key={`${ball}-${idx}`}
                    className={`inline-flex h-7 min-w-7 px-1.5 items-center justify-center rounded-sm font-mono text-[11px] tabular-nums ${getBallClass(
                      ball
                    )}`}
                  >
                    {ball}
                  </span>
                ))}
              </div>
              <span className="inline-flex items-center gap-1 rounded-lg bg-surface-elevated px-3 py-1.5 text-xs font-bold text-lime group-hover:bg-lime group-hover:text-canvas transition-colors">
                Open Demo Match Centre
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </Link>
        ) : null}
      </section>

      {/* D. Sample Editorial & Insights */}
      <section
        id="news"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 space-y-6 scroll-mt-20"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-4">
          <h2 className="font-broadcast text-2xl sm:text-3xl font-extrabold text-white uppercase">
            Featured &amp; Insights
          </h2>
          <span className="font-mono text-[11px] text-amber uppercase">
            Sample Editorial (no external news API)
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {SAMPLE_EDITORIAL.map((article) => (
            <article
              key={article.id}
              className="group flex flex-col overflow-hidden rounded-xl border border-line bg-surface transition-colors hover:border-cyan/60"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-elevated">
                <SafeImage
                  src={article.image}
                  alt={article.alt}
                  className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <span className="absolute top-3 left-3 rounded-sm bg-canvas/85 px-2 py-0.5 font-mono text-[10px] font-bold text-amber uppercase">
                  {article.tag}
                </span>
              </div>
              <div className="flex flex-1 flex-col justify-between p-5 gap-4">
                <div className="space-y-2">
                  <p className="font-mono text-[11px] text-ink-muted">
                    {article.date}
                  </p>
                  <h3 className="text-base font-bold text-white leading-snug">
                    {article.title}
                  </h3>
                  <p className="text-xs text-ink-secondary leading-relaxed">
                    {article.excerpt}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedArticle(article)}
                  className="inline-flex items-center gap-1.5 w-fit text-xs font-semibold text-cyan hover:text-lime transition-colors"
                >
                  Read more
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {selectedArticle && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="editorial-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/80 p-4 backdrop-blur-xs"
          onClick={() => setSelectedArticle(null)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-surface animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/9] w-full">
              <SafeImage
                src={selectedArticle.image}
                alt={selectedArticle.alt}
                className="h-full w-full"
              />
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                aria-label="Close article"
                className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-canvas/85 text-white hover:text-lime"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6 space-y-3">
              <p className="font-mono text-[11px] font-semibold text-amber uppercase">
                {selectedArticle.tag} · {selectedArticle.date}
              </p>
              <h3
                id="editorial-modal-title"
                className="text-xl font-bold text-white leading-tight"
              >
                {selectedArticle.title}
              </h3>
              <p className="text-sm text-ink-secondary leading-relaxed">
                {selectedArticle.body}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
