import { z } from "zod";
import { PAYMENT_METHODS, SLUG } from "../site/catalog";
import { MESSAGES, isEmail, isLink, oneLine, sanitize } from "../site/checks";
import { COURSES, INTERNSHIPS, MAIN_PROGRAMS, SERVICE_OPTIONS } from "../site/content";
import { HOME_COUNTRY } from "../site/countries";
import { BUDGETS, EDUCATION, EXPERIENCE, MESSAGE_LENGTH, TIMELINES } from "../site/form-options";
import { LANGUAGES } from "../site/i18n";
import { formatPhone } from "../site/phone";

const PROGRAM_IDS = [...MAIN_PROGRAMS, ...INTERNSHIPS, ...COURSES.flatMap((c) => c.items)].map((p) => p.id);

const noLinks = (v: string) => !/https?:|www\.|[<>]/i.test(v);

/** One line without links, for names and other short answers. */
const short = (max: number) =>
  z.string({ error: MESSAGES.required }).transform(oneLine).pipe(z.string().max(max, MESSAGES.long).refine(noLinks, MESSAGES.links));
const name = short(150).pipe(z.string().min(2, MESSAGES.required));
const text = (max: number) => short(max).optional().default("");
/** Several lines. Links are fine here: they are shown to staff as plain text. */
const message = z
  .string({ error: MESSAGES.required })
  .transform(sanitize)
  .pipe(z.string().max(MESSAGE_LENGTH, MESSAGES.long));
/** An answer from a list. Anything else did not come from our forms. */
const oneOf = (values: readonly string[]) =>
  z.string().trim().refine((v) => !v || values.includes(v), MESSAGES.choice).optional().default("");
const locale = z.enum(LANGUAGES.map((l) => l.code)).catch("en");
export const email = z
  .string({ error: MESSAGES.required })
  .transform((v) => oneLine(v).toLowerCase())
  .pipe(z.string().min(1, MESSAGES.required).refine(isEmail, MESSAGES.email));

const contact = {
  phone: z.string().max(40, MESSAGES.phone).optional().default(""),
  phoneCountry: z.string().max(2).optional().default(HOME_COUNTRY),
};
/** Checks the number against the rules of its country and keeps it as +250 783 749 019. */
function withPhone<T extends { phone: string; phoneCountry: string }>(v: T, ctx: z.RefinementCtx): T {
  if (!oneLine(v.phone)) return { ...v, phone: "" };
  const phone = formatPhone(v.phone, v.phoneCountry);
  if (phone) return { ...v, phone };
  ctx.addIssue({ code: "custom", path: ["phone"], message: MESSAGES.phone });
  return v;
}

export const partnershipSchema = z
  .object({
    ...contact,
    locale,
    companyName: name,
    contactName: name,
    email,
    projectScope: message.pipe(z.string().min(10, MESSAGES.scope)),
    budgetRange: oneOf(BUDGETS),
    timeline: oneOf(TIMELINES),
    selectedServices: z
      .array(z.enum(SERVICE_OPTIONS.map((s) => s.id) as [string, ...string[]], MESSAGES.choice))
      .max(SERVICE_OPTIONS.length)
      .optional()
      .default([]),
  })
  .transform(withPhone);

export const applicationSchema = z
  .object({
    ...contact,
    locale,
    fullName: name,
    email,
    trackId: z.string({ error: MESSAGES.program }).refine((v) => PROGRAM_IDS.includes(v), MESSAGES.program),
    educationLevel: oneOf(EDUCATION),
    institution: text(255),
    experienceLevel: oneOf(EXPERIENCE),
    placement: text(100),
    statement: message.optional().default(""),
  })
  .transform(withPhone);

export const leadSchema = z
  .object({
    ...contact,
    locale,
    kind: z.enum(["contact", "product", "career"]).default("contact"),
    // Checked against the products the site shows when the form arrives
    product: z.string().max(60).regex(SLUG, "Choose a product.").optional(),
    fullName: name,
    email,
    organization: text(255),
    role: text(100),
    subject: text(150),
    message: message.optional().default(""),
    link: z
      .string()
      .transform(oneLine)
      .pipe(
        z
          .string()
          .max(500, MESSAGES.long)
          .refine((v) => !v || isLink(v), MESSAGES.link),
      )
      .optional()
      .default(""),
  })
  .refine((v) => v.kind !== "product" || v.product, { message: "Choose a product.", path: ["product"] })
  .refine((v) => v.kind === "product" || v.subject.length >= 2, { message: MESSAGES.required, path: ["subject"] })
  .refine((v) => v.kind === "product" || v.message.length >= 5, { message: MESSAGES.message, path: ["message"] })
  .transform(withPhone)
  // Filled in from the product list before the lead is saved
  .transform((v) => ({ ...v, productName: "", productAvailable: false }));

/** A licence key as people type it: any case, with or without dashes and spaces. */
export const licenceKeyInput = z
  .string()
  .max(60)
  .transform((v) => v.toUpperCase().replace(/[\s-]/g, ""));

export const orderSchema = z
  .object({
    ...contact,
    locale,
    product: z.string().max(60).regex(SLUG, "Choose a product."),
    fullName: name,
    email,
    organization: text(255),
    quantity: z.coerce.number().int(MESSAGES.required).min(1, MESSAGES.required).max(100, MESSAGES.long).default(1),
    method: oneOf(PAYMENT_METHODS.map((m) => m.id)),
    renew: licenceKeyInput.optional().default(""),
  })
  .refine((v) => v.method, { message: MESSAGES.method, path: ["method"] })
  .refine((v) => !v.renew || v.quantity === 1, { message: MESSAGES.renewOne, path: ["quantity"] })
  .transform(withPhone);

const STATUS = ["pending", "in-review", "approved", "completed", "rejected"] as const;

export const statusSchema = z.object({
  status: z.enum(STATUS),
  notes: z.string().transform(sanitize).pipe(z.string().max(5000, MESSAGES.long)).optional().default(""),
});


export const replySchema = z
  .object({
    resource: z.enum(["partnerships", "applications", "leads"]).optional(),
    recordId: z.number().int().positive().optional(),
    to: email.optional(),
    subject: z.string({ error: "Write a subject." }).transform(oneLine).pipe(z.string().min(1, "Write a subject.").max(200, MESSAGES.long)),
    message: z.string({ error: "Write a message." }).transform(sanitize).pipe(z.string().min(1, "Write a message.").max(10000, MESSAGES.long)),
    /** What the enquiry becomes once answered. */
    status: z.enum(STATUS).default("in-review"),
  })
  .refine((v) => (v.resource ? v.recordId : v.to), { message: "Choose who to write to.", path: ["to"] });

/** First problem, and every problem keyed by field for the form to show in place. */
export function describeErrors(error: z.ZodError) {
  const fields: Record<string, string> = {};
  for (const issue of error.issues)
    fields[String(issue.path[0] ?? "form")] ??= issue.message;
  return { error: Object.values(fields)[0], fields };
}
