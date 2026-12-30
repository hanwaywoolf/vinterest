/* Vinterest — how XP and the moments behind it reach the user (XPSystem.toast/present, pwa-xp.js).

   Plain XP is one quiet chip at the top right ("+15 XP · Wine scanned") that adds up a burst of
   awards instead of stacking a pill for each, and never sits over a screen's title. What changes
   something for them (a new level, a new grape, a first country, a first wine type) is a moment
   card just above the bottom navigation with one next step, shown one at a time and only on a
   calm screen (MOMENT_SCREENS): one earned mid-scan or mid-quiz waits until they're back on Home,
   Learn or another tab, so it never covers what they're doing. A screen that shows its own XP
   passes {xpShown}; one that shows everything (the quiz result) passes {quiet}. */
const MOMENT_SCREENS=['home','mywines','learn','profile','mastery-map','account'];
const _MOMENT_CSS=`@keyframes xpChipIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
@keyframes momentIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.xp-chip{animation:xpChipIn .25s ease both}.moment-card{animation:momentIn .35s cubic-bezier(.2,.8,.2,1) both}
@media (prefers-reduced-motion:reduce){.xp-chip,.moment-card{animation:none}}`;

function useXPDelivery(){
  const [chip,setChip]=React.useState(null);
  const [queue,setQueue]=React.useState([]);
  const timer=React.useRef(0);
  React.useEffect(()=>{
    const h=e=>{
      const d=e.detail||{}; if(d.quiet) return;
      const p=XPSystem.present(d.awards);
      if(p.xp>0&&!d.xpShown){
        setChip(c=>({xp:(c?c.xp:0)+p.xp,label:p.label||(c&&c.label)||null}));
        clearTimeout(timer.current); timer.current=setTimeout(()=>setChip(null),2600);
      }
      if(p.moments.length) setQueue(q=>[...q,...p.moments.filter(m=>!q.some(x=>x.id===m.id))]);
    };
    window.addEventListener('vinterest:xp',h);
    return()=>{ window.removeEventListener('vinterest:xp',h); clearTimeout(timer.current); };
  },[]);
  const dismiss=()=>setQueue(q=>q.slice(1));
  return {chip,moment:queue[0]||null,more:Math.max(0,queue.length-1),dismiss};
}

/* Where there's an XP badge (Home), the gain shows in the badge itself (XPBadgeGain); elsewhere
   this chip sits just above the navigation (or the bottom of a screen without one), centred,
   clear of titles and the buttons a screen keeps at its foot. */
function XPChip({chip,overNav}){
  if(!chip) return null;
  const pill=<div key={chip.xp} className="xp-chip" data-testid="xp-chip" aria-live="polite" style={{display:'inline-flex',alignItems:'center',gap:7,background:'rgba(15,15,15,0.9)',border:'1px solid rgba(255,255,255,0.18)',borderRadius:999,padding:'6px 12px',boxShadow:'0 4px 14px rgba(0,0,0,0.18)'}}>
    <span style={{fontSize:14,fontWeight:800,color:'#E7C66B',fontFamily:C.P}}>+{chip.xp} XP</span>
    {chip.label&&<span style={{fontSize:13,fontWeight:600,color:'rgba(255,255,255,0.85)',fontFamily:C.P,maxWidth:190,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{chip.label}</span>}
  </div>;
  const row={position:'absolute',left:0,right:0,display:'flex',justifyContent:'center',pointerEvents:'none',zIndex:999};
  return overNav?<div style={{position:'relative',height:0}}><div style={{...row,bottom:46}}>{pill}</div></div> // clear of the raised Scan button
    :<div style={{...row,bottom:'calc(env(safe-area-inset-bottom) + 96px)'}}>{pill}</div>;
}
/* The gain inside the header's XP badge: "+15" in gold beside the total, for as long as the chip would show. */
function XPBadgeGain({chip}){
  if(!chip) return null;
  return <span key={chip.xp} className="xp-chip" data-testid="xp-chip" aria-live="polite" style={{fontSize:'13px',fontWeight:800,color:'#fff',background:'#B8963E',borderRadius:8,padding:'1px 6px',marginLeft:2,fontFamily:C.P}}>+{chip.xp}</span>;
}

/* Sits in a zero-height slot just above the bottom navigation, so it never covers a title or a
   button. Stays until dismissed or acted on (it's worth reading), one at a time. */
function MomentCard({m,more,onAct,onClose}){
  if(!m) return null;
  return <div style={{position:'relative',height:0,zIndex:60}}>
    <div key={m.id} className="moment-card" role="status" data-testid="moment-card" style={{position:'absolute',bottom:10,left:12,right:12,background:C.ink,border:'1px solid rgba(255,255,255,0.16)',borderRadius:16,padding:'14px 14px 12px',boxShadow:'0 10px 30px rgba(0,0,0,0.28)',display:'flex',gap:12}}>
      <div style={{width:40,height:40,borderRadius:20,background:'rgba(231,198,107,0.16)',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}><Icon n={m.icon} sz={19} col="#E7C66B"/></div>
      <div style={{flex:1,minWidth:0,display:'flex',flexDirection:'column',gap:3}}>
        <div style={{fontSize:13,fontWeight:600,color:'#E7C66B',fontFamily:C.P,textTransform:'uppercase',letterSpacing:'0.06em'}}>{m.kicker}{more?` · ${more} more`:''}</div>
        <div style={{fontSize:16,fontWeight:700,color:'#fff',fontFamily:C.P}}>{m.title}</div>
        {m.body&&<div style={{fontSize:14,color:'rgba(255,255,255,0.7)',fontFamily:C.P,lineHeight:1.45}}>{m.body}</div>}
        {m.action&&<div role="button" onClick={()=>onAct(m.action)} data-testid="moment-action" style={{alignSelf:'flex-start',marginTop:6,padding:'8px 14px',border:'1px solid rgba(255,255,255,0.75)',background:'transparent',cursor:'pointer'}}>
          {/* An outline with white words: the card is always dark, and a white fill was hollowed by the look's restyle, leaving ink on ink. */}
          <span style={{fontSize:13,fontWeight:600,letterSpacing:'0.08em',textTransform:'uppercase',color:'#fff',fontFamily:C.P}}>{m.action.label} →</span>
        </div>}
      </div>
      <div role="button" aria-label="Dismiss" onClick={onClose} style={{width:28,height:28,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',flexShrink:0,marginTop:-4,marginRight:-4}}>
        <span style={{fontSize:'20px',lineHeight:1,color:'rgba(255,255,255,0.55)',fontFamily:C.P}}>×</span>
      </div>
    </div>
  </div>;
}

/* Their level and achievements, from the XP on Home: where they are, large, the levels as rows between hairlines
   (theirs with what's left to the next), then what they've done. On the look picked on Profile, like the edit sheet. */
function LevelSheet({onClose,onQuiz}){ const T=useTheme();
  const xd=XPSystem.get(), ev=xd.events||[], cur=XPSystem.getLevel(xd.total), next=XPSystem.nextLevel(xd.total), has=p=>ev.some(e=>e.startsWith(p));
  const done=[
    ['wine','Scan your first wine',xd.total>0||ev.includes('type_red')||ev.includes('type_white')],['star','Rate 10 wines',xd.totalRatings>=10],['flame','5 scans in one week',has('week5_')],
    ['grape','First red wine',ev.includes('type_red')],['glass','First white wine',ev.includes('type_white')],['drop','First rosé wine',ev.includes('type_rosé')||ev.includes('type_rose')],['drop','First sparkling wine',ev.includes('type_sparkling')],
    ['globe','Wines from 3 countries',ev.filter(e=>e.startsWith('country_')).length>=3],['leaf','Discover 5 grape varieties',(xd.grapesSeen||[]).length>=5],['trophy','Scan a rare bottle',has('rarity_')],
    ['flame','3-answer quiz streak',has('streak')||Object.values(xd.quizStreaks||{}).some(v=>v>=3)],['book','Complete a quiz',Object.keys(xd.quizCompleted||{}).length>0]];
  const cap={fontSize:12,fontWeight:600,color:T.mid,letterSpacing:'0.12em',textTransform:'uppercase',fontFamily:C.P}, n=done.filter(d=>d[2]).length;
  return <div onClick={onClose} style={{position:'absolute',inset:0,background:'rgba(0,0,0,0.62)',zIndex:500,display:'flex',alignItems:'flex-end',justifyContent:'center',backdropFilter:'blur(4px)'}}>
    <div data-testid="level-sheet" role="dialog" aria-label="Your level" onClick={e=>e.stopPropagation()} style={{background:T.dark?T.card:C.white,border:`1px solid ${T.line}`,borderTop:`2px solid ${T.lift(C.cr)}`,width:'calc(100% - 20px)',maxWidth:560,boxSizing:'border-box',marginBottom:'calc(10px + env(safe-area-inset-bottom,0px))',
      maxHeight:'calc(100% - 30px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px))',display:'flex',flexDirection:'column',animation:'vRise .3s cubic-bezier(.2,.7,.2,1)'}}>
      <div style={{flex:'0 1 auto',minHeight:0,overflowY:'auto',padding:'20px 20px 8px'}}>
        <div style={cap}>Your level</div>
        <div style={{fontSize:34,fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.1,letterSpacing:'-0.02em',marginTop:6}}>{cur.name}</div>
        <div style={{fontSize:15,color:T.mid,fontFamily:C.P,margin:'6px 0 20px'}}>{xd.total.toLocaleString()} XP{next?` · ${(next.min-xd.total).toLocaleString()} to ${next.name}`:''}</div>
        {XPSystem.tierList(xd.total).map(lv=>{ const on=lv.name===cur.name, got=xd.total>=lv.min;
          return <div key={lv.name} data-testid="level-row" aria-current={on?'true':undefined} style={{borderTop:`1px solid ${T.line}`,padding:'9px 0'}}>
            <div style={{display:'flex',alignItems:'center',gap:12}}>
              <Icon n={XPSystem.iconFor(lv)} sz={18} col={got?T.lift(C.cr):T.mid} style={{flexShrink:0}}/>
              <span style={{flex:1,minWidth:0,fontSize:on?20:16,fontWeight:on?300:400,color:got?T.ink:T.mid,fontFamily:C.P}}>{lv.name}</span>
              <span style={{...cap,color:on?T.green:T.mid}}>{on?'You':`${lv.min.toLocaleString()} XP`}</span>
            </div>
            {on&&next&&<div style={{height:3,background:T.line,marginTop:10}}><div style={{height:'100%',width:`${Math.round(XPSystem.levelProgress(xd.total)*100)}%`,background:T.green}}/></div>}
          </div>; })}
        <div style={{...cap,borderTop:`1px solid ${T.line}`,paddingTop:20,marginTop:4,display:'flex',justifyContent:'space-between'}}><span>Achievements</span><span>{n} of {done.length}</span></div>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',columnGap:18,paddingTop:6}}>
          {[...done].sort((a,b)=>b[2]-a[2]).map(([icon,label,ok])=><div key={label} aria-label={`${label}: ${ok?'done':'not yet'}`} style={{display:'flex',alignItems:'center',gap:10,padding:'10px 0'}}>
            <Icon n={ok?'check':icon} sz={16} col={ok?T.green:T.mid} style={{flexShrink:0}}/><span style={{fontSize:14,color:ok?T.ink:T.mid,fontFamily:C.P,lineHeight:1.3}}>{label}</span></div>)}
        </div>
      </div>
      <div style={{flexShrink:0,display:'flex',gap:10,padding:'14px 20px 16px',borderTop:`1px solid ${T.line}`}}>
        <Btn full style={{flex:1,minWidth:0}} onClick={onClose}>Close</Btn>
        <Btn primary full style={{flex:1,minWidth:0}} onClick={onQuiz}>Take a quiz</Btn>
      </div>
    </div>
  </div>;
}

/* The tour of a big release (WhatsNew.tour, Carey, 30 Dec 2026: show off what 2.0 added, and let them skip it): one
   feature a slide over the whole screen, on the dark stage in their own colours. A picture drawn in code, a headline and
   two lines; Skip is always in the corner, a swipe or Next moves on, a slide's own button opens what it's about. Its
   display type has set sizes (px strings); the words scroll if the reader's text size outgrows the space. */
const _TOUR_CSS=`@keyframes tourIn{from{opacity:0;transform:translateX(var(--tour-from,24px))}to{opacity:1;transform:none}}.tour-phone{box-sizing:border-box;padding:7px;border-radius:38px;background:#1B1A1D;box-shadow:0 0 0 1px rgba(255,255,255,.28),0 30px 70px rgba(0,0,0,.6)}.tour-screen{position:relative;width:100%;height:100%;border-radius:31px;overflow:hidden;background:#000}.tour-island{position:absolute;top:2.2%;left:50%;width:28%;height:2.6%;margin-left:-14%;border-radius:12px;background:#000}`;
/* A slide's picture: the app's real screens (whatsnew/*.jpg, taken by scripts/tour-shots.mjs for the sample drinker) in a
   drawn phone as large as the slide allows. The phone runs on under the words and fades out, since the top of a screen is
   where it says what it is. With labels (Before, Now) it opens on the first and wipes across to the second, and the two
   cells over it switch by hand; without, its screens turn by themselves. Its corners come from a class, since _h squares
   every inline radius. */
function _TourPhone({shots,labels,alt}){ const ref=React.useRef(null), [box,setBox]=React.useState(null), still=!Motion.on(), n=shots.length, [at,setAt]=React.useState(still&&labels?n-1:0), [auto,setAuto]=React.useState(!still);
  React.useLayoutEffect(()=>{ const el=ref.current; if(!el) return; const m=()=>setBox({w:el.clientWidth,h:el.clientHeight}); m(); if(typeof ResizeObserver==='undefined') return; const ro=new ResizeObserver(m); ro.observe(el); return()=>ro.disconnect(); },[]);
  React.useEffect(()=>{ if(!auto||n<2) return; if(labels){ const t=setTimeout(()=>setAt(n-1),1100); return()=>clearTimeout(t); } const t=setInterval(()=>setAt(x=>(x+1)%n),3200); return()=>clearInterval(t); },[auto,n]);
  const pick=v=>{ setAuto(false); setAt(v); Motion.tick('light'); }, dim='rgba(255,255,255,0.3)';
  const W=box?Math.round(Math.min(box.w*0.72,300)):0, H=Math.round(W*932/430), cell=on=>({flex:1,textAlign:'center',padding:'8px 0',fontSize:'11px',fontWeight:500,letterSpacing:'0.16em',textTransform:'uppercase',fontFamily:C.P,cursor:'pointer',color:on?'#0B0708':'rgba(255,255,255,0.8)',background:on?'#fff':'transparent'});
  return <div ref={ref} style={{alignSelf:'stretch',flex:1,minWidth:0,position:'relative',overflow:'hidden',WebkitMaskImage:'linear-gradient(#000 80%, transparent)',maskImage:'linear-gradient(#000 80%, transparent)'}}>
    {W>0&&<div style={{position:'absolute',left:'50%',top:0,width:W,marginLeft:-W/2}}>
      {labels&&<div data-testid="tour-pick" role="tablist" aria-label={alt} style={{display:'flex',width:170,margin:'0 auto 12px',border:`1px solid ${dim}`}}>
        {labels.map((l,k)=><div key={l} role="tab" aria-selected={at===k} data-testid={`tour-pick-${k}`} onClick={()=>pick(k)} style={cell(at===k)}>{l}</div>)}</div>}
      <div className="tour-phone" data-testid="tour-phone" role="img" aria-label={labels?`${alt}: ${labels[at]}`:alt} style={{width:W,height:H}}>
        <div className="tour-screen">
          {shots.map((x,k)=><div key={x} data-testid={`tour-shot-${x}`} data-on={k<=at&&(labels||k===at)?'1':'0'} style={{position:'absolute',inset:0,backgroundImage:`url(whatsnew/${x}.jpg)`,backgroundSize:'100% auto',backgroundPosition:'top',backgroundRepeat:'no-repeat',
            ...(labels?{clipPath:k<=at?'inset(0 0 0 0)':'inset(0 0 0 100%)',transition:still?'none':'clip-path .9s cubic-bezier(.6,0,.2,1)'}:{opacity:k===at?1:0,transition:still?'none':'opacity .7s ease'})}}/>)}
          <span aria-hidden="true" className="tour-island"/>
        </div></div>
    </div>}</div>; }
function WhatsNewTour({slides,version,onOpen,onClose}){ const T=_DECK_DARK;
  const [i,setI]=React.useState(0), [dir,setDir]=React.useState(1), n=slides.length, s=slides[Math.min(i,n-1)], last=i>=n-1, x0=React.useRef(null);
  const go=d=>{ const to=Math.max(0,Math.min(n-1,i+d)); if(to===i) return; Motion.tick('light'); setDir(d); setI(to); };
  React.useEffect(()=>{ const k=e=>{ if(e.key==='ArrowRight') go(1); else if(e.key==='ArrowLeft') go(-1); else if(e.key==='Escape') onClose(); }; window.addEventListener('keydown',k); return()=>window.removeEventListener('keydown',k); });
  const major=String(version||'').replace(/\.0$/,''), still=!Motion.on();
  // Every picture is fetched as the tour opens, so a slide never arrives blank.
  React.useEffect(()=>{ slides.forEach(x=>(x.shots||[]).forEach(f=>{ try{ new Image().src=`whatsnew/${f}.jpg`; }catch(e){} })); },[]);
  let sig=null; try{ sig=Signature.mine(); }catch(e){}
  const btn=(primary)=>({flex:1,minWidth:0,height:54,display:'flex',alignItems:'center',justifyContent:'center',boxSizing:'border-box',border:`1px solid ${primary?'rgba(255,255,255,0.85)':'rgba(255,255,255,0.32)'}`,color:'#fff',fontSize:'13px',fontWeight:500,letterSpacing:'0.14em',textTransform:'uppercase',fontFamily:C.P,cursor:'pointer',padding:'0 10px',textAlign:'center'});
  return <DeckTheme.Provider value={_DECK_DARK}><div data-testid="whats-new" data-tour="1" role="dialog" aria-modal="true" aria-label={`What's new in Vinterest ${major}`}
    onPointerDown={e=>{ x0.current=e.clientX; }} onPointerCancel={()=>{ x0.current=null; }} onPointerUp={e=>{ const d=x0.current==null?0:e.clientX-x0.current; x0.current=null; if(Math.abs(d)>48) go(d<0?1:-1); }}
    style={{position:'absolute',inset:0,zIndex:450,background:'#0B0708',color:'#fff',fontFamily:C.P,overflow:'hidden',touchAction:'pan-y',display:'flex',flexDirection:'column',padding:'calc(env(safe-area-inset-top) + 18px) 24px calc(env(safe-area-inset-bottom) + 22px)',boxSizing:'border-box'}}>
    <style>{_TOUR_CSS}</style>
    {sig&&<div aria-hidden="true" style={{position:'absolute',inset:0,opacity:0.85}}><SignatureStage full sig={sig}/></div>}
    <div style={{position:'relative',display:'flex',alignItems:'center',justifyContent:'space-between',gap:12}}>
      <span style={{fontSize:'13px',fontWeight:500,letterSpacing:'0.16em',textTransform:'uppercase'}}>New in Vinterest {major}</span>
      <span role="button" data-testid="tour-skip" onClick={onClose} style={{fontSize:'13px',fontWeight:500,letterSpacing:'0.16em',textTransform:'uppercase',padding:'8px 0 8px 14px',cursor:'pointer',color:'rgba(255,255,255,0.8)'}}>Skip</span>
    </div>
    <div data-testid="tour-dots" style={{position:'relative',display:'flex',gap:5,marginTop:12}}>{slides.map((x,k)=><span key={k} role="button" aria-label={`${k+1} of ${n}: ${x.title}`} aria-current={k===i||undefined} onClick={()=>{ setDir(k>i?1:-1); setI(k); }} style={{flex:1,padding:'8px 0',cursor:'pointer'}}><span style={{display:'block',height:2,background:k<=i?'#fff':'rgba(255,255,255,0.25)'}}/></span>)}</div>
    <div key={i} data-testid="tour-slide" style={{position:'relative',flex:1,minHeight:0,display:'flex',flexDirection:'column','--tour-from':`${dir*28}px`,animation:still?'none':'tourIn .38s cubic-bezier(.2,.7,.2,1) both'}}>
      {s.art==='intro'?<div style={{flex:1,minHeight:0,overflowY:'auto',display:'flex',flexDirection:'column',justifyContent:'center'}}>
        <div style={{fontSize:'22px',fontWeight:300,color:'rgba(255,255,255,0.86)'}}>{s.kicker}</div>
        <h1 style={{margin:'6px 0 0',fontSize:'58px',lineHeight:1,fontWeight:200,letterSpacing:'-0.04em'}}>{s.title}</h1>
        <p style={{margin:'18px 0 0',fontSize:17,lineHeight:1.45,fontWeight:300,color:'rgba(255,255,255,0.86)'}}>{s.text}</p>
        <div style={{display:'flex',flexWrap:'wrap',gap:8,marginTop:22}}>{(s.chips||[]).map((c,k)=><span key={c} role="button" onClick={()=>{ setDir(1); setI(Math.min(n-1,k+1)); }} style={{fontSize:'12px',fontWeight:500,letterSpacing:'0.12em',textTransform:'uppercase',border:'1px solid rgba(255,255,255,0.4)',padding:'9px 12px',cursor:'pointer'}}>{c}</span>)}</div>
      </div>:<React.Fragment>
      <div style={{flex:'4 1 0',minHeight:150,display:'flex',alignItems:'center',justifyContent:'center',padding:'14px 0 0',boxSizing:'border-box'}}>{s.shots&&<_TourPhone key={i} shots={s.shots} labels={s.labels} alt={s.alt||s.title}/>}</div>
      <div style={{flex:'0 1 auto',minHeight:0,overflowY:'auto'}}>
        {s.kicker&&<div style={{fontSize:'12px',fontWeight:500,letterSpacing:'0.16em',textTransform:'uppercase',color:T.lift(C.cr),marginBottom:8}}>{s.kicker}</div>}
        <h1 style={{margin:0,fontSize:'38px',lineHeight:1.05,fontWeight:200,letterSpacing:'-0.03em'}}>{s.title}</h1>
        {s.text&&<p style={{margin:'14px 0 0',fontSize:17,lineHeight:1.45,fontWeight:300,color:'rgba(255,255,255,0.86)'}}>{s.text}</p>}
        {s.points&&<div data-testid="tour-points" style={{marginTop:12}}>{s.points.map((x,k)=><p key={k} style={{margin:0,padding:'9px 0',borderTop:'1px solid rgba(255,255,255,0.16)',fontSize:16,lineHeight:1.35,fontWeight:300,color:'rgba(255,255,255,0.9)'}}>{x}</p>)}</div>}
      </div></React.Fragment>}
    </div>
    <div style={{position:'relative',display:'flex',gap:10,marginTop:22}}>
      {s.open&&<div role="button" data-testid="whats-new-open" onClick={()=>onOpen(s.open)} style={btn(false)}>{s.open.label||'Show me'}</div>}
      <div role="button" data-testid={last?'whats-new-done':'tour-next'} onClick={last?onClose:()=>go(1)} style={btn(true)}>{last?'Start exploring':'Next'}</div>
    </div>
  </div></DeckTheme.Provider>;
}

/* What's new (WhatsNew in pwa-whatsnew.js): a sheet over a calm screen, once, on the first open of
   a new version. Always the dark stage, like the moment cards. Each item can open what it's about
   (Show me); Got it, the backdrop or an item's button marks the version seen. */
function WhatsNewSheet({items,version,onOpen,onClose}){
  const reduce=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pink='#E05A74';
  return <div data-testid="whats-new" role="dialog" aria-modal="true" aria-label={`What's new in Vinterest ${version}`}
    style={{position:'absolute',inset:0,zIndex:400,display:'flex',flexDirection:'column',justifyContent:'flex-end'}}>
    <style>{`@keyframes wnFade{from{opacity:0}to{opacity:1}}@keyframes wnUp{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}`}</style>
    <div onClick={onClose} style={{position:'absolute',inset:0,background:'rgba(0,0,0,0.62)',animation:reduce?'none':'wnFade .3s ease both'}}/>
    <div style={{position:'relative',maxHeight:'88%',display:'flex',flexDirection:'column',overflow:'hidden',background:'#141416',borderTop:'1px solid rgba(255,255,255,0.12)',borderRadius:'24px 24px 0 0',
      boxShadow:'0 -20px 60px rgba(0,0,0,0.5)',animation:reduce?'none':'wnUp .45s cubic-bezier(.2,.7,.2,1) both'}}>
      <div aria-hidden="true" style={{position:'absolute',top:-60,left:0,right:0,height:220,background:`radial-gradient(ellipse at 50% 0%, rgba(224,90,116,0.28), transparent 70%)`,pointerEvents:'none'}}/>
      <div style={{position:'relative',flex:1,minHeight:0,overflowY:'auto',padding:'10px 20px 4px'}}>
        <div style={{width:40,height:4,borderRadius:2,background:'rgba(255,255,255,0.2)',margin:'0 auto 18px'}}/>
        <div style={{fontSize:13,fontWeight:700,color:pink,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'}}>New in Vinterest {version}</div>
        <div style={{fontSize:26,fontWeight:800,color:'#fff',fontFamily:C.P,lineHeight:1.15,margin:'6px 0 16px'}}>Here's what's changed.</div>
        <div style={{display:'flex',flexDirection:'column'}}>
          {items.map((it,i)=><div key={i} data-testid="whats-new-item" style={{display:'flex',gap:14,padding:'16px 0',borderTop:'1px solid rgba(255,255,255,0.16)',
            animation:reduce?'none':`wnUp .45s cubic-bezier(.2,.7,.2,1) ${0.15+i*0.08}s both`}}>
            <Icon n={it.icon||'star'} sz={20} col={pink} style={{flexShrink:0,marginTop:3}}/>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:20,fontWeight:300,color:'#fff',fontFamily:C.P,lineHeight:1.25}}>{it.title}</div>
              <div style={{fontSize:14,color:'rgba(255,255,255,0.72)',fontFamily:C.P,lineHeight:1.5,marginTop:3}}>{it.text}</div>
              {it.open&&<div role="button" data-testid="whats-new-open" onClick={()=>onOpen(it.open)} style={{display:'inline-block',marginTop:8,fontSize:14,fontWeight:700,color:pink,fontFamily:C.P,cursor:'pointer'}}>{it.open.label||'Show me'} →</div>}
            </div>
          </div>)}
        </div>
      </div>
      {/* Outside the scrolling list, so it's in reach however long the list or large the text. */}
      <div style={{position:'relative',flexShrink:0,padding:'12px 20px calc(env(safe-area-inset-bottom) + 16px)',borderTop:'1px solid rgba(255,255,255,0.08)'}}>
        <div role="button" data-testid="whats-new-done" onClick={onClose} style={{padding:'15px',border:'1px solid rgba(255,255,255,0.85)',textAlign:'center',cursor:'pointer'}}>
          <span style={{fontSize:13,fontWeight:500,letterSpacing:'0.16em',textTransform:'uppercase',color:'#fff',fontFamily:C.P}}>Got it</span>
        </div>
      </div>
    </div>
  </div>;
}
