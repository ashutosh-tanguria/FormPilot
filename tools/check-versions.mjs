/* Fails if any version string differs from ./VERSION, or if shared code differs between chrome-edge/ and firefox/src/.
   Usage: node tools/check-versions.mjs */
import {readFile} from 'node:fs/promises';
import {tree} from './zip-lib.mjs';
const root = new URL('../', import.meta.url);
const read = async p => readFile(new URL(p, root), 'utf8');
const want = (await read('VERSION')).trim();
const checks = [
  ['chrome-edge/manifest.json', async () => JSON.parse(await read('chrome-edge/manifest.json')).version],
  ['firefox/src/manifest.json', async () => JSON.parse(await read('firefox/src/manifest.json')).version],
  ['firefox/package.json', async () => JSON.parse(await read('firefox/package.json')).version],
  ['framework/package.json', async () => JSON.parse(await read('framework/package.json')).version]
];
let bad = 0;
for (const [name, get] of checks) {
  const got = await get();
  const ok = got === want;
  if (!ok) bad++;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}: ${got} (want ${want})`);
}

/* Parity: every file except manifest.json must be byte-identical in both browser folders. */
const dir = p => new URL(p, root).pathname;
const a = await tree(dir('chrome-edge'));
const b = await tree(dir('firefox/src'));
const names = [...new Set([...a, ...b])].sort();
for (const n of names) {
  if (n === 'manifest.json') continue;
  let ok = a.includes(n) && b.includes(n);
  if (ok) {
    const [x, y] = await Promise.all([readFile(new URL('chrome-edge/' + n, root)), readFile(new URL('firefox/src/' + n, root))]);
    ok = x.equals(y);
  }
  if (!ok) bad++;
  if (!ok) console.log(`FAIL parity ${n}: differs between chrome-edge/ and firefox/src/`);
}
if (!bad) console.log(`OK   parity: ${names.length - 1} shared files identical in chrome-edge/ and firefox/src/`);
process.exit(bad ? 1 : 0);
