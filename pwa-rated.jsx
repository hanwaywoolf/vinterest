/* Vinterest — the screen after a rating, and the pieces it shares with the scan result and the
   "learn more" cards (Carey, 28 Dec 2026: the screen after rating had no value on it and looked
   dated; the cards looked out of date too). Everything stands on the page between hairlines:
   no box, no icon in a tile. */
const _capOf=T=>({fontSize:12,fontWeight:600,color:T.mid,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'});

/* "I'd buy this again", as the one clear action beside a rating: straight under it after a scan and on the
   wine's own page (Carey, 28 Dec 2026: it weighs in the match, TasteMatch.BUY_X, so it can't be a quiet row
   among the optional questions; a bottle already rated had nowhere to say it at all). It says what the
   tap does, and saves as it's tapped. */
/* half: a cell of ActionPair, under the rating it goes with. */
function BuyAgain({wine,style,half}){ const T=useTheme();
  const [on,setOn]=React.useState(()=>(WineHistory.find(wine)||wine).buy_again===true);
  const flip=()=>{ const v=!on, e=WineHistory.find(wine); setOn(v); Motion.tick(v?'good':'light'); if(e) WineHistory.setTasting(e.name,e.vintage,{buy_again:v}); };
  if(half) return <div role="checkbox" aria-checked={on} tabIndex={0} data-testid="buy-again" onClick={flip} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); flip(); } }}
    style={{..._pairCell,background:on?_alpha(T.green,0.16):'transparent',cursor:'pointer'}}>
    <Icon n={on?'check':'cart'} sz={22} col={on?T.green:T.ink}/>
    <div style={{fontSize:16,color:T.ink,fontFamily:C.P,lineHeight:1.25}}>{on?'On your Buy again list':'I\'d buy this again'}</div>
    <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.4}}>{on?'Counts for more in your matches':'Makes it count for more in your matches'}</div>
  </div>;
  return <div role="checkbox" aria-checked={on} tabIndex={0} data-testid="buy-again" onClick={flip} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); flip(); } }}
    style={{display:'flex',alignItems:'center',gap:14,padding:'15px 16px',border:`1px solid ${on?T.green:T.ink}`,background:on?_alpha(T.green,0.16):'transparent',cursor:'pointer',...style}}>
    <Icon n={on?'check':'cart'} sz={22} col={on?T.green:T.ink}/>
    <div style={{flex:1,minWidth:0}}>
      <div style={{fontSize:18,color:T.ink,fontFamily:C.P,lineHeight:1.25}}>{on?'On your Buy again list':'I\'d buy this again'}</div>
      <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.4,marginTop:3}}>{on?'It counts for more in your matches. Tap to take it off.':'Tap to make it count for more in your matches.'}</div>
    </div>
  </div>;
}

/* Two actions side by side on a rated wine's page, in the columns of the rating and the match above them:
   buy it again under the rating, the cellar under the match (Carey, 28 Dec 2026). */
const _pairCell={flex:'1 1 0',minWidth:0,boxSizing:'border-box',display:'flex',flexDirection:'column',alignItems:'center',textAlign:'center',gap:7,padding:'16px 10px'};
function ActionPair({wine,nav,showPro}){ const T=useTheme();
  return <div data-testid="wine-actions" style={{display:'flex',border:`1px solid ${T.line}`}}>
    <BuyAgain wine={wine} half/>
    <div aria-hidden="true" style={{width:1,background:T.line}}/>
    <CellarCount wine={wine} nav={nav} showPro={showPro} half/>
  </div>;
}

/* The rating itself, large, then Buy again, then what it told us (Rated.findings). */
function RatedMoment({wine,rating,onChange}){ const T=useTheme();
  const found=React.useMemo(()=>Rated.findings(wine,rating),[wine&&wine.name,rating]);
  const tone={good:T.tone.good,neutral:T.tone.neutral,plain:T.ink};
  return <div data-testid="rated-moment">
    <div style={{display:'flex',alignItems:'center',gap:18,paddingBottom:found.length?22:8}}>
      <RatingDot n={rating} size={84}/>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:28,fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.1,letterSpacing:'-0.02em'}}>{ParkerScale.label(rating)}</div>
        <div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:6}}>Saved to My Wines{onChange&&<> · <span role="button" tabIndex={0} onClick={onChange} onKeyDown={e=>{ if(e.key==='Enter') onChange(); }} style={{color:T.ink,textDecoration:'underline',textUnderlineOffset:3,cursor:'pointer',padding:'6px 0'}}>Change it</span></>}</div>
      </div>
    </div>
    <BuyAgain wine={wine} style={{marginBottom:found.length?26:0}}/>
    {found.length>0&&<div data-testid="rated-findings">
      <div style={{..._capOf(T),paddingBottom:14}}>What it told us</div>
      {found.map((f,i)=><Finding key={f.key} first={i===0} fig={f.fig} col={tone[f.tone]} title={f.title} body={f.body} wide={82} testid="rated-finding"/>)}
    </div>}
  </div>;
}

/* One way on: a title, a line, a chevron (or its own mark on the right). The first in a list is large. */
function GoRow({title,sub,onOpen,right,large,testid,first}){ const T=useTheme();
  return <div role="button" tabIndex={0} data-testid={testid} onClick={onOpen} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); onOpen(); } }}
    style={{display:'flex',alignItems:'center',gap:14,padding:large?'18px 0':'14px 0',borderTop:first?'none':`1px solid ${T.line}`,cursor:'pointer'}}>
    <div style={{flex:1,minWidth:0}}>
      <div style={{fontSize:large?22:17,fontWeight:large?200:400,color:T.ink,fontFamily:C.P,lineHeight:1.25}}>{title}</div>
      {sub&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.4,marginTop:3}}>{sub}</div>}
    </div>
    {right||<Icon n="chevron" sz={14} col={T.mid}/>}
  </div>;
}

/* What we expect them to give it, drawn on their own scale: the range their rating should fall in
   more often than not (TasteMatch.band), the expected rating in the middle, their usual for the
   type as a tick, and what they gave it once they have. */
function MatchScale({match,rated}){ const T=useTheme();
  const b=React.useMemo(()=>TasteMatch.band(match),[match]); if(!b) return null;
  const avg=match.breakdown.avg, e=match.expected, col=T.tone[match.tone];
  const from=Math.max(ParkerScale.MIN,Math.floor((Math.min(b.lo,avg,rated||100)-4)/5)*5), at=v=>`${(Math.max(from,Math.min(100,v))-from)/(100-from)*100}%`;
  const many=match.breakdownLabel;
  return <div data-testid="match-scale">
    <div style={{display:'flex',alignItems:'baseline',gap:12}}>
      <span style={{fontSize:'44px',fontWeight:200,color:col,fontFamily:C.P,lineHeight:1,letterSpacing:'-0.03em',whiteSpace:'nowrap'}}>{b.lo}–{b.hi}</span>
      <span style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.4}}>{rated?'where we thought you\'d land':'where you\'d land more often than not'}, {e} at the middle</span>
    </div>
    <div aria-hidden="true" style={{position:'relative',height:24,marginTop:16}}>
      <div style={{position:'absolute',left:0,right:0,top:10,height:4,background:T.dark?'rgba(255,255,255,0.12)':'rgba(0,0,0,0.09)'}}/>
      <div data-grow="1" style={{position:'absolute',left:at(b.lo),width:`calc(${at(b.hi)} - ${at(b.lo)})`,top:10,height:4,background:col,boxShadow:T.dark?`0 0 10px ${_alpha(col,0.6)}`:'none'}}/>
      <div style={{position:'absolute',left:at(avg),top:3,width:2,height:18,marginLeft:-1,background:T.ink}}/>
      {rated>0&&<div style={{position:'absolute',left:at(rated),top:4,width:16,height:16,borderRadius:8,marginLeft:-8,background:ParkerScale.fill(rated),border:`2px solid ${T.ink}`,boxSizing:'border-box'}}/>}
    </div>
    <div style={{display:'flex',justifyContent:'space-between',fontSize:12,color:T.mid,fontFamily:C.P,marginTop:4}}><span>{from}</span><span>{rated>0?`Dot: your ${rated}. `:''}Tick: your usual, {avg}</span><span>100</span></div>
    {b.checked&&<div data-testid="match-record" style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginTop:10}}>Set by how close we've come before: within {TasteMatch.CAL_CLOSE} points on {b.close} of your {b.n} rated {many}.</div>}
  </div>;
}

/* Where a vintage is in its life, on its own years: release, the best years lit, now. */
function DrinkLine({w,col}){ const T=useTheme(), pc=x=>`${Math.round(x*100)}%`, c=T.lift(col);
  return <div data-testid="drink-line">
    <div style={{fontSize:24,fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.2}}>{w.word}</div>
    <div style={{fontSize:14,color:T.mid,fontFamily:C.P,marginTop:3}}>{w.line}{w.source==='estimate'?' · a rough estimate':''}</div>
    <div aria-hidden="true" style={{position:'relative',height:22,marginTop:12}}>
      <div style={{position:'absolute',left:0,right:0,top:9,height:4,background:T.dark?'rgba(255,255,255,0.12)':'rgba(0,0,0,0.09)'}}/>
      <div data-grow="1" style={{position:'absolute',left:pc(w.fromAt),width:pc(w.toAt-w.fromAt),top:9,height:4,background:c,boxShadow:T.dark?`0 0 10px ${_alpha(c,0.6)}`:'none'}}/>
      <div style={{position:'absolute',left:pc(w.at),top:2,width:2,height:18,marginLeft:-1,background:T.ink}}/>
    </div>
    <div style={{display:'flex',justifyContent:'space-between',fontSize:12,color:T.mid,fontFamily:C.P,marginTop:2}}><span>{w.vintage}</span><span>Lit: its best years. Tick: now</span><span>{w.to}+</span></div>
  </div>;
}

/* Checked facts as rows: a capitals label over what it says, a hairline over each. */
function FactLines({rows}){ const T=useTheme(), r=rows.filter(x=>x&&x[0]&&x[1]); if(!r.length) return null;
  return <div data-testid="fact-lines">{r.map(([k,v])=><div key={k} style={{borderTop:`1px solid ${T.line}`,padding:'13px 0'}}>
    <div style={_capOf(T)}>{k}</div><div style={{fontSize:16,color:T.ink,fontFamily:C.P,lineHeight:1.45,marginTop:4}}>{v}</div>
  </div>)}</div>;
}
Object.assign(window,{BuyAgain,ActionPair,RatedMoment,GoRow,MatchScale,DrinkLine,FactLines});
