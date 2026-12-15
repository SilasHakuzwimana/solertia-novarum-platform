import { useEffect, useState } from "react";
import { Bell, Check, Pencil, Plus, Trash2 } from "lucide-react";
import { AnnouncementService, type Announcement } from "../../services/announcement.service";
import { LANGUAGES, directionOf, type Language } from "../../site/i18n";
import ConfirmationModal from "./ConfirmationModal";
import { TEMPLATES } from "./announcement-templates";

type Texts = Partial<Record<Language, string>>;
const MAX = 1000;
const quiet =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line-strong bg-page px-4 font-semibold text-ink hover:bg-mist disabled:opacity-60";
const primary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand px-5 font-semibold text-white hover:bg-brand-deep disabled:opacity-60";

const textsOf = (a: Announcement | null): Texts => (a ? { ...a.translations, en: a.text } : {});
const linesOf = (text = "") => text.split("\n").filter((line) => line.trim());

export default function AnnouncementEditor({ onUpdate }: { onUpdate?: () => void }) {
  const [saved, setSaved] = useState<Announcement | null>(null);
  const [editing, setEditing] = useState(false);
  const [texts, setTexts] = useState<Texts>({});
  const [lang, setLang] = useState<Language>("en");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [result, setResult] = useState({ ok: true, text: "" });

  useEffect(() => {
    AnnouncementService.getActiveAnnouncement().then(setSaved);
  }, []);

  const language = LANGUAGES.find((l) => l.code === lang)!;
  const text = texts[lang] ?? "";
  const missing = LANGUAGES.filter((l) => !texts[l.code]?.trim());
  const uneven = LANGUAGES.filter(
    (l) => texts[l.code]?.trim() && linesOf(texts[l.code]).length !== linesOf(texts.en).length,
  );

  const edit = () => {
    setTexts(textsOf(saved));
    setLang("en");
    setResult({ ok: true, text: "" });
    setEditing(true);
  };
  const addTemplate = (template: (typeof TEMPLATES)[number]) =>
    setTexts((old) =>
      Object.fromEntries(
        LANGUAGES.map(({ code }) => [code, [...linesOf(old[code]), template.text[code]].join("\n")]),
      ),
    );

  const save = async () => {
    if (!texts.en?.trim()) {
      setLang("en");
      return setResult({ ok: false, text: "Write the English text first. It is shown where a translation is missing." });
    }
    setBusy(true);
    const { en, ...translations } = texts;
    const res = await AnnouncementService.updateAnnouncement(en, translations);
    setBusy(false);
    if (!res.data) return setResult({ ok: false, text: res.error ?? "Not saved. Try again." });
    setSaved(res.data);
    setEditing(false);
    setResult({ ok: true, text: "Saved. It is live on the site." });
    onUpdate?.();
  };
  const remove = async () => {
    setBusy(true);
    const done = await AnnouncementService.deleteAnnouncement();
    setBusy(false);
    setRemoving(false);
    if (!done) return setResult({ ok: false, text: "Not removed. Try again." });
    setSaved(null);
    setEditing(false);
    setResult({ ok: true, text: "Removed from the site." });
    onUpdate?.();
  };

  return (
    <section aria-labelledby="announcement-title" className="rounded-xl border border-line bg-page p-6 text-ink">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="announcement-title" className="flex items-center gap-2 text-lg font-bold">
            <Bell className="size-5 text-azure" aria-hidden="true" /> Site announcement
          </h2>
          <p className="text-sm text-body">
            {saved
              ? `On the site since ${new Date(saved.updated_at).toLocaleString()}`
              : "Nothing is shown at the top of the site."}
          </p>
        </div>
        {!editing && (
          <div className="flex gap-2">
            {saved && (
              <button type="button" onClick={() => setRemoving(true)} className={quiet}>
                <Trash2 className="size-4" aria-hidden="true" /> Remove
              </button>
            )}
            <button type="button" onClick={edit} className={primary}>
              {saved ? <Pencil className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
              {saved ? "Edit" : "Add"}
            </button>
          </div>
        )}
      </div>

      {editing ? (
        <div className="mt-5 space-y-5">
          <div>
            <p className="font-semibold">Add a ready message</p>
            <p className="text-sm text-body">Adds one line to every language.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {TEMPLATES.map((template) => (
                <button
                  key={template.name}
                  type="button"
                  disabled={texts.en?.includes(template.text.en)}
                  onClick={() => addTemplate(template)}
                  className={quiet}
                >
                  <Plus className="size-4" aria-hidden="true" /> {template.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="font-semibold">Language</p>
            <div role="group" aria-label="Language" className="mt-2 flex flex-wrap gap-1">
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  aria-pressed={l.code === lang}
                  onClick={() => setLang(l.code)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 font-semibold text-body hover:bg-mist aria-pressed:bg-brand aria-pressed:text-white"
                >
                  <span lang={l.code}>{l.name}</span>
                  {texts[l.code]?.trim() && (
                    <>
                      <Check className="size-4" aria-hidden="true" />
                      <span className="sr-only">, written</span>
                    </>
                  )}
                </button>
              ))}
            </div>
            <label htmlFor="announcement" className="mt-4 block font-semibold">
              Text in {language.name}
            </label>
            <textarea
              id="announcement"
              aria-describedby="announcement-help"
              rows={5}
              maxLength={MAX}
              lang={lang}
              dir={directionOf(lang)}
              value={text}
              onChange={(e) => setTexts({ ...texts, [lang]: e.target.value })}
              className="mt-1.5 w-full rounded-lg border border-line-strong bg-page px-3 py-2.5 text-ink"
            />
            <p id="announcement-help" className="text-sm text-body">
              One message per line. With two or more lines, the messages slide past in turn.
            </p>
            {texts.en?.trim() && missing.length > 0 && (
              <p className="mt-2 text-sm text-body">
                Visitors will see English in: {missing.map((l) => l.name).join(", ")}.
              </p>
            )}
            {texts.en?.trim() && uneven.length > 0 && (
              <p className="mt-2 text-sm text-body">
                Different number of messages from English: {uneven.map((l) => l.name).join(", ")}.
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={save} disabled={busy} className={primary}>
              {busy ? "Saving…" : "Save and publish"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setEditing(false);
                setResult({ ok: true, text: "" });
              }}
              className={quiet}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        saved && (
          <div className="mt-4 rounded-lg bg-mist p-4">
            <ul className="space-y-1.5">
              {linesOf(saved.text).map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-body">
              Languages:{" "}
              {LANGUAGES.filter((l) => textsOf(saved)[l.code])
                .map((l) => l.name)
                .join(", ")}
            </p>
          </div>
        )
      )}

      <p role="status" className={`mt-3 text-sm ${result.ok ? "text-jade" : "text-red-700"}`}>
        {result.text}
      </p>
      <ConfirmationModal
        isOpen={removing}
        onClose={() => setRemoving(false)}
        onConfirm={remove}
        title="Remove the announcement?"
        message="It disappears from the site in every language."
        confirmText="Remove"
        loading={busy}
        danger
      />
    </section>
  );
}
