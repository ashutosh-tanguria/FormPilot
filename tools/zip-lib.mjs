/* Shared deterministic ZIP helpers. */
import {readdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {deflateRawSync} from 'node:zlib';

export async function tree(folder, base = folder) {
  const rows = [];
  for (const e of await readdir(folder, {withFileTypes: true})) {
    if (e.name.startsWith('.') || e.name === 'node_modules' || e.name === 'dist' || e.name === 'release') continue;
    const full = join(folder, e.name);
    if (e.isDirectory()) rows.push(...await tree(full, base));
    else if (e.isFile()) rows.push(full.slice(base.length + 1).replace(/\\/g, '/'));
  }
  return rows.sort();
}

const table = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let x = i;
  for (let j = 0; j < 8; j++) x = (x & 1) ? (0xEDB88320 ^ (x >>> 1)) : (x >>> 1);
  table[i] = x >>> 0;
}
function crc32(bytes) {
  let n = 0xffffffff;
  for (const b of bytes) n = table[(n ^ b) & 255] ^ (n >>> 8);
  return (n ^ 0xffffffff) >>> 0;
}

export async function zip(output, base, files, prefix = '') {
  const loc = [], central = [];
  let offset = 0;
  for (const name of files) {
    const bytes = await readFile(join(base, name));
    const packed = deflateRawSync(bytes, {level: 9});
    const path = Buffer.from(prefix + name);
    const crc = crc32(bytes);

    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(20, 4);
    head.writeUInt16LE(0x800, 6);
    head.writeUInt16LE(8, 8);
    head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(packed.length, 18);
    head.writeUInt32LE(bytes.length, 22);
    head.writeUInt16LE(path.length, 26);
    const part = Buffer.concat([head, path, packed]);
    loc.push(part);

    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(20, 4);
    c.writeUInt16LE(20, 6);
    c.writeUInt16LE(0x800, 8);
    c.writeUInt16LE(8, 10);
    c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(packed.length, 20);
    c.writeUInt32LE(bytes.length, 24);
    c.writeUInt16LE(path.length, 28);
    c.writeUInt32LE(offset, 42);
    central.push(Buffer.concat([c, path]));
    offset += part.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);

  await writeFile(output, Buffer.concat([...loc, directory, end]));
  console.log(`Packaged ${output} with ${files.length} files`);
}

