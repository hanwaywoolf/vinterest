// Reddit image ads: three ideas, each in the three sizes Reddit's feed takes (square 1:1 for mobile,
// portrait 4:5 for mobile, landscape 1.91:1 for desktop), on the app's dark stage with a real screen
// from site/shots in a phone. Writes video/reddit/<idea>-<size>.png (git-ignored).
// Run: npm run build && node social/reddit-ads.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'video/reddit'); fs.mkdirSync(OUT, { recursive: true });
const img = (f) => 'data:image/' + (f.endsWith('.png') ? 'png' : 'jpeg') + ';base64,' + fs.readFileSync(path.join(ROOT, f)).toString('base64');
const fontCss = fs.readFileSync(path.join(ROOT, 'dist/fonts/fonts.css'), 'utf8').replace(/url\((['"]?)([^)'"]+)\1\)/g, (m, q, u) => `url("file://${path.join(ROOT, 'dist/fonts', u)}")`);
const LOGO = img('logo.png');
const IDEAS = [
  { id: 'match', shot: 'site/shots/match.jpg', head: 'Will you <b>like</b> this wine?', sub: 'Scan the label. Vinterest answers from your own ratings, not a crowd\'s average.' },
  { id: 'formme', shot: 'site/shots/match.jpg', head: 'Is this wine a <b>match</b> for&nbsp;me?', sub: 'Scan the label and find out in seconds, worked out from the wines you\'ve rated.' },
  { id: 'script', shot: 'site/shots/script.jpg', head: 'Know what to say to the <b>sommelier</b>.', sub: 'Your taste in one sentence, written from the bottles you\'ve rated.' },
  { id: 'learn', shot: 'site/shots/quiz.jpg', head: 'Learn wine from the bottles you <b>actually drink</b>.', sub: 'Every bottle you scan opens a quiz and a short read about its grape and region.' },
];
const SIZES = { square: [1080, 1080], portrait: [1080, 1350], landscape: [1200, 628] };
const page = (idea, size, [W, H]) => {
  const wide = size === 'landscape';
  // The phone: tall enough to read, cut off by the frame's foot in the square and landscape.
  const ph = wide ? Math.round(H * 1.32) : size === 'portrait' ? Math.round(H * 0.9) : Math.round(H * 0.92);
  const pw = Math.round(ph * 684 / 1474);
  const fs1 = wide ? 50 : 66, fs2 = wide ? 24 : 30;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${fontCss}
  *{box-sizing:border-box}html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden}
  body{font-family:Poppins,sans-serif;color:#fff;background:radial-gradient(ellipse 80% 60% at ${wide ? '72% 40%' : '50% 30%'},#6d1526,transparent 72%),#0b0a0b;
    display:flex;${wide ? 'flex-direction:row;align-items:center' : 'flex-direction:column;align-items:center'};position:relative}
  .copy{${wide ? `width:${W - pw - 150}px;padding-left:64px` : `padding:${size === 'portrait' ? 74 : 56}px 70px 0;text-align:center`}}
  .logo{height:${wide ? 30 : 36}px;filter:brightness(0) invert(1);display:block;${wide ? '' : 'margin:0 auto'};margin-bottom:${wide ? 26 : 30}px}
  h1{font-size:${fs1}px;line-height:1.06;font-weight:800;letter-spacing:-1.6px;margin:0}h1 b{color:#ff8fa3;font-weight:800}
  p{font-size:${fs2}px;line-height:1.4;color:rgba(255,255,255,.78);margin:${wide ? 18 : 22}px 0 0}
  .free{display:inline-block;margin-top:${wide ? 24 : 26}px;font-size:${wide ? 20 : 24}px;font-weight:600;color:rgba(255,255,255,.9);border:1.5px solid rgba(255,255,255,.35);border-radius:999px;padding:9px 20px}
  .phone{position:absolute;${wide ? `right:70px;top:${Math.round(H * 0.1)}px` : `position:relative;flex-shrink:0;margin-top:${size === 'portrait' ? 48 : 36}px`};
    width:${pw}px;height:${ph}px;border-radius:${Math.round(pw * 0.13)}px;padding:${Math.round(pw * 0.025)}px;background:#1b1b1e;
    box-shadow:0 0 0 2px #3a3a40,0 30px 80px rgba(0,0,0,.6),0 0 120px rgba(139,26,47,.35)}
  .phone img{width:100%;height:100%;display:block;border-radius:${Math.round(pw * 0.11)}px;object-fit:cover;object-position:top}
  </style></head><body><div class="copy"><img class="logo" src="${LOGO}"><h1>${idea.head}</h1><p>${idea.sub}</p><span class="free">Free on iPhone and Android</span></div>
  <div class="phone"><img src="${img(idea.shot)}"></div></body></html>`;
};
const b = await chromium.launch();
for (const idea of IDEAS) for (const [size, dim] of Object.entries(SIZES)) {
  const p = await b.newPage({ viewport: { width: dim[0], height: dim[1] }, deviceScaleFactor: 1 });
  const f = path.join(OUT, `_${idea.id}-${size}.html`); fs.writeFileSync(f, page(idea, size, dim));
  await p.goto('file://' + f); await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(OUT, `${idea.id}-${size}.png`) }); fs.unlinkSync(f); await p.close();
}
await b.close();
console.log('Saved to video/reddit/');
