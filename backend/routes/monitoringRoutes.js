import { Router } from "express";
import { runMonitoring } from "../controllers/monitoringController.js";
import requireAuth from "../middleware/requireAuth.js";

const router = Router();

router.post("/run", requireAuth, runMonitoring);

export default router;
