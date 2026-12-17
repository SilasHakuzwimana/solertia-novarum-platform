import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { AdminService } from "../../api/admin.service";
import { hasCaseStudy, type Story } from "../../site/catalog";
import { SERVICE_AREAS } from "../../site/content";
import { PictureField } from "./PictureField";
import { CLEAR, LOAD_FAILED, Status, UNSAVED, danger, input, primary, quiet } from "./form-kit";

const newId = () => (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).slice(0, 24);

const blank = (): Story => ({
  id: newId(),
  quote: "",
  name: "",
  role: "",
  organization: "",
  photo: null,
  service: "",
  published: false,
  title: "",
  challenge: "",
  solution: "",
  outcome: "",
});

/** Testimonials, each with an optional case study. */
export function StoriesManager() {
  const [stories, setStories] = useState<Story[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(CLEAR);

  useEffect(() => {
    AdminService.getSite("admin/stories").then((res) =>
      res.status === 200 ? setStories(res.data.data) : setResult(LOAD_FAILED),
    );
  }, []);

  const change = (next: Story[]) => {
    setStories(next);
    setResult(UNSAVED);
  };
  const edit = (i: number, part: Partial<Story>) => change(stories!.map((s, n) => (n === i ? { ...s, ...part } : s)));

  const save = async () => {
    setBusy(true);
    const res = await AdminService.saveSite("stories", stories);
    setBusy(false);
    if (res.status === 200) setStories(res.data.data);
    const shown = (res.data?.data as Story[] | undefined)?.filter((s) => s.published).length ?? 0;
    setResult(
      res.status === 200
        ? { ok: true, text: `Saved. ${shown === 1 ? "1 story is" : `${shown} stories are`} on the site.` }
        : { ok: false, text: res.data?.error ?? res.error ?? "Not saved. Try again." },
    );
  };

  return (
    <section aria-labelledby="stories-title" className="rounded-xl border border-line bg-page p-6 text-ink">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="stories-title" className="text-lg font-bold">
            Client stories
          </h2>
          <p className="max-w-[75ch] text-sm text-body">
            What clients say about working with you, shown on the home page and on the page of the service it is about.
            Publish someone's words, name and photo only with their written permission, and quote them as they said it.
          </p>
        </div>
        <button type="button" disabled={!stories} onClick={() => change([blank(), ...stories!])} className={quiet}>
          <Plus className="size-4" aria-hidden="true" /> Add a story
        </button>
      </div>

      {stories?.length === 0 && (
        <p className="mt-5 text-body">No stories yet. The site shows the section once one is published.</p>
      )}

      {stories?.map((s, i) => {
        const who = s.name || "New story";
        return (
          <fieldset key={s.id} className="mt-5 rounded-lg border border-line p-5">
            <legend className="px-1 font-semibold">
              {who}
              {s.organization && `, ${s.organization}`} {s.published ? "(on the site)" : "(draft)"}
            </legend>

            <label className="block text-sm font-semibold">
              Their words
              <textarea rows={4} maxLength={1000} dir="auto" value={s.quote} onChange={(e) => edit(i, { quote: e.target.value })} className={input} />
            </label>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <label className="text-sm font-semibold">
                Name
                <input value={s.name} maxLength={100} dir="auto" onChange={(e) => edit(i, { name: e.target.value })} className={input} />
              </label>
              <label className="text-sm font-semibold">
                Role (optional)
                <input
                  value={s.role}
                  maxLength={100}
                  dir="auto"
                  placeholder="Head teacher"
                  onChange={(e) => edit(i, { role: e.target.value })}
                  className={input}
                />
              </label>
              <label className="text-sm font-semibold">
                Organization (optional)
                <input value={s.organization} maxLength={150} dir="auto" onChange={(e) => edit(i, { organization: e.target.value })} className={input} />
              </label>
              <label className="text-sm font-semibold">
                Service it is about
                <select value={s.service} onChange={(e) => edit(i, { service: e.target.value })} className={input}>
                  <option value="">None: home page only</option>
                  {SERVICE_AREAS.map((a) => (
                    <option key={a.slug} value={a.slug}>
                      {a.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-4">
              <PictureField
                label="Photo or logo (optional)"
                hint="Shown small and round beside the name. Without one, the site shows their initials."
                value={s.photo}
                longest={400}
                onChange={(photo) => edit(i, { photo })}
              />
            </div>

            <details className="mt-4 rounded-lg border border-line p-4" open={Boolean(s.title || s.challenge || s.solution || s.outcome)}>
              <summary className="cursor-pointer text-sm font-semibold">
                Case study (optional){hasCaseStudy(s) ? ": shown" : ""}
              </summary>
              <p className="mt-2 text-sm text-body">
                Visitors open it under the quote. It needs at least a title and the result. Numbers make it convincing:
                hours saved, papers no longer printed, users each week.
              </p>
              <label className="mt-3 block text-sm font-semibold">
                Title
                <input
                  value={s.title}
                  maxLength={150}
                  dir="auto"
                  placeholder="Exams without the paper cycle at a school in Bugesera"
                  onChange={(e) => edit(i, { title: e.target.value })}
                  className={input}
                />
              </label>
              {(
                [
                  ["challenge", "The challenge: what was hard before"],
                  ["solution", "What we did"],
                  ["outcome", "The result"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="mt-3 block text-sm font-semibold">
                  {label}
                  <textarea rows={3} maxLength={1500} dir="auto" value={s[key]} onChange={(e) => edit(i, { [key]: e.target.value })} className={input} />
                </label>
              ))}
            </details>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
              <label className="inline-flex min-h-11 items-center gap-3 font-semibold">
                <input
                  type="checkbox"
                  checked={s.published}
                  onChange={(e) => edit(i, { published: e.target.checked })}
                  className="size-5 accent-brand"
                />
                Show on the site. I have their permission.
              </label>
              <button
                type="button"
                onClick={() => {
                  if (confirm(`Delete the story from ${who}?`)) change(stories.filter((_, n) => n !== i));
                }}
                className={danger}
              >
                <Trash2 className="size-4" aria-hidden="true" /> Delete
                <span className="sr-only"> the story from {who}</span>
              </button>
            </div>
          </fieldset>
        );
      })}

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button type="button" onClick={save} disabled={busy || !stories} className={primary}>
          {busy ? "Saving…" : "Save stories"}
        </button>
        <Status result={result} />
      </div>
    </section>
  );
}
