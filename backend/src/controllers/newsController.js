import { AppError } from "../utils/appError.js";

export async function getCricketNews(req, res, next) {
  try {
    const service = req.app.locals.newsService;
    if (!service) {
      throw new AppError(503, "NEWS_API_UNAVAILABLE", "News service is not initialized");
    }
    const payload = await service.getCricketNews();
    const status =
      !payload.configured
        ? 503
        : payload.articles.length === 0 && payload.error && !payload.stale
          ? payload.error.code === "NEWS_API_QUOTA"
            ? 429
            : 502
          : 200;
    res.status(status).json(payload);
  } catch (err) {
    next(err);
  }
}
