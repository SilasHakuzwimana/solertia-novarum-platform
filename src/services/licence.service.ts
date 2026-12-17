// Licence keys and the signed licence files apps keep, so they keep working offline.
import { createHash, createPrivateKey, createPublicKey, randomBytes, sign, verify, type KeyObject } from "node:crypto";

/** Crockford's base 32: no I, L, O or U, so a key read aloud or copied by hand survives. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
/** 32 divides 256, so every character is equally likely. */
const randomCode = (length: number) => [...randomBytes(length)].map((b) => ALPHABET[b & 31]).join("");

/** 20 characters, 100 random bits, such as 7K3Q9-AXM2P-0RTV4-HJ8DC. */
export const newLicenceKey = () => randomCode(20).match(/.{5}/g)!.join("-");
/** Order numbers people quote with their payment, such as SN-7K3Q9A. */
export const orderReference = () => `SN-${randomCode(6)}`;

/** As people type it: any case, with or without dashes, and O for 0 or I and L for 1. */
export const normalizeKey = (key: string) =>
  key.toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
export const looksLikeKey = (key: string) => /^[0-9A-HJKMNP-TV-Z]{20}$/.test(normalizeKey(key));
/** Only this is stored, so a copy of the database cannot activate anything. */
export const hashKey = (key: string) => createHash("sha256").update(normalizeKey(key)).digest("hex");
export const keyHint = (key: string) => normalizeKey(key).slice(-4);

/** What a licence file says. Apps check the signature with the public key, then these fields. */
export interface LicencePayload {
  v: 1;
  /** The licence's number, the same on every device it is activated on. */
  licence: number;
  /** The last 4 characters of the key, to show in the app. */
  key: string;
  product: string;
  /** The installation it was issued to, as the app identified itself. */
  device: string;
  model: "one-time" | "yearly";
  seats: number;
  /** ISO time after which the app must stop, or null for a licence that never expires. */
  expires: string | null;
  issued: string;
  /** ISO time after which the app should activate again when online, to learn of renewals and cancellations. */
  refresh: string;
}

const REFRESH_DAYS = 7;
let signing: { privateKey: KeyObject; publicKey: KeyObject } | null | undefined;

/** The Ed25519 key in LICENCE_PRIVATE_KEY, or null when it is not set. `pnpm licence-keypair` makes one. */
function signingKeys() {
  if (signing !== undefined) return signing;
  const pem = process.env.LICENCE_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();
  if (!pem) return (signing = null);
  try {
    const privateKey = createPrivateKey(pem);
    if (privateKey.asymmetricKeyType !== "ed25519") throw new Error("not an Ed25519 key");
    return (signing = { privateKey, publicKey: createPublicKey(privateKey) });
  } catch (err) {
    console.error("[licence] LICENCE_PRIVATE_KEY is unusable:", (err as Error).message);
    return (signing = null);
  }
}

export const canSignLicences = () => Boolean(signingKeys());
export const publicKeyPem = () => signingKeys()?.publicKey.export({ type: "spki", format: "pem" }).toString() ?? null;

/** "<payload>.<signature>", both base64url. The signature covers the payload text exactly as sent. */
export function signLicence(fields: Omit<LicencePayload, "v" | "issued" | "refresh">, now = new Date()): string {
  const keys = signingKeys();
  if (!keys) throw new Error("LICENCE_PRIVATE_KEY is not set");
  const payload: LicencePayload = {
    v: 1,
    ...fields,
    issued: now.toISOString(),
    refresh: new Date(now.getTime() + REFRESH_DAYS * 86_400_000).toISOString(),
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(null, Buffer.from(body), keys.privateKey).toString("base64url")}`;
}

/** What an app does: the payload if the signature holds, otherwise null. */
export function verifyLicence(token: string, publicKey: string | KeyObject): LicencePayload | null {
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  try {
    if (!verify(null, Buffer.from(body), publicKey, Buffer.from(signature, "base64url"))) return null;
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}
