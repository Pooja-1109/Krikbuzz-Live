import { env } from "../config/env.js";

function inferErrorCode(err, statusCode) {
  if (typeof err.code === "string" && err.code.length > 0) {
    return err.code;
  }
  if (statusCode === 400) return "VALIDATION_ERROR";
  if (statusCode === 401) return "UNAUTHORIZED";
  if (statusCode === 403) return "FORBIDDEN";
  if (statusCode === 404) return "NOT_FOUND";
  if (statusCode === 409) return "CONFLICT";
  if (statusCode === 422) return "UNPROCESSABLE_ENTITY";
  if (statusCode === 429) return "RATE_LIMITED";
  return "INTERNAL_ERROR";
}

const PRISMA_TRANSIENT_CODES = new Set([
  "P1001", // Cannot reach database server
  "P1002", // Database server timed out
  "P1008", // Operations timed out
  "P2024", // Connection pool timeout
  "P2028", // Transaction API error
]);

export function errorHandler(err, _req, res, _next) {
  // Handle malformed JSON payloads sent with Content-Type: application/json
  const isJsonParseError = err instanceof SyntaxError && err.status === 400;
  const isPrismaTransient =
    PRISMA_TRANSIENT_CODES.has(err?.code) ||
    /Unable to start a transaction|Can't reach database server/i.test(
      String(err?.message || "")
    );

  const statusCode = isJsonParseError
    ? 400
    : isPrismaTransient
      ? 503
      : Number.isInteger(err.statusCode) && err.statusCode >= 400
        ? err.statusCode
        : 500;

  if (statusCode >= 500) {
    console.error("Unhandled server error:", err?.code || err?.name, err?.message);
  }

  const code = isJsonParseError
    ? "VALIDATION_ERROR"
    : isPrismaTransient
      ? "DATABASE_UNAVAILABLE"
      : inferErrorCode(err, statusCode);

  const message = isJsonParseError
    ? "Invalid JSON request body"
    : isPrismaTransient
      ? "Database is temporarily busy. Please try again shortly."
      : statusCode >= 500
        ? env.NODE_ENV === "production"
          ? "An unexpected server error occurred"
          : String(err.message || "An unexpected server error occurred")
              .replace(/postgres(?:ql)?:\/\/\S+/gi, "[REDACTED_DB_URL]")
        : err.message || "An unexpected server error occurred";

  if (Number.isInteger(err.retryAfterSeconds) && err.retryAfterSeconds > 0) {
    res.set("Retry-After", String(err.retryAfterSeconds));
  }

  res.status(statusCode).json({
    error: {
      code,
      message,
    },
  });
}
