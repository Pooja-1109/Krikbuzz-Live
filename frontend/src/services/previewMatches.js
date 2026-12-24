import heroActionImg from "../assets/images/hero-action.webp";
import cricketBallImg from "../assets/images/cricket-ball.webp";
import heroStadiumImg from "../assets/images/hero-stadium.webp";
import wankhedeImg from "../assets/images/match-wankhede.webp";
import mcgStadiumImg from "../assets/images/stadium-mcg.webp";

/**
 * Local licensed cricket photographs & clearly labelled sample schedule/editorial previews.
 * Live match scores, commentary, predictions, leaderboard, chat, and Ask come from the backend.
 *
 * Image Credits (Wikimedia Commons, optimized locally to WebP):
 * - hero-action.webp: "Australia v. West Indies The Gabba Day One first ball Starc to Brathwaite 25 January 2024.jpg" by Panthus (CC0)
 * - hero-stadium.webp: "Lords Cricket Ground.jpg" by Shryta234 (CC BY-SA 4.0)
 * - match-wankhede.webp: "Wankhede stadium.jpg" by Manas46951 (CC BY-SA 4.0)
 * - stadium-mcg.webp: "Melbourne Cricket Ground, west remote view 20230219 1.jpg" by DXR (CC BY-SA 4.0)
 * - cricket-ball.webp: "Cricket ball on grass.jpg" by Matthew Bowden, www.digitallyrefreshing.com (Attribution)
 */

export const HERO_IMAGE = {
  src: heroActionImg,
  alt: "International cricket match action at The Gabba with packed stands and floodlights",
};

export const HERO_SLIDES = [
  {
    id: "live-demo",
    eyebrow: "Featured · Live Demo Simulator",
    title: "Real-time cricket, rebuilt for speed.",
    subtitle:
      "Ball-by-ball updates over native WebSockets with instant replay, over predictions, fan chat, and grounded match Q&A.",
    image: heroActionImg,
    alt: "International cricket match underway at The Gabba under clear skies",
    ctaLabel: "Open Match Centre",
    ctaTo: "/matches/demo",
    secondaryLabel: "Explore Schedule",
    secondaryTo: "/#matches",
    useLiveScore: true,
  },
  {
    id: "night-stadium",
    eyebrow: "Match Centre · Night Atmosphere",
    title: "Predict every over. Climb the board.",
    subtitle:
      "Lock in run buckets before the first ball, earn instant points on over completion, and track live rankings.",
    image: wankhedeImg,
    alt: "Wankhede Stadium illuminated by floodlights for a night cricket match",
    ctaLabel: "Play Over Predictions",
    ctaTo: "/matches/demo",
    secondaryLabel: "View Fixtures",
    secondaryTo: "/#matches",
    useLiveScore: false,
  },
  {
    id: "editorial-classic",
    eyebrow: "AI Insights · Grounded Stats",
    title: "Ask anything about the live match.",
    subtitle:
      "Every answer is validated against the real server fact sheet — zero invented scores, stats, or hallucinations.",
    image: mcgStadiumImg,
    alt: "Melbourne Cricket Ground exterior and iconic light towers",
    ctaLabel: "Try Ask the Match",
    ctaTo: "/matches/demo",
    secondaryLabel: "Read Sample Notes",
    secondaryTo: "/#news",
    useLiveScore: false,
  },
];

export const FEATURED_MATCH_ID = "demo";

export const PREVIEW_MATCHES = [
  {
    id: "eng-sa-1st-t20i",
    category: "upcoming",
    scope: "International",
    statusLabel: "Upcoming · Preview",
    format: "T20I",
    series: "England vs South Africa",
    title: "1st T20I",
    venue: "The Oval, London",
    dateTime: "Fri, 25 Dec · 19:00 IST",
    startsAtIso: "2026-12-25T13:30:00Z",
    summaryLine: "Sample schedule fixture (preview only)",
    image: heroStadiumImg,
    imageAlt: "Lord's Cricket Ground outfield and historic pavilion",
    teams: {
      first: { code: "ENG", name: "England", score: "Yet to bat", overs: "0.0" },
      second: { code: "SA", name: "South Africa", score: "Yet to bat", overs: "0.0" },
    },
  },
  {
    id: "nz-pak-2nd-odi",
    category: "upcoming",
    scope: "International",
    statusLabel: "Upcoming · Preview",
    format: "ODI",
    series: "New Zealand vs Pakistan",
    title: "2nd ODI",
    venue: "Eden Park, Auckland",
    dateTime: "Sat, 26 Dec · 07:30 IST",
    startsAtIso: "2026-12-26T02:00:00Z",
    summaryLine: "Sample schedule fixture (preview only)",
    image: cricketBallImg,
    imageAlt: "Red stitched leather cricket ball resting on turf",
    teams: {
      first: { code: "NZ", name: "New Zealand", score: "Yet to bat", overs: "0.0" },
      second: { code: "PAK", name: "Pakistan", score: "Yet to bat", overs: "0.0" },
    },
  },
  {
    id: "bbl-sample-12",
    category: "upcoming",
    scope: "League",
    statusLabel: "Upcoming · Preview",
    format: "T20",
    series: "T20 League Showcase",
    title: "Match 12",
    venue: "MCG, Melbourne",
    dateTime: "Sun, 27 Dec · 13:45 IST",
    startsAtIso: "2026-12-27T08:15:00Z",
    summaryLine: "Sample league fixture (preview only)",
    image: mcgStadiumImg,
    imageAlt: "Melbourne Cricket Ground exterior view",
    teams: {
      first: { code: "AUS", name: "Melbourne XI", score: "Yet to bat", overs: "0.0" },
      second: { code: "SL", name: "Coastal XI", score: "Yet to bat", overs: "0.0" },
    },
  },
  {
    id: "aus-eng-2nd-odi",
    category: "recent",
    scope: "International",
    statusLabel: "Completed · Sample",
    format: "ODI",
    series: "Australia vs England",
    title: "2nd ODI",
    venue: "MCG, Melbourne",
    dateTime: "Sample Result",
    startsAtIso: null,
    summaryLine: "Sample layout card — not a verified live result",
    image: wankhedeImg,
    imageAlt: "Floodlit cricket stadium at night",
    teams: {
      first: { code: "AUS", name: "Australia", score: "Sample", overs: "50.0" },
      second: { code: "ENG", name: "England", score: "Sample", overs: "47.4" },
    },
  },
];

export const SAMPLE_EDITORIAL = [
  {
    id: "ed-1",
    tag: "Sample Editorial",
    date: "Dec 2026",
    title: "How zero-gap WebSocket replay keeps fans in sync",
    excerpt:
      "A closer look at Krikbuzz Live's contiguous sequence numbers, ring buffer replay, and automatic REST gap recovery during network drops.",
    body: "When a mobile user switches networks mid-over, naive WebSocket feeds lose deliveries or duplicate balls. Krikbuzz Live tags every simulated delivery with a contiguous sequence ID, stores the latest 1,000 events in a server ring buffer (with PostgreSQL fallback), and lets reconnecting clients pass ?since=<lastSeq> so missed balls arrive strictly in order before live traffic resumes.",
    image: heroActionImg,
    alt: "International cricket match action at The Gabba",
  },
  {
    id: "ed-2",
    tag: "Sample Editorial",
    date: "Dec 2026",
    title: "Grounding AI answers against a live match fact sheet",
    excerpt:
      "Why Ask the Match checks every number in an AI response before showing it to supporters — and falls back cleanly on timeout.",
    body: "Large language models sometimes invent runs or career statistics. Krikbuzz Live builds a fresh deterministic Fact Sheet from stored deliveries, routes unsupported questions (like weather or career totals) to a safe refusal, and validates every numeric claim in the AI response using strict format-aware grounding before returning an answer.",
    image: heroStadiumImg,
    alt: "Lord's Cricket Ground pavilion and green outfield",
  },
  {
    id: "ed-3",
    tag: "Sample Editorial",
    date: "Dec 2026",
    title: "Inside the server-locked over prediction engine",
    excerpt:
      "How unique database constraints and transactional scoring prevent duplicate picks and keep leaderboard rankings fair.",
    body: "Prediction windows open before each over begins and lock automatically on the very first recorded delivery. PostgreSQL enforces uniqueness per user, match, cycle, innings, and over so concurrent requests return 409 PREDICTION_DUPLICATE, and scoring executes once per over inside a database transaction.",
    image: cricketBallImg,
    alt: "Red stitched cricket ball on grass",
  },
];

export function getMatchesByCategory(category) {
  return PREVIEW_MATCHES.filter((match) => match.category === category);
}
