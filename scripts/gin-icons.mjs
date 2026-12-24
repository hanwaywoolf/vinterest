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
  // The phone app's icons and launch screens (docs/ginterest-store.md), copied in by scripts/native.mjs --gin.
  const { rgbPng, ANDROID_DENSITIES, ANDROID_SPLASH } = await import('./app-icons.mjs');
  const BG = '#0a0f0e', mark = svg.slice(svg.indexOf('<g '), svg.lastIndexOf('</svg>'));
  const wrap = (inner, w, h, vb = '0 0 512 512') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}">${inner}</svg>`;
  const shot = async (markup, w, h, file, { alpha = false, rgb = false } = {}) => {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block}</style>${markup}`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (rgb) { // the App Store refuses an icon with an alpha channel: the pixels are written back as plain RGB
      const b64 = await page.evaluate(async ({ markup, w, h }) => { const img = new Image(); img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(markup))); await img.decode();
        const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; let s = ''; for (let i = 0; i < d.length; i += 32768) s += String.fromCharCode.apply(null, d.subarray(i, i + 32768)); return btoa(s); }, { markup, w, h });
      fs.writeFileSync(file, rgbPng(w, h, Buffer.from(b64, 'base64')));
    } else fs.writeFileSync(file, await page.screenshot({ type: 'png', omitBackground: alpha }));
    console.log(`  ${path.relative(ROOT, file)}`); await page.close();
  };
  const square = wrap(`<rect width="512" height="512" fill="${BG}"/>${mark}`, 1024, 1024);
  const splash = (w, h) => { const k = Math.min(w, h) / 512 * 0.42; return wrap(`<rect width="${w}" height="${h}" fill="${BG}"/><g transform="translate(${w / 2 - 256 * k} ${h / 2 - 256 * k}) scale(${k})">${mark}</g>`, w, h, `0 0 ${w} ${h}`); };
  const IOS = path.join(ROOT, 'gin/native/ios'), AND = path.join(ROOT, 'gin/native/android');
  await shot(square, 1024, 1024, path.join(IOS, 'AppIcon-1024.png'), { rgb: true });
  await shot(splash(2732, 2732), 2732, 2732, path.join(IOS, 'splash-2732.png'));
  for (const [d, x] of Object.entries(ANDROID_DENSITIES)) {
    await shot(wrap(`<rect width="512" height="512" fill="${BG}"/>${mark}`, 48 * x, 48 * x), 48 * x, 48 * x, path.join(AND, `ic_launcher-${d}.png`));
    await shot(wrap(`<circle cx="256" cy="256" r="256" fill="${BG}"/>${mark}`, 48 * x, 48 * x), 48 * x, 48 * x, path.join(AND, `ic_launcher_round-${d}.png`), { alpha: true });
    // The adaptive icon's foreground: launchers show the middle two thirds, so the mark sits on a canvas half as big again.
    await shot(wrap(mark, 108 * x, 108 * x, '-128 -128 768 768'), 108 * x, 108 * x, path.join(AND, `ic_launcher_foreground-${d}.png`), { alpha: true });
    const [w, h] = ANDROID_SPLASH[d];
    await shot(splash(w, h), w, h, path.join(AND, `splash-port-${d}.png`)); await shot(splash(h, w), h, w, path.join(AND, `splash-land-${d}.png`));
  }
  await shot(wrap(`<rect width="512" height="512" fill="${BG}"/>${mark}`, 512, 512), 512, 512, path.join(AND, 'play-icon-512.png'));
} finally { await browser.close(); }
