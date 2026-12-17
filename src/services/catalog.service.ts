// Products: one row each, read through a short cache so busy pages do not each ask the database.
import { builtInProduct, catalogEntries, defaultEntry, toListing, toPublic, type ProductEntry } from "../site/catalog";
import { getDbPool, isDatabaseConnected, isDev } from "./database.service";

/** A product as the dashboard edits it: with the version its save must match. 0 means not stored yet. */
export interface StoredProduct extends ProductEntry {
  version: number;
}

type Row = StoredProduct & { position: number };

const CACHE_MS = 30_000;
let cache: { until: number; rows: Promise<Row[]> } | null = null;
/** Without a database, in development only. */
const memory: Row[] = [];

const fromRow = (r: any): Row => ({
  slug: r.slug,
  position: r.position,
  status: r.status,
  link: r.link,
  category: r.category,
  ...(r.details ? { details: r.details } : {}),
  downloads: r.downloads ?? [],
  notes: r.notes ?? "",
  pricing: { model: r.price_model, price: r.price, seats: r.seats },
  version: r.version,
});

async function stored(): Promise<Row[]> {
  if (!isDatabaseConnected()) return [...memory].sort((a, b) => a.position - b.position);
  if (cache && cache.until > Date.now()) return cache.rows;
  const rows = getDbPool()
    .query("SELECT * FROM products ORDER BY position, slug")
    .then((r) => r.rows.map(fromRow));
  cache = { until: Date.now() + CACHE_MS, rows };
  rows.catch(() => (cache = null));
  return rows;
}
const forget = () => void (cache = null);

/** Every product in order, including those in content.ts that were never changed. */
export async function readCatalog(): Promise<StoredProduct[]> {
  const rows = await stored();
  return catalogEntries<StoredProduct>(
    rows.map(({ position: _, ...p }) => p),
    (p) => ({ ...defaultEntry(p), version: 0 }),
  );
}

/** The product a visitor may ask about or download, or null when it is unknown or hidden. */
export async function findProduct(slug: string) {
  const entry = (await readCatalog()).find((e) => e.slug === slug);
  const listing = entry && toListing(toPublic(entry));
  return listing ? { ...listing, entry: entry! } : null;
}

export type SaveResult =
  | { ok: true; product: StoredProduct }
  | { ok: false; status: 404 | 409 | 503; error: string };

const UNAVAILABLE = { ok: false, status: 503, error: "The database is unavailable. Nothing was saved." } as const;
const CONFLICT = {
  ok: false,
  status: 409,
  error: "Someone else changed this product while you were editing. Copy your changes, reload, and try again.",
} as const;
const taken = (slug: string) =>
  ({ ok: false, status: 409, error: `Another product already uses the address /products/${slug}.` }) as const;

/** Adds a product written in the dashboard, at the end of the list. */
export async function createProduct(entry: ProductEntry): Promise<SaveResult> {
  if (builtInProduct(entry.slug)) return taken(entry.slug);
  if (!isDatabaseConnected()) {
    if (!isDev()) return UNAVAILABLE;
    if (memory.some((r) => r.slug === entry.slug)) return taken(entry.slug);
    const row = { ...entry, version: 1, position: memory.length };
    memory.push(row);
    return { ok: true, product: row };
  }
  try {
    const { rows } = await getDbPool().query(
      `INSERT INTO products (slug, position, status, link, category, details, downloads, notes, price_model, price, seats)
       VALUES ($1, (SELECT COALESCE(MAX(position) + 1, 0) FROM products), $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        entry.slug,
        entry.status,
        entry.link,
        entry.category,
        entry.details ?? null,
        JSON.stringify(entry.downloads),
        entry.notes,
        entry.pricing.model,
        entry.pricing.price,
        entry.pricing.seats,
      ],
    );
    return { ok: true, product: fromRow(rows[0]) };
  } catch (err: any) {
    if (err.code === "23505") return taken(entry.slug);
    throw err;
  } finally {
    forget();
  }
}

/**
 * Saves a product only if nobody saved it since `version` was read.
 * A product from content.ts that was never stored has version 0, and gets its row now.
 */
export async function updateProduct(slug: string, entry: ProductEntry, version: number): Promise<SaveResult> {
  const builtIn = builtInProduct(slug);
  const next: ProductEntry = builtIn ? { ...entry, slug, details: undefined } : entry;
  if (next.slug !== slug && builtInProduct(next.slug)) return taken(next.slug);
  if (!isDatabaseConnected()) {
    if (!isDev()) return UNAVAILABLE;
    let row = memory.find((r) => r.slug === slug);
    if (!row && builtIn && version === 0) memory.push((row = { ...next, version: 0, position: memory.length }));
    if (!row) return { ok: false, status: 404, error: "This product no longer exists." };
    if (row.version !== version) return CONFLICT;
    if (next.slug !== slug && memory.some((r) => r.slug === next.slug)) return taken(next.slug);
    Object.assign(row, next, { version: version + 1 });
    return { ok: true, product: row };
  }
  const client = await getDbPool().connect();
  try {
    await client.query("BEGIN");
    if (builtIn && version === 0)
      await client.query(
        `INSERT INTO products (slug, position, category, version)
         VALUES ($1, (SELECT COALESCE(MAX(position) + 1, 0) FROM products), $2, 0)
         ON CONFLICT (slug) DO NOTHING`,
        [slug, builtIn.category],
      );
    if (next.slug !== slug) {
      // Downloads counted so far stay with the product
      await client.query("UPDATE download_counts SET product_slug = $1 WHERE product_slug = $2", [next.slug, slug]);
    }
    const { rows } = await client.query(
      `UPDATE products SET slug = $1, status = $2, link = $3, category = $4, details = $5, downloads = $6, notes = $7,
              price_model = $10, price = $11, seats = $12, version = version + 1, updated_at = NOW()
       WHERE slug = $8 AND version = $9 RETURNING *`,
      [
        next.slug,
        next.status,
        next.link,
        next.category,
        next.details ?? null,
        JSON.stringify(next.downloads),
        next.notes,
        slug,
        version,
        next.pricing.model,
        next.pricing.price,
        next.pricing.seats,
      ],
    );
    if (!rows[0]) {
      await client.query("ROLLBACK");
      const exists = await client.query("SELECT 1 FROM products WHERE slug = $1", [slug]);
      return exists.rowCount ? CONFLICT : { ok: false, status: 404, error: "This product no longer exists." };
    }
    await client.query("COMMIT");
    return { ok: true, product: fromRow(rows[0]) };
  } catch (err: any) {
    await client.query("ROLLBACK").catch(() => {});
    if (err.code === "23505") return taken(next.slug);
    throw err;
  } finally {
    client.release();
    forget();
  }
}

/** Products written in the code cannot be deleted, only hidden. */
export async function deleteProduct(slug: string): Promise<boolean | null> {
  if (builtInProduct(slug)) return false;
  if (!isDatabaseConnected()) {
    if (!isDev()) return null;
    const i = memory.findIndex((r) => r.slug === slug);
    if (i >= 0) memory.splice(i, 1);
    return i >= 0;
  }
  try {
    const { rowCount } = await getDbPool().query("DELETE FROM products WHERE slug = $1", [slug]);
    await getDbPool().query("DELETE FROM download_counts WHERE product_slug = $1", [slug]);
    return Boolean(rowCount);
  } finally {
    forget();
  }
}

/** Puts products in the given order. Products left out keep their place after those named. */
export async function reorderProducts(slugs: string[]): Promise<boolean> {
  if (!isDatabaseConnected()) {
    if (!isDev()) return false;
    for (const r of memory) r.position = slugs.includes(r.slug) ? slugs.indexOf(r.slug) : slugs.length + r.position;
    for (const [i, slug] of slugs.entries()) {
      const p = builtInProduct(slug);
      if (p && !memory.some((r) => r.slug === slug)) memory.push({ ...defaultEntry(p), version: 0, position: i });
    }
    return true;
  }
  const client = await getDbPool().connect();
  try {
    await client.query("BEGIN");
    // Products from the code need a row to keep a place
    for (const slug of slugs.filter((s) => builtInProduct(s)))
      await client.query(
        "INSERT INTO products (slug, category, version) VALUES ($1, $2, 0) ON CONFLICT (slug) DO NOTHING",
        [slug, builtInProduct(slug)!.category],
      );
    await client.query(
      `UPDATE products p SET position = CASE WHEN t.n IS NULL THEN $2 + p.position ELSE t.n - 1 END
       FROM products q LEFT JOIN unnest($1::text[]) WITH ORDINALITY AS t(s, n) ON t.s = q.slug
       WHERE p.slug = q.slug`,
      [slugs, slugs.length],
    );
    await client.query("COMMIT");
    return true;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
    forget();
  }
}

const BOT = /bot|crawl|spider|slurp|preview|monitor|curl|wget|python|httpclient/i;

/** One more download of a file today. Robots and link previews do not count. */
export async function countDownload(slug: string, fileId: string, userAgent = "") {
  if (!isDatabaseConnected() || !userAgent || BOT.test(userAgent)) return;
  await getDbPool().query(
    `INSERT INTO download_counts (product_slug, file_id, day, count) VALUES ($1, $2, CURRENT_DATE, 1)
     ON CONFLICT (product_slug, file_id, day) DO UPDATE SET count = download_counts.count + 1`,
    [slug, fileId],
  );
}

/** Downloads per file: in the last 30 days, and ever. */
export async function downloadCounts(): Promise<Record<string, Record<string, { recent: number; total: number }>>> {
  if (!isDatabaseConnected()) return {};
  const { rows } = await getDbPool().query(
    `SELECT product_slug, file_id, SUM(count)::int AS total,
            COALESCE(SUM(count) FILTER (WHERE day > CURRENT_DATE - 30), 0)::int AS recent
     FROM download_counts GROUP BY product_slug, file_id`,
  );
  const out: Record<string, Record<string, { recent: number; total: number }>> = {};
  for (const r of rows) (out[r.product_slug] ??= {})[r.file_id] = { recent: r.recent, total: r.total };
  return out;
}

/** Pictures any product uses, so unused uploads can be deleted. */
export async function productImageSources(): Promise<string> {
  return JSON.stringify((await readCatalog()).map((p) => p.details?.image?.src ?? ""));
}
