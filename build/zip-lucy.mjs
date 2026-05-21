// Zips the win-unpacked Lucy build into a single payload the custom installer
// can extract at install time.
//
// Inputs:   release/win-unpacked/        (produced by `npm run build:lucy-dir`)
// Output:   installer/resources/lucy-payload.zip
//
// Uses adm-zip — pure JS, no native bindings, no shell-out. Cross-platform.

import AdmZip from 'adm-zip';
import { promises as fs } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1'), '..');
const SRC = path.join(ROOT, 'release', 'win-unpacked');
const OUT_DIR = path.join(ROOT, 'installer', 'resources');
const OUT = path.join(OUT_DIR, 'lucy-payload.zip');

async function ensureSrc() {
  try {
    const s = await fs.stat(SRC);
    if (!s.isDirectory()) throw new Error(`${SRC} is not a directory`);
  } catch {
    console.error(`✗ ${SRC} does not exist. Run \`npm run build:lucy-dir\` first.`);
    process.exit(1);
  }
}

async function main() {
  await ensureSrc();
  await fs.mkdir(OUT_DIR, { recursive: true });
  try { await fs.unlink(OUT); } catch { /* file may not exist */ }

  const start = Date.now();
  const zip = new AdmZip();
  zip.addLocalFolder(SRC);
  zip.writeZip(OUT);

  const stats = await fs.stat(OUT);
  const sizeMb = (stats.size / (1024 * 1024)).toFixed(1);
  const took = ((Date.now() - start) / 1000).toFixed(1);
  console.log(`✓ packaged ${SRC}`);
  console.log(`  → ${OUT}`);
  console.log(`  ${sizeMb} MB in ${took}s`);
}

main().catch((err) => {
  console.error('zip-lucy failed:', err);
  process.exit(1);
});
