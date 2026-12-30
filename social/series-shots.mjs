// Stills for the "How Vinterest works" carousels (social/series-how-it-works.md): the app's own screens, taken at an
// iPhone 15's size (393 x 852, three pixels to one) for the sample user, then laid out as 1080 x 1350 slides.
//   Part 1 (the bottle scan): the camera with a bottle in the frame, "Is this it?" and the label scene (Viña Ardanza).
//   Part 2 (the scan story): every scene of a story and the rating dial (the Brunello day file).
// Run after `npm run build`: `node social/series-shots.mjs`. Writes video/series/shots/*.png and video/series/part-1-*.png,
// part-2-*.png (git-ignored).
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { chromium } from '@playwright/test';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SAMPLE = require(path.join(ROOT, 'data/onboarding-sample.json'));
const BRUNELLO = JSON.parse(fs.readFileSync(path.join(ROOT, 'social/scan-of-day/brunello.json'), 'utf8'));
const ARDANZA = { name: 'Viña Ardanza Reserva', producer: 'La Rioja Alta', vintage: 2020, region: 'Rioja', sub_region: 'Rioja Alta', country: 'Spain', type: 'red',
  grapes: ['Tempranillo', 'Garnacha'], blend: true, grapes_basis: 'known', body: 0.62, tannins: 0.5, acidity: 0.62, sweetness: 0.03, texture: null, effervescence: null,
  abv: 13.5, tasting_notes: ['Dried cherry', 'Vanilla', 'Tobacco'], food_pairings: ['Roast lamb', 'Manchego', 'Chorizo'], price_usd: 38, description: 'A classic Reserva from La Rioja Alta.' };
const ARDANZA_GEN = { fact: 'La Rioja Alta ages Viña Ardanza in American oak barrels it makes itself.', talk: ['The Garnacha in it comes from the house\'s own La Pedriza vineyard.'] };
const PORT = 4189, W = 393, H = 852, INSET = { top: 59, bottom: 34 };
const SHOTS = path.join(ROOT, 'video/series/shots'), OUT = path.join(ROOT, 'video/series');
fs.mkdirSync(SHOTS, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

const server = spawn(process.execPath, [path.join(ROOT, 'scripts/serve.mjs'), 'dist', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
await wait(800);
const browser = await chromium.launch();

// One phone: the sample user (plus a day's extra bottles), the label reading and the lines Claude would write.
async function phone({ wine, gen, extra = [], camera = false }) {
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'en-GB', timezoneId: 'Europe/London' });
  const wines = [...SAMPLE.user.wines, ...extra].map((w, i) => ({ ...w, scanned_at: new Date(Date.UTC(2026, 9, 15 - i * 3)).toISOString() }));
  await context.addInitScript(({ wines, camera }) => {
    window.VINTEREST_REVEAL = 'real'; window.VINTEREST_DETAIL = 'all'; window.VINTEREST_DNA_VIEW = 'all'; window.VINTEREST_WHATSNEW = 'off'; window.VINTEREST_HELLO = 'off';
    if (!sessionStorage.getItem('__seeded')) {
      sessionStorage.setItem('__seeded', '1');
      const seed = { vinterest_onboarded: '1', vinterest_age_ok: '1', vinterest_region: 'uk', vinterest_currency: 'GBP', vinterest_pro: '1', vinterest_wines: JSON.stringify(wines),
        vinterest_onramp_1_done: '1', vinterest_wineDNA_unlock_seen: '1', vinterest_dna_welcome_seen: '1', vinterest_reveal_tips_v1: '9', vinterest_detail_intro: '1', vinterest_gallery_hint_v1: '9' };
      for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
    }
    let s = 0x2f6b1a;
    Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    // The camera: the bottle's product shot on a dark table, as a stream (as scripts/trailer.mjs does).
    if (camera && navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = 720; c.height = 1560; const g = c.getContext('2d');
        const draw = () => { const bg = g.createRadialGradient(360, 700, 80, 360, 700, 900); bg.addColorStop(0, '#2a2022'); bg.addColorStop(1, '#0b0a0a');
          g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); const h = 1250, w = h * img.width / img.height;
          g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 60; g.shadowOffsetY = 20; g.drawImage(img, (c.width - w) / 2, (c.height - h) / 2 + 30, w, h); g.shadowBlur = 0; };
        draw(); const stream = c.captureStream(25); setInterval(draw, 200); res(stream);
      };
      img.onerror = rej; img.src = '/ardanza.png';
    });
  }, { wines, camera });
  await context.route('**/ardanza.png', (r) => r.fulfill({ path: path.join(ROOT, 'site/video/ardanza.png'), contentType: 'image/png' }));
  await context.route(/^https?:\/\/(?!localhost[:/])/, (route) => route.fulfill({ contentType: 'text/plain', body: '' }));
  await context.route('**/claude', async (route) => {
    const b = JSON.parse(route.request().postData() || '{}');
    const text = b.purpose === 'label_scan' ? JSON.stringify(wine) : b.purpose === 'scancard' ? JSON.stringify(gen) : '';
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ text }) });
  });
  await context.route('**/me', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ signedIn: false, accounts: false, tier: 'free' }) }));
  const page = await context.newPage();
  await (await context.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: INSET.top, topMax: INSET.top, bottom: INSET.bottom, bottomMax: INSET.bottom } });
  await page.goto(`http://localhost:${PORT}/index.html#camera`);
  await page.evaluate(() => document.fonts.ready);
  await page.locator('[data-testid="scan-file"]').waitFor({ state: 'attached', timeout: 30000 });
  await page.evaluate(() => { const st = document.createElement('style');
    st.textContent = '#root>div{padding-top:0 !important}[data-testid=status-strip]{display:none !important}[role=slider]:focus,[role=slider]:focus-visible{outline:none !important}.xp-chip,[data-testid="moment-card"]{display:none !important}';
    document.head.appendChild(st); ScanFlow.REVEAL_MIN_MS = 600000; });
  return { context, page };
}
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name + '.png') });
const swipe = (page) => page.evaluate(async () => {
  const st = document.querySelector('.rv-stage'); if (!st) return;
  const r = st.getBoundingClientRect(), y = r.top + r.height * 0.5, a = r.left + r.width * 0.74, b = r.left + r.width * 0.26;
  const ev = (type, x) => st.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true }));
  ev('pointerdown', a); for (let i = 1; i <= 6; i++) { await new Promise((r) => setTimeout(r, 16)); ev('pointermove', a + (b - a) * (i / 6)); } ev('pointerup', b);
});
const scene = (page) => page.evaluate(() => (document.querySelector('[data-testid="reveal-end"]') ? 'end' : ([...document.querySelectorAll('[data-testid="reveal-scene"]')].pop() || {}).dataset?.scene || null));

try {
  // Part 1: the camera with the Ardanza in the frame.
  { const { context, page } = await phone({ wine: ARDANZA, gen: ARDANZA_GEN, camera: true });
    await page.evaluate(() => { location.hash = '#home'; }); await wait(800); await page.evaluate(() => { location.hash = '#camera'; });
    await page.waitForFunction(() => { const v = document.querySelector('video'); return v && v.readyState >= 2; }, null, { timeout: 15000 }).catch(() => console.warn('camera: no picture'));
    await wait(2500); await shot(page, 'camera'); await context.close(); }
  // Part 1: "Is this it?", for a label that was hard to read.
  { const { context, page } = await phone({ wine: { ...ARDANZA, confidence: 'low', alternative: 'Viña Ardanza Reserva Especial' }, gen: ARDANZA_GEN });
    await page.locator('[data-testid="scan-file"]').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
    await page.getByText('Is this the right wine?').first().waitFor({ timeout: 15000 }); await wait(1500); await shot(page, 'is-this-it'); await context.close(); }
  // Part 1: the label scene, the Ardanza read.
  { const { context, page } = await phone({ wine: { ...ARDANZA, confidence: 'high' }, gen: ARDANZA_GEN });
    await page.locator('[data-testid="scan-file"]').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
    await page.getByTestId('reveal-scene').waitFor({ timeout: 15000 }); await wait(3500); await shot(page, 'read'); await context.close(); }
  // Part 2: every scene of the Brunello's story, each once it has finished drawing, then the rating dial.
  { const { context, page } = await phone({ wine: { ...BRUNELLO.wine, confidence: 'high' }, gen: BRUNELLO.gen, extra: BRUNELLO.extraWines });
    await page.locator('[data-testid="scan-file"]').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
    await page.getByTestId('reveal-scene').waitFor({ timeout: 15000 });
    for (let i = 0; i < 9; i++) {
      const k = await scene(page); if (!k || k === 'end') break;
      await wait(k === 'place' ? 5200 : k === 'grape' ? 4800 : 4200); await shot(page, 'story-' + k);
      await swipe(page); await wait(900);
    }
    const dial = page.locator('[role="slider"][aria-label*="Rating"]').first();
    await dial.waitFor({ timeout: 15000 }); await dial.focus();
    const min = Number(await dial.getAttribute('aria-valuemin')) || 50;
    await dial.press('ArrowUp'); for (let v = min + 1; v < BRUNELLO.rating; v++) await dial.press('ArrowUp');
    await wait(900); await shot(page, 'story-rate'); await context.close(); }
} finally { await browser.close(); server.kill(); }
console.log('Shots in video/series/shots/: ' + fs.readdirSync(SHOTS).join(', '));
