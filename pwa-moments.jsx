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
