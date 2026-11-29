// Scan of the day, for TikTok and Instagram Reels (1080 x 1920, 9:16): one bottle a day, its scan story told by the
// app for the sample user, scene by scene, up to the rating dial turned to the day's rating, then "Scan your first
// bottle today" and the link. Silent: add a sound in the app you post from. Each day is a file in
// social/scan-of-day/ (`wine`: the label reading, `gen`: the fact and the line to say, `rating`); run after
// `npm run build`: `node social/scan-of-day.mjs social/scan-of-day/904.json`. Writes video/scan-of-day-<slug>.mp4
// (H.264, needs a full ffmpeg) and its cover.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { chromium } from '@playwright/test';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SAMPLE = require(path.join(ROOT, 'data/onboarding-sample.json'));
const DAY = JSON.parse(fs.readFileSync(path.resolve(process.argv[2] || path.join(ROOT, 'social/scan-of-day/904.json')), 'utf8'));
const WINE = DAY.wine, GEN = DAY.gen, RATING = DAY.rating;
const PORT = 4188, W = 414, H = 736, FPS = 30;
// The film is 540 x 960 drawn at 2x (1080 x 1920). TikTok and Instagram lay their own buttons, top bar and caption
// over a post, so everything that matters sits inside the space they leave clear: 110 from the top, 210 from the
// foot, 30 from the left and 75 from the right. The app plays in a phone frame inside it.
const FW = 540, FH = 960, SAFE = { top: 110, bottom: 210, left: 30, right: 75 };
const PH = FH - SAFE.top - SAFE.bottom, PS = PH / H, PW = Math.round(W * PS), PX = Math.round((SAFE.left + FW - SAFE.right) / 2 - PW / 2);
const OUT = path.join(ROOT, `video/scan-of-day-${DAY.slug}.mp4`);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
// How long each scene of the story holds (seconds), long enough to read it.
const HOLD = { label: 5, match: 7, taste: 6, grape: 6.5, place: 6.5, say: 5.5 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const pwFfmpeg = () => { const dir = process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync(process.env.PLAYWRIGHT_BROWSERS_PATH) ? process.env.PLAYWRIGHT_BROWSERS_PATH : '/opt/pw-browsers';
  try { return fs.readdirSync(dir).filter((d) => d.startsWith('ffmpeg')).map((d) => path.join(dir, d, 'ffmpeg-linux')).find((f) => fs.existsSync(f)) || null; } catch (e) { return null; } };
const fullFfmpeg = () => { try { const r = spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' }); return r.status === 0 && /libx264/.test(r.stdout) && /\baac\b/.test(r.stdout) ? 'ffmpeg' : null; } catch (e) { return null; } };
const run = (bin, args, feed) => new Promise((res, rej) => { const ff = spawn(bin, args, { stdio: [feed ? 'pipe' : 'ignore', 'ignore', 'inherit'] });
  ff.on('exit', (c) => (c === 0 ? res() : rej(new Error(path.basename(bin) + ' failed')))); ff.on('error', rej); if (feed) feed(ff.stdin); });

fs.mkdirSync(path.dirname(OUT), { recursive: true });
const server = spawn(process.execPath, [path.join(ROOT, 'scripts/serve.mjs'), 'dist', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
await wait(800);
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
try {
  const context = await browser.newContext({ viewport: { width: FW, height: FH }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-GB', timezoneId: 'Europe/London' });
  const wines = SAMPLE.user.wines.map((w, i) => ({ ...w, scanned_at: new Date(Date.UTC(2026, 9, 15 - i * 3)).toISOString() }));
  await context.addInitScript(({ wines }) => {
    if (location.pathname === '/__frame.html') return;
    window.VINTEREST_REVEAL = 'real'; window.VINTEREST_DETAIL = 'all'; window.VINTEREST_WHATSNEW = 'off';
    if (!sessionStorage.getItem('__seeded')) {
      sessionStorage.setItem('__seeded', '1');
      const seed = { vinterest_onboarded: '1', vinterest_age_ok: '1', vinterest_region: 'uk', vinterest_currency: 'GBP', vinterest_pro: '1', vinterest_wines: JSON.stringify(wines),
        vinterest_onramp_1_done: '1', vinterest_wineDNA_unlock_seen: '1', vinterest_dna_welcome_seen: '1', vinterest_reveal_tips_v1: '9', vinterest_detail_intro: '1',
        vinterest_xp_v3: JSON.stringify({ version: 1, accounts: { local: { total: 1240, events: [], scansThisWeek: [], totalRatings: 11, grapesSeen: [], quizCompleted: {}, quizStreaks: {} } } }) };
      for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
    }
    let s = 0x2f6b1a;
    Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }, { wines });
  await context.route(/^https?:\/\/(?!localhost[:/])/, (route) => route.fulfill({ contentType: 'text/plain', body: '' }));
  await context.route('**/claude', async (route) => {
    const b = JSON.parse(route.request().postData() || '{}');
    const text = b.purpose === 'label_scan' ? JSON.stringify(WINE) : b.purpose === 'scancard' ? JSON.stringify(GEN) : '';
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ text }) });
  });
  await context.route('**/me', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ signedIn: false, accounts: false, tier: 'free' }) }));
  const page = await context.newPage();
  page.on('pageerror', (e) => console.warn('page error:', e.message));
  const FRAME = `<!doctype html><html><head><meta name="viewport" content="width=${FW}">
    <link rel="stylesheet" href="http://localhost:${PORT}/fonts/fonts.css"><style>
    html,body{margin:0;width:${FW}px;height:${FH}px;overflow:hidden;background:#0b0a0b}
    body{background:radial-gradient(ellipse 70% 42% at ${PX + PW / 2}px ${SAFE.top + PH * 0.45}px,#4a0f1b,transparent 75%),#0b0a0b}
    #ph{position:absolute;left:${PX}px;top:${SAFE.top}px;width:${PW}px;height:${PH}px;border-radius:26px;overflow:hidden;
      box-shadow:0 0 0 1px rgba(255,255,255,.16),0 20px 60px rgba(0,0,0,.6),0 0 80px rgba(139,26,47,.35)}
    #ph iframe{border:0;width:${W}px;height:${H}px;transform:scale(${PS});transform-origin:0 0;display:block}
    </style></head><body><div id="ph"><iframe src="http://localhost:${PORT}/index.html#camera"></iframe></div></body></html>`;
  await page.route('**/__frame.html', (route) => route.fulfill({ contentType: 'text/html', body: FRAME }));
  await page.goto(`http://localhost:${PORT}/__frame.html`);
  const app = await (await page.waitForSelector('iframe')).contentFrame();
  await app.waitForLoadState();
  await app.evaluate(() => document.fonts.ready);
  await page.evaluate(() => document.fonts.ready);
  await app.locator('[data-testid="scan-file"]').waitFor({ state: 'attached', timeout: 30000 });
  await app.evaluate(() => { const st = document.createElement('style');
    st.textContent = '[role=slider]:focus,[role=slider]:focus-visible{outline:none !important}.xp-chip,[data-testid="moment-card"]{display:none !important}';
    document.head.appendChild(st); });
  const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'logo.png')).toString('base64');

  /* The word slides: the whole screen, dark with a crimson glow, one line of words rising in. */
  await page.evaluate(([logo, safe]) => {
    const st = document.createElement('style');
    st.textContent = '#sl{position:fixed;inset:0;z-index:100000;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;box-sizing:border-box;padding:' + safe.top + 'px ' + (safe.right + 14) + 'px ' + safe.bottom + 'px ' + (safe.left + 14) + 'px;' +
      'background:radial-gradient(ellipse 85% 50% at 50% 42%,#6d1526,transparent 74%),#0b0a0b;color:#fff;font-family:Poppins,sans-serif;transition:opacity .28s ease}' +
      '#sl.off{opacity:0}#sl h1{font-size:44px;line-height:1.08;font-weight:800;letter-spacing:-1.2px;margin:0}#sl h1 b{color:#ff8fa3;font-weight:800}' +
      '#sl h1 span{display:inline-block;opacity:0;transform:translateY(14px);animation:w .5s cubic-bezier(.2,.9,.3,1) forwards}' +
      '@keyframes w{to{opacity:1;transform:none}}#sl img{height:28px;filter:brightness(0) invert(1);margin-bottom:30px;opacity:0;animation:w .5s ease forwards}' +
      '#sl p{font-size:17px;line-height:1.45;color:rgba(255,255,255,.78);margin:22px 0 0;opacity:0;animation:w .5s ease .5s forwards}' +
      '#sl .get{display:inline-block;margin-top:26px;font-size:20px;font-weight:700;background:#8B1A2F;border-radius:14px;padding:12px 22px;opacity:0;animation:w .5s ease .8s forwards}';
    document.head.appendChild(st);
    const d = document.createElement('div'); d.id = 'sl'; d.className = 'off'; document.body.appendChild(d);
    // Each word rises in turn; <b> words keep their colour.
    window.__slide = (html, opt) => {
      opt = opt || {};
      if (!html) { d.className = 'off'; return; }
      const words = html.replace(/<b>(.*?)<\/b>/g, (m, w) => w.split(' ').map((x) => '\u0001' + x).join(' ')).split(' ');
      const h = words.map((w, i) => { const b = w[0] === '\u0001'; const t = b ? w.slice(1) : w;
        return '<span style="animation-delay:' + (i * 0.09).toFixed(2) + 's">' + (b ? '<b>' + t + '</b>' : t) + '</span>'; }).join(' ');
      d.innerHTML = (opt.logo ? '<img src="' + logo + '">' : '') + '<h1>' + h + '</h1>' + (opt.sub ? '<p>' + opt.sub + '</p>' : '') + (opt.get ? '<div class="get">' + opt.get + '</div>' : '');
      d.className = '';
    };
  }, [logo, SAFE]);
  const slide = (html, opt) => page.evaluate(([h, o]) => window.__slide(h, o), [html, opt || null]);
  const swipe = (back) => app.evaluate(async (back) => {
    const st = document.querySelector('.rv-stage'); if (!st) return;
    const r = st.getBoundingClientRect(), y = r.top + r.height * 0.5, a = r.left + r.width * 0.74, b = r.left + r.width * 0.26, x0 = back ? b : a, x1 = back ? a : b;
    const ev = (type, x) => st.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true }));
    ev('pointerdown', x0);
    for (let i = 1; i <= 6; i++) { await new Promise((r) => setTimeout(r, 16)); ev('pointermove', x0 + (x1 - x0) * (i / 6)); }
    ev('pointerup', x1);
  }, !!back);


  const cdp = await context.newCDPSession(page);
  const frames = [];
  let rec = false;
  cdp.on('Page.screencastFrame', (f) => { if (rec) frames.push({ t: Date.now(), data: Buffer.from(f.data, 'base64') }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  const scene = () => app.evaluate(() => (document.querySelector('[data-testid="reveal-end"]') ? 'end' : ([...document.querySelectorAll('[data-testid="reveal-scene"]')].pop() || {}).dataset?.scene || null));

  await app.evaluate(() => { ScanFlow.REVEAL_MIN_MS = 120000; });
  await app.locator('[data-testid="scan-file"]').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
  await app.getByTestId('reveal-scene').waitFor({ timeout: 15000 });
  await swipe(); await wait(700);
  const name = [WINE.producer, WINE.name].filter(Boolean).join(' ');
  await slide('Scan of the <b>day</b>.', { logo: true, sub: name + (WINE.vintage ? ' ' + WINE.vintage : '') });
  await wait(400);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, everyNthFrame: 1 });
  rec = true;
  const t0 = Date.now();
  const at = (s) => wait(Math.max(0, t0 + s * 1000 - Date.now()));

  // The title, then the story from its first scene, swiped on as a finger would once each is read.
  let t = 3.2;
  await at(t - 0.35); await swipe(true);
  await at(t); await slide('');
  const seen = [];
  for (;;) {
    const k = await scene(); if (!k || k === 'end') break;
    seen.push(k); t += HOLD[k] || 6;
    await at(t); await swipe(); await wait(500);
  }
  // The end sheet: the dial turned to the day's rating, a step at a time, and held there.
  await app.getByTestId('reveal-end').waitFor({ timeout: 5000 });
  t += 1.2; await at(t);
  const dial = app.locator('[role="slider"][aria-label*="Rating"]').first();
  await dial.evaluate((el) => el.focus({ preventScroll: true }));
  const min = Number(await dial.getAttribute('aria-valuemin')) || 50;
  for (let v = min + 1; v <= RATING; v++) { await dial.press('ArrowUp'); await wait(34); }
  await dial.evaluate((el) => el.blur());
  const got = Number(await dial.getAttribute('aria-valuenow'));
  if (got !== RATING) throw new Error(`the dial reads ${got}, not ${RATING}`);
  t = (Date.now() - t0) / 1000 + 3.6; await at(t);
  await slide('Scan your first bottle <b>today</b>.', { logo: true, sub: 'Free on iPhone and Android.', get: 'vinterest.app/get' });
  const SECONDS = Math.ceil(t + 4.5);
  await at(SECONDS + 0.2);
  rec = false;
  await cdp.send('Page.stopScreencast').catch(() => {});
  await context.close();
  console.log('scenes:', seen.join(' > '), '> rating', RATING);

  if (frames.length < 20) throw new Error('only ' + frames.length + ' frames were captured');
  const total = SECONDS * FPS, feed = (stdin) => { let i = 0;
    const write = (k) => { if (k >= total) return stdin.end(); const tt = t0 + (k * 1000) / FPS; while (i + 1 < frames.length && frames[i + 1].t <= tt) i++;
      if (stdin.write(frames[i].data)) setImmediate(() => write(k + 1)); else stdin.once('drain', () => write(k + 1)); };
    stdin.on('error', () => {}); write(0); };
  const input = ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', 'pipe:0'];
  const full = fullFfmpeg();
  if (!full) throw new Error('needs an ffmpeg with H.264');
  await run(full, [...input, '-vf', 'scale=1080:1920', '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-b:v', '12M', '-movflags', '+faststart', OUT], feed);
  // The cover: the title slide, once its words are in.
  const cover = frames.reduce((best, f) => (Math.abs(f.t - (t0 + 2600)) < Math.abs(best.t - (t0 + 2600)) ? f : best));
  await run(full, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-i', 'pipe:0', '-vf', 'scale=1080:1920', '-q:v', '2', OUT.replace(/\.mp4$/, '-cover.jpg')], (s) => { s.end(cover.data); });
  console.log(`Saved ${path.relative(ROOT, OUT)} (${SECONDS}s, ${frames.length} painted frames) and its cover`);
} finally {
  await browser.close();
  server.kill();
}
