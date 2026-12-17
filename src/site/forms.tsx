import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { CircleAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { whatsapp } from "./content";
import { MESSAGES, isEmail, isLink, oneLine } from "./checks";
import { COUNTRIES, HOME_COUNTRY } from "./countries";
import { MESSAGE_LENGTH } from "./form-options";
import { currentLanguage, rich, t } from "./i18n";

type Errors = Record<string, string>;

interface FieldShell {
  label: string;
  name: string;
  errors: Errors;
  hint?: string;
  optional?: boolean;
}

function Shell({
  id,
  label,
  name,
  errors,
  hint,
  optional,
  children,
}: FieldShell & { id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {t(label)} {optional && <span className="font-normal text-body">{t("(optional)")}</span>}
      </label>
      {children}
      {hint && !errors[name] && (
        <p id={`${id}-note`} className="mt-1.5 text-sm text-body">
          {t(hint)}
        </p>
      )}
      {errors[name] && (
        <p id={`${id}-note`} role="alert" className="mt-1.5 flex items-start gap-1.5 text-sm font-semibold text-red-700">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {t(errors[name])}
        </p>
      )}
    </div>
  );
}

const aria = (id: string, p: FieldShell) => ({
  id,
  name: p.name,
  required: !p.optional,
  "aria-invalid": Boolean(p.errors[p.name]),
  "aria-describedby": p.errors[p.name] || p.hint ? `${id}-note` : undefined,
  className: "field",
});

export function Input(
  p: FieldShell & Pick<InputHTMLAttributes<HTMLInputElement>, "type" | "autoComplete" | "placeholder" | "maxLength" | "autoFocus">,
) {
  const id = useId();
  return (
    <Shell id={id} {...p}>
      <input
        {...aria(id, p)}
        type={p.type ?? "text"}
        autoComplete={p.autoComplete}
        placeholder={p.placeholder && t(p.placeholder)}
        maxLength={p.maxLength ?? 255}
        autoFocus={p.autoFocus}
      />
    </Shell>
  );
}

export function TextArea(
  p: FieldShell & Pick<TextareaHTMLAttributes<HTMLTextAreaElement>, "placeholder">,
) {
  const id = useId();
  const [used, setUsed] = useState(0);
  const left = MESSAGE_LENGTH - used;
  const attributes = aria(id, p);
  return (
    <Shell id={id} {...p}>
      <textarea
        {...attributes}
        aria-describedby={[attributes["aria-describedby"], `${id}-count`].filter(Boolean).join(" ")}
        rows={6}
        maxLength={MESSAGE_LENGTH}
        placeholder={p.placeholder && t(p.placeholder)}
        onChange={(e) => setUsed(e.target.value.length)}
      />
      <p
        id={`${id}-count`}
        className={`mt-1.5 text-end text-sm tabular-nums ${left <= 250 ? "font-semibold text-red-700" : "text-body"}`}
      >
        {t("{used} of {limit} characters", { used, limit: MESSAGE_LENGTH })}
      </p>
      {/* Spoken only near the limit, not after every key */}
      <p role="status" className="sr-only">
        {left <= 250 && left % 50 === 0 ? t("{count} characters left", { count: left }) : ""}
      </p>
    </Shell>
  );
}

export function Select(
  p: FieldShell & { children: ReactNode; defaultValue?: string; onChange?: (value: string) => void },
) {
  const id = useId();
  return (
    <Shell id={id} {...p}>
      <select
        {...aria(id, p)}
        defaultValue={p.defaultValue ?? ""}
        onChange={(e) => p.onChange?.(e.target.value)}
      >
        {p.children}
      </select>
    </Shell>
  );
}

/** Country and number, checked together. The server stores the number with its country code. */
export function PhoneInput({
  errors,
  required,
  label: title = "Phone or WhatsApp",
  hint = "Choose the country, then type the number.",
}: {
  errors: Errors;
  required?: boolean;
  label?: string;
  hint?: string;
}) {
  const id = useId();
  const [country, setCountry] = useState(HOME_COUNTRY);
  // Names differ between browsers and the build server, so they wait for the browser
  const [names, setNames] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    const display = new Intl.DisplayNames([currentLanguage(), "en"], { type: "region" });
    setNames(new Map(COUNTRIES.map((c) => [c.code, display.of(c.code) ?? c.code])));
  }, []);
  const label = (code: string) => names.get(code) ?? code;
  const sorted = [...COUNTRIES].sort(
    (a, b) =>
      Number(b.code === HOME_COUNTRY) - Number(a.code === HOME_COUNTRY) ||
      label(a.code).localeCompare(label(b.code), currentLanguage()),
  );
  const field = { label: title, name: "phone", optional: !required, errors };
  return (
    <Shell id={id} {...field} hint={hint}>
      <div className="flex gap-2" dir="ltr">
        <select
          name="phoneCountry"
          aria-label={t("Country of the phone number")}
          autoComplete="country"
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          className="field w-[42%]! shrink-0"
        >
          {sorted.map((c) => (
            <option key={c.code} value={c.code}>
              {label(c.code)} (+{c.dial})
            </option>
          ))}
        </select>
        <div className="relative min-w-0 flex-1">
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-body" aria-hidden="true">
            +{COUNTRIES.find((c) => c.code === country)!.dial}
          </span>
          <input
            {...aria(id, { ...field, hint })}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={30}
            className="field pl-[4.25rem]!"
          />
        </div>
      </div>
    </Shell>
  );
}

/**
 * Query string values, available only after the first render. Pages are prerendered
 * without a query, so reading it during render would break hydration.
 */
export function useQuery() {
  const [query, setQuery] = useState<URLSearchParams | null>(null);
  useEffect(() => setQuery(new URLSearchParams(window.location.search)), []);
  return { ready: query !== null, get: (key: string) => query?.get(key) ?? "" };
}

const loadPhoneRules = () => import("./phone");

/** What is wrong with each answer, read from the form as it is now. The server checks everything again. */
async function findErrors(form: HTMLFormElement): Promise<Errors> {
  // Without the phone rules (a lost connection, for example) the server decides about the number
  const rules = new FormData(form).get("phone") ? await loadPhoneRules().catch(() => null) : null;
  const data = new FormData(form);
  const value = (name: string) => oneLine(String(data.get(name) ?? ""));
  const errors: Errors = {};
  for (const field of form.querySelectorAll<HTMLInputElement>("[name][required]"))
    if (!value(field.name)) errors[field.name] = MESSAGES.required;
  if (value("email") && !isEmail(value("email"))) errors.email = MESSAGES.email;
  if (value("link") && !isLink(value("link"))) errors.link = MESSAGES.link;
  if (rules && value("phone") && !rules.formatPhone(value("phone"), value("phoneCountry")))
    errors.phone = MESSAGES.phone;
  return errors;
}

export function LeadForm({
  endpoint,
  extra,
  lists = [],
  button,
  success,
  result,
  children,
}: {
  endpoint: string;
  /** Fixed values sent with the form. */
  extra?: Record<string, unknown>;
  /** Names of checkbox groups, sent as arrays. */
  lists?: string[];
  button: string;
  success: { title: string; text?: string; values?: Record<string, string> };
  /** Shown after the success text, built from what the server answered. */
  result?: (data: any) => ReactNode;
  children: (errors: Errors) => ReactNode;
}) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [answer, setAnswer] = useState<unknown>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [problem, setProblem] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const doneHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (state === "done") doneHeading.current?.focus();
  }, [state]);
  // After a refused attempt, not while someone is still filling the form in
  const [refusals, setRefusals] = useState(0);
  useEffect(() => {
    if (refusals) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [refusals]);

  const refuse = (found: Errors) => {
    setErrors(found);
    setState("idle");
    setRefusals((n) => n + 1);
  };

  const recheck = async (name: string) => {
    if (!form.current) return;
    const { [name]: problem } = await findErrors(form.current);
    setErrors(({ [name]: _, ...others }) => (problem ? { ...others, [name]: problem } : others));
  };
  const leave = (e: FocusEvent<HTMLFormElement>) => {
    const field = e.target as Element as HTMLInputElement;
    const next = (e.relatedTarget as HTMLInputElement | null)?.name;
    const name = field.name === "phoneCountry" ? "phone" : field.name;
    // Moving between the country and the number is still one answer
    if (name === "phone" && (next === "phone" || next === "phoneCountry")) return;
    const answer = form.current?.elements.namedItem(name) as HTMLInputElement | null;
    if (["email", "phone", "link"].includes(name) && answer?.value.trim()) void recheck(name);
  };
  const change = (e: FormEvent<HTMLFormElement>) => {
    const { name } = e.target as HTMLInputElement;
    const answer = name === "phoneCountry" ? "phone" : name;
    if (errors[answer]) void recheck(answer);
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const target = e.currentTarget;
    setState("sending");
    setProblem("");
    const found = await findErrors(target);
    if (Object.keys(found).length) return refuse(found);
    setErrors({});

    const data = new FormData(target);
    const body: Record<string, unknown> = { ...Object.fromEntries(data), ...extra, locale: currentLanguage() };
    for (const name of lists) body[name] = data.getAll(name);

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        setAnswer((await res.json().catch(() => ({}))).data ?? null);
        return setState("done");
      }
      const reply = await res.json().catch(() => ({}));
      refuse(reply.fields ?? {});
      setProblem(reply.error ?? "We could not send this. Please try again.");
    } catch {
      setProblem("No connection. Check your internet and try again. Your answers are still here.");
    }
    setState("idle");
  };

  if (state === "done")
    return (
      <div className="rounded-xl border border-jade/40 bg-success p-7">
        <h3 ref={doneHeading} tabIndex={-1} className="h3 outline-none">
          {t(success.title)}
        </h3>
        {success.text && <p className="mt-2 leading-relaxed text-body">{t(success.text, success.values)}</p>}
        {result?.(answer)}
        <p className="mt-4">
          {t("In a hurry?")}{" "}
          <a className="link" href={whatsapp(t("Hello Solertia Novarum, I just wrote on your website.") + " ")}>
            {t("Message us on WhatsApp")}
          </a>
        </p>
      </div>
    );

  return (
    <form ref={form} noValidate onSubmit={submit} onBlur={leave} onChange={change} className="space-y-5">
      {children(errors)}
      {/* Hidden from people; bots fill it in. */}
      <div className="sr-only" aria-hidden="true">
        <label>
          {t("Website")}
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <p role="alert" className={problem ? "rounded-lg bg-red-50 p-3 font-semibold text-red-800" : "hidden"}>
        {t(problem)}
      </p>
      <button className="btn-primary w-full sm:w-auto" disabled={state === "sending"}>
        {state === "sending" ? t("Sending…") : t(button)}
      </button>
      <p className="text-sm text-body">
        {rich("We use these details only to reply to you. Read our <a>privacy notice</a>.", {
          a: (text) => (
            <Link to="/privacy" className="link">
              {text}
            </Link>
          ),
        })}
      </p>
    </form>
  );
}
