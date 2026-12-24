import { Router } from "express";
import authRoutes from "./authRoutes.js";
import cricketRoutes from "./cricketRoutes.js";
import healthRoutes from "./healthRoutes.js";
import matchRoutes from "./matchRoutes.js";

const router = Router();

router.use(healthRoutes);
router.use("/auth", authRoutes);
router.use("/cricket", cricketRoutes);
router.use("/matches", matchRoutes);

export default router;
