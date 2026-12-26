import { Router } from "express";
import {
  getRealCricketAnalysis,
  getRealCricketInsights,
  getRealCricketMatch,
  getRealCricketPrediction,
  getRealCricketScorecard,
  getRealCricketSquad,
  listRealCricketMatches,
  postRealCricketAsk,
} from "../controllers/cricketController.js";

const router = Router();

router.get("/insights", getRealCricketInsights);
router.get("/matches", listRealCricketMatches);
router.get("/matches/:id", getRealCricketMatch);
router.get("/matches/:id/scorecard", getRealCricketScorecard);
router.get("/matches/:id/squad", getRealCricketSquad);
router.get("/matches/:id/prediction", getRealCricketPrediction);
router.get("/matches/:id/analysis", getRealCricketAnalysis);
router.post("/matches/:id/ask", postRealCricketAsk);

export default router;
