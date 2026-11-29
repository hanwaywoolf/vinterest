// Retakes the Vinterest Agency website's pictures from the app itself, and reads out the facts the page shows in
// its own type. Run with `npm run site:agency:shots` (it builds the site first), after the app's screens or the
// invented data change.
//
// The pictures are the app's real screens (docs/seller.md), bundled by scripts/site-agency.mjs on the site's
// invented restaurant and portfolio (site/agency/demo/) and opened here in a browser at a laptop's size: each is
// the whole page as a rep sees it, from its top to its foot, never a part cut out of one, so the site's console can
// scroll it. Each is saved at two device pixels to one as
// site/agency/img/<name>.jpg with a half-size copy (<name>-1x.jpg), and its size goes into img/sizes.json.
//
// img/facts.json is what the page writes large in its own type: the gaps the engine found, the shortlist with its
// fit scores, and the figures on the Brief and What to bring. They are read from the engine and the screens here,
// never typed into the page, so they can't differ from the pictures; tests/agency-site.spec.js fails if they do.
//
// The line on the Brief that says who wrote it is hidden (the site's brief was written by hand:
// docs/agency-site-setup.md). One picture needs an answer from Vinny (Ask Vinny): its words are written below,
// never fetched, as the Teams site's Vinny pictures are, so taking pictures costs nothing and makes no call.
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
const PORT = 4191, W = 1280, H = 800;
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

// The pictures. Each opens a tab and does what a rep would. A page is taken whole, top to bottom (the window is made
// as tall as the page), so the site's console can scroll it; `fixed` keeps the window a laptop's height, for a panel
// pinned to its corner. `marks` records how far down the page an element starts, for a link that scrolls there.
const TALLEST = 7000;
const SHOTS = [
  { name: 'brief', tab: 'brief', marks: { openings: 'seller-openings' } },
  { name: 'shortlist', tab: 'shortlist' },
  { name: 'bring', tab: 'bring' },
  { name: 'catalogue', tab: 'catalogue' },
  { name: 'sheet', tab: 'sheet' },
  { name: 'card', tab: 'shortlist', click: 'seller-all-summary', open: 1, within: 'seller-card-layer' },
  { name: 'ask', tab: 'shortlist', click: 'seller-all-summary', ask: true, fixed: true },
];

async function open(browser) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript((ask) => { window.__ASK = ask; }, ASK);
  await page.goto(`http://localhost:${PORT}/app/`);
  await page.waitForSelector('[data-testid=seller-root]');
  // Vinny's answer for the Ask picture: the words above, in the shape the app expects from its call.
  await page.evaluate(() => { window.claude = { complete: () => new Promise((r) => setTimeout(() => r(JSON.stringify({ answer: window.__ASK.a, note: '' })), 150)) }; });
  await page.addStyleTag({ content: '[data-testid=seller-writer]{display:none!important}' });
  await page.evaluate(() => document.fonts.ready);
  return { page, errors };
}

// What the page writes in its own type, from the engine and the screens.
async function facts(browser) {
  const { page } = await open(browser);
  const tiles = (root) => page.evaluate((root) => { const el = document.querySelector(root); return el ? [...el.children].map((c) => [...c.children].map((x) => x.textContent.trim())) : []; }, root);
  await page.click('[data-testid=seller-tab-brief]');
  const out = await page.evaluate(() => {
    const B = SellerMatch.brief(), by = (kind, n) => B.openings.filter((o) => o.kind === kind && (o.wines || []).length).slice(0, n);
    const all = SellerMatch.all(), n = (x) => (Array.isArray(x) ? x.length : x);
    const fitOf = (id) => { const f = all.find((x) => x.item.id === id); return f ? f.score : null; };
    const name = (i) => `${i.producer} ${i.name}`.replace(/\s+/g, ' ');
    const gap = (o) => { const i = o.wines[0].item; return { tag: o.tag, kind: o.kind, title: o.title, fact: o.fact, bring: { name: name(i), score: fitOf(i.id) } }; };
    const picks = [...by('call', 1), ...by('glass', 1), ...by('ladder', 1), ...by('dish', 1), ...by('call', 2).slice(1), ...by('glass', 2).slice(1)];
    return {
      venue: B.venue.name, agency: B.agency.name,
      counts: { openings: n(B.openings), answered: n(B.answered), fits: n(B.fits), ruled: n(B.ruled), listings: all.length, short: B.shortlist.length },
      gaps: picks.map(gap), tags: B.openings.map((o) => o.title),
      // Three pours for a tasting, each with the dish it's set beside and the line said as it's poured.
      pours: ((used) => B.shortlist.slice(1).filter((f) => f.pitch.written && (f.pitch.pairings || []).some((x) => x.why)).filter((f, i) => i % 2 === 0).slice(0, 3).map((f) => { const x = f.pitch.pairings.find((y) => y.why && !used.has(y.dish.id)) || f.pitch.pairings.find((y) => y.why); used.add(x.dish.id); return { id: f.item.id, name: name(f.item), vintage: f.item.vintage || null, score: f.score, bottle: f.landing.bottle, glass: f.landing.glass, dish: x.dish.name, why: x.why }; }))(new Set()),
      fits: B.shortlist.map((f) => ({ score: f.score, word: f.word, name: name(f.item), vintage: f.item.vintage || null, type: f.item.type, answers: (f.primary && f.primary.title) || (f.fills[0] && f.fills[0].title) || '', bottle: f.landing && f.landing.bottle, glass: f.landing && f.landing.glass })),
      say: B.shortlist[0].pitch.say, sayOf: name(B.shortlist[0].item),
    };
  });
  out.kpis = await page.evaluate(() => { const el = document.querySelector('[data-testid=seller-kpi-open]'); return el ? [...el.parentElement.children].map((c) => [...c.children].map((x) => x.textContent.trim())) : []; });
  await page.click('[data-testid=seller-tab-bring]');
  out.bring = await page.evaluate(() => { const el = document.querySelector('[data-testid=seller-bring-count]'); const row = el && (el.closest('[data-testid=seller-bring] > div') || el.parentElement.parentElement); return row ? [...row.children].map((c) => [...c.children].map((x) => x.textContent.trim())) : []; });
  await page.close();
  return out;
}

async function main() {
  await build({ lenient: true });
  fs.mkdirSync(IMG, { recursive: true });
  const srv = await serve();
  const browser = await chromium.launch(fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
  const sizesFile = path.join(IMG, 'sizes.json'), old = fs.existsSync(sizesFile) ? JSON.parse(fs.readFileSync(sizesFile, 'utf8')) : {}, sizes = {};
  for (const s of SHOTS) if (old[s.name]) sizes[s.name] = old[s.name];
  try {
    fs.writeFileSync(path.join(IMG, 'facts.json'), JSON.stringify(await facts(browser), null, 1) + '\n');
    for (const s of SHOTS.filter((x) => !only.length || only.includes(x.name))) {
      const { page, errors } = await open(browser);
      await page.click(`[data-testid=seller-tab-${s.tab}]`);
      if (s.click) await page.click(`[data-testid=${s.click}]`);
      if (s.open != null) await page.locator('[data-testid=seller-bottle-name]').nth(s.open).click();
      if (s.ask) { await page.click('[data-testid=seller-ask-open]'); await page.fill('[data-testid=seller-ask-box]', ASK.q); await page.press('[data-testid=seller-ask-box]', 'Enter'); await page.waitForSelector('[data-testid=seller-ask-a]'); }
      await page.waitForTimeout(400);
      // Make the window as tall as the page, so the picture is the whole page.
      let h = H;
      if (!s.fixed) for (let i = 0; i < 4; i++) {
        const extra = await page.evaluate((within) => { const root = (within && document.querySelector(`[data-testid=${within}]`)) || document.body; return Math.max(0, ...[root, ...root.querySelectorAll('*')].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => e.scrollHeight - e.clientHeight)); }, s.within);
        if (extra < 2) break;
        h = Math.min(TALLEST, h + extra); await page.setViewportSize({ width: W, height: h }); await page.waitForTimeout(350);
      }
      const marks = {};
      for (const [k, id] of Object.entries(s.marks || {})) marks[k] = Math.round(await page.evaluate((id) => document.querySelector(`[data-testid=${id}]`).getBoundingClientRect().top, id));
      await page.waitForTimeout(300);
      if (errors.length) throw new Error(`site-agency-shots: "${s.name}": ${errors[0]}`);
      const file = path.join(IMG, `${s.name}.jpg`);
      await page.screenshot({ path: file, type: 'jpeg', quality: 84 });
      // The half-size copy, for a screen with one device pixel to a CSS pixel.
      const half = await page.evaluate(async ({ b64, w, h }) => { const img = new Image(); img.src = 'data:image/jpeg;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h); return c.toDataURL('image/jpeg', 0.84).split(',')[1]; },
        { b64: fs.readFileSync(file).toString('base64'), w: W, h });
      fs.writeFileSync(path.join(IMG, `${s.name}-1x.jpg`), Buffer.from(half, 'base64'));
      sizes[s.name] = { w: W * 2, h: h * 2, ...(Object.keys(marks).length ? { marks } : {}) };
      console.log(`  ${s.name}.jpg ${W * 2}x${h * 2} (${(fs.statSync(file).size / 1024).toFixed(0)} KB)`);
      await page.close();
    }
  } finally { await browser.close(); srv.close(); }
  fs.writeFileSync(sizesFile, JSON.stringify(sizes, null, 1) + '\n');
  // Pictures the page no longer uses.
  for (const f of fs.readdirSync(IMG)) { const n = f.replace(/(-1x)?\.jpg$/, ''); if (f.endsWith('.jpg') && !SHOTS.some((x) => x.name === n)) fs.rmSync(path.join(IMG, f)); }
}

main().catch((err) => { console.error(err.message || err); process.exit(1); });
