/**
 * Generates every app icon / splash PNG from the Saff mark (three arches shoulder to shoulder).
 * Run: node scripts/generate-brand-assets.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = (f) => path.join(root, 'assets', 'images', f);

const GREEN = '#0B7A4F';
// Option 2, "Shoulder to shoulder": three arches in a row, the middle one taller.
const LEFT = 'M12 88 V60 C12 49 17 43 24 38 C31 43 36 49 36 60 V88 Z';
const CENTER = 'M38 88 V50 C38 36 43 28 50 21 C57 28 62 36 62 50 V88 Z';
const RIGHT = 'M64 88 V60 C64 49 69 43 76 38 C83 43 88 49 88 60 V88 Z';
const SIDE = 0.55;

/** The mark inside a 100×100 box, scaled to `size` and centred on a `canvas`. */
function markSvg({ canvas, size, background = null, color = '#FFFFFF', sides = true, side = SIDE }) {
  const offset = (canvas - size) / 2;
  const scale = size / 100;
  const body = `${sides ? `<path d="${LEFT}" fill="${color}" fill-opacity="${side}"/>` : ''}<path d="${CENTER}" fill="${color}"/>${sides ? `<path d="${RIGHT}" fill="${color}" fill-opacity="${side}"/>` : ''}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas}" height="${canvas}" viewBox="0 0 ${canvas} ${canvas}">
  ${background ? `<rect width="${canvas}" height="${canvas}" fill="${background}"/>` : ''}
  <g transform="translate(${offset} ${offset}) scale(${scale})">${body}</g>
</svg>`;
}

async function png(svg, file, size) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(out(file));
  console.log('wrote', file);
}

await mkdir(path.join(root, 'assets', 'images'), { recursive: true });
await mkdir(path.join(root, 'assets', 'brand'), { recursive: true });

// iOS / store icon: full-bleed green, the OS rounds the corners.
await png(markSvg({ canvas: 1024, size: 700, background: GREEN }), 'icon.png', 1024);
// Android adaptive icon: mark inside the 66% safe zone, background separate.
await png(markSvg({ canvas: 1024, size: 560 }), 'android-icon-foreground.png', 1024);
await png(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" fill="${GREEN}"/></svg>`, 'android-icon-background.png', 1024);
// Android 13 themed icon: single colour (side arches lighter).
await png(markSvg({ canvas: 1024, size: 560, side: 0.6 }), 'android-icon-monochrome.png', 1024);
// Splash: the centre arch alone. The launch intro then raises the side arches beside it.
await png(markSvg({ canvas: 1024, size: 1024, sides: false }), 'splash-icon.png', 1024);
await png(markSvg({ canvas: 64, size: 50, background: GREEN }), 'favicon.png', 64);

// Source SVG for designers / the website.
await writeFile(path.join(root, 'assets', 'brand', 'saff-mark.svg'), markSvg({ canvas: 100, size: 100, color: GREEN }));
console.log('wrote brand/saff-mark.svg');
