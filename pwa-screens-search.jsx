/* ── Search by name ──
   A bottle someone knows by name and hasn't had: they type it, pick it from up to five real wines
   (WineSearch in pwa-search.js), pick the year (or skip it), and it opens on the scan screen's
   result with its match, price and where to buy it, plus "See its story". Opened from the camera
   screen's "Search by name". On the dark stage like the rest of the scan flow. */
function WineSearchScreen({nav,back}){ const T=useTheme(), cr=T.lift(C.cr);
  const last=React.useMemo(()=>WineSearch.last()||{},[]);
  const [q,setQ]=React.useState(last.q||'');
  const [state,setState]=React.useState(last.results?'done':'idle');   // idle | busy | done | error
  const [results,setResults]=React.useState(last.results||[]);
  const [err,setErr]=React.useState('');
  const [picked,setPicked]=React.useState(null);
  const inputRef=React.useRef(null);
  React.useEffect(()=>{ if(!last.results) try{ inputRef.current&&inputRef.current.focus(); }catch(e){} },[]);

  async function run(e){
    if(e) e.preventDefault();
    const query=q.trim();
    if(!WineSearch.ready(query)){ setErr('Type a bit more of the name.'); setState('error'); return; }
    setState('busy'); setErr(''); setPicked(null);
    try{
      const list=await WineSearch.find(query);
      setResults(list); setState('done'); WineSearch.setLast({q:query,results:list});
    }catch(x){ setErr((x&&x.message)||'Something went wrong. Try again.'); setState('error'); }
  }
  const typeCol=w=>T.lift(_TYPE_COLORS[WineDNA._t(w.type).replace('é','e')]||C.cr);
  const sub={fontSize:13,fontWeight:700,color:T.mid,letterSpacing:'0.08em',textTransform:'uppercase',fontFamily:C.P};
  const row={background:T.glass,border:`1px solid ${T.line}`,borderRadius:14,padding:'12px 14px',display:'flex',alignItems:'center',gap:12,cursor:'pointer'};
  const years=picked?WineSearch.years(picked,WineSearch.yearOf(q)):null;

  return(
    <div data-testid="wine-search" style={{flex:1,minWidth:0,width:'100%',display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
      <div style={{background:`radial-gradient(ellipse at 50% -20%, ${_alpha(cr,T.dark?0.42:0.14)}, transparent 70%) ${T.dark?T.bg:C.white}`,padding:'14px 20px',borderBottom:`1px solid ${T.line}`,flexShrink:0}}>
        <div style={{display:'flex',alignItems:'center',gap:12}}>
          <div role="button" aria-label="Back" onClick={picked?()=>setPicked(null):back} style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',flexShrink:0}}><Icon n="back" sz={16} col={T.ink}/></div>
          <div style={{fontSize:20,fontWeight:800,color:T.ink,fontFamily:C.P}}>Search by name</div>
        </div>
        <form onSubmit={run} style={{display:'flex',gap:8,marginTop:12}}>
          <div style={{flex:1,minWidth:0,display:'flex',alignItems:'center',gap:8,padding:'10px 12px',borderRadius:12,border:`1.5px solid ${T.line}`,background:T.glass}}>
            <Icon n="search" sz={18} col={T.mid}/>
            <input ref={inputRef} data-testid="wine-search-input" value={q} onChange={e=>setQ(e.target.value)} maxLength={120} enterKeyHint="search"
              placeholder="e.g. Tignanello 2019" aria-label="Wine name"
              style={{flex:1,minWidth:0,border:'none',outline:'none',background:'transparent',fontSize:17,fontFamily:C.P,color:T.ink}}/>
            {q&&<div role="button" aria-label="Clear" onClick={()=>{ setQ(''); setState('idle'); setResults([]); setPicked(null); WineSearch.setLast(null); try{ inputRef.current.focus(); }catch(e){} }} style={{fontSize:20,color:T.mid,cursor:'pointer',lineHeight:1,padding:'0 2px'}}>×</div>}
          </div>
          <button type="submit" data-testid="wine-search-go" disabled={state==='busy'} style={{flexShrink:0,border:'none',borderRadius:12,padding:'0 18px',background:C.cr,color:'#fff',fontSize:16,fontWeight:700,fontFamily:C.P,cursor:'pointer',opacity:state==='busy'?0.6:1}}>Search</button>
        </form>
      </div>

      <div style={{flex:1,overflowY:'auto',padding:'16px 20px 32px',display:'flex',flexDirection:'column',gap:10}}>
        {state==='idle'&&<div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.55}}>Type the name of a bottle you're thinking of buying. Add the producer or the year if you know them. You'll see your match before you buy it.</div>}
        {state==='busy'&&<div data-testid="wine-search-busy" style={{display:'flex',alignItems:'center',gap:10,padding:'8px 2px'}}>
          <div style={{width:16,height:16,borderRadius:8,border:`2px solid ${T.line}`,borderTopColor:cr,animation:'scSpin .8s linear infinite'}}/>
          <span style={{fontSize:15,color:T.mid,fontFamily:C.P}}>Looking it up…</span>
          <style>{'@keyframes scSpin{to{transform:rotate(360deg)}}'}</style>
        </div>}
        {state==='error'&&<div data-testid="wine-search-error" style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>{err}</div>}
        {state==='done'&&!results.length&&<div data-testid="wine-search-none" style={{...row,cursor:'default',flexDirection:'column',alignItems:'flex-start',gap:4}}>
          <div style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P}}>We couldn't find that wine</div>
          <div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>Check the spelling, or add the producer. In a shop, scanning the label always works.</div>
        </div>}

        {state==='done'&&results.length>0&&!picked&&<>
          <div style={sub}>Is it one of these?</div>
          {results.map((w,i)=>(
            <div key={i} data-testid="wine-search-result" role="button" tabIndex={0} onClick={()=>setPicked(w)}
              onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); setPicked(w); } }} style={row}>
              <div style={{width:10,height:10,borderRadius:5,background:typeCol(w),flexShrink:0}}/>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P,lineHeight:1.3}}>{w.name}{w.vintage?` ${w.vintage}`:''}</div>
                <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.4}}>{[w.producer,[w.region,w.country].filter(Boolean).join(', '),WineDNA.grapeLine(w)].filter(Boolean).join(' · ')}</div>
                {w.confidence==='medium'&&<div style={{fontSize:13,color:T.amber,fontFamily:C.P,marginTop:2}}>Some details may be off</div>}
              </div>
              <Icon n="chevron" sz={14} col={T.mid}/>
            </div>
          ))}
          <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.5,marginTop:4}}>Style, grapes and price come from what's known about each wine, not a label.</div>
        </>}

        {picked&&<div data-testid="wine-search-year" style={{display:'flex',flexDirection:'column',gap:12}}>
          <div style={{...row,cursor:'default'}}>
            <div style={{width:10,height:10,borderRadius:5,background:typeCol(picked),flexShrink:0}}/>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P}}>{picked.name}</div>
              <div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{[picked.producer,picked.region||picked.country].filter(Boolean).join(' · ')}</div>
            </div>
          </div>
          <div style={sub}>Which year?</div>
          <div style={{display:'flex',flexWrap:'wrap',gap:8}}>
            {years.nv&&<div role="button" data-testid="wine-search-nv" onClick={()=>WineSearch.open(picked,0,nav)} style={{cursor:'pointer'}}><Pill>NV</Pill></div>}
            {years.years.map(y=><div key={y} role="button" data-testid="wine-search-yr" onClick={()=>WineSearch.open(picked,y,nav)} style={{cursor:'pointer'}}><Pill>{String(y)}</Pill></div>)}
          </div>
          <div role="button" data-testid="wine-search-noyear" onClick={()=>WineSearch.open(picked,0,nav)} style={{fontSize:15,fontWeight:700,color:cr,fontFamily:C.P,cursor:'pointer',marginTop:2}}>Not sure: skip the year →</div>
        </div>}
      </div>
    </div>
  );
}
