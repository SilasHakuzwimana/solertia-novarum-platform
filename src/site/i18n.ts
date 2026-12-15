import { createElement, Fragment, type ReactNode } from "react";

// The English text is the key. Each other language is one file in ./locales,
// from English sentence to translation, so it can be corrected without touching code.
// `pnpm test` reports any sentence a language is missing.

export const LANGUAGES = [
  { code: "en", name: "English", og: "en_US" },
  { code: "rw", name: "Ikinyarwanda", og: "rw_RW" },
  { code: "fr", name: "Français", og: "fr_FR" },
  { code: "sw", name: "Kiswahili", og: "sw_KE" },
  { code: "es", name: "Español", og: "es_ES" },
  { code: "pt", name: "Português", og: "pt_PT" },
  { code: "ar", name: "العربية", og: "ar_AR" },
  { code: "zh", name: "简体中文", og: "zh_CN" },
] as const;
export type Language = (typeof LANGUAGES)[number]["code"];
export type Dictionary = Record<string, string>;
type Values = Record<string, string | number>;

export const directionOf = (lang: Language) => (lang === "ar" ? "rtl" : "ltr");
export const isLanguage = (v: unknown): v is Language => LANGUAGES.some((l) => l.code === v);

/** "/fr/services" is French; addresses without a prefix are English. */
export function languageOf(path: string): Language {
  const first = path.split("/")[1];
  return isLanguage(first) ? first : "en";
}
/** Prefix for a language's addresses: "" for English, "/fr" for French. */
export const prefixOf = (lang: Language) => (lang === "en" ? "" : `/${lang}`);

export function translator(dict: Dictionary) {
  return (text: string, values: Values = {}) =>
    (dict[text] ?? text).replace(/\{(\w+)\}/g, (all, key) => String(values[key] ?? all));
}

// One language per page load: switching language opens the other address.
let language: Language = "en";
let dictionary: Dictionary = {};
let onMissing: ((text: string) => void) | undefined;

export function setLanguage(lang: Language, dict: Dictionary = {}, missing?: (text: string) => void) {
  language = lang;
  dictionary = dict;
  onMissing = missing;
}
export const currentLanguage = () => language;

export function t(text: string, values?: Values): string {
  if (onMissing && text && !(text in dictionary)) onMissing(text);
  return translator(dictionary)(text, values);
}

/** Translates a sentence with markup inside: rich("Read <a>this</a>.", { a: (s) => <a>{s}</a> }) */
export function rich(
  text: string,
  tags: Record<string, (inner: string) => ReactNode>,
  values?: Values,
): ReactNode {
  return t(text, values)
    .split(/(<(?:\w+)>.*?<\/\w+>)/)
    .map((part, i) => {
      const [, tag, inner] = part.match(/^<(\w+)>(.*)<\/\w+>$/) ?? [];
      return createElement(Fragment, { key: i }, tag ? tags[tag](inner) : part);
    });
}
