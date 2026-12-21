// Ginterest's home-screen icons (npm run gin:icons): gin/icon.svg (written by scripts/gin-logo.py) drawn by Chrome into
// gin/icons/: 192 and 512 for the manifest (also used as maskable: the mark sits inside the safe middle) and 180 for an
// iPhone's home screen. Committed; the build copies them.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const svg = fs.readFileSync(path.join(ROOT, 'gin/icon.svg'), 'utf8');
const browser = await chromium.launch(process.env.PW_EXE ? { executablePath: process.env.PW_EXE } : {});
try {
  for (const size of [512, 192, 180]) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await page.setContent(`<style>html,body{margin:0;background:#0a0f0e}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
    const file = path.join(ROOT, 'gin/icons', size === 180 ? 'apple-touch-icon.png' : `icon-${size}.png`);
    fs.writeFileSync(file, await page.screenshot({ type: 'png' }));
    console.log(`  ${path.relative(ROOT, file)}`);
    await page.close();
  }
} finally { await browser.close(); }
