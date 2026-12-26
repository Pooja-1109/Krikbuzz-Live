import { z } from "zod";
import { AppError } from "../utils/appError.js";

function isSafePushEndpoint(urlStr) {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol === "https:") return true;
    if (
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

const subscribeSchema = z.object({
  matchId: z.string().trim().min(1).max(120).default("all"),
  endpoint: z
    .string()
    .trim()
    .min(1)
    .max(2048)
    .refine(isSafePushEndpoint, "Push endpoint must be a valid HTTPS URL"),
  keys: z.object({
    p256dh: z.string().trim().min(1).max(512),
    auth: z.string().trim().min(1).max(256),
  }),
});

const unsubscribeSchema = z.object({
  endpoint: z.string().trim().min(1).max(2048),
});

export function getPushPublicKey(req, res) {
  const pushService = req.app.locals.pushService;
  if (!pushService) {
    return res.json({ configured: false, publicKey: null });
  }
  return res.json(pushService.getPublicKey());
}

export async function postPushSubscribe(req, res, next) {
  try {
    const pushService = req.app.locals.pushService;
    if (!pushService || !pushService.isConfigured()) {
      throw new AppError(
        503,
        "PUSH_NOT_CONFIGURED",
        "Push notifications are not configured on this server yet."
      );
    }

    const parsed = subscribeSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message || "Invalid push subscription payload."
      );
    }

    const saved = await pushService.subscribe(parsed.data);
    return res.status(201).json({
      subscribed: true,
      matchId: saved.matchId,
    });
  } catch (err) {
    return next(err);
  }
}

export async function postPushUnsubscribe(req, res, next) {
  try {
    const pushService = req.app.locals.pushService;
    if (!pushService) {
      return res.json({ unsubscribed: true });
    }

    const parsed = unsubscribeSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message || "Valid push endpoint is required."
      );
    }

    const removed = await pushService.unsubscribe(parsed.data.endpoint);
    return res.json({ unsubscribed: true, removed });
  } catch (err) {
    return next(err);
  }
}
