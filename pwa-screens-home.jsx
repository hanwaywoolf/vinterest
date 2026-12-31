/* Vinterest PWA — Home screen */

/* Opens a learning item from Home (Up next, Vinny's "Learn more"): an article, guide, beginner
   article, quiz or Mastery step. */
function _openLearn(item,nav,showPro){
  if(!item) return;
  const quiz=cfg=>{ Handoff.quiz.set(cfg); nav('quiz'); };
  if(item.kind==='scan') return nav('camera');
  if(item.kind==='match'){ if(item.unrated){ Handoff.myWinesView.set({type:item.type,status:'unrated'}); return nav('mywines'); } return nav('camera'); }
  if(item.kind==='pro') return showPro&&showPro(item.feature);
  if(item.kind==='article'){ Handoff.genArticle.set(item.stub); return nav('gen-article'); }
  if(item.kind==='guide'){ Handoff.guide.set(item.guide); return nav('guide'); }
  if(item.kind==='onramp'){ Handoff.onRampIdx.set(String(item.idx)); return nav('article'); }
  if(item.kind==='region') return RegionQuizBank.load(item.region,()=>quiz({mode:'region',region:item.region}));
  if(item.kind==='grape') return getGrapeQuiz(item.grape,qs=>{ if(qs&&qs.length) quiz({mode:'grape',grape:item.grape,questions:qs}); else nav('learn'); });
  if(item.kind==='mastery'){ const n=item.next||{}; if(n.region) return _openLearn({kind:'region',region:n.region},nav,showPro); if(n.grape) return _openLearn({kind:'grape',grape:n.grape},nav,showPro); if(n.quiz) return quiz(n.quiz); if(n.article) return _openLearn({kind:'article',stub:n.article},nav,showPro); if(n.guide){ Handoff.guide.set(n.guide); return nav('guide'); } return nav(n.nav||'learn'); }
  nav('learn');
}

/* Ask Vinny: the wine guide at the top of Home (logic and prompt: Vinny, pwa-vinny.js). Knows
   the user's WineDNA, takes a follow-up, and ends each answer with a "Learn more" link. A
   suggestion tapped fills the box; nothing is sent until they press the arrow. */
function WineChatWidget({wines,nav,showPro}){
  const wideBar=useWide(); // on an iPad the bar is far wider than a phone's, so its text can be larger
  const [q,setQ]=React.useState('');
  const [turns,setTurns]=React.useState([]); // [{q,a,link,err}]
  const [asking,setAsking]=React.useState(false);
  const [focused,setFocused]=React.useState(false);
  const inputRef=React.useRef(null);
  const sugRef=React.useRef(null);
  // A suggestion longer than the bar slides left so its latest words stay in view. It is moved by a
  // margin on the text, never by scrolling the box: a scrolled box under the typing text left a
  // faint second copy of the suggestion behind it on Android (Carey, 28 Dec 2026).
  const sugText=React.useRef(null);
  React.useLayoutEffect(()=>{ const box=sugRef.current, t=sugText.current; if(!box||!t) return;
    t.style.marginLeft='0px'; const over=t.offsetWidth-box.clientWidth; t.style.marginLeft=over>0?`-${over}px`:'0px'; });
  const prompts=React.useMemo(()=>[...Vinny.suggestions(wines)].sort(()=>Math.random()-0.5).slice(0,3),[wines?.length]);
  const [pIdx,setPIdx]=React.useState(0);
  const [typed,setTyped]=React.useState('');
  const [tPhase,setTPhase]=React.useState('typing');
  const [exhausted,setExhausted]=React.useState(false);
  const open=turns.length>0||asking;
  const idle=!open&&!q&&!focused&&!exhausted;

  React.useEffect(()=>{
    if(!idle) return;
    const current=prompts[pIdx]||'';
    let timer;
    if(tPhase==='typing'){
      if(typed.length<current.length) timer=setTimeout(()=>setTyped(current.slice(0,typed.length+1)),32);
      else timer=setTimeout(()=>setTPhase('deleting'),1700);
    } else {
      if(typed.length>0) timer=setTimeout(()=>setTyped(''),120);
      else if(pIdx+1<prompts.length){setPIdx(i=>i+1);setTPhase('typing');}
      else setExhausted(true);
    }
    return()=>clearTimeout(timer);
  },[idle,typed,tPhase,pIdx,prompts]);

  // A suggestion (or recent question) filled in is theirs to send or to clear: the first
  // backspace on it, untouched, empties the box. Anything they type makes it their own text.
  const filled=React.useRef(null);
  function fill(text){ setQ(text); filled.current=text; setExhausted(true);
    // Cursor to the end once the box shows it, but only while it still holds just the suggestion:
    // on a slow phone this can run after they've started typing, and moving the cursor then
    // would drop their next letters into the middle ("lamb?igh ton").
    setTimeout(()=>{ const el=inputRef.current; if(el&&el.value===text){ el.focus(); el.setSelectionRange(text.length,text.length); } },0); }
  // Caught on the key itself: a backspace with the cursor at the start deletes nothing, so
  // onChange alone would miss it.
  function onKey(e){ if(e.key==='Backspace'&&filled.current&&q===filled.current){ e.preventDefault(); filled.current=null; setQ(''); } }
  function onType(v){
    if(filled.current&&q===filled.current&&v.length<q.length){ filled.current=null; setQ(''); return; }
    filled.current=null; setQ(v);
  }
  function clearQ(){ filled.current=null; setQ(''); inputRef.current&&inputRef.current.focus(); }
  function doAsk(question){
    if(!question||asking) return;
    filled.current=null;
    Vinny.remember(question);
    setAsking(true); setQ('');
    const prev=turns;
    setTurns(t=>[...t,{q:question,a:''}].slice(-3));
    Vinny.ask(question,prev,wines)
      .then(a=>setTurns(t=>t.map((x,i)=>i===t.length-1?{...x,a,link:Vinny.learnLink(question,a)}:x)))
      .catch(()=>setTurns(t=>t.map((x,i)=>i===t.length-1?{...x,err:true}:x)))
      .finally(()=>setAsking(false));
  }
  const recent=focused&&!q&&!open?Vinny.recent().slice(0,3):[];

  return(
    <div style={{margin:'0 16px 4px'}}>
      <VinnyBar onSubmit={()=>doAsk(q.trim())} hasText={!!q} canSend={!asking&&!!q.trim()} lit={!!q.trim()} onClear={clearQ} field={<>
          <input ref={inputRef} value={q} onChange={e=>onType(e.target.value)} onKeyDown={onKey} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} aria-label="Ask Vinny"
            placeholder={idle?'':open?'Ask a follow-up…':'Ask Vinny about wine…'} style={{position:'absolute',inset:0,width:'100%',border:'none',outline:'none',background:'transparent',opacity:idle?0:1,fontSize:wideBar?19:16,fontFamily:C.P,color:_vinnyPaper()?C.ink:'#fff'}}/>
          {idle&&(
            <div ref={sugRef} onClick={()=>fill(prompts[pIdx])} data-testid="vinny-suggestion" style={{position:'absolute',inset:0,display:'flex',alignItems:'center',overflow:'hidden',cursor:'text'}}>
              {/* The suggestion types at the bar's own size; one longer than the bar slides left
                  as it goes so the caret and the latest words stay in view (sugRef), never cut. */}
              <span ref={sugText} style={{flexShrink:0,fontSize:wideBar?'19px':'16px',color:_vinnyPaper()?C.mid:'rgba(255,255,255,0.75)',fontFamily:C.P,whiteSpace:'nowrap',paddingRight:8}}>{typed}<span style={{display:'inline-block',width:1.5,height:15,background:_vinnyPaper()?C.mid:'rgba(255,255,255,0.75)',marginLeft:2,verticalAlign:'-2px',animation:'homeCaret 0.9s step-end infinite'}}/></span>
            </div>
          )}
      </>}/>
      {recent.length>0&&<div style={{display:'flex',gap:6,flexWrap:'wrap',marginTop:8}}>
        {recent.map(r=><div key={r} onMouseDown={e=>{e.preventDefault();fill(r);}} role="button" style={{padding:'6px 11px',borderRadius:999,background:_vinnyPaper()?C.white:'rgba(255,255,255,0.07)',border:`1px solid ${_vinnyPaper()?C.line:'rgba(255,255,255,0.14)'}`,fontSize:13,color:_vinnyPaper()?C.ink:'rgba(255,255,255,0.86)',fontFamily:C.P,cursor:'pointer',maxWidth:'100%',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{r}</div>)}
      </div>}
      {open&&<VinnyAnswers turns={turns} onClose={()=>setTurns([])} onLink={l=>_openLearn(l,nav,showPro)}/>}
    </div>
  );
}

/* Paper white draws Vinny's bar and answers on paper; every dark stage keeps them dark. */
function _vinnyPaper(){ try{ return Signature.active&&Signature.light; }catch(e){ return false; } }

/* The Ask Vinny bar: Vinny's V, the field, a clear button once there's text, and the send arrow
   (crimson when there's something to send). Also the welcome slides' preview (flow-welcome.jsx),
   where the field is the question typing itself and nothing can be tapped. */
function VinnyBar({field,hasText,canSend,lit=canSend,onSubmit,onClear}){ const P=_vinnyPaper();
  return <form onSubmit={e=>{e.preventDefault(); if(onSubmit) onSubmit();}} style={{display:'flex',alignItems:'center',gap:10,background:P?C.white:'#1C1C1F',border:`1px solid ${P?C.line:'rgba(255,255,255,0.14)'}`,borderRadius:24,padding:'6px 6px 6px 6px'}}>
    <div aria-hidden="true" style={{width:34,height:34,borderRadius:17,background:C.cr,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
      <span style={{fontSize:16,fontWeight:800,color:'#fff',fontFamily:C.P}}>V</span>
    </div>
    <div style={{flex:1,minWidth:0,position:'relative',height:22}}>
      {field}
    </div>
    {hasText&&<button type="button" onClick={onClear} aria-label="Clear" style={{width:26,height:26,borderRadius:13,border:'none',background:P?C.line:'rgba(255,255,255,0.14)',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',padding:0}}>
      <svg width="10" height="10" viewBox="0 0 20 20"><path d="M4 4l12 12M16 4L4 16" stroke={P?C.ink:"#fff"} strokeWidth="2.2" strokeLinecap="round"/></svg>
    </button>}
    <button type="submit" disabled={!canSend} aria-label="Ask" style={{width:38,height:38,borderRadius:19,border:'none',background:lit?C.cr:P?'rgba(0,0,0,0.12)':'rgba(255,255,255,0.18)',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',cursor:canSend?'pointer':'default',padding:0,transition:'background .2s'}}>
      <svg width="16" height="16" viewBox="0 0 20 20"><path d="M3 10h13M10 4l6.5 6L10 16" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>
    </button>
  </form>;
}

/* Vinny's answers under the box: each question and its answer, with a "Learn more" link on the
   last. Also the welcome slides' preview (flow-welcome.jsx), with no close button or link. */
function VinnyAnswers({turns,onClose,onLink,ground}){ // ground: a solid one, for a picture with a screen behind it
  const P=_vinnyPaper(), W=a=>P?`rgba(26,20,22,${Math.min(1,a+0.15)})`:`rgba(255,255,255,${a})`;
  return <div data-testid="vinny-answers" style={{padding:ground?'14px 14px 16px':'14px 4px 4px',marginTop:10,position:'relative',background:ground||'transparent',borderTop:`1px solid ${P?C.line:'rgba(255,255,255,0.2)'}`,display:'flex',flexDirection:'column',gap:14}}>
    {onClose&&<div role="button" aria-label="Close" onClick={onClose} style={{position:'absolute',top:10,right:10,width:24,height:24,borderRadius:12,background:W(0.12),display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}>
      <svg width="11" height="11" viewBox="0 0 20 20"><path d="M4 4l12 12M16 4L4 16" stroke={P?C.ink:"#fff"} strokeWidth="1.8" strokeLinecap="round"/></svg>
    </div>}
    <div style={{fontSize:12,fontWeight:700,color:W(0.45),fontFamily:C.P,textTransform:'uppercase',letterSpacing:'0.08em'}}>Vinny</div>
    {turns.map((t,i)=>(
      <div key={i} style={{display:'flex',flexDirection:'column',gap:6}}>
        <div style={{fontSize:14,fontWeight:600,color:W(0.55),fontFamily:C.P,paddingRight:24}}>{t.q}</div>
        {t.err?<div style={{fontSize:15,color:W(0.7),fontFamily:C.P}}>Couldn't get an answer. Try again.</div>
          :t.a?<div style={{fontSize:17,color:P?C.ink:'#fff',fontFamily:C.P,lineHeight:1.5}}>{t.a}</div>
          :<div style={{fontSize:15,color:W(0.7),fontFamily:C.P,fontStyle:'italic'}}>Thinking…</div>}
        {t.link&&onLink&&i===turns.length-1&&<div role="button" onClick={()=>onLink(t.link)} style={{alignSelf:'flex-start',display:'flex',alignItems:'center',gap:8,padding:'6px 0',cursor:'pointer'}}>
          <Icon n="book" sz={14} col={P?C.cr:"#fff"}/>
          <span style={{fontSize:14,fontWeight:700,color:P?C.cr:'#fff',fontFamily:C.P}}>Learn more: {t.link.label}</span>
        </div>}
      </div>
    ))}
  </div>;
}

/* Bottles waiting on the user: shelf checks to confirm ("Did you buy it?") and wines they've
   drunk or bought but not scored. Each score sharpens WineDNA and every match. */
/* A bottle they checked while shopping: did they buy it? Asked here in one card, since the answer
   decides whether it joins the path as a bottle to rate (the rest of what's waiting is the path's). */
function WaitingOnYou({onChange}){ const T=useTheme();
  const [v,setV]=React.useState(0);
  const ask=React.useMemo(()=>WineHistory.pending().toAsk[0],[v]);
  if(!ask) return null;
  const say=yes=>{ WineHistory.setBought(ask.name,ask.vintage,yes); setV(x=>x+1); onChange&&onChange(); };
  return <Flat>
    <div data-testid="home-ask" style={{fontSize:20,fontWeight:300,color:T.ink,fontFamily:C.P,lineHeight:1.25}}>Did you buy the <b>{ask.name}</b>{ask.vintage?` ${ask.vintage}`:''}?</div>
    <div style={{display:'flex',gap:8,marginTop:12}}>
      <Btn small primary onClick={()=>say(true)}>Yes, I bought it</Btn>
      <Btn small onClick={()=>say(false)}>No</Btn>
    </div>
  </Flat>;
}

/* Sign in to back up (Sync.offerBackup): once they have a few bottles on the phone. */
function BackupOffer({nav,count}){
  const [gone,setGone]=React.useState(false);
  if(gone) return null;
  return <Offer data={{no:'backup-dismiss'}} title={`Keep your ${count} wines safe`} cta="Sign in to back up"
    text="They're only on this phone right now. Sign in with your email and they're backed up, with your WineDNA and progress, ready on any phone."
    onGo={()=>{ Handoff.accountIntent.set('backup'); nav('account'); }} onNo={()=>{ Flags.dismissBackupOffer(); setGone(true); }}/>;
}

/* "A new version is out" (AppUpdate in pwa-update.js): the phone apps only, when the Worker's
   /config names a newer version in this store. "Not now" hides it until the next one; below the
   oldest supported version it stays, and says why. */
function UpdateOffer(){
  const [u,setU]=React.useState(()=>AppUpdate.offer());
  React.useEffect(()=>{ const h=()=>setU(AppUpdate.offer()); window.addEventListener('vinterest:update',h); return ()=>window.removeEventListener('vinterest:update',h); },[]);
  if(!u) return null;
  const store=Platform.name()==='ios'?'the App Store':'Google Play';
  return <Offer data={{box:'update-offer',go:'update-open',no:'update-dismiss'}} title={u.required?'Time to update Vinterest':`Vinterest ${u.latest} is out`} cta="Update"
    text={u.required?`This version is too old to keep working properly. Update in ${store}; your wines and progress stay as they are.`:(u.note||`Update in ${store} for the newest features and fixes. Your wines and progress stay as they are.`)}
    onGo={()=>AppUpdate.open(u.url)} onNo={u.required?null:()=>{ AppUpdate.dismiss(u.latest); setU(null); }}/>;
}

/* Home is "what next": Waiting on you, one Up next action and two more (LearnNext.home), the
   pieces written for them, their recent scans, their WineDNA at a glance with an Explore Next
   pick, and their knowledge (level, XP and the Mastery teaser). */
/* Home's headline: a turn of three to five things to do, each typed out quickly, held, then the
   next; the whole block is the tap, and the ticks under it pick one. Still screens (tests, reduced
   motion) show the first, whole. It is as tall as what it says: the
   untyped rest of a line is laid out unseen, so the block takes its height once as a turn begins
   and never grows while it types (Carey, 28 Dec 2026: no held gap under a short line). */
const HOME_TYPE_MS=26, HOME_HOLD_MS=3600;
function HomePrompts({items,onOpen}){ const T=useTheme();
  const live=Motion.on()&&items.length>0;
  const [i,setI]=React.useState(0), cur=items[Math.min(i,items.length-1)]||{head:'',sub:''};
  const [n,setN]=React.useState(live?0:cur.head.length);
  const keys=items.map(x=>x.key+x.head).join('|');
  React.useEffect(()=>{ setI(0); setN(live?0:(items[0]?items[0].head.length:0)); },[keys]);
  React.useEffect(()=>{ if(!live) return;
    if(n<cur.head.length){ const t=setTimeout(()=>setN(n+1),HOME_TYPE_MS); return ()=>clearTimeout(t); }
    if(items.length<2) return;
    const t=setTimeout(()=>{ setI((i+1)%items.length); setN(0); },HOME_HOLD_MS); return ()=>clearTimeout(t);
  },[n,i,live,keys]);
  const done=n>=cur.head.length, can=!!(cur.step||cur.go);
  return <div data-testid="home-headline" data-prompt={cur.key} role={can?'button':undefined} tabIndex={can?0:undefined} onClick={can?()=>onOpen(cur):undefined} style={{cursor:can?'pointer':'default'}}>
    <h2 aria-label={cur.head} style={{margin:0,fontSize:32,fontWeight:700,color:T.ink,fontFamily:C.P,lineHeight:1.1,letterSpacing:'-0.02em'}}>{cur.head.slice(0,n)}{live&&!done&&<span aria-hidden="true" style={{display:'inline-block',width:2,height:'0.9em',marginLeft:3,background:T.lift(C.cr),verticalAlign:'-0.08em'}}/>}{live&&!done&&<span aria-hidden="true" style={{visibility:'hidden'}}>{cur.head.slice(n)}</span>}</h2>
    <div data-testid="home-prompt-sub" style={{fontSize:17,color:T.ink2,fontFamily:C.P,marginTop:12,lineHeight:1.4,opacity:done?1:0,transition:'opacity .3s'}}>{cur.sub}</div>
    <div style={{display:'flex',alignItems:'center',gap:14,marginTop:12}}>
      {can&&<div data-testid="home-prompt-cta" style={{opacity:done?1:0.35,transition:'opacity .3s',minWidth:0}}><Btn primary small style={{whiteSpace:'nowrap'}} onClick={e=>{ if(e&&e.stopPropagation) e.stopPropagation(); onOpen(cur); }}>{`${cur.cta||'Open'} →`}</Btn></div>}
      {items.length>1&&<div data-testid="home-prompt-ticks" style={{display:'flex',gap:6,marginLeft:'auto',flexShrink:0}}>
        {items.map((x,k)=><span key={x.key} role="button" aria-label={x.head} onClick={e=>{ e.stopPropagation(); setI(k); setN(live?0:x.head.length); }} style={{width:18,padding:'10px 0',cursor:'pointer'}}><span style={{display:'block',height:2,background:k===i?T.lift(C.cr):T.line}}/></span>)}
      </div>}
    </div>
  </div>; }

/* Your WineDNA on Home: the type they drink most first, then every other type they have wines of, as
   WineDNA has a tab for each, in turn (Carey, 30 Dec 2026). One panel has gone before the next comes in: crossfaded, their words ran together. The panels are laid on top of each other, so the block is as
   tall as the tallest and nothing under it moves. A swipe or a tick picks one and stops the turning;
   a still screen (reduced motion, tests) stays on the first. The sommelier script is the shown type's. */
const HOME_TASTE_MS=5000;
function HomeTaste({types,nav,cap,script,children}){ const T=useTheme();
  const [at,setAt]=React.useState(0), [held,setHeld]=React.useState(false), n=types.length, i=Math.min(at,n-1), x0=React.useRef(null), swiped=React.useRef(false);
  React.useEffect(()=>{ if(held||n<2||!Motion.on()) return; const t=setTimeout(()=>setAt((i+1)%n),HOME_TASTE_MS); return ()=>clearTimeout(t); },[i,held,n]);
  const pick=k=>{ setHeld(true); setAt((k+n)%n); };
  const open=()=>{ if(swiped.current){ swiped.current=false; return; } UserPrefs.openDNA(types[i].key); nav('profile'); };
  const panel=(t,k)=>{ const p=t.prof, col=T.lift(t.col), on=k===i;
    const axes=(p.axes||[]).filter(a=>(!p.showAxis||p.showAxis(a))&&p.avg&&p.avg[a]!=null).slice(0,3);
    return <div key={t.key} data-testid="home-taste-type" data-type={t.key} data-on={on?'1':undefined} aria-hidden={on?undefined:true} style={{gridArea:'1 / 1',minWidth:0,opacity:on?1:0,visibility:on?'visible':'hidden',transition:!Motion.on()?'none':on?'opacity .35s ease .22s, visibility 0s .22s':'opacity .2s ease, visibility 0s .2s'}}>
      <div style={{...cap,marginTop:10,display:'flex',alignItems:'center',gap:6}}><span style={{width:8,height:8,borderRadius:4,background:col}}/>{t.tab}{t.best?` · best from ${t.best.name}`:''}</div>
      <div style={{fontSize:24,fontWeight:700,color:T.ink,fontFamily:C.P,lineHeight:1.15,letterSpacing:'-0.02em',marginTop:4}}>{t.personality||t.line}</div>
      {axes.length>0&&<div style={{display:'flex',flexDirection:'column',gap:8,marginTop:12}}>
        {axes.map(a=>{ const v=Math.max(0,Math.min(1,p.avg[a])), step=WineDNA.stepAt(v), word=(WineDNA.STEPS[a]||[])[step]||WineDNA.everyday(a,v);
          return <div key={a} style={{display:'flex',alignItems:'center',gap:10}}>
            <span style={{...cap,flex:'0 0 70px'}}>{(WineDNA.AXES[a]||{}).name||a}</span>
            <div aria-hidden="true" style={{flex:1,height:2,background:T.line,position:'relative'}}><div data-grow="" style={{position:'absolute',left:0,top:0,bottom:0,width:`${v*100}%`,background:col}}/><span style={{position:'absolute',left:`${v*100}%`,top:-4,width:10,height:10,borderRadius:5,marginLeft:-5,background:col}}/></div>
            <span style={{fontSize:13,color:T.ink,fontFamily:C.P,flex:'0 0 96px',textAlign:'right'}}>{word}</span>
          </div>; })}
      </div>}
    </div>; };
  return <>
    <div role="button" tabIndex={0} data-testid="home-taste" onClick={open} style={{padding:'16px 0 16px',cursor:'pointer',touchAction:'pan-y'}}
      onPointerDown={e=>{ x0.current=e.clientX; swiped.current=false; }} onPointerCancel={()=>{ x0.current=null; }}
      onPointerUp={e=>{ const d=x0.current==null?0:e.clientX-x0.current; x0.current=null; if(n>1&&Math.abs(d)>40){ swiped.current=true; pick(i+(d<0?1:-1)); } }}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline'}}>
        <span style={cap}>Your WineDNA</span>
        <span style={{fontSize:14,fontWeight:600,color:T.lift(C.cr),fontFamily:C.P}}>Open →</span>
      </div>
      <div style={{display:'grid'}}>{types.map(panel)}</div>
      {n>1&&<div data-testid="home-taste-ticks" style={{display:'flex',gap:6,marginTop:8}}>
        {types.map((t,k)=><span key={t.key} role="button" aria-label={`Your ${t.tab} WineDNA`} aria-pressed={k===i} onClick={e=>{ e.stopPropagation(); pick(k); }} style={{width:24,padding:'10px 0',cursor:'pointer'}}><span style={{display:'block',height:2,background:k===i?T.lift(t.col):T.line}}/></span>)}
      </div>}
    </div>
    {children}
    {script(types[i])}
  </>; }

const TRAVEL_BAR=28; // px
function HomeScreen({nav, showPro, isTablet}){
  const wide=useWide();
  const T=useTheme(); // the appearance picked on Profile (Settings.theme), through pwa-app.jsx
  const [travel,setTravel]=React.useState(()=>Regional.travel());
  React.useEffect(()=>{
    const h=()=>setTravel(Regional.travel());
    window.addEventListener('vinterest:travel',h);
    return()=>window.removeEventListener('vinterest:travel',h);
  },[]);
  const [xpData,setXpData]=React.useState(()=>XPSystem.get());
  React.useEffect(()=>{
    const h=()=>setXpData(XPSystem.get());
    window.addEventListener('vinterest:xp',h); window.addEventListener('vinterest:sync',h);
    return()=>{ window.removeEventListener('vinterest:xp',h); window.removeEventListener('vinterest:sync',h); };
  },[]);

  const allWines=WineHistory.getAll();
  const isPro=Entitlement.isPro();
  const sig=WineDNA.signature(allWines);
  const next=React.useMemo(()=>LearnNext.home(allWines),[sig]);
  const shelf=next.unread.filter(x=>!(next.primary&&next.primary.stub&&next.primary.stub.id===x.id)).slice(0,2);
  const knowledge=React.useMemo(()=>allWines.length?KnowledgeMap.summary(allWines):null,[sig]);

  const recentWines=React.useMemo(()=>[...allWines]
    .sort((a,b)=>new Date(b.last_scanned||b.scanned_at||0)-new Date(a.last_scanned||a.scanned_at||0))
    .slice(0,7)
  ,[sig]);
  // The redesign (Carey, 26 Dec 2026): Home opens on their last bottle, then their own numbers.
  const [asked,setAsked]=React.useState(0);
  const path=React.useMemo(()=>LearnNext.path(WineHistory.getAll()),[sig,xpData.total,asked]);
  const openStep=st=>{ Motion.tick('light');
    if(st.wine){ Handoff.openWine({demo:false,source:'history',view:'rate',wine:st.wine}); return nav('identified'); }
    _openLearn(st.item,nav,showPro); };

  /* WineDNA at a glance: the types they drink most, and an Explore Next pick for the main one. */
  const dna=React.useMemo(()=>{
    const counts={}; allWines.filter(w=>WineDNA.chosen(w)).forEach(w=>{ const t=WineDNA._t(w.type); if(t) counts[t]=(counts[t]||0)+1; });
    const types=Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(([k])=>{
      const label=ContentEngine._typeLabel(k), p=WineDNA.profile(k,allWines,label);
      const best=p.favourites.regions[0]||null;
      const tab=((typeof _TYPES!=='undefined'&&_TYPES.find(x=>x.key===k))||{}).tab||label;
      return {key:k,label,tab,prof:p,personality:p.scored.length?p.personality:null,best,col:(typeof _TYPE_COLORS!=='undefined'&&_TYPE_COLORS[k])||C.cr,
        line:p.scored.length?`${p.personality}${best?` · best from ${best.name}`:''}`:`${WineDNA.noun(k,p.wines.length)} scanned, none rated yet`};
    });
    let pick=null;
    if(types[0]){ try{ const e=ExploreNext.suggest(types[0].key,allWines,types[0].label,1); pick=e.picks[0]?{...e.picks[0],typeKey:types[0].key,typeLabel:types[0].label}:null; }catch(e){} }
    return {types,pick};
  },[sig]);

  const glow=T.lift(dna.types[0]?dna.types[0].col:C.cr);
  // Home's "Try next" counts as a day the pick was shown (ExploreNext.noteShown).
  React.useEffect(()=>{ if(dna.pick) ExploreNext.noteShown([dna.pick]); },[dna.pick&&dna.pick.style.id]);
  /* The headline turns through what there is to do (LearnNext.prompts), each a tap into the app. */
  const prompts=React.useMemo(()=>{ const t=dna.types[0]; let script=false;
    try{ script=!!t&&t.prof.scored.length>=TasteMatch.MIN_SCORED&&!SommelierScript.cached('short',t.key,allWines)&&!SommelierScript.cached('long',t.key,allWines); }catch(e){}
    return LearnNext.prompts(path,{wines:allWines,type:t?{key:t.key,one:(WineDNA.NOUNS[t.key]||['wine','wines'])[0],noun:(WineDNA.NOUNS[t.key]||['wine','wines'])[1]}:null,script,pick:dna.pick,cellar:Cellar.tonight(Cellar.list(allWines),allWines)}); },[path,dna]);
  const openPrompt=p=>{ if(!p) return;
    if(p.step) return openStep(p.step);
    Motion.tick('light');
    if(p.go&&p.go.screen) return nav(p.go.screen);
    if(p.go&&p.go.dna){ UserPrefs.openDNA(p.go.dna,p.go.section); return nav('profile'); }
    if(p.go&&p.go.style){ const k=p.go.style; ExploreNext.markOpened(k.style.id); Handoff.styleExplore.set({id:k.style.id,typeKey:k.typeKey,label:k.typeLabel}); return nav('style-explore'); } };

  const lv=XPSystem.getLevel(xpData.total);
  const nx=XPSystem.nextLevel(xpData.total);
  const pg=XPSystem.levelProgress(xpData.total);
  const openWine=w=>{ Handoff.openWine({demo:false,wine:w,confidence:0.9,existingRating:w.rating||0}); nav('detail'); };
  const colFor=w=>(typeof _TYPE_COLORS!=='undefined'&&_TYPE_COLORS[WineDNA._t(w.type)||'red'])||C.cr;
  const head=(title,link,onLink)=><div style={{padding:'12px 14px 7px',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
    <span style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P}}>{title}</span>
    {link&&<span onClick={onLink} role="button" style={{fontSize:15,fontWeight:600,color:T.lift(C.cr),fontFamily:C.P,cursor:'pointer'}}>{link}</span>}
  </div>;
  const clamp2={display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden',lineHeight:1.35};
  const row=(key,icon,col,title,sub,onClick,right)=><div key={key} onClick={onClick} role="button" style={{display:'flex',alignItems:'center',gap:12,padding:'13px 0',borderTop:`1px solid ${T.line}`,cursor:'pointer'}}>
    <div style={{width:20,flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center'}}>
      {icon==='dot'?<span style={{width:10,height:10,borderRadius:5,background:T.lift(col)}}/>:<Icon n={icon} sz={16} col={T.lift(col)}/>}</div>
    <div style={{flex:1,minWidth:0}}>
      <div style={{fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P,...clamp2}}>{title}</div>
      {sub&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P,...clamp2}}>{sub}</div>}
    </div>
    {right||<Icon n="chevron" sz={13} col={T.mid}/>}
  </div>;

  const cap={fontSize:12,fontWeight:600,color:T.mid,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'};
  const shelfHead=(title,link,onLink)=><div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',margin:'6px 2px 8px'}}>
    <span style={cap}>{title}</span>
    {link&&<span onClick={onLink} role="button" style={{fontSize:14,fontWeight:600,color:T.lift(C.cr),fontFamily:C.P,cursor:'pointer'}}>{link}</span>}
  </div>;
  const shelfRow={display:'flex',gap:10,overflowX:'auto',scrollSnapType:'x mandatory',margin:'0 -20px',padding:'0 20px 4px',scrollbarWidth:'none',WebkitOverflowScrolling:'touch'};

  /* Home in two halves: what to do next, and what they've done. Side by side on an iPad. */
  const doNext=<>
        <UpdateOffer/>
        <WrappedOffer nav={nav} wines={allWines}/>
        <MonthOffer nav={nav} wines={allWines}/>
        <PodGlassCard nav={nav} wines={allWines}/>
        {Sync.offerBackup(allWines)&&<BackupOffer nav={nav} count={allWines.length}/>}

        <WaitingOnYou onChange={()=>setAsked(x=>x+1)}/>
        {/* The path (direction C): everything worth doing next as steps towards their next level. */}
        {path.steps.length>0&&<div data-testid="home-path">
          <div style={{...cap,margin:'2px 2px 12px'}}>Up next</div>
          {path.steps.map((st,i)=><PathStep key={st.key} n={i+1} kind={st.kind} label={{rate:'Rate',quiz:'Quiz',read:st.item&&st.item.stub&&Headlines.subject(st.item.stub.slots)?`Read · ${Headlines.subject(st.item.stub.slots)}`:'Read',scan:'Scan'}[st.kind]} title={st.title} why={st.why} meta={st.meta}
            first={i===0} cta={`${({rate:'Rate',quiz:'Quiz',read:'Read',scan:'Scan'}[st.kind])} now`} onOpen={()=>openStep(st)}/>)}
          {/* Where the path leads: their next level. */}
          <PathStep kind="goal" mark="★" last testid="path-goal" label={nx?'Next level':'Top level'} title={nx?nx.name:lv.name} onOpen={()=>nav('learn')}
            why={nx?`${(nx.min-xpData.total).toLocaleString()} XP to go. Every rating, quiz and read counts.`:'You\'ve reached the top. Keep your answers fresh.'}/>
        </div>}
  </>;
  const done=<>
        {/* Recently scanned: the bottles before the last one, a card each */}
        {recentWines.length>0&&<div>
          {shelfHead('Recently scanned','All →',()=>nav('mywines'))}
          <div className="home-shelf" data-testid="home-recent" style={shelfRow}>
            {recentWines.map((w,i)=>{ const col=T.lift(colFor(w)); return <div key={i} role="button" tabIndex={0} data-testid="home-bottle" onClick={()=>openWine(w)}
              style={{flex:'0 0 132px',scrollSnapAlign:'start',scrollMarginLeft:20,borderTop:`2px solid ${col}`,padding:'12px 0 4px',display:'flex',flexDirection:'column',gap:8,cursor:'pointer',boxSizing:'border-box'}}>
              {w.rating>0?<RatingDot n={w.rating} size={44}/>
                :<div style={{width:44,height:44,borderRadius:22,border:`1.5px dashed ${_alpha(col,0.7)}`,display:'flex',alignItems:'center',justifyContent:'center',color:col,fontSize:'20px',fontFamily:C.P,fontWeight:300,flexShrink:0}}>+</div>}
              <div style={{fontSize:14,fontWeight:600,color:T.ink,fontFamily:C.P,lineHeight:1.25,display:'-webkit-box',WebkitLineClamp:3,WebkitBoxOrient:'vertical',overflow:'hidden'}}>{WineDNA.shownName(w)}</div>
              <div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:'auto',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{w.rating>0?<><Flag wine={w} size={12} style={{marginRight:4}}/>{[WineDNA.region(w)||w.region,w.vintage].filter(Boolean).join(' · ')}</>:<span style={{color:col,fontWeight:600}}>Rate it →</span>}</div>
            </div>; })}
          </div>
        </div>}

        {/* Your taste, a type at a time (HomeTaste), then the ways in */}
        {dna.types.length>0&&(()=>{ const month=TasteMonth.months(allWines)[0];
          return <div style={{borderTop:`1px solid ${T.line}`}}>
          <HomeTaste types={dna.types} nav={nav} cap={cap}
            script={t=>row('script','message',C.cr,`Your ${(WineDNA.NOUNS[t.key]||['wine'])[0]} sommelier script`,'What to say when you order',()=>{ UserPrefs.openDNA(t.key,'scripts'); nav('profile'); })}>
          {dna.pick&&row('explore','compass',C.cr,`Try next: ${dna.pick.style.name}`,`Explore Next · ${dna.pick.style.country}`,()=>{
            ExploreNext.markOpened(dna.pick.style.id); Handoff.styleExplore.set({id:dna.pick.style.id,typeKey:dna.pick.typeKey,label:dna.pick.typeLabel}); nav('style-explore'); })}
          {month&&!TasteMonth.offer(allWines)&&row('month','star',C.cr,`Your ${TasteMonth.name(month,false)} in wine`,'What the month did to your taste',()=>nav('month'))}
          </HomeTaste>
        </div>; })()}

  </>;
  const cell=x=><div style={{display:'flex',flexDirection:'column',gap:12,minWidth:0}}>{x}</div>;
  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg,position:'relative'}}>
      {/* Travel Mode, one thin line at the very top (Carey, 30 Dec 2026). Its height is set, since the bell steps down by it (TRAVEL_BAR). */}
      {travel&&<div data-testid="home-travel" role="button" aria-label={`Travel Mode is on: ${travel.country}, prices in ${travel.sym}`} onClick={()=>nav('account')}
        style={{height:TRAVEL_BAR,boxSizing:'border-box',padding:'0 20px',display:'flex',alignItems:'center',gap:8,cursor:'pointer',flexShrink:0,background:_alpha(T.lift(C.cr),T.dark?0.24:0.12),borderBottom:`1px solid ${_alpha(T.lift(C.cr),0.4)}`}}>
        <Icon n="compass" sz={13} col={T.ink}/>
        <span style={{flex:1,minWidth:0,fontSize:'12px',fontWeight:500,color:T.ink,fontFamily:C.P,letterSpacing:'0.04em',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>Travel Mode · {travel.country} · prices in {travel.sym}</span>
        <Icon n="chevron" sz={11} col={T.ink}/>
      </div>}
      {/* The top of the stage glows in the colour of the type they drink most, as the story glows in the wine's. */}
      <div style={{background:`radial-gradient(ellipse at 50% -20%, ${_alpha(glow,T.dark?0.42:0.14)}, transparent 70%) ${T.dark?T.bg:C.white}`,flexShrink:0}}>
        <div style={{padding:'14px 20px 14px',paddingRight:'120px',display:'flex',alignItems:'center',gap:12}}>
          <div onClick={()=>nav('account')} style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',flexShrink:0}}>
            <Icon n="user" sz={16} col={T.ink}/>
          </div>
          <img src="logo.png" alt="Vinterest" style={{height:28,width:'auto',display:'block',cursor:'pointer',filter:T.dark?'invert(1) brightness(2)':'none'}} onClick={()=>{
            // Tapping the logo checks for a new version of the app (and shows the update banner).
            if(!('serviceWorker' in navigator)||Platform.native()) return;
            navigator.serviceWorker.getRegistration().then(function(reg){
              if(!reg) return;
              reg.update().then(function(){
                if(reg.waiting){ var banner=document.getElementById('vinterest-update-banner'); if(banner) banner.style.display='flex'; }
                else reg.addEventListener('updatefound',function(){
                  var nw=reg.installing;
                  nw.addEventListener('statechange',function(){
                    if(nw.state==='installed'&&navigator.serviceWorker.controller){ var banner=document.getElementById('vinterest-update-banner'); if(banner) banner.style.display='flex'; }
                  });
                });
              });
            });
          }}/>
        </div>
        <WineChatWidget wines={allWines} nav={nav} showPro={showPro}/>
      </div>

      {/* Cards scroll up under the Vinny bar and fade into the header rather than being cut off
          at a hard edge. */}
      <div style={{flex:1,minHeight:0,position:'relative',display:'flex',flexDirection:'column'}}>
      <div aria-hidden="true" data-home-fade style={{position:'absolute',top:0,left:0,right:0,height:18,background:T.dark?`linear-gradient(${T.bg},${T.fade0})`:`linear-gradient(${C.white},${C.white}00)`,pointerEvents:'none',zIndex:1}}/>
      <div style={{flex:1,overflowY:'auto',overscrollBehavior:'none',WebkitOverflowScrolling:'touch'}}>
      <div data-rise="" style={{padding:'10px 20px 8px',display:'flex',flexDirection:'column',gap:12}}>

        {/* It opens on a sentence: what's waiting, said plainly (LearnNext.path). */}
        {allWines.length>0&&<HomePrompts items={prompts} onOpen={openPrompt}/>}
        {/* Where they stand: level, XP to the next and their Mastery, on the page. */}
        {allWines.length>0&&<Flat>
          <div onClick={()=>nav('learn')} role="button" data-testid="home-level" style={{cursor:'pointer'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:10}}>
              <span style={cap}>{lv.name}</span>
              {nx&&<span style={{...cap,color:T.green}}>{nx.name}</span>}
            </div>
            <div style={{position:'relative',height:4,background:T.line,marginTop:8}}>
              <div data-grow="" style={{position:'absolute',left:0,top:0,bottom:0,width:`${Math.round(pg*100)}%`,background:T.ink}}/>
              <div aria-hidden="true" style={{position:'absolute',right:0,top:-4,width:12,height:12,borderRadius:6,border:`1.5px solid ${T.green}`,background:T.bg,boxSizing:'border-box'}}/>
            </div>
            <div style={{display:'flex',justifyContent:'space-between',gap:10,fontSize:13,color:T.mid,fontFamily:C.P,marginTop:8}}>
              <span data-testid="home-xp" onClick={e=>{ e.stopPropagation(); try{ window.dispatchEvent(new Event('vinterest:xp-overlay')); }catch(err){} }} style={{cursor:'pointer'}}><CountUp to={xpData.total} format={v=>Math.round(v).toLocaleString()}/> XP</span>
              <span>{nx?`${(nx.min-xpData.total).toLocaleString()} to go`:''}{knowledge?`${nx?' · ':''}Wine knowledge ${knowledge.overall}%`:''}</span>
            </div>
          </div>
          {knowledge&&<div role="button" data-testid="home-mastery" onClick={()=>isPro?nav('mastery-map'):showPro('mastery-map')} style={{display:'flex',alignItems:'center',gap:8,marginTop:12,paddingTop:11,borderTop:`1px solid ${T.line}`,cursor:'pointer'}}>
            <span style={{flex:1,minWidth:0,fontSize:14,color:T.ink,fontFamily:C.P}}>Your Mastery map{knowledge.gap?<span style={{color:T.mid}}> · biggest gap {knowledge.gap.label}</span>:null}</span>
            {isPro?<Icon n="chevron" sz={13} col={T.mid}/>:<ProBadge/>}
          </div>}
        </Flat>}
        {wide&&allWines.length>=3?<WideColumns gap={16}>{cell(doNext)}{cell(done)}</WideColumns>:<>{doNext}{done}</>}

        <div style={{height:8}}/>
      </div>
      </div>
      </div>
      <style>{`@keyframes homeCaret{50%{opacity:0}} .home-shelf::-webkit-scrollbar{display:none}`}</style>
    </div>
  );
}

Object.assign(window,{HomeScreen});
