import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { background } from "../services/background";
import OTPService from "../services/otp.service";
import EmailService from "../services/email.service";
import { TicketStore, findAdmin, setPassword } from "../services/admin.store";
import { MESSAGES } from "../site/checks";
import { emailOf, fail, passwordRule } from "./auth.controller";

const RESET_SECONDS = 600;
const tickets = new TicketStore("reset", RESET_SECONDS * 1000);
const EXPIRED = "This reset has expired. Please request a new one.";

export const PasswordController = {
  // Same answer whether or not the account exists.
  async requestReset(req: Request, res: Response) {
    const email = emailOf(req);
    if (!email) return fail(res, 400, MESSAGES.email);
    const user = await findAdmin(email);
    if (user) background(OTPService.send(email, user.username, "password_reset"));
    res.json({
      success: true,
      message: "If an account uses this email, a reset code is on its way.",
      resetToken: await tickets.issue(email),
      email,
      expiresIn: RESET_SECONDS,
    });
  },

  async resendOTP(req: Request, res: Response) {
    const email = emailOf(req);
    if (!(await tickets.check(req.body?.resetToken, email))) return fail(res, 401, EXPIRED);
    const user = await findAdmin(email);
    if (user) await OTPService.send(email, user.username, "password_reset");
    res.json({ success: true, message: "If an account uses this email, a new code is on its way." });
  },

  async resetPassword(req: Request, res: Response) {
    const email = emailOf(req);
    const { otp, resetToken, newPassword, confirmPassword } = req.body ?? {};
    const parsed = passwordRule.safeParse(newPassword);
    if (!parsed.success) return fail(res, 400, parsed.error.issues[0].message);
    if (newPassword !== confirmPassword) return fail(res, 400, "Passwords do not match");
    if (!(await tickets.check(resetToken, email))) return fail(res, 401, EXPIRED);

    const check = await OTPService.verify(email, otp, "password_reset");
    const user = check.valid ? await findAdmin(email) : null;
    if (!user) return fail(res, 401, "That code is wrong or has expired.");

    await setPassword(user, await bcrypt.hash(newPassword, 12));
    await tickets.revoke(resetToken);
    background(EmailService.sendPasswordResetConfirmation(email, user.username));
    res.json({ success: true, message: "Password changed. You can now sign in." });
  },

  async validateResetToken(req: Request, res: Response) {
    const ticket = await tickets.check(req.query.token);
    if (!ticket) return fail(res, 401, EXPIRED, { valid: false });
    res.json({
      success: true,
      valid: true,
      email: ticket.email,
      expiresIn: Math.floor((ticket.expiresAt - Date.now()) / 1000),
    });
  },
};

export default PasswordController;
