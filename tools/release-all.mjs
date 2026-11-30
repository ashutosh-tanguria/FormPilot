/* One-command release: check versions, run tests, zip Chromium + Firefox + full source into releases/<version>/.
   Usage (from project root): node tools/release-all.mjs   (no npm install needed) */
import {execFileSync} from 'node:child_process';
import {readFile, mkdir, readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join, resolve} from 'node:path';
import {tree, zip} from './zip-lib.mjs';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const run = (cmd, args, cwd = root) => execFileSync(cmd, args, {cwd, stdio: 'inherit'});
const version = (await readFile(join(root, 'VERSION'), 'utf8')).trim();

run(process.execPath, ['tools/check-versions.mjs']);
const ff = join(root, 'firefox');
run(process.execPath, ['--test', ...(await readdir(join(ff, 'tests'))).filter(f => f.endsWith('.test.js')).map(f => 'tests/' + f)], ff);

const out = join(root, 'releases', version);
await mkdir(out, {recursive: true});
const chromeDir = join(root, 'chrome-edge');
await zip(join(out, `FormPilot-Chromium-${version}.zip`), chromeDir, await tree(chromeDir));
const ffSrc = join(ff, 'src');
await zip(join(out, `FormPilot-Firefox-${version}.zip`), ffSrc, await tree(ffSrc));
const sourceFiles = (await tree(root)).filter(f => !f.startsWith('releases/'));
await zip(join(out, `FormPilot-CrossBrowser-Source-${version}.zip`), root, sourceFiles, 'FormPilot/');
console.log(`\nRelease files in ${out}`);
