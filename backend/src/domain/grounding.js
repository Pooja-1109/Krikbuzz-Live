// Matches score/ratio tokens (145/3), decimals/overs (12.3), or standalone integers (45)
// without splitting decimals or matching substrings inside larger numbers.
const NUMBER_CLAIM_REGEX =
  /(?<![A-Za-z0-9]|\d\.)\d+\/\d+(?![A-Za-z0-9]|\.\d)|(?<![A-Za-z0-9]|\d\.)\d+\.\d+(?![A-Za-z0-9]|\.\d)|(?<![A-Za-z0-9]|\d\.)\d+(?![A-Za-z0-9]|\.\d)/g;

export function extractNumbers(text) {
  if (typeof text !== "string" || !text.trim()) return [];
  return text.match(NUMBER_CLAIM_REGEX) || [];
}

function addFormatted(set, value) {
  if (value === null || value === undefined) return;
  if (typeof value === "number" && Number.isFinite(value)) {
    set.add(String(value));
    if (Number.isInteger(value)) {
      set.add(`${value}.0`);
    }
    return;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return;
    if (/^\d+\/\d+$/.test(trimmed) || /^\d+\.\d+$/.test(trimmed) || /^\d+$/.test(trimmed)) {
      set.add(trimmed);
      if (/^\d+\.00$/.test(trimmed)) {
        const whole = trimmed.slice(0, -3);
        set.add(whole);
        set.add(`${whole}.0`);
      }
    }
  }
}

function collectAllowedTokens(factSheet) {
  const allowed = new Set();

  function walk(node) {
    if (node === null || node === undefined) return;
    if (typeof node === "number" || typeof node === "string") {
      addFormatted(allowed, node);
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    if (typeof node === "object") {
      for (const [key, value] of Object.entries(node)) {
        if (key === "matchId" || key === "id") continue;
        walk(value);
      }
    }
  }

  walk(factSheet);
  return allowed;
}

/**
 * Verifies that every numeric claim in `answer` strictly matches an allowed token
 * derived from `factSheet`. Never trusts numbers from the user's question and never
 * performs substring matching (e.g., 12 will NOT validate 120).
 */
export function isGrounded(answer, factSheet) {
  if (typeof answer !== "string" || !answer.trim()) return false;
  if (!factSheet || typeof factSheet !== "object") return false;

  const claims = extractNumbers(answer);
  if (claims.length === 0) return true;

  const allowed = collectAllowedTokens(factSheet);

  for (const claim of claims) {
    if (allowed.has(claim)) continue;
    // Allow explicit trailing-zero decimal equivalence for exact run-rate values (e.g. 6.00 vs 6)
    if (/^\d+\.\d+$/.test(claim)) {
      const normalized = Number(claim).toFixed(2);
      if (allowed.has(normalized)) continue;
    }
    return false;
  }

  return true;
}
