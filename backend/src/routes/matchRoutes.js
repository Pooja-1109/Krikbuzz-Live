import { Router } from "express";
import { postMatchAsk } from "../controllers/askController.js";
import { getMatchChat, postMatchChat } from "../controllers/chatController.js";
import {
  getMatch,
  getMatchBalls,
  getMatchSummaries,
  listMatches,
  simulateMatch,
} from "../controllers/matchController.js";
import {
  getMatchLeaderboard,
  getMyPredictions,
  getOpenPrediction,
  postPrediction,
} from "../controllers/predictionController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

router.get("/", listMatches);
router.get("/:id", getMatch);
router.get("/:id/balls", getMatchBalls);
router.get("/:id/summaries", getMatchSummaries);
router.post("/:id/simulate", requireAuth, requireRole("admin"), simulateMatch);

router.get("/:id/predictions/open", getOpenPrediction);
router.get("/:id/predictions/me", requireAuth, getMyPredictions);
router.post("/:id/predictions", requireAuth, postPrediction);
router.get("/:id/leaderboard", getMatchLeaderboard);

router.get("/:id/chat", getMatchChat);
router.post("/:id/chat", requireAuth, postMatchChat);

router.post("/:id/ask", postMatchAsk);

export default router;
