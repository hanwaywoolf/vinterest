// Vinterest Agency's home-screen icons (npm run agency:icons): seller/icon.svg drawn by Chrome with the app's own
// Poppins (dist/fonts, so run `npm run build` first) into seller/icons/: 192 and 512 for the manifest (also used as
// maskable, the mark sits inside the safe middle), and 180 for an iPhone's home screen. Committed; the build copies them.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fonts = path.join(ROOT, 'dist/fonts');
if (!fs.existsSync(fonts)) { console.error('Run `npm run build` first.'); process.exit(1); }
const font = fs.readdirSync(fonts).find((f) => /poppins-latin-700-normal\.woff2$/.test(f));
const svg = fs.readFileSync(path.join(ROOT, 'seller/icon.svg'), 'utf8');
const browser = await chromium.launch(process.env.PW_EXE ? { executablePath: process.env.PW_EXE } : {});
try {
  for (const size of [512, 192, 180]) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    const b64 = fs.readFileSync(path.join(fonts, font)).toString('base64');
    await page.setContent(`<style>@font-face{font-family:Poppins;font-weight:700;src:url(data:font/woff2;base64,${b64}) format('woff2')}html,body{margin:0;background:#000}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
    await page.evaluate(() => document.fonts.ready);
    const file = path.join(ROOT, 'seller/icons', size === 180 ? 'apple-touch-icon.png' : `icon-${size}.png`);
    fs.writeFileSync(file, await page.screenshot({ type: 'png', omitBackground: false }));
    console.log(`  ${path.relative(ROOT, file)}`);
    await page.close();
  }
} finally { await browser.close(); }
