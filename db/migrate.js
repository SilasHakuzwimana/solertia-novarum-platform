import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import pg from "pg";
import dotenv from "dotenv";

const here = path.dirname(fileURLToPath(import.meta.url));
const MIGRATION_LOCK = 157162866; // any constant shared by all instances

/** Hosted Postgres needs SSL, a local one usually has none. DATABASE_SSL overrides. */
export function poolConfig() {
  dotenv.config({ quiet: true });
  const { DATABASE_URL, DATABASE_SSL, DATABASE_CA, NODE_ENV } = process.env;
  const ssl = DATABASE_SSL ? DATABASE_SSL === "true" : NODE_ENV === "production";
  const base = DATABASE_URL
    ? { connectionString: DATABASE_URL }
    : {
        user: process.env.DB_USER || "solvertia",
        password: process.env.DB_PASSWORD,
        host: process.env.DB_HOST || "localhost",
        port: parseInt(process.env.DB_PORT || "5432"),
        database: process.env.DB_NAME || "solvertia_db",
      };
  return {
    ...base,
    connectionTimeoutMillis: 5000,
    // With the provider's certificate, the server also proves who it is
    ssl: ssl ? (DATABASE_CA ? { ca: DATABASE_CA.replace(/\\n/g, "\n") } : { rejectUnauthorized: false }) : false,
  };
}

/**
 * Applies every migration in db/migrations that has not run yet, all or none. Safe to call on each boot.
 * The lock belongs to the transaction, so it also works through a connection pooler.
 */
export async function runMigrations(pool) {
  const dir = path.join(here, "migrations");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  const pending = async (db) => {
    const { rows } = await db.query("SELECT name FROM migrations");
    const done = new Set(rows.map((r) => r.name));
    return files.filter((f) => !done.has(f));
  };
  const { rows } = await pool.query("SELECT to_regclass('migrations') IS NOT NULL AS started");
  if (rows[0].started && !(await pending(pool)).length) return;

  const client = await pool.connect();
  let current = "";
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock($1)", [MIGRATION_LOCK]);
    await client.query(`
      CREATE TABLE IF NOT EXISTS migrations (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`);
    const applied = await pending(client);
    for (current of applied) {
      await client.query(fs.readFileSync(path.join(dir, current), "utf8"));
      await client.query("INSERT INTO migrations (name) VALUES ($1)", [current]);
    }
    current = "";
    await client.query("COMMIT");
    for (const file of applied) console.log(`[db] applied ${file}`);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw current ? new Error(`Migration ${current} failed: ${err.message}`) : err;
  } finally {
    client.release();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pool = new pg.Pool(poolConfig());
  runMigrations(pool)
    .then(() => console.log("[db] migrations up to date"))
    .catch((err) => {
      console.error("[db]", err.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
