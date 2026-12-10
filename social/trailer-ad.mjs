// The 30-second ad trailer for Instagram and Facebook (1080 x 1920, 9:16, silent: the sound is added in Ads Manager
// or the app it's posted from). A hook, four features (the scan story's match, WineDNA, Vinny, Learn), one beat
// against Vivino and the end card. The app's side is the website's own demos, recorded by social/vs-demos.mjs
// (video/vs/demo-<kind>/, 30 frames a second), played in a drawn phone the camera moves in on.
// What it says of Vivino is only what can be checked (docs/site-setup.md, "Comparing by name"): it shows a star
// average from its community and sells wine. Its side is drawn, never its app or logo, and the end card carries the
// trademark line. Captions sit inside the platforms' clear area (220 top, 420 foot, 150 right, 60 left); the phone
// may run past it while the camera is close, with what it's looking at kept inside.
// Run: npm run site:build && node social/vs-demos.mjs && node social/trailer-ad.mjs [--at 12.5 …]
// Writes video/trailer-ad.mp4 and its cover. --at saves single frames to SAFE_CHECK instead (needs a full ffmpeg).
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'video/trailer-ad.mp4'), COVER = path.join(ROOT, 'video/trailer-ad-cover.jpg');
const VS = path.join(ROOT, 'video/vs');
const FPS = 30, W = 1080, H = 1920, SAFE = { top: 220, bottom: 420, left: 60, right: 150 };
const fontCss = fs.readFileSync(path.join(ROOT, 'dist/fonts/fonts.css'), 'utf8').replace(/url\((['"]?)([^)'"]+)\1\)/g, (m, q, u) => `url("file://${path.join(ROOT, 'dist/fonts', u)}")`);
const LOGO = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'logo.png')).toString('base64');
const shot = (n) => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(ROOT, 'site/shots', n + '.jpg')).toString('base64');

// The phone at rest: its screen 462 x 1000 (the recordings are 780 x 1688), centred in the clear area's width.
const PW = 462, PH = 1000, BZ = 9, CX = (SAFE.left + W - SAFE.right) / 2, PT = 500;
const REST = { L: Math.round(CX - PW / 2 - BZ), T: PT, w: PW + 2 * BZ, h: PH + 2 * BZ };

// `mask` paints out the story's "Paused: tap to go on" pill, which the recording holds the story with.
// A shot: when it runs, its words, what plays in the phone ([kind, from s, to s, speed], one after another) and the
// camera ([second into the shot, zoom, the point of the screen it looks at as x and y from 0 to 1, where on the
// frame that point sits]). `tag` is the line that lands under the phone once the camera has moved in.
const C = (t, s = 1, fx = 0.5, fy = 0.5, cx = CX, cy = PT + PH / 2 + BZ) => [t, s, fx, fy, cx, cy];
const Z = 1.6, ZY = 935;
const SHOTS = [
  { t0: 2.9, t1: 9.5, mask: true, k: 'Scan any bottle', h: 'Get <b>your</b> match.', tag: 'From your ratings. Nobody else’s.', enter: 'punch',
    segs: [['reveal', 2, 6.2, 3.5], ['reveal', 6.5, 10.3, 1.6], ['reveal', 20, 23, 2.5], ['reveal', 28.4, 31.6, 2.1]],
    cam: [C(0), C(1.15), C(1.95, Z, 0.5, 0.5, CX, ZY), C(3.7, Z, 0.5, 0.5, CX, ZY), C(4.1, 1.5, 0.5, 0.46, CX, ZY), C(5.0, 1.5, 0.5, 0.46, CX, ZY), C(5.5, 1.7, 0.5, 0.42, CX, ZY), C(6.6, 1.78, 0.5, 0.42, CX, ZY)] },
  { t0: 9.5, t1: 14.0, k: 'WineDNA', h: 'It learns <b>your</b> taste.', tag: 'And tells you what to buy next.', enter: 'whip',
    segs: [['vsrules', 0, 6.6, 1.55]],
    cam: [C(0), C(1.4), C(2.7, Z, 0.5, 0.47, CX, ZY), C(4.5, Z + 0.08, 0.5, 0.47, CX, ZY)] },
  { t0: 14.0, t1: 18.6, k: 'Meet Vinny', h: 'Ask <b>anything</b> about wine.', tag: 'Answers that know your taste.', enter: 'whip',
    segs: [['vinny', 0.9, 13, 2.75]],
    cam: [C(0), C(0.9), C(1.9, Z, 0.5, 0.3, CX, ZY), C(4.6, Z + 0.08, 0.5, 0.31, CX, ZY)] },
  { t0: 18.6, t1: 23.0, k: 'Learn', h: 'Actually <b>learn</b> wine.', tag: 'A quiz for every grape and region you scan.', enter: 'whip',
    segs: [['vshub', 0, 8, 4.4], ['vsquiz', 1.2, 5.8, 1.9]],
    cam: [C(0), C(1.75), C(2.6, Z, 0.5, 0.36, CX, ZY), C(4.4, Z + 0.06, 0.5, 0.36, CX, ZY)] },
];
const HOOK = 2.9, VS0 = 23.0, END0 = 26.0, TOTAL = 30;

const seq = (kind) => { const dir = path.join(VS, 'demo-' + kind);
  return { dir: 'file://' + dir + '/', n: fs.readdirSync(dir).filter((f) => f.endsWith('.jpg')).length, start: Math.round(+fs.readFileSync(path.join(dir, 'start.txt'), 'utf8') * FPS) + 1 }; };
const shots = SHOTS.map((s) => { let at = 0.12; return { ...s, segs: s.segs.map(([k, a, b, r]) => { const x = { ...seq(k), from: a, rate: r, a: at, b: at + (b - a) / r }; at = x.b; return x; }) }; });
const words = (h) => h.split(' ').map((w) => `<span class="w">${w}</span>`).join(' ');
const phoneHtml = (inner, cls = '') => `<div class="ph ${cls}" style="left:${REST.L}px;top:${REST.T}px;width:${REST.w}px;height:${REST.h}px">${inner}<i class="sh"></i></div>`;
const fan = (a, b, c) => { const p = (n, x, y, h, cls) => `<div class="ph st ${cls}" style="left:${x}px;top:${y}px;width:${Math.round(h * 684 / 1474) + 16}px;height:${h + 16}px"><img src="${shot(n)}"></div>`;
  return p(a, 40, 110, 700, 'f1') + p(b, 300, 0, 810, 'f2') + p(c, 620, 110, 700, 'f3'); };

const css = `${fontCss}*{box-sizing:border-box}html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:#070607}
body{font-family:Poppins,sans-serif;color:#fff}
#bg,#bg2{position:absolute;inset:-200px;will-change:transform}
#bg{background:radial-gradient(ellipse 60% 42% at 50% 50%,#7a1730,transparent 72%)}
#bg2{background:radial-gradient(ellipse 45% 30% at 50% 50%,rgba(255,110,140,.22),transparent 70%)}
#grain{position:absolute;inset:0;background:radial-gradient(ellipse 120% 80% at 50% 50%,transparent 55%,rgba(0,0,0,.6))}
.layer{position:absolute;inset:0;opacity:0}
.ph{position:absolute;padding:${BZ}px;border-radius:56px;background:#050505;box-shadow:0 0 0 3px #55535a,0 40px 90px rgba(0,0,0,.75),0 0 140px rgba(190,40,75,.45);transform-origin:0 0;will-change:transform}
.ph img{width:100%;height:100%;display:block;border-radius:48px}
.ph .sh{position:absolute;inset:${BZ}px;border-radius:48px;pointer-events:none;background:linear-gradient(115deg,transparent 40%,rgba(255,255,255,.16) 50%,transparent 60%);background-size:300% 100%}
.ph .mk{position:absolute;left:22%;width:56%;top:83.9%;height:4.2%;background:#0f0d0f;box-shadow:0 0 10px 6px #0f0d0f}
.ph.st{transform-origin:50% 50%}
#scrim{position:absolute;left:0;right:0;top:0;height:640px;background:linear-gradient(#070607 0,rgba(7,6,7,.94) 62%,transparent);opacity:0}
#scrimb{position:absolute;left:0;right:0;bottom:0;height:640px;background:linear-gradient(transparent,rgba(7,6,7,.9) 45%,#070607);opacity:0}
.cap{position:absolute;left:${SAFE.left}px;width:${W - SAFE.left - SAFE.right}px;top:${SAFE.top + 14}px;text-align:center}
.cap .k{font-size:28px;font-weight:700;letter-spacing:.22em;text-transform:uppercase;color:#ff8fa3}
.cap h2{font-size:92px;line-height:1.02;font-weight:800;letter-spacing:-3px;margin:10px 0 0}
.w{display:inline-block;will-change:transform}h2 b,h1 b{color:#ff8fa3;font-weight:800}
.tag{position:absolute;left:${SAFE.left}px;width:${W - SAFE.left - SAFE.right}px;top:1388px;text-align:center}
.tag span{display:inline-block;font-size:36px;font-weight:700;line-height:1.2;padding:18px 30px;border-radius:999px;background:rgba(18,14,16,.86);border:2px solid rgba(255,143,163,.55);box-shadow:0 14px 40px rgba(0,0,0,.6)}
.mid{position:absolute;left:${SAFE.left}px;width:${W - SAFE.left - SAFE.right}px;text-align:center}
.card{display:inline-block;border:2px solid rgba(255,255,255,.2);border-radius:36px;padding:34px 54px;background:rgba(255,255,255,.06)}
.card .st{font-size:150px;font-weight:800;line-height:1;letter-spacing:-4px}.card .ss{font-size:72px;color:#f2c14e;letter-spacing:4px;margin-top:6px}.card .ss i{font-style:normal;color:rgba(255,255,255,.25)}
.card .n{font-size:34px;color:rgba(255,255,255,.6);margin-top:10px}
.hk{font-size:64px;font-weight:700;line-height:1.1}.hk2{font-size:176px;font-weight:800;line-height:.92;letter-spacing:-6px}
.vsr{position:absolute;left:${SAFE.left}px;width:${W - SAFE.left - SAFE.right}px;border-radius:36px;padding:38px 44px;text-align:left}
.vsr .nm{font-size:26px;font-weight:700;letter-spacing:.2em;text-transform:uppercase}
.vsr .ln{font-size:86px;font-weight:800;line-height:1;letter-spacing:-2.5px;margin-top:10px}.vsr .sm{font-size:34px;line-height:1.25;margin-top:14px}
.vsa{top:${SAFE.top + 60}px;border:2px solid rgba(255,255,255,.16);background:rgba(255,255,255,.04);color:rgba(255,255,255,.62)}
.vsa .bk{display:inline-flex;gap:18px;align-items:center;margin-top:20px;font-size:38px;font-weight:800;color:rgba(255,255,255,.75)}.vsa .bk u{text-decoration:none;font-size:24px;padding:10px 18px;border-radius:12px;background:rgba(255,255,255,.14)}
.vsb{top:${SAFE.top + 520}px;border:3px solid #ff8fa3;background:linear-gradient(140deg,rgba(150,28,56,.75),rgba(40,10,18,.9));box-shadow:0 0 120px rgba(255,90,130,.35)}
.vsb img{height:40px;filter:brightness(0) invert(1);display:block}.vsb .ln b{color:#ff8fa3}
.vsx{position:absolute;left:0;right:0;top:${SAFE.top + 1010}px;text-align:center;font-size:44px;font-weight:700}
.end{position:absolute;left:${SAFE.left}px;width:${W - SAFE.left - SAFE.right}px;top:${SAFE.top + 30}px;text-align:center}
.end .lg{height:64px;filter:brightness(0) invert(1)}.end h1{font-size:112px;line-height:.98;font-weight:800;letter-spacing:-4px;margin:26px 0 0}
.cta{display:inline-block;margin-top:34px;font-size:40px;font-weight:800;padding:22px 46px;border-radius:999px;background:#fff;color:#7a1730}
.free{font-size:32px;font-weight:600;color:rgba(255,255,255,.85);margin-top:20px}
.fanw{position:absolute;left:0;right:0;top:1005px;height:900px}
.fanw .f1{rotate:-8deg}.fanw .f2{z-index:2}.fanw .f3{rotate:8deg}
.fine{position:absolute;left:${SAFE.left}px;width:${W - SAFE.left - SAFE.right}px;top:${SAFE.top + 700}px;text-align:center;font-size:19px;line-height:1.4;color:rgba(255,255,255,.6);text-shadow:0 2px 8px #000}
#flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}`;

const page = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
<div id="bg"></div><div id="bg2"></div><div id="grain"></div>
<div class="layer" id="hook">
  <div class="mid" id="hk1" style="top:${SAFE.top + 120}px"><div class="hk" id="hka">${words('Everyone else gave it')}</div>
    <div class="card" id="hkc" style="margin-top:40px"><div class="st">4.2</div><div class="ss">★★★★<i>★</i></div><div class="n">12,481 ratings</div></div></div>
  <div class="mid" id="hk2" style="top:${SAFE.top + 330}px"><div class="hk2">${words('But will')}<br>${words('<b>you</b> like')}<br>${words('it?')}</div></div>
</div>
${shots.map((s, i) => `<div class="layer shot" id="s${i}">${phoneHtml(`<img class="dv">${s.mask ? '<i class="mk"></i>' : ''}`)}</div>`).join('')}
<div id="scrim"></div><div id="scrimb"></div>
${shots.map((s, i) => `<div class="layer" id="c${i}"><div class="cap"><div class="k">${s.k}</div><h2>${words(s.h)}</h2></div><div class="tag"><span>${s.tag}</span></div></div>`).join('')}
<div class="layer" id="vs">
  <div class="vsr vsa"><div class="nm">Vivino</div><div class="ln">Sells you wine.</div><div class="bk">£18.99 <u>Add to basket</u></div></div>
  <div class="vsr vsb"><img src="${LOGO}"><div class="ln">${words('<b>Teaches</b> you wine.')}</div><div class="sm">Sells none. So nothing changes what it tells you.</div></div>
  <div class="vsx">${words('Better bottles. Every time.')}</div>
</div>
<div class="layer" id="end">
  <div class="fanw">${fan('rules', 'match', 'hub')}</div>
  <div class="end"><img class="lg" src="${LOGO}"><h1>${words('The wine app built just for <b>you.</b>')}</h1><div class="cta">Download free</div><div class="free">iPhone and Android</div></div>
  <div class="fine">Vivino is a trademark of Vivino ApS, which has no connection with Vinterest. Its side is our own drawing, not its app.</div>
</div>
<div id="flash"></div>
<script>
const S=${JSON.stringify(shots)}, R=${JSON.stringify(REST)}, HOOK=${HOOK}, VS0=${VS0}, END0=${END0}, TOTAL=${TOTAL}, FPS=${FPS};
const $=id=>document.getElementById(id), cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const eo=x=>1-Math.pow(1-cl(x),3), eio=x=>{x=cl(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;};
const back=x=>{x=cl(x);const c=1.9;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2);};
// Words land one after another: each drops in a little large and settles.
const pop=(root,lt,gap=0.075,dur=0.32)=>root.querySelectorAll('.w').forEach((w,i)=>{const p=cl((lt-i*gap)/dur);
  w.style.opacity=eo(p*1.6);w.style.transform='translateY('+((1-back(p))*46).toFixed(2)+'px) scale('+(1.28-0.28*eo(p)).toFixed(4)+')';});
const cam=(K,lt)=>{let a=K[0],b=K[K.length-1];for(let i=0;i<K.length-1;i++)if(lt>=K[i][0]&&lt<=K[i+1][0]){a=K[i];b=K[i+1];break;}
  if(lt<=K[0][0])b=a; if(lt>=K[K.length-1][0])a=b; const u=a===b?0:eio((lt-a[0])/(b[0]-a[0]));return a.map((v,i)=>v+(b[i]-v)*u);};
let waits=[];
window.render=t=>{ waits=[];
  // The glow drifts and breathes; it moves a little with every cut.
  const g=t*0.5; $('bg').style.transform='translate('+(Math.sin(g)*120).toFixed(1)+'px,'+(Math.cos(g*0.8)*160-40).toFixed(1)+'px) scale('+(1+0.08*Math.sin(t*1.3)).toFixed(4)+')';
  $('bg2').style.transform='translate('+(Math.cos(g*1.4)*260).toFixed(1)+'px,'+(Math.sin(g*1.1)*380).toFixed(1)+'px)';
  let flash=0; const cuts=[HOOK,...S.slice(1).map(s=>s.t0),VS0,END0]; cuts.forEach(c=>{const d=t-c; if(d>=0&&d<0.22) flash=Math.max(flash,0.22*(1-d/0.22));});
  { const d=t-1.45; if(d>=0&&d<0.25) flash=Math.max(flash,0.3*(1-d/0.25)); }
  $('flash').style.opacity=flash.toFixed(3);

  // The hook: the crowd's rating, then the question.
  const hk=$('hook'); hk.style.opacity=t<HOOK+0.05?1:0;
  if(t<HOOK+0.05){ const a=cl((t-1.3)/0.3), out=cl((t-(HOOK-0.2))/0.25);
    pop($('hka'),t-0.1); const c=$('hkc'), ci=back((t-0.45)/0.4);
    c.style.opacity=cl((t-0.45)/0.2); c.style.transform='scale('+(0.6+0.4*ci).toFixed(4)+')';
    const h1=$('hk1'); h1.style.opacity=(1-a*0.86).toFixed(3); h1.style.transform='translateY('+(-a*200).toFixed(1)+'px) scale('+(1-a*0.48).toFixed(4)+')'; h1.style.filter='blur('+(a*7).toFixed(1)+'px) saturate('+(1-a*0.8)+')';
    const h2=$('hk2'); h2.style.opacity=t>1.4?1:0; pop(h2,t-1.45,0.11,0.34);
    hk.style.transform='scale('+(1+out*0.5).toFixed(4)+')'; hk.style.filter=out>0?'blur('+(out*16).toFixed(1)+'px)':''; if(out>0) hk.style.opacity=(1-out).toFixed(3); }

  // The shots: the phone comes in, the camera moves in on what matters, and the next one takes its place.
  let scrim=0, scrimb=0;
  S.forEach((s,i)=>{ const el=$('s'+i), cp=$('c'+i), lt=t-s.t0, d=s.t1-s.t0, IN=0.5, OUT=0.3, on=lt>=-0.001&&lt<d;
    el.style.opacity=on?1:0; cp.style.opacity=on?1:0; if(!on) return;
    const ph=el.querySelector('.ph'), im=el.querySelector('.dv');
    let g=s.segs[0]; for(const x of s.segs) if(lt>=x.a) g=x;
    const f=cl(g.start+Math.round((g.from+Math.max(0,lt-g.a)*g.rate)*FPS),1,g.n), src=g.dir+String(f).padStart(5,'0')+'.jpg';
    if(im.getAttribute('src')!==src){ im.src=src; waits.push(im.decode().catch(()=>{})); }
    const [,z,fx,fy,cx,cy]=cam(s.cam,lt);
    const pin=cl(lt/IN), pout=cl((lt-(d-OUT))/OUT);
    let ox=0, oy=0, rot=0, zz=1, blur=0, op=1;
    if(s.enter==='punch'){ const e=back(pin); zz=0.35+0.65*e; oy=(1-eo(pin))*500; op=cl(pin*3); blur=(1-pin)*10; }
    else { const e=eo(pin); ox=(1-e)*1250; rot=(1-e)*9; blur=(1-pin)*(1-pin)*26; }
    if(pout>0){ const e=pout*pout; ox-=e*1300; rot-=e*9; blur=Math.max(blur,e*26); }
    const Z=z*zz, tx=cx-R.L-fx*R.w*Z+ox, ty=cy-R.T-fy*R.h*Z+oy;
    ph.style.transform='translate('+tx.toFixed(2)+'px,'+ty.toFixed(2)+'px) rotate('+rot.toFixed(3)+'deg) scale('+Z.toFixed(5)+')';
    ph.style.filter=blur>0.3?'blur('+blur.toFixed(1)+'px)':''; ph.style.opacity=op;
    ph.querySelector('.sh').style.backgroundPosition=(130-cl((lt-0.25)/0.9)*160).toFixed(1)+'% 0';
    // A dip to dark where one screen hands over to the next inside a shot.
    const gi=s.segs.indexOf(g), edge=Math.min(gi>0?lt-g.a:9, gi<s.segs.length-1?g.b-lt:9); im.style.opacity=cl(edge/0.12,0.1,1);
    const k=cp.querySelector('.k'), kp=eo((lt-0.05)/0.3), co=1-cl((lt-(d-0.22))/0.2);
    k.style.opacity=kp*co; k.style.transform='translateY('+((1-kp)*20).toFixed(1)+'px)'; k.style.letterSpacing=(0.5-0.28*kp).toFixed(3)+'em';
    const h=cp.querySelector('h2'); pop(h,lt-0.16); h.style.opacity=co;
    const tg=cp.querySelector('.tag'), tp=back((lt-s.cam[2][0]+0.1)/0.4), to=cl((lt-s.cam[2][0]+0.1)/0.2)*co;
    tg.style.opacity=to; tg.style.transform='translateY('+((1-tp)*60).toFixed(1)+'px) scale('+(0.9+0.1*tp).toFixed(4)+')';
    scrim=Math.max(scrim,cl((z-1)/0.3)*co); scrimb=Math.max(scrimb,cl((z-1)/0.3)*co); });
  $('scrim').style.opacity=scrim.toFixed(3); $('scrimb').style.opacity=(scrimb*0.9).toFixed(3);

  // One beat against Vivino: what each is for.
  { const el=$('vs'), lt=t-VS0, d=END0-VS0, on=lt>=0&&lt<d; el.style.opacity=on?1:0;
    if(on){ const a=el.querySelector('.vsa'), b=el.querySelector('.vsb'), x=el.querySelector('.vsx'), out=cl((lt-(d-0.25))/0.25);
      const ai=eo(lt/0.35), dim=cl((lt-0.95)/0.3);
      a.style.opacity=(ai*(1-dim*0.45)).toFixed(3); a.style.transform='translateX('+((1-ai)*-500).toFixed(1)+'px) scale('+(1-dim*0.06).toFixed(4)+')'; a.style.filter='saturate('+(1-dim)+')';
      const bi=back((lt-0.95)/0.45); b.style.opacity=cl((lt-0.95)/0.15); b.style.transform='translateX('+((1-eo((lt-0.95)/0.4))*600).toFixed(1)+'px) scale('+(0.85+0.15*bi).toFixed(4)+')';
      pop(b,lt-1.1,0.09); b.querySelector('.sm').style.opacity=eo((lt-1.6)/0.3);
      pop(x,lt-1.9,0.08);
      el.style.transform='scale('+(1+out*0.35).toFixed(4)+')'; el.style.filter=out>0?'blur('+(out*14).toFixed(1)+'px)':''; if(out>0) el.style.opacity=(1-out).toFixed(3); } }

  // The end card.
  { const el=$('end'), lt=t-END0, on=lt>=0; el.style.opacity=on?1:0;
    if(on){ const lg=el.querySelector('.lg'), li=back(lt/0.45); lg.style.opacity=cl(lt/0.2); lg.style.transform='scale('+(0.6+0.4*li).toFixed(4)+')';
      pop(el.querySelector('h1'),lt-0.2,0.07);
      const c=el.querySelector('.cta'), ci=back((lt-1.0)/0.45), pulse=lt>1.6?1+0.035*Math.sin((lt-1.6)*6):1;
      c.style.opacity=cl((lt-1.0)/0.2); c.style.transform='scale('+((0.5+0.5*ci)*pulse).toFixed(4)+')';
      el.querySelector('.free').style.opacity=eo((lt-1.3)/0.3); el.querySelector('.fine').style.opacity=eo((lt-1.5)/0.4)*0.9;
      el.querySelectorAll('.fanw .ph').forEach((p,j)=>{ const e=back((lt-0.35-[0.12,0,0.2][j])/0.6); p.style.opacity=cl((lt-0.35)/0.25);
        p.style.transform='translateY('+((1-e)*700).toFixed(1)+'px)'; }); } }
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
    await p.evaluate(([s]) => { const d = document.createElement('div'); d.style.cssText = `position:absolute;inset:0;pointer-events:none;z-index:99;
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
    await p.evaluate((t) => window.render(t), 2.6);
    await p.screenshot({ path: COVER, type: 'jpeg', quality: 92 });
    console.log(`Saved ${path.relative(ROOT, OUT)} (${TOTAL}s) and its cover`);
  }
} finally { await browser.close(); fs.rmSync(html, { force: true }); }
