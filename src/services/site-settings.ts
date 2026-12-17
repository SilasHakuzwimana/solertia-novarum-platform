import { productImageSources } from "./catalog.service";
import { CURRENCIES, type Rates } from "../site/pricing";
import { background } from "./background";
import { getDbPool, isDatabaseConnected, isDev } from "./database.service";

const memory = new Map<string, unknown>();

export async function readSetting<T>(key: string, fallback: T): Promise<T> {
  if (!isDatabaseConnected()) return (memory.get(key) as T) ?? fallback;
  const { rows } = await getDbPool().query("SELECT value FROM site_settings WHERE key = $1", [key]);
  return rows[0]?.value ?? fallback;
}

/** False when it could not be kept: without a database, memory only counts in development. */
export async function writeSetting(key: string, value: unknown): Promise<boolean> {
  if (!isDatabaseConnected()) {
    memory.set(key, value);
    return isDev();
  }
  await getDbPool().query(
    `INSERT INTO site_settings (key, value) VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = NOW()`,
    [key, JSON.stringify(value)],
  );
  return true;
}

const IMAGE_ID = /\/api\/site\/images\/(\d+)/g;

/** Deletes uploaded pictures that no product or story uses, once a day has passed to save the page that uses them. */
export async function pruneImages() {
  if (!isDatabaseConnected()) return;
  const [products, stories] = await Promise.all([productImageSources(), readSetting("stories", [])]);
  const used = [...(products + JSON.stringify(stories)).matchAll(IMAGE_ID)].map((m) => Number(m[1]));
  await getDbPool().query(
    "DELETE FROM site_images WHERE created_at < NOW() - INTERVAL '1 day' AND NOT (id = ANY($1::int[]))",
    [used],
  );
}

const RATES_URL = process.env.RATES_URL || "https://open.er-api.com/v6/latest/USD"; // updated daily, no key
const HOUR = 3_600_000;

export interface DatedRates {
  rates: Rates;
  /** When the provider published them. */
  date: string;
}
let current: DatedRates | null = null;
let nextCheck = 0;
let checking: Promise<void> | null = null;

async function fetchRates() {
  try {
    const res = await fetch(RATES_URL, { signal: AbortSignal.timeout(10_000) });
    const body: any = await res.json();
    const rates = Object.fromEntries(CURRENCIES.map((c) => [c, Number(body.rates?.[c])])) as Rates;
    if (!Object.values(rates).every((r) => Number.isFinite(r) && r > 0)) throw new Error("incomplete rates");
    current = { rates, date: new Date(body.time_last_update_unix * 1000).toISOString() };
    nextCheck = Date.now() + 12 * HOUR;
    await writeSetting("rates", current);
  } catch (err) {
    console.warn("[rates] not updated:", (err as Error).message);
    nextCheck = Date.now() + HOUR / 4;
    current ??= await readSetting<DatedRates | null>("rates", null).catch(() => null);
  }
}

/** Latest rates, or the last known ones when the provider is unreachable, or null. */
export async function getRates(): Promise<DatedRates | null> {
  if (Date.now() > nextCheck) {
    checking ??= fetchRates().finally(() => (checking = null));
    if (current) background(checking); // nobody waits for a refresh
    else await checking;
  }
  return current;
}
