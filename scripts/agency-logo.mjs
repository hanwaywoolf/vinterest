// Vinterest Agency's logo as files (npm run agency:logo), for email, decks and the website: the app's own logo
// (SellerLogo in seller-screens.jsx) drawn large by the built app and saved with a clear background, so the files can't
// drift from the screen. Run after `npm run build`. Writes seller/brand/:
//   vinterest-agency-on-dark.png / -on-light.png   the logo, 2400px wide, for a dark and a light background
//   vinterest-agency-on-dark@1x.png / -on-light@1x.png   the same at 600px
//   vinterest-agency-on-dark.svg / -on-light.svg   the large picture in an SVG wrapper, for tools that want one
// The mark is Vinterest's logo.png, a picture, so the SVGs hold a picture, not outlines.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'seller/brand'), PORT = 4188, WIDE = 2400, SMALL = 600;
if (!fs.existsSync(path.join(ROOT, 'dist/agency/index.html'))) { console.error('Run `npm run build` first.'); process.exit(1); }

const srv = spawn('node', ['scripts/serve.mjs', 'dist', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 900));
const browser = await chromium.launch(process.env.PW_EXE ? { executablePath: process.env.PW_EXE } : {});
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
  await page.goto(`http://localhost:${PORT}/agency/`);
  await page.waitForSelector('[data-testid=seller-logo]');
  await page.evaluate(() => document.fonts.ready);
  for (const tone of ['dark', 'light']) {
    // The page is replaced by the logo alone, at a size whose picture comes out WIDE across.
    const w = await page.evaluate((dark) => {
      document.documentElement.style.background = 'transparent'; document.body.style.background = 'transparent';
      const old = document.getElementById('logo-stage'); if (old) old.remove();
      document.getElementById('root').style.display = 'none';
      const el = document.createElement('div'); el.id = 'logo-stage'; el.style.cssText = 'position:fixed;left:0;top:0;padding:0;background:transparent;display:inline-block';
      document.body.appendChild(el);
      ReactDOM.flushSync(() => ReactDOM.createRoot(el).render(React.createElement(DeckTheme.Provider, { value: dark ? _S_FLAT : _DECK_LIGHT }, React.createElement(SellerLogo, { size: 300 }))));
      return el.getBoundingClientRect().width;
    }, tone === 'dark');
    await page.waitForFunction(() => { const i = document.querySelector('#logo-stage img'); return i && i.complete && i.naturalWidth > 0; });
    const big = path.join(OUT, `vinterest-agency-on-${tone}.png`);
    const shot = await page.locator('#logo-stage').screenshot({ omitBackground: true });
    // Scale to the two widths on a canvas, so both are exact.
    for (const [width, file] of [[WIDE, big], [SMALL, path.join(OUT, `vinterest-agency-on-${tone}@1x.png`)]]) {
      const data = await page.evaluate(async ({ b64, width }) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
        const c = document.createElement('canvas'); c.width = width; c.height = Math.round(width * img.height / img.width);
        const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); return { png: c.toDataURL('image/png').split(',')[1], h: c.height }; }, { b64: shot.toString('base64'), width });
      fs.writeFileSync(file, Buffer.from(data.png, 'base64'));
      if (width === WIDE) fs.writeFileSync(path.join(OUT, `vinterest-agency-on-${tone}.svg`),
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDE} ${data.h}" width="${WIDE}" height="${data.h}" role="img" aria-label="Vinterest Agency"><image width="${WIDE}" height="${data.h}" href="data:image/png;base64,${data.png}"/></svg>\n`);
      console.log(`  ${path.relative(ROOT, file)} ${width}x${data.h}`);
    }
    void w;
  }
} finally { await browser.close(); srv.kill(); }
