import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Mail, MessageCircle, PenLine, Phone, Search, Send, Trash2 } from "lucide-react";
import { AdminService } from "../../api/admin.service";
import { labelFor } from "../../site/content";
import { LANGUAGES } from "../../site/i18n";
import type { Application, Lead, Partnership, Reply } from "../../types";
import ConfirmationModal from "./ConfirmationModal";
import { useEmail } from "./useEmail";

type Resource = "partnerships" | "applications" | "leads";
type Group = "client" | "student" | "product" | "career" | "message";

/** The three kinds of record, in one shape. */
interface Enquiry {
  key: string;
  resource: Resource;
  id: number;
  group: Group;
  name: string;
  organization: string;
  email: string;
  phone: string;
  about: string;
  text: string;
  locale: string;
  status: string;
  notes: string;
  created: string;
  details: [label: string, value: string][];
}

const GROUPS: { id: Group; label: string; one: string }[] = [
  { id: "client", label: "Clients", one: "Project request" },
  { id: "student", label: "Students", one: "Academy application" },
  { id: "product", label: "Product interest", one: "Product interest" },
  { id: "career", label: "Job applicants", one: "Job application" },
  { id: "message", label: "Messages", one: "Message" },
];
const STATUSES = [
  { id: "pending", label: "New", style: "bg-amber-100 text-amber-900" },
  { id: "in-review", label: "In progress", style: "bg-blue-100 text-blue-900" },
  { id: "approved", label: "Approved", style: "bg-emerald-100 text-emerald-900" },
  { id: "completed", label: "Resolved", style: "bg-emerald-100 text-emerald-900" },
  { id: "rejected", label: "Declined", style: "bg-red-100 text-red-900" },
];
const FOLDERS = [
  { id: "new", label: "New", has: (s: string) => s === "pending" },
  { id: "progress", label: "In progress", has: (s: string) => s === "in-review" },
  { id: "closed", label: "Closed", has: (s: string) => !["pending", "in-review"].includes(s) },
  { id: "all", label: "All", has: () => true },
] as const;
type Folder = (typeof FOLDERS)[number]["id"] | "sent";

const SUBJECT: Record<Group, string> = {
  client: "Your project request to Solertia Novarum",
  student: "Your application to the Solertia Novarum academy",
  product: "Your interest in our product",
  career: "Your job application to Solertia Novarum",
  message: "Your message to Solertia Novarum",
};
const languageName = (code: string) => LANGUAGES.find((l) => l.code === code)?.name ?? "English";
const when = (date: string) =>
  new Date(date).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const filled = (rows: [string, string | null | undefined][]) =>
  rows.filter((r): r is [string, string] => Boolean(r[1]));

function toEnquiries(p: Partnership[], a: Application[], l: Lead[]): Enquiry[] {
  const common = (r: Partnership | Application | Lead) => ({
    id: r.id,
    email: r.email,
    phone: r.phone ?? "",
    locale: r.locale ?? "en",
    status: r.status || "pending",
    notes: r.notes ?? "",
    created: r.created_at,
  });
  return [
    ...p.map((r): Enquiry => ({
      ...common(r),
      key: `partnerships-${r.id}`,
      resource: "partnerships",
      group: "client",
      name: r.contact_name,
      organization: r.company_name,
      about: (r.selected_services ?? []).map(labelFor).join(", ") || "Project request",
      text: r.project_scope,
      details: filled([
        ["Budget", r.budget_range],
        ["Needed", r.timeline],
      ]),
    })),
    ...a.map((r): Enquiry => ({
      ...common(r),
      key: `applications-${r.id}`,
      resource: "applications",
      group: "student",
      name: r.full_name,
      organization: r.institution ?? "",
      about: labelFor(r.track_id),
      text: r.statement ?? "",
      details: filled([
        ["Currently", r.education_level],
        ["Coding experience", r.experience_level],
        ["Level check", r.placement],
      ]),
    })),
    ...l.map((r): Enquiry => ({
      ...common(r),
      key: `leads-${r.id}`,
      resource: "leads",
      group: r.kind === "contact" ? "message" : r.kind,
      name: r.full_name,
      organization: r.organization ?? "",
      about: r.product ? r.subject || labelFor(r.product) : r.subject || "Message",
      text: r.message ?? "",
      details: filled([
        ["Role", r.role],
        ["CV or portfolio", r.link],
      ]),
    })),
  ].sort((x, y) => +new Date(y.created) - +new Date(x.created));
}

const input =
  "block w-full rounded-lg border border-line-strong bg-page px-3 py-2.5 text-ink focus:border-azure focus:outline-3 focus:outline-azure/25";
const primary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand px-4 font-semibold text-white hover:bg-brand-deep disabled:opacity-60";
const quiet =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line-strong px-4 font-semibold text-ink hover:bg-mist disabled:opacity-60";

const Badge = ({ status }: { status: string }) => {
  const s = STATUSES.find((x) => x.id === status) ?? STATUSES[0];
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${s.style}`}>{s.label}</span>
  );
};

export interface InboxProps {
  partnerships: Partnership[];
  applications: Application[];
  leads: Lead[];
  replies: Reply[];
  /** Reloads every list, without hiding this screen. */
  reload: () => Promise<void>;
}

export function Inbox({ partnerships, applications, leads, replies, reload }: InboxProps) {
  const all = useMemo(
    () => toEnquiries(partnerships, applications, leads),
    [partnerships, applications, leads],
  );
  const [folder, setFolder] = useState<Folder>("new");
  const [group, setGroup] = useState<Group | "any">("any");
  const [search, setSearch] = useState("");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  // Read after a slow send, to leave someone who has moved on where they are
  const stillComposing = useRef(false);

  const inGroup = all.filter((e) => group === "any" || e.group === group);
  const words = search.trim().toLowerCase();
  const shown = inGroup.filter(
    (e) =>
      FOLDERS.find((f) => f.id === folder)?.has(e.status) &&
      (!words ||
        [e.name, e.organization, e.email, e.phone, e.about, e.text, e.notes].join(" ").toLowerCase().includes(words)),
  );
  const sent = replies.filter((r) => `${r.to_email} ${r.subject} ${r.body}`.toLowerCase().includes(words));
  const open = all.find((e) => e.key === openKey);

  const choose = (key: string | null, compose = false) => {
    setOpenKey(key);
    setComposing(compose);
    stillComposing.current = compose;
  };

  return (
    <section aria-label="Inbox" className="text-ink">
      <div className="flex flex-wrap items-center gap-2">
        {[...FOLDERS, { id: "sent" as const, label: "Sent emails" }].map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={folder === f.id}
            onClick={() => {
              setFolder(f.id);
              choose(null);
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg px-4 font-semibold text-body hover:bg-mist aria-pressed:bg-brand aria-pressed:text-white"
          >
            {f.label}
            <span className="text-sm tabular-nums opacity-80">
              {"has" in f ? inGroup.filter((e) => f.has(e.status)).length : replies.length}
            </span>
          </button>
        ))}
        <button type="button" onClick={() => choose(null, true)} className={`${quiet} sm:ms-auto`}>
          <PenLine className="size-4" aria-hidden="true" /> New email
        </button>
      </div>

      <div className="mt-4 grid overflow-hidden rounded-xl border border-line bg-page lg:h-[calc(100dvh-13rem)] lg:min-h-[36rem] lg:grid-cols-[22rem_1fr]">
        <div
          className={`flex min-h-0 min-w-0 flex-col border-line lg:border-e ${open || composing ? "max-lg:hidden" : ""}`}
        >
          <div className="space-y-2 border-b border-line p-3">
            <label className="relative block">
              <span className="sr-only">Search the inbox</span>
              <Search className="absolute start-3 top-3.5 size-4 text-body" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, email, phone or words"
                className={`${input} ps-9`}
              />
            </label>
            {folder !== "sent" && (
              <label className="block">
                <span className="sr-only">Show</span>
                <select value={group} onChange={(e) => setGroup(e.target.value as Group | "any")} className={input}>
                  <option value="any">Everyone</option>
                  {GROUPS.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
            {folder === "sent"
              ? sent.map((r) => (
                  <li key={r.id}>
                    <details className="px-4 py-3">
                      <summary className="list-none">
                        <span className="block truncate font-semibold">{r.to_email}</span>
                        <span className="block truncate text-sm">{r.subject}</span>
                        <span className="text-sm text-body">{when(r.created_at)}</span>
                      </summary>
                      <p dir="auto" className="mt-2 text-sm whitespace-pre-wrap">
                        {r.body}
                      </p>
                    </details>
                  </li>
                ))
              : shown.map((e) => (
                  <li key={e.key}>
                    <button
                      type="button"
                      onClick={() => choose(e.key)}
                      aria-current={openKey === e.key}
                      className="block w-full px-4 py-3 text-start hover:bg-mist focus-visible:-outline-offset-2 aria-[current=true]:bg-mist"
                    >
                      <span className="flex items-center justify-between gap-3">
                        <span className="truncate font-semibold">{e.name}</span>
                        <Badge status={e.status} />
                      </span>
                      <span className="mt-0.5 block truncate text-sm">{e.about}</span>
                      <span className="mt-0.5 flex justify-between gap-3 text-sm text-body">
                        <span className="truncate">{GROUPS.find((g) => g.id === e.group)!.one}</span>
                        <span className="shrink-0">{new Date(e.created).toLocaleDateString()}</span>
                      </span>
                    </button>
                  </li>
                ))}
            {(folder === "sent" ? sent : shown).length === 0 && (
              <li className="px-4 py-12 text-center text-body">
                {words
                  ? "Nothing matches this search."
                  : folder === "new"
                    ? "Nothing new. Everyone has an answer."
                    : "Nothing here yet."}
              </li>
            )}
          </ul>
        </div>

        <div className={`min-h-0 min-w-0 overflow-y-auto ${open || composing ? "" : "max-lg:hidden"}`}>
          {composing ? (
            <div className="p-5 sm:p-7">
              <Back onClick={() => choose(null)} />
              <h2 className="h3">New email</h2>
              <Composer
                onSent={async () => {
                  await reload();
                  if (!stillComposing.current) return;
                  setFolder("sent");
                  choose(null);
                }}
              />
            </div>
          ) : open ? (
            <Conversation
              key={open.key}
              enquiry={open}
              replies={replies.filter((r) => r.resource === open.resource && r.record_id === open.id)}
              others={all.filter((e) => e.email === open.email && e.key !== open.key)}
              onOpen={choose}
              onBack={() => choose(null)}
              reload={reload}
            />
          ) : (
            <div className="grid h-full place-items-center p-10 text-center text-body">
              <p>
                <Mail className="mx-auto mb-3 size-8 text-azure" aria-hidden="true" />
                Choose an enquiry to read it, reply and follow it up.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

const Back = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} className="mb-4 inline-flex min-h-11 items-center gap-2 font-semibold text-azure lg:hidden">
    <ArrowLeft className="size-4" aria-hidden="true" /> Back to the list
  </button>
);

function Conversation({
  enquiry: e,
  replies,
  others,
  onOpen,
  onBack,
  reload,
}: {
  enquiry: Enquiry;
  replies: Reply[];
  others: Enquiry[];
  onOpen: (key: string) => void;
  onBack: () => void;
  reload: () => Promise<void>;
}) {
  const [notes, setNotes] = useState(e.notes);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState({ ok: true, text: "" });
  const [deleting, setDeleting] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const save = async (status: string) => {
    setBusy(true);
    const res = await AdminService.updateRecord(e.resource, e.id, { status, notes });
    if (res.status === 200) await reload();
    setResult(res.status === 200 ? { ok: true, text: "Saved." } : { ok: false, text: res.error ?? "Not saved. Try again." });
    setBusy(false);
  };
  const remove = async () => {
    setBusy(true);
    const res = await AdminService.deleteRecord(e.resource, e.id);
    setBusy(false);
    setDeleting(false);
    if (res.status !== 200) return setResult({ ok: false, text: res.error ?? "Not deleted. Try again." });
    onBack();
    await reload();
  };
  // wa.me needs the country code; local Rwandan numbers start with 0
  const digits = e.phone.replace(/\D/g, "").replace(/^0(?=7\d{8}$)/, "250");

  return (
    <article className="p-5 sm:p-7">
      <Back onClick={onBack} />
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 ref={heading} tabIndex={-1} className="h2 text-3xl! outline-none">
            {e.name}
          </h2>
          <p className="mt-1.5 text-body">
            {[e.organization, GROUPS.find((g) => g.id === e.group)!.one, when(e.created)].filter(Boolean).join(" · ")}
          </p>
          <p className="mt-1 break-all">
            {e.email}
            {e.phone && ` · ${e.phone}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {e.phone && (
            <>
              <a href={`tel:${e.phone.replace(/[^\d+]/g, "")}`} className={quiet}>
                <Phone className="size-4" aria-hidden="true" /> Call
              </a>
              <a href={`https://wa.me/${digits}`} target="_blank" rel="noreferrer" className={quiet}>
                <MessageCircle className="size-4" aria-hidden="true" /> WhatsApp
              </a>
            </>
          )}
        </div>
      </header>

      <div className="mt-6 grid gap-8 xl:grid-cols-[1fr_17rem]">
        <div className="min-w-0 space-y-6">
          <div className="rounded-xl bg-mist p-5">
            <p className="font-semibold">{e.about}</p>
            {e.text && (
              <p dir="auto" className="mt-2 leading-relaxed break-words whitespace-pre-wrap">
                {e.text}
              </p>
            )}
            {e.details.length > 0 && (
              <dl className="mt-4 grid gap-x-6 gap-y-2 border-t border-line pt-4 sm:grid-cols-2">
                {e.details.map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-sm text-body">{k}</dt>
                    <dd className="font-medium break-words">
                      {/^https?:\/\//i.test(v) ? (
                        <a href={v} target="_blank" rel="noopener noreferrer nofollow" className="text-azure underline">
                          {v}
                        </a>
                      ) : (
                        v
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>

          {[...replies].reverse().map((r) => (
            <div key={r.id} className="ms-6 rounded-xl border border-line p-5 sm:ms-12">
              <p className="text-sm text-body">
                {r.sent_by ?? "Admin"} replied, {when(r.created_at)}
              </p>
              <p className="mt-1 font-semibold">{r.subject}</p>
              <p dir="auto" className="mt-2 leading-relaxed break-words whitespace-pre-wrap">
                {r.body}
              </p>
            </div>
          ))}

          <div>
            <h3 className="h3">{replies.length ? "Write again" : "Reply"}</h3>
            <p className="mt-1 text-sm text-body">
              Goes by email. The greeting and company signature are added
              {e.locale !== "en" && <> in <strong>{languageName(e.locale)}</strong>, the language this person was reading</>}.
              Their answer arrives in the company mailbox.
            </p>
            <Composer
              record={e}
              subject={replies[0]?.subject ?? SUBJECT[e.group]}
              onSent={reload}
            />
          </div>
        </div>

        <aside className="space-y-5 xl:border-s xl:border-line xl:ps-6">
          <label className="block font-semibold">
            Status
            <select
              value={e.status}
              disabled={busy}
              onChange={(ev) => save(ev.target.value)}
              className={`${input} mt-1.5 font-normal`}
            >
              {STATUSES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <div>
            <label className="block font-semibold">
              Private notes
              <textarea
                rows={4}
                value={notes}
                onChange={(ev) => setNotes(ev.target.value)}
                className={`${input} mt-1.5 font-normal`}
              />
            </label>
            <button
              type="button"
              disabled={busy || notes === e.notes}
              onClick={() => save(e.status)}
              className={`${quiet} mt-2 w-full`}
            >
              Save notes
            </button>
            <p role="status" className={`mt-2 text-sm ${result.ok ? "text-jade" : "text-red-700"}`}>
              {result.text}
            </p>
          </div>
          <p className="text-sm text-body">
            Reads the site in <strong className="text-ink">{languageName(e.locale)}</strong>
          </p>
          {others.length > 0 && (
            <div>
              <h3 className="font-semibold">Also from this person</h3>
              <ul className="mt-1">
                {others.map((o) => (
                  <li key={o.key}>
                    <button
                      type="button"
                      onClick={() => onOpen(o.key)}
                      className="min-h-11 text-start text-azure underline underline-offset-4"
                    >
                      {o.about}, {new Date(o.created).toLocaleDateString()}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <button
            type="button"
            onClick={() => setDeleting(true)}
            className="inline-flex min-h-11 items-center gap-2 font-semibold text-red-700 hover:underline"
          >
            <Trash2 className="size-4" aria-hidden="true" /> Delete
          </button>
        </aside>
      </div>
      <ConfirmationModal
        isOpen={deleting}
        onClose={() => setDeleting(false)}
        onConfirm={remove}
        title={`Delete the enquiry from ${e.name}?`}
        message="This removes it for good, with its notes and the replies sent."
        confirmText="Delete"
        loading={busy}
        danger
      />
    </article>
  );
}

function Composer({
  record,
  subject: firstSubject = "",
  onSent,
}: {
  record?: Enquiry;
  subject?: string;
  onSent: () => Promise<void>;
}) {
  const to = useEmail();
  const [subject, setSubject] = useState(firstSubject);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState({ ok: true, text: "" });

  const send = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    if (!record && !to.check()) return;
    const resolve = (ev.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "resolve";
    setBusy(true);
    setResult({ ok: true, text: "" });
    const res = await AdminService.sendReply({
      ...(record ? { resource: record.resource, recordId: record.id } : { to: to.value }),
      subject,
      message,
      // Writing again to someone approved or resolved keeps that status
      status: resolve ? "completed" : record && record.status !== "pending" ? record.status : "in-review",
    });
    setBusy(false);
    if (res.status !== 200) return setResult({ ok: false, text: res.error ?? "Not sent. Try again." });
    setMessage("");
    setResult({ ok: true, text: res.data?.warning ?? `Sent to ${record?.email ?? to.value}.` });
    await onSent();
  };

  return (
    <form noValidate onSubmit={send} className="mt-4 space-y-4">
      {!record && (
        <div>
          <label className="block font-semibold">
            To
            <input
              {...to.field}
              required
              className={`${input} mt-1.5 font-normal aria-[invalid=true]:border-red-700`}
            />
          </label>
          {to.note("text-red-700")}
        </div>
      )}
      <label className="block font-semibold">
        Subject
        <input
          required
          maxLength={200}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className={`${input} mt-1.5 font-normal`}
        />
      </label>
      <label className="block font-semibold">
        Message
        <textarea
          required
          dir="auto"
          rows={6}
          maxLength={10000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className={`${input} mt-1.5 font-normal`}
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button className={primary} disabled={busy}>
          <Send className="size-4" aria-hidden="true" /> {busy ? "Sending…" : "Send"}
        </button>
        {record && (
          <button className={quiet} disabled={busy} value="resolve">
            Send and resolve
          </button>
        )}
        <p role="status" className={result.ok ? "text-jade" : "text-red-700"}>
          {result.text}
        </p>
      </div>
    </form>
  );
}
