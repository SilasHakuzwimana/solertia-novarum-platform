import { MemoryStore, rateLimit, type Options, type Store } from "express-rate-limit";
import { getDbPool, isDatabaseConnected } from "../services/database.service";

/** Counts in PostgreSQL, so the limit holds when several instances share the traffic. */
class SharedStore implements Store {
  private memory = new MemoryStore(); // while the database is down
  private windowMs = 0;
  constructor(public prefix: string) {}

  init(options: Options) {
    this.windowMs = options.windowMs;
    this.memory.init(options);
  }
  async increment(key: string) {
    if (!isDatabaseConnected()) return this.memory.increment(key);
    const db = getDbPool();
    const { rows } = await db.query(
      `INSERT INTO rate_limits AS r (key, hits, resets_at) VALUES ($1, 1, $2)
       ON CONFLICT (key) DO UPDATE SET
         hits = CASE WHEN r.resets_at < NOW() THEN 1 ELSE r.hits + 1 END,
         resets_at = CASE WHEN r.resets_at < NOW() THEN $2 ELSE r.resets_at END
       RETURNING hits, resets_at`,
      [this.prefix + key, new Date(Date.now() + this.windowMs)],
    );
    if (rows[0].hits === 1) await db.query("DELETE FROM rate_limits WHERE resets_at < NOW()");
    return { totalHits: rows[0].hits, resetTime: rows[0].resets_at };
  }
  async decrement(key: string) {
    if (!isDatabaseConnected()) return this.memory.decrement(key);
    await getDbPool().query("UPDATE rate_limits SET hits = hits - 1 WHERE key = $1", [this.prefix + key]);
  }
  async resetKey(key: string) {
    if (!isDatabaseConnected()) return this.memory.resetKey(key);
    await getDbPool().query("DELETE FROM rate_limits WHERE key = $1", [this.prefix + key]);
  }
}

const limiter = (minutes: number, limit: number, error: string, store?: Store) =>
  rateLimit({
    windowMs: minutes * 60_000,
    limit,
    store,
    passOnStoreError: true, // a database hiccup must not lose a visitor's message
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { success: false, error },
  });

// Generous, because a whole school or class often shares one IP address.
export const submissionLimiter = limiter(
  60,
  40,
  "Too many requests from this network. Please try again later, or WhatsApp us on +250 783 749 019.",
  new SharedStore("form:"),
);
/** A ceiling on everything, far above what the site itself asks for. Each instance counts its own. */
export const apiLimiter = limiter(15, 1500, "Too many requests from this network. Please try again later.");
export const authLimiter = limiter(
  15,
  30,
  "Too many attempts. Please wait 15 minutes and try again.",
  new SharedStore("auth:"),
);

/** Apps activating licence keys. Keys cannot be guessed, but this keeps anyone from trying. */
export const licenceLimiter = limiter(
  15,
  120,
  "Too many licence checks from this network. Please try again in 15 minutes.",
  new SharedStore("licence:"),
);
