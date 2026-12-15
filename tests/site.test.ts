import assert from "node:assert/strict";
import { test } from "node:test";
import { QUESTIONS, suggestLevel } from "../src/site/placement";
import { applicationSchema, describeErrors, leadSchema, partnershipSchema } from "../src/services/validation";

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
