// Orders paid by mobile money or bank transfer, the licence keys they pay for, and device activations.
// Everything here needs the database: money and keys are never kept only in memory.
import type { PoolClient } from "pg";
import { PAYMENT_METHODS, isPaid, type PaymentDetails } from "../site/catalog";
import { MESSAGES } from "../site/checks";
import { findProduct } from "./catalog.service";
import { getDbPool, isDatabaseConnected } from "./database.service";
import { hashKey, keyHint, newLicenceKey, orderReference, signLicence } from "./licence.service";
import { FINAL, depositStatus, isMobileMethod, pawapayConfig, requestDeposit } from "./pawapay.service";
import { readSetting } from "./site-settings";

export class SaleError extends Error {
  constructor(
    public status: number,
    message: string,
    /** For the form field it concerns, or for apps: invalid, revoked, expired, device-limit. */
    public field?: string,
  ) {
    super(message);
  }
}
const unavailable = () => new SaleError(503, "Orders are unavailable just now. Please call or WhatsApp +250 783 749 019.");

async function inTransaction<T>(work: (db: PoolClient) => Promise<T>): Promise<T> {
  if (!isDatabaseConnected()) throw unavailable();
  const db = await getDbPool().connect();
  try {
    await db.query("BEGIN");
    const result = await work(db);
    await db.query("COMMIT");
    return result;
  } catch (err) {
    await db.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    db.release();
  }
}

export interface OrderInput {
  product: string;
  fullName: string;
  email: string;
  phone: string;
  organization: string;
  quantity: number;
  method: string;
  renew: string;
  locale: string;
}

/** Records an order and says where to pay. Prices come from the product, never from the visitor. */
export async function createOrder(v: OrderInput) {
  if (!isDatabaseConnected()) throw unavailable();
  const product = await findProduct(v.product);
  if (!product || product.status !== "available" || !isPaid(product.pricing))
    throw new SaleError(400, MESSAGES.notForSale, "product");
  // Mobile money goes through pawaPay when it is set up; otherwise customers pay into the accounts staff gave
  const automatic = isMobileMethod(v.method) && pawapayConfig() !== null;
  const payment = await readSetting<PaymentDetails>("payment", {});
  const where = automatic ? "" : payment[v.method as keyof PaymentDetails];
  if (!automatic && !where) throw new SaleError(400, MESSAGES.method, "method");
  if (automatic && !v.phone.replace(/\D/g, "").startsWith("250")) throw new SaleError(400, MESSAGES.momoPhone, "phone");

  let renews: { id: number; seats: number } | null = null;
  if (v.renew) {
    const { rows } = await getDbPool().query(
      `SELECT id, seats FROM licences
       WHERE key_hash = $1 AND product_slug = $2 AND status = 'active' AND expires_at IS NOT NULL`,
      [hashKey(v.renew), product.slug],
    );
    if (!rows[0] || product.pricing.model !== "yearly") throw new SaleError(400, MESSAGES.renewKey, "renew");
    renews = rows[0];
  }

  const { price, model } = product.pricing;
  for (let attempt = 0; ; attempt++) {
    try {
      const { rows } = await getDbPool().query(
        `INSERT INTO orders (reference, product_slug, product_name, model, quantity, unit_price, amount, seats, method,
                             full_name, email, phone, organization, locale, renews_licence_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING *`,
        [
          orderReference(),
          product.slug,
          product.name,
          model,
          v.quantity,
          price,
          price * v.quantity,
          renews?.seats ?? product.pricing.seats,
          v.method,
          v.fullName,
          v.email,
          v.phone || null,
          v.organization || null,
          v.locale,
          renews?.id ?? null,
        ],
      );
      return { order: rows[0], payTo: where ?? "", automatic };
    } catch (err: any) {
      // Two orders drew the same reference: draw again
      if (err.code !== "23505" || attempt >= 4) throw err;
    }
  }
}

/** The ways to pay a visitor can choose, and which of them pawaPay collects without staff. */
export async function paymentMethods() {
  const payment = await readSetting<PaymentDetails>("payment", {});
  const automatic = pawapayConfig() !== null;
  return PAYMENT_METHODS.filter((m) => payment[m.id] || (automatic && isMobileMethod(m.id))).map((m) => ({
    id: m.id,
    automatic: automatic && isMobileMethod(m.id),
  }));
}

/** Sends the PIN prompt to the order's phone. Each try is a deposit of its own. */
export async function startDeposit(order: { id: number; reference: string; method: string; phone: string; amount: number }) {
  if (!isMobileMethod(order.method)) throw new SaleError(409, "This order is not paid by mobile money.");
  const answer = await requestDeposit({ method: order.method, phone: order.phone, amount: order.amount, reference: order.reference });
  await getDbPool().query(
    `INSERT INTO deposits (id, order_id, provider, phone, amount, status, failure_code)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [answer.depositId, order.id, order.method, order.phone.replace(/\D/g, ""), order.amount, answer.status, answer.failureCode ?? null],
  );
  return answer;
}

export type Confirmed = Awaited<ReturnType<typeof confirmPayment>>;

/**
 * Asks pawaPay how a deposit ended and records it. When the money arrived in full, the order is
 * confirmed and returned, once: a callback and a visitor's page asking at the same moment cannot both get it.
 */
export async function refreshDeposit(depositId: string): Promise<{ status: string; failureCode: string | null; confirmed: Confirmed | null }> {
  if (!isDatabaseConnected()) throw unavailable();
  const { rows } = await getDbPool().query(
    `SELECT d.*, o.status AS order_status, o.amount AS order_amount FROM deposits d JOIN orders o ON o.id = d.order_id WHERE d.id = $1`,
    [depositId],
  );
  const deposit = rows[0];
  if (!deposit) throw new SaleError(404, "Not found");
  if (FINAL.includes(deposit.status) && deposit.status !== "COMPLETED")
    return { status: deposit.status, failureCode: deposit.failure_code, confirmed: null };

  const state = await depositStatus(depositId);
  let status = state.status ?? deposit.status;
  let failureCode = state.failureCode ?? null;
  if (!state.found) {
    // Never received. Right after asking, pawaPay may not list it yet
    const age = Date.now() - new Date(deposit.created_at).getTime();
    if (deposit.status !== "UNKNOWN" && age < 120_000) return { status: deposit.status, failureCode: null, confirmed: null };
    status = "FAILED";
    failureCode = deposit.failure_code ?? "UNKNOWN_ERROR";
  }
  const paidInFull = status === "COMPLETED" && state.currency === "RWF" && state.amount === Number(deposit.amount);
  if (status === "COMPLETED" && !paidInFull) {
    // Never release keys for a different amount; staff look at it
    console.error(`[pawapay] deposit ${depositId} completed with ${state.amount} ${state.currency}, expected ${deposit.amount} RWF`);
    status = "IN_RECONCILIATION";
  }
  await getDbPool().query(
    `UPDATE deposits SET status = $2, failure_code = $3, provider_transaction_id = COALESCE($4, provider_transaction_id),
            checked_at = NOW(), updated_at = NOW() WHERE id = $1`,
    [depositId, status, failureCode, state.providerTransactionId ?? null],
  );

  let confirmed: Confirmed | null = null;
  if (paidInFull && deposit.order_status === "awaiting-payment")
    confirmed = await confirmPayment(deposit.order_id, state.providerTransactionId || depositId, "pawaPay").catch((err) => {
      if (err instanceof SaleError && err.status === 409) return null; // confirmed by the other request
      throw err;
    });
  return { status, failureCode, confirmed };
}

/**
 * Where a visitor's order stands, for the page waiting on their phone. Asks pawaPay again
 * at most every few seconds, so the page works even when the callback cannot reach us.
 */
export async function orderPayment(reference: string) {
  if (!isDatabaseConnected()) throw unavailable();
  const { rows } = await getDbPool().query(
    `SELECT o.status AS order_status, d.id, d.status, d.failure_code, d.checked_at
     FROM orders o LEFT JOIN LATERAL (SELECT * FROM deposits WHERE order_id = o.id ORDER BY created_at DESC LIMIT 1) d ON TRUE
     WHERE o.reference = $1`,
    [reference.toUpperCase()],
  );
  const row = rows[0];
  if (!row) throw new SaleError(404, "Not found");
  let deposit = row.id ? { status: row.status as string, failureCode: row.failure_code as string | null } : null;
  let confirmed: Confirmed | null = null;
  const stale = row.id && Date.now() - new Date(row.checked_at).getTime() > 4000;
  if (row.order_status === "awaiting-payment" && stale && !(FINAL.includes(row.status) && row.status !== "COMPLETED")) {
    const fresh = await refreshDeposit(row.id).catch((err) => {
      console.error("[pawapay] status check:", (err as Error).message);
      return null;
    });
    if (fresh) {
      deposit = { status: fresh.status, failureCode: fresh.failureCode };
      confirmed = fresh.confirmed;
    }
  }
  return { status: confirmed ? "paid" : (row.order_status as string), deposit, confirmed };
}

/**
 * For staff: asks pawaPay about the order's latest deposit now, for a customer who closed the page
 * before it confirmed while the callback did not reach us.
 */
export async function checkOrderPayment(orderId: number) {
  if (!isDatabaseConnected()) throw unavailable();
  const { rows } = await getDbPool().query(
    "SELECT id FROM deposits WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1",
    [orderId],
  );
  if (!rows[0]) throw new SaleError(409, "This order has no mobile money payment to check.");
  return refreshDeposit(rows[0].id);
}

/** Another PIN prompt, after the last one failed. */
export async function retryDeposit(reference: string) {
  if (!isDatabaseConnected()) throw unavailable();
  const { rows } = await getDbPool().query(
    `SELECT o.*, (SELECT status FROM deposits WHERE order_id = o.id ORDER BY created_at DESC LIMIT 1) AS last
     FROM orders o WHERE o.reference = $1`,
    [reference.toUpperCase()],
  );
  const order = rows[0];
  if (!order) throw new SaleError(404, "Not found");
  if (order.status !== "awaiting-payment") throw new SaleError(409, "This order was already confirmed or cancelled.");
  if (order.last && !["FAILED", "REJECTED"].includes(order.last))
    throw new SaleError(409, "The last payment request is still waiting for an answer.");
  return startDeposit(order);
}

const ORDER_FIELDS = `o.*, COALESCE((
  SELECT json_agg(json_build_object('id', l.id, 'hint', l.key_hint, 'expires', l.expires_at, 'status', l.status) ORDER BY l.id)
  FROM licences l WHERE l.order_id = o.id), '[]') AS licences,
  (SELECT key_hint FROM licences WHERE id = o.renews_licence_id) AS renews_hint,
  (SELECT json_build_object('status', d.status, 'failureCode', d.failure_code, 'transaction', d.provider_transaction_id, 'tries',
          (SELECT COUNT(*) FROM deposits WHERE order_id = o.id))
   FROM deposits d WHERE d.order_id = o.id ORDER BY d.created_at DESC LIMIT 1) AS deposit`;

/** Newest first. `q` finds a reference, name, email or phone number. */
export async function listOrders({ status = "", q = "", limit = 50, offset = 0 }) {
  if (!isDatabaseConnected()) return { orders: [], total: 0 };
  const params: unknown[] = [];
  const where: string[] = [];
  if (status) where.push(`o.status = $${params.push(status)}`);
  if (q.trim())
    where.push(
      `(o.reference ILIKE $${params.push(`%${q.trim()}%`)} OR o.email ILIKE $${params.length} OR o.full_name ILIKE $${params.length} OR o.phone ILIKE $${params.length})`,
    );
  const filter = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const [{ rows }, count] = await Promise.all([
    getDbPool().query(
      `SELECT ${ORDER_FIELDS} FROM orders o ${filter} ORDER BY o.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset],
    ),
    getDbPool().query(`SELECT COUNT(*)::int AS n FROM orders o ${filter}`, params),
  ]);
  return { orders: rows, total: count.rows[0].n };
}

const YEAR = "INTERVAL '1 year'";

/**
 * Records the payment and issues the keys, or renews the key the order was for.
 * The keys are returned once: only their hashes are kept.
 */
export async function confirmPayment(id: number, paymentReference: string, by: string) {
  return inTransaction(async (db) => {
    const { rows } = await db.query("SELECT * FROM orders WHERE id = $1 FOR UPDATE", [id]);
    const order = rows[0];
    if (!order) throw new SaleError(404, "This order no longer exists.");
    if (order.status !== "awaiting-payment") throw new SaleError(409, "This order was already confirmed or cancelled.");

    const keys: string[] = [];
    let renewed: { hint: string; expires: string } | null = null;
    if (order.renews_licence_id) {
      // A year from the old end date, or from today if it already ended
      const { rows: done } = await db.query(
        `UPDATE licences SET expires_at = GREATEST(expires_at, NOW()) + ${YEAR}, updated_at = NOW()
         WHERE id = $1 RETURNING key_hint, expires_at`,
        [order.renews_licence_id],
      );
      if (!done[0]) throw new SaleError(409, "The licence this order renews was deleted. Cancel the order and issue a key by hand.");
      renewed = { hint: done[0].key_hint, expires: done[0].expires_at };
    } else {
      for (let i = 0; i < order.quantity; i++) {
        const key = newLicenceKey();
        keys.push(key);
        await db.query(
          `INSERT INTO licences (key_hash, key_hint, order_id, product_slug, email, seats, expires_at)
           VALUES ($1, $2, $3, $4, $5, $6, ${order.model === "yearly" ? `NOW() + ${YEAR}` : "NULL"})`,
          [hashKey(key), keyHint(key), order.id, order.product_slug, order.email, order.seats],
        );
      }
    }
    const { rows: paid } = await db.query(
      `UPDATE orders SET status = 'paid', payment_reference = $2, confirmed_by = $3, confirmed_at = NOW(), updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [id, paymentReference, by],
    );
    const { rows: issued } = await db.query("SELECT expires_at FROM licences WHERE order_id = $1 LIMIT 1", [id]);
    return { order: paid[0], keys, renewed, expires: issued[0]?.expires_at ?? null };
  });
}

export async function cancelOrder(id: number, by: string) {
  if (!isDatabaseConnected()) throw unavailable();
  const { rows } = await getDbPool().query(
    `UPDATE orders SET status = 'cancelled', confirmed_by = $2, confirmed_at = NOW(), updated_at = NOW()
     WHERE id = $1 AND status = 'awaiting-payment' RETURNING *`,
    [id, by],
  );
  if (!rows[0]) throw new SaleError(409, "Only an order awaiting payment can be cancelled.");
  return rows[0];
}

const LICENCE_FIELDS = `l.*, o.reference, o.full_name, COALESCE((
  SELECT json_agg(json_build_object('id', d.device_id, 'name', d.name, 'activated', d.activated_at, 'seen', d.last_seen_at) ORDER BY d.activated_at)
  FROM licence_devices d WHERE d.licence_id = l.id), '[]') AS devices`;

/** `q` finds a whole key, the last characters of one, an email address or a product. */
export async function listLicences({ q = "", limit = 50, offset = 0 }) {
  if (!isDatabaseConnected()) return { licences: [], total: 0 };
  const words = q.trim();
  const params: unknown[] = [];
  const filter = words
    ? `WHERE l.key_hash = $${params.push(hashKey(words))} OR l.key_hint = $${params.push(words.toUpperCase().slice(-4))}
         OR l.email ILIKE $${params.push(`%${words}%`)} OR l.product_slug ILIKE $${params.length} OR o.reference ILIKE $${params.length}`
    : "";
  const from = "FROM licences l LEFT JOIN orders o ON o.id = l.order_id";
  const [{ rows }, count] = await Promise.all([
    getDbPool().query(
      `SELECT ${LICENCE_FIELDS} ${from} ${filter} ORDER BY l.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset],
    ),
    getDbPool().query(`SELECT COUNT(*)::int AS n ${from} ${filter}`, params),
  ]);
  return { licences: rows, total: count.rows[0].n };
}

export type LicenceAction = "revoke" | "restore" | "extend" | "reset";

export async function changeLicence(id: number, action: LicenceAction) {
  return inTransaction(async (db) => {
    const sql: Record<LicenceAction, string> = {
      revoke: "UPDATE licences SET status = 'revoked', updated_at = NOW() WHERE id = $1 RETURNING *",
      restore: "UPDATE licences SET status = 'active', updated_at = NOW() WHERE id = $1 RETURNING *",
      extend: `UPDATE licences SET expires_at = GREATEST(expires_at, NOW()) + ${YEAR}, updated_at = NOW()
               WHERE id = $1 AND expires_at IS NOT NULL RETURNING *`,
      reset: "UPDATE licences SET updated_at = NOW() WHERE id = $1 RETURNING *",
    };
    const { rows } = await db.query(sql[action], [id]);
    if (!rows[0])
      throw new SaleError(action === "extend" ? 409 : 404, action === "extend" ? "Only yearly licences can be extended." : "This licence no longer exists.");
    if (action === "reset") await db.query("DELETE FROM licence_devices WHERE licence_id = $1", [id]);
    return rows[0];
  });
}

export async function removeDevice(id: number, device: string) {
  if (!isDatabaseConnected()) throw unavailable();
  const { rowCount } = await getDbPool().query("DELETE FROM licence_devices WHERE licence_id = $1 AND device_id = $2", [id, device]);
  if (!rowCount) throw new SaleError(404, "This device is no longer activated.");
}

/** A new key for a lost one: the old key stops working and its devices must activate again. */
export async function replaceKey(id: number) {
  return inTransaction(async (db) => {
    const key = newLicenceKey();
    const { rows } = await db.query(
      `UPDATE licences SET key_hash = $2, key_hint = $3, updated_at = NOW() WHERE id = $1
       RETURNING licences.*, (SELECT locale FROM orders WHERE id = licences.order_id) AS locale,
                 (SELECT full_name FROM orders WHERE id = licences.order_id) AS full_name,
                 (SELECT product_name FROM orders WHERE id = licences.order_id) AS product_name`,
      [id, hashKey(key), keyHint(key)],
    );
    if (!rows[0]) throw new SaleError(404, "This licence no longer exists.");
    await db.query("DELETE FROM licence_devices WHERE licence_id = $1", [id]);
    return { licence: rows[0], key };
  });
}

/**
 * Activates a key on one device, or refreshes a device already activated, and signs a licence file for it.
 * Errors carry a code apps can act on: invalid, revoked, expired or device-limit.
 */
export async function activate(key: string, product: string, device: string, name: string) {
  return inTransaction(async (db) => {
    const { rows } = await db.query("SELECT * FROM licences WHERE key_hash = $1 AND product_slug = $2 FOR UPDATE", [
      hashKey(key),
      product,
    ]);
    const licence = rows[0];
    if (!licence) throw new SaleError(404, "This licence key is not valid for this product.", "invalid");
    if (licence.status !== "active") throw new SaleError(403, "This licence key was cancelled.", "revoked");
    if (licence.expires_at && new Date(licence.expires_at) < new Date())
      throw new SaleError(403, "This licence has expired. Renew it to keep using the product.", "expired");

    const seen = await db.query(
      "UPDATE licence_devices SET last_seen_at = NOW(), name = $3 WHERE licence_id = $1 AND device_id = $2",
      [licence.id, device, name],
    );
    if (!seen.rowCount) {
      const { rows: used } = await db.query("SELECT COUNT(*)::int AS n FROM licence_devices WHERE licence_id = $1", [licence.id]);
      if (used[0].n >= licence.seats)
        throw new SaleError(
          409,
          `This key is already in use on ${licence.seats} device${licence.seats === 1 ? "" : "s"}. Deactivate one, or ask us to reset the key.`,
          "device-limit",
        );
      await db.query("INSERT INTO licence_devices (licence_id, device_id, name) VALUES ($1, $2, $3)", [licence.id, device, name]);
    }
    const { rows: count } = await db.query("SELECT COUNT(*)::int AS n FROM licence_devices WHERE licence_id = $1", [licence.id]);
    return {
      licence: signLicence({
        licence: licence.id,
        key: licence.key_hint,
        product,
        device,
        model: licence.expires_at ? "yearly" : "one-time",
        seats: licence.seats,
        expires: licence.expires_at ? new Date(licence.expires_at).toISOString() : null,
      }),
      expires: licence.expires_at,
      seats: licence.seats,
      devices: count[0].n,
    };
  });
}

/** Frees the device's place, so the key can move to another computer. */
export async function deactivate(key: string, product: string, device: string) {
  if (!isDatabaseConnected()) throw unavailable();
  const { rowCount } = await getDbPool().query(
    `DELETE FROM licence_devices d USING licences l
     WHERE d.licence_id = l.id AND l.key_hash = $1 AND l.product_slug = $2 AND d.device_id = $3`,
    [hashKey(key), product, device],
  );
  if (!rowCount) throw new SaleError(404, "This device is not activated with this key.", "invalid");
}
