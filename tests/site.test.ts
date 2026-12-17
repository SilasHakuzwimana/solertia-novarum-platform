import assert from "node:assert/strict";
import { test } from "node:test";
import { QUESTIONS, suggestLevel } from "../src/site/placement";
import { applicationSchema, describeErrors, leadSchema, partnershipSchema } from "../src/services/validation";
import { productSchema, publicStories, storiesSchema } from "../src/services/content-schemas";
import { FREE, defaultEntry, fileSize, findListing, listings, summarize, toPublic } from "../src/site/catalog";
import { PRODUCTS } from "../src/site/content";

const right = QUESTIONS.map((q) => q.answer);
const wrongFrom = (n: number) => right.map((a, i) => (i < n ? a : 99));

test("level check suggests a level from what the learner knows", () => {
  assert.equal(suggestLevel(wrongFrom(0)), "Foundation");
  assert.equal(suggestLevel(wrongFrom(3)), "Intermediate");
  assert.equal(suggestLevel(wrongFrom(6)), "Advanced");
  assert.equal(suggestLevel(right), "Advanced");
});

test("every question has a valid answer", () => {
  for (const q of QUESTIONS) assert.ok(q.options[q.answer], q.prompt);
});

test("forms accept good input and explain bad input", () => {
  const good = partnershipSchema.parse({
    companyName: "Groupe Scolaire",
    contactName: "Aline",
    email: " Aline@Example.com ",
    projectScope: "We need an attendance system.",
  });
  assert.equal(good.email, "aline@example.com");

  const bad = applicationSchema.safeParse({ fullName: "Buy http://spam.example", email: "x" });
  assert.ok(!bad.success);
  const { fields } = describeErrors(bad.error);
  assert.match(fields.fullName, /links/i);
  assert.match(fields.email, /valid email/);
  assert.match(fields.trackId, /program/);

  assert.ok(!leadSchema.safeParse({ kind: "product", fullName: "Jean", email: "j@e.com" }).success);
});

const appDetails = {
  name: "Swift Files",
  tagline: "Move files between phone and computer.",
  summary: "Send photos and documents across your own Wi-Fi, without cables or internet.",
  audience: "For anyone with a phone and a computer",
  features: [{ title: "No internet", text: "Works on your own network." }],
  image: { src: "/api/site/images/4", width: 1280, height: 600, alt: "The transfer screen" },
};
const installer = {
  id: "win64abcd",
  platform: "windows",
  label: "64-bit installer",
  url: "https://github.com/example/swift/releases/download/v1.2.0/swift-setup.exe",
  version: "1.2.0",
  size: 48_200_000,
  sha256: "A".repeat(64),
  released: "2026-12-01",
  requirements: "Windows 10 or later",
};

test("the site lists products in the stored order, and keeps those written in the code", () => {
  const custom = summarize({
    slug: "swift-files",
    status: "available",
    link: "https://swift.example",
    category: "utilities",
    details: appDetails,
    downloads: [installer as any],
    notes: "",
    pricing: FREE,
  });
  assert.deepEqual(custom.platforms, ["windows", "web"]);
  assert.equal("features" in (custom.details ?? {}), false, "lists stay small");
  const hidden = { slug: "educatum", status: "hidden" as const, link: "", category: "education" as const, platforms: [], pricing: FREE };
  const gone = { slug: "gone", status: "development" as const, link: "", category: "utilities" as const, platforms: [], pricing: FREE };
  assert.deepEqual(listings([custom, hidden, gone]).map((l) => l.slug), ["swift-files", "umuhanda-prep"]);
  assert.equal(findListing([custom, hidden], "educatum"), null);
  assert.equal(findListing(null, "educatum")?.status, "development");
  assert.equal(toPublic({ ...defaultEntry(PRODUCTS[0]), downloads: [installer as any] }).downloads[0].hasOwnProperty("url"), false);
  assert.equal(fileSize(48_200_000, "en"), "48.2 MB");
});

test("a product saved in the dashboard is checked", () => {
  const product = { slug: "swift-files", status: "available", category: "utilities", details: appDetails, downloads: [installer] };
  const ok = productSchema.parse(product);
  assert.equal(ok.downloads[0].sha256, "a".repeat(64), "checksums are kept in lowercase");
  assert.equal(ok.notes, "");
  assert.ok(productSchema.safeParse({ slug: "educatum", status: "available", category: "education" }).success);

  const refused = (change: object) => !productSchema.safeParse({ ...product, ...change }).success;
  assert.ok(refused({ slug: "x-y", details: undefined }), "a new product needs text");
  assert.ok(refused({ slug: "Swift Files" }));
  assert.ok(refused({ category: "games" }));
  assert.ok(refused({ link: "http://swift.example" }));
  assert.ok(refused({ link: "javascript:alert(1)" }));
  assert.ok(refused({ details: { ...appDetails, image: { ...appDetails.image, src: "https://evil.example/x.png" } } }));
  assert.ok(refused({ details: { ...appDetails, image: { ...appDetails.image, alt: "" } } }));
  assert.ok(refused({ downloads: [{ ...installer, url: "http://example.com/setup.exe" }] }), "files come over https");
  assert.ok(refused({ downloads: [{ ...installer, platform: "web" }] }));
  assert.ok(refused({ downloads: [{ ...installer, sha256: "abc" }] }));
  assert.ok(refused({ downloads: [installer, installer] }), "file ids are unique");
});

test("client stories need words and a name, and a case study needs a result", () => {
  const story = { id: "abcd1234", quote: "They finished on time and trained our staff.", name: "Aline", published: true };
  const [saved] = storiesSchema.parse([story]);
  assert.equal(saved.service, "");
  assert.ok(!storiesSchema.safeParse([{ ...story, title: "Exams without paper" }]).success);
  assert.ok(storiesSchema.safeParse([{ ...story, title: "Exams without paper", outcome: "Half the marking time." }]).success);
  assert.ok(!storiesSchema.safeParse([{ ...story, service: "made-up" }]).success);
  assert.ok(!storiesSchema.safeParse([story, story]).success, "ids are unique");
  const shown = publicStories(storiesSchema.parse([story, { ...story, id: "draft1", published: false }]));
  assert.deepEqual(shown.map((s) => s.id), ["abcd1234"]);
  assert.equal("published" in shown[0], false);
});
