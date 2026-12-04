# FormPilot 1.0 test report

## Regression and accuracy

The original version and file parity checks passed. The [0.4.1 baseline](evidence/baseline.txt) passed 58/58. The [1.0 suite](evidence/unit.txt) passed 117/117 with zero skips. Two assertions requiring the old welcome and donation UI were retired. The dispatcher now accepts the popup alone. New coverage includes direct action, aliases, date and URL transforms, negative ERP preferences, context filtering, duplicate responses and provider failures.

The known-answer benchmark in firefox/tests/product.test.js has 48 explicit English and Hindi label and answer pairs across 15 profile keys. All 48 resolved to the expected value. This is a curated regression set. It is small and aliases overlap the implementation. It cannot establish general website accuracy.

## Installed extension

Tests used isolated Linux profiles, a virtual X11 display, the actual keyboard action, extension popup, Settings and local fixtures. The toolbar popup was observed via the browser debugger. Each test verified DOM values or application output. The 16 core journeys passed in both [Chrome for Testing](evidence/chromium.txt) and [Edge](evidence/edge.txt), 32/32 with zero failures on the final runs. The stress cases contain repeated candidate-name inputs. Other journeys cover internship, native controls, delayed fields, Hindi, open shadow root, srcdoc frame, ERP, four client frameworks, scholarship, hackathon, onboarding, reset recovery and ARIA radio. The quantity of fields shown at opening matched each expected count, 694 total per browser including 661 repeated controls. This is count agreement, not a measure of recall across arbitrary sites.

| Fields | Chrome ready / fill (ms) | Edge ready / fill (ms) |
| --- | --- | --- |
| 1 | 72 / 434 | 253 / 446 |
| 10 | 33 / 422 | 91 / 422 |
| 50 | 60 / 439 | 56 / 482 |
| 100 | 78 / 459 | 104 / 715 |
| 500 | 137 / 1476 | 403 / 2840 |

Single observations from the extracted ZIPs, not percentiles. Ready is measured from popup document start through observed status. Fill includes polling, bounded waits and verification. The 50-field test also captured progress. Browser runs overlapped under load. [Chromium results](evidence/browser.json) and [Edge results](evidence/edge.json) include individual timings.

The [additional Chromium run](evidence/supplemental.txt) passed five more fill journeys, covering admissions, two separately opened steps, accessible listbox and mock AI. Additional checks covered empty and restricted pages, fresh profile, saved profile reload, 390 px Settings, CSS zoom, a seeded 0.x profile, PDF/DOCX/TXT/JSON/Markdown parsing and suggested city. The mock used a loopback OpenAI-compatible endpoint and dummy key. There was one connection test and one generation request for two identical questions. The email and dummy key were absent from the request bodies. HTTP failures, timeout, malformed and partial responses used test doubles. No real key, billing or provider quota was tested.

[Firefox 162](evidence/firefox.txt) temporarily installed the packaged build via GeckoDriver. The toolbar shortcut opened Settings, a synthetic name was saved and the popup populated the actual local input. One journey passed. The original Alt+Shift+F collided with the File menu and was replaced by Alt+Shift+P. Retail Chrome 159 automated loading did not start the service worker. The successful Chromium runs use Chrome for Testing 159.0.8154.6. Edge was 158.0.4370.45.

A [public httpbin smoke check](evidence/httpbin.txt) filled three synthetic contact fields out of seven available. Nothing was submitted. No named recruiting, education or survey platform was live-certified. The ERP URL was intercepted with the local fixture.

## Safety and gaps

The mixed form preserved a prefilled value and skipped the honeypot, hidden, OTP, password, too-short and unrelated controls. Undo restored nine of ten fields and kept the tenth user edit. No submission was observed. ERP navigation and submission counters stayed zero. All four React, Angular, Vue and Svelte state outputs reflected the filled name. No always-on content scripts, tracking or remote executable code were added. npm audit of the QA dependency lock including the two bundled libraries reported zero known vulnerabilities. This is not an independent security assessment.

Full restart, actual in-place store upgrade, every native permission prompt, malicious-site isolation at scale, live cloud generation, assistive technology, Brave, platform-specific widgets and authenticated ERP remain open. The older Python workspace scripts are historical and were superseded by the installed harness.

[Firefox web-ext lint](evidence/firefox-lint.json) reported zero errors and three warnings. One concerns optional data collection declarations on Firefox for Android before 142. The target is desktop Firefox. Two concern dynamic assignments inside bundled PDF.js and its worker. Review these upstream library warnings before store submission.
