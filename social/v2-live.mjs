// The Vinterest 2.0 announcement, live: the real app running in a drawn iPhone that fills the frame, for TikTok and
// Instagram Reels (1080 x 1920). A title card, then a part a feature: a short card naming it, then the app itself
// doing it (Home wiping from the old look to the new and scrolling, PodGlass playing, the cellar picking a bottle
// for roast lamb, the course on Spain opening its Rioja chapter, a wine list with its matches, one of the new Wine
// Basics questions answered), then where to get it. V2_ONLY=questions is the post about the new questions alone. Nothing is laid over the app while it plays (Carey, 31 Dec 2026: labels over the phone looked odd).
// Silent: add a sound in the app you post from. Built as social/scan-of-day.mjs is: the app in an iframe at an
// iPhone 15's size, at its own size on whole pixels, recorded from Chrome's screencast. Run after `npm run build`:
// `node social/v2-live.mjs`. Writes video/vinterest-2.0-live.mp4 (H.264, needs a full ffmpeg) and its cover.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { chromium } from '@playwright/test';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SAMPLE = require(path.join(ROOT, 'data/onboarding-sample.json'));
const PORT = 4186, FPS = 30;
const W = 393, H = 852, INSET = { top: 59, bottom: 34 }, BEZEL = 13, RADIUS = 55;
// 540 x 960 drawn at 2x. The platforms cover 110 from the top, 210 from the foot and 75 from the right; the cards'
// words sit inside what's left, and the phone is centred with only its bezel reaching the button column.
const FW = 540, FH = 960, SAFE = { top: 110, bottom: 210, left: 30, right: 75 };
const BW = W + 2 * BEZEL, BH = H + 2 * BEZEL, PX = Math.floor((FW - BW) / 2), PTOP = Math.floor((FH - BH) / 2);
// V2_ONLY=questions makes the post about the new questions alone (video/vinterest-2.0-questions.mp4).
// V2_ONLY=hook is the announcement cut to the short-video rules: the hook in the first second, no title card,
// quick cards, about 30 seconds (video/vinterest-2.0-hook.mp4).
const ONLY = process.env.V2_ONLY || '';
const OUT = path.join(ROOT, `video/vinterest-2.0-${ONLY || 'live'}.mp4`);
// How many questions 2.0 adds to Wine Basics, counted from the bank itself so the words can't drift from it.
const DEEP = require(path.join(ROOT, 'data/quiz-deep.json')), NEW_QS = Object.values(DEEP).reduce((n, a) => n + a.length, 0), TOPICS = Object.keys(DEEP).length;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fullFfmpeg = () => { try { const r = spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' }); return r.status === 0 && /libx264/.test(r.stdout) ? 'ffmpeg' : null; } catch (e) { return null; } };
const run = (bin, args, feed) => new Promise((res, rej) => { const ff = spawn(bin, args, { stdio: [feed ? 'pipe' : 'ignore', 'ignore', 'inherit'] });
  ff.on('exit', (c) => (c === 0 ? res() : rej(new Error(path.basename(bin) + ' failed')))); ff.on('error', rej); if (feed) feed(ff.stdin); });
const b64 = (f, type) => `data:${type};base64,` + fs.readFileSync(path.join(ROOT, f)).toString('base64');
// The Signature colours behind the cards and the phone.
const SIG = 'radial-gradient(62% 46% at 18% 14%,rgba(209,28,64,.95),transparent 100%),radial-gradient(52% 40% at 92% 52%,rgba(106,35,130,.9),transparent 100%),' +
  'radial-gradient(36% 26% at 90% 4%,rgba(247,174,63,.7),transparent 100%),radial-gradient(30% 24% at 2% 62%,rgba(255,124,154,.4),transparent 100%),radial-gradient(50% 30% at 40% 104%,rgba(106,35,130,.6),transparent 100%),#0B0708';

fs.mkdirSync(path.dirname(OUT), { recursive: true });
const server = spawn(process.execPath, [path.join(ROOT, 'scripts/serve.mjs'), 'dist', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
await wait(800);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'], ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
try {
  const context = await browser.newContext({ viewport: { width: FW, height: FH }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-GB', timezoneId: 'Europe/London' });
  const wines = SAMPLE.user.wines.filter((w) => w.rating).map((w, i) => ({ ...w, scanned_at: new Date(Date.now() - i * 3 * 864e5).toISOString() }));
  await context.addInitScript(({ wines }) => {
    if (location.pathname === '/__frame.html') return;
    window.VINTEREST_REVEAL = 'off'; window.VINTEREST_DETAIL = 'all'; window.VINTEREST_WHATSNEW = 'off'; window.VINTEREST_HELLO = 'off';
    if (!sessionStorage.getItem('__seeded')) {
      sessionStorage.setItem('__seeded', '1');
      const seed = { vinterest_onboarded: '1', vinterest_age_ok: '1', vinterest_region: 'uk', vinterest_currency: 'GBP', vinterest_pro: '1', vinterest_wines: JSON.stringify(wines),
        vinterest_onramp_1_done: '1', vinterest_wineDNA_unlock_seen: '1', vinterest_dna_welcome_seen: '1', vinterest_detail_intro: '1', vinterest_welcome_seen: '2.0.0',
        vinterest_wrapped_dismissed: String(new Date().getFullYear()),
        vinterest_xp_v3: JSON.stringify({ version: 1, accounts: { local: { total: 1240, events: [], scansThisWeek: [], totalRatings: 11, grapesSeen: [], quizCompleted: {}, quizStreaks: {} } } }) };
      for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
    }
  }, { wines });
  await context.route(/^https?:\/\/(?!localhost[:/])/, (route) => route.fulfill({ contentType: 'text/plain', body: '' }));
  await context.route('**/claude', (route) => route.fulfill({ contentType: 'application/json', body: '{"text":""}' }));
  await context.route('**/me', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ signedIn: false, accounts: false, tier: 'free' }) }));
  const page = await context.newPage();
  page.on('pageerror', (e) => console.warn('page error:', e.message));
  const icons = '<svg width="72" height="18" viewBox="0 0 72 18"><rect x="0" y="11" width="4" height="6" rx="1" fill="#fff"/><rect x="6" y="8" width="4" height="9" rx="1" fill="#fff"/><rect x="12" y="4.5" width="4" height="12.5" rx="1" fill="#fff"/><rect x="18" y="1" width="4" height="16" rx="1" fill="#fff"/><rect x="38.5" y="2.5" width="29" height="14" rx="4.5" fill="none" stroke="rgba(255,255,255,.5)"/><rect x="40.5" y="4.5" width="25" height="10" rx="2.5" fill="#fff"/></svg>';
  const FRAME = `<!doctype html><html><head><meta name="viewport" content="width=${FW}">
    <link rel="stylesheet" href="http://localhost:${PORT}/fonts/fonts.css"><style>
    html,body{margin:0;width:${FW}px;height:${FH}px;overflow:hidden;background:${SIG};font-family:Poppins,sans-serif;color:#fff}
    #ph{position:absolute;left:${PX}px;top:${PTOP}px;width:${BW}px;height:${BH}px;border-radius:${RADIUS + BEZEL}px;background:#050505;
      box-shadow:inset 0 0 0 2px #2c2b2e,inset 0 0 0 4px #121113,0 0 0 1.5px #6a696e,0 0 0 3px #1d1c1f,0 30px 80px rgba(0,0,0,.6)}
    .btn{position:absolute;width:4px;background:linear-gradient(90deg,#3a393d,#6a696e);border-radius:2px}
    #scr{position:absolute;left:${BEZEL}px;top:${BEZEL}px;width:${W}px;height:${H}px;border-radius:${RADIUS}px;overflow:hidden;background:#000}
    #scr iframe{border:0;width:${W}px;height:${H}px;display:block}
    #sb{position:absolute;left:0;right:0;top:0;height:${INSET.top}px;pointer-events:none;font:600 17px/1 Poppins,sans-serif}
    #sb .t{position:absolute;left:0;width:150px;top:21px;text-align:center}#sb .i{position:absolute;right:34px;top:21px}
    #isl{position:absolute;left:50%;top:11px;width:126px;height:37px;margin-left:-63px;border-radius:19px;background:#000}
    #hi{position:absolute;left:50%;bottom:8px;width:134px;height:5px;margin-left:-67px;border-radius:3px;background:rgba(255,255,255,.9)}
    /* Home as it was, over the app, until the wipe takes it away. */
    #old{position:absolute;inset:0;pointer-events:none;background:#0d0d0f url(${b64('whatsnew/home-before.jpg', 'image/jpeg')}) left top/102% auto no-repeat;clip-path:inset(0 0 0 0);transition:clip-path 1.1s cubic-bezier(.65,0,.2,1)}
    #old.gone{clip-path:inset(0 100% 0 0)}
    #old:after{content:"";position:absolute;inset:0;background:rgba(5,4,5,.58);transition:opacity .35s}
    #old.clear:after{opacity:0}
    #old.hk:after{background:rgba(5,4,5,.86)}
    #oldw{position:absolute;inset:0;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;padding:0 30px;font-size:54px;font-weight:200;letter-spacing:-1.5px;transition:opacity .3s}
    #oldw.hook{font-size:42px;line-height:1.05;letter-spacing:-1.4px;font-weight:300;z-index:2}#oldw small{display:block;font-size:13px;font-weight:500;letter-spacing:.2em;text-transform:uppercase;margin-bottom:14px}
    #oldw.off{opacity:0}
    #edge{pointer-events:none;position:absolute;top:0;bottom:0;right:-3px;width:3px;background:#fff;box-shadow:0 0 22px 5px rgba(255,255,255,.8);opacity:0;transition:right 1.1s cubic-bezier(.65,0,.2,1)}
    #edge.go{right:100%;opacity:1}#edge.done{opacity:0;transition:opacity .2s}
    #dot{position:absolute;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,255,255,.34);box-shadow:0 0 0 1.5px rgba(255,255,255,.75);opacity:0;pointer-events:none;z-index:99999}
    #dot.on{animation:dot .5s ease-out}@keyframes dot{0%{opacity:0;transform:scale(1.5)}25%{opacity:1;transform:scale(1)}70%{opacity:1;transform:scale(.86)}100%{opacity:0;transform:scale(1.1)}}
    /* The cards: the whole frame, a label, a few light words and a line, inside what the platforms leave clear. */
    #sl.quick{transition:opacity .18s ease}
    #sl{position:fixed;inset:0;z-index:100000;display:flex;flex-direction:column;justify-content:center;box-sizing:border-box;padding:${SAFE.top}px ${SAFE.right + 6}px ${SAFE.bottom}px ${SAFE.left + 12}px;background:${SIG};transition:opacity .32s ease}
    #sl.off{opacity:0;pointer-events:none}
    #sl .k{font-size:13px;font-weight:500;letter-spacing:.2em;text-transform:uppercase;margin-bottom:14px;opacity:0;animation:w .5s ease forwards}
    #sl .k.big{font-size:22px;font-weight:300;letter-spacing:0;text-transform:none}
    #sl h1{font-size:58px;line-height:.98;font-weight:200;letter-spacing:-2.2px;margin:0}
    #sl h1.big{font-size:76px;letter-spacing:-3px}#sl h1 b{font-weight:200;display:block;font-size:170px;line-height:.86;letter-spacing:-9px;margin-left:-7px}
    #sl h1 span{display:inline-block;opacity:0;transform:translateY(30px);animation:w .62s cubic-bezier(.2,.8,.2,1) forwards}
    @keyframes w{to{opacity:1;transform:none}}
    #sl p{font-size:18px;line-height:1.35;font-weight:300;color:rgba(255,255,255,.92);margin:18px 0 0;opacity:0;transform:translateY(14px);animation:w .55s ease .45s forwards}
    #sl .r{width:104px;height:2px;background:#fff;margin-top:24px;transform-origin:0 50%;transform:scaleX(0);animation:r .7s cubic-bezier(.2,.8,.2,1) .55s forwards}@keyframes r{to{transform:scaleX(1)}}
    #sl img{height:30px;align-self:flex-start;filter:brightness(0) invert(1);margin-bottom:30px;opacity:0;animation:w .5s ease forwards}
    #sl .get{align-self:flex-start;margin-top:28px;font-size:15px;font-weight:500;letter-spacing:.2em;text-transform:uppercase;padding:14px 20px;box-shadow:0 0 0 1.5px #fff;opacity:0;animation:w .5s ease .8s forwards}
    </style></head><body><div id="ph">
      <div class="btn" style="left:-5px;top:128px;height:32px"></div><div class="btn" style="left:-5px;top:196px;height:62px"></div>
      <div class="btn" style="left:-5px;top:272px;height:62px"></div><div class="btn" style="right:-5px;top:230px;height:100px;background:linear-gradient(90deg,#6a696e,#3a393d)"></div>
      <div id="scr"><iframe src="http://localhost:${PORT}/index.html#home"></iframe><div id="old"><div id="oldw">Before</div></div><div id="edge"></div>
        <div id="sb"><div class="t">9:41</div><div class="i">${icons}</div></div><div id="isl"></div><div id="hi"></div></div>
    </div><div id="dot"></div><div id="sl" class="off"></div></body></html>`;
  await (await context.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: INSET.top, topMax: INSET.top, bottom: INSET.bottom, bottomMax: INSET.bottom } });
  await page.route('**/__frame.html', (route) => route.fulfill({ contentType: 'text/html', body: FRAME }));
  await page.goto(`http://localhost:${PORT}/__frame.html`);
  const app = await (await page.waitForSelector('iframe')).contentFrame();
  await app.waitForLoadState();
  await app.evaluate(() => document.fonts.ready);
  await page.evaluate(() => document.fonts.ready);
  await app.getByTestId('home-headline').waitFor({ timeout: 30000 });
  const logo = b64('logo.png', 'image/png');
  await page.evaluate((logo) => {
    const d = document.getElementById('sl');
    window.__slide = (o) => {
      if (!o) { d.className = 'off'; return; }
      const step = o.fast ? 0.045 : 0.1, words = (s) => s.split(' ').map((w, i) => '<span style="animation-delay:' + (0.04 + i * step).toFixed(2) + 's' + (o.fast ? ';animation-duration:.4s' : '') + '">' + w + '</span>').join(' ');
      d.innerHTML = (o.logo ? '<img src="' + logo + '">' : '') + (o.kick ? '<div class="k' + (o.big ? ' big' : '') + '">' + o.kick + '</div>' : '') +
        '<h1 class="' + (o.big ? 'big' : '') + '">' + o.h.split('|').map(words).join('<br>') + (o.num ? '<b><span style="animation-delay:.5s">' + o.num + '</span></b>' : '') + '</h1>' +
        (o.sub ? '<p>' + o.sub + '</p>' : '') + (o.get ? '<div class="get">' + o.get + '</div>' : '') + '<div class="r"></div>';
      d.className = o.fast ? 'quick' : '';
    };
    window.__dot = (x, y) => { const e = document.getElementById('dot'); e.style.left = x + 'px'; e.style.top = y + 'px'; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); };
  }, logo);
  // In the app: no scroll bars, no XP chip or moment card over it, and what each part needs.
  await app.evaluate(() => {
    const st = document.createElement('style');
    st.textContent = 'html,body{background:#0B0708 !important}[data-testid=status-strip]{background:#0B0708 !important}*::-webkit-scrollbar{display:none}.xp-chip,[data-testid="moment-card"]{display:none !important}';
    document.head.appendChild(st);
    Entitlement.isPro = () => true;
    // The scrolling area in view, moved smoothly.
    window.__scroller = () => [...document.querySelectorAll('#root *')].filter((e) => e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.clientHeight > 300).sort((a, b) => b.clientHeight - a.clientHeight)[0];
    window.__scroll = (by, ms) => new Promise((res) => { const el = window.__scroller(); if (!el) return res(); const from = el.scrollTop, t0 = performance.now();
      const step = (now) => { const x = Math.min(1, (now - t0) / ms), e = x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; el.scrollTop = from + by * e; if (x < 1) requestAnimationFrame(step); else res(); }; requestAnimationFrame(step); });
    window.__go = (hash) => { if (hash === '#learn') { location.hash = hash; return; } location.hash = '#home'; setTimeout(() => { location.hash = hash; }, 60); };
    // A cellar part built: five of their bottles and two not yet opened.
    const RACK = { 'Viña Ardanza Reserva': 2, 'Imperial Reserva': 3, 'Viña Tondonia Reserva': 1, 'Châteauneuf-du-Pape La Crau': 2, 'Catena Malbec': 4 };
    WineHistory.getAll().forEach((w) => { if (RACK[w.name]) Cellar.set(w, RACK[w.name]); });
    [{ name: 'Barolo Bussia', producer: 'Poderi Aldo Conterno', vintage: 2021, region: 'Barolo', country: 'Italy', type: 'red', grapes: ['Nebbiolo'], body: 0.78, tannins: 0.88, acidity: 0.74, n: 2 },
      { name: 'Chablis', producer: 'William Fèvre', vintage: 2022, region: 'Chablis', country: 'France', type: 'white', grapes: ['Chardonnay'], body: 0.4, acidity: 0.8, texture: 0.3, n: 2 }]
      .forEach(({ n, ...w }) => { WineHistory.track({ ...w, sweetness: 0.03, tasting_notes: [], confidence: 'high' }); const x = WineHistory.find(w); if (x) Cellar.set(x, n); });
    // PodGlass needs an account and the server: here this week's episode is already recorded, over a silent recording.
    const secs = 214, rate = 3000, n = rate * secs, b = new Uint8Array(44 + n).fill(128), dv = new DataView(b.buffer), str = (o, t) => [...t].forEach((c, i) => { b[o + i] = c.charCodeAt(0); });
    str(0, 'RIFF'); dv.setUint32(4, 36 + n, true); str(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, rate, true); dv.setUint32(28, rate, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true); str(36, 'data'); dv.setUint32(40, n, true);
    const hush = URL.createObjectURL(new Blob([b], { type: 'audio/wav' })), at = (k) => new Date(Date.now() - k * 7 * 864e5), all = WineHistory.getAll();
    const eps = [0, 1, 2, 3].map((k) => { const o = PodGlass.outline(all, at(k)) || PodGlass.outline(all, new Date()); return o && { period: o.period, title: o.title, summary: o.lines, seconds: [214, 198, 221, 206][k], script: PodGlass.sampleInfo().script, outline: o }; }).filter(Boolean);
    if (eps.length) { PodGlass.card = () => ({ outline: eps[0].outline, need: null, recorded: true, count: eps.length }); PodGlass.open = (id) => Promise.resolve({ ...(eps.find((e) => e.period === id) || eps[0]), audio: hush }); PodGlass.cached = () => eps; PodGlass.plan = () => 'pro'; }
    // Red wine basics finished, so its row shows the levels beyond it and a round asks the new questions.
    QuizMastery.topicPool('red_grapes').forEach((q) => QuizMastery.recordAnswer('topic:red_grapes', q.q, true));
    window.__right = () => { const shown = [...document.querySelectorAll('#root *')].map((e) => e.textContent.trim());
      const all = [...Object.values(_loadJSON('data/quiz-deep.json')).flat(), ...QuizMastery.topicPool('red_grapes')]; const q = all.find((x) => shown.includes(x.q)); return q ? q.opts[q.a] : null; };
    // A course part done: Spain's first chapters read and answered.
    Courses.chapters('Spain').slice(0, 3).forEach((c, i) => { const qs = Courses.pool('Spain', c.ch); Courses.markRead('Spain', c.ch); qs.slice(0, i < 2 ? qs.length : 2).forEach((q) => QuizMastery.recordAnswer(Courses.setId('Spain', c.ch), q.q, true)); });
  });
  const slide = (o) => page.evaluate((o) => window.__slide(o), o || null);
  const scroll = (by, ms) => app.evaluate(([by, ms]) => window.__scroll(by, ms), [by, ms]);
  const go = async (hash, before) => { await wait(480); await app.evaluate(([h, b]) => { if (b) (0, eval)(b); window.__go(h); }, [hash, before || '']); };
  // A tap as a finger would: a soft dot where it lands, then the tap.
  const tap = async (loc) => { await loc.scrollIntoViewIfNeeded().catch(() => {}); const bx = await loc.boundingBox(); if (!bx) { console.warn('nothing to tap'); return; }
    await page.evaluate(([x, y]) => window.__dot(x, y), [bx.x + bx.width / 2, bx.y + bx.height / 2]); await wait(230); await loc.click({ force: true }).catch((e) => console.warn('tap failed:', e.message)); };

  // The right answer to the question showing, tapped.
  const answer = async () => { const right = await app.evaluate(() => window.__right()); if (!right) { console.warn('no question found'); return; } await tap(app.getByTestId('quiz-options').getByText(right, { exact: true }).first()); };
  const LIST = `Handoff.wineList.set({ demo: false, currency: 'GBP', wines: [
      { name: 'Viña Ardanza Reserva', pr: 'La Rioja Alta', type: 'red', region: 'Rioja', country: 'Spain', vintage: 2017, price: '68', grape: 'Tempranillo', style: '66601' },
      { name: 'Ribera del Duero Crianza', pr: 'Emilio Moro', type: 'red', region: 'Ribera del Duero', country: 'Spain', vintage: 2021, price: '54', grape: 'Tempranillo', style: '77601' },
      { name: 'Crozes-Hermitage', pr: 'Alain Graillot', type: 'red', region: 'Crozes-Hermitage', country: 'France', vintage: 2021, price: '62', grape: 'Syrah', style: '67601' },
      { name: 'Chianti Classico', pr: 'Fontodi', type: 'red', region: 'Tuscany', country: 'Italy', vintage: 2020, price: '58', grape: 'Sangiovese', style: '57701' },
      { name: 'Malbec', pr: 'Catena', type: 'red', region: 'Mendoza', country: 'Argentina', vintage: 2021, price: '44', grape: 'Malbec', style: '86501' },
      { name: 'Beaujolais-Villages', pr: 'Louis Jadot', type: 'red', region: 'Beaujolais', country: 'France', vintage: 2022, price: '36', grape: 'Gamay', style: '32701' } ] })`;
  const cdp = await context.newCDPSession(page);
  const frames = []; let rec = false;
  cdp.on('Page.screencastFrame', (f) => { if (rec) frames.push({ t: f.metadata && f.metadata.timestamp ? f.metadata.timestamp * 1000 : Date.now(), data: Buffer.from(f.data, 'base64') }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });

  if (ONLY === 'hook') await page.evaluate(() => { document.getElementById('old').classList.add('hk'); const w = document.getElementById('oldw'); w.className = 'hook'; w.innerHTML = '<small>Vinterest 2.0</small>Your wine app is now the colour of the wines you drink.'; });
  else await slide(ONLY === 'questions' ? { kick: 'New in Vinterest 2.0', h: `${NEW_QS} new|questions.`, sub: `Five levels in every Wine Basics topic.` } : { kick: 'Introducing…', h: 'Vinterest', num: '2.0', big: true });
  await wait(300);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, everyNthFrame: 1 });
  rec = true;
  const t0 = Date.now(), at = (s) => wait(Math.max(0, t0 + s * 1000 - Date.now()));
  let t = 2.7;
  const card = async (o, hold = 1.7) => { await at(t); await slide(o); t += hold; };
  const open = async () => { await at(t); await slide(null); };

  if (ONLY === 'questions') {
    await page.evaluate(() => { document.getElementById('old').remove(); document.getElementById('edge').remove(); }); // the old Home is the announcement's alone
    // The post about the questions alone: Learn's Wine Basics with its levels, then a round of the new questions.
    await at(t); await go('#learn'); await at(t + 0.6); await slide(null);
    await at(t + 1.2); await app.getByTestId('basics-level-red_grapes').evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    await at(t + 3.6); await tap(app.getByTestId('basics-level-red_grapes'));
    t += 5.0;
    for (let i = 0; i < 3; i++) { await at(t); await answer(); await at(t + 3.9); if (i < 2) await tap(app.getByTestId('quiz-feedback')); t += 4.6; }
    await card({ kick: `${TOPICS} topics · 5 levels`, h: 'From the basics|to Expert.', sub: 'Red, white, rosé, sparkling, orange and sweet wines, regions, tasting and food.' }, 3.0);
  } else if (ONLY === 'hook') {
    // The cut written to the short-video rules: the hook in the first second (the claim over the old Home, then the
    // wipe that proves it), no title card to sit through, a one-second card a feature and the app straight after,
    // the most relatable feature second, and an end line that sends them back to the start.
    t = 0;
    const flash = async (kick, h) => { await at(t); await slide({ kick, h, fast: true }); t += 1.25; };
    await at(1.5); await page.evaluate(() => { document.getElementById('oldw').className = 'hook off'; document.getElementById('old').classList.add('clear'); });
    await at(1.75); await page.evaluate(() => { document.getElementById('old').classList.add('gone'); document.getElementById('edge').className = 'go'; });
    await at(2.9); await page.evaluate(() => { document.getElementById('edge').className = 'go done'; });
    await at(3.1); scroll(600, 2000);
    t = 5.3;
    await flash('02 · Your cellar', 'It knows which|bottle to open|tonight.');
    await go('#cellar'); await open();
    await at(t + 0.75); await tap(app.getByTestId('cellar-dinner').getByText('Roast lamb', { exact: true }).first());
    await at(t + 2.0); scroll(200, 1100);
    t += 3.5;
    await flash('03 · PodGlass', 'A weekly episode|about your|own wines.');
    await go('#podglass'); await open();
    await at(t + 0.7); await tap(app.getByTestId('podglass-play').first());
    await at(t + 1.9); scroll(230, 1000);
    t += 3.2;
    await flash('04 · Better matching', 'One wine,|one match.');
    await go('#winelist', LIST); await open();
    await at(t + 0.7); scroll(430, 2200);
    t += 3.2;
    await flash('05 · Wine Basics', `${NEW_QS} new|questions.`);
    await go('#quiz', `Handoff.quiz.set({ mode: 'practice', topicId: 'red_grapes' })`); await open();
    await at(t + 1.1); await answer();
    t += 3.9;
    await flash('06 · Country courses', 'Learn a country,|a region|at a time.');
    await go('#course', `Handoff.course.set({ country: 'Spain', ch: null })`); await open();
    await at(t + 0.9); await tap(app.getByText('Rioja', { exact: true }).first());
    await at(t + 1.9); scroll(340, 1300);
    t += 3.5;
  } else {
    // 1. The look: Home as it was, wiped away to Home as it is, then down the page.
    await card({ kick: '01 · Redesigned', h: 'A whole|new look.', sub: 'In colours taken from the wines you choose.' }, 2.0);
    await open();
    await at(t + 1.2); await page.evaluate(() => { document.getElementById('oldw').className = 'off'; document.getElementById('old').classList.add('clear'); });
    await at(t + 1.6); await page.evaluate(() => { document.getElementById('old').classList.add('gone'); document.getElementById('edge').className = 'go'; });
    await at(t + 2.75); await page.evaluate(() => { document.getElementById('edge').className = 'go done'; });
    await at(t + 3.1); scroll(620, 2300);
    t += 5.7;
    // 2. PodGlass: this week's episode, played.
    await card({ kick: '02 · New', h: 'PodGlass.', sub: 'A short episode about your own wines, every week.' });
    await go('#podglass');
    await open();
    await at(t + 0.9); await tap(app.getByTestId('podglass-play').first());
    await at(t + 3.2); scroll(240, 1300);
    t += 4.9;
    // 3. The cellar: what's at home, then a bottle for roast lamb.
    await card({ kick: '03 · New', h: 'Your cellar.', sub: 'Know which bottle to open tonight.' });
    await go('#cellar');
    await open();
    await at(t + 1.5); await tap(app.getByTestId('cellar-dinner').getByText('Roast lamb', { exact: true }).first());
    await at(t + 3.3); scroll(200, 1400);
    t += 5.2;
    // 4. Country courses: Spain, then its chapter on Rioja.
    await card({ kick: '04 · New', h: 'Country|courses.', sub: 'Twelve wine countries, a chapter a region.' });
    await go('#course', `Handoff.course.set({ country: 'Spain', ch: null })`);
    await open();
    await at(t + 1.3); scroll(160, 1100);
    await at(t + 2.5); await tap(app.getByText('Rioja', { exact: true }).first()); // (a tap, so no card covers it: the app's own change of screen shows)
    await at(t + 3.6); scroll(380, 1700);
    t += 5.6;
    // 5. Better matching: a wine list, every bottle with their match.
    await card({ kick: '05 · Improved', h: 'Better|matching.', sub: 'The same match from a label, a shelf or a list.' });
    await go('#winelist', LIST);
    await open();
    await at(t + 1.3); scroll(430, 2800);
    t += 4.8;
    // 6. The new questions: one of them, answered.
    await card({ kick: '06 · New', h: `${NEW_QS} new|questions.`, sub: 'Five levels in every Wine Basics topic.' });
    await go('#quiz', `Handoff.quiz.set({ mode: 'practice', topicId: 'red_grapes' })`);
    await open();
    await at(t + 1.5); await answer();
    t += 5.2;
  }
  // Where to get it.
  await at(t); await slide(ONLY === 'hook' ? { logo: true, h: 'Vinterest 2.0|is out.', sub: 'Yours won\'t look like this one.', get: 'vinterest.app/get' } : { logo: true, h: '2.0 is here.', sub: 'Free on iPhone and Android.', get: 'vinterest.app/get' });
  const SECONDS = Math.ceil(t + (ONLY === 'hook' ? 3.0 : 3.7));
  await at(SECONDS + 0.2);
  rec = false;
  await cdp.send('Page.stopScreencast').catch(() => {});
  await context.close();

  frames.sort((a, b) => a.t - b.t);
  if (frames.length < 20) throw new Error('only ' + frames.length + ' frames were captured');
  const total = SECONDS * FPS, feed = (stdin) => { let i = 0;
    const write = (k) => { if (k >= total) return stdin.end(); const tt = t0 + (k * 1000) / FPS; while (i + 1 < frames.length && frames[i + 1].t <= tt) i++;
      if (stdin.write(frames[i].data)) setImmediate(() => write(k + 1)); else stdin.once('drain', () => write(k + 1)); };
    stdin.on('error', () => {}); write(0); };
  const full = fullFfmpeg(); if (!full) throw new Error('needs an ffmpeg with H.264');
  await run(full, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', 'pipe:0',
    '-vf', 'scale=1080:1920', '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-preset', 'slow', '-crf', '15', '-movflags', '+faststart', OUT], feed);
  const ct = t0 + (ONLY === 'hook' ? 900 : 2400), cover = frames.reduce((best, f) => (Math.abs(f.t - ct) < Math.abs(best.t - ct) ? f : best));
  await run(full, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-i', 'pipe:0', '-vf', 'scale=1080:1920', '-q:v', '2', OUT.replace(/\.mp4$/, '-cover.jpg')], (s) => { s.end(cover.data); });
  console.log(`Saved ${path.relative(ROOT, OUT)} (${SECONDS}s, ${frames.length} painted frames) and its cover`);
} finally { await browser.close(); server.kill(); }
