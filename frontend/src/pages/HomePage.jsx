import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { MatchCard } from "../components/MatchCard.jsx";
import { SafeImage } from "../components/SafeImage.jsx";
import { TeamCrest } from "../components/TeamCrest.jsx";
import {
  getFeaturedMatch,
  getMatchesByCategory,
  HERO_IMAGE,
} from "../services/previewMatches.js";

function getBallClass(ball) {
  if (ball === "W") return "bg-coral text-white font-bold";
  if (ball === "6") return "bg-lime text-green-deep font-bold";
  if (ball === "4") return "bg-white/20 text-lime font-bold";
  return "bg-white/10 text-white";
}

export function HomePage() {
  const [listFilter, setListFilter] = useState("all");
  const featured = getFeaturedMatch();
  const upcoming = getMatchesByCategory("upcoming");
  const recent = getMatchesByCategory("recent");

  const visibleUpcoming =
    listFilter === "recent" ? [] : upcoming;
  const visibleRecent =
    listFilter === "upcoming" ? [] : recent;

  return (
    <div className="bg-cream text-ink">
      {/* 1. Simple Hero with Real Cricket Stadium Photograph */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        <div className="relative overflow-hidden rounded-xl bg-green-deep">
          <SafeImage
            src={HERO_IMAGE.src}
            alt={HERO_IMAGE.alt}
            loading="eager"
            className="h-[360px] sm:h-[430px] lg:h-[460px] w-full"
          />
          {/* Clean readable gradient scrim */}
          <div className="absolute inset-0 bg-gradient-to-t from-green-deep/90 via-green-deep/45 to-green-deep/10" />

          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10 max-w-2xl space-y-3.5 text-white">
            <p className="font-mono text-xs font-semibold tracking-wider text-lime uppercase">
              Krikbuzz Live · Stage 1 Preview
            </p>
            <h1 className="font-broadcast text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[0.95] uppercase">
              Cricket scores, kept clear and fast.
            </h1>
            <p className="text-sm sm:text-base text-white/85 max-w-lg">
              Follow demo match scorecards, commentary previews, and upcoming
              fixtures in one calm space.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-3">
              <Link
                to={`/matches/${featured.id}`}
                className="inline-flex items-center gap-2 rounded-md bg-lime px-5 py-2.5 text-sm font-bold text-green-deep transition-colors hover:bg-lime-dim"
              >
                Open Match Centre
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#matches"
                className="inline-flex items-center rounded-md bg-white/15 backdrop-blur-xs px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/25"
              >
                View Matches
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Demo Match */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12">
        <div className="flex items-baseline justify-between gap-2 mb-4">
          <h2 className="font-broadcast text-2xl sm:text-3xl font-extrabold text-green-deep uppercase">
            Featured Match
          </h2>
          <span className="font-mono text-xs text-ink-muted">
            Static demo data
          </span>
        </div>

        <Link
          to={`/matches/${featured.id}`}
          className="group grid grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-xl bg-green-deep text-white transition-opacity hover:opacity-95"
        >
          <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/75">
              <span className="font-mono font-semibold text-lime uppercase">
                {featured.format} · {featured.title}
              </span>
              <span>{featured.venue}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {[featured.teams.first, featured.teams.second].map((team) => (
                <div key={team.code} className="flex items-center gap-3.5">
                  <TeamCrest code={team.code} size="lg" onDark />
                  <div>
                    <p className="text-sm font-medium text-white/80">
                      {team.name}
                    </p>
                    <p className="flex items-baseline gap-2 tabular-nums">
                      <span
                        className={`font-broadcast text-4xl sm:text-5xl font-extrabold leading-none ${
                          team.isBatting ? "text-lime" : "text-white"
                        }`}
                      >
                        {team.score}
                      </span>
                      <span className="font-mono text-xs text-white/65">
                        ({team.overs})
                      </span>
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/15">
              <div>
                <p className="text-sm sm:text-base font-bold text-amber">
                  {featured.summaryLine}
                </p>
                <p className="mt-1 font-mono text-xs text-white/70 tabular-nums">
                  CRR {featured.crr} · RRR {featured.rrr} · Target{" "}
                  {featured.target}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                {featured.recentBalls.map((ball, idx) => (
                  <span
                    key={`${ball}-${idx}`}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-sm font-mono text-xs tabular-nums ${getBallClass(
                      ball
                    )}`}
                  >
                    {ball}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="hidden lg:block lg:col-span-4 relative">
            <SafeImage
              src={featured.image}
              alt={featured.imageAlt}
              className="h-full w-full"
            />
          </div>
        </Link>
      </section>

      {/* 3. Clean Match Listing (Upcoming & Recent with simple filter) */}
      <section
        id="matches"
        className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8 scroll-mt-20"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-rule pb-4">
          <h2 className="font-broadcast text-2xl sm:text-3xl font-extrabold text-green-deep uppercase">
            Matches Preview
          </h2>

          <div className="flex items-center gap-1.5" role="tablist" aria-label="Filter matches">
            {[
              { key: "all", label: "All" },
              { key: "upcoming", label: "Upcoming" },
              { key: "recent", label: "Recent" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={listFilter === tab.key}
                onClick={() => setListFilter(tab.key)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  listFilter === tab.key
                    ? "bg-green text-white"
                    : "text-ink-secondary hover:bg-cream-dark"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {visibleUpcoming.length > 0 && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-ink-secondary uppercase tracking-wider">
              Upcoming Fixtures
            </h3>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {visibleUpcoming.map((match) => (
                <MatchCard key={match.id} match={match} showImage />
              ))}
            </div>
          </div>
        )}

        {visibleRecent.length > 0 && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-ink-secondary uppercase tracking-wider">
              Recent Results
            </h3>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {visibleRecent.map((match) => (
                <MatchCard key={match.id} match={match} showImage />
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
