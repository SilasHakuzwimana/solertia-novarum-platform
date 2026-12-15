import { Router } from "express";
import { leads } from "../controllers/submission.controller";
import { requireAdmin } from "../middleware/auth.middleware";
import { submissionLimiter } from "../middleware/rate-limit";

const router = Router();

router.post("/", submissionLimiter, leads.create);

router.get("/admin/all", requireAdmin, leads.list);
router.put("/admin/:id", requireAdmin, leads.update);
router.delete("/admin/:id", requireAdmin, leads.remove);

export default router;
