import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { FAQS, JAVA_MODULES, PROCESS, PRODUCTS, SERVICE_AREAS, WORK_MODELS } from "../content";
import { ClosingCall, Faq, InDevelopment, Spark, TextLink } from "../ui";
import { t } from "../i18n";

function Hero() {
  return (
    <section className="overflow-hidden bg-mist">
      <div className="wrap grid items-center gap-x-12 gap-y-14 pt-14 pb-16 lg:grid-cols-[1.05fr_1fr] lg:pt-20 lg:pb-24">
        <div>
          <h1 className="display text-[clamp(2.75rem,1.6rem+4.6vw,5rem)]">
            {t("We build software. We teach people to build it too.")}
          </h1>
          <p className="lead mt-6">
            {t("Solertia Novarum is a technology company in Bugesera, Rwanda. We make dependable systems for schools and businesses, and train the engineers who will make the next ones.")}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/start" className="btn-primary">
              {t("Start a project")}
            </Link>
            <Link to="/academy" className="btn-quiet bg-page">
              {t("Join the academy")}
            </Link>
          </div>
        </div>
        <figure className="rise relative pb-10 sm:pe-10">
          <Link
            to="/products/educatum"
            className="block overflow-hidden rounded-xl border border-line bg-page shadow-[0_24px_60px_-24px_rgb(11_27_58/0.35)]"
          >
            <img
              src="/img/educatum-desktop.webp"
              width={1280}
              height={800}
              alt={t("Educatum, our assessment platform for schools")}
              fetchPriority="high"
            />
          </Link>
          <Link
            to="/products/umuhanda-prep"
            className="absolute end-0 bottom-0 block w-[31%] overflow-hidden rounded-[1.1rem] border-[5px] border-deep bg-page shadow-[0_24px_50px_-16px_rgb(11_27_58/0.5)]"
          >
            <img
              src="/img/umuhanda-prep-phone.webp"
              width={640}
              height={1385}
              alt={t("Umuhanda Prep, our driving theory practice app, on a phone")}
            />
          </Link>
          <figcaption className="mt-4 max-w-[60%] text-sm text-body">
            {t("Two products we are building: Educatum for schools and Umuhanda Prep for learner drivers.")}
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

function Services() {
  return (
    <section className="wrap py-20 sm:py-28">
      <h2 className="h2 max-w-[20ch]">{t("What we can do for you")}</h2>
      <ul className="mt-10 border-t border-ink">
        {SERVICE_AREAS.map((s) => (
          <li key={s.slug} className="border-b border-line">
            <Link
              to={`/services/${s.slug}`}
              className="group grid gap-x-10 gap-y-2 py-7 hover:bg-mist md:grid-cols-[1fr_1.3fr_auto] md:items-center md:px-4"
            >
              <h3 className="font-display text-2xl font-semibold tracking-tight group-hover:text-azure">
                {t(s.title)}
              </h3>
              <p className="text-body">{t(s.summary)}</p>
              <ArrowUpRight className="size-6 rtl:-scale-x-100 text-azure max-md:hidden" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Products() {
  return (
    <section className="bg-deep text-white">
      <div className="wrap py-20 sm:py-28">
        <h2 className="h2 max-w-[18ch]">{t("Made here, for problems we see here")}</h2>
        <p className="mt-5 max-w-[58ch] text-lg text-white/80">
          {t("We also build our own products. Both are designed for phones and weak internet, and both are available in Kinyarwanda.")}
        </p>
        <div className="mt-12 grid gap-8 lg:grid-cols-2">
          {PRODUCTS.map((p) => (
            <article key={p.slug} className="flex flex-col overflow-hidden rounded-2xl bg-white/[0.07]">
              <img
                src={p.image.src}
                width={p.image.width}
                height={p.image.height}
                alt={t(p.image.alt)}
                loading="lazy"
                className="aspect-[1280/600] w-full object-cover object-top"
              />
              <div className="flex flex-1 flex-col items-start p-7">
                <InDevelopment dark />
                <h3 className="display mt-4 text-3xl">{t(p.name)}</h3>
                <p className="mt-3 flex-1 text-white/80">{t(p.summary)}</p>
                <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                  <Link to={`/products/${p.slug}#interest`} className="btn-light">
                    {t(p.form.button)}
                  </Link>
                  <Link
                    to={`/products/${p.slug}`}
                    className="py-2 font-semibold underline decoration-white/40 underline-offset-4 hover:decoration-white"
                  >
                    {t("See how it works")}<span className="sr-only">: {t(p.name)}</span>
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function Academy() {
  return (
    <section className="wrap grid gap-12 py-20 sm:py-28 lg:grid-cols-[1fr_1.15fr]">
      <div className="lg:sticky lg:top-28 lg:self-start">
        <h2 className="h2 max-w-[14ch]">{t("Become a full-stack engineer in 24 weeks")}</h2>
        <p className="lead mt-5">
          {t("Three sessions a week, eight modules, and one complete management system that you build, test, deploy and present yourself.")}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/academy/apply?program=fullstack-java" className="btn-primary">
            {t("Apply for the program")}
          </Link>
          <Link to="/academy/placement" className="btn-quiet">
            {t("Check your Java level")}
          </Link>
        </div>
        <p className="mt-6 text-body">
          {t("Short on time?")} <TextLink to="/academy#courses">{t("Take one subject at a time")}</TextLink>
        </p>
        <p className="mt-2 text-body">
          {t("Ready for real work?")} <TextLink to="/academy/internships">{t("See the internships")}</TextLink>
        </p>
      </div>
      <ol className="grid gap-x-8 sm:grid-cols-2">
        {JAVA_MODULES.map((m, i) => (
          <li key={m.title} className="flex gap-4 border-t border-line py-5">
            <span className="w-5 shrink-0 font-display text-2xl font-bold text-azure tabular-nums">{i + 1}</span>
            <div>
              <h3 className="font-semibold">{t(m.title)}</h3>
              <p className="mt-1 text-body">{t(m.text)}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Process() {
  return (
    <section className="bg-mist">
      <div className="wrap py-20 sm:py-28">
        <h2 className="h2">{t("You always know where you stand")}</h2>
        <p className="lead mt-5">
          {t("Every project follows the same six steps, under a written agreement, with EBM invoices.")}
        </p>
        <ol className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {PROCESS.map((s, i) => (
            <li key={s.title}>
              <div className="flex items-center gap-3" aria-hidden="true">
                <Spark className="size-5" />
                <span className="h-px flex-1 bg-line-strong" />
              </div>
              <h3 className="h3 mt-4">
                {i + 1}. {t(s.title)}
              </h3>
              <p className="mt-1.5 max-w-[36ch] text-body">{t(s.text)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Models() {
  return (
    <section className="wrap py-20 sm:py-28">
      <h2 className="h2 max-w-[20ch]">{t("Four ways to work with us")}</h2>
      <dl className="mt-10 grid gap-x-12 sm:grid-cols-2">
        {WORK_MODELS.map((m) => (
          <div key={m.title} className="border-t border-line py-7">
            <dt className="h3">{t(m.title)}</dt>
            <dd className="mt-2 max-w-[48ch] text-body">{t(m.text)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Questions() {
  return (
    <section className="border-t border-line">
      <div className="wrap grid gap-10 py-20 sm:py-28 lg:grid-cols-[1fr_1.6fr]">
        <h2 className="h2">{t("Questions people ask")}</h2>
        <Faq items={FAQS} />
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <Hero />
      <Services />
      <Products />
      <Academy />
      <Process />
      <Models />
      <Questions />
      <ClosingCall />
    </>
  );
}
