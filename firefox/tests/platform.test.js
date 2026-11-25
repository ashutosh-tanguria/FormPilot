import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const root = new URL("../", import.meta.url);
const ff = JSON.parse(fs.readFileSync(new URL("src/manifest.json", root)));
const cr = JSON.parse(
  fs.readFileSync(new URL("../chrome-edge/manifest.json", root)),
);
let handler,
  injected,
  revoked = false;
const base = "moz-extension://unit-test/";
globalThis.browser = {
  runtime: {
    id: "test",
    getManifest: () => ff,
    getURL: (p) => base + p,
    onInstalled: { addListener() {} },
    onMessage: {
      addListener(f) {
        handler = f;
      },
    },
  },
  storage: { local: {} },
  permissions: { contains: async () => !revoked },
  tabs: {
    onRemoved: { addListener() {} },
    onUpdated: { addListener() {} },
    get: async (id) => ({
      url: id === 1 ? "https://example.org/form" : "about:config",
    }),
  },
  scripting: {
    executeScript: async (req) => {
      injected.push(req);
      if (req.files) return [{ frameId: 0 }, { frameId: 2 }];
      if (req.func)
        return [
          {
            result:
              req.args[0] === "undo"
                ? { items: [] }
                : {
                    fields: [{ owner: "o", id: "f" }],
                    uploads: [],
                    protectedOwners: [],
                    undoIds: [],
                    doc: "d",
                  },
          },
        ];
    },
  },
};
const { dataTypes, checkTransmission, isFirefox } =
  await import("../src/platform.js");
await import("../src/background.js");
const sender = { id: "test", url: base + "popup.html?tab=1" };
test("Firefox uses event-page background, desktop min version, optional transmission", () => {
  assert.deepEqual(ff.background, {
    scripts: ["background.js"],
    type: "module",
  });
  assert.equal(ff.browser_specific_settings.gecko.strict_min_version, "140.0");
  assert.deepEqual(
    ff.browser_specific_settings.gecko.data_collection_permissions.required,
    ["none"],
  );
  assert.deepEqual(
    ff.browser_specific_settings.gecko.data_collection_permissions.optional,
    dataTypes,
  );
  assert.equal(cr.background.service_worker, "background.js");
});
test("Firefox platform can start without Chromium storage access method", () =>
  assert.equal(isFirefox, true));
test("revoked data consent fails closed", async () => {
  revoked = true;
  await assert.rejects(checkTransmission(), /permissions/);
  revoked = false;
  await checkTransmission();
});
test("dispatcher denies page scripts and arbitrary extension URLs", () => {
  assert.equal(
    handler(
      { op: "detect", tabId: 1 },
      { id: "test", url: "https://evil.org" },
      () => {},
    ),
    undefined,
  );
  assert.equal(
    handler(
      { op: "detect", tabId: 1 },
      { id: "test", url: base + "content.js" },
      () => {},
    ),
    undefined,
  );
  assert.equal(
    handler({ op: "detect", tabId: 1 }, { ...sender, id: "other" }, () => {}),
    undefined,
  );
});
test("Firefox dispatcher Promise scan returns frame-specific results", async () => {
  injected = [];
  const r = await handler({ op: "detect", tabId: 1 }, sender, () => {});
  assert.equal(r.ok, true);
  assert.deepEqual(
    r.value.forms.map((f) => f.frameId),
    [0, 2],
  );
  assert.equal(injected.length, 3);
});
test("restricted page fails", async () => {
  const r = await handler({ op: "detect", tabId: 2 }, sender, () => {});
  assert.equal(r.ok, false);
});
test("oversized and malformed fill rejected", async () => {
  for (const groups of [
    null,
    [{ frameId: 0, items: Array(501).fill({}) }],
    [{ frameId: "bad", items: [] }],
  ]) {
    const r = await handler({ op: "fill", tabId: 1, groups }, sender, () => {});
    assert.equal(r.ok, false);
  }
});
test("valid undo routes only to requested frame", async () => {
  injected = [];
  const r = await handler(
    { op: "undo", tabId: 1, target: { frameId: 2, doc: "d", undoIds: [] } },
    sender,
    () => {},
  );
  assert.equal(r.ok, true);
  assert.deepEqual(injected[0].target.frameIds, [2]);
});
