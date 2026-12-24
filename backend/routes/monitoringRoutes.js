import { Router } from "express";
import { runMonitoring } from "../controllers/monitoringController.js";
import requireAuth from "../middleware/requireAuth.js";
import requireAwsOwner from "../middleware/requireAwsOwner.js";

const router = Router();

router.post("/run", requireAuth, requireAwsOwner, runMonitoring);

export default router;
