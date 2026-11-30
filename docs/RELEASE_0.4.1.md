# FormPilot 0.4.1 — Groq routing hotfix

30 November 2026. The user's HTTP 404 model-discovery screenshot was consistent with the source's incorrect Groq base URL. The canonical base is now `https://api.groq.com/openai/v1`, used by both discovery and chat completions. The suggested new Groq model is `openai/gpt-oss-120b`; existing saved model IDs are retained and may need manual replacement. Fixed provider endpoint display now shows the canonical base rather than stale saved values. All other providers and form engine behavior are unchanged. No new permissions or data migration required.

Official references checked: https://console.groq.com/docs/models and https://console.groq.com/docs/api-reference. No guarantee of free quota or account access.

Verification: 58/58 Node tests passed, including three new mocked Groq routing checks, and all extension JS passed syntax checks. Both package ZIP integrity checks passed. The 73 browser fixture checks recorded in the v0.4.0 release remain historical evidence for unchanged form code; not rerun in this hotfix. No live API key, installed browser, Firefox signing or live website verification in this pass. Engineering preview only.

Upgrade by replacing the files in your existing unpacked directory and reloading the extension (keep the same path to preserve Chromium identity when possible). Firefox: load the new temporary ZIP using about:debugging. Export profiles first; storage persistence across reinstallation is not guaranteed. Select Groq, set `openai/gpt-oss-120b`, save and grant access, and run the synthetic test. Do not share your key.
