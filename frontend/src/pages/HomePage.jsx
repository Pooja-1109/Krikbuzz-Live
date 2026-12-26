import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  RefreshCw,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import cricketBallImg from "../assets/images/cricket-ball.webp";
import heroActionImg from "../assets/images/hero-action.webp";
import heroStadiumImg from "../assets/images/hero-stadium.webp";
import matchWankhedeImg from "../assets/images/match-wankhede.webp";
import stadiumMcgImg from "../assets/images/stadium-mcg.webp";
import { SafeImage } from "../components/SafeImage.jsx";
import { useRealCricketData } from "../hooks/useRealCricketData.js";

const HERO_SLIDES = [
  {
    id: "wankhede",
    src: matchWankhedeImg,
    alt: "Wankhede Stadium floodlit international cricket night",
    tag: "LIVE STADIUM BROADCAST",
    subtitle:
      "Live cricket, upcoming battles, match results and intelligent cricket insights.",
  },
  {
    id: "gabba",
    src: heroActionImg,
    alt: "International cricket match action under stadium lights",
    tag: "LIVE MATCH ACTION",
    subtitle:
      "Follow every over, wicket, boundary and real-time score update as it unfolds.",
  },
  {
    id: "lords",
    src: heroStadiumImg,
    alt: "Lord's Cricket Ground outfield and iconic pavilion",
    tag: "UPCOMING SERIES & BATTLES",
    subtitle:
      "Verified upcoming international and domestic fixtures converted accurately to IST.",
  },
  {
    id: "mcg",
    src: stadiumMcgImg,
    alt: "Melbourne Cricket Ground aerial twilight view",
    tag: "OFFICIAL RESULTS & SCORECARDS",
    subtitle:
      "Completed matches, innings scorecards and verified results powered by CricketData.",
  },
  {
    id: "ball",
    src: cricketBallImg,
    alt: "Red leather cricket ball resting on lush outfield turf",
    tag: "INTELLIGENT CRICKET INSIGHTS",
    subtitle:
      "Explore interactive demo scoring, ball-by-ball commentary, predictions and AI analysis.",
  },
];

export function HomePage() {
  const {
    data: realData,
    loading: realLoading,
    isQuotaLimited,
    isNotConfigured,
    isUnavailable,
    refresh: refreshMatches,
  } = useRealCricketData();

  const [slideIdx, setSlideIdx] = useState(0);
  const touchStartX = useRef(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  const prevSlide = useCallback(() => {
    setSlideIdx((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  }, []);

  const nextSlide = useCallback(() => {
    setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
  }, []);

  const liveMatches = realData.grouped?.live || [];
  const upcomingMatches = realData.grouped?.upcoming || [];
  const completedMatches = realData.grouped?.completed || [];
  const activeSlide = HERO_SLIDES[slideIdx];

  const statusPill = isQuotaLimited
    ? "Official feed paused"
    : isNotConfigured || isUnavailable
      ? "Official feed unavailable"
      : null;

  return (
    <section
      aria-label="Featured cricket showcase"
      className="relative w-full h-[calc(100dvh-4rem)] overflow-hidden bg-[#101B35] select-none"
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const delta =
          (e.changedTouches[0]?.clientX ?? touchStartX.current) -
          touchStartX.current;
        touchStartX.current = null;
        if (Math.abs(delta) > 45) (delta < 0 ? nextSlide : prevSlide)();
      }}
    >
      {/* Full-viewport sliding stadium images */}
      <div
        className="absolute inset-0 flex h-full w-full transition-transform duration-700 ease-in-out"
        style={{ transform: `translateX(-${slideIdx * 100}%)` }}
      >
        {HERO_SLIDES.map((slide, idx) => (
          <div key={slide.id} className="relative h-full w-full shrink-0">
            <SafeImage
              src={slide.src}
              alt={slide.alt}
              loading={idx === 0 ? "eager" : "lazy"}
              className="h-full w-full object-cover object-center"
            />
          </div>
        ))}
      </div>

      {/* Balanced dark navy-blue-purple transparent readability overlay */}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0c162e]/90 via-[#132245]/62 to-[#1c2f59]/32"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b1429]/92 via-[#101B35]/18 to-[#101B35]/52"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -left-24 bottom-0 h-80 w-80 rounded-full bg-[#7655D9]/24 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute right-0 bottom-0 h-72 w-96 rounded-full bg-[#35D5E8]/18 blur-3xl"
        aria-hidden="true"
      />

      {/* Foreground Overlay Layout */}
      <div className="relative z-10 mx-auto flex h-full w-full max-w-[1440px] flex-col justify-between px-5 sm:px-8 lg:px-12 py-6 sm:py-9">
        {/* Top Row: Badge (left) + Arrows & Dots (right) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#B7F34A]/18 border border-[#B7F34A]/55 px-3.5 py-1.5 font-mono text-[11px] font-bold text-[#B7F34A] uppercase tracking-wider backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-[#B7F34A] animate-pulse-live" />
              {activeSlide.tag}
            </span>

            {statusPill && (
              <button
                type="button"
                onClick={refreshMatches}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#172747]/78 border border-white/18 px-3 py-1 font-mono text-[10px] text-[#C3CEE0] hover:border-[#35D5E8] hover:text-white transition-colors backdrop-blur-md"
              >
                <Clock className="h-3 w-3 text-[#35D5E8]" />
                <span>{statusPill}</span>
                <RefreshCw className="h-2.5 w-2.5 text-[#B7F34A]" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={prevSlide}
              aria-label="Previous slide"
              className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-[#101B35]/72 border border-white/25 text-white backdrop-blur-md hover:border-[#B7F34A] hover:text-[#B7F34A] transition-all"
            >
              <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              onClick={nextSlide}
              aria-label="Next slide"
              className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-[#101B35]/72 border border-white/25 text-white backdrop-blur-md hover:border-[#B7F34A] hover:text-[#B7F34A] transition-all"
            >
              <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>

            <div className="flex items-center gap-1.5 pl-1.5">
              {HERO_SLIDES.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Go to slide ${idx + 1}`}
                  aria-current={idx === slideIdx ? "true" : undefined}
                  onClick={() => setSlideIdx(idx)}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    idx === slideIdx
                      ? "w-8 bg-[#B7F34A] shadow-[0_0_12px_rgba(183,243,74,0.65)]"
                      : "w-2 bg-white/45 hover:bg-white/85"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Row: Headline + Subtitle + Buttons (left) & 3 Dynamic Counters (right) */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-7 pb-14 md:pb-2">
          <div className="max-w-3xl space-y-4 sm:space-y-5">
            <h1 className="font-broadcast text-5xl sm:text-7xl xl:text-[84px] font-extrabold uppercase leading-[0.94] tracking-tight drop-shadow-[0_8px_28px_rgba(10,18,40,0.65)]">
              <span className="text-[#B7F34A]">EVERY</span>{" "}
              <span className="text-white">BALL.</span>{" "}
              <br className="hidden sm:block" />
              <span className="text-[#B7F34A]">EVERY</span>{" "}
              <span className="text-[#35D5E8]">MOMENT.</span>
            </h1>

            <p className="text-sm sm:text-lg lg:text-xl text-[#DCE6F5] max-w-2xl leading-relaxed font-medium drop-shadow">
              {activeSlide.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/live"
                className="inline-flex items-center gap-2 rounded-full bg-[#B7F34A] px-6 py-3 text-xs sm:text-sm font-extrabold text-[#101B35] shadow-[0_10px_28px_rgba(183,243,74,0.38)] hover:bg-[#a6e635] hover:-translate-y-0.5 transition-all"
              >
                Explore Live
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/upcoming"
                className="inline-flex items-center rounded-full border border-[#35D5E8]/55 bg-[#203B68]/82 px-6 py-3 text-xs sm:text-sm font-bold text-white backdrop-blur-md hover:border-[#35D5E8] hover:bg-[#2a4d87] hover:-translate-y-0.5 transition-all"
              >
                Upcoming
              </Link>
              <Link
                to="/results"
                className="inline-flex items-center rounded-full bg-gradient-to-r from-[#7655D9] to-[#5a3fc2] border border-white/20 px-6 py-3 text-xs sm:text-sm font-bold text-white shadow-[0_8px_24px_rgba(118,85,217,0.42)] hover:brightness-110 hover:-translate-y-0.5 transition-all"
              >
                Results
              </Link>
            </div>
          </div>

          {/* Live / Upcoming / Results Dynamic Counters */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-4 shrink-0">
            <Link
              to="/live"
              className="group relative overflow-hidden rounded-2xl border border-[#B7F34A]/45 bg-gradient-to-br from-[#1b3650]/82 to-[#101B35]/88 px-4 sm:px-6 py-3.5 sm:py-4 text-center backdrop-blur-xl shadow-[0_10px_28px_rgba(10,18,40,0.45)] hover:-translate-y-0.5 hover:border-[#B7F34A] transition-all"
            >
              <span className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-[#B7F34A]" aria-hidden="true" />
              <p className="font-broadcast text-3xl sm:text-5xl font-extrabold text-[#B7F34A] leading-none tabular-nums">
                {realLoading && !realData.lastUpdated ? "—" : liveMatches.length}
              </p>
              <p className="mt-1.5 font-mono text-[10px] font-bold text-[#DCE6F5] uppercase tracking-wider">
                Live
              </p>
            </Link>

            <Link
              to="/upcoming"
              className="group relative overflow-hidden rounded-2xl border border-[#35D5E8]/45 bg-gradient-to-br from-[#203B68]/85 to-[#101B35]/88 px-4 sm:px-6 py-3.5 sm:py-4 text-center backdrop-blur-xl shadow-[0_10px_28px_rgba(10,18,40,0.45)] hover:-translate-y-0.5 hover:border-[#35D5E8] transition-all"
            >
              <span className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-[#35D5E8]" aria-hidden="true" />
              <p className="font-broadcast text-3xl sm:text-5xl font-extrabold text-[#35D5E8] leading-none tabular-nums">
                {realLoading && !realData.lastUpdated ? "—" : upcomingMatches.length}
              </p>
              <p className="mt-1.5 font-mono text-[10px] font-bold text-[#DCE6F5] uppercase tracking-wider">
                Upcoming
              </p>
            </Link>

            <Link
              to="/results"
              className="group relative overflow-hidden rounded-2xl border border-[#7655D9]/55 bg-gradient-to-br from-[#372a70]/85 to-[#101B35]/88 px-4 sm:px-6 py-3.5 sm:py-4 text-center backdrop-blur-xl shadow-[0_10px_28px_rgba(10,18,40,0.45)] hover:-translate-y-0.5 hover:border-[#a288f5] transition-all"
            >
              <span className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-[#7655D9]" aria-hidden="true" />
              <p className="font-broadcast text-3xl sm:text-5xl font-extrabold text-white leading-none tabular-nums">
                {realLoading && !realData.lastUpdated ? "—" : completedMatches.length}
              </p>
              <p className="mt-1.5 font-mono text-[10px] font-bold text-[#DCE6F5] uppercase tracking-wider">
                Results
              </p>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
