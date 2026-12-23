import { Router } from "express";
import { getInstances, syncInstances } from "../controllers/awsController.js";
import requireAuth from "../middleware/requireAuth.js";

const router = Router();

router.use(requireAuth);
router.get("/instances", getInstances);
router.post("/sync", syncInstances);

export default router;
