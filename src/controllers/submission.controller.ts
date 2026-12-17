import type { Request, RequestHandler, Response } from "express";
import type { z } from "zod";
import { getDbPool, isDatabaseConnected, isDev, memory } from "../services/database.service";
import { background } from "../services/background";
import EmailService from "../services/email.service";
import { findProduct } from "../services/catalog.service";
import {
  applicationSchema,
  describeErrors,
  leadSchema,
  partnershipSchema,
  statusSchema,
} from "../services/validation";
import type { Language } from "../site/i18n";

/** English sentences; the email translates them into the visitor's language. */
export interface Confirmation {
  subject: string;
  paragraphs: string[];
  values?: Record<string, string>;
  /** Shown as written after the paragraphs, in a box: payment details or licence keys. */
  details?: string[];
  /** Sentences after the details. */
  closing?: string[];
}

interface Resource<S extends z.ZodType> {
  table: keyof typeof memory;
  label: string;
  schema: S;
  toRow: (v: z.infer<S>) => Record<string, unknown>;
  /** Name shown in the notification subject and the confirmation greeting. */
  person: (v: z.infer<S>) => string;
  confirmation: (v: z.infer<S>) => Confirmation;
  /** Checks that need the database, after the form passed the schema: the value to save, or errors by field. */
  prepare?: (v: z.infer<S>) => Promise<z.infer<S> | { fields: Record<string, string> }>;
}

let memoryId = 0;

async function save(table: keyof typeof memory, row: Record<string, unknown>) {
  if (isDatabaseConnected()) {
    const cols = Object.keys(row); // fixed by toRow(), never user input
    await getDbPool().query(
      `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")})`,
      Object.values(row),
    );
    return true;
  }
  memory[table].push({
    id: ++memoryId,
    ...row,
    status: "pending",
    notes: null,
    created_at: new Date().toISOString(),
  });
  return isDev(); // memory is lost on restart, so it only counts as saved in development
}

export function submissionController<S extends z.ZodType>(r: Resource<S>) {
  const fail = (res: Response, err: unknown) => {
    console.error(`[${r.table}]`, (err as Error).message);
    res.status(500).json({ success: false, error: "Something went wrong. Please try again." });
  };
  const idOf = (req: Request) => Number.parseInt(req.params.id, 10) || 0;

  const create: RequestHandler = async (req, res) => {
    const accepted = () =>
      res.status(201).json({ success: true, message: "Received. Thank you." });
    if (req.body?.website) return void accepted(); // hidden field: only bots fill it in

    const parsed = r.schema.safeParse(req.body ?? {});
    if (!parsed.success)
      return void res.status(400).json({ success: false, ...describeErrors(parsed.error) });
    const prepared = r.prepare ? await r.prepare(parsed.data) : parsed.data;
    if (prepared && typeof prepared === "object" && "fields" in prepared) {
      const { fields } = prepared as { fields: Record<string, string> };
      return void res.status(400).json({ success: false, error: Object.values(fields)[0], fields });
    }
    const value = prepared as z.infer<S>;
    const row = r.toRow(value);

    const saved = await save(r.table, row).catch((err) => {
      console.error(`[${r.table}] not saved:`, err.message);
      return false;
    });
    const notify = EmailService.sendSubmissionNotice(r.label, r.person(value), row);

    // If the database is down, the email to the team is the only record: wait for it.
    if (!saved && !(await notify))
      return void res.status(503).json({
        success: false,
        error:
          "We could not receive your request just now. Please call or WhatsApp +250 783 749 019.",
      });

    background(notify);
    background(
      EmailService.sendConfirmation(
        String(row.email),
        r.person(value),
        r.confirmation(value),
        row.locale as Language,
      ),
    );
    accepted();
  };

  const list: RequestHandler = async (_req, res) => {
    try {
      const data = isDatabaseConnected()
        ? (await getDbPool().query(`SELECT * FROM ${r.table} ORDER BY created_at DESC`)).rows
        : [...memory[r.table]].reverse();
      res.json({ success: true, data, count: data.length });
    } catch (err) {
      fail(res, err);
    }
  };

  const update: RequestHandler = async (req, res) => {
    const parsed = statusSchema.safeParse(req.body ?? {});
    if (!parsed.success)
      return void res.status(400).json({ success: false, ...describeErrors(parsed.error) });
    const { status, notes } = parsed.data;
    try {
      let row;
      if (isDatabaseConnected()) {
        ({
          rows: [row],
        } = await getDbPool().query(
          `UPDATE ${r.table} SET status = $1, notes = $2, updated_at = NOW() WHERE id = $3 RETURNING *`,
          [status, notes || null, idOf(req)],
        ));
      } else {
        row = memory[r.table].find((x) => x.id === idOf(req));
        if (row) Object.assign(row, { status, notes });
      }
      if (!row) return void res.status(404).json({ success: false, error: `${r.label} not found` });
      res.json({ success: true, data: row });
    } catch (err) {
      fail(res, err);
    }
  };

  const remove: RequestHandler = async (req, res) => {
    try {
      let found;
      if (isDatabaseConnected()) {
        found = (await getDbPool().query(`DELETE FROM ${r.table} WHERE id = $1`, [idOf(req)]))
          .rowCount;
        // Deleting a person's record also deletes what was written to them
        await getDbPool().query("DELETE FROM replies WHERE resource = $1 AND record_id = $2", [
          r.table,
          idOf(req),
        ]);
      } else {
        const i = memory[r.table].findIndex((x) => x.id === idOf(req));
        found = i >= 0 && memory[r.table].splice(i, 1).length;
      }
      if (!found) return void res.status(404).json({ success: false, error: `${r.label} not found` });
      res.json({ success: true, message: `${r.label} deleted` });
    } catch (err) {
      fail(res, err);
    }
  };

  return { create, list, update, remove };
}

export const partnerships = submissionController({
  table: "partnerships",
  label: "Project request",
  schema: partnershipSchema,
  toRow: (v) => ({
    locale: v.locale,
    company_name: v.companyName,
    contact_name: v.contactName,
    email: v.email,
    phone: v.phone || null,
    project_scope: v.projectScope,
    budget_range: v.budgetRange || null,
    timeline: v.timeline || null,
    selected_services: v.selectedServices,
  }),
  person: (v) => v.contactName,
  confirmation: () => ({
    subject: "We received your project request",
    paragraphs: [
      "Thank you for telling us about your project. We will read it and contact you to ask any questions we have.",
      "After that you will receive a written scope, timeline and price to review before any work starts.",
    ],
  }),
});

export const applications = submissionController({
  table: "applications",
  label: "Application",
  schema: applicationSchema,
  toRow: (v) => ({
    locale: v.locale,
    full_name: v.fullName,
    email: v.email,
    phone: v.phone || null,
    track_id: v.trackId,
    education_level: v.educationLevel || null,
    institution: v.institution || null,
    experience_level: v.experienceLevel || null,
    placement: v.placement || null,
    statement: v.statement || null,
  }),
  person: (v) => v.fullName,
  confirmation: () => ({
    subject: "We received your application",
    paragraphs: [
      "Thank you for applying to the Solertia Novarum Training Academy.",
      "We will contact you about the placement assessment, the next start date and the fees. You do not need to pay anything before you have those details in writing.",
    ],
  }),
});

export const leads = submissionController({
  table: "leads",
  label: "Message",
  schema: leadSchema,
  prepare: async (v) => {
    if (v.kind !== "product" || !v.product) return v;
    const product = await findProduct(v.product);
    if (!product) return { fields: { product: "Choose a product." } };
    return { ...v, productName: product.name, productAvailable: product.status === "available" };
  },
  toRow: (v) => ({
    locale: v.locale,
    kind: v.kind,
    product: v.product ?? null,
    full_name: v.fullName,
    email: v.email,
    phone: v.phone || null,
    organization: v.organization || null,
    role: v.role || null,
    // The inbox shows it, also for products that are later removed
    subject: v.productName || v.subject || null,
    message: v.message || null,
    link: v.link || null,
  }),
  person: (v) => v.fullName,
  confirmation: (v) =>
    v.kind === "product" && v.productAvailable
      ? {
          subject: "We received your message",
          values: { product: v.productName },
          paragraphs: ["We will contact you about {product} using the details you gave."],
        }
      : v.kind === "product"
      ? {
          subject: "You are on the {product} list",
          values: { product: v.productName },
          paragraphs: [
            "Thank you for your interest in {product}. It is still in development.",
            "We will contact you when there is something for you to try.",
          ],
        }
      : v.kind === "career"
        ? {
            subject: "We received your job application",
            paragraphs: [
              "Thank you for your interest in working with Solertia Novarum.",
              "We will read your application and write to you if there is a match. We never ask applicants for money.",
            ],
          }
        : {
          subject: "We received your message",
          paragraphs: ["Thank you for writing to us. We will read your message and reply to you."],
        },
});
