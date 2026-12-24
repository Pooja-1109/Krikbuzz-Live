import { Router } from "express";
import {
  getRealCricketMatch,
  listRealCricketMatches,
} from "../controllers/cricketController.js";

const router = Router();

router.get("/matches", listRealCricketMatches);
router.get("/matches/:id", getRealCricketMatch);

export default router;
