// Retakes the Vinterest Agency website's pictures from the app itself. Run with `npm run site:agency:shots`
// (it builds the site first), after the app's screens or the invented data change.
//
// Every picture is a part of a real screen of the app (docs/seller.md), bundled by scripts/site-agency.mjs on the
// site's invented restaurant and portfolio (site/agency/demo/) and opened here in a browser: nothing is drawn by
// hand. Each is saved at two device pixels to one as site/agency/img/<name>.jpg with a half-size copy
// (<name>-1x.jpg), and its size goes into img/sizes.json, which the build writes into the page;
// tests/agency-site.spec.js fails if a picture and its size disagree.
//
// The pictures are parts of a screen, without the app's header, and leave out the line that says who wrote the
// brief (the site's was written by hand: docs/agency-site-setup.md). One picture needs an answer from Vinny (Ask Vinny): its words are written below, never
// fetched, as the Teams site's Vinny pictures are, so taking pictures costs nothing and makes no call.
//
//   node scripts/site-agency-shots.mjs [name …]     retake only the named pictures
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build, OUT } from './site-agency.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const IMG = path.join(ROOT, 'site/agency/img');
const PORT = 4191, W = 1280, H = 5200;
const only = process.argv.slice(2);

// The question the Ask Vinny picture asks, and the answer it shows.
const ASK = {
  q: 'They say tawny Port is too sweet for their guests. What do I say?',
  a: "It is sweet, and that's the point of it: a dessert as rich as your budino makes a dry wine taste thin and sour. A tawny is sweet in a nutty, dried-fruit way, closer to toffee than to syrup, and a 2oz pour is three sips. Pour it only with the two dark desserts and let the guest decide.",
};

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json' };
function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = path.join(OUT, decodeURIComponent(req.url.split('?')[0])); if (p.endsWith(path.sep)) p += 'index.html';
      if (!p.startsWith(OUT)) { res.writeHead(403); res.end(); return; }
      fs.readFile(p, (err, body) => { if (err) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); res.end(body); });
    }).listen(PORT, () => resolve(srv));
  });
}

// The pictures. Each opens a tab, does what a rep would, and says which part of the screen to keep:
// `of` the elements whose box it is (the smallest box round them all), `from`/`to` to start or stop at the top of an
// element (`lift` pixels above it, to take in or leave out its heading), `max` the tallest it may be in CSS pixels.
const SHOTS = [
  { name: 'brief', tab: 'brief', fold: 'seller-how', of: ['seller-kpi-open:parent', 'seller-lead', 'seller-ours', 'seller-how'] },
  { name: 'openings', tab: 'brief', of: ['seller-openings'], max: 930 },
  { name: 'shortlist', tab: 'shortlist', click: 'seller-all-summary', of: ['seller-shortlist'], max: 1046 },
  { name: 'pitch', tab: 'shortlist', of: ['seller-bottle'], to: 'seller-pairing', lift: 58 },
  { name: 'dishes', tab: 'shortlist', nth: 1, full: true, of: ['seller-bottle'], from: 'seller-pairing', lift: 50, max: 960 },
  { name: 'bring', tab: 'bring', of: ['seller-bring'], max: 660 },
  { name: 'ruled', tab: 'catalogue', click: 'seller-filter-out', of: ['seller-catalogue'], max: 720 },
  { name: 'sheet', tab: 'sheet', of: ['seller-paper'], max: 800 },
  { name: 'card', tab: 'shortlist', open: 1, of: ['seller-card'], max: 1060 },
  { name: 'ask', tab: 'shortlist', ask: true, of: ['seller-ask'] },
];

async function main() {
  await build({ lenient: true });
  fs.mkdirSync(IMG, { recursive: true });
  const srv = await serve();
  const browser = await chromium.launch(fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
  const sizesFile = path.join(IMG, 'sizes.json'), sizes = fs.existsSync(sizesFile) ? JSON.parse(fs.readFileSync(sizesFile, 'utf8')) : {};
  try {
    for (const s of SHOTS.filter((x) => !only.length || only.includes(x.name))) {
      const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
      const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
      // Vinny's answer for the Ask picture: the words above, in the shape the app expects from its call.
      await page.addInitScript((ask) => { window.__ASK = ask; }, ASK);
      await page.goto(`http://localhost:${PORT}/app/`);
      await page.waitForSelector('[data-testid=seller-root]');
      await page.evaluate(() => { window.claude = { complete: () => new Promise((r) => setTimeout(() => r(JSON.stringify({ answer: window.__ASK.a, note: '' })), 150)) }; });
      await page.evaluate(() => document.fonts.ready);
      await page.click(`[data-testid=seller-tab-${s.tab}]`);
      if (s.fold) await page.locator(`[data-testid=${s.fold}] [data-testid=seller-fold]`).first().click(); // a card folded to its line, as a rep can
      if (s.click) await page.click(`[data-testid=${s.click}]`);
      if (s.full) await page.locator('[data-testid=seller-bottle]').nth(s.nth || 0).locator('[data-testid=seller-view-full]').click();
      if (s.open != null) await page.locator('[data-testid=seller-bottle-name]').nth(s.open).click();
      if (s.ask) { await page.click('[data-testid=seller-ask-open]'); await page.fill('[data-testid=seller-ask-box]', ASK.q); await page.press('[data-testid=seller-ask-box]', 'Enter'); await page.waitForSelector('[data-testid=seller-ask-a]'); }
      await page.waitForTimeout(500);
      const box = await page.evaluate(({ s }) => {
        const pick = (spec, root) => { const [id, how] = spec.split(':'), all = [...(root || document).querySelectorAll(`[data-testid=${id}]`)]; let el = how === 'last' ? all[all.length - 1] : all[0]; if (!el) return null;
          if (how === 'parent') el = el.parentElement;
          return el; };
        const scope = s.of[0] === 'seller-bottle' ? document.querySelectorAll('[data-testid=seller-bottle]')[s.nth || 0] : null;
        const els = s.of.map((x) => (x === 'seller-bottle' ? scope : pick(x))).filter(Boolean); if (!els.length) return null;
        const rs = els.map((e) => e.getBoundingClientRect()); let x0 = Math.min(...rs.map((r) => r.left)), y0 = Math.min(...rs.map((r) => r.top)), x1 = Math.max(...rs.map((r) => r.right)), y1 = Math.max(...rs.map((r) => r.bottom));
        if (s.from) { const e = pick(s.from, scope); if (e) y0 = e.getBoundingClientRect().top - (s.lift || 0); }
        if (s.to) { const e = pick(s.to, scope); if (e) y1 = e.getBoundingClientRect().top - (s.lift || 0); }
        if (s.max) y1 = Math.min(y1, y0 + s.max);
        return { x: Math.round(x0), y: Math.round(y0), width: Math.round(x1 - x0), height: Math.round(y1 - y0) };
      }, { s });
      if (!box || box.width < 50 || box.height < 50) throw new Error(`site-agency-shots: nothing to take for "${s.name}" (${JSON.stringify(box)}); the app's screens have changed`);
      if (errors.length) throw new Error(`site-agency-shots: "${s.name}": ${errors[0]}`);
      const file = path.join(IMG, `${s.name}.jpg`);
      await page.screenshot({ path: file, clip: box, type: 'jpeg', quality: 84 });
      // The half-size copy, for a screen with one device pixel to a CSS pixel.
      const half = await page.evaluate(async ({ b64, w, h }) => { const img = new Image(); img.src = 'data:image/jpeg;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h); return c.toDataURL('image/jpeg', 0.84).split(',')[1]; },
        { b64: fs.readFileSync(file).toString('base64'), w: box.width, h: box.height });
      fs.writeFileSync(path.join(IMG, `${s.name}-1x.jpg`), Buffer.from(half, 'base64'));
      sizes[s.name] = { w: box.width * 2, h: box.height * 2 };
      console.log(`  ${s.name}.jpg ${box.width * 2}x${box.height * 2} (${(fs.statSync(file).size / 1024).toFixed(0)} KB)`);
      await page.close();
    }
  } finally { await browser.close(); srv.close(); }
  fs.writeFileSync(sizesFile, JSON.stringify(sizes, null, 1) + '\n');
}

main().catch((err) => { console.error(err.message || err); process.exit(1); });
