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
  React.useLayoutEffect(()=>{ const el=sugRef.current; if(el) el.scrollLeft=el.scrollWidth; });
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
      if(typed.length>0) timer=setTimeout(()=>setTyped(typed.slice(0,-1)),16);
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
            placeholder={open?'Ask a follow-up…':'Ask Vinny about wine…'} style={{position:'absolute',inset:0,width:'100%',border:'none',outline:'none',background:'transparent',fontSize:wideBar?19:16,fontFamily:C.P,color:_vinnyPaper()?C.ink:'#fff'}}/>
          {idle&&(
            <div ref={sugRef} onClick={()=>fill(prompts[pIdx])} style={{position:'absolute',inset:0,display:'flex',alignItems:'center',overflow:'hidden',background:_vinnyPaper()?C.white:'#1C1C1F',cursor:'text'}}>
              {/* The suggestion types at the bar's own size; one longer than the bar slides left
                  as it goes so the caret and the latest words stay in view (sugRef), never cut. */}
              <span style={{fontSize:wideBar?'19px':'16px',color:_vinnyPaper()?C.mid:'rgba(255,255,255,0.75)',fontFamily:C.P,whiteSpace:'nowrap',paddingRight:8}}>{typed}<span style={{display:'inline-block',width:1.5,height:15,background:_vinnyPaper()?C.mid:'rgba(255,255,255,0.75)',marginLeft:2,verticalAlign:'-2px',animation:'homeCaret 0.9s step-end infinite'}}/></span>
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
function VinnyAnswers({turns,onClose,onLink,style}){ const P=_vinnyPaper(), W=a=>P?`rgba(26,20,22,${Math.min(1,a+0.15)})`:`rgba(255,255,255,${a})`;
  return <Card style={{padding:14,marginTop:10,...style,position:'relative',background:P?C.white:'#1C1C1F',border:`1px solid ${P?C.line:'rgba(255,255,255,0.14)'}`,display:'flex',flexDirection:'column',gap:12}}>
    {onClose&&<div role="button" aria-label="Close" onClick={onClose} style={{position:'absolute',top:10,right:10,width:24,height:24,borderRadius:12,background:W(0.12),display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}>
      <svg width="11" height="11" viewBox="0 0 20 20"><path d="M4 4l12 12M16 4L4 16" stroke={P?C.ink:"#fff"} strokeWidth="1.8" strokeLinecap="round"/></svg>
    </div>}
    <div style={{fontSize:12,fontWeight:700,color:W(0.45),fontFamily:C.P,textTransform:'uppercase',letterSpacing:'0.08em'}}>Vinny</div>
    {turns.map((t,i)=>(
      <div key={i} style={{display:'flex',flexDirection:'column',gap:6}}>
        <div style={{fontSize:14,fontWeight:600,color:W(0.55),fontFamily:C.P,paddingRight:24}}>{t.q}</div>
        {t.err?<div style={{fontSize:15,color:W(0.7),fontFamily:C.P}}>Couldn't get an answer. Try again.</div>
          :t.a?<div style={{fontSize:16,color:P?C.ink:'#fff',fontFamily:C.P,lineHeight:1.5}}>{t.a}</div>
          :<div style={{fontSize:15,color:W(0.7),fontFamily:C.P,fontStyle:'italic'}}>Thinking…</div>}
        {t.link&&onLink&&i===turns.length-1&&<div role="button" onClick={()=>onLink(t.link)} style={{alignSelf:'flex-start',display:'flex',alignItems:'center',gap:6,padding:'7px 12px',borderRadius:999,background:P?_alpha(C.cr,0.1):'rgba(255,255,255,0.1)',cursor:'pointer'}}>
          <Icon n="book" sz={14} col={P?C.cr:"#fff"}/>
          <span style={{fontSize:14,fontWeight:700,color:P?C.cr:'#fff',fontFamily:C.P}}>Learn more: {t.link.label}</span>
        </div>}
      </div>
    ))}
  </Card>;
}

/* Bottles waiting on the user: shelf checks to confirm ("Did you buy it?") and wines they've
   drunk or bought but not scored. Each score sharpens WineDNA and every match. */
function WaitingOnYou({nav}){ const T=useTheme();
  const [v,setV]=React.useState(0);
  const {toScore,toAsk}=React.useMemo(()=>WineHistory.pending(),[v]);
  if(!toScore.length&&!toAsk.length) return null;
  const ask=toAsk[0];
  const open=w=>{
    Handoff.openWine({demo:false,source:'history',view:'rate',wine:w});
    nav('identified');
  };
  return <Card style={{padding:0,overflow:'hidden'}}>
    <div style={{padding:'12px 14px 8px'}}>
      <div style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P}}>Waiting on you</div>
      <div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:1}}>Every rating sharpens your matches.</div>
    </div>
    {ask&&<div style={{padding:'10px 14px 12px',borderTop:`1px solid ${T.line}`}}>
      <div style={{fontSize:15,color:T.ink,fontFamily:C.P,lineHeight:1.45}}>Did you buy the <b>{ask.name}</b>{ask.vintage?` ${ask.vintage}`:''}?</div>
      <div style={{display:'flex',gap:8,marginTop:8}}>
        <Btn small primary onClick={()=>{ WineHistory.setBought(ask.name,ask.vintage,true); setV(x=>x+1); }}>Yes, I bought it</Btn>
        <Btn small onClick={()=>{ WineHistory.setBought(ask.name,ask.vintage,false); setV(x=>x+1); }}>No</Btn>
      </div>
    </div>}
    {toScore.slice(0,3).map(w=>(
      <div key={w.name+'|'+w.vintage} onClick={()=>open(w)} style={{display:'flex',alignItems:'center',gap:10,padding:'10px 14px',borderTop:`1px solid ${T.line}`,cursor:'pointer'}}>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{WineDNA.shownName(w)}</div>
          <div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{w.bought&&w.scan_intent==='checking'?'Bought':'Tasted'}, not rated yet</div>
        </div>
        <span style={{fontSize:13,fontWeight:700,color:T.lift(C.cr),fontFamily:C.P,flexShrink:0}}>Rate it →</span>
      </div>
    ))}
    {toScore.length>3&&<div onClick={()=>nav('mywines')} style={{padding:'8px 14px 12px',borderTop:`1px solid ${T.line}`,fontSize:13,fontWeight:600,color:T.mid,fontFamily:C.P,cursor:'pointer'}}>{toScore.length-3} more in My Wines →</div>}
  </Card>;
}

/* Sign in to back up (Sync.offerBackup): once they have a few bottles on the phone. */
function BackupOffer({nav,count}){ const T=useTheme();
  const [gone,setGone]=React.useState(false);
  if(gone) return null;
  return <Card style={{padding:14,display:'flex',flexDirection:'column',gap:8,border:`1px solid ${T.line}`}}>
    <div style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P}}>Keep your {count} wines safe</div>
    <div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.5}}>They're only on this phone right now. Sign in with your email and they're backed up, with your WineDNA and progress, ready on any phone.</div>
    <div style={{display:'flex',gap:14,alignItems:'center',marginTop:2}}>
      <div onClick={()=>{ Handoff.accountIntent.set('backup'); nav('account'); }} style={{padding:'10px 16px',borderRadius:12,background:C.cr,color:'#fff',fontSize:15,fontWeight:700,fontFamily:C.P,cursor:'pointer'}}>Sign in to back up</div>
      <span role="button" data-testid="backup-dismiss" onClick={()=>{ Flags.dismissBackupOffer(); setGone(true); }} style={{fontSize:14,color:T.mid,fontFamily:C.P,cursor:'pointer'}}>Not now</span>
    </div>
  </Card>;
}

/* "A new version is out" (AppUpdate in pwa-update.js): the phone apps only, when the Worker's
   /config names a newer version in this store. "Not now" hides it until the next one; below the
   oldest supported version it stays, and says why. */
function UpdateOffer(){ const T=useTheme();
  const [u,setU]=React.useState(()=>AppUpdate.offer());
  React.useEffect(()=>{ const h=()=>setU(AppUpdate.offer()); window.addEventListener('vinterest:update',h); return ()=>window.removeEventListener('vinterest:update',h); },[]);
  if(!u) return null;
  const store=Platform.name()==='ios'?'the App Store':'Google Play';
  return <div data-testid="update-offer"><Card style={{padding:14,display:'flex',flexDirection:'column',gap:8,border:`1px solid ${T.line}`}}>
    <div style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P}}>{u.required?'Time to update Vinterest':`Vinterest ${u.latest} is out`}</div>
    <div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.5}}>{u.required?`This version is too old to keep working properly. Update in ${store}; your wines and progress stay as they are.`:(u.note||`Update in ${store} for the newest features and fixes. Your wines and progress stay as they are.`)}</div>
    <div style={{display:'flex',gap:14,alignItems:'center',marginTop:2}}>
      <div role="button" data-testid="update-open" onClick={()=>AppUpdate.open(u.url)} style={{padding:'10px 16px',borderRadius:12,background:C.cr,color:'#fff',fontSize:15,fontWeight:700,fontFamily:C.P,cursor:'pointer'}}>Update</div>
      {!u.required&&<span role="button" data-testid="update-dismiss" onClick={()=>{ AppUpdate.dismiss(u.latest); setU(null); }} style={{fontSize:14,color:T.mid,fontFamily:C.P,cursor:'pointer'}}>Not now</span>}
    </div>
  </Card></div>;
}

/* Home is "what next": Waiting on you, one Up next action and two more (LearnNext.home), the
   pieces written for them, their recent scans, their WineDNA at a glance with an Explore Next
   pick, and their knowledge (level, XP and the Mastery teaser). */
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
  const last=recentWines[0]||null;
  const lastMatch=React.useMemo(()=>last?TasteMatch.assess(last,allWines):null,[sig]);
  const glance=React.useMemo(()=>WineDNA.glance(allWines),[sig]);

  /* WineDNA at a glance: the types they drink most, and an Explore Next pick for the main one. */
  const dna=React.useMemo(()=>{
    const counts={}; allWines.filter(w=>WineDNA.chosen(w)).forEach(w=>{ const t=WineDNA._t(w.type); if(t) counts[t]=(counts[t]||0)+1; });
    const types=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k])=>{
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
  const row=(key,icon,col,title,sub,onClick,right)=><div key={key} onClick={onClick} role="button" style={{display:'flex',alignItems:'center',gap:12,padding:'10px 14px',borderTop:`1px solid ${T.line}`,cursor:'pointer'}}>
    <div style={{width:34,height:34,borderRadius:10,background:_alpha(T.lift(col),0.2),flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center'}}>
      {icon==='dot'?<span style={{width:14,height:14,borderRadius:7,background:T.lift(col)}}/>:<Icon n={icon} sz={16} col={T.lift(col)}/>}</div>
    <div style={{flex:1,minWidth:0}}>
      <div style={{fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P,...clamp2}}>{title}</div>
      {sub&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P,...clamp2}}>{sub}</div>}
    </div>
    {right||<Icon n="chevron" sz={13} col={T.mid}/>}
  </div>;

  const cap={fontSize:12,fontWeight:600,color:T.mid,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'};
  /* The hero: the last bottle they scanned, large, in its own colour: its rating (or its match and
     Rate it), and one line on how the match did. */
  const hero=last&&(()=>{ const col=T.lift(colFor(last)), rated=last.rating>0, m=lastMatch, pct=m&&m.pct!=null?m.pct:null;
    const R=76, sw=3, r=(R-sw)/2, circ=2*Math.PI*r;
    const line=rated?(m&&m.expected!=null?TasteMatch.ratedLine(m,last.rating):`${ParkerScale.label(last.rating)}. Every rating sharpens your matches.`)
      :pct!=null?`${m.label}. Likely about ${Math.round(m.expected)} from you.`:'Rate it and your next match gets sharper.';
    return <div role="button" tabIndex={0} data-testid="home-hero" onClick={()=>openWine(last)} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openWine(last); } }}
      style={{position:'relative',overflow:'hidden',border:`1px solid ${_alpha(col,T.dark?0.55:0.35)}`,background:`radial-gradient(120% 90% at 100% 0%, ${_alpha(col,T.dark?0.34:0.12)}, transparent 62%) ${T.glass}`,padding:'18px 18px 16px',cursor:'pointer',display:'flex',flexDirection:'column',gap:12}}>
      <div style={cap}>Your last bottle{WineDNA.ago(last.last_scanned||last.scanned_at)?` · ${WineDNA.ago(last.last_scanned||last.scanned_at)}`:''}</div>
      <div style={{display:'flex',alignItems:'center',gap:14}}>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:26,fontWeight:700,color:T.ink,fontFamily:C.P,lineHeight:1.12,letterSpacing:'-0.02em',display:'-webkit-box',WebkitLineClamp:3,WebkitBoxOrient:'vertical',overflow:'hidden'}}>{WineDNA.shownName(last)}</div>
          <div style={{fontSize:14,color:T.mid,fontFamily:C.P,marginTop:6,lineHeight:1.35}}><Flag wine={last} size={14} style={{marginRight:6}}/>{MyWines.subline(last)}</div>
        </div>
        {rated?<RatingDot n={last.rating} size={R}/>
          :pct!=null?<div data-testid="home-hero-match" style={{position:'relative',width:R,height:R,flexShrink:0}}>
              <svg width={R} height={R} viewBox={`0 0 ${R} ${R}`} style={{transform:'rotate(-90deg)'}} aria-hidden="true"><circle cx={R/2} cy={R/2} r={r} fill="none" stroke={T.line} strokeWidth={sw}/><circle cx={R/2} cy={R/2} r={r} fill="none" stroke={col} strokeWidth={sw} strokeDasharray={circ} strokeDashoffset={circ*(1-pct/100)}/></svg>
              <div style={{position:'absolute',inset:0,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',fontFamily:C.P,color:T.ink}}><span style={{fontSize:'23px',fontWeight:300,lineHeight:1}}>{pct}%</span><span style={{fontSize:'9px',letterSpacing:'0.14em',marginTop:3,color:T.mid}}>MATCH</span></div>
            </div>:null}
      </div>
      <div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.45,borderTop:`1px solid ${T.line}`,paddingTop:11,display:'flex',alignItems:'center',gap:10}}>
        <span style={{flex:1,minWidth:0}}>{line}</span>
        {!rated&&<span style={{fontSize:13,color:col,fontFamily:C.P,flexShrink:0,fontWeight:600}}>Rate it →</span>}
      </div>
    </div>; })();
  /* Their own numbers, in one strip. */
  const stats=glance.bottles>0&&(()=>{ const cells=[[glance.bottles,glance.bottles===1?'Bottle':'Bottles'],glance.avg!=null?[glance.avg,'Average rating']:[glance.rated,'Rated'],[glance.countries,glance.countries===1?'Country':'Countries'],
      glance.accuracy!=null?[glance.accuracy,'Matches within 5','%']:null].filter(Boolean);
    return <div role="button" tabIndex={0} data-testid="home-stats" onClick={()=>{ if(dna.types[0]) UserPrefs.openDNA(dna.types[0].key); nav('profile'); }} style={{display:'flex',cursor:'pointer',borderTop:`1px solid ${T.line}`,borderBottom:`1px solid ${T.line}`}}>
      {cells.map(([n,l,unit],i)=><div key={l} style={{flex:1,minWidth:0,padding:'12px 4px 11px',textAlign:'center',borderLeft:i?`1px solid ${T.line}`:'none'}}>
        <div style={{fontSize:'28px',fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1,letterSpacing:'-0.03em'}}><CountUp to={n}/>{unit&&<span style={{fontSize:'14px'}}>{unit}</span>}</div>
        <div style={{...cap,fontSize:'10.5px',letterSpacing:'0.1em',marginTop:6,lineHeight:1.3}}>{l}</div>
      </div>)}
    </div>; })();
  const shelfHead=(title,link,onLink)=><div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',margin:'6px 2px 8px'}}>
    <span style={cap}>{title}</span>
    {link&&<span onClick={onLink} role="button" style={{fontSize:14,fontWeight:600,color:T.lift(C.cr),fontFamily:C.P,cursor:'pointer'}}>{link}</span>}
  </div>;
  const shelfRow={display:'flex',gap:10,overflowX:'auto',scrollSnapType:'x mandatory',margin:'0 -20px',padding:'0 20px 4px',scrollbarWidth:'none',WebkitOverflowScrolling:'touch'};

  /* Home in two halves: what to do next, and what they've done. Side by side on an iPad. */
  const doNext=<>
        <UpdateOffer/>
        <WrappedOffer nav={nav} wines={allWines}/>
        <WaitingOnYou nav={nav}/>
        {Sync.offerBackup(allWines)&&<BackupOffer nav={nav} count={allWines.length}/>}

        {/* Up next: one clear thing to do, two more under it */}
        {next.primary&&<div>
          <div style={{fontSize:13,fontWeight:700,color:T.mid,letterSpacing:'0.07em',textTransform:'uppercase',fontFamily:C.P,margin:'4px 2px 8px'}}>Up next</div>
          <div role="button" onClick={()=>_openLearn(next.primary,nav,showPro)} style={T.dark?{background:_alpha(glow,0.16),border:`1px solid ${_alpha(glow,0.4)}`,borderRadius:16,padding:16,display:'flex',alignItems:'center',gap:12,cursor:'pointer',boxShadow:`0 0 36px ${_alpha(glow,0.18)}`}:{background:C.crDeep,borderRadius:16,padding:16,display:'flex',alignItems:'center',gap:12,cursor:'pointer'}}>
            <div style={{width:46,height:46,borderRadius:12,background:T.dark?_alpha(glow,0.28):'rgba(255,255,255,0.14)',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}><Icon n={next.primary.icon||'book'} sz={21} col={T.dark?glow:'#fff'}/></div>
            <div style={{flex:1,minWidth:0}}>
              {next.primary.progress&&<div style={{fontSize:12,fontWeight:600,color:T.dark?'rgba(255,255,255,0.5)':'rgba(255,255,255,0.72)',fontFamily:C.P,textTransform:'uppercase',letterSpacing:'0.06em',marginBottom:3}}>{next.primary.progress}</div>}
              <div style={{fontSize:17,fontWeight:700,color:'#fff',fontFamily:C.P,lineHeight:1.3}}>{next.primary.title}</div>
              <div style={{fontSize:14,color:T.dark?'rgba(255,255,255,0.6)':'rgba(255,255,255,0.78)',fontFamily:C.P,lineHeight:1.4,marginTop:3}}>{next.primary.why}</div>
            </div>
            <Icon n="chevron" sz={14} col="rgba(255,255,255,0.55)"/>
          </div>
          {next.more.length>0&&<Card style={{padding:0,overflow:'hidden',marginTop:8}}>
            {next.more.map((m,i)=><div key={m.key} style={i===0?{marginTop:-1}:null}>{row(m.key,m.icon||'book',C.cr,m.title,m.why,()=>_openLearn(m,nav,showPro))}</div>)}
          </Card>}
        </div>}

        {/* Written for you: the next unread pieces, a cover each */}
        {shelf.length>0&&<div>
          {shelfHead('Written for you','All →',()=>nav('learn'))}
          <div className="home-shelf" data-testid="home-written" style={shelfRow}>
            {shelf.map(st=><ShelfCover key={st.id} stub={st} n={shelf.length} because={ContentEngine.because(st,allWines)} locked={ContentEngine.stubLocked(st)} onOpen={()=>_openLearn({kind:'article',stub:st},nav,showPro)}/>)}
          </div>
        </div>}
  </>;
  const done=<>
        {/* Recently scanned: the bottles before the last one, a card each */}
        {recentWines.length>1&&<div>
          {shelfHead('Recently scanned','All →',()=>nav('mywines'))}
          <div className="home-shelf" data-testid="home-recent" style={shelfRow}>
            {recentWines.slice(1).map((w,i)=>{ const col=T.lift(colFor(w)); return <div key={i} role="button" tabIndex={0} data-testid="home-bottle" onClick={()=>openWine(w)}
              style={{flex:'0 0 132px',scrollSnapAlign:'start',scrollMarginLeft:20,border:`1px solid ${T.line}`,borderTop:`2px solid ${col}`,background:T.glass,padding:'12px 12px 12px',display:'flex',flexDirection:'column',gap:8,cursor:'pointer',boxSizing:'border-box',minHeight:150}}>
              {w.rating>0?<RatingDot n={w.rating} size={44}/>
                :<div style={{width:44,height:44,borderRadius:22,border:`1.5px dashed ${_alpha(col,0.7)}`,display:'flex',alignItems:'center',justifyContent:'center',color:col,fontSize:'20px',fontFamily:C.P,fontWeight:300,flexShrink:0}}>+</div>}
              <div style={{fontSize:14,fontWeight:600,color:T.ink,fontFamily:C.P,lineHeight:1.25,display:'-webkit-box',WebkitLineClamp:3,WebkitBoxOrient:'vertical',overflow:'hidden'}}>{WineDNA.shownName(w)}</div>
              <div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:'auto',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{w.rating>0?<><Flag wine={w} size={12} style={{marginRight:4}}/>{[WineDNA.region(w)||w.region,w.vintage].filter(Boolean).join(' · ')}</>:<span style={{color:col,fontWeight:600}}>Rate it →</span>}</div>
            </div>; })}
          </div>
        </div>}

        {/* Your taste: the type they drink most as a headline and three scales, then the ways in */}
        {dna.types.length>0&&(()=>{ const t0=dna.types[0], p=t0.prof, col=T.lift(t0.col);
          const axes=(p.axes||[]).filter(k=>(!p.showAxis||p.showAxis(k))&&p.avg&&p.avg[k]!=null).slice(0,3);
          return <Card style={{padding:0,overflow:'hidden'}}>
          <div role="button" tabIndex={0} data-testid="home-taste" onClick={()=>{ UserPrefs.openDNA(t0.key); nav('profile'); }} style={{padding:'14px 14px 12px',cursor:'pointer',background:`radial-gradient(110% 100% at 0% 0%, ${_alpha(col,T.dark?0.22:0.08)}, transparent 65%)`}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline'}}>
              <span style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P}}>Your WineDNA</span>
              <span style={{fontSize:15,fontWeight:600,color:T.lift(C.cr),fontFamily:C.P}}>Open →</span>
            </div>
            <div style={{...cap,marginTop:10,display:'flex',alignItems:'center',gap:6}}><span style={{width:8,height:8,borderRadius:4,background:col}}/>{t0.tab}{t0.best?` · best from ${t0.best.name}`:''}</div>
            <div style={{fontSize:24,fontWeight:700,color:T.ink,fontFamily:C.P,lineHeight:1.15,letterSpacing:'-0.02em',marginTop:4}}>{t0.personality||t0.line}</div>
            {axes.length>0&&<div style={{display:'flex',flexDirection:'column',gap:8,marginTop:12}}>
              {axes.map(k=>{ const v=Math.max(0,Math.min(1,p.avg[k])), step=WineDNA.stepAt(v), word=(WineDNA.STEPS[k]||[])[step]||WineDNA.everyday(k,v);
                return <div key={k} style={{display:'flex',alignItems:'center',gap:10}}>
                  <span style={{...cap,flex:'0 0 70px'}}>{k}</span>
                  <div aria-hidden="true" style={{flex:1,height:2,background:T.line,position:'relative'}}><div data-grow="" style={{position:'absolute',left:0,top:0,bottom:0,width:`${v*100}%`,background:col}}/><span style={{position:'absolute',left:`${v*100}%`,top:-4,width:10,height:10,borderRadius:5,marginLeft:-5,background:col}}/></div>
                  <span style={{fontSize:13,color:T.ink,fontFamily:C.P,flex:'0 0 96px',textAlign:'right'}}>{word}</span>
                </div>; })}
            </div>}
          </div>
          {dna.types.slice(1).map(t=>row(t.key,'dot',t.col,t.tab,t.line,()=>{ UserPrefs.openDNA(t.key); nav('profile'); }))}
          {dna.pick&&row('explore','compass',C.cr,`Try next: ${dna.pick.style.name}`,`Explore Next · ${dna.pick.style.country}`,()=>{
            ExploreNext.markOpened(dna.pick.style.id); Handoff.styleExplore.set({id:dna.pick.style.id,typeKey:dna.pick.typeKey,label:dna.pick.typeLabel}); nav('style-explore'); })}
          {row('script','message',C.cr,`Your ${(WineDNA.NOUNS[t0.key]||['wine'])[0]} sommelier script`,'What to say when you order',()=>{ UserPrefs.openDNA(t0.key,'scripts'); nav('profile'); })}
        </Card>; })()}

        {/* Your knowledge: level and XP, and the Mastery teaser (the full map is Pro) */}
        <Card style={{padding:0,overflow:'hidden'}}>
          <div onClick={()=>nav('learn')} role="button" style={{padding:14,cursor:'pointer',display:'flex',flexDirection:'column',gap:8}}>
          <div style={{display:'flex',alignItems:'center',gap:8}}>
            <span style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P,flex:1}}>{lv.badge} {lv.name}</span>
            <span data-testid="home-xp" onClick={e=>{ e.stopPropagation(); try{ window.dispatchEvent(new Event('vinterest:xp-overlay')); }catch(err){} }} style={{fontSize:13,color:T.mid,fontFamily:C.P,cursor:'pointer'}}>{xpData.total} XP{nx?` · ${nx.min-xpData.total} to ${nx.name}`:''}</span>
          </div>
          <Prog val={pg} h={5} col={T.lift(C.cr)}/>
          {knowledge&&<div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.45}}>
            Wine knowledge {knowledge.overall}%{knowledge.strongest?<> · strongest in <b>{knowledge.strongest.label}</b></>:null}{knowledge.gap?<> · biggest gap <b>{knowledge.gap.label}</b></>:null}
          </div>}
          </div>
          {/* Mastery is Pro: said on its own row, so the card above never opens a paywall by surprise. */}
          {knowledge&&row('mastery','trophy',C.cr,'Your Mastery map','Every wine type, region, grape and skill, as a shape',()=>isPro?nav('mastery-map'):showPro('mastery-map'),
            isPro?<Icon n="chevron" sz={13} col={T.mid}/>:<ProBadge/>)}
        </Card>
  </>;
  const cell=x=><div style={{display:'flex',flexDirection:'column',gap:12,minWidth:0}}>{x}</div>;
  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg,position:'relative'}}>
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

      {travel&&(
        <div onClick={()=>nav('account')} style={{background:C.cr,padding:'6px 20px',display:'flex',alignItems:'center',justifyContent:'center',gap:6,cursor:'pointer',flexShrink:0}}>
          <Icon n="compass" sz={12} col="#fff"/>
          <span style={{fontSize:12,fontWeight:600,color:'#fff',fontFamily:C.P}}>Travel Mode On · {travel.country}</span>
        </div>
      )}

      {/* Cards scroll up under the Vinny bar and fade into the header rather than being cut off
          at a hard edge. */}
      <div style={{flex:1,minHeight:0,position:'relative',display:'flex',flexDirection:'column'}}>
      <div aria-hidden="true" data-home-fade style={{position:'absolute',top:0,left:0,right:0,height:18,background:T.dark?`linear-gradient(${T.bg},${T.fade0})`:`linear-gradient(${C.white},${C.white}00)`,pointerEvents:'none',zIndex:1}}/>
      <div style={{flex:1,overflowY:'auto',overscrollBehavior:'none',WebkitOverflowScrolling:'touch'}}>
      <div data-rise="" style={{padding:'10px 20px 8px',display:'flex',flexDirection:'column',gap:12}}>

        {hero}
        {stats}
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
