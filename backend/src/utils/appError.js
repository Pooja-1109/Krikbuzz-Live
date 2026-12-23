export class AppError extends Error {
  constructor(statusCode, code, message) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function isUniqueConstraintError(err) {
  return err?.code === "P2002" || err?.code === "UNIQUE_VIOLATION";
}
