import { env } from "../config/env.js";
import { AppError } from "../utils/appError.js";

function getService(req) {
  const service = req.app.locals.cricketService;
  if (!service) {
    throw new AppError(
      503,
      "CRICKET_API_UNAVAILABLE",
      "Real cricket data service is not initialized"
    );
  }
  return service;
}

export async function listRealCricketMatches(req, res, next) {
  try {
    const forceRefresh = req.query.refresh === "1";
    const payload = await getService(req).getMatches({ forceRefresh });
    const statusCode =
      !payload.configured || (payload.matches.length === 0 && payload.error && !payload.stale)
        ? payload.error?.code === "CRICKET_API_QUOTA"
          ? 429
          : 503
        : 200;
    const responseBody =
      env.NODE_ENV === "development"
        ? {
            ...payload,
            diagnostics: {
              activeProvider: env.CRICKET_DATA_PROVIDER,
              source: payload.provider,
              lastSuccessfulFetch: payload.lastUpdated,
            },
          }
        : payload;
    res.status(statusCode).json(responseBody);
  } catch (err) {
    next(err);
  }
}

export async function getRealCricketMatch(req, res, next) {
  try {
    const forceRefresh = req.query.refresh === "1";
    const result = await getService(req).getMatchById(req.params.id, { forceRefresh });
    if (!result.configured) {
      throw new AppError(
        503,
        "CRICKET_API_NOT_CONFIGURED",
        "Live cricket data is currently unavailable. Please try again shortly."
      );
    }
    if (!result.match) {
      if (result.error?.code === "CRICKET_API_QUOTA") {
        throw new AppError(429, "CRICKET_API_QUOTA", result.error.message);
      }
      if (result.error?.code === "CRICKET_API_TIMEOUT") {
        throw new AppError(504, "CRICKET_API_TIMEOUT", result.error.message);
      }
      if (result.error?.code) {
        throw new AppError(502, result.error.code, result.error.message);
      }
      throw new AppError(
        404,
        "MATCH_NOT_FOUND",
        `Real cricket match '${req.params.id}' was not found`
      );
    }
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getRealCricketPrediction(req, res, next) {
  try {
    const aiService = req.app.locals.realMatchAiService;
    if (!aiService) {
      throw new AppError(503, "AI_UNAVAILABLE", "Prediction service is not initialized");
    }
    const result = await getService(req).getMatchById(req.params.id);
    if (!result.configured) {
      throw new AppError(503, "CRICKET_API_NOT_CONFIGURED", "Live cricket data is currently unavailable. Please try again shortly.");
    }
    if (!result.match) {
      throw new AppError(404, "MATCH_NOT_FOUND", `Real cricket match '${req.params.id}' was not found`);
    }
    const prediction = await aiService.getPrediction(result.match, req.query.lang);
    res.status(200).json(prediction);
  } catch (err) {
    next(err);
  }
}

export async function getRealCricketAnalysis(req, res, next) {
  try {
    const aiService = req.app.locals.realMatchAiService;
    if (!aiService) {
      throw new AppError(503, "AI_UNAVAILABLE", "Match analysis service is not initialized");
    }
    const result = await getService(req).getMatchById(req.params.id);
    if (!result.configured) {
      throw new AppError(503, "CRICKET_API_NOT_CONFIGURED", "Live cricket data is currently unavailable. Please try again shortly.");
    }
    if (!result.match) {
      throw new AppError(404, "MATCH_NOT_FOUND", `Real cricket match '${req.params.id}' was not found`);
    }
    const analysis = await aiService.getAnalysis(result.match, req.query.lang);
    res.status(200).json(analysis);
  } catch (err) {
    next(err);
  }
}

export async function getRealCricketInsights(req, res, next) {
  try {
    const aiService = req.app.locals.realMatchAiService;
    if (!aiService) {
      throw new AppError(503, "AI_UNAVAILABLE", "Insights service is not initialized");
    }
    const list = await getService(req).getMatches();
    const eligibleMatches = list.grouped
      ? [
          ...(list.grouped.live || []),
          ...(list.grouped.upcoming || []),
          ...(list.grouped.completed || []),
        ]
      : list.matches || [];
    const insights = await aiService.getInsights(eligibleMatches, req.query.lang);
    res.status(200).json(insights);
  } catch (err) {
    next(err);
  }
}

export async function getRealCricketScorecard(req, res, next) {
  try {
    const forceRefresh = req.query.refresh === "1";
    const scorecard = await getService(req).getMatchScorecard(req.params.id, {
      forceRefresh,
    });
    if (!scorecard.configured) {
      throw new AppError(
        503,
        "CRICKET_API_NOT_CONFIGURED",
        "Live cricket data is currently unavailable. Please try again shortly."
      );
    }
    res.status(200).json(scorecard);
  } catch (err) {
    next(err);
  }
}

export async function getRealCricketSquad(req, res, next) {
  try {
    const squad = await getService(req).getMatchSquad(req.params.id);
    if (!squad.configured) {
      throw new AppError(
        503,
        "CRICKET_API_NOT_CONFIGURED",
        "Live cricket data is currently unavailable. Please try again shortly."
      );
    }
    res.status(200).json(squad);
  } catch (err) {
    next(err);
  }
}

export async function postRealCricketAsk(req, res, next) {
  try {
    const askService = req.app.locals.askService;
    const cricketService = getService(req);
    if (!askService || typeof askService.askRealMatch !== "function") {
      throw new AppError(500, "INTERNAL_ERROR", "Ask service is not configured");
    }

    const clientIp = req.ip || req.socket?.remoteAddress || "unknown";
    const result = await askService.askRealMatch({
      matchId: req.params.id,
      cricketService,
      payload: req.body,
      clientIp,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
