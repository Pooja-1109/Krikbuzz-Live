import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFound } from "./middleware/notFound.js";
import { requestLogger } from "./middleware/requestLogger.js";
import apiRoutes from "./routes/index.js";
import { createAuthService } from "./services/authService.js";
import { AppError } from "./utils/appError.js";

export function createApp({
  repos = null,
  llm = null,
  bus = null,
  simulator = null,
  authConfig = {},
} = {}) {
  const app = express();

  app.disable("x-powered-by");

  // Expose injected dependencies so route handlers remain testable without real I/O
  app.locals.repos = repos;
  app.locals.llm = llm;
  app.locals.bus = bus;
  app.locals.simulator = simulator;
  app.locals.authService = createAuthService({
    userRepo: repos?.users ?? null,
    jwtSecret: authConfig.jwtSecret ?? env.JWT_SECRET,
    jwtTtl: authConfig.jwtTtl ?? env.JWT_TTL,
    adminEmails: authConfig.adminEmails ?? env.adminEmails,
    bcryptRounds: authConfig.bcryptRounds ?? 10,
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
