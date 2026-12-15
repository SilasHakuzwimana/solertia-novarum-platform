import { Router } from "express";
import { applications } from "../controllers/submission.controller";
import { requireAdmin } from "../middleware/auth.middleware";
import { submissionLimiter } from "../middleware/rate-limit";

const router = Router();

router.post("/", submissionLimiter, applications.create);

router.get("/admin/all", requireAdmin, applications.list);
router.put("/admin/:id", requireAdmin, applications.update);
router.delete("/admin/:id", requireAdmin, applications.remove);

export default router;
