import type { Request, Response } from "express";
import { sessionToken } from "../middleware/auth.middleware";
import { getSession } from "../services/admin.store";
import { getDbPool, isDatabaseConnected, memory } from "../services/database.service";
import EmailService from "../services/email.service";
import { describeErrors, replySchema } from "../services/validation";
import type { Language } from "../site/i18n";

// Used only while PostgreSQL is unreachable, like the other lists in memory.
let memoryReplies: any[] = [];

const now = () => new Date().toISOString();

/** Every email sent from the inbox, newest first. The dashboard groups them by record. */
export async function listReplies(_req: Request, res: Response) {
  const data = isDatabaseConnected()
    ? (await getDbPool().query("SELECT * FROM replies ORDER BY created_at DESC, id DESC LIMIT 5000")).rows
    : memoryReplies;
  res.json({ success: true, data });
}

/** Answers a record, or with `to` and no record, starts a new email. */
export async function sendReply(req: Request, res: Response) {
  const parsed = replySchema.safeParse(req.body ?? {});
  if (!parsed.success)
    return void res.status(400).json({ success: false, ...describeErrors(parsed.error) });
  const { resource, recordId, subject, message, status } = parsed.data;

  let to = parsed.data.to;
  let name = "";
  let language: Language = "en";
  if (resource) {
    // The address comes from the record, so a reply cannot go to the wrong person
    const record = isDatabaseConnected()
      ? (await getDbPool().query(`SELECT * FROM ${resource} WHERE id = $1`, [recordId])).rows[0]
      : memory[resource].find((r) => r.id === recordId);
    if (!record) return void res.status(404).json({ success: false, error: "This enquiry no longer exists" });
    to = record.email;
    name = record.contact_name ?? record.full_name;
    language = record.locale;
  }

  if (!(await EmailService.sendReply(to!, subject, name, message, language)))
    return void res.status(502).json({
      success: false,
      error: "The email was not sent. Check the email settings on the server, then try again.",
    });

  const session = await getSession(sessionToken(req)!);
  const reply = {
    resource: resource ?? null,
    record_id: resource ? recordId : null,
    to_email: to,
    subject,
    body: message,
    sent_by: session?.email ?? null,
  };
  // The email has gone, so a storage problem from here on must not invite sending it twice
  try {
    if (isDatabaseConnected()) {
      await getDbPool().query(
        `INSERT INTO replies (resource, record_id, to_email, subject, body, sent_by)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        Object.values(reply),
      );
      if (resource)
        await getDbPool().query(`UPDATE ${resource} SET status = $1, updated_at = NOW() WHERE id = $2`, [
          status,
          recordId,
        ]);
    } else {
      memoryReplies = [{ id: memoryReplies.length + 1, ...reply, created_at: now() }, ...memoryReplies];
      const record = resource && memory[resource].find((r) => r.id === recordId);
      if (record) record.status = status;
    }
  } catch (err) {
    console.error("[inbox] sent but not saved:", (err as Error).message);
    return void res.json({ success: true, warning: "The email was sent, but could not be saved in the history." });
  }
  res.json({ success: true });
}
