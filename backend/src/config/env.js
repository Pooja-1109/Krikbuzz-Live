import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, "../../../.env");

// Load backend/.env first if present, then root .env as fallback
dotenv.config();
dotenv.config({ path: rootEnvPath });

const optionalNonEmpty = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().optional()
);

const optionalJwtSecret = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().min(16, "JWT_SECRET must be at least 16 characters").optional()
);

export const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),

  DATABASE_URL: optionalNonEmpty,

  JWT_SECRET: optionalJwtSecret,
  JWT_TTL: z.string().trim().min(1).default("12h"),
  ADMIN_EMAILS: z.string().default(""),
  ADMIN_EMAIL: optionalNonEmpty,
  ADMIN_PASSWORD: optionalNonEmpty,

  LLM_PROVIDER: z
    .enum(["gemini", "groq", "openrouter", "none"])
    .default("none"),
  LLM_API_KEY: optionalNonEmpty,
  LLM_MODEL: optionalNonEmpty,

  REDIS_URL: optionalNonEmpty,

  DEMO_OVERS: z.coerce.number().int().min(1).max(50).default(5),
  SIM_INTERVAL_MS: z.coerce.number().int().min(100).max(3000).default(2500),
});

export function parseEnv(rawEnv = process.env) {
  const parsed = envSchema.safeParse(rawEnv);

  if (!parsed.success) {
    return { success: false, error: parsed.error };
  }

  const allowedOrigins = parsed.data.CORS_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  const adminEmails = parsed.data.ADMIN_EMAILS.split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

  return {
    success: true,
    data: {
      ...parsed.data,
      allowedOrigins,
      adminEmails,
    },
  };
}

const result = parseEnv(process.env);

if (!result.success) {
  console.error("Invalid environment configuration:", result.error.format());
  process.exit(1);
}

export const env = result.data;
