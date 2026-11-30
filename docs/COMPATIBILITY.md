# Compatibility and limitations

| Target | Status |
|---|---|
| Native text, email, radio, select, textarea | Controlled Chromium fixtures passed |
| Open Shadow DOM | Detected in fixture |
| Dynamic conditional field | Manual rescan passed |
| Existing values, protected fields, stale document, undo | Controlled fixtures passed |
| Numeric/date/time, rich text, multiselect, ARIA radio/checkbox | Implemented, incomplete browser coverage |
| Accessible frames | Injection architecture implemented, not installed-browser verified |
| Chrome / Edge / Brave unpacked extension | Intended MV3 targets; installation/runtime not verified here |
| Google Forms, Microsoft Forms, Typeform, Jotform, Tally, LinkedIn, Workday, Greenhouse, Lever, Ashby, Internshala, SurveyMonkey | Generic scanner only; no dedicated adapters or live verification |
| Custom dropdowns, grids/matrices, image questions, file upload, closed shadow roots | Unsupported or manual |
| Multi-page forms | Manual navigation/rescan only; restoration does not cross documents |
| PDF/DOCX import, semantic embeddings | Not implemented in packaged preview |
| Profile import | TXT/MD/JSON/CSV as unstructured text; structured backup reimport not implemented |
| Provider fallback, per-field tone, automatic conditional traversal, automatic confirmation capture, PDF receipts | Not implemented |
| LangChain/LangGraph/React/TypeScript build | Experimental TS graph source only; runtime uses native JS; React/WXT not implemented |
| Actual API calls, cancellation during live requests, CSP, cross-frame messaging | Not verified |

The scanner is limited to 500 fields per accessible frame. Custom controls with complex site behavior can fail. Human review remains necessary. Site-specific anti-bot protections and terms apply. No claims of universal coverage or production readiness.

## v0.2.0 additions
Firefox desktop 140+ is an intended target, statically ported and tested with mocked browser APIs only. Firefox executable absent; runtime and signing unverified. The additional Chromium DOM suite verified numeric, date/time, rich text, multiselect and accessible ARIA radio fixture cases, plus repeated undo, DOM replacement and normalization. See QA_0.2.0.md. All other limitations above remain unless explicitly superseded.

## v0.4.0
ERP-style native rating matrices, question cells, header labels, minimum-word rules and selection guards were verified in synthetic Chromium DOM fixtures (20 new assertions). A 500-row legacy rating matrix was filled successfully. No live ERP compatibility or installed Firefox runtime certification. Ambiguous rating scales and negatively phrased questions are left for review. See RELEASE_0.4.0.md.
