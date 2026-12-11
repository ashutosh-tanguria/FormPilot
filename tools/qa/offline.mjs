import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: process.env.BROWSER });
try {
  for (const [name, url] of Object.entries({
    google:
      "https://docs.google.com/forms/d/e/1FAIpQLSfBeozaGcMlNlh2Zx0_We6weVrp9ivui_enI1vUOo4aOUq5lQ/viewform",
    indux: "https://induxtechnology.com/careers/6a748fb53ffe8708659eb2fe",
  })) {
    const c = await b.newContext({ serviceWorkers: "block" });
    const p = await c.newPage();
    await c.route("**/*", (r) =>
      r.request().method() === "GET" &&
      !["image", "media", "font"].includes(r.request().resourceType())
        ? r.continue()
        : r.abort(),
    );
    await p.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    await p.waitForTimeout(1900);
    await c.setOffline(true);
    await c.route("**/*", (r) => r.abort());
    await p.evaluate(fs.readFileSync("chrome-edge/content.js", "utf8"));
    const report = await p.evaluate(async () => {
      const fp = globalThis.__formPilot,
        scan = fp.scan();
      const fields = scan.fields.filter(
        (f) => !f.review && f.priority >= 0 && !f.occupied,
      );
      const items = fields
        .filter(
          (f) =>
            ["text", "textarea", "email", "tel", "url"].includes(f.kind) &&
            !/^custom question/i.test(f.label),
        )
        .map((f) => ({
          id: f.id,
          operation: "test",
          label: f.label,
          route: scan.route,
          value:
            {
              email: "test@example.org",
              tel: "9876543210",
              url: "https://example.org",
            }[f.kind] || "Demo Test",
        }));
      const r = await fp.fill(scan.doc, items);
      await new Promise((r) => setTimeout(r, 550));
      const verified = fp
        .verify(scan.doc, items)
        .items.filter((x) => x.status === "filled");
      const undo = (await fp.undo(scan.doc, items)).items.filter(
        (x) => x.status === "undone",
      );
      return {
        detected: scan.fields.length,
        eligible: fields.length,
        attempted: items.length,
        verified: verified.length,
        undone: undo.length,
        uploads: scan.uploads.length,
        labels: fields.map((f) => f.label.slice(0, 45)),
        statuses: r.items.map((x) => x.status),
      };
    });
    console.log(name, report);
    await c.close();
    assert(report.verified > 0);
    assert.equal(report.undone, report.verified);
  }
} finally {
  await b.close();
}
