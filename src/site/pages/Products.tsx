import { Link } from "react-router-dom";
import { PRODUCTS, type Product } from "../content";
import { Input, LeadForm, PhoneInput, Select, TextArea } from "../forms";
import { ClosingCall, InDevelopment, PageHeader, TextLink } from "../ui";
import { t } from "../i18n";

function Shot({ product }: { product: Product }) {
  const { src, width, height, alt } = product.image;
  return (
    <img
      src={src}
      width={width}
      height={height}
      alt={t(alt)}
      className="rounded-xl border border-line shadow-[0_24px_60px_-28px_rgb(11_27_58/0.4)]"
    />
  );
}

export function ProductsPage() {
  return (
    <>
      <PageHeader
        title="Our own products"
        intro="We build for phones, weak connections and people who prefer Kinyarwanda, because that is who we are building for."
      />
      <div className="wrap space-y-24 py-16 sm:py-24">
        {PRODUCTS.map((p) => (
          <section key={p.slug} className="grid items-center gap-x-14 gap-y-8 lg:grid-cols-2">
            <Shot product={p} />
            <div>
              <InDevelopment />
              <h2 className="h2 mt-4">{t(p.name)}</h2>
              <p className="mt-2 font-semibold text-jade">{t(p.audience)}</p>
              <p className="lead mt-4">{t(p.summary)}</p>
              <p className="mt-6">
                <TextLink to={`/products/${p.slug}`}>{t("See {product}", { product: p.name })}</TextLink>
              </p>
            </div>
          </section>
        ))}
      </div>
      <ClosingCall title="Need something like this for your organization?" />
    </>
  );
}

export function ProductPage({ product: p }: { product: Product }) {
  return (
    <>
      <PageHeader title={p.name} intro={[p.tagline, p.summary]}>
        <a href="#interest" className="btn-primary">
          {t(p.form.button)}
        </a>
        <span className="self-center">
          <InDevelopment />
        </span>
      </PageHeader>
      <div className="wrap py-16 sm:py-24">
        <Shot product={p} />
        <dl className="mt-12 grid grid-cols-2 gap-8 sm:flex sm:justify-between">
          {p.facts.map((f) => (
            <div key={f.label} className="flex flex-col-reverse justify-end">
              <dt className="text-body">{t(f.label)}</dt>
              <dd className="display text-3xl text-azure sm:text-4xl">{t(f.value)}</dd>
            </div>
          ))}
        </dl>
      </div>
      <section className="bg-mist">
        <div className="wrap py-16 sm:py-24">
          <h2 className="h2">{t("What it does")}</h2>
          <dl className="mt-8 grid gap-x-12 sm:grid-cols-2">
            {p.features.map((f) => (
              <div key={f.title} className="border-t border-line-strong py-6">
                <dt className="h3">{t(f.title)}</dt>
                <dd className="mt-2 max-w-[50ch] text-body">{t(f.text)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <div className="wrap grid gap-14 py-16 sm:py-24 lg:grid-cols-2">
        <section>
          <h2 className="h2">{t("Who it is for")}</h2>
          <dl className="mt-8">
            {p.forWhom.map((w) => (
              <div key={w.title} className="border-t border-line py-5">
                <dt className="h3">{t(w.title)}</dt>
                <dd className="mt-1.5 text-body">{t(w.text)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 border-s-4 border-spark ps-4 text-body">{t(p.note)}</p>
        </section>
        <section id="interest">
          <h2 className="h2">{t(p.form.title)}</h2>
          <p className="lead mt-4 mb-8">{t(p.form.intro)}</p>
          <LeadForm
            key={p.slug}
            endpoint="/api/leads"
            extra={{ kind: "product", product: p.slug }}
            button={p.form.button}
            success={{
              title: "Thank you. You are on the list.",
              text: "We will contact you about {product} using the details you gave.",
              values: { product: p.name },
            }}
          >
            {(errors) => (
              <>
                <Input label="Full name" name="fullName" autoComplete="name" errors={errors} />
                <div className="grid gap-5 sm:grid-cols-2">
                  <Input label="Email" name="email" type="email" autoComplete="email" errors={errors} />
                  <PhoneInput errors={errors} />
                </div>
                <Select label="I am a" name="role" errors={errors}>
                  <option value="" disabled>
                    {t("Choose one")}
                  </option>
                  {p.form.roles.map((r) => (
                    <option key={r} value={r}>{t(r)}</option>
                  ))}
                </Select>
                <Input
                  label={p.form.orgLabel}
                  name="organization"
                  autoComplete="organization"
                  optional={p.slug === "umuhanda-prep"}
                  errors={errors}
                />
                <TextArea label="Anything we should know" name="message" optional errors={errors} />
              </>
            )}
          </LeadForm>
        </section>
      </div>
      <section className="border-t border-line">
        <p className="wrap py-8">
          {t("See also:")}{" "}
          {PRODUCTS.filter((o) => o.slug !== p.slug).map((o) => (
            <Link key={o.slug} className="link" to={`/products/${o.slug}`}>
              {t(o.name)}
            </Link>
          ))}
        </p>
      </section>
    </>
  );
}
