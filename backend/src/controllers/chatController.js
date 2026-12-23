import { AppError } from "../utils/appError.js";

function getService(req) {
  const service = req.app.locals.chatService;
  if (!service) {
    throw new AppError(500, "INTERNAL_ERROR", "Chat service is not configured");
  }
  return service;
}

export async function getMatchChat(req, res, next) {
  try {
    const messages = await getService(req).getHistory(req.params.id, 50);
    res.status(200).json({ messages });
  } catch (err) {
    next(err);
  }
}

export async function postMatchChat(req, res, next) {
  try {
    const message = await getService(req).postMessage({
      user: req.user,
      matchId: req.params.id,
      payload: req.body,
    });
    res.status(201).json({ message });
  } catch (err) {
    next(err);
  }
}
