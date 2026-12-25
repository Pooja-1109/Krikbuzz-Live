import {
  computeMatchPrediction,
  extractMatchCalculations,
  validatePredictionExplanation,
} from "../domain/matchPrediction.js";

const DEFAULT_CACHE_TTL_MS = 600_000; // 10 minutes per unchanged match digest
const DEFAULT_TIMEOUT_MS = 8_000;

export function normalizeLang() {
  return "en";
}

function languagePromptInstruction() {
  return "Respond in simple, clear, understandable English. Keep player names, team names, tournament names, cricket terminology (T20, ODI, CRR, RRR), and numbers accurate and unchanged.";
}

function matchStateDigest(match) {
  if (!match) return "none";
  return JSON.stringify([
    match.id,
    match.classification,
    match.status,
    (match.scores || []).map((s) => [s.inning, s.runs, s.wickets, s.overs]),
  ]);
}

function parseJsonSafe(raw) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function mapAiErrorReason(err) {
  if (!err) return "unavailable";
  if (err.code === "LLM_QUOTA_EXCEEDED") return "quota_exceeded";
  if (err.code === "LLM_TIMEOUT") return "timeout";
  if (err.code === "LLM_NOT_CONFIGURED") return "not_configured";
  if (err.code === "LLM_AUTH_ERROR") return "auth_error";
  return "unavailable";
}

function fallbackAnalysis(match, calcs) {
  const scoreLines = calcs.innings.map(
    (inn) =>
      `${inn.inning}: ${inn.runs ?? "—"}${inn.wickets !== null ? `/${inn.wickets}` : ""}${inn.overs !== null ? ` in ${inn.overs} ov` : ""}${inn.currentRunRate !== null ? ` (CRR ${inn.currentRunRate.toFixed(2)})` : ""}`
  );

  let summary = scoreLines.length
    ? `${match.name}. ${scoreLines.join("; ")}. Status: ${match.status}.`
    : `${match.name}. No score totals have been published yet. Status: ${match.status}.`;

  let battingPosition =
    calcs.inningsCount > 0
      ? calcs.battingTeam
        ? `${calcs.battingTeam} scoring summary: ${scoreLines[scoreLines.length - 1]}.`
        : scoreLines[scoreLines.length - 1]
      : "No batting summary data is available yet.";

  let bowlingPosition =
    calcs.bowlingTeam
      ? `Individual bowling figures for ${calcs.bowlingTeam} are not provided by the summary API.`
      : "Individual bowling figures are not provided by the summary API.";

  let pressure = calcs.isChaseInProgress
    ? `${calcs.runsRequired} runs needed from ${calcs.ballsRemaining} balls (RRR ${calcs.requiredRunRate?.toFixed(2) ?? "—"} vs CRR ${calcs.currentRunRate?.toFixed(2) ?? "—"}).`
    : match.classification === "COMPLETED"
      ? `Match completed: ${match.status}.`
      : "Required run-rate pressure data is not available for this match state.";

  const keyFactors = [];
  if (scoreLines.length) keyFactors.push(...scoreLines);
  if (calcs.target !== null) keyFactors.push(`Target: ${calcs.target}`);
  if (calcs.wicketsInHand !== null && calcs.isChaseInProgress) {
    keyFactors.push(`Wickets in hand: ${calcs.wicketsInHand}`);
  }
  if (!keyFactors.length) keyFactors.push(`Status: ${match.status}`);

  return {
    summary,
    battingPosition,
    bowlingPosition,
    pressure,
    turningPoints: "Unavailable — ball-by-ball event data is not included in the summary feed.",
    keyFactors,
  };
}

export function createRealMatchAiService({
  llm = null,
  cacheTtlMs = DEFAULT_CACHE_TTL_MS,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  nowFn = () => Date.now(),
} = {}) {
  const predictionCache = new Map();
  const analysisCache = new Map();
  const insightsCache = new Map();

  function pruneCache(map) {
    if (map.size > 100) {
      const oldestKey = map.keys().next().value;
      map.delete(oldestKey);
    }
  }

  async function callGeminiJson(system, user) {
    if (!llm || llm.name === "none" || typeof llm.complete !== "function") {
      return { ok: false, reason: "not_configured", model: null };
    }
    try {
      const res = await llm.complete({
        system,
        user,
        json: true,
        timeoutMs,
      });
      const parsed = parseJsonSafe(res?.text);
      if (!parsed) {
        return { ok: false, reason: "invalid_response", model: res?.model || null };
      }
      return { ok: true, data: parsed, model: res?.model || llm.model || null };
    } catch (err) {
      return { ok: false, reason: mapAiErrorReason(err), model: null };
    }
  }

  async function getPrediction(match) {
    const lang = "en";
    const nowIso = new Date(nowFn()).toISOString();
    const prediction = computeMatchPrediction(match, nowIso);
    const localizedMessage = prediction.message;
    const digest = `pred:en:${matchStateDigest(match)}`;

    const cached = predictionCache.get(digest);
    if (cached && nowFn() < cached.expiresAt) {
      return { ...prediction, message: localizedMessage, ...cached.ai };
    }

    let explanation = localizedMessage;
    let aiSource = "fallback";
    let aiStatus = "statistical_only";
    let aiErrorCode = null;
    let model = null;

    if (prediction.stage === "LIVE_CHASE" || prediction.stage === "LIVE_FIRST_INNINGS") {
      const aiRes = await callGeminiJson(
        [
          "You are a factual cricket analyst explaining a statistical match estimate.",
          languagePromptInstruction(lang),
          "Use ONLY the provided match facts and pre-calculated statistical prediction.",
          "Do NOT invent probabilities, player names, ball events, or unsupported numbers.",
          "Do NOT contradict the predictedWinner or claim the result is guaranteed.",
          'Reply ONLY with JSON: {"explanation":"<2-3 clear sentences explaining the factors>"}.',
        ].join(" "),
        JSON.stringify({
          match: {
            name: match.name,
            matchType: match.matchType,
            status: match.status,
            teams: match.teams,
            scores: match.scores,
          },
          statisticalPrediction: {
            stage: prediction.stage,
            predictedWinner: prediction.predictedWinner,
            winProbability: prediction.winProbability,
            projectedTotal: prediction.projectedTotal,
            confidence: prediction.confidence,
            factors: prediction.factors,
          },
        })
      );

      if (
        aiRes.ok &&
        validatePredictionExplanation(aiRes.data?.explanation, prediction)
      ) {
        explanation = aiRes.data.explanation.trim();
        aiSource = "gemini";
        aiStatus = "live_gemini";
        model = aiRes.model;
      } else {
        aiErrorCode = aiRes.ok ? "validation_rejected" : aiRes.reason;
        aiStatus = "fallback_unavailable";
      }
    }

    const aiMeta = { explanation, aiSource, aiStatus, aiErrorCode, model, lang };
    predictionCache.set(digest, { expiresAt: nowFn() + cacheTtlMs, ai: aiMeta });
    pruneCache(predictionCache);
    return { ...prediction, message: localizedMessage, ...aiMeta };
  }

  async function getAnalysis(match) {
    const lang = "en";
    const nowIso = new Date(nowFn()).toISOString();
    const calcs = extractMatchCalculations(match);
    const matchFacts = {
      id: match.id,
      name: match.name,
      matchType: match.matchType,
      classification: match.classification,
      status: match.status,
      venue: match.venue,
      date: match.date,
      dateTimeGMT: match.dateTimeGMT,
      teams: match.teams,
      scores: match.scores,
      unavailable: [
        "ballByBallCommentary",
        "individualPlayerStats",
        "scorecards",
        "partnerships",
        "fallOfWickets",
        "recentOversForm",
      ],
    };

    const digest = `analysis:${lang}:${matchStateDigest(match)}`;
    const cached = analysisCache.get(digest);
    if (cached && nowFn() < cached.expiresAt) {
      return {
        matchFacts,
        calculations: calcs,
        ...cached.payload,
      };
    }

    const fallback = fallbackAnalysis(match, calcs);
    let payload = {
      analysis: fallback,
      aiSource: "fallback",
      aiStatus: "fallback_unavailable",
      aiErrorCode: null,
      model: null,
      lang,
      computedAt: nowIso,
    };

    const aiRes = await callGeminiJson(
      [
        "You are Krikbuzz Live's cricket match analyst.",
        languagePromptInstruction(lang),
        "Use ONLY the verified matchFacts and calculations JSON provided.",
        "Never invent individual player statistics, wickets breakdown, partnerships, or ball-by-ball turning points.",
        "If ball-by-ball data is unavailable, explicitly say so in turningPoints.",
        'Reply ONLY with JSON matching: {"summary":"...","battingPosition":"...","bowlingPosition":"...","pressure":"...","turningPoints":"...","keyFactors":["..."]}.',
      ].join(" "),
      JSON.stringify({ matchFacts, calculations: calcs })
    );

    if (
      aiRes.ok &&
      typeof aiRes.data?.summary === "string" &&
      aiRes.data.summary.trim()
    ) {
      payload = {
        analysis: {
          summary: aiRes.data.summary.trim(),
          battingPosition: String(aiRes.data.battingPosition || fallback.battingPosition).trim(),
          bowlingPosition: String(aiRes.data.bowlingPosition || fallback.bowlingPosition).trim(),
          pressure: String(aiRes.data.pressure || fallback.pressure).trim(),
          turningPoints: String(aiRes.data.turningPoints || fallback.turningPoints).trim(),
          keyFactors: Array.isArray(aiRes.data.keyFactors)
            ? aiRes.data.keyFactors.map((x) => String(x).trim()).filter(Boolean).slice(0, 6)
            : fallback.keyFactors,
        },
        aiSource: "gemini",
        aiStatus: "live_gemini",
        aiErrorCode: null,
        model: aiRes.model,
        lang,
        computedAt: nowIso,
      };
    } else {
      payload.aiErrorCode = aiRes.ok ? "invalid_response" : aiRes.reason;
    }

    analysisCache.set(digest, { expiresAt: nowFn() + cacheTtlMs, payload });
    pruneCache(analysisCache);

    return {
      matchFacts,
      calculations: calcs,
      ...payload,
    };
  }

  async function getInsights(matches = []) {
    const lang = "en";
    const nowIso = new Date(nowFn()).toISOString();
    const digest = `${lang}:${JSON.stringify(
      matches.slice(0, 20).map((m) => [m.id, m.classification, m.status])
    )}`;

    if (insightsCache.has(digest) && nowFn() < insightsCache.get(digest).expiresAt) {
      return insightsCache.get(digest).payload;
    }

    const completed = matches.filter((m) => m.classification === "COMPLETED");
    const live = matches.filter((m) => m.classification === "LIVE");
    const upcoming = matches.filter((m) => m.classification === "UPCOMING");

    const statsSummary = {
      liveCount: live.length,
      upcomingCount: upcoming.length,
      completedCount: completed.length,
      recentResults: completed.slice(0, 6).map((m) => ({
        name: m.name,
        status: m.status,
        scores: m.scores,
      })),
    };

    let summary = `${live.length} live, ${upcoming.length} upcoming, and ${completed.length} completed matches are currently tracked from CricketData.`;
    let aiSource = "fallback";
    let aiStatus = "fallback_unavailable";
    let aiErrorCode = null;
    let model = null;

    if (matches.length > 0) {
      const aiRes = await callGeminiJson(
        [
          "You are a cricket editor writing a concise 2-sentence overview of today's verified match slate.",
          languagePromptInstruction(lang),
          "Use ONLY the provided match counts and recentResults JSON.",
          "Do NOT invent any match, player, or number.",
          'Reply ONLY with JSON: {"summary":"<2 concise sentences>"}.',
        ].join(" "),
        JSON.stringify(statsSummary)
      );

      if (aiRes.ok && typeof aiRes.data?.summary === "string" && aiRes.data.summary.trim()) {
        summary = aiRes.data.summary.trim();
        aiSource = "gemini";
        aiStatus = "live_gemini";
        model = aiRes.model;
      } else {
        aiErrorCode = aiRes.ok ? "invalid_response" : aiRes.reason;
      }
    }

    const payload = {
      summary,
      aiSource,
      aiStatus,
      aiErrorCode,
      model,
      lang,
      computedAt: nowIso,
    };

    insightsCache.set(digest, { expiresAt: nowFn() + cacheTtlMs, payload });
    pruneCache(insightsCache);
    return payload;
  }

  return {
    getPrediction,
    getAnalysis,
    getInsights,
  };
}
