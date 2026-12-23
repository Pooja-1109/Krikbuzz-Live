import { AppError } from "../utils/appError.js";

export async function postMatchAsk(req, res, next) {
  try {
    const askService = req.app.locals.askService;
    if (!askService) {
      throw new AppError(500, "INTERNAL_ERROR", "Ask service is not configured");
    }

    const clientIp = req.ip || req.socket?.remoteAddress || "unknown";
    const result = await askService.ask({
      matchId: req.params.id,
      payload: req.body,
      clientIp,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
