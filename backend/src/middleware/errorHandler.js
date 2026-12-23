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

export function errorHandler(err, _req, res, _next) {
  // Handle malformed JSON payloads sent with Content-Type: application/json
  const isJsonParseError = err instanceof SyntaxError && err.status === 400;
  const statusCode = isJsonParseError
    ? 400
    : Number.isInteger(err.statusCode) && err.statusCode >= 400
      ? err.statusCode
      : 500;

  if (statusCode >= 500) {
    console.error("Unhandled server error:", err);
  }

  const code = isJsonParseError
    ? "VALIDATION_ERROR"
    : inferErrorCode(err, statusCode);

  const message =
    statusCode >= 500 && env.NODE_ENV === "production"
      ? "An unexpected server error occurred"
      : isJsonParseError
        ? "Invalid JSON request body"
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
