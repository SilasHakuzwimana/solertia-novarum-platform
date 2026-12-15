import { Router } from "express";
import { listReplies, sendReply } from "../controllers/inbox.controller";
import { requireAdmin } from "../middleware/auth.middleware";

const router = Router();

router.use(requireAdmin);
router.get("/replies", listReplies);
router.post("/replies", sendReply);

export default router;
