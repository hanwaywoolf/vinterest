/* The cellar's screens (Cellar, pwa-cellar.js): the count on a bottle (CellarCount, on the wine's own
   screen), the way in on My Wines (CellarLink), and the cellar itself. */

/* The bottle's life as a line: its best years lit, today marked. */
function CellarWindow({win,col}){ const T=useTheme(); if(!win) return null;
  const pct=x=>`${Math.round(x*1000)/10}%`;
  return <div aria-hidden="true" style={{position:'relative',height:9,marginTop:7}}>
    <div style={{position:'absolute',left:0,right:0,top:4,height:1,background:T.line}}/>
    <div style={{position:'absolute',left:pct(win.fromAt),width:pct(Math.max(0.03,win.toAt-win.fromAt)),top:3,height:3,background:col}}/>
    <div style={{position:'absolute',left:`calc(${pct(win.at)} - 1px)`,top:0,width:2,height:9,background:T.ink}}/>
  </div>;
}

/* − 2 + : the count of a bottle at home, or one Add button while there's none. Going past the free plan's wines opens the Pro sheet. */
function CellarStepper({wine,onChange,showPro}){ const T=useTheme();
  const n=Cellar.n(WineHistory.find(wine)||wine);
  const go=to=>{ const r=Cellar.set(wine,to); if(!r){ if(to>0&&showPro) showPro('cellar'); return; } Motion.tick('light'); if(onChange) onChange(r); };
  const b={width:42,height:38,border:'none',background:'transparent',color:T.ink,fontSize:'20px',fontWeight:300,fontFamily:C.P,cursor:'pointer',padding:0};
  if(!n) return <button data-testid="cellar-stepper" aria-label="One more in your cellar" onClick={()=>go(1)} style={{height:40,padding:'0 14px',border:`1px solid ${T.line}`,background:'transparent',color:T.ink,fontSize:12,fontWeight:500,letterSpacing:'0.12em',textTransform:'uppercase',fontFamily:C.P,cursor:'pointer',flexShrink:0}}>Add</button>;
  return <div data-testid="cellar-stepper" style={{display:'inline-flex',alignItems:'center',border:`1px solid ${T.line}`,flexShrink:0}}>
    <button aria-label="One fewer in your cellar" onClick={()=>go(n-1)} style={b}>−</button>
    <span aria-live="polite" aria-label={`${n} in your cellar`} style={{minWidth:26,textAlign:'center',fontSize:'17px',color:T.ink,fontFamily:C.P}}>{n}</span>
    <button aria-label="One more in your cellar" onClick={()=>go(n+1)} style={b}>+</button>
  </div>;
}

/* On a wine's own screen: how many are at home and when to open them. half: a cell of ActionPair, which is
   itself the button while there are none. */
function CellarCount({wine,nav,showPro,half}){ const T=useTheme();
  const [,redraw]=React.useState(0);
  const w=WineHistory.find(wine)||wine, n=Cellar.n(w), at=Cellar.when(w), col=T.lift(_typeCol(w));
  if(half){
    const add=()=>{ const r=Cellar.set(w,1); if(!r){ if(showPro) showPro('cellar'); return; } Motion.tick('light'); redraw(x=>x+1); };
    const sub={fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.4};
    if(!n) return <div data-testid="wine-cellar" role="button" tabIndex={0} onClick={add} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); add(); } }} style={{..._pairCell,cursor:'pointer'}}>
      <Icon n="wine" sz={22} col={T.ink}/>
      <div style={{fontSize:16,color:T.ink,fontFamily:C.P,lineHeight:1.25}}>Add to my cellar</div>
      <div style={sub}>Got one at home? We'll say when to open it</div>
    </div>;
    return <div data-testid="wine-cellar" style={_pairCell}>
      <CellarStepper wine={w} showPro={showPro} onChange={()=>redraw(x=>x+1)}/>
      <div style={sub}>{at.line}</div>
      <span role="button" onClick={()=>nav('cellar')} style={{fontSize:14,color:T.ink,fontFamily:C.P,cursor:'pointer',padding:'2px 0'}}>See your cellar →</span>
    </div>;
  }
  return <Flat><div data-testid="wine-cellar" style={{display:'flex',alignItems:'center',gap:14}}>
    <div style={{flex:1,minWidth:0}}>
      <div style={{fontSize:12,fontWeight:600,color:col,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'}}>In your cellar</div>
      <div style={{fontSize:15,color:T.ink,fontFamily:C.P,lineHeight:1.4,marginTop:3}}>{n?at.line:'Got one at home? We\'ll tell you when to open it.'}</div>
      {n>0&&<span role="button" onClick={()=>nav('cellar')} style={{display:'inline-block',fontSize:13,color:T.mid,fontFamily:C.P,marginTop:3,cursor:'pointer'}}>See your cellar →</span>}
    </div>
    <CellarStepper wine={w} showPro={showPro} onChange={()=>redraw(x=>x+1)}/>
  </div></Flat>;
}

/* The way in, under My Wines' filters. */
function CellarLink({wines,nav}){ const T=useTheme();
  const line=Cellar.line(wines);
  return <div role="button" tabIndex={0} data-testid="cellar-link" onClick={()=>nav('cellar')} style={{display:'flex',alignItems:'center',gap:12,padding:'14px 16px',borderBottom:`1px solid ${T.line}`,cursor:'pointer'}}>
    <div style={{flex:1,minWidth:0}}>
      <div style={{fontSize:17,fontWeight:500,color:T.ink,fontFamily:C.P}}>Your cellar</div>
      <div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:1}}>{line||'Count the bottles you have at home, and know when to open them'}</div>
    </div>
    <Icon n="chevron" sz={14} col={T.mid}/>
  </div>;
}

/* A bottle of it: what they thought of it (or its match), its window, how many, and Open one. */
function CellarRow({r,first,match,onOpenWine,onOpenOne}){ const T=useTheme();
  const {w,win}=r, n=Cellar.n(w), col=T.lift(_typeCol(w)), flag=Regions.wineFlag(w), m=match, pct=m&&m.pct!=null?m.pct:null;
  const place=MyWines.subline(w); // with the producer: plenty of bottles are just "Reserva"
  return <div data-testid="cellar-row" style={{display:'flex',gap:14,padding:'15px 0',borderTop:first?'none':`1px solid ${T.line}`}}>
    <div style={{width:48,flexShrink:0,paddingTop:2}}>
      {w.rating>0?<RatingDot n={w.rating} size={44}/>:pct!=null?<div style={{fontSize:'28px',fontWeight:200,letterSpacing:'-0.03em',lineHeight:1,fontFamily:C.P,color:T.tone[m.tone]}}>{pct}<span style={{fontSize:'13px'}}>%</span></div>
        :<span aria-hidden="true" style={{width:44,height:44,borderRadius:22,border:`1.5px dashed ${col}`,display:'flex',alignItems:'center',justifyContent:'center',boxSizing:'border-box',fontSize:'17px',color:col,fontFamily:C.P}}>?</span>}
    </div>
    <div style={{flex:1,minWidth:0}}>
      <div role="button" tabIndex={0} onClick={()=>onOpenWine(w)} style={{cursor:'pointer'}}>
        <div style={{fontSize:12,fontWeight:600,color:col,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'}}>{MyWines.lead(w)}</div>
        <div style={{fontSize:17,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.25,marginTop:1}}>{WineDNA.shownName(w)}</div>
        <div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:2}}>{flag&&<span className="vflag" aria-hidden="true" style={{marginRight:6}}>{flag}</span>}{place}</div>
        <CellarWindow win={win} col={col}/>
      </div>
      <div style={{display:'flex',alignItems:'center',gap:10,marginTop:8}}>
        <span style={{flex:1,minWidth:0,fontSize:13,color:T.ink2,fontFamily:C.P,lineHeight:1.35}}><span data-testid="cellar-n" style={{fontWeight:500,color:T.ink}}>{n} bottle{n===1?'':'s'}</span>{win?` · ${win.line.charAt(0).toLowerCase()+win.line.slice(1)}`:''}</span>
        <button onClick={()=>onOpenOne(w)} aria-label={`Open one ${WineDNA.nameYear(w)}`} style={{border:`1px solid ${T.line}`,background:'transparent',color:T.ink,padding:'8px 11px',fontSize:12,fontWeight:500,letterSpacing:'0.1em',textTransform:'uppercase',fontFamily:C.P,cursor:'pointer',whiteSpace:'nowrap'}}>Open one</button>
      </div>
    </div>
  </div>;
}

/* Adding from the wines they've already scanned: a search and a count beside each. */
function CellarAdd({wines,nav,showPro,onDone,onChange}){ const T=useTheme();
  const [q,setQ]=React.useState(''), [shown,setShown]=React.useState(30);
  const list=MyWines.query(wines,{q});
  return <div data-testid="cellar-add">
    <div style={{fontSize:'26px',fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.15,letterSpacing:'-0.02em',paddingTop:16}}>What do you have at home?</div>
    <div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginTop:6}}>Count the ones you've already scanned. A bottle that isn't here yet: scan its label, then count it on its own page.</div>
    <div style={{display:'flex',gap:10,margin:'14px 0 6px'}}>
      <Btn primary small onClick={onDone}>Done</Btn>
      <Btn small onClick={()=>nav('camera')}>Scan a bottle</Btn>
    </div>
    <div style={{display:'flex',alignItems:'center',gap:8,padding:'12px 0',borderBottom:`1px solid ${T.line}`}}>
      <Icon n="search" sz={17} col={T.mid}/>
      <input value={q} onChange={e=>{ setQ(e.target.value); setShown(30); }} placeholder="Search your wines" aria-label="Search your wines" style={{flex:1,minWidth:0,border:'none',outline:'none',background:'transparent',fontSize:16,fontFamily:C.P,color:T.ink}}/>
    </div>
    {list.slice(0,shown).map(w=><div key={w.name+'|'+w.vintage} data-testid="cellar-pick" style={{display:'flex',alignItems:'center',gap:12,padding:'12px 0',borderBottom:`1px solid ${T.line}`}}>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:16,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.25}}>{WineDNA.shownName(w)}</div>
        <div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:1}}>{MyWines.subline(w)}</div>
      </div>
      <CellarStepper wine={w} showPro={showPro} onChange={onChange}/>
    </div>)}
    {!list.length&&<div style={{fontSize:15,color:T.mid,fontFamily:C.P,padding:'18px 0'}}>{wines.length?'No wines match.':'Every bottle you scan lands here.'}</div>}
    {list.length>shown&&<div style={{paddingTop:14}}><Btn small onClick={()=>setShown(s=>s+30)}>Show more</Btn></div>}
  </div>;
}

/* What's for dinner? A tapped dish or a typed one, and the bottles at home that go with it (Cellar.pairWith). */
function CellarDinner({list,wines,onOpenWine,onOpenOne}){ const T=useTheme(), cr=T.lift(C.cr);
  const [text,setText]=React.useState(''), [dish,setDish]=React.useState(null);
  const r=React.useMemo(()=>dish?Cellar.pairWith(dish,list,wines):null,[dish,list.length,wines]);
  const ask=d=>{ d=String(d||'').trim(); if(!d) return; setText(d); setDish(d); Motion.tick('light'); };
  const clear=()=>{ setText(''); setDish(null); };
  const cap={fontSize:12,fontWeight:600,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'};
  return <div data-testid="cellar-dinner" style={{borderTop:`1px solid ${T.line}`,padding:'16px 0 18px'}}>
    <div style={{...cap,color:T.mid}}>With dinner</div>
    <form onSubmit={e=>{ e.preventDefault(); ask(text); if(document.activeElement) document.activeElement.blur(); }} style={{display:'flex',alignItems:'center',gap:8,borderBottom:`1px solid ${T.line}`,marginTop:4}}>
      <input value={text} onChange={e=>setText(e.target.value)} placeholder="What are you eating?" aria-label="What are you eating?" enterKeyHint="search" maxLength={60} style={{flex:1,minWidth:0,border:'none',outline:'none',background:'transparent',fontSize:20,fontWeight:200,fontFamily:C.P,color:T.ink,padding:'8px 0'}}/>
      {(text||dish)&&<button type="button" onClick={clear} aria-label="Clear" style={{border:'none',background:'transparent',color:T.mid,fontSize:'20px',lineHeight:1,padding:8,cursor:'pointer'}}>×</button>}
      <button type="submit" style={{border:'none',background:'transparent',color:text.trim()?T.ink:T.mid,padding:'8px 0 8px 6px',fontSize:12,fontWeight:500,letterSpacing:'0.12em',textTransform:'uppercase',fontFamily:C.P,cursor:'pointer'}}>Find</button>
    </form>
    <div className="sc-scroll" style={{display:'flex',gap:8,overflowX:'auto',padding:'12px 0 2px'}}>
      {Cellar.DISHES.map(d=>{ const on=dish===d; return <div key={d} role="button" aria-pressed={on} onClick={()=>on?clear():ask(d)} style={{flexShrink:0,padding:'6px 11px',border:`1px solid ${on?cr:T.line}`,background:on?_alpha(cr,T.dark?0.2:0.08):'transparent',fontSize:14,color:on?T.ink:T.mid,fontFamily:C.P,cursor:'pointer'}}>{d}</div>; })}
    </div>
    {r&&<div data-testid="dinner-result" aria-live="polite" style={{paddingTop:14}}>
      {!r.known?<div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.45}}>We don't know that dish. Try its main ingredient, like chicken, salmon or mushrooms.</div>
      :!r.picks.length?<div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.45}}>Nothing in your cellar is a natural match.{r.buy.length?` Look for ${r.buy.join(' or ')}.`:''}</div>
      :r.picks.map((x,i)=>{ const col=T.lift(_typeCol(x.w)); return <div key={x.w.name+'|'+x.w.vintage} data-testid="dinner-pick" style={i?{borderTop:`1px solid ${T.line}`,padding:'13px 0 0',marginTop:13}:{borderLeft:`3px solid ${col}`,paddingLeft:14}}>
        <div style={{...cap,color:col}}>{i?MyWines.lead(x.w):r.close?'The closest you have':'Open this one'}</div>
        <div role="button" onClick={()=>onOpenWine(x.w)} style={{fontSize:i?17:'28px',fontWeight:i?500:200,color:T.ink,fontFamily:C.P,lineHeight:i?1.25:1.12,letterSpacing:i?0:'-0.02em',marginTop:i?1:5,cursor:'pointer'}}>{WineDNA.nameYear(x.w)}</div>
        <div style={{fontSize:i?13:15,color:i?T.mid:T.ink2,fontFamily:C.P,lineHeight:1.45,marginTop:i?2:6}}>{i&&x.say===r.picks[0].say?x.taste||'Goes for the same reason.':x.why}{!i&&r.close&&r.buy.length?` Better still, ${r.buy.join(' or ')}.`:''}{x.young?' It\'s still young, but it\'s the best match you have.':x.key==='soon'?' Its best years are running out, so it\'s a good night for it.':''}</div>
        {!i&&<div style={{marginTop:12}}><Btn primary small style={{display:'inline-block'}} onClick={()=>onOpenOne(x.w)}>Open it</Btn></div>}
      </div>; })}
    </div>}
  </div>;
}

function CellarScreen({nav,back,showPro}){ const T=useTheme(), cr=T.lift(C.cr);
  const [v,setV]=React.useState(0), [type,setType]=React.useState(null), [adding,setAdding]=React.useState(false), [undo,setUndo]=React.useState(null);
  const timer=React.useRef(null), scroll=React.useRef(null); React.useEffect(()=>()=>clearTimeout(timer.current),[]);
  const wines=React.useMemo(()=>WineHistory.getAll(),[v]);
  const all=Cellar.list(wines), tKey=w=>WineDNA._t(w.type)||'red', types=_MW_TYPES.filter(([k])=>all.some(w=>tKey(w)===k));
  const list=type?all.filter(w=>tKey(w)===type):all;
  const groups=Cellar.groups(list), pick=React.useMemo(()=>Cellar.tonight(list,wines),[wines,type]);
  const matches=React.useMemo(()=>{ const c={}, out={}; all.forEach(w=>{ if(!(w.rating>0)) try{ out[w.name+'|'+w.vintage]=TasteMatch.assess(w,wines,c); }catch(e){} }); return out; },[wines]);
  const left=Cellar.left(wines), redraw=()=>setV(x=>x+1), toTop=()=>{ if(scroll.current) scroll.current.scrollTop=0; };
  const openWine=w=>{ Handoff.openWine({demo:false,wine:w,existingRating:w.rating||0}); nav('detail'); };
  /* Opening one takes it off the count. One they haven't rated goes to its rating; for the rest a line says what's left. */
  const openOne=w=>{ const r=Cellar.open(w); if(!r) return; Motion.tick('good');
    if(!(w.rating>0)){ Handoff.openWine({demo:false,source:'history',view:'rate',wine:r.wine}); return nav('identified'); }
    redraw(); setUndo({wine:r.wine,undo:r.undo}); clearTimeout(timer.current); timer.current=setTimeout(()=>setUndo(null),6000); };
  return <div data-testid="screen-cellar" style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg,position:'relative'}}>
    <div style={{padding:'14px 16px 12px',display:'flex',alignItems:'center',gap:12,flexShrink:0,borderBottom:`1px solid ${T.line}`}}>
      <div onClick={adding?()=>{ setAdding(false); toTop(); }:back} role="button" aria-label="Back" style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',flexShrink:0}}><Icon n="back" sz={16} col={T.ink}/></div>
      <div style={{flex:1,minWidth:0,fontSize:22,fontWeight:200,color:T.ink,fontFamily:C.P}}>Your cellar</div>
      {!adding&&all.length>0&&<Btn small onClick={()=>{ setAdding(true); toTop(); }}>Add</Btn>}
    </div>
    <div ref={scroll} style={{flex:1,overflowY:'auto'}}><div style={{maxWidth:720,margin:'0 auto',padding:'0 16px 96px'}}>
      {adding?<CellarAdd wines={wines} nav={nav} showPro={showPro} onChange={redraw} onDone={()=>{ setAdding(false); toTop(); }}/>
      :!all.length?<div data-testid="cellar-empty" style={{paddingTop:28}}>
        <div style={{fontSize:'34px',fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.1,letterSpacing:'-0.02em'}}>What's in the rack?</div>
        <div style={{fontSize:16,color:T.mid,fontFamily:C.P,lineHeight:1.5,margin:'12px 0 20px'}}>Count the bottles you have at home. We'll tell you which are ready, which to leave, and which one to open tonight.</div>
        <Btn primary small style={{display:'inline-block'}} onClick={()=>wines.length?setAdding(true):nav('camera')}>{wines.length?'Add bottles':'Scan a bottle'}</Btn>
        {left!==Infinity&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:14}}>Free holds {Cellar.FREE_WINES} wines, as many bottles of each as you like. Pro holds them all.</div>}
      </div>
      :<>
        <div data-testid="cellar-glance" style={{display:'flex',gap:6,padding:'18px 0 16px'}}>
          {Cellar.glance(all).map((g,i)=><div key={i} style={{flex:1,minWidth:0,borderLeft:i?`1px solid ${T.line}`:'none',paddingLeft:i?10:0}}>
            <div style={{fontSize:'28px',fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1,letterSpacing:'-0.02em'}}>{g.v}</div>
            <div style={{fontSize:12,color:T.mid,fontFamily:C.P,marginTop:4}}>{g.l}</div>
          </div>)}
        </div>
        {types.length>1&&<div className="sc-scroll" style={{display:'flex',gap:8,overflowX:'auto',paddingBottom:14}}>
          {[[null,'All'],...types].map(([k,l])=>{ const on=type===k, col=k?T.lift(_TYPE_COLORS[k]||C.cr):T.ink;
            return <div key={l} role="button" aria-pressed={on} onClick={()=>setType(on?null:k)} style={{flexShrink:0,display:'inline-flex',alignItems:'center',gap:6,padding:'6px 11px',border:`1px solid ${on?col:T.line}`,background:on&&k?_alpha(col,T.dark?0.2:0.08):'transparent',cursor:'pointer',fontSize:14,fontWeight:500,color:on?T.ink:T.mid,fontFamily:C.P}}>{k&&<span aria-hidden="true" style={{width:8,height:8,borderRadius:4,background:col}}/>}{l}</div>; })}
        </div>}
        {pick&&<div data-testid="cellar-tonight" style={{borderTop:`1px solid ${T.line}`,borderLeft:`3px solid ${T.lift(_typeCol(pick.w))}`,padding:'16px 0 18px 14px'}}>
          <div style={{fontSize:12,fontWeight:600,color:T.lift(_typeCol(pick.w)),fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'}}>Open tonight</div>
          <div role="button" onClick={()=>openWine(pick.w)} style={{fontSize:'28px',fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.12,letterSpacing:'-0.02em',marginTop:5,cursor:'pointer'}}>{WineDNA.nameYear(pick.w)}</div>
          <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.45,margin:'6px 0 12px'}}>{pick.why}</div>
          <Btn primary small style={{display:'inline-block'}} onClick={()=>openOne(pick.w)}>Open it</Btn>
        </div>}
        <CellarDinner list={list} wines={wines} onOpenWine={openWine} onOpenOne={openOne}/>
        <div data-rise="">{groups.map(g=><div key={g.key} data-testid="cellar-group" data-group={g.key} style={{borderTop:`1px solid ${T.line}`,paddingTop:16}}>
          <div style={{fontSize:12,fontWeight:600,color:g.key==='soon'?(T.dark?T.amber:'#8A5500'):g.key==='keep'||g.key==='past'?T.mid:T.green,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'}}>{g.label}</div>
          <div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:2}}>{g.why}</div>
          {g.rows.map((r,i)=><CellarRow key={r.w.name+'|'+r.w.vintage} r={r} first={!i} match={matches[r.w.name+'|'+r.w.vintage]} onOpenWine={openWine} onOpenOne={openOne}/>)}
        </div>)}</div>
        <div style={{borderTop:`1px solid ${T.line}`,paddingTop:14,fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.5}}>The best years are our estimate, from the wine's type, style and year. How it's been stored matters too.
          {left!==Infinity&&<span role="button" onClick={()=>showPro('cellar')} style={{display:'block',marginTop:8,color:cr,cursor:'pointer'}}>{left?`Room for ${left} more wine${left===1?'':'s'} on the free plan. Pro holds them all`:`That's the free plan's ${Cellar.FREE_WINES} wines. Pro holds them all`} →</span>}
        </div>
      </>}
    </div></div>
    {undo&&<div data-testid="cellar-undo" style={{position:'absolute',left:16,right:16,bottom:96,zIndex:60,background:C.ink,border:'1px solid rgba(255,255,255,0.16)',color:'#fff',padding:'12px 14px',display:'flex',alignItems:'center',gap:10}}>
      <span style={{flex:1,fontSize:14,fontFamily:C.P,lineHeight:1.35}}>Enjoy it. {Cellar.n(undo.wine)?`${Cellar.n(undo.wine)} left`:'That was the last one'}.</span>
      <span role="button" onClick={()=>{ Cellar.undo(undo.wine,undo.undo); setUndo(null); redraw(); }} style={{fontSize:14,fontWeight:500,color:'#F2C94C',fontFamily:C.P,cursor:'pointer'}}>Undo</span>
    </div>}
  </div>;
}
