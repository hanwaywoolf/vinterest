/* Vinterest PWA — Scan Result Cards
   A swipeable deck of quick-hit cards shown right after a label scan, BEFORE
   the full detail screen. Intent gate → cards (match, fit, caution, origin,
   fact, taste, talk, value) → rate (only if they've had / will have it).
   Deck interaction is tweakable: swipe deck / carousel / feed. */

/* ── content generation (batched, cached) ── */
/* Verified aging-classification facts — given to the model verbatim so it can never invent wrong numbers
   for well-known denominations (a learning platform can't afford to misstate these). */
const _AGING_FACTS=[
  {test:/riserva/i,fact:'Chianti Classico Riserva must age at least 24 months, with a minimum of 3 months in bottle, before release.'},
  {test:/gran\s*reserva/i,fact:'Rioja Gran Reserva reds require a minimum of 5 years aging before release, with at least 2 years in oak barrel and 2 more years in bottle.'},
  {test:/reserva/i,fact:'Rioja Reserva reds require a minimum of 3 years aging before release, with at least 1 year in oak barrel and at least 6 months in bottle.'},
  {test:/crianza/i,fact:'Rioja Crianza reds require a minimum of 2 years aging before release, with at least 1 year in oak barrel.'},
  {test:/vintage\s*champagne|champagne.*vintage/i,fact:'Vintage Champagne must age on its lees for a minimum of 3 years before release, versus 15 months for non-vintage.'},
  {test:/vintage\s*port/i,fact:'Vintage Port is bottled after only about 2 years in barrel, then does most of its aging in bottle for decades.'},
];
function _agingFactFor(w){
  const hay=[w.name,w.producer].filter(Boolean).join(' ');
  const hit=_AGING_FACTS.find(f=>f.test.test(hay));
  return hit?hit.fact:null;
}
function useScanContent(wine,match){
  const [gen,setGen]=React.useState(null);
  const [loading,setLoading]=React.useState(false);
  const verdict=match?match.verdict:'x';
  React.useEffect(()=>{
    if(!wine||!wine.name) return;
    const key='vinterest_scancards_v7_'+(wine.name||'').replace(/\s/g,'_')+'_'+(wine.vintage||'nv')+'_'+verdict;
    const cached=Cache.getText(key);
    if(cached){ try{ setGen(JSON.parse(cached)); return; }catch(e){} }
    if(!window.claude||!window.claude.complete) return;
    setLoading(true);
    const w=wine;
    // The cards may only restate what TasteMatch computed from the user's own scores.
    const matchFacts=match?[
      `Match verdict for this user: "${match.label}".`,
      match.style?`Style from the label estimate: ${match.style}.`:'',
      ...match.reasons.map(r=>`Fact about their history: ${r.text}`),
    ].filter(Boolean).join(' '):'No rating history yet.';
    const agingFact=_agingFactFor(w);
    const agingLine=agingFact?`REFERENCE AGING FACTS (use verbatim, do not alter the numbers): ${agingFact}`:'REFERENCE AGING FACTS: none available for this wine’s classification — do not state specific aging durations you are not certain of.';
    const prompt=
      'You are a warm, knowledgeable sommelier writing two short things for a wine app that teaches people about wine. '+
      'Wine: '+(w.name||'')+(w.vintage&&w.vintage!=='NV'&&w.vintage!==0?' '+w.vintage:'')+'. '+
      'Type: '+(w.type||'red')+'. Region: '+(w.region||'')+((w.sub_region)?' ('+w.sub_region+')':'')+', '+(w.country||'')+'. '+
      'Producer: '+(w.producer||'unknown')+'. '+
      'Grapes: '+(WineDNA.grapeLine(w)||'unknown')+(w.grapes_basis==='typical'?' (not stated on the label: what this wine usually contains)':w.grapes_basis==='known'?' (the producer\'s known blend)':'')+'. '+
      (w.blend||(w.grapes||[]).length>1?'This is a blend: call it a blend led by its main grape, never a single-grape wine. ':'')+
      matchFacts+' '+agingLine+' '+
      'Return ONLY valid JSON, no markdown, concrete and specific to THIS wine (no generic filler), and NO numbers/percentages/decimals anywhere EXCEPT a specific year, always written as numerals: '+
      '{'+
      '"fact":"one genuinely surprising, memorable fact about this wine, its producer, grape or region (max 28 words)",'+
      '"talk":["three SHORT quotable phrases (each max 12 words) a drinker could say out loud to sound clued-in about this exact wine"]'+
      '}';
    window.claude.complete({purpose:'scancard',messages:[{role:'user',content:prompt}]})
      .then(text=>{
        let c=text.replace(/```json|```/g,'').trim();
        const s=c.indexOf('{'),e=c.lastIndexOf('}');
        if(s>=0&&e>s) c=c.slice(s,e+1);
        const d=JSON.parse(c);
        Cache.set(key,d);
        setGen(d);
      })
      .catch(()=>{})
      .finally(()=>setLoading(false));
  },[wine&&wine.name,wine&&wine.vintage,verdict]);
  return {gen,loading};
}

/* ── small helpers ── */
const lvl=(v,lo,mid,hi)=>v>=0.68?hi:v>=0.38?mid:lo;
/* Wine name + vintage for display — skips appending the vintage again when it's already part of the name string (e.g. "Viña Ardanza Reserva 2020"). */
function _wineTitle(w){
  if(!w) return '';
  const name=WineDNA.shownName(w);
  const vy=(w.vintage&&w.vintage!==0&&w.vintage!=='NV')?String(w.vintage):null;
  if(!vy||name.endsWith(vy)) return name;
  return `${name} ${vy}`;
}
function ScanShimmer({col}){
  return <span style={{display:'inline-flex',alignItems:'center',gap:7}}>
    <span style={{width:11,height:11,borderRadius:6,border:`2px solid ${col}33`,borderTopColor:col,animation:'scSpin .8s linear infinite'}}/>
    <span style={{fontSize:14,color:col,fontFamily:C.P,fontStyle:'italic',opacity:.8}}>Pouring the details…</span>
  </span>;
}
const _TONE_COL={good:C.green,neutral:C.amber,bad:'#B04A3A'};
/* The deck's theme. The result screen is light; the card deck ("Learn more about this wine") and
   the reveal's end sheet are drawn on the scan story's dark stage, so the components they share
   (the cards, the rating, Keep learning, the waiting state) take their colours from here rather
   than C. `lift` maps an accent set for white (crimson, green, amber, ink) to one that reads on
   the dark stage; `tint` is a soft wash of an accent for an icon's circle. */
const _DECK_LIGHT={dark:false,bg:C.bg,card:C.white,glass:C.white,ink:C.ink,ink2:C.ink2,mid:C.mid,line:C.line,soft:C.offWhite,crSoft:C.crSoft,
  green:C.green,greenBg:C.greenBg,amber:C.amber,amberBg:C.amberBg,tone:_TONE_COL,fade0:'rgba(255,255,255,0)',shadow:'0 6px 22px rgba(0,0,0,0.08)',
  lift:c=>c,tint:(c,soft)=>soft||_alpha(c,0.12)};
const _DECK_DARK_LIFT={[C.cr]:'#E05A74',[C.green]:'#5FD48F',[C.amber]:'#F2B84B',[C.ink]:'#FFFFFF','#9B6B00':'#F2B84B','#6B2D8B':'#C08BE0','#B04A3A':'#F28B7D','#1E7B4B':'#5FD48F',
  '#5C2A1E':'#B8775C','#8A5A2B':'#D09A58','#B8963E':'#E2BC5A','#C1652B':'#E8854A','#2563A8':'#7FB3F0'}; // crimson, fortified, dessert, white, orange and the match's blue lifted; rosé and sparkling read as they are
const _DECK_DARK={dark:true,bg:'#070405',card:'#120C0E',glass:'rgba(255,255,255,0.06)',ink:'#FFFFFF',ink2:'rgba(255,255,255,0.86)',mid:'rgba(255,255,255,0.62)',line:'rgba(255,255,255,0.16)',soft:'rgba(255,255,255,0.05)',crSoft:'rgba(224,90,116,0.22)',
  green:'#5FD48F',greenBg:'rgba(95,212,143,0.16)',amber:'#F2B84B',amberBg:'rgba(242,184,75,0.16)',tone:{good:'#5FD48F',neutral:'#F2B84B',bad:'#F28B7D'},fade0:'rgba(7,4,5,0)',shadow:'0 10px 30px rgba(0,0,0,0.55)',
  lift:c=>_DECK_DARK_LIFT[c]||c,tint:c=>_alpha(_DECK_DARK_LIFT[c]||c,0.22)};
function _alpha(c,a){ const m=/^#([0-9a-f]{6})$/i.exec(c||''); if(!m) return c; const n=parseInt(m[1],16); return `rgba(${n>>16},${(n>>8)&255},${n&255},${a})`; }
const DeckTheme=React.createContext(_DECK_LIGHT);
const useTheme=()=>React.useContext(DeckTheme);
/* The wine-type colour WineDNA uses (_TYPE_COLORS), for sliders and selections on this wine. */
function _typeCol(w){ return (typeof _TYPE_COLORS!=='undefined'&&_TYPE_COLORS[WineDNA._t(w&&w.type)])||C.cr; }

/* The match ring: TasteMatch's percentage, or a dash when it's too early to call. Its text is
   sized to the ring in string px, so a larger text size (TextSize) doesn't spill out of it. */
/* rated: a bottle they've rated shows its rating in the ring (filled along ParkerScale.MIN to 100,
   in its score band's colour) and "rated" under it, never the match (TasteMatch.ratedOf). */
function MatchRing({match,size=96,rated=0}){ const T=useTheme();
  const sw=typeof Signature!=='undefined'&&Signature.active?3:10; // every Appearance: a fine ring
  if(rated>0){
    const r=52,circ=2*Math.PI*r, col=T.tone[ParkerScale.tone(rated)], f=Math.max(0,Math.min(1,(rated-ParkerScale.MIN)/(100-ParkerScale.MIN)));
    return <div data-testid="rated-ring" style={{position:'relative',width:size,height:size,flexShrink:0}}>
      <svg width={size} height={size} viewBox="0 0 130 130" style={{transform:'rotate(-90deg)'}}>
        <circle cx="65" cy="65" r={r} fill="none" stroke={T.line} strokeWidth={sw}/>
        <circle cx="65" cy="65" r={r} fill="none" stroke={col} strokeWidth={sw} strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ*(1-f)}/>
      </svg>
      <div style={{position:'absolute',inset:0,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center'}}>
        <div style={{fontSize:`${size*0.27}px`,fontWeight:800,color:col,fontFamily:C.P,lineHeight:1}}>{rated}</div>
        <div style={{fontSize:'11px',fontWeight:700,color:T.mid,fontFamily:C.P,letterSpacing:'0.1em',textTransform:'uppercase',marginTop:2}}>rated</div>
      </div>
    </div>;
  }
  const pct=match?match.pct:null, col=T.tone[match?match.tone:'neutral'];
  const r=52,circ=2*Math.PI*r;
  return <div style={{position:'relative',width:size,height:size,flexShrink:0}}>
    <svg width={size} height={size} viewBox="0 0 130 130" style={{transform:'rotate(-90deg)'}}>
      <circle cx="65" cy="65" r={r} fill="none" stroke={T.line} strokeWidth={sw}/>
      {pct!=null&&<circle cx="65" cy="65" r={r} fill="none" stroke={col} strokeWidth={sw} strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ*(1-pct/100)} style={{transition:'stroke-dashoffset 1s cubic-bezier(.34,1.1,.64,1)'}}/>}
    </svg>
    <div style={{position:'absolute',inset:0,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center'}}>
      <div style={{fontSize:`${size*0.27}px`,fontWeight:800,color:pct!=null?col:T.mid,fontFamily:C.P,lineHeight:1}}>{pct!=null?pct:'—'}{pct!=null&&<span style={{fontSize:`${size*0.12}px`,fontWeight:700}}>%</span>}</div>
      <div style={{fontSize:'11px',fontWeight:700,color:T.mid,fontFamily:C.P,letterSpacing:'0.1em',textTransform:'uppercase',marginTop:2}}>match</div>
    </div>
  </div>;
}

/* TasteMatch's reasons: one line each, with a dot for whether it counts for or against. A price
   note (TasteMatch.priceNote) follows them, marked apart: it's said, but it never moves the match. */
/* brief (the scan result below More, DetailLevel): the first reason for it and the first against,
   without the summary. */
function MatchReasons({match,col,showSummary=true,priceNote,brief=false}){ const T=useTheme();
  if(!match) return null;
  const reasons=brief?[match.reasons.find(r=>r.tone==='good'),match.reasons.find(r=>r.tone==='bad')||match.reasons.find(r=>r.tone==='neutral')].filter(Boolean):match.reasons;
  return <div data-brief={brief?'1':undefined} style={{display:'flex',flexDirection:'column',gap:8}}>
    {showSummary&&!brief&&<div style={{fontSize:15,color:col||T.ink2,fontFamily:C.P,lineHeight:1.55}}>{match.summary}</div>}
    {reasons.map((r,i)=>(
      <div key={i} style={{display:'flex',gap:9,alignItems:'flex-start',fontSize:15,lineHeight:1.5}}>
        <span style={{height:'1.5em',display:'flex',alignItems:'center',flexShrink:0}}><span style={{width:8,height:8,borderRadius:4,background:T.tone[r.tone]}}/></span>
        <span style={{color:T.ink2,fontFamily:C.P}}>{r.text}</span>
      </div>
    ))}
    {priceNote&&<div style={{display:'flex',gap:9,alignItems:'flex-start',fontSize:15,lineHeight:1.5}}>
      <span style={{height:'1.5em',display:'flex',alignItems:'center',flexShrink:0}}><span style={{width:8,height:8,borderRadius:2,background:T.amber}}/></span>
      <span style={{color:T.ink2,fontFamily:C.P}}>{priceNote.text} <span style={{color:T.mid}}>This doesn't change the match.</span></span>
    </div>}
  </div>;
}

/* "Why 81%?": what about this wine lifts the prediction above their average and what holds it
   back, the wines most like it, and how that becomes the %. Everything comes from
   TasteMatch.breakdown; nothing is worked out here. */
function MatchBreakdown({match}){ const T=useTheme();
  const [open,setOpen]=React.useState(false);
  const b=match&&match.breakdown; if(!b||match.pct==null) return null;
  const line=(it,sym,col,i)=><div key={i} style={{display:'flex',gap:9,alignItems:'baseline',fontSize:15,fontFamily:C.P,lineHeight:1.45}}>
    <span style={{fontWeight:800,color:col,width:12,flexShrink:0,textAlign:'center'}}>{sym}</span><span style={{color:T.ink2}}>{it.text}</span></div>;
  const head=t=><div style={{fontSize:13,fontWeight:700,color:T.mid,fontFamily:C.P,textTransform:'uppercase',letterSpacing:'0.06em'}}>{t}</div>;
  return <div style={{marginTop:12}}>
    <div role="button" onClick={()=>setOpen(o=>!o)} style={{display:'flex',alignItems:'center',gap:6,fontSize:15,fontWeight:700,color:T.lift(C.cr),fontFamily:C.P,cursor:'pointer'}}>
      Why {match.pct}%? <span style={{display:'inline-block',transform:open?'rotate(90deg)':'none',transition:'transform .15s'}}><Icon n="chevron" sz={12} col={T.lift(C.cr)}/></span>
    </div>
    {open&&<div style={{marginTop:10,padding:'12px 14px',borderRadius:12,background:T.soft,border:`1px solid ${T.line}`,display:'flex',flexDirection:'column',gap:8}}>
      <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.45}}>You rate {match.breakdownLabel} {b.avg} on average. Compared with that:</div>
      {b.up.length>0&&<>{head('Brings it up')}{b.up.map((it,i)=>line(it,'↑',T.green,i))}</>}
      {b.down.length>0&&<>{head('Holds it back')}{b.down.map((it,i)=>line(it,'↓','#B04A3A',i))}</>}
      {b.even.length>0&&<>{head('No difference')}{b.even.map((it,i)=>line(it,'·',T.mid,i))}</>}
      {b.closest&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.45,paddingTop:8,borderTop:`1px solid ${T.line}`}}>{b.closest}</div>}
      <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>{b.pctWhy}</div>
    </div>}
  </div>;
}

/* ── the screen ── */
function useDeckStyle(){
  const [s,setS]=React.useState(()=>Settings.scancardStyle());
  React.useEffect(()=>{
    const h=()=>setS(Settings.scancardStyle());
    window.addEventListener('vinterest:scancardstyle',h);
    return()=>window.removeEventListener('vinterest:scancardstyle',h);
  },[]);
  return s;
}
/* After a scan: an "Is this it?" check when the label was hard to read, then the result (match,
   reasons, then three equal next steps: Learn more about this wine / Rate it / Save for later, then style and price). The card deck is the
   optional deep dive, one tap away. */
function ScanCardsScreen({nav,back,showPro}){
  const scanData=React.useMemo(()=>{
    try{ return Handoff.scanResult.get({}); }catch(e){ return {}; }
  },[]);
  const source=scanData.source||'camera';
  const [wine,setWine]=React.useState(()=>ScanFlow.resolve(scanData.wine||null).wine);
  const [ratingsVersion,setRatingsVersion]=React.useState(0);
  const saved=React.useMemo(()=>wine?WineHistory.find(wine):null,[wine,ratingsVersion]);
  const existingRating=(saved&&saved.rating)||0;
  const confirmKey='vinterest_scan_confirmed_'+((scanData.wine&&scanData.wine.name)||'').replace(/\s/g,'_');
  const [confirmed,setConfirmed]=React.useState(()=>!!saved||!ScanFlow.needsConfirm(scanData.wine,source)||Handoff.confirmed(confirmKey));
  const [editing,setEditing]=React.useState(false);
  // A fresh scan opens on the reveal (ScanReveal, pwa-reveal.jsx), then the result; coming back
  // to the screen (from Details, say: `tracked`) or a screen that asked for a view skips it.
  const fresh=!scanData.view&&!scanData.tracked&&(source==='camera'||source==='list')&&!_revealOff();
  const [view,setViewRaw]=React.useState(()=>scanData.view||(fresh?'reveal':'result'));
  /* Back steps one card or one scene at a time, in both stories, and only leaves the screen from
     the story's first scene. The story and the deck are views inside this screen, so the phone's
     back gesture would otherwise pop the whole screen and land on the camera: while a story view
     is up, one history entry of our own sits on top (`trap`, same hash, so the app's popstate
     handler leaves its stack alone). A pop then asks the view to step back a card or scene
     (`stepRef`, set by ScanReveal and CardDeck) and traps again; at the first card the deck
     returns to the story's end sheet (or the result, for a deck opened there), and at the
     story's first scene the pop goes through as the app's own Back. A navigation away pops the
     entry first (`navH`), so the app's count of entries stays right. */
  const STORY_VIEWS=React.useMemo(()=>new Set(['reveal','story-end','deck','rate']),[]);
  // On a remount (back from a page the deck opened) the entry landed on may already be ours: adopt it rather than push another.
  const sub=React.useRef(!!(typeof history!=='undefined'&&history.state&&history.state.scanView)), pendingNav=React.useRef(null), pendingView=React.useRef(null), stepRef=React.useRef(null), viewRef=React.useRef(view);
  const fromStory=React.useRef(!!scanData.deckFromStory); // the deck was opened from the story's end sheet (kept on the handoff)
  const trap=React.useCallback(()=>{ try{ history.pushState({scanView:viewRef.current},'',location.href); sub.current=true; }catch(e){} },[]);
  React.useEffect(()=>{ viewRef.current=view; if(confirmed&&STORY_VIEWS.has(view)&&!sub.current) trap(); },[view,confirmed]);
  const returnFromSub=React.useCallback(()=>{ setViewRaw(viewRef.current==='deck'&&fromStory.current?'story-end':'result'); },[]);
  const setView=React.useCallback(v=>{
    if(v==='result'&&sub.current){ pendingView.current='result'; history.back(); return; } // the pop sets the view
    setViewRaw(v);
  },[]);
  // The header's arrow on the deck: the card before, else out of the deck.
  const deckBack=React.useCallback(()=>{ if(stepRef.current&&stepRef.current()) return; if(sub.current){ pendingView.current=fromStory.current?'story-end':'result'; history.back(); } else returnFromSub(); },[returnFromSub]);
  const navH=React.useCallback(to=>{ if(!sub.current) return nav(to); pendingNav.current=to; history.back(); },[nav]);
  React.useEffect(()=>{
    const onPop=()=>{
      if(!sub.current) return;
      sub.current=false;
      const to=pendingNav.current; pendingNav.current=null;
      if(to){ nav(to); return; }
      const pv=pendingView.current; pendingView.current=null;
      if(pv){ setViewRaw(pv); return; } // a story view traps again through the effect
      if(stepRef.current&&stepRef.current()){ trap(); return; } // a card or scene back
      if(viewRef.current==='deck'||viewRef.current==='rate'){ returnFromSub(); return; }
      back(); // the story's first scene: the app's own Back
    };
    window.addEventListener('popstate',onPop); return ()=>window.removeEventListener('popstate',onPop);
  },[nav,back,returnFromSub,trap]);
  // The view (and the deck's card) is kept on the handoff, so coming back from a page opened from
  // here (a region's page from the deck, the wine's Details) lands where they left, not on the result.
  React.useEffect(()=>{ if(!confirmed||(view!=='result'&&view!=='deck')) return; try{ const sd=Handoff.scanResult.get({}); if(sd.view!==view||!!sd.deckFromStory!==fromStory.current){ sd.view=view; sd.deckFromStory=fromStory.current; Handoff.openWine(sd); } }catch(e){} },[view,confirmed]);
  // Where the deck opens: the card they left (read live, since scanData is as the screen mounted).
  const deckStart=()=>{ try{ return Handoff.scanResult.get({}).deckIdx||0; }catch(e){ return 0; } };
  const noteDeckIdx=React.useCallback(i=>{ try{ const sd=Handoff.scanResult.get({}); if(sd.deckIdx!==i){ sd.deckIdx=i; Handoff.openWine(sd); } }catch(e){} },[]);
  const deckStyle=useDeckStyle();
  const appTheme=useTheme();
  const curr=React.useMemo(()=>Regional.current(),[]);
  const match=React.useMemo(()=>wine?TasteMatch.assess(wine,WineHistory.getAll()):null,[wine,ratingsVersion]);
  const {gen,loading}=useScanContent(confirmed?wine:null,match);

  // Save the scan once we know which wine it is. A wine picked from a list is a shelf check.
  const trackedRef=React.useRef(false);
  React.useEffect(()=>{
    // Opened from history (a Home reminder): it's already saved, and reopening isn't a rescan.
    if(!wine||!confirmed||trackedRef.current||source==='history'||source==='suggestion'||source==='search'||scanData.tracked) return;
    trackedRef.current=true;
    // Coming back to this screen (from Details, say) isn't another scan.
    try{ const sd=Handoff.scanResult.get({}); sd.tracked=true; Handoff.openWine(sd); }catch(e){}
    const isNew=!WineHistory.find(wine);
    WineHistory.track(wine);
    if(isNew&&source==='list') WineHistory.setScanIntent(wine.name,wine.vintage,'checking');
    // The grape and region open first: the "New grape" moment is written as the XP is awarded, and reads whether its quiz is open.
    if(source==='camera'){ ScanFlow.unlockLearning(wine); ScanFlow.awardScanXP(wine); }
  },[wine,confirmed]);

  function applyEdit(patch){
    const before=wine, next={...wine,...patch,confidence:'high'};
    if(WineHistory.find(before)) WineHistory.update(WineHistory.find(before).name,WineHistory.find(before).vintage,patch);
    try{ const sd=Handoff.scanResult.get({}); sd.wine=next; Handoff.openWine(sd); }catch(e){}
    setWine(next); setEditing(false); confirm();
  }
  function confirm(){ Handoff.setConfirmed(confirmKey); setConfirmed(true); }
  // A suggestion isn't saved until the user acts on it (save for later, rate, Blind Call).
  function setIntent(v){ if(!wine) return; if(!WineHistory.find(wine)) WineHistory.track(wine); const e=WineHistory.find(wine); WineHistory.setScanIntent(e.name,e.vintage,v); }

  if(!wine){
    const failed=scanData.reason&&scanData.reason!=='no_wine_label';
    return <div style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:14,padding:32}}>
      <Icon n="camera" sz={40} col={C.mid}/>
      <div style={{fontSize:17,fontWeight:600,color:C.ink,fontFamily:C.P,textAlign:'center'}}>{scanData.reason==='no_wine_label'?'No label detected':failed?'The scan didn\'t go through':'Nothing scanned yet'}</div>
      <div style={{fontSize:15,color:C.mid,fontFamily:C.P,textAlign:'center',lineHeight:1.5}}>{failed?'We couldn\'t reach the wine reader. Check your connection and try again.':'Point the camera straight at the front label and hold steady.'}</div>
      <Btn primary onClick={()=>nav('camera')}>Try again</Btn>
    </div>;
  }

  // The story and the deck are always on the dark stage; the result and "Is this it?" follow the
  // appearance picked on Profile (the app's DeckTheme, pwa-app.jsx).
  const reveal=confirmed&&(view==='reveal'||view==='story-end'), story=reveal||(confirmed&&view==='deck'), stage=story?_DECK_DARK:appTheme;
  return <DeckTheme.Provider value={stage}><div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:stage.bg}}>
    {!reveal&&<ScanHeader wine={wine} nav={navH} back={view==='deck'&&confirmed?deckBack:back} plain={!(confirmed&&view==='deck')}/>}
    {!confirmed
      ? <ConfirmGate wine={wine} onYes={confirm} onEdit={()=>setEditing(true)} nav={navH}
          onAlt={alt=>{ if(alt.patch) applyEdit(alt.patch); else setEditing('vintage'); }}/>
      : view==='reveal'||view==='story-end'
        ? <ScanReveal key={view} backRef={stepRef} startAt={view==='story-end'?'end':undefined} wine={wine} match={match} gen={gen} existingRating={existingRating} nav={navH} showPro={showPro} curr={curr}
            onRated={()=>{ setIntent('tasted'); setRatingsVersion(v=>v+1); }}
            onSaveForLater={()=>setIntent('checking')}
            onDone={v=>{ if(v==='saved') setIntent('checking'); if(v==='detail'){ setViewRaw('result'); navH('detail'); return; } if(v==='home'){ setViewRaw('result'); navH('home'); return; } if(v==='deck') fromStory.current=true; setView(v); }}/>
      : view==='deck'
        ? <CardDeck key={deckStyle} backRef={stepRef} onEdit={()=>setEditing(true)} deckStyle={deckStyle} wine={wine} gen={gen} loading={loading} match={match} showPro={showPro}
            curr={curr} scanData={scanData} existingRating={existingRating} nav={navH} startIdx={deckStart()} onIdx={noteDeckIdx}
            onRated={()=>{ setIntent('tasted'); setRatingsVersion(v=>v+1); }}
            onSaveForLater={()=>{ setIntent('checking'); setView('saved'); }}
            onBlindCall={()=>setIntent('tasting')}/>
        : <ScanResult wine={wine} match={match} curr={curr} scanData={scanData} existingRating={existingRating} nav={navH} showPro={showPro}
            view={view} setView={setView} onEdit={()=>setEditing(true)}
            onRated={()=>{ setIntent('tasted'); setRatingsVersion(v=>v+1); }}
            onSaveForLater={()=>{ setIntent('checking'); setView('saved'); }}
            onDeck={()=>setView('deck')} onStory={source==='search'?()=>setView('reveal'):null}/>}
    {editing&&<EditWineSheet wine={wine} focus={editing==='vintage'?'vintage':null} onSave={applyEdit} onClose={()=>setEditing(false)}/>}
    <ScanStyles/>
  </div></DeckTheme.Provider>;
}

/* Keyframes and the deck's touch rules, shared by the scan screen and the first-scan story. */
function ScanStyles(){
  return <style>{`
      @keyframes scSpin{to{transform:rotate(360deg)}}
      @keyframes scSheet{from{transform:translateY(100%)}to{transform:translateY(0)}}
      @keyframes scFade{from{opacity:0}to{opacity:1}}
      @keyframes scRise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
      @keyframes scPop{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}
      .sc-scroll::-webkit-scrollbar{display:none}
      /* Every element in the swipe deck leaves horizontal drags to the deck (vertical scrolling
         still works); touch-action is decided where the finger lands, so the card alone isn't
         enough. Sliders keep their own drag. */
      .sc-swipe,.sc-swipe *{touch-action:pan-y}
      .sc-swipe input[type=range],.sc-swipe [role=slider],.sc-swipe [role=slider] *{touch-action:none}
    `}</style>;
}

/* The first scan, as the last part of onboarding: this bottle's story, with what each feature will
   do for them (FirstScan), ending on their
   first score or Save for later. Later scans use the ordinary result screen. */
function FirstScanStory({wine,onDone}){
  const [ver,setVer]=React.useState(0);
  const match=React.useMemo(()=>TasteMatch.assess(wine,WineHistory.getAll()),[wine,ver]);
  const {gen,loading}=useScanContent(wine,match);
  const curr=React.useMemo(()=>Regional.current(),[]);
  const deckStyle=useDeckStyle();
  const intent=v=>{ const e=WineHistory.find(wine); if(e) WineHistory.setScanIntent(e.name,e.vintage,v); };
  const [scoredAlready]=React.useState(()=>(WineHistory.find(wine)||{}).rating||0);
  const revealing=!_revealOff();
  return <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:'#0F0F0F',paddingTop:revealing?0:'env(safe-area-inset-top)'}}>
    {!revealing&&<div style={{padding:'14px 18px 8px',flexShrink:0,display:'flex',alignItems:'flex-start',gap:12}}>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:13,fontWeight:700,color:'#E05A74',fontFamily:C.P,letterSpacing:'0.08em',textTransform:'uppercase'}}>Your first bottle</div>
        <div style={{fontSize:20,fontWeight:800,color:'#fff',fontFamily:C.P,lineHeight:1.2,marginTop:2}}>{WineDNA.shownName(wine)}</div>
        <div style={{fontSize:14,color:'rgba(255,255,255,0.6)',fontFamily:C.P,marginTop:2}}>Here's its story, and what Vinterest will do with every bottle after it.</div>
      </div>
      <span onClick={onDone} role="button" style={{fontSize:15,fontWeight:600,color:'rgba(255,255,255,0.6)',fontFamily:C.P,cursor:'pointer',paddingTop:2}}>Skip</span>
    </div>}
    {/* Coming back from the questions, the bottle is already scored: the deck shows that score
        rather than asking again beside a meter that already counts it. */}
    {!_revealOff()
      ?<ScanReveal wine={wine} match={match} gen={gen} existingRating={scoredAlready} firstScan nav={()=>{}} curr={curr} onFinish={onDone}
          onRated={()=>{ intent('tasted'); setVer(v=>v+1); }} onSaveForLater={()=>{ intent('checking'); onDone(); }}/>
      :<DeckTheme.Provider value={_DECK_DARK}><CardDeck key={deckStyle} deckStyle={deckStyle} wine={wine} gen={gen} loading={loading} match={match} curr={curr} scanData={{}} existingRating={scoredAlready}
      nav={()=>{}} firstScan onFinish={onDone}
      onRated={()=>{ intent('tasted'); setVer(v=>v+1); }}
      onSaveForLater={()=>{ intent('checking'); onDone(); }}
      onBlindCall={()=>intent('tasting')}/></DeckTheme.Provider>}
    <ScanStyles/>
  </div>;
}

function ScanHeader({wine,nav,back,plain}){ const T=useTheme(); // plain: just Back and Details, when the screen names the wine itself
  return <div style={{padding:'12px 16px 10px',flexShrink:0,display:'flex',alignItems:'center',gap:12,background:T.dark?T.bg:T.card,borderBottom:`1px solid ${T.line}`}}>
    <div role="button" aria-label="Back" onClick={back} style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',flexShrink:0}}>
      <Icon n="back" sz={16} col={T.ink}/>
    </div>
    <div style={{flex:1,minWidth:0}}>
      {plain?null:<>
      <div style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P,lineHeight:1.15,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{WineDNA.shownName(wine)}</div>
      <div style={{fontSize:13,color:T.mid,fontFamily:C.P,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{[wine.vintage&&wine.vintage!==0?wine.vintage:'NV',wine.region!==wine.country?wine.region:null,wine.country].filter(Boolean).join(' · ')}</div>
      </>}
    </div>
    <div onClick={()=>nav('detail')} style={{flexShrink:0,display:'flex',alignItems:'center',gap:4,padding:'7px 12px',borderRadius:20,background:T.soft,border:`1px solid ${T.line}`,cursor:'pointer',whiteSpace:'nowrap'}}>
      <span style={{fontSize:13,fontWeight:600,color:T.ink2,fontFamily:C.P}}>Details</span>
      <Icon n="chevron" sz={12} col={T.mid}/>
    </div>
  </div>;
}

/* Name, producer, vintage and place, as read from the label. */
function WineIdentity({wine}){ const T=useTheme();
  const col=T.lift(_typeCol(wine));
  return <div>
    <div style={{fontSize:13,fontWeight:700,color:col,fontFamily:C.P,letterSpacing:'0.08em',textTransform:'uppercase'}}>{[wine.type||'Red',wine.country].filter(Boolean).join(' · ')}</div>
    <div style={{fontSize:T.dark?24:21,fontWeight:800,color:T.ink,fontFamily:C.P,lineHeight:1.2,marginTop:3}}>{_wineTitle(wine)}</div>
    <div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginTop:2}}>{[wine.producer,WineDNA.grapeLine(wine),wine.region!==wine.country?wine.region:null].filter(Boolean).join(' · ')}</div>
  </div>;
}

/* ── "Is this it?" — only when Claude couldn't read the label clearly ── */
function ConfirmGate({wine,onYes,onAlt,onEdit,nav}){ const T=useTheme();
  return <div className="sc-scroll" style={{flex:1,overflowY:'auto',padding:'22px 20px 28px',display:'flex',flexDirection:'column',gap:16,animation:'scFade .25s ease'}}>
    <div>
      <div style={{fontSize:13,fontWeight:700,color:T.amber,letterSpacing:'0.1em',textTransform:'uppercase',fontFamily:C.P}}>Check the label</div>
      <div style={{fontSize:23,fontWeight:800,color:T.ink,fontFamily:C.P,lineHeight:1.2,marginTop:4}}>Is this the right wine?</div>
      <div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.5,marginTop:6}}>We couldn't read all of the label, so we're not certain. A wrong wine would skew your WineDNA, so it's worth a second.</div>
    </div>
    <Flat style={{padding:16}}><WineIdentity wine={wine}/></Flat>
    <Btn primary full onClick={onYes}>Yes, that's it</Btn>
    {(alt=>alt&&<div data-testid="confirm-alt"><Btn full onClick={()=>onAlt(alt)}>{alt.label}</Btn></div>)(ScanFlow.alternative(wine))}
    <Btn full onClick={onEdit}>Edit the details</Btn>
    <div onClick={()=>nav('camera')} style={{textAlign:'center',fontSize:15,fontWeight:600,color:T.mid,fontFamily:C.P,cursor:'pointer'}}>Scan again</div>
  </div>;
}

/* ── correct a misread label ── */
function EditWineSheet({wine,focus,onSave,onClose}){
  const TYPES=['red','white','rosé','sparkling','orange','dessert','fortified'];
  const [f,setF]=React.useState(()=>({name:WineDNA.tidyName(WineDNA.plainName(wine.name||''),wine),producer:wine.producer||'',vintage:wine.vintage&&wine.vintage!==0?String(wine.vintage):'',
    type:(wine.type||'red').toLowerCase(),grapes:(wine.grapes||[]).join(', '),region:wine.region||'',country:wine.country||''}));
  const set=k=>e=>setF(x=>({...x,[k]:e.target.value}));
  const input={width:'100%',boxSizing:'border-box',padding:'10px 12px',borderRadius:10,border:`1.5px solid ${C.line}`,fontSize:16,fontFamily:C.P,color:C.ink,background:C.white};
  const lab={fontSize:13,fontWeight:700,color:C.mid,fontFamily:C.P,marginBottom:4};
  function save(){
    const v=f.vintage.trim(), y=/^\d{4}$/.test(v)?Number(v):null;
    onSave({name:WineDNA.plainName(f.name.trim()||wine.name),producer:f.producer.trim(),vintage:y,type:f.type,
      grapes:f.grapes.split(',').map(g=>g.trim()).filter(Boolean),region:f.region.trim(),country:f.country.trim()});
  }
  return ReactDOM.createPortal(<div onClick={onClose} style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.45)',zIndex:9000,display:'flex',alignItems:'flex-end',justifyContent:'center'}}>
    <div onClick={e=>e.stopPropagation()} className="sc-scroll" style={{width:'100%',maxWidth:520,maxHeight:'88vh',overflowY:'auto',background:C.bg,borderRadius:'20px 20px 0 0',padding:'18px 20px 28px',animation:'scSheet .25s ease',display:'flex',flexDirection:'column',gap:12}}>
      <div style={{fontSize:19,fontWeight:800,color:C.ink,fontFamily:C.P}}>Edit wine details</div>
      <div><div style={lab}>Wine name</div><input style={input} aria-label="Wine name" value={f.name} onChange={set('name')}/></div>
      <div><div style={lab}>Producer</div><input style={input} aria-label="Producer" value={f.producer} onChange={set('producer')}/></div>
      <div style={{display:'flex',gap:10}}>
        <div style={{flex:1}}><div style={lab}>Vintage</div><input style={input} inputMode="numeric" placeholder="NV" aria-label="Vintage" autoFocus={focus==='vintage'} value={f.vintage} onChange={set('vintage')}/></div>
        <div style={{flex:2}}><div style={lab}>Grapes</div><input style={input} placeholder="e.g. Grenache, Syrah" aria-label="Grapes" value={f.grapes} onChange={set('grapes')}/></div>
      </div>
      <div>
        <div style={lab}>Type</div>
        <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
          {TYPES.map(t=><div key={t} onClick={()=>setF(x=>({...x,type:t}))} style={{padding:'7px 12px',borderRadius:20,border:`1.5px solid ${f.type===t?C.cr:C.line}`,background:f.type===t?C.cr:C.white,color:f.type===t?'#fff':C.ink2,fontSize:14,fontWeight:600,fontFamily:C.P,cursor:'pointer',textTransform:'capitalize'}}>{t}</div>)}
        </div>
      </div>
      <div style={{display:'flex',gap:10}}>
        <div style={{flex:1}}><div style={lab}>Region</div><input style={input} aria-label="Region" value={f.region} onChange={set('region')}/></div>
        <div style={{flex:1}}><div style={lab}>Country</div><input style={input} aria-label="Country" value={f.country} onChange={set('country')}/></div>
      </div>
      <div style={{fontSize:13,color:C.mid,fontFamily:C.P,lineHeight:1.5}}>The style estimates (body, acidity and so on) stay as read from the label.</div>
      <Btn primary full onClick={save}>Save</Btn>
      <div onClick={onClose} style={{textAlign:'center',fontSize:15,fontWeight:600,color:C.mid,fontFamily:C.P,cursor:'pointer'}}>Cancel</div>
    </div>
  </div>,document.body);
}

/* ── the result: everything needed to decide, on one screen ── */
/* The price, as the result shows it: the shop estimate (or the price found in shops now), the
   list's price against it when the wine came from a wine list, and how it sits against their usual
   spend. Shared by the result screen and the deck's first card, so the story's flow keeps it. */
function ScanPrice({wine,match,curr,scanData,sub,boxStyle}){ const T=useTheme(); // boxStyle: a frame drawn only when there's a price to show
  const [shop,setShop]=React.useState(()=>curr.isTravel?null:ScanFlow.shopPrice(wine,curr));
  const [shopFound,setShopFound]=React.useState(false); // from current shop listings, not an estimate
  React.useEffect(()=>{ let live=true; ScanFlow.shopEstimate(wine,curr).then(d=>{ if(live&&d){ setShop(d.mid); setShopFound(d.source==='search'); } }); return()=>{ live=false; }; },[wine&&wine.name,curr.code]);
  // A list read abroad is priced in its own currency: compare like with like.
  const lc=scanData&&scanData.listCurrency;
  const list=scanData&&scanData.listPrice?(lc&&lc!==curr.code?scanData.listPrice/(USD_FX[lc]||1)*(USD_FX[curr.code]||1):scanData.listPrice):null;
  const mk=ScanFlow.markup(list,shop);
  const sweet=match&&match.profile&&match.profile.value&&match.profile.value.sweetSpot;
  if(!shop&&!list) return null;
  return <div data-testid="scan-price" style={boxStyle}>
    <div style={{...sub,marginBottom:6}}>Price</div>
    {shop&&<div style={{display:'flex',alignItems:'baseline',gap:8}}>
      <span style={{fontSize:15,color:T.ink,fontFamily:C.P,flex:1}}>{curr.isTravel?`In shops in ${curr.label}`:'In shops'}</span>
      <span style={{fontSize:15,fontWeight:800,color:T.ink,fontFamily:C.P}}>about {ScanFlow.money(shop,curr)}</span>
      <span style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{shopFound?'in shops now':'est.'}</span>
    </div>}
    {list&&<div style={{display:'flex',alignItems:'baseline',gap:8,marginTop:4}}>
      <span style={{fontSize:15,color:T.ink,fontFamily:C.P,flex:1}}>On this list</span>
      <span style={{fontSize:15,fontWeight:800,color:T.ink,fontFamily:C.P}}>{ScanFlow.money(list,curr)}</span>
      {mk&&<span style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{mk.ratio.toFixed(1)}× shop</span>}
    </div>}
    {mk&&<div style={{fontSize:13,color:T.ink2,fontFamily:C.P,marginTop:4}}>{mk.text}</div>}
    {sweet&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:6}}>Your Outstanding {match.profile.label.toLowerCase()} usually cost {sweet}.</div>}
    {/* Until WineDNA has a sweet spot from their own scores, compare with the spend they gave. */}
    {!sweet&&shop&&(()=>{ const fit=UserPrefs.spendFit(shop,curr), b=UserPrefs.budget(curr); if(!fit) return null;
      return <div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:6}}>{fit==='within'?`Within your usual spend (${b.label}).`:fit==='above'?`Above your usual spend (${b.label}).`:`Below your usual spend (${b.label}).`}</div>; })()}
  </div>;
}

function ScanResult({wine,match,curr,scanData,existingRating,nav,showPro,view,setView,onEdit,onRated,onSaveForLater,onDeck,onStory}){
  const T=useTheme();
  const col=T.tone[match?match.tone:'neutral'], typeCol=T.lift(_typeCol(wine));
  const [shop,setShop]=React.useState(()=>curr.isTravel?null:ScanFlow.shopPrice(wine,curr));
  const [shopFound,setShopFound]=React.useState(false); // from current shop listings, not an estimate
  React.useEffect(()=>{ let live=true; ScanFlow.shopEstimate(wine,curr).then(d=>{ if(live&&d){ setShop(d.mid); setShopFound(d.source==='search'); } }); return()=>{ live=false; }; },[wine&&wine.name,curr.code]);
  // A list read abroad is priced in its own currency: compare like with like.
  const lc=scanData.listCurrency;
  const list=scanData.listPrice?(lc&&lc!==curr.code?scanData.listPrice/(USD_FX[lc]||1)*(USD_FX[curr.code]||1):scanData.listPrice):null;
  const sub={fontSize:13,fontWeight:700,color:T.mid,fontFamily:C.P,textTransform:'uppercase',letterSpacing:'0.06em'};
  // Each section arrives a beat after the one above, the way the story's scenes do.
  const rise=i=>({animation:`scRise .5s cubic-bezier(.2,.7,.2,1) ${i*0.08}s both`});
  const glass={borderTop:`1px solid ${T.line}`,padding:'16px 0'};
  return <div style={{flex:1,minHeight:0,position:'relative',display:'flex',flexDirection:'column'}}>
    {/* The stage glows in the wine type's colour, as the story does. */}
    <div aria-hidden="true" style={{position:'absolute',top:-40,left:0,right:0,height:300,background:`radial-gradient(ellipse at 50% 0%, ${_alpha(typeCol,T.dark?0.42:0.14)}, transparent 68%)`,pointerEvents:'none',animation:'scFade 1s ease both'}}/>
    <div className="sc-scroll" style={{flex:1,overflowY:'auto',padding:'16px 16px 28px',display:'flex',flexDirection:'column',gap:12,position:'relative'}}>
    <div style={{padding:'6px 2px 2px',...rise(0)}}>
      <WineIdentity wine={wine}/>
      <div style={{display:'flex',alignItems:'center',gap:10,marginTop:10,flexWrap:'wrap'}}>
        <span onClick={onEdit} style={{fontSize:13,fontWeight:600,color:T.lift(C.cr),fontFamily:C.P,cursor:'pointer'}}>Not right? Edit</span>
      </div>
    </div>

    <Flat style={{padding:16,...rise(1)}}>
      <div style={{display:'flex',alignItems:'center',gap:14}}>
        <MatchRing match={match} size={104} rated={existingRating}/>
        <div style={{flex:1,minWidth:0}}>
          {existingRating>0
            ?<div style={{fontSize:20,fontWeight:800,color:T.tone[ParkerScale.tone(existingRating)],fontFamily:C.P,lineHeight:1.2}}>{ParkerScale.label(existingRating)}</div>
            :<div style={{fontSize:20,fontWeight:800,color:match&&match.pct!=null?col:T.ink,fontFamily:C.P,lineHeight:1.2}}>{match?match.label:'—'}</div>}
          {existingRating>0
            ?<div data-testid="rated-line" style={{fontSize:15,color:T.mid,fontFamily:C.P,marginTop:3,lineHeight:1.45}}>{TasteMatch.ratedLine(match,existingRating)}</div>
            :match&&match.expected!=null
            ?<div style={{fontSize:15,color:T.mid,fontFamily:C.P,marginTop:3}}>{`Likely about ${match.expected} from you · ${match.expectedLabel}`}</div>
            :match&&match.verdict==='early'?null
            :<div style={{fontSize:15,color:T.mid,fontFamily:C.P,marginTop:3,lineHeight:1.45}}>{match&&match.summary}</div>}
          {match&&match.expected!=null&&match.bar!=null&&!(existingRating>0)&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:2}}>{match.pct}% sure you'd rate it {match.bar}+, your usual for {match.breakdownLabel}</div>}
          {match&&match.confidence==='low'&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:2}}>Rough guess</div>}
        </div>
      </div>
      {/* Too early for a match: show how close it is and what it unlocks, not just a dash. */}
      {match&&match.verdict==='early'&&<div style={{marginTop:14}}><MatchComingSoon wine={wine} compact/></div>}
      {match&&(match.reasons.length>0||match.expected!=null)&&<div style={{marginTop:14,paddingTop:12,borderTop:`1px solid ${T.line}`}}>
        {/* Below More (DetailLevel): the top reason either way; the rest and "Why N%?" come with More. */}
        <MatchReasons match={match} showSummary={match.expected!=null} brief={!DetailLevel.at('more')} priceNote={TasteMatch.priceNote(wine,list||shop,WineHistory.getAll(),curr)}/>
        {DetailLevel.at('more')&&<MatchBreakdown match={match}/>}
      </div>}
    </Flat>

    {view==='rate'
      ? <Flat style={{padding:16,...rise(2)}}><RatingPanel wine={wine} existingRating={existingRating} nav={nav} showPro={showPro} curr={curr} onRated={onRated} onSaveForLater={existingRating?null:onSaveForLater}/></Flat>
      : view==='saved'
        ? <><Flat style={{padding:16,display:'flex',flexDirection:'column',gap:10,alignItems:'center',textAlign:'center',...rise(2)}}>
            <div style={{width:48,height:48,borderRadius:24,background:_alpha(typeCol,0.22),display:'flex',alignItems:'center',justifyContent:'center'}}><Icon n="check" sz={22} col={typeCol}/></div>
            <div style={{fontSize:18,fontWeight:800,color:T.ink,fontFamily:C.P}}>Saved for later</div>
            <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>It won't count towards your WineDNA until you buy or taste it. Next time you open the app we'll ask whether you bought it.</div>
            <div role="button" onClick={()=>setView('rate')} style={{fontSize:15,fontWeight:700,color:T.lift(C.cr),fontFamily:C.P,cursor:'pointer'}}>Already tasted it? Rate it instead →</div>
          </Flat>
          <Flat style={{padding:16,...rise(3)}}><KeepLearning wine={wine} nav={nav} showPro={showPro} reveal intro="Shopping? Learn a little about it before you decide."/></Flat>
          <div style={{display:'flex',gap:10,...rise(4)}}>
            <Btn full onClick={()=>nav('mywines')}>My Wines</Btn>
            <Btn primary full onClick={()=>nav('camera')}>Scan another</Btn>
          </div></>
        : <div style={rise(2)}>
            {/* Three next steps as full-width rows, straight under the match: learning about the
                wine is as easy to reach as rating or saving it. */}
            <div style={{fontSize:13,fontWeight:700,color:T.mid,letterSpacing:'0.07em',textTransform:'uppercase',fontFamily:C.P,margin:'2px 2px 8px'}}>What next?</div>
            <div style={{display:'flex',flexDirection:'column',gap:8}}>
              {[
                // A bottle found by name (WineSearch) didn't play the story, since it wasn't scanned: it's here instead.
                ...(onStory?[{key:'story',icon:'wine',label:'See its story',sub:'The label, its match, the grape and the place, in half a minute',on:onStory}]:[]),
                {key:'learn',icon:'book',label:'Learn more about this wine',sub:'The house, the year, how it\'s made, the table',on:onDeck},
                {key:'rate',icon:'star',label:existingRating?`Re-rate it (${existingRating})`:'Rate it',sub:existingRating?'Changed your mind?':'Rate it to sharpen your WineDNA',on:()=>setView('rate')},
                ...(existingRating?[]:[{key:'save',icon:'bookmark',label:'Save for later',sub:'Shopping, or not tasted yet',on:onSaveForLater}]),
              ].map(x=>(
                <div key={x.key} role="button" onClick={x.on} style={{...glass,borderRadius:14,padding:'12px 14px',display:'flex',alignItems:'center',gap:12,cursor:'pointer'}}>
                  <div style={{width:38,height:38,borderRadius:19,background:_alpha(typeCol,0.22),display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}><Icon n={x.icon} sz={18} col={typeCol}/></div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:16,fontWeight:800,color:T.ink,fontFamily:C.P,lineHeight:1.25}}>{x.label}</div>
                    <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.35}}>{x.sub}</div>
                  </div>
                  <Icon n="chevron" sz={14} col={T.mid}/>
                </div>
              ))}
            </div>
          </div>}

    {(match&&match.style||shop||list)&&<Flat style={{padding:16,display:'flex',flexDirection:'column',gap:10,...rise(3)}}>
      {match&&match.style&&<div>
        <div style={{...sub,marginBottom:4}}>Style</div>
        <div style={{fontSize:15,color:T.ink,fontFamily:C.P,lineHeight:1.5}}>{match.style}</div>
        <div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:2}}>{scanData&&scanData.source==='search'?'Estimated from what\'s known about this wine: what it\'s typically like.':'Estimated from the label: what this wine is typically like.'}</div>
      </div>}
      {(shop||list)&&<div style={{paddingTop:match&&match.style?10:0,borderTop:match&&match.style?`1px solid ${T.line}`:'none'}}><ScanPrice wine={wine} match={match} curr={curr} scanData={scanData} sub={sub}/></div>}
    </Flat>}

    </div>
  </div>;
}

/* ── card content model: "Learn more about this wine" ──
   The layer after the scan story, for the ones who want more. The story has already given the
   match, how the wine will feel, the grape, the place and one line to say; these go deeper and
   never repeat it: the match in full, the house, the year, how it's made, the appellation in
   depth, the table, Blind Call, and what's next. Each card opens on a line and keeps its
   paragraph behind "More" (below the More detail level); the words come from WineDeep, written
   on demand the first time the deck is opened, over the checked facts in knowledge.json. */
function buildCards({match,wine}){
  // Every card in the wine type's colourway (crimson for a red, gold for a white, blue for
  // sparkling: _TYPE_COLORS), not a colour per card.
  const a=_typeCol(wine), soft=null;
  return [
    match&&match.verdict==='early'
      ?{key:'match',accent:a,soft,icon:'compass',eyebrow:'Your match',kind:'first-match'}
      :{key:'match',accent:a,soft,icon:'compass',eyebrow:'Your match',kind:'match'},
    {key:'house',accent:a,soft,icon:'user',eyebrow:'The house',kind:'house'},
    {key:'year',accent:a,soft,icon:'bookmark',eyebrow:'The year',kind:'year'},
    {key:'made',accent:a,soft,icon:'grape',eyebrow:'How it\'s made',kind:'made'},
    {key:'region',accent:a,soft,icon:'globe',eyebrow:'The region',kind:'region'},
    {key:'table',accent:a,soft,icon:'fork',eyebrow:'At the table',kind:'table'},
    {key:'taste',accent:a,soft,icon:'wine',eyebrow:'While you taste',kind:'taste'},
    {key:'next',accent:a,soft,icon:'book',eyebrow:'Next from here',kind:'next'},
    {key:'finish',accent:a,soft,icon:'star',eyebrow:'Rate it',kind:'finish'},
  ];
}

/* Before there are enough scores for a match: a WineDNA meter for this wine's type, what unlocks,
   and (unless compact) a clearly labelled example of a personal match. */
function MatchComingSoon({wine,compact}){ const T=useTheme();
  const p=React.useMemo(()=>FirstScan.progress(wine,WineHistory.getAll()),[wine&&wine.name]);
  const ex=FirstScan.example(wine), col=_typeCol(wine);
  return <div style={{display:'flex',flexDirection:'column',gap:12}}>
    <div style={{fontSize:compact?16:18,fontWeight:800,color:T.ink,fontFamily:C.P,lineHeight:1.3}}>
      {p.n===0?`Your WineDNA starts with your first rating`:`${p.n} of ${p.need} ${p.many} rated`}</div>
    <div style={{display:'flex',gap:6}} aria-label={`${p.n} of ${p.need} ${p.many} rated`}>
      {Array.from({length:p.need},(_,i)=><div key={i} style={{flex:1,height:8,borderRadius:4,background:i<p.n?col:T.line}}/>)}
    </div>
    <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>
      Rate {p.left===1?'one more':p.left} {p.left===1?p.one:p.many} and every {p.one} you scan shows how much you'll like it, before you buy it or as you try it, worked out from your own ratings, not critics'.</div>
    {/* Laid out like the real match card, ring at near full size, and labelled as an example. */}
    {!compact&&<div style={{padding:'14px 14px 16px',borderRadius:12,background:T.soft,border:`1px solid ${T.line}`,display:'flex',flexDirection:'column',alignItems:'center',gap:8,textAlign:'center'}}>
      <div style={{fontSize:12,fontWeight:700,color:T.mid,fontFamily:C.P,letterSpacing:'0.08em',textTransform:'uppercase'}}>Example</div>
      <MatchRing match={{pct:ex.pct,tone:'good'}} size={120}/>
      <div style={{fontSize:18,fontWeight:800,color:T.green,fontFamily:C.P}}>{ex.label}</div>
      <div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.4}}>{ex.line}</div>
    </div>}
  </div>;
}

/* Renders the body of one card. From More (DetailLevel) everything shows; below it each card

/* Renders the body of one card. From More (DetailLevel) everything shows; below it each card
   opens on its picture and main line, and the rest (the reasons, the regional detail, more lines
   to say, the price note) waits behind "More" on that card. */
function CardFace({card,ctx}){ const T=useTheme();
  const [expanded,setExpanded]=React.useState(()=>DetailLevel.at('more'));
  const {wine,gen,loading,match,curr,scanData}=ctx;
  const a=T.lift(card.accent);
  const P=C.P;
  // The app's own sizes (titles 19, text 16): a card holds a paragraph, not a headline.
  const H=({children})=><div style={{fontSize:19,fontWeight:800,color:T.ink,fontFamily:P,lineHeight:1.25,letterSpacing:'-0.01em'}}>{children}</div>;
  const Body=({children,dim})=><div style={{fontSize:dim?15:16,color:dim?T.mid:T.ink2,fontFamily:P,lineHeight:1.55}}>{children}</div>;
  const Sub=({children})=><div style={{fontSize:12.5,fontWeight:700,color:T.mid,fontFamily:P,letterSpacing:'0.06em',textTransform:'uppercase'}}>{children}</div>;
  // The checked facts under a card, in a quiet box.
  const Facts=({rows})=>rows.filter(r=>r&&r[1]).length?<div style={{padding:'10px 12px',borderRadius:12,background:T.soft,border:`1px solid ${T.line}`,display:'flex',flexDirection:'column',gap:6}}>
    {rows.filter(r=>r&&r[1]).map(([k,v],i)=><div key={i} style={{fontSize:14,color:T.ink2,fontFamily:P,lineHeight:1.45}}><span style={{fontWeight:700,color:T.ink}}>{k}: </span>{v}</div>)}
  </div>:null;
  const deep=ctx.deep, facts=ctx.facts||{};
  // One of WineDeep's cards: its line, its paragraph behind More, the wait while it's written.
  const Deep=({f,fallback})=>{ const v=deep&&deep[f];
    if(!v&&ctx.deepLoading) return <WritingWait compact wine={wine} col={a} sub="Learn more about this wine"/>;
    return <>
      <Body>{(v&&v.line)||fallback||'—'}</Body>
      {v&&v.more&&(expanded?<Body dim>{v.more}</Body>:<More/>)}
    </>; };
  const More=()=>expanded?null:<div role="button" data-card-more onClick={e=>{ e.stopPropagation(); setExpanded(true); }}
    style={{alignSelf:'flex-start',fontSize:15,fontWeight:700,color:a||C.cr,fontFamily:P,cursor:'pointer',padding:'2px 0'}}>More →</div>;

  // What the result screen led with, shared by both forms of the first card (a match, or the meter
  // while there are too few ratings): the label's reading with a way to correct it, the Style line
  // and the price. Dropping any of these loses something the person had on the result screen.
  const idLine=[wine.producer,WineDNA.grapeLine(wine),wine.region!==wine.country?wine.region:null].filter(Boolean).join(' · ');
  const identityRow=(idLine||ctx.onEdit)?<div data-testid="deck-identity" style={{width:'100%',textAlign:'left',display:'flex',alignItems:'baseline',gap:10,flexWrap:'wrap'}}>
    {idLine&&<div style={{flex:1,minWidth:0,fontSize:14,color:T.mid,fontFamily:P,lineHeight:1.45}}>{idLine}</div>}
    {ctx.onEdit&&<span role="button" onClick={e=>{ e.stopPropagation(); ctx.onEdit(); }} style={{fontSize:13,fontWeight:600,color:T.lift(C.cr),fontFamily:P,cursor:'pointer',whiteSpace:'nowrap'}}>Not right? Edit</span>}
  </div>:null;
  const priceBox=<ScanPrice wine={wine} match={match} curr={curr} scanData={scanData} sub={{fontSize:13,fontWeight:700,color:T.mid,fontFamily:P,letterSpacing:'0.06em',textTransform:'uppercase'}}
    boxStyle={{width:'100%',textAlign:'left',padding:'12px 14px',borderRadius:12,background:T.soft,border:`1px solid ${T.line}`}}/>;
  const styleBox=match&&match.style?<div style={{width:'100%',textAlign:'left',padding:'12px 14px',borderRadius:12,background:T.soft,border:`1px solid ${T.line}`}}>
    <div style={{fontSize:13,fontWeight:700,color:T.mid,fontFamily:P,letterSpacing:'0.06em',textTransform:'uppercase',marginBottom:4}}>Style</div>
    <div style={{fontSize:15,color:T.ink,fontFamily:P,lineHeight:1.5}}>{match.style}</div>
    <div style={{fontSize:13,color:T.mid,fontFamily:P,marginTop:2}}>Estimated from the label: what this wine is typically like.</div>
  </div>:null;

  if(card.kind==='first-match') return <div style={{display:'flex',flexDirection:'column',gap:16}}>
    {identityRow}
    {priceBox}
    <H>Your match, from your own taste</H>
    <MatchComingSoon wine={wine}/>
    {styleBox}
  </div>;

  if(card.kind==='match'){
    // The result in full: the story gave the number and a reason each way; here is the whole working.
    const rated=(ctx.existingRating||(WineHistory.find(wine)||{}).rating||0);
    return <div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:14,textAlign:'center'}}>
      {identityRow}
      <MatchRing match={match} size={120} rated={rated}/>
      <H>{rated>0?ParkerScale.label(rated):match?match.label:'—'}</H>
      {rated>0
        ?<div data-testid="rated-line" style={{fontSize:15,color:T.mid,fontFamily:P,marginTop:-8,lineHeight:1.45}}>{TasteMatch.ratedLine(match,rated)}</div>
        :match&&match.expected!=null&&<div style={{fontSize:15,color:T.mid,fontFamily:P,marginTop:-8}}>{`Likely about ${match.expected} from you · ${match.expectedLabel}`}</div>}
      {match&&match.expected!=null&&match.bar!=null&&!(rated>0)&&<div style={{fontSize:13,color:T.mid,fontFamily:P,marginTop:-8}}>{match.pct}% sure you'd rate it {match.bar}+, your usual for {WineDNA.NOUNS[WineDNA._t(wine.type)]?.[1]||'wines'}</div>}
      {match&&match.confidence==='low'&&<div style={{fontSize:13,color:T.mid,fontFamily:P,marginTop:-8}}>Rough guess</div>}
      {priceBox}
      <div style={{width:'100%',textAlign:'left',padding:'12px 14px',borderRadius:12,background:T.soft,border:`1px solid ${T.line}`}}>
        <div style={{fontSize:13,fontWeight:700,color:T.mid,fontFamily:P,letterSpacing:'0.06em',textTransform:'uppercase',marginBottom:6}}>{rated>0?'What your other wines predicted':'How we got this'}</div>
        <MatchReasons match={match} col={T.ink2} brief={!expanded} priceNote={TasteMatch.priceNote(wine,WineDNA.priceOf(wine,curr),WineHistory.getAll(),curr)}/>
        {expanded&&match&&match.breakdown&&<div style={{marginTop:4}}><MatchBreakdown match={match}/></div>}
      </div>
      {match&&(match.reasons.length>2||match.breakdown)&&<More/>}
      {styleBox}
    </div>;
  }

  if(card.kind==='house'){
    const classic=facts.classic||[];
    return <div style={{display:'flex',flexDirection:'column',gap:12}}>
      <H>{wine.producer||'The house'}</H>
      <Deep f="house" fallback={facts.isClassic?`One of ${facts.region}'s classic houses.`:wine.producer?`A ${facts.region||wine.region||wine.country} producer.`:'The label didn\'t name a producer.'}/>
      <Facts rows={[[facts.isClassic?'Classic houses here':'Classic houses of '+(facts.region||'the region'),classic.length?classic.join(', '):null]]}/>
    </div>;
  }

  if(card.kind==='year'){
    const y=wine.vintage&&wine.vintage!=='NV'&&wine.vintage!==0?String(wine.vintage):null, w=ScanFlow.drinkWindow(wine), r=deep&&deep.year&&deep.year.rating;
    return <div style={{display:'flex',flexDirection:'column',gap:12}}>
      <H>{y||'Non-vintage'}</H>
      {w&&<div style={{display:'flex',alignItems:'baseline',gap:8,flexWrap:'wrap'}}>
        <span style={{fontSize:16,fontWeight:800,color:a,fontFamily:P}}>{w.word}</span>
        <span style={{fontSize:14,color:T.mid,fontFamily:P}}>{w.line}{w.source==='estimate'?' · a rough estimate':''}</span>
        {r&&r!=='Unknown'&&<span style={{fontSize:12.5,fontWeight:700,color:T.ink,fontFamily:P,padding:'2px 9px',borderRadius:12,background:T.tint(card.accent)}}>{r} vintage</span>}
      </div>}
      <Deep f="year" fallback={y?`The ${y} in ${facts.region||wine.region||wine.country}.`:'A blend of years, made to taste the same every time.'}/>
    </div>;
  }

  if(card.kind==='made'){
    return <div style={{display:'flex',flexDirection:'column',gap:12}}>
      <H>How it's made</H>
      <Deep f="made" fallback={facts.winemaking||(facts.classification?`${facts.region} is a ${facts.classification}: the rules below say how long it waits before release.`:null)}/>
      <Facts rows={[['Classification',facts.classification?`${facts.region} ${facts.classification}`:null],['Ageing rules',facts.agingRules],[facts.grape?`${facts.grape} in the winery`:'',facts.winemaking]]}/>
    </div>;
  }

  if(card.kind==='region'){
    const name=facts.region||wine.region||wine.country;
    return <div style={{display:'flex',flexDirection:'column',gap:12}}>
      <H>{name}</H>
      <Deep f="region" fallback={facts.climate?`${facts.climate}.`:null}/>
      <Facts rows={[['Inside it',(facts.places||[]).length?facts.places.join(', '):null],['Known for',(facts.keyGrapes||[]).length?facts.keyGrapes.join(', '):null]]}/>
      {facts.region&&ctx.nav&&<div role="button" onClick={e=>{ e.stopPropagation(); openRegionPage(facts.region,ctx.nav); }} style={{alignSelf:'flex-start',fontSize:15,fontWeight:700,color:a,fontFamily:P,cursor:'pointer'}}>{facts.region}'s page →</div>}
    </div>;
  }

  if(card.kind==='table'){
    const t=deep&&deep.table, pairs=t&&Array.isArray(t.pairings)?t.pairings.filter(x=>x&&x.food):[], plain=WineDNA.capNotes(wine.food_pairings||[]);
    return <div style={{display:'flex',flexDirection:'column',gap:12}}>
      <H>At the table</H>
      {!t&&ctx.deepLoading?<WritingWait compact wine={wine} col={a} sub="Learn more about this wine"/>:<>
        {t&&t.serve&&<Body>{t.serve}</Body>}
        {pairs.length>0?<div style={{display:'flex',flexDirection:'column',gap:8}}>
          {pairs.slice(0,expanded?3:2).map((x,i)=><div key={i} style={{padding:'10px 12px',borderRadius:12,background:T.tint(card.accent),border:`1px solid ${a}33`}}>
            <div style={{fontSize:15,fontWeight:700,color:T.ink,fontFamily:P}}>{x.food}</div>
            {x.why&&<div style={{fontSize:14,color:T.ink2,fontFamily:P,lineHeight:1.45,marginTop:2}}>{x.why}</div>}
          </div>)}
          {pairs.length>2&&<More/>}
        </div>
        :plain.length>0?<div style={{display:'flex',flexWrap:'wrap',gap:7}}>{plain.map((f,i)=><span key={i} style={{padding:'5px 12px',borderRadius:20,background:T.tint(card.accent),color:T.ink,fontSize:14,fontWeight:600,fontFamily:P,border:`1px solid ${a}33`}}>{f}</span>)}</div>:null}
        {facts.food&&<Facts rows={[[`${facts.grape} and food`,facts.food]]}/>}
      </>}
    </div>;
  }

  if(card.kind==='next'){
    return <div style={{display:'flex',flexDirection:'column',gap:12}}>
      <KeepLearning wine={wine} nav={ctx.nav||(()=>{})} showPro={ctx.showPro} reveal intro="Quizzes and articles this bottle opened, from your WineDNA."/>
    </div>;
  }

  if(card.kind==='taste') return <div style={{display:'flex',flexDirection:'column',gap:14}}>
    <TasteCard wine={wine} gen={gen} accent={a} onBlindCall={ctx.onBlindCall}/>
  </div>;

  if(card.kind==='finish') return null; // rendered specially by deck (needs actions)
  return null;
}

/* ── static taste cues (checking / tasted / post-Blind-Call summary) ── */
function TasteCues({wine,accent}){ const T=useTheme();
  const a=accent||T.ink;
  const cues=[];
  const type=(wine.type||'red').toLowerCase().replace('é','e');
  const showTannins=['red','orange','fortified'].includes(type);
  const isDessertOrFortified=['dessert','fortified'].includes(type);
  const b=wine.body??0.65,tn=wine.tannins??0.55,ac=wine.acidity??0.6,tx=wine.texture,sw=wine.sweetness??0.1;
  cues.push({l:'Body',v:lvl(b,'Light & lithe','Medium-weight','Full & mouth-coating'),tip:'Notice how heavy it feels — does it linger or refresh?'});
  if(showTannins) cues.push({l:'Tannins',v:lvl(tn,'Silky, low grip','Gentle grip','Firm, drying grip'),tip:'That drying feel on your gums and cheeks — is it soft or grippy?'});
  cues.push({l:'Acidity',v:lvl(ac,'Round & mellow','Fresh','Zippy & mouth-watering'),tip:'Does it make you salivate? That\'s acidity.'});
  if(tx!=null) cues.push({l:'Oak / texture',v:lvl(tx,'Clean & steely','Subtle','Creamy, vanilla, toast'),tip:'Any butter, vanilla or toast? That\'s oak.'});
  if(sw>=0.2||isDessertOrFortified) cues.push({l:'Sweetness',v:lvl(sw,'Dry','Off-dry','Noticeably sweet'),tip:'Sense of sugar on the tip of your tongue.'});
  if(isDessertOrFortified) cues.push({l:'Serving size',v:'A smaller 2–3oz pour',tip:'These are richer and higher in alcohol — a small glass goes further.'});
  const notes=WineDNA.capNotes(wine.tasting_notes).slice(0,4);
  return <div style={{display:'flex',flexDirection:'column',gap:14}}>
    <div style={{fontSize:19,fontWeight:800,color:T.ink,fontFamily:C.P,lineHeight:1.25,letterSpacing:'-0.01em'}}>What to look for</div>
    <div style={{display:'flex',flexDirection:'column',gap:12}}>
      {cues.slice(0,isDessertOrFortified?5:4).map((c,i)=>(
        <div key={i} style={{display:'flex',gap:10,alignItems:'baseline'}}>
          <span style={{fontSize:15,fontWeight:700,color:a,fontFamily:C.P,minWidth:92,flexShrink:0}}>{c.l}</span>
          <div style={{flex:1}}>
            <div style={{fontSize:17,color:T.ink,fontFamily:C.P,fontWeight:600}}>{c.v}</div>
          </div>
        </div>
      ))}
    </div>
    {notes.length>0&&<div>
      <div style={{fontSize:13,fontWeight:700,color:T.mid,fontFamily:C.P,letterSpacing:'0.06em',textTransform:'uppercase',marginBottom:7,marginTop:2}}>Hunt for these flavours</div>
      <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
        {notes.map((n,i)=>(<span key={i} style={{padding:'5px 11px',borderRadius:20,background:T.soft,color:T.ink2,fontSize:15,fontWeight:500,fontFamily:C.P,border:`1px solid ${T.line}`}}>{n}</span>))}
      </div>
    </div>}
  </div>;
}

/* ── Blind Call ── */
const DIM_LABEL={body:'Body',acidity:'Acidity',tannins:'Tannins',texture:'Texture',effervescence:'Bubbles'};
const DIM_LO={body:'Light',acidity:'Mellow',tannins:'Silky',texture:'Crisp & steely',effervescence:'Soft & delicate'};
const DIM_HI={body:'Full',acidity:'Zingy',tannins:'Grippy',texture:'Rich & creamy',effervescence:'Lively & persistent'};
const DIM_CONCEPT={tannins:'tannin_source',acidity:'acidity_and_food',texture:'oak_influence'};
/* The traits to call: the same ones the wine's own screen shows for its type, and only those the
   label gave a figure for (ScanFlow.compareAxes), so every call is scored against the label. */
function dimsFor(wine){ return ScanFlow.compareAxes(wine); }

function BlindCallCard({wine,gen,accent,onStart}){ const T=useTheme();
  const [phase,setPhase]=React.useState(()=>ScanFlow.blindPlayed(wine)?'summary':'predict');
  const [guess,setGuess]=React.useState(null);
  const [score,setScore]=React.useState(()=>ScanFlow.blindResult(wine));
  const dims=React.useMemo(()=>dimsFor(wine),[wine&&wine.name]);

  function finalizeReveal(g,missed,accuracy){
    if(!ScanFlow.blindPlayed(wine)){
      ScanFlow.markBlindPlayed(wine);
      // Misjudging one wine's tannin/acidity/texture flags the concept for review; it isn't a
      // wrong answer to a Concept Check question, so it doesn't cost mastery progress.
      missed.forEach(d=>{ const cid=DIM_CONCEPT[d]; if(cid) MasterySystem.flagForReview(cid); });
      const awards=XPSystem.awardAndToast([{type:'blind_call',accuracy}],{xpShown:true}); // the result shows its XP
      const amount=awards.filter(x=>!x.levelUp).reduce((s,x)=>s+x.amount,0);
      // The guess is kept: it's the user's own read of the wine, used to pre-fill the rating step.
      ScanFlow.saveBlindResult(wine,{accuracy,amount,guess:g});
      setScore({accuracy,amount});
    }
    setPhase('result');
  }

  if(phase==='predict'&&!dims.length) return <div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.5}}>The label didn't tell us enough about this wine's style to play Blind Call on it.</div>;
  if(phase==='predict') return <BlindCallPredict dims={dims} col={_typeCol(wine)} onSubmit={g=>{setGuess(g);setPhase('reveal');if(onStart) onStart();}}/>;
  if(phase==='reveal') return <BlindCallReveal wine={wine} dims={dims} guess={guess} col={_typeCol(wine)} onDone={finalizeReveal}/>;
  if(phase==='result') return <>
    {ReactDOM.createPortal(<BlindCallResult score={score} onClose={()=>setPhase('summary')}/>, document.body)}
    <div style={{minHeight:120}}/>
  </>;
  return <div style={{display:'flex',flexDirection:'column',gap:16}}>
    <div style={{padding:'12px 14px',borderRadius:12,background:T.greenBg,border:`1px solid ${T.green}30`,display:'flex',alignItems:'center',gap:10}}>
      <Icon n="check" sz={18} col={T.green}/>
      <span style={{fontSize:14.5,fontWeight:600,color:T.green,fontFamily:C.P}}>You called it {score?Math.round(score.accuracy*100):'—'}% accurate{score?` · +${score.amount} XP`:''}</span>
    </div>
    <TasteCues wine={wine} accent={accent}/>
  </div>;
}

function BlindCallPredict({dims,col,onSubmit}){ const T=useTheme();
  const [vals,setVals]=React.useState(()=>Object.fromEntries(dims.map(d=>[d,0.5])));
  return <div style={{display:'flex',flexDirection:'column',gap:16}}>
    <div style={{fontSize:24,fontWeight:800,color:T.ink,fontFamily:C.P,lineHeight:1.2,letterSpacing:'-0.01em'}}>Call it before you look</div>
    <div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.5}}>Drag each slider to where you think this wine lands — no penalty for missing.</div>
    <div style={{display:'flex',flexDirection:'column',gap:20,marginTop:4}}>
      {dims.map(d=>(
        <div key={d}>
          <div style={{display:'flex',justifyContent:'space-between',fontSize:12.5,color:T.mid,fontFamily:C.P,marginBottom:6,fontWeight:600,textTransform:'uppercase',letterSpacing:'0.04em'}}>
            <span>{DIM_LO[d]}</span><span style={{color:T.ink,fontWeight:700}}>{DIM_LABEL[d]}</span><span>{DIM_HI[d]}</span>
          </div>
          <TrackSlider label={DIM_LABEL[d]} min={0} max={100} value={Math.round(vals[d]*100)} col={col||C.cr}
            onChange={n=>setVals(v=>({...v,[d]:n/100}))}/>
        </div>
      ))}
    </div>
    <Btn primary full onClick={()=>onSubmit(vals)}>Lock in my call</Btn>
  </div>;
}

function BlindCallReveal({wine,dims,guess,col,onDone}){ const T=useTheme();
  const deltas=dims.map(d=>Math.abs(guess[d]-wine[d]));
  const avgDelta=deltas.reduce((s,x)=>s+x,0)/deltas.length;
  const accuracy=Math.max(0,1-avgDelta*1.6);
  const missed=dims.filter((d,i)=>deltas[i]>0.22);
  return <div style={{display:'flex',flexDirection:'column',gap:16}}>
    <div style={{fontSize:24,fontWeight:800,color:T.ink,fontFamily:C.P,lineHeight:1.2,letterSpacing:'-0.01em'}}>How you called it</div>
    <div style={{display:'flex',flexDirection:'column',gap:20}}>
      {dims.map(d=>{
        const g=guess[d],act=wine[d];
        return <div key={d}>
          <div style={{fontSize:14,fontWeight:700,color:T.ink,fontFamily:C.P,marginBottom:8}}>{DIM_LABEL[d]}</div>
          <div style={{position:'relative',height:8,borderRadius:4,background:T.line}}>
            <div style={{position:'absolute',left:`${act*100}%`,top:-4,width:16,height:16,borderRadius:8,background:T.green,border:'2px solid #fff',boxShadow:'0 1px 4px rgba(0,0,0,0.3)',transform:'translateX(-50%)'}}/>
            <div style={{position:'absolute',left:`${g*100}%`,top:-4,width:16,height:16,borderRadius:8,background:col||C.cr,border:'2px solid #fff',boxShadow:'0 1px 4px rgba(0,0,0,0.3)',transform:'translateX(-50%)',opacity:0.85}}/>
          </div>
          <div style={{display:'flex',justifyContent:'space-between',fontSize:12,color:T.mid,fontFamily:C.P,marginTop:6}}>
            <span style={{color:col||C.cr,fontWeight:600}}>● your call</span>
            <span style={{color:T.green,fontWeight:600}}>● actual</span>
          </div>
        </div>;
      })}
    </div>
    {missed.length>0&&<div style={{padding:'12px 14px',borderRadius:12,background:T.amberBg,border:`1px solid ${T.amber}30`}}>
      <div style={{fontSize:14,fontWeight:700,color:T.amber,fontFamily:C.P,marginBottom:3}}>Worth a closer look: {missed.map(d=>DIM_LABEL[d]).join(', ')}</div>
      <div style={{fontSize:13.5,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>No cost to missing — we'll queue a short read on this for your shelf.</div>
    </div>}
    <Btn primary full onClick={()=>onDone(guess,missed,accuracy)}>See my result</Btn>
  </div>;
}

function BlindCallResult({score,onClose}){
  const amount=score?score.amount:0;
  const accuracy=score?score.accuracy:0;
  const [shown,setShown]=React.useState(0);
  React.useEffect(()=>{
    const start=performance.now();
    function tick(t){
      const p=Math.min(1,(t-start)/900);
      setShown(Math.round(p*amount));
      if(p<1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  },[amount]);
  const label=accuracy>=0.85?'Uncanny':accuracy>=0.65?'Sharp call':accuracy>=0.4?'Decent read':'A learning moment';
  return <div style={{position:'fixed',inset:0,background:C.ink,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:14,zIndex:9999}}>
    <div style={{fontSize:13,fontWeight:600,color:'rgba(255,255,255,0.4)',fontFamily:C.P,letterSpacing:'0.1em',textTransform:'uppercase'}}>Blind Call</div>
    <div style={{fontSize:38,fontWeight:800,fontFamily:C.P,color:'#D4AF6A',lineHeight:1}}>{label}</div>
    <div style={{fontSize:16,color:'rgba(255,255,255,0.55)',fontFamily:C.P,marginTop:2}}>{Math.round(accuracy*100)}% accurate</div>
    <div style={{fontSize:48,fontWeight:800,fontFamily:C.P,color:'#D4AF6A',marginTop:18,fontVariantNumeric:'tabular-nums'}}>+{shown} XP</div>
    <div style={{marginTop:32}}><Btn primary onClick={onClose}>Continue</Btn></div>
  </div>;
}

function TrackSlider({min,max,step=1,value,onChange,col=C.cr,label,unset=false,style}){ const T=useTheme();
  const ref=React.useRef(null), drag=React.useRef(null);
  const clamp=v=>Math.min(max,Math.max(min,v));
  const pct=(clamp(value)-min)/(max-min);
  function at(x){ const r=ref.current.getBoundingClientRect(); const p=Math.min(1,Math.max(0,(x-r.left)/(r.width||1))); return clamp(Math.round((min+p*(max-min))/step)*step); }
  function down(e){ if(e.button>0) return; e.stopPropagation(); drag.current=e.pointerId; try{ ref.current.setPointerCapture(e.pointerId); }catch(err){} onChange(at(e.clientX)); }
  function move(e){ if(drag.current!==e.pointerId) return; e.stopPropagation(); onChange(at(e.clientX)); }
  function up(e){ if(drag.current===e.pointerId) drag.current=null; }
  function key(e){ const d={ArrowRight:step,ArrowUp:step,ArrowLeft:-step,ArrowDown:-step}[e.key]; if(d!=null){ e.preventDefault(); onChange(clamp((unset?min:value)+d)); } }
  const track={position:'absolute',left:0,top:17,height:6,borderRadius:3};
  return <div ref={ref} role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={unset?undefined:value} data-noswipe
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
    style={{position:'relative',height:40,touchAction:'none',cursor:'pointer',userSelect:'none',WebkitUserSelect:'none',WebkitTapHighlightColor:'transparent',...style}}>
    <div style={{...track,right:0,background:T.line}}/>
    {!unset&&<div style={{...track,width:`${pct*100}%`,background:col}}/>}
    <div style={{position:'absolute',left:`calc(${pct*100}% - 14px)`,top:6,width:28,height:28,borderRadius:14,background:'#fff',border:`2px solid ${unset?T.mid:col}`,boxShadow:'0 1px 5px rgba(0,0,0,0.22)',boxSizing:'border-box'}}/>
  </div>;
}

/* The rating dial: a 270° arc from ParkerScale.MIN to 100, turned by a finger anywhere on it (the
   angle from the centre is the rating, so a touch lands a rating at once, as the old slider did
   anywhere on its bar), the rating and its band in the middle, the presets as ticks round the
   rim (unnumbered: the preset buttons under it name them). A keyboard moves it by one. Its text is sized in px: it has to fit the drawing. */
function RatingDial({min,max=100,value,unset=false,onChange,col=C.cr,label='Rating',size=224}){ const T=useTheme();
  const ref=React.useRef(null), drag=React.useRef(null);
  const SWEEP=270, A0=-135, cx=100, cy=104, r=76, S=200;
  const clamp=v=>Math.min(max,Math.max(min,v));
  const frac=(clamp(value)-min)/(max-min);
  const pt=(deg,rad=r)=>{ const a=deg*Math.PI/180; return [cx+rad*Math.sin(a),cy-rad*Math.cos(a)]; };
  const arc=(a,b,rad=r)=>{ const [x0,y0]=pt(a,rad),[x1,y1]=pt(b,rad); return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${rad} ${rad} 0 ${b-a>180?1:0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`; };
  // Where a touch is on the drawing: its angle clockwise from the top (-180..180) and its distance
  // from the centre, in the drawing's units.
  function polar(x,y){
    const b=ref.current.getBoundingClientRect(), vx=(x-b.left)/(b.width||1)*S, vy=(y-b.top)/(b.height||1)*(S*0.9);
    return {deg:Math.atan2(vx-cx,-(vy-cy))*180/Math.PI,dist:Math.hypot(vx-cx,vy-cy)};
  }
  const degToVal=deg=>clamp(min+(deg-A0)/SWEEP*(max-min));
  // A tap lands the rating where the finger is; a drag then turns the dial by how far the finger
  // has gone round since, never by where it is: the angle is unwrapped, so passing the gap at the
  // bottom doesn't flip 100 to 50, and a finger near the centre (where a few pixels are a big angle)
  // doesn't send it anywhere. A touch on the centre text starts a turn without landing first.
  const DEAD=22;
  function down(e){ if(e.button>0) return; e.stopPropagation(); try{ ref.current.setPointerCapture(e.pointerId); }catch(err){}
    const p=polar(e.clientX,e.clientY);
    let start=unset?min:clamp(value);
    if(p.dist>=DEAD){ let d=p.deg; if(d>135) d=d>157.5?A0:135; if(d<A0) d=d<-157.5?135:A0; start=degToVal(d); onChange(Math.round(start)); }
    drag.current={id:e.pointerId,last:p.deg,val:start};
  }
  function move(e){ const d=drag.current; if(!d||d.id!==e.pointerId) return; e.stopPropagation();
    const p=polar(e.clientX,e.clientY);
    if(p.dist<DEAD){ d.last=p.deg; return; }
    let delta=p.deg-d.last; if(delta>180) delta-=360; if(delta<-180) delta+=360;
    d.last=p.deg; d.val=clamp(d.val+delta/SWEEP*(max-min));
    const v=Math.round(d.val); if(v!==(unset?null:value)) onChange(v);
  }
  function up(e){ if(drag.current&&drag.current.id===e.pointerId) drag.current=null; }
  function key(e){ const d={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[e.key]; if(d!=null){ e.preventDefault(); onChange(clamp((unset?min:value)+d)); } }
  const deg=A0+frac*SWEEP, [kx,ky]=pt(deg), lab=unset?'':ParkerScale.label(value);
  // The scale's colours along the arc: red below 80, amber to 89, green from 90 (ParkerScale.tone),
  // blended between; the whole arc faint, the part turned to at full strength, and the rating
  // in its band's colour.
  const tone=T.tone, bandCol=unset?T.mid:tone[ParkerScale.tone(value)];
  const xAt=v=>pt(A0+(v-min)/(max-min)*SWEEP)[0];
  const gid=React.useMemo(()=>'rd'+Math.random().toString(36).slice(2,7),[]);
  const stops=[[xAt(min),tone.bad],[xAt(76),tone.bad],[xAt(82),tone.neutral],[xAt(87),tone.neutral],[xAt(93),tone.good],[xAt(max),tone.good]];
  const x0=stops[0][0], x1=stops[stops.length-1][0];
  return <div ref={ref} role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={unset?undefined:value} aria-valuetext={unset?'Not rated yet':`${value}, ${lab}`} data-noswipe
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
    style={{position:'relative',width:size,height:size*0.9,margin:'0 auto',touchAction:'none',cursor:'pointer',userSelect:'none',WebkitUserSelect:'none',WebkitTapHighlightColor:'transparent'}}>
    <svg viewBox={`0 0 ${S} ${S*0.9}`} width={size} height={size*0.9} aria-hidden="true" style={{display:'block',overflow:'visible'}}>
      <defs><linearGradient id={gid} gradientUnits="userSpaceOnUse" x1={x0} y1="0" x2={x1} y2="0">
        {stops.map(([x,c],i)=><stop key={i} offset={((x-x0)/(x1-x0)).toFixed(3)} stopColor={c}/>)}
      </linearGradient></defs>
      <path d={arc(A0,135)} fill="none" stroke={`url(#${gid})`} strokeOpacity={T.dark?0.2:0.16} strokeWidth="8" strokeLinecap="round"/>
      {!unset&&frac>0&&<path d={arc(A0,deg)} fill="none" stroke={`url(#${gid})`} strokeWidth="8" strokeLinecap="round"/>}
      {[80,90].map(p=>{ const a=A0+(p-min)/(max-min)*SWEEP, [x0,y0]=pt(a,r+8), [x1,y1]=pt(a,r+12);
        return <line key={p} x1={x0} y1={y0} x2={x1} y2={y1} stroke={T.mid} strokeOpacity="0.6" strokeWidth="1.5" strokeLinecap="round"/>; })}
      <circle cx={kx} cy={ky} r="9" fill={bandCol} stroke={T.card} strokeWidth="3" style={{filter:'drop-shadow(0 1px 3px rgba(0,0,0,0.35))'}}/>
    </svg>
    {/* The rating sits on the arc's centre (cy of the 200×180 drawing). */}
    <div style={{position:'absolute',left:0,right:0,top:`${(cy/(S*0.9))*100}%`,transform:'translateY(-50%)',textAlign:'center',pointerEvents:'none',fontFamily:C.P}}>
      {unset
        ?<div style={{fontSize:'14px',fontWeight:600,color:T.mid,lineHeight:1.3,padding:'0 56px'}}>Turn the dial or tap a rating</div>
        :<><div style={{fontSize:'58px',fontWeight:800,color:bandCol,lineHeight:1,letterSpacing:'-0.03em'}}>{value}</div>
          <div style={{fontSize:'12px',fontWeight:700,color:T.mid,marginTop:6,letterSpacing:'0.1em',textTransform:'uppercase'}}>{lab}</div></>}
    </div>
  </div>;
}

function RatingPanel({wine,existingRating,nav,showPro,curr,onRated,onSaveForLater,onStage,onFinish,after,skipLabel,settled}){ const T=useTheme();
  const [score,setScore]=React.useState(existingRating||0);
  // settled: a bottle already rated (in the story, say) opens on its rating with the ways out, not
  // the dial and "Save rating" again; "Change it" brings the dial back.
  const [settledView,setSettledView]=React.useState(!!settled&&existingRating>0&&!onFinish); // the first bottle has its own Continue (onFinish)
  // The first bottle, revisited after scoring it: open on "Your score" (with Continue), not the picker.
  const [saved,setSaved]=React.useState(()=>!!(onFinish&&existingRating>0));
  const [next,setNext]=React.useState(false);
  // Tells the deck which step it's on, so the card's label follows (Rate it → Your score → Keep learning).
  React.useEffect(()=>{ if(onStage) onStage(next?'next':(saved||settledView)?'saved':'rate'); },[saved,next,settledView]);
  const label=ParkerScale.label(score);
  const tc=_typeCol(wine);
  function commit(){
    if(!score||!wine) return;
    Motion.tick('good');
    if(existingRating>0){ const e=WineHistory.find(wine); WineHistory.rate(e?e.name:wine.name,e?e.vintage:wine.vintage,score); }
    else WineHistory.add(wine,score);
    try{ if(window.XPSystem&&!existingRating) XPSystem.awardAndToast([{type:'rate'}]); }catch(e){}
    try{ ReviewAsk.afterRating(score); }catch(e){}
    try{
      const sd=Handoff.scanResult.get({});
      sd.existingRating=score;
      Handoff.openWine(sd);
    }catch(e){}
    setSaved(true);
    if(onRated) onRated(score);
  }
  if(settledView) return <div data-testid="rating-settled" style={{display:'flex',flexDirection:'column',gap:14}}>
    <div style={{display:'flex',alignItems:'center',gap:10}}>
      <div style={{width:36,height:36,borderRadius:18,background:T.greenBg,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}><Icon n="check" sz={18} col={T.green}/></div>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:17,fontWeight:800,color:T.ink,fontFamily:C.P}}>Rated {existingRating} · {ParkerScale.label(existingRating)}</div>
        <div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>Saved to My Wines</div>
      </div>
      <span role="button" onClick={()=>setSettledView(false)} style={{fontSize:14,fontWeight:700,color:T.lift(C.cr),fontFamily:C.P,cursor:'pointer',whiteSpace:'nowrap'}}>Change it</span>
    </div>
    <div style={{marginTop:6,paddingTop:16,borderTop:`2px solid ${T.line}`,display:'flex',flexDirection:'column',gap:10}}>
      <Btn primary full onClick={()=>nav('home')}>Finish</Btn>
      <Btn full onClick={()=>nav('detail')}>See full wine details</Btn>
    </div>
  </div>;
  // After the score and the optional details: what to learn next, then the ways out.
  if(saved&&next) return <div style={{display:'flex',flexDirection:'column',gap:14}}>
    <KeepLearning wine={wine} nav={nav} showPro={showPro} reveal/>
    <div style={{marginTop:6,paddingTop:16,borderTop:`2px solid ${T.line}`,display:'flex',flexDirection:'column',gap:10}}>
      <Btn primary full onClick={()=>nav('home')}>Finish</Btn>
      <Btn full onClick={()=>nav('detail')}>See full wine details</Btn>
      <div onClick={()=>nav('camera')} style={{textAlign:'center',fontSize:15,fontWeight:600,color:T.mid,fontFamily:C.P,cursor:'pointer',padding:'2px 0'}}>Scan another bottle</div>
    </div>
  </div>;
  if(saved) return <div style={{display:'flex',flexDirection:'column',gap:14}}>
    <div style={{display:'flex',alignItems:'center',gap:10}}>
      <div style={{width:36,height:36,borderRadius:18,background:T.greenBg,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}><Icon n="check" sz={18} col={T.green}/></div>
      <div>
        <div style={{fontSize:17,fontWeight:800,color:T.ink,fontFamily:C.P}}>Rated {score} · {label}</div>
        <div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>Saved to My Wines</div>
      </div>
    </div>
    <TastingExtras wine={wine} curr={curr}/>
    {/* The story's end sheet supplies its own ways out under the extras (after). */}
    {after?after():null}
    {!after&&<>
    {/* Set apart from the optional details above so it doesn't read as one of them. */}
    <div style={{marginTop:10,paddingTop:16,borderTop:`2px solid ${T.line}`}}>
      {onFinish?<Btn primary full onClick={onFinish}>Continue</Btn>:<Btn primary full onClick={()=>setNext(true)}>Finished: what's next?</Btn>}
    </div></>}
  </div>;
  return <div style={{display:'flex',flexDirection:'column',gap:14}}>
    <div style={{fontSize:20,fontWeight:800,color:T.ink,fontFamily:C.P,lineHeight:1.2,textAlign:'center'}}>How was it?</div>
    <RatingDial label="Rating" min={ParkerScale.MIN} max={100} value={Math.max(score,ParkerScale.MIN)} unset={!(score>0)} onChange={setScore} col={tc}/>
    <div style={{display:'flex',gap:6}}>
      {ParkerScale.PRESETS.map(p=>(
        <div key={p} onClick={()=>setScore(p)} style={{flex:1,padding:'9px 2px',borderRadius:11,border:`1.5px solid ${score===p?tc:T.line}`,background:score===p?tc:T.card,textAlign:'center',cursor:'pointer',transition:'all .12s'}}>
          <span style={{fontSize:17,fontWeight:700,color:score===p?'#fff':T.mid,fontFamily:C.P}}>{p}</span>
        </div>
      ))}
    </div>
    <div style={{fontSize:12,color:T.mid,fontFamily:C.P,textAlign:'center',lineHeight:1.5,opacity:0.8}}>100-point scale: 96+ Extraordinary · 90–95 Outstanding · 80–89 Very good · 70–79 Average · under 70 Below average</div>
    {score>0&&<Btn primary full onClick={commit}>Save rating</Btn>}
    {onSaveForLater&&<div role="button" onClick={onSaveForLater} style={{textAlign:'center',fontSize:15,fontWeight:600,color:T.mid,fontFamily:C.P,cursor:'pointer'}}>{skipLabel||'Not tasted it yet? Save for later'}</div>}
  </div>;
}

/* Optional, after a score. Each answer is used (inputs we ask for must teach, personalise or
   guide): "buy again" feeds the Buy again list, WineDNA's "Worth buying again", the sommelier
   script and matching; what they paid feeds Value and their budget; where they had it is shown on
   the wine, searched in My Wines and given to Vinny and the articles written for them. */
function TastingExtras({wine,curr}){ const T=useTheme();
  // After the score, only what's quick to answer: buy again, what they paid and where they had it.
  // Each saves as it changes, so leaving here (or skipping Keep learning) loses nothing; the score
  // itself was saved when they tapped Save rating. A Blind Call guess still records what they
  // noticed (tasted), without asking again here.
  const entry=WineHistory.find(wine)||wine;
  const [paid,setPaid]=React.useState(()=>entry.price_paid&&entry.price_paid.amount?String(entry.price_paid.amount):'');
  const [where,setWhere]=React.useState(()=>entry.where_had||'');
  const [kind,setKind]=React.useState(()=>entry.had_at||null);
  const [again,setAgain]=React.useState(entry.buy_again===true);
  const save=patch=>{ const e=WineHistory.find(wine); if(e) WineHistory.setTasting(e.name,e.vintage,patch); };
  React.useEffect(()=>{ const t=ScanFlow.tastedFromBlindCall(entry); if(!entry.tasted&&t&&Object.keys(t).length) save({tasted:t}); },[]);
  const lab={fontSize:13,fontWeight:700,color:T.mid,fontFamily:C.P,marginBottom:5};
  const box={display:'flex',alignItems:'center',gap:6,padding:'8px 10px',borderRadius:10,border:`1.5px solid ${T.line}`,background:T.card};
  const field={flex:1,minWidth:0,border:'none',outline:'none',fontSize:16,fontFamily:C.P,color:T.ink,background:'transparent'};
  return <div style={{display:'flex',flexDirection:'column',gap:14,paddingTop:12,borderTop:`1px solid ${T.line}`}}>
    <div onClick={()=>{ const v=!again; setAgain(v); save({buy_again:v}); }} role="checkbox" aria-checked={again}
      style={{display:'flex',alignItems:'center',gap:12,padding:'12px 14px',borderRadius:12,border:`1.5px solid ${again?T.green:T.line}`,background:again?T.greenBg:T.card,cursor:'pointer'}}>
      <div style={{width:34,height:34,borderRadius:17,background:again?T.green:T.soft,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}><Icon n="cart" sz={18} col={again?'#fff':T.mid}/></div>
      <div style={{flex:1}}>
        <div style={{fontSize:15,fontWeight:700,color:again?T.green:T.ink,fontFamily:C.P}}>{again?'On your Buy again list':'I\'d buy this again'}</div>
        <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.4}}>We'll keep it handy for your next shop and bring it into your sommelier script.</div>
      </div>
    </div>
    <div>
      <div style={lab}>What you paid (optional)</div>
      <div style={box}>
        <span style={{fontSize:15,color:T.mid,fontFamily:C.P}}>{curr.base}</span>
        <input inputMode="decimal" placeholder="0" value={paid} aria-label="What you paid"
          onChange={e=>{ const v=e.target.value.replace(/[^0-9.]/g,''); setPaid(v); const n=Number(v); save({price_paid:n>0?{amount:n,code:curr.code}:null}); }}
          style={field}/>
      </div>
      <div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:4}}>Sets your usual spend, in shops or on a wine list if you had it out, and shows which bottles are good value for you.</div>
    </div>
    <div>
      <div style={lab}>Where did you have it? (optional)</div>
      {/* The kind of place: a price paid at a restaurant or bar is a wine-list price, which sets the
          sommelier script's restaurant budget rather than the shop one (WineDNA.hadOut). */}
      <div role="radiogroup" aria-label="Kind of place" data-testid="had-at" style={{display:'flex',flexWrap:'wrap',gap:6,marginBottom:8}}>
        {[['home','At home'],['restaurant','Restaurant'],['bar','Bar'],['friend',"A friend's"]].map(([k,l])=>{ const on=kind===k;
          return <div key={k} role="radio" aria-checked={on} tabIndex={0} data-kind={k}
            onClick={()=>{ const v=on?null:k; setKind(v); save({had_at:v}); }}
            onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); const v=on?null:k; setKind(v); save({had_at:v}); } }}
            style={{padding:'6px 12px',borderRadius:16,cursor:'pointer',border:`1.5px solid ${on?T.lift(C.cr):T.line}`,background:on?T.crSoft:T.card}}>
            <span style={{fontSize:14,fontWeight:on?700:500,color:T.ink,fontFamily:C.P}}>{l}</span>
          </div>; })}
      </div>
      <div style={box}>
        <input value={where} maxLength={80} placeholder="Name of the place" aria-label="Where did you have it"
          onChange={e=>{ setWhere(e.target.value); save({where_had:e.target.value.trim()||null}); }}
          style={field}/>
      </div>
      <div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:4}}>Shown on the wine and searchable in My Wines, so you can find it again. Vinny remembers it too.</div>
    </div>
  </div>;
}

/* "Keep learning": LearnNext's tiles for this wine (its type's basics, region, grape, the next
   beginner article, unread articles about it). Locked ones open the Pro sheet. */
// `path` draws the same tiles as a numbered path (the wine's own Learn tab), `title` renames its heading.
function KeepLearning({wine,nav,showPro,intro,reveal,path,title}){ const T=useTheme();
  const tiles=React.useMemo(()=>LearnNext.forWine(wine),[wine&&wine.name]);
  // Arriving here from the bottom of the rating (or Save for later) leaves the page scrolled
  // down; with `reveal` it brings its own first line to the top of the scrolling area.
  const root=React.useRef(null);
  React.useLayoutEffect(()=>{
    const el=root.current, box=el&&el.closest('.sc-scroll'); if(!reveal||!box) return;
    box.scrollTop=Math.max(0,el.getBoundingClientRect().top-box.getBoundingClientRect().top+box.scrollTop-16);
  },[]);
  const [busy,setBusy]=React.useState(null);
  const startQuiz=cfg=>{ Handoff.quiz.set(cfg); nav('quiz'); };
  function open(t){
    if(busy) return;
    if(t.locked){ if(showPro) showPro(t.locked); return; }
    if(t.kind==='topic') return startQuiz(t.config);
    if(t.kind==='region'){ setBusy(t.key); RegionQuizBank.load(t.region,()=>{ setBusy(null); startQuiz({mode:'region',region:t.region}); }); return; }
    if(t.kind==='grape'){ setBusy(t.key); getGrapeQuiz(t.grape,qs=>{ setBusy(null); if(qs&&qs.length) startQuiz({mode:'grape',grape:t.grape,questions:qs}); }); return; }
    if(t.kind==='onramp'){ Handoff.onRampIdx.set(String(t.idx)); nav('article'); return; }
    if(t.kind==='article'){ Handoff.genArticle.set(t.stub); nav('gen-article'); return; }
    nav('profile');
  }
  if(path){
    const kindOf=t=>t.locked?'more':(t.kind==='onramp'||t.kind==='article')?'read':t.kind==='explore'?'try':'quiz';
    const labelOf=t=>t.locked?'Pro':t.kind==='topic'?'Basics quiz':t.kind==='region'?'Region quiz':t.kind==='grape'?'Grape quiz':t.kind==='explore'?'Try next':t.kind==='article'?`Written for you${t.stub&&Headlines.subject(t.stub.slots)?' · '+Headlines.subject(t.stub.slots):''}`:'Read';
    const ctaOf=t=>t.locked?'Unlock with Pro':kindOf(t)==='read'?'Read it':kindOf(t)==='try'?'See my picks':'Start the quiz';
    return <div ref={root} data-testid="keep-path">
      <div style={{fontSize:12,fontWeight:600,color:T.mid,letterSpacing:'0.12em',textTransform:'uppercase',fontFamily:C.P}}>{title||'Keep learning'}</div>
      <div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.45,margin:'4px 0 16px'}}>{intro||'Picked for the wine you just had. A few minutes each.'}</div>
      {tiles.map((t,i)=><PathStep key={t.key} n={i+1} kind={kindOf(t)} label={labelOf(t)} title={t.title} why={t.why}
        meta={busy===t.key?'Opening…':t.locked?null:t.progress} first={i===0} last={i===tiles.length-1} cta={ctaOf(t)} onOpen={()=>open(t)} testid="keep-row"/>)}
    </div>;
  }
  // Flat rows between hairlines (27 Dec 2026), as Learn's quiz rows are: no tile, no box.
  return <div ref={root} style={{display:'flex',flexDirection:'column',borderBottom:`1px solid ${T.line}`}}>
    <div style={{paddingBottom:12}}>
      <div style={{fontSize:18,fontWeight:800,color:T.ink,fontFamily:C.P}}>Keep learning</div>
      <div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginTop:2}}>{intro||'Picked for the wine you just had. A few minutes each.'}</div>
    </div>
    {tiles.map(t=>(
      <div key={t.key} data-testid="keep-row" onClick={()=>open(t)} role="button" style={{display:'flex',alignItems:'center',gap:12,padding:'13px 0',borderTop:`1px solid ${T.line}`,cursor:'pointer'}}>
        <div style={{width:32,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
          {t.kind==='region'&&Regions.flag(t.key.slice(7))?<span role="img" style={{fontSize:'22px',lineHeight:1,opacity:t.locked?0.5:1}}>{Regions.flag(t.key.slice(7))}</span>:<Icon n={t.locked?'lock':t.icon} sz={20} col={t.locked?T.mid:T.lift(t.col||C.cr)}/>}
        </div>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P,lineHeight:1.3}}>{t.title}</div>
          <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.4,marginTop:2}}>{t.why}</div>
          {(t.progress||t.locked)&&<div style={{fontSize:12,fontWeight:700,color:t.locked?T.amber:T.ink2,fontFamily:C.P,marginTop:4}}>{t.locked?'Unlock with Pro':t.progress}</div>}
        </div>
        {busy===t.key
          ?<div style={{width:14,height:14,borderRadius:7,border:`2px solid ${T.line}`,borderTopColor:C.cr,animation:'scSpin .8s linear infinite',flexShrink:0}}/>
          :t.locked?<ProBadge/>:<Icon n="chevron" sz={13} col={T.mid}/>}
      </div>
    ))}
  </div>;
}

/* The "while you taste" card: taste cues, with Blind Call on offer for someone drinking it now. */
function TasteCard({wine,gen,accent,onBlindCall}){ const T=useTheme();
  const played=ScanFlow.blindPlayed(wine);
  const [blind,setBlind]=React.useState(played);
  if(blind) return <BlindCallCard wine={wine} gen={gen} accent={accent} onStart={onBlindCall}/>;
  return <div style={{display:'flex',flexDirection:'column',gap:14}}>
    <TasteCues wine={wine} accent={accent}/>
    <div onClick={()=>setBlind(true)} style={{padding:'12px 14px',borderRadius:12,background:T.crSoft,border:`1px solid ${T.dark?T.line:C.crDim}`,cursor:'pointer',display:'flex',alignItems:'center',gap:10}}>
      <Icon n="bolt" sz={18} col={T.lift(C.cr)}/>
      <div style={{flex:1}}>
        <div style={{fontSize:15,fontWeight:700,color:T.lift(C.cr),fontFamily:C.P}}>Tasting it now? Play Blind Call</div>
        <div style={{fontSize:13,color:T.ink2,fontFamily:C.P}}>Call the body, acidity and more before you see the answer.</div>
      </div>
    </div>
  </div>;
}

/* ── the deck (three interaction styles) ── */
function CardDeck({deckStyle,wine,gen,loading,match,curr,scanData,existingRating,nav,showPro,onRated,onSaveForLater,onBlindCall,firstScan,onFinish,startIdx=0,onIdx,backRef,onEdit}){ const T=useTheme();
  const cards=React.useMemo(()=>buildCards({match,wine}),[match&&match.tone,match&&match.verdict,wine&&wine.type]);
  const [finishStage,setFinishStage]=React.useState('rate');
  // "Learn more about this wine" is written the first time the deck opens, then kept on the phone.
  const [deep,setDeep]=React.useState(()=>WineDeep.get(wine));
  const [deepLoading,setDeepLoading]=React.useState(false);
  React.useEffect(()=>{ if(deep||!wine||!wine.name) return; let live=true; setDeepLoading(true);
    WineDeep.load(wine,match,d=>{ if(!live) return; setDeep(d); setDeepLoading(false); }); return()=>{ live=false; }; },[wine&&wine.name,wine&&wine.vintage]);
  const facts=React.useMemo(()=>WineDeep.facts(wine),[wine&&wine.name,wine&&wine.vintage]);
  const ctx={wine,gen,loading,match,curr,scanData,existingRating,onEdit,onBlindCall,finishStage,firstScan,deep,deepLoading,facts,nav,showPro,
    finish:()=><>
      {firstScan&&finishStage==='rate'&&<div style={{marginBottom:16}}><MatchComingSoon wine={wine} compact/></div>}
      <RatingPanel wine={wine} existingRating={existingRating} settled nav={nav} showPro={showPro} curr={curr} onRated={onRated} onSaveForLater={existingRating?null:onSaveForLater} onStage={setFinishStage} onFinish={onFinish}/>
    </>};
  const [idx,setIdx]=React.useState(()=>Math.max(0,Math.min(startIdx,cards.length-1)));
  React.useEffect(()=>{ if(onIdx) onIdx(idx); },[idx]);

  const total=cards.length;
  const go=d=>setIdx(i=>Math.max(0,Math.min(total-1,i+d)));
  // Back (the header's arrow, the phone's gesture) is the card before; false at the first card.
  React.useEffect(()=>{ if(!backRef) return; backRef.current=()=>{ if(deckStyle==='deck'&&idx>0){ setIdx(idx-1); return true; } return false; }; return()=>{ backRef.current=null; }; },[idx,deckStyle]);

  const common={cards,ctx};

  return <div style={{flex:1,display:'flex',flexDirection:'column',minHeight:0,position:'relative'}}>
    {/* progress dots */}
    <div style={{display:'flex',gap:5,padding:'12px 20px 6px',justifyContent:'center',flexWrap:'wrap',flexShrink:0}}>
      {cards.map((c,i)=>(
        <div key={c.key} onClick={()=>deckStyle==='deck'&&setIdx(i)} style={{height:4,borderRadius:2,flex:deckStyle==='deck'?'0 0 auto':1,width:deckStyle==='deck'?(i===idx?22:14):'auto',maxWidth:deckStyle==='deck'?undefined:34,background:i<=idx?T.lift(c.accent):T.line,transition:'all .25s',cursor:deckStyle==='deck'?'pointer':'default'}}/>
      ))}
    </div>

    {deckStyle==='deck'&&<SwipeDeck idx={idx} setIdx={setIdx} go={go} {...common} deck={cards}/>}
    {deckStyle==='carousel'&&<Carousel {...common}/>}
    {deckStyle==='feed'&&<Feed {...common}/>}
  </div>;
}

/* shared card chrome */
/* The last card's label follows the rating step: Rate it, then Your score, then Keep learning. */
const _FINISH_HEAD={rate:null,saved:{eyebrow:'Your rating',icon:'check'},next:{eyebrow:'Keep learning',icon:'book'}};
function CardShell({card,children,ctx,style,active}){ const T=useTheme();
  const isFinish=card.kind==='finish';
  const head=(isFinish&&ctx&&_FINISH_HEAD[ctx.finishStage])||card;
  // Long text (a producer story at Extra large) scrolls inside the card; a fade at the bottom
  // says there's more, since the scrollbar is hidden.
  const body=React.useRef(null);
  const [more,setMore]=React.useState(false);
  const check=React.useCallback(()=>{ const el=body.current; if(el) setMore(el.scrollHeight-el.scrollTop-el.clientHeight>6); },[]);
  // A card always opens at its top: when it comes to the top of the deck (going back to one you'd
  // scrolled included), and when the last card moves on from rating to Your score to Keep learning.
  React.useLayoutEffect(()=>{ const el=body.current; if(el&&active!==false) el.scrollTop=0; check(); },[active,ctx&&ctx.finishStage,check]);
  React.useEffect(()=>{ check(); const el=body.current; if(!el||typeof ResizeObserver==='undefined') return;
    const ro=new ResizeObserver(check); ro.observe(el); if(el.firstElementChild) ro.observe(el.firstElementChild); return()=>ro.disconnect(); },[check]);
  const acc=T.lift(card.accent), soft=T.tint(card.accent,card.soft);
  return <div style={{background:T.card,borderRadius:22,border:`1px solid ${T.line}`,boxShadow:T.shadow,display:'flex',flexDirection:'column',overflow:'hidden',...style}}>
    <div style={{height:5,background:acc,flexShrink:0}}/>
    <div style={{padding:'16px 18px 6px',display:'flex',alignItems:'center',gap:9,flexShrink:0}}>
      <div style={{width:30,height:30,borderRadius:9,background:soft,display:'flex',alignItems:'center',justifyContent:'center'}}><Icon n={head.icon} sz={16} col={acc}/></div>
      <span style={{fontSize:12.5,fontWeight:700,color:acc,fontFamily:C.P,letterSpacing:'0.09em',textTransform:'uppercase'}}>{head.eyebrow}</span>
    </div>
    {/* Scrolls up and down only: the deck sets touch-action:pan-y (.sc-swipe), so the browser
        takes vertical drags for scrolling and leaves sideways drags to the swipe. */}
    <div style={{position:'relative',flex:1,minHeight:0,display:'flex',flexDirection:'column'}}>
      <div ref={body} onScroll={check} className="sc-scroll" style={{padding:'8px 18px 18px',overflowX:'hidden',overflowY:'auto',flex:1,minHeight:0}}>
        <div>{isFinish?ctx.finish():children}</div>
      </div>
      {more&&<div aria-hidden="true" style={{position:'absolute',left:0,right:0,bottom:0,height:44,pointerEvents:'none',background:`linear-gradient(${T.fade0},${T.card})`}}/>}
    </div>
  </div>;
}

/* deck style A — swipeable stack. A drag starts anywhere on the card except on a control
   (slider, input, button), only once the finger moves sideways more than it moves down, and
   moves the card directly rather than re-rendering the deck every frame. A drag past a fifth
   of the card, or a short flick, turns it; it works both ways, including back from the last card. */
function SwipeDeck({deck,ctx,idx,setIdx,go}){ const T=useTheme();
  const g=React.useRef(null);
  const hintRef=React.useRef(0);
  const justDragged=React.useRef(false);
  const [hint,setHint]=React.useState(0);
  const top=deck[idx];
  const isFinish=top&&top.kind==='finish';
  const CONTROL='input,textarea,select,button,a,[role="slider"],[data-noswipe]';
  function place(el,dx,dy,anim){
    el.style.transition=anim?'transform .26s cubic-bezier(.34,1.1,.64,1)':'none';
    el.style.transform=`translate(${dx}px,${dy*0.25}px) rotate(${dx*0.04}deg)`;
  }
  function onPointerDown(e){
    if(e.button>0||(e.target.closest&&e.target.closest(CONTROL))) return;
    g.current={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),dragging:false,el:e.currentTarget,w:e.currentTarget.offsetWidth||320,dx:0};
  }
  function onPointerMove(e){
    const s=g.current; if(!s||e.pointerId!==s.id) return;
    const dx=e.clientX-s.x, dy=e.clientY-s.y;
    if(!s.dragging){
      if(Math.abs(dy)>14&&Math.abs(dy)>Math.abs(dx)){ g.current=null; return; }
      if(Math.abs(dx)<8) return;
      s.dragging=true; try{ s.el.setPointerCapture(e.pointerId); }catch(err){}
    }
    s.dx=dx; place(s.el,dx,dy,false);
    const h=Math.abs(dx)>40?Math.sign(dx):0;
    if(h!==hintRef.current){ hintRef.current=h; setHint(h); }
  }
  function onPointerUp(e){
    const s=g.current; g.current=null;
    if(!s||e.pointerId!==s.id||!s.dragging) return;
    // Phones can send the tap from a swipe's lift-off well after the swipe ends; swallow it for
    // long enough that a swipe finishing over a link ("Save for later") doesn't press it.
    justDragged.current=true; setTimeout(()=>{ justDragged.current=false; },400);
    hintRef.current=0; setHint(0);
    const speed=Math.abs(s.dx)/Math.max(1,performance.now()-s.t);
    const turn=Math.abs(s.dx)>s.w*0.2||(Math.abs(s.dx)>30&&speed>0.25);
    const dir=turn?(s.dx<0?1:-1):0;
    const ok=dir===1?idx<deck.length-1:dir===-1?idx>0:false;
    if(ok){ place(s.el,(s.dx<0?-1:1)*s.w*1.3,0,true); setTimeout(()=>go(dir),170); }
    else place(s.el,0,0,true);
  }
  const drag={dx:hint*50};

  return <div className="sc-swipe" style={{flex:1,display:'flex',flexDirection:'column',padding:'8px 16px 14px',minHeight:0}}>
    <div style={{position:'relative',flex:1,minHeight:0}}>
      {deck.map((c,i)=>{
        if(i<idx||i>idx+2) return null;
        const depth=i-idx;
        const isTop=depth===0;
        const tf=isTop?'translate(0px,0px) rotate(0deg)':`translateY(${depth*12}px) scale(${1-depth*0.045})`;
        const cc={...c,_wine:ctx.wine};
        return <div key={c.key}
          onPointerDown={isTop?onPointerDown:undefined} onPointerMove={isTop?onPointerMove:undefined} onPointerUp={isTop?onPointerUp:undefined} onPointerCancel={isTop?onPointerUp:undefined}
          onClickCapture={isTop?(e=>{ if(justDragged.current){ e.stopPropagation(); e.preventDefault(); } }):undefined}
          style={{position:'absolute',inset:0,zIndex:10-depth,transform:tf,transition:'transform .3s cubic-bezier(.34,1.1,.64,1)',opacity:depth>1?0:1,cursor:isTop?'grab':'default',userSelect:isTop&&!isFinish?'none':'auto',WebkitUserSelect:isTop&&!isFinish?'none':'auto',WebkitTouchCallout:isTop&&!isFinish?'none':'default'}}>
          <CardShell card={cc} ctx={ctx} style={{height:'100%'}} active={isTop}>
            <CardFace card={c} ctx={ctx}/>
          </CardShell>
          {isTop&&Math.abs(drag.dx)>40&&<div style={{position:'absolute',top:24,[drag.dx<0?'right':'left']:24,padding:'6px 14px',borderRadius:10,border:`2.5px solid ${T.mid}`,color:T.mid,fontSize:15,fontWeight:800,fontFamily:C.P,transform:`rotate(${drag.dx<0?12:-12}deg)`,background:T.card,letterSpacing:'0.05em'}}>{drag.dx<0?'NEXT':'BACK'}</div>}
        </div>;
      })}
    </div>
    {/* controls */}
    <div style={{flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',gap:14,paddingTop:12}}>
      <div onClick={()=>go(-1)} style={{width:44,height:44,borderRadius:22,background:T.card,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',opacity:idx===0?0.35:1,boxShadow:'0 2px 8px rgba(0,0,0,0.08)'}}><Icon n="back" sz={17} col={T.ink}/></div>
      <div style={{fontSize:12.5,fontWeight:700,color:T.mid,fontFamily:C.P,minWidth:44,textAlign:'center'}}>{idx+1} / {deck.length}</div>
      <div onClick={()=>go(1)} style={{width:44,height:44,borderRadius:22,background:idx>=deck.length-1?T.card:C.cr,border:idx>=deck.length-1?`1px solid ${T.line}`:'none',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',opacity:idx>=deck.length-1?0.35:1,boxShadow:'0 2px 8px rgba(139,26,47,0.25)',transform:'scaleX(-1)'}}><Icon n="back" sz={17} col={idx>=deck.length-1?T.ink:'#fff'}/></div>
    </div>
  </div>;
}

/* deck style B — horizontal carousel */
function Carousel({cards,ctx}){ const T=useTheme();
  return <div className="sc-scroll" style={{flex:1,display:'flex',overflowX:'auto',scrollSnapType:'x mandatory',gap:14,padding:'8px 16px 18px',minHeight:0}}>
    {cards.map(c=>{
      const cc={...c,_wine:ctx.wine};
      return <div key={c.key} style={{scrollSnapAlign:'center',flex:'0 0 86%',maxWidth:360,display:'flex'}}>
        <CardShell card={cc} ctx={ctx} style={{width:'100%',minHeight:0}}>
          <CardFace card={c} ctx={ctx}/>
        </CardShell>
      </div>;
    })}
  </div>;
}

/* deck style C — vertical feed */
function Feed({cards,ctx}){ const T=useTheme();
  return <div className="sc-scroll" style={{flex:1,overflowY:'auto',padding:'8px 16px 24px',display:'flex',flexDirection:'column',gap:14,minHeight:0}}>
    {cards.map(c=>{
      const cc={...c,_wine:ctx.wine};
      return <div key={c.key} style={{animation:'scPop .3s ease both'}}>
        <CardShell card={cc} ctx={ctx}>
          <CardFace card={c} ctx={ctx}/>
        </CardShell>
      </div>;
    })}
  </div>;
}

Object.assign(window,{RatingDial,DeckTheme,useTheme,_DECK_LIGHT,_DECK_DARK,TrackSlider,ScanCardsScreen});
