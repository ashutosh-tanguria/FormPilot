# Installed browser regression

Use an isolated Linux X11 desktop with xdotool and a free local debugging port 9543. This suite sends keyboard and mouse events. Never run on a desktop with personal windows. From the repository root run the following.

```sh
npm ci --prefix tools/qa
tools/qa/node_modules/.bin/playwright install chromium
node tools/qa/apps.mjs
node tools/qa/run.mjs
node tools/qa/extra.mjs
```

Set BROWSER to a compatible executable and EXT to the extracted extension folder if needed. A fresh temporary browser profile is used. The supplemental test uses a loopback mock on port 8971 and accepts the test origin prompt in that temporary profile. The native prompt depends on OS, language and focus. The ERP URL is fulfilled from local HTML. Test artifacts replace matching evidence files. Firefox and live smoke checks are separately documented. Earlier Python harnesses under firefox/tests target 0.x.

## 1.1 checks

Use an isolated X11 display. Set BROWSER to a Chrome for Testing executable when the pinned Playwright browser is absent. Run run.mjs and extra.mjs serially on a display. QA_PORT and QA_OUT (directory with trailing slash) can isolate core runs. The extra suite includes sanitized snapshots, a loopback provider, cancellation, navigation and user-edit races. operations.mjs runs actual modules with a simulated extension bridge and provider. public.mjs checks public pages without writing. offline.mjs blocks traffic after page load before exercising synthetic writes and undo on two public examples. The public URLs and DOM can change.

For firefox.mjs, use an isolated 1440 × 1000 Xvfb display with X11 GTK, Python Gdk 3, xdotool and geckodriver on 4568. Set FIREFOX if needed. The script temporarily installs the unpacked extension and uses fixed coordinates for the observed Linux layout. retail.mjs attempts local Chrome developer-mode installation via its native folder picker. These scripts must never run on a personal desktop.
