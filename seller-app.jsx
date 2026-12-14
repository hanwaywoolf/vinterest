/* Vinterest Agency's shell (docs/seller.md): one prospect restaurant against one agency's catalogue. The prospect is
   Seller's own (seller-prospect.js: the list, cocktails and menu a seller gave us, and Seller's reading of them); it is
   read through the Teams modules' code, never a restaurant's Teams data. The prototype opens on Eloise and Authentic
   Wines & Spirits' Ontario catalogue (data/seller-awsm.json), whose logo sits top right (seller/brand/awsm.svg), with
   Seller's own (SellerLogo) top left. Booted instead of the Teams shell (SELLER_ALL in scripts/app-sources.mjs);
   seller-store.js keeps everything in memory. A bottle tapped anywhere opens its wine card over the page. */
const SELLER_TABS=[{k:'brief',label:'Brief'},{k:'shortlist',label:'Shortlist'},{k:'practise',label:'Practise'},{k:'bring',label:'What to bring'},{k:'catalogue',label:'Catalogue'},{k:'lists',label:'Their lists'},{k:'sheet',label:'Cheat sheet'},{k:'leave',label:'Leave-behind'},{k:'visit',label:'After the visit'}];
/* On a phone the app is four screens (docs/seller.md "On a phone"): the meeting, the shortlist, practice and what
   happened. Everything else is laid out for a larger screen and says so at the foot. */
const SELLER_PHONE=[{k:'sheet',label:'Meeting'},{k:'shortlist',label:'Shortlist'},{k:'practise',label:'Practise'},{k:'visit',label:'After'}];
function SellerApp(){ const T=_S_FLAT, acc=TeamBrand.GOLD, [tab,setTab]=React.useState('brief'), [focus,setFocus]=React.useState(null), [card,setCard]=React.useState(null), [intake,setIntake]=React.useState(false), [account,setAccount]=React.useState(false), [notes,setNotes]=React.useState(false), scrollRef=React.useRef(null), [badLogo,setBadLogo]=React.useState(false);
  // The brief is drawn again when its words change hands (Vinny wrote it, or the other writer was picked).
  const [words,setWords]=React.useState(0);
  React.useEffect(()=>{ const h=()=>setWords(n=>n+1); window.addEventListener('vinterest:seller-brief',h); window.addEventListener('vinterest:seller-costs',h); return ()=>{ window.removeEventListener('vinterest:seller-brief',h); window.removeEventListener('vinterest:seller-costs',h); }; },[]);
  const B=React.useMemo(()=>SellerMatch.brief(),[words]);
  // Signed in, Vinny offers a walkthrough of what's new and of notes others have left (seller-tour.js).
  React.useEffect(()=>{ const c=()=>{ SellerTour.check().catch(()=>{}); }; const t=setTimeout(c,1200); window.addEventListener('vinterest:seller-signin',c); return ()=>{ clearTimeout(t); window.removeEventListener('vinterest:seller-signin',c); }; },[]);
  const phone=useLayoutSize()==='phone', askCtl=React.useState(false), at=phone&&!SELLER_PHONE.some(t=>t.k===tab)?'sheet':tab, tabs=phone?SELLER_PHONE:SellerCosts.on()?[...SELLER_TABS,{k:'costs',label:'Costs'}]:SELLER_TABS;
  const venue=<div data-testid="seller-venue" style={{fontFamily:C.P,minWidth:0}}>
    <div style={{fontSize:'11px',letterSpacing:'0.16em',textTransform:'uppercase',fontWeight:500,color:acc}}>Visit brief{SellerProspect.opening?<span data-testid="seller-opening" style={{color:T.ink2}}> · opening {SellerProspect.opening.name}…</span>:SellerProspect.unsaved&&<span data-testid="seller-unsaved" style={{color:'#F2B84B'}}> · {SellerProspect.unsaved}</span>}</div>
    <div style={{fontSize:22,fontWeight:300,color:T.ink,lineHeight:1.2,marginTop:2}}><span style={{fontWeight:500}}>{B.venue.name}</span><span style={{color:T.ink2}}> · {B.venue.city}</span></div></div>;
  const go=(k,id)=>{ setCard(null); setFocus(id||null); setTab(k); };
  // A prospect built from the rep's files opens on its brief, and Vinny starts writing it straight away.
  const built=()=>{ setIntake(false); go('brief'); SellerVinny.write().catch(()=>{}).then(()=>{ if(SellerBar.unwritten().length) return SellerBar.write(); }).catch(()=>{}); };
  const fresh=<SellerProspects go={go} fresh={()=>setIntake(true)} notes={()=>setNotes(true)}/>;
  // A tab opens at its top, unless it was opened on a bottle (which scrolls itself into view).
  React.useLayoutEffect(()=>{ if(scrollRef.current&&!focus) scrollRef.current.scrollTop=0; },[tab]);
  return <DeckTheme.Provider value={T}>
    <div data-testid="seller-root" style={{position:'absolute',inset:0,display:'flex',flexDirection:'column',background:'#000',color:T.ink}}>
      {phone&&<style>{`[data-testid="seller-root"] [data-team-btn]{min-height:38px;box-sizing:border-box;display:inline-flex;align-items:center}`}</style>}
      <SellerProgress/>
      {phone&&<div data-testid="seller-phone-head" style={{padding:'calc(env(safe-area-inset-top) + 10px) 14px 0',borderBottom:'1px solid rgba(255,255,255,0.09)'}}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10}}>
          <SellerLogo size={13}/>
          <div style={{display:'flex',alignItems:'center',gap:8,minWidth:0}}>
            <SellerProspects go={go} fresh={()=>setIntake(true)} notes={()=>setNotes(true)} label={B.venue.name}/>
            <TeamBtn small primary onClick={()=>askCtl[1](true)} testid="seller-ask-open">Ask Vinny</TeamBtn></div>
        </div>
        <div role="tablist" style={{display:'flex',marginTop:8}}>{tabs.map(t=><div key={t.k} role="tab" aria-selected={at===t.k} data-testid={'seller-tab-'+t.k} onClick={()=>go(t.k)} style={{flex:1,textAlign:'center',padding:'11px 2px 12px',fontSize:'11px',letterSpacing:'0.1em',textTransform:'uppercase',fontWeight:500,fontFamily:C.P,color:at===t.k?T.ink:T.mid,borderBottom:`2px solid ${at===t.k?acc:'transparent'}`,cursor:'pointer',whiteSpace:'nowrap'}}>{t.label}{t.k==='shortlist'&&<span data-testid="seller-tab-count"> ({B.shortlist.length})</span>}</div>)}</div>
      </div>}
      {!phone&&<div style={{padding:'calc(env(safe-area-inset-top) + 14px) 24px 0',borderBottom:'1px solid rgba(255,255,255,0.09)'}}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:16}}>
          {/* Seller's own logo top left, then whose visit this is, large enough to read at a glance. On a phone the two
              logos share the top row and the visit sits on its own line under them. */}
          <div style={{display:'flex',alignItems:'center',gap:22,minWidth:0}}>
            <SellerLogo size={phone?14:16}/>
            {!phone&&<div style={{paddingLeft:22,borderLeft:'1px solid rgba(255,255,255,0.18)',minWidth:0}}>{venue}</div>}
            {!phone&&fresh}
          </div>
          {/* The agency's own logo, in white on the dark page. */}
          <div style={{display:'flex',alignItems:'center',gap:12,flexShrink:0}}><SellerAgencySwitch/>
          <div data-testid="seller-agency" role="button" tabIndex={0} title="Your account: the team and the catalogue" aria-label={`${B.agency.name}, ${B.agency.market}: your account`} onClick={()=>setAccount(true)} onKeyDown={e=>{ if(e.key==='Enter') setAccount(true); }} style={{flexShrink:0,cursor:'pointer'}}>{badLogo?<span style={{fontSize:15,fontFamily:C.P,color:T.ink2}}>{B.agency.name}</span>:<img src={SellerAgency.logo()} alt={B.agency.name} onError={()=>setBadLogo(true)} style={{height:phone?22:30,maxWidth:220,display:'block',filter:'brightness(0) invert(1)'}}/>}</div></div>
        </div>
        {phone&&<div style={{marginTop:14,display:'flex',justifyContent:'space-between',alignItems:'flex-end',gap:12}}>{venue}{fresh}</div>}
        <div role="tablist" style={{display:'flex',gap:4,marginTop:14,overflowX:'auto'}}>{tabs.map(t=><div key={t.k} role="tab" aria-selected={tab===t.k} data-testid={'seller-tab-'+t.k} onClick={()=>go(t.k)} style={{padding:'9px 14px 11px',fontSize:'12px',letterSpacing:'0.12em',textTransform:'uppercase',fontWeight:500,fontFamily:C.P,color:tab===t.k?T.ink:T.mid,borderBottom:`2px solid ${tab===t.k?acc:'transparent'}`,cursor:'pointer',whiteSpace:'nowrap'}}>{t.label}{t.k==='shortlist'&&<span data-testid="seller-tab-count"> ({B.shortlist.length})</span>}</div>)}</div>
      </div>}
      <div ref={scrollRef} data-scroll style={{flex:1,minHeight:0,overflowY:'auto',padding:phone?'18px 14px calc(env(safe-area-inset-bottom) + 28px)':'26px 24px calc(env(safe-area-inset-bottom) + 40px)'}}><div style={{maxWidth:1180,margin:'0 auto'}}><ScreenErrorBoundary>
        {SellerAgency.error&&<div data-testid="seller-catalogue-error" style={{fontSize:14,fontFamily:C.P,color:'#F2B84B',lineHeight:1.5,marginBottom:16}}>Showing the {B.agency.market} catalogue: {SellerAgency.error}</div>}
        {SellerAgency.loading?<div data-testid="seller-catalogue-loading" style={{padding:'80px 0',textAlign:'center',fontFamily:C.P}}><div style={{fontSize:'12px',letterSpacing:'0.14em',textTransform:'uppercase',fontWeight:500,color:acc}}>{B.agency.name}</div><div style={{fontSize:24,fontWeight:300,color:T.ink,marginTop:8}}>Loading the {SellerAgency.loading} catalogue…</div></div>
        :phone&&at==='sheet'?<SellerMeeting B={B} open={setCard} go={go}/>:tab==='brief'?<SellerBrief B={B} go={go} open={setCard}/>:tab==='shortlist'?<SellerShortlist key={focus||'all'} B={B} focus={focus} open={setCard}/>:tab==='bring'?<SellerBring B={B} open={setCard}/>:tab==='catalogue'?<SellerCatalogueTab B={B} open={setCard}/>:tab==='lists'?<SellerLists B={B}/>:tab==='costs'&&SellerCosts.on()?<SellerCostsTab/>:tab==='leave'?<SellerLeaveBehind B={B} go={go}/>:tab==='visit'?<SellerVisit B={B} open={setCard}/>:tab==='practise'?<SellerPractise B={B} open={setCard} go={go}/>:<SellerSheet B={B}/>}
      </ScreenErrorBoundary>
        {phone&&<div data-testid="seller-phone-more" style={{fontSize:13,fontFamily:C.P,color:T.mid,lineHeight:1.5,marginTop:26,paddingTop:14,borderTop:'1px solid rgba(255,255,255,0.09)'}}>The full brief, the catalogue, what to bring, the leave-behind and your account are on a larger screen.</div>}
      </div></div>
      {phone&&<ScreenErrorBoundary><SellerPodBar B={B}/></ScreenErrorBoundary>}
      {account&&<ScreenErrorBoundary><SellerAccountScreen B={B} close={()=>setAccount(false)} show={id=>{ setAccount(false); setCard(id); }} start={a=>{ setAccount(false); setIntake(a); }}/></ScreenErrorBoundary>}
      {card&&<ScreenErrorBoundary><SellerWineCard id={card} close={()=>setCard(null)} open={setCard}/></ScreenErrorBoundary>}
      {intake?<ScreenErrorBoundary><SellerIntakeScreen close={()=>setIntake(false)} done={built} start={typeof intake==='object'?intake:null}/></ScreenErrorBoundary>
        :!account&&<ScreenErrorBoundary><SellerAskVinny tab={at} card={card} show={setCard} ctl={phone?askCtl:null}/></ScreenErrorBoundary>}
      <ScreenErrorBoundary><SellerNotices phone={phone} lift={!intake&&!account} can={k=>/^(open|tour):/.test(k)||!phone||SELLER_PHONE.some(t=>t.k===(k==='brief'?'sheet':k))} go={k=>{ setAccount(false); if(/^tour:/.test(k)){ setCard(null); setNotes(false); SellerTour.start(k.slice(5)); return; } if(/^open:/.test(k)){ if(SellerProspect.open(k.slice(5))) built(); return; } go(phone&&k==='brief'?'sheet':k); }}/></ScreenErrorBoundary>
      <ScreenErrorBoundary><SellerFeedbackLayer tab={at} tabName={(tabs.find(t=>t.k===at)||{}).label} card={card}/></ScreenErrorBoundary>
      <ScreenErrorBoundary><SellerFeedbackMarks tab={at}/></ScreenErrorBoundary>
      {notes&&<ScreenErrorBoundary><SellerFeedbackList close={()=>setNotes(false)} tour={()=>{ setNotes(false); setCard(null); SellerTour.start('notes'); }}/></ScreenErrorBoundary>}
      <ScreenErrorBoundary><SellerTourLayer go={k=>go(phone&&k==='brief'?'sheet':k)} phone={phone} tabs={tabs}/></ScreenErrorBoundary>
    </div>
  </DeckTheme.Provider>; }
// The prospect: Seller's own file for it (seller-prospect.js), built from the list, cocktails and menu the seller gave
// us and Seller's own reading of them. Never a Teams restaurant's training, team or sales.
const SELLER_SEED=(()=>{ try{ const q=new URLSearchParams(location.search).get('venue'); return q&&SellerProspect.seeds().includes(q)?q:'eloise'; }catch(e){ return 'eloise'; } })();
SellerProspect.load(SELLER_SEED);
// A prospect uploaded before is kept on this device: the one open last comes back, unless the link names a venue.
try{ const last=SellerProspect.lastOpen(); if(last&&last!=='eloise'&&!new URLSearchParams(location.search).get('venue')) SellerProspect.open(last); }catch(e){}
// ?words=vinny (or draft, hand) opens on that writer's brief, for a link that shows one of them.
try{ const w=new URLSearchParams(location.search).get('words'); if(['vinny','draft','hand'].includes(w)) SellerMatch._pick=w; }catch(e){}
TeamBrand.apply(true);
// Signed in to the shared space, the prospects there come down (and any kept only here go up).
try{ if(SellerCloud.signedIn()) SellerProspect.sync(); }catch(e){}
ReactDOM.createRoot(document.getElementById('root')).render(<SellerApp/>);
