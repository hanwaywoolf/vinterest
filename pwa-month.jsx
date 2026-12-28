/* The monthly taste report (TasteMonth, pwa-month.js): the month's figures and its best bottle, then
   what changed, as findings. Home's offer is a line that opens it. */
function MonthOffer({nav,wines}){ const T=useTheme(); const r=React.useMemo(()=>TasteMonth.offer(wines),[wines]);
  if(!r) return null;
  return <div data-testid="month-offer" role="button" onClick={()=>nav('month')} style={{display:'flex',alignItems:'center',gap:12,padding:'14px 0',borderTop:`1px solid ${T.line}`,borderBottom:`1px solid ${T.line}`,cursor:'pointer'}}>
    <div style={{flex:1,minWidth:0}}><div style={{fontSize:17,fontWeight:500,color:T.ink,fontFamily:C.P}}>Your {r.month} in wine</div><div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:1}}>{r.bottles} bottles, and what they did to your taste</div></div><Icon n="chevron" sz={14} col={T.mid}/></div>;
}
function MonthScreen({nav,back,showPro}){ const T=useTheme(), cr=T.lift(C.cr);
  const wines=React.useMemo(()=>WineHistory.getAll(),[]), months=React.useMemo(()=>TasteMonth.months(wines),[wines]);
  const [i,setI]=React.useState(0), r=React.useMemo(()=>months.length?TasteMonth.report(months[i],wines):null,[i,months]), pro=Entitlement.isPro(), scroll=React.useRef(null);
  React.useEffect(()=>{ TasteMonth.seen(); },[]);
  React.useLayoutEffect(()=>{ if(scroll.current) scroll.current.scrollTop=0; },[i]);
  const open=w=>{ Handoff.openWine({demo:false,wine:w,existingRating:w.rating||0}); nav('detail'); };
  const cap={fontSize:12,fontWeight:600,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'}, noun=t=>(WineDNA.NOUNS[t]||['wine','wines'])[1];
  const body=()=>{
    if(!r) return <div data-testid="month-empty" style={{paddingTop:28}}><div style={{fontSize:32,fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.12}}>No report yet</div>
      <div style={{fontSize:16,color:T.mid,fontFamily:C.P,lineHeight:1.5,marginTop:10}}>A month with {TasteMonth.MIN} bottles or more gets one, on the 1st of the next: what you drank, and what it did to your taste.</div></div>;
    const d=r.usual!=null&&r.avg!=null?r.avg-r.usual:null, facts=[{v:r.bottles,l:'bottles'},...(r.avg!=null?[{v:r.avg,l:'average'}]:[]),...(r.news.length?[{v:r.news.length,l:'new to you'}]:[])];
    const shown=r.news.slice(0,TasteMonth.NEW_SHOWN), changes=r.moves.length+(r.surprise?1:0)+(r.liked?1:0)+(d!=null?1:0)+(shown.length?1:0);
    return <>
      <div style={{padding:'24px 0 18px'}}><h1 style={{margin:0,fontSize:38,fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.05,letterSpacing:'-0.02em'}}>{r.month}</h1></div>
      <div data-testid="month-facts" style={{display:'flex',gap:6,paddingBottom:18}}>{facts.map((g,k)=><div key={g.l} style={{flex:1,borderLeft:k?`1px solid ${T.line}`:'none',paddingLeft:k?12:0}}><div style={{fontSize:'34px',fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1,letterSpacing:'-0.02em'}}>{g.v}</div><div style={{fontSize:12,color:T.mid,fontFamily:C.P,marginTop:4}}>{g.l}</div></div>)}</div>
      {r.best&&<div data-testid="month-best" role="button" onClick={()=>open(r.best)} style={{borderTop:`1px solid ${T.line}`,padding:'16px 0',display:'flex',gap:14,alignItems:'center',cursor:'pointer'}}><RatingDot n={r.best.rating} size={56}/><div style={{flex:1,minWidth:0}}><div style={{...cap,color:cr}}>Bottle of the month</div><div style={{fontSize:20,fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.2,marginTop:3}}>{WineDNA.nameYear(r.best)}</div></div></div>}
      {!changes?<div style={{borderTop:`1px solid ${T.line}`,padding:'16px 0',fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.5}}>A month much like the ones before it: the same kinds of wine, rated the way you usually do.</div>
      :!pro?<div data-testid="month-pro" style={{borderTop:`1px solid ${T.line}`,padding:'18px 0'}}><div style={{fontSize:22,fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.2}}>{changes} thing{changes===1?'':'s'} changed in your taste</div><div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.45,margin:'6px 0 14px'}}>What moved, what was new to you and the bottle that surprised us are part of Pro.</div><Btn primary small style={{display:'inline-block'}} onClick={()=>showPro('month')}>See Pro</Btn></div>
      :<div data-testid="month-changes" style={{borderTop:`1px solid ${T.line}`,paddingTop:18}}>
        <div style={{...cap,color:T.mid,marginBottom:14}}>What changed</div>
        {(()=>{ const out=[];
          if(d!=null) out.push({k:'avg',fig:d>0?`+${d}`:d<0?`−${-d}`:'0',col:d>0?T.green:d<0?T.tone.bad:T.ink,title:d>0?'You liked this month more than usual':d<0?'A harder month to please you':'Right on your usual',body:`You averaged ${r.avg}, against ${r.usual} before.`});
          r.moves.forEach(m=>{ const A=WineDNA.AXES[m.axis].name; out.push({k:m.type+m.axis,fig:m.to,small:true,title:m.moved?`Your ${noun(m.type)} moved to ${m.to.toLowerCase()} ${A.toLowerCase()}`:`Your ${noun(m.type)} leaned toward ${m.to.toLowerCase()} ${A.toLowerCase()}`,body:m.moved?`They were ${m.from.toLowerCase()} before.`:`Usually ${m.from.toLowerCase()}, ${m.to.toLowerCase()} this month.`,go:()=>{ UserPrefs.openDNA(m.type); nav('profile'); }}); });
          if(r.surprise){ const s=r.surprise; out.push({k:'sur',fig:s.diff>0?`+${s.diff}`:`−${-s.diff}`,col:s.diff>0?T.green:T.tone.bad,title:`${WineDNA.nameYear(s.wine)} surprised us`,body:`We'd have guessed ${s.expected}. You gave it ${s.wine.rating}.`,go:()=>open(s.wine)}); }
          if(r.liked) out.push({k:'liked',fig:r.liked.n,title:`${r.liked.name}, again and again`,body:`${r.liked.n} of the ${r.liked.of} you rated 90 or more.`});
          return out.map((f,k)=><Finding key={f.k} testid="month-finding" first={!k} fig={f.small?<span style={{fontSize:'15px',fontWeight:500,letterSpacing:0,lineHeight:1.2,display:'block',paddingTop:4}}>{f.fig}</span>:f.fig} col={f.col} title={f.title} body={f.body} onOpen={f.go}/>); })()}
        {shown.length>0&&<div data-testid="month-new" style={{borderTop:`1px solid ${T.line}`,paddingTop:16}}><div style={{...cap,color:T.mid}}>New to you</div>
          {shown.map((n,k)=><div key={n.kind+n.name} role="button" onClick={()=>open(n.wine)} style={{display:'flex',alignItems:'center',gap:12,padding:'12px 0',borderTop:k?`1px solid ${T.line}`:'none',cursor:'pointer'}}>
            <div style={{flex:1,minWidth:0}}><div style={{fontSize:17,fontWeight:500,color:T.ink,fontFamily:C.P}}>{n.name}</div><div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{`Your first ${n.kind==='country'?'wine from there':n.kind==='region'?'from this region':'of this grape'} · ${WineDNA.nameYear(n.wine)}`}</div></div>{n.wine.rating>0&&<RatingDot n={n.wine.rating} size={36}/>}</div>)}
          {r.news.length>shown.length&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P,paddingTop:4}}>And {r.news.length-shown.length} more.</div>}</div>}
      </div>}
    </>; };
  const nb=(l,to,ok)=><button aria-label={l} disabled={!ok} onClick={()=>setI(to)} style={{border:`1px solid ${T.line}`,background:'transparent',width:38,height:34,display:'inline-flex',alignItems:'center',justifyContent:'center',opacity:ok?1:0.3,cursor:ok?'pointer':'default',transform:l==='Earlier month'?'rotate(180deg)':'none'}}><Icon n="chevron" sz={13} col={T.ink}/></button>;
  return <div data-testid="screen-month" style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
    <_CourseHead title={r?r.name:'Your month in wine'} back={back} right={months.length>1?<div style={{display:'flex',gap:6}}>{nb('Earlier month',i+1,i<months.length-1)}{nb('Later month',i-1,i>0)}</div>:null}/>
    <div ref={scroll} style={{flex:1,overflowY:'auto'}}><div style={{maxWidth:720,margin:'0 auto',padding:'0 20px 96px'}}>{body()}</div></div>
  </div>;
}
