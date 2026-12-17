// src/services/email.service.ts
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import { Resend } from "resend";
import type { Confirmation } from "../controllers/submission.controller";
import { directionOf, type Language } from "../site/i18n";
import { translatorFor } from "./locales";

dotenv.config({ quiet: true });

const COMPANY_NAME = "Solertia Novarum Ltd";
const COMPANY_DOMAIN = "solertianovarum.com";
const COMPANY_INBOX = "info.solertianovarum@gmail.com";
const COMPANY_PHONE = "+250 783 749 019";
const SUPPORT_EMAIL = process.env.EMAIL_SUPPORT || COMPANY_INBOX;
/** Where new requests, applications and messages are announced. */
const NOTIFY_EMAIL = process.env.NOTIFY_EMAIL || COMPANY_INBOX;
const SITE_URL = process.env.SITE_URL || "http://localhost:3004";
const DASHBOARD_URL = process.env.ADMIN_DASHBOARD_URL || `${SITE_URL}/admin`;

/** Everything people type must pass through this before it reaches an HTML email. */
export const escapeHtml = (v: unknown) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) => `&#${c.charCodeAt(0)};`,
  );
const LOGIN_URL = process.env.ADMIN_LOGIN_URL || `${DASHBOARD_URL}`;

// ============================================
// RESEND CONFIGURATION
// ============================================
// Created only when configured: the constructor throws without a key.
const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;
const RESEND_FROM = process.env.RESEND_FROM_EMAIL || `noreply@${COMPANY_DOMAIN}`;
// Resend only sends from a domain verified there, which a Gmail address never is
const resendFirst = Boolean(
  resend && process.env.RESEND_FROM_EMAIL && !/@(gmail|googlemail)\.com>?\s*$/i.test(RESEND_FROM),
);

// ============================================
// NODEMAILER (GMAIL) CONFIGURATION
// ============================================
const EMAIL_USER = process.env.EMAIL_USER;
const EMAIL_PASSWORD = process.env.EMAIL_PASS;

const smtpReady = Boolean(EMAIL_USER && EMAIL_PASSWORD);
if (!smtpReady && !resend) {
  console.warn(
    "[email] No provider configured. Set EMAIL_USER and EMAIL_PASS, or RESEND_API_KEY.",
  );
}

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || "smtp.gmail.com",
  port: parseInt(process.env.EMAIL_PORT || "587"),
  secure: process.env.EMAIL_SECURE === "true",
  auth: {
    user: EMAIL_USER,
    pass: EMAIL_PASSWORD,
  },
  // Generous, because connecting can take over five seconds on a slow network
  connectionTimeout: 20000,
  greetingTimeout: 20000,
  socketTimeout: 20000,
});

const DEFAULT_FROM =
  process.env.EMAIL_FROM || `"${COMPANY_NAME}" <admin@${COMPANY_DOMAIN}>`;

const palette = {
  ink: "#0d2e29",
  deep: "#072421",
  accent: "#0a3ea8",
  teal: "#0d9488",
  bg: "#eef2f1",
  card: "#ffffff",
  border: "#e2e8e6",
  muted: "#5b6b68",
  success: "#1b8a5a",
  successBg: "#e9f7f0",
  successBorder: "#1b8a5a",
  warn: "#b45309",
  warnBg: "#fef6ec",
  warnBorder: "#e3a04c",
};

function renderLayout(opts: {
  eyebrow: string;
  heading: string;
  bodyHtml: string;
  preheader?: string;
  language?: Language;
}): string {
  const { eyebrow, heading, bodyHtml, preheader = "", language = "en" } = opts;
  const t = translatorFor(language);
  const year = new Date().getFullYear();

  return `
<!DOCTYPE html>
<html lang="${language}" dir="${directionOf(language)}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${heading}</title>
<style>
  body {
    margin: 0;
    padding: 0;
    background: ${palette.bg};
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: ${palette.ink};
  }
  a { color: ${palette.accent}; }
  .preheader {
    display: none;
    max-height: 0;
    overflow: hidden;
    opacity: 0;
    mso-hide: all;
  }
  .wrapper {
    width: 100%;
    padding: 32px 16px;
  }
  .container {
    max-width: 560px;
    margin: 0 auto;
    background: ${palette.card};
    border-radius: 14px;
    overflow: hidden;
    border: 1px solid ${palette.border};
  }
  .header {
    background: linear-gradient(135deg, ${palette.deep} 0%, ${palette.ink} 55%, ${palette.teal} 130%);
    padding: 32px 36px;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .brand-mark {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    border-radius: 9px;
    background: rgba(255,255,255,0.12);
    border: 1px solid rgba(255,255,255,0.25);
    color: #ffffff;
    font-weight: 700;
    font-size: 15px;
    font-family: Georgia, "Times New Roman", serif;
  }
  .brand-name {
    color: #ffffff;
    font-size: 15px;
    font-weight: 600;
    letter-spacing: 0.2px;
  }
  .eyebrow {
    color: rgba(255,255,255,0.65);
    font-size: 11px;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    margin: 22px 0 6px;
  }
  .heading {
    color: #ffffff;
    font-size: 22px;
    font-weight: 600;
    margin: 0;
    line-height: 1.3;
  }
  .content {
    padding: 36px;
  }
  .content p {
    line-height: 1.65;
    font-size: 15px;
    color: ${palette.ink};
    margin: 0 0 16px;
  }
  .muted {
    color: ${palette.muted};
    font-size: 13px;
  }
  .divider {
    border: none;
    border-top: 1px solid ${palette.border};
    margin: 28px 0;
  }
  .footer {
    padding: 24px 36px 32px;
    text-align: center;
    color: ${palette.muted};
    font-size: 12px;
    line-height: 1.7;
  }
  .footer a { color: ${palette.muted}; text-decoration: underline; }
  .button {
    display: inline-block;
    background: ${palette.accent};
    color: #ffffff !important;
    text-decoration: none;
    font-size: 14px;
    font-weight: 600;
    padding: 12px 26px;
    border-radius: 8px;
  }
</style>
</head>
<body>
  <span class="preheader">${preheader}</span>
  <div class="wrapper">
    <div class="container">
      <div class="header">
        <div class="brand">
          <span class="brand-name">${COMPANY_NAME}</span>
        </div>
        <p class="eyebrow">${eyebrow}</p>
        <h1 class="heading">${heading}</h1>
      </div>
      <div class="content">
        ${bodyHtml}
      </div>
      <div class="footer">
        <p>${COMPANY_NAME} &middot; Bugesera District, Rwanda</p>
        <p>${t("Questions?")} <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a></p>
        <p>&copy; ${year} ${COMPANY_NAME}</p>
      </div>
    </div>
  </div>
</body>
</html>`;
}

/** Shared OTP code block markup used by all three OTP email variants. */
function otpBlock(otp: string): string {
  return `
    <div style="background:${palette.successBg}; border:1px solid ${palette.border}; border-radius:10px; padding:20px; text-align:center; margin:24px 0;">
      <div style="font-family:'Courier New', monospace; font-size:32px; font-weight:700; letter-spacing:10px; color:${palette.deep};">
        ${otp}
      </div>
    </div>`;
}

type OtpPurpose = "verification" | "login" | "password-reset";

export class EmailService {
  /**
   * Try sending via Gmail first, fallback to Resend if Gmail fails.
   * This ensures maximum deliverability.
   */
  private static async sendWithFallback(
    mailOptions: {
      to: string;
      subject: string;
      html: string;
      replyTo?: string;
      attachments?: Array<{
        filename: string;
        content: string | Buffer;
        contentType: string;
      }>;
    },
  ): Promise<boolean> {
    const { to, subject, html, attachments } = mailOptions;
    const replyTo = mailOptions.replyTo || SUPPORT_EMAIL;

    if (!smtpReady && !resend) {
      if (process.env.NODE_ENV !== "development") return false;
      console.log(`[email] (development, not sent) to ${to}: ${subject}`);
      return true;
    }

    const viaSmtp = async () => {
      if (!smtpReady) return false;
      try {
        await transporter.sendMail({ from: DEFAULT_FROM, to, subject, html, replyTo, attachments });
        return true;
      } catch (err) {
        console.warn("[email] SMTP failed:", (err as Error).message);
        return false;
      }
    };
    const viaResend = async () => {
      if (!resend) return false;
      try {
        const { error } = await resend.emails.send({
          from: RESEND_FROM.includes("<") ? RESEND_FROM : `${COMPANY_NAME} <${RESEND_FROM}>`,
          to: [to],
          subject,
          html,
          replyTo,
          attachments,
        });
        if (error) console.error("[email] Resend failed:", error.message);
        return !error;
      } catch (err) {
        console.error("[email] Resend failed:", (err as Error).message);
        return false;
      }
    };
    return resendFirst
      ? (await viaResend()) || (await viaSmtp())
      : (await viaSmtp()) || (await viaResend());
  }

  /** Tells the team that someone wrote in. Replying to it reaches that person. */
  static async sendSubmissionNotice(
    label: string,
    person: string,
    row: Record<string, unknown>,
  ): Promise<boolean> {
    const rows = Object.entries(row)
      .filter(([, v]) => v && (!Array.isArray(v) || v.length))
      .map(
        ([k, v]) => `
          <tr>
            <td style="padding:8px 12px 8px 0; color:${palette.muted}; font-size:13px; vertical-align:top; white-space:nowrap;">${escapeHtml(k.replace(/_/g, " "))}</td>
            <td style="padding:8px 0; font-size:14px; white-space:pre-wrap;">${escapeHtml(Array.isArray(v) ? v.join(", ") : v)}</td>
          </tr>`,
      )
      .join("");
    return this.sendWithFallback({
      to: NOTIFY_EMAIL,
      replyTo: String(row.email),
      subject: `${label}: ${person}`,
      html: renderLayout({
        eyebrow: "Website",
        heading: `${label} from ${escapeHtml(person)}`,
        bodyHtml: `<table role="presentation" style="border-collapse:collapse;">${rows}</table>
          <p style="margin-top:24px;"><a href="${DASHBOARD_URL}" class="button">Open the dashboard</a></p>
          <p class="muted">Reply to this email to answer ${escapeHtml(person)} directly.</p>`,
      }),
    });
  }

  /** Confirms to a visitor that their form arrived. Never repeats what they typed. */
  static async sendConfirmation(
    to: string,
    person: string,
    { subject, paragraphs, values, details = [], closing = [] }: Confirmation,
    language: Language,
  ): Promise<boolean> {
    const t = translatorFor(language);
    return this.sendWithFallback({
      to,
      subject: `${t(subject, values)} | ${COMPANY_NAME}`,
      html: renderLayout({
        language,
        eyebrow: COMPANY_NAME,
        heading: t(subject, values),
        bodyHtml: `<p>${t("Hello {name},", { name: escapeHtml(person) })}</p>
          ${paragraphs.map((p) => `<p>${t(p, values)}</p>`).join("")}
          ${
            details.length
              ? `<div style="margin:16px 0; padding:14px 16px; border:1px solid ${palette.border}; border-radius:8px; background:${palette.bg};">${details
                  .map((d) => `<p dir="auto" style="margin:4px 0; font-family:ui-monospace,Menlo,Consolas,monospace; font-size:15px; white-space:pre-wrap;">${escapeHtml(d)}</p>`)
                  .join("")}</div>`
              : ""
          }
          ${closing.map((p) => `<p>${t(p, values)}</p>`).join("")}
          <p>${t("If it is urgent, call or WhatsApp us on {phone}.", {
            phone: `<span dir="ltr">${COMPANY_PHONE}</span>`,
          })}</p>`,
      }),
    });
  }

  // ---------------------------------------------------------------------
  // 1. Registration Welcome Email
  // ---------------------------------------------------------------------
  static async sendWelcomeEmail(
    email: string,
    username: string,
  ): Promise<boolean> {
    try {
      const html = renderLayout({
        eyebrow: "Admin Dashboard",
        heading: `Welcome, ${escapeHtml(username)}`,
        preheader: "Your admin account is ready to go",
        bodyHtml: `
          <p>Hello ${escapeHtml(username)},</p>
          <p>Your admin account has been created for the ${COMPANY_NAME} admin dashboard. Here's what you can do once you're verified and signed in:</p>
          <div style="background:${palette.successBg}; border-left:3px solid ${palette.successBorder}; border-radius:8px; padding:18px 20px; margin:24px 0;">
            <ul style="margin:0; padding-left:18px; color:${palette.success}; font-size:14px; line-height:1.9;">
              <li>View real-time analytics and statistics</li>
              <li>Manage partnership and program applications</li>
              <li>Update record statuses and add internal notes</li>
              <li>Track performance metrics over time</li>
            </ul>
          </div>
          <p style="text-align:center; margin:28px 0 8px;">
            <a href="${DASHBOARD_URL}" class="button">Go to dashboard</a>
          </p>
        `,
      });

      return await this.sendWithFallback({
        to: email,
        subject: `Welcome to the ${COMPANY_NAME} admin dashboard`,
        html,
      });
    } catch (error) {
      console.error("Failed to send welcome email:", error);
      return false;
    }
  }

  // ---------------------------------------------------------------------
  // 2. Email Verification OTP (post-registration)
  // ---------------------------------------------------------------------
  static async sendVerificationOTP(
    email: string,
    otp: string,
    username: string,
  ): Promise<boolean> {
    try {
      const html = renderLayout({
        eyebrow: "Email Verification",
        heading: "Confirm your email address",
        preheader: `Your verification code is ${otp}`,
        bodyHtml: `
          <p>Hello ${escapeHtml(username)},</p>
          <p>Thanks for creating an account on the <strong>${COMPANY_NAME}</strong> admin dashboard. Enter the code below to confirm this is your email address:</p>
          ${otpBlock(otp)}
          <p class="muted">This code expires in 10 minutes. Until you verify, your account will have limited access.</p>
          <hr class="divider" />
          <p class="muted">Didn't create this account? You can ignore this email, or let us know at <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>
        `,
      });

      return await this.sendWithFallback({
        to: email,
        subject: `${otp} is your ${COMPANY_NAME} verification code`,
        html,
      });
    } catch (error) {
      console.error("Failed to send verification OTP email:", error);
      return false;
    }
  }

  // ---------------------------------------------------------------------
  // 3. Login OTP (2FA)
  // ---------------------------------------------------------------------
  static async sendLoginOTP(
    email: string,
    otp: string,
    username: string,
  ): Promise<boolean> {
    try {
      const html = renderLayout({
        eyebrow: "Sign-in Verification",
        heading: "Confirm it's you",
        preheader: `Your sign-in code is ${otp}`,
        bodyHtml: `
          <p>Hello ${escapeHtml(username)},</p>
          <p>We received a sign-in attempt on the <strong>${COMPANY_NAME}</strong> admin dashboard. Enter this code to complete your login:</p>
          ${otpBlock(otp)}
          <p class="muted">This code expires in 10 minutes. Our team will never call or email you asking for it.</p>
          <hr class="divider" />
          <p class="muted">Wasn't you? <br/>Change your password right away and contact us at <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>
        `,
      });

      return await this.sendWithFallback({
        to: email,
        subject: `${otp} is your ${COMPANY_NAME} sign-in code`,
        html,
      });
    } catch (error) {
      console.error("Failed to send login OTP email:", error);
      return false;
    }
  }

  // -----------------------
  // 4. Password Reset OTP
  // -----------------------
  static async sendPasswordResetOTP(
    email: string,
    otp: string,
    username: string,
  ): Promise<boolean> {
    try {
      const html = renderLayout({
        eyebrow: "Account Security",
        heading: "Reset your password",
        preheader: `Your password reset code is ${otp}`,
        bodyHtml: `
          <p>Hello ${escapeHtml(username)},</p>
          <p>We received a request to reset the password on your <strong>${COMPANY_NAME}</strong> admin account. Use the code below to continue:</p>
          ${otpBlock(otp)}
          <div style="background:${palette.warnBg}; border-left:3px solid ${palette.warnBorder}; border-radius:8px; padding:14px 18px; margin:24px 0;">
            <p style="margin:0; color:${palette.warn}; font-size:13px;">This code expires in 10 minutes. If it expires, you'll need to request a new one.</p>
          </div>
          <hr class="divider" />
          <p class="muted">Didn't request this? Your password is still safe — just ignore this email, or reach out to <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a> if you're concerned.</p>
        `,
      });

      return await this.sendWithFallback({
        to: email,
        subject: `${otp} is your ${COMPANY_NAME} password reset code`,
        html,
      });
    } catch (error) {
      console.error("Failed to send password reset OTP email:", error);
      return false;
    }
  }

  /**
   * Backward-compatible generic OTP sender. Existing call sites
   * (e.g. OTPService.sendOTP()) can keep calling this without changes;
   * it just dispatches to the purpose-specific method above so each
   * OTP email keeps getting tailored subject/copy.
   */
  static async sendOTP(
    email: string,
    otp: string,
    username: string,
    purpose: OtpPurpose = "verification",
  ): Promise<boolean> {
    switch (purpose) {
      case "login":
        return this.sendLoginOTP(email, otp, username);
      case "password-reset":
        return this.sendPasswordResetOTP(email, otp, username);
      case "verification":
      default:
        return this.sendVerificationOTP(email, otp, username);
    }
  }

  // ---------------------------------
  // 5. Password Reset Confirmation
  // ----------------------------------
  static async sendPasswordResetConfirmation(
    email: string,
    username: string,
  ): Promise<boolean> {
    try {
      const html = renderLayout({
        eyebrow: "Account Security",
        heading: "Your password was changed",
        preheader: "Confirming a recent password reset on your account",
        bodyHtml: `
          <p>Hello ${escapeHtml(username)},</p>
          <p>This confirms that the password for your ${COMPANY_NAME} admin account was successfully changed.</p>
          <div style="background:${palette.successBg}; border-left:3px solid ${palette.successBorder}; border-radius:8px; padding:16px 20px; margin:24px 0;">
            <p style="margin:0; color:${palette.success}; font-weight:600; font-size:14px;">Password updated successfully.</p>
          </div>
          <p>If you made this change, no further action is needed.</p>
          <p class="muted">If you did not request this change, please contact us immediately at <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a> so we can secure your account.</p>
          <p style="text-align:center; margin:28px 0 8px;">
            <a href="${LOGIN_URL}" class="button">Go to login</a>
          </p>
        `,
      });

      return await this.sendWithFallback({
        to: email,
        subject: `Password reset confirmed — ${COMPANY_NAME}`,
        html,
      });
    } catch (error) {
      console.error("Failed to send password reset confirmation:", error);
      return false;
    }
  }

  // ---------------------------------------------------------------------
  // 6. Report Email (Admin -> external recipient, with attachments)
  // ---------------------------------------------------------------------
  static async sendReport(
    to: string,
    subject: string,
    message: string,
    attachments: Array<{
      filename: string;
      content: string | Buffer;
      contentType: string;
    }>,
  ): Promise<boolean> {
    try {
      const html = renderLayout({
        eyebrow: "Dashboard Report",
        heading: escapeHtml(subject || "Your report is ready"),
        preheader: "A new report has been generated from the admin dashboard",
        bodyHtml: `
          <p>Hello,</p>
          <p>A report has been generated from the ${COMPANY_NAME} admin dashboard.</p>
          <div style="background:#f8fafa; border-left:3px solid ${palette.accent}; border-radius:8px; padding:16px 20px; margin:24px 0;">
            <p style="margin:0; font-size:14px; color:${palette.ink};">${escapeHtml(message || "Please find the attached report.")}</p>
          </div>
          <p class="muted">${attachments.length} file${attachments.length === 1 ? "" : "s"} attached &middot; generated ${new Date().toLocaleString()}</p>
        `,
      });

      return await this.sendWithFallback({
        to,
        subject,
        html,
        attachments,
      });
    } catch (error) {
      console.error("Failed to send report email:", error);
      return false;
    }
  }

  // ---------------------------------------------------------------------
  // 7. Reply Email (Admin -> partnership/application inquiry)
  // ---------------------------------------------------------------------
  static async sendReply(
    to: string,
    subject: string,
    recipientName: string,
    message: string,
    language: Language = "en",
  ): Promise<boolean> {
    const t = translatorFor(language);
    return this.sendWithFallback({
      to,
      subject,
      html: renderLayout({
        language,
        eyebrow: COMPANY_NAME,
        heading: escapeHtml(subject),
        bodyHtml: `${recipientName ? `<p>${t("Hello {name},", { name: escapeHtml(recipientName) })}</p>` : ""}
          <p dir="auto" style="white-space:pre-wrap;">${escapeHtml(message)}</p>
          <p>${COMPANY_NAME}<br/><span dir="ltr">${COMPANY_PHONE}</span></p>`,
      }),
    });
  }
}

export default EmailService;
