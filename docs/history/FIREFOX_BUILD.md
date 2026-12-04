# Building FormPilot for Firefox

No bundler and no npm dependencies. The shipped JavaScript is the unminified source in `src/`.

## Requirements
- Node.js 18 or higher
- Optional: `web-ext` for lint and temporary run

## Steps (from the project root)
1. `node tools/check-versions.mjs` must print only OK.
2. `cd firefox && npm test` runs the 58 Node tests.
3. `cd .. && node tools/release-all.mjs` writes:
   - `releases/<version>/FormPilot-Firefox-<version>.zip` (manifest.json at ZIP root)
   - `releases/<version>/FormPilot-Chromium-<version>.zip`
   - `releases/<version>/FormPilot-CrossBrowser-Source-<version>.zip` (full source for reviewers)
4. `cd firefox && npx web-ext lint --source-dir src` before AMO upload.
5. Temporary install: `about:debugging#/runtime/this-firefox`, Load Temporary Add-on, pick `src/manifest.json`.

## Manual QA before upload
Fresh install, welcome page opens once, profile save, exact-fact fill on a disposable form, provider save with endpoint permission, synthetic test, per-run consent, Auto-fill, Undo, ERP local mode on a fixture, theme toggle, data deletion.
