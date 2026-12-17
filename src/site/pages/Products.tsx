import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Check, Copy, Download as DownloadIcon } from "lucide-react";
import {
  CATEGORIES,
  categoryName,
  fileSize,
  findListing,
  listings,
  platformName,
  toListing,
  type Listing,
  type Platform,
  type PublicDownload,
} from "../catalog";
import { Input, LeadForm, PhoneInput, Select, TextArea } from "../forms";
import { useProductDetails, useSavedProducts } from "../live";
import { ClosingCall, PageHeader, ProductStatus } from "../ui";
import { currentLanguage, t } from "../i18n";
import { NotFoundPage } from "./Company";

/** Text written in content.ts is translated; text from the dashboard is shown as it was written. */
export const say = (l: Listing, text: string) => (l.builtIn ? t(text) : text);

const FRAME = "rounded-xl border border-line shadow-[0_24px_60px_-28px_rgb(11_27_58/0.4)]";

/** The product's picture, or its initial on a coloured panel when it has none. `className` replaces the frame. */
export function Shot({ product: p, className = FRAME, lazy }: { product: Listing; className?: string; lazy?: boolean }) {
  if (!p.image)
    return (
      <div
        aria-hidden="true"
        className={`grid aspect-[1280/600] place-items-center bg-linear-to-br from-brand to-deep font-display text-8xl font-semibold text-white ${className}`}
      >
        {p.name.slice(0, 1).toUpperCase()}
      </div>
    );
  const { src, width, height, alt } = p.image;
  return (
    <img src={src} width={width} height={height} alt={say(p, alt)} loading={lazy ? "lazy" : undefined} className={className} />
  );
}

const platformList = (p: Listing) => p.platforms.map((id) => (id === "web" ? t("Web") : platformName(id))).join(" · ");

/** One product in a list. */
export function ProductCard({ product: p, dark }: { product: Listing; dark?: boolean }) {
  const name = say(p, p.name);
  const muted = dark ? "text-white/80" : "text-body";
  return (
    <article className={`flex flex-col overflow-hidden rounded-2xl ${dark ? "bg-white/[0.07]" : "border border-line bg-page"}`}>
      <Shot product={p} lazy className="aspect-[1280/600] w-full object-cover object-top" />
      <div className="flex flex-1 flex-col items-start p-7">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <ProductStatus available={p.status === "available"} dark={dark} />
          <span className={`text-sm font-semibold ${dark ? "text-white/80" : "text-jade"}`}>{t(categoryName(p.category))}</span>
        </div>
        <h3 className="display mt-4 text-3xl" dir="auto">
          {name}
        </h3>
        <p className={`mt-1 font-semibold ${dark ? "text-white" : "text-ink"}`} dir="auto">
          {say(p, p.audience)}
        </p>
        <p className={`mt-3 flex-1 ${muted}`} dir="auto">
          {say(p, p.summary)}
        </p>
        {p.platforms.length > 0 && (
          <p className={`mt-3 text-sm ${muted}`}>{t("Works on {platforms}", { platforms: platformList(p) })}</p>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link to={`/products/${p.slug}`} className={dark ? "btn-light" : "btn-primary"}>
            {t("See how it works")}
            <span className="sr-only">: {name}</span>
          </Link>
          {p.status === "available" && p.link && (
            <a
              href={p.link}
              rel="noopener"
              className={`py-2 font-semibold underline underline-offset-4 ${dark ? "decoration-white/40 hover:decoration-white" : "decoration-azure/40 hover:decoration-azure"}`}
            >
              {t("Open {product}", { product: name })}
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

/** Rendered as on the server first, then the address decides, so hydration matches the prerendered page. */
function useCategoryFilter() {
  const [params] = useSearchParams();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready ? params.get("category") : null;
}

export function ProductsPage() {
  const saved = useSavedProducts();
  const all = listings(saved.data);
  const chosen = useCategoryFilter();
  const used = CATEGORIES.filter((c) => all.some((p) => p.category === c.id));
  const shown = all.filter((p) => !chosen || p.category === chosen);
  const chip = "inline-flex min-h-11 items-center rounded-full border px-4 font-semibold";
  return (
    <>
      <PageHeader
        title="Our own products"
        intro="We build for phones, weak connections and people who prefer Kinyarwanda, because that is who we are building for."
      />
      <div className="wrap py-16 sm:py-24">
        {used.length > 1 && (
          <nav aria-label={t("Show products by category")} className="mb-10">
            <ul className="flex flex-wrap gap-3">
              {[{ id: "", name: "All" }, ...used].map((c) => {
                const current = (chosen ?? "") === c.id;
                return (
                  <li key={c.id}>
                    <Link
                      to={c.id ? `/products?category=${c.id}` : "/products"}
                      aria-current={current ? "page" : undefined}
                      className={`${chip} ${current ? "border-brand bg-brand text-white" : "border-line-strong hover:bg-mist"}`}
                    >
                      {t(c.name)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
        <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((p) => (
            <ProductCard key={p.slug} product={p} />
          ))}
        </div>
      </div>
      <ClosingCall title="Need something like this for your organization?" />
    </>
  );
}

/** The full product once its page has loaded it; until then, what the list knows. */
function useProduct(slug: string) {
  const summaries = useSavedProducts();
  const details = useProductDetails(slug);
  const listing = details.data ? toListing(details.data) : findListing(summaries.data, slug);
  const hidden = summaries.data !== null && !findListing(summaries.data, slug);
  return { listing, missing: details.missing || hidden, done: details.done && summaries.done };
}

/** A product written in content.ts: prerendered and translated. The dashboard can still hide it, or add downloads. */
export function ProductPage({ product }: { product: NonNullable<Listing["builtIn"]> }) {
  const { listing, missing } = useProduct(product.slug);
  if (missing || !listing) return <NotFoundPage />;
  return <ProductView product={listing} />;
}

/** A product added in the dashboard. Its page is built in the browser, from what the API says. */
export function DashboardProductPage() {
  const { slug = "" } = useParams();
  const { listing, missing, done } = useProduct(slug);
  const product = listing && !listing.builtIn ? listing : null;

  useEffect(() => {
    if (product) document.title = `${product.tagline} | ${product.name}`;
  }, [product?.name, product?.tagline]);

  if (missing || (done && !product))
    return (
      <>
        <meta name="robots" content="noindex" />
        <NotFoundPage />
      </>
    );
  if (!product)
    return (
      <header className="border-b border-line bg-mist">
        <div className="wrap py-14 sm:py-20" aria-busy="true">
          <p className="lead">{t("Loading…")}</p>
        </div>
      </header>
    );
  return (
    <>
      {/* The same text in every language, so search engines should list one address */}
      <link rel="canonical" href={`${window.location.origin}/products/${product.slug}`} />
      <ProductView product={product} />
    </>
  );
}

const SCHEMA_CATEGORY: Record<string, string> = {
  education: "EducationalApplication",
  security: "SecurityApplication",
  utilities: "UtilitiesApplication",
  productivity: "BusinessApplication",
  media: "MultimediaApplication",
  business: "BusinessApplication",
  communication: "CommunicationApplication",
  "developer-tools": "DeveloperApplication",
};

/** Tells search engines this page is about a piece of software. */
function SoftwareData({ product: p }: { product: Listing }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: say(p, p.name),
    description: say(p, p.summary),
    applicationCategory: SCHEMA_CATEGORY[p.category],
    ...(p.platforms.length ? { operatingSystem: p.platforms.map(platformName).join(", ") } : {}),
    ...(p.downloads[0]?.version ? { softwareVersion: p.downloads[0].version } : {}),
    publisher: { "@type": "Organization", name: "Solertia Novarum Ltd" },
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

/** The visitor's system, guessed once the page runs in their browser. */
function useVisitorPlatform(): Platform | null {
  const [platform, setPlatform] = useState<Platform | null>(null);
  useEffect(() => {
    const ua = navigator.userAgent;
    setPlatform(
      /Android/i.test(ua)
        ? "android"
        : /iPhone|iPad|iPod/i.test(ua)
          ? "ios"
          : /Windows/i.test(ua)
            ? "windows"
            : /Mac OS X|Macintosh/i.test(ua)
              ? "macos"
              : /Linux|X11/i.test(ua)
                ? "linux"
                : null,
    );
  }, []);
  return platform;
}

const downloadHref = (slug: string, d: PublicDownload) => `/api/site/products/${slug}/download/${d.id}`;

function Checksum({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer font-semibold text-azure">{t("SHA-256 checksum")}</summary>
      <p className="mt-2 text-body">
        {t("Compare it with the checksum of the file you downloaded, to be sure it is the file we published.")}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <code dir="ltr" className="rounded-md bg-mist px-2 py-1 font-mono text-xs break-all">
          {value}
        </code>
        <button
          type="button"
          onClick={() => navigator.clipboard?.writeText(value).then(() => setCopied(true))}
          className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-azure"
        >
          {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          <span aria-live="polite">{copied ? t("Copied") : t("Copy")}</span>
        </button>
      </div>
    </details>
  );
}

function Downloads({ product: p, visitor }: { product: Listing; visitor: Platform | null }) {
  // Files for the visitor's own system come first
  const files = [...p.downloads].sort((a, b) => Number(b.platform === visitor) - Number(a.platform === visitor));
  const lang = currentLanguage();
  return (
    <section id="download" className="wrap py-16 sm:py-24">
      <h2 className="h2">{t("Download")}</h2>
      <ul className="mt-8 border-t border-line">
        {files.map((d) => {
          const facts = [
            d.version && t("Version {version}", { version: d.version }),
            d.released &&
              t("Released {date}", {
                date: new Date(`${d.released}T12:00:00`).toLocaleDateString(lang, { dateStyle: "medium" }),
              }),
            d.size && fileSize(d.size, lang),
          ].filter(Boolean);
          return (
            <li key={d.id} className="grid gap-4 border-b border-line py-6 md:grid-cols-[1fr_auto] md:items-start">
              <div>
                <h3 className="h3">
                  {platformName(d.platform)}
                  {d.label && (
                    <span className="font-normal text-body" dir="auto">
                      {" "}
                      · {d.label}
                    </span>
                  )}
                </h3>
                {facts.length > 0 && <p className="mt-1 text-body">{facts.join(" · ")}</p>}
                {d.requirements && (
                  <p className="mt-1 text-body" dir="auto">
                    {d.requirements}
                  </p>
                )}
                {d.sha256 && <Checksum value={d.sha256} />}
              </div>
              <a href={downloadHref(p.slug, d)} rel="nofollow" className={d.platform === visitor ? "btn-primary" : "btn-quiet"}>
                <DownloadIcon className="size-5" aria-hidden="true" />
                {t("Download for {platform}", { platform: platformName(d.platform) })}
                {d.label && <span className="sr-only">, {d.label}</span>}
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ProductView({ product: p }: { product: Listing }) {
  const saved = useSavedProducts();
  const visitor = useVisitorPlatform();
  const available = p.status === "available";
  const others = listings(saved.data).filter((o) => o.slug !== p.slug);
  const name = say(p, p.name);
  const mine = p.downloads.find((d) => d.platform === visitor);
  const hasWayIn = available && (p.link || p.downloads.length > 0);
  return (
    <>
      <SoftwareData product={p} />
      <PageHeader title={say(p, p.name)} intro={[say(p, p.tagline), say(p, p.summary)]}>
        {available && mine ? (
          <a href={downloadHref(p.slug, mine)} rel="nofollow" className="btn-primary">
            <DownloadIcon className="size-5" aria-hidden="true" />
            {t("Download for {platform}", { platform: platformName(mine.platform) })}
          </a>
        ) : available && p.downloads.length > 0 ? (
          <a href="#download" className="btn-primary">
            <DownloadIcon className="size-5" aria-hidden="true" />
            {t("Download")}
          </a>
        ) : null}
        {available && p.link && (
          <a href={p.link} className={p.downloads.length ? "btn-quiet bg-page" : "btn-primary"} rel="noopener">
            {t("Open {product}", { product: name })}
          </a>
        )}
        <a href="#interest" className={hasWayIn ? "btn-quiet bg-page" : "btn-primary"}>
          {available
            ? t("Ask about {product}", { product: name })
            : p.builtIn
              ? t(p.builtIn.form.button)
              : t("Tell me when it opens")}
        </a>
        <span className="self-center">
          <ProductStatus available={available} />
        </span>
      </PageHeader>
      <div className="wrap py-16 sm:py-24">
        <Shot product={p} />
        {p.builtIn && (
          <dl className="mt-12 grid grid-cols-2 gap-8 sm:flex sm:justify-between">
            {p.builtIn.facts.map((f) => (
              <div key={f.label} className="flex flex-col-reverse justify-end">
                <dt className="text-body">{t(f.label)}</dt>
                <dd className="display text-3xl text-azure sm:text-4xl">{t(f.value)}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {p.features.length > 0 && (
        <section className="bg-mist">
          <div className="wrap py-16 sm:py-24">
            <h2 className="h2">{t("What it does")}</h2>
            <dl className="mt-8 grid gap-x-12 sm:grid-cols-2">
              {p.features.map((f) => (
                <div key={f.title} className="border-t border-line-strong py-6">
                  <dt className="h3" dir="auto">
                    {say(p, f.title)}
                  </dt>
                  <dd className="mt-2 max-w-[50ch] text-body" dir="auto">
                    {say(p, f.text)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      )}
      {available && p.downloads.length > 0 && <Downloads product={p} visitor={visitor} />}
      {p.notes && (
        <section className="wrap pt-16 sm:pt-24">
          <h2 className="h2">{t("What's new")}</h2>
          <p className="mt-6 max-w-[68ch] leading-relaxed break-words whitespace-pre-wrap text-body" dir="auto">
            {p.notes}
          </p>
        </section>
      )}
      <div className={`wrap grid gap-14 py-16 sm:py-24 ${p.builtIn ? "lg:grid-cols-2" : "max-w-3xl"}`}>
        {p.builtIn && (
          <section>
            <h2 className="h2">{t("Who it is for")}</h2>
            <dl className="mt-8">
              {p.builtIn.forWhom.map((w) => (
                <div key={w.title} className="border-t border-line py-5">
                  <dt className="h3">{t(w.title)}</dt>
                  <dd className="mt-1.5 text-body">{t(w.text)}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 border-s-4 border-spark ps-4 text-body">{t(p.builtIn.note)}</p>
          </section>
        )}
        <Interest product={p} />
      </div>
      {others.length > 0 && (
        <section className="border-t border-line">
          <p className="wrap flex flex-wrap gap-x-4 gap-y-2 py-8">
            {t("See also:")}
            {others.slice(0, 6).map((o) => (
              <Link key={o.slug} className="link" to={`/products/${o.slug}`}>
                {say(o, o.name)}
              </Link>
            ))}
            {others.length > 6 && (
              <Link className="link" to="/products">
                {t("All products")}
              </Link>
            )}
          </p>
        </section>
      )}
    </>
  );
}

/** Join the waiting list while a product is in development, or ask about it once it is available. */
function Interest({ product: p }: { product: Listing }) {
  const available = p.status === "available";
  const name = say(p, p.name);
  const form = p.builtIn?.form;
  const waitlist = !available && form;
  return (
    <section id="interest">
      <h2 className="h2">
        {waitlist
          ? t(form.title)
          : available
            ? t("Ask about {product}", { product: name })
            : t("Hear when {product} opens", { product: name })}
      </h2>
      <p className="lead mt-4 mb-8">
        {waitlist
          ? t(form.intro)
          : available
            ? t("Leave your details and we will contact you.")
            : t("Leave your details and we will contact you when it is ready.")}
      </p>
      <LeadForm
        key={`${p.slug}-${p.status}`}
        endpoint="/api/leads"
        extra={{ kind: "product", product: p.slug }}
        button={waitlist ? form.button : available ? "Send message" : "Tell me when it opens"}
        success={{
          title: available ? "We received your message" : "Thank you. You are on the list.",
          text: "We will contact you about {product} using the details you gave.",
          values: { product: name },
        }}
      >
        {(errors) => (
          <>
            <Input label="Full name" name="fullName" autoComplete="name" errors={errors} />
            <div className="grid gap-5 sm:grid-cols-2">
              <Input label="Email" name="email" type="email" autoComplete="email" errors={errors} />
              <PhoneInput errors={errors} />
            </div>
            {form && (
              <Select label="I am a" name="role" errors={errors}>
                <option value="" disabled>
                  {t("Choose one")}
                </option>
                {form.roles.map((r) => (
                  <option key={r} value={r}>
                    {t(r)}
                  </option>
                ))}
              </Select>
            )}
            <Input
              label={form?.orgLabel ?? "Organization"}
              name="organization"
              autoComplete="organization"
              optional={!form || p.slug === "umuhanda-prep"}
              errors={errors}
            />
            <TextArea label="Anything we should know" name="message" optional errors={errors} />
          </>
        )}
      </LeadForm>
    </section>
  );
}
