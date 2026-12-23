import { sanitizeUser } from "../services/authService.js";
import { AppError } from "../utils/appError.js";

function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || typeof header !== "string") return null;
  const parts = header.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1].trim()) {
    return null;
  }
  return parts[1].trim();
}

export async function requireAuth(req, _res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication token is required");
    }

    const authService = req.app.locals.authService;
    const repos = req.app.locals.repos;
    if (!authService || !repos?.users) {
      throw new AppError(500, "INTERNAL_ERROR", "Auth service is not configured");
    }

    const payload = authService.verifyToken(token);
    if (!payload?.sub || typeof payload.sub !== "string") {
      throw new AppError(401, "UNAUTHORIZED", "Invalid authentication token");
    }

    // Load user from Store so deleted users or updated roles take effect immediately
    const user = await repos.users.findById(payload.sub);
    if (!user) {
      throw new AppError(401, "UNAUTHORIZED", "Account no longer exists");
    }

    req.user = sanitizeUser(user);
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, "UNAUTHORIZED", "Authentication required"));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(403, "FORBIDDEN", "You do not have permission for this action")
      );
    }
    return next();
  };
}
