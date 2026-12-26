import { Router } from "express";
import {
  getPushPublicKey,
  postPushSubscribe,
  postPushUnsubscribe,
} from "../controllers/pushController.js";

const router = Router();

router.get("/public-key", getPushPublicKey);
router.post("/subscribe", postPushSubscribe);
router.post("/unsubscribe", postPushUnsubscribe);

export default router;
