export const MAX_COMMENTARY_LENGTH = 160;

const WICKET_TERMS_REGEX =
  /\b(out|wicket|bowled|caught|lbw|stumped|run\s*out|dismissed|gone|timber)\b/i;
const SIX_TERMS_REGEX = /\b(six|sixes|maximum)\b/i;
const FOUR_TERMS_REGEX = /\b(four|fours)\b/i;
const BOUNDARY_TERMS_REGEX = /\b(boundary|boundaries)\b/i;
const NO_RUN_TERMS_REGEX = /\b(no\s+run|dot\s+ball)\b/i;

const NUMBER_TOKEN_REGEX = /\d+(?:\.\d+)?/g;

export function buildCommentaryInput(ballEvent) {
  const scoreboard = ballEvent.scoreboard || null;
  const extrasType = ballEvent.extras?.type ?? ballEvent.extrasType ?? null;
  const extrasRuns = ballEvent.extras?.runs ?? ballEvent.extrasRuns ?? 0;
  const runsBat = Number.isInteger(ballEvent.runsBat)
    ? ballEvent.runsBat
    : Number.isInteger(ballEvent.runs)
      ? ballEvent.runs
      : 0;
  const isWicket = Boolean(ballEvent.wicket || ballEvent.isWicket);
  const wicketInfo = ballEvent.wicket
    ? {
        kind: ballEvent.wicket.kind || ballEvent.dismissal || "wicket",
        playerOut: ballEvent.wicket.playerOut || ballEvent.playerOut || ballEvent.batter,
      }
    : isWicket
      ? {
          kind: ballEvent.dismissal || "wicket",
          playerOut: ballEvent.playerOut || ballEvent.batter,
        }
      : null;

  const input = {
    display: ballEvent.display || `${ballEvent.over ?? 0}.${ballEvent.ball ?? 0}`,
    bowler: ballEvent.bowler || "Bowler",
    batter: ballEvent.batter || "Batter",
    runs: runsBat,
    extras: { type: extrasType, runs: extrasRuns },
    wicket: wicketInfo,
    score: scoreboard?.runs ?? 0,
    wickets: scoreboard?.wickets ?? 0,
  };

  if (scoreboard?.target !== null && scoreboard?.target !== undefined) {
    input.target = scoreboard.target;
  }

  return input;
}

export function extractNumbersFromText(text) {
  if (typeof text !== "string") return [];
  return text.match(NUMBER_TOKEN_REGEX) || [];
}

function buildAllowedNumbers(input) {
  const allowed = new Set();
  const add = (val) => {
    if (val === null || val === undefined) return;
    const str = String(val);
    allowed.add(str);
    if (/^\d+\.\d+$/.test(str)) {
      const [whole, frac] = str.split(".");
      allowed.add(whole);
      allowed.add(frac);
    }
  };

  add(input.display);
  add(input.runs);
  add(input.extras?.runs ?? 0);
  add(input.runs + (input.extras?.runs ?? 0));
  add(input.score);
  add(input.wickets);
  if (input.target !== undefined) {
    add(input.target);
  }
  return allowed;
}

function isSingleSentence(text) {
  if (/[\r\n]/.test(text)) return false;

  // Mask common decimal numbers (e.g. 0.1) and single-letter initials (e.g. R. Sharma)
  const masked = text
    .replace(/\d+\.\d+/g, "NUM")
    .replace(/\b[A-Z]\.\s+/g, "INIT ");

  // Reject sentence terminator followed by additional non-whitespace text
  return !/[.!?]\s+\S/.test(masked);
}

export function checkCommentary(text, ballEvent) {
  if (typeof text !== "string") {
    return { valid: false, reason: "NOT_STRING" };
  }

  const trimmed = text.trim();
  if (!trimmed) {
    return { valid: false, reason: "EMPTY" };
  }

  if (trimmed.length > MAX_COMMENTARY_LENGTH) {
    return { valid: false, reason: "TOO_LONG" };
  }

  if (!isSingleSentence(trimmed)) {
    return { valid: false, reason: "MULTIPLE_SENTENCES" };
  }

  const input = buildCommentaryInput(ballEvent);
  const totalRuns = input.runs + (input.extras?.runs ?? 0);
  const isWicket = Boolean(input.wicket);

  if (!isWicket && WICKET_TERMS_REGEX.test(trimmed)) {
    return { valid: false, reason: "INVENTED_WICKET" };
  }

  if (input.runs !== 6 && SIX_TERMS_REGEX.test(trimmed)) {
    return { valid: false, reason: "WRONG_SIX" };
  }

  if (input.runs !== 4 && FOUR_TERMS_REGEX.test(trimmed)) {
    return { valid: false, reason: "WRONG_FOUR" };
  }

  if (input.runs !== 4 && input.runs !== 6 && BOUNDARY_TERMS_REGEX.test(trimmed)) {
    return { valid: false, reason: "WRONG_BOUNDARY" };
  }

  if (totalRuns > 0 && NO_RUN_TERMS_REGEX.test(trimmed)) {
    return { valid: false, reason: "WRONG_DOT" };
  }

  const allowed = buildAllowedNumbers(input);
  const numbers = extractNumbersFromText(trimmed);
  for (const num of numbers) {
    if (!allowed.has(num)) {
      return { valid: false, reason: `UNSUPPORTED_NUMBER:${num}` };
    }
  }

  return { valid: true, reason: null };
}

export function validateCommentary(text, ballEvent) {
  return checkCommentary(text, ballEvent).valid;
}

function clampLength(text) {
  if (text.length <= MAX_COMMENTARY_LENGTH) return text;
  return `${text.slice(0, MAX_COMMENTARY_LENGTH - 1).trimEnd()}.`;
}

export function templateLine(ballEvent) {
  const input = buildCommentaryInput(ballEvent);
  const seq = Number.isInteger(ballEvent.seq) ? Math.abs(ballEvent.seq) : 0;
  const { bowler, batter, runs, extras, wicket } = input;

  if (wicket) {
    const kind = wicket.kind || "out";
    const variants = [
      `${bowler} to ${batter}, OUT (${kind}), big breakthrough for the bowling side!`,
      `${bowler} strikes, ${wicket.playerOut} departs ${kind}.`,
      `${bowler} removes ${wicket.playerOut} (${kind}), crucial wicket!`,
    ];
    return clampLength(variants[seq % variants.length]);
  }

  if (extras?.type === "wide") {
    const variants = [
      `${bowler} to ${batter}, wide ball, ${extras.runs} extra added.`,
      `${bowler} strays down the line, wide called.`,
    ];
    return clampLength(variants[seq % variants.length]);
  }

  if (extras?.type === "noball") {
    const suffix =
      runs === 6
        ? " and slammed for six!"
        : runs === 4
          ? " and driven for four!"
          : runs > 0
            ? `, ${runs} added off the bat.`
            : ", free hit coming up.";
    return clampLength(`${bowler} to ${batter}, no-ball${suffix}`);
  }

  if (extras?.type === "bye" || extras?.type === "legbye") {
    const label = extras.type === "bye" ? "bye" : "leg-bye";
    return clampLength(`${bowler} to ${batter}, ${extras.runs} ${label} taken.`);
  }

  if (runs === 6) {
    const variants = [
      `${bowler} to ${batter}, SIX, launched cleanly into the stands!`,
      `${bowler} to ${batter}, maximum, high and handsome!`,
      `${bowler} to ${batter}, SIX, pure timing off the sweet spot!`,
    ];
    return clampLength(variants[seq % variants.length]);
  }

  if (runs === 4) {
    const variants = [
      `${bowler} to ${batter}, FOUR, crisply driven through the covers!`,
      `${bowler} to ${batter}, boundary, placed nicely into the gap!`,
      `${bowler} to ${batter}, FOUR, races away across the turf!`,
    ];
    return clampLength(variants[seq % variants.length]);
  }

  if (runs === 0) {
    const variants = [
      `${bowler} to ${batter}, dot ball, solidly defended.`,
      `${bowler} to ${batter}, no run, kept tight on a good length.`,
      `${bowler} to ${batter}, dot ball, straight to the fielder.`,
    ];
    return clampLength(variants[seq % variants.length]);
  }

  if (runs === 1) {
    const variants = [
      `${bowler} to ${batter}, single taken to rotate strike.`,
      `${bowler} to ${batter}, 1 run tucked into the gap.`,
    ];
    return clampLength(variants[seq % variants.length]);
  }

  return clampLength(`${bowler} to ${batter}, ${runs} runs added to the total.`);
}
