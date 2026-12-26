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
  DIRECT_URL: optionalNonEmpty,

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
  SIM_AI_COMMENTARY: z.preprocess(
    (v) => v === true || v === "true" || v === "1",
    z.boolean()
  ).default(false),

  REDIS_URL: optionalNonEmpty,

  DEMO_OVERS: z.coerce.number().int().min(1).max(50).default(5),
  SIM_INTERVAL_MS: z.coerce.number().int().min(100).max(3000).default(2500),
  SIMULATOR_ENABLED: z.preprocess(
    (v) => v !== false && v !== "false" && v !== "0",
    z.boolean()
  ).default(true),

  CRICKET_DATA_PROVIDER: z
    .enum(["cricketdata", "none"])
    .default("cricketdata"),
  CRICKET_API_KEY: optionalNonEmpty,
  CRICKET_API_BASE_URL: z
    .string()
    .trim()
    .min(1)
    .default("https://api.cricapi.com/v1"),
  CRICKET_CACHE_TTL_MS: z.coerce.number().int().min(15_000).max(3_600_000).default(300_000),
  CRICKET_POLL_INTERVAL_MS: z.coerce.number().int().min(0).max(3_600_000).default(0),
  CRICKET_UPCOMING_WINDOW_DAYS: z.coerce.number().int().min(0).max(30).default(0),

  NEWS_API_PROVIDER: z
    .enum(["gnews", "none"])
    .default("gnews"),
  NEWS_API_KEY: optionalNonEmpty,
  NEWS_API_BASE_URL: z
    .string()
    .trim()
    .min(1)
    .default("https://gnews.io/api/v4"),
  NEWS_CACHE_TTL_MS: z.coerce.number().int().min(60_000).max(86_400_000).default(1_800_000),

  VAPID_PUBLIC_KEY: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : typeof value === "string" ? value.trim() : value),
    z.string().optional()
  ),
  VAPID_PRIVATE_KEY: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : typeof value === "string" ? value.trim() : value),
    z.string().optional()
  ),
  VAPID_SUBJECT: z.preprocess(
    (value) => {
      if (typeof value !== "string" || value.trim() === "") return undefined;
      const trimmed = value.trim();
      if (/^(mailto:|https?:\/\/)/i.test(trimmed)) return trimmed;
      if (trimmed.includes("@")) return `mailto:${trimmed}`;
      return trimmed;
    },
    z.string().min(1).default("mailto:alerts@krikbuzz.live")
  ),
});

const DEV_DEFAULT_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
];

function normalizeOrigin(origin) {
  return String(origin || "").trim().replace(/\/+$/, "");
}

export function parseEnv(rawEnv = process.env) {
  const parsed = envSchema.safeParse(rawEnv);

  if (!parsed.success) {
    return { success: false, error: parsed.error };
  }

  const configuredOrigins = parsed.data.CORS_ORIGIN.split(",")
    .map(normalizeOrigin)
    .filter((o) => o && o !== "*");

  const allowedOrigins = [
    ...new Set(
      parsed.data.NODE_ENV === "development"
        ? [...configuredOrigins, ...DEV_DEFAULT_ORIGINS]
        : configuredOrigins
    ),
  ];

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
