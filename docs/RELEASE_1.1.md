# FormPilot 1.1.0 · Private testing ready

The popup still detects the form and offers one Fill Form button. Previously it had to stay open and AI stopped at 12 questions. Jobs now run by tab with cancellation, progress on reopening, bounded rescans, verification and edit-safe undo. File attachments and submission remain manual. See the [installation and user guide](../README.md), [architecture](ARCHITECTURE.md), [privacy policy](PRIVACY.md) and [store copy](STORE.md).

Standard fill resolves saved facts locally. A connected provider can write unresolved descriptive answers using selected evidence. Personalize answers defaults off and adds ranked page excerpts. The Indux mock switched from “I use Python.” to “I use Python for dashboards at Indux.” Each took one generation request, 951 versus 1,448 body bytes. This demonstrates different inputs and routing. The canned second answer could imply employment and is not evidence of writing quality. Review suggestions before submitting.

## Evidence and compatibility

[Popup](evidence/popup.png) · [Personalized](evidence/personalized.png) · [Progress](evidence/progress.png) · [Completion](evidence/completed.png) · [Settings](evidence/settings.png) · [Dark popup](evidence/popup-dark.png) · [Dark settings](evidence/dark.png) · [Firefox](evidence/firefox-popup.png)

The baseline passed 117 tests and 16 core journeys each in Chrome for Testing and Edge. The [final suite](evidence/unit.txt) passed 140/140, including the previous 48 known pairs, 12 semantic aliases, English and Hindi prompts, and 5/15/30/50-question schedules. These curated cases do not establish independent 98% accuracy or general detection recall.

Linux isolated X11 profiles, native action, parallel runs. Times are popup performance clock at detection and click to observed completion in ms. Medians include 16 journeys each.

| Browser | Core | Median ready / fill | 500 fields ready / fill |
|---|---:|---:|---:|
| [Chrome for Testing 159](evidence/chrome.json) |16/16|218 / 698|560 / 2969|
| [Edge 158](evidence/edge.json) |16/16|112 / 650|409 / 3553|
| [Brave](evidence/brave.json) |16/16|187 / 690|276 / 3188|

[Firefox 162](evidence/firefox.txt) passed temporary installation, settings and native one-field fill after correcting display focus and timing. Retail Chrome 159 did not load through automated flags or the native picker. Startup exceeded 300 ms in some runs. Restart, interrupted worker recovery, concurrent real tabs and in-place upgrades lack full coverage. Legacy migration, narrow settings, 150% zoom, local PDF/DOCX/JSON/Markdown/text extraction, popup closure, navigation, cancellation, dynamic AI follow-up and mid-fill edits are in the [supplemental run](evidence/supplemental.txt).

| Platform | Result |
|---|---|
| [Google sample](https://docs.google.com/forms/d/e/1FAIpQLSfBeozaGcMlNlh2Zx0_We6weVrp9ivui_enI1vUOo4aOUq5lQ/viewform) | Public page loaded, network disabled, scanner and writer verified and undid 3/3 text and email controls. No submission. All choice grids, sections and uploads are not certified. |
| SentLogix | Live sign-in required. Sanitized fixture filled seven saved answers. Three unsupported project or video questions stayed empty. Hidden state preserved and CV reported manual. |
| [Indux](https://induxtechnology.com/careers/6a748fb53ffe8708659eb2fe) | Public Next.js page taken offline, 12/12 eligible test writes verified and undone. Four vague questions excluded. Installed fixture protected newsletter and translation controls and reported manual upload. [Offline results](evidence/offline.txt) measure DOM writes, not server acceptance. |
| ERP | Fixture ratings, comment, navigation, CAPTCHA and zero submits checked. Simulated bridge scored 500/500 rows in 18.6 s, sampled JS heap 4.51 MB, not whole-browser memory. |
| Modern controls | React, Vue, Angular, Svelte, open shadow roots, accessible frame, ARIA radio, open listbox, rich text, native controls and manual steps passed fixtures. Closed or virtual widgets and inaccessible frames may require manual entry. |
| Other platforms | Greenhouse redirect, Lever, Ashby and Tally listings did not establish application coverage. Microsoft Forms navigation interrupted inspection. Workday, LinkedIn, other authenticated sites, advanced survey widgets and remaining platforms are unverified. |

## AI and security audit

[Operations tests](evidence/operations.txt) used a simulated extension bridge and provider. With fallback disabled a denied request preserved local fill. Explicit backup succeeded. Fifty prompts completed in nine requests. Standard mode excluded surrounding text. Context tests reject injection examples, private markers, unsupported numbers, some skills, invalid IDs and excessive lengths. No general fabrication or leak rate is established. No live credentialed calls or paid tests.

[OpenRouter](https://openrouter.ai/openrouter/free) defaults to free routing. [Groq](https://console.groq.com/docs/rate-limits) and [Gemini](https://ai.google.dev/gemini-api/docs/pricing) have account-dependent allowances and require billing acknowledgment. Model discovery uses provider lists. No guaranteed free quota. Ollama, OpenAI, Grok and compatible endpoints are optional. [API references](STORE.md) cover provider routes. Mock transports do not prove account availability.

No required backend or analytics. Extension-only messages, activeTab, optional provider origins, local scripts, omitted request credentials and blocked redirects limit exposure. Keys are local and unencrypted. Firefox optional categories include authentication, website content, identifiers, communications, location, health and financial information because free text may contain personal data. Search terms removed. [Firefox lint](evidence/firefox-lint.json) reported zero errors, one Android compatibility warning and two PDF.js assignment warnings. QA npm audit reported zero known vulnerabilities. This is an engineering review, not an independent security certification.

## Owner checklist and release gate

- Test a private Google Form, signed-in career page and ERP account you control. Check actual answers, uploads, consent and undo without submitting.
- With your own approved accounts, check free quotas and compare writing against real evidence. Confirm billing and fallback preferences.
- Review signed distribution, publisher details, hosted privacy URL, disclosure forms and asset rights before any public submission.

Public release remains blocked on real-provider quality, authenticated coverage and store review. No signing, publication or external push.
