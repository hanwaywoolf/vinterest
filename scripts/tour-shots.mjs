// The pictures in the tour of a big release (WhatsNewTour, data/whats-new.json): the app's real screens for the
// sample drinker, taken from the built app. Run after `npm run build`: node scripts/tour-shots.mjs [port] [only]
// It serves dist/ itself unless a port is given. whatsnew/home-before.jpg is the one picture it doesn't take:
// that is Home as it was before the redesign, built from commit 137786f. No call leaves the machine.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// SHOT_SCALE and SHOT_QUALITY take sharper pictures (3 and 92 for the ads in social/reddit-ads-v2.mjs).
// SHOT_DIR=<folder> writes elsewhere (the films in social/ take theirs with `films` as the second argument).
const OUT = process.env.SHOT_DIR ? path.resolve(process.env.SHOT_DIR) : path.join(ROOT, 'whatsnew');
const fixture = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/onboarding-sample.json'), 'utf8'));
let PORT = Number(process.argv[2]) || 0, server = null;
const only = process.argv[3] || '';
if (!PORT) { PORT = 4189; server = spawn('node', [path.join(ROOT, 'scripts/serve.mjs'), 'dist', String(PORT)], { cwd: ROOT, stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1200)); }

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
try {
  const ctx = await browser.newContext({ viewport: { width: 520, height: 932 }, deviceScaleFactor: Number(process.env.SHOT_SCALE) || 1.5, serviceWorkers: 'block' });
  await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await ctx.route(/\/(claude|podglass|shop-match|config|me)$/, (r) => r.fulfill({ contentType: 'application/json', body: '{"text":""}' }));
  const page = await ctx.newPage();
  // Room at the top for the drawn phone's island, as a real phone's status bar takes.
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 50, topMax: 50 } });
  await page.addInitScript((wines) => {
    window.VINTEREST_WHATSNEW = 'off'; window.VINTEREST_HELLO = 'off'; window.VINTEREST_MOTION = 'off'; window.VINTEREST_REVEAL = 'off';
    // No scroll bar down the picture's edge.
    document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '*::-webkit-scrollbar{display:none}*{scrollbar-width:none}'; document.head.appendChild(st); });
    if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    localStorage.clear();
    const stamp = Date.now();
    localStorage.setItem('vinterest_wines', JSON.stringify(wines.filter((w) => w.rating).map((w, i) => ({ ...w, scanned_at: new Date(stamp - i * 86400000 * 3).toISOString() }))));
    Object.entries({ vinterest_onboarded: '1', vinterest_age_ok: '1', vinterest_region: 'uk', vinterest_currency: 'GBP', vinterest_detail_intro: '1', vinterest_welcome_seen: '2.0.0',
      vinterest_wineDNA_unlock_seen: '1', vinterest_dna_welcome_seen: '1', vinterest_wrapped_dismissed: String(new Date().getFullYear()) }).forEach(([k, v]) => localStorage.setItem(k, v));
  }, fixture.user.wines);
  // The app's own column, without the dark either side of it on a wide window.
  const shot = async (name) => {
    // The strip behind a phone's status bar is drawn by the picture's own phone, so it's the stage's black here.
    await page.evaluate(() => { const e = document.querySelector('[data-testid="status-strip"]'); if (e) e.style.background = '#0B0708'; });
    await page.waitForTimeout(120);
    const r = await page.evaluate(() => { let e = document.querySelector('#root'); while (e.firstElementChild && e.getBoundingClientRect().width > 450) e = e.firstElementChild; const b = e.getBoundingClientRect(); return { x: Math.round(b.left), w: Math.round(b.width) }; });
    await page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: Number(process.env.SHOT_QUALITY) || 70, clip: { x: r.x, y: 0, width: r.w, height: 932 } });
    console.log(name);
  };
  const go = async (hash, before) => { await page.evaluate(([h, b]) => { Entitlement.isPro = () => true; if (b) (0, eval)(b); location.hash = '#home'; setTimeout(() => { location.hash = h; }, 60); }, [hash, before || '']); await page.waitForTimeout(1600); };
  const want = (k) => (!only && k) || only === k || (only === 'films' && k !== 'home');
  // The page's own scrolling area, moved by a set amount.
  const scrollBy = (by) => page.evaluate((by) => { const el = [...document.querySelectorAll('#root *')].filter((e) => e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.clientHeight > 300).sort((a, b) => b.clientHeight - a.clientHeight)[0]; if (el) el.scrollTop += by; }, by).then(() => page.waitForTimeout(350));
  const films = only === 'films';
  await page.goto(`http://localhost:${PORT}/#home`);
  await page.waitForTimeout(11000); // Vinny's suggestion has typed and gone
  if (want('home')) await shot('home-after');

  if (want('cellar')) {
    await go('#cellar', `(() => { const RACK = { 'Viña Ardanza Reserva': 2, 'Imperial Reserva': 3, 'Viña Tondonia Reserva': 1, 'Châteauneuf-du-Pape La Crau': 2, 'Catena Malbec': 4 };
      WineHistory.getAll().forEach((w) => { if (RACK[w.name]) Cellar.set(w, RACK[w.name]); });
      [{ name: 'Barolo Bussia', producer: 'Poderi Aldo Conterno', vintage: 2021, region: 'Barolo', country: 'Italy', type: 'red', grapes: ['Nebbiolo'], body: 0.78, tannins: 0.88, acidity: 0.74, n: 2 },
       { name: 'Chablis', producer: 'William Fèvre', vintage: 2022, region: 'Chablis', country: 'France', type: 'white', grapes: ['Chardonnay'], body: 0.4, acidity: 0.8, texture: 0.3, n: 2 }]
        .forEach(({ n, ...w }) => { WineHistory.track({ ...w, sweetness: 0.03, tasting_notes: [], confidence: 'high' }); const x = WineHistory.find(w); if (x) Cellar.set(x, n); }); })()`);
    await shot('cellar-1');
    const dinner = page.getByTestId('cellar-dinner');
    await dinner.scrollIntoViewIfNeeded();
    await dinner.getByText(/lamb/i).first().click().catch(() => {});
    await page.waitForTimeout(900);
    await dinner.evaluate((e) => e.scrollIntoView({ block: 'start' }));
    await page.waitForTimeout(400);
    await shot('cellar-2');
    if (films) { await scrollBy(430); await shot('cellar-3'); }
  }
  if (want('pod')) {
    // PodGlass needs an account and the server: here the real screen gets this week's episode as already recorded.
    await go('#podglass', `(() => { const at = (n) => new Date(Date.now() - n * 7 * 864e5), wines = WineHistory.getAll();
      const eps = [0, 1, 2, 3].map((n) => { const o = PodGlass.outline(wines, at(n)) || PodGlass.outline(wines, new Date()); return o && { period: o.period, title: o.title, summary: o.lines, seconds: [214, 198, 221, 206][n], script: PodGlass.sampleInfo().script, outline: o }; }).filter(Boolean);
      window.__eps = eps; if (!eps.length) return;
      PodGlass.card = () => ({ outline: eps[0].outline, need: null, recorded: true, count: eps.length });
      PodGlass.open = (id) => Promise.resolve({ ...(eps.find((e) => e.period === id) || eps[0]), audio: 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=' });
      PodGlass.cached = () => eps; PodGlass.plan = () => 'pro'; })()`);
    await shot('pod-1');
    if (films) {
      await page.getByTestId('podglass-play').first().click().catch(() => {}); await page.waitForTimeout(2600); await shot('pod-2');
      await page.getByText('Read it instead').first().click().catch(() => {}); await page.waitForTimeout(700); await scrollBy(260); await shot('pod-3');
    }
  }
  if (want('course')) {
    await go('#course', `(() => { Courses.chapters('Spain').slice(0, 3).forEach((c, i) => { const qs = Courses.pool('Spain', c.ch); Courses.markRead('Spain', c.ch); qs.slice(0, i < 2 ? qs.length : 2).forEach((q) => QuizMastery.recordAnswer(Courses.setId('Spain', c.ch), q.q, true)); });
      Handoff.course.set({ country: 'Spain', ch: null }); })()`);
    await shot('course-1');
    await go('#course', `Handoff.course.set({ country: 'Spain', ch: 'Rioja' })`);
    await shot('course-2');
    if (films) {
      await scrollBy(520); await shot('course-3');
      await page.getByTestId('course-quiz').first().scrollIntoViewIfNeeded().catch(() => {}); await page.getByTestId('course-quiz').first().click().catch(() => {}); await page.waitForTimeout(1500); await shot('course-4');
    }
  }
  if (want('match')) {
    // A wine list as read, with the drinker's match on every bottle: the results screen in the new look.
    await go('#winelist', `Handoff.wineList.set({ demo: false, currency: 'GBP', wines: [
      { name: 'Viña Ardanza Reserva', pr: 'La Rioja Alta', type: 'red', region: 'Rioja', country: 'Spain', vintage: 2017, price: '68', grape: 'Tempranillo', style: '66601' },
      { name: 'Ribera del Duero Crianza', pr: 'Emilio Moro', type: 'red', region: 'Ribera del Duero', country: 'Spain', vintage: 2021, price: '54', grape: 'Tempranillo', style: '77601' },
      { name: 'Crozes-Hermitage', pr: 'Alain Graillot', type: 'red', region: 'Crozes-Hermitage', country: 'France', vintage: 2021, price: '62', grape: 'Syrah', style: '67601' },
      { name: 'Chianti Classico', pr: 'Fontodi', type: 'red', region: 'Tuscany', country: 'Italy', vintage: 2020, price: '58', grape: 'Sangiovese', style: '57701' },
      { name: 'Malbec', pr: 'Catena', type: 'red', region: 'Mendoza', country: 'Argentina', vintage: 2021, price: '44', grape: 'Malbec', style: '86501' },
      { name: 'Beaujolais-Villages', pr: 'Louis Jadot', type: 'red', region: 'Beaujolais', country: 'France', vintage: 2022, price: '36', grape: 'Gamay', style: '32701' } ] })`);
    await page.waitForTimeout(1200);
    await shot('match-1');
    if (films) {
      await scrollBy(470); await shot('match-3');
      await go('#winelist', `Handoff.wineList.set({ demo: false, shelf: true, unread: 1, currency: 'GBP', wines: [
        { name: 'Marqués de Riscal Reserva', type: 'red', region: 'Rioja', country: 'Spain', vintage: 2019, price: '16.00', grape: 'Tempranillo', style: '76601' },
        { name: 'La Rioja Alta Viña Ardanza Reserva', type: 'red', region: 'Rioja', country: 'Spain', vintage: 2016, price: '32.00', grape: 'Tempranillo', style: '66601' },
        { name: 'E. Guigal Crozes-Hermitage', type: 'red', region: 'Crozes-Hermitage', country: 'France', vintage: 2020, price: '19.00', grape: 'Syrah', style: '77601' },
        { name: 'Louis Jadot Bourgogne Pinot Noir', type: 'red', region: 'Burgundy', country: 'France', vintage: 2021, price: '17.00', grape: 'Pinot Noir', style: '36601' },
        { name: 'Famille Perrin Côtes du Rhône Réserve', type: 'red', region: 'Côtes du Rhône', country: 'France', vintage: 2021, price: '11.00', grape: 'Grenache', style: '66501' } ] })`);
      await page.waitForTimeout(1200); await shot('match-2');
    }
  }
  if (only === 'quiz' || films) {
    // One of the new Wine Basics questions (for the films in social/; not one of the tour's pictures).
    await go('#quiz', `(() => { QuizMastery.topicPool('red_grapes').forEach((q) => QuizMastery.recordAnswer('topic:red_grapes', q.q, true)); Handoff.quiz.set({ mode: 'practice', topicId: 'red_grapes' }); })()`);
    await page.waitForTimeout(1500);
    await shot('quiz-1');
    if (films || only === 'quiz') {
      const right = await page.evaluate(() => { const shown = [...document.querySelectorAll('#root *')].map((e) => e.textContent.trim()); const all = [...Object.values(_loadJSON('data/quiz-deep.json')).flat(), ...QuizMastery.topicPool('red_grapes')]; const q = all.find((x) => shown.includes(x.q)); return q ? q.opts[q.a] : null; });
      if (right) { await page.getByTestId('quiz-options').getByText(right, { exact: true }).first().click(); await page.waitForTimeout(4200); await shot('quiz-2'); }
      await page.evaluate(() => { location.hash = '#learn'; }); await page.waitForTimeout(1500);
      await page.getByTestId('basics-level-red_grapes').evaluate((e) => e.scrollIntoView({ block: 'center' })).catch(() => {}); await page.waitForTimeout(500); await shot('quiz-0');
      // The topics down the screen, and a question from another of them (the questions film).
      await page.getByTestId('basics-level-red_grapes').evaluate((e) => { let p = e.parentElement; while (p && p.scrollHeight <= p.clientHeight + 4) p = p.parentElement; if (p) p.scrollTop += e.getBoundingClientRect().top - 330; }).catch(() => {}); await page.waitForTimeout(500); await shot('quiz-3');
      await go('#quiz', `(() => { QuizMastery.topicPool('sparkling').forEach((q) => QuizMastery.recordAnswer('topic:sparkling', q.q, true)); Handoff.quiz.set({ mode: 'practice', topicId: 'sparkling' }); })()`);
      await page.waitForTimeout(1500); await shot('quiz-4');
    }
  }
  if (only === 'core') {
    // The app's core, for ads to people who don't know it (social/reddit-ads-v2.mjs): a bottle's match from its label,
    // WineDNA, and the sommelier script (Claude's own words for this drinker, captured once in site/demo/captured.json).
    const cap = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/demo/captured.json'), 'utf8')).answers || {};
    await page.route(/\/claude$/, async (r) => { let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      const long = /long|longer|detailed/i.test(JSON.stringify(b.messages || '').slice(0, 4000));
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ text: b.purpose === 'sommelier_script' ? (long ? cap.sommelier_long : cap.sommelier_short) || '' : '' }) }); });
    await go('#identified', `Handoff.openWine({ demo: false, source: 'history', view: 'result', wine: { name: 'Contino Reserva', producer: 'Viñedos del Contino', vintage: 2019, region: 'Rioja', country: 'Spain', type: 'red', grapes: ['Tempranillo', 'Garnacha'], grapes_basis: 'known',
      body: 0.66, tannins: 0.62, acidity: 0.6, sweetness: 0.03, tasting_notes: ['Black cherry', 'Vanilla', 'Leather'], confidence: 'high', price_usd: 30 } })`);
    await page.waitForTimeout(1500); await shot('scan-1');
    await go('#profile'); await page.waitForTimeout(2500); await shot('dna-1');
    // The script's section is folded until it's opened.
    if (!(await page.getByTestId('script-card').count())) { const h = page.getByText('What to say to a sommelier').first(); await h.evaluate((e) => e.scrollIntoView({ block: 'center' })); await h.click(); await page.waitForTimeout(600); }
    // The short script, with Short picked, so the switch and the words agree; then the card brought under the header.
    await page.getByTestId('script-length').getByText('Short', { exact: true }).click().catch(() => {});
    await page.waitForTimeout(2500);
    await page.getByTestId('script-card').evaluate((e) => { let p = e.parentElement; while (p && p.scrollHeight <= p.clientHeight + 4) p = p.parentElement; if (p) p.scrollTop += e.getBoundingClientRect().top - 400; }).catch((e) => console.log('no script card', e.message));
    await page.waitForTimeout(800); await shot('script-1');
  }
  await ctx.close();
} finally { await browser.close(); if (server) server.kill(); }
