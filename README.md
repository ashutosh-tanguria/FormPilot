# FormPilot 1.2.1

**Intelligent Autofill · Your details, one click, answers that fit.**

FormPilot fills a form in the current browser tab from details you choose to save. Optional AI can help phrase longer answers. You decide when to advance and submit.

![FormPilot popup](docs/evidence/popup.png)

## Install the review build

1. Download the appropriate ZIP from [releases/1.2.1](releases/1.2.1) and extract it.
2. In Chrome, Edge or Brave open `chrome://extensions`, `edge://extensions` or `brave://extensions`. Turn on Developer mode, choose **Load unpacked** and select the folder containing manifest.json. Brave uses the Chromium ZIP.
3. In Firefox 140 or later, use `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** and select the Firefox manifest. This unsigned build is temporary. Use synthetic data for testing.

## Use it

Open the toolbar popup and choose the sliders icon. Save any details under **My Profile**, **Education & Career** or **Projects & Achievements**. Every field is optional. Use **Custom Information** for exact questions and comma-separated aliases. Save before closing Settings.

Open a form, then click the toolbar icon or press Alt+Shift+F on Chromium or Alt+Shift+P on Firefox. Check the displayed site, then click **Fill Form**. You can close and reopen the popup during a fill. Cancel stops remaining work. Use **Undo** before leaving the page. Check your answers, especially writing suggestions. Advance steps yourself and run again. Existing answers are preserved unless you enable replacement.

For IIT Kharagpur ERP, choose a subject and faculty yourself. Under **Autofill Preferences**, save only ratings you actually intend across matching rows. Choose the better end of numeric scales explicitly. Negative reversal is optional. Leave ratings off for individual responses. Comments must meet the form’s length constraints.

**Documents** reads text locally from PDF, DOCX, TXT, Markdown or JSON. Review suggested profile details and save. Text extraction has an 8 MB input limit, a 40-page PDF limit and a 500,000-character cap. Scans need OCR elsewhere. To attach a résumé, enable **Keep original PDF and DOCX files** before importing, select a default résumé, and enable **Attach saved resume when supported**. On the application, select the named attachment in the popup. The website can read it immediately. Older text-only résumés keep their extracted content and need the original file imported once for attachment.

**Privacy & Data → Backup & Restore** exports one portable file with profile variants, original files, settings and provider presets. Back up before reinstalling, switching browsers or changing the unpacked extension directory. Merge is the default. Replace asks for confirmation. Enter provider keys again after moving to a fresh installation.

## Optional writing help

Use **AI Connection**, select a provider, enter a key, read sharing and billing options, then **Test & save**. Testing sends a short request. OpenRouter defaults to [free routing](https://openrouter.ai/openrouter/free) with no automatic paid fallback. Quotas vary. Groq and Gemini may offer free allowances. Other account plans, including OpenAI and Grok (xAI), may charge. Check your plan before consenting. Ollama requires a running local server with a suitable model. A custom OpenAI-compatible endpoint and manual model are under Advanced. To add one backup, open Advanced, choose Save as fallback and connect the second account. It can receive the same data on failure. Replacing the primary clears the backup. Reconnect after upgrading from 0.4.1.

**Personalize answers** is off by default. Standard writing assistance sends eligible unresolved questions, limits and relevant saved evidence. Switch personalization on to include selected page excerpts with those questions. Set a preferred default, language and style in Autofill Preferences. In Documents, enable excerpts only if appropriate and exclude individual variants as needed. Please review suggestions before submitting.

## Build and review

Use Node 22.13+ from the project root. No install is needed for packaging. Edit chrome-edge, run `node tools/sync.mjs` to mirror shared files, then `node tools/release-all.mjs --chrome-firefox`. The latter checks parity, runs unit tests and creates the ZIPs. Firefox retains a separate manifest and Gecko ID. The framework experiment and browser QA dependencies are excluded from extension ZIPs.

- [Release notes, limitations, compatibility and owner checklist](docs/RELEASE_1.2.md)
- [Test report](docs/QA.md) and [browser harness](tools/qa/README.md)
- [Privacy draft](docs/PRIVACY.md) and [architecture](docs/ARCHITECTURE.md)
- [Store listing draft](docs/STORE.md)

The 0.x handbook, previous release records, historical tests and framework experiment describe earlier versions. This is an unsigned owner-review build.
