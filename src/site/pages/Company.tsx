import { useState } from "react";
import { Link } from "react-router-dom";
import { COMPANY, SERVICE_OPTIONS, VALUES, whatsapp } from "../content";
import { BUDGETS, SUBJECTS, TIMELINES } from "../form-options";
import { Input, LeadForm, PhoneInput, Select, TextArea, useQuery } from "../forms";
import { ClosingCall, PageHeader, Spark, TextLink } from "../ui";
import { rich, t } from "../i18n";

const DEPARTMENTS = [
  ["Software Engineering", "Web, mobile, IoT and AI solutions, delivery and quality."],
  ["IT Consultancy and Systems", "Needs analysis, system design, installation and deployment."],
  ["Training Academy", "Curriculum, teaching, admissions, assessment and internships."],
  ["Finance and Compliance", "EBM invoicing, contracts and statutory filings."],
  ["Sales, Marketing and Partnerships", "Clients, enrollment and links with schools."],
  ["Operations, Administration and HR", "Equipment, scheduling and staff."],
];

export function AboutPage() {
  return (
    <>
      <PageHeader
        title="Skill, applied to new things"
        intro="That is what our name means. Solertia is Latin for skill and ingenuity, and novarum for new things."
      />
      <section className="wrap grid gap-x-14 gap-y-10 py-16 sm:py-24 lg:grid-cols-2">
        <h2 className="h2 max-w-[18ch]">{t("Why we exist")}</h2>
        <div className="space-y-5 text-lg leading-relaxed text-body">
          <p>
            {t("Many organizations in Rwanda need reliable digital tools but cannot find an affordable local partner. Many talented young people need hands-on training that leads to real jobs.")}
          </p>
          <p>{t("We work on both sides of that gap. We build technology, and we teach people to build it too.")}</p>
        </div>
        <div className="border-t border-line pt-6">
          <h3 className="h3">{t("Our mission")}</h3>
          <p className="mt-2 text-body">
            {t("To build dependable software and technology solutions that make organizations more efficient, and to equip young Rwandans with practical skills that open doors to meaningful careers.")}
          </p>
        </div>
        <div className="border-t border-line pt-6">
          <h3 className="h3">{t("Our vision")}</h3>
          <p className="mt-2 text-body">
            {t("To become a trusted Rwandan technology and education company, known for quality engineering, honest service and graduates who are ready for work.")}
          </p>
        </div>
      </section>

      <section className="bg-mist">
        <div className="wrap py-16 sm:py-24">
          <h2 className="h2">{t("What we hold ourselves to")}</h2>
          <dl className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {VALUES.map((v) => (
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

      <section className="wrap grid gap-x-14 gap-y-12 py-16 sm:py-24 lg:grid-cols-2">
        <div>
          <h2 className="h2">{COMPANY.founder}</h2>
          <p className="mt-2 font-semibold text-jade">{t("Founder and Director, Chief Executive Officer")}</p>
          <p className="lead mt-5">
            {t("Silas is a software engineer and trainer who taught in secondary school. He holds CCNA certification (levels I to III) and is completing a B.Sc. in Computer Engineering at the University of Rwanda, College of Science and Technology. He leads our software, consulting and training work.")}
          </p>
        </div>
        <div>
          <h2 className="h3">{t("How we are organized")}</h2>
          <p className="mt-2 text-body">
            {t("We are a young company. The founder holds some of these roles today and will hand them over as the team grows.")}
          </p>
          <dl className="mt-5 border-t border-line">
            {DEPARTMENTS.map(([name, text]) => (
              <div key={name} className="border-b border-line py-3.5">
                <dt className="font-semibold">{t(name)}</dt>
                <dd className="text-body">{t(text)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6">
            <TextLink to="/careers">{t("See open positions")}</TextLink>
          </p>
        </div>
      </section>

      <section id="registration" className="border-t border-line">
        <div className="wrap py-16 sm:py-20">
          <h2 className="h2">{t("Company details")}</h2>
          <dl className="mt-8 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["Legal name", COMPANY.name],
              ["Type", "Private company limited by shares"],
              ["Company code and TIN", COMPANY.registration],
              ["Registered with", "Rwanda Development Board, Office of the Registrar General"],
              ["Registered office", COMPANY.address],
              ["Main activity", "Designing and writing software, web applications and databases"],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-body">{t(k)}</dt>
                <dd className="mt-0.5 font-semibold">{t(v)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <ClosingCall />
    </>
  );
}

export function StartPage() {
  const query = useQuery();
  const chosen = query.get("services").split(",");
  return (
    <>
      <PageHeader
        title="Start a project"
        intro="Describe the problem in your own words. We will ask questions, then send you a written scope, timeline and price."
      />
      <div className="wrap grid gap-14 py-14 sm:py-20 lg:grid-cols-[1.6fr_1fr]">
        <LeadForm
          key={String(query.ready)}
          endpoint="/api/partnerships"
          lists={["selectedServices"]}
          button="Send my request"
          success={{
            title: "Your request has arrived.",
            text: "We will read it and contact you with our questions. You will see a written scope and price before any work starts.",
          }}
        >
          {(errors) => (
            <>
              <fieldset>
                <legend className="mb-2 font-semibold">
                  {t("What do you need?")} <span className="font-normal text-body">{t("(choose any)")}</span>
                </legend>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {SERVICE_OPTIONS.map((s) => (
                    <label
                      key={s.id}
                      className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-line px-4 py-2.5 hover:border-azure has-checked:border-azure has-checked:bg-mist"
                    >
                      <input
                        type="checkbox"
                        name="selectedServices"
                        value={s.id}
                        defaultChecked={chosen.includes(s.id)}
                        className="size-5 shrink-0 accent-azure"
                      />
                      {t(s.label)}
                    </label>
                  ))}
                </div>
              </fieldset>
              <TextArea
                label="What problem do you want to solve?"
                name="projectScope"
                placeholder="For example: parents ask for attendance every day and we check it in paper registers."
                errors={errors}
              />
              <div className="grid gap-5 sm:grid-cols-2">
                <Select label="Budget" name="budgetRange" optional errors={errors}>
                  <option value="">{t("Not sure yet")}</option>
                  {BUDGETS.map((o) => (
                    <option key={o} value={o}>{t(o)}</option>
                  ))}
                </Select>
                <Select label="When do you need it?" name="timeline" optional errors={errors}>
                  <option value="">{t("No fixed date")}</option>
                  {TIMELINES.map((o) => (
                    <option key={o} value={o}>{t(o)}</option>
                  ))}
                </Select>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <Input label="Your name" name="contactName" autoComplete="name" errors={errors} />
                <Input
                  label="Organization"
                  name="companyName"
                  autoComplete="organization"
                  hint="Or your own name if this is personal."
                  errors={errors}
                />
                <Input label="Email" name="email" type="email" autoComplete="email" errors={errors} />
                <PhoneInput errors={errors} />
              </div>
            </>
          )}
        </LeadForm>
        <aside className="self-start rounded-2xl bg-mist p-7">
          <h2 className="h3">{t("What happens next")}</h2>
          <ol className="mt-4 list-decimal space-y-3 ps-5 text-body marker:font-semibold marker:text-azure">
            <li>{t("We contact you to understand the problem.")}</li>
            <li>{t("You get a written scope, timeline and price.")}</li>
            <li>{t("You decide. Nothing starts without your agreement.")}</li>
          </ol>
          <p className="mt-6 border-t border-line pt-5">
            {rich(
              "Prefer to talk? <w>WhatsApp us</w> or call <p>{phone}</p>.",
              {
                w: (text) => (
                  <a className="link" href={whatsapp(t("Hello Solertia Novarum, I have a project:") + " ")}>
                    {text}
                  </a>
                ),
                p: (text) => (
                  <a className="link" href={COMPANY.phoneHref}>
                    <bdi dir="ltr">{text}</bdi>
                  </a>
                ),
              },
              { phone: COMPANY.phone },
            )}
          </p>
        </aside>
      </div>
    </>
  );
}

/** A subject from the list, or the visitor's own. Only one of the two is sent as "subject". */
function SubjectFields({ errors }: { errors: Record<string, string> }) {
  const [choice, setChoice] = useState(SUBJECTS[0]);
  const own = choice === "Other";
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Select
        label="Subject"
        name={own ? "subjectChoice" : "subject"}
        errors={errors}
        defaultValue={choice}
        onChange={setChoice}
      >
        {[...SUBJECTS, "Other"].map((o) => (
          <option key={o} value={o}>{t(o)}</option>
        ))}
      </Select>
      {own && <Input label="Your subject" name="subject" maxLength={150} autoFocus errors={errors} />}
    </div>
  );
}

export function ContactPage() {
  return (
    <>
      <PageHeader title="Talk to us" intro="Ask a question, suggest a partnership or tell us how we can help." />
      <div className="wrap grid gap-14 py-14 sm:py-20 lg:grid-cols-[1fr_1.4fr]">
        <dl className="space-y-7 self-start">
          <div>
            <dt className="text-body">{t("Phone and WhatsApp")}</dt>
            <dd className="mt-1 text-xl font-semibold">
              <a className="link" href={COMPANY.phoneHref}>
                <bdi dir="ltr">{COMPANY.phone}</bdi>
              </a>
            </dd>
            <dd className="mt-4">
              <a className="btn-quiet" href={whatsapp(t("Hello Solertia Novarum, I would like to ask about") + " ")}>
                {t("Open WhatsApp")}
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-body">{t("Email")}</dt>
            <dd className="mt-1 text-lg font-semibold break-all">
              <a className="link" href={`mailto:${COMPANY.email}`}>
                {COMPANY.email}
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-body">{t("Registered office")}</dt>
            <dd className="mt-1 max-w-[30ch] text-lg font-semibold">{COMPANY.address}</dd>
            <dd className="mt-1">
              <a className="link" href={COMPANY.mapUrl} target="_blank" rel="noreferrer">
                {t("Find Mareba on the map")}
              </a>
            </dd>
          </div>
        </dl>
        <section>
          <h2 className="h2">{t("Send a message")}</h2>
          <p className="mt-3 mb-8 text-body">
            {rich("For a quote, use <a>the project form</a>. It asks what we need to know.", {
              a: (text) => (
                <Link to="/start" className="link">
                  {text}
                </Link>
              ),
            })}
          </p>
          <LeadForm
            endpoint="/api/leads"
            extra={{ kind: "contact" }}
            button="Send message"
            success={{ title: "Your message has arrived.", text: "We will read it and reply to you." }}
          >
            {(errors) => (
              <>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Input label="Full name" name="fullName" autoComplete="name" errors={errors} />
                  <Input
                    label="Organization"
                    name="organization"
                    autoComplete="organization"
                    optional
                    errors={errors}
                  />
                  <Input label="Email" name="email" type="email" autoComplete="email" errors={errors} />
                  <PhoneInput errors={errors} />
                </div>
                <SubjectFields errors={errors} />
                <TextArea label="Message" name="message" errors={errors} />
              </>
            )}
          </LeadForm>
        </section>
      </div>
    </>
  );
}

export function PrivacyPage() {
  const h = "h3 mt-10 mb-2";
  return (
    <>
      <PageHeader
        title="Privacy notice"
        intro="How Solertia Novarum Ltd handles the personal data you give us on this website."
      />
      <div className="wrap py-14 text-lg leading-relaxed text-body [&>*]:max-w-[68ch] [&_h2]:text-ink">
        <p>
          {t("We are responsible for this data under Rwanda's Law No. 058/2021 on the protection of personal data and privacy.")}
        </p>
        <h2 className={h}>{t("What we collect")}</h2>
        <p>
          {t("Only what you type into our forms: your name, contact details, and what you tell us about your project, studies or organization. The level check runs in your browser. We receive its result only if you then send an application.")}
        </p>
        <h2 className={h}>{t("Why we collect it")}</h2>
        <p>
          {t("To reply to you, prepare a proposal, handle your application or tell you about the product you asked about. We do not sell your data or use it for advertising.")}
        </p>
        <h2 className={h}>{t("Where it goes")}</h2>
        <p>
          {t("It is stored in our database and sent to our team by email. Companies that provide our hosting, database and email service process it for us, and may do so outside Rwanda.")}
        </p>
        <h2 className={h}>{t("Cookies")}</h2>
        <p>
          {t("The public pages set no cookies and use no tracking or analytics. If you change the theme or the currency, that choice is kept on your own device. To limit abuse, our server briefly counts requests from each network address.")}
        </p>
        <h2 className={h}>{t("Your rights")}</h2>
        <p>
          {rich(
            "You can ask us to show, correct or delete your data, or object to how we use it. Write to <a>{email}</a> or call {phone}. You can also complain to the National Cyber Security Authority, which supervises data protection in Rwanda.",
            {
              a: (text) => (
                <a className="link" href={`mailto:${COMPANY.email}`}>
                  {text}
                </a>
              ),
            },
            { email: COMPANY.email, phone: COMPANY.phone },
          )}
        </p>
      </div>
    </>
  );
}

export function NotFoundPage() {
  return (
    <PageHeader title="We could not find that page" intro="The link may be old, or the address mistyped.">
      <Link to="/" className="btn-primary">
        {t("Go to the home page")}
      </Link>
      <Link to="/contact" className="btn-quiet bg-page">
        {t("Contact us")}
      </Link>
    </PageHeader>
  );
}
