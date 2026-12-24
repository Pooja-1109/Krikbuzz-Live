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
    const payload = await getService(req).getMatches();
    const statusCode =
      !payload.configured || (payload.matches.length === 0 && payload.error && !payload.stale)
        ? payload.error?.code === "CRICKET_API_QUOTA"
          ? 429
          : 503
        : 200;
    res.status(statusCode).json(payload);
  } catch (err) {
    next(err);
  }
}

export async function getRealCricketMatch(req, res, next) {
  try {
    const result = await getService(req).getMatchById(req.params.id);
    if (!result.configured) {
      throw new AppError(
        503,
        "CRICKET_API_NOT_CONFIGURED",
        "Real cricket data provider is not configured"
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
