import { sections, profile, canonical, migrateProfile } from "./profile.js";
import { connect, generate, questions, providerFailure } from "./ai.js";
import { api } from "./platform.js";
import { encode, decodeBackup, maxBackup, mergeProfile } from "./backup.js";
import * as db from "./db.js";
const $ = (s) => document.querySelector(s),
  root = $("section");
let p = await profile(),
  current = "My Profile",
  dirty = false;
const tabs = [
  ...Object.keys(sections),
  "Documents",
  "Custom Information",
  "AI Connection",
  "Autofill Preferences",
  "Privacy & Data",
  "Appearance",
];
const hints = [
  "Save only what you want to use. Every field is optional.",
  "Add your education and work history.",
  "Keep your projects and accomplishments in one place.",
  "Keep résumé text and optional original files on this device.",
  "Add your own answers. Separate aliases and multiple choices with commas.",
  "Local autofill works without a connection.",
  "Choose how FormPilot handles answers and feedback.",
  "Your data stays in this browser unless you enable AI or export it.",
  "Choose how the popup and settings look.",
];
function el(parent, tag, text, cls) {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  if (cls) n.className = cls;
  parent.append(n);
  return n;
}
function say(s) {
  $("output").textContent = s;
}
function changed() {
  dirty = true;
  say("Unsaved changes");
}
function button(parent, title, fn, cls) {
  const b = el(parent, "button", title, cls);
  b.onclick = async () => {
    b.disabled = true;
    try {
      await fn();
    } catch (e) {
      say("Could not complete that action.");
    } finally {
      b.disabled = false;
    }
  };
  return b;
}
function block(title) {
  const b = el(root, "article");
  el(b, "h2", title);
  return el(b, "div", null, "grid");
}
function field(g, obj, k, name = k, type = "text", track = true) {
  const label = el(
    g,
    "label",
    name,
    type === "textarea" || type === "checkbox" ? "wide" : "",
  );
  const input = el(
    label,
    Array.isArray(type) ? "select" : type === "textarea" ? "textarea" : "input",
  );
  input.setAttribute("aria-label", name);
  if (Array.isArray(type))
    for (const v of type) input.add(new Option(v || "Off", v));
  else if (type !== "textarea") input.type = type;
  if (type === "checkbox") {
    label.prepend(input);
    input.checked = !!obj[k];
  } else input.value = obj[k] ?? (Array.isArray(type) ? type[0] : "");
  input.oninput = () => {
    obj[k] = type === "checkbox" ? input.checked : input.value;
    if (track) changed();
    theme();
  };
  return input;
}
function theme() {
  document.documentElement.dataset.theme = p.prefs.theme || "system";
}
function remove(g, list, x) {
  button(
    g,
    "Remove",
    () => {
      list.splice(list.indexOf(x), 1);
      changed();
      render();
    },
    "danger",
  );
}
function fields(title, list, obj, n = "") {
  const g = block(title + n);
  for (const k of list.split("|"))
    field(
      g,
      obj,
      k,
      k,
      /date/i.test(k)
        ? "date"
        : /Biography|summary|experience|Description|Responsibilities|Coursework/i.test(
              k,
            )
          ? "textarea"
          : "text",
    );
  return g;
}
async function save() {
  try {
    await db.put("profiles", p);
    dirty = false;
    say("Saved on this device");
  } catch {
    say("Save failed. Check browser storage.");
  }
}
$("#save").onclick = save;
window.onbeforeunload = (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = true;
  }
};
for (const title of tabs)
  button($("nav"), title, () => {
    current = title;
    render();
  });
async function render() {
  theme();
  window.scrollTo(0, 0);
  root.replaceChildren();
  for (const b of $("nav").children)
    b.setAttribute("aria-current", b.textContent === current);
  $("h1").textContent = current;
  $("#hint").textContent = hints[tabs.indexOf(current)];
  if (sections[current]) {
    for (const [title, list] of Object.entries(sections[current])) {
      fields(title, list, p.facts);
      if (["Project", "Education", "Career"].includes(title)) {
        p.records
          .filter((x) => x.type === title)
          .forEach((x, i) =>
            remove(fields(title, list, x.facts, " " + (i + 2)), p.records, x),
          );
        button(root, "＋ Add " + title.toLowerCase(), () => {
          p.records.push({ id: crypto.randomUUID(), type: title, facts: {} });
          changed();
          render();
        });
      }
    }
  } else if (current === "Custom Information") {
    const search = el(root, "input");
    search.type = "search";
    search.placeholder = "Search answers";
    search.setAttribute("aria-label", search.placeholder);
    search.oninput = () => {
      for (const a of root.querySelectorAll("article"))
        a.hidden = ![...a.querySelectorAll("input,textarea")].some((x) =>
          x.value.toLowerCase().includes(search.value.toLowerCase()),
        );
    };
    button(root, "＋ Add answer", () => {
      p.extra.unshift({ name: "", aliases: "", value: "" });
      changed();
      render();
    });
    for (const x of p.extra) {
      const g = block("Saved answer");
      field(g, x, "name", "Question");
      field(g, x, "aliases", "Aliases");
      field(g, x, "value", "Answer", "textarea");
      remove(g, p.extra, x);
    }
  } else if (current === "Documents") {
    const g = block("Résumé or CV");
    field(
      g,
      p.prefs,
      "keepOriginal",
      "Keep original PDF and DOCX files for attachment and backup",
      "checkbox",
    );
    field(
      g,
      p.prefs,
      "attachResume",
      "Attach saved resume when supported",
      "checkbox",
    );
    const originals = p.docs.filter((d) => d.data);
    if (originals.length) {
      const picker = field(g, p.prefs, "defaultResume", "Default résumé", [
        "",
        ...originals.map((d) => d.id),
      ]);
      for (const [i, d] of originals.entries())
        picker.options[i + 1].text = d.name;
    }
    upload(g, ".txt,.md,.json,.docx,.pdf", async (file) => {
      const { extract } = await import("./documents.js");
      const text = await extract(file);
      if (!text.trim()) throw Error();
      const doc = { id: crypto.randomUUID(), name: file.name, text };
      if (p.prefs.keepOriginal && /\.(docx|pdf)$/i.test(file.name)) {
        doc.mime = /\.pdf$/i.test(file.name)
          ? "application/pdf"
          : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        doc.size = file.size;
        doc.data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(",")[1]);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        if (!p.docs.some((d) => d.id === p.prefs.defaultResume && d.data))
          p.prefs.defaultResume = doc.id;
      }
      p.docs.push(doc);
      changed();
      render();
    });
    field(g, p, "context", "Additional context", "textarea");
    field(
      g,
      p.prefs,
      "documents",
      "Allow relevant document excerpts in AI requests",
      "checkbox",
    );
    for (const d of p.docs) {
      const b = block(d.name);
      field(
        b,
        d,
        "exclude",
        "Exclude this document from writing assistance",
        "checkbox",
      );
      field(b, d, "text", "Extracted text", "textarea");
      button(b, "Suggest profile details", () => {
        const allowed = new Set(
          Object.values(sections).flatMap((s) =>
            Object.values(s).flatMap((x) => x.split("|")),
          ),
        );
        const pairs = d.text
          .split(/\n/)
          .map((l) => l.match(/^([^:]{2,50}):\s*(.+)$/))
          .filter(Boolean)
          .map(([, k, v]) => [canonical(k), v]);
        pairs.push(
          ["Personal email", d.text.match(/[\w.+-]+@[\w.-]+\.\w+/)?.[0]],
          ["Phone", d.text.match(/(?:\+?\d[ -]?){10,13}/)?.[0]],
        );
        let n = 0;
        for (const [k, v] of pairs)
          if (allowed.has(k) && v && !p.facts[k]) {
            p.facts[k] = v.trim();
            n++;
          }
        changed();
        say(n + " suggestions · Review before saving");
      });
      remove(b, p.docs, d);
    }
  } else if (current === "AI Connection") {
    const g = block("Writing assistance"),
      c = { provider: "OpenRouter", model: "", key: "", base: "" };
    const active = await db.get("secrets", "active");
    const presets = (await db.all("secrets")).filter((x) =>
      x.id.startsWith("preset-"),
    );
    if (!g.isConnected) return;
    if (active) {
      el(
        g,
        "p",
        (active.verifiedAt
          ? "Generation verified " +
            new Date(active.verifiedAt).toLocaleDateString() +
            " · "
          : "Configured · ") +
          active.provider +
          " · " +
          active.model,
      );
      button(g, "Test writing with synthetic details", async () => {
        const sample = {
          facts: {
            Skills: "retrieval",
            Description: "I built a document search project.",
          },
          prefs: {},
          docs: [],
          records: [],
        };
        const groups = questions(sample, [
          {
            id: "sample",
            label: "Anything you want us to know",
            kind: "textarea",
          },
        ]);
        try {
          const result = await generate(active, sample, groups);
          say(
            result.length
              ? "Writing test passed · " + active.provider
              : "Provider returned no usable answer",
          );
        } catch (e) {
          say(providerFailure(e));
        }
      });
      button(g, "Disconnect", async () => {
        await db.remove("secrets", "active");
        await db.remove("secrets", "fallback");
        render();
      });
    }
    const fallback = await db.get("secrets", "fallback");
    if (fallback) {
      el(
        g,
        "p",
        "Fallback · " + fallback.provider + " · " + fallback.model,
        "wide",
      );
      button(g, "Remove fallback", async () => {
        await db.remove("secrets", "fallback");
        render();
      });
    }
    const provider = field(
      g,
      c,
      "provider",
      "Provider",
      ["OpenRouter", "Groq", "Gemini", "Ollama", "Grok", "OpenAI"],
      false,
    );
    const key = field(g, c, "key", "API key", "password", false);
    key.autocomplete = "off";
    el(
      g,
      "p",
      "OpenRouter uses free models by default. Groq and Gemini may have free quotas. Grok (xAI) and OpenAI may charge. Ollama uses localhost. Testing makes a short request.",
      "wide",
    );
    const adv = el(g, "details", null, "wide");
    el(adv, "summary", "Advanced");
    if (active || presets.some((x) => x.fallback))
      field(
        adv,
        c,
        "fallback",
        "Save as fallback instead. Replacing the primary clears the fallback. If the primary fails, share the same request, including enabled page context, with this provider.",
        "checkbox",
        false,
      );
    const custom = field(
      adv,
      c,
      "custom",
      "Use a custom OpenAI-compatible server",
      "checkbox",
      false,
    );
    field(adv, c, "base", "Custom server URL", "url", false);
    field(adv, c, "model", "Model ID (optional)", "text", false);
    field(
      g,
      c,
      "paid",
      "Allow potentially billed requests on my provider plan",
      "checkbox",
      false,
    );
    const consent = field(
      g,
      c,
      "consent",
      "Send unanswered writing questions and relevant saved details to this provider when I click Fill Form. Personalize answers also shares relevant text from this page, such as job requirements. Provider terms apply. Free services may use inputs for training.",
      "checkbox",
      false,
    );
    const reset = () => {
      key.value = c.key = "";
      key.disabled = !custom.checked && provider.value === "Ollama";
      c.model = "";
      adv.querySelector('[aria-label="Model ID (optional)"]').value = "";
      c.paid = false;
      g.querySelector('[aria-label^="Allow potentially"]').checked = false;
      c.consent = false;
      consent.checked = false;
    };
    provider.onchange = custom.onchange = reset;
    for (const preset of presets)
      button(
        g,
        "Use restored " +
          preset.provider +
          (preset.fallback ? " fallback" : " configuration"),
        () => {
          provider.value =
            preset.provider === "Custom" ? "OpenRouter" : preset.provider;
          custom.checked = preset.provider === "Custom";
          reset();
          Object.assign(c, {
            ...preset,
            custom: custom.checked,
            consent: false,
            key: "",
          });
          for (const [label, value] of [
            ["Custom server URL", c.base],
            ["Model ID (optional)", c.model],
          ])
            adv.querySelector('[aria-label="' + label + '"]').value = value;
          g.querySelector('[aria-label^="Allow potentially"]').checked = c.paid;
          const fallbackBox = adv.querySelector(
            '[aria-label^="Save as fallback"]',
          );
          if (fallbackBox) fallbackBox.checked = !!preset.fallback;
          say("Review sharing and enter your key to test this configuration.");
        },
      );
    button(
      g,
      "Test & save",
      async () => {
        say("Testing…");
        try {
          await connect({
            ...c,
            provider: custom.checked ? "Custom" : c.provider,
            base: custom.checked ? c.base : "",
          });
          say("Connected");
          render();
        } catch (e) {
          say(
            /^(Check your|Enter an|Connection permission|Provider HTTP|Invalid connection reply)/.test(
              e.message,
            )
              ? e.message
              : "Connection failed. Check key, model and access.",
          );
        }
      },
      "primary",
    );
  } else if (current === "Autofill Preferences") {
    let g = block("Answers");
    field(
      g,
      p.prefs,
      "overwrite",
      "Replace existing answers with matching saved details",
      "checkbox",
    );
    field(
      g,
      p.prefs,
      "personalize",
      "Personalize answers by default · Share relevant page text with connected AI when filling",
      "checkbox",
    );
    field(g, p.prefs, "language", "Answer language", [
      "Match question",
      "English",
      "Hindi",
      "Spanish",
      "French",
      "German",
      "Portuguese",
    ]);
    field(g, p.prefs, "tone", "Writing style", [
      "Concise",
      "Professional",
      "Conversational",
      "Balanced",
      "Detailed",
      "Natural",
    ]);
    g = block("IIT Kharagpur ERP feedback");
    el(
      g,
      "p",
      "Choose only a rating that represents your own opinion across applicable rows. Leave off for individual answers.",
      "wide",
    );
    field(g, p.prefs, "sentiment", "Rating", [
      "",
      "positive",
      "neutral",
      "critical",
    ]);
    field(g, p.prefs, "numeric", "Better end of 1–5 scale", [
      "off",
      "high",
      "low",
    ]);
    field(
      g,
      p.prefs,
      "reverse",
      "Reverse ratings for recognized negative wording",
      "checkbox",
    );
    for (const [k, t] of [
      ["course", "Course feedback"],
      ["faculty", "Faculty feedback"],
      ["comment", "Other feedback"],
    ])
      field(g, p.prefs, k, t, "textarea");
  } else if (current === "Privacy & Data") {
    const g = block("Backup & Restore");
    el(
      g,
      "p",
      "Full backups include saved profiles, original documents, preferences and provider settings. API keys stay on this device. Keep backups private.",
      "wide",
    );
    const download = async (full, editable = false) => {
      const all = await db.all("profiles");
      const rows = full
        ? [...all.filter((row) => row.id !== p.id), p]
        : [
            {
              ...p,
              prefs: {},
              style: "",
              docs: p.docs.map(({ data, size, mime, ...doc }) => doc),
            },
          ];
      const secrets = full ? await db.all("secrets") : [];
      const configs = ["active", "fallback"]
        .map(
          (id) =>
            secrets.find((s) => s.id === id) ||
            secrets
              .filter((s) => s.id === "preset-" + id)
              .map((s) => ({ ...s, id }))[0],
        )
        .filter(Boolean);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([await encode(rows, configs, editable)], {
          type: editable ? "application/json" : "application/octet-stream",
        }),
      );
      a.download =
        "FormPilot-" +
        (full ? "Backup-" : "Profile-") +
        new Date().toISOString().slice(0, 10) +
        (editable ? ".json" : ".formpilot");
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    button(g, "Export All Data", () => download(true));
    button(g, "Export All as JSON", () => download(true, true));
    button(g, "Export Profile Only", () => download(false));
    const options = { mode: "Merge" };
    field(g, options, "mode", "Import mode", ["Merge", "Replace"], false);
    el(
      g,
      "p",
      "Merge keeps existing records and applies imported values to matching records. Replace restores the backup in full.",
      "wide",
    );
    const restore = async (file, mode) => {
      const data = await decodeBackup(await file.text());
      if (
        mode === "Replace" &&
        !confirm("Replace all saved profiles and settings with this backup?")
      )
        return;
      await db.restoreBackup(
        data,
        mode,
        mergeProfile,
        dirty && mode !== "Replace" ? p : undefined,
      );
      p = await profile();
      dirty = false;
      await render();
      const projects = data.profiles.reduce(
        (n, x) =>
          n +
          Number(Boolean(x.facts["Project name"])) +
          (x.records || []).filter((r) => r.type === "Project").length,
        0,
      );
      const docs = data.profiles.reduce((n, x) => n + (x.docs || []).length, 0);
      say(
        mode === "Settings only"
          ? "Settings restored"
          : data.profiles.length +
              " profiles · " +
              projects +
              " projects · " +
              docs +
              " documents · settings restored",
      );
    };
    upload(
      g,
      ".formpilot,.json",
      (file) => restore(file, options.mode),
      "Import Backup",
      maxBackup,
    );
    upload(
      g,
      ".formpilot,.json",
      (file) => restore(file, "Settings only"),
      "Restore Settings",
      maxBackup,
    );
    for (const old of await db.all("profiles"))
      if (old.id !== "v1-active")
        button(g, "Restore " + old.name, () => {
          if (confirm("Load this older profile for editing?")) {
            p = migrateProfile(old);
            changed();
          }
        });
    button(
      root,
      "Delete all local data",
      async () => {
        if (
          confirm(
            "Delete all profiles, documents, history and API keys permanently?",
          )
        ) {
          for (const s of ["profiles", "history", "checkpoints", "secrets"])
            await db.clear(s);
          await api.storage.local.clear();
          dirty = false;
          location.reload();
        }
      },
      "danger",
    );
  } else
    field(block("Color scheme"), p.prefs, "theme", "Theme", [
      "system",
      "light",
      "dark",
    ]);
}
function upload(g, accept, fn, title = "Import file", limit = 8000000) {
  const l = el(g, "label", title, "wide"),
    i = el(l, "input");
  i.type = "file";
  i.accept = accept;
  i.onchange = async () => {
    try {
      const f = i.files[0];
      if (f.size > limit) throw Error();
      await fn(f);
    } catch {
      say(
        "Check the file format, integrity and size limit (" +
          Math.floor(limit / 1000000) +
          " MB).",
      );
    } finally {
      i.value = "";
    }
  };
}
render();
