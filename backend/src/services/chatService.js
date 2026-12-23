import { z } from "zod";
import { MODERATION_TIMEOUT_MS, moderateMessage } from "../domain/moderation.js";
import { CHAT_RATE_LIMIT, createRateLimiter } from "../domain/rateLimiter.js";
import { formatZodError } from "../middleware/validate.js";
import { AppError } from "../utils/appError.js";

export const chatMessageSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Message text is required")
    .max(280, "Message text must be 280 characters or fewer"),
});

export function createChatService({
  repos,
  llm = null,
  bus = null,
  rateLimiter = createRateLimiter(CHAT_RATE_LIMIT),
  moderationTimeoutMs = MODERATION_TIMEOUT_MS,
}) {
  // Tracks each user's recent message texts inside the rate-limit window for spam repeat detection
  const recentTextsByUser = new Map();

  function getRecentTexts(userId, now) {
    const entries = recentTextsByUser.get(userId) || [];
    const cutoff = now - CHAT_RATE_LIMIT.windowMs;
    const fresh = entries.filter((e) => e.at > cutoff);
    if (fresh.length === 0) {
      recentTextsByUser.delete(userId);
    } else {
      recentTextsByUser.set(userId, fresh);
    }
    return fresh.map((e) => e.text);
  }

  function rememberText(userId, text, now) {
    const entries = recentTextsByUser.get(userId) || [];
    const cutoff = now - CHAT_RATE_LIMIT.windowMs;
    const fresh = entries.filter((e) => e.at > cutoff);
    fresh.push({ text, at: now });
    recentTextsByUser.set(userId, fresh.slice(-CHAT_RATE_LIMIT.limit));
  }

  async function ensureMatchExists(matchId) {
    const match = await repos.matches.findById(matchId);
    if (!match) {
      throw new AppError(404, "MATCH_NOT_FOUND", `Match '${matchId}' was not found`);
    }
    return match;
  }

  function formatPublicMessage(record, userName) {
    return {
      id: record.id,
      matchId: record.matchId,
      userId: record.userId,
      userName: userName || "Fan",
      text: record.text,
      createdAt:
        record.createdAt instanceof Date
          ? record.createdAt.toISOString()
          : record.createdAt,
    };
  }

  async function postMessage({ user, matchId, payload, now = Date.now() }) {
    await ensureMatchExists(matchId);

    const parsed = chatMessageSchema.safeParse(payload ?? {});
    if (!parsed.success) {
      throw formatZodError(parsed.error);
    }

    const { text } = parsed.data;

    // Rate limit BEFORE moderation and storage (counts moderation-blocked attempts per Req 15.6)
    const limitResult = rateLimiter.hit(user.id, now);
    if (!limitResult.allowed) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil(limitResult.retryAfterMs / 1000)
      );
      const err = new AppError(
        429,
        "RATE_LIMITED",
        `Rate limit exceeded. Try again in ${retryAfterSeconds}s.`
      );
      err.retryAfterSeconds = retryAfterSeconds;
      throw err;
    }

    const recentTexts = getRecentTexts(user.id, now);
    rememberText(user.id, text, now);

    const verdict = await moderateMessage({
      text,
      llm,
      recentTexts,
      timeoutMs: moderationTimeoutMs,
    });

    if (!verdict.allowed) {
      throw new AppError(
        422,
        "MESSAGE_BLOCKED",
        `Message blocked by moderation (${verdict.category})`
      );
    }

    // Store BEFORE broadcasting
    const saved = await repos.chat.create({
      matchId,
      userId: user.id,
      text,
    });

    const publicMessage = formatPublicMessage(saved, user.name);

    if (bus && typeof bus.publish === "function") {
      bus.publish(matchId, {
        type: "chat",
        id: publicMessage.id,
        matchId: publicMessage.matchId,
        userId: publicMessage.userId,
        userName: publicMessage.userName,
        text: publicMessage.text,
        createdAt: publicMessage.createdAt,
      });
    }

    return publicMessage;
  }

  async function getHistory(matchId, limit = 50) {
    await ensureMatchExists(matchId);

    const records = await repos.chat.listRecent(matchId, limit);
    const userIds = [...new Set(records.map((r) => r.userId))];
    const users =
      userIds.length > 0 && typeof repos.users.findByIds === "function"
        ? await repos.users.findByIds(userIds)
        : await Promise.all(userIds.map((id) => repos.users.findById(id)));

    const nameMap = new Map();
    for (const u of users) {
      if (u) nameMap.set(u.id, u.name);
    }

    return records.map((r) => formatPublicMessage(r, nameMap.get(r.userId)));
  }

  return {
    postMessage,
    getHistory,
  };
}
