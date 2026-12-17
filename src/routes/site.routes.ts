import express, { Router } from "express";
import { z } from "zod";
import { requireAdmin } from "../middleware/auth.middleware";
import { background } from "../services/background";
import {
  countDownload,
  createProduct,
  deleteProduct,
  downloadCounts,
  findProduct,
  readCatalog,
  reorderProducts,
  updateProduct,
  type SaveResult,
} from "../services/catalog.service";
import { paymentSchema, productSchema, publicStories, storiesSchema } from "../services/content-schemas";
import { getDbPool, isDatabaseConnected } from "../services/database.service";
import { getRates, pruneImages, readSetting, writeSetting } from "../services/site-settings";
import { SLUG, summarize, toPublic, type Story } from "../site/catalog";
import { describeErrors } from "../services/validation";
import { sanitize } from "../site/checks";
import { NETWORKS, isProfile, type Network } from "../site/social";
import { JOB_TYPES, PLAN_GROUPS, type Job } from "../site/pricing";

const router = Router();
const PLAN_IDS = PLAN_GROUPS.flatMap((g) => g.plans.map((p) => p.id));

/** Rwandan francs by plan. A plan without an amount shows "Price on request". */
const pricesSchema = z.partialRecord(
  z.enum(PLAN_IDS as [string, ...string[]]),
  z.number({ error: "Enter a whole number." }).int("Enter a whole number.").min(0).max(1_000_000_000),
);
const line = (message: string) => z.string().transform((v) => sanitize(v).replace(/\s+/g, " ")).pipe(z.string().min(2, message).max(150, "This is too long."));
const jobsSchema = z
  .array(
    z.object({
      title: line("Every job needs a title."),
      type: z.enum(JOB_TYPES),
      place: line("Every job needs a place."),
      description: z.string().transform(sanitize).pipe(z.string().min(20, "Describe each job in a sentence or more.").max(5000, "A description is too long.")),
      closes: z.iso.date("Every job needs a closing date."),
    }),
  )
  .max(30);

const socialSchema = z
  .partialRecord(z.enum(NETWORKS.map((n) => n.id) as [Network, ...Network[]]), z.string().trim().max(300))
  .superRefine((links, ctx) => {
    for (const { id, name, example } of NETWORKS)
      if (links[id] && !isProfile(id, links[id]))
        ctx.addIssue({ code: "custom", path: [id], message: `Enter the full ${name} address, like ${example}` });
  })
  .transform((links) => Object.fromEntries(Object.entries(links).filter(([, address]) => address)));

router.get("/social", async (_req, res) => {
  shared(res).json({ success: true, data: await readSetting("social", {}) });
});

router.get("/prices", async (_req, res) => {
  const [prices, rates] = await Promise.all([readSetting("prices", {}), getRates()]);
  res.json({ success: true, data: { prices, rates: rates?.rates ?? null, date: rates?.date ?? null } });
});

router.get("/jobs", async (_req, res) => {
  // A job stays open through its last day in Rwanda
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Kigali" });
  const jobs = await readSetting<Job[]>("jobs", []);
  res.json({ success: true, data: jobs.filter((j) => j.closes >= today) });
});

router.get("/admin/jobs", requireAdmin, async (_req, res) => {
  res.json({ success: true, data: await readSetting<Job[]>("jobs", []) });
});

/**
 * Public answers may be kept by the host's cache for a minute, so a busy site does not ask the database
 * on every visit. Changes made in the dashboard therefore show within about a minute.
 */
const shared = (res: express.Response) =>
  res.set("Cache-Control", "public, max-age=0, s-maxage=60, stale-while-revalidate=600");

// Short summaries of every product, for lists. Hidden ones are named, so the site can hide those it was built with.
router.get("/products", async (_req, res) => {
  shared(res).json({ success: true, data: (await readCatalog()).map(({ version: _, ...e }) => summarize(e)) });
});

router.get("/products/:slug", async (req, res) => {
  const found = await findProduct(req.params.slug);
  if (!found) return void res.status(404).json({ success: false, error: "Not found" });
  const { version: _, ...entry } = found.entry;
  shared(res).json({ success: true, data: toPublic(entry) });
});

// Counts the download, then sends the browser to the file. Only addresses saved in the dashboard, so it cannot
// be used to send people elsewhere.
router.get("/products/:slug/download/:file", async (req, res) => {
  const found = await findProduct(req.params.slug);
  const file = found?.entry.downloads.find((d) => d.id === req.params.file);
  if (!file) return void res.status(404).json({ success: false, error: "Not found" });
  if (req.method === "GET") background(countDownload(found!.slug, file.id, req.get("user-agent")));
  res.redirect(302, file.url);
});

router.get("/admin/products", requireAdmin, async (_req, res) => {
  const [products, counts] = await Promise.all([readCatalog(), downloadCounts()]);
  res.json({ success: true, data: { products, counts } });
});

const saved = (res: express.Response, result: SaveResult, status = 200) => {
  if (result.ok === false) return void res.status(result.status).json({ success: false, error: result.error });
  background(pruneImages());
  res.status(status).json({ success: true, data: result.product });
};

router.post("/admin/products", requireAdmin, async (req, res) => {
  const parsed = productSchema.safeParse(req.body?.value);
  if (!parsed.success) return void res.status(400).json({ success: false, ...describeErrors(parsed.error) });
  saved(res, await createProduct(parsed.data), 201);
});

router.put("/admin/products/:slug", requireAdmin, async (req, res) => {
  const parsed = productSchema.safeParse(req.body?.value);
  const version = Number(req.body?.version);
  if (!parsed.success) return void res.status(400).json({ success: false, ...describeErrors(parsed.error) });
  if (!Number.isInteger(version) || version < 0)
    return void res.status(400).json({ success: false, error: "Reload the product, then try again." });
  saved(res, await updateProduct(req.params.slug, parsed.data, version));
});

router.delete("/admin/products/:slug", requireAdmin, async (req, res) => {
  const deleted = await deleteProduct(req.params.slug);
  if (deleted === null)
    return void res.status(503).json({ success: false, error: "The database is unavailable. Nothing was saved." });
  if (!deleted)
    return void res.status(404).json({ success: false, error: "Only products added in the dashboard can be deleted. Hide the others." });
  background(pruneImages());
  res.json({ success: true });
});

const orderSchema = z.array(z.string().regex(SLUG)).max(1000);
router.put("/admin/products-order", requireAdmin, async (req, res) => {
  const parsed = orderSchema.safeParse(req.body?.slugs);
  if (!parsed.success) return void res.status(400).json({ success: false, error: "Reload the list, then try again." });
  if (!(await reorderProducts(parsed.data)))
    return void res.status(503).json({ success: false, error: "The database is unavailable. Nothing was saved." });
  res.json({ success: true });
});

router.get("/stories", async (_req, res) => {
  shared(res).json({ success: true, data: publicStories(await readSetting<Story[]>("stories", [])) });
});

router.get("/admin/stories", requireAdmin, async (_req, res) => {
  res.json({ success: true, data: await readSetting<Story[]>("stories", []) });
});

// Account details are public once someone orders, but only staff edit them here
router.get("/admin/payment", requireAdmin, async (_req, res) => {
  res.json({ success: true, data: await readSetting("payment", {}) });
});

const SCHEMAS = { prices: pricesSchema, jobs: jobsSchema, social: socialSchema, stories: storiesSchema, payment: paymentSchema };
for (const [key, schema] of Object.entries(SCHEMAS))
  router.post(`/${key}`, requireAdmin, async (req, res) => {
    const parsed = (schema as z.ZodType).safeParse(req.body?.value);
    if (!parsed.success) return void res.status(400).json({ success: false, ...describeErrors(parsed.error) });
    if (!(await writeSetting(key, parsed.data)))
      return void res.status(503).json({ success: false, error: "The database is unavailable. Nothing was saved." });
    if (key === "stories") background(pruneImages());
    res.json({ success: true, data: parsed.data });
  });

/** The first bytes of each picture format we keep, so a file cannot pretend to be a picture. */
const SIGNATURES: Record<string, (b: Buffer) => boolean> = {
  "image/webp": (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP",
  "image/png": (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
};

// The dashboard shrinks pictures before sending them, so this limit is only a safeguard
router.post(
  "/images",
  requireAdmin,
  express.raw({ type: Object.keys(SIGNATURES), limit: "4mb" }),
  async (req, res) => {
    const type = req.get("content-type")?.split(";")[0].trim() ?? "";
    if (!Buffer.isBuffer(req.body) || !SIGNATURES[type]?.(req.body))
      return void res.status(400).json({ success: false, error: "Choose a JPEG, PNG or WebP picture." });
    if (!isDatabaseConnected())
      return void res.status(503).json({ success: false, error: "The database is unavailable. Nothing was saved." });
    const { rows } = await getDbPool().query("INSERT INTO site_images (mime, data) VALUES ($1, $2) RETURNING id", [
      type,
      req.body,
    ]);
    res.status(201).json({ success: true, data: { src: `/api/site/images/${rows[0].id}` } });
  },
);

router.get("/images/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1 || !isDatabaseConnected())
    return void res.status(404).json({ success: false, error: "Not found" });
  const { rows } = await getDbPool().query("SELECT mime, data FROM site_images WHERE id = $1", [id]);
  if (!rows[0]) return void res.status(404).json({ success: false, error: "Not found" });
  // An id is never reused, so browsers and the host's cache may keep the picture for good
  res.set("Cache-Control", "public, max-age=31536000, s-maxage=31536000, immutable");
  res.type(rows[0].mime).send(rows[0].data);
});

export default router;
