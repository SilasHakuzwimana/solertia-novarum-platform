// Checks our pawaPay client against the real pawaPay sandbox, with pawaPay's own test numbers:
//   pnpm test:pawapay
// Needs PAWAPAY_ENV=sandbox and PAWAPAY_API_TOKEN (a sandbox token) in .env. It refuses any other
// environment: sandbox money is not real, production money is.
// Test numbers: https://docs.pawapay.io/v2/docs/test_numbers (Rwanda)
import "dotenv/config";
import assert from "node:assert/strict";
import { after, describe, test } from "node:test";
import {
  FINAL,
  activeConfiguration,
  depositStatus,
  pawapayConfig,
  predictProvider,
  requestDeposit,
  type MobileMethod,
} from "../src/services/pawapay.service";
import { PAYMENT_FAILURES } from "../src/site/payment-failures";

if (process.env.PAWAPAY_ENV && process.env.PAWAPAY_ENV !== "sandbox")
  throw new Error(`PAWAPAY_ENV is "${process.env.PAWAPAY_ENV}". These tests run only against the sandbox.`);
const config = pawapayConfig();
if (config) assert.equal(new URL(config.base).hostname, "api.sandbox.pawapay.io", "only the sandbox address is allowed");
const skip = config ? false : "set PAWAPAY_ENV=sandbox and PAWAPAY_API_TOKEN in .env to run";

interface Case {
  method: MobileMethod;
  phone: string;
  /** COMPLETED, FAILED, or SUBMITTED for numbers pawaPay leaves without a final answer. */
  status: "COMPLETED" | "FAILED" | "SUBMITTED";
  failureCode?: string;
}
const CASES: Case[] = [
  { method: "mtn-momo", phone: "250783456789", status: "COMPLETED" },
  { method: "mtn-momo", phone: "250783456039", status: "FAILED", failureCode: "PAYMENT_NOT_APPROVED" },
  // pawaPay's table says PAYER_LIMIT_REACHED; the sandbox answers WALLET_LIMIT_REACHED (seen 2026-12-17)
  { method: "mtn-momo", phone: "250783456019", status: "FAILED", failureCode: "WALLET_LIMIT_REACHED" },
  { method: "mtn-momo", phone: "250783456029", status: "FAILED", failureCode: "PAYER_NOT_FOUND" },
  { method: "mtn-momo", phone: "250783456069", status: "FAILED", failureCode: "UNSPECIFIED_FAILURE" },
  { method: "mtn-momo", phone: "250783456129", status: "SUBMITTED" },
  { method: "airtel-money", phone: "250733456789", status: "COMPLETED" },
  { method: "airtel-money", phone: "250733456039", status: "FAILED", failureCode: "PAYMENT_NOT_APPROVED" },
  { method: "airtel-money", phone: "250733456049", status: "FAILED", failureCode: "INSUFFICIENT_BALANCE" },
  { method: "airtel-money", phone: "250733456069", status: "FAILED", failureCode: "UNSPECIFIED_FAILURE" },
  { method: "airtel-money", phone: "250733456129", status: "SUBMITTED" },
];

const PROVIDER = { "mtn-momo": "MTN_MOMO_RWA", "airtel-money": "AIRTEL_RWA" };
const results: string[][] = [];
let amount = 100;

/** Asks until the deposit is final, or `seconds` pass. Returns every status seen, in order. */
async function follow(depositId: string, seconds: number) {
  const seen: string[] = [];
  const until = Date.now() + seconds * 1000;
  let last = await depositStatus(depositId);
  for (;;) {
    const status = last.found ? last.status! : "NOT_FOUND";
    if (seen.at(-1) !== status) seen.push(status);
    if ((last.found && FINAL.includes(status)) || Date.now() > until) return { last, seen };
    await new Promise((r) => setTimeout(r, 2000));
    last = await depositStatus(depositId);
  }
}

after(() => {
  if (!results.length) return;
  const widths = results[0].map((_, i) => Math.max(...results.map((r) => r[i].length)));
  console.log("\npawaPay sandbox results\n");
  for (const r of results) console.log("  " + r.map((c, i) => c.padEnd(widths[i])).join("  "));
  console.log();
});

describe("pawaPay sandbox", { skip }, () => {
  test("the token works, and MTN and Airtel Rwanda take deposits in RWF", async () => {
    const conf = await activeConfiguration();
    const providers = conf.countries?.find((c: any) => c.country === "RWA")?.providers ?? [];
    for (const code of Object.values(PROVIDER)) {
      const provider = providers.find((p: any) => p.provider === code);
      assert.ok(provider, `${code} is not enabled on this sandbox account`);
      const rwf = provider.currencies.find((c: any) => c.currency === "RWF");
      const deposit = rwf?.operationTypes?.DEPOSIT;
      assert.ok(deposit, `${code} has no RWF deposits`);
      console.log(`  ${code}: ${deposit.status}, ${deposit.minAmount}–${deposit.maxAmount} RWF, callback ${deposit.callbackUrl ?? "not set"}`);
      amount = Math.max(amount, Math.ceil(Number(deposit.minAmount) || 0));
    }
  });

  test("pawaPay recognises which network a number belongs to", async () => {
    assert.equal((await predictProvider("250783456789")).provider, "MTN_MOMO_RWA");
    assert.equal((await predictProvider("+250 733 456 789")).provider, "AIRTEL_RWA");
  });

  describe("test numbers", { concurrency: true }, () => {
    for (const c of CASES)
      test(`${PROVIDER[c.method]} ${c.phone} ends ${c.status}${c.failureCode ? ` with ${c.failureCode}` : ""}`, async () => {
        const answer = await requestDeposit({ method: c.method, phone: c.phone, amount, reference: "SN-TEST00" });
        assert.equal(answer.status, "ACCEPTED", `initiation: ${answer.status} ${answer.failureCode ?? ""}`);
        const waiting = c.status === "SUBMITTED";
        const { last, seen } = await follow(answer.depositId, waiting ? 20 : 90);
        results.push([PROVIDER[c.method], c.phone, `expected ${c.failureCode ?? c.status}`, `got ${seen.join(" → ")}${last.failureCode ? ` (${last.failureCode})` : ""}`]);
        if (waiting) {
          assert.ok(last.found, "the deposit should exist");
          assert.ok(!FINAL.includes(last.status!), `expected no final answer, got ${last.status}`);
          return;
        }
        assert.equal(last.status, c.status);
        assert.equal(last.failureCode, c.failureCode);
        if (c.failureCode) assert.ok(PAYMENT_FAILURES[c.failureCode], `no customer message for ${c.failureCode}`);
        if (c.status === "COMPLETED") {
          assert.equal(last.amount, amount);
          assert.equal(last.currency, "RWF");
        }
      });
  });

  test("a deposit id reused is ignored, not charged twice", async () => {
    const first = await requestDeposit({ method: "mtn-momo", phone: "250783456789", amount, reference: "SN-TEST01" });
    const again = await requestDeposit({ depositId: first.depositId, method: "mtn-momo", phone: "250783456789", amount, reference: "SN-TEST01" });
    assert.equal(again.status, "DUPLICATE_IGNORED");
  });

  test("an unknown deposit is reported as not found", async () => {
    assert.equal((await depositStatus("00000000-0000-4000-8000-000000000000")).found, false);
  });

  test("a malformed number is refused before any prompt, with a message for the customer", async () => {
    const answer = await requestDeposit({ method: "mtn-momo", phone: "2507834", amount, reference: "SN-TEST02" });
    assert.equal(answer.status, "REJECTED");
    assert.ok(PAYMENT_FAILURES[answer.failureCode ?? ""], `no customer message for ${answer.failureCode}`);
    results.push(["MTN_MOMO_RWA", "2507834", "expected REJECTED", `got REJECTED (${answer.failureCode})`]);
  });
});
