import crypto from "crypto";
import { getDbPool, isDatabaseConnected } from "./database.service";
import EmailService from "./email.service";

export type OTPType = "verification" | "login" | "password_reset";

const TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const INVALID = { valid: false, message: "That code is wrong or has expired." };

const codes = new Map<string, { otp: string; expires: number; attempts: number }>();
const key = (email: string, type: OTPType) => `${type}:${email}`;

const senders: Record<OTPType, (email: string, otp: string, name: string) => Promise<boolean>> = {
  verification: (e, o, n) => EmailService.sendVerificationOTP(e, o, n),
  login: (e, o, n) => EmailService.sendLoginOTP(e, o, n),
  password_reset: (e, o, n) => EmailService.sendPasswordResetOTP(e, o, n),
};

export const OTPService = {
  /** Creates a code for one purpose, replacing any earlier one, and emails it. */
  async send(email: string, username: string, type: OTPType): Promise<boolean> {
    const otp = crypto.randomInt(100_000, 1_000_000).toString();
    if (isDatabaseConnected()) {
      const db = getDbPool();
      await db.query(
        "DELETE FROM admin_otp WHERE (email = $1 AND type = $2) OR expires_at < NOW()",
        [email, type],
      );
      await db.query(
        `INSERT INTO admin_otp (email, otp_code, expires_at, type)
         VALUES ($1, $2, NOW() + INTERVAL '10 minutes', $3)`,
        [email, otp, type],
      );
    } else {
      codes.set(key(email, type), { otp, expires: Date.now() + TTL_MS, attempts: 0 });
    }
    return senders[type](email, otp, username);
  },

  /** A code works once, only for the purpose it was sent for, and dies after five wrong tries. */
  async verify(email: string, otp: unknown, type: OTPType) {
    if (typeof otp !== "string" || !/^\d{6}$/.test(otp)) return INVALID;

    if (isDatabaseConnected()) {
      const { rows } = await getDbPool().query(
        `UPDATE admin_otp
         SET attempts = attempts + 1, is_used = (otp_code = $3)
         WHERE email = $1 AND type = $2 AND is_used = false
           AND expires_at > NOW() AND attempts < $4
         RETURNING is_used`,
        [email, type, otp, MAX_ATTEMPTS],
      );
      return rows.some((r) => r.is_used) ? { valid: true, message: "Verified" } : INVALID;
    }

    const entry = codes.get(key(email, type));
    if (!entry || entry.expires < Date.now() || ++entry.attempts > MAX_ATTEMPTS) return INVALID;
    if (entry.otp !== otp) return INVALID;
    codes.delete(key(email, type));
    return { valid: true, message: "Verified" };
  },
};

export default OTPService;
