process.env.MOZ_ENABLE_WAYLAND = "0";
import { execFileSync } from "node:child_process";
import http from "node:http";
import assert from "node:assert/strict";
import path from "node:path";
const root = "http://127.0.0.1:4568/session";
async function request(url, data, method = "POST") {
  const { value } = await (
    await fetch(url, {
      method,
      body: JSON.stringify(data),
      headers: { "content-type": "application/json" },
    })
  ).json();
  if (value?.error) throw Error(value.message);
  return value;
}
const session = await request(root, {
  capabilities: {
    alwaysMatch: {
      browserName: "firefox",
      "moz:firefoxOptions": {
        args: ["--display=" + process.env.DISPLAY],
        env: {
          DISPLAY: process.env.DISPLAY,
          MOZ_ENABLE_WAYLAND: "0",
          GDK_BACKEND: "x11",
          WAYLAND_DISPLAY: "",
        },
        binary:
          process.env.FIREFOX ||
          "/snap/firefox/current/usr/lib/firefox/firefox",
        prefs: {
          "extensions.webextensions.uuids": JSON.stringify({
            "formpilot@ashutosh-tanguria":
              "baa16536-4627-40ac-a012-65b2140332f5",
          }),
          "extensions.autoDisableScopes": 0,
        },
      },
    },
  },
});
const base = root + "/" + session.sessionId;
const run = (script) => request(base + "/execute/sync", { script, args: [] });
const goto = (url) => request(base + "/url", { url });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const key = (...a) => execFileSync("xdotool", a);
const server = http
  .createServer((_, res) => {
    res.setHeader("Content-Type", "text/html");
    res.end("<form><label>Full name<input></label></form>");
  })
  .listen(8673, "127.0.0.1");
try {
  console.log(
    session.capabilities.browserVersion,
    await request(base + "/moz/addon/install", {
      path: path.resolve("firefox/src"),
      temporary: true,
    }),
  );
  await goto("http://127.0.0.1:8673");
  await wait(700);
  await wait(2300);
  key("mousemove", "420", "380", "click", "1", "key", "ctrl+l");
  key(
    "type",
    "--delay",
    "3",
    "moz-extension://baa16536-4627-40ac-a012-65b2140332f5/settings.html",
  );
  key("key", "Return");
  await wait(3800);
  key("mousemove", "508", "425", "click", "1");
  key("type", "Asha Rao");
  await wait(200);
  execFileSync("python3", ["tools/qa/snap.py", "settings"]);
  key("mousemove", "1110", "134", "click", "1");
  await wait(1600);
  key("key", "ctrl+l");
  key("type", "http://127.0.0.1:8673");
  key("key", "Return");
  await wait(900);
  key("search", "--onlyvisible", "--class", "firefox", "windowfocus");
  key("key", "alt+shift+p");
  await wait(1900);
  execFileSync("python3", ["tools/qa/snap.py", "popup"]);
  key("mousemove", "1050", "371", "click", "1");
  await wait(3800);
  const v = await run("return document.querySelector('input').value");
  console.log("Native action", v);
  assert.equal(v, "Asha Rao");
} finally {
  server.close();
  await request(base, undefined, "DELETE");
}
