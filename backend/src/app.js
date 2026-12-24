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
import { createPredictionService } from "./services/predictionService.js";
import { AppError } from "./utils/appError.js";

export function createApp({
  repos = null,
  llm = null,
  bus = null,
  simulator = null,
  predictionService = null,
  chatService = null,
  askService = null,
  cricketService = null,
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
  app.locals.cricketService =
    cricketService ??
    createCricketDataService({
      provider: env.CRICKET_DATA_PROVIDER,
      apiKey: env.CRICKET_API_KEY,
      baseUrl: env.CRICKET_API_BASE_URL,
      cacheTtlMs: env.CRICKET_CACHE_TTL_MS,
      pollIntervalMs: env.CRICKET_POLL_INTERVAL_MS,
      bus,
    });

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(
          new AppError(403, "FORBIDDEN", `CORS origin not allowed: ${origin}`)
        );
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: "1mb" }));
  app.use(requestLogger);

  app.use("/api", apiRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
