import crypto from "crypto";
import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import OTPService from "../services/otp.service";
import {
  TicketStore,
  adminExists,
  createAdmin,
  createSession,
  deleteSession,
  findAdmin,
  getSession,
  markVerified,
} from "../services/admin.store";
import { clearSessionCookie, sessionToken, setSessionCookie } from "../middleware/auth.middleware";
import { describeErrors, email as emailRule } from "../services/validation";
import { MESSAGES } from "../site/checks";

const LOGIN_SECONDS = 600;
const loginTickets = new TicketStore("login", LOGIN_SECONDS * 1000);
// Compared against when the account does not exist, so timing does not reveal it.
const DUMMY_HASH = bcrypt.hashSync("no-such-account", 12);

/** The address in the request, or nothing when it is not a valid one. */
export const emailOf = (req: Request) => emailRule.safeParse(req.body?.email).data ?? "";
export const fail = (res: Response, status: number, error: string, extra = {}) =>
  void res.status(status).json({ success: false, error, ...extra });

export const passwordRule = z
  .string({ error: "Password is required" })
  .min(8, "Password must be at least 8 characters long")
  .max(72, "Password must be at most 72 characters long")
  .regex(/[a-z]/, "Password must contain a lowercase letter")
  .regex(/[A-Z]/, "Password must contain an uppercase letter")
  .regex(/[0-9]/, "Password must contain a number");

const registerSchema = z
  .object({
    username: z.string({ error: "Name is required" }).trim().min(2, "Name is required").max(100),
    email: emailRule,
    password: passwordRule,
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

function inviteAccepted(code: unknown) {
  const expected = process.env.ADMIN_INVITE_CODE;
  if (!expected || typeof code !== "string") return false;
  const digest = (v: string) => crypto.createHash("sha256").update(v).digest();
  return crypto.timingSafeEqual(digest(code), digest(expected));
}

export const AuthController = {
  /** Creates an admin, so it needs the invite code set on the server. */
  async register(req: Request, res: Response) {
    if (!inviteAccepted(req.body?.inviteCode))
      return fail(res, 403, "A valid invite code is required to create an admin account.");
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success)
      return void res.status(400).json({ success: false, ...describeErrors(parsed.error) });
    const { username, email, password } = parsed.data;
    if (await adminExists(email, username))
      return fail(res, 409, "An account with this email or name already exists");

    const user = await createAdmin(username, email, await bcrypt.hash(password, 12));
    const otpSent = await OTPService.send(email, username, "verification");
    res.status(201).json({
      success: true,
      message: "Account created. Enter the code we sent to your email.",
      data: { id: user.id, username, email, requiresVerification: true },
      otpSent,
    });
  },

  async verifyEmail(req: Request, res: Response) {
    const email = emailOf(req);
    if (!email) return fail(res, 400, MESSAGES.email);
    const user = await findAdmin(email);
    const check = await OTPService.verify(email, req.body?.otp, "verification");
    if (!user || !check.valid) return fail(res, 401, "That code is wrong or has expired.");
    await markVerified(user);
    res.json({ success: true, message: "Email verified. You can now sign in." });
  },

  async resendVerificationOTP(req: Request, res: Response) {
    const email = emailOf(req);
    if (!email) return fail(res, 400, MESSAGES.email);
    const user = await findAdmin(email);
    if (user && !user.is_verified)
      await OTPService.send(user.email, user.username, "verification");
    res.json({
      success: true,
      message: "If this account is waiting for verification, a new code is on its way.",
    });
  },

  /** Step 1: password. Step 2 needs the ticket returned here. */
  async login(req: Request, res: Response) {
    const email = emailOf(req);
    const password = req.body?.password;
    if (!email) return fail(res, 400, MESSAGES.email);
    if (typeof password !== "string" || !password) return fail(res, 400, "Enter your password.");

    const user = await findAdmin(email);
    const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
    if (!user || !ok) return fail(res, 401, "Wrong email or password");
    if (!user.is_verified)
      return fail(res, 403, "Please verify your email first.", {
        requiresVerification: true,
        email,
      });
    if (!(await OTPService.send(email, user.username, "login")))
      return fail(res, 502, "We could not send your sign-in code. Please try again.");

    res.json({
      success: true,
      message: "Code sent to your email",
      requiresOTP: true,
      loginToken: await loginTickets.issue(email),
      email,
      expiresIn: LOGIN_SECONDS,
    });
  },

  async verifyOTP(req: Request, res: Response) {
    const email = emailOf(req);
    const { otp, loginToken } = req.body ?? {};
    if (!(await loginTickets.check(loginToken, email)))
      return fail(res, 401, "This sign-in has expired. Please enter your password again.");
    const check = await OTPService.verify(email, otp, "login");
    if (!check.valid) return fail(res, 401, check.message);
    const user = await findAdmin(email);
    if (!user) return fail(res, 401, "Account not found");

    await loginTickets.revoke(loginToken);
    const { token, expires } = await createSession(user, req.ip, req.get("user-agent"));
    setSessionCookie(req, res, token, expires);
    res.json({
      success: true,
      user: { id: user.id, username: user.username, email: user.email, role: "admin" },
      message: "Signed in",
      expires: expires.toISOString(),
    });
  },

  async resendOTP(req: Request, res: Response) {
    const email = emailOf(req);
    const ticket = await loginTickets.check(req.body?.loginToken, email);
    const user = ticket && (await findAdmin(email));
    if (!user) return fail(res, 401, "This sign-in has expired. Please enter your password again.");
    if (!(await OTPService.send(email, user.username, "login")))
      return fail(res, 502, "We could not send your sign-in code. Please try again.");
    await loginTickets.revoke(req.body.loginToken);
    res.json({
      success: true,
      message: "New code sent to your email",
      loginToken: await loginTickets.issue(email),
      expiresIn: LOGIN_SECONDS,
    });
  },

  async logout(req: Request, res: Response) {
    const token = sessionToken(req);
    if (token) await deleteSession(token);
    clearSessionCookie(req, res);
    res.json({ success: true, message: "Signed out" });
  },

  async checkSession(req: Request, res: Response) {
    const token = sessionToken(req);
    const session = token ? await getSession(token) : null;
    if (!session) return fail(res, 401, "No active session");
    res.json({
      success: true,
      user: {
        id: session.userId,
        username: session.username,
        email: session.email,
        role: "admin",
      },
      expires: session.expires,
    });
  },
};

export default AuthController;
