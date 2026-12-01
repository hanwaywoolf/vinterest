// Vinterest Teams' App Store header and search results images (iOS 27 and iPadOS 27), from the iPhone screenshots
// `npm run store:teams:shots` takes. Apple's spec (App Store Connect Help, "Creative assets specifications"):
//   header          3840 × 1646 (21:9), PNG, key art inside the centred 1646 × 661 safe area (x 1097, y 493)
//   search results  3840 × 2560 (3:2, the largest allowed), PNG, key art inside 2168 × 1030 (x 836, y 765)
// No transparency, no prices, web addresses or other stores' logos; one clear idea and a short phrase. The phrase sits
// in the safe area; phones of the app fill the rest. Written as RGB PNGs (no alpha channel) into assets/teams/store/.
//   npm run build && npm run store:teams:shots && npm run store:teams:art
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { chromium } from 'playwright';

const OUT = 'assets/teams/store', port = 4195, SHOTS = path.join(OUT, 'iphone');
const server = spawn('node', ['scripts/serve.mjs', 'dist', String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
for (const f of ['03-today', '04-card', '05-dish', '08-guest', '09-ask']) fs.copyFileSync(path.join(SHOTS, f + '.jpg'), path.join('dist', `store-art-${f}.jpg`));
// The console's dashboard on The Larkspur, as vinterest.team shows it (npm run site:teams:shots).
fs.copyFileSync('site/teams/img/scenes/dash.jpg', 'dist/store-art-console.jpg');

// The Teams logo as the feature graphic and vinterest.team draw it: the mark, with TEAMS spread under it.
const logo = (h) => `<div class="tlogo" style="--h:${h}px"><div class="mark"><img src="/logo.png" alt=""></div><div class="word"><span>T</span><span>E</span><span>A</span><span>M</span><span>S</span></div></div>`;
const phone = (shot, { x, y, w, r = 0, o = 1 }) => `<div class="phone" style="left:${x}px;top:${y}px;width:${w}px;transform:rotate(${r}deg);opacity:${o}"><img src="/store-art-${shot}.jpg" alt=""></div>`;
// A laptop with the console on its screen: the top of the dashboard at 16:10, a dark bezel and a base.
const laptop = ({ x, y, w }) => `<div class="laptop" style="left:${x}px;top:${y}px;width:${w}px"><div class="lid"><div class="screen"><img src="/store-art-console.jpg" alt=""></div></div><div class="base"></div></div>`;
const page = (w, h, body) => `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/fonts/fonts.css"><style>
  *{box-sizing:border-box;margin:0} body{width:${w}px;height:${h}px;overflow:hidden;background:#000;color:#fff;font-family:Poppins,sans-serif;position:relative}
  .glow{position:absolute;border-radius:50%;pointer-events:none}
  .phone{position:absolute;border-radius:7.5%/3.6%;border:solid #1c1c1c;border-width:calc(var(--b,1)*14px);box-shadow:0 0 0 2px rgba(255,255,255,.13),0 60px 140px rgba(0,0,0,.75);overflow:hidden;background:#000}
  .phone img{display:block;width:100%}
  .laptop{position:absolute}
  .laptop .lid{background:#151515;border-radius:2.2% 2.2% 0 0/3.4% 3.4% 0 0;padding:2.4% 2.4% 3.2%;box-shadow:0 0 0 2px rgba(255,255,255,.14),0 70px 160px rgba(0,0,0,.8)}
  .laptop .screen{aspect-ratio:16/10;overflow:hidden;background:#000}
  .laptop .screen img{display:block;width:100%}
  .laptop .base{width:112%;margin-left:-6%;height:calc(var(--w,1)*0px + 3.6%);aspect-ratio:30/1;background:linear-gradient(#3a3a3a,#1d1d1d);border-radius:0 0 40% 40%/0 0 100% 100%;box-shadow:0 0 0 2px rgba(255,255,255,.08)}
  .tlogo{display:inline-block;--imgH:calc(var(--h)/.634);--imgW:calc(var(--imgH)*4.848);--w:calc(var(--imgW)*.919);width:var(--w)}
  .tlogo .mark{width:var(--w);height:var(--h);overflow:hidden;position:relative}
  .tlogo .mark img{position:absolute;left:calc(var(--imgW)*-.0378);top:calc(var(--imgH)*-.183);width:var(--imgW);height:var(--imgH);max-width:none;filter:invert(1)}
  .tlogo .word{margin-left:calc(var(--w)*.02);width:calc(var(--w)*.96);display:flex;justify-content:space-between;font-size:calc(var(--h)*.55);font-weight:500;color:#E8536B;line-height:1;margin-top:calc(var(--h)*.17)}
  h1{font-weight:300;letter-spacing:-.01em;line-height:1.1} h1 b{font-weight:500;color:#C9A96E}
</style>${body}`;

// Header: the logo and the line beside the console on a laptop, as large as the safe area's 661px height allows (the
// logo stacked above the laptop held it to 725px wide); two phones each side, outside it, for the wider screens.
const header = page(3840, 1646, `
  <div class="glow" style="left:1020px;top:-260px;width:1800px;height:1500px;background:radial-gradient(closest-side,rgba(201,169,110,.16),transparent)"></div>
  <div class="glow" style="left:-300px;top:500px;width:1500px;height:1400px;background:radial-gradient(closest-side,rgba(139,26,47,.28),transparent)"></div>
  <div class="glow" style="left:2700px;top:-300px;width:1500px;height:1400px;background:radial-gradient(closest-side,rgba(139,26,47,.24),transparent)"></div>
  ${phone('03-today', { x: 300, y: 380, w: 410, r: -6, o: 0.92 })}
  ${phone('04-card', { x: 690, y: 330, w: 420, r: -2 })}
  ${phone('08-guest', { x: 2730, y: 330, w: 420, r: 2 })}
  ${phone('09-ask', { x: 3130, y: 380, w: 410, r: 6, o: 0.92 })}
  <div id="key" style="position:absolute;left:1097px;top:493px;width:1646px;height:661px;display:flex;align-items:center;justify-content:center;gap:76px">
    <div style="display:flex;flex-direction:column;align-items:flex-start;gap:36px">${logo(48)}<h1 style="font-size:56px">Your wine list,<br><b>learned by the<br>whole floor.</b></h1></div>
    ${laptop({ x: 0, y: 0, w: 900 }).replace('style="left:0px;top:0px;', 'style="position:relative;')}</div>`);

// Search results: the logo and the header's line on one row over the console on a laptop, with a wine's card and a guest at the table either
// side, filling the safe area (x 836 to 3004, y 765 to 1795), since a phone may crop to it; Today and Ask Vinny further
// out, outside it, for the screens that show the whole frame.
const search = page(3840, 2560, `
  <div class="glow" style="left:1500px;top:250px;width:2600px;height:2200px;background:radial-gradient(closest-side,rgba(201,169,110,.15),transparent)"></div>
  <div class="glow" style="left:-200px;top:700px;width:2000px;height:1800px;background:radial-gradient(closest-side,rgba(139,26,47,.28),transparent)"></div>
  ${phone('03-today', { x: 190, y: 700, w: 520, r: -7, o: 0.9 })}
  ${phone('09-ask', { x: 3130, y: 700, w: 520, r: 7, o: 0.9 })}
  <div id="key" style="position:absolute;left:836px;top:805px;width:2168px;display:flex;flex-direction:column;align-items:center;gap:42px">
    <div style="display:flex;align-items:center;gap:56px">${logo(54)}<h1 style="font-size:72px">Your wine list, <b>learned by the whole floor.</b></h1></div>
    ${laptop({ x: 0, y: 0, w: 1150 }).replace('style="left:0px;top:0px;', 'style="position:relative;')}</div>
  ${phone('04-card', { x: 900, y: 940, w: 355, r: -4 })}
  ${phone('08-guest', { x: 2585, y: 940, w: 355, r: 4 })}`);

const browser = await chromium.launch();
const errors = [];
try {
  for (const [name, html, w, h] of [['app-store-header', header, 3840, 1646], ['app-store-search', search, 3840, 2560]]) {
    fs.writeFileSync('dist/store-art.html', html);
    const pg = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    pg.on('pageerror', (e) => errors.push(e.message));
    await pg.goto(`http://localhost:${port}/store-art.html`); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(300);
    const raw = path.join('dist', name + '.raw.png'), out = path.join(OUT, name + '.png');
    const box = await pg.evaluate(() => { const k = document.getElementById('key') || document.querySelector('h1').parentElement; const r = k.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); });
    console.log(name, 'key art', box.join(' '));
    const edge = await pg.evaluate(() => { const rs = [...document.querySelectorAll('.phone')].map((p) => p.getBoundingClientRect()); if (!rs.length) return null;
      return { left: Math.round(Math.min(...rs.map((r) => r.left))), right: Math.round(innerWidth - Math.max(...rs.map((r) => r.right))), top: Math.round(Math.min(...rs.map((r) => r.top))), bottom: Math.round(innerHeight - Math.max(...rs.map((r) => r.bottom))) }; });
    console.log(name, 'phones clear of the edges by', JSON.stringify(edge));
    const safe = name === 'app-store-header' ? [1097, 493, 2743, 1154] : [836, 765, 3004, 1795];
    const inside = await pg.evaluate((safe) => { const rs = [...document.querySelectorAll('.phone'), document.getElementById('key')].map((e) => e.getBoundingClientRect())
      .filter((r) => r.left >= safe[0] - 1 && r.right <= safe[2] + 1); if (!rs.length) return null;
      return { left: Math.round(Math.min(...rs.map((r) => r.left)) - safe[0]), right: Math.round(safe[2] - Math.max(...rs.map((r) => r.right))), top: Math.round(Math.min(...rs.map((r) => r.top)) - safe[1]), bottom: Math.round(safe[3] - Math.max(...rs.map((r) => r.bottom))) }; }, safe);
    console.log(name, 'key art clear of the safe area\'s edges by', JSON.stringify(inside));
    await pg.screenshot({ path: raw }); await pg.close();
    // Apple refuses an alpha channel: flatten to plain RGB.
    const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', raw, '-pix_fmt', 'rgb24', out]);
    if (r.status !== 0) throw new Error('ffmpeg failed: ' + r.stderr);
    console.log(out);
  }
} finally { await browser.close(); server.kill(); }
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
