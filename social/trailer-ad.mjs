// The Instagram ad (1080 x 1920, 9:16, about 47 seconds, silent: the sound is added in Ads Manager).
// Made to the way a Reels ad is watched: it opens on the words alone ("The wine app you've been waiting for", then what it
// scans), then the phone scanning a bottle, the logo stays on screen, one idea a beat in few
// large words that read with the sound off, and it ends on the name, the tag line and what to do.
// The beats: scan a bottle; your match; why you like what you like (its taste, grape and place); never be afraid to
// order (the sommelier script); learn wine your way (an article, a quiz); the end card.
// Everything to read sits where Instagram draws nothing over a Reels ad and where its 4:5 feed crop still shows it:
// below the top 270px, above the bottom 670px (the caption, the button), 65px in from the sides. The phone runs on
// under that; what the camera looks at is kept above it.
// One iPhone (an iPhone 15's 393 x 852 screen: status bar, Dynamic Island, home indicator, titanium frame, buttons)
// stays on screen throughout, tilted in space; it turns edge-on to change what it shows, and the camera moves in.
// The app's side is the website's own demos recorded at that screen's app area (393 x 773) into video/ad/ by
//   VS_SIZE=393x773 VS_OUT=video/ad node social/vs-demos.mjs vsscript vsarticle vsquiz
//   VS_SIZE=393x773 VS_OUT=video/ad VS_AS=story VS_PRE='DemoPersona.user.scanned = _HERO_WINE; 1' node social/vs-demos.mjs reveal
// (the story of the bottle the camera scans, site/video/ardanza.png). The camera itself is drawn here.
// It names no other app. Run after `npm run build` and `npm run site:build`: node social/trailer-ad.mjs [--at 3.5 …]
// Writes video/trailer-ad.mp4 and its cover (the first frame); --at saves single frames to SAFE_CHECK with the
// zones marked. Needs a full ffmpeg.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'video/trailer-ad.mp4'), COVER = path.join(ROOT, 'video/trailer-ad-cover.jpg');
const AD = path.join(ROOT, 'video/ad');
const FPS = 30, W = 1080, H = 1920, SAFE = { top: 270, bottom: 670, left: 65, right: 65 };
const fontCss = fs.readFileSync(path.join(ROOT, 'dist/fonts/fonts.css'), 'utf8').replace(/url\((['"]?)([^)'"]+)\1\)/g, (m, q, u) => `url("file://${path.join(ROOT, 'dist/fonts', u)}")`);
const LOGO = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'logo.png')).toString('base64');
const BOTTLE = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'site/video/ardanza.png')).toString('base64');

// The phone at rest: the screen 470 wide (status bar, the app's area, the strip under it) in a 16px frame.
const SW = 470, K = SW / 393, ST = Math.round(59 * K), APP = Math.round(773 * K), FT = Math.round(852 * K) - ST - APP, SH = ST + APP + FT, FR = 16;
const CX = W / 2, PT = 640, TW = W - SAFE.left - SAFE.right;
const REST = { L: Math.round(CX - SW / 2 - FR), T: PT, w: SW + 2 * FR, h: SH + 2 * FR };
const A = (a) => (FR + ST + APP * a) / REST.h; // a point down the app's area, as a point down the phone
const MID = PT + REST.h / 2, ZY = 985;

// Each scene: when it runs; what plays in the phone ([kind, from s, to s, speed], one after another); the camera
// ([second into the scene, zoom, the point of the phone it looks at (x, y from 0 to 1), where on the frame that point
// sits (y), the phone's turn in degrees]); when the glow turns green and the match's burst fires.
const C = (t, z = 1, fx = 0.5, fy = 0.5, cy = MID, ry = -12) => [t, z, fx, fy, CX, cy, ry];
// A scene is one of: the opening (`cam`: the drawn camera, with the headline), a card (`card`: the main words alone,
// thrown up large between screens, each line a hard cut; `tint` is a short one on crimson), a screen (the phone
// alone: every word is on a card) or the end card. Screens are cut to, never slid between; the phone turns in only for the end card.
const BEATS = [
  { t0: 0, t1: 1.3, card: 'The wine app | you’ve been | <b>waiting for.</b>' },
  { t0: 0, t1: 1.2, card: 'Scan any | <b>bottle,</b> | <b>shelf</b> or <b>list.</b>' },
  { t0: 0, t1: 3.2, cam: true, segs: [], cams: [C(0, 1.08, 0.5, A(0.36), 850, -13), C(3.2, 1.2, 0.5, A(0.36), 850, -4)] },
  { t0: 0, t1: 1.1, card: 'A <b>match</b> | made just | for you.' },
  { t0: 0, t1: 3, green: [1.0, 3.0], burst: 1.15,
    segs: [['story', 6.4, 10.6, 1.4]], cams: [C(0, 1.34, 0.5, A(0.36), 830, 7), C(3, 1.56, 0.5, A(0.43), 840, -4)] },
  { t0: 0, t1: 1.3, card: '<b>Not</b> from | critic scores | or community | ratings.' },
  { t0: 0, t1: 0.6, card: 'Learn | the <b>grape.</b>', tint: true },
  { t0: 0, t1: 1.3, segs: [['story', 21, 23.6, 2]], cams: [C(0, 1.4, 0.5, A(0.38), 830, 8), C(1.3, 1.47, 0.5, A(0.38), 830, 4)] },
  { t0: 0, t1: 0.6, card: '…and the | <b>region.</b>', tint: true },
  { t0: 0, t1: 1.3, segs: [['story', 28.6, 31.8, 2.45]], cams: [C(0, 1.42, 0.5, A(0.36), 830, -7), C(1.3, 1.5, 0.5, A(0.36), 830, -3)] },
  { t0: 0, t1: 1.2, card: 'Just the | thing to say | to the | <b>sommelier.</b>' },
  { t0: 0, t1: 2.6, segs: [['vsscript', 0.3, 6.2, 2.27]], cams: [C(0, 1.36, 0.5, A(0.3), 820, 6), C(2.6, 1.55, 0.5, A(0.34), 830, -5)] },
  { t0: 0, t1: 1.1, card: 'Learn <b>why</b> | you like | what you | like.' },
  { t0: 0, t1: 0.8, card: 'Through | <b>quizzes</b> | on your grapes | and regions.', tint: true },
  { t0: 0, t1: 2.7, segs: [['vsquiz', 1.6, 5.4, 1.41]], cams: [C(0, 1.44, 0.5, A(0.36), 830, 5), C(2.7, 1.52, 0.5, A(0.37), 830, 8)] },
  { t0: 0, t1: 0.9, card: '…and <b>articles</b> | written | just for you | from your | WineDNA.', tint: true },
  { t0: 0, t1: 2.3, segs: [['vsarticle', 0, 4, 1.74]], cams: [C(0, 1.3, 0.5, A(0.22), 820, -7), C(2.3, 1.36, 0.5, A(0.24), 820, -3)] },
  { t0: 0, t1: 4.6, end: true, solid: 0,
    segs: [['story', 10.6, 10.7, 0.02]],
    cams: [C(0, 1.2, 0.5, A(0.44), 1380, 8), C(0.9, 0.95, 0.5, A(0.3), 1225, -10), C(4.6, 0.98, 0.5, A(0.3), 1225, -6)] },
];
// The pace: every screen is held longer than it was first cut (the opening a third, a screen two thirds), with what plays in the phone slowed to match.
const PACE = (s) => (s.cam ? 1.35 : s.end ? 1.2 : 1.7);
// A card is held for as long as its words take to read: a moment to land on it, then a set time a character, so a
// long card stays up long enough and a short one doesn't linger. Its t1 above is no longer used.
const READ_BASE = 0.75, READ_PER_CHAR = 0.05;
const readTime = (card) => READ_BASE + READ_PER_CHAR * card.replace(/<[^>]+>/g, '').replace(/ \| /g, ' ').length;
{ let at = 0; BEATS.forEach((s) => { const f = s.card ? 1 : PACE(s), d = s.card ? readTime(s.card) : (s.t1 - s.t0) * f; s.f = f; s.t0 = +at.toFixed(3); s.t1 = +(at + d).toFixed(3); at += d;
  (s.cams || []).forEach((k) => { k[0] *= f; }); (s.segs || []).forEach((g) => { g[3] /= f; }); if (s.green) s.green = s.green.map((x) => x * f); if (s.burst) s.burst *= f; }); }
const TOTAL = BEATS[BEATS.length - 1].t1, FLIP = 0.2;
const MASK = process.env.MASK ? process.env.MASK.split(',').map(Number) : [0.2, 0.82, 0.6, 0.052];

const seqs = {}; const seq = (kind) => seqs[kind] || (seqs[kind] = (() => { const dir = path.join(AD, 'demo-' + kind);
  return { kind, dir: 'file://' + dir + '/', n: fs.readdirSync(dir).filter((f) => f.endsWith('.jpg')).length, start: Math.round(+fs.readFileSync(path.join(dir, 'start.txt'), 'utf8') * FPS) + 1 }; })());
const beats = BEATS.map((s) => { let at = 0; return { ...s, segs: (s.segs || []).map(([k, a, b, r]) => { const x = { ...seq(k), from: a, rate: r, a: at, b: at + (b - a) / r }; at = x.b; return x; }) }; });
const words = (h) => h.replace(/<b>(.*?)<\/b>/g, (m, x) => x.split(' ').map((w) => `<b>${w}</b>`).join(' ')).split(' ').map((w) => (w === '|' ? '<br>' : `<span class="w">${w}</span>`)).join(' '); // `|` breaks the line
const ICONS = `<svg viewBox="0 0 78 14" width="${Math.round(78 * K)}" height="${Math.round(14 * K)}" fill="#fff"><rect x="0" y="9" width="3.4" height="4" rx="1"/><rect x="5" y="6.5" width="3.4" height="6.5" rx="1"/><rect x="10" y="3.5" width="3.4" height="9.5" rx="1"/><rect x="15" y="0.5" width="3.4" height="12.5" rx="1"/>
  <path d="M25.5 5.6a10.6 10.6 0 0 1 15 0l-1.5 1.5a8.500 8.500 0 0 0-12 0zM28.300 8.400a6.700 6.700 0 0 1 9.400 0l-1.500 1.500a4.600 4.600 0 0 0-6.400 0zM31 11.100a2.900 2.900 0 0 1 4 0L33 13.200z"/>
  <rect x="50.500" y="1" width="23" height="12" rx="3.600" fill="none" stroke="#fff" stroke-opacity=".45"/><rect x="52" y="2.500" width="20" height="9" rx="2.300"/><rect x="75" y="4.800" width="1.800" height="4.400" rx=".9" fill-opacity=".5"/></svg>`;
// The camera as the app draws it: the bottle close up, the red frame round its label, the line that reads it.
const BH = 1420, BW = Math.round(BH * 247 / 780), BTOP = Math.round(APP * 0.34 - BH * 0.7);
const CAMERA = `<div class="camv"><div class="ctab"></div><img class="bot" src="${BOTTLE}" style="height:${BH}px;width:${BW}px;left:${Math.round((SW - BW) / 2)}px;top:${BTOP}px">
  <div class="cdim"></div><div class="cfr"><i></i><i></i><i></i><i></i><div class="scanl"></div></div>
  <div class="chint">Point at the label</div><div class="can">Analysing label…</div><div class="shut"><i></i></div></div>`;

const css = `${fontCss}*{box-sizing:border-box}html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:#060506}
body{font-family:Poppins,sans-serif;color:#fff}
#bg,#bg2{position:absolute;inset:-300px}
#bg{background:radial-gradient(ellipse 58% 40% at 50% 55%,rgb(var(--g,122,23,48)),transparent 72%)}
#bg2{background:radial-gradient(ellipse 42% 28% at 50% 50%,rgba(255,110,140,.2),transparent 70%)}
#vig{position:absolute;inset:0;background:radial-gradient(ellipse 120% 80% at 50% 50%,transparent 50%,rgba(0,0,0,.72))}
.bk{position:absolute;left:0;top:0;border-radius:50%;background:radial-gradient(circle,rgba(255,170,190,.9),rgba(255,120,150,.25) 45%,transparent 70%)}
.layer{position:absolute;inset:0;opacity:0}
.rig{position:absolute;left:${REST.L}px;top:${REST.T}px;width:${REST.w}px;height:${REST.h}px;transform-origin:0 0}.tilt{width:100%;height:100%;transform-origin:50% 50%}
.ip{position:relative;width:100%;height:100%;border-radius:76px;padding:${FR}px;background:#060606;
  box-shadow:inset 0 0 0 2px #1b1b1d,inset 0 0 0 5px #8e8d93,inset 0 0 0 6px #3a393d,0 50px 110px rgba(0,0,0,.8),0 0 160px rgba(var(--gl,200,40,80),.55)}
.bt{position:absolute;width:5px;border-radius:3px;background:linear-gradient(90deg,#6e6d73,#2c2b2f)}
.b1{left:-4px;top:150px;height:38px}.b2{left:-4px;top:226px;height:74px}.b3{left:-4px;top:316px;height:74px}.b4{right:-4px;top:262px;height:118px;transform:scaleX(-1)}
.scr{position:relative;width:${SW}px;height:${SH}px;border-radius:60px;overflow:hidden;background:#0d0b0d}
.sb{display:block;width:100%;height:${ST}px}.fb{display:block;width:100%;height:${FT}px}
.app{position:relative;width:${SW}px;height:${APP}px;overflow:hidden;background:#0d0b0d}.app>img{display:block;width:100%;height:100%}
.st{position:absolute;left:0;right:0;top:0;height:${ST}px;display:flex;justify-content:space-between;align-items:center;padding:${Math.round(8 * K)}px ${Math.round(30 * K)}px 0 ${Math.round(40 * K)}px;font-size:${Math.round(16.5 * K)}px;font-weight:600;letter-spacing:-.2px}
.isl{position:absolute;left:50%;top:${Math.round(11 * K)}px;width:${Math.round(124 * K)}px;height:${Math.round(36 * K)}px;margin-left:-${Math.round(62 * K)}px;border-radius:999px;background:#000}
.hi{position:absolute;left:50%;bottom:${Math.round(8 * K)}px;width:${Math.round(138 * K)}px;height:${Math.round(5 * K)}px;margin-left:-${Math.round(69 * K)}px;border-radius:9px;background:rgba(255,255,255,.92)}
.gl{position:absolute;inset:0;pointer-events:none;background:linear-gradient(112deg,transparent 38%,rgba(255,255,255,.17) 50%,transparent 62%);background-size:320% 100%}
.mk{position:absolute;left:${MASK[0] * 100}%;top:${MASK[1] * 100}%;width:${MASK[2] * 100}%;height:${MASK[3] * 100}%;background:#0e0c0e;box-shadow:0 0 10px 6px #0e0c0e;opacity:0}
.camv{position:absolute;inset:0;overflow:hidden;background:#17110f}
.ctab{position:absolute;inset:-40px;background:radial-gradient(ellipse 80% 50% at 50% 30%,#6b4a37,#2a1c16 60%,#0f0a08)}
.bot{position:absolute;filter:drop-shadow(0 30px 60px rgba(0,0,0,.7))}
.cdim{position:absolute;inset:0;background:radial-gradient(ellipse 70% 42% at 50% 34%,transparent 55%,rgba(0,0,0,.55))}
.cfr{position:absolute;left:9%;right:9%;top:12%;height:46%}
.cfr i{position:absolute;width:54px;height:54px;border:5px solid var(--fc,#e0354f);border-radius:6px}
.cfr i:nth-child(1){left:0;top:0;border-right:0;border-bottom:0}.cfr i:nth-child(2){right:0;top:0;border-left:0;border-bottom:0}
.cfr i:nth-child(3){left:0;bottom:0;border-right:0;border-top:0}.cfr i:nth-child(4){right:0;bottom:0;border-left:0;border-top:0}
.scanl{position:absolute;left:2%;right:2%;height:5px;border-radius:3px;background:linear-gradient(90deg,transparent,#ff8fa3 20%,#fff 50%,#ff8fa3 80%,transparent);box-shadow:0 0 26px 6px rgba(255,120,150,.75);opacity:0}
.chint,.can{position:absolute;left:0;right:0;top:3.5%;text-align:center;font-size:24px;font-weight:600}
.chint span,.can span{display:inline-block;padding:10px 22px;border-radius:999px;background:rgba(0,0,0,.55)}
.shut{position:absolute;left:50%;bottom:44px;width:96px;height:96px;margin-left:-48px;border-radius:50%;border:5px solid #fff}.shut i{position:absolute;inset:7px;border-radius:50%;background:#e0354f}
#scrim{position:absolute;left:0;right:0;top:0}
#scrimb{position:absolute;left:0;right:0;bottom:0;height:760px;background:linear-gradient(transparent,rgba(6,5,6,.82) 60%,#060506);opacity:0}
#brand{position:absolute;left:0;right:0;top:${SAFE.top + 18}px;text-align:center}#brand img{height:40px;filter:brightness(0) invert(1)}
.cap{position:absolute;left:${SAFE.left}px;width:${TW}px;top:${SAFE.top + 78}px;text-align:center}
.pill{display:inline-block;font-size:24px;font-weight:800;letter-spacing:.2em;text-transform:uppercase;padding:7px 20px 7px 24px;border-radius:999px;background:#ff8fa3;color:#3a0a16;margin-bottom:10px}
.cap h2{font-size:82px;line-height:1.12;font-weight:800;letter-spacing:-3px;margin:0}
.cap .sub{font-size:37px;line-height:1.22;font-weight:600;color:rgba(255,255,255,.9);margin-top:16px}
.line{position:absolute;left:${SAFE.left}px;width:${TW}px;top:${SAFE.top + 74}px;text-align:center;font-size:42px;line-height:1.2;font-weight:700}
.card{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:${SAFE.top + 60}px ${SAFE.left}px ${SAFE.bottom}px}
.card.dk{background:radial-gradient(ellipse 80% 45% at 50% 42%,#7a1730,#12080b 70%,#060506)}
.card.ti{background:radial-gradient(ellipse 90% 60% at 50% 42%,#b3243f,#7a1730 60%,#3d0b17)}
.ln{display:block;white-space:nowrap}.card div{font-size:150px;line-height:1.12;font-weight:800;letter-spacing:-6px}.card.ti div{font-size:176px}.card.ti b{color:#ffa3b5}
.card b{color:#ff8fa3;font-weight:800}
.w{display:inline-block}h2 b,h1 b{color:#ff8fa3;font-weight:800}
.end{position:absolute;left:${SAFE.left}px;width:${TW}px;top:${SAFE.top + 14}px;text-align:center}
.end .lg{height:74px;filter:brightness(0) invert(1)}.end h1{font-size:104px;line-height:1.1;font-weight:800;letter-spacing:-4px;margin:26px 0 0}
.cta{display:inline-block;margin-top:30px;font-size:42px;font-weight:800;padding:22px 52px;border-radius:999px;background:#fff;color:#7a1730;box-shadow:0 0 70px rgba(255,120,150,.5)}
.free{font-size:31px;font-weight:600;color:rgba(255,255,255,.88);margin-top:18px}
.bu{position:absolute;left:0;top:0;width:16px;height:16px;border-radius:50%;background:#6ff0b0;box-shadow:0 0 18px #6ff0b0;opacity:0}
#streak{position:absolute;left:-400px;top:-100px;width:520px;height:${H + 200}px;opacity:0;background:linear-gradient(90deg,transparent,rgba(255,150,175,.5) 45%,rgba(255,255,255,.9) 50%,rgba(255,150,175,.5) 55%,transparent);mix-blend-mode:screen}
#flash{position:absolute;inset:0;background:#fff;opacity:0}`;

const page = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
<div id="bg"></div><div id="bg2"></div>${Array.from({ length: 22 }, () => '<i class="bk"></i>').join('')}<div id="vig"></div>
<div class="rig"><div class="tilt"><div class="ip"><i class="bt b1"></i><i class="bt b2"></i><i class="bt b3"></i><i class="bt b4"></i>
  <div class="scr"><canvas class="sb" width="64" height="1"></canvas><div class="app"><img class="dv">${CAMERA}<i class="mk"></i></div><canvas class="fb" width="64" height="1"></canvas>
    <div class="st"><span>9:41</span>${ICONS}</div><i class="isl"></i><i class="hi"></i><i class="gl"></i></div></div></div></div>
${Array.from({ length: 18 }, () => '<i class="bu"></i>').join('')}
<div id="scrim"></div><div id="scrimb"></div>
${beats.map((s, i) => s.card ? `<div class="layer" id="c${i}"><div class="card ${s.tint ? 'ti' : 'dk'}"><div>${s.card.split(' | ').map((l) => `<span class="ln">${l}</span>`).join('')}</div></div></div>`
  : s.h ? `<div class="layer" id="c${i}"><div class="cap">${s.pill ? `<div class="pill">${s.pill}</div><br>` : ''}<h2>${words(s.h)}</h2><div class="sub">${s.sub}</div></div></div>`
  : s.line ? `<div class="layer" id="c${i}"><div class="line">${s.line}</div></div>` : '').join('')}
<div id="brand"><img src="${LOGO}"></div>
<div class="layer" id="end"><div class="end"><img class="lg" src="${LOGO}"><h1>${words('The wine app built for <b>you.</b>')}</h1><div class="cta">Download free</div><div class="free">On the App Store and Google Play</div></div></div>
<div id="streak"></div><div id="flash"></div>
<script>
const S=${JSON.stringify(beats)}, R=${JSON.stringify(REST)}, FPS=${FPS}, FLIP=${FLIP}, CX=${CX}, APP=${APP};
const $=id=>document.getElementById(id), q=s=>document.querySelector(s), cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const eo=x=>1-Math.pow(1-cl(x),3), eio=x=>{x=cl(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;};
const back=x=>{x=cl(x);const c=1.9;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2);};
// Words land one after another, each a little large and settling, with a colour fringe that dies away.
const pop=(root,lt,gap=0.07,dur=0.32)=>{ root.querySelectorAll('.w').forEach((w,i)=>{const p=cl((lt-i*gap)/dur);
  w.style.opacity=eo(p*1.6);w.style.transform='translateY('+((1-back(p))*46).toFixed(2)+'px) scale('+(1.26-0.26*eo(p)).toFixed(4)+')';});
  const o=cl(1-lt/0.45)*8; root.style.textShadow=o>0.2&&lt>0?o.toFixed(1)+'px 0 rgba(255,60,100,.7),'+(-o).toFixed(1)+'px 0 rgba(80,200,255,.6)':''; };
const cam=(K,lt)=>{let a=K[0],b=K[K.length-1];for(let i=0;i<K.length-1;i++)if(lt>=K[i][0]&&lt<=K[i+1][0]){a=K[i];b=K[i+1];break;}
  if(lt<=K[0][0])b=a; if(lt>=K[K.length-1][0])a=b; const u=a===b?0:eio((lt-a[0])/(b[0]-a[0]));return a.map((v,i)=>v+(b[i]-v)*u);};
const BK=[...document.querySelectorAll('.bk')], BU=[...document.querySelectorAll('.bu')], CUTS=S.slice(1).map(s=>s.t0), LAST=S.length-1;
const rig=q('.rig'), tilt=q('.tilt'), ip=q('.ip'), im=q('.dv'), camv=q('.camv'), mk=q('.mk'), sb=q('.sb'), fb=q('.fb');
let waits=[];
// A card's words never run wider or taller than the clear area: its type steps down until it fits. Lines are set at 1.12, since at .95 descenders and the underline ran into the line below.
window.fit=()=>document.querySelectorAll('.card div').forEach(c=>{ let fs=parseFloat(getComputedStyle(c).fontSize); while((c.offsetWidth>${Math.round(TW * 0.93)}||c.offsetHeight>${H - SAFE.top - 60 - SAFE.bottom - 20})&&fs>70){ fs-=4; c.style.fontSize=fs+'px'; } });
// The status bar and the strip under the app take the colour of the app's own top and bottom rows.
const edge=(cv,y)=>{ try{ cv.getContext('2d').drawImage(im,0,y,im.naturalWidth,2,0,0,64,1); }catch(e){} };
const fill=(cv,c)=>{ const x=cv.getContext('2d'); x.fillStyle=c; x.fillRect(0,0,64,1); };
window.render=t=>{ waits=[];
  const g=t*0.45; $('bg').style.transform='translate('+(Math.sin(g)*130).toFixed(1)+'px,'+(Math.cos(g*0.8)*170-30).toFixed(1)+'px) scale('+(1+0.09*Math.sin(t*1.3)).toFixed(4)+')';
  $('bg2').style.transform='translate('+(Math.cos(g*1.4)*270).toFixed(1)+'px,'+(Math.sin(g*1.1)*400).toFixed(1)+'px)';
  BK.forEach((b,i)=>{ const sz=14+(i*37%46), sp=26+(i*53%60), x=(i*197+Math.sin(t*0.5+i)*40)%1080, y=((2100-((t+9)*sp+i*331))%2200+2200)%2200-140;
    b.style.width=b.style.height=sz+'px'; b.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px)'; b.style.opacity=0.07+(i%5)*0.035; });
  let flash=0, st=0, sx=0; CUTS.forEach((c,k)=>{ const d=t-c, big=!!(S[k+1].end||S[k].cam); if(d>=0&&d<0.16) flash=Math.max(flash,(big?0.5:0.16)*(1-d/0.16)); if(big&&d>=-0.14&&d<0.3){ const u=(d+0.14)/0.44; st=Math.sin(u*Math.PI); sx=-500+u*2000; } });
  $('flash').style.opacity=flash.toFixed(3); const sk=$('streak'); sk.style.opacity=(st*0.6).toFixed(3); sk.style.transform='translateX('+sx.toFixed(1)+'px) skewX(-16deg)';

  let i=0; S.forEach((s,j)=>{ if(t>=s.t0) i=j; }); const s=S[i], lt=t-s.t0, d=s.t1-s.t0;
  rig.style.display=s.card?'none':'block'; if(s.card){ ip.style.setProperty('--gl','200,40,80'); }
  // What the phone shows: the camera, or the recording's frame for this moment.
  camv.style.display=s.cam?'block':'none'; im.style.display=s.cam?'none':'block';
  if(s.card){ /* words alone */ } else if(s.cam){ const lt=(t-s.t0)/s.f; fill(sb,'#000'); fill(fb,'#000'); mk.style.opacity=0;
    const bot=camv.querySelector('.bot'), fo=Math.sin(cl((lt-0.5)/0.7)*Math.PI)*0.5, read=cl((lt-1.7)/0.25), sl=camv.querySelector('.scanl');
    bot.style.transform='translate('+(Math.sin(lt*1.7)*7*(1-read)+Math.sin(lt*0.9)*3).toFixed(2)+'px,'+(Math.cos(lt*1.3)*6*(1-read)).toFixed(2)+'px) scale('+(1.07-0.07*eo(lt/1.6)).toFixed(4)+')';
    bot.style.filter='drop-shadow(0 30px 60px rgba(0,0,0,.7)) blur('+(fo*5).toFixed(1)+'px)';
    const fr=camv.querySelector('.cfr'); fr.style.setProperty('--fc',read>0.5?'#5fe0a0':'#e0354f'); fr.style.transform='scale('+(1.08-0.08*eo(lt/0.9)+0.03*Math.sin(read*Math.PI)).toFixed(4)+')';
    const u=cl((lt-1.85)/1.25); sl.style.opacity=u>0&&u<1?1:0; sl.style.top=((u<0.5?u*2:2-u*2)*96+1).toFixed(1)+'%';
    camv.querySelector('.chint').innerHTML='<span>Point at the label</span>'; camv.querySelector('.chint').style.opacity=1-read;
    camv.querySelector('.can').innerHTML='<span>Analysing label…</span>'; camv.querySelector('.can').style.opacity=read;
    const sh=camv.querySelector('.shut i'); sh.style.transform='scale('+(1-0.3*Math.sin(cl((lt-1.6)/0.3)*Math.PI)).toFixed(3)+')'; }
  else { let sg=s.segs[0]; for(const x of s.segs) if(lt>=x.a) sg=x;
    const f=cl(sg.start+Math.round((sg.from+Math.max(0,lt-sg.a)*sg.rate)*FPS),1,sg.n), src=sg.dir+String(f).padStart(5,'0')+'.jpg';
    if(im.getAttribute('src')!==src){ im.src=src; waits.push(im.decode().then(()=>{ edge(sb,1); edge(fb,im.naturalHeight-3); }).catch(()=>{})); }
    const gi=s.segs.indexOf(sg), ed=Math.min(gi>0?lt-sg.a:9, gi<s.segs.length-1?sg.b-lt:9); im.style.opacity=cl(ed/0.1,0.08,1);
    mk.style.opacity=sg.kind==='story'?1:0; }
  // The camera on the phone; at each change the phone turns edge-on and comes back showing the next thing.
  const [,z,fx,fy,cx,cy,ry0]=cam(s.cams||[[0,1,.5,.5,CX,900,0]],lt);
  let ry=ry0+3.2*Math.sin(t*0.9), rx=2*Math.sin(t*0.7+1), zz=1, blur=0;
  // A cut lands with a small settle; only the end card's phone turns in.
  if(s.end&&lt<FLIP*1.6){ const u=1-lt/(FLIP*1.6); ry-=u*u*88; zz=1-0.1*u; blur=u*5; } else if(!s.end&&!s.cam){ zz=1+0.05*(1-eo(lt/0.3)); }
  const Z=z*zz, tx=cx-R.L-fx*R.w*Z, ty=cy-R.T-fy*R.h*Z;
  rig.style.transform='translate('+tx.toFixed(2)+'px,'+ty.toFixed(2)+'px) scale('+Z.toFixed(5)+')';
  tilt.style.transform='perspective(2600px) rotateY('+ry.toFixed(3)+'deg) rotateX('+rx.toFixed(3)+'deg)';
  rig.style.filter=blur>0.3?'blur('+blur.toFixed(1)+'px)':'';
  q('.gl').style.backgroundPosition=(140-cl((lt-0.2)/1.1)*180+ry*1.5).toFixed(1)+'% 0';
  const gr=s.green?cl(Math.min(lt-s.green[0],s.green[1]-lt)/0.45):0;
  ip.style.setProperty('--gl',gr>0?[200-140*gr,40+180*gr,80+60*gr].map(Math.round).join(','):'200,40,80');
  $('bg').style.setProperty('--g',(gr>0?[122-90*gr,23+110*gr,48+40*gr].map(Math.round):[122,23,48]).join(','));
  // The match lands: a ring of sparks from the dial.
  BU.forEach((b,j)=>{ const u=s.burst?cl((lt-s.burst)/0.7):0, a=j/BU.length*Math.PI*2, r=120+eo(u)*(260+(j%3)*70);
    b.style.opacity=u>0&&u<1?(1-u)*0.95:0; b.style.transform='translate('+(CX+Math.cos(a)*r-8).toFixed(1)+'px,'+(${ZY}-(${A(0.45)}-${A(0.34)})*R.h*z+Math.sin(a)*r-8).toFixed(1)+'px) scale('+(1.2-u*0.8).toFixed(3)+')'; });
  $('scrimb').style.opacity=s.card?0:cl((z-1.05)/0.25).toFixed(3);
  // The dark band behind the words over a screen: as deep as that scene's words.
  { const solid=s.card||s.end?0:(s.solid||395), sc=$('scrim'); sc.style.height=(solid+110)+'px'; sc.style.opacity=solid?1:0;
    sc.style.background='linear-gradient(#060506 0,#060506 '+(solid/(solid+110)*100).toFixed(1)+'%,transparent)'; }

  // The words: the opening's are there from the first frame; a card's land a word at a time and grow; a screen's line fades in.
  S.forEach((b,j)=>{ const cp=$('c'+j); if(!cp) return; const on=j===i; cp.style.opacity=on?1:0; if(!on) return;
    if(b.card){ const c=cp.querySelector('.card div'); c.querySelectorAll('.ln').forEach((l,k)=>{ l.style.opacity=b.tint||j===0||lt>=k*0.2?1:0; }); c.style.transform='scale('+(0.97+0.08*lt/d).toFixed(4)+')'; return; }
    if(b.line){ const l=cp.querySelector('.line'), p=eo((lt-0.1)/0.3); l.style.opacity=p; l.style.transform='translateY('+((1-p)*16).toFixed(1)+'px)'; return; }
    const h=cp.querySelector('h2'); pop(h,9); h.style.transform='scale('+(1.04-0.04*eo(lt/0.8)).toFixed(4)+')';
    cp.querySelector('.pill').style.transform='scale('+(1+0.06*Math.sin(lt*5)).toFixed(4)+')'; cp.style.opacity=(1-cl((lt-(d-0.12))/0.1)).toFixed(3); });
  $('brand').style.opacity=s.end?0:1; q('#brand img').style.height=(s.card?46:66)+'px'; // the name larger over a screen
  // The end card: the name, the line, what to do.
  { const el=$('end'), on=!!s.end; el.style.opacity=on?1:0;
    if(on){ const lg=el.querySelector('.lg'), li=back((lt-0.1)/0.45); lg.style.opacity=cl((lt-0.1)/0.2); lg.style.transform='scale('+(0.6+0.4*li).toFixed(4)+')';
      pop(el.querySelector('h1'),lt-0.3,0.08);
      const c=el.querySelector('.cta'), ci=back((lt-1.1)/0.45), pulse=lt>1.7?1+0.04*Math.sin((lt-1.7)*6):1;
      c.style.opacity=cl((lt-1.1)/0.2); c.style.transform='scale('+((0.5+0.5*ci)*pulse).toFixed(4)+')';
      el.querySelector('.free').style.opacity=eo((lt-1.4)/0.3); } }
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
  await p.evaluate(() => { window.fit(); return window.render(0); });
  if (ats.length) {
    const dir = process.env.SAFE_CHECK || path.join(ROOT, 'video');
    if (!process.env.NO_ZONES) await p.evaluate(([s]) => { const d = document.createElement('div'); d.style.cssText = `position:absolute;inset:0;pointer-events:none;z-index:99;
      box-shadow:inset 0 ${s.top}px 0 rgba(0,160,255,.3),inset 0 -${s.bottom}px 0 rgba(0,160,255,.3),inset -${s.right}px 0 0 rgba(0,160,255,.3),inset ${s.left}px 0 0 rgba(0,160,255,.3)`;
      document.body.appendChild(d); }, [SAFE]);
    for (const t of ats) { await p.evaluate((t) => window.render(t), t); await p.screenshot({ path: path.join(dir, `tr-${t}.jpg`), type: 'jpeg', quality: 80 }); }
  } else {
    await p.screenshot({ path: COVER, type: 'jpeg', quality: 92 });
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'medium', '-crf', '17', '-movflags', '+faststart', OUT], { stdio: ['pipe', 'ignore', 'inherit'] });
    const done = new Promise((res, rej) => { ff.on('exit', (c) => (c === 0 ? res() : rej(new Error('ffmpeg failed')))); });
    for (let f = 0; f < Math.round(TOTAL * FPS); f++) {
      await p.evaluate((t) => window.render(t), f / FPS);
      const buf = await p.screenshot({ type: 'jpeg', quality: 93 });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    }
    ff.stdin.end(); await done;
    console.log(`Saved ${path.relative(ROOT, OUT)} (${TOTAL.toFixed(1)}s) and its cover`);
  }
} finally { await browser.close(); fs.rmSync(html, { force: true }); }
