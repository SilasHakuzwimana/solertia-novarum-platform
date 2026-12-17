// What the dashboard may save as products and client stories. The messages are for staff, in English.
import { z } from "zod";
import {
  CATEGORIES,
  FREE,
  PAYMENT_METHODS,
  PLATFORMS,
  PRICE_MODELS,
  PRODUCT_STATUSES,
  SLUG,
  builtInProduct,
  type Category,
  type PaymentDetails,
  type PaymentMethod,
  type Platform,
  type ProductEntry,
  type Story,
} from "../site/catalog";
import { isLink, oneLine, sanitize } from "../site/checks";
import { SERVICE_AREAS } from "../site/content";

const LONG = "This is too long.";
const line = (max: number, missing: string) =>
  z.string().transform(oneLine).pipe(z.string().min(2, missing).max(max, LONG));
const optionalLine = (max: number) =>
  z.string().transform(oneLine).pipe(z.string().max(max, LONG)).optional().default("");
const paragraph = (min: number, max: number, missing: string) =>
  z.string().transform(sanitize).pipe(z.string().min(min, missing).max(max, LONG));
const optionalParagraph = (max: number) =>
  z.string().transform(sanitize).pipe(z.string().max(max, LONG)).optional().default("");

/** Uploaded through the dashboard, or shipped with the site. Nothing from other sites: the pages refuse it. */
export const IMAGE_SRC = /^\/(?:api\/site\/images\/\d{1,9}|img\/[\w-]+\.(?:webp|png|jpe?g|svg))$/;
const size = z.number().int().min(1).max(5000);
const picture = (alt: z.ZodType<string>) =>
  z.object({
    src: z.string().regex(IMAGE_SRC, "Upload the picture again."),
    width: size,
    height: size,
    alt,
  });

const details = z.object({
  name: line(80, "Every product needs a name."),
  tagline: line(150, "Every product needs a tagline."),
  summary: paragraph(20, 600, "Describe each product in a sentence or more."),
  audience: line(150, "Say who each product is for."),
  features: z
    .array(
      z.object({
        title: line(100, "Every feature needs a title."),
        text: paragraph(10, 400, "Describe each feature in a sentence."),
      }),
    )
    .max(8, "A product can list up to 8 features."),
  image: picture(line(300, "Describe each product picture for people who cannot see it.")).nullable(),
});

const https = (missing: string) =>
  z
    .string()
    .trim()
    .max(500, LONG)
    .refine((v) => v.startsWith("https://") && isLink(v), missing);

const download = z.object({
  id: z.string().regex(/^[a-z0-9]{4,24}$/, "Refresh the page, then add the file again."),
  platform: z.enum(PLATFORMS.map((p) => p.id).filter((id) => id !== "web") as [Exclude<Platform, "web">, ...Exclude<Platform, "web">[]]),
  label: optionalLine(60),
  url: https("Every file needs its full download link, starting with https://"),
  version: optionalLine(40),
  size: z.number().int().min(1).max(100_000_000_000).nullable().optional().default(null),
  sha256: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => !v || /^[0-9a-f]{64}$/.test(v), "A SHA-256 checksum is 64 letters and digits, 0 to 9 and a to f.")
    .optional()
    .default(""),
  released: z.union([z.iso.date("Enter the release date as a date."), z.literal("")]).optional().default(""),
  requirements: optionalLine(150),
});

/** One product, as the dashboard saves it. Text of products written in the code is dropped by the service. */
export const productSchema = z
  .object({
    slug: z.string().max(60, LONG).regex(SLUG, "Use lowercase letters, numbers and dashes in the address, like my-product."),
    status: z.enum(PRODUCT_STATUSES),
    link: z
      .string()
      .trim()
      .max(300, LONG)
      .refine((v) => !v || (v.startsWith("https://") && isLink(v)), "Enter the full link, starting with https://")
      .optional()
      .default(""),
    category: z.enum(CATEGORIES.map((c) => c.id) as [Category, ...Category[]]),
    details: details.optional(),
    downloads: z.array(download).max(20, "A product can offer up to 20 files.").optional().default([]),
    notes: optionalParagraph(3000),
    pricing: z
      .object({
        model: z.enum(PRICE_MODELS),
        price: z.number({ error: "Enter the price as a whole number." }).int("Enter the price as a whole number.").min(0).max(100_000_000),
        seats: z.number().int("Enter the number of devices as a whole number.").min(1, "A key needs at least one device.").max(1000),
      })
      .optional()
      .default(FREE),
  })
  .superRefine((e, ctx) => {
    if (e.pricing.model !== "free" && e.pricing.price < 100)
      ctx.addIssue({ code: "custom", path: ["pricing"], message: "A paid product needs a price of at least 100 RWF." });
    if (!builtInProduct(e.slug) && !e.details)
      ctx.addIssue({ code: "custom", path: ["details"], message: "Every product needs a name." });
    const ids = e.downloads.map((d) => d.id);
    if (new Set(ids).size !== ids.length)
      ctx.addIssue({ code: "custom", path: ["downloads"], message: "Refresh the page, then add the file again." });
  })
  .transform((e) => e as ProductEntry);

const SERVICES = SERVICE_AREAS.map((s) => s.slug);
const story = z
  .object({
    id: z.string().regex(/^[a-z0-9]{4,24}$/, "Refresh the page, then add the story again."),
    quote: paragraph(10, 1000, "Every story needs the client's words."),
    name: line(100, "Every story needs the name of the person quoted."),
    role: optionalLine(100),
    organization: optionalLine(150),
    // A portrait or logo beside the name it shows: alt text would only repeat the name
    photo: picture(z.literal("")).nullable().optional().default(null),
    service: z
      .string()
      .refine((v) => !v || SERVICES.includes(v), "Choose a service from the list.")
      .optional()
      .default(""),
    published: z.boolean(),
    title: optionalLine(150),
    challenge: optionalParagraph(1500),
    solution: optionalParagraph(1500),
    outcome: optionalParagraph(1500),
  })
  .refine((s) => !(s.title || s.challenge || s.solution || s.outcome) || (s.title && s.outcome), {
    message: "A case study needs at least a title and the result.",
    path: ["title"],
  });

export const storiesSchema = z
  .array(story)
  .max(50, "Keep up to 50 stories.")
  .superRefine((list, ctx) => {
    const ids = list.map((s) => s.id);
    if (new Set(ids).size !== ids.length)
      ctx.addIssue({ code: "custom", path: [0, "id"], message: "Refresh the page, then add the story again." });
  })
  .transform((list) => list as Story[]);

/** What visitors may read: published stories, without the flag. */
export const publicStories = (stories: Story[]) =>
  stories.filter((s) => s.published).map(({ published: _, ...shown }) => shown);

/** Where customers send money, per method. A method left empty is not offered. */
export const paymentSchema = z
  .partialRecord(
    z.enum(PAYMENT_METHODS.map((m) => m.id) as [PaymentMethod, ...PaymentMethod[]]),
    z.string().transform(sanitize).pipe(z.string().max(500, LONG)),
  )
  .transform((d) => Object.fromEntries(Object.entries(d).filter(([, v]) => v)) as PaymentDetails);
