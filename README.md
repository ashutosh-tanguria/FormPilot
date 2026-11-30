# FormPilot - complete project (v0.4.1)

Local-first browser extension that prepares form answers from your own profile and your own AI provider key. It never submits forms for you.

| Folder | What it is |
|---|---|
| `chrome-edge/` | Chrome / Edge / Brave MV3 extension, readable source. Load this folder directly with "Load unpacked". Background is a module service worker. |
| `firefox/` | Firefox side: `src/` (readable extension, Firefox manifest, Gecko background script), `tests/` (Node + Python Playwright suites), `package.json`, `BUILD.md`. |
| `framework/` | Experimental TypeScript LangGraph / LangChain / Zod engine. Not part of any shipped build. |
| `docs/` | Architecture, privacy, compatibility, QA logs, release notes, handoff, ERP reference license, old README history. |
| `Handbook/` | Complete master handbook PDF (product, AI, architecture, releases, roadmap). |
| `releases/0.4.1/` | Ready-to-upload ZIPs: Chromium, Firefox, full cross-browser source. |
| `tools/` | `check-versions.mjs`, `release-all.mjs`, `zip-lib.mjs`. |
| `VERSION` | Single source of truth for the version number. |

## Extension file map (same names in `chrome-edge/` and `firefox/src/`)

| File | Responsibility |
|---|---|
| `manifest.json` | Only file that differs between browsers (service worker vs background script, Firefox gecko settings and data consent). |
| `background.js` | Trusted message dispatcher, frame injection, welcome page on first install. |
| `content.js` | DOM scan, field IDs, fill, undo, floating launcher. |
| `engine.js` | Provider map, transport, lexical retrieval, prompt, JSON validation, workflow. |
| `feedback.js` | Local ERP rating and comment rules (no AI call). |
| `db.js` / `platform.js` | IndexedDB stores / cross-browser consent helpers. |
| `workspace.html` + `workspace.js` | Review, personal context, AI providers, history, help. |
| `popup.*`, `welcome.*`, `style.css` | Toolbar popup, first-install page, shared styling. |
| `icons/` | 16, 48, 128 px PNG. |

## Making a change / new release
1. Edit the feature in `chrome-edge/`, then copy the same change to `firefox/src/`. All files except `manifest.json` must stay byte-identical. Manifest changes go in each manifest separately.
2. Bump the version: change `VERSION`, both `manifest.json` files, `firefox/package.json`, `framework/package.json`. Then `node tools/check-versions.mjs` must print only OK (it also checks that shared files are identical in both browser folders).
3. `node tools/release-all.mjs` -> checks versions, runs the 58 Node tests in `firefox/tests/`, writes the three ZIPs to `releases/<version>/`. No npm install needed.
4. Optional browser fixtures (need Python Playwright + Chromium, adjust the executable path inside the scripts): from `firefox/` run `python3 tests/browser_test.py`, `edge_browser_test.py`, `upgrade_browser_test.py`, `erp_browser_test.py`. They write results into `docs/`.
5. Before store upload: install both builds in real browsers, run `npx web-ext lint --source-dir src` inside `firefox/`, and follow the release gates in `docs/` and the handbook.

## Install
- Chrome / Edge / Brave: `chrome://extensions` or `edge://extensions`, enable Developer mode, Load unpacked, select `chrome-edge/` (or the extracted Chromium ZIP).
- Firefox 140+: `about:debugging#/runtime/this-firefox`, Load Temporary Add-on, select `firefox/src/manifest.json` or the Firefox ZIP.

## Status of 0.4.1
- Groq HTTP 404 hotfix: provider base is `https://api.groq.com/openai/v1`, suggested model `openai/gpt-oss-120b`.
- Node tests: 58 of 58 pass. Release ZIPs rebuilt from this layout are byte-identical in content to the earlier 0.4.1 packages.
- Not verified: live provider calls, installed Firefox / Edge runtime, real ERP or Google Forms pages, AMO signing and store review. Treat as an unsigned engineering preview.
- No API keys or personal profile data are included.
