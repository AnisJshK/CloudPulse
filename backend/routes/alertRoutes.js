import { Router } from "express";
import {
  acknowledgeAlert,
  listAlerts,
  resolveAlert,
} from "../controllers/alertController.js";
import requireAuth from "../middleware/requireAuth.js";
import validateResourceId from "../middleware/validateResourceId.js";
import requireAwsOwner from "../middleware/requireAwsOwner.js";

const router = Router();

router.use(requireAuth, requireAwsOwner);
router.get("/", listAlerts);
router.patch("/:id/acknowledge", validateResourceId, acknowledgeAlert);
router.patch("/:id/resolve", validateResourceId, resolveAlert);

export default router;
