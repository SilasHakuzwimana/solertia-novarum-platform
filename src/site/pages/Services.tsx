import { ClientStories } from "../Stories";
import { Link } from "react-router-dom";
import { SERVICE_AREAS, TECHNOLOGIES, type ServiceArea } from "../content";
import { Checks, ClosingCall, PageHeader, TextLink } from "../ui";
import { Process } from "./Home";
import { t } from "../i18n";

export function ServicesPage() {
  return (
    <>
      <PageHeader
        title="Technology that fits your work"
        intro="Four connected services, from a single website to a complete system with the training to use it."
      >
        <Link to="/start" className="btn-primary">
          {t("Start a project")}
        </Link>
      </PageHeader>
      <div className="wrap divide-y divide-line py-8">
        {SERVICE_AREAS.map((s) => (
          <section key={s.slug} className="grid gap-x-12 gap-y-6 py-12 lg:grid-cols-2">
            <div>
              <h2 className="h2">{t(s.title)}</h2>
              <p className="lead mt-4">{t(s.intro)}</p>
              <p className="mt-6">
                <TextLink to={`/services/${s.slug}`}>{t("More about {service}", { service: t(s.title) })}</TextLink>
              </p>
            </div>
            <Checks items={s.offers.map((o) => o.title)} />
          </section>
        ))}
      </div>
      <Technologies />
      <Process />
      <ClosingCall />
    </>
  );
}

export function ServicePage({ area }: { area: ServiceArea }) {
  const start = `/start?services=${area.serviceIds.join(",")}`;
  return (
    <>
      <PageHeader title={area.title} intro={area.intro}>
        <Link to={start} className="btn-primary">
          {t("Ask for a plan and price")}
        </Link>
      </PageHeader>
      <div className="wrap grid gap-14 py-16 sm:py-24 lg:grid-cols-[1.7fr_1fr]">
        <section>
          <h2 className="h2">{t("What we offer")}</h2>
          <dl className="mt-8 grid gap-x-10 sm:grid-cols-2">
            {area.offers.map((o) => (
              <div key={o.title} className="border-t border-line py-6">
                <dt className="h3">{t(o.title)}</dt>
                <dd className="mt-2 text-body">{t(o.text)}</dd>
              </div>
            ))}
          </dl>
        </section>
        <aside className="self-start rounded-2xl bg-mist p-7">
          <h2 className="h3">{t("This may be for you if")}</h2>
          <div className="mt-5">
            <Checks items={area.fit} />
          </div>
        </aside>
      </div>
      {area.slug === "software-development" && <Technologies />}
      <ClientStories service={area.slug} />
      <ClosingCall to={start} />
    </>
  );
}

function Technologies() {
  return (
    <section className="wrap py-16 sm:py-24">
      <h2 className="h2">{t("What we work with")}</h2>
      <p className="lead mt-4">{t("We choose by what fits the project, and prefer tools that others can maintain.")}</p>
      <dl className="mt-10 grid gap-x-12 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
        {TECHNOLOGIES.map((g) => (
          <div key={g.group} className="border-t border-line pt-5">
            <dt className="h3">{t(g.group)}</dt>
            <dd className="mt-3">
              <ul className="flex flex-wrap gap-2">
                {g.items.map((item) => (
                  <li key={item} className="rounded-md bg-mist px-3 py-1.5 font-medium">
                    {t(item)}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
