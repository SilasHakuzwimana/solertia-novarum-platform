// Every sentence a visitor can meet must exist in every language file.
// KEYS=1 pnpm tsx --test tests/i18n.test.ts writes the list of sentences to i18n-keys.json.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom";
import App from "../src/App";
import { CATEGORIES, PAYMENT_METHODS } from "../src/site/catalog";
import { MESSAGES } from "../src/site/checks";
import { LANGUAGES, setLanguage, type Dictionary } from "../src/site/i18n";
import { JOB_TYPES, PLAN_GROUPS } from "../src/site/pricing";
import { PAGES, metaFor, structuredData } from "../src/site/meta";
import { LEVELS, QUESTIONS } from "../src/site/placement";

/** Names and code that read the same everywhere. */
const UNTRANSLATED =
  /^(https:\/\/|Umuhanda Prep|MTN Mobile Money|Airtel Money|WhatsApp|Solertia|Novarum|3\.5|\+250 7XX XXX XXX|Educatum|Solertia Novarum Ltd|\d[\d /]*|\d+|List|Set|Queue|a == b|a = b|a\.equals\(b\)|HTML5 and CSS3|Bigaga, .*|Java|JavaScript|TypeScript|Python|C|C\+\+|PHP|Go|Rust|Dart|Spring Boot|Node\.js|Express\.js|Nest\.?JS|Next\.js|Vue\.js|Angular|Laravel|Django|Flask|FastAPI|PostgreSQL|MySQL|MongoDB|Firebase|Supabase|Flutter|React|React Native|HTML5|CSS3|Figma|Adobe Photoshop|Adobe Animate \(Flash\)|Blender|Docker|Kubernetes|GitHub Actions)$/;

function collect(): string[] {
  const keys = new Set<string>(Object.values(MESSAGES));
  setLanguage("en", {}, (text) => keys.add(text));
  for (const url of [...Object.keys(PAGES), "/404"]) {
    metaFor(url);
    structuredData(url, "https://example.com");
    renderToString(createElement(StaticRouter, { location: url }, createElement(App)));
  }
  setLanguage("en");
  ["Your subject", "All", ...JOB_TYPES, ...CATEGORIES.map((c) => c.name), ...PAYMENT_METHODS.map((m) => m.name)].forEach((s) => keys.add(s));
  for (const g of PLAN_GROUPS) for (const p of g.plans) keys.add(p.unit);
  for (const q of QUESTIONS) [q.prompt, q.why, ...q.options].forEach((s) => keys.add(s));
  Object.entries(LEVELS).flat().forEach((s) => keys.add(s));

  // Sentences that only appear after an action, or in emails
  const sources = fs
    .readdirSync("src/site", { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".tsx"))
    .map((f) => path.join("src/site", f));
  for (const file of [...sources, "src/services/email.service.ts"])
    for (const [, s] of fs.readFileSync(file, "utf8").matchAll(/\b(?:t|rich)\(\s*("(?:[^"\\]|\\.)*")/g))
      keys.add(JSON.parse(s));
  const forms = sources.map((f) => fs.readFileSync(f, "utf8")).join("\n");
  for (const block of forms.matchAll(/success=\{\{([\s\S]*?)\}\}/g))
    for (const [s] of block[1].matchAll(/"(?:[^"\\]|\\.)*"/g)) keys.add(JSON.parse(s));
  for (const [, s] of forms.matchAll(/setProblem\((?:reply\.error \?\? )?("(?:[^"\\]|\\.)+")/g))
    keys.add(JSON.parse(s));
  // Labels of fields that appear only once the page runs, such as the order form
  for (const [, s] of forms.matchAll(/\b(?:label|hint|button)="([^"]+)"/g)) keys.add(s);
  const controller = fs.readFileSync("src/controllers/submission.controller.ts", "utf8");
  for (const block of controller.matchAll(/subject: (".*")|paragraphs: \[([\s\S]*?)\]/g))
    for (const [s] of block[0].matchAll(/"(?:[^"\\]|\\.)*"/g)) keys.add(JSON.parse(s));
  // Each part of an email, up to the next part, so sentences chosen by a condition are found too
  const sales = fs.readFileSync("src/routes/sales.routes.ts", "utf8");
  for (const [block] of sales.matchAll(/(?:subject|paragraphs|closing):[\s\S]*?(?=\n\s*(?:values|paragraphs|details|closing)\b|\n\s*\})/g))
    for (const [s] of block.matchAll(/"(?:[^"\\]|\\.)*"/g)) keys.add(JSON.parse(s));
  for (const file of ["src/controllers/submission.controller.ts", "src/middleware/rate-limit.ts", "src/services/sales.service.ts"])
    for (const [s] of fs.readFileSync(file, "utf8").matchAll(/"[^"\n]*(?:WhatsApp(?: us on)? \+|Please try again\.)[^"\n]*"/g))
      keys.add(JSON.parse(s));
  keys.delete("");
  return [...keys].filter((k) => !UNTRANSLATED.test(k));
}

const keys = collect();
if (process.env.KEYS) fs.writeFileSync("i18n-keys.json", JSON.stringify(keys, null, 1));

const marks = (s: string) => (s.match(/\{\w+\}|<\/?\w+>/g) ?? []).sort().join(" ");

for (const { code, name } of LANGUAGES.filter((l) => l.code !== "en"))
  test(`${name} is complete`, () => {
    const dict: Dictionary = JSON.parse(fs.readFileSync(`src/site/locales/${code}.json`, "utf8"));
    assert.deepEqual(keys.filter((k) => !dict[k]?.trim()), [], "missing sentences");
    assert.deepEqual(Object.keys(dict).filter((k) => !keys.includes(k)), [], "sentences no longer used");
    for (const k of keys) assert.equal(marks(dict[k]), marks(k), `{values} and <tags> must be kept: ${k}`);
  });
