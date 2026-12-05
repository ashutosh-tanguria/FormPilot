# FormPilot 0.1.0 — offline-built engineering preview

A local-first Manifest V3 Chromium form-drafting extension. The installable build is **not a production release**: registry networking and unpacked-extension execution were blocked in the authoring environment. The form engine was executed against real Chromium DOM fixtures, and provider transport was exercised with synthetic responses. No external AI API or live form website was tested.

## Install (Chrome / Edge / Chromium / Brave)
1. Extract `FormPilot-Chromium-0.1.0.zip` into its own folder. Alternatively use this source project's `extension/` directory.
2. Open `chrome://extensions`, `edge://extensions` or the equivalent page. Enable Developer mode. Choose **Load unpacked**, and select the directory containing `manifest.json`.
3. Pin FormPilot. On an ordinary web form, click FormPilot → **Open form workspace**. Keep the original form tab open. Click **Scan / rescan**.
4. In **Personal context**, enter a profile and exact facts, e.g. `Full name: Sample Person`. Save. In **AI providers**, select a provider, enter model and your own key, grant its endpoint permission, and optionally run a synthetic connection test. Ollama accepts an explicitly configured local HTTP endpoint without a key.
5. Select the profile, tone, fields, and approve sending relevant excerpts if AI is needed. Generate, review/edit and apply selected answers. Check the actual form. Rescan when new fields appear; submit manually if appropriate.
6. Use **Undo fills** while the document is unchanged. Save a local receipt only if desired. Receipts represent drafts/fills, not verified submissions.

No npm install is required for the packaged preview. No API key is bundled. Exact matching profile facts can fill without an AI request. Default model IDs are editable suggestions; availability and API billing depend on your provider. Custom provider expects an OpenAI-compatible chat completions endpoint. Local Ollama may require allowing the extension origin in Ollama settings. Never expose a local model endpoint publicly merely for this extension.

## Source and build
- `extension/`: actual installable production-format MV3 directory, vanilla modular ES JavaScript and CSS. No CDN or runtime dependency.
- `framework/`: separate **experimental, unbuilt** TypeScript integration using real LangGraph StateGraph, LangChain prompt/document abstractions, and Zod. It is not part of the ZIP's runtime.
- `tests/`: Node test runner and Python Playwright tests. `npm test` runs the offline engine tests without dependency installation. `python tests/browser_test.py` runs DOM fixtures with local Chromium; change executable path if needed. Install Python Playwright on your machine if missing. `tests/installed_extension_attempt.py` records an attempted packaged-browser test path; it was blocked here and is not a passing suite.
- `docs/`: QA results, architecture, limitations, security and release checklist.

To attempt the experimental dependency build on a network-enabled development machine: run `npm install`, then `npm run build:langgraph`. Load the resulting `dist-langgraph/` directory only after reviewing bundler errors, MV3 CSP, actual graph execution, security, and dependency licenses. This path has not been compiled or tested. React, WXT and Vitest were not installed; the released preview uses native modules and Node tests instead. Do not submit this preview to stores as production-ready.

## v0.2.0 — Firefox desktop port
Use the Firefox package for Firefox 140+; see `docs/FIREFOX_RELEASE.md` for temporary installation and AMO release gates. Chromium uses its separate package. The creator support footer is optional. Credentials are migrated into extension-origin IndexedDB. Firefox AI requests require its optional data-transmission permissions plus per-run consent. Run `python3 build.py` to reproduce the unminified packages and `npm test` for native and mocked-platform checks. See `docs/QA_0.2.0.md` for current evidence and blockers. The original 0.1.0 README details above remain historical where superseded by these changes. This is an unsigned engineering preview, not a production-certified release.

## 0.3.0 update
See `docs/RELEASE_0.3.0.md` for the new Vidshelf-themed UI, onboarding, provider model discovery, automatic fill workflow, verified tests and release blockers. This supersedes older release-status documents. Build both ZIPs with `python3 build.py /path/to/output`. Use the popup's Auto-fill button after configuring a saved profile and provider. The run asks for approval before AI transmission and does not submit forms.

## 0.4.0 — ERP feedback update (current)
Download the matching 0.4.0 Chromium or Firefox ZIP. See `docs/RELEASE_0.4.0.md` for reference analysis, local feedback mode, new guardrails, installation and the 128 passing automated assertions. ERP mode requires no AI key. Tests use synthetic fixtures, not live ERP. Run `npm test` and the four Python suites `browser_test.py`, `edge_browser_test.py`, `upgrade_browser_test.py`, `erp_browser_test.py`. Older release notes are historical.

## 0.4.1 — Groq hotfix (current)
Use the 0.4.1 browser-specific ZIPs. See `docs/RELEASE_0.4.1.md` for the corrected route and 58 passing Node tests. Earlier QA is historical, not a new runtime certification. Existing model IDs are preserved; choose a currently available model manually if necessary.
