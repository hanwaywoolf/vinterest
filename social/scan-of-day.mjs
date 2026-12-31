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
const PORT = 4188, FPS = 30;
// The app runs at an iPhone 15's screen size, with its notch and home-indicator insets, inside a drawn iPhone.
const W = 393, H = 852, INSET = { top: 59, bottom: 34 }, BEZEL = 13, RADIUS = 55;
// The film is 540 x 960 drawn at 2x (1080 x 1920). TikTok and Instagram lay their own buttons, top bar and caption
// over a post, so everything that matters sits inside the space they leave clear: 110 from the top, 210 from the
// foot, 30 from the left and 75 from the right. The phone sits inside it.
const FW = 540, FH = 960, SAFE = { top: 110, bottom: 210, left: 30, right: 75 };
// The phone nearly fills the frame, centred: its screen stays clear of the platforms' button column (only the bezel's
// edge reaches it), and the app's own header and buttons clear their top bar and caption (only the story's foot line
// sits low). Slides are centred too, with the same margin both sides.
// Drawn at its own size (no scaling) and on whole pixels: at a fractional scale each line of text landed a pixel off
// as its animation ended and snapped into place, which made the screen jiggle like a hand-held phone.
const BW = W + 2 * BEZEL, BH = H + 2 * BEZEL, PS = 1, PH = BH, PW = BW, PX = Math.floor((FW - PW) / 2), PTOP = Math.floor((FH - PH) / 2);
const OUT = path.join(ROOT, `video/scan-of-day-${DAY.slug}${process.env.WINES_FILE ? '-own' : ''}.mp4`);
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
  // A day's file can add bottles to the sample drinker (`extraWines`), so a wine of a type they haven't rated still gets a match.
  // WINES_FILE=<a JSON array of wines> plays the story for a real drinker instead of the sample one (their own
  // history, kept out of the repo); the day's own bottle is left out of it, so the match is predicted from the rest.
  const own = process.env.WINES_FILE ? JSON.parse(fs.readFileSync(process.env.WINES_FILE, 'utf8')) : null;
  const sameBottle = (w) => String(w.producer || '').toLowerCase() === String(WINE.producer || '').toLowerCase() && String(w.name || '').toLowerCase() === String(WINE.name || '').toLowerCase() && Number(w.vintage) === Number(WINE.vintage);
  const wines = own ? own.filter((w) => !sameBottle(w))
    : [...SAMPLE.user.wines, ...(DAY.extraWines || [])].map((w, i) => ({ ...w, scanned_at: new Date(Date.UTC(2026, 9, 15 - i * 3)).toISOString() }));
  await context.addInitScript(({ wines }) => {
    if (location.pathname === '/__frame.html') return;
    window.VINTEREST_REVEAL = 'real'; window.VINTEREST_DETAIL = 'all'; window.VINTEREST_DNA_VIEW = 'all'; window.VINTEREST_WHATSNEW = 'off'; window.VINTEREST_HELLO = 'off';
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
  // The phone: a dark titanium body, the screen inset by its bezel, the Dynamic Island, the status bar, the side
  // buttons and the home indicator, all in the phone's own points and scaled down as one.
  const sig = '<svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1" fill="#fff"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="#fff"/><rect x="10" y="3" width="3" height="9" rx="1" fill="#fff"/><rect x="15" y="0" width="3" height="12" rx="1" fill="#fff"/></svg>';
  const wifi = '<svg width="17" height="12" viewBox="0 0 17 12"><path d="M8.5 2.2c2.6 0 5 1 6.8 2.7l1.2-1.2C14.4 1.7 11.6.5 8.5.5S2.6 1.7.5 3.7l1.2 1.2C3.5 3.2 5.9 2.2 8.5 2.2zm0 3.4c1.7 0 3.2.6 4.4 1.7l1.2-1.2C12.6 4.7 10.6 3.9 8.5 3.9s-4.1.8-5.6 2.2l1.2 1.2c1.2-1.1 2.7-1.7 4.4-1.7zm0 3.4c.8 0 1.5.3 2 .8L8.5 11.8 6.5 9.8c.5-.5 1.2-.8 2-.8z" fill="#fff"/></svg>';
  const batt = '<svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="rgba(255,255,255,.45)"/><rect x="2" y="2" width="20" height="9" rx="2" fill="#fff"/><path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2z" fill="rgba(255,255,255,.45)"/></svg>';
  const FRAME = `<!doctype html><html><head><meta name="viewport" content="width=${FW}">
    <link rel="stylesheet" href="http://localhost:${PORT}/fonts/fonts.css"><style>
    html,body{margin:0;width:${FW}px;height:${FH}px;overflow:hidden;background:#0b0a0b}
    body{background:radial-gradient(ellipse 72% 44% at ${PX + PW / 2}px ${PTOP + PH * 0.45}px,#4a0f1b,transparent 75%),#0b0a0b}
    #ph{position:absolute;left:${PX}px;top:${PTOP}px;width:${BW}px;height:${BH}px;transform:scale(${PS});transform-origin:0 0;
      border-radius:${RADIUS + BEZEL}px;background:#050505;
      box-shadow:inset 0 0 0 2px #2c2b2e,inset 0 0 0 4px #121113,0 0 0 1.5px #5b5a5f,0 0 0 3px #1d1c1f,0 30px 80px rgba(0,0,0,.7),0 0 120px rgba(139,26,47,.35)}
    .btn{position:absolute;width:4px;background:linear-gradient(90deg,#3a393d,#6a696e);border-radius:2px}
    #scr{position:absolute;left:${BEZEL}px;top:${BEZEL}px;width:${W}px;height:${H}px;border-radius:${RADIUS}px;overflow:hidden;background:#000}
    #scr iframe{border:0;width:${W}px;height:${H}px;display:block}
    #sb{position:absolute;left:0;right:0;top:0;height:${INSET.top}px;pointer-events:none;font:600 17px/1 Poppins,sans-serif;color:#fff}
    #sb .t{position:absolute;left:0;width:150px;top:21px;text-align:center;letter-spacing:-.2px}
    #sb .i{position:absolute;right:0;width:150px;top:22px;display:flex;gap:6px;justify-content:center;align-items:center}
    #isl{position:absolute;left:50%;top:11px;width:126px;height:37px;margin-left:-63px;border-radius:19px;background:#000}
    #hi{position:absolute;left:50%;bottom:8px;width:134px;height:5px;margin-left:-67px;border-radius:3px;background:rgba(255,255,255,.9)}
    </style></head><body><div id="ph">
      <div class="btn" style="left:-5px;top:128px;height:32px"></div><div class="btn" style="left:-5px;top:196px;height:62px"></div>
      <div class="btn" style="left:-5px;top:272px;height:62px"></div><div class="btn" style="right:-5px;top:230px;height:100px;background:linear-gradient(90deg,#6a696e,#3a393d)"></div>
      <div id="scr"><iframe src="http://localhost:${PORT}/index.html#camera"></iframe>
        <div id="sb"><div class="t">9:41</div><div class="i">${sig}${wifi}${batt}</div></div><div id="isl"></div><div id="hi"></div></div>
    </div></body></html>`;
  // The notch and home indicator take their room in the app, as on a real iPhone (the frame inherits the page's insets).
  await (await context.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: INSET.top, topMax: INSET.top, bottom: INSET.bottom, bottomMax: INSET.bottom } });
  await page.route('**/__frame.html', (route) => route.fulfill({ contentType: 'text/html', body: FRAME }));
  await page.goto(`http://localhost:${PORT}/__frame.html`);
  const app = await (await page.waitForSelector('iframe')).contentFrame();
  await app.waitForLoadState();
  await app.evaluate(() => document.fonts.ready);
  await page.evaluate(() => document.fonts.ready);
  await app.locator('[data-testid="scan-file"]').waitFor({ state: 'attached', timeout: 30000 });
  await app.evaluate(() => { const st = document.createElement('style');
    st.textContent = '#root>div{padding-top:0 !important}[data-testid=status-strip]{display:none !important}' +
      // The story's scenes cross-fade in place: its sideways slide between scenes read as a shaky phone on a still frame.
      '.rv-enter-r,.rv-enter-l{animation-name:vIn !important}.rv-leave-r,.rv-leave-l{animation-name:vOut !important}@keyframes vIn{from{opacity:0}to{opacity:1}}@keyframes vOut{from{opacity:1}to{opacity:0}}' +
      '[role=slider]:focus,[role=slider]:focus-visible{outline:none !important}.xp-chip,[data-testid="moment-card"]{display:none !important}';
    document.head.appendChild(st); });
  const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'logo.png')).toString('base64');

  /* The word slides: the whole screen, dark with a crimson glow, one line of words rising in. */
  await page.evaluate(([logo, safe]) => {
    const st = document.createElement('style');
    st.textContent = '#sl{position:fixed;inset:0;z-index:100000;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;box-sizing:border-box;padding:' + safe.top + 'px ' + (Math.max(safe.left, safe.right) + 14) + 'px ' + safe.bottom + 'px;' +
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
      d.innerHTML = (opt.logo ? '<img src="' + logo + '">' : '') + '<h1' + (opt.size ? ' style="font-size:' + opt.size + 'px"' : '') + '>' + h + '</h1>' + (opt.sub ? '<p>' + opt.sub + '</p>' : '') + (opt.get ? '<div class="get">' + opt.get + '</div>' : '');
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
  cdp.on('Page.screencastFrame', (f) => { if (rec) frames.push({ t: f.metadata && f.metadata.timestamp ? f.metadata.timestamp * 1000 : Date.now(), got: Date.now(), data: Buffer.from(f.data, 'base64') }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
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
  // A day's file can carry `intro`: word slides about the wine, told before the app opens ({html, sub, size, hold}).
  let t = 3.2;
  for (const s of DAY.intro || []) { await at(t); await slide(s.html, { sub: s.sub, size: s.size || 38 }); t += s.hold || 5; }
  await at(t - 0.35); await swipe(true);
  await at(t); await slide('');
  const seen = []; let coverAt = 2.6;
  for (;;) {
    const k = await scene(); if (!k || k === 'end') break;
    seen.push(k); if (k === 'match') coverAt = t + 4.5; t += HOLD[k] || 6;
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

  frames.sort((a, b) => a.t - b.t);
  { const g = frames.slice(1).map((f, i) => f.t - frames[i].t), r = frames.slice(1).map((f, i) => f.got - frames[i].got); const sd = (a) => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length).toFixed(1); };
    console.log('frame gaps (ms): drawn sd ' + sd(g) + ', arrived sd ' + sd(r) + ', offset ' + (frames[0].got - frames[0].t).toFixed(0)); }
  if (frames.length < 20) throw new Error('only ' + frames.length + ' frames were captured');
  const total = SECONDS * FPS, feed = (stdin) => { let i = 0;
    const write = (k) => { if (k >= total) return stdin.end(); const tt = t0 + (k * 1000) / FPS; while (i + 1 < frames.length && frames[i + 1].t <= tt) i++;
      if (stdin.write(frames[i].data)) setImmediate(() => write(k + 1)); else stdin.once('drain', () => write(k + 1)); };
    stdin.on('error', () => {}); write(0); };
  const input = ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', 'pipe:0'];
  const full = fullFfmpeg();
  if (!full) throw new Error('needs an ffmpeg with H.264');
  await run(full, [...input, '-vf', 'scale=1080:1920', '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-preset', 'slow', '-tune', 'animation', '-crf', '12', '-x264-params', 'aq-mode=0:mbtree=0', '-movflags', '+faststart', OUT], feed);
  // The cover: the match scene once its ring has filled and its verdict is in (the title slide if there's no match).
  const ct = t0 + coverAt * 1000, cover = frames.reduce((best, f) => (Math.abs(f.t - ct) < Math.abs(best.t - ct) ? f : best));
  await run(full, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-i', 'pipe:0', '-vf', 'scale=1080:1920', '-q:v', '2', OUT.replace(/\.mp4$/, '-cover.jpg')], (s) => { s.end(cover.data); });
  console.log(`Saved ${path.relative(ROOT, OUT)} (${SECONDS}s, ${frames.length} painted frames) and its cover`);
} finally {
  await browser.close();
  server.kill();
}
