# QA report

- Node 22 native test runner: see unit-test-results.txt. Tests cover fact matching, validation, choice IDs, URL safety, schema parsing, retrieval, bounded retry, source IDs, cancellation/budget and mocked transport for eight provider choices. No live requests.
- Chromium 144 + Python Playwright: see browser-test-results.json and browser-test-log.txt. Fixture tests execute the scanner/filler source in a normal page, not extension isolation; stress tests measure 1, 10, 50, 100, 250 and 500 native text fields. Times are local wall-clock measurements including Playwright transfer and async yield; not representative of LLM generation or live sites.
- Installed extension launch: blocked by administrative policy. No full integration, production certification, or store acceptance claimed.
- All JS files syntax-checked; ZIP manifest and contents verified. No performance memory/token measurements or real API usage recorded.
