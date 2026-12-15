import { useEffect, useState } from "react";
import { ChevronRight, Pause, Play } from "lucide-react";
import { Spark } from "./ui";
import { currentLanguage, t } from "./i18n";

const SHOW_MS = 7000;
const control = "grid size-8 place-items-center rounded-md hover:bg-white/15";

/** The bar above the header. Each line is one message; several messages slide past in turn. */
export default function Announcement() {
  const [messages, setMessages] = useState<string[]>([]);
  const [lang, setLang] = useState("en");
  const [{ now, before }, setPlace] = useState({ now: 0, before: -1 });
  const [playing, setPlaying] = useState(false);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    fetch("/api/announcements/active")
      .then((r) => r.json())
      .then((r) => {
        const own = r?.data?.translations?.[currentLanguage()];
        setLang(own ? currentLanguage() : "en");
        setMessages(
          String(own || r?.data?.text || "")
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean),
        );
        // People who ask their device for less motion move through the messages themselves
        setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      })
      .catch(() => {});
  }, []);

  const count = messages.length;
  const next = () => setPlace((p) => ({ now: (p.now + 1) % count, before: p.now }));
  useEffect(() => {
    if (!playing || held || count < 2) return;
    const timer = setInterval(next, SHOW_MS);
    return () => clearInterval(timer);
  }, [playing, held, count]);

  if (!count) return null;
  return (
    <section
      aria-label={t("Announcement")}
      className="bg-deep text-white"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
    >
      <div className="wrap flex min-h-11 items-center gap-2.5 py-1.5 text-sm">
        <Spark className="size-3.5 shrink-0" />
        {/* All messages share one cell, so the bar never changes height */}
        <div className="grid min-w-0 flex-1 items-center overflow-hidden">
          {messages.map((message, i) => (
            <p
              key={i}
              lang={lang}
              dir="auto"
              className={`[grid-area:1/1] ${i === now ? "slide-in" : i === before ? "slide-out" : "invisible"}`}
            >
              {message}
            </p>
          ))}
        </div>
        {count > 1 && (
          <div className="flex shrink-0">
            <button type="button" onClick={() => setPlaying(!playing)} className={control}>
              {playing ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
              <span className="sr-only">{playing ? t("Pause announcements") : t("Play announcements")}</span>
            </button>
            <button type="button" onClick={next} className={control}>
              <ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true" />
              <span className="sr-only">{t("Next announcement")}</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
