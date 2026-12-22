import cricketBallImg from "../assets/images/cricket-ball.webp";
import heroStadiumImg from "../assets/images/hero-stadium.webp";
import wankhedeImg from "../assets/images/match-wankhede.webp";
import mcgStadiumImg from "../assets/images/stadium-mcg.webp";

/**
 * Static Stage 1 preview dataset.
 * Realtime updates, live scoring, predictions, chat, and AI arrive in later stages.
 *
 * Image Credits (Wikimedia Commons, converted locally to WebP):
 * - hero-stadium.webp: "Lords Cricket Ground.jpg" by Shryta234 (CC BY-SA 4.0)
 * - cricket-ball.webp: "Cricket ball on grass.jpg" by Matthew Bowden, www.digitallyrefreshing.com (Attribution)
 * - match-wankhede.webp: "Wankhede stadium.jpg" by Manas46951 (CC BY-SA 4.0)
 * - stadium-mcg.webp: "Melbourne Cricket Ground, west remote view 20230219 1.jpg" by DXR (CC BY-SA 4.0)
 */

export const HERO_IMAGE = {
  src: heroStadiumImg,
  alt: "Lord's Cricket Ground outfield, historic brick pavilion, and floodlight tower",
};

export const FEATURED_MATCH_ID = "ind-aus-3rd-t20i";

export const PREVIEW_MATCHES = [
  {
    id: "ind-aus-3rd-t20i",
    category: "featured",
    statusLabel: "Demo Match",
    format: "T20I",
    series: "India vs Australia",
    title: "3rd T20I",
    venue: "Wankhede Stadium, Mumbai",
    dateTime: "Preview Snapshot",
    toss: "India won the toss and elected to bowl first",
    summaryLine: "India need 45 runs from 28 balls",
    target: 193,
    crr: "9.65",
    rrr: "9.64",
    partnership: "38 (19)",
    recentBalls: ["1", "4", "0", "W", "2", "6"],
    image: wankhedeImg,
    imageAlt: "Wankhede Stadium lit by floodlights during a night cricket match",
    teams: {
      first: {
        code: "AUS",
        name: "Australia",
        score: "192/6",
        overs: "20.0",
        isBatting: false,
      },
      second: {
        code: "IND",
        name: "India",
        score: "148/4",
        overs: "15.2",
        isBatting: true,
      },
    },
    batters: [
      { name: "S. Yadav (c)", runs: 54, balls: 29, sr: "186.2", onStrike: true },
      { name: "H. Pandya", runs: 22, balls: 13, sr: "169.2", onStrike: false },
    ],
    bowler: {
      name: "P. Cummins",
      overs: "3.2",
      runs: 34,
      wickets: 2,
      econ: "10.20",
    },
    commentary: [
      {
        id: "c1",
        over: "15.2",
        type: "six",
        badge: "6",
        headline: "Cummins to Yadav — SIX over deep square",
        detail:
          "Short on the hip, swiveled cleanly beyond the deep square boundary.",
      },
      {
        id: "c2",
        over: "15.1",
        type: "runs",
        badge: "2",
        headline: "Cummins to Yadav — two runs through mid-wicket",
        detail: "Tucked into the gap for a comfortable brace.",
      },
      {
        id: "c3",
        over: "14.6",
        type: "dot",
        badge: "•",
        headline: "Zampa to Pandya — dot ball",
        detail: "Wrong'un defended back down the pitch.",
      },
      {
        id: "c4",
        over: "14.5",
        type: "four",
        badge: "4",
        headline: "Zampa to Pandya — FOUR through extra cover",
        detail: "Driven on the rise past the sweeper.",
      },
      {
        id: "c5",
        over: "14.3",
        type: "wicket",
        badge: "W",
        headline: "Zampa to Varma — OUT caught at long-on",
        detail: "Goes inside-out but finds the fielder inside the rope. 31 (22).",
      },
      {
        id: "c6",
        over: "14.1",
        type: "runs",
        badge: "1",
        headline: "Zampa to Yadav — single to long-off",
        detail: "Worked calmly with the spin to rotate strike.",
      },
      {
        id: "c7",
        over: "13.6",
        type: "four",
        badge: "4",
        headline: "Hazlewood to Yadav — FOUR fine leg",
        detail: "Guided fine with no fielder inside the circle.",
      },
    ],
  },
  {
    id: "eng-sa-1st-t20i",
    category: "upcoming",
    statusLabel: "Upcoming",
    format: "T20I",
    series: "England vs South Africa",
    title: "1st T20I",
    venue: "The Oval, London",
    dateTime: "Fri, 25 Dec · 19:00 IST",
    toss: "Toss scheduled 30 minutes before first ball",
    summaryLine: "Preview fixture — starts Friday evening",
    target: null,
    crr: "—",
    rrr: "—",
    partnership: "—",
    recentBalls: [],
    image: heroStadiumImg,
    imageAlt: "Lush green international cricket ground and stadium stands",
    teams: {
      first: { code: "ENG", name: "England", score: "Yet to bat", overs: "0.0", isBatting: false },
      second: { code: "SA", name: "South Africa", score: "Yet to bat", overs: "0.0", isBatting: false },
    },
    batters: [],
    bowler: null,
    commentary: [
      {
        id: "e1",
        over: "PRE",
        type: "dot",
        badge: "•",
        headline: "Pre-match preview",
        detail: "Static fixture placeholder for Stage 1 layout review.",
      },
    ],
  },
  {
    id: "nz-pak-2nd-odi",
    category: "upcoming",
    statusLabel: "Upcoming",
    format: "ODI",
    series: "New Zealand vs Pakistan",
    title: "2nd ODI",
    venue: "Eden Park, Auckland",
    dateTime: "Sat, 26 Dec · 07:30 IST",
    toss: "Toss scheduled 30 minutes before first ball",
    summaryLine: "Preview fixture — early morning start",
    target: null,
    crr: "—",
    rrr: "—",
    partnership: "—",
    recentBalls: [],
    image: cricketBallImg,
    imageAlt: "Red stitched leather cricket ball resting on fresh green grass",
    teams: {
      first: { code: "NZ", name: "New Zealand", score: "Yet to bat", overs: "0.0", isBatting: false },
      second: { code: "PAK", name: "Pakistan", score: "Yet to bat", overs: "0.0", isBatting: false },
    },
    batters: [],
    bowler: null,
    commentary: [
      {
        id: "n1",
        over: "PRE",
        type: "dot",
        badge: "•",
        headline: "Pre-match preview",
        detail: "Lineups and live commentary arrive in later project stages.",
      },
    ],
  },
  {
    id: "sl-wi-1st-t20i",
    category: "upcoming",
    statusLabel: "Upcoming",
    format: "T20I",
    series: "Sri Lanka vs West Indies",
    title: "1st T20I",
    venue: "R. Premadasa Stadium, Colombo",
    dateTime: "Sun, 27 Dec · 19:30 IST",
    toss: "Toss scheduled 30 minutes before first ball",
    summaryLine: "Preview fixture — evening T20I",
    target: null,
    crr: "—",
    rrr: "—",
    partnership: "—",
    recentBalls: [],
    image: wankhedeImg,
    imageAlt: "Floodlit cricket stadium pitch during an evening match",
    teams: {
      first: { code: "SL", name: "Sri Lanka", score: "Yet to bat", overs: "0.0", isBatting: false },
      second: { code: "WI", name: "West Indies", score: "Yet to bat", overs: "0.0", isBatting: false },
    },
    batters: [],
    bowler: null,
    commentary: [
      {
        id: "s1",
        over: "PRE",
        type: "dot",
        badge: "•",
        headline: "Pre-match preview",
        detail: "Static fixture data for Stage 1.",
      },
    ],
  },
  {
    id: "aus-eng-2nd-odi",
    category: "recent",
    statusLabel: "Final",
    format: "ODI",
    series: "Australia vs England",
    title: "2nd ODI",
    venue: "MCG, Melbourne",
    dateTime: "Completed · Demo",
    toss: "Australia won the toss and elected to bat first",
    summaryLine: "Australia won by 23 runs",
    target: 285,
    crr: "5.48",
    rrr: "—",
    partnership: "—",
    recentBalls: ["0", "W", "1", "0", "W", "0"],
    image: mcgStadiumImg,
    imageAlt: "Melbourne Cricket Ground exterior with light towers above trees",
    teams: {
      first: { code: "AUS", name: "Australia", score: "284/7", overs: "50.0", isBatting: false },
      second: { code: "ENG", name: "England", score: "261", overs: "47.4", isBatting: false },
    },
    batters: [],
    bowler: { name: "M. Starc", overs: "8.4", runs: 46, wickets: 4, econ: "5.31" },
    commentary: [
      {
        id: "a1",
        over: "47.4",
        type: "wicket",
        badge: "W",
        headline: "Starc seals victory with the final wicket",
        detail: "Full straight yorker wraps up the demo innings summary.",
      },
    ],
  },
  {
    id: "ind-nz-1st-test",
    category: "recent",
    statusLabel: "Final",
    format: "TEST",
    series: "India vs New Zealand",
    title: "1st Test",
    venue: "M. Chinnaswamy Stadium, Bengaluru",
    dateTime: "Day 4 · Demo",
    toss: "New Zealand won the toss and elected to bat first",
    summaryLine: "India won by 6 wickets",
    target: 185,
    crr: "3.92",
    rrr: "—",
    partnership: "—",
    recentBalls: ["1", "0", "4", "1", "0", "4"],
    image: cricketBallImg,
    imageAlt: "Red Test match cricket ball on green turf",
    teams: {
      first: { code: "NZ", name: "New Zealand", score: "238 & 184", overs: "71.2", isBatting: false },
      second: { code: "IND", name: "India", score: "239 & 186/4", overs: "47.2", isBatting: false },
    },
    batters: [],
    bowler: null,
    commentary: [
      {
        id: "i1",
        over: "47.2",
        type: "four",
        badge: "4",
        headline: "Winning boundary through extra cover",
        detail: "Static Test match summary layout.",
      },
    ],
  },
];

export const PREVIEW_PREDICTIONS = [
  {
    id: "p1",
    question: "Next Over Total (Over 16)",
    options: [
      { label: "Under 8 runs", percent: 28 },
      { label: "8–12 runs", percent: 47 },
      { label: "13+ runs", percent: 25 },
    ],
  },
  {
    id: "p2",
    question: "Will India chase inside 19.2 overs?",
    options: [
      { label: "Yes", percent: 58 },
      { label: "No", percent: 42 },
    ],
  },
];

export const PREVIEW_LEADERBOARD = [
  { rank: 1, handle: "rohan_pitch", points: 1420, streak: "4W" },
  { rank: 2, handle: "meera.stats", points: 1365, streak: "3W" },
  { rank: 3, handle: "yorker_desk", points: 1290, streak: "2W" },
  { rank: 4, handle: "dev_chaser", points: 1215, streak: "1W" },
  { rank: 5, handle: "ananya.k", points: 1180, streak: "2W" },
];

export const PREVIEW_CHAT = [
  {
    id: "m1",
    user: "rohan_pitch",
    time: "15.2",
    text: "Clean flick over deep square. Required rate stays right under 10.",
  },
  {
    id: "m2",
    user: "meera.stats",
    time: "15.1",
    text: "Set batters holding strong heading into the final four overs.",
  },
  {
    id: "m3",
    user: "yorker_desk",
    time: "14.5",
    text: "Preview message — realtime Socket.IO chat joins in a later stage.",
  },
];

export const PREVIEW_AI_PROMPTS = [
  "Compare powerplay vs death run rates",
  "Summarize the last 3 overs",
  "Explain required rate pressure",
];

export function getMatchById(id) {
  return PREVIEW_MATCHES.find((match) => match.id === id) || null;
}

export function getFeaturedMatch() {
  return PREVIEW_MATCHES.find((match) => match.id === FEATURED_MATCH_ID) || PREVIEW_MATCHES[0];
}

export function getMatchesByCategory(category) {
  return PREVIEW_MATCHES.filter((match) => match.category === category);
}
