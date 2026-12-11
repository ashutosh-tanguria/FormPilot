// Focused offline checks against the sanitized Nexory form.
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const browser = await chromium.launch({ executablePath: process.env.BROWSER });
try {
  const page = await browser.newPage();
  const fixture = await readFile("tools/qa/fixtures/nexory.html", "utf8");
  await page.route("https://example.test/**", (r) =>
    r.fulfill({ contentType: "text/html", body: fixture }),
  );
  await page.goto("https://example.test/careers/intern");
  await page.addScriptTag({ path: "chrome-edge/content.js" });
  const observed = await page.evaluate(async () => {
    const fp = globalThis.__formPilot;
    const scan = fp.scan(),
      spec = scan.files[0],
      consent = scan.fields.find((f) => f.consent);
    const saved = {
      name: "sample.pdf",
      size: 4,
      data: "AQIDBA==",
      mime: "application/pdf",
    };
    const attempt = async (extra) =>
      (
        await fp.attach(
          scan.doc,
          scan.route,
          spec,
          { ...saved, ...extra },
          "job",
        )
      ).attached;
    const item = {
      id: consent.id,
      label: consent.label,
      route: scan.route,
      edit: consent.edit,
      value: true,
      operation: "job",
    };
    const refused = (await fp.fill(scan.doc, [item])).items[0].status;
    const large = await attempt({ size: 2000001 }),
      type = await attempt({ name: "wrong.png", mime: "image/png" });
    const attached = await attempt({});
    const approved = (
      await fp.fill(scan.doc, [{ ...item, approved: consent.consent }])
    ).items[0].status;
    const undone = (
      await fp.undo(scan.doc, [{ id: spec.id }, { id: consent.id }])
    ).items.map((r) => r.status);
    return {
      refused,
      large,
      type,
      attached,
      approved,
      undone,
      consent: document.querySelector("[name=consent]").checked,
      fileCount: document.querySelector("[type=file]").files.length,
    };
  });
  assert.deepEqual(observed, {
    refused: "failed",
    large: false,
    type: false,
    attached: true,
    approved: "filled",
    undone: ["undone", "undone"],
    consent: false,
    fileCount: 0,
  });
  console.log(browser.version(), observed);
} finally {
  await browser.close();
}
