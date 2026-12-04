import { Router } from "express";
import {
  getMaintenancesController,
  createMaintenanceController,
  updateMaintenanceController,
  getMaintenanceDashboardController,
} from "../controllers/maintenanceController.js";
import { authorizeRoles } from "../middleware/authorizeRoles.js";

const router = Router();

router.get("/", getMaintenancesController);
router.post("/", authorizeRoles("USER", "MANAGER", "ADMIN"), createMaintenanceController);
router.patch("/:id", authorizeRoles("USER", "MANAGER", "ADMIN"), updateMaintenanceController);
router.get("/dashboard", getMaintenanceDashboardController);


export default router;