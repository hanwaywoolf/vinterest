/* Feedback's screens (seller-feedback.js decides what a note holds): the layer that listens for a right click or a long
   hold while signed in and opens the box, and the list of what's been left. */
function SellerFeedbackLayer({tab,card}){ const T=useTheme(), acc=_sAcc(), [at,setAt]=React.useState(null), [note,setNote]=React.useState(''), [busy,setBusy]=React.useState(false), [err,setErr]=React.useState(''), [saved,setSaved]=React.useState(false), box=React.useRef(null);
  const open=(el,x,y)=>{ if(!SellerFeedback.on()||!SellerFeedback.takes(el)) return false; const r=el.getBoundingClientRect();
    setAt({...SellerFeedback.where(el),rect:{left:r.left,top:r.top,width:r.width,height:r.height},x,y}); setNote(''); setErr(''); setSaved(false); return true; };
  React.useEffect(()=>{ let timer=null, start=null, held=0;
    // A right click (with Shift, the browser's own menu); Android also sends one after a long hold, which the hold has already taken.
    const menu=e=>{ if(e.shiftKey) return; if(Date.now()-held<1200){ e.preventDefault(); return; } if(open(e.target,e.clientX,e.clientY)) e.preventDefault(); };
    const stop=()=>{ if(timer){ clearTimeout(timer); timer=null; } start=null; };
    const down=e=>{ if(e.touches.length!==1){ stop(); return; } const t=e.touches[0], el=e.target; start={x:t.clientX,y:t.clientY};
      timer=setTimeout(()=>{ timer=null; if(open(el,start.x,start.y)) held=Date.now(); },SellerFeedback.HOLD_MS); };
    const move=e=>{ const t=e.touches[0]; if(start&&t&&Math.hypot(t.clientX-start.x,t.clientY-start.y)>SellerFeedback.MOVE) stop(); };
    document.addEventListener('contextmenu',menu); document.addEventListener('touchstart',down,{passive:true}); document.addEventListener('touchmove',move,{passive:true}); document.addEventListener('touchend',stop); document.addEventListener('touchcancel',stop);
    return ()=>{ stop(); document.removeEventListener('contextmenu',menu); document.removeEventListener('touchstart',down); document.removeEventListener('touchmove',move); document.removeEventListener('touchend',stop); document.removeEventListener('touchcancel',stop); }; },[]);
  React.useEffect(()=>{ if(at&&box.current) box.current.focus(); },[at]);
  React.useEffect(()=>{ if(!at) return; const k=e=>{ if(e.key==='Escape'&&!busy) setAt(null); }; window.addEventListener('keydown',k); return ()=>window.removeEventListener('keydown',k); },[at,busy]);
  if(!at) return null;
  const save=()=>{ if(busy||!note.trim()) return; setBusy(true); setErr('');
    SellerFeedback.add(note,at,tab,{card:card||undefined}).then(()=>{ setBusy(false); setSaved(true); setTimeout(()=>setAt(null),900); }).catch(e=>{ setBusy(false); setErr((e&&e.message)||'That could not be saved.'); }); };
  const r=at.rect;
  return <div data-feedback data-testid="seller-feedback-layer" style={{position:'fixed',inset:0,zIndex:90,fontFamily:C.P}}>
    <div onClick={()=>{ if(!busy) setAt(null); }} style={{position:'absolute',inset:0,background:'rgba(0,0,0,0.66)'}}/>
    <div aria-hidden="true" style={{position:'absolute',left:r.left-3,top:r.top-3,width:r.width+6,height:r.height+6,border:`2px solid ${acc}`,pointerEvents:'none'}}/>
    <div role="dialog" aria-modal="true" aria-label="Leave feedback" data-testid="seller-feedback-box" style={{position:'absolute',left:'50%',top:'50%',transform:'translate(-50%,-50%)',width:'min(92vw, 720px)',maxHeight:'88vh',overflowY:'auto',background:'#0A0A0A',border:`1px solid ${acc}`,padding:'22px 22px 20px',color:T.ink}}>
      <div style={{..._sCaps,color:acc}}>Feedback</div>
      <div style={{fontSize:22,fontWeight:300,marginTop:6,lineHeight:1.25}}>What should change here?</div>
      <div data-testid="seller-feedback-where" style={{fontSize:13,color:T.mid,marginTop:8,lineHeight:1.5}}>{[tab&&('On '+tab),at.target&&at.target.split(' < ')[0]].filter(Boolean).join(' · ')}{at.snippet?<span> · “{at.snippet.length>90?at.snippet.slice(0,87)+'…':at.snippet}”</span>:null}</div>
      <textarea ref={box} data-testid="seller-feedback-note" value={note} onChange={e=>setNote(e.target.value)} onKeyDown={e=>{ if((e.metaKey||e.ctrlKey)&&e.key==='Enter') save(); }} maxLength={SellerFeedback.NOTE_MAX} placeholder="Say what's wrong, or what you'd want instead." aria-label="Your feedback"
        style={{display:'block',width:'100%',boxSizing:'border-box',minHeight:'min(46vh, 320px)',marginTop:14,background:'#000',border:'1px solid rgba(255,255,255,0.22)',color:T.ink,padding:'14px',fontSize:16,lineHeight:1.5,fontFamily:C.P,borderRadius:0,outline:'none',resize:'vertical'}}/>
      {err&&<div data-testid="seller-feedback-error" style={{fontSize:14,color:'#F2B84B',marginTop:10}}>{err}</div>}
      <div style={{display:'flex',gap:10,alignItems:'center',marginTop:16,flexWrap:'wrap'}}>
        <TeamBtn primary onClick={save} testid="seller-feedback-save">{saved?'Saved':busy?'Saving…':'Save'}</TeamBtn>
        <TeamBtn onClick={()=>{ if(!busy) setAt(null); }} testid="seller-feedback-cancel">Cancel</TeamBtn>
        <span style={{fontSize:13,color:T.mid,marginLeft:'auto'}}>Saved as {SellerCloud.user()}</span></div>
    </div></div>; }

/* Everything that's been left, open first: who, when and where, the note, and Done once it's dealt with. */
function SellerFeedbackList({close}){ const T=useTheme(), acc=_sAcc(), [rows,setRows]=React.useState(null), [err,setErr]=React.useState(''), [show,setShow]=React.useState('open'), [copied,setCopied]=React.useState(false);
  const load=()=>SellerFeedback.list().then(r=>{ setRows(r); setErr(''); }).catch(e=>setErr((e&&e.message)||'The feedback could not be loaded.'));
  React.useEffect(()=>{ load(); const k=e=>{ if(e.key==='Escape') close(); }; window.addEventListener('keydown',k); return ()=>window.removeEventListener('keydown',k); },[]);
  const all=rows||[], n={open:all.filter(r=>r.status==='open').length,done:all.filter(r=>r.status==='done').length}, list=all.filter(r=>r.status===show);
  const flip=r=>{ const to=r.status==='open'?'done':'open'; setRows(rs=>rs.map(x=>x.id===r.id?{...x,status:to}:x)); SellerFeedback.set(r.id,to).catch(e=>{ setErr((e&&e.message)||'That could not be saved.'); load(); }); };
  const copy=()=>{ try{ navigator.clipboard.writeText(SellerFeedback.text(all)).then(()=>{ setCopied(true); setTimeout(()=>setCopied(false),1500); }).catch(()=>{}); }catch(e){} };
  return <div data-feedback data-testid="seller-feedback-list" style={{position:'fixed',inset:0,zIndex:80,fontFamily:C.P,display:'flex',justifyContent:'center',alignItems:'flex-start'}}>
    <div onClick={close} style={{position:'absolute',inset:0,background:'rgba(0,0,0,0.72)'}}/>
    <div role="dialog" aria-modal="true" aria-label="Feedback" style={{position:'relative',width:'min(94vw, 860px)',maxHeight:'92vh',overflowY:'auto',marginTop:'4vh',background:'#0A0A0A',border:`1px solid ${_sLine}`,padding:'24px 24px 28px',color:T.ink}}>
      <div style={{display:'flex',justifyContent:'space-between',gap:12,alignItems:'flex-start'}}>
        <div><div style={{..._sCaps,color:acc}}>Feedback</div><div style={{fontSize:26,fontWeight:300,marginTop:6,lineHeight:1.2}}><span style={{fontWeight:500,color:acc}}>{n.open}</span> open, {n.done} done.</div>
          <div style={{fontSize:14,color:T.ink2,marginTop:8,lineHeight:1.5}}>Right click any part of the app to leave a note there, or hold a finger on it on a phone.</div></div>
        <TeamBtn small onClick={close} testid="seller-feedback-close">Close</TeamBtn></div>
      <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',margin:'18px 0 14px'}}>
        <_SPill on={show==='open'} onClick={()=>setShow('open')} testid="seller-feedback-open">Open {n.open}</_SPill><_SPill on={show==='done'} onClick={()=>setShow('done')} testid="seller-feedback-done">Done {n.done}</_SPill>
        {n.open>0&&<span style={{marginLeft:'auto'}}><TeamBtn small onClick={copy} testid="seller-feedback-copy">{copied?'Copied':'Copy the open ones'}</TeamBtn></span>}</div>
      {err&&<div style={{fontSize:14,color:'#F2B84B',marginBottom:12}}>{err}</div>}
      {rows===null&&!err&&<div style={{fontSize:14,color:T.mid}}>Loading…</div>}
      {rows!==null&&!list.length&&<div style={{fontSize:14,color:T.mid}}>{show==='open'?'Nothing open.':'Nothing marked done yet.'}</div>}
      <div>{list.map(r=>{ const c=r.context||{};
        return <div key={r.id} data-testid="seller-feedback-row" style={{borderTop:`1px solid ${_sLine}`,padding:'14px 0',display:'flex',gap:14,alignItems:'flex-start'}}>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:15,lineHeight:1.55,whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{r.note}</div>
            <div style={{fontSize:13,color:T.mid,marginTop:6,lineHeight:1.5}}>{[r.added_by,SellerMarket.date(r.created_at,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}),r.tab&&('on '+r.tab),c.prospect,c.agency&&(c.agency+(c.market?', '+c.market:'')),c.screen].filter(Boolean).join(' · ')}</div>
            {(r.target||r.snippet)&&<div style={{fontSize:13,color:T.mid,marginTop:2,lineHeight:1.5,overflowWrap:'anywhere'}}>{r.target}{r.snippet?<span>{r.target?' · ':''}“{r.snippet}”</span>:null}</div>}</div>
          <TeamBtn small onClick={()=>flip(r)} testid="seller-feedback-flip">{r.status==='open'?'Done':'Reopen'}</TeamBtn></div>; })}</div>
    </div></div>; }
