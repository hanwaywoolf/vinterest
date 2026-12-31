/* Vinny's walkthroughs on screen (seller-tour.js): the part a step is about lit up, everything else dimmed, and a card
   from Vinny saying what changed and what to look at, or what someone's note said, with Back, Next and, for a note, Done.
   It puts the app where the step is (agency, prospect, tab) before it looks for the part. */
function SellerTourLayer({go,phone,tabs}){ const T=_S_FLAT, acc=TeamBrand.GOLD, [,tick]=React.useState(0), [box,setBox]=React.useState(null), [lost,setLost]=React.useState(false), [busy,setBusy]=React.useState(false);
  React.useEffect(()=>{ const f=()=>tick(x=>x+1); ['vinterest:seller-tour','vinterest:seller-feedback'].forEach(e=>window.addEventListener(e,f)); return ()=>['vinterest:seller-tour','vinterest:seller-feedback'].forEach(e=>window.removeEventListener(e,f)); },[]);
  const s=SellerTour.state(), step=s?SellerTour.step():null, n=s?SellerTour.steps(s).length:0, note=s&&s.kind==='notes'?step:null;
  const key=s?s.kind+':'+s.i+':'+(step&&(step.id||step.at)):'';
  // Put the app where the step is, then find the part and keep the light on it.
  React.useEffect(()=>{ if(!s||!step) return; setBox(null); setLost(false); let gone=false, tries=0, t=null;
    const can=k=>!tabs||tabs.some(x=>x.k===k);
    if(note){ const w=SellerTour.where(note); if(!w.page){ const ag=SellerTour.agencyFor(note); if(ag&&ag!==SellerAgency.id()){ SellerAgency.set(ag); return; }
        const pid=SellerTour.prospectFor((note.context||{}).prospect); if(pid&&pid!=='here') SellerProspect.open(pid); if(note.tab&&can(note.tab)) go(note.tab); } }
    else { const pid=SellerTour.loaded(); if(pid&&pid!=='here') SellerProspect.open(pid); if(step.prep==='dna'&&SellerDNA.view()!=='full'&&!phone) SellerDNA.setView('full'); if(can(step.tab)) go(step.tab); }
    const find=()=>note?(SellerTour.where(note).page?null:SellerFeedback.find(note)):document.querySelector(`[data-testid="${step.at}"]`);
    let el=null, scrolled=false;
    const look=()=>{ if(gone) return; if(!el||!el.isConnected){ el=find(); scrolled=false; }
      if(el){ if(!scrolled){ scrolled=true; try{ el.scrollIntoView({block:'center',behavior:'smooth'}); }catch(e){} } const r=el.getBoundingClientRect(); if(r.width&&r.height) setBox(b=>b&&Math.abs(b.top-r.top)<1&&Math.abs(b.left-r.left)<1&&Math.abs(b.height-r.height)<1&&Math.abs(b.width-r.width)<1?b:{top:r.top,left:r.left,width:r.width,height:r.height}); }
      else if(++tries>14) setLost(true); };
    t=setInterval(look,250); look(); return ()=>{ gone=true; clearInterval(t); }; },[key]);
  React.useEffect(()=>{ if(!s) return; const k=e=>{ if(e.key==='Escape') SellerTour.end(); if(e.key==='ArrowRight') SellerTour.go(1); if(e.key==='ArrowLeft') SellerTour.go(-1); }; window.addEventListener('keydown',k); return ()=>window.removeEventListener('keydown',k); },[!!s]);
  if(!s||!step) return null;
  const pad=8, cap={..._sCaps,fontSize:'10px',color:T.mid}, w=note?SellerTour.where(note):null, by=note?note.added_by[0].toUpperCase()+note.added_by.slice(1):'';
  const when=note?SellerMarket.date(note.created_at,{day:'numeric',month:'short'}):'';
  const done=()=>{ setBusy(true); SellerFeedback.set(note.id,'done').catch(()=>{}).then(()=>{ setBusy(false); SellerTour.go(1); }); };
  return <div data-testid="seller-tour" data-kind={s.kind} style={{position:'absolute',inset:0,zIndex:80,pointerEvents:'none'}}>
    {box?<div data-testid="seller-tour-light" style={{position:'fixed',top:box.top-pad,left:box.left-pad,width:box.width+pad*2,height:box.height+pad*2,border:`2px solid ${acc}`,boxShadow:`0 0 0 9999px rgba(0,0,0,0.58), 0 0 24px ${_alpha(acc,0.5)}`,transition:'top .25s, left .25s, width .25s, height .25s'}}/>
      :<div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.45)'}}/>}
    <div data-testid="seller-tour-card" role="dialog" aria-label="Vinny’s walkthrough" style={{position:'fixed',pointerEvents:'auto',...(phone?{left:10,right:10,bottom:'calc(env(safe-area-inset-bottom) + 10px)'}:{left:24,bottom:24,width:400}),
        maxHeight:phone?'55%':'60%',overflowY:'auto',background:'#0c0c0d',border:`1px solid ${_alpha(acc,0.6)}`,borderLeft:`3px solid ${acc}`,boxShadow:'0 12px 44px rgba(0,0,0,0.75)',color:T.ink,padding:'14px 16px',fontFamily:C.P}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:10}}>
        <span style={{..._sCaps,fontSize:'10px',color:acc}}>Vinny · {s.kind==='updates'?'What’s new':'Notes left'} · {s.i+1} of {n}</span>
        <span role="button" tabIndex={0} aria-label="End the walkthrough" data-testid="seller-tour-end" onClick={()=>SellerTour.end()} style={{fontSize:'20px',lineHeight:1,color:T.ink2,cursor:'pointer'}}>×</span></div>
      {note?<>
        <div data-testid="seller-tour-where" style={{fontSize:13,color:T.mid,marginTop:8,lineHeight:1.45}}>{w.line}</div>
        <div style={{...cap,marginTop:10}}>{by} wrote, {when}</div>
        <div data-testid="seller-tour-note" style={{fontSize:14,lineHeight:1.55,marginTop:4,whiteSpace:'pre-wrap'}}>{note.note}</div>
        {!w.page&&note.snippet&&<div style={{fontSize:13,color:T.mid,marginTop:8,lineHeight:1.45}}>On: “{note.snippet}”</div>}
        {w.page&&<a data-testid="seller-tour-page" href={SellerTour.INTERNAL} target="_blank" rel="noopener" style={{..._sCaps,fontSize:'11px',color:acc,textDecoration:'none',display:'inline-block',marginTop:10}}>Open the internal page →</a>}
        {!w.page&&lost&&<div data-testid="seller-tour-lost" style={{fontSize:13,color:'#F2B84B',marginTop:8,lineHeight:1.45}}>I can’t find that part on the page now: it may have moved, or the prospect may not be on this device.</div>}</>
      :<>
        <div data-testid="seller-tour-title" style={{fontSize:18,fontWeight:500,marginTop:8,lineHeight:1.3}}>{step.title}</div>
        <div style={{fontSize:14,lineHeight:1.55,marginTop:6,color:T.ink2}}>{step.what}</div>
        <div style={{marginTop:10,paddingLeft:10,borderLeft:`2px solid ${_alpha(acc,0.6)}`}}><div style={cap}>For you to look at</div><div data-testid="seller-tour-review" style={{fontSize:14,lineHeight:1.5,marginTop:2}}>{step.review}</div></div>
        {lost&&<div data-testid="seller-tour-lost" style={{fontSize:13,color:T.mid,marginTop:8,lineHeight:1.45}}>{phone?'This part is on a larger screen.':'This part shows on a prospect you loaded yourself: open one from Prospects to see it.'}</div>}</>}
      <div style={{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap',marginTop:14}}>
        {s.i>0&&<TeamBtn small onClick={()=>SellerTour.go(-1)} testid="seller-tour-back">Back</TeamBtn>}
        {note&&<TeamBtn small onClick={busy?undefined:done} disabled={busy} testid="seller-tour-done">Done</TeamBtn>}
        <TeamBtn small primary onClick={()=>SellerTour.go(1)} testid="seller-tour-next">{s.i+1>=n?'Finish':'Next'}</TeamBtn></div>
    </div></div>; }
Object.assign(window,{SellerTourLayer});
