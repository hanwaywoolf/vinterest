// Reddit image ads in the 2.0 look: six ideas, the app's core first, each in the three sizes Reddit's feed takes (square 1:1 and
// portrait 4:5 for phones, landscape 1.91:1 for desktop), on the films' background (social/v2-film) with a real
// 2.0 screen in a drawn phone. It replaces social/reddit-ads.mjs, whose screens are from before 2.0.
// The screens are video/shots-hd when they've been taken (the two core ones exist only there), else social/v2-film/public/shots. Drawn at twice the size Reddit asks for, so small text in the phone stays sharp. Writes video/reddit-v2/<idea>-<size>.png
// (git-ignored) and sheet.png, every ad on one page. Run: node social/reddit-ads-v2.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const FILM = path.join(ROOT, 'social/v2-film/public');
const OUT = path.join(ROOT, 'video/reddit-v2'); fs.mkdirSync(OUT, { recursive: true });
// Sharper screens for a still, when they've been taken: SHOT_SCALE=3 SHOT_QUALITY=92 SHOT_DIR=video/shots-hd node scripts/tour-shots.mjs 0 films, and again with `core`
const HD = path.join(ROOT, 'video/shots-hd');
const shot64 = (n) => (fs.existsSync(path.join(HD, n + '.jpg')) ? fs.readFileSync(path.join(HD, n + '.jpg')) : fs.readFileSync(path.join(FILM, `shots/${n}.jpg`))).toString('base64');
const b64 = (f) => fs.readFileSync(path.join(FILM, f)).toString('base64');
const fontCss = [200, 300, 400, 500].map((w) => `@font-face{font-family:Poppins;font-weight:${w};src:url(data:font/woff2;base64,${b64(`fonts/poppins-latin-${w}-normal.woff2`)}) format("woff2")}`).join('');
const LOGO = 'data:image/png;base64,' + b64('logo.png');
// `head` is the picture's words; `title` is the ad's own headline on Reddit (typed into the ad, not drawn here).
export const IDEAS = [
  // The app's core first: these are for people who have never heard of it.
  { id: 'match', shot: 'scan-1', kick: 'Scan the label', head: ['Will you like', 'this wine?'], sub: 'A match from your own ratings, with the reason why.' },
  { id: 'script', shot: 'script-1', lift: 0.3, kick: 'At the restaurant', head: ['Know what', 'to say to the', 'sommelier.'], sub: 'Your taste in one sentence, written from the wines you\'ve rated.' },
  { id: 'shelf', shot: 'match-2', kick: 'In the shop', head: ['Which bottle', 'on this shelf', 'is yours?'], sub: 'One photo. Every bottle matched to the wines you\'ve rated.' },
  { id: 'list', shot: 'match-1', kick: 'At the table', head: ['The wine list,', 'ranked for you.'], sub: 'From your own ratings. Nobody else\'s.' },
  // Tests beside them: a side of the app, and January's line.
  { id: 'quiz', shot: 'quiz-1', kick: 'Can you answer this?', head: ['Which grape', 'makes Bierzo?'], sub: '860 new wine questions. Five levels. All free.' },
  { id: 'dry', shot: 'quiz-2', kick: 'Dry January', head: ['Not drinking?', 'Keep thinking.'], sub: 'Learn wine this month. No bottle needed.' },
];
const SIZES = { square: [1080, 1080], portrait: [1080, 1350], landscape: [1200, 628] };
// The films' colours (FIELDS in Composition.tsx): colour, strength, size, x, y as shares of the frame.
const FIELDS = [['209,28,64', 0.95, 1.4, 0.16, 0.14], ['106,35,130', 0.9, 1.4, 0.9, 0.56], ['247,174,63', 0.72, 1.0, 0.92, 0.03], ['255,124,154', 0.4, 0.95, 0.02, 0.68], ['106,35,130', 0.55, 1.2, 0.4, 1.02]];
const page = (idea, size, [W, H]) => {
  const wide = size === 'landscape', sq = size === 'square', side = wide || sq; // words beside the phone, or above it (portrait)
  const m = wide ? 56 : sq ? 64 : 72;
  const long = Math.max(...idea.head.map((l) => l.length));
  const fs1 = wide ? (long > 13 ? 62 : 72) : sq ? (long > 12 ? 74 : 88) : (long > 13 ? 92 : 106);
  const pw = wide ? 350 : sq ? 410 : 560, ph = Math.round((pw - 24) * 932 / 430) + 24;
  const bg = FIELDS.map(([c, a, s, x, y]) => `radial-gradient(circle ${Math.round(s * W / 2)}px at ${x * 100}% ${y * 100}%, rgba(${c},${a}), rgba(${c},0))`).join(',');
  // Portrait cuts the phone off at the foot, so a screen whose point is lower down (`lift`) is moved up inside it,
  // under a plain status bar.
  const lift = size === 'portrait' ? idea.lift || 0 : 0;
  const free = '<span class="free">Free on iPhone and Android</span>';
  return `<!doctype html><html><head><meta charset="utf-8"><style>${fontCss}
  *{box-sizing:border-box}html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden}
  body{font-family:Poppins,sans-serif;color:#fff;background:linear-gradient(to bottom,rgba(11,7,8,0) 55%,rgba(11,7,8,.7)),${bg},#0B0708;position:relative}
  .copy{position:absolute;left:${m}px;top:${m}px;${side ? `width:${W - pw - m * 2 - (wide ? 50 : 20)}px;bottom:${m}px;display:flex;flex-direction:column;justify-content:center` : `right:${m}px`}}
  .logo{height:${wide ? 30 : sq ? 36 : 40}px;width:auto;align-self:flex-start;filter:brightness(0) invert(1);display:block}
  .kick{font-size:${wide ? 17 : sq ? 20 : 23}px;font-weight:500;letter-spacing:.2em;text-transform:uppercase;margin-top:${wide ? 26 : 38}px}
  h1{font-size:${fs1}px;line-height:1.06;font-weight:200;letter-spacing:-.035em;margin:${wide ? 12 : 16}px 0 0}
  p{font-size:${wide ? 24 : sq ? 29 : 33}px;line-height:1.3;font-weight:300;color:rgba(255,255,255,.94);margin:${wide ? 16 : 22}px 0 0;max-width:${wide ? 560 : 760}px}
  .free{display:inline-block;align-self:flex-start;font-size:${wide ? 16 : sq ? 19 : 22}px;font-weight:500;letter-spacing:.2em;text-transform:uppercase;padding:${wide ? '14px 20px' : '18px 26px'};box-shadow:0 0 0 2px #fff;white-space:nowrap;
    margin-top:${wide ? 24 : 34}px}
  .phone{position:absolute;${wide ? `right:${m + 20}px;top:${Math.round(H * 0.09)}px` : sq ? `right:${m}px;top:${Math.round((H - ph) / 2)}px` : `left:${Math.round((W - pw) / 2)}px;top:${H}px`};width:${pw}px;height:${ph}px;padding:12px;border-radius:${Math.round(pw * 0.17)}px;background:#141216;
    box-shadow:inset 0 0 0 2px #3a383d,0 0 0 2px rgba(255,255,255,.34),0 50px 120px rgba(0,0,0,.62),0 0 150px rgba(106,35,130,.4);}
  .screen{position:relative;width:100%;height:100%;border-radius:${Math.round(pw * 0.145)}px;overflow:hidden;background:#000}
  .screen img{position:absolute;left:0;top:${lift ? -Math.round(lift * (ph - 24)) : 0}px;width:102%;height:auto}
  .bar{position:absolute;left:0;right:0;top:0;height:${Math.round(pw * 0.2)}px;background:linear-gradient(#0B0708 62%,rgba(11,7,8,0))}
  .time{position:absolute;left:${Math.round(pw * 0.104)}px;top:${Math.round(pw * 0.044)}px;font-size:${Math.round(pw * 0.038)}px;font-weight:500}
  .island{position:absolute;left:50%;top:${Math.round(pw * 0.03)}px;width:${Math.round(pw * 0.28)}px;height:${Math.round(pw * 0.08)}px;margin-left:-${Math.round(pw * 0.14)}px;border-radius:99px;background:#000}
  </style></head><body>
  <div class="phone"><div class="screen"><img src="data:image/jpeg;base64,${shot64(idea.shot)}">${lift ? '<div class="bar"></div>' : ''}<div class="time">9:41</div><div class="island"></div></div></div>
  <div class="copy"><img class="logo" src="${LOGO}"><div class="kick">${idea.kick}</div><h1>${idea.head.join('<br>')}</h1><p>${idea.sub}</p>${free}</div>
  </body></html>`;
};
const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
for (const idea of IDEAS) for (const [size, dim] of Object.entries(SIZES)) {
  const p = await b.newPage({ viewport: { width: dim[0], height: dim[1] }, deviceScaleFactor: 2 });
  await p.setContent(page(idea, size, dim)); await p.evaluate(() => document.fonts.ready);
  // Portrait: the phone starts a clear gap under the words, however many lines they took, and runs off the foot.
  if (size === 'portrait') await p.evaluate(() => { document.querySelector('.phone').style.top = Math.round(document.querySelector('.copy').getBoundingClientRect().bottom + 56) + 'px'; });
  await p.screenshot({ path: path.join(OUT, `${idea.id}-${size}.png`) });
  await p.screenshot({ path: path.join(OUT, `${idea.id}-${size}.jpg`), type: 'jpeg', quality: 93 }); await p.close(); // the .jpg is under Reddit's 3 MB
}
// Every ad on one page, to look them over.
const p = await b.newPage({ viewport: { width: 1500, height: 300 } });
const src = (f) => 'data:image/png;base64,' + fs.readFileSync(path.join(OUT, f)).toString('base64');
await p.setContent(`<body style="margin:0;background:#222;padding:10px">${IDEAS.map((i) => `<div style="display:flex;gap:10px;margin-bottom:10px;align-items:flex-start"><img src="${src(i.id + '-square.png')}" height="280"><img src="${src(i.id + '-portrait.png')}" height="280"><img src="${src(i.id + '-landscape.png')}" height="280"></div>`).join('')}</body>`);
await p.screenshot({ path: path.join(OUT, 'sheet.png'), fullPage: true });
await b.close();
console.log('Saved to video/reddit-v2/');
