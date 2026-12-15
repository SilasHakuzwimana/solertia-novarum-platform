import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { SKILLS_WANTED, TALENT } from "../content";
import { Input, LeadForm, PhoneInput, Select, TextArea } from "../forms";
import { currentLanguage, rich, t } from "../i18n";
import type { Job } from "../pricing";
import { PageHeader, Spark } from "../ui";

const OPEN = "General application";
const STEPS = [
  { title: "Apply", text: "Tell us what you do well and share a link to your work." },
  { title: "Talk", text: "If there is a match, we write to you and arrange a conversation." },
  { title: "Show", text: "You do a short task close to the real work." },
  { title: "Decide", text: "We agree on the role and the terms in writing." },
];

export function CareersPage() {
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [role, setRole] = useState(OPEN);

  useEffect(() => {
    fetch("/api/site/jobs")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((r) => setJobs(r.data))
      .catch(() => setFailed(true));
  }, []);

  return (
    <>
      <PageHeader
        title="Build useful things with us"
        intro="We are a young company in Bugesera that makes software and teaches people to make it. We want to hear from people who care about good work."
      >
        <a href="#openings" className="btn-primary">
          {t("See open positions")}
        </a>
        <a href="#apply" className="btn-quiet bg-page">
          {t("Introduce yourself")}
        </a>
      </PageHeader>

      <section id="openings" className="wrap py-16 sm:py-24">
        <h2 className="h2">{t("Open positions")}</h2>
        <div className="mt-8 min-h-24" aria-live="polite">
          {jobs?.length ? (
            <ul className="border-t border-line">
              {jobs.map((job, i) => (
                <li key={i} className="border-b border-line">
                  <details className="group">
                    <summary className="flex cursor-pointer flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-5 hover:text-azure">
                      <span className="text-xl font-semibold" dir="auto">
                        {job.title}
                      </span>
                      <span className="inline-flex items-center gap-3 text-body">
                        <span>
                          {t(job.type)} · <bdi>{job.place}</bdi>
                        </span>
                        <ChevronDown className="size-5 shrink-0 group-open:rotate-180" aria-hidden="true" />
                      </span>
                    </summary>
                    <div className="max-w-[68ch] pb-7">
                      <p dir="auto" className="leading-relaxed break-words whitespace-pre-wrap">
                        {job.description}
                      </p>
                      <p className="mt-4 font-semibold">
                        {t("Apply by {date}", {
                          date: new Date(`${job.closes}T12:00:00`).toLocaleDateString(currentLanguage(), {
                            dateStyle: "long",
                          }),
                        })}
                      </p>
                      <a href="#apply" onClick={() => setRole(job.title)} className="btn-primary mt-5">
                        {t("Apply for this job")}
                        <span className="sr-only">: {job.title}</span>
                      </a>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          ) : failed ? (
            <p className="lead">{t("We could not load the open positions. Please refresh the page.")}</p>
          ) : (
            jobs && (
              <p className="lead">
                {t("No positions are open today. You can still introduce yourself below, and we will write if something fits.")}
              </p>
            )
          )}
        </div>
        <p className="mt-6 text-body">
          {rich("Still learning? Look at our <a>internships</a>.", {
            a: (text) => (
              <Link to="/academy/internships" className="link">
                {text}
              </Link>
            ),
          })}
        </p>
      </section>

      <section id="talent" className="bg-mist">
        <div className="wrap py-16 sm:py-24">
          <h2 className="h2">{t("Who we look for")}</h2>
          <p className="lead mt-4">
            {t("To us, a competent person can do the work, explain it and keep improving. Certificates help, but we look first at what you have made.")}
          </p>
          <dl className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {TALENT.map((v) => (
              <div key={v.title}>
                <dt className="h3 flex items-center gap-2.5">
                  <Spark /> {t(v.title)}
                </dt>
                <dd className="mt-2 text-body">{t(v.text)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="wrap grid gap-x-14 gap-y-8 py-16 sm:py-24 lg:grid-cols-[1fr_1.6fr]">
        <div>
          <h2 className="h2">{t("Skills we value most")}</h2>
          <p className="mt-4 text-body">{t("You do not need all of these. One area done well is enough.")}</p>
        </div>
        <dl className="border-t border-line">
          {SKILLS_WANTED.map((s) => (
            <div key={s.title} className="border-b border-line py-5">
              <dt className="text-lg font-semibold">{t(s.title)}</dt>
              <dd className="mt-1 text-body">{t(s.text)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="wrap pb-16 sm:pb-24">
        <h2 className="h2">{t("How we hire")}</h2>
        <ol className="mt-10 grid gap-x-8 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, n) => (
            <li key={s.title} className="border-t border-line-strong pt-4">
              <h3 className="h3">
                {n + 1}. {t(s.title)}
              </h3>
              <p className="mt-1.5 text-body">{t(s.text)}</p>
            </li>
          ))}
        </ol>
        <p className="mt-10 max-w-[64ch] rounded-xl bg-notice p-5 font-semibold text-notice-ink">
          {t("We never ask applicants for money. If someone does in our name, please tell us.")}
        </p>
      </section>

      <section id="apply" className="border-t border-line">
        <div className="wrap max-w-3xl! py-16 sm:py-24">
          <h2 className="h2">{t("Introduce yourself")}</h2>
          <div className="mt-8">
            <LeadForm
              endpoint="/api/leads"
              extra={{ kind: "career" }}
              button="Send my application"
              success={{
                title: "Your application has arrived.",
                text: "We will read it and write to you if there is a match.",
              }}
            >
              {(errors) => (
                <>
                  <Select key={role} label="Position" name="subject" errors={errors} defaultValue={role}>
                    <option value={OPEN}>{t(OPEN)}</option>
                    {jobs?.map((job, i) => (
                      <option key={i} value={job.title}>
                        {job.title}
                      </option>
                    ))}
                  </Select>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Input label="Full name" name="fullName" autoComplete="name" errors={errors} />
                    <Input label="Email" name="email" type="email" autoComplete="email" errors={errors} />
                    <PhoneInput errors={errors} />
                    <Input
                      label="Link to your CV or portfolio"
                      name="link"
                      type="url"
                      placeholder="https://"
                      hint="For example LinkedIn, GitHub or a shared file."
                      optional
                      errors={errors}
                    />
                  </div>
                  <TextArea label="What do you do well, and what would you like to work on?" name="message" errors={errors} />
                </>
              )}
            </LeadForm>
          </div>
        </div>
      </section>
    </>
  );
}
