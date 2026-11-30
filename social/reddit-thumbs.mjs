// Reddit thumbnails (4:3, 1200x900): shown about 80x60 in the compact feed, so each is one bold
// element and at most two words, drawn here rather than shrunk from a screenshot.
// Writes video/reddit/<idea>-thumb.png and video/reddit/thumbs-preview.png (how they read at feed size).
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'video/reddit'); fs.mkdirSync(OUT, { recursive: true });
const fontCss = fs.readFileSync(path.join(ROOT, 'dist/fonts/fonts.css'), 'utf8').replace(/url\((['"]?)([^)'"]+)\1\)/g, (m, q, u) => `url("file://${path.join(ROOT, 'dist/fonts', u)}")`);
const GREEN = '#5ED38C', PINK = '#ff8fa3';
// The match ring: 74% of a circle, the number large inside.
const ring = (pct, size) => { const r = size / 2 - 34, c = 2 * Math.PI * r;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="56"/>
  <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${GREEN}" stroke-width="56" stroke-linecap="round" stroke-dasharray="${c*pct/100} ${c}" transform="rotate(-90 ${size/2} ${size/2})" style="filter:drop-shadow(0 0 18px rgba(94,211,140,.6))"/>
  <text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" fill="#fff" font-family="Poppins" font-weight="800" font-size="${size*0.3}" letter-spacing="-8">${pct}<tspan font-size="${size*0.13}" dx="6">%</tspan></text></svg>`; };
const THUMBS = {
  match: `<div class="row">${ring(74, 640)}<div class="words">Your<br><b>match</b></div></div>`,
  formme: `<div class="row">${ring(74, 640)}<div class="words">For<br><b>you?</b></div></div>`,
  script: `<div class="row"><svg width="470" height="420" viewBox="0 0 470 420"><path d="M60 20h350a50 50 0 0 1 50 50v190a50 50 0 0 1-50 50H190l-110 90 20-90H60a50 50 0 0 1-50-50V70a50 50 0 0 1 50-50z" fill="#8B1A2F" stroke="${PINK}" stroke-width="10"/>
    <text x="235" y="300" text-anchor="middle" fill="#fff" font-family="Poppins" font-weight="800" font-size="230">“ ”</text></svg><div class="words">Say<br><b>this</b></div></div>`,
  learn: `<div class="row"><div class="quiz">${['', 'ok', ''].map((k) => `<div class="opt ${k}">${k ? '✓' : ''}</div>`).join('')}</div><div class="words">Wine<br><b>quiz</b></div></div>`,
};
const html = (body) => `<!doctype html><html><head><meta charset="utf-8"><style>${fontCss}
*{box-sizing:border-box}html,body{margin:0;width:1200px;height:900px;overflow:hidden}
body{font-family:Poppins,sans-serif;color:#fff;background:radial-gradient(ellipse 75% 70% at 40% 50%,#7a1a2e,transparent 75%),#0b0a0b;display:flex;align-items:center;justify-content:center}
.row{display:flex;align-items:center;gap:56px}
.words{font-size:150px;line-height:.98;font-weight:800;letter-spacing:-5px}.words b{color:${PINK};font-weight:800}
.quiz{display:flex;flex-direction:column;gap:34px}.opt{width:440px;height:150px;border-radius:30px;border:9px solid rgba(255,255,255,.35);background:rgba(255,255,255,.06)}
.opt.ok{border-color:${GREEN};background:rgba(94,211,140,.22);display:flex;align-items:center;justify-content:flex-end;padding-right:44px;font-size:120px;font-weight:800;color:${GREEN}}
</style></head><body>${body}</body></html>`;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
for (const [id, body] of Object.entries(THUMBS)) {
  const f = path.join(OUT, `_${id}.html`); fs.writeFileSync(f, html(body));
  await p.goto('file://' + f); await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(OUT, `${id}-thumb.png`) }); fs.unlinkSync(f);
}
// How they read in the compact feed: 80x60 beside a headline, on Reddit's white.
const img = (id) => 'data:image/png;base64,' + fs.readFileSync(path.join(OUT, `${id}-thumb.png`)).toString('base64');
await p.setViewportSize({ width: 420, height: 380 });
await p.setContent(`<body style="margin:0;padding:16px;font-family:sans-serif;background:#fff">${Object.keys(THUMBS).map((id) =>
  `<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #ddd;padding:10px 0"><div style="font-size:14px;width:280px">u/copeling · Ad<br><b>Headline for ${id}</b></div><img src="${img(id)}" style="width:80px;height:60px;border-radius:6px"></div>`).join('')}</body>`);
await p.screenshot({ path: path.join(OUT, 'thumbs-preview.png') });
await b.close();
console.log('Saved to video/reddit/');
