# FormPilot 1.0.0 · owner review

## Changelog from 0.4.1

- The toolbar now detects a primary form, fills it directly and reports verified results with undo. The workspace, welcome tab, mapping and manual draft review are gone.
- Nine Settings sections cover profiles, repeated education and projects, custom answers, local document text, provider connection, autofill, privacy and appearance.
- Added local semantic aliases, constrained transforms, bounded recovery, optional writing batches, ERP preferences and separate Chromium, Edge and Firefox ZIPs. Existing 0.x records remain available.

## Compatibility

| Surface | Evidence | Boundary |
| --- | --- | --- |
| Chrome for Testing 159, Edge 158 | Extracted extensions, 16 core journeys each | Controlled fixtures |
| Firefox 162 | Temporary installation, Settings, detection and one fill | Wider parity unverified |
| Retail Chrome 159, Brave | Chromium build supplied | Retail automation did not load. Brave unavailable |
| Public httpbin form | Live contact fields populated | No submission |
| React 19, Vue 3, Angular 22, Svelte 5 | Framework state verified locally | One controlled input per framework |
| IIT Kharagpur ERP | Local table, faculty, subject, comment and rating fixture | No live account used |
| Google Forms, Microsoft Forms, Typeform, Tally, Jotform, SurveyMonkey | Generic grouped controls and survey patterns only | No vendor certification |
| LinkedIn Easy Apply, Unstop, Internshala, Workday, Lever, Greenhouse, Ashby, Wellfound, SmartRecruiters, Devpost | Generic application and registration fixtures only | No vendor certification |
| AI | Mock server and adapter tests | Account entitlements and production responses unverified |

## Limits

- Largest eligible form group wins. Formless controls may share a group. Closed shadow roots, protected pages, inaccessible frames, some virtualized editors, closed or unmounted dropdowns and custom sliders may be missed. Native ranges with default values are treated as occupied. Use the popup again for later steps.
- The popup must remain open. A long delay or replacement of a form can interrupt detection or undo. Custom widgets may lack a safe clear action. A site may react to edits or autosave. DOM checks cannot prove server acceptance.
- Exact custom aliases and supported local transforms are conservative. Additional records depend on numbered section legends. Document extraction is text-only, and suggestions depend on recognizable labels. Review imported values and generated prose. AI may be wrong even with filtering. Feedback uses saved text and deterministic rating choices. Ambiguous and sensitive questions remain manual.
- No automatic submission, attachment upload, login, CAPTCHA or security-code handling. Undo cannot retract data already observed by a site.

## Consolidated owner checklist

- [ ] Back up an existing profile. Test an in-place upgrade, browser restart, import, export, deletion and permission revocation on disposable profiles.
- [ ] Check retail Chrome, Brave, Edge and Firefox on supported operating systems. Verify keyboard focus, screen reader output, zoom, light and dark appearance and native permission wording.
- [ ] Try representative authorized applications, surveys and authenticated ERP with safe data. Verify negative wording, subject changes, undo, user edits and no submission.
- [ ] Test intended AI accounts, quota exhaustion, model selection, provider retention, billing and local Ollama. Inspect transmitted context with synthetic records.
- [ ] Approve branding, attribution, privacy contact, hosted policy, store declarations and screenshots. Review the two PDF.js warnings and the Android minimum-version warning, resolve store issues, sign Firefox and explicitly authorize publication.

**Verdict** — Suitable for private owner testing. Public launch remains pending. No store submission, signing or account changes were performed.
