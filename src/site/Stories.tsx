import { ChevronDown } from "lucide-react";
import { hasCaseStudy, type PublicStory } from "./catalog";
import { useStories } from "./live";
import { t } from "./i18n";

/** The client's photo or logo, or their initials. */
function Face({ story }: { story: PublicStory }) {
  if (story.photo)
    return (
      <img
        src={story.photo.src}
        width={story.photo.width}
        height={story.photo.height}
        alt=""
        loading="lazy"
        className="size-12 shrink-0 rounded-full border border-line bg-page object-cover"
      />
    );
  const initials = story.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.slice(0, 1).toUpperCase())
    .join("");
  return (
    <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-deep font-semibold text-white">
      {initials}
    </span>
  );
}

function CaseStudy({ story: s }: { story: PublicStory }) {
  const parts = [
    { title: t("The challenge"), text: s.challenge },
    { title: t("What we did"), text: s.solution },
    { title: t("The result"), text: s.outcome },
  ].filter((p) => p.text);
  return (
    <details className="group mt-6 border-t border-line pt-4">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-azure [&::-webkit-details-marker]:hidden">
        <span>
          {t("Read the case study")}
          <span className="sr-only">: {s.title}</span>
        </span>
        <ChevronDown className="size-5 shrink-0 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <h3 className="h3 mt-4" dir="auto">
        {s.title}
      </h3>
      <dl>
        {parts.map((p) => (
          <div key={p.title} className="mt-4">
            <dt className="font-semibold">{p.title}</dt>
            <dd className="mt-1 leading-relaxed break-words whitespace-pre-wrap text-body" dir="auto">
              {p.text}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

/**
 * What clients say, with their case studies. Only stories published in the dashboard appear,
 * and the section stays away until there is one: an empty "testimonials" block helps nobody.
 */
export function ClientStories({ service }: { service?: string }) {
  const { data } = useStories();
  const stories = (data ?? []).filter((s) => !service || s.service === service);
  if (!stories.length) return null;
  return (
    <section aria-labelledby="stories-title" className="wrap py-16 sm:py-24">
      <h2 id="stories-title" className="h2 max-w-[20ch]">
        {t("What our clients say")}
      </h2>
      <ul className={`mt-10 grid gap-6 ${stories.length > 1 ? "lg:grid-cols-2" : "max-w-3xl"}`}>
        {stories.map((s) => (
          <li key={s.id} className="flex flex-col rounded-2xl border border-line bg-page p-7">
            <figure className="flex flex-1 flex-col">
              <blockquote className="flex-1 text-lg leading-relaxed" dir="auto">
                <p className="break-words whitespace-pre-wrap">“{s.quote}”</p>
              </blockquote>
              <figcaption className="mt-6 flex items-center gap-4">
                <Face story={s} />
                <span>
                  <span className="block font-semibold" dir="auto">
                    {s.name}
                  </span>
                  {(s.role || s.organization) && (
                    <span className="block text-sm text-body" dir="auto">
                      {[s.role, s.organization].filter(Boolean).join(", ")}
                    </span>
                  )}
                </span>
              </figcaption>
            </figure>
            {hasCaseStudy(s) && <CaseStudy story={s} />}
          </li>
        ))}
      </ul>
    </section>
  );
}
