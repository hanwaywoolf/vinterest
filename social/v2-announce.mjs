// The Vinterest 2.0 announcement, for TikTok and Instagram Reels (1080 x 1920, 9:16, about 27 seconds):
// "Introducing… Vinterest 2.0", then a part a feature (the look as Home before and now, PodGlass, the cellar,
// country courses, better matching), then where to get it. Silent: add a sound in the app you post from.
//
// It is a film drawn by this file, not a recording: every frame is worked out from its time alone (render(t) in the
// page) and photographed, so the motion is exact and nothing can drop a frame. The app's screens in the phone are
// the pictures the app's own 2.0 tour uses (whatsnew/*.jpg, from scripts/tour-shots.mjs).
// Everything that matters sits clear of what the platforms draw over a post: 220 from the top, 420 from the foot,
// 150 from the right (SAFE). Run after `npm run build`: `node social/v2-announce.mjs`. Writes
// video/vinterest-2.0-announcement.mp4 (H.264, needs a full ffmpeg) and its cover. V2_STILLS=1 writes a sheet of
// stills instead, for looking it over; V2_SAFE=1 outlines the clear area.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PORT = 4187, FPS = 30, W = 1080, H = 1920;
const SAFE = { top: 220, bottom: 420, left: 60, right: 150 };
const OUT = path.join(ROOT, 'video/vinterest-2.0-announcement.mp4');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b64 = (f, type) => `data:${type};base64,` + fs.readFileSync(path.join(ROOT, f)).toString('base64');
const shot = (n) => b64(`whatsnew/${n}.jpg`, 'image/jpeg');

// The film, a part a row: when it starts (seconds), its label, headline (| breaks the line), its line, the screens
// in the phone and the notes that settle on the phone's edges.
const PARTS = [
  { at: 3.0, kick: 'Redesigned', h: 'A whole|new look.', sub: 'In colours taken from the wines you choose.', shots: ['home-before', 'home-after'], wipe: true },
  { at: 7.6, kick: 'New', h: 'PodGlass.', sub: 'A short episode about your own wines, every week.', shots: ['pod-1'], wave: true, notes: [['Listen', 'l', 0.3], ['New every Monday', 'r', 0.52]] },
  { at: 11.4, kick: 'New', h: 'Your cellar.', sub: 'Know which bottle to open tonight.', shots: ['cellar-1', 'cellar-2'], notes: [['Open tonight', 'r', 0.26], ['Goes with roast lamb', 'l', 0.5]] },
  { at: 15.4, kick: 'New', h: 'Country|courses.', sub: 'Twelve wine countries, a chapter a region.', shots: ['course-1', 'course-2'], notes: [['12 countries', 'l', 0.28], ['First chapter free', 'r', 0.5]] },
  { at: 19.4, kick: 'Improved', h: 'Better|matching.', sub: 'The same match from a label, a shelf or a list.', shots: ['match-1'], ring: 96, notes: [['Label', 'l', 0.5], ['Shelf', 'l', 0.58], ['List', 'l', 0.66]] },
];
const END = 23.2, SECONDS = 27.6;

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="http://localhost:${PORT}/fonts/fonts.css"><style>
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:#0B0708;font-family:Poppins,sans-serif;color:#fff}
#bg,#bg i,#grain,#veil{position:absolute;inset:0}
#bg i{will-change:transform}
#veil{background:linear-gradient(to bottom,rgba(11,7,8,.0) 0%,rgba(11,7,8,.0) 58%,rgba(11,7,8,.72) 100%)}
.cap{font-weight:500;letter-spacing:.2em;text-transform:uppercase}
#intro,#end{position:absolute;left:${SAFE.left + 12}px;right:${SAFE.right}px;top:${SAFE.top}px;bottom:${SAFE.bottom}px;display:flex;flex-direction:column;justify-content:center}
#intro .k{font-size:44px;font-weight:300}
#intro .n{font-size:150px;line-height:.95;font-weight:200;letter-spacing:-.045em;margin-top:14px}
#intro .v{font-size:330px;line-height:.86;font-weight:200;letter-spacing:-.06em;margin-left:-14px}
#intro .r,#end .r{height:3px;background:#fff;transform-origin:0 50%;margin-top:40px;width:210px}
#big{position:absolute;right:${SAFE.right - 40}px;top:${SAFE.top + 330}px;font-size:560px;line-height:1;font-weight:200;letter-spacing:-.06em;color:transparent;-webkit-text-stroke:2px rgba(255,255,255,.16)}
#head{position:absolute;left:${SAFE.left + 12}px;right:${SAFE.right}px;top:${SAFE.top + 22}px}
#head .row{display:flex;align-items:center;justify-content:space-between;font-size:25px}
#head .ticks{display:flex;gap:8px;margin-top:20px}
#head .ticks i{flex:1;height:3px;background:rgba(255,255,255,.22);position:relative;overflow:hidden}
#head .ticks i b{position:absolute;inset:0;background:#fff;transform-origin:0 50%}
.title{position:absolute;left:${SAFE.left + 12}px;right:${SAFE.right - 20}px;top:${SAFE.top + 104}px}
.title h1{margin:0;font-size:106px;line-height:.98;font-weight:200;letter-spacing:-.04em}
.title h1 span{display:inline-block;white-space:pre}
.title p{margin:22px 0 0;font-size:35px;line-height:1.3;font-weight:300;color:rgba(255,255,255,.9);max-width:800px}
#stage{position:absolute;left:0;top:0;width:${W}px;height:${H}px;perspective:2200px}
#wave{position:absolute;left:0;right:0;top:1100px;height:420px;display:flex;align-items:center;justify-content:center;gap:15px}
#wave i{width:8px;background:#fff;border-radius:4px}
#phone{position:absolute;left:225px;top:716px;width:540px;height:1170px;box-sizing:border-box;padding:15px;border-radius:92px;background:#141216;transform-style:preserve-3d;
  box-shadow:inset 0 0 0 2px #3a383d,0 0 0 2px rgba(255,255,255,.34),0 60px 140px rgba(0,0,0,.62),0 0 160px rgba(106,35,130,.4)}
#scr{position:relative;width:100%;height:100%;border-radius:78px;overflow:hidden;background:#000}
#scr .s{position:absolute;inset:0;background-size:102% auto;background-position:left top;background-repeat:no-repeat}
#wipe{position:absolute;top:0;bottom:0;width:5px;margin-left:-2px;background:#fff;box-shadow:0 0 34px 8px rgba(255,255,255,.75)}
#gloss{position:absolute;top:-10%;bottom:-10%;width:46%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.16),transparent)}
#isl{position:absolute;left:50%;top:16px;width:150px;height:42px;margin-left:-75px;border-radius:22px;background:#000}
#sb{position:absolute;left:0;right:0;top:0;height:64px;font-size:20px;font-weight:600}
#sb span{position:absolute;top:24px}
#hi{position:absolute;left:50%;bottom:11px;width:170px;height:6px;margin-left:-85px;border-radius:3px;background:rgba(255,255,255,.9)}
.note{position:absolute;white-space:nowrap;font-size:23px;padding:16px 22px;background:rgba(18,14,18,.86);box-shadow:0 0 0 1.5px rgba(255,255,255,.7),0 18px 44px rgba(0,0,0,.5)}
#tag{position:absolute;display:flex;box-shadow:0 0 0 1.5px rgba(255,255,255,.7);background:rgba(18,14,18,.86);font-size:22px}
#tag span{padding:14px 20px}
#ring{position:absolute;width:250px;height:250px;border-radius:50%;background:rgba(14,10,14,.9);box-shadow:0 0 0 1.5px rgba(255,255,255,.3),0 30px 70px rgba(0,0,0,.6)}
#ring svg{position:absolute;inset:0}
#ring div{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:92px;font-weight:200;letter-spacing:-.04em}
#ring div small{font-size:38px;margin-left:4px}
#end img{height:62px;width:auto;align-self:flex-start;filter:brightness(0) invert(1)}
#end .n{font-size:150px;line-height:.95;font-weight:200;letter-spacing:-.045em;margin-top:56px}
#end p{font-size:38px;font-weight:300;line-height:1.3;margin:40px 0 0;color:rgba(255,255,255,.92)}
#end .get{align-self:flex-start;margin-top:52px;font-size:30px;padding:26px 36px;box-shadow:0 0 0 2px #fff}
#safe{position:absolute;left:${SAFE.left}px;top:${SAFE.top}px;right:${SAFE.right}px;bottom:${SAFE.bottom}px;outline:3px dashed #0f0;display:none}
</style></head><body>
<div id="bg"></div><canvas id="grain" width="${W / 2}" height="${H / 2}" style="width:${W}px;height:${H}px;opacity:.05;mix-blend-mode:overlay"></canvas><div id="veil"></div>
<div id="big"></div>
<div id="stage"><div id="wave"></div><div id="phone"><div id="scr"><div id="shots"></div><div id="wipe"></div><div id="gloss"></div>
  <div id="sb"><span style="left:58px">9:41</span><span style="right:54px;top:25px"><svg width="72" height="18" viewBox="0 0 72 18"><rect x="0" y="11" width="4" height="6" rx="1" fill="#fff"/><rect x="6" y="8" width="4" height="9" rx="1" fill="#fff"/><rect x="12" y="4.5" width="4" height="12.5" rx="1" fill="#fff"/><rect x="18" y="1" width="4" height="16" rx="1" fill="#fff"/><rect x="38.5" y="2.5" width="29" height="14" rx="4.5" fill="none" stroke="rgba(255,255,255,.5)"/><rect x="40.5" y="4.5" width="25" height="10" rx="2.5" fill="#fff"/></svg></span></div>
  <div id="isl"></div><div id="hi"></div></div><div id="notes"></div><div id="tag" class="cap"><span>Before</span><span>Now</span></div>
  <div id="ring"><svg viewBox="0 0 250 250"><circle cx="125" cy="125" r="104" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="5"/><circle id="arc" cx="125" cy="125" r="104" fill="none" stroke="#4ADE80" stroke-width="7" stroke-linecap="round" transform="rotate(-90 125 125)"/></svg><div><b id="pct" style="font-weight:200">0</b><small>%</small></div></div></div></div>
<div id="head"><div class="row cap"><span id="kick"></span><span id="count"></span></div><div class="ticks"></div></div>
<div id="titles"></div>
<div id="intro"><div class="k">Introducing…</div><div class="n">Vinterest</div><div class="v">2.0</div><div class="r"></div></div>
<div id="end"><img src="${b64('logo.png', 'image/png')}"><div class="n">2.0 is here.</div><p>A new look, PodGlass, your cellar,<br>country courses and better matching.</p><div class="get cap">vinterest.app/get</div><div class="r"></div></div>
<div id="safe"></div>
<script>
const PARTS=${JSON.stringify(PARTS.map((p) => ({ ...p, shots: p.shots.map(shot) })))}, END=${END}, SECONDS=${SECONDS};
const $=(s)=>document.querySelector(s), cl=(x)=>Math.max(0,Math.min(1,x)), seg=(t,a,d)=>cl((t-a)/d);
const out3=(x)=>1-Math.pow(1-x,3), io=(x)=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2, back=(x)=>{const c=1.4;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)}, mix=(a,b,x)=>a+(b-a)*x;
// The grain: fixed, only enough to keep the colours from banding once the video is compressed.
(()=>{const c=$('#grain'),x=c.getContext('2d'),im=x.createImageData(c.width,c.height);let r=7;for(let i=0;i<im.data.length;i+=4){r=(r*16807)%2147483647;const v=r&255;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255}x.putImageData(im,0,0)})();
// The Signature colours, as four soft fields that drift.
const FIELDS=[['209,28,64',.95,1500,[.16,.14]],['106,35,130',.9,1500,[.9,.56]],['247,174,63',.7,1050,[.92,.03]],['255,124,154',.4,1000,[.02,.68]],['106,35,130',.55,1300,[.4,1.02]]];
FIELDS.forEach(([c,a,size])=>{const i=document.createElement('i');i.style.cssText='left:0;top:0;width:'+size+'px;height:'+size+'px;margin:-'+size/2+'px 0 0 -'+size/2+'px;background:radial-gradient(closest-side,rgba('+c+','+a+'),rgba('+c+',0))';$('#bg').appendChild(i)});
const fields=[...document.querySelectorAll('#bg i')];
PARTS.forEach((p,k)=>{ const t=document.createElement('div');t.className='title';
  t.innerHTML='<h1>'+p.h.split('|').map((line)=>line.split(' ').map((w)=>'<span>'+w+' </span>').join('')).join('<br>')+'</h1><p>'+p.sub+'</p>';$('#titles').appendChild(t);
  const tk=document.createElement('i');tk.innerHTML='<b></b>';$('#head .ticks').appendChild(tk);
  p.shots.forEach((src,j)=>{const s=document.createElement('div');s.className='s';s.dataset.p=k;s.dataset.j=j;s.style.backgroundImage='url('+src+')';$('#shots').appendChild(s)});
  (p.notes||[]).forEach(([text,side,y],j)=>{const n=document.createElement('div');n.className='note cap';n.dataset.p=k;n.dataset.j=j;n.dataset.side=side;n.dataset.y=y;n.textContent=text;$('#notes').appendChild(n)});
});
for(let i=0;i<46;i++)$('#wave').appendChild(document.createElement('i'));
const titles=[...document.querySelectorAll('.title')], ticks=[...document.querySelectorAll('#head .ticks b')], shots=[...document.querySelectorAll('#scr .s')], notes=[...document.querySelectorAll('.note')], bars=[...document.querySelectorAll('#wave i')];
const ARC=2*Math.PI*104; $('#arc').style.strokeDasharray=ARC;
window.render=(t)=>{
  // Background: the fields breathe and drift; they bloom from the middle as the film opens.
  const bloom=out3(seg(t,0,1.6));
  fields.forEach((f,i)=>{const [,, ,[x,y]]=FIELDS[i]; const dx=Math.sin(t*.33+i*1.7)*70, dy=Math.cos(t*.27+i*2.3)*90, s=mix(.25,1,bloom)*(1+Math.sin(t*.4+i)*.07);
    f.style.transform='translate('+(mix(${W / 2},x*${W},bloom)+dx)+'px,'+(mix(${H / 2},y*${H},bloom)+dy)+'px) scale('+s+')'; f.style.opacity=bloom});
  // The title card.
  const I=$('#intro'), iOut=io(seg(t,2.5,.55));
  I.style.opacity=1-iOut; I.style.transform='translateY('+(-70*iOut)+'px)';
  const ik=out3(seg(t,.25,.7)), inn=out3(seg(t,.7,.8)), iv=out3(seg(t,1.05,1.0));
  I.children[0].style.cssText='opacity:'+ik+';transform:translateY('+mix(30,0,ik)+'px)';
  I.children[1].style.cssText='opacity:'+inn+';transform:translateY('+mix(46,0,inn)+'px)';
  I.children[2].style.cssText='opacity:'+iv+';transform:translateY('+mix(70,0,iv)+'px) scale('+mix(1.18,1,iv)+');transform-origin:0 60%;filter:blur('+mix(18,0,iv)+'px)';
  I.children[3].style.transform='scaleX('+out3(seg(t,1.5,.8))+')';
  // Which part, and how far into it.
  let k=-1; PARTS.forEach((p,i)=>{ if(t>=p.at) k=i; });
  const live=t>=PARTS[0].at-.2&&t<END+.5, endIn=io(seg(t,END,.6));
  const P=PARTS[Math.max(0,k)], lt=t-P.at, next=k<PARTS.length-1?PARTS[k+1].at:END, len=next-P.at;
  // The header: label, count and the five ticks.
  const hIn=out3(seg(t,PARTS[0].at,.5))*(1-endIn);
  $('#head').style.opacity=hIn; $('#kick').textContent=k>=0?P.kick:''; $('#count').textContent=k>=0?'0'+(k+1)+' / 0'+PARTS.length:'';
  $('#kick').style.opacity=out3(seg(lt,.05,.35));
  ticks.forEach((b,i)=>{ b.style.transform='scaleX('+(i<k?1:i===k?cl(lt/len):0)+')'; });
  // The big outlined numeral behind the phone.
  const B=$('#big'); B.textContent=k>=0?'0'+(k+1):''; B.style.opacity=(live&&k>=0?out3(seg(lt,.1,.6))*(1-io(seg(t,next-.35,.35))):0)*(1-endIn); B.style.transform='translateX('+mix(90,0,out3(seg(lt,.1,.9)))+'px)';
  // Headlines: each word rises in turn, and the whole lifts away as the next part comes.
  titles.forEach((el,i)=>{ const p=PARTS[i], a=t-p.at, nx=i<PARTS.length-1?PARTS[i+1].at:END, gone=io(seg(t,nx-.4,.4));
    const on=a>-.1&&t<nx+.1; el.style.visibility=on?'visible':'hidden'; if(!on) return;
    el.style.opacity=1-gone; el.style.transform='translateY('+(-44*gone)+'px)';
    [...el.querySelectorAll('span')].forEach((w,j)=>{ const x=out3(seg(a,.12+j*.11,.6)); w.style.opacity=x; w.style.transform='translateY('+mix(64,0,x)+'px)'; });
    const s=out3(seg(a,.55,.6)); el.querySelector('p').style.cssText+=';opacity:'+s+';transform:translateY('+mix(26,0,s)+'px)'; });
  // The phone: rises as the first part opens, turns a little all the way through, and falls away at the end.
  const ph=$('#phone'), rise=back(out3(seg(t,PARTS[0].at-.1,1.0))), away=io(seg(t,END-.15,.65));
  const ry=Math.sin((t-PARTS[0].at)*.62)*9, rx=mix(26,4,out3(seg(t,PARTS[0].at-.1,1.1)))+Math.cos(t*.5)*1.5, fl=Math.sin(t*1.1)*8;
  ph.style.opacity=t<PARTS[0].at-.1?0:1-away;
  ph.style.transform='translateY('+(mix(1500,0,rise)+fl+away*520)+'px) rotateX('+rx+'deg) rotateY('+ry+'deg) scale('+mix(1,.86,away)+')';
  // Screens: within a part the second screen follows the first; between parts the new screen slides in from the right.
  shots.forEach((s)=>{ const i=+s.dataset.p, j=+s.dataset.j, p=PARTS[i], a=t-p.at, nx=i<PARTS.length-1?PARTS[i+1].at:END+9, n=p.shots.length;
    const enter=i===0?1:io(seg(a,-.05,.6)), leave=io(seg(t,nx-.05,.6));
    let x=(1-enter)*100-leave*100, clip='';
    if(n>1&&!p.wipe){ const mid=(nx-p.at)*.52, sw=io(seg(a,mid,.65)); x+= (j===0?-sw:1-sw)*100; }
    if(p.wipe&&j===1){ const w=io(seg(a,1.5,1.0)); clip='inset(0 0 0 '+((1-w)*100)+'%)'; }
    s.style.transform='translateX('+x+'%)'; s.style.clipPath=clip; s.style.visibility=(a>-.2&&t<nx+.7)?'visible':'hidden'; });
  // The wipe's bright edge, Before and Now.
  const w0=PARTS[0], wa=t-w0.at, wp=io(seg(wa,1.5,1.0)), wOn=wa>1.45&&wa<2.55;
  $('#wipe').style.cssText+=';left:'+((1-wp)*100)+'%;opacity:'+(wOn?1:0);
  const tag=$('#tag'), tIn=out3(seg(wa,.7,.5))*(1-io(seg(t,PARTS[1].at-.45,.35)));
  tag.style.cssText+=';left:-150px;top:236px;z-index:5;opacity:'+(k===0?tIn:0)+';transform:translateZ(60px) translateX('+mix(-40,0,tIn)+'px)';
  tag.children[0].style.cssText='background:'+(wp<.5?'#fff':'transparent')+';color:'+(wp<.5?'#0B0708':'#fff');
  tag.children[1].style.cssText='background:'+(wp>=.5?'#fff':'transparent')+';color:'+(wp>=.5?'#0B0708':'#fff');
  // A sheen crosses the glass as each part opens.
  const g=seg(lt,.15,.9); $('#gloss').style.cssText+=';left:'+mix(-60,120,io(g))+'%;opacity:'+(k>=0&&g>0&&g<1?1:0);
  // Notes that settle on the phone's edges.
  notes.forEach((n)=>{ const i=+n.dataset.p, j=+n.dataset.j, p=PARTS[i], a=t-p.at, nx=i<PARTS.length-1?PARTS[i+1].at:END, x=back(out3(seg(a,1.0+j*.38,.6)))*(1-io(seg(t,nx-.45,.35)));
    const left=n.dataset.side==='l'; n.style.cssText+=';top:'+(+n.dataset.y*1170)+'px;'+(left?'left:'+(-118+ (1-x)*-60)+'px':'right:'+(-66+(1-x)*-60)+'px')+';opacity:'+cl(x)+';transform:translateZ(60px)'; });
  // PodGlass: the sound, as bars behind the phone.
  const wv=PARTS.findIndex((p)=>p.wave), wa2=t-PARTS[wv].at, wOn2=out3(seg(wa2,.3,.6))*(1-io(seg(t,PARTS[wv+1].at-.4,.4)));
  $('#wave').style.opacity=wOn2;
  bars.forEach((b,i)=>{ const e=Math.abs(Math.sin(t*5.2+i*.61))*.55+Math.abs(Math.sin(t*3.1+i*1.37))*.45, env=.35+.65*Math.sin((i/45)*Math.PI); b.style.height=(30+e*env*380)+'px'; b.style.opacity=.55+.45*e; });
  // Better matching: the ring fills to the match.
  const rk=PARTS.findIndex((p)=>p.ring), ra=t-PARTS[rk].at, rIn=back(out3(seg(ra,.9,.6)))*(1-io(seg(t,END-.4,.3))), rf=out3(seg(ra,1.15,1.5)), pct=PARTS[rk].ring;
  $('#ring').style.cssText+=';right:-92px;top:150px;opacity:'+cl(rIn)+';transform:translateZ(80px) scale('+mix(.6,1,cl(rIn))+')';
  $('#arc').style.strokeDashoffset=ARC*(1-rf*pct/100); $('#pct').textContent=Math.round(rf*pct);
  // The end card.
  const E=$('#end'); E.style.opacity=endIn; E.style.visibility=endIn>0?'visible':'hidden';
  [...E.children].forEach((c,i)=>{ if(i===4) return; const x=out3(seg(t,END+.25+i*.16,.7)); c.style.opacity=x; c.style.transform='translateY('+mix(46,0,x)+'px)'; });
  E.children[4].style.transform='scaleX('+out3(seg(t,END+1.1,.8))+')';
  $('#veil').style.opacity=live?1-endIn*.6:.4;
};
if(${process.env.V2_SAFE ? 'true' : 'false'}) $('#safe').style.display='block';
</script></body></html>`;

const fullFfmpeg = () => { try { const r = spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' }); return r.status === 0 && /libx264/.test(r.stdout) ? 'ffmpeg' : null; } catch (e) { return null; } };
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const server = spawn(process.execPath, [path.join(ROOT, 'scripts/serve.mjs'), 'dist', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
await wait(800);
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
try {
  const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })).newPage();
  page.on('pageerror', (e) => console.warn('page error:', e.message));
  await page.route('**/__film.html', (route) => route.fulfill({ contentType: 'text/html', body: PAGE }));
  await page.goto(`http://localhost:${PORT}/__film.html`);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all([...document.querySelectorAll('#scr .s')].map((s) => new Promise((r) => { const i = new Image(); i.onload = i.onerror = r; i.src = s.style.backgroundImage.slice(5, -2); }))));
  const frame = async (t) => { await page.evaluate((t) => window.render(t), t); return page.screenshot({ type: 'jpeg', quality: 93 }); };
  if (process.env.V2_STILLS) {
    // A sheet of stills at the given seconds, for looking the film over without rendering it.
    const at = process.env.V2_STILLS === '1' ? [1.6, 2.4, 4.2, 5.2, 6.8, 9.4, 12.6, 14.6, 16.6, 18.6, 21.6, 25.5] : process.env.V2_STILLS.split(',').map(Number);
    const dir = path.join(ROOT, 'video/v2-stills'); fs.mkdirSync(dir, { recursive: true });
    for (const t of at) fs.writeFileSync(path.join(dir, `t${String(t).replace('.', '_')}.jpg`), await frame(t));
    console.log('stills in video/v2-stills');
  } else {
    const ff = fullFfmpeg(); if (!ff) throw new Error('needs an ffmpeg with H.264');
    const enc = spawn(ff, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', 'pipe:0',
      '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-preset', 'slow', '-crf', '15', '-movflags', '+faststart', OUT], { stdio: ['pipe', 'ignore', 'inherit'] });
    const done = new Promise((res, rej) => { enc.on('exit', (c) => (c === 0 ? res() : rej(new Error('ffmpeg failed')))); enc.on('error', rej); });
    const total = Math.round(SECONDS * FPS);
    for (let i = 0; i < total; i++) { const buf = await frame(i / FPS); if (!enc.stdin.write(buf)) await new Promise((r) => enc.stdin.once('drain', r)); if (i % 150 === 0) console.log(`frame ${i} of ${total}`); }
    enc.stdin.end(); await done;
    fs.writeFileSync(OUT.replace(/\.mp4$/, '-cover.jpg'), await frame(2.4));
    console.log(`Saved ${path.relative(ROOT, OUT)} (${SECONDS}s) and its cover`);
  }
} finally { await browser.close(); server.kill(); }
