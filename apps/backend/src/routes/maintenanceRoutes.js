import { Router } from "express";
import {
  getMaintenancesController,
  createMaintenanceController,
  updateMaintenanceController,
  getMaintenanceDashboardController,
} from "../controllers/maintenanceController.js";
import { createMaintenanceReviewController } from "../controllers/reviewController.js";
import { authorizeRoles } from "../middleware/authorizeRoles.js";

const router = Router();

router.get("/", getMaintenancesController);
router.post("/", authorizeRoles("USER", "MANAGER", "ADMIN"), createMaintenanceController);
router.post(
  "/:id/reviews",
  authorizeRoles("USER", "MANAGER", "ADMIN"),
  createMaintenanceReviewController,
);
router.patch("/:id", authorizeRoles("USER", "MANAGER", "ADMIN"), updateMaintenanceController);
router.get("/dashboard", getMaintenanceDashboardController);


export default router;