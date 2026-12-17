// Ordering paid products, confirming payments, and licence keys for apps and staff.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { Confirmation } from "../controllers/submission.controller";
import { requireAdmin } from "../middleware/auth.middleware";
import { licenceLimiter, submissionLimiter } from "../middleware/rate-limit";
import { background } from "../services/background";
import EmailService from "../services/email.service";
import { canSignLicences, publicKeyPem } from "../services/licence.service";
import { translatorFor } from "../services/locales";
import {
  SaleError,
  type OrderInput,
  activate,
  cancelOrder,
  changeLicence,
  checkOrderPayment,
  confirmPayment,
  createOrder,
  deactivate,
  listLicences,
  listOrders,
  orderPayment,
  paymentMethods,
  refreshDeposit,
  removeDevice,
  replaceKey,
  retryDeposit,
  startDeposit,
  type Confirmed,
} from "../services/sales.service";
import { describeErrors, licenceKeyInput, orderSchema } from "../services/validation";
import { PAYMENT_METHODS, SLUG } from "../site/catalog";
import { oneLine } from "../site/checks";
import { isLanguage, type Language } from "../site/i18n";
import { money } from "../site/pricing";

export const orders = Router();
export const licences = Router();

function fail(res: Response, err: unknown) {
  if (!(err instanceof SaleError)) throw err;
  const body: Record<string, unknown> = { success: false, error: err.message };
  if (err.field && err.status === 400) body.fields = { [err.field]: err.message };
  else if (err.field) body.code = err.field;
  res.status(err.status).json(body);
}
const idOf = (req: Request) => Number.parseInt(req.params.id, 10) || 0;
const adminEmail = (res: Response) => String(res.locals.admin?.email ?? "");
const page = (req: Request) => ({
  q: String(req.query.q ?? "").slice(0, 100),
  limit: 50,
  offset: Math.max(0, Number.parseInt(String(req.query.offset ?? "0"), 10) || 0),
});
const languageOf = (v: unknown): Language => (isLanguage(v) ? v : "en");
const dateIn = (when: string | Date, lang: Language) => new Date(when).toLocaleDateString(lang, { dateStyle: "long" });
const methodName = (id: string, lang: Language) =>
  translatorFor(lang)(PAYMENT_METHODS.find((m) => m.id === id)?.name ?? id);

// --- Visitors -------------------------------------------------------------------------------

/** The ways to pay that have account details, so the order form offers only those. */
orders.get("/methods", async (_req, res) => {
  res.json({ success: true, data: await paymentMethods() });
});

orders.post("/", submissionLimiter, async (req, res) => {
  if (req.body?.website) return void res.status(201).json({ success: true }); // hidden field: only bots fill it in
  const parsed = orderSchema.safeParse(req.body ?? {});
  if (!parsed.success) return void res.status(400).json({ success: false, ...describeErrors(parsed.error) });
  const v = parsed.data;
  try {
    const { order, payTo, automatic } = await createOrder(v as OrderInput);
    const lang = languageOf(order.locale);
    const amount = money(order.amount, "RWF", lang);
    const values = { product: order.product_name, reference: order.reference, amount, method: methodName(order.method, lang) };
    const notice = EmailService.sendSubmissionNotice("Order", order.full_name, {
      reference: order.reference,
      product: order.product_name,
      quantity: order.quantity,
      amount: `${amount} (${order.model})`,
      method: automatic ? `${order.method}, through pawaPay` : order.method,
      renews: order.renews_licence_id ? "an existing licence" : "",
      email: order.email,
      phone: order.phone,
      organization: order.organization,
    });
    if (automatic) {
      // The customer approves on their phone now; the keys follow by email once pawaPay confirms
      const deposit = await startDeposit(order);
      background(notice);
      return void res.status(201).json({
        success: true,
        data: {
          reference: order.reference,
          amount: order.amount,
          currency: "RWF",
          method: order.method,
          automatic: true,
          deposit: { status: deposit.status, failureCode: deposit.failureCode ?? null },
        },
      });
    }
    const instructions: Confirmation = {
      subject: "Your order {reference}",
      values,
      paragraphs: [
        "Thank you for ordering {product}. Your order number is {reference}.",
        "To complete it, send {amount} by {method} to the account below, and give {reference} as the payment reference:",
      ],
      details: [payTo],
      closing: [
        "We send your licence key by email as soon as we receive the payment. Pay only into an account in the name of Solertia Novarum Ltd.",
      ],
    };
    background(EmailService.sendConfirmation(order.email, order.full_name, instructions, lang));
    background(notice);
    res.status(201).json({
      success: true,
      data: { reference: order.reference, amount: order.amount, currency: "RWF", method: order.method, payTo },
    });
  } catch (err) {
    fail(res, err);
  }
});

const REFERENCE = /^SN-[0-9A-Z]{6}$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * pawaPay calls this when a deposit ends. The body is only a hint: the result is read back from
 * pawaPay with our token, so a forged call cannot release keys. pawaPay retries until it gets a 200.
 */
orders.post("/pawapay/callback", async (req, res) => {
  const depositId = String(req.body?.depositId ?? "");
  res.status(200).json({ success: true });
  if (!UUID.test(depositId)) return;
  background(
    refreshDeposit(depositId)
      .then((r) => r.confirmed && deliver(r.confirmed))
      .catch((err) => {
        if (!(err instanceof SaleError && err.status === 404)) throw err;
      }),
  );
});

/** For the page waiting while the customer approves on their phone. Says nothing about who ordered. */
orders.get("/:reference/payment", async (req, res) => {
  if (!REFERENCE.test(req.params.reference)) return void res.status(404).json({ success: false, error: "Not found" });
  try {
    const { status, deposit, confirmed } = await orderPayment(req.params.reference);
    if (confirmed) background(deliver(confirmed));
    res.json({ success: true, data: { status, deposit } });
  } catch (err) {
    fail(res, err);
  }
});

/** Another PIN prompt after a failed one, to the same number. */
orders.post("/:reference/pay", submissionLimiter, async (req, res) => {
  if (!REFERENCE.test(req.params.reference)) return void res.status(404).json({ success: false, error: "Not found" });
  try {
    const deposit = await retryDeposit(req.params.reference);
    res.json({ success: true, data: { deposit: { status: deposit.status, failureCode: deposit.failureCode ?? null } } });
  } catch (err) {
    fail(res, err);
  }
});

// --- Staff ----------------------------------------------------------------------------------

const ORDER_STATUSES = ["", "awaiting-payment", "paid", "cancelled"];
orders.get("/admin", requireAdmin, async (req, res) => {
  const status = String(req.query.status ?? "");
  res.json({ success: true, data: await listOrders({ ...page(req), status: ORDER_STATUSES.includes(status) ? status : "" }) });
});

/** Emails new keys; says whether it arrived, because the keys cannot be read back later. */
function sendKeys(to: string, person: string, lang: Language, product: string, keys: string[], seats: number, expires: string | null, reference = "") {
  const values = {
    product,
    reference,
    seats: String(seats),
    date: expires ? dateIn(expires, lang) : "",
  };
  const message: Confirmation = {
    subject: reference ? "Your licence for {product}" : "Your new licence key for {product}",
    values,
    paragraphs: reference
      ? [
          "We received your payment for order {reference}. Thank you.",
          keys.length > 1 ? "Your licence keys for {product}:" : "Your licence key for {product}:",
        ]
      : ["Here is your new licence key for {product}. The old key no longer works:"],
    details: keys,
    closing: [
      "Enter the key in the app to activate it. Each key works on up to {seats} devices.",
      expires ? "Each key is valid until {date}." : "",
      "Keep this email safe. We keep only a fingerprint of each key, so we cannot read it back to you; if you lose it, we can replace it.",
    ].filter(Boolean),
  };
  return EmailService.sendConfirmation(to, person, message, lang);
}

/** Emails what a confirmed payment bought: new keys, or the new end date of a renewed one. Says whether it went out. */
function deliver({ order, keys, renewed, expires }: Confirmed) {
  const lang = languageOf(order.locale);
  return renewed
    ? EmailService.sendConfirmation(
        order.email,
        order.full_name,
        {
          subject: "Your licence for {product} is renewed",
          values: { product: order.product_name, reference: order.reference, hint: renewed.hint, date: dateIn(renewed.expires, lang) },
          paragraphs: [
            "We received your payment for order {reference}. Thank you.",
            "Your licence key ending in {hint} is now valid until {date}. The app updates itself the next time it is online.",
          ],
        },
        lang,
      )
    : sendKeys(order.email, order.full_name, lang, order.product_name, keys, order.seats, expires, order.reference);
}

orders.post("/admin/:id/paid", requireAdmin, async (req, res) => {
  const reference = oneLine(String(req.body?.paymentReference ?? "")).slice(0, 100);
  if (reference.length < 3)
    return void res.status(400).json({
      success: false,
      error: "Enter the transaction ID from the payment message or bank statement.",
      fields: { paymentReference: "Enter the transaction ID from the payment message or bank statement." },
    });
  try {
    const confirmed = await confirmPayment(idOf(req), reference, adminEmail(res));
    const { order, keys, renewed } = confirmed;
    const emailed = await deliver(confirmed);
    // The keys are shown once, so staff can pass them on if the email did not arrive
    res.json({ success: true, data: { order, keys, renewed, emailed } });
  } catch (err) {
    fail(res, err);
  }
});

/** Asks pawaPay now. When the money arrived, the keys are emailed and, as when marking paid, shown once. */
orders.post("/admin/:id/check", requireAdmin, async (req, res) => {
  try {
    const { status, failureCode, confirmed } = await checkOrderPayment(idOf(req));
    const emailed = confirmed ? await deliver(confirmed) : false;
    res.json({
      success: true,
      data: {
        deposit: { status, failureCode },
        paid: Boolean(confirmed),
        keys: confirmed?.keys ?? [],
        renewed: confirmed?.renewed ?? null,
        emailed,
      },
    });
  } catch (err) {
    fail(res, err);
  }
});

orders.post("/admin/:id/cancel", requireAdmin, async (req, res) => {
  try {
    res.json({ success: true, data: await cancelOrder(idOf(req), adminEmail(res)) });
  } catch (err) {
    fail(res, err);
  }
});

licences.get("/admin", requireAdmin, async (req, res) => {
  res.json({ success: true, data: await listLicences(page(req)) });
});

licences.post("/admin/:id/replace", requireAdmin, async (req, res) => {
  try {
    const { licence, key } = await replaceKey(idOf(req));
    const lang = languageOf(licence.locale);
    const emailed = await sendKeys(
      licence.email,
      licence.full_name ?? "",
      lang,
      licence.product_name ?? licence.product_slug,
      [key],
      licence.seats,
      licence.expires_at,
    );
    res.json({ success: true, data: { key, emailed } });
  } catch (err) {
    fail(res, err);
  }
});

const ACTIONS = ["revoke", "restore", "extend", "reset"] as const;
licences.post("/admin/:id/:action", requireAdmin, async (req, res) => {
  const action = ACTIONS.find((a) => a === req.params.action);
  if (!action) return void res.status(404).json({ success: false, error: "Not found" });
  try {
    res.json({ success: true, data: await changeLicence(idOf(req), action) });
  } catch (err) {
    fail(res, err);
  }
});

licences.delete("/admin/:id/devices/:device", requireAdmin, async (req, res) => {
  try {
    await removeDevice(idOf(req), req.params.device);
    res.json({ success: true });
  } catch (err) {
    fail(res, err);
  }
});

// --- Apps -----------------------------------------------------------------------------------

/** Apps embed this to check licence files offline. */
licences.get("/public-key", (_req, res) => {
  const pem = publicKeyPem();
  if (!pem) return void res.status(503).json({ success: false, error: "Licences are not set up.", code: "unavailable" });
  res.type("application/x-pem-file").send(pem);
});

const activation = z.object({
  key: licenceKeyInput.pipe(z.string().min(16)),
  product: z.string().max(60).regex(SLUG),
  // Chosen by the app and stable for one installation, such as a hash of the machine ID
  device: z.string().regex(/^[A-Za-z0-9._:-]{8,64}$/),
  name: z.string().max(100).transform(oneLine).optional().default(""),
});
const invalid = (res: Response) =>
  res.status(400).json({ success: false, error: "Send key, product and device.", code: "invalid" });

licences.post("/activate", licenceLimiter, async (req, res) => {
  if (!canSignLicences())
    return void res.status(503).json({ success: false, error: "Licences are not set up.", code: "unavailable" });
  const parsed = activation.safeParse(req.body ?? {});
  if (!parsed.success) return void invalid(res);
  try {
    const { key, product, device, name } = parsed.data;
    res.json({ success: true, data: await activate(key, product, device, name) });
  } catch (err) {
    fail(res, err);
  }
});

licences.post("/deactivate", licenceLimiter, async (req, res) => {
  const parsed = activation.safeParse(req.body ?? {});
  if (!parsed.success) return void invalid(res);
  try {
    await deactivate(parsed.data.key, parsed.data.product, parsed.data.device);
    res.json({ success: true });
  } catch (err) {
    fail(res, err);
  }
});
