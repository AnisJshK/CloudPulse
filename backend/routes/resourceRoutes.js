import { Router } from "express";
import {
  createResource,
  deleteResource,
  getResource,
  listResources,
  updateResource,
  updateResourceStatus,
} from "../controllers/resourceController.js";
import requireAuth from "../middleware/requireAuth.js";
import validate from "../middleware/validate.js";
import validateResourceId from "../middleware/validateResourceId.js";
import {
  createResourceSchema,
  resourceQuerySchema,
  updateResourceSchema,
  updateStatusSchema,
} from "../validators/resourceValidators.js";

const router = Router();
router.use(requireAuth);
router.route("/")
  .get(validate(resourceQuerySchema, "query"), listResources)
  .post(validate(createResourceSchema), createResource);
router.route("/:id")
  .all(validateResourceId)
  .get(getResource)
  .put(validate(updateResourceSchema), updateResource)
  .delete(deleteResource);
router.patch("/:id/status", validateResourceId, validate(updateStatusSchema), updateResourceStatus);

export default router;
