// The long screens the "Vinterest vs Vivino" video scrolls through (social/vs-vivino.mjs): the app's real scan
// result, WineDNA and Learn for the onboarding sample's drinker, each taken whole from the built app at an iPhone 15's
// width, in three pieces so the video can scroll the middle while the header and the navigation stay put:
// video/vs/<name>-head.png, -body.png, -foot.png at two pixels to one, and video/vs/shots.json with their heights in
// the phone's points. Run after `npm run build`: node social/vs-shots.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { chromium } from '@playwright/test';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SAMPLE = require(path.join(ROOT, 'data/onboarding-sample.json'));
const OUT = path.join(ROOT, 'video/vs'), PORT = 4189, W = 393, H = 852, INSET = { top: 59, bottom: 34 };
// A bottle the sample drinker hasn't had, opened as a look, so its result is a match and never a rating.
const WINE = { name: 'Viña Real Gran Reserva', confidence: 'high', alternative: '', producer: 'CVNE', vintage: 2016, region: 'Rioja', sub_region: 'Rioja Alavesa',
  country: 'Spain', type: 'red', grapes: ['Tempranillo', 'Graciano'], blend: true, grapes_basis: 'label', body: 0.75, tannins: 0.6, acidity: 0.62, sweetness: 0.05,
  texture: null, effervescence: null, abv: 13.5, tasting_notes: ['Dried cherry', 'Leather', 'Vanilla'], food_pairings: ['Roast lamb'], price_usd: 48,
  description: 'A Gran Reserva from CVNE: Tempranillo with a little Graciano, aged for years in oak before release.' };
const SHOTS = [
  ['result', 'identified', (w) => { Handoff.openWine({ demo: false, source: 'suggestion', wine: w }); }],
  ['dna', 'profile'],
  ['learn', 'learn'],
];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

fs.mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, [path.join(ROOT, 'scripts/serve.mjs'), 'dist', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
await wait(800);
const browser = await chromium.launch();
const meta = {};
try {
  for (const [name, hash, prep] of SHOTS) {
    const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-GB', timezoneId: 'Europe/London' });
    const wines = SAMPLE.user.wines.map((w, i) => ({ ...w, scanned_at: new Date(Date.UTC(2026, 9, 15 - i * 3)).toISOString() }));
    await context.addInitScript(({ wines }) => {
      window.VINTEREST_REVEAL = 'off'; window.VINTEREST_DETAIL = 'all'; window.VINTEREST_DNA_VIEW = 'all'; window.VINTEREST_WHATSNEW = 'off'; window.VINTEREST_HELLO = 'off';
      if (!sessionStorage.getItem('__seeded')) {
        sessionStorage.setItem('__seeded', '1');
        const seed = { vinterest_onboarded: '1', vinterest_age_ok: '1', vinterest_region: 'uk', vinterest_currency: 'GBP', vinterest_pro: '1', vinterest_wines: JSON.stringify(wines),
          vinterest_onramp_1_done: '1', vinterest_wineDNA_unlock_seen: '1', vinterest_dna_welcome_seen: '1', vinterest_reveal_tips_v1: '9', vinterest_detail_intro: '1', vinterest_force_mobile: '1',
          vinterest_xp_v3: JSON.stringify({ version: 1, accounts: { local: { total: 1240, events: [], scansThisWeek: [], totalRatings: 11, grapesSeen: [], quizCompleted: {}, quizStreaks: {} } } }) };
        for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
      }
    }, { wines });
    await context.route(/^https?:\/\/(?!localhost[:/])/, (route) => route.fulfill({ contentType: 'text/plain', body: '' }));
    await context.route('**/claude', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ text: '' }) }));
    await context.route('**/me', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ signedIn: false, accounts: false, tier: 'free' }) }));
    const page = await context.newPage();
    await (await context.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: INSET.top, topMax: INSET.top, bottom: INSET.bottom, bottomMax: INSET.bottom } });
    await page.goto(`http://localhost:${PORT}/#home`);
    await page.waitForTimeout(1500);
    if (prep) await page.evaluate(prep, WINE);
    await page.evaluate((h) => { location.hash = '#' + h; }, hash);
    await page.waitForTimeout(3500);
    await page.evaluate(() => document.fonts.ready);
    // The screen's own scrolling area: the tallest element that scrolls.
    const box = async () => page.evaluate(() => {
      const els = [...document.querySelectorAll('*')].filter((e) => { const cs = getComputedStyle(e); return /(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 4; });
      els.sort((a, b) => b.clientHeight - a.clientHeight);
      const e = els[0]; if (!e) return null; e.setAttribute('data-vs-scroll', '1');
      const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), extra: e.scrollHeight - e.clientHeight };
    });
    const b0 = await box();
    if (!b0) throw new Error(name + ': nothing scrolls');
    // Taller, so the scrolling area shows all of itself; the header and the navigation keep their own size.
    await page.setViewportSize({ width: W, height: H + b0.extra });
    await page.waitForTimeout(1200);
    const b1 = await page.evaluate(() => { const e = document.querySelector('[data-vs-scroll]'); const r = e.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: e.scrollHeight - e.clientHeight }; });
    if (b1.left > 4) console.warn(name + ': still ' + b1.left + 'pt to scroll');
    const total = await page.evaluate(() => window.innerHeight);
    const piece = async (part, y, h) => { const f = path.join(OUT, `${name}-${part}.png`); fs.rmSync(f, { force: true });
      if (h > 0) await page.screenshot({ path: f, clip: { x: 0, y, width: W, height: h } }); };
    await piece('head', 0, b1.top); await piece('body', b1.top, b1.bottom - b1.top); await piece('foot', b1.bottom, total - b1.bottom);
    meta[name] = { head: b1.top, body: b1.bottom - b1.top, foot: total - b1.bottom, view: H - b1.top - (total - b1.bottom) };
    console.log(name, meta[name]);
    await context.close();
  }
  fs.writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify(meta, null, 1));
} finally { await browser.close(); server.kill(); }
