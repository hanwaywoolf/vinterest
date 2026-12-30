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
const _TOUR_CSS=`@keyframes tourIn{from{opacity:0;transform:translateX(var(--tour-from,24px))}to{opacity:1;transform:none}}@keyframes tourBar{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}@keyframes tourDraw{from{stroke-dashoffset:var(--len)}to{stroke-dashoffset:var(--to)}}`;
function _TourArt({art}){ const T=useTheme(), ink='#fff', dim='rgba(255,255,255,0.3)', cap={fontSize:'11px',fontWeight:500,letterSpacing:'0.14em',textTransform:'uppercase',color:'rgba(255,255,255,0.7)',fontFamily:C.P};
  const still=!Motion.on(), col=k=>T.lift((typeof _TYPE_COLORS!=='undefined'&&_TYPE_COLORS[k])||C.cr);
  if(art==='look'){ let sig=null; try{ sig=Signature.css(Signature.mine()); }catch(e){}
    const looks=[['Signature',sig?`${sig}, #0B0708`:'linear-gradient(140deg,#8B1A2F,#5B2A6E 60%,#C46A2B)','#fff'],['Dark & neon','#0B0708','#fff'],['Paper white','#FBF8F3','#1A1416']];
    return <div style={{display:'flex',gap:12,alignItems:'flex-end'}}>{looks.map(([n,bg,fg],i)=><div key={n} style={{width:i?84:104,textAlign:'center'}}>
      <div style={{height:i?130:160,background:bg,border:`1px solid ${dim}`,padding:10,boxSizing:'border-box',display:'flex',flexDirection:'column',justifyContent:'space-between',textAlign:'left'}}>
        <div style={{fontSize:'22px',fontWeight:200,color:fg,fontFamily:C.P,lineHeight:1}}>Aa</div>
        <div><div style={{height:2,background:fg,opacity:0.8,width:'70%'}}/><div style={{height:2,background:fg,opacity:0.35,width:'45%',marginTop:6}}/></div>
      </div><div style={{...cap,marginTop:8}}>{n}</div></div>)}</div>; }
  if(art==='cellar'){ const rack=['red','white','red','','red','sparkling','','red','white','rose','red',''];
    return <div style={{textAlign:'center'}}><div style={{display:'grid',gridTemplateColumns:'repeat(4,46px)',gap:10,justifyContent:'center'}}>{rack.map((k,i)=><div key={i} style={{width:46,height:46,borderRadius:23,boxSizing:'border-box',border:`1px solid ${k?col(k):dim}`,background:k?_alpha(col(k),i===4?0.9:0.28):'transparent',boxShadow:i===4?`0 0 0 4px ${_alpha(col('red'),0.25)}`:'none'}}/>)}</div>
      <div style={{...cap,marginTop:14,color:ink}}>Open tonight</div></div>; }
  if(art==='podglass'){ const bars=[.4,.7,.5,.9,.6,1,.45,.8,.55,.95,.5,.75,.4,.85,.6,.7,.45,.9,.5,.65];
    return <div style={{display:'flex',alignItems:'center',gap:18}}>
      <div style={{width:76,height:76,borderRadius:38,border:`1px solid ${ink}`,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}><div style={{width:0,height:0,borderLeft:`22px solid ${ink}`,borderTop:'14px solid transparent',borderBottom:'14px solid transparent',marginLeft:6}}/></div>
      <div style={{display:'flex',alignItems:'center',gap:4,height:84}}>{bars.map((b,i)=><span key={i} style={{width:3,height:`${b*100}%`,background:T.lift(C.cr),transformOrigin:'center',animation:still?'none':`tourBar ${0.9+(i%5)*0.17}s ease-in-out ${i*0.06}s infinite`}}/>)}</div></div>; }
  if(art==='courses'){ const rows=[['France',5,3],['Italy',5,1],['Spain',4,0]];
    return <div style={{width:250}}>{rows.map(([c,n,v],i)=><div key={c} style={{display:'flex',alignItems:'center',gap:12,padding:'12px 0',borderTop:i?`1px solid ${dim}`:'none'}}>
      <Flag country={c} size={26}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:'18px',fontWeight:300,color:ink,fontFamily:C.P,marginBottom:7}}>{c}</div><SegMeter n={n} val={v} col={C.cr}/></div></div>)}
      <div style={{...cap,marginTop:10,textAlign:'center',border:`1px solid ${dim}`,padding:'8px 0'}}>Certificate · passed</div></div>; }
  if(art==='month'){ let r=null; try{ r=TasteMonth.report(TasteMonth.latest()); }catch(e){}
    if(r&&r.avg!=null){ const fs=[[r.bottles,'bottles'],[r.avg,'average'],...(r.news.length?[[r.news.length,'new to you']]:[])];
      return <div style={{textAlign:'center'}}><div style={{...cap,marginBottom:14,color:ink}}>Your {r.month}</div><div style={{display:'flex',gap:26,justifyContent:'center'}}>{fs.map(([v,l])=><div key={l}><div style={{fontSize:'52px',fontWeight:200,color:ink,fontFamily:C.P,lineHeight:1,letterSpacing:'-0.04em'}}>{v}</div><div style={{...cap,marginTop:8}}>{l}</div></div>)}</div></div>; }
    const hs=[.35,.5,.42,.66,.58,.9];
    return <div style={{display:'flex',alignItems:'flex-end',gap:12,height:150}}>{hs.map((h,i)=><div key={i} style={{width:26,height:`${h*100}%`,background:i===5?T.lift(C.cr):'rgba(255,255,255,0.22)'}}/>)}</div>; }
  // match: one ring, three ways in
  const R=62, len=2*Math.PI*R;
  return <div style={{textAlign:'center'}}><div style={{position:'relative',width:150,height:150,margin:'0 auto'}}>
    <svg viewBox="0 0 150 150" width="150" height="150" aria-hidden="true"><circle cx="75" cy="75" r={R} fill="none" stroke={dim} strokeWidth="2"/>
      <circle cx="75" cy="75" r={R} fill="none" stroke={T.green} strokeWidth="2.5" strokeLinecap="round" transform="rotate(-90 75 75)" strokeDasharray={len} style={{'--len':len,'--to':len*0.09,strokeDashoffset:len*0.09,animation:still?'none':'tourDraw 1.1s cubic-bezier(.2,.7,.2,1) .15s backwards'}}/></svg>
    <div style={{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center',fontSize:'40px',fontWeight:200,color:ink,fontFamily:C.P,letterSpacing:'-0.03em'}}>91<span style={{fontSize:'18px',marginLeft:2}}>%</span></div></div>
    <div style={{display:'flex',gap:8,justifyContent:'center',marginTop:16}}>{['Label','Shelf','List'].map(x=><span key={x} style={{...cap,border:`1px solid ${dim}`,padding:'7px 12px'}}>{x}</span>)}</div></div>;
}
function WhatsNewTour({slides,version,onOpen,onClose}){
  const [i,setI]=React.useState(0), [dir,setDir]=React.useState(1), n=slides.length, s=slides[Math.min(i,n-1)], last=i>=n-1, x0=React.useRef(null);
  const go=d=>{ const to=Math.max(0,Math.min(n-1,i+d)); if(to===i) return; Motion.tick('light'); setDir(d); setI(to); };
  React.useEffect(()=>{ const k=e=>{ if(e.key==='ArrowRight') go(1); else if(e.key==='ArrowLeft') go(-1); else if(e.key==='Escape') onClose(); }; window.addEventListener('keydown',k); return()=>window.removeEventListener('keydown',k); });
  const major=String(version||'').replace(/\.0$/,''), still=!Motion.on();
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
      <div aria-hidden="true" style={{flex:'1 1 0',minHeight:170,display:'flex',alignItems:'center',justifyContent:'center'}}><_TourArt art={s.art}/></div>
      <div style={{flex:'0 1 auto',minHeight:0,overflowY:'auto'}}>
        <h1 style={{margin:0,fontSize:'40px',lineHeight:1.05,fontWeight:200,letterSpacing:'-0.03em'}}>{s.title}</h1>
        <p style={{margin:'14px 0 0',fontSize:17,lineHeight:1.45,fontWeight:300,color:'rgba(255,255,255,0.86)'}}>{s.text}</p>
      </div>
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
