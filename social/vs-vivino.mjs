// "Vinterest vs Vivino" for TikTok and Instagram Reels (1080 x 1920, 9:16, silent: add a sound in the app you post
// from). The claims are the website's comparison block's, checked and sourced in docs/site-setup.md ("Comparing by
// name"): Vivino's side says only what it does (a community star average, community reviews, a marketplace) and never
// what it lacks; the last two scenes are "More in Vinterest" and say what Vinterest does and stop there. Vivino's side
// is drawn, never a screenshot or logo of its app, and the end card carries the trademark line and the date compared.
// Our side is the app's real screens, site/shots/*.jpg (npm run site:shots), each in a drawn iPhone.
// Everything that matters sits inside the platforms' clear area (CLAUDE.md, "Social videos fit the platform's clear
// area"): 220 from the top, 420 from the foot, 150 from the right, 60 from the left.
// The three comparisons scroll their screen (the scan result, WineDNA, Learn) at a medium speed for as long as the scene
// shows; those long screens come from social/vs-shots.mjs, so run that first.
// Run: npm run site:build && node social/vs-demos.mjs && node social/vs-shots.mjs && node social/vs-vivino.mjs. Writes video/vs-vivino.mp4 and its cover (needs a full ffmpeg).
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
// The long screens (social/vs-shots.mjs): a header and navigation that stay put and a middle that scrolls.
const VS = path.join(ROOT, 'video/vs'), LONG = JSON.parse(fs.readFileSync(path.join(VS, 'shots.json'), 'utf8'));
const png = (f) => 'data:image/png;base64,' + fs.readFileSync(path.join(VS, f)).toString('base64');
const SCROLL_PT = 90, STATUS = 59; // medium speed, in the phone's points a second; the iPhone's status bar
const scroller = (n, h) => { const m = LONG[n], k = h / 852, w = Math.round(393 * k), px = (v) => Math.round(v * k);
  const foot = m.foot && fs.existsSync(path.join(VS, n + '-foot.png'));
  return `<div class="ph a" style="width:${w + 16}px;height:${h + 16}px"><div class="scr" style="height:${h}px;border-radius:50px">
    <div class="sbar" style="height:${px(STATUS)}px;font-size:${px(17)}px;padding-left:${px(52)}px;padding-top:${px(19)}px">9:41<span class="isl" style="top:${px(11)}px;width:${px(126)}px;height:${px(37)}px"></span></div>
    <div class="cut" style="height:${px(m.head - STATUS)}px"><img src="${png(n + '-head.png')}" style="margin-top:-${px(STATUS)}px;width:${w}px"></div>
    <div class="cut" style="height:${h - px(m.head) - (foot ? px(m.foot) : 0)}px"><img class="scrl" data-max="${px(m.body - m.view)}" data-speed="${SCROLL_PT * k}" src="${png(n + '-body.png')}" style="width:${w}px"></div>
    ${foot ? `<img src="${png(n + '-foot.png')}" style="width:${w}px;display:block">` : ''}</div></div>`; };

// Scenes: [seconds, html]. The clear area is x 60 to 930, y 220 to 1500.
const X0 = SAFE.left, X1 = W - SAFE.right, Y0 = SAFE.top, Y1 = H - SAFE.bottom;
const phone = (n, x, y, h, cls = 'a') => { const w = Math.round(h * 684 / 1474);
  return `<div class="ph ${cls}" style="left:${x}px;top:${y}px;width:${w + 16}px;height:${h + 16}px"><img src="${shot(n)}"></div>`; };
const head = (k, t) => `<div class="k a">${k}</div><h2 class="a">${t}</h2>`;
const viv = (inner, line) => `<div class="viv a"><div class="vn">Vivino</div>${inner}<div class="vl">${line}</div></div>`;
const ours = (line) => `<div class="ours a"><img src="${LOGO}"><div class="ol">${line}</div></div>`;
const pair = (k, t, vivHtml, vivLine, n, line) => `${head(k, t)}${viv(vivHtml, vivLine)}
  <div class="row">${LONG[n] ? scroller(n, 1080) : phone(n, 0, 0, 1080)}${ours(line)}</div>`;
// The "More in Vinterest" scenes play the site's own demos, recorded by social/vs-demos.mjs (video/vs/demo-<kind>/,
// 30 frames a second, start.txt the second the demo starts playing). Each part is [kind, from s, to s, speed, caption].
const LEAD = 0.7, CUT = 0.18, PH = 1000;
const demo = (title, parts) => { let at = LEAD; const segs = parts.map(([k, a, b, r, cap]) => {
    const dir = path.join(VS, 'demo-' + k), n = fs.readdirSync(dir).filter((f) => f.endsWith('.jpg')).length;
    const start = Math.round(+fs.readFileSync(path.join(dir, 'start.txt'), 'utf8') * FPS) + 1;
    const s = { dir: 'file://' + dir + '/', from: a, rate: r, start, n, t0: at, t1: at + (b - a) / r, cap }; at = s.t1; return s; });
  const w = Math.round(PH * 780 / 1688), caps = [...new Set(segs.map((x) => x.cap))];
  segs.forEach((x) => { x.ci = caps.indexOf(x.cap); });
  return [at + 0.6, `${head('More in Vinterest', title)}<div class="row"><div class="ph a" style="width:${w + 16}px;height:${PH + 16}px"><img class="dv" data-segs='${JSON.stringify(segs.map(({ cap, ...x }) => x))}' style="border-radius:50px"></div>
    <div class="ours a"><img src="${LOGO}"><div class="caps">${caps.map((c) => `<div class="ol sc2">${c}</div>`).join('')}</div></div></div>`]; };
const SCENES = [
  [3.2, `<div class="hook top"><img class="a lg" src="${LOGO}"><h1 class="a">Vinterest<br><span>vs</span> Vivino.</h1><p class="a">Two wine apps. Here's what's different.</p></div>
    <div class="fan">${phone('rules', 20, 130, 900, 'a f1')}${phone('match', 300, 0, 1000, 'a f2')}${phone('hub', 600, 130, 900, 'a f3')}</div>`],
  [7, pair('01 · Your match', 'Whose rating is it?', `<div class="stars">4.2 <span>★★★★</span><span class="dim">★</span></div><div class="cnt">12,481 ratings</div>`,
    'A star rating, averaged from everyone who has rated the bottle.', 'result',
    'A match: how likely <b>you</b> are to enjoy it, from your ratings alone. No crowd rating, and it shows its working.')],
  [7, pair('02 · Your taste', 'Whose taste is it?', `<div class="rev">“Great with steak” <span>★★★★</span></div><div class="rev">“Too oaky for me” <span>★★</span></div>`,
    'Reviews and tasting notes from its community.', 'dna',
    'WineDNA, built from <b>your</b> ratings and nobody else\'s: what to reach for next time you buy.')],
  [7, pair('03 · Teach, not sell', 'What is it for?', `<div class="buy"><span>£18.99</span><span class="btn">Add to basket</span></div>`,
    'A marketplace. It sells wine through its app and website.', 'learn',
    'Sells no wine. It <b>teaches</b> you the wines you drink, and shop links never change a match.')],
  demo('Know why you like what you like.', [
    ['vsquiz', 0, 7.5, 1.8, 'A <b>quiz</b> for every grape and region you scan, and it tells you why.'],
    ['vsshape', 0, 15, 2.2, '<b>Mastery</b> maps what you know: your shape, your grapes, your wine map.']]),
  demo('Train your palate.', [
    ['vsblind', 0, 17, 2.2, '<b>Blind Call</b>: guess the body, tannins and acidity before you look, then see how close you were.'],
    ['vspalate', 0, 11.8, 1.6, 'Your <b>palate</b>: body, acidity, tannins and texture, each with what it means, how to notice it and every call you made.']]),
  [5, `<div class="hook end"><img class="a lg" src="${LOGO}"><h1 class="a">The wine app<br>built just for <span>you.</span></h1>
    <p class="a">Free on iPhone and Android · link in bio</p>
    <div class="fine a">Vivino is a trademark of Vivino ApS, which has no connection with Vinterest. Its side is our own drawing, not its app. Compared in November 2026.</div></div>
    <div class="fan low">${phone('portrait', 20, 130, 900, 'a f1')}${phone('vinny', 300, 0, 1000, 'a f2')}${phone('map', 600, 130, 900, 'a f3')}</div>`],
];
// The cover keeps everything inside the middle 1080 x 1440, the 3:4 a TikTok profile grid shows (Instagram's grid
// crops less), so the title is never cut.
const CROP = (H - W * 4 / 3) / 2;
const COVER_HTML = `<div class="sc" id="cover"><div class="cv"><img class="lg" src="${LOGO}"><h1>Vinterest<br><span>vs</span> Vivino.</h1>
  <p>Everyone's rating, or <b>yours?</b></p></div>
  <div class="fan cvf">${phone('rules', 40, 110, 710, 'f1')}${phone('match', 300, 0, 820, 'f2')}${phone('hub', 620, 110, 710, 'f3')}</div></div>`;
const TOTAL = SCENES.reduce((s, [d]) => s + d, 0);

const css = `${fontCss}*{box-sizing:border-box}html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:#0b0a0b}
body{font-family:Poppins,sans-serif;color:#fff;background:radial-gradient(ellipse 90% 55% at 40% 45%,#5e1222,transparent 75%),#0b0a0b}
.sc{position:absolute;inset:0;opacity:0}
.k,h2,.viv,.row,.cap,.duo,.hook{position:relative;margin-left:${X0}px;width:${X1 - X0}px}
.k{margin-top:${Y0 + 10}px;font-size:26px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#ff8fa3}
h2{font-size:80px;line-height:1.02;font-weight:800;letter-spacing:-2px;margin-top:6px;margin-bottom:24px}
h1{font-size:150px;line-height:.95;font-weight:800;letter-spacing:-5px;margin:26px 0 0}h1 span{color:#ff8fa3}
.hook.top{margin-top:${Y0 + 20}px}.hook p{font-size:44px;line-height:1.25;color:rgba(255,255,255,.85);margin:28px 0 0}
.lg{height:52px;width:auto;filter:brightness(0) invert(1)}
.fan{position:absolute;left:0;right:0;top:820px;height:1100px}.fan .ph{position:absolute}
.fan .f1{rotate:-8deg}.fan .f2{z-index:2}.fan .f3{rotate:8deg}
.fan.low{top:1000px}.end{position:absolute;top:${Y0 + 20}px}
.end h1{font-size:128px}
.viv{border:2px solid rgba(255,255,255,.16);border-radius:28px;padding:22px 30px;background:rgba(255,255,255,.04);margin-bottom:26px}
.vn{font-size:24px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.55)}
.vl{font-size:34px;line-height:1.3;color:rgba(255,255,255,.88);margin-top:8px}
.stars{font-size:52px;font-weight:800;margin-top:6px}.stars span{color:#f2c14e}.stars .dim{color:rgba(255,255,255,.25)}.cnt{font-size:26px;color:rgba(255,255,255,.55)}
.rev{font-size:34px;margin-top:6px;color:rgba(255,255,255,.92)}.rev span{color:#f2c14e;font-size:28px}
.buy{display:flex;align-items:center;gap:22px;margin-top:8px}.buy span{font-size:46px;font-weight:800}.buy .btn{font-size:26px;font-weight:700;padding:12px 22px;border-radius:14px;background:rgba(255,255,255,.14)}
.row{display:flex;gap:28px;align-items:flex-start;margin-left:${X0 - 20}px}.row .ph{position:relative;left:0;top:0}
.ours{flex:1;padding-top:170px}.ours img{height:34px;filter:brightness(0) invert(1)}.ol{font-size:42px;line-height:1.24;font-weight:700;margin-top:18px}.ol b{color:#ff8fa3}
.ph{position:absolute;padding:8px;border-radius:58px;background:#050505;box-shadow:0 0 0 3px #4d4c51,0 30px 80px rgba(0,0,0,.7),0 0 120px rgba(139,26,47,.35);flex:none}
.ph>img{width:100%;height:100%;display:block;border-radius:50px}
.scr{position:relative;overflow:hidden;background:#111;display:flex;flex-direction:column}.scr img{display:block}
.sbar{position:relative;flex:none;background:#141214;font-weight:600;color:#fff;line-height:1}.sbar .isl{position:absolute;left:50%;transform:translateX(-50%);border-radius:999px;background:#000}
.cut{flex:none;overflow:hidden}
.duo{display:flex;gap:16px;justify-content:center;margin-left:${X0 - 30}px;width:${X1 - X0 + 50}px;margin-top:30px}.duo .ph{position:relative;left:0;top:0}
.cap{font-size:38px;line-height:1.3;color:rgba(255,255,255,.9);margin-top:0}
.caps{display:grid}.caps .sc2{grid-area:1/1;transition:none}.ours .caps{margin-top:18px}.ours .caps .ol{margin-top:0}
.cv{position:absolute;left:0;right:0;top:${CROP + 70}px;text-align:center}.cv h1{font-size:150px;margin-top:22px}
.cv p{font-size:52px;font-weight:600;margin:24px 0 0;color:rgba(255,255,255,.9)}.cv b{color:#ff8fa3}.cvf{top:${CROP + 600}px}
.fine{font-size:22px;line-height:1.45;color:rgba(255,255,255,.55);margin-top:40px;max-width:820px}`;

const page = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
${SCENES.map(([d, h], i) => `<div class="sc" id="s${i}">${h}</div>`).join('')}${COVER_HTML}
<script>
const D=${JSON.stringify(SCENES.map(([d]) => d))};
const ease=x=>x<0?0:x>1?1:1-Math.pow(1-x,3);
window.render=t=>{ waits=[]; let at=0;
  D.forEach((d,i)=>{ const el=document.getElementById('s'+i), lt=t-at, last=i===D.length-1;
    const fin=Math.min(1,lt/0.35), fout=last?1:Math.min(1,(d-lt)/0.35), on=lt>=-0.001&&lt<d+(last?99:0);
    el.style.opacity=on?Math.max(0,Math.min(fin,fout)):0;
    el.querySelectorAll('.a').forEach((a,j)=>{ const p=ease((lt-0.15-Math.min(j,5)*0.2)/0.55);
      a.style.opacity=p; a.style.transform='translateY('+((1-p)*36).toFixed(2)+'px)'; });
    // A long screen scrolls at a steady medium speed for as long as its scene shows, easing in at the start.
    el.querySelectorAll('.scrl').forEach(im=>{ const v=+im.dataset.speed, max=+im.dataset.max, u=lt-1.1;
      const y=u<=0?0:u<0.6?v*u*u/1.2:v*(u-0.3); im.style.transform='translateY(-'+Math.min(max,y).toFixed(2)+'px)'; });
    // A recorded demo: the part playing now, a quick dip to dark between parts, and that part's caption.
    el.querySelectorAll('.dv').forEach(im=>{ if(!on&&lt>0) return; const S=JSON.parse(im.dataset.segs);
      let s=S[0]; for(const x of S) if(lt>=x.t0) s=x;
      const f=Math.max(1,Math.min(s.n,s.start+Math.round((s.from+Math.max(0,lt-s.t0)*s.rate)*${FPS})));
      const src=s.dir+String(f).padStart(5,'0')+'.jpg'; if(im.getAttribute('src')!==src){ im.src=src; waits.push(im.decode().catch(()=>{})); }
      const i=S.indexOf(s), edge=Math.min(i>0?lt-s.t0:9, i<S.length-1?s.t1-lt:9);
      im.style.opacity=Math.max(0.15,Math.min(1,edge/${CUT}));
      const last=S[S.length-1].ci;
      el.querySelectorAll('.sc2').forEach((c,j)=>{ const mine=S.filter(x=>x.ci===j), a=mine[0].t0, b=mine[mine.length-1].t1;
        const o=Math.min(j>0?(lt-a)/0.3:1, j<last?(b-lt)/0.3:1); c.style.opacity=Math.max(0,Math.min(1,o)).toFixed(3); }); });
    at+=d; }); return Promise.all(waits); };
let waits=[];
</script></body></html>`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
const html = path.join(ROOT, 'video/vs-vivino.html');
fs.writeFileSync(html, page);
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: W, height: H } });
  await p.goto('file://' + html);
  await p.evaluate(() => document.fonts.ready);
  await p.evaluate(() => window.render(0));
  // COVER_ONLY=1 remakes the cover and nothing else.
  if (!process.env.COVER_ONLY) {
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
  }
  await p.evaluate(() => { document.querySelectorAll('.sc').forEach((e) => { e.style.opacity = 0; }); document.getElementById('cover').style.opacity = 1; });
  await p.screenshot({ path: COVER, type: 'jpeg', quality: 92 });
  await p.evaluate(() => { document.getElementById('cover').style.opacity = 0; });
  if (process.env.SAFE_CHECK) {
    await p.evaluate(([s, W, H]) => { const d = document.createElement('div'); d.style.cssText = `position:absolute;inset:0;pointer-events:none;
      box-shadow:inset 0 ${s.top}px 0 rgba(0,160,255,.35),inset 0 -${s.bottom}px 0 rgba(0,160,255,.35),inset -${s.right}px 0 0 rgba(0,160,255,.35),inset ${s.left}px 0 0 rgba(0,160,255,.35)`;
      document.body.appendChild(d); }, [SAFE, W, H]);
    for (const t of [2.8, 6, 13, 20, 26, 32, 40, 48, 56]) { await p.evaluate((t) => window.render(t), t); await p.screenshot({ path: path.join(process.env.SAFE_CHECK, `safe-${t}.jpg`), type: 'jpeg' }); }
  }
  console.log(`Saved ${path.relative(ROOT, OUT)} (${TOTAL.toFixed(1)}s) and its cover`);
} finally { await browser.close(); fs.rmSync(html, { force: true }); }
