import { Router } from "express";
import {
  getMatch,
  getMatchBalls,
  listMatches,
  simulateMatch,
} from "../controllers/matchController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

router.get("/", listMatches);
router.get("/:id", getMatch);
router.get("/:id/balls", getMatchBalls);
router.post("/:id/simulate", requireAuth, requireRole("admin"), simulateMatch);

export default router;
