import { Router } from "express";
import authRoutes from "./authRoutes.js";
import healthRoutes from "./healthRoutes.js";
import matchRoutes from "./matchRoutes.js";

const router = Router();

router.use(healthRoutes);
router.use("/auth", authRoutes);
router.use("/matches", matchRoutes);

export default router;
