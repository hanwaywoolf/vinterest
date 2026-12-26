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
  return <Card style={{padding:'12px 14px',display:'flex',flexDirection:'column',gap:8}}>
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
  </Card>;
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
    const title=wine?.name||(wine?.vintage?wine.name+' '+wine.vintage:'Wine on Vinterest');
    const text=`${wine?.name||''}${wine?.vintage?' '+wine.vintage:''} · ${[wine?.region,wine?.country].filter(Boolean).join(', ')}`;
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
            <div style={{fontSize:24,fontWeight:700,color:T.ink,fontFamily:C.P,lineHeight:1.15}}>{wine?.name||'Château Margaux'}</div>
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
        {tab===0&&<DetailMerged key={wine&&wine.name} wine={wine} nav={nav} existingRating={existingRating} match={match}/>}
        {tab===1&&<DetailStory wine={wine} nav={nav} showPro={showPro} existingRating={existingRating}/>}
        {tab===2&&<DetailPrice wine={wine} nav={nav} showPro={showPro}/>}
        </div>
      </div>
      {split&&<div data-testid="detail-price-pane" style={{width:400,flexShrink:0,overflowY:'auto',borderLeft:`1px solid ${T.line}`,background:T.bg}}>
        <div style={{fontSize:13,fontWeight:700,color:T.mid,letterSpacing:'0.08em',textTransform:'uppercase',fontFamily:C.P,padding:'16px 20px 0'}}>Price and where to buy</div>
        <DetailPrice wine={wine} nav={nav} showPro={showPro}/>
      </div>}
      </div>
      {confirmDelete&&<div onClick={()=>setConfirmDelete(false)} style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.5)',display:'flex',alignItems:'flex-end',zIndex:80}}>
        <div onClick={e=>e.stopPropagation()} style={{background:T.dark?T.card:C.white,borderRadius:'22px 22px 0 0',width:'100%',padding:'22px 20px 28px',display:'flex',flexDirection:'column',gap:14}}>
          <div style={{width:40,height:4,borderRadius:2,background:T.line,margin:'0 auto 4px'}}/>
          <div style={{fontSize:19,fontWeight:800,color:T.ink,fontFamily:C.P,textAlign:'center'}}>Delete this scan?</div>
          <div style={{fontSize:15,color:T.mid,fontFamily:C.P,textAlign:'center',lineHeight:1.5}}>{wine?.name} will be permanently removed from your wine history, including any rating.</div>
          <Btn full style={{background:cr,color:'#fff',border:'none'}} onClick={deleteWine}>Delete</Btn>
          <Btn full onClick={()=>setConfirmDelete(false)}>Cancel</Btn>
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

function DetailMerged({wine,nav,existingRating=0,match}){ const T=useTheme(), cr=T.lift(C.cr);
  const matchPct=match?match.pct:null;
  const [userRating,setUserRating]=React.useState(existingRating);
  const [showRatingUI,setShowRatingUI]=React.useState(existingRating===0);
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
    const cacheKey=ScanFlow.vintageKey(wine);
    const cached=Cache.getText(cacheKey);
    if(cached){try{setVintageInfo(JSON.parse(cached));return;}catch(e){}}
    setLoadingVintage(true);
    const yr=new Date().getFullYear();
    const prompt=`You are a sommelier. Assess the vintage quality and realistic drinking window for this specific wine. Wine: ${wine.name} ${wine.vintage}. Type: ${wine.type||'red'}, Region: ${wine.region||''}, Country: ${wine.country||''}. Grapes: ${(wine.grapes||[]).join(', ')||'unknown'}. Body: ${(wine.body??0.65).toFixed(1)}, Tannins: ${(wine.tannins??0.55).toFixed(1)}, Acidity: ${(wine.acidity??0.60).toFixed(1)}, ABV: ${wine.abv||13}%. Return ONLY valid JSON (no markdown): {"vintage_rating":"Exceptional|Outstanding|Very Good|Good|Average","drink_from":${yr},"drink_to":2032,"peak_from":2025,"peak_to":2029,"note":"one concrete sentence on how this wine is developing right now and why. IMPORTANT: Do NOT include ANY numbers, decimals, percentages, or specific attribute values (like '0.82 tannins' or '82%') anywhere in the sentence. Use only descriptive words like high, low, medium, bold, structured, etc."}`;
    window.claude.complete({purpose:'vintage_info',messages:[{role:'user',content:prompt}]})
      .then(text=>{
        let c=text.replace(/```json|```/g,'').trim();
        const s=c.indexOf('{'),e=c.lastIndexOf('}');
        if(s>=0&&e>s) c=c.slice(s,e+1);
        const d=JSON.parse(c);
        Cache.set(cacheKey,d);
        setVintageInfo(d);
      })
      .catch(()=>{})
      .finally(()=>setLoadingVintage(false));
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
  const tasteAxes=wine?(WineDNA.AXES_FOR[typeKey]||['body','acidity','sweetness']).slice().sort((x,y)=>(y==='effervescence')-(x==='effervescence')).filter(k=>typeof wine[k]==='number'):[];
  const lovedAvg=match&&match.profile&&match.profile.loved.length>=3?match.profile.lovedAvg:null;
  const typeNoun=((WineDNA.NOUNS[typeKey]||['wine','wines'])[1]);

  // A wine saved from a wine list arrives without tasting notes or pairings: ask once, keep them.
  const [details,setDetails]=React.useState(null);
  const [detailsLoading,setDetailsLoading]=React.useState(()=>ScanFlow.needsDetails(wine));
  React.useEffect(()=>{
    if(!ScanFlow.needsDetails(wine)){ setDetailsLoading(false); return; }
    let live=true; setDetailsLoading(true);
    ScanFlow.fillDetails(wine).then(d=>{ if(live) setDetails(d); }).catch(()=>{}).finally(()=>{ if(live) setDetailsLoading(false); });
    return()=>{ live=false; };
  },[wine?.name,wine?.vintage]);
  const notes=WineDNA.capNotes((details||wine)?.tasting_notes);
  const pairings=(details||wine)?.food_pairings||[];

  /* Match sentiment, from TasteMatch's verdict */
  const matchConfig=React.useMemo(()=>{
    const v=match?match.verdict:'unknown';
    // Rated: the match is what their other wines would have predicted, so it's labelled as that.
    if(existingRating>0){ const blue=T.lift('#2563A8'); return {descriptor:'from your other wines',title:'What we\'d have predicted',bg:T.tint('#2563A8','#EEF6FF'),border:`1px solid ${_alpha(blue,0.25)}`,col:blue}; }
    if(v==='hit'||v==='good') return {descriptor:match.label,title:'Why it should suit you',bg:T.greenBg,border:`1px solid ${T.green}25`,col:T.green};
    if(v==='miss') return {descriptor:match.label,title:'Why it might not be for you',bg:T.crSoft,border:`1px solid ${_alpha(cr,0.4)}`,col:cr};
    const blue=T.lift('#2563A8'); return {descriptor:match?match.label:null,title:'What to expect',bg:T.tint('#2563A8','#EEF6FF'),border:`1px solid ${_alpha(blue,0.25)}`,col:blue};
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
      {/* Your Match + Your Rating — slider style with entrance animation */}
      {(()=>{
        const dotStyle=(pct,col,delay='0s')=>({
          position:'absolute',
          left:`${sliderAnimated?pct:0}%`,
          top:'-6px',
          width:20,height:20,
          background:col,
          borderRadius:10,
          transform:'translateX(-50%)',
          border:`3px solid ${T.soft}`,
          boxShadow:`0 2px 8px ${col}55`,
          transition:`left 0.75s cubic-bezier(0.34,1.1,0.64,1) ${delay}`,
        });
        return(
          <Card style={{padding:'14px 16px',display:'flex',flexDirection:'column',gap:16}}>
            {/* Match row */}
            <div>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',marginBottom:8}}>
                <div style={{display:'flex',alignItems:'baseline',gap:5}}>
                  <span style={{fontSize:10,fontWeight:700,color:T.green,fontFamily:C.P,letterSpacing:'0.1em',textTransform:'uppercase',opacity:0.55}}>Your Match</span>
                  {matchConfig.descriptor&&<span style={{fontSize:12,fontWeight:600,color:matchConfig.col,fontFamily:C.P,opacity:0.8}}>· {matchConfig.descriptor}</span>}
                </div>
                <span style={{fontSize:17,fontWeight:800,color:T.green,fontFamily:C.P,letterSpacing:'-0.02em'}}>{matchPct!=null?`${matchPct}%`:'—'}</span>
              </div>
              {matchPct!=null&&<div style={{width:'100%',height:8,background:`linear-gradient(to right,${T.soft},${T.green}50,${T.green})`,borderRadius:4,position:'relative',border:`1px solid ${T.green}25`}}>
                <div style={dotStyle(matchPct,T.green)}/>
              </div>}
            </div>
            {/* Rating row */}
            <div onClick={()=>{setShowRatingUI(true);setSaved(false);}} style={{cursor:'pointer'}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',marginBottom:8}}>
                <div style={{display:'flex',alignItems:'baseline',gap:5}}>
                  <span style={{fontSize:10,fontWeight:700,color:T.amber,fontFamily:C.P,letterSpacing:'0.1em',textTransform:'uppercase',opacity:0.55}}>Your Rating</span>
                  {userRating>0&&scoreLabel&&<span style={{fontSize:12,fontWeight:600,color:T.amber,fontFamily:C.P,opacity:0.65}}>· {scoreLabel}</span>}
                </div>
                {userRating>0?(
                  <div style={{display:'flex',alignItems:'baseline',gap:1}}>
                    <span style={{fontSize:17,fontWeight:800,color:T.amber,fontFamily:C.P,letterSpacing:'-0.02em'}}>{userRating}</span>
                    <span style={{fontSize:10,fontWeight:700,color:T.amber,fontFamily:C.P,opacity:0.6,marginLeft:2}}>pts</span>
                  </div>
                ):(
                  <span style={{fontSize:12,fontWeight:600,color:T.mid,fontFamily:C.P,opacity:0.5}}>tap to rate</span>
                )}
              </div>
              <div style={{width:'100%',height:8,background:userRating>0?`linear-gradient(to right,${T.soft},${T.amber}50,${T.amber})`:`linear-gradient(to right,${T.soft},${T.line})`,borderRadius:4,position:'relative',border:`1px solid ${T.amber}25`}}>
                {userRating>0&&<div style={dotStyle(userRating,T.amber,'0.12s')}/>}
              </div>
              {userRating>0&&<div style={{fontSize:10,color:T.mid,fontFamily:C.P,marginTop:5,opacity:0.4,textAlign:'center'}}>tap to edit</div>}
            </div>
          </Card>
        );
      })()}
      {/* Rating UI */}
      {showRatingUI&&(
        <Card style={{padding:'14px 16px'}}>
          <div style={{fontSize:16,fontWeight:600,color:T.ink,fontFamily:C.P,marginBottom:12}}>Rate This Wine</div>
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
        </Card>
      )}

      {/* Why it should (or shouldn't) suit you — TasteMatch's summary and reasons */}
      <Card style={{background:matchConfig.bg,border:matchConfig.border,padding:14}}>
        <div style={{fontSize:13,fontWeight:700,color:matchConfig.col,letterSpacing:'0.07em',textTransform:'uppercase',fontFamily:C.P,marginBottom:6}}>{matchConfig.title}</div>
        {match&&<MatchReasons match={match} col={matchConfig.col} priceNote={TasteMatch.priceNote(wine,WineDNA.priceOf(wine),WineHistory.getAll())}/>}
        {match&&<MatchBreakdown match={match}/>}
      </Card>

      {/* Scan location — optional manual note on where/when this was had (full geolocation is backlogged) */}
      <ScanLocationCard wine={wine}/>

      {/* Taste Profile: WineDNA's bars and scale, so a wine reads the same here as on the WineDNA
          tab. The fill is this wine (label estimate, adjusted by your own tasting taps); the dot is
          where your 90+ wines of this type sit, once you have three. */}
      <div>
        <SL label="Taste Profile"/>
        <div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5,marginBottom:12,padding:'10px 12px',borderRadius:10,background:T.soft,border:`1px solid ${T.line}`}}>
          How this wine typically feels, estimated from the label.{lovedAvg?` The dot shows where your Outstanding (90+) ${typeNoun} sit, so you can see how it compares.`:''}
        </div>
        <div style={{display:'flex',flexDirection:'column',gap:20}}>
          {tasteAxes.map(k=>{
            const v=WineDNA.axisValue(wine,k), lvl=WineDNA.level(v), A=WineDNA.AXES[k], copy=_TASTE_COPY[k];
            const felt=wine.tasted&&wine.tasted[k];
            return <div key={k}>
              <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
                <div style={{fontSize:15,fontWeight:700,color:tc,fontFamily:C.P}}>{A.name}</div>
                <button onClick={()=>{alert(copy.about)}} style={{width:20,height:20,borderRadius:10,background:tc+'18',border:`1px solid ${tc}`,color:tc,fontSize:12,fontWeight:400,cursor:'pointer',padding:0,display:'flex',alignItems:'center',justifyContent:'center',fontFamily:C.P}}>?</button>
              </div>
              <DnaBar v={v} loved={lovedAvg?lovedAvg[k]:null} col={tc}/>
              <div style={{display:'flex',justifyContent:'space-between',fontSize:12,color:T.mid,fontFamily:C.P,marginTop:2,marginBottom:8}}><span>{A.low}</span><span>{A.high}</span></div>
              <div style={{fontSize:16,color:T.ink2,fontFamily:C.P,lineHeight:1.5,paddingLeft:8,borderLeft:`2px solid ${tc}40`}}>
                {copy.lead}<strong>{copy.word[lvl]}</strong>{copy.tail}: {copy.say[lvl]}.
                {felt?<span style={{color:T.mid}}> You found it {ScanFlow.COMPARE[k][felt<0?0:1].toLowerCase()} than the label suggested.</span>:null}
              </div>
            </div>;
          })}
          {lovedAvg&&<div style={{display:'flex',flexWrap:'wrap',gap:12,fontSize:13,color:T.mid,fontFamily:C.P}}>
            <span style={{display:'inline-flex',alignItems:'center',gap:5}}><span style={{width:16,height:5,borderRadius:3,background:tc,display:'inline-block'}}/>This wine</span>
            <span style={{display:'inline-flex',alignItems:'center',gap:5}}><span style={{width:9,height:9,borderRadius:'50%',background:T.ink,display:'inline-block'}}/>Your 90+ {typeNoun}</span>
          </div>}

          {/* ABV */}
          {chars.find(c=>c.label==='ABV')&&(
            <div>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',marginBottom:8}}>
                <span style={{fontSize:15,fontWeight:700,color:cr,fontFamily:C.P}}>Alcohol Content</span>
                <span style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{chars.find(c=>c.label==='ABV')?.value}</span>
              </div>
              <div style={{fontSize:16,color:T.ink2,fontFamily:C.P,lineHeight:1.5,paddingLeft:8,borderLeft:`2px solid ${T.crSoft}`}}>At {wine?.abv}%, this wine has {wine?.abv<10?'lower alcohol, making it light and crisp':wine?.abv<13?'moderate alcohol, typical for most wines':wine?.abv<15?'higher alcohol, which adds warmth and body':'very high alcohol, which adds significant warmth and weight to the wine'}. Higher alcohol also affects aging potential.</div>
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
          <div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5,marginBottom:12,padding:'10px 12px',borderRadius:10,background:T.soft,border:`1px solid ${T.line}`}}>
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
              <div key={i} style={{flex:1,background:T.soft,borderRadius:12,padding:'12px 6px',textAlign:'center',border:`1px solid ${T.line}`}}>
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
            <Card style={{padding:8}}><WritingWait compact title="Reading the vintage…" wine={wine}/></Card>
          ):vintageInfo?(
            <Card style={{padding:14}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',marginBottom:12}}>
                <span style={{fontSize:16,fontWeight:600,color:T.ink,fontFamily:C.P}}>Quality Rating</span>
                <span style={{fontSize:17,fontWeight:700,color:cr,fontFamily:C.P}}>{vintageInfo.vintage_rating}</span>
              </div>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',marginBottom:12}}>
                <span style={{fontSize:16,fontWeight:600,color:T.ink,fontFamily:C.P}}>Drinking Now</span>
                <span style={{fontSize:15,color:T.ink2,fontFamily:C.P}}>{vintageInfo.drink_from}–{vintageInfo.drink_to}</span>
              </div>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',marginBottom:12}}>
                <span style={{fontSize:16,fontWeight:600,color:T.ink,fontFamily:C.P}}>Peak Years</span>
                <span style={{fontSize:15,color:T.ink2,fontFamily:C.P}}>{vintageInfo.peak_from}–{vintageInfo.peak_to}</span>
              </div>
              <div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5,paddingTop:12,borderTop:`1px solid ${T.line}`,marginTop:12}}>💡 {vintageInfo.note}</div>
            </Card>
          ):null}
        </div>
      )}
    </div>
  );
}

function DetailStory({wine,nav,showPro,existingRating=0}){ const T=useTheme(), cr=T.lift(C.cr);
  const description=(wine?.description?.trim())||'A wine with character and depth.';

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
  const eduSpin=<div style={{display:'flex',alignItems:'center',gap:7}}><div style={{width:11,height:11,borderRadius:6,border:`2px solid ${cr}33`,borderTopColor:cr,animation:'storySpin .8s linear infinite'}}/><span style={{fontSize:14,color:T.mid,fontFamily:C.P,fontStyle:'italic'}}>Pulling together the lesson…</span></div>;

  const SL=({label})=>(
    <div style={{fontSize:13,fontWeight:700,color:T.mid,letterSpacing:'0.07em',textTransform:'uppercase',fontFamily:C.P,marginBottom:8}}>{label}</div>
  );

  return(
    <div style={{padding:'16px 20px',display:'flex',flexDirection:'column',gap:20}}>
      {/* Wine Story/Description */}
      <div>
        <SL label="The Story"/>
        <div style={{fontSize:16,color:T.ink2,fontFamily:C.P,lineHeight:1.75}}>{description}</div>
      </div>

      {wine&&<KeepLearning wine={wine} nav={nav} showPro={showPro} intro="Quizzes and articles picked from this wine, and written from your WineDNA."/>}

      {/* Producer */}
      {wine?.producer&&(
        <div>
          <SL label="Producer"/>
          <div style={{fontSize:16,fontWeight:600,color:T.ink,fontFamily:C.P}}>{wine.producer}</div>
        </div>
      )}

      {/* Grape Varietal */}
      {wine?.grapes&&wine.grapes.length>0&&(
        <div>
          <SL label="Grape Varietal"/>
          <div style={{display:'flex',flexWrap:'wrap',gap:8}}>
            {wine.grapes.map((g,i)=>(
              <div key={i} style={{padding:'8px 14px',borderRadius:10,background:T.crSoft,border:`1px solid ${_alpha(cr,0.4)}`}}>
                <span style={{fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P}}>{g}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Wine Type */}
      {wine?.type&&(
        <div>
          <SL label="Wine Type"/>
          <div style={{fontSize:16,fontWeight:600,color:T.ink,fontFamily:C.P,textTransform:'capitalize'}}>{wine.type}</div>
        </div>
      )}

      {/* Region */}
      {(wine?.region||wine?.country)&&(
        <div>
          <SL label="Region"/>
          <div style={{fontSize:16,fontWeight:600,color:T.ink,fontFamily:C.P}}>{wine.region}{wine.region&&wine.country?', ':''}{wine.country}</div>
        </div>
      )}

      {/* ── Further your palate — education ── */}
      {(edu||eduLoading)&&(
        <div>
          <SL label="Further Your Palate"/>
          <div style={{display:'flex',flexDirection:'column',gap:12}}>
            {/* Grape deep-dive */}
            <Card style={{padding:14}}>
              <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
                <Icon n="wine" sz={16} col={cr}/>
                <span style={{fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P}}>{(wine?.grapes&&wine.grapes[0])||'The grape'}, up close</span>
              </div>
              <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.6}}>{eduLoading&&!edu?eduSpin:(edu&&edu.grape)||''}</div>
            </Card>
            {/* Growing-season / weather context */}
            {(edu&&edu.season)&&(
              <Card style={{padding:14}}>
                <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
                  <Icon n="globe" sz={16} col={cr}/>
                  <span style={{fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P}}>{wine?.vintage&&wine.vintage!==0?`The ${wine.vintage} growing season`:'Climate & place'}</span>
                </div>
                <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.6}}>{edu.season}</div>
              </Card>
            )}
            {/* Vocab this bottle teaches */}
            {(edu&&Array.isArray(edu.terms)&&edu.terms.length>0)&&(
              <Card style={{padding:14}}>
                <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:10}}>
                  <Icon n="book" sz={16} col={cr}/>
                  <span style={{fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P}}>Words this bottle teaches</span>
                </div>
                <div style={{display:'flex',flexDirection:'column',gap:10}}>
                  {edu.terms.slice(0,3).map((tm,i)=>{
                    const term=(tm.term||'').trim();
                    const capTerm=term?term.charAt(0).toUpperCase()+term.slice(1):term;
                    return(
                    <div key={i} style={{display:'flex',gap:10,alignItems:'flex-start',fontSize:15,lineHeight:1.55}}>
                      {/* The dot sits in a box one line tall, so it lines up with the term on the
                          first line however many lines the definition wraps to. */}
                      <div style={{height:'1.55em',display:'flex',alignItems:'center',flexShrink:0}}><div style={{width:6,height:6,borderRadius:3,background:cr}}/></div>
                      <div style={{fontFamily:C.P}}><span style={{fontWeight:700,color:cr}}>{capTerm}</span><span style={{color:T.ink2}}> — {tm.meaning}</span></div>
                    </div>
                    );
                  })}
                </div>
              </Card>
            )}
            {/* Grape unlocks automatically once this wine is rated — no hand-off tap needed here. */}
          </div>
        </div>
      )}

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
  // onShop: 'pending' while it looks, then the shop's name or null.
  React.useEffect(()=>{ let live=true; setD(null); onShop&&onShop('pending'); Shops.match(wine).then(r=>{ if(live){ setD(r); onShop&&onShop(r?r.shop.name:null); } }).catch(()=>{ if(live){ setD(null); onShop&&onShop(null); } }); return()=>{ live=false; }; },[wine&&wine.name,wine&&wine.producer,wine&&wine.vintage]);
  if(!d) return null;
  const shop=d.shop.name, first=d.exact||d.others[0], rest=d.exact?d.others:d.others.slice(1);
  const buy=(it)=>Shops.go(Shops.link(it.url,'buy').url);
  const detail=(it)=>[it.vintage||'Non-vintage',it.pack>1?`case of ${it.pack}, ${Shops.money(it.perBottle,it.currency)} a bottle`:it.sizeMl!==750?(it.sizeMl===375?'half bottle':it.sizeMl===1500?'magnum':`${it.sizeMl/10}cl`):null].filter(Boolean).join(' · ');
  return <div data-testid="shop-bottle">
    <div style={{fontSize:13,fontWeight:700,color:T.mid,letterSpacing:'0.07em',textTransform:'uppercase',fontFamily:C.P,marginBottom:8}}>At {shop}</div>
    {!d.exact&&wine.vintage&&<div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5,marginBottom:8}}>{shop} doesn't list the {wine.vintage} right now. {d.others.length>1?'These are the vintages it has.':'This is the vintage it has.'}</div>}
    <Card style={{padding:0,overflow:'hidden'}}>
      <div style={{display:'flex',gap:12,padding:'12px 14px',alignItems:'center'}}>
        {first.image&&<img src={first.image} alt="" style={{width:56,height:56,objectFit:'contain',borderRadius:8,background:'#fff',flexShrink:0}}/>}
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P,lineHeight:1.35}}>{first.name}</div>
          <div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{detail(first)}{first.seller?` · sold by ${first.seller}`:''}</div>
        </div>
        <div style={{fontSize:17,fontWeight:800,color:T.ink,fontFamily:C.P,whiteSpace:'nowrap'}}>{Shops.money(first.price,first.currency)}</div>
      </div>
      <div style={{padding:'0 14px 12px',display:'flex',flexDirection:'column',gap:6}}>
        <Btn primary full style={{background:cr}} onClick={()=>buy(first)}>Buy at {shop}</Btn>
        <div style={{display:'flex',justifyContent:'center'}}><PartnerTag/></div>
      </div>
      {rest.map(it=>(
        <div key={it.id} role="link" onClick={()=>buy(it)} style={{display:'flex',alignItems:'center',gap:10,padding:'11px 14px',borderTop:`1px solid ${T.line}`,cursor:'pointer'}}>
          <span style={{flex:1,minWidth:0,fontSize:15,color:T.ink,fontFamily:C.P}}>{detail(it)}</span>
          <span style={{fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P}}>{Shops.money(it.price,it.currency)}</span>
          <Icon n="chevron" sz={13} col={T.mid}/>
        </div>
      ))}
    </Card>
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
    <div style={{fontSize:13,fontWeight:700,color:T.mid,letterSpacing:'0.07em',textTransform:'uppercase',fontFamily:C.P,marginBottom:8}}>At the LCBO</div>
    {found&&<><Card style={{padding:0,overflow:'hidden',marginBottom:6}}>
      <div role="link" onClick={()=>link&&Shops.go(link.url)} style={{display:'flex',alignItems:'center',gap:10,padding:'12px 14px',cursor:'pointer'}}>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P,lineHeight:1.35}}>{found.product.name}</div>
          <div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>LCBO #{found.product.sku}{found.product.volumeMl&&found.product.volumeMl!==750?` · ${found.product.volumeMl} mL`:''}</div>
        </div>
        {found.product.price>0&&<span style={{fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P}}>{fmtPrice(found.product.price)}</span>}
        <Icon n="chevron" sz={13} col={T.mid}/>
      </div>
      {found.stores.length?found.stores.map(s=>(
        <div key={s.id||s.name} style={{display:'flex',alignItems:'center',gap:10,padding:'11px 14px',borderTop:`1px solid ${T.line}`}}>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P}}>{s.name}</div>
            <div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{[s.address,s.km!=null?`${s.km} km`:null].filter(Boolean).join(' · ')}</div>
          </div>
          <span style={{fontSize:14,fontWeight:700,color:T.ink2,fontFamily:C.P,whiteSpace:'nowrap'}}>{s.quantity} in stock</span>
        </div>
      )):<div style={{padding:'11px 14px',borderTop:`1px solid ${T.line}`,fontSize:14,color:T.mid,fontFamily:C.P}}>No store within {found.radiusKm||25} km of {city} has it right now.</div>}
    </Card>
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
    <div style={{fontSize:13,fontWeight:700,color:T.mid,letterSpacing:'0.07em',textTransform:'uppercase',fontFamily:C.P,marginBottom:8}}>{label}</div>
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
  const partnerHasIt=!!bottleShop;
  const findShown=!(bottleShop&&bottleShop!=='pending');

  const hasPrice = priceData && priceData.mid != null;

  return(
    <div style={{padding:'16px 20px',display:'flex',flexDirection:'column',gap:20}}>

      {loading && (
        <Card style={{padding:8}}><WritingWait compact title="Checking prices where you are…" wine={wine}/></Card>
      )}

      {done && hasPrice && (
        <>
          {/* Price range card */}
          <div>
            <SL label={priceData&&priceData.source==='search'?'Current shop price':'Estimated retail price'}/>
            <Card style={{padding:0,overflow:'hidden'}}>
              {/* Mid price hero */}
              <div style={{padding:'18px 16px',background:T.crSoft,display:'flex',justifyContent:'space-between',alignItems:'center',borderBottom:'1px solid '+_alpha(cr,0.4)}}>
                <div>
                  {/* Crimson on the crimson wash is unreadable on the dark stage: ink there, crimson on the light one. */}
                  <div style={{fontSize:13,fontWeight:600,color:T.dark?T.ink:cr,fontFamily:C.P,marginBottom:2}}>Typical bottle price</div>
                  <div style={{fontSize:11,color:T.dark?T.mid:cr+'99',fontFamily:C.P}}>{curr.label}</div>
                </div>
                <div style={{textAlign:'right'}}>
                  <div style={{fontSize:26,fontWeight:800,color:T.dark?T.ink:cr,fontFamily:C.P,lineHeight:1}}>{fmtPrice(priceData.mid)}</div>
                  <div style={{fontSize:11,fontWeight:700,color:T.dark?T.mid:cr+'99',fontFamily:C.P,marginTop:3,letterSpacing:'0.04em'}}>{curr.code}</div>
                </div>
              </div>
              {/* Low / High row */}
              {(priceData.low != null || priceData.high != null) && (
                <div style={{display:'flex',borderBottom:'1px solid '+T.line}}>
                  <div style={{flex:1,padding:'11px 14px',borderRight:'1px solid '+T.line}}>
                    <div style={{fontSize:12,color:T.mid,fontFamily:C.P,marginBottom:2}}>Budget end</div>
                    <div style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P}}>{fmtPrice(priceData.low)}</div>
                    <div style={{fontSize:10,fontWeight:600,color:T.mid,fontFamily:C.P,marginTop:2,letterSpacing:'0.04em'}}>{curr.code}</div>
                  </div>
                  <div style={{flex:1,padding:'11px 14px'}}>
                    <div style={{fontSize:12,color:T.mid,fontFamily:C.P,marginBottom:2}}>Premium end</div>
                    <div style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P}}>{fmtPrice(priceData.high)}</div>
                    <div style={{fontSize:10,fontWeight:600,color:T.mid,fontFamily:C.P,marginTop:2,letterSpacing:'0.04em'}}>{curr.code}</div>
                  </div>
                </div>
              )}
              {/* Tier badge */}
              {priceData.tier && (
                <div style={{padding:'10px 14px',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                  <span style={{fontSize:14,color:T.mid,fontFamily:C.P}}>Price tier</span>
                  <span style={{fontSize:14,fontWeight:700,color:tierColor[priceData.tier]||cr,fontFamily:C.P}}>{tierLabel[priceData.tier]||priceData.tier}</span>
                </div>
              )}
            </Card>
          </div>

          {/* Note */}
          {priceData.note && (
            <div>
              <SL label="Price Context"/>
              <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.6,padding:'12px 14px',borderRadius:12,background:T.soft,border:'1px solid '+T.line}}>
                {priceData.note}
              </div>
            </div>
          )}

          <ShopBottle wine={wine} onShop={setBottleShop}/>

          {/* Where the live search found it: real listings only (the Worker keeps a shop only if the
              search returned its page), and only when no partner has the bottle itself above. */}
          {listings.length>0&&!partnerHasIt&&(
            <div>
              <SL label="In shops now"/>
              <Card style={{padding:0,overflow:'hidden'}}>
                {listings.map((s,i)=>(
                  <div key={s.url} role="link" onClick={()=>Shops.go(s.url)} style={{display:'flex',alignItems:'center',gap:10,padding:'12px 14px',borderTop:i?`1px solid ${T.line}`:'none',cursor:'pointer'}}>
                    <span style={{flex:1,minWidth:0,fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{s.name}</span>
                    {s.partner&&<PartnerTag/>}
                    {s.price>0&&<span style={{fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P}}>{fmtPrice(s.price)}</span>}
                    <Icon n="chevron" sz={13} col={T.mid}/>
                  </div>
                ))}
              </Card>
            </div>
          )}

          <LcboStock wine={wine} nav={nav} fmtPrice={fmtPrice}/>

          {/* Find it for me (Restock for a wine they'd buy again) */}
          {findShown&&<Btn primary full style={{background:cr,boxShadow:`0 3px 12px ${cr}35`}} onClick={handleFindItForMe}>{findLabel}</Btn>}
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
          <Card style={{padding:14}}>
            <span style={{fontSize:15,color:T.mid,fontFamily:C.P,fontStyle:'italic'}}>Price estimate unavailable for this wine.</span>
          </Card>
          <ShopBottle wine={wine} onShop={setBottleShop}/>
          <LcboStock wine={wine} nav={nav} fmtPrice={fmtPrice}/>
          {findShown&&<Btn primary full style={{background:cr,boxShadow:`0 3px 12px ${cr}35`}} onClick={handleFindItForMe}>{findLabel}</Btn>}
        </>
      )}
    </div>
  );
}

Object.assign(window,{WineDetailScreen,DetailMerged,DetailStory,DetailPrice});
