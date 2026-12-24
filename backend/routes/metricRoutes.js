import { Router } from "express";
import { getMetricHistory, syncCpuMetrics } from "../controllers/metricController.js";
import requireAuth from "../middleware/requireAuth.js";
import validate from "../middleware/validate.js";
import { metricQuerySchema } from "../validators/metricValidators.js";
import requireAwsOwner from "../middleware/requireAwsOwner.js";

const router = Router();

router.use(requireAuth, requireAwsOwner);
router.get("/", validate(metricQuerySchema, "query"), getMetricHistory);
router.post("/sync", syncCpuMetrics);

export default router;
