import crypto from "crypto";
import {
  getDbPool,
  inMemoryAdminUsers,
  isDatabaseConnected,
  type AdminUser,
} from "./database.service";

const SESSION_MS = 24 * 60 * 60 * 1000;
const sha256 = (v: string) => crypto.createHash("sha256").update(v).digest("hex");
export const newToken = () => crypto.randomBytes(32).toString("hex");

export interface Session {
  userId: number;
  username: string;
  email: string;
  expires: Date;
}

export async function findAdmin(email: string): Promise<AdminUser | null> {
  if (!isDatabaseConnected())
    return inMemoryAdminUsers.find((u) => u.email === email && u.is_active) ?? null;
  const { rows } = await getDbPool().query(
    "SELECT * FROM admin_users WHERE LOWER(email) = $1 AND is_active = true",
    [email],
  );
  return rows[0] ?? null;
}

export async function adminExists(email: string, username: string): Promise<boolean> {
  if (!isDatabaseConnected())
    return inMemoryAdminUsers.some((u) => u.email === email || u.username === username);
  const { rows } = await getDbPool().query(
    "SELECT 1 FROM admin_users WHERE LOWER(email) = $1 OR username = $2",
    [email, username],
  );
  return rows.length > 0;
}

export async function createAdmin(username: string, email: string, passwordHash: string) {
  if (!isDatabaseConnected()) {
    const user = {
      id: inMemoryAdminUsers.length + 1,
      username,
      email,
      password_hash: passwordHash,
      is_verified: false,
      is_active: true,
    };
    inMemoryAdminUsers.push(user);
    return user;
  }
  const { rows } = await getDbPool().query(
    `INSERT INTO admin_users (username, email, password_hash, is_verified, is_active)
     VALUES ($1, $2, $3, false, true) RETURNING *`,
    [username, email, passwordHash],
  );
  return rows[0] as AdminUser;
}

export async function markVerified(user: AdminUser) {
  if (!isDatabaseConnected()) return void (user.is_verified = true);
  await getDbPool().query(
    "UPDATE admin_users SET is_verified = true, updated_at = NOW() WHERE id = $1",
    [user.id],
  );
}

// Sessions live in PostgreSQL (hashed), so a redeploy does not sign everyone out.
const memorySessions = new Map<string, Session>();

export async function createSession(user: AdminUser, ip?: string, agent?: string) {
  const token = newToken();
  const expires = new Date(Date.now() + SESSION_MS);
  if (isDatabaseConnected()) {
    const db = getDbPool();
    await db.query("DELETE FROM admin_sessions WHERE expires_at < NOW()");
    await db.query(
      `INSERT INTO admin_sessions (user_id, token, user_agent, ip_address, expires_at)
       VALUES ($1, $2, $3, $4, NOW() + INTERVAL '24 hours')`,
      [user.id, sha256(token), agent ?? null, ip?.slice(0, 45) ?? null],
    );
    await db.query("UPDATE admin_users SET last_login = NOW() WHERE id = $1", [user.id]);
  } else {
    memorySessions.set(sha256(token), {
      userId: user.id,
      username: user.username,
      email: user.email,
      expires,
    });
  }
  return { token, expires };
}

export async function getSession(token: string): Promise<Session | null> {
  const key = sha256(token);
  if (isDatabaseConnected()) {
    const { rows } = await getDbPool().query(
      `SELECT u.id, u.username, u.email, s.expires_at
       FROM admin_sessions s JOIN admin_users u ON u.id = s.user_id
       WHERE s.token = $1 AND s.expires_at > NOW() AND u.is_active = true`,
      [key],
    );
    const r = rows[0];
    return r && { userId: r.id, username: r.username, email: r.email, expires: r.expires_at };
  }
  const session = memorySessions.get(key);
  if (session && session.expires > new Date()) return session;
  memorySessions.delete(key);
  return null;
}

export async function deleteSession(token: string) {
  memorySessions.delete(sha256(token));
  if (isDatabaseConnected())
    await getDbPool().query("DELETE FROM admin_sessions WHERE token = $1", [sha256(token)]);
}

/** Changes the password and signs the account out everywhere. */
export async function setPassword(user: AdminUser, passwordHash: string) {
  for (const [key, s] of memorySessions) if (s.userId === user.id) memorySessions.delete(key);
  if (!isDatabaseConnected()) return void (user.password_hash = passwordHash);
  const db = getDbPool();
  await db.query(
    "UPDATE admin_users SET password_hash = $1, updated_at = NOW() WHERE id = $2",
    [passwordHash, user.id],
  );
  await db.query("DELETE FROM admin_sessions WHERE user_id = $1", [user.id]);
}

/** Short-lived proof that an earlier step (password check, reset request) happened. */
export class TicketStore {
  private memory = new Map<string, { email: string; expiresAt: number }>();
  constructor(
    private purpose: "login" | "reset",
    private ttlMs: number,
  ) {}

  async issue(email: string) {
    const token = newToken();
    const expiresAt = Date.now() + this.ttlMs;
    if (isDatabaseConnected()) {
      const db = getDbPool();
      await db.query("DELETE FROM admin_tickets WHERE expires_at < NOW()");
      await db.query("INSERT INTO admin_tickets (token, purpose, email, expires_at) VALUES ($1, $2, $3, $4)", [
        sha256(token),
        this.purpose,
        email,
        new Date(expiresAt),
      ]);
    } else {
      for (const [k, t] of this.memory) if (t.expiresAt < Date.now()) this.memory.delete(k);
      this.memory.set(sha256(token), { email, expiresAt });
    }
    return token;
  }
  async check(token: unknown, email?: string) {
    if (typeof token !== "string") return null;
    let ticket = this.memory.get(sha256(token));
    if (isDatabaseConnected()) {
      const { rows } = await getDbPool().query(
        "SELECT email, expires_at FROM admin_tickets WHERE token = $1 AND purpose = $2",
        [sha256(token), this.purpose],
      );
      ticket = rows[0] && { email: rows[0].email, expiresAt: rows[0].expires_at.getTime() };
    }
    if (!ticket || ticket.expiresAt < Date.now() || (email !== undefined && ticket.email !== email)) return null;
    return ticket;
  }
  async revoke(token: string) {
    this.memory.delete(sha256(token));
    if (isDatabaseConnected()) await getDbPool().query("DELETE FROM admin_tickets WHERE token = $1", [sha256(token)]);
  }
}
