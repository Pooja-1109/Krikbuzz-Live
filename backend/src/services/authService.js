import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { formatZodError } from "../middleware/validate.js";
import { AppError, isUniqueConstraintError } from "../utils/appError.js";

const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password";

export const signupSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80, "Name is too long"),
  email: z.string().trim().toLowerCase().email("Valid email is required"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Valid email is required"),
  password: z.string().min(1, "Password is required"),
});

export function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

export function createAuthService({
  userRepo,
  jwtSecret,
  jwtTtl = "12h",
  adminEmails = [],
  bcryptRounds = 10,
}) {
  const adminAllowlist = new Set(
    adminEmails.map((email) => email.trim().toLowerCase()).filter(Boolean)
  );

  function assertConfigured() {
    if (!userRepo) {
      throw new AppError(500, "INTERNAL_ERROR", "User repository is not configured");
    }
    if (!jwtSecret) {
      throw new AppError(500, "INTERNAL_ERROR", "JWT_SECRET is not configured");
    }
  }

  function signToken(user) {
    return jwt.sign({ sub: user.id, role: user.role }, jwtSecret, {
      algorithm: "HS256",
      expiresIn: jwtTtl,
    });
  }

  return {
    async signup(rawInput) {
      assertConfigured();
      const parsed = signupSchema.safeParse(rawInput ?? {});
      if (!parsed.success) {
        throw formatZodError(parsed.error);
      }

      const { name, email, password } = parsed.data;
      const existing = await userRepo.findByEmail(email);
      if (existing) {
        throw new AppError(409, "EMAIL_EXISTS", "An account with this email already exists");
      }

      const passwordHash = await bcrypt.hash(password, bcryptRounds);
      const role = adminAllowlist.has(email) ? "admin" : "fan";

      let user;
      try {
        user = await userRepo.create({ email, name, passwordHash, role });
      } catch (err) {
        if (isUniqueConstraintError(err)) {
          throw new AppError(409, "EMAIL_EXISTS", "An account with this email already exists");
        }
        throw err;
      }

      return {
        token: signToken(user),
        user: sanitizeUser(user),
      };
    },

    async login(rawInput) {
      assertConfigured();
      const parsed = loginSchema.safeParse(rawInput ?? {});
      if (!parsed.success) {
        throw formatZodError(parsed.error);
      }

      const { email, password } = parsed.data;
      const user = await userRepo.findByEmail(email);
      if (!user) {
        throw new AppError(401, "UNAUTHORIZED", INVALID_CREDENTIALS_MESSAGE);
      }

      const matches = await bcrypt.compare(password, user.passwordHash);
      if (!matches) {
        throw new AppError(401, "UNAUTHORIZED", INVALID_CREDENTIALS_MESSAGE);
      }

      return {
        token: signToken(user),
        user: sanitizeUser(user),
      };
    },

    verifyToken(token) {
      assertConfigured();
      try {
        return jwt.verify(token, jwtSecret, { algorithms: ["HS256"] });
      } catch {
        throw new AppError(401, "UNAUTHORIZED", "Invalid or expired token");
      }
    },

    getMe(user) {
      return sanitizeUser(user);
    },
  };
}
