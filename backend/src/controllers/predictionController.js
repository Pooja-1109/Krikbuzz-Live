import { AppError } from "../utils/appError.js";

function getService(req) {
  const service = req.app.locals.predictionService;
  if (!service) {
    throw new AppError(500, "INTERNAL_ERROR", "Prediction service is not configured");
  }
  return service;
}

export async function getOpenPrediction(req, res, next) {
  try {
    const status = await getService(req).getOpenStatus(req.params.id);
    res.status(200).json(status);
  } catch (err) {
    next(err);
  }
}

export async function postPrediction(req, res, next) {
  try {
    const prediction = await getService(req).submitPrediction({
      userId: req.user.id,
      matchId: req.params.id,
      payload: req.body,
    });
    res.status(201).json({ prediction });
  } catch (err) {
    next(err);
  }
}

export async function getMyPredictions(req, res, next) {
  try {
    const result = await getService(req).getUserPredictions(
      req.user.id,
      req.params.id
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getMatchLeaderboard(req, res, next) {
  try {
    const leaderboard = await getService(req).getLeaderboard(req.params.id);
    res.status(200).json({ leaderboard });
  } catch (err) {
    next(err);
  }
}
