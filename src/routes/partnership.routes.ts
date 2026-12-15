import { Router } from "express";
import { partnerships } from "../controllers/submission.controller";
import { requireAdmin } from "../middleware/auth.middleware";
import { submissionLimiter } from "../middleware/rate-limit";

const router = Router();

router.post("/", submissionLimiter, partnerships.create);

router.get("/admin/all", requireAdmin, partnerships.list);
router.put("/admin/:id", requireAdmin, partnerships.update);
router.delete("/admin/:id", requireAdmin, partnerships.remove);

export default router;
