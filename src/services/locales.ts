import fs from "fs";
import path from "path";
import { isLanguage, translator, type Language } from "../site/i18n";

/** Translations for emails, read once from the same files the site uses. */
const cache = new Map<Language, ReturnType<typeof translator>>();

export function translatorFor(lang: unknown) {
  const language: Language = isLanguage(lang) ? lang : "en";
  let t = cache.get(language);
  if (!t) {
    const file = path.join(process.cwd(), "src/site/locales", `${language}.json`);
    t = translator(language === "en" ? {} : JSON.parse(fs.readFileSync(file, "utf8")));
    cache.set(language, t);
  }
  return t;
}
