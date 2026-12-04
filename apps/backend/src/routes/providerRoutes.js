import { Router } from "express";

import {
  listProviders,
  providerReviews,
} from "../controllers/providerController.js";

const router = Router();

router.get("/", listProviders);
router.get("/:partyId/reviews", providerReviews);

export default router;
