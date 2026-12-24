import { Router } from "express";
import { getCricketNews } from "../controllers/newsController.js";

const router = Router();

router.get("/", getCricketNews);

export default router;
