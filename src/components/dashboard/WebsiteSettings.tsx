import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { AdminService } from "../../api/admin.service";
import { JOB_TYPES, PLAN_GROUPS, convert, money, type Job, type Rates } from "../../site/pricing";
import { NETWORKS, type SocialLinks } from "../../site/social";
import { PAYMENT_METHODS, type PaymentDetails } from "../../site/catalog";
import { CLEAR, LOAD_FAILED, Status, input, primary, quiet } from "./form-kit";

function Prices() {
  const [amounts, setAmounts] = useState<Record<string, string> | null>(null);
  const [rates, setRates] = useState<Rates | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(CLEAR);

  useEffect(() => {
    AdminService.getSite("prices").then((res) => {
      if (res.status !== 200) return setResult(LOAD_FAILED);
      const { prices, rates } = res.data.data;
      setAmounts(Object.fromEntries(Object.entries(prices).map(([id, n]) => [id, String(n)])));
      setRates(rates);
    });
  }, []);

  const save = async () => {
    setBusy(true);
    const value = Object.fromEntries(
      Object.entries(amounts ?? {})
        .filter(([, v]) => v.trim())
        .map(([id, v]) => [id, Number(v)]),
    );
    const res = await AdminService.saveSite("prices", value);
    setBusy(false);
    setResult(
      res.status === 200
        ? { ok: true, text: "Saved. The pricing page shows these prices now." }
        : { ok: false, text: res.data?.error ?? res.error ?? "Not saved. Try again." },
    );
  };

  return (
    <section aria-labelledby="prices-title" className="rounded-xl border border-line bg-page p-6">
      <h2 id="prices-title" className="text-lg font-bold">
        Starting prices
      </h2>
      <p className="text-sm text-body">
        In Rwandan francs. The site converts them to each visitor's currency. Empty shows “Price on request”, 0 shows “Free”.
      </p>
      {amounts &&
        PLAN_GROUPS.map((group) => (
          <fieldset key={group.title} className="mt-6">
            <legend className="font-semibold">{group.title}</legend>
            <div className="mt-2 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {group.plans.map((plan) => {
                const amount = Number(amounts[plan.id]);
                return (
                  <div key={plan.id}>
                    <label htmlFor={`price-${plan.id}`} className="text-sm font-semibold">
                      {plan.name}, {plan.unit}
                    </label>
                    <input
                      id={`price-${plan.id}`}
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="1"
                      value={amounts[plan.id] ?? ""}
                      onChange={(e) => {
                        setAmounts({ ...amounts, [plan.id]: e.target.value });
                        setResult(CLEAR);
                      }}
                      className={input}
                    />
                    <p className="mt-1 min-h-5 text-sm text-body">
                      {rates && amount > 0 && `≈ ${money(convert(amount, "RWF", "USD", rates), "USD", "en")}`}
                    </p>
                  </div>
                );
              })}
            </div>
          </fieldset>
        ))}
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button type="button" onClick={save} disabled={busy || !amounts} className={primary}>
          {busy ? "Saving…" : "Save prices"}
        </button>
        <Status result={result} />
      </div>
    </section>
  );
}

function Jobs() {
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(CLEAR);

  useEffect(() => {
    AdminService.getSite("admin/jobs").then((res) =>
      res.status === 200 ? setJobs(res.data.data) : setResult(LOAD_FAILED),
    );
  }, []);

  const change = (next: Job[]) => {
    setJobs(next);
    setResult({ ok: true, text: "Not saved yet." });
  };
  const edit = (i: number, part: Partial<Job>) => change(jobs!.map((j, n) => (n === i ? { ...j, ...part } : j)));
  const save = async () => {
    setBusy(true);
    const res = await AdminService.saveSite("jobs", jobs);
    setBusy(false);
    setResult(
      res.status === 200
        ? { ok: true, text: "Saved. The careers page is up to date." }
        : { ok: false, text: res.data?.error ?? res.error ?? "Not saved. Try again." },
    );
  };
  const today = new Date().toLocaleDateString("en-CA");

  return (
    <section aria-labelledby="jobs-title" className="rounded-xl border border-line bg-page p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="jobs-title" className="text-lg font-bold">
            Job openings
          </h2>
          <p className="text-sm text-body">
            A job leaves the site after its closing date. Applications arrive in the inbox, under Job applicants.
          </p>
        </div>
        <button
          type="button"
          disabled={!jobs}
          onClick={() =>
            change([{ title: "", type: "Full-time", place: "Bugesera, Rwanda", description: "", closes: "" }, ...jobs!])
          }
          className={quiet}
        >
          <Plus className="size-4" aria-hidden="true" /> Add a job
        </button>
      </div>
      {jobs?.length === 0 && <p className="mt-5 text-body">No jobs. The careers page invites general applications.</p>}
      {jobs?.map((job, i) => (
        <fieldset key={i} className="mt-5 rounded-lg border border-line p-5">
          <legend className="px-1 font-semibold">
            {job.title || "New job"}
            {job.closes && job.closes < today && " (closed)"}
          </legend>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <label className="text-sm font-semibold">
              Title
              <input value={job.title} maxLength={150} onChange={(e) => edit(i, { title: e.target.value })} className={input} />
            </label>
            <label className="text-sm font-semibold">
              Type
              <select value={job.type} onChange={(e) => edit(i, { type: e.target.value as Job["type"] })} className={input}>
                {JOB_TYPES.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </label>
            <label className="text-sm font-semibold">
              Place
              <input value={job.place} maxLength={150} onChange={(e) => edit(i, { place: e.target.value })} className={input} />
            </label>
            <label className="text-sm font-semibold">
              Last day to apply
              <input type="date" value={job.closes} onChange={(e) => edit(i, { closes: e.target.value })} className={input} />
            </label>
          </div>
          <label className="mt-4 block text-sm font-semibold">
            Description: the work, what you expect, and what you offer
            <textarea
              rows={6}
              maxLength={5000}
              dir="auto"
              value={job.description}
              onChange={(e) => edit(i, { description: e.target.value })}
              className={input}
            />
          </label>
          <button
            type="button"
            onClick={() => change(jobs.filter((_, n) => n !== i))}
            className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-red-700 hover:underline"
          >
            <Trash2 className="size-4" aria-hidden="true" /> Remove
            <span className="sr-only"> {job.title}</span>
          </button>
        </fieldset>
      ))}
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button type="button" onClick={save} disabled={busy || !jobs} className={primary}>
          {busy ? "Saving…" : "Save jobs"}
        </button>
        <Status result={result} />
      </div>
    </section>
  );
}

function Social() {
  const [links, setLinks] = useState<SocialLinks | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(CLEAR);

  useEffect(() => {
    AdminService.getSite("social").then((res) =>
      res.status === 200 ? setLinks(res.data.data) : setResult(LOAD_FAILED),
    );
  }, []);

  const save = async () => {
    setBusy(true);
    const res = await AdminService.saveSite("social", links);
    setBusy(false);
    setErrors(res.data?.fields ?? {});
    setResult(
      res.status === 200
        ? { ok: true, text: "Saved. The footer shows these links now." }
        : { ok: false, text: res.data?.fields ? "Nothing saved. Check the marked addresses." : (res.error ?? "Not saved. Try again.") },
    );
  };

  return (
    <section aria-labelledby="social-title" className="rounded-xl border border-line bg-page p-6">
      <h2 id="social-title" className="text-lg font-bold">
        Social links
      </h2>
      <p className="text-sm text-body">Shown as icons in the footer. Leave a network empty to hide it.</p>
      {links && (
        <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {NETWORKS.map((n) => (
            <div key={n.id}>
              <label htmlFor={`social-${n.id}`} className="text-sm font-semibold">
                {n.name}
              </label>
              <input
                id={`social-${n.id}`}
                type="url"
                maxLength={300}
                placeholder={n.example}
                value={links[n.id] ?? ""}
                aria-invalid={Boolean(errors[n.id])}
                aria-describedby={errors[n.id] ? `social-${n.id}-error` : undefined}
                onChange={(e) => {
                  setLinks({ ...links, [n.id]: e.target.value });
                  setResult(CLEAR);
                }}
                className={input}
              />
              {errors[n.id] && (
                <p id={`social-${n.id}-error`} className="mt-1 text-sm font-semibold break-words text-red-700">
                  {errors[n.id]}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button type="button" onClick={save} disabled={busy || !links} className={primary}>
          {busy ? "Saving…" : "Save social links"}
        </button>
        <Status result={result} />
      </div>
    </section>
  );
}

const PAY_EXAMPLES: Record<string, string> = {
  "mtn-momo": "Number: 078 000 0000\nName: Solertia Novarum Ltd",
  "airtel-money": "Number: 073 000 0000\nName: Solertia Novarum Ltd",
  bank: "Bank: …\nAccount name: Solertia Novarum Ltd\nAccount number: …\nSWIFT: …",
};

function Payment() {
  const [details, setDetails] = useState<PaymentDetails | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(CLEAR);

  useEffect(() => {
    AdminService.getSite("admin/payment").then((res) =>
      res.status === 200 ? setDetails(res.data.data ?? {}) : setResult(LOAD_FAILED),
    );
  }, []);

  const save = async () => {
    setBusy(true);
    const res = await AdminService.saveSite("payment", details);
    setBusy(false);
    setResult(
      res.status === 200
        ? { ok: true, text: "Saved. New orders show these details." }
        : { ok: false, text: res.data?.error ?? res.error ?? "Not saved. Try again." },
    );
  };

  return (
    <section aria-labelledby="payment-title" className="rounded-xl border border-line bg-page p-6">
      <h2 id="payment-title" className="text-lg font-bold">
        Payment details
      </h2>
      <p className="text-sm text-body">
        Where customers send money for paid products. They see these details after they order, and in the order email.
        Leave a method empty to stop offering it; with all three empty, products cannot be ordered. When pawaPay is set
        up on the server, MTN and Airtel payments are collected automatically and these two boxes are not used.
      </p>
      {details && (
        <div className="mt-4 grid gap-5 lg:grid-cols-3">
          {PAYMENT_METHODS.map((m) => (
            <label key={m.id} className="text-sm font-semibold">
              {m.name}
              <textarea
                rows={4}
                maxLength={500}
                placeholder={PAY_EXAMPLES[m.id]}
                value={details[m.id] ?? ""}
                onChange={(e) => {
                  setDetails({ ...details, [m.id]: e.target.value });
                  setResult(CLEAR);
                }}
                className={`${input} font-mono text-sm`}
              />
            </label>
          ))}
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button type="button" onClick={save} disabled={busy || !details} className={primary}>
          {busy ? "Saving…" : "Save payment details"}
        </button>
        <Status result={result} />
      </div>
    </section>
  );
}

/** What the team changes on the public site without touching code. */
export const WebsiteSettings = () => (
  <div className="space-y-6 text-ink">
    <Prices />
    <Payment />
    <Jobs />
    <Social />
  </div>
);
