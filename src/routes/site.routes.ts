import { Router } from "express";
import { z } from "zod";
import { requireAdmin } from "../middleware/auth.middleware";
import { getRates, readSetting, writeSetting } from "../services/site-settings";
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
  res.json({ success: true, data: await readSetting("social", {}) });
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

for (const [key, schema] of [["prices", pricesSchema], ["jobs", jobsSchema], ["social", socialSchema]] as const)
  router.post(`/${key}`, requireAdmin, async (req, res) => {
    const parsed = schema.safeParse(req.body?.value);
    if (!parsed.success) return void res.status(400).json({ success: false, ...describeErrors(parsed.error) });
    if (!(await writeSetting(key, parsed.data)))
      return void res.status(503).json({ success: false, error: "The database is unavailable. Nothing was saved." });
    res.json({ success: true, data: parsed.data });
  });

export default router;
