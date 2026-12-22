import { env } from "../config/env.js";

export function errorHandler(err, _req, res, _next) {
  const statusCode =
    Number.isInteger(err.statusCode) && err.statusCode >= 400
      ? err.statusCode
      : 500;

  if (statusCode >= 500) {
    console.error("Unhandled server error:", err);
  }

  res.status(statusCode).json({
    error: err.name || "ServerError",
    message:
      statusCode >= 500 && env.NODE_ENV === "production"
        ? "An unexpected server error occurred"
        : err.message || "An unexpected server error occurred",
  });
}
