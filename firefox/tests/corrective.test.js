import test from "node:test";
import assert from "node:assert/strict";
import { resolve, migrateProfile } from "../src/profile.js";
import { encode, decodeBackup, mergeProfile } from "../src/backup.js";
globalThis.chrome = {
  runtime: { getManifest: () => ({}) },
  permissions: { contains: async () => true },
};
const { questions } = await import("../src/ai.js");
const p = migrateProfile({
  facts: {
    GitHub: "github.com/example",
    Skills: "Retrieval",
    Degree: "BTech",
    University: "Example University",
    Phone: "12345",
  },
  records: [{ type: "Education", facts: { College: "Example" } }],
});
test("Nexory and alternative labels resolve in written order", () => {
  for (const [label, value] of [
    ["Portfolio / GitHub", "https://github.com/example"],
    ["Portfolio (GitHub)", "https://github.com/example"],
    ["College / University", "Example University"],
    ["Degree / Qualification", "BTech"],
    ["Phone / WhatsApp", "12345"],
  ]) {
    assert.equal(resolve(p, { label, kind: "text" }), value);
  }
  assert.equal(
    resolve(
      { ...p, facts: { Portfolio: "invalid URL", GitHub: p.facts.GitHub } },
      { label: "Portfolio / GitHub", kind: "text" },
    ),
    "https://github.com/example",
  );
  assert.equal(
    resolve(
      { ...p, facts: { GitHub: "https://unrelated.example/" } },
      { label: "Portfolio / GitHub", kind: "text" },
    ),
    undefined,
  );
});
test("optional application writing uses label, placeholder and page purpose", () => {
  const f = {
    id: "a",
    label: "Anything you want us to know",
    placeholder: "A short note about you and the work you want to do",
    kind: "textarea",
    application: true,
  };
  assert.equal(questions(p, [f, { ...f, id: "b" }])[0].fields.length, 2);
  assert.equal(
    questions(p, [{ ...f, label: "Notes", placeholder: "" }]).length,
    1,
  );
  assert.equal(
    questions(p, [{ ...f, placeholder: "Enter your password" }]).length,
    0,
  );
});
test("portable backup preserves documents, profiles, preferences and safe provider configuration", async () => {
  const docs = [
    ["a.pdf", "application/pdf"],
    [
      "b.docx",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ],
  ].map(([name, mime], i) => ({
    id: "d" + i,
    name,
    mime,
    size: 4,
    data: "AAECAw==",
    text: "Synthetic context",
  }));
  const row = {
    ...p,
    docs,
    extra: [{ name: "Sample", value: "X", aliases: "Y,Z" }],
    prefs: {
      theme: "dark",
      personalize: true,
      defaultResume: "d1",
      attachResume: true,
    },
  };
  const provider = {
    id: "active",
    provider: "OpenRouter",
    model: "openrouter/free",
    key: "private-example",
    consent: true,
  };
  const raw = await encode([row, { ...row, id: "variant" }], [provider]);
  assert(!raw.includes(provider.key));
  const restored = await decodeBackup(raw);
  assert.deepEqual(restored.profiles, [row, { ...row, id: "variant" }]);
  assert.deepEqual(mergeProfile(row, restored.profiles[0]), row);
  assert.equal(restored.providers[0].model, provider.model);
  await assert.rejects(
    decodeBackup(raw.replace("Synthetic context", "corrupt")),
  );
  await assert.rejects(decodeBackup('{"__proto__":{}}'));
  assert.deepEqual(migrateProfile(p), p);
  const legacy = await decodeBackup(JSON.stringify({ ...row, schema: 1 }));
  assert.deepEqual(legacy.profiles[0], row);
});
