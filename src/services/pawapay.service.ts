// pawaPay collects MTN and Airtel mobile money in Rwanda: https://docs.pawapay.io/v2
// The customer approves a PIN prompt on their phone; pawaPay then calls us back, and we ask it for the
// result ourselves before releasing anything, so a forged callback achieves nothing.
import { randomUUID } from "node:crypto";

const HOSTS = { sandbox: "https://api.sandbox.pawapay.io", production: "https://api.pawapay.io" } as const;
export type PawapayEnv = keyof typeof HOSTS;

/** The payment methods pawaPay collects, by its provider codes for Rwanda. */
export const PROVIDERS = { "mtn-momo": "MTN_MOMO_RWA", "airtel-money": "AIRTEL_RWA" } as const;
export type MobileMethod = keyof typeof PROVIDERS;
export const isMobileMethod = (m: string): m is MobileMethod => m in PROVIDERS;

/** Statuses after which nothing changes. REJECTED means pawaPay refused the request outright. */
export const FINAL = ["COMPLETED", "FAILED", "REJECTED"];

export interface PawapayConfig {
  env: PawapayEnv;
  base: string;
  token: string;
}

/**
 * PAWAPAY_ENV (sandbox or production) and PAWAPAY_API_TOKEN, or null when payments go through staff.
 * PAWAPAY_API_URL replaces the address only in tests, which run a stand-in for pawaPay.
 */
export function pawapayConfig(): PawapayConfig | null {
  const env = process.env.PAWAPAY_ENV?.trim();
  const token = process.env.PAWAPAY_API_TOKEN?.trim();
  if (!token || (env !== "sandbox" && env !== "production")) return null;
  const override = process.env.NODE_ENV === "test" ? process.env.PAWAPAY_API_URL : "";
  return { env, token, base: override || HOSTS[env] };
}

export class PawapayUnavailable extends Error {}

async function call(path: string, init: RequestInit = {}) {
  const config = pawapayConfig();
  if (!config) throw new PawapayUnavailable("pawaPay is not set up");
  const res = await fetch(config.base + path, {
    ...init,
    headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json", Accept: "application/json" },
    signal: AbortSignal.timeout(20_000),
  });
  return { status: res.status, body: (await res.json().catch(() => null)) as any };
}

/** pawaPay wants the country code and digits only: 250783456789. */
export const msisdn = (phone: string) => phone.replace(/\D/g, "").replace(/^0+/, "");

/** 4 to 22 letters, digits and spaces, shown in the customer's mobile money history. */
export const customerMessage = (reference: string) => `Solertia ${reference.replace(/[^A-Za-z0-9]/g, "")}`.slice(0, 22);

export interface DepositRequest {
  depositId?: string;
  method: MobileMethod;
  phone: string;
  amount: number;
  reference: string;
}
export interface DepositAnswer {
  depositId: string;
  /** ACCEPTED, REJECTED or DUPLICATE_IGNORED; UNKNOWN when the answer was lost and must be checked. */
  status: string;
  failureCode?: string;
}

/** Asks the customer's phone for the PIN. Amounts are whole francs: Rwandan wallets take no decimals. */
export async function requestDeposit(r: DepositRequest): Promise<DepositAnswer> {
  const depositId = r.depositId ?? randomUUID();
  try {
    const { status, body } = await call("/v2/deposits", {
      method: "POST",
      body: JSON.stringify({
        depositId,
        payer: { type: "MMO", accountDetails: { phoneNumber: msisdn(r.phone), provider: PROVIDERS[r.method] } },
        amount: String(Math.round(r.amount)),
        currency: "RWF",
        customerMessage: customerMessage(r.reference),
        clientReferenceId: r.reference,
        metadata: [{ orderReference: r.reference }],
      }),
    });
    // A 500 or a missing status is not a refusal: pawaPay may have the deposit. The status check decides.
    if (status >= 500 || !body?.status) return { depositId, status: "UNKNOWN", failureCode: body?.failureReason?.failureCode };
    return { depositId, status: body.status, failureCode: body.failureReason?.failureCode };
  } catch (err) {
    if (err instanceof PawapayUnavailable) throw err;
    return { depositId, status: "UNKNOWN" };
  }
}

export interface DepositState {
  found: boolean;
  status?: string;
  failureCode?: string;
  amount?: number;
  currency?: string;
  providerTransactionId?: string;
}

/** What pawaPay knows about a deposit. NOT_FOUND means it never arrived there. */
export async function depositStatus(depositId: string): Promise<DepositState> {
  const { status, body } = await call(`/v2/deposits/${encodeURIComponent(depositId)}`);
  if (status >= 400 || !body) throw new Error(`pawaPay status check failed: HTTP ${status} ${body?.failureReason?.failureCode ?? ""}`);
  if (body.status !== "FOUND") return { found: false };
  const d = body.data ?? {};
  return {
    found: true,
    status: d.status,
    failureCode: d.failureReason?.failureCode,
    amount: Number(d.amount),
    currency: d.currency,
    providerTransactionId: d.providerTransactionId,
  };
}

/** Which providers can take deposits now, with their limits. */
export async function activeConfiguration() {
  const { status, body } = await call("/v2/active-conf?country=RWA&operationType=DEPOSIT");
  if (status >= 400) throw new Error(`pawaPay configuration failed: HTTP ${status}`);
  return body;
}

/** pawaPay's guess of the provider for a number, and the number as it wants it. */
export async function predictProvider(phone: string) {
  const { status, body } = await call("/v2/predict-provider", { method: "POST", body: JSON.stringify({ phoneNumber: phone }) });
  if (status >= 400) throw new Error(`pawaPay provider check failed: HTTP ${status}`);
  return body as { country: string; provider: string; phoneNumber: string };
}
