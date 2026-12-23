import { AppError } from "../utils/appError.js";

export function formatZodError(zodError) {
  const issue = zodError.issues[0];
  const field = issue?.path?.join(".") || "body";
  const reason = issue?.message || "Invalid value";
  return new AppError(400, "VALIDATION_ERROR", `Invalid field '${field}': ${reason}`);
}

export function validateBody(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return next(formatZodError(parsed.error));
    }
    req.body = parsed.data;
    return next();
  };
}
