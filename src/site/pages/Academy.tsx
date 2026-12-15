import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { COURSES, INTERNSHIPS, JAVA_MODULES, MAIN_PROGRAMS, labelFor } from "../content";
import { EDUCATION, EXPERIENCE } from "../form-options";
import { Input, LeadForm, PhoneInput, Select, TextArea, useQuery } from "../forms";
import { LEVELS, QUESTIONS, suggestLevel, type Level } from "../placement";
import { Checks, ClosingCall, PageHeader, TextLink } from "../ui";
import { rich, t } from "../i18n";

export function AcademyPage() {
  return (
    <>
      <PageHeader
        title="Learn by building"
        intro="Our founder is a former secondary school teacher, and it shows in how we teach: clear explanations, regular practice and honest feedback."
      >
        <Link to="/academy/apply" className="btn-primary">
          {t("Apply now")}
        </Link>
        <Link to="/academy/placement" className="btn-quiet bg-page">
          {t("Check your Java level")}
        </Link>
      </PageHeader>

      <section className="wrap grid gap-12 py-16 sm:py-24 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <h2 className="h2">{t("Full-Stack Java Engineering")}</h2>
          <p className="lead mt-4">
            {t("Our main program takes you from a first web page to a tested, deployed system. Beginners are welcome.")}
          </p>
          <ol className="mt-8 border-t border-line">
            {JAVA_MODULES.map((m, i) => (
              <li key={m.title} className="flex gap-4 border-b border-line py-3.5">
                <span className="w-6 shrink-0 font-display text-lg font-bold text-azure tabular-nums">{i + 1}</span>
                <span>
                  <strong className="font-semibold">{t(m.title)}.</strong> <span className="text-body">{t(m.text)}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
        <aside className="self-start rounded-2xl bg-mist p-7 lg:sticky lg:top-28">
          <dl className="grid grid-cols-2 gap-6">
            {[
              ["24", "weeks"],
              ["3", "sessions a week"],
              ["8", "modules"],
              ["1", "capstone project"],
            ].map(([n, l]) => (
              <div key={l} className="flex flex-col-reverse">
                <dt className="text-body">{t(l)}</dt>
                <dd className="display text-4xl text-azure">{t(n)}</dd>
              </div>
            ))}
          </dl>
          <hr className="my-6 border-line" />
          <Checks
            items={[
              "Build an Enterprise Management System from start to finish",
              "Present it at the end of the program",
              "Receive a certificate when you meet the attendance and assessment requirements",
            ]}
          />
          <Link to="/academy/apply?program=fullstack-java" className="btn-primary mt-7 w-full">
            {t("Apply for this program")}
          </Link>
        </aside>
      </section>

      <section id="courses" className="bg-mist">
        <div className="wrap py-16 sm:py-24">
          <h2 className="h2">{t("One subject at a time")}</h2>
          <p className="lead mt-4">
            {t("Choose a subject to apply. Java is offered at Foundation, Intermediate and Advanced levels.")}
          </p>
          <div className="mt-10 grid gap-x-12 gap-y-10 md:grid-cols-2">
            {COURSES.map((g) => (
              <div key={g.group}>
                <h3 className="h3">{t(g.group)}</h3>
                <ul className="mt-4 flex flex-wrap gap-2.5">
                  {g.items.map((c) => (
                    <li key={c.id}>
                      <Link
                        to={`/academy/apply?program=${c.id}`}
                        className="inline-flex min-h-11 items-center rounded-lg border border-line bg-page px-4 font-semibold hover:border-azure hover:text-azure"
                      >
                        {t(c.name)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="wrap grid gap-x-14 gap-y-12 py-16 sm:py-24 md:grid-cols-2">
        <div>
          <h2 className="h2">{t("Internships and mentorship")}</h2>
          <p className="lead mt-4">
            {t("Practise professional workflows under guidance, in software development, networking or frontend web development. Advanced learners can join supervised client projects.")}
          </p>
          <p className="mt-6">
            <TextLink to="/academy/internships">{t("See the internships")}</TextLink>
          </p>
        </div>
        <div>
          <h2 className="h2">{t("For schools and teams")}</h2>
          <p className="lead mt-4">
            {t("Book a complete course for a class, a TVET group or your staff, with one agreed scope, schedule and price.")}
          </p>
          <p className="mt-6">
            <TextLink to="/services/institutional-training">{t("See training for institutions")}</TextLink>
          </p>
        </div>
      </section>

      <ClosingCall
        title="Not sure where to start?"
        text="Answer nine short questions and get a suggested Java level. It is free and needs no account."
        to="/academy/placement"
        label="Check your level"
      />
    </>
  );
}

export function ApplyPage() {
  const query = useQuery();
  const level = query.get("level");
  return (
    <>
      <PageHeader
        title="Apply to the academy"
        intro="It takes about three minutes. There is nothing to pay now: we first confirm your level, the start date and the fees."
      />
      <div className="wrap grid gap-14 py-14 sm:py-20 lg:grid-cols-[1.5fr_1fr]">
        <LeadForm
          key={String(query.ready)}
          endpoint="/api/applications"
          extra={{ placement: level in LEVELS ? `Online level check: ${level}` : "" }}
          button="Send my application"
          success={{
            title: "Your application has arrived.",
            text: "We will contact you about the placement assessment, the next start date and the fees.",
          }}
        >
          {(errors) => (
            <>
              <Select
                label="Program"
                name="trackId"
                errors={errors}
                defaultValue={
                  labelFor(query.get("program")) !== query.get("program").toUpperCase()
                    ? query.get("program")
                    : ""
                }
              >
                <option value="" disabled>
                  {t("Choose a program")}
                </option>
                <optgroup label={t("Programs")}>
                  {MAIN_PROGRAMS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {t(p.name)}
                    </option>
                  ))}
                </optgroup>
                <optgroup label={t("Internships")}>
                  {INTERNSHIPS.map((i) => (
                    <option key={i.id} value={i.id}>
                      {t(i.option)}
                    </option>
                  ))}
                </optgroup>
                {COURSES.map((g) => (
                  <optgroup key={g.group} label={t(g.group)}>
                    {g.items.map((c) => (
                      <option key={c.id} value={c.id}>
                        {t(c.name)}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </Select>
              {level in LEVELS && (
                <p className="rounded-lg bg-mist p-4">
                  {rich(
                    "Your level check suggested <b>{level}</b>. We will include it.",
                    { b: (text) => <strong>{text}</strong> },
                    { level: t(level) },
                  )}
                </p>
              )}
              <Input label="Full name" name="fullName" autoComplete="name" errors={errors} />
              <div className="grid gap-5 sm:grid-cols-2">
                <Input label="Email" name="email" type="email" autoComplete="email" errors={errors} />
                <PhoneInput errors={errors} />
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <Select label="I am currently" name="educationLevel" errors={errors}>
                  <option value="" disabled>
                    {t("Choose one")}
                  </option>
                  {EDUCATION.map((o) => (
                    <option key={o} value={o}>{t(o)}</option>
                  ))}
                </Select>
                <Select label="Coding experience" name="experienceLevel" errors={errors}>
                  <option value="" disabled>
                    {t("Choose one")}
                  </option>
                  {EXPERIENCE.map((o) => (
                      <option key={o} value={o}>{t(o)}</option>
                    ))}
                </Select>
              </div>
              <Input label="School or workplace" name="institution" optional errors={errors} />
              <TextArea
                label="What do you want to be able to do?"
                name="statement"
                placeholder="For example: build a website for my family's business."
                optional
                errors={errors}
              />
            </>
          )}
        </LeadForm>
        <aside className="self-start rounded-2xl bg-mist p-7">
          <h2 className="h3">{t("What happens next")}</h2>
          <ol className="mt-4 list-decimal space-y-3 ps-5 text-body marker:font-semibold marker:text-azure">
            <li>{t("We contact you and answer your questions.")}</li>
            <li>{t("You take a short placement assessment.")}</li>
            <li>{t("We confirm the start date and fees in writing.")}</li>
            <li>{t("You begin learning by building.")}</li>
          </ol>
        </aside>
      </div>
    </>
  );
}

export function PlacementPage() {
  const [answers, setAnswers] = useState<number[]>([]);
  const [choice, setChoice] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const step = answers.length;
  const question = QUESTIONS[step];
  useEffect(() => {
    if (step) heading.current?.focus();
  }, [step]);

  if (!question) {
    const level: Level = suggestLevel(answers);
    const correct = QUESTIONS.filter((q, i) => q.answer === answers[i]).length;
    return (
      <div className="wrap max-w-3xl py-14 sm:py-20">
        <h1 ref={heading} tabIndex={-1} className="display text-4xl outline-none sm:text-5xl">
          {t("Start at {level} level", { level: t(level) })}
        </h1>
        <p className="lead mt-4">
          {t(LEVELS[level])}{" "}
          {t("You answered {correct} of {total} correctly. An instructor confirms your level before you start.", {
            correct,
            total: QUESTIONS.length,
          })}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to={`/academy/apply?program=course-java&level=${level}`} className="btn-primary">
            {t("Apply for Java {level}", { level: t(level) })}
          </Link>
          <button type="button" className="btn-quiet" onClick={() => setAnswers([])}>
            {t("Try again")}
          </button>
        </div>
        <h2 className="h3 mt-14">{t("Review the answers")}</h2>
        <ol className="mt-4 border-t border-line">
          {QUESTIONS.map((q, i) => (
            <li key={q.prompt} className="border-b border-line py-5">
              <p className="font-semibold">
                {i + 1}. {t(q.prompt)}
              </p>
              {q.code && <pre dir="ltr" className="mt-2 overflow-x-auto rounded-lg bg-mist p-3 text-sm">{q.code}</pre>}
              <p className="mt-2">
                <span className={q.answer === answers[i] ? "font-semibold text-jade" : "font-semibold text-red-700"}>
                  {q.answer === answers[i] ? t("Correct:") : t("Answer:")}{" "}
                </span>
                {t(q.options[q.answer])}
              </p>
              <p className="mt-1 text-body">{t(q.why)}</p>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  return (
    <div className="wrap max-w-3xl py-14 sm:py-20">
      <h1 className="h2">{t("Free Java level check")}</h1>
      {step === 0 && (
        <p className="lead mt-3">
          {t("Nine short questions. If you do not know an answer, say so: guessing gives you the wrong level.")}
        </p>
      )}
      <form
        key={step}
        className="mt-8"
        onSubmit={(e) => {
          e.preventDefault();
          if (choice === null) return;
          setAnswers([...answers, choice]);
          setChoice(null);
        }}
      >
        <progress
          value={step}
          max={QUESTIONS.length}
          aria-label={t("Progress")}
          className="h-2 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-azure [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-azure"
        />
        <h2 ref={heading} tabIndex={-1} className="mt-6 text-xl font-semibold outline-none" id="question">
          <span className="block text-base font-normal text-body">
            {t("Question {number} of {total}", { number: step + 1, total: QUESTIONS.length })}
          </span>
          {t(question.prompt)}
        </h2>
        {question.code && (
          <pre dir="ltr" className="mt-4 overflow-x-auto rounded-xl bg-deep p-5 font-mono text-sm leading-relaxed text-white">
            {question.code}
          </pre>
        )}
        <div role="radiogroup" aria-labelledby="question" className="mt-6 space-y-3">
          {[...question.options, "I do not know"].map((o, i) => (
            <label
              key={o}
              className="flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border border-line px-4 py-3 hover:border-azure has-checked:border-azure has-checked:bg-mist"
            >
              <input
                type="radio"
                name="answer"
                className="size-5 accent-azure"
                checked={choice === i}
                onChange={() => setChoice(i)}
                required
              />
              <span className={i < question.options.length ? "" : "text-body"}>{t(o)}</span>
            </label>
          ))}
        </div>
        <button className="btn-primary mt-7">{step + 1 === QUESTIONS.length ? t("See my level") : t("Next question")}</button>
      </form>
    </div>
  );
}
