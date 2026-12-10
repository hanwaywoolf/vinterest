// The ad trailer for Instagram and Facebook (1080 x 1920, 9:16, 41.5 seconds, silent: the sound is added in Ads Manager
// or the app it's posted from; the cuts sit on a half-second grid, so a 120 bpm track lands on them).
// A cold open (the crowd's rating, then "none of them are you"), a title, three features given room (the scan story,
// WineDNA, Learn), one beat against Vivino and the end card.
// The app's side is the website's own demos recorded at an iPhone 15's app area (393 x 773: the screen less its status
// bar and home-indicator strip) by `VS_SIZE=393x773 VS_OUT=video/ad node social/vs-demos.mjs reveal vsrules vsscript
// vshub vsarticle vsquiz`, played inside a drawn iPhone (titanium frame, side buttons, Dynamic Island, status bar, home
// indicator) that tilts in space and that the camera moves in on.
// What it says of Vivino is only what can be checked (docs/site-setup.md, "Comparing by name"): a star average from
// its community, and that it sells wine. It is named in words only, never its app or logo; the end card has the
// trademark line.
// Captions sit inside the platforms' clear area (220 top, 420 foot, 150 right, 60 left); the phone may run past it
// while the camera is close, with what it's looking at kept inside.
// Run: npm run site:build, the recording above, then node social/trailer-ad.mjs [--at 12.5 …]
// Writes video/trailer-ad.mp4 and its cover; --at saves single frames to SAFE_CHECK instead. Needs a full ffmpeg.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'video/trailer-ad.mp4'), COVER = path.join(ROOT, 'video/trailer-ad-cover.jpg');
const AD = path.join(ROOT, 'video/ad');
const FPS = 30, W = 1080, H = 1920, SAFE = { top: 220, bottom: 420, left: 60, right: 150 };
const fontCss = fs.readFileSync(path.join(ROOT, 'dist/fonts/fonts.css'), 'utf8').replace(/url\((['"]?)([^)'"]+)\1\)/g, (m, q, u) => `url("file://${path.join(ROOT, 'dist/fonts', u)}")`);
const LOGO = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'logo.png')).toString('base64');
const shot = (n) => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(ROOT, 'site/shots', n + '.jpg')).toString('base64');

// The phone at rest: an iPhone 15's 393 x 852 screen drawn 470 wide, its status bar, the app's area and the strip
// under it, inside a 16px frame; centred in the clear area's width.
const SW = 470, K = SW / 393, ST = Math.round(59 * K), APP = Math.round(773 * K), FT = Math.round(852 * K) - ST - APP, SH = ST + APP + FT, FR = 16;
const CX = (SAFE.left + W - SAFE.right) / 2, PT = 462;
const REST = { L: Math.round(CX - SW / 2 - FR), T: PT, w: SW + 2 * FR, h: SH + 2 * FR };
const A = (a) => (FR + ST + APP * a) / REST.h; // a point down the app's area, as a point down the phone
const MID = PT + REST.h / 2, ZY = 950;

// A shot: when it runs; what plays in the phone ([kind, from s, to s, speed], one after another); the camera
// ([second into the shot, zoom, the point of the phone it looks at (x, y from 0 to 1), where on the frame that point
// sits (y), the phone's turn in degrees]); the headlines, each for its seconds; the pills under the phone; and when
// the glow behind the phone turns green. `mask` paints out the story's "Paused: tap to go on" pill, which the
// recording holds the story with.
const C = (t, z = 1, fx = 0.5, fy = 0.5, cy = MID, ry = -13) => [t, z, fx, fy, CX, cy, ry];
const SHOTS = [
  { t0: 6, t1: 17, k: 'The scan', mask: true, green: [3.0, 4.6],
    segs: [['reveal', 2.4, 6.2, 2.4], ['reveal', 6.4, 10.6, 1.4], ['reveal', 12.6, 16.6, 2.9], ['reveal', 20, 23.2, 2.7], ['reveal', 28.2, 31.6, 2.6], ['reveal', 41.5, 49, 3]],
    lines: [[0, 1.6, 'Scan <b>any</b> bottle.'], [1.6, 4.6, 'Get <b>your</b> match.'], [4.6, 8.45, 'Then its whole <b>story.</b>'], [8.45, 11, 'Rate it. It gets <b>sharper.</b>']],
    tags: [[2.9, 4.6, 'From your ratings. Nobody else’s.'], [4.9, 5.95, 'How it’ll taste'], [6.0, 7.15, 'Its grape'], [7.2, 8.45, 'Where it’s from']],
    cam: [C(0, 1, 0.5, 0.5, MID, -16), C(1.5, 1, 0.5, 0.5, MID, -10), C(2.4, 1.5, 0.5, A(0.44), ZY, -3), C(4.4, 1.58, 0.5, A(0.46), ZY, 3),
      C(5.0, 1.3, 0.5, A(0.42), ZY, 8), C(8.35, 1.36, 0.5, A(0.42), ZY, -6), C(8.9, 1.32, 0.5, A(0.4), ZY, -3), C(11, 1.42, 0.5, A(0.4), ZY, 2)] },
  { t0: 17, t1: 24.5, k: 'WineDNA',
    segs: [['vsrules', 0, 2.6, 1.1], ['vsscript', 0, 10.4, 2]],
    lines: [[0, 2.4, 'It learns <b>your</b> taste.'], [2.4, 7.5, 'Then writes your <b>sommelier script.</b>']],
    tags: [[3.6, 7.5, 'What to say to get a bottle you’ll love.']],
    cam: [C(0, 1, 0.5, 0.5, MID, 14), C(2.2, 1, 0.5, 0.5, MID, 9), C(3.3, 1.5, 0.5, A(0.36), ZY, 2), C(7.5, 1.6, 0.5, A(0.38), ZY, -4)] },
  { t0: 24.5, t1: 32.5, k: 'Learn',
    segs: [['vshub', 0, 8, 4], ['vsarticle', 0, 7.5, 2.45], ['vsquiz', 0.6, 5.3, 1.6]],
    lines: [[0, 2, 'Actually <b>learn</b> wine.'], [2, 5.05, 'Articles written from <b>your</b> bottles.'], [5.05, 8, 'A <b>quiz</b> for every bottle you scan.']],
    tags: [],
    cam: [C(0, 1, 0.5, 0.5, MID, -14), C(1.9, 1.05, 0.5, 0.5, MID, -8), C(2.8, 1.3, 0.5, A(0), 585, 4), C(4.9, 1.34, 0.5, A(0), 585, 7), C(5.5, 1.45, 0.5, A(0.36), ZY, -3), C(8, 1.52, 0.5, A(0.38), ZY, -6)] },
];
const OPEN = 4.5, T1 = 6, VS0 = 32.5, END0 = 37, TOTAL = 41.5;
const MASK = process.env.MASK ? process.env.MASK.split(',').map(Number) : [0.2, 0.82, 0.6, 0.052];

const seqs = {}; const seq = (kind) => seqs[kind] || (seqs[kind] = (() => { const dir = path.join(AD, 'demo-' + kind);
  return { dir: 'file://' + dir + '/', n: fs.readdirSync(dir).filter((f) => f.endsWith('.jpg')).length, start: Math.round(+fs.readFileSync(path.join(dir, 'start.txt'), 'utf8') * FPS) + 1 }; })());
const shots = SHOTS.map((s) => { let at = 0; return { ...s, segs: s.segs.map(([k, a, b, r]) => { const x = { ...seq(k), from: a, rate: r, a: at, b: at + (b - a) / r }; at = x.b; return x; }) }; });
const words = (h) => h.replace(/<b>(.*?)<\/b>/g, (m, x) => x.split(' ').map((w) => `<b>${w}</b>`).join(' ')).split(' ').map((w) => `<span class="w">${w}</span>`).join(' ');
const ICONS = `<svg viewBox="0 0 78 14" width="${Math.round(78 * K)}" height="${Math.round(14 * K)}" fill="#fff"><rect x="0" y="9" width="3.4" height="4" rx="1"/><rect x="5" y="6.5" width="3.4" height="6.5" rx="1"/><rect x="10" y="3.5" width="3.4" height="9.5" rx="1"/><rect x="15" y="0.5" width="3.4" height="12.5" rx="1"/>
  <path d="M25.5 5.6a10.6 10.6 0 0 1 15 0l-1.5 1.5a8.500 8.500 0 0 0-12 0zM28.300 8.400a6.700 6.700 0 0 1 9.400 0l-1.500 1.500a4.600 4.600 0 0 0-6.400 0zM31 11.100a2.900 2.900 0 0 1 4 0L33 13.200z"/>
  <rect x="50.500" y="1" width="23" height="12" rx="3.600" fill="none" stroke="#fff" stroke-opacity=".45"/><rect x="52" y="2.500" width="20" height="9" rx="2.300"/><rect x="75" y="4.800" width="1.800" height="4.400" rx=".9" fill-opacity=".5"/></svg>`;
// The iPhone: frame, buttons, the screen (status bar over the app's own top colour, the app, the home indicator).
const iphone = (inner) => `<div class="ip"><i class="bt b1"></i><i class="bt b2"></i><i class="bt b3"></i><i class="bt b4"></i>
  <div class="scr"><canvas class="sb" width="64" height="1"></canvas><div class="app">${inner}</div><canvas class="fb" width="64" height="1"></canvas>
    <div class="st"><span>9:41</span>${ICONS}</div><i class="isl"></i><i class="hi"></i><i class="gl"></i></div></div>`;
const fan = (a, b, c) => { const p = (n, x, y, h, cls) => `<div class="fp ${cls}" style="left:${x}px;top:${y}px;width:${Math.round(h * 684 / 1474) + 20}px;height:${h + 20}px"><img src="${shot(n)}"></div>`;
  return p(a, 36, 110, 700, 'f1') + p(b, 296, 0, 810, 'f2') + p(c, 616, 110, 700, 'f3'); };

const css = `${fontCss}*{box-sizing:border-box}html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:#060506}
body{font-family:Poppins,sans-serif;color:#fff}
#bg,#bg2{position:absolute;inset:-300px}
#bg{background:radial-gradient(ellipse 58% 40% at 50% 50%,rgb(var(--g,122,23,48)),transparent 72%)}
#bg2{background:radial-gradient(ellipse 42% 28% at 50% 50%,rgba(255,110,140,.2),transparent 70%)}
#vig{position:absolute;inset:0;background:radial-gradient(ellipse 120% 80% at 50% 50%,transparent 50%,rgba(0,0,0,.72))}
.bk{position:absolute;left:0;top:0;border-radius:50%;background:radial-gradient(circle,rgba(255,170,190,.9),rgba(255,120,150,.25) 45%,transparent 70%)}
.layer{position:absolute;inset:0;opacity:0}
.rig{position:absolute;transform-origin:0 0}.tilt{width:100%;height:100%;transform-origin:50% 50%}
.ip{position:relative;width:100%;height:100%;border-radius:76px;padding:${FR}px;background:#060606;
  box-shadow:inset 0 0 0 2px #1b1b1d,inset 0 0 0 5px #8e8d93,inset 0 0 0 6px #3a393d,0 50px 110px rgba(0,0,0,.8),0 0 150px rgba(var(--gl,200,40,80),.5)}
.bt{position:absolute;width:5px;border-radius:3px;background:linear-gradient(90deg,#6e6d73,#2c2b2f)}
.b1{left:-4px;top:150px;height:38px}.b2{left:-4px;top:226px;height:74px}.b3{left:-4px;top:316px;height:74px}.b4{right:-4px;top:262px;height:118px;transform:scaleX(-1)}
.scr{position:relative;width:${SW}px;height:${SH}px;border-radius:60px;overflow:hidden;background:#0d0b0d}
.sb{display:block;width:100%;height:${ST}px}.fb{display:block;width:100%;height:${FT}px}
.app{position:relative;width:${SW}px;height:${APP}px;overflow:hidden}.app img{display:block;width:100%;height:100%}
.st{position:absolute;left:0;right:0;top:0;height:${ST}px;display:flex;justify-content:space-between;align-items:center;padding:${Math.round(8 * K)}px ${Math.round(30 * K)}px 0 ${Math.round(40 * K)}px;font-size:${Math.round(16.5 * K)}px;font-weight:600;letter-spacing:-.2px}
.isl{position:absolute;left:50%;top:${Math.round(11 * K)}px;width:${Math.round(124 * K)}px;height:${Math.round(36 * K)}px;margin-left:-${Math.round(62 * K)}px;border-radius:999px;background:#000}
.hi{position:absolute;left:50%;bottom:${Math.round(8 * K)}px;width:${Math.round(138 * K)}px;height:${Math.round(5 * K)}px;margin-left:-${Math.round(69 * K)}px;border-radius:9px;background:rgba(255,255,255,.92)}
.gl{position:absolute;inset:0;pointer-events:none;background:linear-gradient(112deg,transparent 38%,rgba(255,255,255,.17) 50%,transparent 62%);background-size:320% 100%}
.mk{position:absolute;left:${MASK[0] * 100}%;top:${MASK[1] * 100}%;width:${MASK[2] * 100}%;height:${MASK[3] * 100}%;background:#0e0c0e;box-shadow:0 0 10px 6px #0e0c0e}
#scrim{position:absolute;left:0;right:0;top:0;height:660px;background:linear-gradient(#060506 0,#060506 52%,rgba(6,5,6,.9) 70%,transparent);opacity:0}
#scrimb{position:absolute;left:0;right:0;bottom:0;height:620px;background:linear-gradient(transparent,rgba(6,5,6,.9) 42%,#060506);opacity:0}
.cap{position:absolute;left:${SAFE.left}px;width:${W - SAFE.left - SAFE.right}px;top:${SAFE.top + 8}px;text-align:center}
.cap .k{font-size:26px;font-weight:700;text-transform:uppercase;color:#ff8fa3}
.cap h2{position:absolute;left:0;right:0;top:44px;font-size:84px;line-height:1.03;font-weight:800;letter-spacing:-3px;margin:0;opacity:0}
.w{display:inline-block}h2 b,h1 b,.big b,p b,.ln b{color:#ff8fa3;font-weight:800}
.tag{position:absolute;left:${SAFE.left}px;width:${W - SAFE.left - SAFE.right}px;top:1392px;text-align:center;opacity:0}
.tag span{display:inline-block;font-size:35px;font-weight:700;line-height:1.2;padding:17px 30px;border-radius:999px;background:rgba(18,13,15,.9);border:2px solid rgba(255,143,163,.6);box-shadow:0 14px 40px rgba(0,0,0,.65)}
.mid{position:absolute;left:${SAFE.left}px;width:${W - SAFE.left - SAFE.right}px;text-align:center}
.card{display:inline-block;border:2px solid rgba(255,255,255,.2);border-radius:36px;padding:30px 56px;background:rgba(255,255,255,.06);margin-top:44px}
.card .n1{font-size:150px;font-weight:800;line-height:1;letter-spacing:-4px}.card .ss{font-size:70px;color:#f2c14e;letter-spacing:4px;margin-top:4px}.card .ss i{font-style:normal;color:rgba(255,255,255,.25)}
.hk{font-size:66px;font-weight:700;line-height:1.12}.big{font-size:170px;font-weight:800;line-height:.93;letter-spacing:-6px}
#ttl .lg{height:92px;filter:brightness(0) invert(1)}#ttl p{font-size:46px;font-weight:600;margin:34px 0 0;color:rgba(255,255,255,.92)}
.vsl{position:absolute;left:${SAFE.left}px;width:${W - SAFE.left - SAFE.right}px;top:${SAFE.top + 190}px;font-size:112px;font-weight:800;line-height:1.16;letter-spacing:-3.5px}
.slot{position:relative;white-space:nowrap;vertical-align:top}.slot .old{display:inline-block;position:relative;transform-origin:20% 60%}
.slot .new{position:absolute;left:0;top:0;color:#ff8fa3;opacity:0;transform-origin:0 70%}
.sx{position:absolute;left:-3%;width:106%;top:52%;height:12px;border-radius:6px;background:#ff5c7c;transform:rotate(-4deg) scaleX(0);transform-origin:0 50%;box-shadow:0 0 18px rgba(255,90,124,.8)}
.why{position:relative;display:inline-block;margin-top:60px;font-size:150px;letter-spacing:-5px;white-space:nowrap;line-height:1;transform-origin:20% 60%;opacity:0}.why b{color:#ff8fa3}
.why svg{position:absolute;left:0;bottom:-34px;width:100%;height:34px;overflow:visible}.why path{fill:none;stroke:#ff8fa3;stroke-width:9;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:1}
.end{position:absolute;left:${SAFE.left}px;width:${W - SAFE.left - SAFE.right}px;top:${SAFE.top + 30}px;text-align:center}
.end .lg{height:64px;filter:brightness(0) invert(1)}.end h1{font-size:112px;line-height:.98;font-weight:800;letter-spacing:-4px;margin:26px 0 0}
.cta{display:inline-block;margin-top:34px;font-size:40px;font-weight:800;padding:22px 46px;border-radius:999px;background:#fff;color:#7a1730}
.free{font-size:32px;font-weight:600;color:rgba(255,255,255,.85);margin-top:20px}
.fine{position:absolute;left:${SAFE.left}px;width:${W - SAFE.left - SAFE.right}px;top:${SAFE.top + 700}px;text-align:center;font-size:19px;line-height:1.4;color:rgba(255,255,255,.6)}
.fanw{position:absolute;left:0;right:0;top:1005px;height:900px}
.fp{position:absolute;padding:10px;border-radius:52px;background:#060606;box-shadow:inset 0 0 0 3px #8e8d93,0 30px 80px rgba(0,0,0,.7),0 0 120px rgba(190,40,75,.4)}
.fp img{width:100%;height:100%;display:block;border-radius:42px}.fanw .f1{rotate:-8deg}.fanw .f2{z-index:2}.fanw .f3{rotate:8deg}
#streak{position:absolute;left:-400px;top:-100px;width:520px;height:${H + 200}px;opacity:0;background:linear-gradient(90deg,transparent,rgba(255,150,175,.5) 45%,rgba(255,255,255,.9) 50%,rgba(255,150,175,.5) 55%,transparent);mix-blend-mode:screen}
#flash{position:absolute;inset:0;background:#fff;opacity:0}`;

const page = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
<div id="bg"></div><div id="bg2"></div>${Array.from({ length: 22 }, () => '<i class="bk"></i>').join('')}<div id="vig"></div>
<div class="layer" id="open">
  <div class="mid" id="o1" style="top:${SAFE.top + 150}px"><div class="hk">${words('12,481 people rated this wine.')}</div>
    <div class="card"><div class="n1">4.2</div><div class="ss">★★★★<i>★</i></div></div></div>
  <div class="mid" id="o2" style="top:${SAFE.top + 330}px"><div class="big">${words('None of them')}<br>${words('are <b>you.</b>')}</div></div>
</div>
<div class="layer" id="ttl"><div class="mid" style="top:${SAFE.top + 470}px"><img class="lg" src="${LOGO}"><p>${words('The wine app that learns <b>you.</b>')}</p></div></div>
${shots.map((s, i) => `<div class="layer" id="s${i}"><div class="rig" style="left:${REST.L}px;top:${REST.T}px;width:${REST.w}px;height:${REST.h}px"><div class="tilt">${iphone(`<img class="dv">${s.mask ? '<i class="mk"></i>' : ''}`)}</div></div></div>`).join('')}
<div id="scrim"></div><div id="scrimb"></div>
${shots.map((s, i) => `<div class="layer" id="c${i}"><div class="cap"><div class="k">${s.k}</div>${s.lines.map((l) => `<h2>${words(l[2])}</h2>`).join('')}</div>${s.tags.map((g) => `<div class="tag"><span>${g[2]}</span></div>`).join('')}</div>`).join('')}
<div class="layer" id="vs"><div class="vsl">
  <span class="w slot"><span class="old">Vivino<i class="sx"></i></span><span class="new">Vinterest</span></span><br>
  <span class="w slot"><span class="old">sells<i class="sx"></i></span><span class="new">tells</span></span> ${words('you the')}<br>${words('next bottle')}<br>${words('to buy')}
  <div class="why">…and <b>why.</b><svg viewBox="0 0 400 30" preserveAspectRatio="none"><path d="M6 20 C 90 4, 180 28, 394 10" pathLength="1"/></svg></div>
</div></div>
<div class="layer" id="end">
  <div class="fanw">${fan('rules', 'match', 'hub')}</div>
  <div class="end"><img class="lg" src="${LOGO}"><h1>${words('The wine app built for <b>you.</b>')}</h1><div class="cta">Download free</div><div class="free">iPhone and Android</div></div>
  <div class="fine">Vivino is a trademark of Vivino ApS, which has no connection with Vinterest. </div>
</div>
<div id="streak"></div><div id="flash"></div>
<script>
const S=${JSON.stringify(shots)}, R=${JSON.stringify(REST)}, OPEN=${OPEN}, T1=${T1}, VS0=${VS0}, END0=${END0}, FPS=${FPS};
const $=id=>document.getElementById(id), cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const eo=x=>1-Math.pow(1-cl(x),3), eio=x=>{x=cl(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;};
const back=x=>{x=cl(x);const c=1.9;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2);};
// Words land one after another, each a little large and settling, with a colour fringe that dies away.
const pop=(root,lt,gap=0.085,dur=0.36)=>{ root.querySelectorAll('.w').forEach((w,i)=>{const p=cl((lt-i*gap)/dur);
  w.style.opacity=eo(p*1.6);w.style.transform='translateY('+((1-back(p))*50).toFixed(2)+'px) scale('+(1.3-0.3*eo(p)).toFixed(4)+')';});
  const o=cl(1-lt/0.5)*9; root.style.textShadow=o>0.2&&lt>0?o.toFixed(1)+'px 0 rgba(255,60,100,.7),'+(-o).toFixed(1)+'px 0 rgba(80,200,255,.6)':''; };
const cam=(K,lt)=>{let a=K[0],b=K[K.length-1];for(let i=0;i<K.length-1;i++)if(lt>=K[i][0]&&lt<=K[i+1][0]){a=K[i];b=K[i+1];break;}
  if(lt<=K[0][0])b=a; if(lt>=K[K.length-1][0])a=b; const u=a===b?0:eio((lt-a[0])/(b[0]-a[0]));return a.map((v,i)=>v+(b[i]-v)*u);};
const BK=[...document.querySelectorAll('.bk')], CUTS=[OPEN,T1,...S.slice(1).map(s=>s.t0),VS0,END0];
let waits=[];
// The status bar and the strip under the app take the colour of the app's own top and bottom rows.
const edge=(im,cv,y)=>{ try{ cv.getContext('2d').drawImage(im,0,y,im.naturalWidth,2,0,0,64,1); }catch(e){} };
window.render=t=>{ waits=[];
  const g=t*0.45; $('bg').style.transform='translate('+(Math.sin(g)*130).toFixed(1)+'px,'+(Math.cos(g*0.8)*170-30).toFixed(1)+'px) scale('+(1+0.09*Math.sin(t*1.3)).toFixed(4)+')';
  $('bg2').style.transform='translate('+(Math.cos(g*1.4)*270).toFixed(1)+'px,'+(Math.sin(g*1.1)*400).toFixed(1)+'px)';
  BK.forEach((b,i)=>{ const sz=14+(i*37%46), sp=26+(i*53%60), x=(i*197+Math.sin(t*0.5+i)*40)%1080, y=((2100-(t*sp+i*331))%2200+2200)%2200-140;
    b.style.width=b.style.height=sz+'px'; b.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px)'; b.style.opacity=cl((t-2)/1.5)*(0.07+(i%5)*0.035); });
  let flash=0, st=0, sx=0; CUTS.forEach(c=>{ const d=t-c; if(d>=0&&d<0.24) flash=Math.max(flash,0.2*(1-d/0.24)); if(d>=-0.14&&d<0.3){ const u=(d+0.14)/0.44; st=Math.sin(u*Math.PI); sx=-500+u*2000; } });
  [2.0,VS0+3.0].forEach(c=>{ const d=t-c; if(d>=0&&d<0.3) flash=Math.max(flash,0.34*(1-d/0.3)); });
  $('flash').style.opacity=flash.toFixed(3); const sk=$('streak'); sk.style.opacity=(st*0.7).toFixed(3); sk.style.transform='translateX('+sx.toFixed(1)+'px) skewX(-16deg)';

  // The cold open: the crowd's rating, a breath, then the line.
  { const el=$('open'), on=t<OPEN+0.02; el.style.opacity=on?1:0;
    if(on){ const o1=$('o1'), o2=$('o2'), a=cl((t-1.95)/0.22), out=cl((t-(OPEN-0.25))/0.25);
      pop(o1.querySelector('.hk'),t-0.15,0.1); const c=o1.querySelector('.card'), ci=back((t-0.85)/0.45); c.style.opacity=cl((t-0.85)/0.2); c.style.transform='scale('+(0.6+0.4*ci).toFixed(4)+')';
      o1.style.opacity=(1-a).toFixed(3); o1.style.transform='scale('+(1-a*0.5).toFixed(4)+')'; o1.style.filter=a>0?'blur('+(a*14).toFixed(1)+'px)':'';
      o2.style.opacity=t>=2.0?1:0; pop(o2.querySelector('.big'),t-2.02,0.16,0.4); o2.style.transform='scale('+(1+cl((t-2)/2.5)*0.06).toFixed(4)+')';
      el.style.transform='scale('+(1+out*0.6).toFixed(4)+')'; el.style.filter=out>0?'blur('+(out*18).toFixed(1)+'px)':''; if(out>0) el.style.opacity=(1-out).toFixed(3); } }
  // The title.
  { const el=$('ttl'), lt=t-OPEN, d=T1-OPEN, on=lt>=0&&lt<d; el.style.opacity=on?1:0;
    if(on){ const lg=el.querySelector('.lg'), li=back(lt/0.4), out=cl((lt-(d-0.22))/0.22); lg.style.opacity=cl(lt/0.15); lg.style.transform='scale('+(1.6-0.6*li).toFixed(4)+')';
      pop(el.querySelector('p'),lt-0.3,0.07); el.style.transform='scale('+(1+lt*0.03+out*0.5).toFixed(4)+')'; el.style.filter=out>0?'blur('+(out*16).toFixed(1)+'px)':''; if(out>0) el.style.opacity=(1-out).toFixed(3); } }

  // The features: the phone turns in, the camera moves in on what matters, the next takes its place.
  let scrim=0, glow=[122,23,48];
  S.forEach((s,i)=>{ const el=$('s'+i), cp=$('c'+i), lt=t-s.t0, d=s.t1-s.t0, IN=0.7, OUT=0.34, on=lt>=-0.001&&lt<d;
    el.style.opacity=on?1:0; cp.style.opacity=on?1:0; if(!on) return;
    const rig=el.querySelector('.rig'), tilt=el.querySelector('.tilt'), ip=el.querySelector('.ip'), im=el.querySelector('.dv');
    let sg=s.segs[0]; for(const x of s.segs) if(lt>=x.a) sg=x;
    const f=cl(sg.start+Math.round((sg.from+Math.max(0,lt-sg.a)*sg.rate)*FPS),1,sg.n), src=sg.dir+String(f).padStart(5,'0')+'.jpg';
    if(im.getAttribute('src')!==src){ im.src=src; waits.push(im.decode().then(()=>{ edge(im,el.querySelector('.sb'),1); edge(im,el.querySelector('.fb'),im.naturalHeight-3); }).catch(()=>{})); }
    const gi=s.segs.indexOf(sg), ed=Math.min(gi>0?lt-sg.a:9, gi<s.segs.length-1?sg.b-lt:9); im.style.opacity=cl(ed/0.11,0.08,1);
    const mk=el.querySelector('.mk'); if(mk) mk.style.opacity=gi<s.segs.length-1?1:0; // the rating sheet has no pill, and its Save button sits there
    const [,z,fx,fy,cx,cy,ry0]=cam(s.cam,lt), pin=cl(lt/IN), pout=cl((lt-(d-OUT))/OUT), dir=i%2?-1:1;
    let ox=0, oy=0, ry=ry0+3.5*Math.sin(t*0.9+i), rx=2.2*Math.sin(t*0.7+1+i), rz=0, zz=1, blur=0, op=1;
    if(i===0){ const e=back(pin); zz=0.45+0.55*e; oy=(1-eo(pin))*900; ry+=(1-eo(pin))*70; rx+=(1-eo(pin))*18; blur=(1-pin)*8; op=cl(pin*4); }
    else { const e=eo(pin); ox=(1-e)*1300*dir; ry+=(1-e)*-62*dir; rz=(1-e)*6*dir; blur=(1-pin)*(1-pin)*22; }
    if(pout>0){ const e=pout*pout; ox+=e*1350*dir; ry+=e*58*dir; blur=Math.max(blur,e*24); }
    const Z=z*zz, tx=cx-R.L-fx*R.w*Z+ox, ty=cy-R.T-fy*R.h*Z+oy;
    rig.style.transform='translate('+tx.toFixed(2)+'px,'+ty.toFixed(2)+'px) scale('+Z.toFixed(5)+')';
    tilt.style.transform='perspective(2600px) rotateZ('+rz.toFixed(3)+'deg) rotateY('+ry.toFixed(3)+'deg) rotateX('+rx.toFixed(3)+'deg)';
    rig.style.filter=blur>0.3?'blur('+blur.toFixed(1)+'px)':''; rig.style.opacity=op;
    el.querySelector('.gl').style.backgroundPosition=(140-cl((lt-0.3)/1.1)*180+ry*1.5).toFixed(1)+'% 0';
    const gr=s.green?cl(Math.min(lt-s.green[0],s.green[1]-lt)/0.5):0; ip.style.setProperty('--gl',gr>0?[200-140*gr,40+180*gr,80+60*gr].map(Math.round).join(','):'200,40,80');
    if(gr>0) glow=[122-90*gr,23+110*gr,48+40*gr].map(Math.round);
    const co=1-cl((lt-(d-0.22))/0.2), k=cp.querySelector('.k'), kp=eo((lt-0.05)/0.35);
    k.style.opacity=kp*co; k.style.letterSpacing=(0.6-0.36*kp).toFixed(3)+'em';
    cp.querySelectorAll('h2').forEach((h,j)=>{ const [a,b]=s.lines[j], lo=j<s.lines.length-1?1-cl((lt-(b-0.2))/0.18):co;
      h.style.opacity=lt>=a&&lt<b?lo:0; if(lt>=a-0.1&&lt<b){ pop(h,lt-a-0.04); h.style.transform='translateY('+(-(1-lo)*30).toFixed(1)+'px)'; } });
    cp.querySelectorAll('.tag').forEach((tg,j)=>{ const [a,b]=s.tags[j], tp=back((lt-a)/0.42), to=cl(Math.min((lt-a)/0.16,(b-lt)/0.16))*co;
      tg.style.opacity=to; tg.style.transform='translateY('+((1-tp)*60).toFixed(1)+'px) scale('+(0.9+0.1*tp).toFixed(4)+')'; });
    scrim=Math.max(scrim,cl((z-1.02)/0.25)*co*(1-pout)); });
  $('scrim').style.opacity=scrim.toFixed(3); $('scrimb').style.opacity=(scrim*0.92).toFixed(3);
  $('bg').style.setProperty('--g',glow.join(','));

  // One line about Vivino, corrected by hand: two words struck out and replaced, then the two that matter.
  { const el=$('vs'), lt=t-VS0, d=END0-VS0, on=lt>=0&&lt<d; el.style.opacity=on?1:0;
    if(on){ const out=cl((lt-(d-0.25))/0.25), L=el.querySelector('.vsl'); pop(L,lt-0.1,0.1);
      L.querySelectorAll('.slot').forEach((sl,j)=>{ const o=sl.querySelector('.old'), n=sl.querySelector('.new'), a=1.3+j*0.3, c=1.95+j*0.3;
        if(!sl.dataset.w){ sl.dataset.w=o.offsetWidth+','+n.offsetWidth; } const [wo,wn]=sl.dataset.w.split(',').map(Number);
        sl.querySelector('.sx').style.transform='rotate(-4deg) scaleX('+eo((lt-a)/0.22).toFixed(4)+')';
        const dr=cl((lt-c)/0.55), np=back((lt-c)/0.4);
        o.style.transform='translate('+(dr*-40).toFixed(1)+'px,'+(dr*dr*900).toFixed(1)+'px) rotate('+(dr*-38).toFixed(2)+'deg)'; o.style.opacity=lt<c?(1-cl((lt-a)/0.3)*0.45):(1-cl(dr*1.6)).toFixed(3);
        n.style.opacity=cl((lt-c)/0.12); n.style.transform='scale('+(1.5-0.5*np).toFixed(4)+')';
        sl.style.display='inline-block'; sl.style.width=(wo+(wn-wo)*eo((lt-c)/0.3)).toFixed(1)+'px'; });
      const w=el.querySelector('.why'), wp=back((lt-3.0)/0.42); w.style.opacity=cl((lt-3.0)/0.1); w.style.transform='rotate(-4deg) scale('+(2.4-1.4*wp).toFixed(4)+')';
      w.querySelector('path').style.strokeDashoffset=(1-eo((lt-3.35)/0.4)).toFixed(4);
      el.style.transform='scale('+(1+out*0.35).toFixed(4)+')'; el.style.filter=out>0?'blur('+(out*14).toFixed(1)+'px)':''; if(out>0) el.style.opacity=(1-out).toFixed(3); } }

  // The end card.
  { const el=$('end'), lt=t-END0, on=lt>=0; el.style.opacity=on?1:0;
    if(on){ const lg=el.querySelector('.lg'), li=back(lt/0.45); lg.style.opacity=cl(lt/0.2); lg.style.transform='scale('+(0.6+0.4*li).toFixed(4)+')';
      pop(el.querySelector('h1'),lt-0.2,0.08);
      const c=el.querySelector('.cta'), ci=back((lt-1.1)/0.45), pulse=lt>1.7?1+0.035*Math.sin((lt-1.7)*6):1;
      c.style.opacity=cl((lt-1.1)/0.2); c.style.transform='scale('+((0.5+0.5*ci)*pulse).toFixed(4)+')';
      el.querySelector('.free').style.opacity=eo((lt-1.4)/0.3); el.querySelector('.fine').style.opacity=eo((lt-1.6)/0.4)*0.9;
      el.querySelectorAll('.fanw .fp').forEach((p,j)=>{ const e=back((lt-0.4-[0.14,0,0.24][j])/0.7); p.style.opacity=cl((lt-0.4)/0.25);
        p.style.transform='translateY('+((1-e)*760+Math.sin(lt*1.1+j)*6).toFixed(1)+'px)'; }); } }
  return Promise.all(waits); };
</script></body></html>`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
const html = path.join(ROOT, 'video/trailer-ad.html');
fs.writeFileSync(html, page);
const ats = []; process.argv.forEach((a, i) => { if (a === '--at') for (let j = i + 1; j < process.argv.length && !process.argv[j].startsWith('--'); j++) ats.push(+process.argv[j]); });
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: W, height: H } });
  await p.goto('file://' + html);
  await p.evaluate(() => document.fonts.ready);
  await p.evaluate(() => window.render(0));
  if (ats.length) {
    const dir = process.env.SAFE_CHECK || path.join(ROOT, 'video');
    if (!process.env.NO_ZONES) await p.evaluate(([s]) => { const d = document.createElement('div'); d.style.cssText = `position:absolute;inset:0;pointer-events:none;z-index:99;
      box-shadow:inset 0 ${s.top}px 0 rgba(0,160,255,.3),inset 0 -${s.bottom}px 0 rgba(0,160,255,.3),inset -${s.right}px 0 0 rgba(0,160,255,.3),inset ${s.left}px 0 0 rgba(0,160,255,.3)`;
      document.body.appendChild(d); }, [SAFE]);
    for (const t of ats) { await p.evaluate((t) => window.render(t), t); await p.screenshot({ path: path.join(dir, `tr-${t}.jpg`), type: 'jpeg', quality: 80 }); }
  } else {
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'medium', '-crf', '17', '-movflags', '+faststart', OUT], { stdio: ['pipe', 'ignore', 'inherit'] });
    const done = new Promise((res, rej) => { ff.on('exit', (c) => (c === 0 ? res() : rej(new Error('ffmpeg failed')))); });
    for (let f = 0; f < Math.round(TOTAL * FPS); f++) {
      await p.evaluate((t) => window.render(t), f / FPS);
      const buf = await p.screenshot({ type: 'jpeg', quality: 93 });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    }
    ff.stdin.end(); await done;
    await p.evaluate((t) => window.render(t), 10.6);
    await p.screenshot({ path: COVER, type: 'jpeg', quality: 92 });
    console.log(`Saved ${path.relative(ROOT, OUT)} (${TOTAL}s) and its cover`);
  }
} finally { await browser.close(); fs.rmSync(html, { force: true }); }
