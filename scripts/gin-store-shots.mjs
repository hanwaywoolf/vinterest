// Ginterest's App Store and Google Play screenshots, made the way Vinterest's are (scripts/store-shots.mjs): the
// real app, with a sample drinker's shelf and ratings, each screen set under a headline on the app's own dark
// stage with a lime glow. Ten pictures for each of: iphone-6.9 (1320 x 2868), iphone-6.3 (1206 x 2622, the slot
// App Store Connect asks for first) and ipad (2064 x 2752, the 13" iPad). JPEG, because Apple refuses a
// screenshot with an alpha channel. Run after `npm run build`: `npm run gin:store:shots`. Writes gin-store-shots/
// (or GIN_STORE_SHOTS_OUT). Nothing calls Claude: the bar menu's reading is stubbed below.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { chromium } from '@playwright/test';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const CATALOGUE = require(path.join(ROOT, 'data/gin-catalogue.json')).gins;
const OUT = process.env.GIN_STORE_SHOTS_OUT || path.join(ROOT, 'gin-store-shots');
const PORT = 4184;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

// The sample drinker: eight bottles, seven rated, leaning floral and green.
const SHELF = ['hendricks', 'roku', 'tanqueray', 'gin-mare', 'sipsmith-sloe', 'monkey-47', 'four-pillars-bloody-shiraz', 'the-botanist'];
const RATED = { hendricks: 4.5, roku: 4.2, tanqueray: 2.5, 'gin-mare': 3.8, 'sipsmith-sloe': 4.8, 'monkey-47': 3, 'the-botanist': 4.4 };
const STATE = { shelf: Object.fromEntries(SHELF.map((id, i) => [id, { addedAt: 1000 + i, fill: [1, 0.7, 0.4, 0.9, 0.6, 1, 0.8, 0.5][i] }])), ratings: Object.fromEntries(Object.entries(RATED).map(([id, stars]) => [id, { stars, at: 1 }])), unlocked: true };
// A bar's gin list as the menu reader returns it.
const MENU = { items: [['Silent Pool', '$15', 'silent-pool'], ["Hendrick's", '$12', 'hendricks'], ['Monkey 47', '$16', 'monkey-47'], ['Empress 1908', '$14', 'empress-1908'], ['Tanqueray', '$10', 'tanqueray'], ['Opihr', '$13', 'opihr'], ['Caorunn', '$13', 'caorunn']]
  .map(([raw, price, id]) => ({ raw, price, gin: CATALOGUE.find((g) => g.id === id), known: true })) };

// Each screenshot: its headline (the <b> words in lime), the line under it, and how to get there. The first one's
// line is the store subtitle (docs/store-listing.md does the same for Vinterest).
const SHOTS = [
  { id: 'match', title: 'Your next favourite gin is one <b>scan</b> away.', sub: 'Scan, rate and match your gin.', hash: 'gin/roku' },
  { id: 'story', title: 'See how it fits <b>your</b> taste.', sub: "Your flavours laid over the gin's, with a match out of 100.", story: 'flavour', gin: 'caorunn' },
  { id: 'menu', title: 'The best gin on any <b>bar menu</b>.', sub: 'One photo of the list. Your top match comes first.', menu: true },
  { id: 'shelf', title: 'Your shelf, <b>bottle by bottle</b>.', sub: "What you own, what's running low and the flavour you're missing.", hash: 'shelf' },
  { id: 'dna', title: 'Your GinDNA, from <b>your</b> ratings.', sub: 'What to look for on a label, and what to pour with it.', hash: 'dna' },
  { id: 'serve', title: 'The perfect <b>serve</b>, every time.', sub: 'Garnish, mixer, glass and ratio for every gin.', story: 'serve', gin: 'hendricks' },
  { id: 'wheel', title: '34 botanicals. <b>One wheel</b>.', sub: 'Each one beside the one of ten flavours it gives.', hash: 'learn/guide', wheel: 'floral' },
  { id: 'discover', title: 'Find gins like the ones you <b>love</b>.', sub: 'Tap a bottle you own to see what tastes most like it.', hash: 'discover' },
  { id: 'learn', title: 'From curious to <b>Master Distiller</b>.', sub: 'Short courses and quizzes on flavours, styles and serves.', hash: 'learn/c/flavours' },
  { id: 'home', title: 'Everything gin, in <b>one place</b>.', sub: 'It always knows the next thing worth doing: rate, scan or learn.', hash: '' },
];
// The app as each device shows it (CSS pixels and scale), and the finished picture (CSS pixels at 3x or 2x).
const DEVICES = [
  { name: 'iphone-6.9', app: { width: 393, height: 852, scale: 3 }, out: { width: 440, height: 956, scale: 3 }, frame: { top: 214, width: 352, radius: 44 }, h1: 31, sub: 15.5 },
  { name: 'iphone-6.3', app: { width: 393, height: 852, scale: 3 }, out: { width: 402, height: 874, scale: 3 }, frame: { top: 196, width: 322, radius: 40 }, h1: 28, sub: 14.2 },
  // The iPad's screen is drawn a third larger than life (774 CSS pixels across, still the tablet layout), so its words
  // can be read in the store's small pictures.
  { name: 'ipad', app: { width: 774, height: 1032, scale: 8 / 3 }, out: { width: 1032, height: 1376, scale: 2 }, frame: { top: 236, width: 820, radius: 36 }, h1: 50, sub: 22 },
];

fs.mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, [path.join(ROOT, 'scripts/serve.mjs'), 'dist', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
await wait(800);
// PW_CHROMIUM names a Chromium to use when the one this Playwright wants isn't installed.
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const QUIET = '.bubbles{display:none !important} *{caret-color:transparent !important}';

// Raw screens of the app, keyed by shot id.
async function capture(dev) {
  // Reduced motion holds the story still on each scene and keeps bottles from bobbing mid-picture.
  const context = await browser.newContext({ viewport: { width: dev.app.width, height: dev.app.height }, deviceScaleFactor: dev.app.scale, hasTouch: true, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce' });
  await context.addInitScript((state) => {
    window.GIN_AGE = 'off';
    if (!sessionStorage.getItem('__seeded')) { sessionStorage.setItem('__seeded', '1'); localStorage.setItem('gin_state_v1', JSON.stringify(state)); localStorage.setItem('gin_country', 'GB'); localStorage.setItem('gin_dna_seen', '1'); }
  }, STATE);
  await context.route(/^https?:\/\/(?!localhost[:/])/, (route) => route.fulfill({ contentType: 'text/plain', body: '' }));
  await context.route('**/gin-api', (route) => { const b = JSON.parse(route.request().postData() || '{}');
    const json = b.op === 'catalogue' ? { gins: [], barcodes: {} } : b.op === 'config' ? { billing: null, selling: false, stores: {} } : b.op === 'menu' ? MENU : {};
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(json) }); });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.warn(`${dev.name} page error:`, e.message));
  const shots = {}, go = async (h) => { await page.evaluate((x) => { window.location.hash = '#/' + x; }, h); await wait(1100); };
  await page.goto(`http://localhost:${PORT}/gin/`);
  await page.waitForFunction(() => typeof GinCatalogue !== 'undefined' && document.querySelector('[data-testid=gin-root]'));
  await page.addStyleTag({ content: QUIET });
  await page.evaluate(() => document.fonts.ready);
  for (const s of SHOTS) {
    if (s.menu) { await go('scan/menu'); await page.getByTestId('gin-file').setInputFiles({ name: 'menu.png', mimeType: 'image/png', buffer: PNG }); await page.getByTestId('gin-best').waitFor({ timeout: 15000 }); await wait(700); }
    else if (s.story) { await go('story/' + s.gin); const st = page.getByTestId('gin-story');
      for (let i = 0; i < 10 && (await st.getAttribute('data-scene')) !== s.story; i++) { const r = await st.boundingBox(); await page.mouse.click(r.x + r.width * 0.8, r.y + r.height * 0.5); await wait(350); }
      if ((await st.getAttribute('data-scene')) !== s.story) console.warn(`${dev.name}: the story has no ${s.story} scene`);
      await wait(1400); }
    else { await go(s.hash); if (s.wheel) { await page.evaluate(() => { document.querySelector('[data-testid=gin-wheel]').scrollIntoView(); window.scrollBy(0, -22); }); await page.getByTestId('gin-wheel-' + s.wheel).click(); await wait(500); } else await page.evaluate(() => window.scrollTo(0, 0)); await wait(300); }
    shots[s.id] = await page.screenshot({ type: 'png' });
  }
  await context.close();
  return shots;
}

// One finished picture: the headline over the app's screen, on the dark stage.
async function compose(dev, shots) {
  const context = await browser.newContext({ viewport: { width: dev.out.width, height: dev.out.height }, deviceScaleFactor: dev.out.scale });
  const page = await context.newPage();
  const f = dev.frame, ratio = dev.app.height / dev.app.width;
  for (const [i, s] of SHOTS.entries()) {
    const img = 'data:image/png;base64,' + shots[s.id].toString('base64');
    const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/fonts/fonts.css"><style>
html,body{margin:0;width:${dev.out.width}px;height:${dev.out.height}px;overflow:hidden;font-family:Poppins,sans-serif;color:#EEF3EF}
.stage{position:absolute;inset:0;background:radial-gradient(ellipse 85% 40% at 50% 0%,rgba(216,241,113,.30),transparent 72%),radial-gradient(ellipse 70% 40% at 50% 104%,rgba(140,151,255,.22),transparent 70%),#0a0f0e}
.copy{position:absolute;left:0;right:0;top:0;height:${f.top}px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:0 ${Math.round(dev.out.width * 0.07)}px}
h1{text-wrap:balance;font-size:${dev.h1}px;line-height:1.12;font-weight:300;text-transform:uppercase;letter-spacing:.02em;margin:0 0 ${Math.round(dev.h1 * 0.36)}px}
h1 b{color:#d8f171;font-weight:500}
p{text-wrap:balance;font-size:${dev.sub}px;line-height:1.4;color:rgba(238,243,239,.76);margin:0;font-weight:300;max-width:${Math.round(dev.out.width * 0.82)}px}
.shot{position:absolute;left:50%;top:${f.top}px;width:${f.width}px;height:${Math.round(f.width * ratio)}px;transform:translateX(-50%);border-radius:${f.radius}px;overflow:hidden;
  border:1px solid rgba(238,243,239,.2);box-shadow:0 30px 80px rgba(0,0,0,.7),0 0 70px rgba(216,241,113,.14)}
.shot img{display:block;width:100%;height:100%}
</style></head><body><div class="stage"></div><div class="copy"><h1>${s.title}</h1><p>${s.sub}</p></div><div class="shot"><img src="${img}"></div></body></html>`;
    fs.writeFileSync(path.join(ROOT, 'dist/_gin-store-shot.html'), html);
    await page.goto(`http://localhost:${PORT}/_gin-store-shot.html`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => document.querySelector('.shot img').complete);
    const file = path.join(OUT, `${dev.name}-${String(i + 1).padStart(2, '0')}-${s.id}.jpg`);
    await page.screenshot({ path: file, type: 'jpeg', quality: 92 });
    console.log('Saved', path.relative(ROOT, file));
  }
  await context.close();
}

// Apple's two wide pictures (the product page header, 3840 x 1646 PNG, and the search result picture, 3840 x 2560
// JPEG), as scripts/store-shots.mjs makes Vinterest's. A phone shows only the middle of each, so everything that has to
// be read (the wordmark, the headline, its line and three phones) is drawn inside Apple's safe area in the centre; the
// wider picture a tablet or a computer shows is filled out with fainter phones either side, which can be cropped away
// with nothing lost. GIN_STORE_SAFE=1 outlines the safe area. Also Google Play's feature graphic, 1024 x 500.
const CREATIVE = [
  // The header's safe area is small in what a phone shows, so its words are drawn larger within it.
  { id: 'header', w: 3840, h: 1646, safe: { w: 1646, h: 661 }, type: 'png', text: 1.2 },
  { id: 'search', w: 3840, h: 2560, safe: { w: 2168, h: 1030 }, type: 'jpeg' },
  { id: 'play-feature', w: 1024, h: 500, safe: { w: 960, h: 430 }, type: 'png', bare: true },
];
async function creative(shots) {
  const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'gin-logo.js'), 'utf8').match(/const GIN_LOGO = (\{[\s\S]*?\});/)[1]);
  const logo = `<svg class="logo" viewBox="${L.viewBox}"><path fill="#F2EFEA" fill-rule="evenodd" d="${L.letters}"/>${L.bubbles.map((b) => `<circle cx="${b.cx}" cy="${b.cy}" r="${b.r}" fill="${L.juniper}" opacity="${b.o}"/>`).join('')}</svg>`;
  const img = (id) => 'data:image/png;base64,' + shots[id].toString('base64');
  for (const c of CREATIVE) {
    const { w: W, h: H } = c, S = c.safe, sx = (W - S.w) / 2, sy = (H - S.h) / 2, u = (S.h / 661) * (c.text || 1);
    const pw = Math.round(S.w * (c.bare ? 0.15 : c.text ? 0.158 : 0.168)), ph = Math.round(pw * 852 / 393), px = sx + S.w * (c.bare || c.text ? 0.53 : 0.49), py = sy + S.h * 0.06;
    const phone = (id, x, y, rot, z, cls = '') => `<div class="ph ${cls}" style="left:${Math.round(x)}px;top:${Math.round(y)}px;transform:rotate(${rot}deg);z-index:${z}"><img src="${img(id)}"></div>`;
    // Outside the safe area: fainter phones, there for the wide picture only.
    const far = c.bare ? '' : [['home', sx - pw * 2.5, -4], ['discover', sx - pw * 1.3, 3], ['learn', sx + S.w + pw * 0.3, -3], ['dna', sx + S.w + pw * 1.5, 4]].map(([id, x, r]) => phone(id, x, py + 30 * S.h / 661, r, 0, 'far')).join('');
    const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/fonts/fonts.css"><style>
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;font-family:Poppins,sans-serif;color:#EEF3EF;background:#0a0f0e}
.stage{position:absolute;inset:0;background:radial-gradient(ellipse 34% 70% at 42% 30%,rgba(216,241,113,.24),transparent 70%),radial-gradient(ellipse 34% 70% at 62% 70%,rgba(140,151,255,.20),transparent 70%),#0a0f0e}
.art{position:absolute;inset:0;-webkit-mask-image:linear-gradient(to bottom,#000 ${Math.round((sy + S.h) / H * 100)}%,transparent ${Math.min(100, Math.round((sy + S.h) / H * 100) + 14)}%);mask-image:linear-gradient(to bottom,#000 ${Math.round((sy + S.h) / H * 100)}%,transparent ${Math.min(100, Math.round((sy + S.h) / H * 100) + 14)}%)}
.copy{position:absolute;left:${Math.round(sx + S.w * 0.02)}px;top:${sy}px;height:${S.h}px;width:${Math.round(S.w * (c.text ? 0.49 : 0.43))}px;display:flex;flex-direction:column;justify-content:center}
.logo{height:${Math.round(46 * u)}px;width:auto;align-self:flex-start;margin-bottom:${Math.round(44 * u)}px}
.kick{font-size:${Math.round(17 * u)}px;font-weight:500;letter-spacing:.2em;text-transform:uppercase;color:#d8f171;margin:0 0 ${Math.round(16 * u)}px}
h1{font-size:${Math.round(62 * u)}px;line-height:1.08;font-weight:300;text-transform:uppercase;letter-spacing:.01em;margin:0 0 ${Math.round(24 * u)}px;text-wrap:balance}
h1 b{color:#d8f171;font-weight:500}
p{font-size:${Math.round(25 * u)}px;line-height:1.38;font-weight:300;color:rgba(238,243,239,.78);margin:0;text-wrap:balance}
.ph{position:absolute;width:${pw}px;height:${ph}px;border-radius:${Math.round(pw * 0.12)}px;overflow:hidden;border:${Math.max(1, Math.round(2 * u))}px solid rgba(238,243,239,.22);
  box-shadow:0 ${Math.round(30 * u)}px ${Math.round(70 * u)}px rgba(0,0,0,.75),0 0 ${Math.round(60 * u)}px rgba(216,241,113,.14);background:#0a0f0e}
.ph img{display:block;width:100%;height:100%}
.ph.far{opacity:.3;filter:saturate(.7)}
${process.env.GIN_STORE_SAFE ? `.safe{position:absolute;left:${sx}px;top:${sy}px;width:${S.w}px;height:${S.h}px;outline:${Math.round(4 * u)}px dashed #0f0;z-index:9}` : ''}
</style></head><body><div class="stage"></div><div class="art">${far}
<div class="copy">${logo}<div class="kick">Scan, rate and match your gin</div><h1>Your next favourite gin is one <b>scan</b> away.</h1><p>What it tastes like, how to serve it, and how well it suits you.</p></div>
${phone('shelf', px, py + 34 * S.h / 661, -6, 1)}${phone('wheel', px + 2 * pw * 0.86, py + 34 * S.h / 661, 6, 1)}${phone('match', px + pw * 0.86, py, 0, 2)}
</div><div class="safe"></div></body></html>`;
    fs.writeFileSync(path.join(ROOT, 'dist/_gin-store-shot.html'), html);
    await page.goto(`http://localhost:${PORT}/_gin-store-shot.html`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => [...document.images].every((i) => i.complete));
    const file = path.join(OUT, `${c.id}-${W}x${H}.${c.type === 'png' ? 'png' : 'jpg'}`);
    await page.screenshot({ path: file, type: c.type, ...(c.type === 'jpeg' ? { quality: 92 } : {}) });
    console.log('Saved', path.relative(ROOT, file));
    // The header in both forms: Vinterest's went up as a PNG, and App Store Connect has also asked for a JPEG.
    if (c.id === 'header') await page.screenshot({ path: file.replace(/\.png$/, '.jpg'), type: 'jpeg', quality: 93 });
    await context.close();
  }
}

try {
  const raw = {}; // one capture per app size, shared by the pictures made from it
  // GIN_STORE_ONLY=creative makes the wide pictures alone.
  const only = process.env.GIN_STORE_ONLY === 'creative';
  for (const dev of only ? DEVICES.slice(0, 1) : DEVICES) { const k = `${dev.app.width}x${dev.app.height}`; raw[k] = raw[k] || await capture(dev); if (!only) await compose(dev, raw[k]); }
  await creative(raw['393x852']);
} finally {
  fs.rmSync(path.join(ROOT, 'dist/_gin-store-shot.html'), { force: true });
  await browser.close();
  server.kill();
}
