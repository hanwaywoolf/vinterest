// The "How Vinterest works" carousels (social/series-how-it-works.md): the copy from that file beside the app's own
// screens (social/series-shots.mjs takes them into video/series/shots/), in two shapes: Instagram's 1080 x 1350 and
// TikTok's 1080 x 1920, whose slides keep everything clear of TikTok's own top bar (220px), button column (150px on
// the right) and caption (420px at the foot), as CLAUDE.md's social rule asks.
// Run: node social/series-slides.mjs. Writes video/series/part-1-NN.png and part-2-NN.png, and the TikTok versions
// in video/series/tiktok/ (git-ignored).
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SHOTS = path.join(ROOT, 'video/series/shots'), OUT = path.join(ROOT, 'video/series');
const fontCss = fs.readFileSync(path.join(ROOT, 'dist/fonts/fonts.css'), 'utf8').replace(/url\((['"]?)([^)'"]+)\1\)/g, (m, q, u) => `url("file://${path.join(ROOT, 'dist/fonts', u)}")`);
const LOGO = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'logo.png')).toString('base64');
const shot = (n) => 'data:image/png;base64,' + fs.readFileSync(path.join(SHOTS, n + '.png')).toString('base64');

// A drawn iPhone around a screen (393 x 852 points), `h` pixels tall.
const phone = (n, h) => { const s = h / 878, w = Math.round(419 * s);
  return `<div class="ph" style="width:${w}px;height:${h}px;border-radius:${Math.round(68 * s)}px;padding:${Math.round(13 * s)}px">
    <div class="scr" style="border-radius:${Math.round(55 * s)}px"><img src="${shot(n)}">
      <div class="isl" style="top:${Math.round(11 * s)}px;width:${Math.round(126 * s)}px;height:${Math.round(37 * s)}px"></div>
      <div class="tm" style="top:${Math.round(19 * s)}px;left:${Math.round(52 * s)}px;font-size:${Math.round(17 * s)}px">9:41</div></div></div>`; };

const FORMATS = { instagram: { H: 1350, safe: { top: 0, right: 0, bottom: 0, left: 0 }, dir: '' },
  tiktok: { H: 1920, safe: { top: 220, right: 150, bottom: 420, left: 60 }, dir: 'tiktok' } };
let F = FORMATS.instagram;
const tt = () => F === FORMATS.tiktok;
const css = () => `${fontCss}*{box-sizing:border-box}html,body{margin:0;width:1080px;height:${F.H}px;overflow:hidden}
body{font-family:Poppins,sans-serif;color:#fff;background:radial-gradient(ellipse 80% 55% at 50% 30%,#6d1526,transparent 72%),#0b0a0b;position:relative}
.top{position:absolute;left:${tt() ? 80 : 72}px;right:${tt() ? 170 : 72}px;top:${tt() ? 240 : 64}px;display:flex;justify-content:space-between;align-items:center}
.top img{height:30px;filter:brightness(0) invert(1)}.top span{font-size:22px;font-weight:600;color:rgba(255,255,255,.6);letter-spacing:.04em}
h1{font-size:72px;line-height:1.04;font-weight:800;letter-spacing:-2px;margin:0}h1 b,h2 b{color:#ff8fa3;font-weight:800}
h2{font-size:52px;line-height:1.06;font-weight:800;letter-spacing:-1.4px;margin:0}
p{font-size:30px;line-height:1.42;color:rgba(255,255,255,.82);margin:22px 0 0}
.ph{position:absolute;background:#050505;box-shadow:inset 0 0 0 2px #2c2b2e,0 0 0 2px #5b5a5f,0 40px 100px rgba(0,0,0,.7),0 0 140px rgba(139,26,47,.35)}
.scr{position:relative;width:100%;height:100%;overflow:hidden;background:#000}.scr img{width:100%;height:100%;display:block}
.isl{position:absolute;left:50%;transform:translateX(-50%);border-radius:999px;background:#000}.tm{position:absolute;font-weight:600}
.k{font-size:19px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#ff8fa3;margin:34px 0 8px}
.v{font-size:27px;line-height:1.4;color:rgba(255,255,255,.86)}
.cta{display:inline-block;margin-top:40px;font-size:34px;font-weight:700;background:#8B1A2F;border-radius:20px;padding:20px 34px}`;
const top = (part) => `<div class="top"><img src="${LOGO}"><span>How Vinterest works · ${part}</span></div>`;

// A words-only slide, centred.
const words = (part, h, p, cta) => `${top(part)}<div style="position:absolute;left:0;right:0;top:${F.safe.top}px;bottom:${F.safe.bottom}px;display:flex;flex-direction:column;justify-content:center;padding:0 ${tt() ? 190 : 96}px 0 96px">
  <h1>${h}</h1>${p ? `<p>${p}</p>` : ''}${cta ? `<div><span class="cta">${cta}</span></div>` : ''}</div>`;
// Part 1: a headline and a line over the phone.
const above = (part, h, p, n) => { const ph = tt() ? 860 : 1100;
  return `${top(part)}<div style="position:absolute;left:${tt() ? 80 : 72}px;right:${tt() ? 170 : 72}px;top:${tt() ? 330 : 150}px"><h2>${h}</h2><p>${p}</p></div>
  <div style="position:absolute;left:${F.safe.left}px;right:${F.safe.right}px;top:${tt() ? 640 : 360}px;display:flex;justify-content:center"><div style="position:relative;width:${Math.round(419 * ph / 878)}px;height:${ph}px">${phone(n, ph)}</div></div>`; };
// Part 2: the phone on the left, what the scene means on the right.
const beside = (part, title, rows, n) => { const ph = tt() ? 860 : 1020, y = tt() ? 380 : 170;
  return `${top(part)}<div style="position:absolute;left:60px;top:${y}px;width:${Math.round(419 * ph / 878)}px;height:${ph}px">${phone(n, ph)}</div>
  <div style="position:absolute;left:${tt() ? 500 : 575}px;right:${tt() ? 160 : 60}px;top:${y}px"><h2 style="font-size:${tt() ? 48 : 54}px">${title}</h2>
  ${rows.map(([k, v]) => `<div class="k">${k}</div><div class="v">${v}</div>`).join('')}</div>`; };

const P1 = 'Part 1', P2 = 'Part 2';
const slides = () => ({
  'part-1': [
    words(P1, 'The bottle <b>scan</b>.', 'Point, shoot, and what happens to the photo.'),
    above(P1, 'Point your camera at the <b>label</b>.', 'Only what\'s inside the red frame is read, so a busy shelf behind it doesn\'t confuse it.', 'camera'),
    words(P1, 'Took a photo of the label <b>earlier</b>?', 'Pick a photo from your gallery. Tap the frame to focus. On Android there\'s a torch for dark restaurants.'),
    above(P1, 'It reads the label <b>for you</b>.', 'The producer, the wine, the year, the region, the grapes and the style it\'s likely to have.', 'read'),
    above(P1, 'Not sure? It <b>asks</b>.', 'When a label is hard to read, "Is this the right wine?" lets you confirm it or fix anything.', 'is-this-it'),
    words(P1, 'The photo isn\'t <b>kept</b>.', 'It\'s read and dropped. What\'s saved is the wine, in My Wines, on your phone.'),
    words(P1, 'Then the <b>story</b> starts.', 'Part 2: what every slide of it means.'),
    words(P1, 'Scan your first bottle <b>today</b>.', 'Free on iPhone and Android.', 'vinterest.app/get'),
  ],
  'part-2': [
    words(P2, 'Every wine has a <b>story</b>.', 'After every scan, about half a minute. Here\'s what each part of yours means.'),
    beside(P2, 'The label', [['What it means', 'Where this vintage is in its life: too young, at its best, or past it.'], ['Where it comes from', 'The label, plus a drinking window for that wine and year. An estimate says so.'], ['Why it matters', 'Open it tonight, or keep it?']], 'story-label'),
    beside(P2, 'Your <b>match</b>', [['What it means', 'How sure we are you\'ll enjoy it, by your own standards, with a reason for and against.'], ['Where it comes from', 'Only the wines you\'ve rated. The most alike count most. From 3 rated wines of a type.'], ['Why it matters', 'Your taste, not a crowd\'s average.']], 'story-match'),
    beside(P2, 'How it\'ll <b>feel</b>', [['What it means', 'What it\'ll be like in your mouth, in plain words, with its tasting notes.'], ['Where it comes from', 'The style read from the label. Reds get tannins, sparkling gets bubbles.'], ['Why it matters', 'You learn what body, tannins and acidity are, one bottle at a time.']], 'story-taste'),
    beside(P2, 'The <b>grape</b>', [['What it means', 'The grape behind the wine and what it brings.'], ['Where it comes from', 'Vinterest\'s own guide to 50 grapes, with every fact checked by hand.'], ['Why it matters', 'The grape is the quickest way to find more wines you\'ll like.']], 'story-grape'),
    beside(P2, 'The <b>place</b>', [['What it means', 'Where it\'s from, and why that place makes it taste the way it does.'], ['Where it comes from', 'A guide to about 60 of the world\'s main wine regions, each with its pin.'], ['Why it matters', 'Places stop being names on a label.']], 'story-place'),
    beside(P2, 'Something to <b>say</b>', [['What it means', 'One fact worth sharing when it\'s poured.'], ['Where it comes from', 'Written for this bottle when you scan it.'], ['Why it matters', 'You\'ll have something to say at the table.']], 'story-say'),
    beside(P2, '<b>Rate</b> it', [['What it means', 'How you rated it, on the 50 to 100 scale wine critics use.'], ['Where it comes from', 'You. Add if you\'d buy it again, what you paid and where you had it.'], ['Why it matters', 'Every rating sharpens your next match. Just checking? Skip it.']], 'story-rate'),
    words(P2, 'Then see the full result, or <b>finish</b>.', 'Every picture in it is drawn by the app, and every fact is about your bottle.'),
    words(P2, 'Scan your first bottle <b>today</b>.', 'Free on iPhone and Android.', 'vinterest.app/get'),
  ],
});

const browser = await chromium.launch();
for (const fmt of Object.values(FORMATS)) {
  F = fmt;
  const dir = path.join(OUT, F.dir); fs.mkdirSync(dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1080, height: F.H } });
  for (const [part, list] of Object.entries(slides())) for (const [i, body] of list.entries()) {
    const f = path.join(OUT, `_slide.html`);
    fs.writeFileSync(f, `<!doctype html><html><head><meta charset="utf-8"><style>${css()}</style></head><body>${body}</body></html>`);
    await page.goto('file://' + f); await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(dir, `${part}-${String(i + 1).padStart(2, '0')}.png`) });
    fs.unlinkSync(f);
  }
  await page.close();
}
await browser.close();
console.log('Slides in video/series/');
