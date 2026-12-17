import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, Minus, Plus } from "lucide-react";
import { BLUE_PATHS, GOLD_PATHS, TEAL_PATHS } from "./logoPaths";
import { t } from "./i18n";

export function Emblem({ className, mono }: { className?: string; mono?: boolean }) {
  const paths = (list: string[], fill: string) =>
    list.map((d) => <path key={d.slice(0, 16)} d={d} className={mono ? "fill-white" : fill} />);
  return (
    <svg viewBox="20 20 700 840" className={className} aria-hidden="true">
      {paths(TEAL_PATHS, "fill-[#0f8a74] dark:fill-[#3fc4aa]")}
      {paths(BLUE_PATHS, "fill-[#0a3ea8] dark:fill-[#7ea8ff]")}
      {paths(GOLD_PATHS, "fill-spark")}
    </svg>
  );
}

/** The four-pointed spark from the emblem. */
export function Spark({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 text-spark ${className}`} aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 0c.9 7.2 3.8 10.8 12 12-8.2 1.2-11.1 4.8-12 12-.9-7.2-3.8-10.8-12-12C8.2 10.8 11.1 7.2 12 0Z"
      />
    </svg>
  );
}

export function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="link inline-flex items-center gap-1.5">
      {children}
      <ArrowRight className="size-4 rtl:-scale-x-100" aria-hidden="true" />
    </Link>
  );
}

export function PageHeader({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string | string[];
  children?: ReactNode;
}) {
  return (
    <header className="border-b border-line bg-mist">
      <div className="wrap py-14 sm:py-20">
        <h1 className="display max-w-[18ch] text-[clamp(2.4rem,1.6rem+3.2vw,4.25rem)]">{t(title)}</h1>
        <p className="lead mt-5">{[intro].flat().map((s) => t(s)).join(" ")}</p>
        {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
      </div>
    </header>
  );
}

export function Checks({ items }: { items: string[] }) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item} className="flex gap-3">
          <Check className="mt-1 size-4 shrink-0 text-jade" strokeWidth={3} aria-hidden="true" />
          <span>{t(item)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Questions that open and close one by one. */
export function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="border-t border-line">
      {items.map((f) => (
        <details key={f.q} className="group border-b border-line">
          <summary className="flex list-none items-center justify-between gap-6 py-5 text-lg font-semibold hover:text-azure [&::-webkit-details-marker]:hidden">
            {t(f.q)}
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-mist text-azure" aria-hidden="true">
              <Plus className="size-5 group-open:hidden" />
              <Minus className="hidden size-5 group-open:block" />
            </span>
          </summary>
          <p className="max-w-[64ch] pb-6 leading-relaxed text-body">{t(f.a)}</p>
        </details>
      ))}
    </div>
  );
}

export function InDevelopment({ dark }: { dark?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ${
        dark ? "bg-white/15 text-white" : "bg-notice text-notice-ink"
      }`}
    >
      <Spark className="size-3" /> {t("In development")}
    </span>
  );
}

/** "In development" or "Available now", as the dashboard says. */
export function ProductStatus({ available, dark }: { available: boolean; dark?: boolean }) {
  if (!available) return <InDevelopment dark={dark} />;
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ${
        dark ? "bg-white/15 text-white" : "bg-success text-jade"
      }`}
    >
      <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> {t("Available now")}
    </span>
  );
}

export function ClosingCall({
  title = "Tell us the problem you want to solve.",
  text = "We will propose a clear plan and price. No technical words needed.",
  to = "/start",
  label = "Start a project",
}) {
  return (
    <section className="relative overflow-hidden bg-brand text-white">
      <Emblem
        mono
        className="pointer-events-none absolute -top-24 end-[-4rem] h-[34rem] opacity-10 max-md:hidden"
      />
      <div className="wrap relative py-16 sm:py-24">
        <h2 className="h2 max-w-[16ch]">{t(title)}</h2>
        <p className="mt-4 max-w-[50ch] text-lg text-white/90">{t(text)}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to={to} className="btn-light">
            {t(label)}
          </Link>
          <Link to="/contact" className="btn border border-white/60 hover:bg-white/10">
            {t("Contact us")}
          </Link>
        </div>
      </div>
    </section>
  );
}
