/* Vinterest Agency: the leave-behind (seller-leave.js), the steps of a visit, and the previews of an agency's account
   and its catalogue sync (seller-admin.js). The screens only draw what those modules return. */
const _sField={width:'100%',boxSizing:'border-box',background:'rgba(255,255,255,0.04)',border:'1px solid rgba(255,255,255,0.18)',color:'#fff',padding:'9px 11px',fontFamily:C.P,fontSize:'14px',outline:'none',borderRadius:0,colorScheme:'dark'};
function _sPrintPaper(title,el,wide){ try{ const w=window.open('','_blank'); if(!w) return; w.document.write(`<!doctype html><title>${title}</title><base href="${location.origin}/"><link rel="stylesheet" href="/fonts/fonts.css"><style>*{-webkit-print-color-adjust:exact;print-color-adjust:exact}@page{margin:10mm;size:${wide?'landscape':'portrait'}}body>div{padding:0!important;min-width:0!important;max-width:none!important}</style><body style="margin:0;font-family:Poppins,sans-serif">${el.outerHTML}</body>`); w.document.close(); setTimeout(()=>w.print(),500); }catch(e){} }

/* ---- the steps of a visit: what to do next, on the Brief ---- */
function SellerNext({B,go}){ const T=useTheme(), acc=_sAcc(), [shut,setShut]=_sFold('next',false), miss=SellerVinny.missing(), written=B.shortlist.filter(f=>f.pitch.written).length, bring=SellerMatch.bring().rows?SellerMatch.bring().rows.length:null, [ref,w]=_c2Width(), cols=w>=1000?3:w>=520?2:1, out=SellerOutcome.summary(B);
  const steps=[{k:'shortlist',n:1,title:'Read the pitches',line:written<B.shortlist.length?`${written} of ${B.shortlist.length} bottles written`:`${B.shortlist.length} bottles, each with what to say`,warn:written<B.shortlist.length},
    {k:'practise',n:2,title:'Practise the pitch',line:'Vinny plays their buyer'},
    {k:'bring',n:3,title:'Pack the bottles',line:bring!=null?`${bring} to carry in for tasting`:'What to carry in for tasting'},
    {k:'sheet',n:4,title:'Print the cheat sheet',line:'One page for the meeting'},
    {k:'leave',n:5,title:'Leave it with the buyer',line:'A page for them, ready to print or send'},
    {k:'visit',n:6,title:'Say what happened',line:out.recorded?`${out.recorded} of ${out.of} bottles recorded`:'Half a minute after the meeting'}];
  return <div ref={ref} style={{marginBottom:18}}>
    <_SFoldTitle shut={shut} toggle={setShut} col={T.mid}>The visit, step by step</_SFoldTitle>
    {shut?<_SFoldLine toggle={setShut}>{steps.map(s=>s.title).join(' → ')}{written<B.shortlist.length?` · ${written} of ${B.shortlist.length} pitches written`:''}</_SFoldLine>:
    <div data-testid="seller-next" style={{display:'grid',gridTemplateColumns:`repeat(${cols},minmax(0,1fr))`,gap:0,border:`1px solid ${_sLine}`,marginTop:10}}>
    {steps.map((s,k)=><div key={s.k} role="button" tabIndex={0} data-testid={'seller-next-'+s.k} onClick={()=>go(s.k)} onKeyDown={e=>{ if(e.key==='Enter') go(s.k); }} style={{padding:'13px 16px',cursor:'pointer',borderLeft:k%cols?`1px solid ${_sLine}`:'none',borderTop:k>=cols?`1px solid ${_sLine}`:'none',display:'flex',gap:12,alignItems:'flex-start',minWidth:0}}>
      <span data-cap style={{..._sCaps,width:24,height:24,flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',border:`1px solid ${acc}`,color:acc}}>{s.n}</span>
      <div style={{minWidth:0}}><div style={{fontSize:15,fontWeight:500,fontFamily:C.P,color:T.ink}}>{s.title} <span style={{color:acc}}>→</span></div><div style={{fontSize:13,fontFamily:C.P,color:s.warn?'#F2B84B':T.mid,marginTop:2,lineHeight:1.4}}>{s.line}</div></div></div>)}
    </div>}
  </div>; }

/* ---- the leave-behind ---- */
function SellerLeaveBehind({B,go}){ const T=useTheme(), acc=_sAcc(), ref=React.useRef(null), [n,bump]=React.useState(0), [q,setQ]=React.useState(''), [rep,setRepS]=React.useState(()=>SellerLeave.rep()), [note,setNote]=React.useState(''), [cost,setCost]=React.useState(true), [spirits,setSpirits]=React.useState(true), [badLogo,setBadLogo]=React.useState(false);
  const D=SellerLeave.doc(B), ch=SellerLeave.choices(B,q), set=(id,on)=>{ SellerLeave.set(B,id,on); bump(x=>x+1); }, nm=i=>{ const f=SellerCatalogue.format(i); return SellerCatalogue.label(i)+(f&&i.ml!==750?' · '+f:''); };
  const setRep=p=>{ const r={...rep,...p}; setRepS(r); SellerLeave.setRep(r); };
  const ink='#15110A', mid='#5c5c63', rule='#d9d6cf', cap={fontSize:'9px',letterSpacing:'0.12em',textTransform:'uppercase',color:mid,fontWeight:500,fontFamily:C.P}, P={fontFamily:C.P,color:ink};
  const lab={..._sCaps,color:T.mid,marginBottom:6};
  return <div data-testid="seller-leave">
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-end',gap:16,flexWrap:'wrap',marginBottom:18}}>
      <div><div style={{fontSize:30,lineHeight:1.15,fontWeight:300,fontFamily:C.P}}>A page to <span style={{fontWeight:500,color:acc}}>leave with the buyer</span>.</div><div style={{fontSize:15,fontWeight:300,fontFamily:C.P,color:T.ink2,marginTop:8}}>Each bottle, the place on their list it answers, where it would sit and what it pours with. Nothing on it is meant only for you.</div></div>
      <TeamBtn primary disabled={!D.count} onClick={()=>_sPrintPaper(`${B.venue.name}: from ${B.agency.name}`,ref.current,D.wide)} testid="seller-leave-print">Print or save as PDF</TeamBtn></div>
    <_SCard title="What goes on it" style={{marginBottom:18}} testid="seller-leave-setup">
      <div style={lab}>Bottles · {D.count} on the page</div>
      <div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginBottom:8}}>Everything on your shortlist goes on. Tap a bottle to take it off this page, or add another below.</div>
      <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{ch.on.map(f=><_SPill key={f.item.id} on onClick={()=>set(f.item.id,false)} testid="seller-leave-pick">{nm(f.item)}</_SPill>)}{ch.off.map(f=><_SPill key={f.item.id} on={false} onClick={()=>set(f.item.id,true)} testid="seller-leave-off">{nm(f.item)}</_SPill>)}</div>
      {D.unwritten>0&&<div data-testid="seller-leave-unwritten" style={{fontSize:13,fontFamily:C.P,color:'#F2B84B',marginTop:10,lineHeight:1.5}}>{D.unwritten} of these {D.unwritten===1?'has':'have'} no pitch yet, so {D.unwritten===1?'it goes':'they go'} on with {D.unwritten===1?'its':'their'} facts and prices and no line to say. <span role="button" onClick={()=>go('shortlist')} style={{textDecoration:'underline',cursor:'pointer'}}>Have Vinny write {D.unwritten===1?'it':'them'} on the Shortlist.</span></div>}
      <div style={{...lab,marginTop:16}}>Add another bottle to this page</div>
      <input data-testid="seller-leave-search" value={q} onChange={e=>setQ(e.target.value)} placeholder="Search the catalogue by name, or pick from the next best fits" style={{..._sField,marginBottom:8}}/>
      <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{ch.more.map(f=><_SPill key={f.item.id} on={false} onClick={()=>set(f.item.id,true)} testid="seller-leave-add">+ {nm(f.item)}</_SPill>)}{!ch.more.length&&<span style={{fontSize:13,fontFamily:C.P,color:T.mid}}>Nothing matches.</span>}</div>
      {SellerLeave.edited()&&<div style={{marginTop:10}}><span role="button" data-testid="seller-leave-reset" onClick={()=>{ SellerLeave.reset(); bump(x=>x+1); }} style={{fontSize:13,fontFamily:C.P,color:T.mid,textDecoration:'underline',cursor:'pointer'}}>Back to everything on the shortlist</span></div>}
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:14,marginTop:16}}>
        <div><div style={lab}>Your name</div><input data-testid="seller-leave-name" value={rep.name||''} onChange={e=>setRep({name:e.target.value})} placeholder="Who the buyer met" style={_sField}/></div>
        <div><div style={lab}>How to reach you</div><input data-testid="seller-leave-contact" value={rep.contact||''} onChange={e=>setRep({contact:e.target.value})} placeholder="Phone or email" style={_sField}/></div></div>
      <div style={{marginTop:14}}><div style={lab}>A note in your own words (optional)</div><textarea data-testid="seller-leave-note" value={note} onChange={e=>setNote(e.target.value.slice(0,500))} rows={2} placeholder="Good to meet you on Tuesday. As promised, the bottles we tasted." style={{..._sField,resize:'vertical',lineHeight:1.5}}/></div>
      <div style={{marginTop:14,display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}><span data-cap style={{..._sCaps,fontSize:'10px',color:T.mid}}>Page</span><_SPill on={!D.wide} onClick={()=>{ SellerLeave.setWide(false); bump(x=>x+1); }} testid="seller-leave-portrait">Portrait</_SPill><_SPill on={D.wide} onClick={()=>{ SellerLeave.setWide(true); bump(x=>x+1); }} testid="seller-leave-landscape">Landscape</_SPill><span style={{width:10}}/><_SPill on={cost} onClick={()=>setCost(v=>!v)} testid="seller-leave-cost">Show what they pay</_SPill><span style={{fontSize:13,fontFamily:C.P,color:T.mid}}>The price to them and the case, beside where it lands on their list.</span>{D.bar.length>0&&<_SPill on={spirits} onClick={()=>setSpirits(v=>!v)} testid="seller-leave-spirits">Include spirits · {D.bar.length}</_SPill>}</div>
    </_SCard>
    {D.count>0&&<div style={{overflowX:'auto'}}><div ref={ref} data-testid="seller-leave-paper" data-page={D.wide?'landscape':'portrait'} style={{background:'#fff',color:ink,padding:'30px 32px',minWidth:D.wide?900:720,maxWidth:D.wide?1120:860,margin:'0 auto',fontFamily:C.P}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-end',gap:16,borderBottom:`2px solid ${ink}`,paddingBottom:12}}>
        {badLogo?<div style={{...P,fontSize:'16px',fontWeight:600}}>{D.agency.name}</div>:<img src={SellerAgency.logo()} alt={D.agency.name} onError={()=>setBadLogo(true)} style={{height:34,maxWidth:220,display:'block',filter:'brightness(0)'}}/>}
        <div style={{...cap,textAlign:'right',lineHeight:1.7}}>Prepared for {D.venue.name}<br/>{D.date}</div></div>
      <div data-testid="seller-leave-title" style={{...P,fontSize:'26px',fontWeight:300,lineHeight:1.2,margin:'20px 0 4px'}}>{D.title}</div>
      {note.trim()&&<div data-testid="seller-leave-noted" style={{...P,fontSize:'12.5px',lineHeight:1.6,margin:'10px 0 0',whiteSpace:'pre-wrap'}}>{note.trim()}</div>}
      {D.bottles.map(b=><div key={b.id} data-testid="seller-leave-bottle" style={{display:'flex',gap:D.wide?22:18,padding:D.wide?'16px 0':'20px 0',borderTop:`1px solid ${rule}`,marginTop:D.wide?14:18,breakInside:'avoid'}}>
        {b.item.img&&<img src={b.item.img} alt="" style={{width:54,height:150,objectFit:'contain',flexShrink:0,mixBlendMode:'multiply'}} onError={e=>{ e.target.style.display='none'; }}/>}
        <div style={{flex:1,minWidth:0,display:D.wide?'flex':'block',gap:26}}><div style={{flex:1,minWidth:0}}>
          {b.item.houseLogo&&b.item.houseLogo!==b.item.img&&<img data-testid="seller-leave-logo" src={b.item.houseLogo} alt="" onError={e=>{ e.target.style.display='none'; }} style={{maxWidth:96,maxHeight:32,objectFit:'contain',objectPosition:'left center',display:'block',mixBlendMode:'multiply',marginBottom:6}}/>}
          <div style={{...P,fontSize:'16px',fontWeight:600,lineHeight:1.25}}>{b.name}{b.format&&<span style={{fontWeight:400,color:mid}}> · {b.format}</span>}</div>
          <div style={{...P,fontSize:'11px',color:mid,marginTop:2}}>{b.place}</div>
          <div style={{...P,fontSize:'12px',lineHeight:1.55,marginTop:8}}>{b.about}</div>
          {b.opening&&<div style={{marginTop:12}}><div style={cap}>Where it goes · {b.opening.title}</div><div style={{...P,fontSize:'12px',lineHeight:1.55,marginTop:3}}>{b.opening.line}</div></div>}
          </div><div style={{flex:1,minWidth:0}}>
          {b.say&&<div data-testid="seller-leave-say" style={{marginTop:D.wide?2:12,paddingLeft:10,borderLeft:`3px solid ${ink}`}}><div style={{...P,fontSize:'13px',lineHeight:1.5,fontWeight:500}}>{b.say}</div></div>}
          {b.dishes.length>0&&<div style={{marginTop:12}}><div style={cap}>On your menu</div>{b.dishes.map((d,k)=><div key={k} style={{...P,fontSize:'12px',lineHeight:1.55,marginTop:3}}><span style={{fontWeight:600}}>{d.name}.</span>{d.why?' '+d.why:''}</div>)}</div>}
        </div></div>
        <div data-testid="seller-leave-price" style={{width:172,flexShrink:0,border:`1px solid ${rule}`,padding:'12px 14px',alignSelf:'flex-start'}}>
          <div style={cap}>{b.sweet?`By the ${D.pour} glass`:'On your list'}</div>
          {b.sweet?<div style={{...P,fontSize:'22px',fontWeight:300,marginTop:3}}>{b.pour}<span style={{fontSize:'11px',color:mid}}> a pour to you</span></div>
            :<><div style={{...P,fontSize:'26px',fontWeight:300,marginTop:3,lineHeight:1.1}}>{b.bottle}</div>{b.glass&&<div style={{...P,fontSize:'12px',marginTop:2}}>{b.glass} a glass</div>}
              {(b.below||b.above)&&<div style={{...P,fontSize:'10.5px',color:mid,lineHeight:1.5,marginTop:8}}>{b.below&&<div>After {b.below.name} ({b.below.price})</div>}{b.above&&<div>Before {b.above.name} ({b.above.price})</div>}</div>}</>}
          {cost&&<div style={{borderTop:`1px solid ${rule}`,marginTop:10,paddingTop:8}}><div style={cap}>To you</div><div style={{...P,fontSize:'13px',fontWeight:500,marginTop:2}}>{b.cost} a bottle</div><div style={{...P,fontSize:'10.5px',color:mid}}>Case of {b.caseOf}: {b.caseCost}</div>{b.breaks.map(k=><div key={k.cases} data-testid="seller-leave-break" style={{...P,fontSize:'10.5px',color:mid}}>{k.label||`${k.cases} cases or more`}: {k.price}</div>)}</div>}
        </div></div>)}
      {D.grid.rows.length>0&&<div data-testid="seller-leave-grid" style={{borderTop:`1px solid ${rule}`,marginTop:18,paddingTop:18,breakInside:'avoid'}}>
        <div style={cap}>Across your menu</div>
        <table style={{width:'100%',borderCollapse:'collapse',marginTop:8,tableLayout:'fixed'}}><thead><tr><th style={{width:'34%'}}/>{D.bottles.map(b=><th key={b.id} style={{...P,fontSize:'10px',fontWeight:600,lineHeight:1.3,padding:D.turn?'0 0 8px':'0 6px 8px',textAlign:'center',verticalAlign:'bottom'}}>{D.turn?<span style={{display:'inline-block',writingMode:'vertical-rl',transform:'rotate(180deg)',textAlign:'left',maxHeight:150,overflow:'hidden'}}>{b.name}</span>:b.name}</th>)}</tr></thead>
          <tbody>{D.grid.rows.map(r=><tr key={r.dish.id}><td style={{...P,fontSize:'11.5px',padding:'6px 0',borderTop:`1px solid ${rule}`}}>{r.dish.name}</td>{r.cells.map((on,k)=><td key={k} style={{textAlign:'center',borderTop:`1px solid ${rule}`,padding:'6px 0'}}>{on&&<span data-testid="seller-leave-dot" style={{display:'inline-block',width:10,height:10,borderRadius:'50%',background:ink}}/>}</td>)}</tr>)}
            <tr><td style={{...cap,padding:'8px 0',borderTop:`2px solid ${ink}`}}>Dishes it pours with</td>{D.grid.covered.map((n,k)=><td key={k} style={{...P,fontSize:'13px',fontWeight:600,textAlign:'center',borderTop:`2px solid ${ink}`,padding:'8px 0'}}>{n}</td>)}</tr></tbody></table>
        {D.grid.more>0&&<div style={{...P,fontSize:'10.5px',color:mid,marginTop:6}}>And {D.grid.more} more of your dishes.</div>}</div>}
      {spirits&&D.bar.length>0&&<div data-testid="seller-leave-bar" style={{borderTop:`1px solid ${rule}`,marginTop:18,paddingTop:18,breakInside:'avoid'}}>
        <div style={cap}>Beyond the wine</div>
        {D.bar.map(s=><div key={s.id} data-testid="seller-leave-spirit" style={{display:'flex',justifyContent:'space-between',gap:16,alignItems:'baseline',padding:'8px 0',borderTop:`1px solid ${rule}`,marginTop:8}}>
          <div style={{...P,fontSize:'13px'}}><span style={{fontWeight:600}}>{s.name}</span><span style={{color:mid}}> · {s.cat} · {s.tag}</span>{s.say&&<div style={{fontSize:'12px',lineHeight:1.5,marginTop:3}}>{s.say}</div>}</div>
          <div style={{...P,fontSize:'12px',textAlign:'right',flexShrink:0}}>{cost?<>{s.cost} a bottle{s.pour&&<div style={{fontSize:'10.5px',color:mid}}>{s.pour}</div>}</>:null}</div></div>)}</div>}
      <div style={{display:'flex',justifyContent:'space-between',gap:20,alignItems:'flex-end',borderTop:`2px solid ${ink}`,marginTop:22,paddingTop:12}}>
        <div style={{...P,fontSize:'12px',lineHeight:1.5}}>{rep.name&&<div data-testid="seller-leave-rep" style={{fontWeight:600}}>{rep.name}</div>}<div>{D.agency.name}</div>{rep.contact&&<div>{rep.contact}</div>}</div>
        <div style={{...P,fontSize:'9px',color:mid,lineHeight:1.5,textAlign:'right',maxWidth:360}}>List prices are a suggestion at the markup your list already uses; they are yours to set.{D.tax?' '+D.tax:''} Prices to you are current on {D.date}.</div></div>
    </div></div>}
  </div>; }

/* ---- the account and the catalogue, as previews ---- */
function _SPreview({children}){ return <div data-testid="seller-preview-note" style={{display:'flex',gap:10,alignItems:'baseline',border:'1px solid rgba(242,184,75,0.45)',background:'rgba(242,184,75,0.07)',padding:'10px 14px',marginBottom:18}}><_STag text="Preview" tone="#F2B84B"/><span style={{fontSize:14,fontFamily:C.P,color:'#fff',lineHeight:1.5}}>{children}</span></div>; }
function SellerAccountScreen({close,B,show,start}){ const T=useTheme(), acc=_sAcc(), A=SellerAdmin, [tab,setTab]=React.useState('team'), [,bump]=React.useState(0), [email,setEmail]=React.useState(''), [role,setRole]=React.useState('rep'), [err,setErr]=React.useState(null);
  const [src,setSrc]=React.useState('feed'), [sync,setSync]=React.useState('idle'), [done,setDone]=React.useState({}), ch=React.useMemo(()=>A.changes(B),[B]), left=ch.filter(c=>!done[c.id+c.kind]);
  const invite=()=>{ const e=A.invite(email,role); setErr(e); if(!e){ setEmail(''); bump(n=>n+1); } };
  const check=()=>{ setSync('checking'); setTimeout(()=>setSync('found'),900); };
  const settle=(c,how)=>setDone(d=>({...d,[c.id+c.kind]:how}));
  const th={..._sCaps,color:T.mid,textAlign:'left',padding:'0 12px 8px 0',fontWeight:500}, td={fontSize:14,fontFamily:C.P,color:T.ink,padding:'11px 12px 11px 0',borderTop:`1px solid ${_sLine}`,verticalAlign:'top',lineHeight:1.4};
  const team=A.team();
  return <div data-testid="seller-account" role="dialog" aria-label="Account" style={{position:'absolute',inset:0,zIndex:50,background:'#000',overflowY:'auto',padding:'calc(env(safe-area-inset-top) + 22px) 24px calc(env(safe-area-inset-bottom) + 40px)'}}><div style={{maxWidth:1040,margin:'0 auto'}}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:16,marginBottom:18}}>
      <div><div style={{..._sCaps,color:acc}}>{B.agency.name} · {B.agency.market}</div><div style={{fontSize:30,lineHeight:1.15,fontWeight:300,fontFamily:C.P,marginTop:4}}>Your <span style={{fontWeight:500,color:acc}}>account</span>.</div></div>
      <div role="button" tabIndex={0} data-testid="seller-account-close" aria-label="Close" onClick={close} style={{width:34,height:34,border:'1px solid rgba(255,255,255,0.22)',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',fontSize:18,fontFamily:C.P}}>×</div></div>
    <div style={{display:'flex',gap:8,marginBottom:18}}><_SPill on={tab==='team'} onClick={()=>setTab('team')} testid="seller-account-team">Team and access</_SPill><_SPill on={tab==='cat'} onClick={()=>setTab('cat')} testid="seller-account-cat">Catalogue</_SPill><_SPill on={tab==='market'} onClick={()=>setTab('market')} testid="seller-account-market">Market</_SPill><_SPill on={tab==='prices'} onClick={()=>setTab('prices')} testid="seller-account-prices">Pricing</_SPill><_SPill on={tab==='links'} onClick={()=>setTab('links')} testid="seller-account-links">Connections</_SPill></div>
    {tab==='market'?<SellerMarketView/>:tab==='prices'?<SellerPricing B={B}/>:tab==='links'?<SellerConnections B={B} start={start}/>:tab==='team'?<div data-testid="seller-team">
      <_SPreview>How your own account will work. The people marked Sample are made up and nothing here is saved. Today everyone who signs in shares one space.</_SPreview>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))',gap:12,marginBottom:18}}>
        <_STile label="Your space" value={B.agency.name} note="Its own prospects, briefs and catalogue. No other agency can see into it."/>
        <_STile label="People" value={team.length} note={`${team.filter(p=>p.invited).length} invited and not yet in`}/>
        <_STile label="Prospects" value={team.reduce((a,p)=>a+p.prospects,0)} note="Across the team"/></div>
      <_SCard title="The team" right={`${team.length} people`} style={{marginBottom:18}}>
        <div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse',minWidth:620}}><thead><tr><th style={th}>Who</th><th style={th}>Role</th><th style={th}>Territory</th><th style={th}>Prospects</th><th style={th}>Last here</th></tr></thead>
          <tbody>{team.map(p=><tr key={p.email+p.name} data-testid="seller-team-row"><td style={td}><span style={{fontWeight:500}}>{p.name}</span>{p.you&&p.name!=='You'&&<span style={{color:acc}}> · you</span>}{!p.you&&!p.invited&&<div style={{fontSize:13,color:T.mid}}>{p.email}</div>}</td><td style={td}>{A.ROLES[p.role].label}</td><td style={td}>{p.territory}</td><td style={td}>{p.prospects}</td><td style={{...td,color:p.invited?'#F2B84B':T.ink}}>{p.seen}</td></tr>)}</tbody></table></div>
        <div style={{display:'flex',gap:10,flexWrap:'wrap',alignItems:'center',marginTop:16}}>
          <input data-testid="seller-invite-email" value={email} onChange={e=>setEmail(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter') invite(); }} placeholder="A colleague's email" style={{..._sField,width:260}}/>
          {Object.keys(A.ROLES).filter(k=>k!=='owner').map(k=><_SPill key={k} on={role===k} onClick={()=>setRole(k)}>{A.ROLES[k].label}</_SPill>)}
          <TeamBtn primary onClick={invite} testid="seller-invite-go">Invite</TeamBtn></div>
        {err&&<div data-testid="seller-invite-error" style={{fontSize:13,fontFamily:C.P,color:'#F58B7C',marginTop:8}}>{err}</div>}
        <div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:10,lineHeight:1.5}}>They get an email with a link and sign in with a code sent to that address. No passwords to hand out.</div>
      </_SCard>
      <_SCard title="Who sees what">
        {Object.keys(A.ROLES).map((k,n)=><div key={k} style={{display:'flex',gap:16,padding:'10px 0',borderTop:n?`1px solid ${_sLine}`:'none',flexWrap:'wrap'}}><div style={{width:110,fontSize:14,fontWeight:500,fontFamily:C.P,color:T.ink}}>{A.ROLES[k].label}</div><div style={{flex:1,minWidth:220,fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5}}>{A.ROLES[k].sees}</div></div>)}
        <div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:10,lineHeight:1.5}}>A prospect belongs to whoever loaded it in and can be handed to a colleague or shared with one. A rep who leaves keeps nothing: their prospects stay with the agency.</div>
      </_SCard></div>
    :<div data-testid="seller-sync">
      <_SPreview>How your catalogue will stay current. The changes below are worked out from the real catalogue so their effect on {B.venue.name} is true, but accepting one changes nothing yet.</_SPreview>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))',gap:12,marginBottom:18}}>
        <_STile label="Listings" value={B.catalogue} note={`${B.agency.short} catalogue, ${B.agency.market}`}/>
        <_STile label="Last brought in" value={B.agency.fetched} note="Prices, pack sizes, stock and what is in transit"/>
        <_STile label="Waiting for you" value={sync==='found'?left.length:'—'} note={sync==='found'?(left.length?'Changes to read before they apply':'Nothing left to read'):'Check to see what has changed'} col={sync==='found'&&left.length?'#F2B84B':undefined}/></div>
      <_SCard title="Where it comes from" style={{marginBottom:18}}>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))',gap:12}}>{A.SOURCES.map(s=><div key={s.k} role="button" tabIndex={0} data-testid={'seller-source-'+s.k} aria-pressed={src===s.k} onClick={()=>setSrc(s.k)} style={{border:`1px solid ${src===s.k?acc:_sLine}`,background:src===s.k?_alpha(acc,0.07):'transparent',padding:'14px 16px',cursor:'pointer'}}>
          <div style={{display:'flex',justifyContent:'space-between',gap:8,alignItems:'baseline'}}><span style={{fontSize:16,fontWeight:500,fontFamily:C.P,color:T.ink}}>{s.title}</span>{src===s.k&&<span data-cap style={{..._sCaps,fontSize:'11px',color:acc}}>In use</span>}</div>
          <div style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginTop:6}}>{s.line}</div></div>)}</div>
        {src==='file'&&<div data-testid="seller-columns" style={{marginTop:16}}><div style={{..._sCaps,color:T.mid,marginBottom:8}}>Your columns, matched to ours</div>
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(230px,1fr))',gap:'6px 20px'}}>{A.columns().map(([a,b])=><div key={a} style={{display:'flex',justifyContent:'space-between',gap:10,fontSize:14,fontFamily:C.P,borderBottom:`1px solid ${_sLine}`,padding:'6px 0'}}><span style={{color:T.ink2}}>{a}</span><span style={{color:acc}}>→</span><span style={{color:T.ink}}>{b}</span></div>)}</div></div>}
        {src==='manual'&&<div style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginTop:14}}>Open any bottle from the Catalogue tab and change its price, case size or stock there. A change made by hand is marked as yours and kept until the next sync says otherwise.</div>}
        <div style={{display:'flex',gap:12,alignItems:'center',flexWrap:'wrap',marginTop:16}}><TeamBtn primary disabled={sync==='checking'} onClick={check} testid="seller-sync-check">{sync==='checking'?'Checking…':src==='file'?'Read the export':'Check for changes'}</TeamBtn>
          <span style={{fontSize:13,fontFamily:C.P,color:T.mid}}>Nothing reaches a brief until you have read what changed.</span></div>
      </_SCard>
      {sync==='found'&&<_SCard feat title="What changed" right={`${left.length} to read`} testid="seller-changes">
        <div style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginBottom:6}}>Accept a change and every brief that uses the bottle is worked out again. Hold it and the bottle stays flagged, with its old figures, until you decide.</div>
        {ch.map(c=>{ const st=done[c.id+c.kind]; return <div key={c.id+c.kind} data-testid="seller-change" style={{display:'flex',gap:16,alignItems:'flex-start',padding:'14px 0',borderTop:`1px solid ${_sLine}`,flexWrap:'wrap',opacity:st?0.55:1}}>
          <div style={{flex:1,minWidth:260}}>
            <div style={{display:'flex',gap:10,alignItems:'baseline',flexWrap:'wrap'}}><_STag text={c.label} tone={c.touches?'#F2B84B':'#9CC9F5'}/><span role="button" onClick={()=>show(c.id)} style={{fontSize:15,fontWeight:500,fontFamily:C.P,color:T.ink,cursor:'pointer',textDecoration:'underline',textDecorationColor:'rgba(255,255,255,0.3)'}}>{_sName(c.item)}</span></div>
            <div style={{fontSize:14,fontFamily:C.P,marginTop:6}}><span style={{color:T.mid,textDecoration:'line-through'}}>{c.from}</span><span style={{color:acc}}> → </span><span style={{color:T.ink,fontWeight:500}}>{c.to}</span></div>
            {c.effect&&<div data-testid="seller-change-effect" style={{fontSize:14,fontFamily:C.P,color:c.touches?'#F2B84B':T.ink2,lineHeight:1.5,marginTop:6}}>{c.effect}</div>}</div>
          {st?<span data-cap style={{..._sCaps,color:st==='ok'?'#6FD79C':T.mid}}>{st==='ok'?'Accepted':'Held'}</span>:<div style={{display:'flex',gap:8}}><TeamBtn small onClick={()=>settle(c,'hold')}>Hold</TeamBtn><TeamBtn small primary onClick={()=>settle(c,'ok')} testid="seller-change-accept">Accept</TeamBtn></div>}</div>; })}
        {left.length>1&&<div style={{borderTop:`1px solid ${_sLine}`,paddingTop:14,display:'flex',justifyContent:'flex-end'}}><TeamBtn primary onClick={()=>setDone(Object.fromEntries(ch.map(c=>[c.id+c.kind,done[c.id+c.kind]||'ok'])))} testid="seller-change-all">Accept all {left.length}</TeamBtn></div>}
      </_SCard>}</div>}
  </div></div>; }

/* ---- the market: what changes from one to the next, and what it is set to here ---- */
function SellerMarketView(){ const T=useTheme(), acc=_sAcc(), now=SellerMarket.get(), all=SellerMarket.all(), cur={CAD:'$',USD:'$',GBP:'£'};
  const rows=[['Money and dates',m=>`${m.currency}, ${SellerMarket.date.call({get:()=>m},new Date(2026,10,29))}`],['Local wine means',m=>m.local.word.charAt(0).toUpperCase()+m.local.word.slice(1)],['A sweet or fortified pour',m=>m.pour.label],['A menu price includes',m=>m.menuTax?`${Math.round(m.menuTax.rate*100)}% ${m.menuTax.word}`:'No tax'],['The price you sell at',m=>m.price],['A listing is known by',m=>m.sku],['Stock sits in',m=>m.stock.replace(/^our /,'Your ')],['Trade pays, of the shop price',m=>m.shopToTrade===1?'About the same':`About ${Math.round(m.shopToTrade*100)}%`],['A list price is rounded to',m=>`${cur[m.currency]}${m.round.small}, then ${cur[m.currency]}${m.round.large}`]];
  const th={..._sCaps,color:T.mid,textAlign:'left',padding:'0 14px 10px 0',fontWeight:500}, td={fontSize:14,fontFamily:C.P,color:T.ink,padding:'11px 14px 11px 0',borderTop:`1px solid ${_sLine}`,verticalAlign:'top',lineHeight:1.4};
  return <div data-testid="seller-market">
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))',gap:12,marginBottom:18}}>
      <_STile testid="seller-market-now" label="Your market" value={now.name.replace(/^the /,'The ')} note="Set once for your account. Everything below follows it."/>
      <_STile label="Sweet pour" value={now.pour.label} note="How a port or dessert wine is poured and costed"/>
      <_STile label="Menu prices" value={now.menuTax?`Include ${now.menuTax.word}`:'Before tax'} note={SellerMarket.taxNote()||'Compared with what they pay you as they are'}/></div>
    <_SCard title="What changes from one market to the next" right="The three we start with">
      <div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse',minWidth:640}}><thead><tr><th style={th}/>{all.map(m=><th key={m.key} style={{...th,color:m.key===now.key?acc:T.mid}}>{m.name.replace(/^the /,'')}{m.key===now.key?' · yours':''}</th>)}</tr></thead>
        <tbody>{rows.map(([label,f])=><tr key={label} data-testid="seller-market-row"><td style={{...td,color:T.ink2}}>{label}</td>{all.map(m=><td key={m.key} style={{...td,fontWeight:m.key===now.key?500:400}}>{f(m)}</td>)}</tr>)}</tbody></table></div>
      <div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:12,lineHeight:1.5}}>The matching, the fit and how a pitch is checked are the same everywhere. Where no liquor board sets the price, what the trade pays against the shop price is our estimate, and is replaced by your own bottles on real lists as they come in.</div>
    </_SCard></div>; }

/* ---- connections: what Agency plugs into, as a preview ---- */
function SellerConnections({B,start}){ const T=useTheme(), acc=_sAcc(), A=SellerAdmin, [,bump]=React.useState(0), cs=A.connectors(), on=A.connected(), v=A.visit(B), crm=on.find(c=>c.kind==='crm');
  const td={fontSize:14,fontFamily:C.P,color:T.ink,padding:'11px 12px 11px 0',borderTop:`1px solid ${_sLine}`,verticalAlign:'middle',lineHeight:1.4};
  return <div data-testid="seller-links">
    <_SPreview>How Agency fits beside what you already run. Connecting here shows what would move; nothing is sent anywhere and the customers are samples.</_SPreview>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))',gap:12,marginBottom:18}}>
      <_STile label="Comes in" value="Your customers" note="Who they are and what each has bought from you, so a prospect starts from an account you already have"/>
      <_STile label="Goes back" value="The visit" note="The brief, what you led with and the leave-behind, on the account where your team already looks"/>
      <_STile label="Stays where it is" value="Everything else" note="Orders, invoices, contracts and your pipeline. Agency keeps none of them"/></div>
    <_SCard title="What you can connect" right={`${on.length} connected`} style={{marginBottom:18}}>
      {cs.map((c,k)=><div key={c.k} data-testid="seller-connector" style={{display:'flex',gap:16,alignItems:'center',padding:'13px 0',borderTop:k?`1px solid ${_sLine}`:'none',flexWrap:'wrap'}}>
        <div style={{flex:1,minWidth:240}}><div style={{display:'flex',gap:10,alignItems:'baseline',flexWrap:'wrap'}}><span style={{fontSize:16,fontWeight:500,fontFamily:C.P,color:T.ink}}>{c.name}</span><_STag text={A.KINDS[c.kind]}/>{c.first&&<_STag text={`Common in ${SellerMarket.get().name}`} tone={acc}/>}</div>
          <div style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginTop:4}}>{c.gives}</div></div>
        {c.on?<span data-cap data-testid="seller-connected" style={{..._sCaps,color:'#6FD79C'}}>Connected</span>:null}
        <TeamBtn small primary={!c.on} onClick={()=>{ A.connect(c.k); bump(n=>n+1); }} testid={'seller-connect-'+c.k}>{c.on?'Disconnect':'Connect'}</TeamBtn></div>)}
    </_SCard>
    {on.length>0&&<_SCard feat title="Your customers" right={`From ${on[0].name}`} style={{marginBottom:18}} testid="seller-accounts">
      <div style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginBottom:4}}>Pick one to prepare a visit. Its name and city are filled in; you add its wine list and menu.</div>
      <div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse',minWidth:560}}><tbody>{A.accounts().map(a=><tr key={a.name} data-testid="seller-account-row">
        <td style={td}><span style={{fontWeight:500}}>{a.name}</span><div style={{fontSize:13,color:T.mid}}>{a.city}</div></td>
        <td style={{...td,color:a.cold?'#F2B84B':T.ink}}>{a.last}</td><td style={td}>{a.lines?`${a.lines} of your wines on their list`:'None of your wines yet'}</td>
        <td style={{...td,textAlign:'right',paddingRight:0}}><TeamBtn small onClick={()=>start({name:a.name.replace(/^Sample: /,''),city:a.city})} testid="seller-account-start">Prepare a visit</TeamBtn></td></tr>)}</tbody></table></div>
    </_SCard>}
    <_SCard title="What goes back after a visit" right={crm?`To ${crm.name}`:'To your CRM, once one is connected'} testid="seller-visit-back">
      <div style={{border:`1px solid ${_sLine}`,padding:'14px 16px',background:'rgba(255,255,255,0.02)'}}>
        <div style={{..._sCaps,color:T.mid}}>Activity · {v.account} · {v.when}</div>
        {v.lines.map((l,k)=><div key={k} style={{fontSize:14,fontFamily:C.P,color:T.ink,lineHeight:1.5,marginTop:k?2:8}}>{l}</div>)}</div>
      <div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:10,lineHeight:1.5}}>This is {v.account} as it stands now. What they took and what they turned down is added after the meeting, and stays in your CRM as the record.</div>
    </_SCard></div>; }

/* ---- pricing: the tiers an agency sells at, and the one this prospect is on ---- */
function SellerPricing({B}){ const T=useTheme(), acc=_sAcc(), P=SellerPrices, m=SellerMarket.get(), now=P.tier(), [,bump]=React.useState(0), eg=B.shortlist[0]&&B.shortlist[0].item;
  if(!P.on()) return <div data-testid="seller-pricing"><_SCard title="One price"><div data-testid="seller-pricing-off" style={{fontSize:15,fontFamily:C.P,color:T.ink,lineHeight:1.55}}>{m.board?m.board.note:'This market has one price for every account.'} So every restaurant pays the same for a bottle, and there are no tiers or volume breaks to set.</div>
    <div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:10,lineHeight:1.5}}>In the UK and the US an account is put on a tier, and the tier's price is the one every brief, landing price and leave-behind uses.</div></_SCard></div>;
  const td={fontSize:14,fontFamily:C.P,color:T.ink,padding:'11px 12px 11px 0',borderTop:`1px solid ${_sLine}`,verticalAlign:'top',lineHeight:1.4};
  return <div data-testid="seller-pricing">
    {P.sample()&&<_SPreview>These tiers and breaks are samples. Yours come in with your catalogue. Putting {B.venue.name} on a tier is real: every price in its brief follows.</_SPreview>}
    <_SCard feat title={`${B.venue.name} is on`} style={{marginBottom:18}}>
      <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{P.tiers().map(t=><_SPill key={t.k} on={now.k===t.k} onClick={()=>{ P.setTier(t.k); bump(n=>n+1); }} testid={'seller-tier-'+t.k}>{t.name}{t.off?` · ${Math.round(t.off*100)}% under list`:''}</_SPill>)}</div>
      {eg&&<div data-testid="seller-tier-eg" style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginTop:12}}>{SellerCatalogue.label(eg)} costs them {SellerCatalogue.money(eg.price,2)}{eg.list?`, against ${SellerCatalogue.money(eg.list,2)} at list`:''}. Where each bottle lands on their list, its case and its pour are worked out from that. A pitch written at another tier's prices is held back until Vinny writes it again.</div>}
    </_SCard>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(300px,1fr))',gap:18}}>
      <_SCard title="Tiers"><table style={{width:'100%',borderCollapse:'collapse'}}><tbody>{P.tiers().map((t,k)=><tr key={t.k}><td style={{...td,borderTop:k?td.borderTop:'none',fontWeight:500}}>{t.name}</td><td style={{...td,borderTop:k?td.borderTop:'none'}}>{t.off?`${Math.round(t.off*100)}% under list`:'List price'}</td><td style={{...td,borderTop:k?td.borderTop:'none',color:T.ink2}}>{t.line}</td></tr>)}</tbody></table></_SCard>
      <_SCard title="Volume breaks"><table style={{width:'100%',borderCollapse:'collapse'}}><tbody>{(SellerCatalogue.agency()||{}).breakRules?(SellerCatalogue.agency().breakRules).map((b,k)=><tr key={b.label}><td style={{...td,borderTop:k?td.borderTop:'none',fontWeight:500}}>{b.label}</td><td style={{...td,borderTop:k?td.borderTop:'none'}}>{b.line}</td></tr>):P.BREAKS.map((b,k)=><tr key={b.cases}><td style={{...td,borderTop:k?td.borderTop:'none',fontWeight:500}}>{b.cases} cases or more of a wine</td><td style={{...td,borderTop:k?td.borderTop:'none'}}>{Math.round(b.off*100)}% under the tier's price</td></tr>)}</tbody></table>
        <div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:10,lineHeight:1.5}}>Shown to the buyer on the leave-behind, beside what a bottle costs them.</div></_SCard></div>
  </div>; }

/* ---- after the visit: what happened to each bottle ---- */
function SellerVisit({B,open}){ const T=useTheme(), acc=_sAcc(), phone=useLayoutSize()==='phone', O=SellerOutcome, [,bump]=React.useState(0), rows=O.rows(B), s=O.summary(B), v=O.get(), t=O.tally();
  React.useEffect(()=>{ const h=()=>bump(n=>n+1); window.addEventListener('vinterest:seller-outcome',h); return ()=>window.removeEventListener('vinterest:seller-outcome',h); },[]);
  const lab={..._sCaps,color:T.mid,marginBottom:6};
  return <div data-testid="seller-visit">
    <div style={{marginBottom:18}}><div style={{fontSize:30,lineHeight:1.15,fontWeight:300,fontFamily:C.P}}>What <span style={{fontWeight:500,color:acc}}>happened</span> at {B.venue.name}?</div><div style={{fontSize:15,fontWeight:300,fontFamily:C.P,color:T.ink2,marginTop:8}}>One tap a bottle. It goes on the account in your CRM, and it is the only thing the fit can ever be checked against.</div></div>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:12,marginBottom:18}}>
      <_STile testid="seller-visit-recorded" label="Recorded" value={`${s.recorded+rows.filter(x=>x.got&&x.got.r==='skip').length} of ${s.of}`} note={s.left?`${s.left} still to say`:'Every bottle answered for'} col={s.left?undefined:'#6FD79C'}/>
      <_STile testid="seller-visit-won" label="Taken" value={s.won} note="Listing it, or pouring it by the glass" col={s.won?'#6FD79C':undefined}/>
      <_STile testid="seller-visit-tally" label="Across your visits" value={t.shown?`${t.won} of ${t.shown}`:'None yet'} note="Bottles shown that were taken, on this device"/></div>
    <_SCard title="Each bottle" right={`${rows.length} on the shortlist`} style={{marginBottom:18}}>
      {rows.map((x,k)=><div key={x.id} data-testid="seller-visit-row" style={{padding:'14px 0',borderTop:k?`1px solid ${_sLine}`:'none'}}>
        <div style={{display:'flex',gap:12,alignItems:'baseline',flexWrap:'wrap',marginBottom:9}}><span style={{fontSize:13,fontWeight:600,fontFamily:C.P,color:_sFit(x.score)}}>{x.score}</span><span role="button" onClick={()=>open(x.id)} style={{fontSize:16,fontWeight:500,fontFamily:C.P,color:T.ink,cursor:'pointer'}}>{x.name}</span></div>
        <div style={{display:'flex',gap:7,flexWrap:'wrap'}}>{O.RESULTS.map(r=>{ const on=x.got&&x.got.r===r.k; return <span key={r.k} role="button" data-pill aria-pressed={!!on} data-testid={'seller-visit-'+r.k} onClick={()=>O.set(x.id,r.k)} style={{..._sCaps,padding:phone?'11px 13px':'6px 11px',border:`1px solid ${on?r.tone:'rgba(255,255,255,0.22)'}`,background:on?_alpha(r.tone,0.16):'transparent',color:T.ink,cursor:'pointer',whiteSpace:'nowrap'}}>{r.label}</span>; })}</div>
        {x.got&&x.got.r==='no'&&<div data-testid="seller-visit-why" style={{display:'flex',gap:7,flexWrap:'wrap',alignItems:'center',marginTop:9}}><span style={{fontSize:13,fontFamily:C.P,color:T.mid}}>Because of</span>{O.WHY.map(([k2,l])=>{ const on=x.got.why===k2; return <span key={k2} role="button" data-pill aria-pressed={on} data-testid={'seller-why-'+k2} onClick={()=>O.why(x.id,k2)} style={{..._sCaps,fontSize:'11px',padding:phone?'10px 11px':'5px 9px',border:`1px solid ${on?'#F58B7C':'rgba(255,255,255,0.18)'}`,background:on?'rgba(245,139,124,0.14)':'transparent',color:T.ink,cursor:'pointer'}}>{l}</span>; })}</div>}
      </div>)}
      {!rows.length&&<div style={{fontSize:14,fontFamily:C.P,color:T.mid}}>Nothing on the shortlist for this prospect yet.</div>}
    </_SCard>
    {/* Next is narrow and the notes take the rest of the row: on an iPad the notes sat in a third of the width
        beside an empty column (Carey, 15 Dec 2026). The email and the account lines run the full width under them. */}
    <div style={{display:'grid',gridTemplateColumns:phone?'1fr':'minmax(300px,1fr) minmax(0,2fr)',gap:18,alignItems:'stretch'}}>
      <_SCard title="Next">
        <div style={lab}>Follow up on</div><input type="date" data-testid="seller-visit-next" defaultValue={v.next||''} onChange={e=>O.next(e.target.value)} style={{..._sField,width:200}}/>
        <div style={{...lab,marginTop:14}}>What to send in the follow-up</div><SellerSendList/>
      </_SCard>
      <_SCard title="Your notes" right={`Up to ${O.NOTE_MAX.toLocaleString()} characters`} testid="seller-visit-notes">
        <textarea data-testid="seller-visit-note" defaultValue={v.note||''} onBlur={e=>O.note(e.target.value)} rows={8} maxLength={O.NOTE_MAX} placeholder="Who was in the meeting and who decides, what they asked for, what they said about each wine, what to bring next time." style={{..._sField,resize:'vertical',lineHeight:1.5}}/>
        <div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:8,lineHeight:1.5}}>Kept with the prospect, so anyone signed in sees them. Saved when you click away.</div>
      </_SCard>
      <div style={{gridColumn:'1 / -1'}}><SellerFollowUp B={B}/></div>
      <_SCard style={{gridColumn:'1 / -1'}} title="What goes on the account" right="To your CRM, once one is connected" testid="seller-visit-out">
        {s.lines.length?s.lines.map((l,k)=><div key={k} data-testid="seller-visit-line" style={{fontSize:14,fontFamily:C.P,color:T.ink,lineHeight:1.55}}>{l}</div>):<div style={{fontSize:14,fontFamily:C.P,color:T.mid,lineHeight:1.5}}>Say what happened to a bottle and it is written here as it will go on the account.</div>}
        <div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:12,lineHeight:1.5}}>Agency keeps the result of a visit, not a pipeline. The fit stays the reasons added up until there are enough results to check it against.</div>
      </_SCard></div>
  </div>; }

/* What to send in the follow-up, as a list: type an item and add it, and the box is ready for the next; an item is
   edited by a tap on it or its Edit, and one edited to nothing comes off the list (Carey, 15 Dec 2026). */
function SellerSendList(){ const T=useTheme(), O=SellerOutcome, xs=O.items(), [text,setText]=React.useState(''), [at,setAt]=React.useState(-1), [draft,setDraft]=React.useState(''), box=React.useRef(null), full=xs.length>=O.ITEMS_MAX;
  const add=()=>{ if(O.addItem(text)){ setText(''); } try{ box.current&&box.current.focus(); }catch(e){} };
  const edit=k=>{ setAt(k); setDraft(xs[k]); }, done=()=>{ if(at>=0){ O.editItem(at,draft); setAt(-1); } }, link={..._sCaps,fontSize:'11px',color:_sAcc(),cursor:'pointer',whiteSpace:'nowrap',padding:'4px 0'};
  return <div data-testid="seller-visit-send">
    {!!xs.length&&<ul data-testid="seller-visit-items" style={{margin:'0 0 10px',padding:0,listStyle:'none'}}>{xs.map((x,k)=><li key={k+':'+x} data-testid="seller-visit-item" style={{display:'flex',gap:10,alignItems:'baseline',padding:'7px 0',borderTop:k?`1px solid ${_sLine}`:'none'}}>
      <span aria-hidden="true" style={{color:_sAcc(),fontSize:14,fontFamily:C.P}}>•</span>
      {at===k?<input autoFocus data-testid="seller-visit-item-box" value={draft} maxLength={O.ITEM_MAX} onChange={e=>setDraft(e.target.value)} onBlur={done} onKeyDown={e=>{ if(e.key==='Enter') done(); if(e.key==='Escape') setAt(-1); }} style={{..._sField,flex:1,minWidth:0}}/>
        :<span role="button" tabIndex={0} data-testid="seller-visit-item-text" onClick={()=>edit(k)} onKeyDown={e=>{ if(e.key==='Enter') edit(k); }} style={{flex:1,minWidth:0,fontSize:14,fontFamily:C.P,color:T.ink,lineHeight:1.5,cursor:'text',overflowWrap:'anywhere'}}>{x}</span>}
      {at===k?<span role="button" data-cap data-testid="seller-visit-item-done" onMouseDown={e=>e.preventDefault()} onClick={done} style={link}>Done</span>
        :<><span role="button" tabIndex={0} data-cap data-testid="seller-visit-item-edit" onClick={()=>edit(k)} onKeyDown={e=>{ if(e.key==='Enter') edit(k); }} style={link}>Edit</span><span role="button" tabIndex={0} data-cap aria-label={'Remove '+x} data-testid="seller-visit-item-remove" onClick={()=>O.removeItem(k)} onKeyDown={e=>{ if(e.key==='Enter') O.removeItem(k); }} style={{...link,color:T.mid}}>Remove</span></>}</li>)}</ul>}
    {full?<div style={{fontSize:13,fontFamily:C.P,color:T.mid}}>That's {O.ITEMS_MAX} items, the most the list holds.</div>
      :<div style={{display:'flex',gap:8,alignItems:'center'}}><input ref={box} data-testid="seller-visit-item-new" value={text} maxLength={O.ITEM_MAX} onChange={e=>setText(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter') add(); }} placeholder={xs.length?'Add another':'Prices for the magnums'} style={{..._sField,flex:1,minWidth:0}}/><TeamBtn small primary={!!text.trim()} onClick={add} testid="seller-visit-item-add">Add</TeamBtn></div>}
  </div>; }

/* The follow-up email (Martin, 11 Dec 2026), written from the results, who they met and what was promised. */
function SellerFollowUp({B}){ const T=useTheme(), O=SellerOutcome, v=O.get(), e=O.email(B), [copied,setCopied]=React.useState(false), lab={..._sCaps,color:T.mid,marginBottom:6};
  const copy=()=>{ const t=`Subject: ${e.subject}\n\n${e.body}`; try{ navigator.clipboard.writeText(t).then(()=>setCopied(true),()=>setCopied(false)); }catch(x){} };
  return <_SCard title="The follow-up email" right="Check it, then send it from your own email" testid="seller-followup" style={{gridColumn:'1 / -1'}}>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))',gap:12}}>
      <div><div style={lab}>Who you met</div><input data-testid="seller-followup-buyer" defaultValue={v.buyer||''} onBlur={x=>O.set2('buyer',x.target.value)} placeholder="Their name" style={_sField}/></div>
      <div><div style={lab}>Their email</div><input data-testid="seller-followup-email" type="email" defaultValue={v.email||''} onBlur={x=>O.set2('email',x.target.value)} placeholder="name@restaurant.com" style={_sField}/></div></div>
    <label style={{display:'flex',gap:8,alignItems:'center',fontSize:14,fontFamily:C.P,color:T.ink2,marginTop:12,cursor:'pointer'}}><input type="checkbox" data-testid="seller-followup-include" checked={!!v.include} onChange={x=>O.setInclude(x.target.checked)}/>Put my notes in the email</label>
    <div data-testid="seller-followup-subject" style={{fontSize:14,fontFamily:C.P,color:T.ink,marginTop:14}}><span style={{color:T.mid}}>Subject: </span>{e.subject}</div>
    <pre data-testid="seller-followup-body" style={{whiteSpace:'pre-wrap',fontFamily:C.P,fontSize:14,lineHeight:1.55,color:T.ink,border:`1px solid ${_sLine}`,padding:'12px 14px',marginTop:8,background:'rgba(255,255,255,0.02)'}}>{e.body}</pre>
    <div style={{display:'flex',gap:12,flexWrap:'wrap',alignItems:'center',marginTop:12}}>
      <TeamBtn onClick={copy} testid="seller-followup-copy">{copied?'Copied':'Copy the email'}</TeamBtn>
      <a data-testid="seller-followup-open" href={e.mailto} style={{..._sCaps,fontSize:'12px',color:_sAcc(),textDecoration:'none'}}>Open in my email →</a></div></_SCard>; }

/* ---- practise: play the buyer, and know the wines ---- */
function SellerPractise({B,open,go}){ const [mode,setMode]=React.useState(null);
  if(mode&&mode.kind==='buyer'){ const f=B.shortlist.find(x=>x.item.id===mode.id); if(f) return <SellerBuyerPlay key={mode.id+':'+mode.n} f={f} B={B} n={mode.n} back={()=>setMode(null)} again={()=>setMode({...mode,n:mode.n+1})}/>; }
  if(mode&&mode.kind==='learn'){ const i=SellerCatalogue.item(mode.id); if(i) return <SellerLesson key={mode.id} item={i} back={()=>setMode(null)} pitch={SellerPractice.can(B).some(f=>f.item.id===mode.id)?()=>setMode({kind:'buyer',id:mode.id,n:0}):null}/>; }
  return <SellerPractiseHome B={B} open={open} go={go} start={setMode}/>; }
function SellerPractiseHome({B,open,go,start}){ const T=useTheme(), acc=_sAcc(), can=SellerPractice.can(B), rows=SellerLearn.rows(B), [flt,setFlt]=React.useState(()=>rows.some(r=>r.visit&&!r.done)?'visit':'todo'), [all,setAll]=React.useState(false);
  const F=SellerLearn.FILTERS.find(x=>x[0]===flt), shown=rows.filter(F[2]), learned=rows.filter(r=>r.done).length, mine=rows.filter(r=>r.visit), row={display:'flex',gap:14,alignItems:'center',padding:'12px 0',flexWrap:'wrap'};
  return <div data-testid="seller-practise">
    <div style={{marginBottom:18}}><div style={{fontSize:30,lineHeight:1.15,fontWeight:300,fontFamily:C.P}}>Practise before you're <span style={{fontWeight:500,color:acc}}>in the meeting</span>.</div><div style={{fontSize:15,fontWeight:300,fontFamily:C.P,color:T.ink2,marginTop:8}}>Pitch a bottle to {B.venue.name}'s buyer, played by Vinny from their own list. Or learn any wine in the catalogue in two minutes.</div></div>
    <_SCard feat title="Play the buyer" right={`${can.length} bottle${can.length===1?'':'s'} to pitch`} style={{marginBottom:18}} testid="seller-buyer-list">
      <div style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginBottom:4}}>They'll push back the way a buyer does. You get {SellerPractice.TURNS} replies, then a mark and a line you could have said.</div>
      {can.map((f,k)=>{ const r=SellerPractice.result(f.item.id); return <div key={f.item.id} data-testid="seller-buyer-row" style={{...row,borderTop:`1px solid ${_sLine}`}}>
        <span style={{fontSize:13,fontWeight:600,fontFamily:C.P,color:_sFit(f.score),width:24}}>{f.score}</span>
        <div style={{flex:1,minWidth:220}}><div style={{fontSize:16,fontWeight:500,fontFamily:C.P,color:T.ink}}>{SellerCatalogue.label(f.item)}</div><div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:2}}>{f.pitch.primary?f.pitch.primary.title:''}</div></div>
        {r&&<span data-cap data-testid="seller-buyer-best" style={{..._sCaps,color:r.best>=0.75?'#6FD79C':r.best>=0.4?'#F2B84B':'#F58B7C'}}>Best {Math.round(r.best*100)}% · {r.n} go{r.n===1?'':'es'}</span>}
        <TeamBtn small primary onClick={()=>start({kind:'buyer',id:f.item.id,n:r?r.n:0})} testid="seller-buyer-start">{r?'Pitch it again':'Pitch it'}</TeamBtn></div>; })}
      {!can.length&&<div style={{fontSize:14,fontFamily:C.P,color:'#F2B84B',lineHeight:1.5}}>The buyer answers from the brief, and no pitch has been written for this prospect yet. <span role="button" onClick={()=>go('brief')} style={{textDecoration:'underline',cursor:'pointer'}}>Have Vinny write it on the Brief.</span></div>}
    </_SCard>
    <_SCard title="Know the wines" right={`${learned} of ${rows.length} learned`} testid="seller-learn-list">
      <div style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginBottom:10}}>What it is, where it's from, what it tastes of and what it costs them. Works for any wine in the catalogue, a new listing or one you've carried for years.{mine.length?` ${mine.filter(r=>r.done).length} of this visit's ${mine.length} learned.`:''}</div>
      <div style={{display:'flex',gap:8,flexWrap:'wrap',marginBottom:6}}>{SellerLearn.FILTERS.map(([k,l,t])=><_SPill key={k} on={flt===k} onClick={()=>{ setFlt(k); setAll(false); }} testid={'seller-learn-f-'+k}>{l} · {rows.filter(t).length}</_SPill>)}</div>
      {(all?shown:shown.slice(0,10)).map(r=><div key={r.id} data-testid="seller-learn-row" style={{...row,borderTop:`1px solid ${_sLine}`}}>
        <div style={{flex:1,minWidth:220}}><span role="button" onClick={()=>open(r.id)} style={{fontSize:15,fontWeight:500,fontFamily:C.P,color:T.ink,cursor:'pointer'}}>{r.name}</span>{r.visit&&<span style={{marginLeft:10}}><_STag text="This visit" tone={acc}/></span>}<div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:2}}>{SellerMatch.placeLine(r.item)}</div></div>
        <span data-cap style={{..._sCaps,color:r.done?'#6FD79C':r.right?'#F2B84B':T.mid}}>{r.done?'Learned':`${r.right} of ${r.of}`}</span>
        <TeamBtn small primary={!r.done} onClick={()=>start({kind:'learn',id:r.id})} testid="seller-learn-start">{r.done?'Again':r.started?'Carry on':'Learn it'}</TeamBtn></div>)}
      {!shown.length&&<div style={{fontSize:14,fontFamily:C.P,color:T.mid,padding:'10px 0'}}>Nothing here.</div>}
      {shown.length>10&&!all&&<div style={{borderTop:`1px solid ${_sLine}`,paddingTop:12}}><TeamBtn small onClick={()=>setAll(true)} testid="seller-learn-more">Show all {shown.length}</TeamBtn></div>}
    </_SCard></div>; }
function _SBack({back,label}){ const T=useTheme(); return <div role="button" tabIndex={0} data-testid="seller-practise-back" onClick={back} onKeyDown={e=>{ if(e.key==='Enter') back(); }} style={{..._sCaps,color:T.mid,cursor:'pointer',marginBottom:14,display:'inline-block'}}>← {label||'Practise'}</div>; }
function SellerBuyerPlay({f,B,n,back,again}){ const T=useTheme(), acc=_sAcc(), P=SellerPractice, [log,setLog]=React.useState(()=>[{who:'buyer',text:P.opener(f,n)}]), [text,setText]=React.useState(''), [busy,setBusy]=React.useState(false), [err,setErr]=React.useState(null), [mark,setMark]=React.useState(null), end=React.useRef(null);
  const said=log.filter(x=>x.who==='rep').length, left=P.TURNS-said;
  React.useEffect(()=>{ try{ end.current&&end.current.scrollIntoView({block:'nearest'}); }catch(e){} },[log.length,busy,!!mark]);
  const send=()=>{ const t=text.trim(); if(!t||busy||mark) return; const next=[...log,{who:'rep',text:t.slice(0,P.MAX)}]; setLog(next); setText(''); setBusy(true); setErr(null);
    P.reply(f,B,next).then(r=>{ setLog(l=>[...l,{who:'buyer',text:r.buyer}]); if(r.done) setMark(r.mark); }).catch(e=>{ setErr((e&&e.message)||'The buyer couldn\'t answer just now.'); setLog(log); setText(t); }).finally(()=>setBusy(false)); };
  const tone=mark?(mark.verdict==='strong'?'#6FD79C':mark.verdict==='partly'?'#F2B84B':'#F58B7C'):acc, bub=who=>({maxWidth:'82%',padding:'11px 14px',fontSize:15,fontFamily:C.P,lineHeight:1.5,color:T.ink,border:`1px solid ${who==='rep'?_alpha(acc,0.5):_sLine}`,background:who==='rep'?_alpha(acc,0.08):'rgba(255,255,255,0.03)',alignSelf:who==='rep'?'flex-end':'flex-start'});
  return <div data-testid="seller-buyer-play" style={{maxWidth:820,margin:'0 auto'}}>
    <_SBack back={back}/>
    <div style={{fontSize:26,lineHeight:1.2,fontWeight:300,fontFamily:C.P}}>Pitch <span style={{fontWeight:500,color:acc}}>{SellerCatalogue.label(f.item)}</span> to {B.venue.name}'s buyer.</div>
    <div style={{fontSize:14,fontFamily:C.P,color:T.mid,marginTop:6,marginBottom:16}}>{mark?'That\'s the meeting.':`${left} ${left===1?'reply':'replies'} left. Say it as you would across the table.`}</div>
    <div style={{display:'flex',flexDirection:'column',gap:10}}>{log.map((x,k)=><div key={k} data-testid={'seller-buyer-'+x.who} style={bub(x.who)}><div style={{..._sCaps,fontSize:'11px',color:x.who==='rep'?acc:T.mid,marginBottom:4}}>{x.who==='rep'?'You':'The buyer'}</div>{x.text}</div>)}
      {busy&&<div data-testid="seller-buyer-wait" style={{...bub('buyer'),color:T.mid}}>…</div>}</div>
    {err&&<div data-testid="seller-buyer-error" style={{fontSize:14,fontFamily:C.P,color:'#F58B7C',marginTop:10}}>{err}</div>}
    {!mark&&<div style={{marginTop:14}}><textarea data-testid="seller-buyer-box" value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)) send(); }} rows={3} disabled={busy} placeholder="What you'd say to them" style={{..._sField,fontSize:'15px',lineHeight:1.5,resize:'vertical'}}/>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,marginTop:8,flexWrap:'wrap'}}><span style={{fontSize:13,fontFamily:C.P,color:T.mid}}>The brief has what to say. Try it without looking first.</span><TeamBtn primary disabled={busy||!text.trim()} onClick={send} testid="seller-buyer-send">Say it</TeamBtn></div></div>}
    {mark&&<div data-testid="seller-buyer-mark" style={{border:`1px solid ${_alpha(tone,0.55)}`,background:_alpha(tone,0.07),padding:'18px 20px',marginTop:18}}>
      <div style={{display:'flex',gap:14,alignItems:'baseline',flexWrap:'wrap'}}><span style={{fontSize:30,fontWeight:300,fontFamily:C.P,color:tone}}>{Math.round(mark.score*100)}%</span><span data-testid="seller-buyer-verdict" style={{fontSize:18,fontWeight:500,fontFamily:C.P,color:T.ink}}>{P.WORD[mark.verdict]}</span></div>
      {mark.good&&<div style={{marginTop:12}}><div style={{..._sCaps,color:'#6FD79C'}}>What worked</div><div style={{fontSize:15,fontFamily:C.P,color:T.ink,lineHeight:1.5,marginTop:3}}>{mark.good}</div></div>}
      {mark.missing&&<div style={{marginTop:12}}><div style={{..._sCaps,color:'#F2B84B'}}>What was missing</div><div style={{fontSize:15,fontFamily:C.P,color:T.ink,lineHeight:1.5,marginTop:3}}>{mark.missing}</div></div>}
      {mark.better&&<div style={{marginTop:12}}><div style={{..._sCaps,color:T.mid}}>You could have said</div><div data-testid="seller-buyer-better" style={{fontSize:15,fontFamily:C.P,color:T.ink,lineHeight:1.5,marginTop:3,fontWeight:500}}>{mark.better}</div></div>}
      <div style={{display:'flex',gap:10,marginTop:16,flexWrap:'wrap'}}><TeamBtn primary onClick={again} testid="seller-buyer-again">Pitch it again</TeamBtn><TeamBtn onClick={back}>Another bottle</TeamBtn></div></div>}
    <div ref={end}/>
  </div>; }
function SellerLesson({item,back,pitch}){ const T=useTheme(), acc=_sAcc(), L=SellerLearn, i=item, qs=React.useMemo(()=>L.questions(i),[i.id]), [step,setStep]=React.useState(-1), [go]=React.useState(()=>(L._all()[i.id]||{}).goes||0), [pick,setPick]=React.useState(null), [score,setScore]=React.useState(0), talk=SellerMatch.talk(i).slice(0,4), M=(n,d)=>SellerCatalogue.money(n,d);
  const q=qs[step], opts=q?L.deal(i,q,go):[], choose=o=>{ if(pick!=null) return; const ok=o===q.right; setPick(o); L.record(i.id,q.k,ok); if(ok) setScore(s=>s+1); }, next=()=>{ setPick(null); setStep(s=>s+1); };
  const begin=()=>{ L.went(i.id); setScore(0); setPick(null); setStep(0); }, st=L.state(i);
  return <div data-testid="seller-lesson" style={{maxWidth:820,margin:'0 auto'}}>
    <_SBack back={back}/>
    <div style={{fontSize:26,lineHeight:1.2,fontWeight:300,fontFamily:C.P}}><span style={{fontWeight:500,color:acc}}>{SellerCatalogue.label(i)}</span>{SellerCatalogue.format(i)?` · ${SellerCatalogue.format(i)}`:''}</div>
    <div style={{fontSize:14,fontFamily:C.P,color:T.mid,marginTop:6,marginBottom:16}}>{SellerMatch.placeLine(i)}</div>
    {step<0&&<><_SCard title="What to know" style={{marginBottom:18}} testid="seller-lesson-know">
        <div style={{fontSize:17,fontFamily:C.P,color:T.ink,lineHeight:1.5,fontWeight:500}}>{SellerMatch.about(i)}</div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))',gap:12,marginTop:14}}>
          <_STile label="Made from" value={(i.grapes||[]).slice(0,3).join(', ')||'Not on the sheet'}/><_STile label="Costs them" value={M(i.price,2)} note={`Case of ${i.ucs}: ${M(SellerCatalogue.caseCost(i),2)}`}/></div>
        {talk.map((t,k)=><div key={k} style={{marginTop:14}}><div style={{..._sCaps,color:T.mid}}>{t.label}</div><div style={{fontSize:15,fontFamily:C.P,color:T.ink2,lineHeight:1.55,marginTop:3}}>{t.text}</div></div>)}
      </_SCard>
      <SellerStoryCard item={i}/>
      <div style={{display:'flex',gap:12,alignItems:'center',flexWrap:'wrap'}}><TeamBtn primary onClick={begin} testid="seller-lesson-begin">{st.done?'Go through the questions again':`${qs.length} questions`}</TeamBtn><span style={{fontSize:13,fontFamily:C.P,color:T.mid}}>{st.done?'You have this one.':st.right?`${st.right} of ${st.of} right so far.`:'About a minute.'}</span></div></>}
    {q&&<_SCard title={`Question ${step+1} of ${qs.length}`} testid="seller-lesson-q">
      <div data-testid="seller-lesson-ask" style={{fontSize:20,fontWeight:400,fontFamily:C.P,color:T.ink,lineHeight:1.35,marginBottom:14}}>{q.ask}</div>
      <div style={{display:'flex',flexDirection:'column',gap:8}}>{opts.map(o=>{ const right=o===q.right, mine=pick===o, col=pick==null?'rgba(255,255,255,0.2)':right?'#6FD79C':mine?'#F58B7C':'rgba(255,255,255,0.1)'; return <div key={o} role="button" tabIndex={0} data-testid="seller-lesson-opt" data-right={right?'1':'0'} onClick={()=>choose(o)} onKeyDown={e=>{ if(e.key==='Enter') choose(o); }} style={{border:`1px solid ${col}`,background:pick!=null&&right?'rgba(111,215,156,0.1)':pick!=null&&mine?'rgba(245,139,124,0.1)':'transparent',padding:'12px 14px',fontSize:15,fontFamily:C.P,color:pick!=null&&!right&&!mine?T.mid:T.ink,lineHeight:1.45,cursor:pick==null?'pointer':'default'}}>{o}</div>; })}</div>
      {pick!=null&&<div style={{marginTop:14}}><div data-testid="seller-lesson-verdict" style={{fontSize:16,fontWeight:500,fontFamily:C.P,color:pick===q.right?'#6FD79C':'#F58B7C'}}>{pick===q.right?'Right.':'Not quite.'}</div>{q.why&&<div style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginTop:4}}>{q.why}</div>}
        <div style={{marginTop:12}}><TeamBtn primary onClick={next} testid="seller-lesson-next">{step+1<qs.length?'Next':'See how you did'}</TeamBtn></div></div>}
    </_SCard>}
    {step>=qs.length&&<_SCard feat title="How you did" testid="seller-lesson-done">
      <div style={{fontSize:26,fontWeight:300,fontFamily:C.P,color:score===qs.length?'#6FD79C':T.ink}}>{score} of {qs.length}</div>
      <div data-testid="seller-lesson-state" style={{fontSize:15,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginTop:6}}>{st.done?'Learned: you have got every question right at least once.':`${st.of-st.right} still to get right. Another go asks them again in a new order.`}</div>
      <div style={{display:'flex',gap:10,marginTop:16,flexWrap:'wrap'}}>{!st.done&&<TeamBtn primary onClick={()=>setStep(-1)} testid="seller-lesson-retry">Read it again</TeamBtn>}{pitch&&<TeamBtn primary={st.done} onClick={pitch} testid="seller-lesson-pitch">Now pitch it to the buyer</TeamBtn>}<TeamBtn onClick={back}>Another wine</TeamBtn></div></_SCard>}
  </div>; }

/* ---- beyond the wine: where our spirits (and beer) fit their bar ---- */
function SellerBarCard({open}){ const T=useTheme(), acc=_sAcc(), S=SellerBar.summary(), rows=SellerBar.rows(), beer=SellerBar.beer(), [all,setAll]=React.useState(false), [st,setSt]=React.useState({err:null,note:null}), todo=SellerBar.unwritten().length, busy=SellerBar.writing(),
    write=()=>{ setSt({err:null,note:null}); SellerBar.write().then(r=>setSt({err:null,note:r.dropped.length?`${r.written} written; ${r.dropped.length} didn't pass the checks and can be tried again.`:null})).catch(e=>setSt({err:(e&&e.message)||"Vinny couldn't write those just now.",note:null})); }, tone={ours:'#D4A84B',missing:'#6FD79C',cocktail:'#F2B84B',swap:'#9CC9F5',unread:'#8C8C92'};
  if(!rows.length&&!beer) return null; const shown=all?rows:rows.slice(0,5);
  return <_SCard fold title="Beyond the wine" summary={S.read?`${S.spirits} spirits and ${S.beers} beers on their list · ${S.places} of our ${S.ours} with a clear place`:`${S.ours} spirits of ours · their bar hasn't been read`} right={`${S.ours} of ours`} testid="seller-beyond">
    <div data-testid="seller-beyond-read" style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginBottom:6}}>{S.read?`Their list has ${S.spirits} spirit${S.spirits===1?'':'s'} across ${S.cats} categor${S.cats===1?'y':'ies'}${S.beers?` and ${S.beers} beer${S.beers===1?'':'s'}`:''}.${S.mine?` ${S.mine} of ours ${S.mine===1?'is':'are'} on it already.`:''} Wine earns the meeting; these ride on it.`:'Their spirits and beer haven\'t been read, so only what their cocktails use can be said. Add their drinks list to the prospect to see the rest.'}</div>
    {shown.map((r,k)=><div key={r.id} data-testid="seller-beyond-row" data-kind={r.kind} style={{padding:'12px 0',borderTop:`1px solid ${_sLine}`}}>
      <div style={{display:'flex',gap:10,alignItems:'baseline',flexWrap:'wrap'}}><span role="button" onClick={()=>open(r.id)} style={{fontSize:15,fontWeight:500,fontFamily:C.P,color:T.ink,cursor:'pointer'}}>{r.name}</span><_STag text={r.cat}/><_STag text={SellerBar.LABEL[r.kind]} tone={tone[r.kind]}/></div>
      {r.fact&&<div data-testid="seller-beyond-fact" style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginTop:5}}>{r.fact}</div>}
      {SellerBar.lineFor(r)&&<div data-testid="seller-beyond-say" style={{fontSize:15,fontWeight:500,fontFamily:C.P,color:T.ink,lineHeight:1.5,marginTop:7,paddingLeft:10,borderLeft:`3px solid ${acc}`}}>{SellerBar.lineFor(r)}</div>}
      <div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:3}}>{r.cost} a bottle{r.pourLine?` · ${r.pourLine}`:''}{r.sizes&&r.sizes.length?` · also in ${r.sizes.join(', ')}`:''}</div></div>)}
    {(rows.length>5&&!all||todo>0||busy||st.err||st.note)&&<div style={{borderTop:`1px solid ${_sLine}`,paddingTop:10,display:'flex',gap:10,alignItems:'center',flexWrap:'wrap'}}>
      {rows.length>5&&!all&&<TeamBtn small onClick={()=>setAll(true)}>Show all {rows.length}</TeamBtn>}
      {(todo>0||busy)&&<TeamBtn small primary disabled={busy} onClick={write} testid="seller-beyond-write">{busy?'Vinny is writing…':`Have Vinny write what to say · ${todo}`}</TeamBtn>}
      {st.err&&<span data-testid="seller-beyond-error" style={{fontSize:13,fontFamily:C.P,color:'#F58B7C'}}>{st.err}</span>}{st.note&&<span style={{fontSize:13,fontFamily:C.P,color:T.mid}}>{st.note}</span>}</div>}
    {beer&&<div data-testid="seller-beyond-beer" style={{borderTop:`1px solid ${_sLine}`,marginTop:4,paddingTop:12}}>
      <div style={{..._sCaps,color:T.mid}}>Their beer</div>
      <div style={{fontSize:14,fontFamily:C.P,color:T.ink,lineHeight:1.5,marginTop:4}}>{beer.n} beer{beer.n===1?'':'s'}{beer.draft?`, ${beer.draft} on draft`:''}{beer.breweries?`, from ${beer.breweries} brewer${beer.breweries===1?'y':'ies'}`:''}.{beer.ours?beer.notes.map(n=>' '+n).join(''):''}</div>
      {!beer.ours&&<div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:3}}>This catalogue carries no beer, so there is nothing to put against it.</div>}</div>}
  </_SCard>; }

/* ---- on a phone: the meeting in one column ---- */
/* A rep on a phone is minutes from the meeting (docs/seller.md "On a phone"), so the phone opens here and not on the
   Brief: what to know about their list, the openings, then each shortlisted bottle with its prices, the one thing to
   say and what to pour it with. It is the cheat sheet's content as cards, and draws nothing the sheet doesn't hold. */
function SellerMeeting({B,open,go}){ const T=useTheme(), acc=_sAcc(), M=n=>TeamData.money(Math.round(n)), can=B.openings.filter(o=>o.wines.length).slice().sort((a,b)=>b.wines[0].score-a.wines[0].score||b.pts-a.pts);
  const [at,setAt]=React.useState(null), [why,setWhy]=React.useState(null), [all,setAll]=React.useState(false), [,bump]=React.useState(0), short=new Set(B.shortlist.map(f=>f.item.id)), pods=SellerPod.can(B), pod=SellerPod.state();
  React.useEffect(()=>{ const h=()=>bump(n=>n+1); window.addEventListener('vinterest:seller-pod',h); return ()=>window.removeEventListener('vinterest:seller-pod',h); },[]);
  const gl=TeamBuyer.wines().filter(TeamData.byGlass).map(w=>SellerMatch._m(w.glass)).filter(Boolean), bt=TeamBuyer.wines().map(w=>SellerMatch._m(w.bottle)).filter(Boolean), writing=SellerVinny.writing(), unwritten=B.shortlist.filter(f=>!f.pitch.written).length;
  const line={fontSize:15,fontFamily:C.P,color:T.ink2,lineHeight:1.55}, cap={..._sCaps,fontSize:'11px',color:T.mid};
  return <div data-testid="seller-meeting">
    <div style={{fontSize:24,lineHeight:1.2,fontWeight:300,fontFamily:C.P}}>Before you walk into <span style={{fontWeight:500,color:acc}}>{B.venue.name}</span>.</div>
    {(writing||unwritten>0)&&<div data-testid="seller-meeting-writing" style={{fontSize:14,fontFamily:C.P,color:writing?acc:'#F2B84B',marginTop:8,lineHeight:1.5}}>{writing?'Vinny is writing the pitches… a minute or two.':`${unwritten} of ${B.shortlist.length} bottles ${unwritten===1?'has':'have'} no pitch yet. Have Vinny write ${unwritten===1?'it':'them'} on the Shortlist.`}</div>}
    <_SCard title="Their list" style={{marginTop:16}} testid="seller-meeting-list">
      <div style={line}>{TeamBuyer.wines().length} wines{gl.length?`, ${gl.length} by the glass (${M(Math.min(...gl))} to ${M(Math.max(...gl))})`:''}{bt.length?`; bottles from ${M(Math.min(...bt))}`:''}.</div>
      <div style={{...line,marginTop:6}}>About {B.multiple.low.toFixed(1)}× on a {SellerCatalogue.money(20)} bottle and {B.multiple.high.toFixed(1)}× on a {SellerCatalogue.money(100)} one; a glass is the bottle ÷ {B.glassRatio.toFixed(1)}.</div>
    </_SCard>
    <SellerUnread style={{margin:'14px 0 0'}}/>
    <SellerCarry B={B} open={open} style={{marginTop:14}}/>
    <SellerDNACard B={B} phone style={{marginTop:14}}/>
    {can.length>0&&<_SCard title="What it leaves open" right={`${can.length}`} style={{marginTop:14}} testid="seller-meeting-open">
      <div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginBottom:4}}>Best fit first. Tap one for what to say and what we'd bring.</div>
      {(all?can:can.slice(0,5)).map((o,k)=>{ const on=at===o.k, top=o.wines[0]; return <div key={o.k} data-testid="seller-meeting-opening" data-k={o.k} data-fit={top.score} style={{borderTop:k?`1px solid ${_sLine}`:'none'}}>
        <div role="button" tabIndex={0} aria-expanded={on} data-testid="seller-meeting-opening-head" onClick={()=>setAt(on?null:o.k)} onKeyDown={e=>{ if(e.key==='Enter') setAt(on?null:o.k); }} style={{display:'flex',gap:12,alignItems:'center',padding:'11px 0',minHeight:38,cursor:'pointer'}}>
          <span style={{fontSize:15,fontWeight:500,fontFamily:C.P,color:_sFit(top.score),minWidth:24}}>{top.score}</span>
          <span style={{...line,color:T.ink,flex:1,minWidth:0}}>{o.title}</span>
          <span style={{display:'inline-flex',transform:on?'rotate(180deg)':'none'}}>{_sChev(false,acc)}</span></div>
        {on&&<div data-testid="seller-meeting-opening-brief" style={{padding:'0 0 14px'}}>
          <div style={{padding:'10px 12px',borderLeft:`3px solid ${acc}`,background:_alpha(acc,0.07),fontSize:15,fontFamily:C.P,color:T.ink,lineHeight:1.5}}>{o.fact}</div><_SNote text={o.note}/>
          {o.facts.filter(x=>x.label!=='We have').map((x,j)=><div key={j} style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginTop:8}}><span style={{color:T.mid}}>{x.label}: </span>{x.text}</div>)}
          <div data-cap style={{...cap,margin:'12px 0 2px'}}>What we'd bring · {o.wines.length}</div>
          {o.wines.slice(0,3).map(f=><div key={f.item.id} role="button" tabIndex={0} data-testid="seller-meeting-answer" data-id={f.item.id} onClick={()=>short.has(f.item.id)?go('shortlist',f.item.id):open(f.item.id)} onKeyDown={e=>{ if(e.key==='Enter') short.has(f.item.id)?go('shortlist',f.item.id):open(f.item.id); }} style={{display:'flex',gap:10,alignItems:'center',padding:'9px 0',minHeight:38,cursor:'pointer'}}>
            <span style={{fontSize:14,fontWeight:500,fontFamily:C.P,color:_sFit(f.score),minWidth:24}}>{f.score}</span>
            <span style={{flex:1,minWidth:0,fontSize:15,fontFamily:C.P,color:T.ink,lineHeight:1.35}}>{_sName(f.item)}</span>
            <span data-cap style={{..._sCaps,fontSize:'11px',color:acc,whiteSpace:'nowrap'}}>{short.has(f.item.id)?'Pitch →':'Card →'}</span></div>)}
        </div>}</div>; })}
      {can.length>5&&<div role="button" tabIndex={0} data-testid="seller-meeting-open-all" onClick={()=>setAll(v=>!v)} onKeyDown={e=>{ if(e.key==='Enter') setAll(v=>!v); }} style={{..._sCaps,color:acc,padding:'13px 0 6px',cursor:'pointer',borderTop:`1px solid ${_sLine}`}}>{all?'Show the first five':`Show all ${can.length}`}</div>}
    </_SCard>}
    {pods.length>0&&<div data-testid="seller-pod-card" style={{marginTop:14,border:`1px solid ${_alpha(acc,0.45)}`,background:_alpha(acc,0.06),padding:'14px 14px'}}>
      <div data-cap style={{..._sCaps,color:acc}}>Podglass</div>
      <div style={{...line,color:T.ink,marginTop:5}}>Listen to the pitch, a bottle at a time: what to say, why it sells, the dish and what they'll say back.</div>
      <div style={{display:'flex',gap:12,alignItems:'center',flexWrap:'wrap',marginTop:11}}><TeamBtn small primary solid onClick={()=>SellerPod.play(B)} testid="seller-pod-all">▶ Play all {pods.length}</TeamBtn><span style={{fontSize:13,fontFamily:C.P,color:T.mid}}>{SellerPod.lengthAll(B)}</span></div>
    </div>}
    <div data-cap style={{...cap,margin:'22px 0 10px'}}>The bottles · {B.shortlist.length}</div>
    <div style={{display:'flex',flexDirection:'column',gap:12}}>{B.shortlist.map(f=>{ const i=f.item, sweet=['sweet','fortified'].includes(f.shape.kind), ds=f.pitch.pairings.slice(0,3).map(x=>x.dish.name);
      return <div key={i.id} data-testid="seller-meeting-bottle" data-id={i.id} style={{border:`1px solid ${_sLine}`,background:'rgba(255,255,255,0.025)',padding:'14px 14px 6px',..._sRule(T,i.type)}}>
        <div style={{display:'flex',gap:12,alignItems:'flex-start'}}><_SScore f={f} small onTap={()=>setWhy(why===i.id?null:i.id)} on={why===i.id}/>
          <div role="button" onClick={()=>open(i.id)} style={{flex:1,minWidth:0,cursor:'pointer',paddingTop:4}}><div style={{fontSize:17,fontFamily:C.P,color:T.ink,lineHeight:1.25}}>{_sName(i)}</div><div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:2}}>{SellerMatch.placeLine(i)}</div></div></div>
        {why===i.id&&<_SWhy f={f}/>}
        <div data-testid="seller-meeting-price" style={{fontSize:14,fontFamily:C.P,color:T.ink,marginTop:10,lineHeight:1.5}}>{SellerCatalogue.money(i.price,2)} to them · {sweet?`${SellerCatalogue.money(f.pitch.maths.pourCost,2)} a ${SellerMarket.get().pour.label} pour`:`about ${M(f.landing.bottle)} on their list${f.landing.glass?`, ${M(f.landing.glass)} a glass`:''}`}</div>
        {f.pitch.say&&<div data-testid="seller-meeting-say" style={{margin:'10px 0 0',padding:'10px 12px',borderLeft:`3px solid ${acc}`,background:_alpha(acc,0.07),fontSize:16,fontFamily:C.P,color:T.ink,lineHeight:1.5}}>{f.pitch.say}</div>}
        {SellerMatch.serve(i).length>0&&<div data-testid="seller-meeting-serve" style={{fontSize:14,fontFamily:C.P,color:T.ink2,marginTop:10,lineHeight:1.5}}>{SellerMatch.serve(i).join(' · ')}</div>}
        {ds.length>0&&<div style={{fontSize:14,fontFamily:C.P,color:T.ink2,marginTop:10,lineHeight:1.5}}><span style={{color:T.mid}}>Pour it with </span>{ds.join(', ')}{f.pitch.pairings.length>3?` and ${f.pitch.pairings.length-3} more`:''}</div>}
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12}}>
          <div role="button" tabIndex={0} data-testid="seller-meeting-pitch" onClick={()=>go('shortlist',i.id)} onKeyDown={e=>{ if(e.key==='Enter') go('shortlist',i.id); }} style={{..._sCaps,color:acc,padding:'14px 0 12px',cursor:'pointer'}}>Full pitch →</div>
          {f.pitch.written&&f.pitch.say&&<div role="button" tabIndex={0} data-testid="seller-pod-play" aria-label={`Listen to ${_sName(i)}`} onClick={()=>pod.id===i.id&&pod.playing?SellerPod.pause():SellerPod.play(B,i.id)} onKeyDown={e=>{ if(e.key==='Enter') SellerPod.play(B,i.id); }} style={{..._sCaps,color:pod.id===i.id?inkOn(acc):acc,background:pod.id===i.id?acc:'transparent',border:`1px solid ${_alpha(acc,0.6)}`,padding:'9px 12px',cursor:'pointer',whiteSpace:'nowrap'}}>{pod.id===i.id&&pod.playing?'❚❚ Playing':`▶ Listen · ${SellerPod.mins(f,B)}`}</div>}
        </div>
      </div>; })}</div>
    {!B.shortlist.length&&<div style={line}>Nothing on the shortlist yet. Add a bottle on the Shortlist.</div>}
  </div>; }

/* Podglass's player: a bar at the foot of the phone while something is queued, on whichever of the four screens. It
   says which bottle and which part is playing and steps a part at a time; the words being said show above it. */
function SellerPodBar({B}){ const T=useTheme(), acc=_sAcc(), [,bump]=React.useState(0), [words,setWords]=React.useState(false);
  React.useEffect(()=>{ const h=()=>bump(n=>n+1); window.addEventListener('vinterest:seller-pod',h); return ()=>window.removeEventListener('vinterest:seller-pod',h); },[]);
  React.useEffect(()=>()=>SellerPod.close(),[]);
  const s=SellerPod.state(); if(!s.open) return null;
  const btn=(label,tid,fn,big)=><div role="button" tabIndex={0} aria-label={label} data-testid={tid} onClick={fn} onKeyDown={e=>{ if(e.key==='Enter') fn(); }} style={{width:big?46:40,height:big?46:40,flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',border:`1px solid ${big?acc:'rgba(255,255,255,0.22)'}`,background:big?acc:'transparent',color:big?inkOn(acc):T.ink,fontSize:big?'17px':'14px',fontFamily:C.P,cursor:'pointer'}}>{{Back:'◀◀',Next:'▶▶',Pause:'❚❚',Play:'▶',Close:'×'}[label]}</div>;
  return <div data-testid="seller-pod-bar" data-playing={s.playing?'1':'0'} role="region" aria-label="Podglass" style={{flexShrink:0,borderTop:`1px solid ${_alpha(acc,0.5)}`,background:'#0c0c0d',padding:'10px 14px calc(env(safe-area-inset-bottom) + 10px)'}}>
    {words&&<div data-testid="seller-pod-words" style={{fontSize:15,fontFamily:C.P,color:T.ink,lineHeight:1.5,maxHeight:150,overflowY:'auto',paddingBottom:10}}>{s.text}</div>}
    <div style={{display:'flex',gap:3,marginBottom:9}}>{Array.from({length:s.lines}).map((_,k)=><span key={k} style={{flex:1,height:3,background:k<s.line?acc:k===s.line?_alpha(acc,s.playing?0.75:0.45):'rgba(255,255,255,0.16)'}}/>)}</div>
    <div style={{display:'flex',gap:8,alignItems:'center'}}>
      <div role="button" tabIndex={0} data-testid="seller-pod-now" aria-expanded={words} onClick={()=>setWords(v=>!v)} onKeyDown={e=>{ if(e.key==='Enter') setWords(v=>!v); }} style={{flex:1,minWidth:0,cursor:'pointer'}}>
        <div data-cap style={{..._sCaps,fontSize:'10px',color:acc,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>Podglass{s.bottles>1?` · ${s.bottle+1} of ${s.bottles}`:''} · {s.label}</div>
        <div style={{fontSize:14,fontFamily:C.P,color:T.ink,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',marginTop:2}}>{s.name}</div></div>
      {btn('Back','seller-pod-back',()=>SellerPod.step(B,-1))}{btn(s.playing?'Pause':'Play','seller-pod-toggle',()=>SellerPod.toggle(B),true)}{btn('Next','seller-pod-next',()=>SellerPod.step(B,1))}{btn('Close','seller-pod-close',()=>SellerPod.close())}
    </div></div>; }

/* What the prospect already carries of ours: its own section at the head of the Brief (and the phone's Meeting), shown
   only when there is something in it, since walking in without knowing it is the one mistake a rep can't make. Wines
   from SellerMatch.ours (their price, ours, and the multiple that isn't an estimate, with what else that house makes),
   spirits from SellerBar.carried. Each opens its card. No bottle pictures: the Brief loads nothing from another host. */
function SellerCarry({B,open,style}){ const T=useTheme(), acc=_sAcc(), phone=useLayoutSize()==='phone', [shut,setShut]=_sFold('carry',false), spirits=SellerBar.carried(), n=B.ours.length+spirits.length; if(!n) return null;
  const A=x=>SellerCatalogue.money(x,2), M=x=>TeamData.money(Math.round(x)), cap={..._sCaps,fontSize:'10px',color:T.mid};
  const fig=(label,value,strong)=><div style={{minWidth:0}}><div style={cap}>{label}</div><div style={{fontSize:16,fontWeight:strong?500:400,fontFamily:C.P,color:strong?acc:T.ink,marginTop:2,whiteSpace:'nowrap'}}>{value}</div></div>;
  const card=(key,item,kind,col,title,sub,figs,foot)=><div key={key} data-testid="seller-carry-item" data-id={item.id} style={{border:`1px solid ${_sLine}`,borderLeft:`3px solid ${col}`,background:'rgba(0,0,0,0.35)',padding:'14px 16px',minWidth:0}}>
    <div style={{display:'flex',gap:14,alignItems:'flex-start'}}>
      <div style={{flex:1,minWidth:0}}><div style={{...cap,color:col}}>{kind}</div>
        <div role="button" tabIndex={0} onClick={()=>open(item.id)} onKeyDown={e=>{ if(e.key==='Enter') open(item.id); }} style={{fontSize:16,fontWeight:500,fontFamily:C.P,color:T.ink,cursor:'pointer',marginTop:3,lineHeight:1.3}}>{title}</div>
        {sub&&<div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:3,lineHeight:1.4}}>{sub}</div>}</div></div>
    <div style={{display:'flex',gap:'8px 22px',flexWrap:'wrap',marginTop:12}}>{figs}</div>
    {foot}</div>;
  const parts=[B.ours.length&&`${B.ours.length} wine${B.ours.length===1?'':'s'}`,spirits.length&&`${spirits.length} spirit${spirits.length===1?'':'s'}`].filter(Boolean).join(' · ');
  return <div data-testid="seller-ours" style={{border:`1px solid ${_alpha(acc,0.45)}`,background:_alpha(acc,0.06),padding:phone?'16px 14px':'20px 22px',marginBottom:16,...style}}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:12,flexWrap:'wrap'}}>
      <div style={{minWidth:0}}><_SFoldTitle shut={shut} toggle={setShut} col={acc}>Already carrying</_SFoldTitle>
        {!shut&&<div style={{fontSize:phone?19:22,fontWeight:300,fontFamily:C.P,lineHeight:1.25,marginTop:5}}>{B.venue.name} already carries <span style={{fontWeight:500,color:acc}}>{n} of ours</span>.</div>}</div>
      <div style={{fontSize:13,fontFamily:C.P,color:T.mid}}>{parts}</div></div>
    {shut?<_SFoldLine toggle={setShut}>{(()=>{ const names=[...B.ours.map(o=>`${TeamData.short(o.wine)} (${M(o.bottle)}, ${o.x.toFixed(1)}×)`),...spirits.map(r=>r.name)]; return names.slice(0,4).join(' · ')+(names.length>4?` · and ${names.length-4} more`:''); })()}</_SFoldLine>:<React.Fragment>
    <div style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginTop:6}}>Know these before you walk in.{B.ours.length?" Their price against ours is the one multiple here that isn't an estimate.":''}</div>
    <div style={{display:'grid',gridTemplateColumns:phone?'minmax(0,1fr)':'repeat(auto-fill,minmax(300px,1fr))',gap:12,marginTop:14}}>
      {B.ours.map(o=>card('w'+o.item.id,o.item,'Wine',_sTypeCol(T,o.item.type),TeamData.label(o.wine),SellerCatalogue.short(o.item)!==TeamData.short(o.wine)?`Ours: ${_sName(o.item)}`:null,
        <React.Fragment>{fig('On their list',M(o.bottle))}{fig('From us',A(o.item.price))}{fig('Their multiple',o.x.toFixed(1)+'×',true)}</React.Fragment>,
        !phone&&o.next.length>0&&<div style={{marginTop:12}}><div style={{...cap,marginBottom:6}}>Next from the same house</div><div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{o.next.slice(0,4).map(f=><_SWineChip key={f.item.id} f={f} onClick={()=>open(f.item.id)}/>)}</div></div>))}
      {spirits.map(r=>card('s'+r.id,r.item,'Spirit · '+r.cat,acc,r.name,r.where,
        <React.Fragment>{r.mine&&r.mine.p?fig('On their bar',M(r.mine.p)+(r.mine.size?' / '+r.mine.size:'')):null}{fig('From us',r.cost)}{r.pour&&r.pour.cost?fig('A pour costs them',A(r.pour.cost),true):null}</React.Fragment>,null))}
    </div></React.Fragment>}</div>; }

/* Whether wines on the retail shops' general list are in or out for this prospect (SellerMatch.retail): a restaurant
   that wants what the shops don't sell rules them out. Shown only where the catalogue has some. */
/* Their lists (docs/seller.md "Their lists"): the prospect's wine list, menu, cocktails, spirits and beer exactly as
   we read them, so a rep can see what came in and what didn't before trusting anything built on it. For a prospect
   the rep loaded, each list takes more files (SellerIntake.addTo): a menu that never came in, pages a reading lost. */
function _SListAdd({kind,label,empty}){ const T=useTheme(), I=SellerIntake, ref=React.useRef(null), [files,setFiles]=React.useState([]), [st,setSt]=React.useState({busy:false,step:'',err:null,done:null}), [url,setUrl]=React.useState(''), [getting,setGetting]=React.useState(false);
  const fetchUrl=()=>{ if(!url.trim()||getting||st.busy) return; setGetting(true); setSt(x=>({...x,err:null,done:null})); I.fromWeb(url,{list:'Wine list',menu:'Menu',drinks:'Drinks list'}[kind]).then(f=>{ setFiles(s=>[...s,f]); setUrl(''); }).catch(e=>setSt(x=>({...x,err:(e&&e.message)||"That address couldn't be read."}))).finally(()=>setGetting(false)); };
  const pick=picked=>Promise.all(picked.map(f=>_tReadFile(f).then(x=>I.prepare({...x,name:f.name})).catch(()=>null))).then(xs=>setFiles(s=>[...s,...xs.filter(Boolean)]));
  const ok=files.filter(f=>!f.big), words={list:'wine list',menu:'menu',drinks:'drinks list',bar:'spirits and beer'};
  const go=()=>{ if(!ok.length||st.busy) return; setSt({busy:true,step:'Starting',err:null,done:null});
    I.addTo(kind,ok,(k,d,t)=>setSt(x=>({...x,step:`Reading their ${words[k]||k}: ${d} of ${t}`}))).then(r=>{ setFiles([]); setSt({busy:false,step:'',err:null,done:r}); }).catch(e=>setSt({busy:false,step:'',err:(e&&e.message)||'The file could not be read just now.',done:null})); };
  return <div data-testid={'seller-lists-add-'+kind} style={{marginTop:14,paddingTop:12,borderTop:`1px solid ${_sLine}`}}>
    <input ref={ref} type="file" accept="application/pdf,.pdf,image/*" multiple data-testid={'seller-lists-input-'+kind} style={{display:'none'}} onChange={e=>{ pick([...e.target.files]); e.target.value=''; }}/>
    {files.map((f,i)=><div key={i} style={{display:'flex',justifyContent:'space-between',gap:10,fontSize:14,fontFamily:C.P,color:f.big?'#F2B84B':T.ink,marginBottom:6}}><span>{f.name}{f.big?' · too large to read: send it as photos or a smaller PDF':f.parts?` · ${f.parts.length} parts`:''}</span>{!st.busy&&<span role="button" aria-label={'Remove '+f.name} onClick={()=>setFiles(s=>s.filter((_,j)=>j!==i))} style={{color:T.mid,cursor:'pointer'}}>×</span>}</div>)}
    <div style={{display:'flex',gap:12,alignItems:'center',flexWrap:'wrap'}}>
      {!st.busy&&<TeamBtn onClick={()=>ref.current&&ref.current.click()} testid={'seller-lists-pick-'+kind}>{files.length?'Add another file':empty?`Add their ${label}`:`Add more of their ${label}`}</TeamBtn>}
      {ok.length>0&&!st.busy&&<TeamBtn primary solid onClick={go} testid={'seller-lists-read-'+kind}>Read and add</TeamBtn>}
      {st.busy&&<span data-testid="seller-lists-step" style={{fontSize:14,fontFamily:C.P,color:T.ink2}}>{st.step}…</span>}
      {!files.length&&!st.busy&&!st.done&&<span style={{fontSize:13,fontFamily:C.P,color:T.mid}}>A PDF, photos or a web page. What's already here is kept.</span>}
    </div>
    {!st.busy&&<div style={{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap',marginTop:10}}>
      <input data-testid={'seller-lists-url-'+kind} value={url} onChange={e=>setUrl(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter') fetchUrl(); }} placeholder={`Or paste the address of the page their ${label} is on`} aria-label={`The web address of their ${label}`} inputMode="url" autoCapitalize="none" spellCheck={false}
        style={{flex:'1 1 320px',minWidth:0,maxWidth:560,background:'rgba(255,255,255,0.04)',border:`1px solid ${_sLine}`,color:T.ink,fontFamily:C.P,fontSize:14,padding:'9px 11px',outline:'none',colorScheme:'dark'}}/>
      {url.trim()&&<TeamBtn onClick={fetchUrl} testid={'seller-lists-fetch-'+kind}>{getting?'Getting the page…':'Get the page'}</TeamBtn>}
    </div>}
    {st.err&&<div data-testid="seller-lists-error" style={{fontSize:14,fontFamily:C.P,color:'#F2B84B',marginTop:8,lineHeight:1.5}}>{st.err}</div>}
    {st.done&&<div data-testid="seller-lists-done" style={{fontSize:14,fontFamily:C.P,color:st.done.failed.length?'#F2B84B':T.ink2,marginTop:8,lineHeight:1.5}}>{st.done.added} added{st.done.rows>st.done.added?`, ${st.done.rows-st.done.added} were already here`:''}.{st.done.failed.length?` ${st.done.failed.length} part${st.done.failed.length===1?'':'s'} couldn't be read: ${st.done.failed[0].why||'the reading failed'}.`:''}</div>}
  </div>; }
function SellerLists({B}){ const T=useTheme(), acc=_sAcc(), phone=useLayoutSize()==='phone', L=SellerProspect.lists(), [q,setQ]=React.useState(''), [type,setType]=React.useState('all');
  const name=w=>[w.producer,w.name,w.vintage].filter(Boolean).join(' '), place=w=>[w.region,w.country].filter(Boolean).join(', '), n2=(n,a,b)=>`${n} ${n===1?a:(b||a+'s')}`;
  const types=[...new Set(L.wines.map(w=>w.type).filter(Boolean))], needle=q.trim().toLowerCase();
  const wines=L.wines.filter(w=>(type==='all'||w.type===type)&&(!needle||(name(w)+' '+place(w)+' '+(w.grapes||[]).join(' ')+' '+(w.section||'')).toLowerCase().includes(needle)));
  const group=(xs,key)=>{ const out=[]; xs.forEach(x=>{ const k=key(x)||''; let g=out.find(y=>y.k===k); if(!g){ g={k,rows:[]}; out.push(g); } g.rows.push(x); }); return out; };
  const glass=L.wines.filter(w=>w.glass).length, noPrice=L.wines.filter(w=>!w.glass&&!w.bottle).length, R=L.read||{};
  const th={..._sCaps,fontSize:'10px',color:T.mid,textAlign:'left',padding:'8px 10px',borderBottom:`1px solid ${_sLine}`}, td={fontSize:14,fontFamily:C.P,color:T.ink,padding:'7px 10px',borderTop:`1px solid ${_sLine}`,verticalAlign:'top'}, sec={..._sCaps,fontSize:'11px',color:acc,padding:'14px 10px 6px'};
  // What a file lost, said where its list is: a part that failed is why a list is short.
  const lost=k=>{ const r=R[k]; if(!r||!(r.failed||[]).length) return null; return <div data-testid={'seller-lists-lost-'+k} style={{fontSize:14,fontFamily:C.P,color:'#F2B84B',lineHeight:1.5,marginBottom:10}}>{r.failed.length} of {r.parts} parts of this file couldn't be read{r.failed[0].why?`: ${r.failed[0].why}`:''}. What's below is short of what they print{L.uploaded?'; add the file again to fill it in':''}.</div>; };
  const none=(what,why)=><div data-testid={'seller-lists-none-'+what} style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5}}>{why}</div>;
  const add=(kind,label,empty)=>L.uploaded?<_SListAdd kind={kind} label={label} empty={empty}/>:null;
  const menus=group(L.dishes,d=>d.menu), gap=SellerProspect.gaps();
  // A tile at the top goes to its list; one for a list that never came in goes to where it is added, and puts the cursor in the address box.
  const root=React.useRef(null), jump=(kind,card,again)=>{ const r=root.current; if(!r) return;
    // A folded card is opened first, since what's inside it isn't on the page until then.
    const fold=r.querySelector(`[data-testid="seller-lists-${card}"] [data-testid="seller-fold"][aria-expanded="false"]`); if(fold&&!again){ fold.click(); setTimeout(()=>jump(kind,card,true),60); return; }
    const q=t=>r.querySelector(`[data-testid="${t}"]`), add=q('seller-lists-add-'+kind), empty=kind==='menu'?!L.dishes.length:kind==='drinks'?(card==='bar'?!(L.spirits.length+L.beers.length):!L.cocktails.length):false, el=(empty&&add)||q('seller-lists-'+card)||add; if(!el) return;
    el.scrollIntoView({block:empty?'center':'start',behavior:window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    if(empty&&add){ add.setAttribute('data-lit','1'); setTimeout(()=>add.removeAttribute('data-lit'),2200); const u=q('seller-lists-url-'+kind); if(u) setTimeout(()=>{ try{ u.focus({preventScroll:true}); }catch(e){} },350); } };
  return <div data-testid="seller-lists" ref={root}>
    <style>{'[data-testid^="seller-lists-add-"]{transition:box-shadow .3s,background .3s}[data-testid^="seller-lists-add-"][data-lit]{box-shadow:0 0 0 2px #F2B84B;background:rgba(242,184,75,0.08)}'}</style>
    <div style={{marginBottom:20}}>
      <div style={{fontSize:phone?26:36,lineHeight:1.15,fontWeight:300,letterSpacing:'-0.015em',fontFamily:C.P}}>What we read from <span style={{fontWeight:500,color:acc}}>{L.venue.name}</span>.</div>
      <div style={{fontSize:14,fontFamily:C.P,color:T.mid,marginTop:8,lineHeight:1.5}}>Their wine list, menu and drinks as printed. Every opening, pairing and fit is worked out from these, so anything missing here is missing there.{L.at?` Read ${SellerMarket.date(L.at)}${L.added?`, added to ${SellerMarket.date(L.added)}`:''}.`:''}</div>
    </div>
    <div style={{display:'grid',gridTemplateColumns:`repeat(${phone?2:4},minmax(0,1fr))`,gap:0,marginBottom:16}}>
      <_STile testid="seller-lists-n-wines" label="Wines" value={L.wines.length} note={`${glass} by the glass${noPrice?` · ${noPrice} with no price`:''}`} onClick={()=>jump('list','wines')}/>
      <_STile testid="seller-lists-n-dishes" label="Dishes" value={L.dishes.length} note={L.dishes.length?`${n2(group(L.dishes,d=>d.section).length,'section')}${gap.dishes.length?` · ${gap.dishes.length} with no pour yet`:''}`:'No menu came in'} col={L.dishes.length?undefined:'#F2B84B'} onClick={()=>jump('menu','menu')} go={!L.dishes.length&&L.uploaded?'Add their menu':null}/>
      <_STile testid="seller-lists-n-cocktails" label="Cocktails" value={L.cocktails.length} note={L.cocktails.length?'on their drinks list':'No cocktail list came in'} onClick={()=>jump('drinks','cocktails')} go={!L.cocktails.length&&L.uploaded?'Add their drinks list':null}/>
      <_STile testid="seller-lists-n-bar" label="Spirits and beer" value={L.spirits.length+L.beers.length} note={L.spirits.length+L.beers.length?`${n2(L.spirits.length,'spirit')} · ${n2(L.beers.length,'beer')}`:'Not read'} onClick={()=>jump('drinks','bar')}/>
    </div>
    <SellerUnread/>
    <div style={{display:'grid',gap:16}}>
      <_SCard testid="seller-lists-wines" title={`Wine list · ${L.wines.length}`} fold summary={`${n2(L.wines.length,'wine')}, ${glass} by the glass · ${group(L.wines,w=>w.section).slice(0,5).map(g=>g.k).filter(Boolean).join(', ')}`}>
        {lost('list')}
        <div style={{display:'flex',gap:10,flexWrap:'wrap',alignItems:'center',marginBottom:10}}>
          <input data-testid="seller-lists-search" value={q} onChange={e=>setQ(e.target.value)} placeholder="Search their list" autoComplete="off" style={{background:'transparent',border:`1px solid ${_sLine}`,color:T.ink,padding:'8px 10px',fontSize:'15px',fontFamily:C.P,outline:'none',flex:'1 1 220px',minWidth:0,maxWidth:340}}/>
          <_SPill on={type==='all'} onClick={()=>setType('all')}>All</_SPill>{types.map(t=><_SPill key={t} on={type===t} onClick={()=>setType(t)} testid={'seller-lists-type-'+t}>{t} · {L.wines.filter(w=>w.type===t).length}</_SPill>)}
        </div>
        {wines.length?<div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse',minWidth:phone?560:0}}>
          <thead><tr><th style={th}>Wine</th><th style={th}>From</th><th style={th}>Grapes</th><th style={{...th,textAlign:'right'}}>Glass</th><th style={{...th,textAlign:'right'}}>Bottle</th></tr></thead>
          <tbody>{group(wines,w=>w.section).map(g=><React.Fragment key={g.k}>
            {g.k&&<tr><td colSpan={5} style={sec}>{g.k} · {g.rows.length}</td></tr>}
            {g.rows.map(w=><tr key={w.id} data-testid="seller-lists-wine"><td style={{...td,borderLeft:`2px solid ${(_tWineTone(w)||{}).bg||_sLine}`}}>{name(w)}</td><td style={{...td,color:T.ink2}}>{place(w)}</td><td style={{...td,color:T.ink2}}>{(w.grapes||[]).join(', ')}</td><td style={{...td,textAlign:'right',whiteSpace:'nowrap'}}>{w.glass||''}</td><td style={{...td,textAlign:'right',whiteSpace:'nowrap'}}>{w.bottle||''}</td></tr>)}
          </React.Fragment>)}</tbody></table></div>:none('wines','No wine on their list matches that.')}
        {add('list','wine list',false)}
      </_SCard>
      <_SCard testid="seller-lists-menu" title={`Menu · ${L.dishes.length}`} fold feat={!L.dishes.length} summary={L.dishes.length?`${n2(L.dishes.length,'dish','dishes')} · ${group(L.dishes,d=>d.section).slice(0,6).map(g=>g.k).filter(Boolean).join(', ')}`:'No menu came in for this prospect'}>
        {lost('menu')}
        {L.dishes.length?menus.map(m=><div key={m.k} style={{marginBottom:8}}>
          {menus.length>1&&<div style={{..._sCaps,color:T.ink,padding:'10px 10px 0'}}>{m.k||'Menu'} · {m.rows.length}</div>}
          <table style={{width:'100%',borderCollapse:'collapse'}}><tbody>{group(m.rows,d=>d.section).map(g=><React.Fragment key={g.k}>
            {g.k&&<tr><td colSpan={2} style={sec}>{g.k} · {g.rows.length}</td></tr>}
            {g.rows.map(d=><tr key={d.id} data-testid="seller-lists-dish"><td style={td}>{d.name}{d.desc&&<div style={{fontSize:13,color:T.mid,marginTop:2,lineHeight:1.4}}>{d.desc}</div>}</td><td style={{...td,textAlign:'right',whiteSpace:'nowrap'}}>{d.price||''}</td></tr>)}
          </React.Fragment>)}</tbody></table></div>)
        :none('menu',R.menu?`A menu was given, but nothing could be read from it${(R.menu.failed||[]).length?'':': the file held no dishes we could find'}. Without it no bottle can be matched to a dish.`:`No menu ${L.read?'was given':'came in'} with this prospect, so no bottle is matched to a dish and no pitch has dish lines.${L.uploaded?' Add it here and the pairings are worked out straight away.':''}`)}
        {add('menu','menu',!L.dishes.length)}
      </_SCard>
      <_SCard testid="seller-lists-cocktails" title={`Cocktails · ${L.cocktails.length}`} fold startShut summary={L.cocktails.length?L.cocktails.slice(0,6).map(c=>c.name).join(', ')+(L.cocktails.length>6?` and ${L.cocktails.length-6} more`:''):'No cocktail list came in'}>
        {lost('drinks')}
        {L.cocktails.length?<table style={{width:'100%',borderCollapse:'collapse'}}><tbody>{group(L.cocktails,c=>c.section).map(g=><React.Fragment key={g.k}>
          {g.k&&<tr><td colSpan={2} style={sec}>{g.k} · {g.rows.length}</td></tr>}
          {g.rows.map(c=><tr key={c.id} data-testid="seller-lists-cocktail"><td style={td}>{c.name}{(c.ingredients||[]).length>0&&<div style={{fontSize:13,color:T.mid,marginTop:2,lineHeight:1.4}}>{c.ingredients.join(', ')}</div>}</td><td style={{...td,textAlign:'right',whiteSpace:'nowrap'}}>{c.price||''}</td></tr>)}
        </React.Fragment>)}</tbody></table>:none('cocktails','No cocktail list came in with this prospect.')}
        {add('drinks','drinks list',!L.cocktails.length)}
      </_SCard>
      {(L.spirits.length+L.beers.length>0)&&<_SCard testid="seller-lists-bar" title={`Spirits and beer · ${L.spirits.length+L.beers.length}`} fold startShut summary={`${n2(L.spirits.length,'spirit')} · ${n2(L.beers.length,'beer')}`}>
        <table style={{width:'100%',borderCollapse:'collapse'}}><tbody>{[...group(L.spirits,x=>x.section||x.cat),...group(L.beers,x=>x.section||'Beer')].map((g,i)=><React.Fragment key={i+g.k}>
          {g.k&&<tr><td colSpan={2} style={sec}>{g.k} · {g.rows.length}</td></tr>}
          {g.rows.map(x=><tr key={x.id}><td style={td}>{x.name}{(x.maker||x.brewery||x.origin)&&<span style={{color:T.mid}}> · {[x.maker||x.brewery,x.origin].filter(Boolean).join(', ')}</span>}</td><td style={{...td,textAlign:'right',whiteSpace:'nowrap'}}>{[x.size,x.price].filter(Boolean).join(' · ')}</td></tr>)}
        </React.Fragment>)}</tbody></table>
      </_SCard>}
    </div>
    {!L.uploaded&&<div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:16}}>This is the sample prospect: its lists are fixed. A prospect you load takes more files here.</div>}
  </div>; }
/* A reading that stopped short (SellerProspect.gaps): says how much of the list and menu has no style or pour yet,
   and reads the rest. Without it a menu that was read but never paired looks as if it was never picked up. */
function SellerUnread({style}){ const T=useTheme(), G=SellerProspect.gaps(), busy=SellerProspect.finishing; if(!G.n&&!busy) return null;
  const bits=[G.dishes.length&&`${G.dishes.length} of ${G.ofDishes} dishes have no pour worked out`,G.wines.length&&`${G.wines.length} of ${G.ofWines} wines have no style`].filter(Boolean);
  return <div data-testid="seller-unread" style={{border:`1px solid ${_alpha(C.amber,0.6)}`,borderLeft:`3px solid ${C.amber}`,padding:'12px 14px',margin:'0 0 16px',display:'flex',gap:'10px 18px',alignItems:'center',flexWrap:'wrap',...style}}>
    <div style={{flex:'1 1 320px',minWidth:0}}>
      <div style={{fontSize:14,fontWeight:500,fontFamily:C.P,color:T.ink}}>{busy?'Reading the rest of the list and menu…':'The reading of this list and menu stopped short.'}</div>
      {!busy&&<div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:3}}>{bits.join(' and ')}, so pairings and fit scores are missing what they'd add. Everything read so far is kept.</div>}
    </div>
    {!busy&&<TeamBtn testid="seller-unread-finish" onClick={()=>{ SellerProspect.finish().catch(()=>{}); }}>Finish the reading</TeamBtn>}
  </div>; }
function SellerRetail({slim}){ const T=useTheme(), acc=_sAcc(), phone=useLayoutSize()==='phone', R=SellerMatch.retail(), U=SellerMatch.usa(); if(!R&&!U) return null;
  const useg=(on,label,tid,keep)=><span role="button" tabIndex={0} data-pill data-testid={tid} aria-pressed={on} onClick={()=>SellerMatch.setUsa(keep)} onKeyDown={e=>{ if(e.key==='Enter') SellerMatch.setUsa(keep); }} style={{..._sCaps,lineHeight:1.35,padding:phone?'12px 14px':'7px 12px',background:on?acc:'transparent',color:on?inkOn(acc):T.ink,cursor:'pointer',whiteSpace:'nowrap'}}>{label}</span>;
  const usa=U&&<div data-testid="seller-usa" style={{display:'flex',gap:'8px 14px',alignItems:'center',flexWrap:'wrap',marginTop:R?10:0}}>
    <span style={{fontSize:14,fontFamily:C.P,color:T.ink2}}>American wines <span style={{color:T.mid}}>({U.n} of ours)</span></span>
    <span style={{display:'inline-flex',border:`1px solid ${_alpha(acc,0.6)}`}}>{useg(!U.out,'Include','seller-usa-in',true)}{useg(U.out,'Leave out','seller-usa-out',false)}</span></div>;
  if(!R) return <div style={{margin:slim?'12px 0 0':'0 0 16px'}}>{usa}</div>;
  const seg=(on,label,tid,keep)=><span role="button" tabIndex={0} data-pill data-testid={tid} aria-pressed={on} onClick={()=>SellerMatch.setRetail(keep)} onKeyDown={e=>{ if(e.key==='Enter') SellerMatch.setRetail(keep); }} style={{..._sCaps,lineHeight:1.35,padding:phone?'12px 14px':'7px 12px',background:on?acc:'transparent',color:on?inkOn(acc):T.ink,cursor:'pointer',whiteSpace:'nowrap'}}>{label}</span>;
  return <div data-testid="seller-retail" style={{display:'flex',gap:'8px 14px',alignItems:'center',flexWrap:'wrap',margin:slim?'12px 0 0':'0 0 16px'}}>
    <span style={{fontSize:14,fontFamily:C.P,color:T.ink2}}>{R.short} wines <span style={{color:T.mid}}>({R.n} of ours)</span></span>
    <span style={{display:'inline-flex',border:`1px solid ${_alpha(acc,0.6)}`}}>{seg(!R.out,'Include','seller-retail-in',true)}{seg(R.out,'Leave out','seller-retail-out',false)}</span>
    {!slim&&<span style={{fontSize:13,fontFamily:C.P,color:T.mid}}>{R.out?'Left out of the shortlist and every opening for this prospect. Consignment, private orders and spirits stay.':R.note+'.'}</span>}
    {usa&&<div style={{flexBasis:'100%'}}>{usa}</div>}</div>; }
/* Vinny's background on a wine, on its lesson (seller-practice.js SellerStory): asked for once, then kept and shared.
   On screen it is never "the story": that word is the product sheet's own text in a pitch (Carey, 6 Dec 2026). */
function SellerStoryCard({item}){ const T=useTheme(), acc=_sAcc(), i=item, [v,setV]=React.useState(()=>SellerStory.get(i)), [busy,setBusy]=React.useState(SellerStory.writing(i)), [err,setErr]=React.useState('');
  const write=()=>{ setBusy(true); setErr(''); SellerStory.write(i).then(x=>{ setV(x); setBusy(false); }).catch(e=>{ setBusy(false); setErr((e&&e.message)||'That could not be written just now.'); }); };
  const cap={..._sCaps,color:T.mid}, body={fontSize:15,fontFamily:C.P,color:T.ink2,lineHeight:1.6,marginTop:3};
  return <_SCard feat title="Vinny's background" style={{marginBottom:18}} testid="seller-story">
    {!v&&<div><div style={{fontSize:15,fontFamily:C.P,color:T.ink2,lineHeight:1.55}}>The house, {i.vintage?'the '+i.vintage+' season, ':''}the place and how it's made, with three things that sell it. What a sommelier will want you to know.</div>
      <div style={{display:'flex',gap:12,alignItems:'center',flexWrap:'wrap',marginTop:12}}>{busy?<span data-testid="seller-story-busy" style={{fontSize:14,fontFamily:C.P,color:acc}}>Vinny is writing… about half a minute</span>:<TeamBtn primary small onClick={write} testid="seller-story-write">Have Vinny write it</TeamBtn>}
        {err&&<span data-testid="seller-story-error" style={{fontSize:14,fontFamily:C.P,color:'#F2B84B'}}>{err}</span>}</div></div>}
    {v&&<div data-testid="seller-story-text">
      {v.sell&&<div style={{marginBottom:16}}><div style={{...cap,color:acc}}>What sells it</div>{v.sell.map((s,k)=><div key={k} data-testid="seller-story-sell" style={{display:'flex',gap:10,alignItems:'baseline',marginTop:7}}><span style={{...cap,color:acc}}>{k+1}</span><span style={{fontSize:16,fontFamily:C.P,color:T.ink,lineHeight:1.5}}>{s}</span></div>)}</div>}
      {SellerStory.PARTS.filter(([k])=>v[k]).map(([k,label],n)=><div key={k} data-testid={'seller-story-'+k} style={{marginTop:n||v.sell?14:0}}><div style={cap}>{k==='vintage'&&i.vintage?'The '+i.vintage+' season':label}</div><div style={body}>{v[k]}</div></div>)}
      {v.ask&&<div data-testid="seller-story-ask" style={{marginTop:16,borderTop:`1px solid ${_sLine}`,paddingTop:12}}><div style={cap}>A sommelier might ask</div><div style={{fontSize:15,fontFamily:C.P,color:T.ink,lineHeight:1.5,marginTop:3,fontWeight:500}}>{v.ask.q}</div><div style={body}>{v.ask.a}</div></div>}
      <div style={{fontSize:13,fontFamily:C.P,color:T.mid,lineHeight:1.5,marginTop:14}}>Written by Vinny from what is widely known of the house and the year. Check anything you plan to lean on, and add what the winemaker told you.</div></div>}
  </_SCard>; }
/* The restaurant's DNA on the Brief: how this buyer buys, read from the list and menu before any bottle is suggested. */
function SellerDNACard({B,phone,style}){ const [open,setOpen]=React.useState(false), [long,setLong]=React.useState(false), [shut,setShut]=_sFold('dna',false), full=phone?open:SellerDNA.view()==='full', T=useTheme(), acc=_sAcc(), r=SellerDNA.read(), k=SellerDNA.kind(), v=SellerDNA.vinny(), [busy,setBusy]=React.useState(SellerDNA.reading()), [err,setErr]=React.useState('');
  if(!r.n) return null; const M=x=>TeamData.money(Math.round(x)), pc=x=>Math.round(x*100)+'%', cap={..._sCaps,fontSize:'10px',color:T.mid};
  const read=()=>{ setBusy(true); setErr(''); SellerDNA.write().then(()=>setBusy(false),e=>{ setBusy(false); setErr((e&&e.message)||'That did not work.'); }); };
  const bars=(title,xs,testid)=>xs.length?<div data-testid={testid} style={{minWidth:0}}><div style={cap}>{title}</div>
    {xs.map(x=><div key={x.name} style={{marginTop:8}}><div style={{display:'flex',justifyContent:'space-between',gap:10,fontSize:14,fontFamily:C.P,color:T.ink}}><span style={{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{x.name}</span><span style={{color:T.mid,flexShrink:0}}>{pc(x.share)}</span></div>
      <div style={{height:3,background:'rgba(255,255,255,0.08)',marginTop:4}}><div style={{height:3,width:Math.max(2,Math.round(x.share*100))+'%',background:acc}}/></div></div>)}</div>:null;
  const lines=(title,xs,testid)=>xs&&xs.length?<div data-testid={testid} style={{minWidth:0}}><div style={cap}>{title}</div>{xs.map((t,i)=><div key={i} style={{fontSize:14,fontFamily:C.P,color:T.ink,lineHeight:1.5,marginTop:7,paddingLeft:11,borderLeft:`2px solid ${_alpha(acc,0.5)}`}}>{t}</div>)}</div>:null;
  const by={rep:'Your pick',vinny:'Vinny’s read',figures:'From the list’s own figures, an estimate'}[k.by];
  // Summary first, on every screen: the kind of place, one sentence, four figures, where the list leans and what the buyer says yes and no to.
  // The full read (every count, the bars and Vinny's paragraphs) is one tap away, and the choice is kept on the device.
  // A phone always opens on its own short summary, whatever a larger screen last chose: one line a fact, the tags as pills, no reasons.
  const flip=()=>phone?setOpen(!open):SellerDNA.setView(full?'summary':'full'), one=SellerDNA.line(v);
  const fig=(label,value,note,testid)=><div data-testid={testid} style={{minWidth:0,borderLeft:`1px solid ${_sLine}`,paddingLeft:12}}><div style={cap}>{label}</div><div style={{fontSize:phone?16:18,fontWeight:400,fontFamily:C.P,color:T.ink,lineHeight:1.25,marginTop:3}}>{value}</div>{note&&<div style={{fontSize:13,fontFamily:C.P,color:T.mid,lineHeight:1.35,marginTop:2}}>{note}</div>}</div>;
  const HUE={red:'#C2384F',white:'#D8B65A',rose:'#E09AAA',sparkling:'#7FB3CC',orange:'#D9813F',sweet:'#B07A45',dessert:'#B07A45',fortified:'#8E4A38'}, hue=n=>HUE[String(n).toLowerCase().replace('é','e')]||'#8A8A8A';
  const mix=r.colour.length?<div data-testid="seller-dna-mix" style={{marginTop:14}}><div style={{display:'flex',height:6,gap:2}}>{r.colour.map(c=><div key={c.name} style={{flex:`${Math.max(c.share,0.015)} 0 0`,background:hue(c.name)}}/>)}</div>
    <div style={{display:'flex',gap:'4px 16px',flexWrap:'wrap',marginTop:7}}>{r.colour.map(c=><span key={c.name} style={{fontSize:13,fontFamily:C.P,color:T.ink2,whiteSpace:'nowrap'}}><span style={{display:'inline-block',width:8,height:8,background:hue(c.name),marginRight:6}}/>{c.name} {pc(c.share)}</span>)}</div></div>:null;
  const top=(title,xs,testid)=>!xs.length?null:phone?<div data-testid={testid} style={{minWidth:0}}><div style={cap}>{title}</div><div style={{fontSize:14,fontFamily:C.P,color:T.ink,lineHeight:1.45,marginTop:3}}>{xs.slice(0,3).map((x,i)=><span key={x.name}>{i>0&&<span style={{color:T.mid}}> · </span>}{x.name} <span style={{color:T.mid}}>{pc(x.share)}</span></span>)}</div></div>
    :<div data-testid={testid} style={{minWidth:0}}><div style={cap}>{title}</div>
    {xs.slice(0,3).map(x=><div key={x.name} style={{display:'flex',alignItems:'center',gap:8,marginTop:6,fontSize:14,fontFamily:C.P,color:T.ink}}><span style={{flex:'0 1 auto',minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{x.name}</span>
      <span style={{flex:1,minWidth:18,height:2,background:'rgba(255,255,255,0.08)'}}><span style={{display:'block',height:2,width:Math.max(4,Math.round(x.share*100))+'%',background:acc}}/></span><span style={{color:T.mid,flexShrink:0}}>{pc(x.share)}</span></div>)}</div>;
  const says=(title,xs,testid,tone)=>xs.length?<div data-testid={testid} style={{minWidth:0}}><div style={cap}>{title}</div>
    {xs.map((x,i)=><div key={i} style={{marginTop:7,paddingLeft:10,borderLeft:`2px solid ${tone}`,fontFamily:C.P,lineHeight:1.4}}><div style={{fontSize:14,fontWeight:500,color:T.ink}}>{x.t}</div>{x.why&&<div style={{fontSize:13,color:T.mid}}>{x.why}</div>}</div>)}</div>:null;
  const yes=SellerDNA.tags(v,'yes'), no=SellerDNA.tags(v,'no');
  const row=(label,value,testid)=>value?<div data-testid={testid} style={{display:'flex',alignItems:'baseline',gap:10,padding:'6px 0',borderTop:`1px solid ${_sLine}`}}><span style={{...cap,flex:'0 0 92px'}}>{label}</span><span style={{flex:1,minWidth:0,fontSize:14,fontFamily:C.P,color:T.ink,lineHeight:1.35}}>{value}</span></div>:null;
  const two=xs=>xs.slice(0,2).map(x=>`${x.name} ${pc(x.share)}`).join(' · ');
  const pills=(title,xs,testid,tone)=>xs.length?<div data-testid={testid} style={{marginTop:10}}><div style={cap}>{title}</div><div style={{display:'flex',flexWrap:'wrap',gap:6,marginTop:5}}>{xs.map((x,i)=><span key={i} style={{fontSize:13,fontFamily:C.P,color:T.ink,lineHeight:1.3,padding:'4px 8px',border:`1px solid ${_alpha(tone,0.55)}`,background:_alpha(tone,0.08)}}>{x.t.replace(/[.]$/,'')}</span>)}</div></div>:null;
  const small=<div data-testid="seller-dna-summary">
    {one&&<div data-testid="seller-dna-line" style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.45,marginTop:6}}>{one}</div>}
    <div style={{marginTop:10,borderBottom:`1px solid ${_sLine}`}}>
      {row('The list',`${r.n} wines · ${r.houses} producers`,'seller-dna-size')}
      {r.price&&row('Most bottles',`${M(r.price.q1)} to ${M(r.price.q3)}`,'seller-dna-price')}
      {row('By the glass',r.glass.n?`${r.glass.n} pours · ${M(r.glass.lo)} to ${M(r.glass.hi)}`:'None printed','seller-dna-glass')}
      {r.multiple&&row('Multiple',`about ${r.multiple.x.toFixed(1)}× · estimated`,'seller-dna-multiple')}
      {r.colour.length>0&&row('Colours',two(r.colour),'seller-dna-mix')}
      {r.country.length>0&&row('Countries',two(r.country),'seller-dna-lean-country')}
      {r.grape.length>0&&row('Grapes',two(r.grape),'seller-dna-lean-grape')}</div>
    {pills('Says yes to',yes,'seller-dna-yes','#3DDC84')}{pills('Unlikely to list',no,'seller-dna-no','#F2B84B')}
    <div style={{display:'flex',gap:'8px 16px',flexWrap:'wrap',alignItems:'center',marginTop:12}}>
      {!v&&<TeamBtn onClick={busy?undefined:read} testid="seller-dna-read" disabled={busy}>{busy?'Vinny is reading the list…':'Have Vinny read the list'}</TeamBtn>}
      <span role="button" tabIndex={0} data-testid="seller-dna-more" onClick={flip} onKeyDown={e=>{ if(e.key==='Enter') flip(); }} style={{fontSize:13,fontFamily:C.P,color:acc,cursor:'pointer',padding:'6px 0'}}>Full read →</span></div>
    {err&&<div data-testid="seller-dna-error" style={{fontSize:13,fontFamily:C.P,color:'#F2B84B',marginTop:8}}>{err}</div>}</div>;
  return <div data-testid="seller-dna" data-view={full?'full':'summary'} style={{border:`1px solid ${_sLine}`,background:'rgba(255,255,255,0.025)',padding:phone?'16px 14px':'20px 22px',marginBottom:16,...style}}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:12}}><_SFoldTitle shut={shut} toggle={setShut} col={acc}>The restaurant’s DNA</_SFoldTitle>
      {!shut&&<span role="button" tabIndex={0} data-testid="seller-dna-fold" aria-expanded={full} onClick={flip} onKeyDown={e=>{ if(e.key==='Enter') flip(); }} style={{..._sCaps,fontSize:'11px',color:acc,cursor:'pointer',padding:'12px 0 12px 16px',margin:'-12px 0',whiteSpace:'nowrap'}}>{full?'Summary':'Full read'}</span>}</div>
    {shut?<_SFoldLine toggle={setShut}>{[SellerMatch.v2()?`${SellerDNA.profile().words} bottle list`:`A ${SellerDNA.profile().words} bottle list`,SellerMatch.v2()&&SellerDNA.btg()?`${SellerDNA.btg().words} by the glass`:null,`${r.n} wines`,r.price?`most bottles ${M(r.price.q1)} to ${M(r.price.q3)}`:null,r.glass.n?`${r.glass.n} pours`:null,r.multiple?`about ${r.multiple.x.toFixed(1)}×`:null].filter(Boolean).join(' · ')}</_SFoldLine>:<React.Fragment>
    <div style={{fontSize:phone?19:22,fontWeight:300,fontFamily:C.P,lineHeight:1.25,marginTop:5}}>{SellerMatch.v2()?<>How {B.venue.name} buys wine.</>:<>{B.venue.name} buys a <span data-testid="seller-dna-kind" data-kind={k.id} style={{fontWeight:500,color:acc}}>{SellerDNA.profile().words}</span> bottle list.</>}</div>
    {SellerMatch.v2()&&<_SProfiles phone={phone} style={{marginTop:16,paddingBottom:4}}/>}
    {!full&&phone?small:!full?<div data-testid="seller-dna-summary">
      {one&&<div data-testid="seller-dna-line" style={{fontSize:phone?14:15,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginTop:6,maxWidth:760}}>{one}</div>}
      <div style={{display:'grid',gridTemplateColumns:phone?'1fr 1fr':'repeat(auto-fit,minmax(150px,1fr))',gap:phone?'14px 10px':'14px 18px',marginTop:16}}>
        {fig('The list',`${r.n} wines`,`${r.houses} producers · ${r.countries} ${r.countries===1?'country':'countries'}`,'seller-dna-size')}
        {r.price&&fig('Most bottles',`${M(r.price.q1)} to ${M(r.price.q3)}`,`from ${M(r.price.entry)} up to ${M(r.price.top)}`,'seller-dna-price')}
        {fig('By the glass',r.glass.n?`${r.glass.n} pours`:'None',r.glass.n?`${M(r.glass.lo)} to ${M(r.glass.hi)} a glass`:'nothing printed','seller-dna-glass')}
        {r.multiple&&fig('Their multiple',`about ${r.multiple.x.toFixed(1)}×`,'estimated','seller-dna-multiple')}
        {r.vintage.dated>0&&fig('Bottle age',`${pc(r.vintage.share)} aged`,`${SellerDNA.AGED}+ years · oldest ${r.vintage.oldest}`,'seller-dna-age')}
        {r.menu.main>0&&fig('Mains',`about ${M(r.menu.main)}`,`${r.menu.n} dishes`,'seller-dna-menu')}</div>
      {mix}
      <div data-testid="seller-dna-lean" style={{display:'grid',gridTemplateColumns:phone?'1fr':'repeat(3,minmax(0,1fr))',gap:phone?'10px':'10px 32px',marginTop:16}}>
        {top('Countries',r.country,'seller-dna-lean-country')}{top('Regions',r.region,'seller-dna-lean-region')}{top('Lead grapes',r.grape,'seller-dna-lean-grape')}</div>
      {r.deep.length>0&&<div data-testid="seller-dna-deep" style={{fontSize:14,fontFamily:C.P,color:T.ink,lineHeight:1.5,marginTop:14}}><span style={{...cap,marginRight:10}}>Goes deep with</span>{r.deep.slice(0,phone?4:6).map(d=>`${d.name} (${d.n})`).join(' · ')}</div>}
      {(yes.length>0||no.length>0)&&<div style={{display:'grid',gridTemplateColumns:phone?'1fr':'repeat(2,minmax(0,1fr))',gap:phone?'14px':'10px 32px',marginTop:16,paddingTop:14,borderTop:`1px solid ${_sLine}`}}>
        {says('Says yes to',yes,'seller-dna-yes','#3DDC84')}{says('Unlikely to list',no,'seller-dna-no','#F2B84B')}</div>}
      <div style={{display:'flex',gap:'8px 16px',flexWrap:'wrap',alignItems:'center',marginTop:14}}>
        {!v&&<TeamBtn onClick={busy?undefined:read} testid="seller-dna-read" disabled={busy}>{busy?'Vinny is reading the list…':'Have Vinny read the list'}</TeamBtn>}
        {!v&&<span style={{fontSize:13,fontFamily:C.P,color:T.mid}}>He adds how this buyer buys, and what they say yes and no to.</span>}
        <span role="button" tabIndex={0} data-testid="seller-dna-more" onClick={flip} onKeyDown={e=>{ if(e.key==='Enter') flip(); }} style={{fontSize:13,fontFamily:C.P,color:T.mid,textDecoration:'underline',cursor:'pointer',padding:phone?'10px 0':0}}>{v?'Vinny’s full read and every count':'Every count'}</span></div>
      {err&&<div data-testid="seller-dna-error" style={{fontSize:13,fontFamily:C.P,color:'#F2B84B',marginTop:8}}>{err}</div>}</div>:<>
    <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',marginTop:12}}>
      {SellerDNA.KINDS.map(([id,label])=><span key={id} role="button" tabIndex={0} data-pill data-testid="seller-dna-pick" data-kind={id} aria-pressed={k.id===id} onClick={()=>SellerDNA.setKind(id)} onKeyDown={e=>{ if(e.key==='Enter') SellerDNA.setKind(id); }}
        style={{..._sCaps,fontSize:'11px',padding:phone?'12px 12px':'6px 10px',cursor:'pointer',border:`1px solid ${k.id===id?acc:_sLine}`,background:k.id===id?acc:'transparent',color:k.id===id?inkOn(acc):T.ink}}>{SellerDNA.short(label)}</span>)}
      <span data-testid="seller-dna-by" style={{fontSize:13,fontFamily:C.P,color:T.mid}}>{by}{k.by==='rep'&&<> · <span role="button" data-testid="seller-dna-clear" onClick={()=>SellerDNA.clearKind()} style={{textDecoration:'underline',cursor:'pointer'}}>Undo</span></>}</span></div>
    {(()=>{ const P=SellerDNA.profile(), S=P.second, rep=SellerProspect.noted('kind2'); return <div data-testid="seller-dna-second-row" style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',marginTop:8}}>
      <span style={{...cap,flex:'0 0 100%',marginTop:6}}>Secondary profile · a second way the list leans</span>
      {SellerDNA.KINDS.filter(x=>x[0]!==P.id).map(([id,label])=>{ const on=S&&S.id===id; return <span key={id} role="button" tabIndex={0} data-pill data-testid="seller-dna-second" data-kind={id} aria-pressed={!!on} onClick={()=>SellerDNA.setSecond(rep===id?null:id)} onKeyDown={e=>{ if(e.key==='Enter') SellerDNA.setSecond(rep===id?null:id); }}
        style={{..._sCaps,fontSize:'11px',padding:phone?'12px 12px':'6px 10px',cursor:'pointer',border:`1px solid ${on?acc:_sLine}`,background:on&&rep===id?acc:on?_alpha(acc,0.18):'transparent',color:on&&rep===id?inkOn(acc):T.ink}}>{SellerDNA.short(label)}</span>; })}
      <span role="button" tabIndex={0} data-pill data-testid="seller-dna-second" data-kind="none" aria-pressed={rep==='none'} onClick={()=>SellerDNA.setSecond(rep==='none'?null:'none')} style={{..._sCaps,fontSize:'11px',padding:phone?'12px 12px':'6px 10px',cursor:'pointer',border:`1px solid ${rep==='none'?acc:_sLine}`,background:rep==='none'?acc:'transparent',color:rep==='none'?inkOn(acc):T.ink}}>None</span>
      <span data-testid="seller-dna-second-by" style={{fontSize:13,fontFamily:C.P,color:T.mid}}>{rep==='none'?'Your pick: one profile only':S?{rep:'Your pick · press it again to undo',vinny:'Vinny’s read',blend:'Where the list’s figures fall, between two',figures:'From the list’s make-up, an estimate'}[S.by]:'None shows clearly'}{S&&S.by!=='blend'?` · weighed ${Math.round(SellerDNA.SECOND_W*100)}%`:''}</span></div>; })()}
    {(()=>{ const G=SellerDNA.btg(); if(!G) return null; return <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',marginTop:8}}>
      <span style={{...cap,flex:'0 0 100%',marginTop:6}}>The glass program · set it if you know how they buy their pours</span>
      {SellerDNA.BTG.map(([id,label])=>{ const on=G.by==='rep'&&G.id===id; return <span key={id} role="button" tabIndex={0} data-pill data-testid="seller-btg-pick" data-btg={id} aria-pressed={on} onClick={()=>SellerDNA.setBtg(on?null:id)} onKeyDown={e=>{ if(e.key==='Enter') SellerDNA.setBtg(on?null:id); }}
        style={{..._sCaps,fontSize:'11px',padding:phone?'12px 12px':'6px 10px',cursor:'pointer',border:`1px solid ${on?acc:_sLine}`,background:on?acc:'transparent',color:on?inkOn(acc):T.ink}}>{SellerDNA.short(label)}</span>; })}
      <span style={{fontSize:13,fontFamily:C.P,color:T.mid}}>{G.by==='rep'?'Your pick · press it again to undo':'A blend, from the pours themselves'}</span></div>; })()}
    <_SDNASettings phone={phone}/>
    <div style={{display:'grid',gridTemplateColumns:phone?'1fr 1fr':'repeat(auto-fit,minmax(170px,1fr))',gap:10,marginTop:16}}>
      <_STile testid="seller-dna-size" label="The list" value={`${r.n} wines`} note={`${r.houses} producers · ${r.countries} ${r.countries===1?'country':'countries'}`}/>
      {r.price&&<_STile testid="seller-dna-price" label="Bottles" value={`${M(r.price.q1)} to ${M(r.price.q3)}`} note={`Half the list sits here · from ${M(r.price.entry)} to ${M(r.price.top)}`}/>}
      <_STile testid="seller-dna-glass" label="By the glass" value={r.glass.n?`${r.glass.n} pours`:'None'} note={r.glass.n?`${M(r.glass.lo)} to ${M(r.glass.hi)} a glass · ${pc(r.glass.share)} of the list`:'Nothing printed by the glass'}/>
      {r.multiple&&<_STile testid="seller-dna-multiple" label="Their multiple" value={`about ${r.multiple.x.toFixed(1)}×`} note={`Estimated from ${r.multiple.n} bottles we could price`}/>}
      {r.vintage.dated>0&&<_STile testid="seller-dna-age" label="Bottle age" value={`${pc(r.vintage.share)} aged`} note={`${r.vintage.aged} of ${r.vintage.dated} dated wines are ${SellerDNA.AGED}+ years old · oldest ${r.vintage.oldest}`}/>}
      {r.menu.n>0&&<_STile testid="seller-dna-menu" label="The menu" value={`${r.menu.n} dishes`} note={r.menu.main?`Mains about ${M(r.menu.main)}`:null}/>}</div>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))',gap:'18px 28px',marginTop:18}}>
      {bars('By colour',r.colour,'seller-dna-colour')}{bars('Countries',r.country,'seller-dna-country')}{bars('Regions',r.region,'seller-dna-region')}{bars('Lead grapes',r.grape,'seller-dna-grape')}</div>
    {(r.deep.length>0||r.old!=null)&&<div style={{display:'flex',gap:'8px 10px',flexWrap:'wrap',alignItems:'center',marginTop:18}}>
      {r.old!=null&&<_STag text={`${pc(r.old)} Old World`}/>}{r.ours>0&&<_STag text={`${r.ours} of ours on it`} tone={acc}/>}
      {r.deep.length>0&&<><span style={{...cap,marginLeft:4}}>Goes deep with</span>{r.deep.slice(0,8).map(d=><span key={d.name} data-pill data-testid="seller-dna-house" style={{fontSize:13,fontFamily:C.P,color:T.ink,padding:'4px 9px',border:`1px solid ${_sLine}`}}>{d.name} · {d.n}</span>)}</>}</div>}
    <_SDNAHow r={r} v={v} phone={phone}/>
    <div style={{borderTop:`1px solid ${_sLine}`,marginTop:18,paddingTop:16}}>
      {v?<div data-testid="seller-dna-vinny"><div style={{display:'flex',justifyContent:'space-between',gap:12,alignItems:'baseline',flexWrap:'wrap'}}><div style={cap}>How this buyer buys · Vinny’s read of the list</div>
          <span role="button" tabIndex={0} data-testid="seller-dna-reread" onClick={busy?undefined:read} onKeyDown={e=>{ if(e.key==='Enter'&&!busy) read(); }} style={{fontSize:13,fontFamily:C.P,color:acc,cursor:busy?'default':'pointer'}}>{busy?'Reading it again…':(v.makers||v.shelf)?'Read it again':'Read it again, with who they buy from'}</span></div>
          {/* At a glance first: one sentence, then what they say yes and no to as a label and a few words. The paragraphs are the longer read, one tap away. */}
          {one&&<div data-testid="seller-dna-full-line" style={{fontSize:phone?15:16,fontFamily:C.P,color:T.ink,lineHeight:1.5,marginTop:8,maxWidth:860}}>{one}</div>}
          {(yes.length>0||no.length>0)&&<div style={{display:'grid',gridTemplateColumns:phone?'1fr':'repeat(2,minmax(0,1fr))',gap:phone?'14px':'10px 32px',marginTop:14}}>{says('Says yes to',yes,'seller-dna-full-yes','#3DDC84')}{says('Unlikely to list',no,'seller-dna-full-no','#F2B84B')}</div>}
          {(v.philosophy||v.producers||(v.buys||[]).length>0||(v.avoids||[]).length>0)&&<div style={{marginTop:12}}><span role="button" tabIndex={0} data-testid="seller-dna-long" aria-expanded={long} onClick={()=>setLong(!long)} onKeyDown={e=>{ if(e.key==='Enter') setLong(!long); }} style={{fontSize:13,fontFamily:C.P,color:acc,cursor:'pointer',padding:'6px 0',display:'inline-block'}}>{long?'Hide the longer read':'The longer read →'}</span></div>}
          {long&&<div>
          {v.philosophy&&<div data-testid="seller-dna-philosophy" style={{fontSize:14,fontFamily:C.P,color:T.ink,lineHeight:1.55,marginTop:6,maxWidth:860}}>{v.philosophy}</div>}
          {v.producers&&<div data-testid="seller-dna-producers" style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.55,marginTop:8,maxWidth:860}}>{v.producers}</div>}
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))',gap:'16px 28px',marginTop:14}}>{lines('Likely to say yes to',v.buys,'seller-dna-buys')}{lines('Unlikely to list',v.avoids,'seller-dna-avoids')}</div></div>}
          <div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:12}}>A read of the list and menu as printed, not checked with the buyer. <span role="button" data-testid="seller-dna-again" onClick={busy?undefined:read} style={{textDecoration:'underline',cursor:'pointer'}}>{busy?'Reading…':'Read it again'}</span></div></div>
        :<div style={{display:'flex',gap:14,alignItems:'center',flexWrap:'wrap'}}><TeamBtn onClick={busy?undefined:read} testid="seller-dna-read" disabled={busy}>{busy?'Vinny is reading the list…':'Have Vinny read the list'}</TeamBtn>
          <span style={{fontSize:13,fontFamily:C.P,color:T.mid,flex:1,minWidth:220}}>The figures above are counted from the list. Vinny adds what takes judgement: the kind of producers they choose, and what this buyer is likely to say yes to.</span></div>}
      {err&&<div data-testid="seller-dna-error" style={{fontSize:13,fontFamily:C.P,color:'#F2B84B',marginTop:8}}>{err}</div>}</div></>}</React.Fragment>}</div>; }
/* What the visit is for (seller-priority.js SellerAim): one row of choices and one line saying what the choice does.
   It puts the shortlist in order and rescores nothing. */
function SellerAimCard({slim,style}){ const T=useTheme(), acc=_sAcc(), phone=useLayoutSize()==='phone', [busy,setBusy]=React.useState(false); if(!SellerAim.on()) return null; const aim=SellerAim.get(), info=SellerAim.info(), one=SellerAim.theOne(), f=one&&SellerMatch.all().find(x=>x.item.id===one);
  // The pitches were written for another aim: say so once, with the rewrite one tap away (SellerVinny.stale).
  const stale=SellerMatch.writer()==='vinny'?SellerVinny.stale():null, writing=busy||SellerVinny.writing();
  const rewrite=()=>{ setBusy(true); SellerVinny.write({aim:true}).then(()=>SellerMatch.pick('vinny')).catch(()=>{}).then(()=>setBusy(false)); };
  const pill=([id,label])=>{ const on=aim.id===id; return <span key={id} role="button" tabIndex={0} data-pill data-testid={'seller-aim-'+id} aria-pressed={on} onClick={()=>SellerAim.set(id)} onKeyDown={e=>{ if(e.key==='Enter') SellerAim.set(id); }} style={{..._sCaps,lineHeight:1.35,padding:phone?'12px 13px':'7px 12px',border:`1px solid ${on?acc:_sLine}`,background:on?acc:'transparent',color:on?inkOn(acc):T.ink,cursor:'pointer',whiteSpace:'nowrap'}}>{label}</span>; };
  return <div data-testid="seller-aim" data-aim={aim.id} style={{margin:slim?'12px 0 0':'0 0 16px',...style}}>
    <div data-cap style={{..._sCaps,color:T.mid,marginBottom:8}}>What is this visit for?</div>
    <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{SellerAim.AIMS.map(pill)}</div>
    <div data-testid="seller-aim-line" style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginTop:8}}>{info.line}{aim.id==='one'&&f?<span> Now: <span style={{color:T.ink,fontWeight:500}}>{_sName(f.item)}</span>. Change it from any wine card.</span>:null}{aim.id!=='fit'&&<span style={{color:T.mid}}> Fit scores stay as they are.</span>}</div>
    {(stale||writing)&&<div data-testid="seller-aim-stale" style={{display:'flex',gap:'8px 14px',flexWrap:'wrap',alignItems:'center',marginTop:10,padding:'10px 12px',border:'1px solid #F2B84B55'}}>
      <span style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.45,flex:'1 1 220px'}}>{writing?'Vinny is writing the pitches for this visit… a minute or two.':`The pitches were written for ${stale.was}, not ${stale.now}.`}</span>
      {!writing&&<TeamBtn primary onClick={rewrite} testid="seller-aim-rewrite">Rewrite for this visit</TeamBtn>}</div>}</div>; }
/* Agency Priority on a wine card (SellerPriority): what the agency wants sold, as switches, and what the wine earns. */
function SellerPriorityCard({item}){ const T=useTheme(), acc=_sAcc(); if(!SellerPriority.on()||item.kind!=='wine') return null; const P=SellerPriority.of(item), aim=SellerAim.get(), isOne=SellerAim.theOne()===item.id, can=SellerMatch.canShort(item.id);
  return <div data-testid="seller-priority" data-score={P.score} style={{marginTop:22}}>
    <div style={{display:'flex',justifyContent:'space-between',gap:10,alignItems:'baseline',marginBottom:9}}><div data-cap style={{..._sCaps,color:T.mid}}>Agency priority</div><div data-testid="seller-priority-score" style={{fontSize:14,fontFamily:C.P,fontWeight:500,color:T.ink}}>{P.score}<span style={{color:T.mid,fontWeight:400}}> / 100</span></div></div>
    <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{P.lines.filter(l=>!l.auto).map(l=><button key={l.id} type="button" data-pill data-testid={'seller-priority-'+l.id} aria-pressed={!!l.on} title={l.scope} onClick={()=>SellerPriority.set(item,l.id,!l.on)} style={{..._sCaps,padding:'7px 11px',cursor:'pointer',border:`1px solid ${l.on?acc:_sLine}`,background:l.on?acc:'none',color:l.on?inkOn(acc):T.ink}}>{l.label}</button>)}</div>
    <div style={{fontSize:13,fontFamily:C.P,color:T.mid,lineHeight:1.5,marginTop:9}}>{P.lines.find(l=>l.auto).text}. Brand priority covers every wine from {item.producer}. Priority is {Math.round((aim.id==='push'?SellerPriority.PUSH_SHARE:SellerPriority.SHARE)*100)}% of the shortlist's order, never the fit score, and the buyer never sees it.</div>
    {aim.id==='one'&&can&&<div style={{marginTop:10}}>{isOne?<span data-testid="seller-one-is" style={{fontSize:14,fontFamily:C.P,color:acc}}>The one wine for this visit.</span>:<TeamBtn small onClick={()=>SellerAim.set('one',item.id)} testid="seller-one-set">Make this the one wine</TeamBtn>}</div>}
  </div>; }
/* The agency's side on a shortlisted bottle, as tags: why it is where it is in the order, beyond its fit. */
/* `shown` is a tag already beside these (what the bottle answers): the aim's reason isn't said twice, as "Glass swap" and "A glass swap" once were. */
function SellerPriorityTags({f,shown}){ if(!SellerAim.on()) return null; const r=SellerAim.rank(f,{...SellerAim.get(),wine:SellerAim.theOne()}), norm=t=>String(t||'').toLowerCase().replace(/^an? /,'').trim(), tags=[r.why,...r.priority.tags].filter(t=>t&&norm(t)!==norm(shown)); if(!tags.length) return null;
  return <span data-testid="seller-priority-tags" style={{display:'inline-flex',gap:6,flexWrap:'wrap'}}>{tags.map(t=><_STag key={t} text={t} tone={_sAcc()}/>)}</span>; }
/* Two things the rep knows that the list may not show (Martin, 11 Dec 2026): the glass they pour, which every glass
   sum follows, and whether there is a reserve list and where it starts. */
function _SDNASettings({phone}){ const T=useTheme(), acc=_sAcc(), G=SellerMarket.glass(), R=SellerDNA.reserve(), [from,setFrom]=React.useState(R.set?String(R.from):''), cap={..._sCaps,fontSize:'10px',color:T.mid};
  const pill=(on,label,click,testid,extra)=><span role="button" tabIndex={0} data-pill data-testid={testid} {...(extra||{})} aria-pressed={on} onClick={click} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); click(); } }}
    style={{..._sCaps,fontSize:'11px',padding:phone?'12px 12px':'6px 10px',cursor:'pointer',border:`1px solid ${on?acc:_sLine}`,background:on?acc:'transparent',color:on?inkOn(acc):T.ink}}>{label}</span>;
  const put=()=>{ const n=Number(String(from).replace(/[^\d.]/g,'')); SellerDNA.setReserve({from:n>0?n:null}); };
  return <div data-testid="seller-dna-settings" style={{display:'grid',gridTemplateColumns:phone?'1fr':'repeat(2,minmax(0,1fr))',gap:phone?14:'10px 32px',marginTop:14}}>
    <div data-testid="seller-pour" style={{minWidth:0}}><div style={cap}>Their glass</div>
      <div style={{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center',marginTop:6}}>{(G.steps||[G.size]).map(z=>pill(G.size===z,`${z}${G.unit}`,()=>SellerMarket.setPour(z),'seller-pour-pick',{'data-size':z}))}</div>
      <div data-testid="seller-pour-line" style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:6,lineHeight:1.4}}>{G.set?`${G.label} pours, about ${G.n} glasses a bottle: every glass sum follows.`:`The standard ${G.label}, ${G.n} glasses a bottle. Set it if they pour more or less.`}</div></div>
    <div data-testid="seller-reserve" style={{minWidth:0}}><div style={cap}>Reserve list</div>
      <div style={{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center',marginTop:6}}>{pill(R.on,'On',()=>SellerDNA.setReserve({on:true}),'seller-reserve-on')}{pill(!R.on,'Off',()=>SellerDNA.setReserve({on:false}),'seller-reserve-off')}
        {R.on&&<label style={{display:'inline-flex',alignItems:'center',gap:6,fontSize:13,fontFamily:C.P,color:T.ink2}}>starts at
          <input data-testid="seller-reserve-from" inputMode="decimal" value={from} placeholder={String(Math.round(R.from))} onChange={e=>setFrom(e.target.value)} onBlur={put} onKeyDown={e=>{ if(e.key==='Enter') put(); }}
            style={{width:72,background:'transparent',border:`1px solid ${_sLine}`,color:T.ink,fontFamily:C.P,fontSize:14,padding:'5px 7px'}}/></label>}</div>
      <div data-testid="seller-reserve-line" style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:6,lineHeight:1.4}}>{R.on?`Bottles from ${TeamData.money(Math.round(R.from))} are weighed against the reserve${R.set?'':', where their most expensive tenth starts: set it if theirs starts elsewhere'}.`:R.auto?'Off by your pick.':'Off: on by itself only for a Prestige list. Switch it on if you know they keep one.'}</div></div></div>; }
/* How they buy, in three groups (Martin, 11 Dec 2026, what he reads first on a list): the price structure, who they buy
   from and where, and how the list is made up. Counted from the list as printed; who the producers are and whether a
   guest could find the wines in a shop take judgement, so those lines are Vinny's once he has read the list. */
function _SDNAHow({r,v,phone}){ const T=useTheme(), h=r.how; if(!h) return null; const M=x=>TeamData.money(Math.round(x)), pc=x=>Math.round(x*100)+'%', cap={..._sCaps,fontSize:'10px',color:T.mid}, G=SellerMarket.glass();
  const line=(label,value,testid)=>value?<div data-testid={testid} style={{padding:'6px 0',borderTop:`1px solid ${_sLine}`,fontFamily:C.P,lineHeight:1.4}}><div style={cap}>{label}</div><div style={{fontSize:14,color:T.ink,marginTop:2}}>{value}</div></div>:null;
  const bv=h.bottleVsGlass, bvWord=bv?(bv.x<0.97?`A bottle costs ${pc(1-bv.x)} less than ${G.n} glasses`:bv.x>1.03?`A bottle costs ${pc(bv.x-1)} more than ${G.n} glasses`:`A bottle costs about what ${G.n} glasses do`):null;
  const group=(title,kids,testid)=><div data-testid={testid} style={{minWidth:0}}><div data-cap style={{..._sCaps,color:_sAcc(),marginBottom:4}}>{title}</div>{kids}</div>;
  const vv=k=>v&&v[k]?v[k][0].toUpperCase()+v[k].slice(1):null;
  return <div data-testid="seller-dna-how" style={{borderTop:`1px solid ${_sLine}`,marginTop:18,paddingTop:14}}>
    <div style={{fontSize:phone?16:18,fontWeight:300,fontFamily:C.P,color:T.ink,marginBottom:10}}>How they buy</div>
    <div style={{display:'grid',gridTemplateColumns:phone?'1fr':'repeat(3,minmax(0,1fr))',gap:phone?16:'10px 28px'}}>
      {group('Price structure',<>
        {r.price&&line('Entry prices',`Bottle ${M(r.price.entry)}${h.glassLo?` · glass ${M(h.glassLo)}`:''}`,'seller-how-entry')}
        {r.price&&line('Where most bottles sit',`${M(r.price.q1)} to ${M(r.price.q3)}, middle ${M(r.price.mid)}`,'seller-how-mid')}
        {h.spread&&line('Entry to top',`The most expensive bottle is ${h.spread>=10?Math.round(h.spread):h.spread.toFixed(1)}× the cheapest (${M(r.price.top)})`,'seller-how-spread')}
        {bvWord&&line('Bottle against the glass',`${bvWord} (${G.label} pours), across ${bv.n} wines poured both ways`,'seller-how-bvg')}</>,'seller-how-price')}
      {group('Producers and provenance',<>
        {line('Who they buy from',vv('makers')||(r.deep.length?`Goes deep with ${r.deep.slice(0,3).map(d=>d.name).join(', ')}`:`${r.houses} producers for ${r.n} wines`),'seller-how-makers')}
        {vv('shelf')&&line('In shops or through an agency',vv('shelf'),'seller-how-shelf')}
        {line('Grape or appellation',vv('labels')||(h.byGrape>=0.55?`Mostly named by grape (${pc(h.byGrape)})`:h.byPlace>=0.55?`Mostly named by place (${pc(h.byPlace)})`:`Grape names and places about evenly (${pc(h.byGrape)} by grape)`),'seller-how-labels')}
        {line('Established or emerging',vv('regions')||(h.emerging>0?`${pc(h.emerging)} from emerging countries`:'Established regions only'),'seller-how-regions')}</>,'seller-how-producers')}
      {group('The list’s make-up',<>
        {r.old!=null&&line('Old World and New',`${pc(r.old)} Old World · ${pc(1-r.old)} New World`,'seller-how-world')}
        {h.localName&&line(`${h.localName} wine`,h.local?`${pc(h.local)} of the list`:'None on the list','seller-how-local')}
        {h.deepRegions.length>0&&line('Depth',h.deepRegions.map(d=>`${d.name} (${d.n} producers)`).join(' · '),'seller-how-depth')}
        {line('Traditional or alternative',h.alt?`${pc(h.alt)} orange, natural or other alternative styles`:'Traditional styles only','seller-how-alt')}
        {h.famGlass!=null&&line('By the glass against the list',`${pc(h.famGlass)} of pours are names guests know, against ${pc(h.famList)} of the list`,'seller-how-btg')}</>,'seller-how-makeup')}</div></div>; }
Object.assign(window,{SellerCarry,SellerRetail,SellerStoryCard,SellerDNACard,SellerAimCard,SellerPriorityCard,SellerPriorityTags});

/* What each prospect has cost to run (SellerCosts): Vinterest's own team only, never a customer. */
function SellerCostsTab(){ const T=useTheme(), acc=_sAcc(), [,tick]=React.useState(0);
  React.useEffect(()=>{ const h=()=>tick(n=>n+1); window.addEventListener('vinterest:seller-costs',h); try{ SellerShared.sync(); }catch(e){} return ()=>window.removeEventListener('vinterest:seller-costs',h); },[]);
  const rows=SellerCosts.rows(), open=SellerProspect.openId(), mine=rows.find(r=>r.id===open)||null, M=n=>SellerCosts.money(n), N=n=>(n||0).toLocaleString('en'), all=rows.reduce((t,r)=>t+r.usd,0);
  const name=r=>r.id===SellerCosts.NEW?'Lists read, prospect not built yet':r.name||(r.id==='eloise'?'Eloise (the sample)':r.id), day=t=>t?new Date(t).toLocaleDateString('en',{day:'numeric',month:'short'}):'';
  const th={..._sCaps,fontSize:'10px',color:T.mid,textAlign:'left',padding:'8px 10px',borderBottom:`1px solid ${_sLine}`}, td={fontSize:14,fontFamily:C.P,color:T.ink,padding:'8px 10px',borderTop:`1px solid ${_sLine}`,verticalAlign:'top'}, num={textAlign:'right',fontVariantNumeric:'tabular-nums'};
  const what=l=>l.purpose==='voice'?`${N(l.chars)} characters`:l.purpose==='fetch'?'':l.purpose==='acclaim_search'?`${N(l.s)} searches`:'';
  return <div data-testid="seller-costs">
    <div style={{fontSize:14,fontFamily:C.P,color:'#F2B84B',marginBottom:14}}>Internal. What each prospect has cost Vinterest to run, counted from 8 December 2026. Customers never see this tab.</div>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:10,marginBottom:14}}>
      <_STile testid="seller-costs-this" label="This prospect" value={mine?M(mine.usd):'$0'} note={mine?`${N(mine.calls)} calls`:'Nothing counted yet'}/>
      <_STile testid="seller-costs-all" label="Every prospect" value={M(all)} note={`${rows.length} with a cost`}/>
      <_STile label="Most expensive" value={rows[0]?M(rows[0].usd):'$0'} note={rows[0]?name(rows[0]):''}/></div>
    <_SCard title="This prospect, by what it was for" testid="seller-costs-lines" right={mine?name(mine):null}>
      {!mine?<div style={{fontSize:14,fontFamily:C.P,color:T.ink2}}>Nothing has been counted for this prospect yet. Costs are counted from the first call made after this tab shipped.</div>:
      <div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse'}}><thead><tr><th style={th}>For</th><th style={th}>Model</th><th style={{...th,...num}}>Calls</th><th style={{...th,...num}}>Tokens in</th><th style={{...th,...num}}>From cache</th><th style={{...th,...num}}>Tokens out</th><th style={{...th,...num}}>Cost</th></tr></thead>
        <tbody>{mine.lines.map(l=><tr key={l.k} data-testid="seller-costs-line"><td style={td}>{l.label}{what(l)&&<span style={{color:T.mid}}> · {what(l)}</span>}</td><td style={{...td,color:T.ink2}}>{l.model}</td><td style={{...td,...num}}>{N(l.n)}</td><td style={{...td,...num}}>{l.in!=null?N((l.in||0)+(l.cw||0)):''}</td><td style={{...td,...num}}>{l.cr!=null?N(l.cr):''}</td><td style={{...td,...num}}>{l.out!=null?N(l.out):''}</td><td style={{...td,...num,color:acc}}>{l.purpose==='fetch'?'free':M(l.usd)}</td></tr>)}
          <tr><td style={{...td,fontWeight:500}} colSpan={2}>Total</td><td style={{...td,...num}}>{N(mine.calls)}</td><td style={td} colSpan={3}></td><td style={{...td,...num,color:acc,fontWeight:500}} data-testid="seller-costs-total">{M(mine.usd)}</td></tr></tbody></table></div>}
    </_SCard>
    <div style={{height:14}}/>
    <_SCard title="Every prospect" testid="seller-costs-prospects" right={M(all)}>
      {!rows.length?<div style={{fontSize:14,fontFamily:C.P,color:T.ink2}}>Nothing counted yet.</div>:
      <div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse'}}><thead><tr><th style={th}>Prospect</th><th style={th}>Most expensive part</th><th style={th}>By</th><th style={th}>Last</th><th style={{...th,...num}}>Calls</th><th style={{...th,...num}}>Cost</th></tr></thead>
        <tbody>{rows.map(r=><tr key={r.id} data-testid="seller-costs-prospect"><td style={{...td,fontWeight:r.id===open?500:400}}>{name(r)}</td><td style={{...td,color:T.ink2}}>{r.lines[0]?`${r.lines[0].label} ${M(r.lines[0].usd)}`:''}</td><td style={{...td,color:T.ink2}}>{r.people.join(', ')}</td><td style={{...td,color:T.ink2}}>{day(r.last)}</td><td style={{...td,...num}}>{N(r.calls)}</td><td style={{...td,...num,color:acc}}>{M(r.usd)}</td></tr>)}</tbody></table></div>}
    </_SCard>
    <div style={{fontSize:14,fontFamily:C.P,color:T.mid,lineHeight:1.5,marginTop:12}}>Claude calls are priced from their own token counts at each model's list price. The voice is ${SellerCosts.TTS_PER_1K.toFixed(2)} per 1,000 characters and counts a line the server already had as if it were new; a web search adds ${SellerCosts.SEARCH_EACH.toFixed(2)}. Work done signed out stays on that device until it signs in.</div>
  </div>; }
Object.assign(window,{SellerCostsTab});

/* The bar at the top of every page while something is running (SellerWork): like a browser's download, it says what,
   how far and about how long is left, fills with the clock between parts (SellerWork.frac, ticked each second), and goes
   when the work is done. A bar that loops is only for work whose size isn't known yet. */
function SellerProgress(){ const T=useTheme(), acc=_sAcc(), [,tick]=React.useState(0);
  React.useEffect(()=>{ const h=()=>tick(n=>n+1), t=setInterval(h,1000), ev=['vinterest:seller-building','vinterest:seller-brief','vinterest:seller-costs']; ev.forEach(e=>window.addEventListener(e,h)); return ()=>{ clearInterval(t); ev.forEach(e=>window.removeEventListener(e,h)); }; },[]);
  const jobs=SellerWork.jobs(); if(!jobs.length) return null;
  return <div data-testid="seller-progress" role="status" style={{flexShrink:0,background:'#0b0b0c',borderBottom:`1px solid ${_sLine}`}}>
    <style>{'@keyframes sWorkSlide{0%{left:-30%}100%{left:100%}}'}</style>
    {jobs.map(j=>{ const pct=j.frac!=null?Math.round(100*j.frac):null;
      return <div key={j.k} data-testid={'seller-progress-'+j.k}>
        <div style={{display:'flex',justifyContent:'space-between',gap:14,alignItems:'baseline',padding:'7px 16px 6px',..._sCaps,fontSize:'11px'}}>
          <span style={{color:T.ink,minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{j.label}{j.total?<span style={{color:T.mid}}> · {j.did} of {j.total} parts</span>:null}</span>
          <span style={{color:T.mid,whiteSpace:'nowrap'}}>{pct!=null?pct+'%':''}{j.left!=null?(pct!=null?' · ':'')+SellerWork.words(j.left):''}</span></div>
        <div role="progressbar" aria-label={j.label} aria-valuemin={0} aria-valuemax={100} {...(pct!=null?{'aria-valuenow':pct}:{})} style={{position:'relative',height:3,background:_sLine,overflow:'hidden'}}>
          {pct!=null?<div style={{position:'absolute',left:0,top:0,bottom:0,width:Math.max(2,100*j.frac)+'%',background:acc,transition:'width 1s linear'}}/>:<div style={{position:'absolute',top:0,bottom:0,width:'30%',background:acc,animation:'sWorkSlide 1.4s linear infinite'}}/>}</div>
      </div>; })}
  </div>; }
Object.assign(window,{SellerProgress});
