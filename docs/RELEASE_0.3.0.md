# FormPilot 0.3.0 — cross-browser engineering preview

## Changes
- Vidshelf 3.2.5 reference palette: #121211, #1B1B1A, #FF7A33, #AD3908; original checklist icon in 16/48/128 sizes. Wider 380px popup, navigation and support footer.
- A bundled offline welcome page opens on a fresh install (not upgrades). Help opens it again.
- Auto-fill opens the workspace, scans, asks for run approval, generates and fills supported blank fields; up to three bounded passes discover newly revealed fields. Stops when top document or URL changes. Each pass permits up to 80 AI calls; remaining fields must be handled manually or in a new run. Never submits or blindly advances forms.
- Ordinary checkbox groups, native radio and checkbox click events, accessible visible single-choice ARIA listboxes, exact local option label matching. Custom closed or inaccessible dropdowns need user interaction and rescan; unsupported controls remain manual. Arbitrary custom buttons, consent, payments, passwords, OTPs, CAPTCHA and uploads are not auto-clicked.
- Grok/xAI provider added. Gemini, OpenAI, Anthropic, Groq, OpenRouter, DeepSeek, Ollama and Custom retained. Model discovery and key links added. Model access depends on key entitlement and provider policy. Credentials remain local. AI answer validation checks format/source IDs, not guaranteed factual accuracy.

## Verification in this environment
40/40 Node unit and mocked-platform checks; 20/20 original Chromium DOM checks; 26/26 edge-case DOM checks; 7/7 new DOM checks. Total 93 passing checks, not 93 installed-extension tests. Largest fixture 500 native fields. New tests cover Grok request shape, Gemini model discovery, local exact options, ordinary checkbox auto-fill and visible ARIA listbox selection. JavaScript syntax and archive integrity checked. UI test navigation blocked by administrator policy (both external test origin and loopback). Firefox binary absent. No live API key supplied; provider tests are mocked. Auto-fill orchestration and first-install UI are not installed-runtime verified. No signing or store publishing performed. LangChain/LangGraph integration remains experimental/uncompiled, native workflow is shipped. Dedicated live-site adapters, PDF/DOCX, images, closed shadow DOM and unrestricted custom widgets remain incomplete.

## Manual release gate
Install each package on its target browser; test fresh-install welcome page, settings, profile persistence, real provider connection, auto-fill and undo in a disposable form; validate Mozilla data consent; verify actual target website compatibility before signing/store submission. Test with own data only, no automatic submissions. Do not claim universal support.
