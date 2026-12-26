import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFound } from "./middleware/notFound.js";
import { requestLogger } from "./middleware/requestLogger.js";
import apiRoutes from "./routes/index.js";
import { createAskService } from "./services/askService.js";
import { createAuthService } from "./services/authService.js";
import { createChatService } from "./services/chatService.js";
import { createCricketDataService } from "./services/cricketData/service.js";
import { createLlmProvider } from "./services/llm/provider.js";
import { createNewsService } from "./services/news/service.js";
import { createPredictionService } from "./services/predictionService.js";
import { createPushService } from "./services/pushService.js";
import { createRealMatchAiService } from "./services/realMatchAiService.js";
import { createSummaryService } from "./services/summaryService.js";
import { AppError } from "./utils/appError.js";

export function createApp({
  repos = null,
  llm = null,
  bus = null,
  simulator = null,
  predictionService = null,
  chatService = null,
  askService = null,
  summaryService = null,
  cricketService = null,
  newsService = null,
  pushService = null,
  realMatchAiService = null,
  authConfig = {},
} = {}) {
  const app = express();

  app.disable("x-powered-by");

  const resolvedLlm =
    llm ??
    createLlmProvider({
      provider: env.LLM_PROVIDER,
      apiKey: env.LLM_API_KEY,
      model: env.LLM_MODEL,
    });

  // Expose injected dependencies so route handlers remain testable without real I/O
  app.locals.repos = repos;
  app.locals.llm = resolvedLlm;
  app.locals.bus = bus;
  app.locals.simulator = simulator;
  app.locals.authService = createAuthService({
    userRepo: repos?.users ?? null,
    jwtSecret: authConfig.jwtSecret ?? env.JWT_SECRET,
    jwtTtl: authConfig.jwtTtl ?? env.JWT_TTL,
    adminEmails: authConfig.adminEmails ?? env.adminEmails,
    bcryptRounds: authConfig.bcryptRounds ?? 10,
  });
  app.locals.predictionService =
    predictionService ??
    (repos ? createPredictionService({ repos, simulator, bus }) : null);
  app.locals.chatService =
    chatService ??
    (repos ? createChatService({ repos, llm: resolvedLlm, bus }) : null);
  app.locals.askService =
    askService ?? (repos ? createAskService({ repos, llm: resolvedLlm }) : null);
  app.locals.summaryService =
    summaryService ??
    (repos ? createSummaryService({ repos, llm: resolvedLlm, bus, aiEnabled: env.SIM_AI_COMMENTARY }) : null);
  app.locals.cricketService =
    cricketService ??
    createCricketDataService({
      provider: env.CRICKET_DATA_PROVIDER,
      apiKey: env.CRICKET_API_KEY,
      baseUrl: env.CRICKET_API_BASE_URL,
      cacheTtlMs: env.CRICKET_CACHE_TTL_MS,
      scheduleCacheTtlMs: Math.max(env.CRICKET_CACHE_TTL_MS * 3, 900_000),
      pollIntervalMs: env.CRICKET_POLL_INTERVAL_MS,
      upcomingWindowDays: env.CRICKET_UPCOMING_WINDOW_DAYS,
      bus,
    });
  app.locals.newsService =
    newsService ??
    createNewsService({
      provider: env.NEWS_API_PROVIDER,
      apiKey: env.NEWS_API_KEY,
      baseUrl: env.NEWS_API_BASE_URL,
      cacheTtlMs: env.NEWS_CACHE_TTL_MS,
    });
  app.locals.pushService =
    pushService ??
    (repos
      ? createPushService({
          repos,
          bus,
          vapidPublicKey: env.VAPID_PUBLIC_KEY,
          vapidPrivateKey: env.VAPID_PRIVATE_KEY,
          vapidSubject: env.VAPID_SUBJECT,
        })
      : null);
  app.locals.realMatchAiService =
    realMatchAiService ?? createRealMatchAiService({ llm: resolvedLlm });

  app.use(
    cors({
      origin: (origin, callback) => {
        const clean = origin ? origin.replace(/\/+$/, "") : "";
        const allowList =
          env.NODE_ENV === "test"
            ? [
                ...new Set([
                  ...env.allowedOrigins,
                  "http://localhost:5173",
                  "http://localhost:5174",
                ]),
              ]
            : env.allowedOrigins;
        if (!clean || allowList.includes(clean)) {
          return callback(null, true);
        }
        return callback(
          new AppError(403, "FORBIDDEN", "This origin is not permitted to access the API.")
        );
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
    })
  );

  app.use(express.json({ limit: "1mb" }));
  app.use(requestLogger);

  app.use("/api", apiRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
