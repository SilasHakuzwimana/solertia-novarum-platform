import { Router } from "express";
import AuthController from "../controllers/auth.controller";
import PasswordController from "../controllers/password.controller";
import { authLimiter } from "../middleware/rate-limit";

const router = Router();

// ============================================
// PUBLIC AUTH ROUTES
// ============================================

// Auth routes
router.post("/register", authLimiter, AuthController.register);
router.post("/verify-email", authLimiter, AuthController.verifyEmail);
router.post("/resend-verification", authLimiter, AuthController.resendVerificationOTP);
router.post("/login", authLimiter, AuthController.login);
router.post("/verify-otp", authLimiter, AuthController.verifyOTP);
router.post("/resend-otp", authLimiter, AuthController.resendOTP);
router.post("/logout", AuthController.logout);
router.get("/check", AuthController.checkSession);

// ============================================
// PASSWORD RESET ROUTES
// ============================================

router.post("/forgot-password", authLimiter, PasswordController.requestReset);
router.post("/reset-password", authLimiter, PasswordController.resetPassword);
router.get("/validate-token", PasswordController.validateResetToken);
router.post("/resend-reset-otp", authLimiter, PasswordController.resendOTP);

export default router;
