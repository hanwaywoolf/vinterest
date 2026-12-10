// "Vinterest vs Vivino" for TikTok and Instagram Reels (1080 x 1920, 9:16, silent: add a sound in the app you post
// from). The claims are the website's comparison block's, checked and sourced in docs/site-setup.md ("Comparing by
// name"): Vivino's side says only what it does (a community star average, community reviews, a marketplace) and never
// what it lacks; the last two scenes are "More in Vinterest" and say what Vinterest does and stop there. Vivino's side
// is drawn, never a screenshot or logo of its app, and the end card carries the trademark line and the date compared.
// Our side is the app's real screens, site/shots/*.jpg (npm run site:shots), each in a drawn iPhone.
// Everything that matters sits inside the platforms' clear area (CLAUDE.md, "Social videos fit the platform's clear
// area"): 220 from the top, 420 from the foot, 150 from the right, 60 from the left.
// Run: node social/vs-vivino.mjs. Writes video/vs-vivino.mp4 and its cover (needs a full ffmpeg).
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'video/vs-vivino.mp4'), COVER = path.join(ROOT, 'video/vs-vivino-cover.jpg');
const FPS = 30, W = 1080, H = 1920, SAFE = { top: 220, bottom: 420, left: 60, right: 150 };
const fontCss = fs.readFileSync(path.join(ROOT, 'dist/fonts/fonts.css'), 'utf8').replace(/url\((['"]?)([^)'"]+)\1\)/g, (m, q, u) => `url("file://${path.join(ROOT, 'dist/fonts', u)}")`);
const LOGO = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'logo.png')).toString('base64');
const shot = (n) => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(ROOT, 'site/shots', n + '.jpg')).toString('base64');

// Scenes: [seconds, html]. The clear area is x 60 to 930, y 220 to 1500.
const X0 = SAFE.left, X1 = W - SAFE.right, Y0 = SAFE.top, Y1 = H - SAFE.bottom;
const phone = (n, x, y, h) => { const w = Math.round(h * 684 / 1474);
  return `<div class="ph a" style="left:${x}px;top:${y}px;width:${w + 16}px;height:${h + 16}px"><img src="${shot(n)}"></div>`; };
const head = (k, t) => `<div class="k a">${k}</div><h2 class="a">${t}</h2>`;
const viv = (inner, line) => `<div class="viv a"><div class="vn">Vivino</div>${inner}<div class="vl">${line}</div></div>`;
const ours = (line) => `<div class="ours a"><img src="${LOGO}"><div class="ol">${line}</div></div>`;
const pair = (k, t, vivHtml, vivLine, n, line) => `${head(k, t)}${viv(vivHtml, vivLine)}
  <div class="row">${phone(n, 0, 0, 760)}${ours(line)}</div>`;
const SCENES = [
  [3.6, `<div class="hook"><img class="a lg" src="${LOGO}"><h1 class="a">Vinterest<br><span>vs</span> Vivino.</h1><p class="a">Two wine apps. Here's what's different.</p></div>`],
  [8, pair('01 · Your match', 'Whose rating is it?', `<div class="stars">4.2 <span>★★★★</span><span class="dim">★</span></div><div class="cnt">12,481 ratings</div>`,
    'A star rating, averaged from everyone who has rated the bottle.', 'match',
    'A match: how likely <b>you</b> are to enjoy it, from your ratings alone. No crowd rating, and it shows its working.')],
  [8, pair('02 · Your taste', 'Whose taste is it?', `<div class="rev">“Great with steak” <span>★★★★</span></div><div class="rev">“Too oaky for me” <span>★★</span></div>`,
    'Reviews and tasting notes from its community.', 'rules',
    'WineDNA, built from <b>your</b> ratings and nobody else\'s: what to reach for next time you buy.')],
  [8, pair('03 · Teach, not sell', 'What is it for?', `<div class="buy"><span>£18.99</span><span class="btn">Add to basket</span></div>`,
    'A marketplace. It sells wine through its app and website.', 'hub',
    'Sells no wine. It <b>teaches</b> you the wines you drink, and shop links never change a match.')],
  [7, `${head('More in Vinterest', 'Know why you like what you like.')}
    <div class="duo">${phone('quiz', 0, 0, 700)}${phone('mastery', 0, 0, 700)}</div>
    <p class="a cap">A quiz for every grape and region you scan, and Mastery maps what you know.</p>`],
  [7, `${head('More in Vinterest', 'Train your palate.')}
    <div class="duo">${phone('blind', 0, 0, 700)}${phone('palate', 0, 0, 700)}</div>
    <p class="a cap">Blind Call: guess the body, acidity and tannins before you look, then see how close you were.</p>`],
  [5.5, `<div class="hook end"><img class="a lg" src="${LOGO}"><h1 class="a">The wine app<br>built just for <span>you.</span></h1>
    <p class="a">Free on iPhone and Android · link in bio</p>
    <div class="fine a">Vivino is a trademark of Vivino ApS, which has no connection with Vinterest. Its side is our own drawing, not its app. Compared in November 2026.</div></div>`],
];
const TOTAL = SCENES.reduce((s, [d]) => s + d, 0);

const css = `${fontCss}*{box-sizing:border-box}html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:#0b0a0b}
body{font-family:Poppins,sans-serif;color:#fff;background:radial-gradient(ellipse 80% 45% at 45% 32%,#5e1222,transparent 72%),#0b0a0b}
.sc{position:absolute;left:${X0}px;top:${Y0}px;width:${X1 - X0}px;height:${Y1 - Y0}px;display:flex;flex-direction:column;opacity:0}
.k{font-size:24px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#ff8fa3}
h2{font-size:66px;line-height:1.04;font-weight:800;letter-spacing:-1.6px;margin:8px 0 26px}
h1{font-size:104px;line-height:1;font-weight:800;letter-spacing:-3px;margin:30px 0 0}h1 span{color:#ff8fa3}
.hook{display:flex;flex-direction:column;justify-content:center;height:100%;padding-left:10px}.hook p{font-size:38px;color:rgba(255,255,255,.82);margin:30px 0 0}
.lg{height:44px;width:auto;align-self:flex-start;filter:brightness(0) invert(1)}
.viv{border:2px solid rgba(255,255,255,.16);border-radius:26px;padding:22px 28px;background:rgba(255,255,255,.04);margin-bottom:26px}
.vn{font-size:22px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.55)}
.vl{font-size:30px;line-height:1.35;color:rgba(255,255,255,.85);margin-top:10px}
.stars{font-size:46px;font-weight:800;margin-top:8px}.stars span{color:#f2c14e}.stars .dim{color:rgba(255,255,255,.25)}.cnt{font-size:24px;color:rgba(255,255,255,.55)}
.rev{font-size:30px;margin-top:8px;color:rgba(255,255,255,.9)}.rev span{color:#f2c14e;font-size:24px}
.buy{display:flex;align-items:center;gap:22px;margin-top:10px}.buy span{font-size:40px;font-weight:800}.buy .btn{font-size:24px;font-weight:700;padding:12px 22px;border-radius:14px;background:rgba(255,255,255,.14)}
.row{display:flex;gap:30px;align-items:center}.row .ph{position:relative;left:0;top:0}
.ours{flex:1}.ours img{height:30px;filter:brightness(0) invert(1)}.ol{font-size:36px;line-height:1.3;font-weight:600;margin-top:16px}.ol b{color:#ff8fa3}
.ph{position:absolute;padding:8px;border-radius:50px;background:#050505;box-shadow:0 0 0 3px #4d4c51,0 30px 80px rgba(0,0,0,.7),0 0 120px rgba(139,26,47,.35);flex:none}
.ph img{width:100%;height:100%;display:block;border-radius:43px}
.duo{display:flex;gap:26px;justify-content:center}.duo .ph{position:relative;left:0;top:0}
.cap{font-size:34px;line-height:1.35;color:rgba(255,255,255,.88);margin:30px 0 0}
.end h1{font-size:92px}.fine{font-size:20px;line-height:1.45;color:rgba(255,255,255,.45);margin-top:60px;max-width:760px}`;

const page = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
${SCENES.map(([d, h], i) => `<div class="sc" id="s${i}">${h}</div>`).join('')}
<script>
const D=${JSON.stringify(SCENES.map(([d]) => d))};
const ease=x=>x<0?0:x>1?1:1-Math.pow(1-x,3);
window.render=t=>{ let at=0;
  D.forEach((d,i)=>{ const el=document.getElementById('s'+i), lt=t-at, last=i===D.length-1;
    const fin=Math.min(1,lt/0.35), fout=last?1:Math.min(1,(d-lt)/0.35), on=lt>=-0.001&&lt<d+(last?99:0);
    el.style.opacity=on?Math.max(0,Math.min(fin,fout)):0;
    el.querySelectorAll('.a').forEach((a,j)=>{ const p=ease((lt-0.15-j*0.22)/0.55);
      a.style.opacity=p; a.style.transform='translateY('+((1-p)*36).toFixed(2)+'px)'; });
    at+=d; }); };
render(0);
</script></body></html>`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
const html = path.join(ROOT, 'video/vs-vivino.html');
fs.writeFileSync(html, page);
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: W, height: H } });
  await p.goto('file://' + html);
  await p.evaluate(() => document.fonts.ready);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'medium', '-crf', '18', '-movflags', '+faststart', OUT], { stdio: ['pipe', 'ignore', 'inherit'] });
  const done = new Promise((res, rej) => { ff.on('exit', (c) => (c === 0 ? res() : rej(new Error('ffmpeg failed')))); });
  const n = Math.round(TOTAL * FPS);
  for (let f = 0; f < n; f++) {
    await p.evaluate((t) => window.render(t), f / FPS);
    const buf = await p.screenshot({ type: 'jpeg', quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end(); await done;
  await p.evaluate((t) => window.render(t), 3.6 + 4);
  await p.screenshot({ path: COVER, type: 'jpeg', quality: 92 });
  if (process.env.SAFE_CHECK) {
    await p.evaluate(([s, W, H]) => { const d = document.createElement('div'); d.style.cssText = `position:absolute;inset:0;pointer-events:none;
      box-shadow:inset 0 ${s.top}px 0 rgba(0,160,255,.35),inset 0 -${s.bottom}px 0 rgba(0,160,255,.35),inset -${s.right}px 0 0 rgba(0,160,255,.35),inset ${s.left}px 0 0 rgba(0,160,255,.35)`;
      document.body.appendChild(d); }, [SAFE, W, H]);
    for (const t of [2.5, 7, 15, 23, 30, 37, 45]) { await p.evaluate((t) => window.render(t), t); await p.screenshot({ path: path.join(process.env.SAFE_CHECK, `safe-${t}.jpg`), type: 'jpeg' }); }
  }
  console.log(`Saved ${path.relative(ROOT, OUT)} (${TOTAL.toFixed(1)}s, ${n} frames) and its cover`);
} finally { await browser.close(); fs.rmSync(html, { force: true }); }
