import pg from "pg";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { poolConfig, runMigrations } from "../../db/migrate.js";

dotenv.config({ quiet: true });

let pool: pg.Pool | null = null;
let connected = false;
const RETRY_MS = 30_000;

export interface AdminUser {
  id: number;
  username: string;
  email: string;
  password_hash: string;
  is_verified: boolean;
  is_active: boolean;
}

// Used only while PostgreSQL is unreachable.
export const memory: Record<"partnerships" | "applications" | "leads", any[]> = {
  partnerships: [],
  applications: [],
  leads: [],
};
export const inMemoryAnnouncements: any[] = [];
export const inMemoryAdminUsers: AdminUser[] = [];

export const isDev = () => process.env.NODE_ENV === "development";
export const isDatabaseConnected = () => connected;

function firstAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return null;
  return {
    email,
    username: process.env.ADMIN_USERNAME || "admin",
    password_hash: bcrypt.hashSync(password, 12),
  };
}

export function getDbPool(): pg.Pool {
  if (!pool) {
    pool = new pg.Pool(poolConfig());
    pool.on("error", (err) =>
      console.error("[db] idle client error:", err.message),
    );
  }
  return pool;
}

async function seedFirstAdmin(db: pg.Pool) {
  const { rows } = await db.query("SELECT 1 FROM admin_users LIMIT 1");
  if (rows.length) return;
  const admin = firstAdmin();
  if (!admin) {
    console.warn(
      "[db] No admin exists. Set ADMIN_EMAIL and ADMIN_PASSWORD, then restart to create one.",
    );
    return;
  }
  await db.query(
    `INSERT INTO admin_users (username, email, password_hash, is_verified, is_active)
     VALUES ($1, $2, $3, true, true)`,
    [admin.username, admin.email, admin.password_hash],
  );
  console.log("[db] First admin created from ADMIN_EMAIL / ADMIN_PASSWORD.");
}

/** Connects and migrates. If PostgreSQL is down the site stays up and we keep retrying. */
export async function initDatabase(retry = true): Promise<void> {
  try {
    const db = getDbPool();
    await runMigrations(db);
    await seedFirstAdmin(db);
    connected = true;
    console.log("[db] connected");
  } catch (error) {
    connected = false;
    console.warn("[db] unavailable:", (error as Error).message);
    if (!inMemoryAdminUsers.length) {
      const admin = firstAdmin();
      if (admin)
        inMemoryAdminUsers.push({
          id: 1,
          ...admin,
          is_verified: true,
          is_active: true,
        });
    }
    if (retry) setTimeout(() => initDatabase(), RETRY_MS).unref();
  }
}
