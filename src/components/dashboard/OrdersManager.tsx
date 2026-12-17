// Orders for paid products, the payments staff confirm, and the licence keys those payments bought.
import { useCallback, useEffect, useState } from "react";
import { Copy, KeyRound, Search } from "lucide-react";
import { AdminService } from "../../api/admin.service";
import { PAYMENT_METHODS } from "../../site/catalog";
import { paymentFailure } from "../../site/payment-failures";
import { CLEAR, Status, danger, input, primary, quiet, type Result } from "./form-kit";

interface Order {
  id: number;
  reference: string;
  product_name: string;
  model: "one-time" | "yearly";
  quantity: number;
  amount: number;
  seats: number;
  method: string;
  full_name: string;
  email: string;
  phone: string;
  organization: string;
  status: "awaiting-payment" | "paid" | "cancelled";
  payment_reference: string | null;
  confirmed_by: string | null;
  confirmed_at: string | null;
  created_at: string;
  licences: { id: number; hint: string; expires: string | null; status: string }[];
  renews_hint: string | null;
  /** The last pawaPay deposit, for mobile money collected automatically. */
  deposit: { status: string; failureCode: string | null; transaction: string | null; tries: number } | null;
}

interface Licence {
  id: number;
  key_hint: string;
  product_slug: string;
  email: string;
  seats: number;
  expires_at: string | null;
  status: "active" | "revoked";
  created_at: string;
  reference: string | null;
  full_name: string | null;
  devices: { id: string; name: string; activated: string; seen: string }[];
}

const PAGE = 50;
const STATUS_NAMES: Record<Order["status"], string> = {
  "awaiting-payment": "Awaiting payment",
  paid: "Paid",
  cancelled: "Cancelled",
};
const rwf = (n: number) => `RWF ${n.toLocaleString("en")}`;
const day = (when: string | null) => (when ? new Date(when).toLocaleDateString("en-GB", { dateStyle: "medium" }) : "");
const methodName = (id: string) => PAYMENT_METHODS.find((m) => m.id === id)?.name ?? id;
const failure = (res: any, fallback = "Not done. Try again."): Result => ({
  ok: false,
  text: res.data?.error ?? res.error ?? fallback,
});

/** Keys exist in readable form only in this answer, so they stay on screen until staff close them. */
function NewKeys({ keys, emailed, onClose }: { keys: string[]; emailed: boolean; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div role="alert" className="mt-4 rounded-lg border border-jade/40 bg-jade/5 p-4">
      <p className="font-semibold">
        <KeyRound className="me-2 inline size-4" aria-hidden="true" />
        {emailed
          ? "The keys were emailed to the customer. They are shown here once: this page cannot show them again."
          : "The email did not go out. Send these keys to the customer yourself now: this page cannot show them again."}
      </p>
      <pre className="mt-3 overflow-x-auto rounded bg-page p-3 font-mono text-sm select-all">{keys.join("\n")}</pre>
      <div className="mt-3 flex flex-wrap gap-3">
        <button
          type="button"
          className={quiet}
          onClick={() => navigator.clipboard.writeText(keys.join("\n")).then(() => setCopied(true))}
        >
          <Copy className="size-4" aria-hidden="true" /> {copied ? "Copied" : "Copy keys"}
        </button>
        <button type="button" className={quiet} onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}

function OrderRow({ order, reload }: { order: Order; reload: () => void }) {
  const [transaction, setTransaction] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(CLEAR);
  const [issued, setIssued] = useState<{ keys: string[]; emailed: boolean } | null>(null);

  const paid = async () => {
    setBusy(true);
    const res = await AdminService.markPaid(order.id, transaction);
    setBusy(false);
    if (res.status !== 200) return setResult(failure(res));
    const { keys, renewed, emailed } = res.data.data;
    if (renewed)
      setResult(
        emailed
          ? { ok: true, text: `Renewed until ${day(renewed.expires)}. The customer was told by email.` }
          : { ok: false, text: `Renewed until ${day(renewed.expires)}, but the email did not go out. Tell the customer.` },
      );
    else setIssued({ keys, emailed });
  };
  const check = async () => {
    setBusy(true);
    const res = await AdminService.checkPayment(order.id);
    setBusy(false);
    if (res.status !== 200) return setResult(failure(res));
    const { deposit, paid, keys, renewed, emailed } = res.data.data;
    if (paid && renewed)
      return setResult(
        emailed
          ? { ok: true, text: `Paid. Renewed until ${day(renewed.expires)}, and the customer was told by email.` }
          : { ok: false, text: `Paid. Renewed until ${day(renewed.expires)}, but the email did not go out. Tell the customer.` },
      );
    if (paid) return setIssued({ keys, emailed });
    if (deposit.status === "COMPLETED") return reload(); // confirmed already, by the callback or the customer's page
    setResult(
      ["FAILED", "REJECTED"].includes(deposit.status)
        ? { ok: false, text: `Not paid: ${deposit.failureCode ?? deposit.status}. ${paymentFailure(deposit.failureCode, "en")}` }
        : deposit.status === "IN_RECONCILIATION"
          ? { ok: false, text: "pawaPay is still checking this payment, or the amount did not match. Look it up in the pawaPay dashboard." }
          : { ok: true, text: `Still waiting for the customer (${deposit.status}). Check again in a few minutes.` },
    );
  };
  const cancel = async () => {
    if (!confirm(`Cancel order ${order.reference}? Do this only if no money arrived.`)) return;
    setBusy(true);
    const res = await AdminService.cancelOrder(order.id);
    setBusy(false);
    if (res.status !== 200) return setResult(failure(res));
    reload();
  };

  return (
    <li className="rounded-lg border border-line p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="font-bold">
          <span className="font-mono">{order.reference}</span> · {order.product_name}
          {order.quantity > 1 && ` × ${order.quantity}`}
        </h3>
        <span
          className={`rounded-full px-3 py-0.5 text-sm font-semibold ${
            order.status === "paid"
              ? "bg-jade/10 text-jade"
              : order.status === "cancelled"
                ? "bg-mist text-body"
                : "bg-amber-100 text-amber-900"
          }`}
        >
          {STATUS_NAMES[order.status]}
        </span>
      </div>
      <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 xl:grid-cols-3">
        <div>
          <dt className="inline font-semibold">Amount: </dt>
          <dd className="inline">
            {rwf(order.amount)} by {methodName(order.method)}
          </dd>
        </div>
        <div>
          <dt className="inline font-semibold">Customer: </dt>
          <dd className="inline">
            {order.full_name}
            {order.organization && `, ${order.organization}`}
          </dd>
        </div>
        <div>
          <dt className="inline font-semibold">Contact: </dt>
          <dd className="inline break-all">
            <a href={`mailto:${order.email}`} className="underline">
              {order.email}
            </a>
            {order.phone && ` · ${order.phone}`}
          </dd>
        </div>
        <div>
          <dt className="inline font-semibold">Licence: </dt>
          <dd className="inline">
            {order.model === "yearly" ? "yearly" : "one-time"}, {order.seats} {order.seats === 1 ? "device" : "devices"} per key
            {order.renews_hint && `, renews the key ending in ${order.renews_hint}`}
          </dd>
        </div>
        <div>
          <dt className="inline font-semibold">Ordered: </dt>
          <dd className="inline">{day(order.created_at)}</dd>
        </div>
        {order.confirmed_at && (
          <div>
            <dt className="inline font-semibold">{order.status === "paid" ? "Confirmed: " : "Cancelled: "}</dt>
            <dd className="inline">
              {day(order.confirmed_at)} by {order.confirmed_by}
              {order.payment_reference && `, transaction ${order.payment_reference}`}
            </dd>
          </div>
        )}
        {order.deposit && (
          <div className="sm:col-span-2 xl:col-span-3">
            <dt className="inline font-semibold">pawaPay: </dt>
            <dd className="inline">
              {order.deposit.status}
              {order.deposit.failureCode && ` (${order.deposit.failureCode})`}
              {order.deposit.transaction && `, provider transaction ${order.deposit.transaction}`}
              {order.deposit.tries > 1 && `, ${order.deposit.tries} tries`}
              {order.deposit.status === "IN_RECONCILIATION" &&
                " — the amount received did not match, or pawaPay is still checking it. Look in the pawaPay dashboard before confirming by hand."}
            </dd>
          </div>
        )}
        {order.licences.length > 0 && (
          <div className="sm:col-span-2 xl:col-span-3">
            <dt className="inline font-semibold">Keys: </dt>
            <dd className="inline font-mono">
              {order.licences.map((l) => `…${l.hint}${l.status === "revoked" ? " (cancelled)" : ""}`).join(", ")}
            </dd>
          </div>
        )}
      </dl>

      {order.status === "awaiting-payment" && !issued && (
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="min-w-64 flex-1 text-sm font-semibold">
            Transaction ID from the payment message or bank statement
            <input
              value={transaction}
              maxLength={100}
              onChange={(e) => {
                setTransaction(e.target.value);
                setResult(CLEAR);
              }}
              className={input}
            />
          </label>
          <button type="button" disabled={busy || transaction.trim().length < 3} onClick={paid} className={primary}>
            {busy ? "Working…" : "Mark as paid and send keys"}
          </button>
          {order.deposit && (
            <button type="button" disabled={busy} onClick={check} className={quiet}>
              Check with pawaPay
            </button>
          )}
          <button type="button" disabled={busy} onClick={cancel} className={danger}>
            Cancel order
          </button>
        </div>
      )}
      {issued && (
        <NewKeys
          keys={issued.keys}
          emailed={issued.emailed}
          onClose={() => {
            setIssued(null);
            reload();
          }}
        />
      )}
      <div className="mt-2">
        <Status result={result} />
      </div>
    </li>
  );
}

function Orders() {
  const [status, setStatus] = useState("awaiting-payment");
  const [q, setQ] = useState("");
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState<{ orders: Order[]; total: number } | null>(null);
  const [result, setResult] = useState(CLEAR);

  const load = useCallback(() => {
    AdminService.getOrders({ status, q, offset }).then((res) =>
      res.status === 200 ? setData(res.data.data) : setResult(failure(res, "Could not load orders.")),
    );
  }, [status, q, offset]);
  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  return (
    <section aria-labelledby="orders-title" className="rounded-xl border border-line bg-page p-6">
      <h2 id="orders-title" className="text-lg font-bold">
        Orders
      </h2>
      <p className="text-sm text-body">
        When the money arrives, enter its transaction ID and mark the order as paid: the customer gets their licence keys
        by email. Check the amount and the order number in the payment before you do.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <label className="text-sm font-semibold">
          Show
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setOffset(0);
            }}
            className={input}
          >
            <option value="awaiting-payment">Awaiting payment</option>
            <option value="paid">Paid</option>
            <option value="cancelled">Cancelled</option>
            <option value="">All orders</option>
          </select>
        </label>
        <label className="min-w-64 flex-1 text-sm font-semibold">
          Find an order number, name, email or phone
          <span className="relative block">
            <Search className="absolute start-3 top-1/2 mt-0.5 size-4 -translate-y-1/2 text-body" aria-hidden="true" />
            <input
              type="search"
              value={q}
              maxLength={100}
              onChange={(e) => {
                setQ(e.target.value);
                setOffset(0);
              }}
              className={`${input} ps-9`}
            />
          </span>
        </label>
      </div>
      <Status result={result} />
      {data && data.orders.length === 0 && <p className="mt-5 text-body">No orders here.</p>}
      <ul className="mt-5 space-y-4">
        {data?.orders.map((o) => <OrderRow key={o.id} order={o} reload={load} />)}
      </ul>
      {data && data.total > PAGE && (
        <Pager offset={offset} total={data.total} onChange={setOffset} />
      )}
    </section>
  );
}

function Pager({ offset, total, onChange }: { offset: number; total: number; onChange: (n: number) => void }) {
  return (
    <nav aria-label="Pages" className="mt-5 flex flex-wrap items-center gap-3">
      <button type="button" disabled={offset === 0} onClick={() => onChange(Math.max(0, offset - PAGE))} className={quiet}>
        Newer
      </button>
      <span className="text-sm text-body">
        {offset + 1}–{Math.min(offset + PAGE, total)} of {total}
      </span>
      <button type="button" disabled={offset + PAGE >= total} onClick={() => onChange(offset + PAGE)} className={quiet}>
        Older
      </button>
    </nav>
  );
}

function LicenceRow({ licence, reload }: { licence: Licence; reload: () => void }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(CLEAR);
  const [replaced, setReplaced] = useState<{ keys: string[]; emailed: boolean } | null>(null);
  const expired = licence.expires_at !== null && new Date(licence.expires_at) < new Date();

  const run = async (call: () => Promise<any>, done: string) => {
    setBusy(true);
    const res = await call();
    setBusy(false);
    if (res.status !== 200) return setResult(failure(res));
    setResult({ ok: true, text: done });
    reload();
  };
  const replace = async () => {
    if (!confirm(`Replace the key ending in ${licence.key_hint}? The old key stops working, and its devices are signed out.`))
      return;
    setBusy(true);
    const res = await AdminService.replaceKey(licence.id);
    setBusy(false);
    if (res.status !== 200) return setResult(failure(res));
    setReplaced({ keys: [res.data.data.key], emailed: res.data.data.emailed });
  };

  return (
    <li className="rounded-lg border border-line p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="font-bold">
          <span className="font-mono">…{licence.key_hint}</span> · {licence.product_slug}
        </h3>
        <span
          className={`rounded-full px-3 py-0.5 text-sm font-semibold ${
            licence.status === "revoked" || expired ? "bg-red-50 text-red-700" : "bg-jade/10 text-jade"
          }`}
        >
          {licence.status === "revoked" ? "Cancelled" : expired ? "Expired" : "Active"}
        </span>
      </div>
      <p className="mt-2 text-sm">
        {licence.full_name && `${licence.full_name}, `}
        <span className="break-all">{licence.email}</span>
        {licence.reference && <> · order <span className="font-mono">{licence.reference}</span></>}
        {" · "}
        {licence.expires_at ? `valid until ${day(licence.expires_at)}` : "never expires"}
        {" · "}
        {licence.devices.length} of {licence.seats} {licence.seats === 1 ? "device" : "devices"} used
      </p>
      {licence.devices.length > 0 && (
        <ul className="mt-3 divide-y divide-line rounded-lg border border-line text-sm">
          {licence.devices.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-1">
              <span>
                {d.name || <span className="font-mono">{d.id}</span>}
                <span className="text-body">
                  {" "}
                  · since {day(d.activated)}, last seen {day(d.seen)}
                </span>
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => run(() => AdminService.removeDevice(licence.id, d.id), "Device removed. The key has a free place.")}
                className={danger}
              >
                Remove
                <span className="sr-only"> {d.name || d.id}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {licence.status === "active" ? (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              confirm(`Cancel the key ending in ${licence.key_hint}? Its apps stop working when they next check in.`) &&
              run(() => AdminService.changeLicence(licence.id, "revoke"), "Key cancelled.")
            }
            className={danger}
          >
            Cancel key
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => AdminService.changeLicence(licence.id, "restore"), "Key works again.")}
            className={quiet}
          >
            Restore key
          </button>
        )}
        {licence.expires_at && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              confirm("Add a year to this key without an order? Use this for a payment that came outside the site.") &&
              run(() => AdminService.changeLicence(licence.id, "extend"), "A year was added.")
            }
            className={quiet}
          >
            Add a year
          </button>
        )}
        {licence.devices.length > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              confirm("Remove every device from this key? Each must activate again.") &&
              run(() => AdminService.changeLicence(licence.id, "reset"), "Devices removed.")
            }
            className={quiet}
          >
            Remove all devices
          </button>
        )}
        <button type="button" disabled={busy} onClick={replace} className={quiet}>
          Replace key
        </button>
        <Status result={result} />
      </div>
      {replaced && (
        <NewKeys
          keys={replaced.keys}
          emailed={replaced.emailed}
          onClose={() => {
            setReplaced(null);
            reload();
          }}
        />
      )}
    </li>
  );
}

function Licences() {
  const [q, setQ] = useState("");
  const [data, setData] = useState<{ licences: Licence[]; total: number } | null>(null);
  const [result, setResult] = useState(CLEAR);

  const load = useCallback(() => {
    AdminService.getLicences(q).then((res) =>
      res.status === 200 ? setData(res.data.data) : setResult(failure(res, "Could not load licences.")),
    );
  }, [q]);
  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  return (
    <section aria-labelledby="licences-title" className="rounded-xl border border-line bg-page p-6">
      <h2 id="licences-title" className="text-lg font-bold">
        Licence keys
      </h2>
      <p className="text-sm text-body">
        Only the last four characters of each key are kept in readable form. When a customer changes computer, remove the
        old device. When they lose their key, replace it: they get a new one by email.
      </p>
      <label className="mt-4 block text-sm font-semibold">
        Find a key, its last four characters, an email, a product or an order number
        <span className="relative block">
          <Search className="absolute start-3 top-1/2 mt-0.5 size-4 -translate-y-1/2 text-body" aria-hidden="true" />
          <input type="search" value={q} maxLength={100} onChange={(e) => setQ(e.target.value)} className={`${input} ps-9`} />
        </span>
      </label>
      <Status result={result} />
      {data && data.licences.length === 0 && <p className="mt-5 text-body">No licence keys found.</p>}
      <ul className="mt-5 space-y-4">
        {data?.licences.map((l) => <LicenceRow key={l.id} licence={l} reload={load} />)}
      </ul>
      {data && data.total > data.licences.length && (
        <p className="mt-4 text-sm text-body">
          Showing the newest {data.licences.length} of {data.total}. Search to find the others.
        </p>
      )}
    </section>
  );
}

export const OrdersManager = () => (
  <div className="space-y-6 text-ink">
    <Orders />
    <Licences />
  </div>
);
