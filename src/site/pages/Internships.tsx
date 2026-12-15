import { Link } from "react-router-dom";
import { INTERNSHIPS, INTERNSHIP_FAQS } from "../content";
import { t } from "../i18n";
import { Checks, ClosingCall, Faq, PageHeader, Spark, TextLink } from "../ui";

const STEPS = [
  { title: "Apply", text: "Choose an internship and tell us what you already know." },
  { title: "Talk to us", text: "We check your level and confirm the dates, the plan and any fees in writing." },
  { title: "Practise", text: "Each week you get tasks, guidance and feedback on your work." },
  { title: "Present", text: "You finish with a project you can explain and show to an employer." },
];

export function InternshipsPage() {
  return (
    <>
      <PageHeader
        title="Internships that feel like the job"
        intro="Practise the way professionals work, with someone to guide you. Choose software, networking or frontend web development."
      >
        <a href="#tracks" className="btn-primary">
          {t("Choose an internship")}
        </a>
      </PageHeader>

      <div id="tracks" className="wrap divide-y divide-line py-8">
        {INTERNSHIPS.map((i) => (
          <section key={i.id} className="grid gap-x-14 gap-y-7 py-12 lg:grid-cols-2">
            <div>
              <h2 className="h2">{t(i.name)}</h2>
              <p className="mt-3 font-semibold text-jade">{i.facts.map((f) => t(f)).join(" · ")}</p>
              <p className="lead mt-4">{t(i.summary)}</p>
              <Link to={`/academy/apply?program=${i.id}`} className="btn-primary mt-7">
                {t("Apply for this internship")}
                <span className="sr-only">: {t(i.name)}</span>
              </Link>
            </div>
            <div>
              <h3 className="h3 mb-4">{t("What you practise")}</h3>
              <Checks items={i.practice} />
            </div>
          </section>
        ))}
      </div>

      <section className="bg-mist">
        <div className="wrap py-16 sm:py-24">
          <h2 className="h2">{t("How it works")}</h2>
          <ol className="mt-10 grid gap-x-8 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, n) => (
              <li key={s.title}>
                <div className="flex items-center gap-3" aria-hidden="true">
                  <Spark className="size-5" />
                  <span className="h-px flex-1 bg-line-strong" />
                </div>
                <h3 className="h3 mt-4">
                  {n + 1}. {t(s.title)}
                </h3>
                <p className="mt-1.5 text-body">{t(s.text)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="wrap grid gap-x-14 gap-y-8 py-16 sm:py-24 lg:grid-cols-[1fr_1.6fr]">
        <h2 className="h2">{t("Before you apply")}</h2>
        <div>
          <Faq items={INTERNSHIP_FAQS} />
          <p className="mt-6">
            <TextLink to="/services/institutional-training">{t("See training for institutions")}</TextLink>
          </p>
        </div>
      </section>

      <ClosingCall
        title="Ready to start?"
        text="It takes about three minutes to apply, and there is nothing to pay now."
        to="/academy/apply"
        label="Apply"
      />
    </>
  );
}
