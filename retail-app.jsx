/* Vinterest Store's shell (docs/store.md): one store against the wholesale catalogue it buys from. Signed out it is the
   sign-in screen; signed in, its tabs: the Catalogue, My range, Training and Your area, with a wine's card opening over either. Booted
   instead of the consumer app's shell (RETAIL_ALL in scripts/app-sources.mjs); retail-store.js keeps the shared code's storage
   in memory, and the store's range comes from the server (RetailRange). The accent is blue (RetailBrand.BLUE). */
const RETAIL_TABS=[{k:'catalogue',label:'Catalogue'},{k:'range',label:'My range'},{k:'train',label:'Training'},{k:'area',label:'Your area'}];
function RetailApp(){ const T=_R_FLAT, acc=RetailBrand.BLUE, R=useRetailRange(), [signed,setSigned]=React.useState(()=>RetailCloud.signedIn()), [tab,setTab]=React.useState('catalogue'), [filter,setFilter]=React.useState({}), [card,setCard]=React.useState(null), [trainAt,setTrainAtRaw]=React.useState(null), scrollRef=React.useRef(null);
  const phone=useLayoutSize()==='phone';
  React.useEffect(()=>{ if(signed) R.load(); },[signed]);
  // A sign-in the server no longer takes (a changed password) drops back to the sign-in screen.
  React.useEffect(()=>{ if(signed&&!RetailCloud.signedIn()) setSigned(false); });
  // A tab opens at its top.
  React.useLayoutEffect(()=>{ if(scrollRef.current) scrollRef.current.scrollTop=0; },[tab]);
  const setTrainAt=v=>{ setTrainAtRaw(v); if(scrollRef.current) scrollRef.current.scrollTop=0; };
  // From a wine's card to its practice on the Training tab.
  const learn=sku=>{ setCard(null); setTrainAtRaw({wine:sku}); setTab('train'); if(scrollRef.current) scrollRef.current.scrollTop=0; };
  const go=(k,f)=>{ setCard(null); if(k==='train') setTrainAtRaw(null); if(f) setFilter(f); setTab(k); if(scrollRef.current) scrollRef.current.scrollTop=0; };
  const out=()=>{ RetailCloud.signOut(); R.clear(); RetailAround.clear(); RetailLearn.clear(); setSigned(false); };
  if(!signed) return <DeckTheme.Provider value={T}><div data-testid="retail-root" style={{position:'absolute',inset:0,background:'#000',color:T.ink}}><ScreenErrorBoundary><RetailSignIn done={()=>setSigned(true)}/></ScreenErrorBoundary></div></DeckTheme.Provider>;
  const store=R.store, M=RetailMarket.get();
  return <DeckTheme.Provider value={T}>
    <div data-testid="retail-root" style={{position:'absolute',inset:0,display:'flex',flexDirection:'column',background:'#000',color:T.ink}}>
      <div style={{padding:phone?'calc(env(safe-area-inset-top) + 10px) 14px 0':'calc(env(safe-area-inset-top) + 14px) 24px 0',borderBottom:'1px solid rgba(255,255,255,0.09)'}}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:16}}>
          <div style={{display:'flex',alignItems:'center',gap:phone?14:22,minWidth:0}}>
            <RetailLogo size={phone?13:16}/>
            <div data-testid="retail-store" style={{paddingLeft:phone?14:22,borderLeft:'1px solid rgba(255,255,255,0.18)',minWidth:0,fontFamily:C.P}}>
              <div style={{fontSize:'11px',letterSpacing:'0.16em',textTransform:'uppercase',fontWeight:500,color:acc}}>Your store</div>
              <div style={{fontSize:phone?16:22,fontWeight:300,color:T.ink,lineHeight:1.2,marginTop:2,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}><span style={{fontWeight:500}}>{store?store.name:'…'}</span>{store&&store.city&&!phone&&<span style={{color:T.ink2}}> · {store.city} · {RetailMarket.zone(store.zone)} delivery</span>}</div></div>
          </div>
          <div style={{display:'flex',alignItems:'center',gap:12,flexShrink:0,fontFamily:C.P}}>
            {R.saving>0&&<span data-testid="retail-saving" style={{fontSize:13,color:T.mid}}>Saving…</span>}
            <div role="button" tabIndex={0} data-testid="retail-user" aria-label={`Profile: ${RetailCloud.user()}`} aria-current={tab==='profile'?'page':undefined} onClick={()=>go('profile')} onKeyDown={e=>{ if(e.key==='Enter') go('profile'); }}
              style={{display:'flex',alignItems:'center',gap:9,cursor:'pointer',padding:'5px 10px 5px 5px',border:`1px solid ${tab==='profile'?acc:'rgba(255,255,255,0.2)'}`}}>
              <span aria-hidden="true" style={{width:26,height:26,borderRadius:13,background:acc,color:inkOn(acc),display:'flex',alignItems:'center',justifyContent:'center',fontSize:'13px',fontWeight:600}}>{(RetailCloud.user()||'?')[0].toUpperCase()}</span>
              <span style={{fontSize:'13px',color:T.ink,maxWidth:phone?80:160,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{RetailCloud.user()}</span></div></div>
        </div>
        <div role="tablist" style={{display:'flex',gap:4,marginTop:14}}>{RETAIL_TABS.map(t=><div key={t.k} role="tab" aria-selected={tab===t.k} data-testid={'retail-tab-'+t.k} onClick={()=>go(t.k)} style={{padding:'9px 14px 11px',fontSize:'12px',letterSpacing:'0.12em',textTransform:'uppercase',fontWeight:500,fontFamily:C.P,color:tab===t.k?T.ink:T.mid,borderBottom:`2px solid ${tab===t.k?acc:'transparent'}`,cursor:'pointer',whiteSpace:'nowrap'}}>{t.label}{t.k==='range'&&R.loaded&&<span data-testid="retail-tab-count"> ({R.rows.size})</span>}</div>)}</div>
      </div>
      <div ref={scrollRef} data-scroll style={{flex:1,minHeight:0,overflowY:'auto',padding:phone?'18px 14px calc(env(safe-area-inset-bottom) + 28px)':'26px 24px calc(env(safe-area-inset-bottom) + 40px)'}}><div style={{maxWidth:1180,margin:'0 auto'}}><ScreenErrorBoundary>
        {R.error&&R.loaded&&<div data-testid="retail-error" role="alert" style={{fontSize:14,fontFamily:C.P,color:'#F2B84B',lineHeight:1.5,marginBottom:16}}>{R.error}</div>}
        {tab==='profile'?<RetailProfileTab signOut={out}/>:tab==='area'?<RetailAreaTab go={go}/>:tab==='train'?<RetailTrainTab at={trainAt} setAt={setTrainAt} open={setCard} go={go}/>:tab==='range'?<RetailRangeTab open={setCard} go={go}/>:<RetailCatalogueTab open={setCard} filter={filter} setFilter={setFilter}/>}
      </ScreenErrorBoundary></div></div>
      {card&&<ScreenErrorBoundary><RetailWineCard sku={card} close={()=>setCard(null)} open={setCard} learn={learn}/></ScreenErrorBoundary>}
    </div>
  </DeckTheme.Provider>; }
// Anything shared that draws in the brand colour is blue here, never Vinterest's crimson or Agency's gold.
C.cr=RetailBrand.BLUE;
ReactDOM.createRoot(document.getElementById('root')).render(<RetailApp/>);
