# v0.2.0 QA results

- 36/36 Node unit and mocked browser-platform checks passed (includes 26 inherited tests, 9 platform checks, 1 multilingual exact-fact regression).
- 20/20 inherited Chromium DOM fixture checks passed, including 1/10/50/100/250/500 fields.
- 26/26 additional Chromium DOM fixture checks passed: hidden, read-only, OTP, unsupported dropdown, duplicates, Unicode, repeated overwrite/undo, user edits, pattern rollback, numeric validation, date/time, multiselect, rich text, checkbox approval, ARIA radio, replaced DOM, normalization, no submission, panel duplication. An initial multiselect failure exposed the label-text bug: wrapping labels included select options. Fixed and reran successfully.
- The Chromium workspace UI mock integration attempt was BLOCKED by administrator navigation policy (`ERR_BLOCKED_BY_ADMINISTRATOR`); no UI pass is claimed. Firefox executable absent. No actual installed Firefox, Chromium/Edge integration or live AI provider test was completed. npm registry DNS resolution failed; React, LangChain, LangGraph, Vitest and web-ext lint were not installed. The packaged implementation still uses native JavaScript workflow. No AMO submission/signing occurred.
- Raw logs and reproducible test scripts are included. Test counts refer to assertions in these suites, not real-world sites.

Run `npm test` (no npm install needed for native tests). Install Python Playwright and Chromium on a normal developer machine and adjust executable paths in the Python scripts if necessary. Run `python tests/browser_test.py`, `python tests/edge_browser_test.py`, `python tests/ui_test.py`. The latter requires a browser environment permitting local intercepted navigation.
