// The launch story for Carey's own Instagram and TikTok (1080 x 1920, 9:16): July 26th, the broken leg and its
// X-ray, the hospital bed, learning to build while learning to walk again, the first screens of the app, four months
// later the app as it is today (a scan's story and match, WineDNA, Vinny), a thank-you to Mel, then the link and a
// promo code. Slides between, the app in the drawn iPhone, everything inside the space the platforms leave clear
// (the rules and `SAFE` follow social/scan-of-day.mjs). The photos are in social/launch/ (the X-ray cropped to the
// image, the hospital photo cropped to Carey with the wristbands blurred, the early screenshots without their
// status bars). Silent. Run after `npm run build`: `node social/launch-story.mjs`. Writes video/launch-story.mp4
// and its cover.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { chromium } from '@playwright/test';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SAMPLE = require(path.join(ROOT, 'data/onboarding-sample.json'));
const DAY = require(path.join(ROOT, 'social/scan-of-day/904.json'));
const WINE = DAY.wine, GEN = DAY.gen;
// Vinny's own answer to the welcome slide's question, as captured for the sample user (its first two sentences).
const VINNY = { q: SAMPLE.slides.vinny[0].q, a: SAMPLE.slides.vinny[0].a.split(/(?<=\.)\s+/).slice(0, 2).join(' ') };
const PORT = 4189, FPS = 30;
// Claude's WineDNA summary and sommelier script for the sample user, as captured for the website's demos.
const CAPTURED = require(path.join(ROOT, 'site/demo/captured.json')).answers;
// The photos go in as data: the app's offline service worker answers this origin's requests, so a route never sees them.
const IMGS = Object.fromEntries(['xray.jpg', 'hospital.jpg', 'early-home.jpg', 'early-wine.jpg'].map((f) =>
  [f, 'data:image/jpeg;base64,' + fs.readFileSync(path.join(ROOT, 'social/launch', f)).toString('base64')]));
const W = 393, H = 852, INSET = { top: 59, bottom: 34 }, BEZEL = 13, RADIUS = 55;
const FW = 540, FH = 960, SAFE = { top: 110, bottom: 210, left: 30, right: 75 };
// Drawn at its own size (no scaling) and on whole pixels: at a fractional scale each line of text landed a pixel off
// as its animation ended and snapped into place, which made the screen jiggle like a hand-held phone.
const BW = W + 2 * BEZEL, BH = H + 2 * BEZEL, PS = 1, PH = BH, PW = BW, PX = Math.floor((FW - PW) / 2), PTOP = Math.floor((FH - PH) / 2);
const OUT = path.join(ROOT, 'video/launch-story.mp4');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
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
    const text = b.purpose === 'label_scan' ? JSON.stringify(WINE) : b.purpose === 'scancard' ? JSON.stringify(GEN) : b.purpose === 'wine_qa' ? VINNY.a
      : b.purpose === 'sommelier_script' ? CAPTURED.sommelier_long : b.purpose === 'winedna_summary' ? CAPTURED.winedna_summary : '';
    if (b.purpose === 'wine_qa') await wait(650);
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
        <img id="early" style="position:absolute;left:0;top:${INSET.top}px;width:${W}px;height:${H - INSET.top - 20}px;object-fit:cover;object-position:top;display:none;background:#fff">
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
    document.body.classList.add('rv');
    st.textContent = 'body.rv #root>div{padding-top:0 !important}[data-testid=status-strip]{display:none !important}#root>div{background:#0e0d0f !important}' +
      // The story's scenes cross-fade in place: its sideways slide between scenes read as a shaky phone on a still frame.
      '.rv-enter-r,.rv-enter-l{animation-name:vIn !important}.rv-leave-r,.rv-leave-l{animation-name:vOut !important}@keyframes vIn{from{opacity:0}to{opacity:1}}@keyframes vOut{from{opacity:1}to{opacity:0}}' +
      '[role=slider]:focus,[role=slider]:focus-visible{outline:none !important}.xp-chip,[data-testid="moment-card"]{display:none !important}';
    document.head.appendChild(st); });
  const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'logo.png')).toString('base64');

  /* The slides: the whole screen, dark with a crimson glow. Each line lands in turn, its words rising one after
     another; a picture (the X-ray, the hospital) can sit above the words, inside the clear area. */
  await page.evaluate((imgs) => { window.__imgs = imgs; }, IMGS);
  await page.evaluate(([logo, safe]) => {
    const st = document.createElement('style');
    st.textContent = '#sl{position:fixed;inset:0;z-index:100000;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;box-sizing:border-box;padding:' + safe.top + 'px ' + (Math.max(safe.left, safe.right) + 14) + 'px ' + safe.bottom + 'px;' +
      'background:radial-gradient(ellipse 85% 50% at 50% 42%,#6d1526,transparent 74%),#0b0a0b;color:#fff;font-family:Poppins,sans-serif;transition:opacity .35s ease}' +
      '#sl.off{opacity:0;pointer-events:none}#sl h1{line-height:1.12;font-weight:800;letter-spacing:-1px;margin:0}#sl h1 b{color:#ff8fa3;font-weight:800}#sl h1 .ln{display:block}' +
      '#sl h1 span span{display:inline-block;opacity:0;transform:translateY(14px);animation:w .5s cubic-bezier(.2,.9,.3,1) forwards}' +
      '@keyframes w{to{opacity:1;transform:none}}#sl .logo{height:28px;filter:brightness(0) invert(1);margin-bottom:30px;opacity:0;animation:w .5s ease forwards}' +
      '#sl .ch{visibility:hidden}#sl .ch.on{visibility:visible}#sl .caret{position:absolute;display:none;width:3px;background:#ff8fa3;animation:blink 1s steps(1) infinite}@keyframes blink{50%{opacity:0}}' +
      '#sl .big{height:46px;filter:brightness(0) invert(1);margin-top:26px;opacity:0;animation:w .7s ease forwards;animation-delay:var(--after,1.2s)}' +
      '#sl h1{font-weight:700 !important;letter-spacing:-.4px !important}' +
      '#sl .pic{max-height:330px;max-width:100%;border-radius:16px;box-shadow:0 0 0 1px rgba(255,255,255,.16),0 20px 50px rgba(0,0,0,.6);margin-bottom:26px;opacity:0;animation:w .6s ease forwards}' +
      '#sl p{font-size:17px;line-height:1.45;color:rgba(255,255,255,.78);margin:22px 0 0;opacity:0;animation:w .5s ease .5s forwards}' +
      '#sl .get{display:inline-block;margin-top:24px;font-size:20px;font-weight:700;background:#8B1A2F;border-radius:14px;padding:12px 22px;opacity:0;animation:w .5s ease .8s forwards}' +
      '#sl .code{margin-top:22px;max-width:330px;font-size:16px;line-height:1.4;color:rgba(255,255,255,.85);opacity:0;animation:w .5s ease 1.3s forwards}#sl .code b{font-weight:800;letter-spacing:1.5px;color:#fff;border:1.5px dashed rgba(255,143,163,.8);border-radius:8px;padding:2px 8px}';
    document.head.appendChild(st);
    const d = document.createElement('div'); d.id = 'sl'; d.className = 'off'; document.body.appendChild(d);
    // Typed out a character at a time behind a caret; <b> words come out in the accent colour. Returns how long the typing takes.
    window.__slide = (html, opt) => {
      opt = opt || {};
      clearInterval(window.__typing);
      if (!html) { d.className = 'off'; return 0; }
      const segs = []; html.replace(/<b>(.*?)<\/b>|([^<]+)/g, (m, b, t) => { segs.push({ b: !!b, t: b || t }); });
      d.innerHTML = (opt.img ? '<img class="pic" src="' + window.__imgs[opt.img] + '">' : '') + (opt.logo ? '<img class="logo" src="' + logo + '">' : '') +
        '<h1 style="font-size:' + (opt.size || 32) + 'px"><span class="typed"></span><span class="caret"></span></h1>' +
        (opt.after ? '<img class="big" src="' + logo + '">' : '') + (opt.sub ? '<p>' + opt.sub + '</p>' : '') +
        (opt.get ? '<div class="get">' + opt.get + '</div>' : '') + (opt.code ? '<div class="code">' + opt.code + '</div>' : '');
      d.className = '';
      // Every letter is laid out from the start, hidden, and shown in turn, so a centred line never moves as it's typed
      // (growing a centred line a letter at a time nudged it sideways on every keystroke).
      const out = d.querySelector('.typed'), caret = d.querySelector('.caret'), ms = opt.ms || 42, start = opt.img ? 500 : 150;
      out.innerHTML = segs.map((x) => { const inner = [...x.t].map((c) => '<span class="ch">' + (c === ' ' ? ' ' : c) + '</span>').join(''); return x.b ? '<b>' + inner + '</b>' : inner; }).join('');
      const chars = [...out.querySelectorAll('.ch')], total = chars.length;
      const place = (i) => { const el = chars[Math.min(i, total) - 1]; if (!el) { caret.style.display = 'none'; return; } const r = el.getBoundingClientRect(), h = d.getBoundingClientRect();
        caret.style.display = ''; caret.style.left = (r.right - h.left + 2) + 'px'; caret.style.top = (r.top - h.top + r.height * 0.12) + 'px'; caret.style.height = (r.height * 0.78) + 'px'; };
      let n = 0;
      setTimeout(() => { window.__typing = setInterval(() => { if (n < total) chars[n].classList.add('on'); n++; place(n); if (n >= total) { clearInterval(window.__typing); d.classList.add('done'); } }, ms); }, start);
      return start + total * ms;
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


  const scroll = (to, ms) => app.evaluate(([to, ms]) => new Promise((done) => {
    // `to` is a fraction of the page, or a section's selector to bring to the top; ms 0 scales to the distance (medium speed).
    const els = [...document.querySelectorAll('#root div')].filter((e) => { const cs = getComputedStyle(e); return /(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 10; });
    const s = els[0]; if (!s) return done();
    const max = s.scrollHeight - s.clientHeight, from = s.scrollTop;
    let y = typeof to === 'number' ? to * max : (() => { const el = document.querySelector(to); return el ? from + el.getBoundingClientRect().top - s.getBoundingClientRect().top - 70 : from; })();
    y = Math.max(0, Math.min(max, y));
    const dur = ms || Math.max(1500, Math.abs(y - from) / 0.22), t0 = performance.now();
    const tick = (t) => { const u = Math.min(1, (t - t0) / dur), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; s.scrollTop = from + (y - from) * e; if (u < 1) requestAnimationFrame(tick); else done(); };
    requestAnimationFrame(tick);
  }), [to, ms]);
  const early = (file) => page.evaluate((f) => { const i = document.getElementById('early'); if (f) { i.src = window.__imgs[f]; i.style.display = 'block'; } else i.style.display = 'none'; }, file);
  const go = (hash) => app.evaluate((h) => { document.body.classList.toggle('rv', h === '#camera'); window.location.hash = h; }, hash);

  // The Mastery map and the quiz need someone who has studied: the website's Mastery seed, run in the app (the question banks
  // Claude wrote for the sample user, a share of each answered, the beginner articles read, Blind Calls, a snapshot five weeks back).
  const BANKS = require(path.join(ROOT, 'site/demo/captured.json')).banks || {};
  await app.evaluate((banks) => {
    Device.setMasteryView({ grapes: 'bunch', shape: 'chart' });
    Object.keys(banks).forEach((k) => Store.set(k, banks[k]));
    WineHistory.getAll().forEach((w) => { try { ScanFlow.unlockLearning({ ...w, confidence: 'high' }); } catch (e) { /* the rest still shows */ } });
    const answer = (setId, pool, n) => (pool || []).slice(0, n).forEach((q) => QuizMastery.recordAnswer(setId, q.q, true));
    [['Tempranillo', 15], ['Grenache', 13], ['Syrah', 12], ['Malbec', 10], ['Nebbiolo', 7]].forEach(([g, n]) => answer('grape:' + g, grapeQuizBank(g), n));
    // Rioja: every question but the Gran Reserva one, so the quiz deals that one (its answers are short enough to fit the screen).
    const rioja = RegionQuizBank.get('Rioja') || [];
    rioja.filter((q) => !/^A Gran Reserva Rioja must meet/.test(q.q)).forEach((q) => QuizMastery.recordAnswer(RegionQuizBank.setId('Rioja'), q.q, true));
    [['Rhône Valley', 13], ['Mendoza', 10], ['Piedmont', 7]].forEach(([r, n]) => answer(RegionQuizBank.setId(r), RegionQuizBank.get(r), n));
    [['red_grapes', 99], ['white_grapes', 10], ['rose', 6], ['sparkling', 8]].forEach(([t, n]) => answer('topic:' + t, QuizMastery.topicPool(t), n));
    Guides.all().slice(0, 8).forEach((g) => { Guides.markRead(g.id); (g.questions || []).forEach((q) => QuizMastery.recordAnswer('guide:' + g.id, q.q, true)); });
    _loadJSON('data/onramp.json').slice(0, 6).forEach((a) => Store.set('vinterest_' + a.id + '_done', '1'));
    const off = [[0.04, -0.06, 0.15], [-0.05, 0.05, 0.2], [0.08, 0.03, 0.12], [-0.03, -0.04, 0.17], [0.06, 0.07, 0.1], [0.02, -0.02, 0.18], [-0.06, 0.04, 0.14]];
    WineHistory.getAll().filter((w) => typeof w.body === 'number' && typeof w.tannins === 'number').slice(0, 7).forEach((w, i) => {
      const c = (v) => Math.max(0, Math.min(1, v)), guess = {}, axes = ['body', 'acidity', 'tannins'];
      axes.forEach((k, j) => { guess[k] = c(w[k] + off[i][j]); });
      const miss = axes.map((k) => Math.abs(guess[k] - w[k])), accuracy = Math.max(0, 1 - miss.reduce((a, b) => a + b, 0) / miss.length * 1.6);
      ScanFlow.saveBlindResult(w, { accuracy, amount: Math.round(accuracy * 40), guess });
    });
    const m = KnowledgeMap.compute(WineHistory.getAll()), then = Date.now() - 35 * 864e5, a = {};
    m.areas.forEach((x) => { a[x.id] = Math.round(x.score * 0.55); });
    Store.setJSON(KnowledgeMap.HISTORY_KEY, { [KnowledgeMap._week(then)]: { t: then, o: Math.round(m.overall * 0.55), a } });
    KnowledgeMap.note(m);
    try { Milestones.check(KnowledgeMap.compute(), Palate.compute()); } catch (e) { /* filed already */ }
  }, BANKS);

  const cdp = await context.newCDPSession(page);
  const frames = [];
  let rec = false;
  cdp.on('Page.screencastFrame', (f) => { if (rec) frames.push({ t: f.metadata && f.metadata.timestamp ? f.metadata.timestamp * 1000 : Date.now(), got: Date.now(), data: Buffer.from(f.data, 'base64') }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  const scene = () => app.evaluate(() => (document.querySelector('[data-testid="reveal-end"]') ? 'end' : ([...document.querySelectorAll('[data-testid="reveal-scene"]')].pop() || {}).dataset?.scene || null));
  // A typed slide, then time to read it: the typing, plus a beat per word.
  const type = async (html, opt, read) => { const ms = await slide(html, opt); const words = html.replace(/<[^>]+>/g, '').split(/\s+/).length;
    await wait(ms + (read != null ? read : Math.max(1600, words * 170))); };
  const marks = {};
  const mark = (k) => { marks[k] = Date.now(); };

  await app.evaluate(() => { ScanFlow.REVEAL_MIN_MS = 120000; });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, everyNthFrame: 1 });
  rec = true;
  const t0 = Date.now();

  // 1 to 5: the accident, the injury, the surgery, the time on my hands, the idea.
  mark(1); await type('On July 25th I was involved in an accident in <b>Muskoka</b>…', { size: 34 });
  mark(2); await type('I broke my tibia in two places, fractured my fibula and <b>shattered my tibial plateau</b>.', { size: 32 });
  mark(3); await type('I had surgery and was left with <b>40 staples, 2 steel plates and 11 screws</b>.', { size: 27, img: 'xray.jpg' });
  mark(4); await type("I was going to be off my feet for <b>3 months</b>, with a lot of time on my hands.", { size: 27, img: 'hospital.jpg' });
  mark(5); await type("But with that time came an opportunity to take an idea I've had for <b>years</b> and build it.", { size: 32 });
  // 6: Introducing, then the logo.
  mark(6); await type('Introducing,', { size: 40, after: true }, 2600);
  // 7: learning, then the first screens in the phone.
  mark(7); await type('I had a chance to learn… <b>a lot</b>. It took a while to get it to resemble something of an app…', { size: 31 });
  await early('early-home.jpg'); await slide('');
  await wait(3200); await early('early-wine.jpg'); await wait(3200);
  // 8: four months later. The scan is made under the slide.
  mark(8); const ms8 = await slide('But, <b>4 months later</b>…', { size: 38 }); await wait(400); await early(null);
  await go('#camera'); await app.locator('[data-testid="scan-file"]').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
  await app.getByTestId('reveal-scene').waitFor({ timeout: 15000 });
  await swipe(); await wait(Math.max(600, ms8 + 1400 - 400 - 1200)); await swipe(true); await wait(300);
  // 9: the whole scan story, each scene for two thirds of the time it reads for, then the rating turned to 93.
  mark(9); await slide('');
  const HOLD = { label: 6, match: 8, taste: 7.5, grape: 8, place: 8, say: 7 };
  for (;;) { const k = await scene(); if (!k || k === 'end') break; await wait((HOLD[k] || 7) / 1.5 * 1000); await swipe(); await wait(450); }
  await app.getByTestId('reveal-end').waitFor({ timeout: 5000 }); await wait(900);
  const dial = app.locator('[role="slider"][aria-label*="Rating"]').first();
  await dial.evaluate((el) => el.focus({ preventScroll: true }));
  const min = Number(await dial.getAttribute('aria-valuemin')) || 50;
  for (let v = min + 1; v <= 93; v++) { await dial.press('ArrowUp'); await wait(30); }
  await dial.evaluate((el) => el.blur()); await wait(2000);
  // 10: WineDNA, down to the sommelier script and stopping there.
  mark(10); await go('#profile'); await wait(1600); await scroll('[data-section="scripts"]', 3800); await wait(3800);
  // 11: a quiz question, answered right, and its fact.
  mark(11); await app.evaluate(() => { Handoff.quiz.set({ mode: 'region', region: 'Rioja' }); }); await go('#quiz');
  await app.locator('.qz-opt').first().waitFor({ timeout: 10000 }); await wait(3000);
  await app.evaluate(() => { const qEl = document.querySelector('.qz-in'), q = (RegionQuizBank.get('Rioja') || []).find((x) => qEl && x.q === qEl.textContent.trim());
    const opts = [...document.querySelectorAll('.qz-opt')], i = q ? opts.findIndex((o) => o.textContent.trim().endsWith(q.opts[q.a])) : 0; (opts[Math.max(0, i)] || opts[0]).click(); });
  await app.getByTestId('quiz-feedback').waitFor({ timeout: 10000 }); await wait(4500);
  // 12: Vinny.
  mark(12); await go('#home'); await wait(900);
  await app.locator('input[aria-label="Ask Vinny"]').pressSequentially(VINNY.q, { delay: 30 });
  await wait(400); await app.locator('input[aria-label="Ask Vinny"]').press('Enter'); await wait(6500);
  // 13: Mastery, top to bottom at a reading pace.
  mark(13); await app.evaluate(() => { try { Milestones.check(KnowledgeMap.compute(), Palate.compute()); } catch (e) { /* none new */ } }); await go('#mastery-map'); await wait(1800); await scroll(1, 0); await wait(1500);
  // 14 and 15: Mel, then the close with the code.
  mark(14); await type('None of this would be possible without my amazing partner, <b>Mel</b>. Like the screws and plates, she held everything together.', { size: 28 }, 3000);
  mark(15); await type('The wine app built just for <b>you</b>.', { logo: true, size: 38, sub: 'Free on iPhone and Android.', get: 'vinterest.app/get', code: 'Use promo code <b>FITZROY</b> for a month of Vinterest Pro on me. Thanks for the support.' }, 4500);
  const SECONDS = Math.ceil((Date.now() - t0) / 1000);
  rec = false;
  await cdp.send('Page.stopScreencast').catch(() => {});
  await context.close();
  fs.writeFileSync(OUT.replace(/\.mp4$/, '-marks.json'), JSON.stringify(Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, (v - t0) / 1000]))));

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
  await run(full, [...input, '-vf', 'scale=1080:1920', '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-b:v', '12M', '-movflags', '+faststart', OUT], feed);
  // The cover: the X-ray slide once its words are typed.
  const ct = marks[4] - 600, cover = frames.reduce((best, f) => (Math.abs(f.t - ct) < Math.abs(best.t - ct) ? f : best));
  await run(full, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-i', 'pipe:0', '-vf', 'scale=1080:1920', '-q:v', '2', OUT.replace(/\.mp4$/, '-cover.jpg')], (s) => { s.end(cover.data); });
  console.log(`Saved ${path.relative(ROOT, OUT)} (${SECONDS}s, ${frames.length} painted frames) and its cover`);
} finally {
  await browser.close();
  server.kill();
}
