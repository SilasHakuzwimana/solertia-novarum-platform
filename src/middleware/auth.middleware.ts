import type { CookieOptions, NextFunction, Request, Response } from "express";
import { getSession } from "../services/admin.store";

const COOKIE = "sn_admin";
// Scripts cannot read it, and browsers never send it with requests that other sites start
const options = (req: Request): CookieOptions => ({
  httpOnly: true,
  sameSite: "strict",
  secure: req.secure || process.env.NODE_ENV === "production",
  path: "/api",
});
export const setSessionCookie = (req: Request, res: Response, token: string, expires: Date) =>
  res.cookie(COOKIE, token, { ...options(req), expires });
export const clearSessionCookie = (req: Request, res: Response) => res.clearCookie(COOKIE, options(req));

export const sessionToken = (req: Request) =>
  req.headers.cookie?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})(?:;|$)`))?.[1];

export const requireAdmin = async (req: Request, res: Response, next: NextFunction) => {
  const token = sessionToken(req);
  if (!token)
    return void res.status(401).json({ success: false, error: "Authentication required" });
  try {
    const session = await getSession(token);
    if (!session)
      return void res
        .status(401)
        .json({ success: false, error: "Your session has expired. Please sign in again." });
    res.locals.admin = session; // who did it, for records such as a confirmed payment
    next();
  } catch (err) {
    next(err);
  }
};

/** Second lock against forged requests: browsers label the ones that come from another site. */
export const sameSiteOnly = (req: Request, res: Response, next: NextFunction) => {
  const from = req.get("sec-fetch-site");
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && (from === "cross-site" || from === "same-site"))
    return void res.status(403).json({ success: false, error: "Request refused" });
  next();
};
