// Portable uncompressed UTF-8 envelope. Original document bytes use base64.
import { migrateProfile } from "./profile.js";
import { endpoint } from "./engine.js";
export const maxBackup = 96 * 1024 * 1024;
const check = (ok) => {
  if (!ok) throw Error("Invalid backup");
};
const object = (o) => o && typeof o === "object" && !Array.isArray(o);
const strings = (o) =>
  object(o) && Object.values(o).every((x) => typeof x === "string");
const list = (a) => Array.isArray(a) && a.length <= 5000;
function validateProfile(p) {
  check(
    (p?.schema == null || [1, 2].includes(p.schema)) &&
      object(p) &&
      typeof p.id === "string" &&
      p.id &&
      p.id.length < 256 &&
      strings(p.facts),
  );
  for (const k of ["style", "context"])
    check(p[k] == null || typeof p[k] === "string");
  check(
    p.prefs == null ||
      (object(p.prefs) &&
        Object.values(p.prefs).every((v) =>
          ["string", "boolean", "number"].includes(typeof v),
        )),
  );
  for (const key of [
    "attachResume",
    "keepOriginal",
    "documents",
    "overwrite",
    "personalize",
    "reverse",
  ])
    check(p.prefs?.[key] == null || typeof p.prefs[key] === "boolean");
  check(
    list(p.extra || []) &&
      (p.extra || []).every(
        (x) =>
          strings(x) &&
          ["aliases", "value", "name"].every((k) => typeof x[k] === "string"),
      ),
  );
  check(
    list(p.records || []) &&
      (p.records || []).every(
        (x) => typeof x.type === "string" && strings(x.facts),
      ),
  );
  check(list(p.docs || []));
  for (const d of p.docs || []) {
    check(
      object(d) && typeof d.name === "string" && typeof d.text === "string",
    );
    if ("data" in d) {
      check(
        typeof d.id === "string" &&
          d.id &&
          typeof d.data === "string" &&
          Number.isInteger(d.size) &&
          d.size > 0 &&
          d.size <= 8000000 &&
          d.data.length === 4 * Math.ceil(d.size / 3) &&
          atob(d.data).length === d.size &&
          ((/\.pdf$/i.test(d.name) && d.mime === "application/pdf") ||
            (/\.docx$/i.test(d.name) &&
              d.mime ===
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document")),
      );
    }
  }
  return p;
}
export function configuration(c) {
  const {
    id,
    provider,
    base = "",
    model = "",
    paid = false,
    fallback = false,
  } = c;
  check(
    ["active", "fallback"].includes(id) &&
      typeof model === "string" &&
      typeof base === "string" &&
      typeof paid === "boolean" &&
      typeof fallback === "boolean",
  );
  endpoint({ provider, base });
  return { id, provider, base, model, paid, fallback };
}
async function digest(payload) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  check(bytes.length < maxBackup);
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
}
export async function encode(profiles, configs, editable = false) {
  const payload = {
    profiles: profiles.map(validateProfile),
    providers: configs.map(configuration),
  };
  const data = editable
    ? JSON.stringify({format: "FormPilot JSON", version: 2, payload}, null, 2)
    : JSON.stringify({
    format: "FormPilot",
    version: 2,
    payload,
    checksum: await digest(payload),
  });
  check(new Blob([data]).size <= maxBackup);
  return data;
}
export async function decodeBackup(raw) {
  check(raw.length <= maxBackup);
  const x = JSON.parse(raw, (key, value) => {
    check(!["__proto__", "constructor", "prototype"].includes(key));
    return value;
  });
  if (x.schema === 1 && !x.format)
    return {
      profiles: [migrateProfile(validateProfile({ ...x, id: "v1-active" }))],
      providers: [],
    };
  check(
    x.version === 2 &&
      object(x.payload) &&
      (x.format === "FormPilot JSON" ||
        (x.format === "FormPilot" && x.checksum === (await digest(x.payload)))),
  );
  const { profiles, providers } = x.payload;
  check(
    list(profiles) &&
      profiles.length &&
      new Set(profiles.map((p) => p.id)).size === profiles.length &&
      Array.isArray(providers) &&
      providers.length <= 2,
  );
  return {
    profiles: profiles.map(validateProfile),
    providers: providers.map(configuration),
  };
}
function mergeList(old = [], incoming = [], identity) {
  const map = new Map(old.map((x) => [identity(x), x]));
  for (const x of incoming) {
    const k = identity(x),
      prior = map.get(k);
    map.set(
      k,
      prior
        ? {
            ...prior,
            ...x,
            ...(x.facts && { facts: { ...prior.facts, ...x.facts } }),
          }
        : x,
    );
  }
  return [...map.values()];
}
export function mergeProfile(old, p) {
  if (!old) return p;
  return {
    ...old,
    ...p,
    facts: { ...old.facts, ...p.facts },
    prefs: { ...old.prefs, ...p.prefs },
    docs: mergeList(old.docs, p.docs, (d) => d.id || d.name + "|" + d.text),
    records: mergeList(
      old.records,
      p.records,
      (r) => r.id || JSON.stringify([r.type, Object.entries(r.facts).sort()]),
    ),
    extra: mergeList(old.extra, p.extra, (x) => x.name.trim().toLowerCase()),
  };
}
