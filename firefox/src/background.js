import { api, isFirefox } from "./platform.js";
import { profile, resolve } from "./profile.js";
import { validate } from "./engine.js";
import { get } from "./db.js";
import {
  questions,
  generate,
  batches,
  selectContext,
  providerFailure,
  introduction,
} from "./ai.js";

api.storage.local
  .setAccessLevel?.({ accessLevel: "TRUSTED_CONTEXTS" })
  .catch(() => {});
const jobs = new Map();
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const invalidate = (id) => {
  jobs.get(id)?.controller.abort();
  jobs.delete(id);
};
api.tabs.onRemoved.addListener(invalidate);
api.tabs.onUpdated.addListener((id, change) => {
  if (change.status === "loading" || change.url) invalidate(id);
});
async function execute(tabId, frameId, op, ...args) {
  const [result] = await api.scripting.executeScript({
    target: { tabId, frameIds: [frameId] },
    func: (op, args) => globalThis.__formPilot[op](...args),
    args: [op, args],
  });
  if (!result?.result || result.result.error) throw Error("Page changed");
  return result.result;
}
async function detect(tabId) {
  const tab = await api.tabs.get(tabId);
  if (!/^https?:/.test(tab.url || "")) throw Error();
  let frames;
  try {
    frames = await api.scripting.executeScript({
      target: { tabId, allFrames: true },
      files: ["content.js"],
    });
  } catch {
    frames = await api.scripting.executeScript({
      target: { tabId },
      files: ["content.js"],
    });
  }
  const scans = await Promise.all(
    frames.map(async ({ frameId }) => {
      try {
        return { ...(await execute(tabId, frameId, "scan")), frameId };
      } catch {
        return null;
      }
    }),
  );
  const top = scans.find((x) => x?.frameId === 0);
  const forms = [];
  for (const frame of scans) {
    if (!frame || frame.facultyPending) continue;
    for (const owner of new Set([
      ...frame.fields.map((f) => f.owner),
      ...frame.uploads,
    ])) {
      const all = frame.fields.filter((f) => f.owner === owner);
      const fields = all.filter((f) => !f.review || f.consent);
      const priority = all[0]?.priority ?? 0;
      const uploads = frame.uploads.filter((x) => x === owner).length;
      if (priority < 0 || (!fields.length && !uploads)) continue;
      forms.push({
        frameId: frame.frameId,
        doc: frame.doc,
        route: frame.route,
        scopeRevision: frame.scopeRevision,
        owner,
        topDoc: top?.doc,
        topRoute: top?.route,
        score: priority + Math.min(fields.length, 20),
        fields,
        files: (frame.files || []).filter((f) => f.owner === owner),
        uploads,
        protected:
          all.length -
          fields.length +
          frame.protectedOwners.filter((x) => x === owner).length,
        undoIds: frame.undoIds.filter(
          (k) =>
            fields.some((f) => f.id === k) ||
            frame.fileUndo?.some((f) => f.owner === owner && f.id === k),
        ),
      });
    }
  }
  return forms.sort((a, b) => b.score - a.score);
}
function sameTarget(a, b) {
  return (
    a &&
    b &&
    [
      "frameId",
      "doc",
      "route",
      "owner",
      "scopeRevision",
      "topDoc",
      "topRoute",
    ].every((k) => a[k] === b[k])
  );
}
async function run(tabId, job) {
  const { target, controller, state } = job;
  const signal = AbortSignal.any([
    controller.signal,
    AbortSignal.timeout(150000),
  ]);
  const [p, primary, backup] = await Promise.all([
    profile(),
    get("secrets", "active"),
    get("secrets", "fallback"),
  ]);
  const rejected = new Set(),
    done = new Set(),
    tries = new Map(),
    asked = new Set(),
    initial = new Map(target.fields.map((f) => [f.id, f.edit]));
  let site,
    reason,
    aiMisses = new Set();
  let page,
    failed = false,
    calls = 0,
    limited = false;
  const send = async (op, items) => {
    signal.throwIfAborted();
    return (await execute(tabId, target.frameId, op, target.doc, items)).items;
  };
  const refresh = async () => {
    signal.throwIfAborted();
    const frame = await execute(tabId, target.frameId, "scan");
    if (
      frame.route !== target.route ||
      frame.doc !== target.doc ||
      frame.scopeRevision !== target.scopeRevision
    )
      throw Error();
    page = frame.fields.filter((f) => f.owner === target.owner && !f.review);
    for (const f of frame.fields.filter(
      (f) => f.owner === target.owner && f.consent && !f.occupied,
    )) {
      if (target.approvals?.[f.id] === f.consent) page.push(f);
    }
    for (const f of page) {
      if (!initial.has(f.id)) initial.set(f.id, f.edit);
    }
    if (done.size)
      for (const x of await send(
        "verify",
        [...done].map((id) => ({ id })),
      ))
        if (x.status !== "filled") done.delete(x.id);
    return page.filter(
      (f) =>
        initial.get(f.id) === f.edit &&
        !done.has(f.id) &&
        (!f.occupied || p.prefs.overwrite),
    );
  };
  const apply = async (items) => {
    if (!items.length) return;
    for (let i = 0; i < items.length; i += 100) {
      const results = await send(
        "fill",
        items.slice(i, i + 100).map((x) => ({
          ...x,
          operation: job.id,
          route: target.route,
          edit: initial.get(x.id),
        })),
      );
      for (const x of results)
        if (x.status === "filled") {
          done.add(x.id);
          rejected.delete(x.id);
        } else rejected.add(x.id);
      state.undoIds = [...done];
    }
  };
  for (let round = 0; round < 10; round++) {
    let fields = await refresh();
    const items = [];
    for (const f of fields) {
      if ((tries.get(f.id) || 0) >= 2) continue;
      const value = f.consent ? true : resolve(p, f);
      if (value === undefined) continue;
      tries.set(f.id, (tries.get(f.id) || 0) + 1);
      items.push({
        id: f.id,
        value,
        approved: f.consent || false,
        label: f.label,
        overwrite: !!p.prefs.overwrite,
      });
    }
    if (items.length || round === 0) {
      await apply(items);
      await pause(round ? 240 : 285);
      continue;
    }
    if (!primary) break;
    fields = fields.filter((f) => !tries.has(f.id) && !asked.has(f.id));
    if (!fields.length) break;
    if (state.personalize && site === undefined) {
      let lines = await execute(
        tabId,
        target.frameId,
        "passages",
        target.doc,
        target.owner,
      );
      if (target.frameId && target.topDoc)
        lines.push(
          ...(await execute(tabId, 0, "passages", target.topDoc, null)),
        );
      site = selectContext(lines, fields, p) || null;
    }
    const groups = questions(p, fields, site);
    if (!groups.length) break;
    for (const batch of batches(groups, primary.provider)) {
      for (const g of batch) for (const f of g.fields) asked.add(f.id);
      if (calls >= 16) {
        limited = true;
        break;
      }
      let answers;
      for (const provider of [primary, ...(backup?.fallback ? [backup] : [])]) {
        for (let attempt = 0; attempt < 2 && calls < 16; attempt++) {
          signal.throwIfAborted();
          const saved = await get("secrets", provider.id);
          if (
            !saved ||
            !saved.consent ||
            ["key", "provider", "base", "model", "paid", "fallback"].some(
              (k) => saved[k] !== provider[k],
            )
          )
            throw Error();
          await refresh();
          state.title = "Writing answers…";
          state.detail = provider.provider + " · Request " + ++calls;
          try {
            answers = await generate(
              provider,
              p,
              batch,
              site,
              signal,
              target.route,
            );
            for (const g of batch)
              for (const f of g.fields)
                if (!answers.some((a) => a.id === f.id)) aiMisses.add(f.id);
            break;
          } catch (e) {
            reason = providerFailure(e);
            if (attempt || !/HTTP (429|5\d\d)/.test(e.message)) break;
            await pause(650);
          }
        }
        if (answers) break;
      }
      if (!answers) {
        failed = true;
        break;
      }
      await apply(answers);
    }
    await pause(260);
    if (failed || limited) break;
  }
  await pause(190);
  const remaining = await refresh();
  const summary = p.facts["Professional summary"] || p.facts.Biography;
  let usedSummary = false;
  if (summary) {
    const fallback = remaining.filter(
      (f) => introduction(f) && !validate(f, summary) && !f.occupied,
    );
    await apply(
      fallback.map((f) => ({ id: f.id, label: f.label, value: summary })),
    );
    usedSummary = fallback.some((f) => done.has(f.id));
  }
  let attached = false;
  const selected = p.docs.find((d) => d.id === p.prefs.defaultResume && d.data);
  const spec = target.files?.find((f) => f.id === target.attachId);
  signal.throwIfAborted();
  if (selected && spec && p.prefs.attachResume) {
    const result = await execute(
      tabId,
      target.frameId,
      "attach",
      target.doc,
      target.route,
      spec,
      {
        name: selected.name,
        mime: selected.mime,
        data: selected.data,
        size: selected.size,
      },
      job.id,
    );
    attached = result.attached;
  }
  const last = await execute(tabId, target.frameId, "scan");
  const final = last.fields.filter((f) => f.owner === target.owner);
  const verified = await send(
    "verify",
    [...done, ...(attached ? [spec.id] : [])].map((id) => ({ id })),
  );
  const written = new Set(
    verified.filter((x) => x.status === "filled").map((x) => x.id),
  );
  attached = attached && written.has(spec.id);
  const count = final.filter((f) => written.has(f.id) && !f.consent).length;
  const pending = final.filter(
    (f) => !f.occupied && !f.review && !written.has(f.id),
  );
  const consent = final.filter((f) => f.consent && !f.occupied).length;
  const manual = last.uploads.filter((owner) => owner === target.owner).length;
  const existing = final.filter((f) => f.occupied && !written.has(f.id)).length;
  const control =
    final.filter((f) => f.review && !f.consent && !f.occupied).length +
    last.protectedOwners.filter((o) => o === target.owner).length;
  state.undoIds = [...written];
  state.title =
    pending.length || manual || consent || control
      ? "Almost done"
      : "Form filled";
  state.detail = [
    count + " fields completed",
    existing && existing + " already populated",
    attached && "Résumé attached",
    manual && manual + " file to attach",
    consent && consent + " consent choice remaining",
  ]
    .filter(Boolean)
    .join(" · ");
  const invalid = pending.filter((f) => aiMisses.has(f.id)).length;
  const rejectedCount = pending.filter((f) => rejected.has(f.id)).length;
  const missing = pending.filter(
    (f) => !asked.has(f.id) && !rejected.has(f.id),
  ).length;
  state.note = [
    usedSummary && "Used saved introduction",
    failed && reason,
    invalid && invalid + " AI answers unavailable or invalid",
    limited && "AI request limit reached",
    rejectedCount && rejectedCount + " controls rejected the answer",
    missing && missing + " need saved information or writing assistance",
    control && control + " require manual review",
  ]
    .filter(Boolean)
    .join(" · ");
}
async function dispatch({ tabId, op, target, personalize }) {
  const job = jobs.get(tabId);
  if (op === "status") return job?.state || null;
  if (op === "cancel") {
    job?.controller.abort();
    return job?.state;
  }
  if (op === "detect") {
    const forms = await detect(tabId);
    const selected = job
      ? forms.findIndex((f) => sameTarget(f, job.target))
      : -1;
    return { forms, selected, state: selected >= 0 ? job.state : null };
  }
  if (job?.state.running) return job.state;
  if (op === "undo") {
    const result = await execute(
      tabId,
      target.frameId,
      "undo",
      target.doc,
      target.undoIds.map((id) => ({ id })),
    );
    jobs.delete(tabId);
    return result.items.filter((x) => x.status === "undone").length;
  }
  if (
    op !== "start" ||
    !Array.isArray(target?.fields) ||
    target.fields.length > 500 ||
    !Number.isInteger(target.frameId)
  )
    throw Error();
  const next = {
    id: crypto.randomUUID(),
    controller: new AbortController(),
    target,
    state: {
      running: true,
      title: "Filling form…",
      detail: "Applying saved details",
      personalize: personalize === true,
      undoIds: [],
    },
  };
  jobs.set(tabId, next);
  run(tabId, next)
    .catch(() =>
      Object.assign(next.state, {
        title: next.controller.signal.aborted
          ? "Cancelled"
          : "Fill interrupted",
        detail: "Review this page before retrying.",
      }),
    )
    .finally(() => {
      next.state.running = false;
      // Keep only the routing identity and summary after completion.
      next.target = { ...target, fields: [], undoIds: [] };
      setTimeout(() => {
        if (jobs.get(tabId) === next) jobs.delete(tabId);
      }, 120000);
    });
  return next.state;
}
api.runtime.onMessage.addListener((msg, sender, respond) => {
  if (
    sender.id !== api.runtime.id ||
    sender.url?.split(/[?#]/)[0] !== api.runtime.getURL("popup.html") ||
    !Number.isInteger(msg?.tabId)
  )
    return;
  const task = dispatch(msg).then(
    (value) => ({ ok: true, value }),
    () => ({ ok: false }),
  );
  if (isFirefox) return task;
  task.then(respond);
  return true;
});
