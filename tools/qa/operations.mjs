// The browser runs the real modules on loopback fixtures with a simulated extension bridge.
import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: process.env.BROWSER });
try {
  const page = await b.newPage();
  await page.route("**/*", (r) => {
    const path = new URL(r.request().url()).pathname;
    if (/^\/[a-z]+\.js$/.test(path))
      return r.fulfill({
        path: "chrome-edge" + path,
        contentType: "text/javascript",
      });
    return r.fulfill({
      contentType: "text/html",
      body: "<title>Application</title><main></main>",
    });
  });
  await page.goto("https://erp.iitkgp.ac.in/test");
  await page.evaluate(async () => {
    window.browser = {
      runtime: {
        id: "unit",
        getManifest: () => ({ browser_specific_settings: { gecko: {} } }),
        getURL: (x) => location.origin + "/" + x,
        onMessage: { addListener: (f) => (window.receive = f) },
      },
      permissions: { contains: async () => true },
      storage: { local: {} },
      tabs: {
        onRemoved: { addListener() {} },
        onUpdated: { addListener() {} },
        get: async () => ({ url: location.href }),
      },
      scripting: {
        executeScript: async (r) =>
          r.files ? [{ frameId: 0 }] : [{ result: await r.func(...r.args) }],
      },
    };
    await import("/content.js");
    await import("/background.js");
    const db = await import("/db.js");
    window.db = db;
    window.send = async (op, params = {}) =>
      (
        await window.receive(
          { op, tabId: 4, ...params },
          { id: "unit", url: location.origin + "/popup.html" },
        )
      ).value;
    window.perform = async () => {
      const { forms } = await send("detect");
      const target = forms[0];
      await Promise.all([send("start", { target }), send("start", { target })]);
      let state;
      for (let i = 0; i < 220; i++) {
        await new Promise((r) => setTimeout(r, 70));
        state = await send("status");
        if (!state.running) break;
      }
      return state;
    };
    window.calls = [];
    window.fetch = async (url, o) => {
      const { model, messages } = JSON.parse(o.body);
      calls.push(model);
      if (model === "deny") return new Response("", { status: 401 });
      const answers = JSON.parse(messages[1].content).map(({ id }) => ({
        id,
        status: "answered",
        value: "I use Python.",
      }));
      return Response.json({
        choices: [{ message: { content: JSON.stringify({ answers }) } }],
      });
    };
    await db.put("profiles", {
      id: "v1-active",
      facts: { "Full name": "Test Name", Skills: "Python" },
      prefs: { sentiment: "positive", numeric: "high" },
    });
  });
  for (const mode of ["off", "fallback", "long"]) {
    const result = await page.evaluate(async (mode) => {
      document.querySelector("main").innerHTML =
        "<form><label>Full name<input></label>" +
        Array.from(
          { length: mode === "long" ? 50 : 1 },
          (_, i) =>
            "<label>Describe your work on task " +
            i +
            "<textarea></textarea></label>",
        ).join("") +
        "</form>";
      const c = {
        id: "active",
        provider: "Groq",
        key: "mock",
        model: mode === "long" ? "ok" : "deny",
        paid: true,
        consent: true,
      };
      await db.put("secrets", c);
      await db.put("secrets", {
        ...c,
        id: "fallback",
        fallback: mode === "fallback",
        model: "backup",
      });
      calls.length = 0;
      const state = await perform();
      return [
        state.detail,
        calls,
        document.querySelector("input").value,
        [...document.querySelectorAll("textarea")].filter(
          (e) => e.value === "I use Python.",
        ).length,
      ];
    }, mode);
    console.log(mode, result);
    assert.equal(result[2], "Test Name");
    assert.equal(result[3], mode === "off" ? 0 : mode === "long" ? 50 : 1);
    assert.deepEqual(
      result[1],
      mode === "off"
        ? ["deny"]
        : mode === "fallback"
          ? ["deny", "backup"]
          : Array(9).fill("ok"),
    );
  }
  const erp = await page.evaluate(async () => {
    await db.clear("secrets");
    document.title = "Course Feedback";
    document.querySelector("main").innerHTML =
      "<form><table><tr><th>Question</th><th>Strongly Disagree</th><th>Disagree</th><th>Neutral</th><th>Agree</th><th>Strongly Agree</th></tr>" +
      Array.from(
        { length: 500 },
        (_, i) =>
          "<tr><td>Course organization " +
          i +
          "</td>" +
          [1, 2, 3, 4, 5]
            .map(
              (x) =>
                "<td><input type=radio name=q" + i + " value=" + x + "></td>",
            )
            .join("") +
          "</tr>",
      ).join("") +
      "</table></form>";
    const t = performance.now();
    const state = await perform();
    return [
      state.detail,
      document.querySelectorAll("input[value='5']:checked").length,
      Math.round(performance.now() - t),
      performance.memory.usedJSHeapSize,
    ];
  });
  console.log("ERP rows, ms, heap bytes", erp);
  assert.equal(erp[1], 500);
} finally {
  await b.close();
}
