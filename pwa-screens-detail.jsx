/* Vinterest PWA — Wine Detail screen (tabbed: Details / Learn / Price) */

function ScanLocationCard({wine}){ const T=useTheme(), cr=T.lift(C.cr);
  const [editing,setEditing]=React.useState(false);
  const [val,setVal]=React.useState(wine?.scan_location?.name||'');
  const [savedName,setSavedName]=React.useState(wine?.scan_location?.name||'');
  React.useEffect(()=>{ setVal(wine?.scan_location?.name||''); setSavedName(wine?.scan_location?.name||''); },[wine?.name,wine?.vintage]);
  if(!wine) return null;
  const dateStr=wine.scanned_at?new Date(wine.scanned_at).toLocaleDateString('en',{month:'short',day:'numeric',year:'numeric'}):null;
  // Copy matches how they met the wine: buying/considering vs. actually drinking it.
  const copy=wine.scan_intent==='checking'
    ? {label:'Where You Found It',placeholder:"e.g. a wine shop, grocery store, a friend recommended it",empty:'Add where you saw this — shop, store, a recommendation…'}
    : {label:'Where You Had It',placeholder:"e.g. a restaurant, a friend's house",empty:"Add where this was — restaurant, a friend's house…"};
  function commit(){
    WineHistory.setLocation(wine.name,wine.vintage,val);
    setSavedName(val.trim());
    setEditing(false);
  }
  return <Flat style={{padding:'12px 14px',display:'flex',flexDirection:'column',gap:8}}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
      <span style={{fontSize:12,fontWeight:700,color:T.mid,letterSpacing:'0.08em',textTransform:'uppercase',fontFamily:C.P}}>{copy.label}</span>
      {dateStr&&<span style={{fontSize:12.5,color:T.mid,fontFamily:C.P}}>Scanned {dateStr}</span>}
    </div>
    {editing?(
      <div style={{display:'flex',gap:8}}>
        <input autoFocus value={val} onChange={e=>setVal(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')commit();}} placeholder={copy.placeholder} style={{flex:1,minWidth:0,fontSize:15,fontFamily:C.P,padding:'8px 10px',borderRadius:9,border:`1px solid ${T.line}`,color:T.ink,background:T.glass,outline:'none'}}/>
        <Btn primary style={{flexShrink:0}} onClick={commit}>Save</Btn>
      </div>
    ):(
      <div onClick={()=>setEditing(true)} style={{cursor:'pointer',fontSize:15.5,fontFamily:C.P,color:savedName?T.ink:T.mid,fontWeight:savedName?600:400}}>
        {savedName||copy.empty}
      </div>
    )}
  </Flat>;
}

function WineDetailScreen({back,nav,showPro}){ const T=useTheme(), cr=T.lift(C.cr);
  /* On an iPad on its side the Shop tab becomes a panel beside the other two (where to buy stays in
     view while they read); upright, the three tabs as on a phone, in a centred column. A handoff
     with tab 'shop' (Restock on WineDNA's Buy again) opens on it. */
  const size=useLayoutSize(), split=size==='roomy', wide=size!=='phone';
  const tabs=split?['Details','Learn']:['Details','Learn','Shop'];
  const [tab,setTab]=React.useState(()=>{ try{ return !split&&Handoff.scanResult.get({}).tab==='shop'?2:0; }catch(e){ return 0; } });
  React.useEffect(()=>{ if(split&&tab===2) setTab(0); },[split]);
  const scanData=React.useMemo(()=>{
    try{ return Handoff.scanResult.get({}); }
    catch(e){ return {}; }
  },[]);
  const [wine,setWine]=React.useState(scanData.wine||null);
  const [editing,setEditing]=React.useState(false);
  // Correct a misread label: the saved entry and this screen both take the fix.
  function saveEdit(patch){
    const e=WineHistory.find(wine);
    if(e) WineHistory.update(e.name,e.vintage,patch);
    const next={...wine,...patch};
    try{ const sd=Handoff.scanResult.get({}); sd.wine=next; Handoff.openWine(sd); }catch(err){}
    setWine(next); setEditing(false);
  }
  const existingRating=React.useMemo(()=>{
    if(!wine) return 0;
    const saved=WineHistory.find(wine);
    return (saved&&saved.rating)||scanData.existingRating||0;
  },[wine?.name,wine?.vintage]);

  const match=React.useMemo(()=>wine?TasteMatch.assess(wine,WineHistory.getAll()):null,[wine]);

  const [isFav,setIsFav]=React.useState(()=>Favorites.has(wine));
  function toggleFav(){ Motion.tick('light'); setIsFav(Favorites.toggle(wine)); }

  const [shared,setShared]=React.useState(false);
  function shareWine(){
    const title=(wine&&WineDNA.shownName(wine))||'Wine on Vinterest';
    const text=`${wine?WineDNA.nameYear(wine):''} · ${[wine?.region,wine?.country].filter(Boolean).join(', ')}`;
    if(navigator.share){
      navigator.share({title,text,url:window.location.href}).catch(()=>{});
    } else {
      try{navigator.clipboard.writeText(text);setShared(true);setTimeout(()=>setShared(false),2000);}catch(e){}
    }
  }

  // Each tab starts at its top: otherwise switching tabs keeps the old scroll position and the
  // new tab opens part-way down (The Story's heading scrolled out of view).
  const scrollRef=React.useRef(null);
  React.useEffect(()=>{ if(scrollRef.current) scrollRef.current.scrollTop=0; },[tab]);

  const [confirmDelete,setConfirmDelete]=React.useState(false);
  function deleteWine(){
    if(!wine) return;
    WineHistory.remove(wine.name,wine.vintage);
    setConfirmDelete(false);
    nav('mywines');
  }

  const typeCol=T.lift((typeof _TYPE_COLORS!=='undefined'&&_TYPE_COLORS[WineDNA._t(wine?.type)||'red'])||C.cr);
  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
      <div style={{background:`radial-gradient(ellipse at 50% -20%, ${_alpha(typeCol,T.dark?0.42:0.14)}, transparent 70%) ${T.dark?T.bg:C.white}`,padding:'14px 20px 0',flexShrink:0,borderBottom:`1px solid ${T.line}`}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:14}}>
          <div onClick={back} style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}>
            <Icon n="back" sz={16} col={T.ink}/>
          </div>
          <div style={{display:'flex',gap:8}}>
            <div onClick={toggleFav} role="button" aria-pressed={isFav} aria-label={isFav?'Remove from favourites':'Add to favourites'} style={{width:34,height:34,borderRadius:17,background:isFav?T.crSoft:T.soft,border:`1px solid ${isFav?_alpha(cr,0.4):T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',transition:'all .15s'}}>
              <svg viewBox="0 0 20 20" width={18} height={18}><path d="M10 16.5C10 16.5 3 12 3 7.5C3 5 5 3.2 7.2 3.2c1.5 0 2.5 1 2.8 1.8.3-.8 1.3-1.8 2.8-1.8C15 3.2 17 5 17 7.5c0 4.5-7 9-7 9z" stroke={isFav?cr:T.mid} strokeWidth="1.6" fill={isFav?cr:'none'}/></svg>
            </div>
            <div onClick={shareWine} style={{width:34,height:34,borderRadius:17,background:shared?T.greenBg:T.soft,border:`1px solid ${shared?T.green:T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',transition:'all .15s'}}>
              <Icon n={shared?'check':'share'} sz={17} col={shared?T.green:T.mid}/>
            </div>
            {wine&&<div onClick={()=>setConfirmDelete(true)} style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}>
              <Icon n="trash" sz={16} col={T.mid}/>
            </div>}
          </div>
        </div>
        {/* Name, vintage and place use the full width; the type pill carries the wine's colour. */}
        <div style={{marginBottom:14}}>
          <div>
            <div style={{fontSize:24,fontWeight:700,color:T.ink,fontFamily:C.P,lineHeight:1.15}}>{wine?WineDNA.shownName(wine):''}</div>
            <div style={{fontSize:16,color:T.mid,fontFamily:C.P,marginTop:3}}>{wine?<>{wine.vintage||'NV'}{(wine.region||wine.country)&&<> · {Regions.wineFlag(wine)&&<span role="img" aria-label={wine.country||'Country'} style={{fontSize:'17px',marginRight:5,verticalAlign:'-1px'}}>{Regions.wineFlag(wine)}</span>}{[wine.region!==wine.country?wine.region:null,wine.country].filter(Boolean).join(', ')}</>}</>:'2018 · Bordeaux, France'}</div>
            {(()=>{ const had=wine&&(WineHistory.find(wine)||wine).where_had; return had?<div data-where-had style={{fontSize:14,color:T.mid,fontFamily:C.P,marginTop:2}}>Had at {had}</div>:null; })()}
            <div style={{display:'flex',gap:5,marginTop:8,flexWrap:'wrap',alignItems:'center'}}>{(()=>{ const t=WineDNA._t(wine?.type)||'red', col=_TYPE_COLORS[t]||C.cr; // the deep type colour as a fill; Pill picks the text that reads on it
              return <Pill active sm style={{background:col,borderColor:col,fontWeight:600}}>{({red:'Red wine',white:'White wine',rose:'Rosé',sparkling:'Sparkling',orange:'Orange wine',dessert:'Dessert wine',fortified:'Fortified'})[t]||wine?.type}</Pill>; })()}{wine?.grapes?.[0]&&<Pill sm>{wine.grapes[0]}{wine.blend||wine.grapes.length>1?' blend':''}</Pill>}{wine&&<span onClick={()=>setEditing(true)} style={{fontSize:13,fontWeight:600,color:cr,fontFamily:C.P,cursor:'pointer',marginLeft:4}}>Edit details</span>}</div>
          </div>
        </div>
        <div style={{display:'flex',borderBottom:`1px solid ${T.line}`}}>
          {tabs.map((t,i)=>(
            <div key={i} onClick={()=>setTab(i)} style={{flex:1,textAlign:'center',paddingBottom:10,fontSize:17,fontWeight:i===tab?600:400,color:i===tab?cr:T.mid,fontFamily:C.P,borderBottom:i===tab?`2px solid ${cr}`:'none',marginBottom:-1,cursor:'pointer'}}>{t}</div>
          ))}
        </div>
      </div>
      <div style={{flex:1,display:'flex',minHeight:0}}>
      <div ref={scrollRef} style={{flex:1,overflowY:'auto',minWidth:0}}>
        {editing&&<EditWineSheet wine={wine} onSave={saveEdit} onClose={()=>setEditing(false)}/>}
        <div style={{maxWidth:wide&&!split?760:undefined,margin:'0 auto'}}>
        {tab===0&&<DetailMerged key={wine&&wine.name} wine={wine} nav={nav} showPro={showPro} existingRating={existingRating} match={match}/>}
        {tab===1&&<DetailStory wine={wine} nav={nav} showPro={showPro} existingRating={existingRating}/>}
        {tab===2&&<DetailPrice wine={wine} nav={nav} showPro={showPro}/>}
        </div>
      </div>
      {split&&<div data-testid="detail-price-pane" style={{width:400,flexShrink:0,overflowY:'auto',borderLeft:`1px solid ${T.line}`,background:T.bg}}>
        <div style={{fontSize:13,fontWeight:700,color:T.mid,letterSpacing:'0.08em',textTransform:'uppercase',fontFamily:C.P,padding:'16px 20px 0'}}>Price and where to buy</div>
        <DetailPrice wine={wine} nav={nav} showPro={showPro}/>
      </div>}
      </div>
      {confirmDelete&&<div onClick={()=>setConfirmDelete(false)} style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.62)',display:'flex',alignItems:'flex-end',justifyContent:'center',zIndex:80}}>
        <div role="dialog" aria-label="Delete this scan?" onClick={e=>e.stopPropagation()} style={{background:T.dark?T.card:C.white,border:`1px solid ${T.line}`,borderTop:`2px solid ${T.tone.bad}`,width:'calc(100% - 20px)',maxWidth:520,boxSizing:'border-box',marginBottom:'calc(10px + env(safe-area-inset-bottom,0px))',padding:'20px'}}>
          <div style={{fontSize:28,fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.15,letterSpacing:'-0.02em'}}>Delete this scan?</div>
          <div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.5,margin:'8px 0 18px'}}>{wine?.name} will be permanently removed from your wine history, including any rating.</div>
          <div style={{display:'flex',gap:10}}>
            <Btn full style={{flex:1,minWidth:0}} onClick={()=>setConfirmDelete(false)}>Cancel</Btn>
            <Btn primary full style={{flex:1,minWidth:0}} onClick={deleteWine}>Delete</Btn>
          </div>
        </div>
      </div>}
    </div>
  );
}

/* The sentence under each taste bar, at WineDNA's three levels (so a medium wine gets a medium
   sentence, not the light one). */
const _TASTE_COPY={
  body:{lead:'This wine is ',tail:'',word:{low:'light-bodied',mid:'medium-bodied',high:'full-bodied'},
    say:{low:'light on the palate, like skim milk, and easy to drink',mid:'present without being heavy, like whole milk',high:'rich and mouth-coating, like cream'},
    about:'Body describes how a wine feels in your mouth: how heavy or light it is. Light wines are crisp and refreshing; full wines coat your mouth with richness.'},
  tannins:{lead:'It has ',tail:' tannins',word:{low:'silky',mid:'medium',high:'grippy'},
    say:{low:'smooth, with barely any drying grip',mid:'a gentle grip on your gums that food softens',high:'a firm, drying grip, like strong black tea, that softens with food and age'},
    about:'Tannins come from grape skins, seeds and oak, and create a drying sensation in your mouth. Silky tannins feel smooth; grippy tannins feel textured and astringent.'},
  acidity:{lead:'Acidity is ',tail:'',word:{low:'mellow',mid:'medium',high:'zingy'},
    say:{low:'soft and round, with little tartness',mid:'balanced freshness that keeps it lively',high:'bright and mouth-watering, like a squeeze of lemon, which makes it great with food'},
    about:'Acidity is the tartness in wine, like lemon. Mellow acidity feels smooth; zingy acidity tastes crisp and bright and makes your mouth water.'},
  texture:{lead:'The texture is ',tail:'',word:{low:'crisp and steely',mid:'medium',high:'rich and creamy'},
    say:{low:'clean and precise, usually from stainless steel rather than oak',mid:'some roundness without heaviness',high:'round and creamy, often from oak, lees ageing or malolactic fermentation'},
    about:'Texture describes how oak ageing, lees contact or malolactic fermentation shape the mouthfeel. Crisp, steely wines taste clean and mineral; rich, creamy ones feel rounder and softer.'},
  sweetness:{lead:'It\'s ',tail:'',word:{low:'dry',mid:'off-dry',high:'sweet'},
    say:{low:'little or no sugar left after fermentation',mid:'a touch of sweetness that rounds off the edges',high:'noticeably sweet, lovely with dessert or blue cheese'},
    about:'Sweetness is the sugar left in the wine after fermentation. Dry wines have almost none; sweet wines are noticeably sugary.'},
  effervescence:{lead:'The bubbles are ',tail:'',word:{low:'soft and delicate',mid:'lively',high:'vigorous and persistent'},
    say:{low:'a gentle, creamy mousse',mid:'a steady, refreshing fizz',high:'a fine, energetic fizz that lingers, typical of traditional-method sparkling'},
    about:'Effervescence is the intensity and persistence of the bubbles. A soft mousse feels gentle on the tongue; vigorous bubbles are fine, energetic and long-lasting.'},
};

function DetailMerged({wine,nav,showPro,existingRating=0,match}){ const T=useTheme(), cr=T.lift(C.cr);
  const matchPct=match?match.pct:null;
  const [userRating,setUserRating]=React.useState(existingRating);
  const [showRatingUI,setShowRatingUI]=React.useState(existingRating===0);
  // The hero's "Rate it" (or "Tap to change") shows the rating and brings it into view: on an unrated wine it was already
  // showing further down, so the tap seemed to do nothing (Carey, 30 Dec 2026).
  const rateRef=React.useRef(null), [rateJump,setRateJump]=React.useState(0);
  const toRate=()=>{ setShowRatingUI(true); setSaved(false); setRateJump(n=>n+1); };
  React.useEffect(()=>{ if(rateJump&&rateRef.current) rateRef.current.scrollIntoView({block:'start',behavior:Motion.on()?'smooth':'auto'}); },[rateJump]);
  const [saved,setSaved]=React.useState(existingRating>0);
  const [sliderAnimated,setSliderAnimated]=React.useState(false);
  React.useEffect(()=>{const t=setTimeout(()=>setSliderAnimated(true),80);return()=>clearTimeout(t);},[]);
  const pendingScore=React.useRef(existingRating);
  const ratedOnce=React.useRef(existingRating>0);
  const scoreLabel=ParkerScale.label(userRating);

  function commitScore(v){
    if(!v) v=pendingScore.current;
    const n=Number(v);
    if(n>0&&wine){
      if(existingRating>0){ WineHistory.rate(wine.name,wine.vintage,n); }
      else { WineHistory.add(wine,n); }
      if(!ratedOnce.current){ XPSystem.awardAndToast([{type:'rate'}]); ratedOnce.current=true; }
      try{ ReviewAsk.afterRating(n); }catch(e){}
      setUserRating(n);
      setSaved(true);
      setShowRatingUI(false);
    }
  }
  // Preset buttons update slider position only — user taps Save to commit
  function handlePreset(p){ setUserRating(p); pendingScore.current=p; }

  const [vintageInfo,setVintageInfo]=React.useState(null);
  const [loadingVintage,setLoadingVintage]=React.useState(false);
  React.useEffect(()=>{
    if(!wine||!wine.vintage) return;
    let live=true; setLoadingVintage(true);
    ScanFlow.vintageInfo(wine).then(d=>{ if(live) setVintageInfo(d); }).catch(()=>{}).finally(()=>{ if(live) setLoadingVintage(false); });
    return()=>{ live=false; };
  },[wine?.name,wine?.vintage]);

  const isRed=((wine?.type||'').toLowerCase().replace('é','e'))==='red';
  const isWhite=((wine?.type||'').toLowerCase().replace('é','e'))==='white';
  const isSparkling=((wine?.type||'').toLowerCase().replace('é','e'))==='sparkling';
  const isOrange=((wine?.type||'').toLowerCase().replace('é','e'))==='orange';
  const isDessert=((wine?.type||'').toLowerCase().replace('é','e'))==='dessert';
  const isFortified=((wine?.type||'').toLowerCase().replace('é','e'))==='fortified';
  const showTannins=isRed||isOrange||isFortified;
  const showTexture=isWhite||isOrange||isDessert||isFortified;
  // Only what the label estimate actually gave: a missing figure is left out, not defaulted.
  const charLbl=(v,lo,hi)=>typeof v!=='number'?null:v>=0.68?hi:v>=0.38?'Medium':lo;
  const chars=wine?[
    {label:'Body',      value:charLbl(wine.body,    'Light',    'Full')},
    ...(showTannins?[{label:'Tannins', value:charLbl(wine.tannins, 'Silky',    'Grippy')}]:[]),
    {label:'Acidity',   value:charLbl(wine.acidity, 'Mellow',   'Zingy')},
    ...(showTexture?[{label:'Texture', value:charLbl(wine.texture, 'Crisp & Steely', 'Rich & Creamy')}]:[]),
    {label:'Sweetness', value:charLbl(wine.sweetness,'Bone Dry','Sweet')},
    ...(isSparkling?[{label:'Effervescence', value:charLbl(wine.effervescence, 'Soft & Delicate', 'Vigorous & Persistent')}]:[]),
    ...(wine.abv?[{label:'ABV', value:`${wine.abv}%`}]:[]),
  ].filter(c=>c.value):[];

  const SL=({label})=>(
    <div style={{fontSize:13,fontWeight:700,color:T.mid,letterSpacing:'0.07em',textTransform:'uppercase',fontFamily:C.P,marginBottom:8}}>{label}</div>
  );
  // The axes WineDNA uses for this type (bubbles first for sparkling), only where the scan gave a figure.
  const tc=T.lift(_typeCol(wine)); // lifted on the dark stage
  const typeKey=WineDNA._t(wine&&wine.type);
  // Style figures it was missing arrive with its details (ScanFlow.fillDetails).
  const [details,setDetails]=React.useState(null), styled=details||wine;
  const tasteAxes=wine?(WineDNA.AXES_FOR[typeKey]||['body','acidity','sweetness']).slice().sort((x,y)=>(y==='effervescence')-(x==='effervescence')).filter(k=>typeof styled[k]==='number'):[];
  const lovedAvg=match&&match.profile&&match.profile.loved.length>=3?match.profile.lovedAvg:null;
  const typeNoun=((WineDNA.NOUNS[typeKey]||['wine','wines'])[1]);

  // A wine saved from a wine list arrives without tasting notes or pairings: ask once, keep them.
  const [detailsLoading,setDetailsLoading]=React.useState(()=>ScanFlow.needsNotes(wine));
  React.useEffect(()=>{
    if(!ScanFlow.needsDetails(wine)){ setDetailsLoading(false); return; }
    let live=true; setDetailsLoading(ScanFlow.needsNotes(wine));
    ScanFlow.fillDetails(wine).then(d=>{ if(live) setDetails(d); }).catch(()=>{}).finally(()=>{ if(live) setDetailsLoading(false); });
    return()=>{ live=false; };
  },[wine?.name,wine?.vintage]);
  const notes=WineDNA.capNotes((details||wine)?.tasting_notes);
  const pairings=(details||wine)?.food_pairings||[];

  /* Match sentiment, from TasteMatch's verdict */
  const matchConfig=React.useMemo(()=>{
    const v=match?match.verdict:'unknown';
    // Rated: the match is what their other wines would have predicted, so it's labelled as that.
    if(existingRating>0){ const blue=T.lift('#2563A8'); return {descriptor:'from your other wines',title:'What we\'d have predicted',col:blue}; }
    if(v==='hit'||v==='good') return {descriptor:match.label,title:'Why it should suit you',col:T.green};
    if(v==='miss') return {descriptor:match.label,title:'Why it might not be for you',col:cr};
    const blue=T.lift('#2563A8'); return {descriptor:match?match.label:null,title:'What to expect',col:blue};
  },[match,T,existingRating]);
  function pairingIcon(text){
    const t=(text||'').toLowerCase();
    if(/lamb|mutton|sheep/.test(t)) return 'food-lamb';
    if(/beef|steak|rib|brisket|burger|daube|braised/.test(t)) return 'food-beef';
    if(/chicken|poultry|duck|turkey/.test(t)) return 'food-chicken';
    if(/fish|salmon|tuna|halibut|cod|seafood|prawn|shrimp|oyster|mussel|clam/.test(t)) return 'food-fish';
    if(/cheese|brie|camembert|gouda|cheddar|parmesan|comt|manchego|aged/.test(t)) return 'food-cheese';
    if(/pasta|risotto|noodle|gnocchi|pizza/.test(t)) return 'food-pasta';
    if(/bread|pastry|charcuterie|cured/.test(t)) return 'food-bread';
    if(/vegetable|veg|mushroom|truffle|salad|onion|herb/.test(t)) return 'food-veg';
    if(/pork|ham|bacon|sausage/.test(t)) return 'food-meat';
    return 'food-generic';
  }

  return(
    <div style={{padding:'16px 20px',display:'flex',flexDirection:'column',gap:16}}>
      {/* The hero: their rating and the match, large, side by side (Carey, 26 Dec 2026: two thin sliders were
          the weakest opening in the app for its most opened screen). A tap on the rating changes it. */}
      {(()=>{
        const R=84, sw=3, r=(R-sw)/2, circ=2*Math.PI*r, mCol=matchPct!=null?(matchConfig.col||T.green):T.line;
        const cap={fontSize:12,fontWeight:600,color:T.mid,fontFamily:C.P,letterSpacing:'0.1em',textTransform:'uppercase'};
        const word={fontSize:17,fontWeight:700,color:T.ink,fontFamily:C.P,lineHeight:1.2};
        const sub={fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.35};
        return(
          <div style={{display:'flex'}}>
            <div role="button" tabIndex={0} data-testid="wine-hero-rating" onClick={toRate} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); toRate(); } }}
              style={{flex:1,minWidth:0,display:'flex',flexDirection:'column',alignItems:'center',textAlign:'center',gap:8,padding:'16px 10px 14px',cursor:'pointer'}}>
              {userRating>0?<RatingDot n={userRating} size={R}/>
                :<div aria-hidden="true" style={{width:R,height:R,borderRadius:R/2,border:`1.5px dashed ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,color:T.mid,fontSize:'26px',fontFamily:C.P,fontWeight:300}}>+</div>}
              <div style={{minWidth:0}}>
                <div style={cap}>Your rating</div>
                <div style={word}>{userRating>0?(scoreLabel||'Rated'):'Rate it'}</div>
                <div style={sub}>{userRating>0?'Tap to change':'Tap to rate'}</div>
              </div>
            </div>
            <div aria-hidden="true" style={{width:1,background:T.line,margin:'12px 0'}}/>
            <div data-testid="wine-hero-match" style={{flex:1,minWidth:0,display:'flex',flexDirection:'column',alignItems:'center',textAlign:'center',gap:8,padding:'16px 10px 14px'}}>
              <div style={{position:'relative',width:R,height:R,flexShrink:0}}>
                <svg width={R} height={R} viewBox={`0 0 ${R} ${R}`} style={{transform:'rotate(-90deg)'}} aria-hidden="true">
                  <circle cx={R/2} cy={R/2} r={r} fill="none" stroke={T.line} strokeWidth={sw}/>
                  {matchPct!=null&&<circle cx={R/2} cy={R/2} r={r} fill="none" stroke={mCol} strokeWidth={sw} strokeLinecap="butt" strokeDasharray={circ} strokeDashoffset={sliderAnimated?circ*(1-matchPct/100):circ} style={{transition:'stroke-dashoffset .9s cubic-bezier(.2,.8,.3,1)'}}/>}
                </svg>
                <div style={{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center',fontSize:'24px',fontWeight:300,color:T.ink,fontFamily:C.P,letterSpacing:'-0.03em'}}>{matchPct!=null?<>{matchPct}<span style={{fontSize:'12px',marginLeft:1}}>%</span></>:'—'}</div>
              </div>
              <div style={{minWidth:0}}>
                <div style={cap}>Your match</div>
                <div style={word}>{matchPct!=null?(/^from /.test(matchConfig.descriptor||'')?'Predicted':(matchConfig.descriptor||'Match')):'Too early'}</div>
                <div style={sub}>{matchPct!=null?'From your other wines':'Rate a few more'}</div>
              </div>
            </div>
          </div>
        );
      })()}
      {userRating>0&&saved?<ActionPair key={userRating} wine={wine} nav={nav} showPro={showPro}/>:<CellarCount wine={wine} nav={nav} showPro={showPro}/>}
      {/* Rating UI */}
      {showRatingUI&&(
        <Flat>
          <div ref={rateRef} data-testid="wine-rate" style={{fontSize:16,fontWeight:600,color:T.ink,fontFamily:C.P,marginBottom:12,scrollMarginTop:12}}>Rate This Wine</div>
          <div style={{display:'flex',gap:5,marginBottom:12}}>
            {ParkerScale.PRESETS.map(p=>(
              <div key={p} onClick={()=>handlePreset(p)} style={{flex:1,padding:'7px 2px',borderRadius:9,border:`1.5px solid ${userRating===p?tc:T.line}`,background:userRating===p?tc:'transparent',textAlign:'center',cursor:'pointer',transition:'all .15s'}}>
                <span style={{fontSize:17,fontWeight:700,color:userRating===p?'#fff':T.mid,fontFamily:C.P}}>{p}</span>
              </div>
            ))}
          </div>
          <RatingDial label="Rating" min={ParkerScale.MIN} max={100} value={Math.max(userRating,ParkerScale.MIN)} unset={!(userRating>0)}
            onChange={n=>{ setUserRating(n); pendingScore.current=n; }} col={tc}/>
          <div style={{fontSize:12,color:T.mid,fontFamily:C.P,textAlign:'center',lineHeight:1.5,opacity:0.8,marginTop:4}}>100-point scale: 96+ Extraordinary · 90–95 Outstanding · 80–89 Very good · 70–79 Average · under 70 Below average</div>
          {userRating>0&&!saved&&(
            <div onClick={()=>commitScore()} style={{marginTop:10,background:cr,borderRadius:12,padding:'12px',textAlign:'center',cursor:'pointer'}}>
              <span style={{fontSize:16,fontWeight:700,color:'#fff',fontFamily:C.P}}>Save Rating</span>
            </div>
          )}
          {saved&&<div style={{textAlign:'center',fontSize:15,color:T.green,fontFamily:C.P,fontWeight:600,marginTop:8}}>✓ Saved to My Wines</div>}
        </Flat>
      )}

      {/* Why it should (or shouldn't) suit you — TasteMatch's summary and reasons */}
      <Flat>
        <div style={{fontSize:12,fontWeight:600,color:matchConfig.col,letterSpacing:'0.12em',textTransform:'uppercase',fontFamily:C.P,marginBottom:8}}>{matchConfig.title}</div>
        {match&&<MatchReasons match={match} col={matchConfig.col} priceNote={TasteMatch.priceNote(wine,WineDNA.priceOf(wine),WineHistory.getAll())}/>}
        {match&&<MatchBreakdown match={match}/>}
      </Flat>

      {/* Scan location — optional manual note on where/when this was had (full geolocation is backlogged) */}
      <ScanLocationCard wine={wine}/>

      {/* Taste Profile: WineDNA's bars and scale, so a wine reads the same here as on the WineDNA
          tab. The fill is this wine (label estimate, adjusted by your own tasting taps); the dot is
          where your 90+ wines of this type sit, once you have three. */}
      <div>
        <SL label="Taste Profile"/>
        <div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.5,marginBottom:6}}>
          How this wine typically feels, estimated from the label.{lovedAvg?` The tick is where your Outstanding (90+) ${typeNoun} sit.`:''}
        </div>
        <div style={{display:'flex',flexDirection:'column'}}>
          {/* The same segmented meter as WineDNA's portrait (Carey, 26 Dec 2026, in place of a slider with a knob): the
              wine's own step lit and said large, the tick where their 90+ wines of the type sit. */}
          {tasteAxes.map((k,i)=>{
            const v=WineDNA.axisValue(styled,k), lvl=WineDNA.level(v), A=WineDNA.AXES[k], copy=_TASTE_COPY[k];
            const felt=wine.tasted&&wine.tasted[k], vv=Math.max(0,Math.min(1,v||0)), step=WineDNA.stepAt(vv), words=WineDNA.STEPS[k]||[];
            return <div key={k} data-testid="wine-trait" style={{padding:'14px 0',borderTop:i?`1px solid ${T.line}`:'none'}}>
              <div style={{display:'flex',alignItems:'baseline',gap:8,marginBottom:8}}>
                <div style={{fontSize:12,fontWeight:600,color:tc,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'}}>{A.name}</div>
                <button onClick={()=>{alert(copy.about)}} aria-label={`What is ${A.name.toLowerCase()}?`} style={{width:20,height:20,borderRadius:10,background:'transparent',border:`1px solid ${T.line}`,color:T.mid,fontSize:12,fontWeight:400,cursor:'pointer',padding:0,display:'flex',alignItems:'center',justifyContent:'center',fontFamily:C.P,alignSelf:'center'}}>?</button>
                <div style={{flex:1}}/>
                <div style={{fontSize:20,fontWeight:300,color:T.ink,fontFamily:C.P,lineHeight:1.1}}>{words[step]||copy.word[lvl]}</div>
              </div>
              <_DnaScale axis={k} v={vv} col={tc} T={T} step={step} mark={lovedAvg&&lovedAvg[k]!=null?Math.max(0,Math.min(1,lovedAvg[k])):null}/>
              <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.5,marginTop:6}}>
                {/* What the step means, plainly: the word itself is said large above, so it isn't said again in another vocabulary. */}
                {String(copy.say[lvl]||'').replace(/^./,c=>c.toUpperCase())}.
                {felt?<span style={{color:T.mid}}> You found it {ScanFlow.COMPARE[k][felt<0?0:1].toLowerCase()} than the label suggested.</span>:null}
              </div>
            </div>;
          })}

          {/* ABV */}
          {chars.find(c=>c.label==='ABV')&&(
            <div style={{padding:'14px 0',borderTop:`1px solid ${T.line}`}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',marginBottom:8}}>
                <span style={{fontSize:12,fontWeight:600,color:tc,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'}}>Alcohol</span>
                <span style={{fontSize:20,fontWeight:300,color:T.ink,fontFamily:C.P}}>{chars.find(c=>c.label==='ABV')?.value}</span>
              </div>
              <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>At {wine?.abv}%, this wine has {wine?.abv<10?'lower alcohol, making it light and crisp':wine?.abv<13?'moderate alcohol, typical for most wines':wine?.abv<15?'higher alcohol, which adds warmth and body':'very high alcohol, which adds significant warmth and weight to the wine'}. Higher alcohol also affects aging potential.</div>
            </div>
          )}
        </div>
      </div>

      {/* Tasting Notes (in the wine type's colour, like its sliders) */}
      {!notes.length&&detailsLoading&&(
        <div>
          <SL label="Tasting Notes"/>
          <div style={{display:'flex',alignItems:'center',gap:8,fontSize:15,color:T.mid,fontFamily:C.P,fontStyle:'italic'}}>
            <div style={{width:12,height:12,borderRadius:6,border:`2px solid ${T.line}`,borderTopColor:tc,animation:'spin .8s linear infinite',flexShrink:0}}/>Adding tasting notes…
          </div>
        </div>
      )}
      {notes.length>0&&(
        <div>
          <SL label="Tasting Notes"/>
          <div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.5,marginBottom:12}}>
            These flavours are what you'll taste when you drink it — look for these clues as you sip. Tasting notes help you build your palate and remember wines you love.
          </div>
          <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
            {notes.map((n,i)=>(
              <span key={i} data-note style={{padding:'5px 13px',borderRadius:20,background:tc+'14',color:T.ink,fontSize:15,fontWeight:500,fontFamily:C.P,border:`1px solid ${tc}55`}}>{n}</span>
            ))}
          </div>
        </div>
      )}

      {/* Food Pairings */}
      {pairings.length>0&&(
        <div>
          <SL label="Pairs With"/>
          <div style={{display:'flex',gap:8}}>
            {pairings.slice(0,3).map((f,i)=>(
              <div key={i} style={{flex:1,padding:'4px 6px',textAlign:'center',borderLeft:i?`1px solid ${T.line}`:'none'}}>
                <div style={{display:'flex',justifyContent:'center',marginBottom:6}}><Icon n={pairingIcon(f)} sz={22} col={tc}/></div>
                <div style={{fontSize:13,color:T.ink2,fontFamily:C.P,fontWeight:500,lineHeight:1.3}}>{f}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Vintage Info */}
      {wine?.vintage>0&&(
        <div>
          <SL label={`About the ${wine.vintage} Vintage`}/>
          {loadingVintage?(
            <Flat first><WritingWait compact title="Reading the vintage…" wine={wine}/></Flat>
          ):vintageInfo?(
            <Flat first>
              {/* The same line the story and the cards draw, from the bottle's one settled window (ScanFlow.peak). */}
              {(w=>w&&<DrinkLine w={w} col={tc}/>)(ScanFlow.drinkWindow(wine))}
              {vintageInfo.vintage_rating&&vintageInfo.vintage_rating!=='Unknown'&&<div data-testid="vintage-rating" style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',borderTop:`1px solid ${T.line}`,paddingTop:12,marginTop:14}}>
                <span style={{fontSize:14,color:T.mid,fontFamily:C.P}}>The {wine.vintage} vintage</span>
                <span style={{fontSize:17,fontWeight:500,color:T.ink,fontFamily:C.P}}>{vintageInfo.vintage_rating}</span>
              </div>}
              {vintageInfo.note&&<div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.5,paddingTop:12,borderTop:`1px solid ${T.line}`,marginTop:12}}>{vintageInfo.note}</div>}
            </Flat>
          ):null}
        </div>
      )}
    </div>
  );
}

function DetailStory({wine,nav,showPro,existingRating=0}){ const T=useTheme(), cr=T.lift(C.cr);
  

  // ── Education: grape deep-dive, growing-season context, vocab terms (batched + cached) ──
  const [edu,setEdu]=React.useState(null);
  const [eduLoading,setEduLoading]=React.useState(false);
  React.useEffect(()=>{
    if(!wine||!wine.name) return;
    const key='vinterest_edu_v2_'+(wine.name||'').replace(/\s/g,'_')+'_'+(wine.vintage||'nv');
    const cached=Cache.getText(key);
    if(cached){ try{ setEdu(JSON.parse(cached)); return; }catch(e){} }
    if(!window.claude||!window.claude.complete) return;
    setEduLoading(true);
    const g=(wine.grapes&&wine.grapes[0])||(wine.type||'red');
    const prompt=_fillTpl(_loadText('prompts/vocabulary.txt'),{
      name:wine.name||'', vintage:(wine.vintage&&wine.vintage!==0)?' '+wine.vintage:'', type:wine.type||'red',
      region:wine.region||'', country:wine.country||'', grapes:(wine.grapes||[]).join(', ')||'unknown',
      grapeOrType:g, regionOrCountry:wine.region||wine.country||'this region',
      vintageContext:(wine.vintage&&wine.vintage!==0)?' around the '+wine.vintage+' vintage':''
    });
    window.claude.complete({purpose:'education',messages:[{role:'user',content:prompt}]})
      .then(text=>{ let c=text.replace(/```json|```/g,'').trim(); const s=c.indexOf('{'),e=c.lastIndexOf('}'); if(s>=0&&e>s)c=c.slice(s,e+1); const d=JSON.parse(c); Cache.set(key,d); setEdu(d); if(d.terms&&d.terms.length) VocabLedger.addTerms((wine.name||'')+'_'+(wine.vintage||'nv'), d.terms); })
      .catch(()=>{})
      .finally(()=>setEduLoading(false));
  },[wine?.name,wine?.vintage]);
  // The scan cards' writing (WineDeep) belongs here too: shown when it's been written, and written on a tap when it hasn't (one call, kept).
  const [deep,setDeep]=React.useState(()=>wine?WineDeep.get(wine):null), [deepBusy,setDeepBusy]=React.useState(false), [deepErr,setDeepErr]=React.useState(false);
  const askDeep=()=>{ if(deepBusy) return; setDeepErr(false); setDeepBusy(true); WineDeep.load(wine,null,d=>{ setDeep(d); setDeepErr(!d); setDeepBusy(false); }); };
  const more=deep?[['The house',deep.house],['The year',wine&&wine.vintage>0?deep.year:null],['How it\'s made',deep.made],['The region',deep.region]].filter(([,v])=>v&&(v.line||v.more)):[];
  const eduSpin=<div style={{display:'flex',alignItems:'center',gap:7}}><div style={{width:11,height:11,borderRadius:6,border:`2px solid ${cr}33`,borderTopColor:cr,animation:'storySpin .8s linear infinite'}}/><span style={{fontSize:14,color:T.mid,fontFamily:C.P,fontStyle:'italic'}}>Pulling together the lesson…</span></div>;

  const SL=({label})=>(
    <div style={{fontSize:12,fontWeight:600,color:T.mid,letterSpacing:'0.12em',textTransform:'uppercase',fontFamily:C.P,marginBottom:8}}>{label}</div>
  );

  // The tab as a lesson from this bottle (27 Dec 2026: flat rows weren't a redesign): its story said large,
  // a numbered path of what to learn from it, then what it teaches (its grape, its year, its words), and
  // the label's facts last, since the head of the screen already says most of them.
  const typeCol=_typeCol(wine);
  // What its own screen has filled in since it was opened (a shelf bottle's description) is on the saved wine.
  const saved=(wine&&WineHistory.find(wine))||{}, story=(wine?.description||saved.description||'').trim(), labelSays=wine?.label_says||saved.label_says||'', g0=(wine?.grapes&&wine.grapes[0])||null, hasYear=!!(wine?.vintage&&wine.vintage!==0);
  const cap={fontSize:12,fontWeight:600,color:T.lift(typeCol),letterSpacing:'0.12em',textTransform:'uppercase',fontFamily:C.P};
  const terms=(edu&&Array.isArray(edu.terms)?edu.terms:[]).filter(t=>t&&t.term).slice(0,3);
  return(
    <div data-testid="wine-learn" style={{padding:'18px 20px',display:'flex',flexDirection:'column',gap:26}}>
      {story&&<div data-testid="wine-story">
        <div style={cap}>The story</div>
        <div style={{fontSize:19,fontWeight:300,color:T.ink,fontFamily:C.P,lineHeight:1.5,marginTop:8}}>{story}</div>
      </div>}

      {wine&&wine.name&&<div data-testid="wine-more">
        {more.length?<>
          <SL label="More about this bottle"/>
          {more.map(([k,v],i)=><div key={k} style={{padding:'14px 0',borderTop:`1px solid ${T.line}`}}>
            <div style={cap}>{k}</div>
            {v.line&&<div style={{fontSize:17,fontWeight:400,color:T.ink,fontFamily:C.P,lineHeight:1.45,marginTop:6}}>{v.line}</div>}
            {v.more&&<div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.55,marginTop:6}}>{v.more}</div>}
          </div>)}
        </>:deepBusy?<WritingWait compact title="Writing about this bottle…" wine={wine}/>
        :<GoRow testid="wine-more-ask" title="More about this bottle" sub={deepErr?'We couldn\'t write it just now. Tap to try again.':'The house, how it was made and where it comes from'} onOpen={askDeep}/>}
      </div>}

      {wine&&<KeepLearning small title="Learn from this bottle" wine={wine} nav={nav} showPro={showPro} intro="What this bottle opened, in order, with pieces written from your WineDNA."/>}

      {(edu||eduLoading)&&<div data-testid="wine-teaches">
        <SL label="What this bottle teaches"/>
        {eduLoading&&!edu?eduSpin:<>
          {edu.grape&&<div style={{padding:'4px 0 16px'}}>
            <div style={cap}>The grape</div>
            <div style={{fontSize:'30px',fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.1,letterSpacing:'-0.02em',margin:'4px 0 8px'}}>{g0||'Up close'}</div>
            <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.6}}>{edu.grape}</div>
          </div>}
          {edu.season&&<div style={{display:'flex',gap:16,padding:'16px 0',borderTop:`1px solid ${T.line}`}}>
            {hasYear&&<div style={{fontSize:'42px',fontWeight:200,color:T.lift(typeCol),fontFamily:C.P,lineHeight:0.95,letterSpacing:'-0.03em',flexShrink:0}}>{wine.vintage}</div>}
            <div style={{flex:1,minWidth:0}}>
              <div style={cap}>{hasYear?'The growing season':'Climate and place'}</div>
              <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.6,marginTop:4}}>{edu.season}</div>
            </div>
          </div>}
          {terms.length>0&&<div style={{padding:'16px 0 0',borderTop:`1px solid ${T.line}`}}>
            <div style={cap}>Words on this bottle</div>
            {terms.map((tm,i)=>{ const term=String(tm.term).trim(), capTerm=term.charAt(0).toUpperCase()+term.slice(1);
              return <div key={i} style={{display:'flex',gap:14,alignItems:'baseline',padding:'10px 0',borderTop:i?`1px solid ${T.line}`:'none'}}>
                <span style={{flex:'0 0 34%',fontSize:16,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.3}}>{capTerm}</span>
                <span style={{flex:1,minWidth:0,fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>{String(tm.meaning||'').replace(/^./,c=>c.toUpperCase())}</span>
              </div>; })}
          </div>}
        </>}
      </div>}

      {/* The label's facts as rows between hairlines (27 Dec 2026: four stacked headings each held one word). */}
      {(()=>{ const rows=[
          wine?.producer&&['Producer',wine.producer],
          wine?.grapes&&wine.grapes.length>0&&[wine.grapes.length>1?'Grapes':'Grape',WineDNA.grapeLine?WineDNA.grapeLine(wine,{shares:true}):wine.grapes.join(', ')],
          wine?.type&&['Type',String(wine.type).replace(/^./,c=>c.toUpperCase())],
          (wine?.region||wine?.country)&&['Region',[wine.region,wine.country].filter(Boolean).join(', ')]].filter(Boolean);
        return rows.length?<div data-testid="wine-facts">
          <SL label="On the label"/>
          {labelSays&&<div data-testid="label-says" style={{fontSize:16,color:T.ink,fontFamily:C.P,lineHeight:1.5,paddingBottom:12}}>{labelSays}</div>}
          {rows.map(([k,v],i)=><div key={k} style={{display:'flex',gap:16,alignItems:'baseline',padding:'11px 0',borderTop:`1px solid ${T.line}`,borderBottom:i===rows.length-1?`1px solid ${T.line}`:'none'}}>
            <span style={{fontSize:14,color:T.mid,fontFamily:C.P,flexShrink:0}}>{k}</span>
            <span style={{flex:1,minWidth:0,textAlign:'right',fontSize:15,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.4}}>{v}</span>
          </div>)}
        </div>:null; })()}

      <style>{`@keyframes storySpin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

/* Region → currency config */
const REGION_CURRENCY = {
  uk:        { sym:'£',   base:'£', code:'GBP', label:'United Kingdom' },
  us:        { sym:'$',   base:'$', code:'USD', label:'United States' },
  ontario:   { sym:'CA$', base:'$', code:'CAD', label:'Ontario, Canada' },
  canada:    { sym:'CA$', base:'$', code:'CAD', label:'Canada' },
  australia: { sym:'A$',  base:'$', code:'AUD', label:'Australia' },
  nz:        { sym:'NZ$', base:'$', code:'NZD', label:'New Zealand' },
  eu:        { sym:'€',   base:'€', code:'EUR', label:'Europe' },
  france:    { sym:'€',   base:'€', code:'EUR', label:'France' },
  germany:   { sym:'€',   base:'€', code:'EUR', label:'Germany' },
  italy:     { sym:'€',   base:'€', code:'EUR', label:'Italy' },
  spain:     { sym:'€',   base:'€', code:'EUR', label:'Spain' },
};
/* base = plain currency symbol shown on-screen (e.g. "$"); code = abbreviation shown as a small caption
   (e.g. "CAD") underneath the amount, so "CA$24" becomes "$24" with "CAD" below it. sym (with country
   prefix) is kept only for use inside LLM prompts, where the disambiguation matters. */

/* The bottle itself at the partner shop for their country (Shops.match: the shop's own product
   feed), with "Buy at <shop>" on its page through /go, labelled Partner. Without this vintage it
   says so and lists the vintages the shop has; nothing at all when the shop doesn't list the wine.
   Money never moves a match: it's only here, on the Shop tab. */
function ShopBottle({wine,onShop}){ const T=useTheme(), cr=T.lift(C.cr);
  const [d,setD]=React.useState(null);
  // onShop: 'pending' while it looks, then the shop's name (and what it has) or null.
  React.useEffect(()=>{ let live=true; setD(null); onShop&&onShop('pending'); Shops.match(wine).then(r=>{ if(live){ setD(r); onShop&&onShop(r?r.shop.name:null,r); } }).catch(()=>{ if(live){ setD(null); onShop&&onShop(null); } }); return()=>{ live=false; }; },[wine&&wine.name,wine&&wine.producer,wine&&wine.vintage]);
  if(!d) return null;
  const shop=d.shop.name, first=d.exact||d.others[0], rest=d.exact?d.others:d.others.slice(1);
  const buy=(it)=>Shops.go(Shops.link(it.url,'buy').url);
  const detail=(it)=>[it.vintage||'Non-vintage',it.pack>1?`case of ${it.pack}, ${Shops.money(it.perBottle,it.currency)} a bottle`:it.sizeMl!==750?(it.sizeMl===375?'half bottle':it.sizeMl===1500?'magnum':`${it.sizeMl/10}cl`):null].filter(Boolean).join(' · ');
  return <div data-testid="shop-bottle">
    <div style={{fontSize:12,fontWeight:600,color:T.mid,letterSpacing:'0.12em',textTransform:'uppercase',fontFamily:C.P,marginBottom:8}}>At {shop}</div>
    {!d.exact&&wine.vintage&&<div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5,marginBottom:8}}>{shop} doesn't list the {wine.vintage} right now. {d.others.length>1?'These are the vintages it has.':'This is the vintage it has.'}</div>}
    <div style={{borderTop:`1px solid ${T.line}`,borderBottom:`1px solid ${T.line}`}}>
      <div style={{display:'flex',gap:12,padding:'14px 0',alignItems:'center'}}>
        {first.image&&<img src={first.image} alt="" style={{width:56,height:56,objectFit:'contain',borderRadius:8,background:'#fff',flexShrink:0}}/>}
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P,lineHeight:1.35}}>{first.name}</div>
          <div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{detail(first)}{first.seller?` · sold by ${first.seller}`:''}</div>
        </div>
        <div style={{fontSize:'26px',fontWeight:200,color:T.ink,fontFamily:C.P,whiteSpace:'nowrap',letterSpacing:'-0.02em'}}>{Shops.money(first.price,first.currency)}</div>
      </div>
      <div style={{padding:'0 0 14px',display:'flex',flexDirection:'column',gap:6}}>
        <Btn primary full style={{background:cr}} onClick={()=>buy(first)}>Buy at {shop}</Btn>
        <div style={{display:'flex',justifyContent:'center'}}><PartnerTag/></div>
      </div>
      {rest.map(it=>(
        <div key={it.id} role="link" onClick={()=>buy(it)} style={{display:'flex',alignItems:'center',gap:10,padding:'11px 0',borderTop:`1px solid ${T.line}`,cursor:'pointer'}}>
          <span style={{flex:1,minWidth:0,fontSize:15,color:T.ink,fontFamily:C.P}}>{detail(it)}</span>
          <span style={{fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P}}>{Shops.money(it.price,it.currency)}</span>
          <Icon n="chevron" sz={13} col={T.mid}/>
        </div>
      ))}
    </div>
  </div>;
}

/* "At the LCBO" (Ontario users): the bottle searched on lcbo.com, where its page has "Check store
   inventory", and the LCBO stores in their city on a map. With a city, Pro and the lookup switched
   on (the Worker's LCBO_ENABLED, beta), the nearest stores that have it are listed above them,
   from Lcbo (pwa-regional.js). */
function LcboStock({wine,nav,fmtPrice}){ const T=useTheme(), cr=T.lift(C.cr);
  const ontario=Lcbo.ontario(), city=Lcbo.city();
  const lookup=!!city&&!Lcbo.needs();
  const [d,setD]=React.useState(null);
  const [busy,setBusy]=React.useState(false);
  React.useEffect(()=>{
    if(!lookup||!wine||!wine.name) return;
    let live=true; setD(null); setBusy(true);
    Lcbo.stock(wine).then(r=>{ if(live) setD(r); }).finally(()=>{ if(live) setBusy(false); });
    return()=>{ live=false; };
  },[lookup,wine&&wine.name,wine&&wine.producer]);
  if(!ontario||!wine) return null;
  const found=d&&d.enabled&&d.available&&d.cityFound&&d.found?d:null;
  const link=found&&Lcbo.link(found.product), fresh=found&&Lcbo.freshness(found.stores);
  const small={fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.5};
  return <div data-testid="lcbo">
    <div style={{fontSize:12,fontWeight:600,color:T.mid,letterSpacing:'0.12em',textTransform:'uppercase',fontFamily:C.P,marginBottom:8}}>At the LCBO</div>
    {found&&<><div style={{borderTop:`1px solid ${T.line}`,borderBottom:`1px solid ${T.line}`,marginBottom:6}}>
      <div role="link" onClick={()=>link&&Shops.go(link.url)} style={{display:'flex',alignItems:'center',gap:10,padding:'12px 0',cursor:'pointer'}}>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P,lineHeight:1.35}}>{found.product.name}</div>
          <div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>LCBO #{found.product.sku}{found.product.volumeMl&&found.product.volumeMl!==750?` · ${found.product.volumeMl} mL`:''}</div>
        </div>
        {found.product.price>0&&<span style={{fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P}}>{fmtPrice(found.product.price)}</span>}
        <Icon n="chevron" sz={13} col={T.mid}/>
      </div>
      {found.stores.length?found.stores.map(s=>(
        <div key={s.id||s.name} style={{display:'flex',alignItems:'center',gap:10,padding:'11px 0',borderTop:`1px solid ${T.line}`}}>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P}}>{s.name}</div>
            <div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{[s.address,s.km!=null?`${s.km} km`:null].filter(Boolean).join(' · ')}</div>
          </div>
          <span style={{fontSize:14,fontWeight:700,color:T.ink2,fontFamily:C.P,whiteSpace:'nowrap'}}>{s.quantity} in stock</span>
        </div>
      )):<div style={{padding:'11px 0',borderTop:`1px solid ${T.line}`,fontSize:14,color:T.mid,fontFamily:C.P}}>No store within {found.radiusKm||25} km of {city} has it right now.</div>}
    </div>
    <div style={{...small,fontSize:12,marginBottom:10}}>{fresh?fresh+'. ':''}Counts are the LCBO's, via LCBO.dev, and can be a day behind. The LCBO may carry a different vintage.</div></>}
    {!found&&<div style={{...small,marginBottom:10}}>{busy?`Checking LCBO stores near ${city}…`
      :d&&d.enabled&&d.available&&d.cityFound===false?`We couldn't find an LCBO store in ${city}. Check the city on your Profile.`
      :'Search for this bottle on lcbo.com, open it, and tap "Check store inventory" to see which stores near you have it.'}</div>}
    <div style={{display:'flex',flexDirection:'column',gap:8}}>
      <Btn full onClick={()=>Lcbo.openSearch(wine)}>Find it at the LCBO</Btn>
      {city?<Btn full onClick={()=>Lcbo.openStores(city)}>LCBO stores in {city}</Btn>
        :<div role="link" onClick={()=>nav('account')} style={{...small,textAlign:'center',color:cr,fontWeight:600,cursor:'pointer'}}>Add your city on Profile to see the stores near you</div>}
    </div>
  </div>;
}

function DetailPrice({wine,nav,showPro}){ const T=useTheme(), cr=T.lift(C.cr);
  const curr = (()=>{ const rc=Regional.current(); return {sym:rc.sym,base:rc.base,code:rc.code,label:rc.label}; })();

  const [priceData,  setPriceData]  = React.useState(null);
  const [loading,    setLoading]    = React.useState(false);
  const [done,       setDone]       = React.useState(false);

  React.useEffect(function(){
    if (!wine || !wine.name) return;
    setPriceData(null);
    setDone(false);

    // fetchRetailEstimate answers from the device cache straight away, and looks a premium
    // wine up again if it was only estimated before the shop-price search existed.
    setLoading(true);
    fetchRetailEstimate(wine,curr)
      .then(function(d){ setPriceData(d); })
      .catch(function(){})
      .finally(function(){ setLoading(false); setDone(true); });
  }, [wine && wine.name, wine && wine.vintage, curr.code]);

  const SL=({label})=>(
    <div style={{fontSize:12,fontWeight:600,color:T.mid,letterSpacing:'0.12em',textTransform:'uppercase',fontFamily:C.P,marginBottom:8}}>{label}</div>
  );

  const tierColor = {
    'entry':       T.mid,
    'everyday':    T.ink2,
    'premium':     cr,
    'luxury':      '#9B6B00',
    'ultra-luxury':'#6B2D8B',
  };
  const tierLabel = {
    'entry':       'Entry-level',
    'everyday':    'Everyday',
    'premium':     'Premium',
    'luxury':      'Luxury',
    'ultra-luxury':'Ultra-luxury',
  };

  const fmtPrice = (n) => n != null ? curr.base + n.toLocaleString() : '—';

  // A wine they'd buy again gets "Restock"; the link goes to a partner shop when one is switched on.
  const restock=!!(wine&&wine.buy_again===true);
  const findLabel=wine?FindOnline.label(wine,restock?'Restock':null):'Find it online';
  const findPartner=!!(wine&&FindOnline.target(wine).partner);
  function handleFindItForMe(){
    if(!wine) return;
    FindOnline.open(wine,restock?'restock':'price');
  }
  const listings=Shops.listings(priceData,'listing');
  // When the card above found the bottle itself at a partner shop, its Buy button is the way to buy it:
  // "Find it for me" isn't shown, whichever shop it would search (it once offered Winebuyers' search under
  // the bottle at 8wines).
  // Which partner shop has the bottle itself (ShopBottle): 'pending' while it looks. While a partner
  // has it, its card leads the tab and the other shops the search found aren't listed: the sale
  // goes to the partner (the match, verdict and suggestions never change for it).
  const [bottleShop,setBottleShop]=React.useState('pending');
  const [bottleFound,setBottleFound]=React.useState(null);
  const onShop=(name,found)=>{ setBottleShop(name); setBottleFound(found||null); };
  const partnerHasIt=!!bottleShop;
  const findShown=!(bottleShop&&bottleShop!=='pending');

  const hasPrice = priceData && priceData.mid != null;
  const range=Shops.widenRange(priceData,bottleFound,curr.code)||{};

  return(
    <div style={{padding:'16px 20px',display:'flex',flexDirection:'column',gap:20}}>

      {loading && (
        <Flat first><WritingWait compact title="Checking prices where you are…" wine={wine}/></Flat>
      )}

      {done && hasPrice && (
        <>
          {/* Price range card */}
          <div>
            <SL label={priceData&&priceData.source==='search'?'Current shop price':'Estimated retail price'}/>
            {/* The price as a figure on the page (27 Dec 2026, in place of a washed card): the typical bottle large
                and light, its range as two smaller figures, the tier in a word. */}
            <div data-testid="shop-price" style={{display:'flex',alignItems:'flex-end',gap:16,padding:'4px 0 14px',borderBottom:`1px solid ${T.line}`}}>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:'54px',fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1,letterSpacing:'-0.03em'}}>{fmtPrice(priceData.mid)}<span style={{fontSize:'13px',fontWeight:500,color:T.mid,letterSpacing:'0.08em',marginLeft:6}}>{curr.code}</span></div>
                <div style={{fontSize:14,color:T.ink2,fontFamily:C.P,marginTop:8}}>Typical bottle price · {curr.label}</div>
              </div>
              {priceData.tier&&<span style={{fontSize:12,fontWeight:600,letterSpacing:'0.12em',textTransform:'uppercase',color:T.lift(tierColor[priceData.tier]||cr),fontFamily:C.P,paddingBottom:2}}>{tierLabel[priceData.tier]||priceData.tier}</span>}
            </div>
            {(range.low != null || range.high != null) && (
              <div style={{display:'flex',borderBottom:`1px solid ${T.line}`}}>
                {[['Budget end',range.low],['Premium end',range.high]].map(([k,v],i)=><div key={k} style={{flex:1,padding:i?'12px 0 12px 16px':'12px 16px 12px 0',borderLeft:i?`1px solid ${T.line}`:'none'}}>
                  <div style={{fontSize:'24px',fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.1}}>{fmtPrice(v)}</div>
                  <div style={{fontSize:12,fontWeight:600,color:T.mid,letterSpacing:'0.12em',textTransform:'uppercase',fontFamily:C.P,marginTop:4}}>{k}</div>
                </div>)}
              </div>
            )}
          </div>

          {/* Note */}
          {priceData.note && (
            <div>
              <SL label="Price Context"/>
              <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.6}}>
                {priceData.note}
              </div>
            </div>
          )}

          <ShopBottle wine={wine} onShop={onShop}/>

          {/* Where the live search found it: real listings only (the Worker keeps a shop only if the
              search returned its page), and only when no partner has the bottle itself above. */}
          {listings.length>0&&!partnerHasIt&&(
            <div>
              <SL label="In shops now"/>
              <div style={{borderBottom:`1px solid ${T.line}`}}>
                {listings.map((s,i)=>(
                  <div key={s.url} role="link" onClick={()=>Shops.go(s.url)} style={{display:'flex',alignItems:'center',gap:10,padding:'13px 0',borderTop:`1px solid ${T.line}`,cursor:'pointer'}}>
                    <span style={{flex:1,minWidth:0,fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{s.name}</span>
                    {s.partner&&<PartnerTag/>}
                    {s.price>0&&<span style={{fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P}}>{fmtPrice(s.price)}</span>}
                    <Icon n="chevron" sz={13} col={T.mid}/>
                  </div>
                ))}
              </div>
            </div>
          )}

          <LcboStock wine={wine} nav={nav} fmtPrice={fmtPrice}/>

          {/* Find it for me (Restock for a wine they'd buy again) */}
          {findShown&&<Btn primary full style={{background:cr}} onClick={handleFindItForMe}>{findLabel}</Btn>}
          {findShown&&findPartner&&<div style={{display:'flex',justifyContent:'center',marginTop:-12}}><PartnerTag/></div>}
          <ShopDisclosure style={{textAlign:'center',marginTop:-8,padding:'0 8px'}}/>

          {/* Disclaimer */}
          <div style={{fontSize:12,color:T.mid,fontFamily:C.P,lineHeight:1.5,textAlign:'center',padding:'0 8px'}}>
            Prices are estimates based on publicly available market data and may vary by retailer, vintage condition, and availability.
          </div>
        </>
      )}

      {done && !hasPrice && (
        <>
          <div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.5}}>We don't have a price for this wine yet.</div>
          <ShopBottle wine={wine} onShop={onShop}/>
          <LcboStock wine={wine} nav={nav} fmtPrice={fmtPrice}/>
          {findShown&&<Btn primary full style={{background:cr}} onClick={handleFindItForMe}>{findLabel}</Btn>}
        </>
      )}
    </div>
  );
}

Object.assign(window,{WineDetailScreen,DetailMerged,DetailStory,DetailPrice});
