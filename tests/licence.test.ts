// Licence keys, the files apps verify offline, and what an order must contain.
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { test } from "node:test";
import { productSchema } from "../src/services/content-schemas";
import { orderSchema } from "../src/services/validation";
import { isPaid } from "../src/site/catalog";

const { privateKey, publicKey } = generateKeyPairSync("ed25519");
process.env.LICENCE_PRIVATE_KEY = privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n");
const licence = await import("../src/services/licence.service");

test("keys are long, readable aloud, and forgiving of how they are typed back", () => {
  const key = licence.newLicenceKey();
  assert.match(key, /^[0-9A-HJKMNP-TV-Z]{5}(-[0-9A-HJKMNP-TV-Z]{5}){3}$/);
  assert.notEqual(licence.newLicenceKey(), key);
  const typed = ` ${key.toLowerCase().replace(/-/g, " ").replace(/0/g, "o").replace(/1/g, "l")} `;
  assert.equal(licence.hashKey(typed), licence.hashKey(key));
  assert.ok(licence.looksLikeKey(typed));
  assert.equal(licence.keyHint(key), key.slice(-4));
  assert.equal(licence.hashKey(key).length, 64);
  assert.ok(!licence.hashKey(key).includes(key.replace(/-/g, "")));
  assert.match(licence.orderReference(), /^SN-[0-9A-HJKMNP-TV-Z]{6}$/);
});

test("a licence file holds only with the right key, and only unchanged", () => {
  assert.ok(licence.canSignLicences());
  assert.equal(licence.publicKeyPem(), publicKey.export({ type: "spki", format: "pem" }).toString());
  const now = new Date("2026-12-17T10:00:00Z");
  const fields = {
    licence: 7,
    key: "ABCD",
    product: "guard",
    device: "device-0001",
    model: "yearly" as const,
    seats: 2,
    expires: "2027-12-17T10:00:00.000Z",
  };
  const token = licence.signLicence(fields, now);
  const payload = licence.verifyLicence(token, licence.publicKeyPem()!);
  assert.deepEqual(payload, { v: 1, ...fields, issued: now.toISOString(), refresh: "2026-12-24T10:00:00.000Z" });

  // Another product, another device, a later date: any change breaks the signature
  const [body, signature] = token.split(".");
  const forged = Buffer.from(
    JSON.stringify({ ...payload, expires: "2099-01-01T00:00:00.000Z" }),
  ).toString("base64url");
  assert.equal(licence.verifyLicence(`${forged}.${signature}`, publicKey), null);
  assert.equal(licence.verifyLicence(`${body}.`, publicKey), null);
  assert.equal(licence.verifyLicence("nonsense", publicKey), null);
  const stranger = generateKeyPairSync("ed25519").publicKey;
  assert.equal(licence.verifyLicence(token, stranger), null);
});

test("prices are whole francs, and a paid product cannot cost nothing", () => {
  const details = { name: "Guard", tagline: "Stops viruses.", summary: "Scans files and blocks known threats.", audience: "For offices", features: [], image: null };
  const base = { slug: "guard", status: "available", category: "security", details };
  assert.deepEqual(productSchema.parse(base).pricing, { model: "free", price: 0, seats: 1 });
  const yearly = productSchema.parse({ ...base, pricing: { model: "yearly", price: 25000, seats: 3 } });
  assert.ok(isPaid(yearly.pricing));
  assert.equal(productSchema.safeParse({ ...base, pricing: { model: "one-time", price: 0, seats: 1 } }).success, false);
  assert.equal(productSchema.safeParse({ ...base, pricing: { model: "one-time", price: 99.5, seats: 1 } }).success, false);
  assert.equal(productSchema.safeParse({ ...base, pricing: { model: "monthly", price: 500, seats: 1 } }).success, false);
  assert.equal(productSchema.safeParse({ ...base, pricing: { model: "yearly", price: 500, seats: 0 } }).success, false);
});

test("an order needs a way to pay, and renews one key at a time", () => {
  const order = { product: "guard", fullName: "Aline Uwase", email: "a@example.com", method: "mtn-momo", locale: "fr" };
  const ok = orderSchema.safeParse({ ...order, quantity: "3" });
  assert.ok(ok.success);
  assert.equal(ok.data.quantity, 3);
  assert.equal(orderSchema.safeParse(order).data?.quantity, 1);
  const noMethod = orderSchema.safeParse({ ...order, method: "" });
  assert.ok(noMethod.error?.issues.some((i) => i.path[0] === "method"));
  assert.equal(orderSchema.safeParse({ ...order, method: "cash" }).success, false);
  assert.equal(orderSchema.safeParse({ ...order, quantity: 101 }).success, false);
  const renew = orderSchema.safeParse({ ...order, renew: "abcde-fghjk-mnpqr-stvwx", quantity: 2 });
  assert.ok(renew.error?.issues.some((i) => i.path[0] === "quantity"));
  assert.equal(orderSchema.parse({ ...order, renew: "abcde fghjk-mnpqr-stvwx" }).renew, "ABCDEFGHJKMNPQRSTVWX");
});

test("every pawaPay deposit failure has a message in Kinyarwanda, English, French and Swahili", async () => {
  const { PAYMENT_FAILURES, paymentFailure } = await import("../src/site/payment-failures");
  // https://docs.pawapay.io/v2/docs/failure_codes: technical codes, then final deposit codes
  const documented = [
    "NO_AUTHENTICATION", "AUTHENTICATION_ERROR", "AUTHORISATION_ERROR", "HTTP_SIGNATURE_ERROR", "INVALID_INPUT",
    "MISSING_PARAMETER", "UNSUPPORTED_PARAMETER", "INVALID_PARAMETER", "AMOUNT_OUT_OF_BOUNDS", "INVALID_AMOUNT",
    "INVALID_PHONE_NUMBER", "INVALID_CURRENCY", "INVALID_PROVIDER", "DUPLICATE_METADATA_FIELD", "DEPOSITS_NOT_ALLOWED",
    "PROVIDER_TEMPORARILY_UNAVAILABLE", "UNKNOWN_ERROR",
    "PAYMENT_NOT_APPROVED", "INSUFFICIENT_BALANCE", "PAYMENT_IN_PROGRESS", "PAYER_NOT_FOUND", "PAYER_LIMIT_REACHED",
    "WALLET_LIMIT_REACHED", "CUSTOMER_NOT_ELIGIBLE", "UNSPECIFIED_FAILURE",
    // Answered by the sandbox, though not documented
    "INVALID_PAYER_FORMAT",
  ];
  for (const code of documented) {
    const text = PAYMENT_FAILURES[code];
    assert.ok(text, `no message for ${code}`);
    for (const lang of ["en", "rw", "fr", "sw"] as const) assert.ok(text[lang].length > 20, `${code} in ${lang}`);
    assert.equal(new Set(Object.values(text)).size, 4, `${code} is translated, not copied`);
  }
  assert.equal(paymentFailure("INSUFFICIENT_BALANCE", "es"), PAYMENT_FAILURES.INSUFFICIENT_BALANCE.en);
  assert.equal(paymentFailure("SOMETHING_NEW", "rw"), PAYMENT_FAILURES.UNKNOWN_ERROR.rw);
});

test("pawaPay gets the number and message in the shape it accepts", async () => {
  const { customerMessage, msisdn } = await import("../src/services/pawapay.service");
  assert.equal(msisdn("+250 783 456 789"), "250783456789");
  const message = customerMessage("SN-7K3Q9A");
  assert.match(message, /^[a-zA-Z0-9 ]{4,22}$/);
  assert.equal(message, "Solertia SN7K3Q9A");
});
