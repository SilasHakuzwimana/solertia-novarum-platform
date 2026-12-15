import { Router } from "express";
import { StatsController } from "../controllers/stats.controller";
import { requireAdmin } from "../middleware/auth.middleware";

const router = Router();

// Business figures and personal data: admins only
router.use(requireAdmin);

router.get("/", StatsController.getStats);
router.get("/top-services", StatsController.getTopServices);
router.get("/track-distribution", StatsController.getTrackDistribution);
router.get("/education-distribution", StatsController.getEducationDistribution);
router.get("/date-range", StatsController.getStatsByDateRange);

router.get("/admin", StatsController.adminGetStats);

export default router;
