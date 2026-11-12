(() => {
  if (globalThis.__formPilot) return;
  const doc = Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
      n.toString(16).padStart(8, "0"),
    ).join(""),
    ids = new WeakMap(),
    registry = new Map(),
    undoLog = new Map();
  const edits = new WeakMap();
  for (const event of ["input", "change"])
    document.addEventListener(
      event,
      (e) => {
        if (e.isTrusted) {
          const t = e.composedPath()[0];
          edits.set(t, (edits.get(t) || 0) + 1);
        }
      },
      true,
    );
  let operation,
    seq = 0,
    scanNavigation = null,
    navControls = [],
    scopeRevision = 0;
  const text = (x, n = 1500) =>
    String(x ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, n);
  const id = (e) => {
    if (!ids.has(e)) ids.set(e, `f${++seq}`);
    return ids.get(e);
  };
  // ERP navigation is not a feedback answer. Match exact institutional host suffixes.
  const erpHost = /(^|\.)iitkgp\.(ac|ernet)\.in$/i.test(location.hostname);
  const cleanNode = (n) => {
    if (!n) return "";
    const c = n.cloneNode(true);
    for (const x of c.querySelectorAll(
      'input,textarea,select,button,script,style,[role="radio"],[role="checkbox"]',
    ))
      x.remove();
    return text(c.textContent, 600);
  };
  const rowQuestion = (e) => {
    const cell = e.closest("td,th"),
      row = cell?.parentElement;
    if (!row?.matches("tr")) return "";
    const cells = Array.from(row.cells);
    return cells
      .slice(0, cells.indexOf(cell))
      .filter(
        (c) =>
          !c.querySelector(
            'input,textarea,select,[role="radio"],[role="checkbox"]',
          ),
      )
      .map(cleanNode)
      .filter((t) => t && !/^\d+[.)]?$/.test(t))
      .join(" — ")
      .slice(0, 600);
  };
  const adjacent = (e) => {
    let t = "";
    for (let n = e.nextSibling; n; n = n.nextSibling) {
      if (n.nodeType === 3) {
        t += n.textContent;
        continue;
      }
      if (
        n.nodeType === 1 &&
        n.matches("span,label,b,strong,small") &&
        !n.querySelector("input,select,textarea")
      ) {
        t += n.textContent;
        continue;
      }
      break;
    }
    return text(t, 400);
  };
  // Index each rating table once per scan, preserving the closest earlier header.
  let tableHeaders = new WeakMap();
  const headerOption = (e) => {
    const cell = e.closest("td,th"),
      table = cell?.closest("table");
    if (!table || cell.colSpan !== 1) return "";
    if (!tableHeaders.has(table)) {
      const headers = new WeakMap(),
        columns = [];
      for (const row of table.rows) {
        headers.set(row, columns.slice());
        const cells = Array.from(row.cells);
        if (cells.some((c) => c.colSpan !== 1 || c.rowSpan !== 1)) continue;
        const hasInputs = row.querySelector("input,select,textarea");
        for (const c of cells) {
          if (c.tagName !== "TH" && hasInputs) continue;
          const t = cleanNode(c);
          if (t && !/^question|^feedback|^s\.?no/i.test(t))
            columns[c.cellIndex] = t;
        }
      }
      tableHeaders.set(table, headers);
    }
    return (
      tableHeaders.get(table).get(cell.parentElement)?.[cell.cellIndex] || ""
    );
  };
  const navigation = (e) => {
    if (!erpHost) return false;
    const key = [e.name, e.id].join(" ").toLowerCase();
    const handler = [
      e.getAttribute("onclick"),
      e.getAttribute("onchange"),
    ].join(" ");
    const row = e.closest("tr,fieldset");
    const rowText = cleanNode(row);
    if (
      /submit|location|navigate|redirect|load\w*(subject|faculty|course|prof)|select\w*(subject|faculty|course|prof)/i.test(
        handler,
      )
    )
      return true;
    if (
      !["radio", "checkbox", "select-one", "select-multiple"].includes(
        e.type,
      ) &&
      !["radio", "combobox", "checkbox"].includes(e.getAttribute("role"))
    )
      return false;
    if (/^[A-Z]{2}\d{4,6}$/i.test(e.value || "")) return true;
    if (
      /list of subjects|select (?:a )?(?:faculty|professor|subject|course)|please click on the subject/i.test(
        rowText,
      )
    )
      return true;
    const answer =
      /rating|score|answer|response|feedback|(?:^|[^a-z])q[_-]?\d|ans/i.test(
        key,
      );
    return (
      !answer &&
      /subject|subj|faculty|professor|teacher|instructor|employee|course|(?:^|\W)(?:sub|fac|prof|emp)(?:id|code|name|no|sel|_id|_code|_name|\W|$)/i.test(
        key,
      )
    );
  };
  const role = (e) => e.getAttribute("role") || "";
  const exposed = (e) => {
    for (let n = e; n; n = n.parentElement) {
      if (n.hasAttribute("inert") || getComputedStyle(n).opacity === "0")
        return false;
    }
    return true;
  };
  const visible = (e) =>
    exposed(e) &&
    e.isConnected &&
    e.getClientRects().length > 0 &&
    e.getBoundingClientRect().right > 0 &&
    e.getBoundingClientRect().width > 1 &&
    getComputedStyle(e).opacity !== "0" &&
    getComputedStyle(e).visibility !== "hidden" &&
    !e.closest('[hidden],[aria-hidden="true"],[inert]');
  const label = (e) => {
    const ref = (e.getAttribute("aria-labelledby") || "")
      .split(/\s+/)
      .map((x) => e.getRootNode().getElementById?.(x)?.textContent || "")
      .join(" ");
    const labels = Array.from(e.labels || [])
      .map((x) => {
        const copy = x.cloneNode(true);
        for (const control of copy.querySelectorAll(
          "input,textarea,select,button,[contenteditable]",
        ))
          control.remove();
        return copy.textContent;
      })
      .join(" ");
    const group = e.closest(
      '[role="group"],[role="radiogroup"],fieldset,[role="listitem"]',
    );
    const legend = group?.querySelector(
      'legend,[role="heading"],h1,h2,h3,h4',
    )?.textContent;
    const previous = e.previousElementSibling;
    return text(
      (group?.matches("[role=listitem]") && legend) ||
        ref.trim() ||
        e.getAttribute("aria-label") ||
        labels ||
        rowQuestion(e) ||
        legend ||
        (previous?.matches("label,span,p,div") ? previous.textContent : "") ||
        e.getAttribute("placeholder") ||
        e.autocomplete?.split(" ").pop() ||
        e.getAttribute("name") ||
        e.id ||
        "Unlabelled field",
    );
  };
  const sensitive = (e) =>
    /^(password|file|hidden)$/.test(e.type || "") ||
    /password|passcode|\botp\b|one.time|captcha|security question|security answer|verification code|security code|cc-|creditcard|debit card|card expiry|cardholder|secret|api key|passphrase|cvv|cvc|credit card|card number|aadhaar|aadhar|social security|passport number|bank account|routing number|\bpin\b(?![ -]?code)/i.test(
      [label(e), e.name, e.autocomplete].join(" "),
    );
  const consequential = (e) =>
    /consent|subscribe|newsletter|(?:i |we )certify|declar|signature|terms|privacy policy|i agree|agree to|accept|attest|confirm that|permission|opt in|marketing|authorize|authorise|financial agreement/i.test(
      label(e),
    );
  const enabled = (e) =>
    visible(e) &&
    !e.disabled &&
    !e.readOnly &&
    !e.matches(":disabled") &&
    e.getAttribute("aria-disabled") !== "true" &&
    e.getAttribute("aria-readonly") !== "true";
  const query =
    'input,textarea,select,[contenteditable="true"],[contenteditable="plaintext-only"],[role="textbox"],[role="combobox"],[role="radio"],[role="checkbox"],[role="slider"],[role="spinbutton"]';
  function roots(root = document) {
    const out = [root];
    for (const e of root.querySelectorAll("*"))
      if (e.shadowRoot) out.push(...roots(e.shadowRoot));
    return out;
  }
  const optLabel = (e) =>
    text(
      e.labels?.[0]?.textContent ||
        e.getAttribute("aria-label") ||
        e.textContent ||
        adjacent(e) ||
        headerOption(e) ||
        e.getAttribute("value") ||
        "Option",
      400,
    );
  const read = (entry) => {
    const { e, kind, members } = entry;
    if (entry.custom) {
      const selected = members.filter(
        (x) => x.getAttribute("aria-selected") === "true",
      );
      return selected.length === 1 ? id(selected[0]) : e.value || "";
    }
    if (kind === "radio")
      return members.find(
        (x) => x.checked || x.getAttribute("aria-checked") === "true",
      )
        ? id(
            members.find(
              (x) => x.checked || x.getAttribute("aria-checked") === "true",
            ),
          )
        : "";
    if (kind === "checkbox-group")
      return members
        .filter((x) => x.checked || x.getAttribute("aria-checked") === "true")
        .map(id);
    if (kind === "checkbox")
      return !!(e.checked || e.getAttribute("aria-checked") === "true");
    if (kind === "multiselect")
      return Array.from(e.selectedOptions).map((x) => id(x));
    if (kind === "select")
      return e.selectedOptions[0] ? id(e.selectedOptions[0]) : "";
    if (e.isContentEditable) return e.innerText;
    return String(e.value ?? e.getAttribute("aria-valuenow") ?? "");
  };
  const navSignature = () =>
    erpHost
      ? JSON.stringify(
          navControls.map((e) => [
            id(e),
            e.isConnected && enabled(e),
            e.type === "radio" ? e.checked : e.value,
          ]),
        )
      : null;
  const empty = (v, kind, e) =>
    Array.isArray(v)
      ? v.length === 0
      : typeof v === "boolean"
        ? !v
        : kind === "select"
          ? role(e) === "combobox"
            ? !v
            : !e.value
          : v === "";
  function scan() {
    registry.clear();
    tableHeaders = new WeakMap();
    navControls = erpHost
      ? roots()
          .flatMap((r) =>
            Array.from(r.querySelectorAll("input[type=radio],select")),
          )
          .filter((e) => navigation(e) && enabled(e))
      : [];
    const nextNavigation = navSignature();
    if (nextNavigation !== scanNavigation) scopeRevision++;
    scanNavigation = nextNavigation;
    const files = [];
    const uploads = [],
      protectedOwners = [],
      fields = [],
      skipped = [];
    const seen = new Set();
    const all = roots().flatMap((r) => Array.from(r.querySelectorAll(query)));
    const feedbackPage =
      erpHost &&
      /feedback|course evaluation|teaching evaluation/i.test(
        document.title +
          " " +
          location.pathname +
          " " +
          Array.from(
            document.querySelectorAll("h1,h2,h3,legend,caption,b,strong"),
          )
            .filter(visible)
            .map(cleanNode)
            .join(" ") +
          " " +
          Array.from(document.forms)
            .map((f) => f.id + " " + f.name + " " + f.getAttribute("action"))
            .join(" "),
      );
    const facultySelectors = all.filter(
      (e) =>
        navigation(e) &&
        enabled(e) &&
        /faculty|professor|teacher|instructor|(?:^|\W)(?:fac|prof)(?:id|code|name|no|sel|_id|_code|_name|\W|$)/i.test(
          [e.name, e.id].join(" "),
        ) &&
        ["radio", "select-one"].includes(e.type),
    );
    const facultyPending =
      facultySelectors.length > 0 &&
      !facultySelectors.some((e) =>
        e.type === "radio" ? e.checked : !!e.value,
      );
    const radioIndex = new Map();
    for (const e of all) {
      if (e.type === "radio" && e.name) {
        const owner = e.form || e.getRootNode();
        const k = id(owner) + "|" + e.name;
        if (!radioIndex.has(k)) radioIndex.set(k, []);
        radioIndex.get(k).push(e);
      }
    }
    const ownerOf = (e) =>
      e.form || e.closest("[role=form],dialog,[role=dialog]") || document;
    for (const u of document.querySelectorAll(
      "input[type=file],[role=listitem] [role=button], [role=listitem] button",
    )) {
      if (
        (u.type === "file" &&
          !u.files.length &&
          (visible(u) || visible(u.parentElement))) ||
        (visible(u) && /add file|upload file/i.test(u.innerText))
      ) {
        uploads.push(id(ownerOf(u)));
        if (
          u.type === "file" &&
          enabled(u) &&
          /résumé|resume|\bcv\b/i.test(label(u))
        )
          files.push({
            id: id(u),
            owner: id(ownerOf(u)),
            label: label(u),
            accept: u.accept,
            edit: edits.get(u) || 0,
          });
      }
    }
    const priorities = new Map();
    const accountPage =
      /^(accounts\.google\.com|login\.microsoftonline\.com)$/.test(
        location.hostname,
      );
    for (const e of all) {
      if (
        accountPage ||
        seen.has(e) ||
        !visible(e) ||
        e.closest("nav,[role=search],header form[role=search]") ||
        e.closest(
          "[role=navigation],#goog-gt-votingForm,.goog-te-gadget,[class*=newsletter i],[id*=newsletter i]",
        ) ||
        (e.type === "search" && role(e) !== "combobox") ||
        /honeypot|leave (this )?(field )?(blank|empty)|do not fill|^search\b/i.test(
          [label(e), e.name, e.id].join(" "),
        )
      )
        continue;
      const tag = e.tagName.toLowerCase(),
        r = role(e),
        type = e.type || "";
      if (
        tag === "input" &&
        ["button", "submit", "reset", "image", "hidden"].includes(type)
      )
        continue;
      if (navigation(e)) {
        skipped.push({
          label: label(e),
          reason: "ERP subject / faculty navigation; select manually",
        });
        continue;
      }
      if (!enabled(e)) {
        skipped.push({ label: label(e), reason: "Disabled or read-only" });
        continue;
      }
      if (sensitive(e)) {
        if (type !== "file") protectedOwners.push(id(ownerOf(e)));
        skipped.push({
          label: label(e),
          reason: "Protected field; complete manually",
        });
        continue;
      }
      let kind = "text",
        members = [e],
        options = [],
        custom = false;
      if (type === "radio" || r === "radio") {
        kind = "radio";
        const group = e.closest('[role="radiogroup"],fieldset');
        if (type === "radio" && e.name) {
          const owner = e.form || e.getRootNode();
          members = (radioIndex.get(id(owner) + "|" + e.name) || [e]).filter(
            (x) => enabled(x) && !sensitive(x) && !navigation(x),
          );
        } else if (group || e.closest("tr"))
          members = Array.from(
            (group || e.closest("tr")).querySelectorAll(
              '[role="radio"],input[type="radio"]',
            ),
          ).filter((x) => enabled(x) && !sensitive(x) && !navigation(x));
      } else if (type === "checkbox" || r === "checkbox") {
        const group = e.closest('[role="group"],fieldset,[role="listitem"]');
        const peers = group
          ? Array.from(
              group.querySelectorAll(
                'input[type="checkbox"],[role="checkbox"]',
              ),
            ).filter((x) => enabled(x) && !sensitive(x) && !navigation(x))
          : [];
        if (
          peers.length > 1 &&
          (group.querySelector('legend,[role="heading"]') ||
            group
              .closest("[role=listitem]")
              ?.querySelector("[role=heading]")) &&
          !peers.some(consequential)
        ) {
          kind = "checkbox-group";
          members = peers;
        } else kind = "checkbox";
      } else if (tag === "select") {
        kind = e.multiple ? "multiselect" : "select";
        options = Array.from(e.options)
          .filter(
            (x) =>
              !x.disabled && !x.closest("optgroup[disabled]") && x.value !== "",
          )
          .map((x) => ({ id: id(x), label: text(x.textContent, 400) }));
      } else if (r === "combobox" && tag !== "select") {
        const root = e.getRootNode();
        const lists = (
          e.getAttribute("aria-controls") ||
          e.getAttribute("aria-owns") ||
          ""
        )
          .split(/\s+/)
          .map((k) => root.getElementById?.(k))
          .filter((x) => x?.getAttribute("role") === "listbox");
        const list = lists.length === 1 ? lists[0] : null;
        const opts = list
          ? Array.from(list.querySelectorAll('[role="option"]')).filter(
              (x) => enabled(x) && safeClick(x),
            )
          : [];
        if (
          !list ||
          !opts.length ||
          list.getAttribute("aria-multiselectable") === "true"
        ) {
          skipped.push({
            label: label(e),
            reason:
              "Open an accessible single-choice dropdown and rescan; otherwise select manually",
          });
          continue;
        }
        kind = "select";
        custom = true;
        members = opts;
        options = opts.map((x) => ({ id: id(x), label: optLabel(x) }));
      } else if (
        r === "slider" ||
        r === "spinbutton" ||
        (r === "textbox" &&
          !e.isContentEditable &&
          !["input", "textarea"].includes(tag))
      ) {
        skipped.push({ label: label(e), reason: "Unsupported custom widget" });
        continue;
      } else if (e.isContentEditable) kind = "richtext";
      else if (tag === "textarea") kind = "textarea";
      else if (tag === "input") {
        if (
          ![
            "text",
            "search",
            "email",
            "tel",
            "url",
            "number",
            "date",
            "time",
            "datetime-local",
            "month",
            "week",
            "range",
          ].includes(type)
        ) {
          skipped.push({
            label: label(e),
            reason: "Unsupported input type: " + type,
          });
          continue;
        }
        kind = type;
      }
      members.forEach((x) => seen.add(x));
      if (!members.length) continue;
      if (["radio", "checkbox-group"].includes(kind))
        options = members.map((x) => ({ id: id(x), label: optLabel(x) }));
      const group = e.closest(
        'fieldset,[role="radiogroup"],[role="group"],[role="listitem"]',
      );
      const question = ["radio", "checkbox-group"].includes(kind)
        ? text(
            rowQuestion(e) ||
              group?.querySelector('legend,[role="heading"],h2,h3')
                ?.textContent ||
              group?.getAttribute("aria-label") ||
              group?.closest("[role=listitem]")?.querySelector("[role=heading]")
                ?.textContent ||
              rowQuestion(e) ||
              label(e),
          )
        : label(e);
      const entry = { e, kind, members, custom };
      entry.navigation = scanNavigation;
      const key = id(e);
      const current = read(entry);
      const occupied = !empty(current, kind, e);
      const review =
        /bank account|consent|agree to|terms|signature|declar|(?:i |we )certify|attest|subscribe|authorize|accept|privacy policy|captcha|password|security question/i.test(
          question,
        ) ||
        consequential(e) ||
        members.some(consequential) ||
        (question === "Unlabelled field" && !e.autocomplete);
      entry.review = review;
      const localRow = cleanNode(
        e.closest("tr") ||
          e.closest("label") ||
          e.closest("fieldset")?.querySelector("legend"),
      );
      const minWords = Number(
        (
          localRow +
          " " +
          question +
          " " +
          (e.getAttribute("aria-describedby") || "")
            .split(/\s+/)
            .map((x) => e.getRootNode().getElementById?.(x)?.textContent || "")
            .join(" ")
        ).match(/(?:minimum|min\.?)\s*[:=]?\s*(\d{1,3})\s*words?/i)?.[1] || 0,
      );
      entry.minWords = minWords;
      registry.set(key, entry);
      entry.question = question;
      entry.initial = current;
      entry.identity = [label(e), e.name, e.type, e.autocomplete].join("|");
      const owner = ownerOf(e);
      if (!priorities.has(owner)) {
        const intent = [
          owner.id,
          owner.getAttribute?.("aria-label"),
          owner.querySelector("h1,h2,legend")?.textContent,
          owner.querySelector(
            "button[type=submit],button:not([type]),input[type=submit]",
          )?.innerText,
        ].join(" ");
        priorities.set(
          owner,
          /subscribe|newsletter|sign in|log in|login|search|translate/i.test(
            intent,
          ) ||
            (owner.querySelector("input[type=password]") &&
              owner.querySelectorAll("input,textarea,select").length <= 4)
            ? -100
            : (owner.matches?.("dialog,[role=dialog]") ? 35 : 0) +
                (owner !== document && owner.contains(document.activeElement)
                  ? 25
                  : 0) +
                (/apply|application|register/i.test(intent) ? 12 : 0) +
                (owner.closest?.("main") ? 2 : 0),
        );
      }
      const limits =
        question +
        " " +
        (e.closest("[role=listitem]")?.querySelector("p,[role=note],.gubaDc")
          ?.innerText || "") +
        " " +
        (e.getAttribute("aria-describedby") || "")
          .split(/\s+/)
          .map((k) => document.getElementById(k)?.innerText || "")
          .join(" ");
      entry.maxWords = Number(
        limits.match(
          /(?:up to|max(?:imum)?|limit|within|under|in)\s*:?\s*(\d{1,4})[- ]*words?/i,
        )?.[1] || 0,
      );
      const consent =
        review &&
        kind === "checkbox" &&
        e.type === "checkbox" &&
        /privacy policy|terms of (service|use)/i.test(question) &&
        !/marketing|newsletter|payment|subscribe|financial/i.test(question) &&
        question.length < 900
          ? JSON.stringify([
              question,
              [...(e.labels || [])].flatMap((l) =>
                [...l.querySelectorAll("a")].map((a) => a.href),
              ),
            ])
          : null;
      entry.consent = consent;
      fields.push({
        consent,
        application: /career|intern|job application|apply now/i.test(
          document.title +
            " " +
            location.pathname +
            " " +
            (owner.getAttribute?.("aria-label") || ""),
        ),
        owner: id(owner),
        edit: edits.get(e) || 0,
        priority: priorities.get(owner),
        maxWords: entry.maxWords,
        section: e.closest("fieldset")?.querySelector("legend")?.textContent,
        name: e.name,
        auto: e.autocomplete?.split(" ").pop(),
        placeholder: e.placeholder,
        id: key,
        label: question,
        kind,
        options,
        occupied,
        review,
        minWords,
        erpFeedback: feedbackPage && !facultyPending,
        required: members.some(
          (x) => x.required || x.getAttribute("aria-required") === "true",
        ),
        maxLength: e.maxLength >= 0 ? e.maxLength : null,
        minLength: e.minLength >= 0 ? e.minLength : null,
        pattern: e.getAttribute("pattern") || "",
        min: e.getAttribute("min"),
        max: e.getAttribute("max"),
        step: e.getAttribute("step"),
        description: text(
          (e.getAttribute("aria-describedby") || "")
            .split(/\s+/)
            .map((x) => e.getRootNode().getElementById?.(x)?.textContent || "")
            .join(" "),
          1000,
        ),
      });
      if (fields.length >= 500) break;
    }
    return {
      files,
      uploads,
      fileUndo: [...undoLog]
        .filter(([, x]) => x.file && x.entry.e.files[0] === x.file)
        .map(([id, x]) => ({ id, owner: ids.get(ownerOf(x.entry.e)) })),
      protectedOwners,
      route: location.href,
      undoIds: [...undoLog]
        .filter(
          ([, t]) =>
            t.route === location.href &&
            t.entry.e.isConnected &&
            same(read(t.entry), t.written),
        )
        .map(([k]) => k),
      doc,
      scopeRevision,
      erpHost,
      facultyPending,
      url: location.origin + location.pathname,
      title: text(document.title, 200),
      fields,
      skipped: skipped.slice(0, 500),
      truncated: fields.length >= 500,
    };
  }
  const safeClick = (e) =>
    !e.closest(
      'a,button:not([type="button"]),[role="button"],input[type="submit"],input[type="image"]',
    ) &&
    !/\b(submit|send|pay|purchase|delete|confirm order|next|continue)\b/i.test(
      optLabel(e),
    );
  const fire = (e) => {
    e.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    e.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
  };
  function setProp(e, k, v) {
    const p =
      e instanceof HTMLInputElement
        ? HTMLInputElement.prototype
        : e instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : e instanceof HTMLSelectElement
            ? HTMLSelectElement.prototype
            : HTMLSelectElement.prototype;
    const s = Object.getOwnPropertyDescriptor(p, k)?.set;
    if (s) s.call(e, v);
    else e[k] = v;
  }
  function setCheck(e, v) {
    if (e.tagName === "INPUT") {
      if (e.checked === v) return;
      if (e.type === "checkbox" || (e.type === "radio" && v)) e.click();
      else {
        setProp(e, "checked", v);
        fire(e);
      }
    } else if (
      ["radio", "checkbox"].includes(role(e)) &&
      (e.getAttribute("aria-checked") === "true") !== v
    ) {
      if (!safeClick(e)) throw Error("Unsafe custom control");
      e.click();
    }
  }
  function write(entry, v) {
    const { e, kind, members } = entry;
    if (entry.custom) {
      const target = members.find((x) => id(x) === v);
      if (!target || !enabled(target) || !safeClick(target))
        throw Error("Dropdown option unavailable; choose manually");
      if (read(entry) !== v) target.click();
      return;
    }
    if (kind === "radio") {
      const target = members.find((x) => id(x) === v);
      if (v === "") {
        for (const x of members) {
          if (x.tagName !== "INPUT")
            throw Error("Custom radio cannot safely clear");
          setCheck(x, false);
        }
      } else {
        if (!target) throw Error("Option changed");
        setCheck(target, true);
      }
    } else if (kind === "checkbox-group") {
      if (!Array.isArray(v) || v.some((a) => !members.some((x) => id(x) === a)))
        throw Error("Option changed");
      for (const x of members) setCheck(x, v.includes(id(x)));
    } else if (kind === "checkbox") {
      if (typeof v !== "boolean") throw Error("Expected boolean");
      setCheck(e, v);
    } else if (kind === "select" || kind === "multiselect") {
      const a = kind === "select" ? [v] : v;
      if (
        !Array.isArray(a) ||
        a.some(
          (x) =>
            x !== "" &&
            !Array.from(e.options).some((o) => id(o) === x && !o.disabled),
        )
      )
        throw Error("Option changed");
      for (const o of e.options) o.selected = a.includes(id(o));
      if (v === "") e.selectedIndex = -1;
      fire(e);
    } else if (kind === "richtext") {
      e.textContent = String(v);
      fire(e);
    } else {
      setProp(e, "value", String(v));
      fire(e);
    }
  }
  const same = (a, b) =>
    JSON.stringify(Array.isArray(a) ? [...a].sort() : a) ===
    JSON.stringify(Array.isArray(b) ? [...b].sort() : b);
  async function fill(expected, items) {
    if (expected !== doc)
      return { error: "Page changed; rescan required", items: [] };
    const results = [];
    for (const x of items) {
      let entry, old;
      try {
        entry = registry.get(x.id);
        if (
          !entry ||
          !enabled(entry.e) ||
          sensitive(entry.e) ||
          navigation(entry.e) ||
          entry.members.some(
            (e) => !enabled(e) || sensitive(e) || navigation(e),
          )
        )
          throw Error("Field changed or protected");
        if (
          entry.members.some(
            (m) =>
              m.closest("a[href],button:not([type=button])") ||
              /submit\s*\(|requestSubmit|location\s*[.=]|window.open/i.test(
                [
                  m.getAttribute("onclick"),
                  m.getAttribute("onchange"),
                  m.getAttribute("oninput"),
                ].join(" "),
              ),
          )
        )
          throw Error("Navigation handler");
        if (entry.navigation !== navSignature())
          throw Error("ERP selection changed; rescan required");
        const el = entry.e;
        if (
          x.route !== location.href ||
          x.label !== entry.question ||
          entry.identity !==
            [label(el), el.name, el.type, el.autocomplete].join("|")
        )
          throw Error("Question changed");
        old = read(entry);
        if ((x.edit ?? 0) !== (edits.get(el) || 0) || !same(old, entry.initial))
          throw Error("Edited after detection");
        if (!empty(old, entry.kind, entry.e) && !x.overwrite)
          throw Error("Existing value preserved");
        if (
          entry.consent &&
          (x.approved !== entry.consent ||
            JSON.stringify([
              label(el),
              [...(el.labels || [])].flatMap((l) =>
                [...l.querySelectorAll("a")].map((a) => a.href),
              ),
            ]) !== entry.consent)
        )
          throw Error("Consent changed");
        if ((entry.review || entry.members.some(consequential)) && !x.approved)
          throw Error("Explicit review required");
        if (typeof x.value === "string") {
          if (x.value.length > 50000) throw Error("Answer too large");
          if (
            ["text", "textarea", "richtext", "search"].includes(entry.kind) &&
            entry.minWords &&
            x.value.trim().split(/\s+/).filter(Boolean).length < entry.minWords
          )
            throw Error("Minimum " + entry.minWords + " words required");
          if (
            entry.maxWords &&
            x.value.trim().split(/\s+/).length > entry.maxWords
          )
            throw Error("Word limit");
          if (entry.e.maxLength >= 0 && x.value.length > entry.e.maxLength)
            throw Error("Exceeds character limit");
          if (entry.e.minLength >= 0 && x.value.length < entry.e.minLength)
            throw Error("Below character limit");
        }
        write(entry, x.value);
        if (operation !== x.operation) {
          undoLog.clear();
          operation = x.operation;
        }
        const prior = undoLog.get(x.id);
        const original = prior && same(old, prior.written) ? prior.old : old;
        undoLog.set(x.id, {
          entry,
          old: original,
          written: x.value,
          route: x.route,
        });
        if (results.length % 40 === 39)
          await new Promise((r) => setTimeout(r, 0));
        const now = read(entry);
        if (!entry.e.isConnected || !same(now, x.value)) {
          if (
            entry.e.isConnected &&
            entry.e.tagName === "INPUT" &&
            !["radio", "checkbox"].includes(entry.kind) &&
            now === ""
          )
            write(entry, old);
          throw Error("Page replaced, rejected or normalized answer");
        }
        if (entry.e.validity && !entry.e.validity.valid) {
          const message = entry.e.validationMessage;
          try {
            write(entry, old);
            if (prior && same(old, prior.written)) undoLog.set(x.id, prior);
            else undoLog.delete(x.id);
          } catch {}
          throw Error("Browser validation: " + message);
        }
        results.push({ id: x.id, status: "filled" });
      } catch (e) {
        results.push({ id: x.id, status: "failed", reason: e.message });
      }
    }
    return { items: results };
  }
  async function undo(expected, items) {
    if (expected !== doc) return { error: "Page changed", items: [] };
    const results = [];
    for (const { id: key } of items) {
      const tx = undoLog.get(key);
      try {
        if (
          !tx ||
          tx.route !== location.href ||
          tx.entry.navigation !== navSignature() ||
          !enabled(tx.entry.e) ||
          navigation(tx.entry.e) ||
          tx.entry.members.some(
            (e) =>
              !enabled(e) ||
              navigation(e) ||
              (tx.file ? e.files[0] !== tx.file : sensitive(e)),
          ) ||
          !same(read(tx.entry), tx.written)
        )
          throw Error("No reversible change or user edited field");
        if (tx.file) {
          tx.entry.e.value = "";
          for (const name of ["input", "change"])
            tx.entry.e.dispatchEvent(new Event(name, { bubbles: true }));
        } else write(tx.entry, tx.old);
        if (!same(read(tx.entry), tx.old))
          throw Error("Undo could not restore value");
        undoLog.delete(key);
        results.push({ id: key, status: "undone" });
      } catch (e) {
        results.push({ id: key, status: "failed", reason: e.message });
      }
    }
    return { items: results };
  }

  function verify(expected, items) {
    if (expected !== doc) return { items: [] };
    return {
      items: items.map(({ id }) => {
        const tx = undoLog.get(id),
          e = tx?.entry.e;
        return {
          id,
          status:
            e?.isConnected &&
            tx.route === location.href &&
            tx.entry.navigation === navSignature() &&
            (!tx.file || e.files[0] === tx.file) &&
            same(read(tx.entry), tx.written) &&
            e.validity?.valid !== false &&
            e.getAttribute("aria-invalid") !== "true"
              ? "filled"
              : "failed",
        };
      }),
    };
  }
  function passages(expected, owner) {
    if (doc !== expected) return [];
    const result = [text(document.title, 140)];
    const summary = document.querySelector("meta[name=description]")?.content;
    if (
      summary &&
      /responsibilities|internship|job description|hiring|scholarship|hackathon/i.test(
        summary,
      )
    )
      result.push(text(summary, 300));
    for (const el of document.querySelectorAll(
      "h1,h2,h3,main p,main li,article p,article li,[role=heading],[role=main] p,.description,[itemprop=description],body>p",
    )) {
      if (result.length >= 90) break;
      if (
        !visible(el) ||
        el.closest(
          "nav,footer,header,aside,[hidden],[aria-hidden=true],[contenteditable], [role=navigation], [role=listitem], [class*=cookie i],[class*=comment i],[class*=profile i],[class*=newsletter i],[class*=advert i]",
        ) ||
        el.querySelector("input,textarea,select,button,[contenteditable]")
      )
        continue;
      const form = el.closest("form,[role=form]");
      if (form && id(form) !== owner) continue;
      const s = text(el.innerText, 500);
      if (s) result.push(s);
    }
    return result;
  }
  async function attach(expected, route, spec, saved, op) {
    if (expected !== doc || location.href !== route) return { attached: false };
    const input = [...document.querySelectorAll("input[type=file]")].find(
      (e) => id(e) === spec.id,
    );
    if (
      !input ||
      !enabled(input) ||
      input.files.length ||
      label(input) !== spec.label ||
      input.accept !== spec.accept ||
      (edits.get(input) || 0) !== spec.edit ||
      id(
        input.form ||
          input.closest("[role=form],dialog,[role=dialog]") ||
          document,
      ) !== spec.owner
    )
      return { attached: false };
    const hint = [
      spec.label,
      ...(input.getAttribute("aria-describedby") || "")
        .split(/\s+/)
        .map(
          (id) => input.getRootNode().getElementById?.(id)?.textContent || "",
        ),
    ].join(" ");
    const size = hint.match(
      /(?:up to|max(?:imum)?|under|limit)\s*[:(]?\s*(\d+(?:\.\d+)?)\s*(MB|KB|bytes)/i,
    );
    const byteLimit = Number(
      input.getAttribute("data-max-size") ||
        input.getAttribute("data-max-bytes"),
    );
    const limit = size
      ? Number(size[1]) *
        { mb: 1000000, kb: 1000, bytes: 1 }[size[2].toLowerCase()]
      : Infinity;
    const accepts = input.accept
      .toLowerCase()
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (
      !saved.size ||
      (byteLimit > 0 && saved.size > byteLimit) ||
      saved.size > limit ||
      saved.size > 8000000 ||
      (accepts.length &&
        !accepts.some((a) =>
          a.startsWith(".")
            ? saved.name.toLowerCase().endsWith(a)
            : a === saved.mime,
        ))
    )
      return { attached: false };
    const file = new File(
      [Uint8Array.from(atob(saved.data), (c) => c.charCodeAt(0))],
      saved.name,
      { type: saved.mime },
    );
    if (file.size !== saved.size) return { attached: false };
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    for (const name of ["input", "change"])
      input.dispatchEvent(new Event(name, { bubbles: true, composed: true }));
    await new Promise((r) => setTimeout(r, 160));
    const actual = input.files[0];
    if (
      !input.isConnected ||
      !actual ||
      actual.name !== file.name ||
      actual.size !== file.size ||
      !input.validity.valid
    )
      return { attached: false };
    if (operation !== op) {
      undoLog.clear();
      operation = op;
    }
    const entry = {
      e: input,
      kind: "file",
      members: [input],
      navigation: scanNavigation,
    };
    undoLog.set(spec.id, {
      entry,
      old: "",
      written: read(entry),
      route,
      file: actual,
    });
    return { attached: true };
  }
  globalThis.__formPilot = { scan, fill, undo, verify, passages, attach };
})();
