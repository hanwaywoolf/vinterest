// Reddit thumbnails in the 2.0 look (4:3, 1200 x 900). Reddit shows them about 80 x 60 beside the headline in the
// compact feed, so each is one bold shape and two words, drawn here, never a shrunk screenshot. One a idea of
// social/reddit-ads-v2.mjs. Writes video/reddit-v2/<idea>-thumb.png and thumbs-preview.png (them at feed size).
// Run: node social/reddit-thumbs-v2.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const FILM = path.join(ROOT, 'social/v2-film/public');
const OUT = path.join(ROOT, 'video/reddit-v2'); fs.mkdirSync(OUT, { recursive: true });
const fontCss = [300, 500].map((w) => `@font-face{font-family:Poppins;font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(FILM, `fonts/poppins-latin-${w}-normal.woff2`)).toString('base64')}) format("woff2")}`).join('');
const GREEN = '#5fd08a';
const bottle = (x, h, on) => `<g transform="translate(${x} ${640 - h}) scale(${h / 560})" ${on ? `style="filter:drop-shadow(0 0 26px rgba(95,208,138,.8))"` : ''}>
  <path d="M42 0h56v150c0 40 44 56 44 120v260a30 30 0 0 1-30 30H28a30 30 0 0 1-30-30V270C-2 206 42 190 42 150z" fill="${on ? 'rgba(95,208,138,.28)' : 'rgba(255,255,255,.1)'}" stroke="${on ? GREEN : 'rgba(255,255,255,.75)'}" stroke-width="${on ? 18 : 12}"/></g>`;
const ring = (pct) => { const r = 250, c = 2 * Math.PI * r;
  return `<svg width="500" height="500" viewBox="0 0 600 600"><circle cx="300" cy="300" r="${r}" fill="none" stroke="rgba(255,255,255,.2)" stroke-width="44"/>
  <circle cx="300" cy="300" r="${r}" fill="none" stroke="${GREEN}" stroke-width="44" stroke-linecap="round" stroke-dasharray="${c * pct / 100} ${c}" transform="rotate(-90 300 300)"/>
  <text x="300" y="318" text-anchor="middle" dominant-baseline="middle" fill="#fff" font-family="Poppins" font-weight="500" font-size="200" letter-spacing="-8">${pct}<tspan font-size="90" dx="4">%</tspan></text></svg>`; };
const THUMBS = {
  match: `${ring(92)}<div class="words">Your<br>match</div>`,
  script: `<svg width="430" height="400" viewBox="0 0 430 400"><path d="M40 10h350a30 30 0 0 1 30 30v210a30 30 0 0 1-30 30H180l-100 100 14-100H40a30 30 0 0 1-30-30V40a30 30 0 0 1 30-30z" fill="rgba(11,7,8,.3)" stroke="#fff" stroke-width="14"/>
    <text x="215" y="262" text-anchor="middle" fill="${GREEN}" font-family="Poppins" font-weight="500" font-size="250">“”</text></svg><div class="words">Say<br>this</div>`,
  shelf: `<svg width="560" height="660" viewBox="0 0 560 660">${bottle(20, 520)}${bottle(210, 600, true)}${bottle(400, 520)}</svg><div class="words">Which<br>one?</div>`,
  list: `<div class="quiz">${['ok', '', '', ''].map((k) => `<div class="opt ${k}" style="height:112px">${k ? '96%' : ''}</div>`).join('')}</div><div class="words">Best<br>pick</div>`,
  quiz: `<div class="quiz">${['', 'ok', '', ''].map((k) => `<div class="opt ${k}">${k ? '✓' : ''}</div>`).join('')}</div><div class="words">Wine<br>quiz</div>`,
  dry: `<div class="words big">Keep<br>thinking.</div>`,
};
const html = (body) => `<!doctype html><html><head><meta charset="utf-8"><style>${fontCss}
*{box-sizing:border-box}html,body{margin:0;width:1200px;height:900px;overflow:hidden}
body{font-family:Poppins,sans-serif;color:#fff;display:flex;align-items:center;justify-content:center;gap:64px;
  background:linear-gradient(to bottom,rgba(11,7,8,0) 55%,rgba(11,7,8,.55)),radial-gradient(circle 800px at 14% 12%,rgba(209,28,64,.95),rgba(209,28,64,0)),radial-gradient(circle 800px at 92% 60%,rgba(106,35,130,.9),rgba(106,35,130,0)),radial-gradient(circle 560px at 94% 2%,rgba(247,174,63,.72),rgba(247,174,63,0)),#0B0708}
.words{font-size:168px;line-height:1;font-weight:500;letter-spacing:-.04em}.words.big{font-size:230px;line-height:.98}
.quiz{display:flex;flex-direction:column;gap:30px}.opt{width:400px;height:128px;border:9px solid rgba(255,255,255,.55);background:rgba(11,7,8,.25)}
.opt.ok{border-color:${GREEN};background:rgba(95,208,138,.28);display:flex;align-items:center;justify-content:flex-end;padding-right:36px;font-size:84px;font-weight:500;color:${GREEN}}
</style></head><body>${body}</body></html>`;
const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
for (const [id, body] of Object.entries(THUMBS)) {
  await p.setContent(html(body)); await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(OUT, `${id}-thumb.png`) });
}
// How they read in the compact feed: 80 x 60 beside a headline, on Reddit's white and on its dark.
const img = (id) => 'data:image/png;base64,' + fs.readFileSync(path.join(OUT, `${id}-thumb.png`)).toString('base64');
const col = (bg, fg) => `<div style="background:${bg};color:${fg};padding:14px;width:400px">${Object.keys(THUMBS).map((id) =>
  `<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(128,128,128,.4);padding:10px 0"><div style="font-size:14px;width:280px">Promoted<br><b>Headline for the ${id} ad goes here</b></div><img src="${img(id)}" style="width:80px;height:60px;border-radius:6px"></div>`).join('')}</div>`;
await p.setViewportSize({ width: 800, height: 440 });
await p.setContent(`<body style="margin:0;font-family:sans-serif;display:flex">${col('#fff', '#111')}${col('#0b1416', '#eee')}</body>`);
await p.screenshot({ path: path.join(OUT, 'thumbs-preview.png') });
await b.close();
console.log('Saved to video/reddit-v2/');
