import express from "express";

import { reportReview } from "../controllers/reportController.js";
import { authorizeRoles } from "../middleware/authorizeRoles.js";

const router = express.Router();

router.post(
  "/:id/reports",
  authorizeRoles("USER", "MANAGER", "ADMIN"),
  reportReview,
);

export default router;
