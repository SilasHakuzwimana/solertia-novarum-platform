import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Check, Languages, Menu, X } from "lucide-react";
import { PRODUCT_PATH, listings } from "./catalog";
import { COMPANY, COURSES, SERVICE_AREAS, whatsapp } from "./content";
import { useSavedProducts } from "./live";
import Announcement from "./Announcement";
import { isPage, metaFor } from "./meta";
import { SocialIcons } from "./social";
import { ThemeToggle } from "./theme";
import { Emblem } from "./ui";
import { LANGUAGES, currentLanguage, prefixOf, t } from "./i18n";

const NAV = [
  { to: "/services", label: "Services" },
  { to: "/products", label: "Products" },
  { to: "/academy", label: "Academy" },
  { to: "/pricing", label: "Pricing" },
  { to: "/careers", label: "Careers" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
];

const iconButton =
  "grid size-12 cursor-pointer place-items-center rounded-lg border border-line hover:bg-mist";

/** Each language has its own address, so these are ordinary links that search engines can follow. */
function LanguageMenu() {
  const { pathname } = useLocation();
  const menu = useRef<HTMLDetailsElement>(null);
  const current = LANGUAGES.find((l) => l.code === currentLanguage())!;
  const known = isPage(pathname) || PRODUCT_PATH.test(pathname) ? pathname : "/";

  useEffect(() => {
    const close = (e: Event) => {
      const el = menu.current;
      if (!el?.open) return;
      if (e instanceof KeyboardEvent) {
        if (e.key !== "Escape") return;
        el.querySelector("summary")?.focus();
      } else if (el.contains(e.target as Node)) return;
      el.open = false;
    };
    const events = ["keydown", "pointerdown", "focusin"];
    events.forEach((name) => document.addEventListener(name, close));
    return () => events.forEach((name) => document.removeEventListener(name, close));
  }, []);

  return (
    <details ref={menu} className="relative">
      <summary
        className={`${iconButton} list-none [&::-webkit-details-marker]:hidden`}
        aria-label={`${t("Change language")}: ${current.name}`}
        title={t("Change language")}
      >
        <Languages className="size-5" aria-hidden="true" />
      </summary>
      <ul className="absolute end-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-xl border border-line bg-page py-1.5 shadow-xl">
        {LANGUAGES.map((l) => (
          <li key={l.code}>
            <a
              href={(prefixOf(l.code) + known).replace(/(.)\/$/, "$1")}
              hrefLang={l.code}
              lang={l.code}
              aria-current={l.code === current.code ? "true" : undefined}
              onClick={(e) => {
                // Keep ?program=… and #courses, which are unknown while prerendering
                e.currentTarget.search = window.location.search;
                e.currentTarget.hash = window.location.hash;
              }}
              className="flex min-h-11 items-center justify-between px-4 font-medium hover:bg-mist focus-visible:-outline-offset-2 aria-[current=true]:font-bold aria-[current=true]:text-azure"
            >
              {l.name}
              {l.code === current.code && <Check className="size-4" aria-hidden="true" />}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

function Header() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => setOpen(false), [pathname]);

  return (
    <header
      className="sticky top-0 z-40 border-b border-line bg-page"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
    >
      <div className="wrap flex h-[4.5rem] items-center gap-3 xl:gap-5">
        <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label={t("Solertia Novarum, home")}>
          <Emblem className="h-11" />
          <span className="font-display text-lg leading-[1.05] font-bold tracking-tight">
            {t("Solertia")}
            <br />
            {t("Novarum")}
          </span>
        </Link>
        <nav aria-label={t("Main")} className="ms-auto hidden items-center gap-5 min-[72rem]:flex xl:gap-6">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) =>
                `border-b-2 py-1 font-semibold hover:text-azure ${
                  isActive ? "border-spark text-azure" : "border-transparent"
                }`
              }
            >
              {t(n.label)}
            </NavLink>
          ))}
          <Link to="/start" className="btn-primary">
            {t("Start a project")}
          </Link>
        </nav>
        <div className="flex items-center gap-2 max-[72rem]:ms-auto">
          <LanguageMenu />
          <ThemeToggle />
        <button
          ref={toggle}
          type="button"
          className="grid size-12 place-items-center rounded-lg border border-line hover:bg-mist min-[72rem]:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? t("Close menu") : t("Open menu")}
          onClick={() => setOpen(!open)}
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
        </div>
      </div>
      <nav
        id="mobile-nav"
        aria-label={t("Main")}
        hidden={!open}
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-b border-line bg-page px-5 pt-2 pb-6 shadow-xl min-[72rem]:hidden"
      >
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            className="block border-b border-line py-4 text-lg font-semibold aria-[current=page]:text-azure"
          >
            {t(n.label)}
          </NavLink>
        ))}
        <Link to="/start" className="btn-primary mt-5 w-full">
          {t("Start a project")}
        </Link>
      </nav>
    </header>
  );
}

function FooterList({ title, links }: { title: string; links: { to: string; label: string; values?: Record<string, number> }[] }) {
  return (
    <div>
      <h2 className="font-semibold">{t(title)}</h2>
      <ul className="mt-2">
        {links.map((l) => (
          <li key={l.to}>
            <Link to={l.to} className="inline-block py-1.5 text-white/80 hover:text-white hover:underline">
              {t(l.label, l.values)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

const FOOTER_PRODUCTS = 5;

function Footer() {
  const saved = useSavedProducts();
  const products = listings(saved.data);
  return (
    <footer className="bg-deep text-white">
      <div className="wrap grid gap-10 py-16 sm:grid-cols-2 lg:grid-cols-[1.6fr_1.2fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            <Emblem mono className="h-12" />
            <span className="font-display text-xl font-bold">{COMPANY.name}</span>
          </div>
          <address className="mt-5 space-y-1 text-white/80 not-italic">
            <p className="max-w-[34ch]">{COMPANY.address}</p>
            <p>
              <a className="inline-block py-1 hover:underline" href={COMPANY.phoneHref}>
                <bdi dir="ltr">{COMPANY.phone}</bdi>
              </a>
            </p>
            <p>
              <a className="inline-block py-1 break-all hover:underline" href={`mailto:${COMPANY.email}`}>
                {COMPANY.email}
              </a>
            </p>
          </address>
          <SocialIcons />
        </div>
        <FooterList
          title="Services"
          links={SERVICE_AREAS.map((s) => ({ to: `/services/${s.slug}`, label: s.title }))}
        />
        <FooterList
          title="Products"
          links={[
            ...products.slice(0, FOOTER_PRODUCTS).map((p) => ({ to: `/products/${p.slug}`, label: p.name })),
            ...(products.length > FOOTER_PRODUCTS ? [{ to: "/products", label: "All products" }] : []),
          ]}
        />
        <FooterList
          title="Academy"
          links={[
            { to: "/academy", label: "Programs" },
            { to: "/academy#courses", label: "{count} single courses", values: { count: COURSES.flatMap((c) => c.items).length } },
            { to: "/academy/internships", label: "Internships" },
            { to: "/academy/placement", label: "Free Java level check" },
            { to: "/academy/apply", label: "Apply" },
          ]}
        />
        <FooterList
          title="Company"
          links={[
            { to: "/about", label: "About" },
            { to: "/pricing", label: "Pricing" },
            { to: "/careers", label: "Careers" },
            { to: "/contact", label: "Contact" },
            { to: "/start", label: "Start a project" },
          ]}
        />
      </div>
      <div className="border-t border-white/15">
        <div className="wrap flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-6 text-sm text-white/75 max-sm:pb-24 sm:max-[90rem]:pe-28">
          <p>
            {t("© {year} {company}. Registered in Rwanda, company code {code}.", {
              year: new Date().getFullYear(),
              company: COMPANY.name,
              code: COMPANY.registration,
            })}
          </p>
          <Link to="/privacy" className="inline-block py-1 hover:underline">
            {t("Privacy notice")}
          </Link>
        </div>
      </div>
    </footer>
  );
}

function WhatsAppButton() {
  const { pathname } = useLocation();
  // On phones it would cover answers on the long forms, which carry their own WhatsApp link
  const onForm = ["/start", "/academy/apply", "/academy/placement", "/careers", "/contact"].includes(pathname);
  return (
    <a
      href={whatsapp(t("Hello Solertia Novarum, I would like to ask about") + " ")}
      target="_blank"
      rel="noreferrer"
      aria-label={t("Chat with us on WhatsApp")}
      className={`fixed end-4 bottom-4 z-30 size-14 ${onForm ? "hidden sm:grid" : "grid"} place-items-center rounded-full bg-[#0b7a4b] text-white shadow-lg hover:bg-[#08633c] sm:end-6 sm:bottom-6`}
    >
      <svg viewBox="0 0 24 24" className="size-7" fill="currentColor" aria-hidden="true">
        <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.8.9-1 2-.6 3.1a10 10 0 0 0 3.9 4.5c2.3 1.2 3 1.2 4 .9.7-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.4-.3Z" />
      </svg>
    </a>
  );
}

/** Keeps the title, scroll position and focus right when moving between pages in the browser. */
function usePageChange() {
  const { pathname, hash } = useLocation();
  const first = useRef(true);
  useEffect(() => {
    // A product added in the dashboard names its own page once its text arrives
    if (isPage(pathname) || !PRODUCT_PATH.test(pathname)) document.title = metaFor(pathname).title;
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else if (!first.current) window.scrollTo({ top: 0, behavior: "instant" });
    if (!first.current) document.getElementById("main")?.focus({ preventScroll: true });
    first.current = false;
  }, [pathname, hash]);
}

export default function Layout() {
  usePageChange();
  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-page p-3 font-semibold focus:not-sr-only focus:fixed focus:top-3 focus:start-3"
      >
        {t("Skip to content")}
      </a>
      <Announcement />
      <Header />
      <main id="main" tabIndex={-1} className="outline-none">
        <Outlet />
      </main>
      <Footer />
      <aside aria-label="WhatsApp">
        <WhatsAppButton />
      </aside>
    </>
  );
}
