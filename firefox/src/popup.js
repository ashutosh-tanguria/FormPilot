import { api } from "./platform.js";
import { profile } from "./profile.js";
import { get } from "./db.js";
const $ = (id) => document.getElementById(id);
const show = (title, detail, note = "") => {
  $("status").textContent = title;
  $("detail").textContent = detail;
  $("note").textContent = note;
  $("note").hidden = !note;
};
let tabId, target, p, c;
$("settings").onclick = () => api.runtime.openOptionsPage();
async function send(op) {
  const r = await api.runtime.sendMessage({
    op,
    tabId,
    ...(["start", "undo"].includes(op)
      ? { target, personalize: $("personalize").checked }
      : {}),
  });
  if (!r?.ok) throw Error();
  return r.value;
}
function busy(on) {
  $("fill").disabled = on;
  $("cancel").hidden = !on;
  $("personalize").disabled = on || !c;
  $("choice").disabled = on;
  for (const box of $("approvals").querySelectorAll("input")) box.disabled = on;
  document.body.classList.toggle("busy", on);
}
function fail() {
  busy(false);
  $("fill").disabled = true;
  show(
    "Page unavailable",
    "Open a regular website or reopen FormPilot after the page changes.",
  );
}
function render(state) {
  if (!state) return fail();
  busy(state.running);
  $("personalize").checked = state.personalize;
  show(state.title, state.detail, state.note);
  target.undoIds = state.undoIds;
  if (!state.running) {
    target.approvals = {};
    delete target.attachId;
    for (const box of $("approvals").querySelectorAll("input"))
      box.checked = false;
  }
  $("undo").hidden = state.running || !target.undoIds.length;
  if (state.running)
    setTimeout(() => send("status").then(render).catch(fail), 120);
}
function select(form) {
  target = form;
  target.approvals = {};
  delete target.attachId;
  $("approvals").replaceChildren();
  const option = (message, update) => {
    const label = document.createElement("label"),
      box = document.createElement("input");
    box.type = "checkbox";
    box.onchange = () => update(box.checked);
    label.append(box, document.createTextNode(" " + message));
    $("approvals").append(label);
  };
  for (const f of form.fields.filter((f) => f.consent && !f.occupied))
    option(f.label, (checked) => {
      if (checked) target.approvals[f.id] = f.consent;
      else delete target.approvals[f.id];
    });
  const resume = p.docs.find((d) => d.id === p.prefs.defaultResume && d.data);
  if (p.prefs.attachResume && resume && form.files.length === 1) {
    option(
      "Attach " + resume.name + " to this site (may upload immediately)",
      (checked) => (target.attachId = checked ? form.files[0].id : null),
    );
  }
  $("site").textContent = new URL(form.route).hostname;
  const n = form.fields.filter((f) => !f.occupied || p.prefs.overwrite).length;
  $("undo").hidden = !form.undoIds.length;
  show(
    n ? "Form detected" : form.uploads ? "File attachment" : "Already filled",
    n
      ? n + " field" + (n === 1 ? "" : "s") + " available"
      : form.uploads
        ? resume && p.prefs.attachResume && form.files.length === 1
          ? "Select the résumé below to attach it."
          : "Choose your file on the website."
        : "Existing answers are protected.",
    form.uploads && !resume ? "Choose a file on the website" : "",
  );
  if (
    n &&
    !Object.values(p.facts).some(Boolean) &&
    !p.extra.length &&
    !["sentiment", "comment", "course", "faculty"].some((k) => p.prefs[k]) &&
    !c
  )
    show(
      "Add your details",
      n + " available · Save a profile in Settings to begin.",
    );
  $("fill").disabled = !n && !form.files.length;
}
async function start() {
  const [tab] = await api.tabs.query({ active: true, currentWindow: true });
  tabId = tab.id;
  const [{ forms, state, selected }, saved, connection] = await Promise.all([
    send("detect"),
    profile(),
    get("secrets", "active"),
  ]);
  p = saved;
  c = connection;
  document.documentElement.dataset.theme = p.prefs.theme || "system";
  $("mode").textContent = c
    ? "AI configured · " + c.provider
    : "Local autofill";
  $("personalize").disabled = !c;
  $("personalize").checked = !!c && p.prefs.personalize === true;
  $("hint").textContent = c
    ? "Share relevant page text with AI"
    : "Connect AI in Settings to use page context";
  if (!forms.length)
    return show(
      "No form found",
      "Open a form or select a subject first. Some embedded forms are inaccessible.",
    );
  const choice = $("choice");
  if (forms.length > 1 && forms[0].score === forms[1].score) {
    choice.hidden = false;
    forms.forEach((f, i) =>
      choice.add(
        new Option(
          "Form " +
            (i + 1) +
            " · " +
            (f.fields[0]?.label || "Upload").slice(0, 32),
          i,
        ),
      ),
    );
    choice.onchange = () => select(forms[+choice.value]);
  }
  choice.value = String(Math.max(0, selected));
  select(forms[Math.max(0, selected)]);
  if (state) render({ ...state, undoIds: target.undoIds });
}
$("fill").onclick = () => {
  busy(true);
  $("undo").hidden = true;
  show("Filling form…", "Applying saved details");
  send("start").then(render).catch(fail);
};
$("cancel").onclick = () => send("cancel").catch(fail);
$("undo").onclick = async () => {
  $("undo").disabled = true;
  try {
    const n = await send("undo");
    show("Undo complete", n + " restored · Your edits are kept");
    $("undo").hidden = true;
    $("fill").disabled = false;
  } catch {
    fail();
  } finally {
    $("undo").disabled = false;
  }
};
start().catch(fail);
