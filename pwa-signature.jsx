/* Vinterest — Signature's drawing (the logic is pwa-signature.js): the stage behind every screen and
   the hello on coming back. */

/* A fine grain, drawn once by the browser as a background image, so the colour reads as printed
   rather than as a flat gradient. */
const _SIG_GRAIN = "url(\"data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.5 0"/></filter><rect width="220" height="220" filter="url(#n)"/></svg>') + "\")";

/* The stage: their signature laid over the top of whatever screen is open. It is lightened onto the
   screen (mix-blend-mode: screen), so black takes the colour, white text stays white, and no screen
   has to be see-through for it; it takes no touches. `full` covers the whole screen (the hello). */
function SignatureStage({ full, sig }){
  const s = sig || Signature.mine();
  return <div aria-hidden="true" data-testid="signature-stage" style={{position:'absolute',left:0,right:0,top:0,height:full?'100%':'64%',pointerEvents:'none',zIndex:full?0:40,mixBlendMode:full?'normal':'screen',
    WebkitMaskImage:'linear-gradient(to bottom, #000 0%, #000 46%, transparent 100%)',maskImage:'linear-gradient(to bottom, #000 0%, #000 46%, transparent 100%)'}}>
    <div style={{position:'absolute',inset:0,background:Signature.css(s)}}/>
    <div style={{position:'absolute',inset:0,backgroundImage:_SIG_GRAIN,mixBlendMode:'overlay',opacity:0.5}}/>
  </div>;
}

const _HELLO_CSS = `
@keyframes sgBloom{from{opacity:0;transform:scale(.06)}}
@keyframes sgScene{0%{opacity:0;transform:scale(.8)}14%{opacity:1;transform:scale(1)}80%{opacity:1;transform:scale(1.04)}100%{opacity:0;transform:scale(1.1)}}
@keyframes sgWipe{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes sgUp{from{opacity:0;transform:translateY(30px)}}
@keyframes sgFade{from{opacity:0}}
.sg-stage{animation:sgBloom 1.5s cubic-bezier(.2,.8,.2,1) backwards;transform-origin:30% 30%}
.sg-s1{animation:sgScene 2.4s cubic-bezier(.2,.7,.2,1) .3s}
.sg-e0{animation:sgFade .8s 2.7s backwards}
.sg-e1{animation:sgWipe 1s cubic-bezier(.6,0,.2,1) 2.8s backwards}
.sg-e2{animation:sgUp .9s ease-out 3.7s backwards}
.sg-f0{animation:sgUp .7s ease-out 4.4s backwards}
.sg-f1{animation:sgUp .7s ease-out 4.6s backwards}
.sg-f2{animation:sgUp .7s ease-out 4.8s backwards}
.sg-cta{animation:sgFade .9s 5.5s backwards}
@media (prefers-reduced-motion: reduce){.sg-stage,.sg-s1,.sg-e0,.sg-e1,.sg-e2,.sg-f0,.sg-f1,.sg-f2,.sg-cta{animation:none}}
`;

/* The hello: a warm welcome back, about them. The signature blooms, "Hello again." fills the
   screen, then their taste wipes in as the headline with one line and three figures to be glad of
   (Signature.hello). What's waiting on them comes after, on Home; nothing here is owed. A tap
   anywhere but a button skips to the settled screen. Its display type has set sizes (px strings),
   stepped down for a long title, so the reader's text size can't push it off the screen. */
function HelloScreen({ facts, onGo, onShare }){
  const sig = Signature.mine();
  const [still, setStill] = React.useState(false);
  const words = String(facts.title).split(' & '), long = facts.title.length > 18;
  const cap = { fontSize:'13px', fontWeight:500, letterSpacing:'0.16em', textTransform:'uppercase', fontFamily:C.P };
  const a = n => still ? undefined : n;
  return <div data-testid="hello" onClick={()=>setStill(true)} style={{position:'absolute',inset:0,zIndex:900,background:Signature.BG,color:'#fff',fontFamily:C.P,overflow:'hidden'}}>
    <style>{_HELLO_CSS}</style>
    <div className={a('sg-stage')} style={{position:'absolute',inset:0}}><SignatureStage full sig={sig}/></div>
    {!still&&<div className="sg-s1" aria-hidden="true" style={{position:'absolute',left:0,right:0,top:'32%',textAlign:'center',opacity:0}}>
      <div style={{fontSize:'104px',lineHeight:0.95,fontWeight:200,letterSpacing:'-0.06em'}}>Hello</div>
      <div style={{fontSize:'104px',lineHeight:0.95,fontWeight:500,letterSpacing:'-0.06em'}}>again.</div>
    </div>}
    <div style={{position:'absolute',inset:0,display:'flex',flexDirection:'column',padding:'calc(env(safe-area-inset-top) + 22px) 24px calc(env(safe-area-inset-bottom) + 26px)',boxSizing:'border-box'}}>
      <div className={a('sg-e0')} style={{...cap,display:'flex',justifyContent:'space-between',gap:12}}><span>Hello again</span><span>Your taste in {facts.label}</span></div>
      <div style={{flex:1,minHeight:24}}/>
      <h1 data-testid="hello-title" className={a('sg-e1')} style={{margin:0,fontSize:long?'54px':'66px',lineHeight:1,fontWeight:200,letterSpacing:'-0.05em'}}>
        {words.length===2?<React.Fragment><span style={{display:'block'}}>{words[0]} &amp;</span><span style={{display:'block',fontWeight:500}}>{words[1]}.</span></React.Fragment>:<span style={{fontWeight:500}}>{facts.title}.</span>}
      </h1>
      <p data-testid="hello-line" className={a('sg-e2')} style={{margin:'18px 0 0',fontSize:18,lineHeight:1.42,fontWeight:300,maxWidth:330}}>{facts.line}</p>
      <div style={{marginTop:30,display:'grid',gridTemplateColumns:'repeat(3, minmax(0, 1fr))',gap:12,borderTop:'1px solid rgba(255,255,255,0.3)',paddingTop:16}}>
        {facts.figures.map((f,i)=><div key={i} data-testid="hello-figure" className={a('sg-f'+i)}>
          <div style={{fontSize:'52px',lineHeight:1,fontWeight:200,letterSpacing:'-0.05em'}}>{f.n}</div>
          <div style={{...cap,marginTop:8,lineHeight:1.5}}>{f.label}</div>
        </div>)}
      </div>
      <div className={a('sg-cta')} style={{marginTop:34,display:'flex',gap:10}}>
        <div role="button" data-testid="hello-go" onClick={e=>{ e.stopPropagation(); onGo(); }} style={{flex:onShare?1.5:1,height:56,display:'flex',alignItems:'center',justifyContent:'center',background:'#fff',color:Signature.INK,fontSize:'13px',fontWeight:500,letterSpacing:'0.16em',cursor:'pointer'}}>LET'S GO</div>
        {onShare&&<div role="button" data-testid="hello-share" onClick={e=>{ e.stopPropagation(); onShare(); }} style={{flex:1,height:56,display:'flex',alignItems:'center',justifyContent:'center',border:'1px solid rgba(255,255,255,0.45)',color:'#fff',fontSize:'13px',fontWeight:400,letterSpacing:'0.16em',cursor:'pointer',boxSizing:'border-box'}}>SHARE IT</div>}
      </div>
    </div>
  </div>;
}

/* A bottle drawn in code, for a wine with no photograph (no stored wine keeps its label photo):
   dark glass, a capsule in the wine type's colour and a plain paper label with a band of that colour.
   It carries no lettering (Carey, 20 Dec 2026: words drawn onto a label read as crayon); the wine's
   name is always beside it in the app's own type. `h` is its height; it keeps a bottle's shape. */
function SigBottle({ wine, col, h=300, web }){
  // Their own label photo when they scanned it (LabelShot), else one found on the web for a bottle
  // shown large (`web`, the heroes only, never every bottle on a shelf), else the drawn bottle.
  const [src, setSrc] = React.useState(() => LabelShot.photoFor(wine));
  const [bad, setBad] = React.useState(false);
  const k = wine ? (wine.name || '') + '|' + (wine.vintage || '') : '';
  React.useEffect(() => {
    let live = true; const s = LabelShot.photoFor(wine); setSrc(s); setBad(false);
    if (!s && web) LabelShot.web(wine).then(u => { if (live && u) setSrc(u); });
    return () => { live = false; };
  }, [k, web]);
  if (src && !bad) return <SigPrint src={src} h={h} onError={() => setBad(true)}/>;
  return <SigDrawnBottle col={col} h={h}/>;
}
/* A label (or a bottle's photograph) laid on the stage like a print: square-cornered, its own
   shape kept, never wider than about half its height so the bottle's place on a screen holds. */
function SigPrint({ src, h, onError }){
  return <div aria-hidden="true" data-testid="sig-print" style={{width:Math.round(h*0.5),height:h,display:'flex',alignItems:'flex-end',justifyContent:'center',flexShrink:0}}>
    <img src={src} alt="" referrerPolicy="no-referrer" onError={onError} style={{display:'block',maxWidth:'100%',maxHeight:'82%',objectFit:'contain',boxShadow:'0 24px 40px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.08)'}}/>
  </div>;
}
function SigDrawnBottle({ col, h }){
  const w = Math.round(h*0.3);
  return <div aria-hidden="true" style={{position:'relative',width:w,height:h,flexShrink:0,filter:'drop-shadow(0 24px 30px rgba(0,0,0,0.55))'}}>
    <svg width={w} height={h} viewBox="0 0 120 400" style={{display:'block'}}>
      <path d="M46 4h28v78c0 26 32 34 32 76v222a12 12 0 0 1-12 12H26a12 12 0 0 1-12-12V158c0-42 32-50 32-76z" fill="#241016" stroke="rgba(255,255,255,0.3)" strokeWidth="1.2"/>
      <path d="M92 168v204" stroke="rgba(0,0,0,0.35)" strokeWidth="14" strokeLinecap="round"/>
      <path d="M46 4h28v56H46z" fill={col}/>
      <path d="M46 60h28" stroke="rgba(255,255,255,0.35)" strokeWidth="1"/>
      <path d="M27 172v196" stroke="rgba(255,255,255,0.3)" strokeWidth="5" strokeLinecap="round"/>
      <path d="M53 10v44" stroke="rgba(255,255,255,0.28)" strokeWidth="3" strokeLinecap="round"/>
      <rect x="14" y="206" width="92" height="118" fill="#F3ECE2"/>
      <path d="M14 304h92" stroke={col} strokeWidth="8"/>
    </svg>
  </div>;
}

/* The head of a wine's result: its match (or the rating they gave it) set large behind the bottle,
   so the bottle cuts through the figures. A rating carries the ring's test id, since it stands
   in for it. */
function SigHero({ wine, n, rated, col }){
  const big = String(n).length>=3 ? '168px' : '236px';
  const label = { fontSize:'13px', fontWeight:500, letterSpacing:'0.16em', textTransform:'uppercase', color:'#fff', fontFamily:C.P };
  // With a picture of the bottle (their label, or one from the web), the number sits beside it.
  const [pic, setPic] = React.useState(() => LabelShot.photoFor(wine));
  React.useEffect(() => { let live = true; if (!pic) LabelShot.web(wine).then(u => { if (live && u) setPic(u); }); return () => { live = false; }; }, []);
  if (pic) return <div data-testid={rated?'rated-ring':'match-hero'} role="img" aria-label={rated?`You rated it ${n}`:`${n} percent match for you`} style={{position:'relative',height:236,flexShrink:0,margin:'0 -16px',overflow:'hidden'}}>
    <div style={{position:'absolute',left:14,top:36,fontSize:String(n).length>=3?'128px':'168px',lineHeight:1,fontWeight:200,letterSpacing:'-0.06em',color:'#fff',fontFamily:C.P}}>{n}</div>
    <div style={{...label,position:'absolute',left:20,top:206}}>{rated?'Your rating':'% match for you'}</div>
    <div style={{position:'absolute',right:18,top:-8,transform:'rotate(5deg)'}}><SigBottle wine={wine} col={col} h={236}/></div>
  </div>;
  return <div data-testid={rated?'rated-ring':'match-hero'} role="img" aria-label={rated?`You rated it ${n}`:`${n} percent match for you`} style={{position:'relative',height:316,flexShrink:0,margin:'0 -16px',overflow:'hidden'}}>
    <div style={{position:'absolute',left:0,right:0,top:rated&&String(n).length>=3?52:10,textAlign:'center',fontSize:big,lineHeight:1,fontWeight:200,letterSpacing:'-0.06em',color:'#fff',fontFamily:C.P}}>{n}</div>
    <div style={{position:'absolute',left:0,right:0,top:8,display:'flex',justifyContent:'center'}}><SigBottle wine={wine} col={col} h={300}/></div>
    <div style={{...label,position:'absolute',right:14,top:96,writingMode:'vertical-rl'}}>{rated?'Your rating':'% match for you'}</div>
  </div>;
}

/* The scan's label shot, as a side quest beside the result (LabelShot): its rating out of 100,
   one tip, and "Retake the photo", which changes only the picture. */
function LabelShotCard({ wine, nav }){
  const r = LabelShot.ratingFor(wine);
  if (!r) return null;
  const cap = { fontSize:'13px', fontWeight:500, letterSpacing:'0.16em', textTransform:'uppercase', fontFamily:C.P };
  const tone = r.score >= LabelShot.GOOD ? '#5FD48F' : r.score >= 55 ? '#F2B84B' : '#F28B7D';
  const st = LabelShot.stats();
  return <div data-testid="label-shot" style={{display:'flex',alignItems:'center',gap:16,padding:'14px 2px',borderTop:'1px solid rgba(255,255,255,0.16)',borderBottom:'1px solid rgba(255,255,255,0.16)'}}>
    <div style={{fontSize:'48px',lineHeight:1,fontWeight:200,letterSpacing:'-0.04em',color:tone,fontFamily:C.P,minWidth:64}}>{r.score}</div>
    <div style={{flex:1,minWidth:0}}>
      <div style={{...cap,color:'#fff'}}>Label shot{st.streak>=2?` · ${st.streak} clean in a row`:''}</div>
      <div style={{fontSize:14,color:'rgba(255,255,255,0.82)',fontFamily:C.P,lineHeight:1.45,marginTop:4}}>{r.tip}</div>
      {nav&&<div role="button" tabIndex={0} data-testid="label-retake" onClick={()=>{ Handoff.labelRetake.set({wine}); nav('camera'); }} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); Handoff.labelRetake.set({wine}); nav('camera'); } }}
        style={{...cap,display:'inline-block',color:'#fff',marginTop:8,paddingBottom:2,borderBottom:'1px solid rgba(255,255,255,0.5)',cursor:'pointer'}}>Retake the photo</div>}
    </div>
  </div>;
}

/* WineDNA's portrait of one wine type: their signature for it as a sphere, with up to three of its
   traits called out on it like an annotated drawing (the step each sits on, WineDNA.STEPS), then
   the personality as the headline. `t` is the type's profile (WineDNA.profile). A callout opens
   that trait's page. */
function SigDnaHero({ t, onTrait }){
  const s = Signature.ofType(t.key, t.avg);
  const axes = t.axes.filter(t.showAxis).filter(k => t.avg[k] != null).slice(0, 3);
  const word = k => (WineDNA.STEPS[k] || [])[WineDNA.stepAt(Math.max(0, Math.min(1, t.avg[k])))] || WineDNA.everyday(k, t.avg[k]);
  const D = 248, cap = { fontSize:'13px', fontWeight:500, letterSpacing:'0.16em', textTransform:'uppercase', color:'#fff', fontFamily:C.P };
  // Where each callout sits round the sphere: left upper, right upper, right lower.
  const at = [{ side:'left', top:54, dot:[0.2,0.3] }, { side:'right', top:26, dot:[0.83,0.2] }, { side:'right', top:206, dot:[0.72,0.86] }];
  const words = String(t.personality || '').split(' & ');
  return <div data-testid="dna-hero" style={{display:'flex',flexDirection:'column',gap:18}}>
    <div style={{position:'relative',height:D+24,margin:'6px 0 0'}}>
      <div role="img" aria-label={`Your taste in ${t.label||t.key} as a field of colour`} style={{position:'absolute',left:'50%',top:12,width:D,height:D,marginLeft:-D/2,borderRadius:'50%',overflow:'hidden',background:Signature.rgba(s.a,0.55),boxShadow:`0 0 80px ${Signature.rgba(s.a,0.35)}`}}>
        <div style={{position:'absolute',inset:0,background:[`radial-gradient(85% 85% at 26% 28%, ${Signature.rgba(s.a,1)} 0%, ${Signature.rgba(s.a,0)} 100%)`,
          `radial-gradient(75% 75% at 82% 84%, ${Signature.rgba(s.b,Math.min(1,s.edge+0.2))} 0%, ${Signature.rgba(s.b,0)} 100%)`,
          `radial-gradient(52% 52% at 84% 14%, ${Signature.rgba(s.c,Math.min(1,s.flare+0.2))} 0%, ${Signature.rgba(s.c,0)} 100%)`,
          `radial-gradient(40% 40% at 16% 86%, ${Signature.rgba(s.d,0.7)} 0%, ${Signature.rgba(s.d,0)} 100%)`].join(',')}}/>
        <div style={{position:'absolute',inset:0,backgroundImage:_SIG_GRAIN,mixBlendMode:'overlay',opacity:0.6}}/>
      </div>
      {axes.map((k,i)=>{ const p=at[i], left=p.side==='left';
        return <div key={k} role="button" tabIndex={0} data-testid="dna-callout" data-axis={k} onClick={()=>onTrait&&onTrait(k)} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); onTrait&&onTrait(k); } }}
          style={{position:'absolute',top:p.top,[p.side]:0,textAlign:left?'left':'right',cursor:'pointer',maxWidth:'34%'}}>
          <div style={cap}>{WineDNA.AXES[k].name}</div>
          <div style={{fontSize:15,fontWeight:300,color:'#fff',fontFamily:C.P,lineHeight:1.25,marginTop:2}}>{word(k)}</div>
          <div aria-hidden="true" style={{height:1,background:'#fff',marginTop:10,width:left?'118%':'100%',marginLeft:left?0:'-18%'}}/>
        </div>; })}
    </div>
    <div>
      <div style={{...cap,color:'rgba(255,255,255,0.78)'}}>Your taste in {t.label||t.key}</div>
      <div data-testid="dna-title" style={{fontSize:'44px',lineHeight:1.02,fontWeight:200,letterSpacing:'-0.04em',color:'#fff',fontFamily:C.P,marginTop:4}}>
        {words.length===2?<React.Fragment>{words[0]} &amp; <span style={{fontWeight:500}}>{words[1]}.</span></React.Fragment>:<span style={{fontWeight:500}}>{t.personality}.</span>}
      </div>
    </div>
  </div>;
}

/* The rules for buying (WineDNA.rules) as large lines between hairlines: the verb in small capitals,
   what to reach for large, the evidence under it. Same test ids as the card it replaces. */
function SigRules({ rules, onGo }){
  const tone = { reach:'#8FE3B4', skip:'#FFC48A', try:'#FFB3C4', more:'rgba(255,255,255,0.7)' }, verb = { reach:'Reach for', skip:'Skip', try:'Try', more:'Next' };
  return <div data-testid="dna-rules" style={{display:'flex',flexDirection:'column',borderBottom:'1px solid rgba(255,255,255,0.2)'}}>
    {rules.map((r,i)=>{ const tap=!!r.link, lead=String(r.lead).replace(/^(Reach for|Skip|Try)\s+/i,'');
      return <div key={i} role={tap?'button':undefined} tabIndex={tap?0:undefined} data-rule={r.kind} onClick={tap?()=>onGo(r):undefined} onKeyDown={tap?(e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); onGo(r); } }):undefined}
        style={{padding:'14px 0',borderTop:'1px solid rgba(255,255,255,0.2)',cursor:tap?'pointer':'default'}}>
        <div style={{display:'flex',alignItems:'baseline',gap:12}}>
          <span style={{fontSize:'13px',fontWeight:500,letterSpacing:'0.16em',textTransform:'uppercase',color:tone[r.kind]||tone.more,fontFamily:C.P,flexShrink:0,width:86}}>{verb[r.kind]||verb.more}</span>
          <span style={{flex:1,minWidth:0,fontSize:21,fontWeight:300,color:'#fff',fontFamily:C.P,lineHeight:1.2,letterSpacing:'-0.015em'}}><span style={{position:'absolute',width:1,height:1,overflow:'hidden',clipPath:'inset(50%)'}}>{r.lead}</span><span aria-hidden="true">{lead}</span></span>
          {tap&&<Icon n="chevron" sz={13} col="#fff"/>}
        </div>
        <div style={{fontSize:13,color:'rgba(255,255,255,0.72)',fontFamily:C.P,lineHeight:1.45,marginTop:4,marginLeft:98}}>{r.why}</div>
      </div>; })}
  </div>;
}

/* My Wines as a shelf: their best bottle at the head with its rating set large beside it, then
   every bottle standing three to a shelf, each with its rating in its band's colour (or "Rate"
   while it waits for one) and its name. A tap opens the bottle, or its rating when it has none.
   Editing and deleting stay in the list view. `groups` is MyWines.groups' result. */
function SigShelf({ groups, best, onOpen, onScore }){
  const T = useTheme();
  const cap = { fontSize:'13px', fontWeight:500, letterSpacing:'0.16em', textTransform:'uppercase', fontFamily:C.P };
  const tone = r => T.tone[ParkerScale.tone(r)];
  const col = w => T.lift(_typeCol(w));
  const rows = ws => { const out=[]; for(let i=0;i<ws.length;i+=3) out.push(ws.slice(i,i+3)); return out; };
  return <div data-testid="wine-shelf" style={{padding:'0 20px 96px'}}>
    {best&&<div role="button" tabIndex={0} data-testid="shelf-hero" onClick={()=>onOpen(best)} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); onOpen(best); } }}
      style={{position:'relative',height:236,margin:'8px 0 6px',cursor:'pointer',overflow:'hidden'}}>
      <div style={{...cap,color:'#fff'}}>Your best bottle</div>
      <div style={{fontSize:best.rating>=100?'118px':'148px',lineHeight:0.9,fontWeight:200,letterSpacing:'-0.06em',color:'#fff',fontFamily:C.P,marginTop:6,marginLeft:-6}}>{best.rating}</div>
      <div style={{fontSize:19,fontWeight:300,color:'#fff',fontFamily:C.P,lineHeight:1.2,letterSpacing:'-0.01em',marginTop:10,maxWidth:LabelShot.photoFor(best)?'56%':'64%'}}>{WineDNA.shownName(best)}{best.vintage?<span style={{fontWeight:500}}> {best.vintage}</span>:null}</div>
      <div style={{position:'absolute',right:18,top:-6,transform:'rotate(7deg)'}}><SigBottle wine={best} col={col(best)} h={236} web/></div>
    </div>}
    {groups.map(gr=><div key={gr.label||'all'}>
      {gr.label&&<div style={{...cap,color:T.mid,padding:'22px 0 4px'}}>{gr.label}</div>}
      {rows(gr.wines).map((row,ri)=><div key={ri} style={{display:'grid',gridTemplateColumns:'repeat(3, minmax(0, 1fr))',columnGap:12,marginTop:18}}>
        {row.map(w=>{ const rated=w.rating>0;
          return <div key={w.name+'|'+w.vintage} role="button" tabIndex={0} data-testid="shelf-bottle" aria-label={`${WineDNA.nameYear(w)}${rated?`, rated ${w.rating}`:', not rated yet'}`}
            onClick={()=>rated?onOpen(w):onScore(w)} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); rated?onOpen(w):onScore(w); } }}
            style={{cursor:'pointer',minWidth:0}}>
            <div style={{display:'flex',justifyContent:'center',alignItems:'flex-end',height:160,borderBottom:'1px solid rgba(255,255,255,0.28)'}}><SigBottle wine={w} col={col(w)} h={150}/></div>
            <div style={{marginTop:10,fontSize:rated?'26px':'13px',lineHeight:rated?1:'26px',fontWeight:rated?200:500,letterSpacing:rated?'-0.03em':'0.2em',color:rated?tone(w.rating):'#FFB3C4',fontFamily:C.P}}>{rated?w.rating:'RATE'}</div>
            <div style={{marginTop:4,fontSize:13,fontWeight:400,color:T.ink,fontFamily:C.P,lineHeight:1.3,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}}>{WineDNA.shownName(w)}</div>
            <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.3,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{[w.vintage,WineDNA.region(w)].filter(Boolean).join(' · ')}</div>
          </div>; })}
      </div>)}
    </div>)}
  </div>;
}

/* Learn's head: the next thing to read as a headline, with why it's for them and one button. The
   headline steps down for a long title so it never runs past four lines. */
function SigLearnHero({ title, kicker, why, onRead }){
  const n = String(title).length, size = n > 44 ? '32px' : n > 26 ? '40px' : '52px';
  const words = String(title).split(' '), last = words.pop();
  return <div data-testid="learn-hero" role="button" tabIndex={0} onClick={onRead} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); onRead(); } }} className="qz-rise" style={{padding:'6px 0 26px',cursor:'pointer'}}>
    <div style={{fontSize:'13px',fontWeight:500,letterSpacing:'0.16em',textTransform:'uppercase',color:'#fff',fontFamily:C.P}}>{kicker}</div>
    <div style={{fontSize:size,lineHeight:1.02,fontWeight:200,letterSpacing:'-0.04em',color:'#fff',fontFamily:C.P,marginTop:10}}>{words.join(' ')} <span style={{fontWeight:500}}>{last}{/[.?!]$/.test(last)?'':'.'}</span></div>
    {why&&<div style={{fontSize:15,fontWeight:300,color:'rgba(255,255,255,0.86)',fontFamily:C.P,lineHeight:1.5,marginTop:14}}>{why}</div>}
    <div style={{display:'inline-flex',alignItems:'center',height:52,padding:'0 28px',background:'#fff',color:Signature.INK,fontSize:'13px',fontWeight:500,letterSpacing:'0.16em',fontFamily:C.P,marginTop:20}}>READ IT</div>
  </div>;
}

/* One grape on Learn: its name large, how far they are with it on the right, and a line under it lit
   to that share. A locked grape is dimmed with what opens it. */
function SigGrapeLine({ g, locked, loading, done, started, pct, lockWord, onTap }){
  const right = loading ? '…' : locked ? lockWord : done ? 'Mastered ✓' : started ? `${pct}%` : 'Start';
  return <div role="button" tabIndex={0} aria-label={locked?`${g}, locked`:`${g} quiz`} onClick={onTap} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); onTap(); } }}
    style={{position:'relative',display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,minHeight:56,cursor:'pointer',opacity:locked?0.6:1}}>
    <span style={{fontSize:24,fontWeight:200,letterSpacing:'-0.02em',color:'#fff',fontFamily:C.P,lineHeight:1.15,minWidth:0}}>{g}</span>
    <span style={{fontSize:'13px',fontWeight:500,letterSpacing:'0.16em',textTransform:'uppercase',color:done?'#8FE3B4':'#fff',fontFamily:C.P,flexShrink:0}}>{right}</span>
    <span aria-hidden="true" style={{position:'absolute',left:0,right:0,bottom:0,height:1,background:'rgba(255,255,255,0.2)'}}/>
    {!locked&&<div aria-hidden="true" style={{position:'absolute',left:0,bottom:0,height:2,width:`${done?100:pct}%`,background:done?'#8FE3B4':'#fff'}}/>}
  </div>;
}

/* Home's head: the bottle they scanned last, tilted at the right, with its match for them (or the
   rating they gave it) set large beside it and one thing to do: say how it was, or open it. */
function SigHomeHero({ wine, wines, onOpen, onRate }){
  const T = useTheme();
  const rated = wine.rating > 0;
  let m = null; try { m = rated ? null : TasteMatch.assess(wine, wines.filter(w => w !== wine)); } catch (e) {}
  const n = rated ? wine.rating : (m && m.pct != null ? m.pct : null);
  const cap = { fontSize:'13px', fontWeight:500, letterSpacing:'0.16em', textTransform:'uppercase', color:'#fff', fontFamily:C.P };
  const go = rated ? onOpen : onRate;
  const pic = !!LabelShot.photoFor(wine);
  return <div data-testid="home-hero" role="button" tabIndex={0} onClick={go} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); go(); } }}
    style={{position:'relative',minHeight:330,margin:'2px 0 10px',cursor:'pointer',overflow:'hidden'}}>
    <div style={{position:'absolute',right:6,top:0,transform:'rotate(7deg)'}}><SigBottle wine={wine} col={T.lift(_typeCol(wine))} h={pic?280:320} web/></div>
    <div style={{position:'relative',maxWidth:pic?'52%':'62%'}}>
      <div style={cap}>{rated?'Your latest bottle':'Waiting on you'}</div>
      {n!=null&&<div style={{fontSize:String(n).length>=3?'104px':'142px',lineHeight:0.88,fontWeight:200,letterSpacing:'-0.07em',color:'#fff',fontFamily:C.P,marginTop:8,marginLeft:-6}}>{n}{!rated&&<span style={{fontSize:'38px',fontWeight:300,letterSpacing:0,verticalAlign:'top',position:'relative',top:10}}>%</span>}</div>}
      <div style={{fontSize:21,fontWeight:300,color:'#fff',fontFamily:C.P,lineHeight:1.2,letterSpacing:'-0.015em',marginTop:n!=null?12:16}}>{WineDNA.shownName(wine)}{wine.vintage?<span style={{fontWeight:500}}> {wine.vintage}</span>:null}</div>
      <div style={{fontSize:14,fontWeight:300,color:'rgba(255,255,255,0.86)',fontFamily:C.P,lineHeight:1.45,marginTop:6}}>{rated?`You rated it ${wine.rating}: ${ParkerScale.label(wine.rating)}.`:m&&m.expected!=null?`A ${m.pct}% match. We think you'd give it about ${m.expected}.`:'Rate it and your matches get sharper.'}</div>
      <div style={{display:'inline-flex',alignItems:'center',height:50,padding:'0 26px',background:'#fff',color:Signature.INK,fontSize:'13px',fontWeight:500,letterSpacing:'0.16em',fontFamily:C.P,marginTop:16}}>{rated?'SEE IT':'HOW WAS IT?'}</div>
    </div>
  </div>;
}
