import { chromium } from "playwright";
import fs from "node:fs";
const b = await chromium.launch({ executablePath: process.env.BROWSER });
const sites = {
  GoogleDemo:
    "https://docs.google.com/forms/d/e/1FAIpQLSfBeozaGcMlNlh2Zx0_We6weVrp9ivui_enI1vUOo4aOUq5lQ/viewform",
  SentLogix:
    "https://docs.google.com/forms/d/e/1FAIpQLScjGK58uUVYd8spYn1KMQtHVzsFHr4jADtaj_ZsRmL1VjY15w/viewform",
  Indux: "https://induxtechnology.com/careers/6a748fb53ffe8708659eb2fe",
  Greenhouse: "https://job-boards.greenhouse.io/figma",
  Lever: "https://jobs.lever.co/spotify",
  Ashby: "https://jobs.ashbyhq.com/openai",
  Tally: "https://tally.so/templates",
  Microsoft: "https://forms.office.com/",
  Demo: "https://www.selenium.dev/selenium/web/web-form.html",
  HTTPBin: "https://httpbin.org/forms/post",
};
const result = {};
await Promise.all(
  Object.entries(sites).map(async ([name, url]) => {
    const p = await b.newPage();
    await p.route("**/*", (r) =>
      r.request().method() === "GET" &&
      !["image", "media", "font"].includes(r.request().resourceType())
        ? r.continue()
        : r.abort(),
    );
    try {
      const r = await p.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: 16000,
      });
      await p.waitForTimeout(1500);
      if (["Greenhouse", "Lever", "Ashby"].includes(name)) {
        const link = await p.evaluate(
          () =>
            Array.from(document.links).find(
              (a) =>
                /\/jobs\/\d+|\/[a-f0-9-]{32,}/.test(a.pathname) &&
                a.origin === location.origin,
            )?.href,
        );
        if (link) {
          await p.goto(link, { waitUntil: "domcontentloaded", timeout: 15000 });
          await p.waitForTimeout(1500);
        }
      }
      await p.evaluate(fs.readFileSync("chrome-edge/content.js", "utf8"));
      result[name] = [
        r.status(),
        new URL(p.url()).hostname,
        await p.title().then((t) => t.slice(0, 70)),
        await p.evaluate(() => {
          const f = globalThis.__formPilot.scan().fields;
          return [
            f.length,
            f.filter((x) => x.priority >= 0 && !x.review).length,
            [...new Set(f.map((x) => x.kind))],
          ];
        }),
      ];
    } catch (e) {
      result[name] = e.message.split("\n")[0].split(" at ")[0];
    } finally {
      await p.close();
    }
  }),
);
await b.close();
console.log(JSON.stringify(result, null, 2));
