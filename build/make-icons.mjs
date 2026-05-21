// Renders renderer/public/lucy-mark.svg into all the raster icon files that
// electron-builder needs (Windows .ico + macOS .icns + Linux PNG set).
//
// Run: node build/make-icons.mjs
// Or:  npm run build:icons (which also wires this into the full build chain)

import sharp from 'sharp';
import pngToIco from 'png-to-ico';
import { promises as fs } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1'), '..');
const SVG = path.join(ROOT, 'renderer', 'public', 'lucy-mark.svg');
const OUT = path.join(ROOT, 'build', 'icons');
const WIN = path.join(OUT, 'win');
const PNG = path.join(OUT, 'png');
const MAC = path.join(OUT, 'mac');

const SIZES = [16, 24, 32, 48, 64, 128, 256, 512, 1024];
const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];  // standard sizes for .ico

async function ensure(dir) { await fs.mkdir(dir, { recursive: true }); }

async function main() {
  await Promise.all([ensure(WIN), ensure(PNG), ensure(MAC)]);
  const svg = await fs.readFile(SVG);

  // Generate the PNG set, keeping each size's buffer in memory so we can
  // pack them into the .ico without re-reading.
  const buffers = {};
  for (const size of SIZES) {
    const buf = await sharp(svg, { density: 600 })
      .resize(size, size)
      .png({ compressionLevel: 9 })
      .toBuffer();
    buffers[size] = buf;
    await fs.writeFile(path.join(PNG, `${size}x${size}.png`), buf);
    console.log(`✓ ${size}x${size}.png`);
  }

  // Windows .ico — pack multiple resolutions
  const ico = await pngToIco(ICO_SIZES.map((s) => buffers[s]));
  await fs.writeFile(path.join(WIN, 'icon.ico'), ico);
  console.log(`✓ win/icon.ico (${ICO_SIZES.length} sizes packed)`);

  // macOS .icns — electron-builder accepts a 1024x1024 PNG named icon.png in
  // a directory and it'll generate the .icns at build time. Drop the largest
  // PNG into the mac/ dir as icon.png.
  await fs.writeFile(path.join(MAC, 'icon.png'), buffers[1024]);
  console.log(`✓ mac/icon.png (1024x1024 — electron-builder converts to .icns)`);

  // Linux uses the PNG set directly.
  console.log('\nAll icons generated under build/icons/');
}

main().catch((err) => {
  console.error('Icon generation failed:', err);
  process.exit(1);
});
