# Firefox desktop release candidate — v0.2.0

**Status: unsigned engineering preview; not AMO-approved or verified in an installed Firefox runtime.** The minimum target is Firefox desktop 140.0. Firefox Android is not declared. The separate Chromium package retains a service worker; Firefox uses an event background script. Browser APIs use `browser` on Firefox and `chrome` on Chromium. The Firefox extension ID is `formpilot@ashutosh-tanguria` (chosen for this release; confirm availability before first signing and keep it stable thereafter).

## Temporary installation
1. Open Firefox and go to `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and choose the supplied Firefox ZIP, or extract it and choose `manifest.json`.
3. Pin FormPilot. Open its settings, create a profile, enter a provider model and API key manually, and click Save to grant the provider origin. Enable Firefox AI data permissions only if you want external AI generation. The local exact-fact feature does not require a provider or that grant.
4. Open a permitted form page, invoke FormPilot from the toolbar, open the workspace, scan, generate/review and apply. Never submit merely to test. Temporary installation is removed when Firefox restarts.

## AMO submission steps
- Create a listing at https://addons.mozilla.org/developers/addon/submit/ and select the listed distribution channel. Upload the **Firefox** ZIP, not the source ZIP or Chromium ZIP. Do not publish the preview before the gates below pass.
- Suggested name: FormPilot — AI Form Assistant. Short description: Review and fill online forms with your personal context and your own AI provider. No automatic submission.
- Provide docs/PRIVACY.md as the basis of the published privacy policy; disclose external provider processing, voluntary data consent, user data deletion and optional support. Check that the policy is hosted at a publicly accessible URL. No claims of universal site coverage.
- The source of the shipped JavaScript is unminified; `python3 build.py` creates both packages without third-party downloads. If AMO requests source, provide the source ZIP and explain the optional TypeScript graph is experimental and not used in these builds.
- Mozilla must sign a permanent Firefox install. This ZIP is not signed. The developer account, signing, listing assets and reviewer approval are outside this build.

## Manual verification gates before release
- Run Firefox 140+ and current stable on Ubuntu, Windows and macOS. Run the toolbar flow through an actual installed temporary extension, test activeTab after switching to the workspace, same-origin frames, denied frames, navigation, background suspension, permission revocation, CSP, dark mode, keyboard use, and temporary reinstall. Check browser console for errors.
- Test exact local facts, API grant/denial, revocation, synthetic provider test, then a small real AI request with dummy context and a user-owned key. Verify API keys never appear in page or exported data, and no requests occur before consent. Verify Firefox built-in consent prompt and each declared category with AMO review guidance. Real site data can contain sensitive material: avoid supplying it unless necessary.
- Test safe non-submitting forms on each intended website, including Google Forms and LinkedIn. Verify UI controls and rollback for native fields and custom widgets. Unsupported controls must remain manual. Run stress fixtures and check performance.
- Verify support link opens only when clicked. Validate ZIP using Mozilla web-ext lint (`npx web-ext lint --source-dir <extracted-firefox-directory>`) on a network-enabled developer machine. Resolve every error. No web-ext lint or signing was performed in the build environment.

References: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/background ; https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/ ; https://extensionworkshop.com/documentation/publish/add-on-policies/ .
