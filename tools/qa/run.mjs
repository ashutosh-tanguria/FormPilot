import { chromium } from "playwright";
import path from "node:path";
const ext = path.resolve(process.env.EXT || "chrome-edge");
const ctx = await chromium.launchPersistentContext("", {
  executablePath: process.env.BROWSER || chromium.executablePath(),
  headless: false,
  args: [
    "--ozone-platform=x11",
    "--remote-debugging-port=" + (process.env.QA_PORT || 9543),
    "--disable-extensions-except=" + ext,
    "--load-extension=" + ext,
  ],
});

const sw =
  ctx.serviceWorkers()[0] ||
  (await ctx.waitForEvent("serviceworker", { timeout: 5500 }));
import fs from "node:fs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
const url = sw.url().replace("background.js", ""),
  site = ctx.pages()[0],
  settings = await ctx.newPage();
const sleep = (n) => new Promise((r) => setTimeout(r, n)),
  out = process.env.QA_OUT || "docs/evidence/",
  results = [];
const key = (...args) => execFileSync("xdotool", args);
settings.on("pageerror", (e) => console.log(e.message));
await settings.goto(url + "settings.html");
await settings.setViewportSize({ width: 1280, height: 800 });
settings.setDefaultTimeout(3000);
const click = (t) =>
  settings
    .getByRole("button", { name: t, exact: true })
    .click({ timeout: 2500 });
const field = async (k, v) =>
  settings.getByLabel(k, { exact: true }).fill(v, { timeout: 2500 });
for (const [k, v] of Object.entries({
  "Full name": "Asha Rao",
  "First name": "Asha",
  "Last name": "Rao",
  "Personal email": "asha@example.org",
  Phone: "9876543210",
  City: "Pune",
  State: "Maharashtra",
  Country: "India",
  "Date of birth": "2000-02-03",
  GitHub: "https://github.com/example",
  Languages: "Hindi, English",
  Interests: "Design",
}))
  await field(k, v);
await click("Save changes");
await settings.evaluate(() => scrollTo(0, 0));
await settings.screenshot({ path: out + "settings.png" });
await click("Education & Career");
await field("College", "Example College");
await field("Skills", "Java, Python");
await field("Graduation year", "2026");
await field("Current company", "Example Inc");
await click("Autofill Preferences");
await settings.getByLabel("Rating", { exact: true }).selectOption("positive");
await settings.getByLabel("Better end", { exact: false }).selectOption("high");
await field(
  "Other feedback",
  "Clear examples and discussions helped me understand the course material throughout.",
);
await click("Save changes");
await sleep(100);
await settings.reload();
assert.equal(
  await settings.getByLabel("Full name", { exact: true }).inputValue(),
  "Asha Rao",
);
await settings.setViewportSize({ width: 390, height: 750 });
for (const t of await settings.locator("nav button").allTextContents()) {
  await click(t);
  assert(
    await settings.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    t,
  );
}
await settings.setViewportSize({ width: 1280, height: 800 });
await settings.getByLabel("Theme").selectOption("dark");
await click("My Profile");
await settings.screenshot({ path: out + "dark.png" });
await click("Appearance");
await settings.getByLabel("Theme").selectOption("light");
await click("Save changes");
await sleep(100);
await site.bringToFront();
let html = "",
  ws,
  seq = 0;
await site.route("https://**.test/**", (r) =>
  r.fulfill({ contentType: "text/html", body: html }),
);
await site.route("https://erp.iitkgp.ac.in/fixture", (r) =>
  r.fulfill({ contentType: "text/html", body: html }),
);
async function cmd(method, params = {}) {
  const id = ++seq;
  return new Promise((res, rej) => {
    ws.onmessage = (e) => {
      const r = JSON.parse(e.data);
      if (r.id === id) r.error ? rej(r.error) : res(r.result);
    };
    ws.send(JSON.stringify({ id, method, params }));
  });
}
const ev = async (expression) =>
  (await cmd("Runtime.evaluate", { expression, returnByValue: true })).result
    .value;
async function shot(name) {
  const { data } = await cmd("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(out + name + ".png", Buffer.from(data, "base64"));
}
async function open() {
  await sleep(150);
  key("mousemove", "450", "400", "click", "1", "key", "alt+shift+f");
  for (let i = 0; i < 50; i++) {
    await sleep(35);
    const target = (
      await (
        await fetch(
          "http://127.0.0.1:" + (process.env.QA_PORT || 9543) + "/json",
        )
      ).json()
    ).find((t) => t.url === url + "popup.html");
    if (!target) continue;
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r) => (ws.onopen = r));
    for (let j = 0; j < 100; j++) {
      const status = await ev('document.querySelector("h1")?.innerText');
      if (status && !status.includes("Looking"))
        return await ev(
          "[document.body.innerText,Math.round(performance.now())]",
        );
      await sleep(25);
    }
  }
  throw Error("No popup");
}
async function run(name, body, verify, erp = false) {
  html = "<!doctype html><meta charset=utf-8>" + body;
  await site.goto(
    erp ? "https://erp.iitkgp.ac.in/fixture" : "https://forms.test/" + name,
  );
  const [before, ready] = await open();
  console.log(name, before.split("\n").filter(Boolean).slice(2, 4), ready);
  if (name === "10") {
    await sleep(250);
    await shot("popup");
  }
  assert(before.includes("Form detected"));
  const start = Date.now();
  await ev('document.querySelector("#fill").click()');
  if (name === "50") {
    await sleep(220);
    await shot("progress");
  }
  let status;
  for (let i = 0; i < 180; i++) {
    await sleep(40);
    status = await ev("document.body.innerText");
    if (!status.includes("Filling form") && !status.includes("Writing answers"))
      break;
  }
  const ms = Date.now() - start;
  console.log(status.split("\n").filter(Boolean).slice(2, 4), ms);
  if (name === "10") {
    await sleep(270);
    await shot("completed");
  }
  if (name === "internship") await shot("partial");
  await verify(status);
  results.push({
    name,
    ready,
    ms,
    status: status.split("\n").filter(Boolean).slice(2, 4),
  });
  ws.close();
  key("key", "Escape");
  await sleep(150);
}
for (const n of [1, 10, 50, 100, 500])
  await run(
    String(n),
    "<form>" + "<label>Candidate Name<input></label>".repeat(n) + "</form>",
    async (s) => {
      assert.equal(
        await site
          .locator("input")
          .evaluateAll((xs) => xs.filter((x) => x.value === "Asha Rao").length),
        n,
      );
      assert(s.includes(n + " fields completed"));
      if (n === 10) {
        await site.evaluate(
          () => (document.querySelector("input").value = "Edited"),
        );
        await ev('document.querySelector("#undo").click()');
        await sleep(200);
        assert.deepEqual(
          await site
            .locator("input")
            .evaluateAll((xs) => xs.map((x) => x.value)),
          ["Edited", ...Array(9).fill("")],
        );
      }
    },
  );
await run(
  "internship",
  '<form><label>Full name<input id=other></label></form><form onsubmit="window.bad=true;return false"><label>College<input></label><label>Personal email<input type=email></label><label>Phone<input value=KEEP></label><label>OTP<input></label><label>Full name<input name=honeypot></label><label hidden>Phone<input></label><label>Graduation year<input type=number></label><label>City<input maxlength=2></label><label>Unknown<input></label><label>Password<input type=password></label><button>Send</button></form>',
  async () => {
    assert.deepEqual(
      await site.locator("input").evaluateAll((xs) => xs.map((x) => x.value)),
      [
        "",
        "Example College",
        "asha@example.org",
        "KEEP",
        "",
        "",
        "",
        "2026",
        "",
        "",
        "",
      ],
    );
    assert(!(await site.evaluate(() => window.bad)));
  },
);
await run(
  "survey",
  '<fieldset><legend>Skills</legend><label><input type=checkbox>Java</label><label><input type=checkbox>Python</label></fieldset><fieldset><legend>Country</legend><label><input name=c type=radio>India</label><label><input name=c type=radio>UK</label></fieldset><label>State<select><option value="">Pick</option><option>Maharashtra</option></select></label><label>Date of birth<input type=date></label><div contenteditable=true aria-label=City></div>',
  async () => {
    assert.equal(await site.locator(":checked").count(), 4);
    assert.equal(await site.locator("[type=date]").inputValue(), "2000-02-03");
    assert.equal(await site.locator("div").innerText(), "Pune");
  },
);
await run(
  "conditional",
  '<label>नाम<input oninput="setTimeout(()=>document.body.insertAdjacentHTML(\'beforeend\',\'<label>शहर<input></label>\'),150)"></label><div></div><script>document.querySelector("div").attachShadow({mode:"open"}).innerHTML="<label>Phone<input></label>"</script>',
  async () => {
    assert.equal(await site.getByLabel("शहर").inputValue(), "Pune");
    assert.equal(await site.getByLabel("Phone").inputValue(), "9876543210");
  },
);
await run(
  "frame",
  '<iframe srcdoc="<label>First name<input></label>"></iframe>',
  async () =>
    assert.equal(
      await site.frameLocator("iframe").locator("input").inputValue(),
      "Asha",
    ),
);
await run(
  "erp",
  fs.readFileSync("tools/qa/erp.html", "utf8"),
  async () => {
    assert.equal(await site.locator("[name=q1]:checked").inputValue(), "5");
    assert.equal(await site.locator("[name=q2]:checked").inputValue(), "5");
    assert.equal(await site.locator("#rate").inputValue(), "5");
    assert.equal(await site.evaluate(() => window.navs + window.submits), 0);
    assert((await site.locator("textarea").inputValue()).startsWith("Clear"));
  },
  true,
);
await run(
  "frameworks",
  "<div id=react></div><div id=vue></div><div id=sv></div><ng-app></ng-app><script>" +
    fs
      .readFileSync(".qa/apps.js", "utf8")
      .replaceAll("</script", "<\\/script") +
    "</script>",
  async () => {
    assert.deepEqual(
      await site.locator("output").allTextContents(),
      Array(4).fill("Asha Rao"),
    );
  },
);
await run(
  "scholarship",
  "<form><label>Student name<input></label><label>Institution<input></label><label>Year of passing<input></label><label>Work email<input></label><label>I agree to terms<input type=checkbox></label></form>",
  async () =>
    assert.deepEqual(
      await site
        .locator("input")
        .evaluateAll((xs) =>
          xs.map((x) => (x.type === "checkbox" ? x.checked : x.value)),
        ),
      ["Asha Rao", "Example College", "2026", "", false],
    ),
);
await run(
  "hackathon",
  "<div role=listitem><h3 role=heading>GitHub URL</h3><input type=url></div><label>Skills<select multiple><option>Python</option><option>Rust</option><option>Java</option></select></label>",
  async () => {
    assert.equal(
      await site.locator("input").inputValue(),
      "https://github.com/example",
    );
    assert.equal(await site.locator("option:checked").count(), 2);
  },
);
await run(
  "onboarding",
  "<input autocomplete=given-name><input autocomplete=family-name><label>Employer<input></label><label>Phone<input type=tel></label>",
  async () =>
    assert.deepEqual(
      await site.locator("input").evaluateAll((xs) => xs.map((x) => x.value)),
      ["Asha", "Rao", "Example Inc", "9876543210"],
    ),
);
await run(
  "contact",
  "<label>Email<input oninput=\"if(!window.once){window.once=true;setTimeout(()=>this.value='',40)}\"></label>",
  async () =>
    assert.equal(await site.locator("input").inputValue(), "asha@example.org"),
);
await run(
  "registration",
  '<div role="radiogroup" aria-label="Country"><div role="radio" aria-checked="false" onclick="this.setAttribute(\'aria-checked\',\'true\')">India</div><div role="radio" aria-checked="false">UK</div></div>',
  async () =>
    assert.equal(
      await site.locator("[aria-checked=true]").innerText(),
      "India",
    ),
);
fs.writeFileSync(out + "browser.json", JSON.stringify(results, null, 2));
await ctx.close();
