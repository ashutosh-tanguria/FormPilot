# FormPilot privacy and permissions — draft policy for preview

FormPilot stores profiles, manually entered facts, imported text files, writing samples, nonsensitive draft checkpoints, local receipts and provider configurations within the browser profile. The user chooses whether to transmit selected questions and relevant excerpts to their chosen provider. The provider receives its API credential and request contents, and its terms, retention and billing policies apply. FormPilot has no independent backend or analytics. Credentials are not included in profile exports or receipt exports. Local data is not hardware-vault encrypted, and the browser/OS profile should be protected. Avoid placing passwords, one-time codes, identification numbers or other confidential information in profile documents. Heuristic secret/sensitive field detection is not exhaustive.

Use the settings data deletion control to remove stored profiles, drafts, history and keys. Browser uninstall also normally removes extension-local storage. Exported files, already transmitted provider data and previously granted browser permissions require separate management. Revoke permissions from the browser extension manager. The extension does not automatically submit forms or bypass access controls. No CAPTCHA assistance, passwords, file uploads or payment security fields are handled automatically.

## Permissions
- `activeTab`: temporary access to the current page after the user invokes the toolbar.
- `scripting`: inject the scanner/filler into accessible frames on user request.
- `storage`: trusted local settings and key storage.
- Optional HTTPS hosts: request only configured provider origin; supports user-chosen API endpoints. Loopback HTTP hosts: local Ollama. Do not grant unnecessary access.
- No all-sites content script, cookies, browsing history, downloads, or background web monitoring permission.

## v0.2.0 cross-browser changes
Provider configurations and credentials now reside in an extension-origin IndexedDB store; legacy Chromium configurations migrate from storage.local on workspace launch. Browser storage retains nonsecret theme/provider preferences. Firefox declares optional AI data transmission permissions covering website content, personally identifying information, authentication information (provider credential), personal communications, location, health, financial/payment information and search terms potentially present in user-supplied excerpts/questions. This is optional processing, not telemetry; the user can revoke permission in settings or about:addons. Per-run consent is still required. The optional creator-support link opens an external site only when deliberately clicked; that site's privacy terms apply. No payment is required for FormPilot features.

## v0.4.0 ERP feedback
Local feedback preparation does not call an AI provider. User-selected ratings and user-supplied comments are prepared in the existing review workspace; non-review drafts can be stored in local checkpoints, which may be removed using the data deletion setting. The optional separate AI workflow continues to require consent. Subject/faculty selectors and CAPTCHA are manual. No feedback is automatically submitted.
