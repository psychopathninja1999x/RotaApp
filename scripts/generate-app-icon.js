#!/usr/bin/env node
/**
 * Generates a centered app icon (icon-foreground.png) from logo.png.
 * The logo is scaled to fit in the safe zone (~66%) so it doesn't overflow
 * the circular/masked app icon on the home screen.
 * Run: node scripts/generate-app-icon.js
 */
const path = require('path');
const fs = require('fs');

const root = path.resolve(__dirname, '..');
const logoPath = path.join(root, 'assets', 'images', 'logo.png');
const outPath = path.join(root, 'assets', 'images', 'icon-foreground.png');

const SIZE = 1024;
const SAFE_ZONE = 0.66; // logo fits in center 66% (Android adaptive icon safe zone)
const MAX_LOGO = Math.round(SIZE * SAFE_ZONE);

async function main() {
  if (!fs.existsSync(logoPath)) {
    console.error('Logo not found at', logoPath);
    process.exit(1);
  }
  let sharp;
  try {
    sharp = require('sharp');
  } catch {
    console.error('Run: npm install --save-dev sharp');
    process.exit(1);
  }

  const dir = path.dirname(outPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const image = sharp(logoPath);
  const meta = await image.metadata();
  const w = meta.width || 1;
  const h = meta.height || 1;
  const scale = Math.min(MAX_LOGO / w, MAX_LOGO / h, 1);
  const newW = Math.round(w * scale);
  const newH = Math.round(h * scale);
  const left = Math.round((SIZE - newW) / 2);
  const top = Math.round((SIZE - newH) / 2);

  const resizedLogo = await image.resize(newW, newH).toBuffer();

  await sharp({
    create: {
      width: SIZE,
      height: SIZE,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: resizedLogo, left, top }])
    .png()
    .toFile(outPath);

  console.log('Generated', outPath);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
