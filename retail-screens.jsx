/* Vinterest Store's screens (docs/store.md): the wholesale catalogue a store buys from and the store's own range, in
   the look Agency borrowed from the Teams console (flat black, hairline squares, Poppins 300 headlines, small spaced
   capitals, squared hollow buttons), with blue for the accent where Agency's is gold. Every figure is
   RetailCatalogue's, RetailRange's or RetailMarket's; the screens only draw it. Any wine, anywhere, opens its card
   (RetailWineCard) through `open(sku)`. */
const RetailBrand={BLUE:'#4DA3FF'};
const _R_FLAT={..._DECK_DARK,flat:true,bg:'#000'};
const _rAcc=()=>RetailBrand.BLUE;
const _rLine='rgba(255,255,255,0.09)';
const _rCaps={fontFamily:C.P,fontWeight:500,textTransform:'uppercase',letterSpacing:'0.1em',fontSize:'12px'};
const _R_KIND_COL={red:'red',white:'white','rosé':'rose',sparkling:'sparkling',orange:'orange',dessert:'dessert',fortified:'fortified'};
const _rKindCol=(T,k)=>_R_KIND_COL[k]?T.lift(_TYPE_COLORS[_R_KIND_COL[k]]):'#8C8C92';
const _rRule=(T,k)=>({boxShadow:`inset 3px 0 0 ${_rKindCol(T,k)}`});
const _rChev=(shut,col)=><svg width="11" height="11" viewBox="0 0 10 10" style={{flexShrink:0,transform:shut?'rotate(-90deg)':'none',transition:'transform .15s'}}><path d="M1.5 3.2 5 6.8l3.5-3.6" fill="none" stroke={col} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>;
const _rPlural=(n,one,many)=>`${n.toLocaleString('en')} ${n===1?one:(many||one+'s')}`;

/* The button, as the Teams console and Agency draw theirs: square and hollow with small spaced capitals, filling
   solid under the pointer or a press with text that reads on the fill; `primary` is in the accent. */
function _RBtn({children,primary,small,onClick,testid,disabled}){ const T=useTheme(), acc=_rAcc(), [hot,setHot]=React.useState(false);
  const line=primary?acc:'rgba(255,255,255,0.22)', fill=primary?acc:'#ffffff', on=hot&&!disabled;
  return <div role="button" tabIndex={0} data-testid={testid} data-retail-btn aria-disabled={disabled||undefined} onClick={disabled?undefined:onClick} onKeyDown={e=>{ if(!disabled&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); onClick&&onClick(e); } }}
    onPointerEnter={e=>{ if(e.pointerType==='mouse') setHot(true); }} onPointerLeave={()=>setHot(false)} onPointerDown={()=>setHot(true)} onPointerUp={e=>{ if(e.pointerType!=='mouse') setHot(false); }} onPointerCancel={()=>setHot(false)}
    style={{display:'inline-flex',alignItems:'center',justifyContent:'center',gap:8,boxSizing:'border-box',padding:small?'9px 13px':'12px 18px',borderRadius:0,border:`1px solid ${on?fill:line}`,background:on?fill:'transparent',color:on?inkOn(fill):primary?acc:T.ink,
      fontFamily:C.P,fontSize:'12px',fontWeight:500,letterSpacing:'0.14em',textTransform:'uppercase',whiteSpace:'nowrap',lineHeight:1.2,cursor:disabled?'default':'pointer',opacity:disabled?0.35:1,transition:'background .12s, color .12s',userSelect:'none'}}>{children}</div>; }
// Where the word sits in /logo.png, as the other apps' logos measure it.
const _R_LOGO={l:41/1086,r:1039/1086,t:41/224,b:183/224,ar:1086/224,wordL:(99-41)/998,wordR:(1003-41)/998};
/* Vinterest Store's logo, made as Agency's is: the Vinterest mark with STORE spread under it, in blue. */
function RetailLogo({size=16}){ const T=useTheme(), imgH=size/(_R_LOGO.b-_R_LOGO.t), imgW=imgH*_R_LOGO.ar, w=imgW*(_R_LOGO.r-_R_LOGO.l);
  return <div data-testid="retail-logo" role="img" aria-label="Vinterest Store" style={{display:'inline-block',width:w,flexShrink:0}}>
    <div style={{width:w,height:size,overflow:'hidden',position:'relative'}}><img src="/logo.png" alt="" style={{position:'absolute',left:-imgW*_R_LOGO.l,top:-imgH*_R_LOGO.t,width:imgW,height:imgH,maxWidth:'none',display:'block',filter:T.dark?'invert(1) hue-rotate(180deg)':'none'}} onError={e=>{ e.target.style.display='none'; }}/></div>
    <div aria-hidden="true" style={{marginLeft:w*_R_LOGO.wordL,width:w*(_R_LOGO.wordR-_R_LOGO.wordL),display:'flex',justifyContent:'space-between',fontSize:Math.round(size*0.55)+'px',fontWeight:700,color:_rAcc(),fontFamily:C.P,lineHeight:1,marginTop:4}}>{'STORE'.split('').map((ch,i)=><span key={i}>{ch}</span>)}</div>
  </div>; }

/* A titled card. With `fold` it folds to its title and one line of what's in it (`summary`), remembered on the device. */
function _RCard({title,right,children,testid,style,fold,summary,startShut}){ const T=useTheme(), [shut,setShutRaw]=React.useState(()=>fold?RetailFold.shut('card-'+(testid||title||''),!!startShut):false);
  const setShut=v=>{ RetailFold.set('card-'+(testid||title||''),v); setShutRaw(v); };
  return <div data-testid={testid} style={{border:`1px solid ${_rLine}`,background:'rgba(255,255,255,0.025)',padding:'18px 20px',minWidth:0,...style}}>
    {(title||right)&&<div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:12,flexWrap:'wrap',marginBottom:shut?0:12}}>
      {fold?<div role="button" tabIndex={0} data-testid="retail-fold" aria-expanded={!shut} onClick={()=>setShut(!shut)} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); setShut(!shut); } }} style={{display:'flex',alignItems:'center',gap:8,cursor:'pointer',..._rCaps,color:T.mid}}>{_rChev(shut,T.mid)}{title}</div>:<div style={{..._rCaps,color:T.mid}}>{title}</div>}
      {right&&!shut&&<div style={{fontSize:13,fontFamily:C.P,color:T.mid}}>{right}</div>}</div>}
    {shut?summary&&<div role="button" data-testid="retail-fold-summary" onClick={()=>setShut(false)} style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.45,marginTop:6,marginLeft:19,cursor:'pointer'}}>{summary}</div>:children}</div>; }

/* A pill that filters: squared capitals, hollow until picked, then filled with its colour and text that reads on it. */
function _RPill({on,col,onClick,children,testid,count}){ const T=useTheme(), c=col||_rAcc();
  return <div role="button" data-pill data-testid={testid} aria-pressed={!!on} onClick={onClick} style={{display:'inline-flex',alignItems:'center',gap:7,padding:'7px 11px',border:`1px solid ${on?c:'rgba(255,255,255,0.2)'}`,background:on?c:'transparent',color:on?inkOn(c):T.ink,..._rCaps,cursor:'pointer',whiteSpace:'nowrap',userSelect:'none'}}>
    {!on&&col&&<span style={{width:7,height:7,background:c,flexShrink:0}}/>}{children}{count!=null&&<span style={{opacity:0.7,fontWeight:400}}>{count.toLocaleString('en')}</span>}</div>; }
/* A small tag beside a name: outlined, the page's own text colour. */
function _RTag({col,children,title}){ const T=useTheme(); return <span data-pill title={title} style={{display:'inline-block',padding:'2px 6px',border:`1px solid ${col||'rgba(255,255,255,0.3)'}`,color:T.ink,..._rCaps,fontSize:'10px',whiteSpace:'nowrap',verticalAlign:'middle'}}>{children}</span>; }
const _rInput=(T)=>({background:'rgba(255,255,255,0.05)',border:'1px solid rgba(255,255,255,0.2)',color:T.ink,fontFamily:C.P,fontSize:'15px',padding:'9px 11px',borderRadius:0,outline:'none',minWidth:0,colorScheme:'dark'});

/* Redraws whenever the range changes (a tick, a typed price, the range arriving from the server). */
function useRetailRange(){ const [,set]=React.useState(0); React.useEffect(()=>{ const h=()=>set(n=>n+1); window.addEventListener('vinterest:retail-range',h); return ()=>window.removeEventListener('vinterest:retail-range',h); },[]); return RetailRange; }

/* The tick that says the store carries a wine. */
function _RTick({sku,name,big}){ const R=useRetailRange(), on=R.has(sku), acc=_rAcc(), s=big?26:22;
  return <div role="checkbox" aria-checked={on} tabIndex={0} data-testid="retail-tick" aria-label={on?`${name}: in your range. Take it off`:`${name}: add to your range`} title={on?'In your range':'Add to your range'}
    onClick={e=>{ e.stopPropagation(); R.toggle(sku); }} onKeyDown={e=>{ if(e.key===' '||e.key==='Enter'){ e.preventDefault(); e.stopPropagation(); R.toggle(sku); } }}
    style={{width:s,height:s,flexShrink:0,border:`1px solid ${on?acc:'rgba(255,255,255,0.35)'}`,background:on?acc:'transparent',color:on?inkOn(acc):'inherit',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}>
    {on&&<svg width={s-8} height={s-8} viewBox="0 0 14 14"><path d="M2.5 7.4 5.6 10.5 11.5 3.8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>}</div>; }

/* One wine as a row: its colour down the left edge, the tick, its name, then what it is in a line. */
function _RWineRow({w,open,right}){ const T=useTheme(), M=RetailMarket.get(), k=RetailCatalogue.kind(w), R=useRetailRange(), sp=R.shopPrice(w.sku);
  const sub=[w.producer,[w.region,w.country].filter(Boolean).join(', '),(w.grapes||[]).slice(0,2).join(', ')].filter(Boolean).join(' · ');
  return <div data-testid="retail-wine" data-sku={w.sku} role="button" tabIndex={0} onClick={()=>open(w.sku)} onKeyDown={e=>{ if(e.key==='Enter') open(w.sku); }}
    style={{display:'flex',alignItems:'center',gap:14,padding:'12px 14px 12px 16px',borderBottom:`1px solid ${_rLine}`,cursor:'pointer',minWidth:0,..._rRule(T,k)}}>
    <_RTick sku={w.sku} name={w.name}/>
    <div style={{flex:1,minWidth:0}}>
      <div style={{fontSize:15,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.3}}>{w.name} {RetailCatalogue.isNew(w)&&<_RTag col={_rAcc()}>New</_RTag>} {w.vqa&&<_RTag title={M.local.means}>{M.local.short}</_RTag>}</div>
      <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.4,marginTop:2,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{sub}</div>
    </div>
    {right||<div style={{textAlign:'right',flexShrink:0,fontFamily:C.P}}>
      <div style={{fontSize:14,color:T.ink2}}>{RetailCatalogue.size(w)}</div>
      <div style={{..._rCaps,fontSize:'10px',color:k?_rKindCol(T,k):T.mid,marginTop:3}}>{RetailCatalogue.kindLabel(k)}</div>
      {sp&&<div data-testid="retail-row-shop" title={`${M.shop.price}, read ${RetailMarket.date(sp.at)}`} style={{fontSize:13,color:T.ink,marginTop:4,whiteSpace:'nowrap'}}><span style={{color:T.mid}}>{M.shop.price}</span> {RetailMarket.money(sp.price)}</div>}</div>}
  </div>; }

/* Sign in: the app's first screen, since a store's range is on the server. */
function RetailSignIn({done}){ const T=useTheme(), acc=_rAcc(), [user,setUser]=React.useState(''), [pass,setPass]=React.useState(''), [busy,setBusy]=React.useState(false), [err,setErr]=React.useState(null);
  const go=async()=>{ if(busy) return; setBusy(true); setErr(null); try{ await RetailCloud.signIn(user,pass); done(); }catch(e){ setErr(e.message||String(e)); } setBusy(false); };
  const C0=RetailCatalogue.data(), M=RetailMarket.get();
  return <div data-testid="retail-signin" style={{position:'absolute',inset:0,overflowY:'auto',display:'flex',alignItems:'center',justifyContent:'center',padding:'calc(env(safe-area-inset-top) + 24px) 20px calc(env(safe-area-inset-bottom) + 24px)'}}>
    <div style={{width:'100%',maxWidth:400,fontFamily:C.P}}>
      <RetailLogo size={22}/>
      <div style={{fontSize:28,fontWeight:300,color:T.ink,lineHeight:1.2,marginTop:28}}>Know your range. <span style={{fontWeight:500,color:acc}}>Buy the next wine well.</span></div>
      <div style={{fontSize:14,color:T.mid,lineHeight:1.5,marginTop:12}}>{C0.wines.length.toLocaleString('en')} wines from the {M.wholesaler}'s {M.catalogue}, read by Vinny, beside what your store carries.</div>
      <form onSubmit={e=>{ e.preventDefault(); go(); }} style={{display:'flex',flexDirection:'column',gap:10,marginTop:26}}>
        <input data-testid="retail-signin-user" aria-label="Username" placeholder="Username" autoCapitalize="none" autoCorrect="off" autoComplete="username" value={user} onChange={e=>setUser(e.target.value)} style={_rInput(T)}/>
        <input data-testid="retail-signin-pass" aria-label="Password" placeholder="Password" type="password" autoComplete="current-password" value={pass} onChange={e=>setPass(e.target.value)} style={_rInput(T)}/>
        {err&&<div data-testid="retail-signin-error" role="alert" style={{fontSize:14,color:'#F2B84B',lineHeight:1.45}}>{err}</div>}
        <div><_RBtn primary onClick={go} disabled={busy} testid="retail-signin-go">{busy?'Signing in…':'Sign in'}</_RBtn></div>
        <button type="submit" style={{display:'none'}}/>
      </form>
    </div></div>; }

/* The catalogue: search, the kinds as pills, a few filters, then the wines. */
const RETAIL_PAGE=60;
function RetailCatalogueTab({open,filter,setFilter}){ const T=useTheme(), R=useRetailRange(), M=RetailMarket.get(), [q,setQ]=React.useState(''), [shown,setShown]=React.useState(RETAIL_PAGE);
  const f={...filter,has:sku=>R.has(sku)}, set=patch=>{ setShown(RETAIL_PAGE); setFilter({...filter,...patch}); };
  const list=React.useMemo(()=>RetailCatalogue.search(q,f),[q,JSON.stringify(filter),f.carried!=null?R.rows.size:0]);
  // Counts beside the kind pills follow everything picked except the kind itself.
  const base=React.useMemo(()=>RetailCatalogue.search(q,{...f,kind:null}),[q,JSON.stringify({...filter,kind:null}),f.carried!=null?R.rows.size:0]);
  const kinds=RetailCatalogue.counts('kind',base), unread=base.filter(w=>!w.read).length, countries=RetailCatalogue.counts('country'), grapes=RetailCatalogue.counts('grape').slice(0,40);
  const any=q||Object.keys(filter).some(k=>filter[k]!=null&&filter[k]!==false&&filter[k]!=='');
  const sel={..._rInput(T),fontSize:'14px',padding:'8px 10px'};
  return <div data-testid="retail-catalogue">
    <div style={{fontSize:26,fontWeight:300,color:T.ink,fontFamily:C.P,lineHeight:1.25}}>Catalogue. <span style={{fontWeight:500}}>{RetailCatalogue.wines().length.toLocaleString('en')} wines</span> <span style={{color:T.ink2}}>you can order.</span></div>
    <div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:6,lineHeight:1.45}}>The {M.wholesaler}'s {M.catalogue}, effective {RetailMarket.date(RetailCatalogue.data().effective)}. Tick a wine to put it in your range.</div>
    <div style={{display:'flex',gap:10,flexWrap:'wrap',alignItems:'center',marginTop:18}}>
      <input data-testid="retail-search" aria-label="Search the catalogue" type="search" placeholder="Search a wine, producer, grape or place" value={q} onChange={e=>{ setShown(RETAIL_PAGE); setQ(e.target.value); }} style={{..._rInput(T),flex:'1 1 280px'}}/>
      <select data-testid="retail-country" aria-label="Country" value={filter.country||''} onChange={e=>set({country:e.target.value||null})} style={sel}><option value="">Every country</option>{countries.map(c=><option key={c.k} value={c.k}>{c.k} ({c.n})</option>)}</select>
      <select data-testid="retail-grape" aria-label="Grape" value={filter.grape||''} onChange={e=>set({grape:e.target.value||null})} style={sel}><option value="">Every grape</option>{grapes.map(c=><option key={c.k} value={c.k}>{c.k} ({c.n})</option>)}</select>
    </div>
    <div data-testid="retail-kinds" style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:12}}>
      <_RPill on={!filter.kind} onClick={()=>set({kind:null})} count={base.length}>All</_RPill>
      {RetailCatalogue.KINDS.map(k=>{ const n=(kinds.find(x=>x.k===k.k)||{}).n||0; return n||filter.kind===k.k?<_RPill key={k.k} testid={'retail-kind-'+k.k} on={filter.kind===k.k} col={_rKindCol(T,k.k)} onClick={()=>set({kind:filter.kind===k.k?null:k.k})} count={n}>{k.label}</_RPill>:null; })}
      {(unread>0||filter.kind==='unread')&&<_RPill on={filter.kind==='unread'} col="#8C8C92" onClick={()=>set({kind:filter.kind==='unread'?null:'unread'})} count={unread}>Not read yet</_RPill>}
    </div>
    <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:8}}>
      <_RPill testid="retail-f-local" on={!!filter.local} onClick={()=>set({local:!filter.local})}>{M.local.word}</_RPill>
      <_RPill testid="retail-f-new" on={!!filter.fresh} onClick={()=>set({fresh:!filter.fresh})}>New listings</_RPill>
      <_RPill testid="retail-f-mine" on={filter.carried===true} onClick={()=>set({carried:filter.carried===true?null:true})}>In my range</_RPill>
      <_RPill testid="retail-f-notmine" on={filter.carried===false} onClick={()=>set({carried:filter.carried===false?null:false})}>Not in my range</_RPill>
      {any&&<div role="button" data-testid="retail-clear" onClick={()=>{ setQ(''); setShown(RETAIL_PAGE); setFilter({}); }} style={{..._rCaps,color:_rAcc(),padding:'8px 6px',cursor:'pointer'}}>Clear</div>}
    </div>
    <div data-testid="retail-count" style={{..._rCaps,color:T.mid,marginTop:18,marginBottom:8}}>{_rPlural(list.length,'wine')}</div>
    <div style={{border:`1px solid ${_rLine}`,borderBottom:'none'}}>
      {list.slice(0,shown).map(w=><_RWineRow key={w.sku} w={w} open={open}/>)}
      {!list.length&&<div data-testid="retail-none" style={{padding:'28px 18px',borderBottom:`1px solid ${_rLine}`,fontSize:15,color:T.ink2,fontFamily:C.P}}>No wine in the catalogue matches that.</div>}
    </div>
    {list.length>shown&&<div style={{marginTop:14}}><_RBtn onClick={()=>setShown(shown+RETAIL_PAGE*2)} testid="retail-more">Show more · {(list.length-shown).toLocaleString('en')} left</_RBtn></div>}
  </div>; }

/* A typed figure that saves when the buyer leaves the box or presses Enter. */
function _RField({label,value,onSave,money,testid,width}){ const T=useTheme(), [v,setV]=React.useState(value==null?'':String(value)), M=RetailMarket.get();
  React.useEffect(()=>{ setV(value==null?'':money?Number(value).toFixed(2):String(value)); },[value]);
  const commit=()=>{ const was=value==null?'':money?Number(value).toFixed(2):String(value); if(v.trim()!==was) onSave(v.trim()); };
  return <label style={{display:'flex',flexDirection:'column',gap:5,fontFamily:C.P,minWidth:0}} onClick={e=>e.stopPropagation()}>
    {label&&<span data-cap style={{..._rCaps,fontSize:'10px',color:T.mid}}>{label}</span>}
    <span style={{position:'relative',display:'block'}}>{money&&<span style={{position:'absolute',left:9,top:'50%',transform:'translateY(-50%)',fontSize:'14px',color:T.mid,pointerEvents:'none'}}>{M.currency.sym}</span>}
      <input data-testid={testid} aria-label={label} inputMode={money?'decimal':'numeric'} value={v} onChange={e=>setV(e.target.value)} onBlur={commit} onKeyDown={e=>{ if(e.key==='Enter') e.target.blur(); }} placeholder="–" style={{..._rInput(T),fontSize:'14px',padding:money?'8px 8px 8px 21px':'8px 9px',width:width||92}}/></span></label>; }
/* The wholesaler's own shop price for one wine (docs/store.md "The LCBO's shelf price"): looked up one wine at a time
   when the buyer asks, kept a week, a set number a day. Beside it, where the store's own shelf price sits. */
function _RShopPrice({wine,label,tile}){ const T=useTheme(), R=useRetailRange(), M=RetailMarket.get(), S=M.shop, sp=R.shopPrice(wine.sku), left=R.lookupsLeft(), busy=R.looking===String(wine.sku), [err,setErr]=React.useState(null);
  const row=R.get(wine.sku), gap=R.vsShop(wine.sku);
  const go=async()=>{ setErr(null); const r=await R.lookup(wine); if(!r.ok&&r.error) setErr(r.error); };
  return <div data-testid="retail-shop">
    <div>{label(S.price)}</div>
    {sp?<div style={{display:'flex',gap:8}}>
        {tile(RetailMarket.money(sp.price),`${S.price} · ${RetailMarket.date(sp.at)}`,'retail-shop-price')}
        {gap!=null&&tile(gap===0?'The same':RetailMarket.money(Math.abs(gap)),gap===0?`Your shelf price ${S.at}`:gap>0?`You charge more than ${S.at.replace(/^at /,'')}`:`You charge less than ${S.at.replace(/^at /,'')}`,'retail-shop-gap')}</div>
      :wine.page?<div style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}>
        <_RBtn primary small onClick={go} disabled={busy||left===0} testid="retail-shop-look">{busy?'Looking it up…':`Look up the ${S.price}`}</_RBtn>
        {left!=null&&<span data-testid="retail-shop-left" style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{left===0?'No lookups left today':`${left} of ${R.lookups.cap} lookups left today`}</span>}</div>
      :<div data-testid="retail-shop-none" style={{fontSize:14,color:T.mid,lineHeight:1.5}}>This wine has no page on {S.site}, so there is no price to look up.</div>}
    {err&&<div data-testid="retail-shop-error" role="alert" style={{fontSize:13,color:'#F2B84B',marginTop:8,lineHeight:1.45}}>{err}</div>}
    <div style={{fontSize:12,color:T.mid,lineHeight:1.45,marginTop:8}}>{S.note}{row&&row.shelf==null&&sp?' Type your shelf price above to see it beside this.':''} <a data-testid="retail-shop-link" href={RetailMarket.shopUrl(wine)} target="_blank" rel="noopener noreferrer" style={{color:_rAcc()}}>See it on {S.site}</a></div>
  </div>; }
/* What a carried wine makes, or that its shelf price is under the legal minimum. */
/* The same price in a list's row: shown once it has been looked up, with where the store's own price sits; a wine
   not yet looked up offers the lookup there. */
function _RShopCell({wine}){ const T=useTheme(), R=useRetailRange(), M=RetailMarket.get(), S=M.shop, sp=R.shopPrice(wine.sku), gap=R.vsShop(wine.sku), left=R.lookupsLeft(), busy=R.looking===String(wine.sku), [err,setErr]=React.useState(null);
  const go=async e=>{ e.stopPropagation(); setErr(null); const r=await R.lookup(wine); if(!r.ok&&r.error) setErr(r.error); };
  return <div data-testid="retail-range-shop" onClick={e=>e.stopPropagation()} style={{width:112,flexShrink:0,fontFamily:C.P,display:'flex',flexDirection:'column',gap:5}}>
    <span data-cap style={{..._rCaps,fontSize:'10px',color:T.mid}}>{S.price}</span>
    <div style={{minHeight:35,display:'flex',flexDirection:'column',justifyContent:'center'}}>
      {sp?<><div data-testid="retail-range-shop-price" title={`Read ${RetailMarket.date(sp.at)}`} style={{fontSize:14,color:T.ink,whiteSpace:'nowrap'}}>{RetailMarket.money(sp.price)}</div>
          {gap!=null&&<div data-testid="retail-range-shop-gap" style={{fontSize:'12px',color:T.mid,whiteSpace:'nowrap'}}>{gap===0?'Same as yours':`You: ${gap>0?'+':'−'}${RetailMarket.money(Math.abs(gap))}`}</div>}</>
        :wine.page?<_RBtn small onClick={go} disabled={busy||left===0} testid="retail-range-shop-look">{busy?'…':'Look up'}</_RBtn>
        :<span title={`No page on ${S.site}`} style={{fontSize:13,color:T.mid}}>–</span>}
      {err&&<div role="alert" title={err} style={{fontSize:'12px',color:'#F2B84B',marginTop:3}}>Not read</div>}</div></div>; }
function _RMargin({wine,row}){ const T=useTheme(), m=RetailRange.margin(row), under=RetailRange.under(wine,row);
  if(under!=null) return <span data-testid="retail-under" style={{fontSize:13,fontFamily:C.P,color:'#F28B7D',lineHeight:1.4}}>Under the minimum of {RetailMarket.money(under)}</span>;
  if(!m) return <span style={{fontSize:13,fontFamily:C.P,color:T.mid}}>–</span>;
  return <span data-testid="retail-margin" style={{fontSize:14,fontFamily:C.P,color:m.each<0?'#F28B7D':T.green,whiteSpace:'nowrap'}}>{RetailMarket.money(m.each)} · {m.share}%</span>; }

/* My range: what the store carries, in figures, then each wine with its count and prices, then the range beside the catalogue. */
const RETAIL_DIMS=[{k:'kind',label:'Kind'},{k:'country',label:'Country'},{k:'grape',label:'Grape'}];
function RetailRangeTab({open,go}){ const T=useTheme(), R=useRetailRange(), acc=_rAcc(), [dim,setDim]=React.useState('kind'), [allRows,setAllRows]=React.useState(false);
  const S=R.summary(), list=R.list().sort((a,b)=>(a.wine?a.wine.name:a.sku).localeCompare(b.wine?b.wine.name:b.sku));
  const tile=(n,cap,tone,testid)=><div data-testid={testid} style={{flex:'1 1 130px',border:`1px solid ${_rLine}`,padding:'12px 14px',marginLeft:-1,marginTop:-1,minWidth:0}}><div data-card-big style={{fontSize:26,fontWeight:300,color:tone||T.ink,fontFamily:C.P,lineHeight:1.1}}>{n}</div><div data-cap style={{..._rCaps,fontSize:'10px',color:T.mid,marginTop:6}}>{cap}</div></div>;
  const rows=R.against(dim), vis=allRows?rows:rows.slice(0,8), max=Math.max(1,...vis.map(r=>r.offered));
  const lead=S.kinds[0], label=k=>dim==='kind'?RetailCatalogue.kindLabel(k):k;
  if(!R.loaded) return <div data-testid="retail-range" style={{padding:'60px 0',textAlign:'center',fontFamily:C.P,fontSize:18,fontWeight:300,color:T.ink2}}>{R.error||'Opening your range…'}{R.error&&<div style={{marginTop:14}}><_RBtn onClick={()=>R.load()}>Try again</_RBtn></div>}</div>;
  return <div data-testid="retail-range">
    <div style={{fontSize:26,fontWeight:300,color:T.ink,fontFamily:C.P,lineHeight:1.25}}>{S.wines?<>My range. <span style={{fontWeight:500}}>{_rPlural(S.wines,'wine')}</span>{lead&&<span style={{color:T.ink2}}>, {lead.n===S.wines?'all':'most of them'} {RetailCatalogue.kindLabel(lead.k).toLowerCase()}.</span>}</>:<>My range. <span style={{color:T.ink2}}>Nothing in it yet.</span></>}</div>
    {!S.wines&&<div data-testid="retail-range-empty" style={{marginTop:16}}>
      <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.5,maxWidth:560}}>Tick the wines you carry in the catalogue. Each one then shows here with its count and prices, beside what else you could order.</div>
      <div style={{marginTop:16}}><_RBtn primary onClick={()=>go('catalogue',{})} testid="retail-range-start">Open the catalogue</_RBtn></div></div>}
    {S.wines>0&&<div style={{display:'flex',flexWrap:'wrap',marginTop:18,paddingLeft:1,paddingTop:1}}>
      {tile(S.wines.toLocaleString('en'),'Wines carried',null,'retail-tile-wines')}
      {tile(S.counted?S.units.toLocaleString('en'):'–',S.counted?`Units, over ${_rPlural(S.counted,'wine')}`:'Units counted')}
      {tile(S.margin==null?'–':S.margin+'%',S.margins?`Average margin, ${_rPlural(S.margins,'wine')}`:'Average margin',null,'retail-tile-margin')}
      {tile(S.out.toLocaleString('en'),'Out of stock',S.out?T.amber:null)}
      {tile(S.under.toLocaleString('en'),'Priced under the minimum',S.under?'#F28B7D':null,'retail-tile-under')}
    </div>}
    {S.wines>0&&<_RCard title="What you carry" testid="retail-carried" fold summary={`${_rPlural(S.wines,'wine')} · ${S.priced} with a shelf price · ${S.counted} counted`} right="Type a count and your prices; each saves as you leave the box" style={{marginTop:18}}>
      <div style={{overflowX:'auto',border:`1px solid ${_rLine}`,borderBottom:'none'}}><div style={{minWidth:860}}>
      {list.map(x=>x.wine?<_RWineRow key={x.sku} w={x.wine} open={open} right={<div style={{display:'flex',alignItems:'flex-end',gap:10,flexShrink:0}}>
          <_RField label="In stock" value={x.row.count} onSave={v=>R.set(x.sku,{count:v})} testid="retail-count-in" width={74}/>
          <_RField label="You pay" money value={x.row.cost} onSave={v=>R.set(x.sku,{cost:v})} testid="retail-cost-in"/>
          <_RField label="Shelf price" money value={x.row.shelf} onSave={v=>R.set(x.sku,{shelf:v})} testid="retail-shelf-in"/>
          <_RShopCell wine={x.wine}/>
          <div style={{width:150,paddingBottom:8,textAlign:'right'}}><_RMargin wine={x.wine} row={x.row}/></div></div>}/>
        :<div key={x.sku} data-testid="retail-gone" style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:14,padding:'12px 16px',borderBottom:`1px solid ${_rLine}`,fontFamily:C.P}}>
          <div style={{fontSize:14,color:T.ink2}}>{RetailMarket.get().sku} {x.sku} <span style={{color:T.amber}}>· no longer in the catalogue</span></div><_RBtn small onClick={()=>R.drop(x.sku)}>Take off</_RBtn></div>)}
      </div></div>
    </_RCard>}
    {S.wines>0&&<_RCard title="Your range beside the catalogue" testid="retail-against" fold summary={rows.filter(r=>r.carried).slice(0,3).map(r=>`${label(r.k)} ${r.carried} of ${r.offered}`).join(' · ')} style={{marginTop:14}}
      right={<span style={{display:'inline-flex',gap:6}}>{RETAIL_DIMS.map(d=><_RPill key={d.k} testid={'retail-dim-'+d.k} on={dim===d.k} onClick={()=>{ setDim(d.k); setAllRows(false); }}>{d.label}</_RPill>)}</span>}>
      <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginBottom:10}}>How many you carry of how many you could order. Tap a row for the ones you don't carry.</div>
      {vis.map(r=>{ const col=dim==='kind'?_rKindCol(T,r.k):acc; return <div key={r.k} role="button" data-testid="retail-against-row" onClick={()=>go('catalogue',{[dim]:r.k,carried:false})} style={{display:'flex',alignItems:'center',gap:14,padding:'9px 0',borderTop:`1px solid ${_rLine}`,cursor:'pointer',fontFamily:C.P}}>
        <div style={{width:150,flexShrink:0,fontSize:14,color:T.ink,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{label(r.k)}</div>
        <div style={{flex:1,height:8,background:'rgba(255,255,255,0.06)',position:'relative',minWidth:40}}><div style={{position:'absolute',left:0,top:0,bottom:0,width:`${r.offered/max*100}%`,background:_alpha(col,0.28)}}/><div style={{position:'absolute',left:0,top:0,bottom:0,width:`${r.carried/max*100}%`,background:col}}/></div>
        <div style={{width:120,flexShrink:0,textAlign:'right',fontSize:14,color:r.carried?T.ink:T.mid,whiteSpace:'nowrap'}}>{r.carried?<><span style={{fontWeight:500}}>{r.carried}</span> of {r.offered.toLocaleString('en')}</>:<>None of {r.offered.toLocaleString('en')}</>}</div></div>; })}
      {rows.length>8&&<div style={{marginTop:12}}><_RBtn small onClick={()=>setAllRows(!allRows)} testid="retail-against-all">{allRows?'Show fewer':`Show all ${rows.length}`}</_RBtn></div>}
    </_RCard>}
  </div>; }

/* A wine's card, over the page: what it is in Vinny's reading, what the catalogue says, its two price floors, and the
   store's own count and prices once it is carried. */
const _R_DEEP='#1262B3'; // the accent, deep enough to read on white
const _R_STYLE=[['body','Body','How heavy it feels in the mouth: light like skim milk, full like cream.'],['acidity','Acidity','How mouth-watering it is: the freshness that makes you want another sip.'],['tannin','Tannin','The drying grip on the gums, from grape skins. Whites and rosés have almost none.'],['sweetness','Sweetness','1 is dry, with no sugar you can taste; 5 is sweet.']];
function RetailWineCard({sku,close,open,learn}){ const T=useTheme(), R=useRetailRange(), M=RetailMarket.get(), acc=_rAcc(), w=RetailCatalogue.get(sku), phone=useLayoutSize()==='phone', [why,setWhy]=React.useState(null);
  React.useEffect(()=>{ const h=e=>{ if(e.key==='Escape') close(); }; window.addEventListener('keydown',h); return ()=>window.removeEventListener('keydown',h); },[]);
  if(!w) return null;
  const k=RetailCatalogue.kind(w), col=_rKindCol(T,k), row=R.get(sku), buy=RetailMarket.floorBuy(w), sell=RetailMarket.floorSell(w), own=w.abv<=M.floors.ownPriceMaxAbv;
  const label=t=><div data-cap style={{..._rCaps,color:T.mid,margin:'22px 0 8px'}}>{t}</div>;
  const fact=(a,b)=>b?<div style={{display:'flex',justifyContent:'space-between',gap:16,padding:'7px 0',borderTop:`1px solid ${_rLine}`,fontSize:14,fontFamily:C.P}}><span style={{color:T.mid,flexShrink:0}}>{a}</span><span style={{color:T.ink,textAlign:'right',minWidth:0}}>{b}</span></div>:null;
  const tile=(n,cap,testid)=><div data-testid={testid} style={{flex:'1 1 0',border:`1px solid ${_rLine}`,background:'rgba(255,255,255,0.035)',padding:'10px 12px',minWidth:0}}><div data-card-big style={{fontSize:20,fontWeight:400,color:T.ink,fontFamily:C.P}}>{n}</div><div data-cap style={{..._rCaps,fontSize:'10px',color:T.mid,marginTop:4,lineHeight:1.4}}>{cap}</div></div>;
  return <div data-testid="retail-card-layer" style={{position:'absolute',inset:0,zIndex:40,display:'flex',justifyContent:'flex-end',background:'rgba(0,0,0,0.6)'}} onClick={close}>
    <div data-testid="retail-card" role="dialog" aria-label={w.name} onClick={e=>e.stopPropagation()} style={{width:phone?'100%':520,maxWidth:'100%',height:'100%',overflowY:'auto',background:'#000',borderLeft:`1px solid ${_rLine}`,padding:phone?'calc(env(safe-area-inset-top) + 16px) 16px calc(env(safe-area-inset-bottom) + 30px)':'24px 26px 40px',fontFamily:C.P,..._rRule(T,k)}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:14}}>
        <div style={{..._rCaps,color:col}}>{RetailCatalogue.kindLabel(k)}{w.region?` · ${w.region}`:''}</div>
        <div role="button" tabIndex={0} aria-label="Close" data-testid="retail-card-close" onClick={close} onKeyDown={e=>{ if(e.key==='Enter') close(); }} style={{..._rCaps,color:T.mid,cursor:'pointer',padding:'2px 0 8px 12px'}}>Close</div></div>
      <div data-card-big style={{fontSize:24,fontWeight:300,color:T.ink,lineHeight:1.25,marginTop:6}}>{w.name}</div>
      <div style={{fontSize:14,color:T.mid,marginTop:6,lineHeight:1.45}}>{[w.producer,w.country].filter(Boolean).join(' · ')}</div>
      <div style={{display:'flex',gap:6,flexWrap:'wrap',marginTop:10}}>{RetailCatalogue.isNew(w)&&<_RTag col={acc}>New listing</_RTag>}{w.vqa&&<_RTag title={M.local.means}>{M.local.word}</_RTag>}{w.kosher&&<_RTag>Kosher</_RTag>}{(w.grapes||[]).map(g=><_RTag key={g} col={_alpha(col,0.7)}>{g}</_RTag>)}</div>
      <div style={{display:'flex',gap:8,marginTop:16}}>{tile(RetailCatalogue.size(w),w.container||'Size')}{tile(w.abv?w.abv+'%':'–','Alcohol')}{tile(w.perCase||'–','To a case')}</div>

      <div data-testid="retail-card-range" style={{marginTop:18,border:`1px solid ${row?_alpha(acc,0.5):_rLine}`,background:row?_alpha(acc,0.07):'transparent',padding:'14px 16px'}}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12}}>
          <div style={{display:'flex',alignItems:'center',gap:12}}><_RTick sku={sku} name={w.name} big/><div style={{fontSize:15,color:T.ink,fontWeight:500}}>{row?'In your range':'Not in your range'}</div></div>
          {!row&&<_RBtn small primary onClick={()=>R.set(sku,{})} testid="retail-card-add">Add to my range</_RBtn>}</div>
        {row&&<div style={{display:'flex',alignItems:'flex-end',gap:10,flexWrap:'wrap',marginTop:14}}>
          <_RField label="In stock" value={row.count} onSave={v=>R.set(sku,{count:v})} testid="retail-card-count" width={80}/>
          <_RField label="You pay" money value={row.cost} onSave={v=>R.set(sku,{cost:v})} testid="retail-card-cost"/>
          <_RField label="Shelf price" money value={row.shelf} onSave={v=>R.set(sku,{shelf:v})} testid="retail-card-shelf"/>
          <div style={{paddingBottom:8}}><_RMargin wine={w} row={row}/></div></div>}
        {row&&row.cost!=null&&row.shelf!=null&&<div style={{fontSize:12,color:T.mid,marginTop:8,lineHeight:1.4}}>The margin is your shelf price less what you pay, as you typed them: keep both with tax or both without.</div>}
      </div>

      {w.read?<>
        {w.best&&<div data-testid="retail-card-best" style={{marginTop:20,padding:'14px 16px',background:_alpha(col,0.12),borderLeft:`3px solid ${col}`,fontSize:16,color:T.ink,lineHeight:1.5}}>{w.best}</div>}
        {(w.flavours||[]).length>0&&<><div>{label('Tastes of')}</div><div style={{fontSize:15,color:T.ink,lineHeight:1.5}}>{w.flavours.map(f=>f[0].toUpperCase()+f.slice(1)).join(' · ')}</div></>}
        <div>{label('Style')}</div>
        {_R_STYLE.filter(([key])=>w.style&&w.style[key]!=null&&!(key==='tannin'&&w.style[key]===0)).map(([key,name,means])=><div key={key} style={{padding:'6px 0'}}>
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12}}>
            <div role="button" tabIndex={0} aria-expanded={why===key} onClick={()=>setWhy(why===key?null:key)} onKeyDown={e=>{ if(e.key==='Enter') setWhy(why===key?null:key); }} aria-label={`${name}: what it means`} data-testid="retail-style-why" style={{display:'inline-flex',alignItems:'center',gap:9,fontSize:14,color:T.ink,cursor:'pointer'}}>{name}<span aria-hidden="true" data-pill style={{display:'inline-flex',alignItems:'center',justifyContent:'center',width:18,height:18,borderRadius:9,background:'#fff',color:_R_DEEP,fontSize:'12px',fontWeight:700,lineHeight:1,flexShrink:0}}>?</span></div>
            <span aria-label={`${w.style[key]} out of 5`} style={{display:'inline-flex',gap:4}}>{[1,2,3,4,5].map(i=><span key={i} style={{width:9,height:9,borderRadius:5,background:i<=w.style[key]?col:'rgba(255,255,255,0.14)'}}/>)}</span></div>
          {why===key&&<div style={{fontSize:13,color:T.mid,lineHeight:1.45,marginTop:4}}>{means}</div>}</div>)}
        {RetailLearn.card(w)&&<div data-testid="retail-card-sell"><div>{label('How to sell it')}</div><RetailSellCard w={w} open={open} flat/>
          {row&&learn&&<div style={{marginTop:12}}><_RBtn small primary testid="retail-card-learn" onClick={()=>learn(sku)}>Practise this wine</_RBtn></div>}</div>}
        <div data-testid="retail-card-basis" style={{fontSize:12,color:T.mid,lineHeight:1.45,marginTop:10}}>Vinny's reading from the wine's name{w.sure===0?', which says little: treat it as a guess at wines of its kind':w.sure===2?'':' and kind'}. Our estimate, not the {M.wholesaler}'s or the producer's.</div>
      </>:<div data-testid="retail-card-unread" style={{marginTop:20,fontSize:14,color:T.mid,lineHeight:1.5}}>Vinny hasn't read this wine yet, so its kind, grapes and style aren't shown.</div>}

      <div>{label('Price floors')}</div>
      <div style={{display:'flex',gap:8}}>{tile(buy==null?'–':RetailMarket.money(buy),'Lowest you can be charged','retail-floor-buy')}{tile(sell==null?'–':RetailMarket.money(sell),'Lowest you can sell at','retail-floor-sell')}</div>
      <div style={{fontSize:12,color:T.mid,lineHeight:1.45,marginTop:8}}>The legal minimums for a wine of this size, not what it costs. {M.floors.includes}{own?'':` At over ${M.floors.ownPriceMaxAbv}% alcohol, a store may not set its own price for this one.`} Your own price to confirm when you order.</div>

      <_RShopPrice wine={w} label={label} tile={tile}/>

      <div>{label('From the catalogue')}</div>
      {fact(M.sku,w.sku)}{fact('UPC',w.upc)}{fact('Producer',w.producer)}{fact('Agent',w.agent)}{fact('Container',w.container)}{fact('Deposit',w.deposit?RetailMarket.money(w.deposit)+' a unit':null)}
      {fact('Listed',RetailMarket.date(w.listed))}{fact('Delivery regions',w.zones.length===Object.keys(M.zones).length?'All '+w.zones.length:w.zones.map(z=>RetailMarket.zone(z)).join(', '))}{fact('Supply',w.direct?M.direct:M.fromWholesaler)}
    </div></div>; }
Object.assign(window,{RetailBrand,_RBtn,RetailLogo,RetailSignIn,RetailCatalogueTab,RetailRangeTab,RetailWineCard});

/* Profile (docs/store.md "The store's profile"): who is signed in and where the store is. The address and postal code
   are what the neighbourhood figures and the distance to the wholesaler's nearest shop will be worked out from. */
function _RText({label,value,onChange,testid,hint,width,bad}){ const T=useTheme();
  return <label style={{display:'flex',flexDirection:'column',gap:6,fontFamily:C.P,minWidth:0,flex:width?`0 0 ${width}px`:'1 1 220px'}}>
    <span data-cap style={{..._rCaps,fontSize:'10px',color:T.mid}}>{label}</span>
    <input data-testid={testid} aria-label={label} value={value} placeholder={hint||''} onChange={e=>onChange(e.target.value)} style={{..._rInput(T),width:'100%',boxSizing:'border-box',borderColor:bad?'#F2B84B':'rgba(255,255,255,0.2)'}}/></label>; }
function RetailProfileTab({signOut}){ const T=useTheme(), acc=_rAcc(), R=useRetailRange(), M=RetailMarket.get(), st=R.store||{};
  const from=s=>({name:s.name||'',address:s.address||'',city:s.city||'',postal:s.postal||'',zone:s.zone||Object.keys(M.zones)[0]});
  const [f,setF]=React.useState(()=>from(st)), [msg,setMsg]=React.useState(null), [busy,setBusy]=React.useState(false);
  React.useEffect(()=>{ setF(from(R.store||{})); },[R.store&&R.store.updated_at]);
  const set=(k,v)=>{ setF(x=>({...x,[k]:v})); setMsg(null); };
  const postal=f.postal.trim()?RetailMarket.postal(f.postal):'', badPostal=postal===null, was=from(st), dirty=Object.keys(f).some(k=>String(f[k]).trim()!==String(was[k]).trim());
  const save=async()=>{ if(busy) return; if(!f.name.trim()){ setMsg({bad:true,t:'A store needs a name.'}); return; } if(badPostal){ setMsg({bad:true,t:M.postal.wrong}); return; }
    setBusy(true); const r=await R.saveStore({name:f.name.trim(),address:f.address.trim(),city:f.city.trim(),postal:postal||'',zone:f.zone,region:M.province,country:M.countryCode}); if(r.ok) RetailAround.clear(); setBusy(false); setMsg(r.ok?{t:(f.address.trim()||postal)&&RetailRange.store&&RetailRange.store.lat==null?"Saved, but we couldn't find that address on the map.":'Saved.'}:{bad:true,t:`That wasn't saved: ${r.error}`}); };
  const where=[st.address,st.city,st.postal].filter(Boolean).join(', ');
  return <div data-testid="retail-profile" style={{display:'flex',flexDirection:'column',gap:18,maxWidth:760}}>
    <_RCard title="Your store" testid="retail-profile-store" fold summary={[st.name,where].filter(Boolean).join(' · ')}>
      <div style={{display:'flex',flexWrap:'wrap',gap:14}}>
        <_RText label="Store name" value={f.name} onChange={v=>set('name',v)} testid="retail-p-name"/>
        <_RText label="Street address" value={f.address} onChange={v=>set('address',v)} testid="retail-p-address" hint="Number and street"/>
      </div>
      <div style={{display:'flex',flexWrap:'wrap',gap:14,marginTop:14}}>
        <_RText label="City or town" value={f.city} onChange={v=>set('city',v)} testid="retail-p-city"/>
        <_RText label={M.postal.word} value={f.postal} onChange={v=>set('postal',v)} testid="retail-p-postal" hint={M.postal.hint} width={150} bad={badPostal}/>
        <label style={{display:'flex',flexDirection:'column',gap:6,fontFamily:C.P,flex:'0 0 190px'}}><span data-cap style={{..._rCaps,fontSize:'10px',color:T.mid}}>Delivery region</span>
          <select data-testid="retail-p-zone" aria-label="Delivery region" value={f.zone} onChange={e=>set('zone',e.target.value)} style={{..._rInput(T),width:'100%'}}>{Object.keys(M.zones).map(z=><option key={z} value={z}>{M.zones[z]}</option>)}</select></label>
      </div>
      {badPostal&&<div data-testid="retail-p-postal-wrong" style={{fontSize:13,color:'#F2B84B',marginTop:10,lineHeight:1.45,fontFamily:C.P}}>{M.postal.wrong}</div>}
      <div style={{display:'flex',alignItems:'center',gap:14,marginTop:18,flexWrap:'wrap'}}>
        <_RBtn primary onClick={save} disabled={busy||!dirty} testid="retail-p-save">{busy?'Saving…':'Save'}</_RBtn>
        {msg&&<span data-testid="retail-p-msg" role="status" style={{fontSize:14,fontFamily:C.P,color:msg.bad?'#F2B84B':T.mid}}>{msg.t}</span>}
      </div>
      <div style={{fontSize:13,color:T.mid,lineHeight:1.5,marginTop:14,fontFamily:C.P}}>Your address places the store on the map, so the app can show who lives around it and how far the nearest {M.wholesaler} is.</div>
    </_RCard>
    <_RCard title="Signed in" testid="retail-profile-user" fold summary={RetailCloud.user()}>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:14,flexWrap:'wrap',fontFamily:C.P}}>
        <div><div data-testid="retail-p-user" style={{fontSize:18,fontWeight:400,color:T.ink}}>{RetailCloud.user()}</div><div style={{fontSize:13,color:T.mid,marginTop:4}}>{st.name||'Your store'}</div></div>
        <_RBtn small onClick={signOut} testid="retail-p-signout">Sign out</_RBtn></div>
    </_RCard>
  </div>; }

/* Your area (docs/store.md "Your area"): who lives round the store, ring by ring, and how far the wholesaler's own
   shops are. Every figure is RetailAround's; the screen only draws. One hue for magnitude (the accent), text in the
   page's own inks, the whole market's share as a tick on each bar. */
function _RBars({rows,testid,allLabel}){ const T=useTheme(), acc=_rAcc(), max=Math.max(0.01,...rows.map(r=>Math.max(r.share,r.all||0)));
  return <div data-testid={testid} style={{display:'flex',flexDirection:'column',gap:9,fontFamily:C.P}}>
    {rows.map(r=>{ const pct=Math.round(r.share*100), d=r.all!=null?Math.round((r.share-r.all)*100):null;
      return <div key={r.label} title={`${r.label}: ${pct}%${r.n!=null?` (${r.n.toLocaleString('en')})`:''}${r.all!=null?` · ${allLabel} ${Math.round(r.all*100)}%`:''}`} style={{display:'grid',gridTemplateColumns:'118px 1fr 44px',alignItems:'center',gap:10}}>
        <div style={{fontSize:'13px',color:T.ink}}>{r.label}</div>
        <div style={{position:'relative',height:14,background:'rgba(255,255,255,0.06)'}}>
          <div style={{position:'absolute',left:0,top:0,bottom:0,width:`${r.share/max*100}%`,background:acc,borderRadius:'0 4px 4px 0',transition:'width .35s ease'}}/>
          {r.all!=null&&<div aria-hidden="true" style={{position:'absolute',top:-3,bottom:-3,left:`calc(${r.all/max*100}% - 1px)`,width:2,background:T.ink}}/>}</div>
        <div style={{fontSize:'13px',color:T.ink,textAlign:'right',fontVariantNumeric:'tabular-nums'}}>{pct}%</div></div>; })}
    {rows.some(r=>r.all!=null)&&<div style={{display:'flex',alignItems:'center',gap:8,fontSize:'12px',color:T.mid,marginTop:2}}><span aria-hidden="true" style={{width:2,height:12,background:T.ink,display:'inline-block'}}/>{allLabel}</div>}
  </div>; }
/* The map (docs/store.md "Your area"): the real streets round the store, drawn dark and quiet, the store pinned at
   its centre, the ring picked drawn to scale with the smaller ones inside it, and a pin on each of the wholesaler's
   shops in view. RetailAround.view does the geometry; picking a ring is what zooms. */
const _R_PIN='M0 0C-3.5-7-7-9.6-7-14A7 7 0 1 1 7-14C7-9.6 3.5-7 0 0Z';
function _RMap({rings,pick,setPick,store,H}){ const T=useTheme(), acc=_rAcc(), M=RetailMarket.get(), ref=React.useRef(null), [W,setW]=React.useState(0);
  React.useLayoutEffect(()=>{ const el=ref.current; if(!el) return; const m=()=>setW(el.clientWidth); m(); if(typeof ResizeObserver==='undefined') return; const ro=new ResizeObserver(m); ro.observe(el); return ()=>ro.disconnect(); },[]);
  const V=RetailAround.view(store,pick,W,H), ready=RetailAround.ready();
  const shops=V?RetailAround.outletsMap().map(o=>({...o,...V.at(o.lat,o.lng)})).filter(o=>o.x>-8&&o.x<W+8&&o.y>0&&o.y<H+22):[];
  const drawn=V?rings.map(g=>({...g,px:V.px(g.r),o:ready?RetailAround.ring(g.r):null})).filter(g=>g.px>=14&&g.px<Math.max(W,H)).sort((x,y)=>y.r-x.r):[];
  const said=`Map round ${store.name||'your store'}: ${shops.length} ${M.wholesaler} ${shops.length===1?'store':'stores'} in view${drawn.length?`, rings at ${drawn.map(g=>g.label).reverse().join(', ')}`:''}.`;
  const halo={paintOrder:'stroke',stroke:'#000',strokeWidth:4,strokeLinejoin:'round'}, small=pick>=15?0.8:1;
  return <div ref={ref} data-testid="retail-map" data-zoom={V?V.z:''} role="img" aria-label={said} style={{position:'relative',width:'100%',height:H,overflow:'hidden',background:'#0C0F13',border:`1px solid ${_rLine}`}}>
    {V&&<div aria-hidden="true" data-testid="retail-map-tiles" style={{position:'absolute',inset:0,filter:'grayscale(1) invert(0.93) contrast(0.92) brightness(1.05)'}}>
      {V.tiles.map(t=><img key={t.k} src={t.url} alt="" draggable={false} decoding="async" onError={e=>{ e.currentTarget.style.visibility='hidden'; }} style={{position:'absolute',left:t.left,top:t.top,width:t.size,height:t.size,maxWidth:'none',userSelect:'none',pointerEvents:'none'}}/>)}</div>}
    {V&&<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position:'absolute',inset:0,display:'block'}}>
      {drawn.map(g=>{ const on=g.r===pick; return <g key={g.r} data-testid={'retail-map-ring-'+String(g.r).replace('.','_')} onClick={()=>setPick(g.r)} style={{cursor:on?'default':'pointer'}}>
        <circle cx={V.cx} cy={V.cy} r={g.px} fill={on?_alpha(acc,0.1):'transparent'} stroke={on?acc:'rgba(255,255,255,0.55)'} strokeWidth={on?2:1} strokeDasharray={on?null:'4 4'}/>
        {V.cy-g.px>16&&(on||g.px>=70)&&<text x={V.cx} y={V.cy-g.px-7} textAnchor="middle" style={{fontFamily:C.P,fontSize:'11px',letterSpacing:'0.08em',fontWeight:on?600:400,fill:T.ink,textTransform:'uppercase',...halo}}>{g.label}{on&&g.o?` · ${g.o.pop.toLocaleString('en')} people`:''}</text>}</g>; })}
      {shops.slice().sort((x,y)=>x.y-y.y).map(o=><g key={o.id} data-testid="retail-map-shop" transform={`translate(${o.x.toFixed(1)} ${o.y.toFixed(1)}) scale(${small})`}><title>{`${o.name}${o.address?', '+o.address:''}${o.city?', '+o.city:''}: ${RetailAround.km(o.km)}`}</title>
        <path d={_R_PIN} fill="#fff" stroke="#000" strokeWidth="1.5"/><circle cx="0" cy="-14" r="2.6" fill="#000"/></g>)}
      <g data-testid="retail-map-store" transform={`translate(${V.cx} ${V.cy}) scale(1.5)`}><title>{store.name||'Your store'}</title><path d={_R_PIN} fill={acc} stroke="#000" strokeWidth="1.3"/><circle cx="0" cy="-14" r="2.8" fill="#fff"/></g>
    </svg>}
    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" data-testid="retail-map-credit" style={{position:'absolute',right:0,bottom:0,padding:'3px 7px',background:'rgba(0,0,0,0.7)',color:T.ink,fontFamily:C.P,fontSize:'11px',textDecoration:'none'}}>© OpenStreetMap</a>
  </div>; }
function RetailAreaTab({go}){ const T=useTheme(), acc=_rAcc(), R=useRetailRange(), M=RetailMarket.get(), A=RetailAround, rings=M.rings, [pick,setPick]=React.useState(rings[1].r), phone=useLayoutSize()==='phone';
  React.useEffect(()=>{ A.load(); },[]);
  const st=R.store||{};
  const tile=(n,cap,testid,sub)=><div data-testid={testid} style={{flex:'1 1 150px',border:`1px solid ${_rLine}`,background:'rgba(255,255,255,0.035)',padding:'12px 14px',minWidth:0,fontFamily:C.P}}><div data-card-big style={{fontSize:24,fontWeight:300,color:T.ink}}>{n}</div><div data-cap style={{..._rCaps,fontSize:'10px',color:T.mid,marginTop:5,lineHeight:1.4}}>{cap}</div>{sub&&<div style={{fontSize:13,color:T.ink2||T.mid,marginTop:6,lineHeight:1.4}}>{sub}</div>}</div>;
  if(A.error) return <div data-testid="retail-area-error" role="alert" style={{fontSize:14,fontFamily:C.P,color:'#F2B84B'}}>Your area couldn't be loaded: {A.error}</div>;
  if(A.placed===null) return <div data-testid="retail-area-loading" style={{fontSize:14,fontFamily:C.P,color:T.mid}}>Working out who lives around you…</div>;
  if(!A.placed) return <_RCard title="Your area" testid="retail-area-unplaced"><div style={{fontSize:15,color:T.ink,lineHeight:1.5,fontFamily:C.P,maxWidth:560}}>{st.address||st.postal?"We couldn't find that address on the map. Check the street address and postal code.":'Add your street address and postal code, and this page shows who lives around your store and how far the nearest '+M.wholesaler+' is.'}</div><div style={{marginTop:14}}><_RBtn primary onClick={()=>go('profile')} testid="retail-area-profile">Open your profile</_RBtn></div></_RCard>;
  const outletCard=(shops,near)=><_RCard title={`Nearest ${M.wholesaler}`} testid="retail-area-outlets" fold summary={near?`${A.km(near.km)} · ${near.name}${near.city?', '+near.city:''}`:'None on the map'}>
        {shops.length?<div style={{fontFamily:C.P}}>{shops.map((s,i)=><div key={s.id} data-testid="retail-outlet" style={{display:'flex',justifyContent:'space-between',gap:14,padding:'9px 0',borderTop:i?`1px solid ${_rLine}`:'none'}}>
            <div style={{minWidth:0}}><div style={{fontSize:14,color:T.ink}}>{s.name}</div><div style={{fontSize:13,color:T.mid,marginTop:2}}>{[s.address,s.city].filter(Boolean).join(', ')||'On the map'}</div></div>
            <div style={{fontSize:16,color:T.ink,fontWeight:i?400:500,whiteSpace:'nowrap'}}>{A.km(s.km)}</div></div>)}
          <div style={{fontSize:13,color:T.mid,lineHeight:1.45,marginTop:10}}>{rings.map(x=>`${A.outletsIn(x.r)} within ${x.label}`).join(' · ')}. Distances are in a straight line.</div></div>
        :<div style={{fontSize:14,color:T.mid,fontFamily:C.P}}>The {M.wholesaler}'s stores aren't loaded yet.</div>}</_RCard>;
  // Before the census figures are in, the page still says how far the wholesaler's shops are.
  if(!A.ready()){ const shops=A.outlets(), near=shops[0]; return <div data-testid="retail-area-nodata" style={{display:'flex',flexDirection:'column',gap:18,maxWidth:760}}>
      {near&&<div data-testid="retail-area-head" style={{fontSize:phone?22:30,fontWeight:300,color:T.ink,lineHeight:1.25,fontFamily:C.P}}>The nearest {M.wholesaler} is <span style={{fontWeight:500,color:acc}}>{A.km(near.km)}</span> away.</div>}
      <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>{rings.map(x=><_RPill key={x.r} on={x.r===pick} onClick={()=>setPick(x.r)}>{x.label}</_RPill>)}</div>
      <_RMap rings={rings} pick={pick} setPick={setPick} store={st} H={phone?320:420}/>
      {outletCard(shops,near)}
      <div style={{fontSize:14,color:T.mid,lineHeight:1.5,fontFamily:C.P}}>Who lives around you (people, households, income and age) isn't loaded yet.</div></div>; }
  const o=A.ring(pick), g=rings.find(x=>x.r===pick), vs=A.incomeVs(o), P=A.province(), shops=A.outlets(), near=shops[0], empty=A.outletsKnown()?A.emptyRing(rings):null, eo=empty?A.ring(empty.r):null, priced=A.priced();
  const money=n=>n==null?'–':M.currency.sym+Math.round(n).toLocaleString('en');
  const inc=A.shares(o,A.INCOME), ages=A.shares(o,A.AGES), top=inc.slice(3).reduce((s,x)=>s+x.share,0), topAll=inc.slice(3).reduce((s,x)=>s+x.all,0);
  return <div data-testid="retail-area" style={{display:'flex',flexDirection:'column',gap:18}}>
    <div style={{fontFamily:C.P}}>
      <div data-testid="retail-area-head" style={{fontSize:phone?22:30,fontWeight:300,color:T.ink,lineHeight:1.25}}>{near&&empty&&empty.r>=5?<>The nearest {M.wholesaler} is <span style={{fontWeight:500,color:acc}}>{A.km(near.km)}</span> away. <span style={{fontWeight:500}}>{eo.pop.toLocaleString('en')}</span> people live within {empty.label} of you, with none closer.</>
        :near?<>There {A.outletsIn(pick)===1?'is':'are'} <span style={{fontWeight:500,color:acc}}>{A.outletsIn(pick)||'no'}</span> {M.wholesaler} {A.outletsIn(pick)===1?'store':'stores'} within {g.label} of you, the nearest {A.km(near.km)} away.</>
        :<><span style={{fontWeight:500}}>{o.pop.toLocaleString('en')}</span> people live within {g.label} of you.</>}</div>
      <div style={{fontSize:13,color:T.mid,marginTop:8}}>{[st.address,st.city,st.postal].filter(Boolean).join(', ')}</div></div>
    <div style={{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center'}} data-testid="retail-area-rings">{rings.map(x=><_RPill key={x.r} testid={'retail-ring-'+String(x.r).replace('.','_')} on={x.r===pick} onClick={()=>setPick(x.r)}>{x.label}</_RPill>)}<span style={{fontSize:13,color:T.mid,fontFamily:C.P,marginLeft:6}}>{g.means}</span></div>
    <div style={{display:'grid',gridTemplateColumns:phone?'1fr':'minmax(0,2.2fr) minmax(260px,1fr)',gap:18,alignItems:'start'}}>
      <_RCard title="Around you" testid="retail-area-map" fold summary={rings.map(x=>{ const q=A.ring(x.r); return `${x.label} ${q.pop.toLocaleString('en')}`; }).join(' · ')}>
        <_RMap rings={rings} pick={pick} setPick={setPick} store={st} H={phone?320:460}/>
        <div style={{display:'flex',gap:18,flexWrap:'wrap',fontSize:'12px',color:T.mid,fontFamily:C.P,marginTop:10,alignItems:'center'}}><span style={{display:'inline-flex',alignItems:'center',gap:6}}><svg aria-hidden="true" width="12" height="16" viewBox="-8 -22 16 23"><path d={_R_PIN} fill={acc}/></svg>Your store</span><span style={{display:'inline-flex',alignItems:'center',gap:6}}><svg aria-hidden="true" width="12" height="16" viewBox="-8 -22 16 23"><path d={_R_PIN} fill="#fff"/></svg>{M.wholesaler}</span><span>Pick a distance above to move the ring; distances are in a straight line.</span></div>
      </_RCard>
      {outletCard(shops,near)}
    </div>
    <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
      {tile(o.pop.toLocaleString('en'),`People within ${g.label}`,'retail-area-pop')}
      {tile(o.households.toLocaleString('en'),'Households','retail-area-hh')}
      {tile(money(o.income),'Typical household income','retail-area-income',vs==null?null:vs===0?`The same as ${M.census.all}`:`${Math.abs(vs)}% ${vs>0?'above':'below'} ${M.census.all}'s ${money(P.income)}`)}
      {tile(o.adults.toLocaleString('en'),'Adults 20 and over','retail-area-adults')}</div>
    {o.est&&<div data-testid="retail-area-est" style={{fontSize:13,color:'#F2B84B',fontFamily:C.P,lineHeight:1.45}}>Homes are spread out here, so {g.label} is an estimate from the census area your store is in.</div>}
    <div style={{display:'grid',gridTemplateColumns:phone?'1fr':'1fr 1fr',gap:18,alignItems:'start'}}>
      <_RCard title="Household income" testid="retail-area-incomes" fold summary={`${Math.round(top*100)}% of households at $100k or more · ${M.census.all} ${Math.round(topAll*100)}%`}>
        <_RBars rows={inc} testid="retail-income-bars" allLabel={`${M.census.all} overall`}/></_RCard>
      <_RCard title="Adults by age" testid="retail-area-ages" fold summary={ages.slice().sort((a,b)=>b.share-a.share).slice(0,1).map(x=>`Most are ${x.label}: ${Math.round(x.share*100)}%`).join('')}>
        <_RBars rows={ages} testid="retail-age-bars" allLabel={`${M.census.all} overall`}/></_RCard>
    </div>
    <_RCard title="Your prices beside your area" testid="retail-area-prices" fold summary={priced.total?`${priced.total} priced ${priced.total===1?'wine':'wines'} · ${Math.round(priced.bands[3].share*100)}% at $20 and over`:'No shelf prices yet'}>
      {priced.total?<div style={{display:'grid',gridTemplateColumns:phone?'1fr':'1fr 1fr',gap:22,alignItems:'start'}}>
          <_RBars rows={priced.bands} testid="retail-price-bars"/>
          <div data-testid="retail-area-read" style={{fontSize:15,color:T.ink,lineHeight:1.55,fontFamily:C.P}}>{vs==null?`Households within ${g.label} have no published income.`:`Households within ${g.label} earn ${vs===0?'the same as':Math.abs(vs)+'% '+(vs>0?'more than':'less than')} ${M.census.all}'s typical household, and ${Math.round(top*100)}% of them bring in $100k or more.`} {priced.bands[3].n} of your {priced.total} priced {priced.total===1?'wine':'wines'} {priced.bands[3].n===1?'is':'are'} $20 or more, and {priced.bands[0].n} {priced.bands[0].n===1?'is':'are'} under $12.</div></div>
        :<div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.5}}>Type a shelf price on the wines in your range and they show here in price bands, beside what households around you earn.</div>}</_RCard>
    <div data-testid="retail-area-source" style={{fontSize:12,color:T.mid,lineHeight:1.5,fontFamily:C.P,maxWidth:760}}>People, households, income and age are from {M.census.by}'s {M.census.name}, added up from the census areas whose centre falls inside each ring; incomes are for {M.census.incomeYear}, before tax, and the typical income is the areas' medians weighted by their households. The map, the {M.wholesaler} locations and the store's place on it are © OpenStreetMap contributors.</div>
  </div>; }
