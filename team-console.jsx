/* The management console (docs/business.md, "The management console"): the same /team/ app laid out
   for a tablet or a laptop browser, for a manager or buyer. A sidebar of sections and a page for
   each; every figure comes from TeamReport (never computed here), every number opens the people or
   wines behind it, and nothing a manager changes bypasses the draft and Publish path. Dark stage
   throughout. `?view=console` forces it on a narrow window too (the sidebar becomes a row of chips)
   so it can be checked on a phone. Sales figures are labelled "Demo data" while the till is the
   demo's invented sales (TeamSales.demo). */
const CONSOLE_SECTIONS=[
  {k:'dash',label:'Dashboard',icon:'home'},{k:'sales',label:'Sales Insights',icon:'cart'},{k:'team',label:'Team',icon:'user'},{k:'training',label:'Training',icon:'bolt',only:()=>TeamData.consoleLook()==='preview'},{k:'wines',label:'Wines',icon:'wine'},{k:'cocktails',label:'Cocktails',icon:'wine',only:()=>TeamData.cocktails().length>0},{k:'menu',label:'Menu',icon:'fork'},
  {k:'upload',label:'Upload',icon:'camera'},{k:'pos',label:'Integrations',icon:'bolt'},{k:'admin',label:'Admin',icon:'edit'},
];
// Money on the console is written in full with its thousands grouped ("$12,480"), never shortened to "12.5k".
const _cMoney=(n,{dp=0}={})=>TeamData.money(n,{dp});
const _cPct=v=>v==null?'—':`${Math.round(v*100)}%`;
const _cAgo=ms=>{ if(!ms) return 'never'; const d=Math.round((Date.now()-ms)/86400000); return d<=0?'today':d===1?'yesterday':`${d} days ago`; };
const _cDate=ms=>new Date(ms).toLocaleDateString(undefined,{day:'numeric',month:'short'});
/* A section heading on a console page. */
const _cH=(T,t,sub,right)=><div style={{display:'flex',alignItems:'flex-end',justifyContent:'space-between',gap:12,margin:'0 0 12px'}}><div><div style={{fontSize:22,fontWeight:800,color:T.ink,fontFamily:C.P,lineHeight:1.2}}>{t}</div>{sub&&<div style={{fontSize:14,color:T.mid,fontFamily:C.P,marginTop:3,lineHeight:1.45}}>{sub}</div>}</div>{right}</div>;
const _cLabel=(T,t,right)=><div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,fontSize:12,fontWeight:700,color:T.ink,fontFamily:C.P,letterSpacing:'0.08em',textTransform:'uppercase',margin:'0 0 10px'}}><span style={{display:'flex',alignItems:'center',gap:8,minWidth:0}}><span style={{width:3,height:12,borderRadius:2,background:T.lift(C.cr),flexShrink:0}}/><span>{t}</span></span>{right}</div>;
/* A second section inside the same card: a divider above it, so it never reads as the tail of the one before. */
const _cSub=(T,t,right)=><div style={{marginTop:18,paddingTop:14,borderTop:`1px solid ${T.line}`}}>{_cLabel(T,t,right)}</div>;
const _cNote=(T,t)=><div style={{fontSize:12,color:T.mid,fontFamily:C.P,marginTop:10,lineHeight:1.45}}>{t}</div>;
/* A wine's name with its type's dot before it. */
const _cWineLead=(T,w)=><span style={{width:8,height:8,borderRadius:4,background:_tTypeCol(T,w.type),flexShrink:0,display:'inline-block'}}/>;
/* A small chip: a count with a colour that says what kind of thing it is. */
const _cGrey='#A8ACB3';
const _cChip=(T,label,col)=>{ const c=/^#/.test(col||'')?col:_cGrey; return <span style={{display:'inline-flex',alignItems:'center',gap:5,padding:'2px 8px',borderRadius:8,border:`1px solid ${_alpha(c,0.45)}`,background:_alpha(c,0.12),fontSize:12,fontWeight:600,color:c,fontFamily:C.P,whiteSpace:'nowrap'}}>{label}</span>; };
/* A row with a thin bar: the dot, the name, the figure at the right, the bar in the given colour under. */
function _CRow({lead,label,value,share,col,sub,right,onClick,testid}){ const T=useTheme();
  return <div role={onClick?'button':undefined} data-testid={testid} onClick={onClick} style={{padding:'8px 0',borderTop:`1px solid ${T.line}`,cursor:onClick?'pointer':'default'}}>
    <div style={{display:'flex',justifyContent:'space-between',gap:8,alignItems:'center',fontSize:13,fontFamily:C.P,color:T.ink}}><span style={{display:'flex',alignItems:'center',gap:8,minWidth:0}}>{lead}<span style={{fontWeight:600,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{label}</span></span>{value!=null&&<span style={{fontVariantNumeric:'tabular-nums',fontWeight:600,flexShrink:0}}>{value}</span>}</div>
    {share!=null&&<div style={{position:'relative',height:6,borderRadius:3,background:T.line,marginTop:6}}><div style={{position:'absolute',left:0,top:0,bottom:0,width:`${Math.max(2,Math.min(100,100*share))}%`,borderRadius:3,background:col||T.lift(C.cr)}}/></div>}
    {(sub||right)&&<div style={{display:'flex',justifyContent:sub?'space-between':'flex-start',alignItems:'center',gap:8,marginTop:5,flexWrap:'wrap'}}>{sub&&<span style={{fontSize:12,color:T.mid,fontFamily:C.P,lineHeight:1.4,minWidth:0}}>{sub}</span>}{right&&<span style={{display:'flex',gap:6,flexShrink:0}}>{right}</span>}</div>}
  </div>; }
/* "Demo data": on every sales figure while the till is invented. */
/* The console's Tonight: two columns of chips, tap to 86 a dish or feature a wine. */
/* Tonight on the dashboard shows what's set (the dishes 86'd and the wines on feature, each a tap to clear it) and opens the
   picker of the whole menu and list only on "Change tonight", remembered on this device (TeamFold), so it never takes the
   first screen of the dashboard. */
function _CTonight({tn,bump,me}){ const T=useTheme(), sps=TeamShift.specials(), drafts=TeamShift.drafts(), st=TeamShift.status(), reg=TeamShift.register(), [prev,setPrev]=React.useState(false);
  // What the briefing holds beyond the chips, in a line, while the card is compact.
  const shiftLine=[sps.length&&`${sps.length} special${sps.length>1?'s':''}${sps.some(s=>s.status==='soldout')?` (${sps.filter(s=>s.status==='soldout').length} sold out)`:''}`,drafts.length&&`${drafts.length} to approve`,st.empty?null:!st.sent?'briefing not sent':st.changed?'briefing changed since it was sent':`briefing read by ${reg.read} of ${reg.total}`].filter(Boolean).join(' · ');
  const preview=prev&&<div style={{position:'fixed',inset:0,zIndex:60}}><TeamBriefing pid={me.id} preview onAck={()=>setPrev(false)}/></div>;
  const chip=(kind,id,name,on,col)=>kind==='feature'&&TeamData.wine(id)?<TeamWineChip key={kind+id} w={TeamData.wine(id)} name={name} testid={`dash-tonight-${kind}`} pressed={on} onClick={()=>{ TeamData.toggleTonight(kind,id); bump(); }} style={{margin:'0 6px 6px 0'}}/>:<span key={kind+id} role="button" data-testid={`dash-tonight-${kind}`} aria-pressed={on} onClick={()=>{ TeamData.toggleTonight(kind,id); bump(); }} style={{display:'inline-block',padding:'5px 11px',borderRadius:12,border:`1px solid ${on?col:T.line}`,background:on?_alpha(col,0.14):'transparent',color:on?T.ink:T.mid,fontSize:13,fontFamily:C.P,cursor:'pointer',margin:'0 6px 6px 0'}}>{name}</span>;
  const [more,setMore]=React.useState(false), [pick,setPick]=React.useState(()=>!TeamFold.folded('dash-tonight-pick',true)), ds=TeamData.dishes(), ws=TeamData.wines();
  const togglePick=()=>setPick(p=>{ TeamFold.set('dash-tonight-pick',p); return !p; });
  const offD=ds.filter(x=>tn.off.includes(x.id)), featW=ws.filter(x=>tn.feature.includes(x.id)), cr=T.lift(C.cr);
  const btn=<span role="button" data-testid="dash-tonight-change" aria-expanded={pick} onClick={togglePick} style={{fontSize:13,fontWeight:700,color:cr,fontFamily:C.P,cursor:'pointer'}}>{pick?'Done':offD.length||featW.length?'Change tonight':'Set tonight'}</span>;
  if(!pick) return <div data-testid="dash-tonight-set">
    {offD.length||featW.length?<div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:14,marginBottom:8}}>
      <div>{_cLabel(T,"86'd tonight")}<div>{offD.length?offD.map(x=>chip('off',x.id,x.name,true,'#F28B7D')):<span style={{fontSize:13,color:T.mid,fontFamily:C.P}}>Nothing 86'd</span>}</div></div>
      <div>{_cLabel(T,'On feature')}<div>{featW.length?featW.map(x=>chip('feature',x.id,TeamData.short(x),true,'#5FD48F')):<span style={{fontSize:13,color:T.mid,fontFamily:C.P}}>Nothing on feature</span>}</div></div></div>
    :<div style={{fontSize:14,color:T.ink2,fontFamily:C.P,marginBottom:8}}>Nothing 86'd or on feature tonight.</div>}
    {shiftLine&&<div data-testid="dash-shift-line" style={{fontSize:14,color:drafts.length||(!st.empty&&(!st.sent||st.changed))?T.amber:T.ink2,fontFamily:C.P,marginBottom:8}}>{shiftLine.charAt(0).toUpperCase()+shiftLine.slice(1)}</div>}
    {btn}</div>;
  return <div>{preview}<div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:14}}>
    <div>{_cLabel(T,"86'd tonight")}<div>{(more?ds:[...offD,...ds.filter(x=>!tn.off.includes(x.id))].slice(0,10)).map(x=>chip('off',x.id,x.name,tn.off.includes(x.id),'#F28B7D'))}</div></div>
    <div>{_cLabel(T,'On feature')}<div>{(more?ws:[...featW,...ws.filter(x=>!tn.feature.includes(x.id))].slice(0,10)).map(x=>chip('feature',x.id,TeamData.short(x),tn.feature.includes(x.id),'#5FD48F'))}</div></div>
    <div role="button" onClick={()=>setMore(x=>!x)} style={{fontSize:13,fontWeight:700,color:cr,fontFamily:C.P,cursor:'pointer'}}>{more?'Fewer':'Show the whole list and menu'}</div>
    <div style={{textAlign:'right'}}>{btn}</div>
  </div><TeamShiftManage pid={me.id} preview={()=>setPrev(true)}/></div>; }
function _CDemoTag(){ const T=useTheme(); if(!TeamSales.demo()) return null; return <span data-testid="demo-tag" style={{fontSize:11,fontWeight:700,fontFamily:C.P,color:T.amber,border:`1px solid ${T.amber}66`,borderRadius:6,padding:'1px 6px',letterSpacing:'0.04em'}}>Demo data</span>; }
/* A stat tile: label, value, an optional signed delta against the period before, and a line under it. */
function _CStat({label,value,delta,up='good',sub,onClick,testid,hero,demo}){ const T=useTheme();
  const col=delta==null||delta===0?T.mid:(delta>0)===(up==='good')?T.green:T.tone.bad;
  // Every tile in a row is the same shape: a one-line label, the value at one size, two lines of room under it.
  return <Card onClick={onClick} style={{cursor:onClick?'pointer':'default',minWidth:0,height:'100%',display:'flex',flexDirection:'column'}}>
    <div style={{display:'flex',justifyContent:'space-between',gap:6,alignItems:'center',minHeight:18}}><div style={{fontSize:13,color:T.mid,fontFamily:C.P,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{label}</div>{demo&&<_CDemoTag/>}</div>
    <div style={{display:'flex',alignItems:'baseline',gap:8,marginTop:6,flexWrap:'wrap'}}><div data-testid={testid} style={{fontSize:30,fontWeight:700,color:T.ink,fontFamily:C.P,lineHeight:1.05}}>{value}</div>
      {delta!=null&&<div style={{fontSize:13,fontWeight:700,color:col,fontFamily:C.P}}>{delta>0?'▲':delta<0?'▼':'·'} {Math.abs(delta)}%</div>}</div>
    <div style={{fontSize:12,color:T.mid,fontFamily:C.P,marginTop:6,lineHeight:1.4,minHeight:34,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}}>{sub||''}</div>
  </Card>; }
/* Ranked horizontal bars: one thin bar per row (<= 18px, rounded at the data end), the value at the
   tip, an optional mark on the track (a minimum), each row a tap. One hue unless a row says otherwise. */
function _CBars({rows,max,fmt=v=>String(v),col,testid}){ const T=useTheme(), cr=T.lift(C.cr), top=max||Math.max(1,...rows.map(r=>r.value));
  return <div data-testid={testid} style={{display:'flex',flexDirection:'column',gap:8}}>{rows.map((r,i)=><div key={r.key||i} role={r.onClick?'button':undefined} onClick={r.onClick} style={{cursor:r.onClick?'pointer':'default'}}>
    <div style={{display:'flex',justifyContent:'space-between',gap:8,fontSize:13,fontFamily:C.P,color:T.ink2,marginBottom:3}}><span style={{display:'flex',alignItems:'center',gap:8,minWidth:0}}>{r.lead}<span style={{whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{r.label}</span>{r.tag}</span><span style={{fontVariantNumeric:'tabular-nums',color:T.ink,fontWeight:600,whiteSpace:'nowrap'}}>{fmt(r.value)}</span></div>
    <div style={{position:'relative',height:10,borderRadius:5,background:T.line}}>
      <div style={{position:'absolute',left:0,top:0,bottom:0,width:`${Math.min(100,100*r.value/top)}%`,borderRadius:'0 5px 5px 0',background:r.col||col||cr}}/>
      {r.mark!=null&&<div title={r.markLabel} style={{position:'absolute',left:`${Math.min(100,100*r.mark/top)}%`,top:-3,width:2,height:16,background:T.ink,opacity:0.7}}/>}
    </div>
    {r.sub&&<div style={{fontSize:12,color:T.mid,fontFamily:C.P,marginTop:3}}>{r.sub}</div>}
  </div>)}</div>; }
/* A sparkline: a 2px line over the points, the last one marked, the first and last values labelled. */
function _CSpark({points,fmt=v=>String(v),h=56,col}){ const T=useTheme(), cr=col||T.lift(C.cr), w=240, pad=6;
  if(!points.length) return null; const max=Math.max(...points,1), min=Math.min(...points,0), ys=points.map(v=>pad+(h-2*pad)*(1-(v-min)/Math.max(1e-9,max-min))), xs=points.map((_,i)=>pad+(w-2*pad)*(points.length>1?i/(points.length-1):0.5));
  const d=xs.map((x,i)=>`${i?'L':'M'}${x.toFixed(1)},${ys[i].toFixed(1)}`).join(' ');
  return <div style={{position:'relative'}}><svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} preserveAspectRatio="none" aria-hidden="true" style={{display:'block'}}>
      <path d={`${d} L${xs[xs.length-1].toFixed(1)},${h} L${xs[0].toFixed(1)},${h} Z`} fill={cr} opacity="0.1"/>
      <path d={d} stroke={cr} strokeWidth="2" fill="none" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
      <circle cx={xs[xs.length-1]} cy={ys[ys.length-1]} r="4" fill={cr} stroke={T.bg} strokeWidth="2"/>
    </svg>
    <div style={{display:'flex',justifyContent:'space-between',fontSize:11,color:T.mid,fontFamily:C.P,marginTop:2}}><span>{fmt(points[0])}</span><span>{fmt(points[points.length-1])}</span></div></div>; }
/* A plain table on glass: columns {h, w, align}, rows of cells, each row a tap. */
function _CTable({cols,rows,testid,empty}){ const T=useTheme();
  if(!rows.length) return <div style={{fontSize:14,color:T.mid,fontFamily:C.P,padding:'8px 0'}}>{empty||'Nothing here yet.'}</div>;
  return <div data-testid={testid} style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse',fontFamily:C.P,fontSize:14,color:T.ink}}>
    <thead><tr>{cols.map((c,i)=><th key={i} style={{textAlign:c.align||'left',fontSize:11,fontWeight:700,color:T.mid,letterSpacing:'0.06em',textTransform:'uppercase',padding:'6px 8px',borderBottom:`1px solid ${T.line}`,whiteSpace:'nowrap',width:c.w}}>{c.h}</th>)}</tr></thead>
    <tbody>{rows.map((r,i)=><tr key={r.key||i} data-testid={r.testid} onClick={r.onClick} style={{cursor:r.onClick?'pointer':'default',background:r.hi?T.soft:'transparent'}}>{r.cells.map((x,j)=><td key={j} style={{padding:'10px 8px',borderBottom:i<rows.length-1?`1px solid ${T.line}`:'none',textAlign:cols[j]&&cols[j].align||'left',verticalAlign:'middle',fontVariantNumeric:'tabular-nums',lineHeight:1.35}}>{x}</td>)}</tr>)}</tbody>
  </table></div>; }
function _CState({r}){ const st=_tState[r.state]; return <span style={{display:'inline-flex',alignItems:'center',gap:6,fontSize:13,fontWeight:700,color:st.col,fontFamily:C.P}}><span style={{width:8,height:8,borderRadius:4,background:st.col}}/>{st.label}</span>; }
const _cInput=(T,extra)=>({padding:'8px 10px',borderRadius:10,border:`1px solid ${T.line}`,background:T.soft,color:T.ink,fontFamily:C.P,fontSize:15,outline:'none',minWidth:0,...extra});

/* ── The shell ── */
function TeamConsole({me,onPhone,refresh,section,setSection,open,tour}){ const T=useTheme(), cr=T.lift(C.cr), size=useLayoutSize(), narrow=size==='phone';
  const [panel,setPanel]=React.useState(null); // {view:'wine'|'dish'|'person', id}
  // The first-use tour: by itself the first time this person opens the console here (the app's shell asks for it with
  // `tour`; a console mounted any other way never starts one), and again from the sidebar's foot.
  const [touring,setTouring]=React.useState(()=>!!tour&&TeamTour.due(me&&me.id));
  const endTour=()=>{ TeamTour.done(me&&me.id); setTouring(false); };
  // A link that opens another restaurant swaps it in after the console has mounted: ask again for the person now here.
  const who=TeamTour._key(me&&me.id), whoRef=React.useRef(who);
  React.useEffect(()=>{ if(whoRef.current===who) return; whoRef.current=who; setTouring(!!tour&&TeamTour.due(me&&me.id)); },[who]);
  const go=v=>{ if(v.tab){ setSection(v.tab==='today'?'dash':v.tab); setPanel(null); return; } if(v.view==='drill'){ onPhone(v); return; } setPanel(v); };
  const venue=TeamData.get().venue;
  const side=<div style={narrow?{display:'flex',gap:6,overflowX:'auto',padding:'8px 12px',borderBottom:`1px solid ${T.line}`}:{width:220,flexShrink:0,borderRight:`1px solid ${T.line}`,padding:'18px 12px',display:'flex',flexDirection:'column',gap:4}}>
    {/* A restaurant with its own logo leads with it, given the room; Vinterest moves to the foot, small. */}
    {!narrow&&(TeamData.brand()?<div data-testid="console-venue" style={{padding:'4px 8px 22px'}}><TeamVenueLogo height={30}/></div>
      :<div style={{padding:'0 8px 18px'}}><TeamLogo/><div style={{fontSize:16,fontWeight:800,color:T.ink,fontFamily:C.P,marginTop:14,lineHeight:1.2}}>{venue.name||'Your restaurant'}</div></div>)}
    {narrow&&<_CViewToggle phone={false} onPhone={()=>onPhone({tab:'today'})} compact/>}
    {CONSOLE_SECTIONS.filter(s=>!s.only||s.only()).map(s=>{ const on=section===s.k; return <div key={s.k} role="button" data-testid={'console-nav-'+s.k} onClick={()=>{ setSection(s.k); setPanel(null); }} style={{display:'flex',alignItems:'center',gap:10,padding:narrow?'6px 12px':'9px 10px',borderRadius:10,background:on?T.soft:'transparent',border:narrow?`1px solid ${on?cr:T.line}`:'none',color:on?T.ink:T.mid,fontSize:14,fontWeight:on?700:500,fontFamily:C.P,cursor:'pointer',whiteSpace:'nowrap',flexShrink:0}}><Icon n={s.icon} sz={16} col={on?cr:T.mid}/>{s.label}</div>; })}
    {narrow&&<div role="button" data-testid="console-tour-start" onClick={()=>{ setPanel(null); setTouring(true); }} style={{display:'flex',alignItems:'center',padding:'6px 12px',borderRadius:10,border:`1px dashed ${T.line}`,color:T.mid,fontSize:14,fontFamily:C.P,cursor:'pointer',whiteSpace:'nowrap',flexShrink:0}}>Take the tour</div>}
    {!narrow&&<div style={{flex:1}}/>}
    {!narrow&&<div style={{padding:'0 8px'}}>
      <div style={{display:'flex',alignItems:'center',gap:8,paddingTop:12,borderTop:`1px solid ${T.line}`}}><TeamFace person={me} size={30}/><div style={{minWidth:0}}><div style={{fontSize:13,fontWeight:600,color:T.ink,fontFamily:C.P,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{me.name}</div><div style={{fontSize:11,color:T.mid,fontFamily:C.P}}>{TeamLearn.ROLES[me.role].label}</div></div></div>
      <_CViewToggle phone={false} onPhone={()=>onPhone({tab:'today'})}/>
      <div role="button" data-testid="console-tour-start" onClick={()=>{ setPanel(null); setTouring(true); }} style={{fontSize:12,color:T.mid,fontFamily:C.P,padding:'12px 2px 0',cursor:'pointer',textDecoration:'underline',textUnderlineOffset:3}}>Take the tour</div>
      {TeamData.offersNewLook()&&<div role="button" data-testid="console-new-look" onClick={()=>TeamData.setConsoleLook('preview')} style={{fontSize:12,color:T.mid,fontFamily:C.P,padding:'8px 2px 0',cursor:'pointer',textDecoration:'underline',textUnderlineOffset:3}}>Try the new look</div>}
      {TeamData.brand()&&<div data-testid="console-powered" style={{display:'flex',alignItems:'center',gap:8,padding:'14px 2px 0'}}><span style={{fontSize:11,color:T.mid,fontFamily:C.P,whiteSpace:"nowrap"}}>Powered by</span><TeamLogo size={14}/></div>}
</div>}
  </div>;
  const page=section==='team'?<_CTeam open={go} refresh={refresh}/>:section==='wines'?<_CWines open={go} goUpload={()=>setSection('upload')}/>:section==='cocktails'?<_CCocktails open={go}/>:section==='menu'?<_CMenu open={go} goUpload={()=>setSection('upload')} me={me}/>
    :section==='upload'?<_CUpload refresh={refresh}/>:section==='pos'?<_CPos open={go}/>:section==='admin'?<_CAdmin refresh={refresh}/>:section==='sales'?<_CSalesTab open={go} setSection={setSection}/>:<_CDash open={go} setSection={setSection} me={me}/>;
  // A section opens at its top; the drawer is a new one for each thing it shows, so it opens at its top too.
  const pageRef=React.useRef(null);
  React.useLayoutEffect(()=>{ if(pageRef.current) pageRef.current.scrollTop=0; },[section]);
  return <div data-testid="team-console" style={{position:'absolute',inset:0,display:'flex',flexDirection:narrow?'column':'row',background:`radial-gradient(ellipse at 20% -10%, ${_alpha(cr,0.25)}, transparent 55%) ${T.bg}`,color:T.ink}}>
    {side}
    <div ref={pageRef} data-scroll style={{flex:1,minWidth:0,overflowY:'auto',padding:narrow?'14px 14px 40px':'22px 28px 60px'}}><div style={{maxWidth:1100,margin:'0 auto'}}><TeamJobChip onOpen={()=>setSection('upload')}/><ScreenErrorBoundary>{page}</ScreenErrorBoundary></div></div>
    {panel&&<_CPanel key={panel.view+':'+panel.id} panel={panel} me={me} open={go} close={()=>setPanel(null)} narrow={narrow}/>}
    {touring&&<_CTour narrow={narrow} setSection={k=>{ setSection(k); setPanel(null); }} onEnd={endTour}/>}
  </div>; }
/* The first-use tour (TeamTour in team-data.js holds its steps and who has seen it). Each step opens its section and
   lights that section's place in the sidebar, the rest of the screen dimmed, with a card beside it: what the section is
   for, where they are in the tour, Back, Next and Skip. Nothing under it takes a click while it's up; Escape skips, the
   arrow keys step. On a narrow window the card sits at the foot of the screen. Reduced motion: no slide between steps. */
function _CTour({narrow,setSection,onEnd}){ const T=useTheme(), cr=T.lift(C.cr);
  const steps=React.useMemo(()=>TeamTour.steps(),[]), [i,setI]=React.useState(0), step=steps[i], last=i===steps.length-1;
  const [rect,setRect]=React.useState(null), cardRef=React.useRef(null), [cardH,setCardH]=React.useState(220);
  const still=typeof window!=='undefined'&&window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const measure=React.useCallback(()=>{ const id=step.target||(step.k?'console-nav-'+step.k:null), el=id&&document.querySelector(`[data-testid="${id}"]`);
    if(!el){ setRect(null); return; } if(el.scrollIntoView) try{ el.scrollIntoView({block:'nearest',inline:'nearest'}); }catch(e){}
    const r=el.getBoundingClientRect(); setRect({x:r.left,y:r.top,w:r.width,h:r.height}); },[step]);
  React.useLayoutEffect(()=>{ if(step.k) setSection(step.k); measure(); },[i]);
  React.useLayoutEffect(()=>{ if(cardRef.current) setCardH(cardRef.current.offsetHeight||220); },[i,rect&&rect.y]);
  React.useEffect(()=>{ const h=()=>measure(); window.addEventListener('resize',h);
    const key=e=>{ if(e.key==='Escape') onEnd(); else if(e.key==='ArrowRight'||e.key==='Enter') (last?onEnd():setI(n=>n+1)); else if(e.key==='ArrowLeft') setI(n=>Math.max(0,n-1)); };
    window.addEventListener('keydown',key); return ()=>{ window.removeEventListener('resize',h); window.removeEventListener('keydown',key); }; },[measure,last]);
  const vw=typeof window!=='undefined'?window.innerWidth:1200, vh=typeof window!=='undefined'?window.innerHeight:800, pad=6;
  // Beside the lit control where there's room (a sidebar), under it otherwise (the row of chips on a narrow window).
  const W=Math.min(360,vw-24);
  const pos=!rect?{left:Math.max(12,(vw-W)/2),top:Math.max(12,(vh-cardH)/2)}
    :narrow?{left:12,bottom:12}
    :{left:Math.min(vw-W-12,rect.x+rect.w+18),top:Math.max(12,Math.min(vh-cardH-12,rect.y-10))};
  const btn=(label,click,primary,testid)=><div role="button" data-testid={testid} onClick={click} style={{padding:'9px 16px',borderRadius:10,background:primary?C.cr:'transparent',border:`1px solid ${primary?C.cr:T.line}`,color:primary?inkOn(C.cr):T.ink2,fontSize:14,fontWeight:700,fontFamily:C.P,cursor:'pointer',whiteSpace:'nowrap'}}>{label}</div>;
  return <div data-testid="console-tour" role="dialog" aria-modal="true" aria-label="A tour of the console" style={{position:'fixed',inset:0,zIndex:60}}>
    {/* Takes every click meant for the page behind; the dimming is the lit control's own shadow, or this layer's when nothing is lit. */}
    <div style={{position:'absolute',inset:0,background:rect?'transparent':'rgba(0,0,0,0.62)'}}/>
    {rect&&<div data-testid="console-tour-light" style={{position:'absolute',left:rect.x-pad,top:rect.y-pad,width:rect.w+pad*2,height:rect.h+pad*2,borderRadius:14,boxShadow:`0 0 0 2px ${cr}, 0 0 0 9999px rgba(0,0,0,0.62)`,pointerEvents:'none',transition:still?'none':'left .25s ease, top .25s ease, width .25s ease, height .25s ease'}}/>}
    <div ref={cardRef} data-testid="console-tour-card" data-step={step.id} style={{position:'absolute',width:narrow&&rect?'auto':W,right:narrow&&rect?12:'auto',...pos,background:'#1B1B1D',border:`1px solid ${T.line}`,borderRadius:16,padding:'18px 18px 16px',boxShadow:'0 18px 50px rgba(0,0,0,0.55)',transition:still?'none':'top .25s ease, left .25s ease'}}>
      <div style={{fontSize:12,fontWeight:700,letterSpacing:'0.08em',textTransform:'uppercase',color:cr,fontFamily:C.P}}>{i===0?'A quick tour':`${i} of ${steps.length-1}`}</div>
      <div style={{fontSize:19,fontWeight:800,color:T.ink,fontFamily:C.P,lineHeight:1.25,marginTop:6}}>{step.title}</div>
      <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.5,marginTop:8}}>{step.text}</div>
      <div style={{display:'flex',alignItems:'center',gap:8,marginTop:16}}>
        {!last&&<div role="button" data-testid="console-tour-skip" onClick={onEnd} style={{fontSize:13,color:T.mid,fontFamily:C.P,cursor:'pointer',textDecoration:'underline',textUnderlineOffset:3}}>Skip the tour</div>}
        <div style={{flex:1}}/>
        {i>0&&btn('Back',()=>setI(i-1),false,'console-tour-back')}
        {btn(i===0?'Show me round':last?'Done':'Next',()=>last?onEnd():setI(i+1),true,'console-tour-next')}
      </div>
    </div>
  </div>; }
/* The logo with TEAMS set under it as one mark. logo.png has clear padding round the drawing (the mark
   fills x 41–1039 of 1086 and y 41–183 of 224), so the image is scaled and cropped to the mark itself and
   the word is spread across exactly the mark's width, from the V to the final T. `size` is the mark's height. */
const _LOGO={l:41/1086,r:1039/1086,t:41/224,b:183/224,ar:1086/224,wordL:(99-41)/998,wordR:(1003-41)/998}; // the word runs from the V's point (x 99) to the foot of the T (x 1003)
function TeamLogo({size=20}){ const T=useTheme(), cr=T.lift(C.cr), brand=TeamBrand.get();
  // A restaurant with its own wordmark leads with it, with "Teams by Vinterest" small beneath.
  if(brand&&brand.wordmark) return <div data-testid="team-brand-logo" style={{display:'flex',flexDirection:'column',gap:4}}><img src={TeamBrand.asset(T.dark?brand.wordmark:(brand.wordmarkDark||brand.wordmark))} alt={TeamData.get().venue.name} style={{height:size,width:'auto',maxWidth:180,objectFit:'contain',objectPosition:'left'}}/>
    <div style={{fontSize:'10px',fontWeight:700,letterSpacing:'0.12em',color:cr,fontFamily:C.P}}>TEAMS BY VINTEREST</div></div>;
  const imgH=size/(_LOGO.b-_LOGO.t), imgW=imgH*_LOGO.ar, w=imgW*(_LOGO.r-_LOGO.l);
  return <div data-testid="team-logo" style={{display:'inline-block',width:w}}>
    <div style={{width:w,height:size,overflow:'hidden',position:'relative'}}><img src="/logo.png" alt="Vinterest" style={{position:'absolute',left:-imgW*_LOGO.l,top:-imgH*_LOGO.t,width:imgW,height:imgH,maxWidth:'none',display:'block',filter:T.dark?'invert(1)':'none'}} onError={e=>{ e.target.style.display='none'; }}/></div>
    <div aria-label="Teams" style={{marginLeft:w*_LOGO.wordL,width:w*(_LOGO.wordR-_LOGO.wordL),display:'flex',justifyContent:'space-between',fontSize:Math.round(size*0.55)+'px',fontWeight:700,color:cr,fontFamily:C.P,lineHeight:1,marginTop:4}}>{'TEAMS'.split('').map((ch,i)=><span key={i}>{ch}</span>)}</div>
  </div>; }
/* Console or the phone app, as a switch (a manager drills as someone on the phone view). */
function _CViewToggle({phone,onPhone,onConsole,compact}){ const T=useTheme(), cr=T.lift(C.cr);
  const seg=(on,label,click,testid)=><div role="button" aria-pressed={on} data-testid={testid} onClick={click} style={{flex:1,textAlign:'center',padding:compact?'5px 10px':'6px 0',borderRadius:9,background:on?T.soft:'transparent',color:on?T.ink:T.mid,fontSize:12,fontWeight:on?700:500,fontFamily:C.P,cursor:on?'default':'pointer',whiteSpace:'nowrap',border:`1px solid ${on?cr:'transparent'}`}}>{label}</div>;
  return <div data-testid="console-view-toggle" style={{display:'flex',gap:4,padding:3,borderRadius:12,border:`1px solid ${T.line}`,marginTop:compact?0:12,flexShrink:0}}>{seg(!phone,'Console',onConsole,'view-console')}{seg(phone,'Phone view',onPhone,'console-who')}</div>; }
/* A detail opened from a table or a bar: a wine's card, a dish's pairings or a person's ladder, in a drawer. */
function _CPanel({panel,me,open,close,narrow,black}){ const T=useTheme();
  const body=panel.view==='wine'?<TeamWine id={panel.id} pid={me.id} open={open} manage/>:panel.view==='cocktail'?<TeamCocktail id={panel.id} pid={me.id} open={open} manage/>:panel.view==='dish'?<TeamDish id={panel.id} open={open} manage/>:panel.view==='person'?<_CPerson id={panel.id} open={open}/>:null;
  // A wider drawer over a dimmed page: the content behind it isn't meant to be read while it's open, and a tap on the dim closes it.
  return <><div data-testid="console-scrim" onClick={close} style={{position:'absolute',inset:0,zIndex:20,background:'rgba(0,0,0,0.45)'}}/>
  <div data-testid="console-panel" style={{position:'absolute',top:0,right:0,bottom:0,width:narrow?'100%':'min(600px, 72%)',background:black?`radial-gradient(90% 320px at 60% 0%, ${_alpha(C.cr,0.09)}, transparent 70%), #000`:T.card,borderLeft:`1px solid ${black?'rgba(255,255,255,0.09)':T.line}`,boxShadow:T.shadow,overflowY:'auto',padding:black?'18px 28px 44px':'16px 22px 40px',zIndex:21}} data-scroll>
    <div style={{display:'flex',justifyContent:'flex-end',marginBottom:6}}><div role="button" aria-label="Close" data-testid="console-panel-close" onClick={close} style={{width:32,height:32,borderRadius:16,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',color:T.ink,fontFamily:C.P,fontSize:16}}>×</div></div>
    {body}
  </div></>; }

/* ── Dashboard ── */
const _WHY_COL={faded:'amber',new:'cr',overdue:'bad',idle:'mid'};
/* The dashboard: a summary of every area as cards, each folding to one line, in the order the person viewing chose
   (TeamLayout: "Edit layout" to drag a card or move it up and down, Reset to the default). Sales live on their own
   tab (Sales Insights); here they're three lines and a link. */
const _DASH_DEFAULT=['tonight','glance','attention','sales','people','learn','new','cocktails'];
function _CDash({open,setSection,me}){ const T=useTheme(), cr=T.lift(C.cr), size=useLayoutSize(), cols=size==='roomy'?2:1;
  const o=TeamReport.overview(), ps=TeamReport.people().sort((a,b)=>b.r.pct-a.r.pct), slip=TeamReport.slipping(), sales=TeamReport.salesSummary(7), demo=TeamSales.demo();
  const byRole=TeamReport.byRole(), pri=TeamSales.has()?TeamReport.priority():[], weak=TeamLearn.weakWines().filter(x=>x.of>0).slice(0,6), brief=TeamReport.salesBrief();
  const grid=n=>({display:'grid',gridTemplateColumns:`repeat(${size==='phone'?2:n},minmax(0,1fr))`,gap:10,alignItems:'stretch'});
  const name=x=>`${x.person.name.split(' ')[0]} · ${TeamLearn.ROLES[x.r.role].label}`;
  const whyCol=k=>({amber:T.amber,cr:cr,bad:T.tone.bad,mid:_cGrey})[_WHY_COL[k]||'mid'];
  const topGlass=Math.max(1,...pri.map(x=>x.qty),...weak.map(()=>1));
  const cov=TeamData.cocktails().length?TeamReport.cocktailCoverage():[], covOk=cov.filter(c=>c.of&&c.knows>=Math.max(1,Math.ceil(c.of/2))).length;
  const pid=(me&&me.id)||'console', [edit,setEdit]=React.useState(false), [,bump]=React.useReducer(x=>x+1,0), [drag,setDrag]=React.useState(null);
  const tn=TeamData.tonight(), [,bumpT]=React.useReducer(x=>x+1,0);
  const cards={
    tonight:{title:'Tonight',wide:true,summary:(()=>{ const sp=TeamShift.specials().length, st=TeamShift.status(), rg=TeamShift.register(); return st.empty?'Nothing set yet':`${tn.off.length} 86'd · ${sp} special${sp===1?'':'s'} · ${tn.feature.length} on feature · ${!st.sent?'briefing not sent':st.changed?'briefing changed, not re-sent':`briefing read by ${rg.read} of ${rg.total}`}`; })(),body:<div data-testid="dash-tonight">
      <_CTonight tn={tn} bump={bumpT} me={me}/>
      {_cNote(T,"What's 86'd, tonight's specials and what's on feature go out as the briefing: everyone reads and accepts it before the app opens for them today, with the two wines each should look at before service. Never scored.")}</div>},
    glance:{title:'At a glance',wide:true,summary:`${o.avg}% ready · ${o.behind} behind · ${o.slipping} slipping${sales?` · ${_cMoney(sales.revenue)} wine this week`:''}`,body:<div style={grid(sales?3:5)}>
      <_CStat hero label="Team readiness" value={`${o.avg}%`} sub={`${o.ready} of ${o.total} ready · ${byRole.filter(r=>r.n>1||r.role==='server').map(r=>`${r.label}s ${r.avg}%`).slice(0,2).join(' · ')}`} testid="dash-readiness" onClick={()=>setSection('team')}/>
      <_CStat label="Behind" value={o.behind} sub={o.behind?`${o.behind===1?'person is':'people are'} past the wave they're on`:'everyone on track with their waves'} testid="dash-overdue" onClick={()=>setSection('team')}/>
      <_CStat label="Slipping" value={o.slipping} sub={o.slipping?'were ready, now below':'nobody below after being ready'} onClick={()=>setSection('team')}/>
      <_CStat label="Re-checks" value={o.retention.rate==null?'—':_cPct(o.retention.rate)} sub={`${o.retention.right} of ${o.retention.asked} surprise re-asks remembered, 30 days`}/>
      <_CStat label="Glass list" value={`${o.coverage.glass.covered} of ${o.coverage.glass.total}`} sub={o.coverage.holes.length?`${o.coverage.holes.length} by-the-glass wine${o.coverage.holes.length===1?'':'s'} too few people know`:'every glass wine known by enough people'} testid="dash-coverage" onClick={()=>setSection('wines')}/>
      {sales&&<_CStat label="Wine sales, 7 nights" value={_cMoney(sales.revenue)} delta={sales.delta.revenue} sub={`${sales.glasses} glasses · ${sales.bottles} bottles · ${sales.covers} covers`} demo={demo} testid="dash-sales" onClick={()=>setSection('sales')}/>}
    </div>},
    attention:{title:'What needs attention',summary:slip.length?`${slip.length} ${slip.length===1?'person needs':'people need'} attention: ${slip.slice(0,3).map(x=>x.person.name.split(' ')[0]).join(', ')}`:'Everyone is ready.',body:<>
        {slip.length?<div>{slip.map((x,i)=><div key={x.person.id} role="button" data-testid="dash-slip" onClick={()=>open({view:'person',id:x.person.id})} style={{display:'flex',gap:10,alignItems:'center',cursor:'pointer',padding:'9px 0',borderTop:i?`1px solid ${T.line}`:'none'}}><TeamFace person={x.person} size={34} ring={_tState[x.r.state].col}/>
          <div style={{minWidth:0,flex:1}}><div style={{display:'flex',justifyContent:'space-between',gap:8,alignItems:'baseline'}}><div style={{fontSize:14,fontWeight:700,color:T.ink,fontFamily:C.P,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{x.person.name} <span style={{fontWeight:400,color:T.mid,fontSize:12}}>{TeamLearn.ROLES[x.r.role].label}</span></div><span style={{fontSize:13,fontWeight:700,color:_tState[x.r.state].col,fontFamily:C.P,whiteSpace:'nowrap'}}>{x.r.pct}% · {_tState[x.r.state].label}</span></div>
            <div style={{display:'flex',gap:6,flexWrap:'wrap',marginTop:5}}>{x.why.map((w,k)=><span key={k}>{_cChip(T,w.label,whyCol(w.k))}</span>)}{!x.why.length&&_cChip(T,'below the minimum',_cGrey)}</div></div></div>)}</div>
          :<div style={{fontSize:14,color:T.green,fontFamily:C.P}}>Everyone is ready.</div>}
      </>},
    sales:{title:'Sales at a glance',right:TeamSales.has()?<_CDemoTag/>:null,summary:brief&&brief.length?brief[0].title:'No sales yet',body:brief?<div data-testid="dash-sales-brief">
        {brief.slice(0,3).map(b=><_CBrief key={b.k} b={b} open={open}/>)}
        <div role="button" data-testid="dash-open-sales" onClick={()=>setSection('sales')} style={{marginTop:12,fontSize:14,fontWeight:700,color:cr,fontFamily:C.P,cursor:'pointer'}}>Open Sales Insights →</div></div>
      :<div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>No sales yet. <span role="button" onClick={()=>setSection('pos')} style={{color:cr,fontWeight:700,cursor:'pointer'}}>Connect your POS or import a sales file</span> and this shows what sells, who sells it and what training is worth.</div>},
    people:{title:'Readiness by person',right:<span style={{fontSize:11,color:T.mid,fontFamily:C.P,textTransform:'none',letterSpacing:0,fontWeight:500,whiteSpace:'nowrap'}}>100% = minimum met</span>,summary:`${o.ready} of ${o.total} ready · ${ps.slice(0,3).map(x=>`${x.person.name.split(' ')[0]} ${x.r.pct}%`).join(', ')}`,body:<>
        <_CBars testid="dash-people" max={100} fmt={v=>`${v}%`} rows={ps.map(x=>({key:x.person.id,label:name(x),value:x.r.pct,col:_tState[x.r.state].col,lead:<TeamFace person={x.person} size={22}/>,tag:x.r.behind?_cChip(T,`${x.r.behind} day${x.r.behind===1?'':'s'} behind`,T.tone.bad):null,onClick:()=>open({view:'person',id:x.person.id})}))}/>
        {_cNote(T,'The colour is their state: green ready, amber slipping, red not ready yet. Readiness comes only from drills, never from sales.')}</>},
    learn:{title:TeamSales.has()?'Learn first: sells most, known least':'Wines the floor knows least',right:TeamSales.has()?<_CDemoTag/>:null,summary:(TeamSales.has()?pri:weak).slice(0,3).map(x=>TeamData.short(x.wine)).join(', ')||'Nothing to flag',body:<>
        {TeamSales.has()?(pri.length?<div data-testid="dash-priority">{pri.map(x=><_CRow key={x.wine.id} lead={_cWineLead(T,x.wine)} label={TeamData.short(x.wine)} value={`${x.qty} sold`} share={x.qty/topGlass} col={_tTypeCol(T,x.wine.type)} right={_cChip(T,`${x.knows} of ${x.of} know it`,x.knows<Math.ceil(x.of/2)?T.tone.bad:T.amber)} onClick={()=>open({view:'wine',id:x.wine.id})}/>)}</div>:<div style={{fontSize:14,color:T.green,fontFamily:C.P}}>Everything that sells is known by everyone who sells it.</div>)
          :<div data-testid="dash-weak">{weak.map(x=><_CRow key={x.wine.id} lead={_cWineLead(T,x.wine)} label={TeamData.short(x.wine)} value={_cPct(x.share)} share={x.share} col={_tTypeCol(T,x.wine.type)} sub={`${x.knows} of ${x.of} who serve it know it`} onClick={()=>open({view:'wine',id:x.wine.id})}/>)}</div>}
        {_cNote(T,TeamSales.has()?'Each line is how much sold in 28 nights, in the wine\'s colour; the chip is how many of the team who serve it know it. Sales set the order the team learns in, never whether anyone is ready.':'Connect your POS or import a sales file and this becomes what sells most and is known least.')}</>},
    new:{title:'New on the list',right:<span style={{fontSize:11,color:T.mid,fontFamily:C.P,textTransform:'none',letterSpacing:0,fontWeight:500}}>last 30 days</span>,summary:`${o.adoption.length} new in 30 days · ${o.coverage.glass.covered} of ${o.coverage.glass.total} glass wines covered`,body:<>
        {o.adoption.length?<div>{o.adoption.map(a=><_CRow key={a.wine.id} testid="dash-adoption" lead={_cWineLead(T,a.wine)} label={TeamData.short(a.wine)} value={`${a.knows} of ${a.of}`} share={a.of?a.knows/a.of:0} col={_tTypeCol(T,a.wine.type)} right={_cChip(T,`${a.days}d on the list`,_cGrey)} sub={a.knows<a.of?`${a.of-a.knows} of the team who serve it still to learn it`:'everyone who serves it knows it'} onClick={()=>open({view:'wine',id:a.wine.id})}/>)}</div>
          :<div style={{fontSize:14,color:T.mid,fontFamily:C.P}}>Nothing published in the last 30 days.</div>}
        {_cSub(T,'Coverage')}
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>{[['By the glass',o.coverage.glass],['Bottles',o.coverage.bottle]].map(([l,c])=>{ const share=c.total?c.covered/c.total:0, col=share>=0.8?T.green:share>=0.5?T.amber:T.tone.bad; return <div key={l}><div style={{display:'flex',justifyContent:'space-between',fontSize:13,fontFamily:C.P,color:T.ink2}}><span>{l}</span><span style={{fontWeight:700,color:T.ink}}>{c.covered} <span style={{color:T.mid,fontWeight:400}}>of {c.total}</span></span></div><Prog val={share} col={col} h={8} style={{marginTop:6}}/></div>; })}</div>
        {o.coverage.holes.length>0&&<div style={{marginTop:10}}>{o.coverage.holes.slice(0,5).map(h=><_CRow key={h.wine.id} lead={_cWineLead(T,h.wine)} label={TeamData.short(h.wine)} right={_cChip(T,`${h.knows} of ${h.of} know it`,T.tone.bad)} onClick={()=>open({view:'wine',id:h.wine.id})}/>)}</div>}
        {_cNote(T,'A wine is covered when at least half the team who serve it, and at least two, know it. The red chips are by-the-glass wines under that.')}
      </>},
    ...(cov.length?{cocktails:{title:'Cocktails',summary:`${covOk} of ${cov.length} known by enough of the floor`,body:<div data-testid="dash-cocktails">
      {[...cov].sort((a,b)=>(a.knows/(a.of||1))-(b.knows/(b.of||1))).slice(0,5).map(c=><_CRow key={c.cocktail.id} lead={<span style={{width:8,height:8,borderRadius:4,background:_tMixCol(T),display:'inline-block'}}/>} label={c.cocktail.name} value={`${c.knows} of ${c.of}`} share={c.of?c.knows/c.of:0} col={_tMixCol(T)} onClick={()=>open({view:'cocktail',id:c.cocktail.id})}/>)}
      {_cNote(T,'The cocktails the fewest people know, first. Open Cocktails for the whole bar.')}</div>}}:{}),
  };
  const ids=_DASH_DEFAULT.filter(k=>cards[k]), lay=TeamLayout.get(pid,ids);
  const move=(id,to)=>{ TeamLayout.move(pid,ids,id,to); bump(); }, fold=id=>{ TeamLayout.toggle(pid,ids,id); bump(); };
  const small=(label,onClick,testid,disabled)=><span role="button" aria-label={label} data-testid={testid} onClick={disabled?undefined:onClick} style={{fontSize:12,fontWeight:700,color:disabled?T.line:T.ink2,fontFamily:C.P,cursor:disabled?'default':'pointer',padding:'3px 8px',borderRadius:8,border:`1px solid ${T.line}`}}>{label}</span>;
  return <div data-testid="console-dash">
    {_cH(T,'Dashboard',`${TeamData.get().venue.name||'Your restaurant'} · ${TeamData.wines().length} wines, ${TeamData.dishes().length} dishes · ${o.total} people training`,
      <div style={{display:'flex',gap:8}}>{edit&&<span role="button" data-testid="dash-reset" onClick={()=>{ TeamLayout.reset(pid); bump(); }} style={{fontSize:13,fontWeight:700,color:T.mid,fontFamily:C.P,cursor:'pointer',padding:'6px 10px'}}>Reset</span>}
        <span role="button" data-testid="dash-edit" aria-pressed={edit} onClick={()=>setEdit(e=>!e)} style={{fontSize:13,fontWeight:700,color:edit?T.ink:cr,fontFamily:C.P,cursor:'pointer',padding:'6px 12px',borderRadius:10,border:`1px solid ${edit?cr:T.line}`,background:edit?_alpha(cr,0.18):'transparent'}}>{edit?'Done':'Edit layout'}</span></div>)}
    {edit&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P,margin:'-4px 0 12px'}}>Drag a card by its handle, or use the arrows, to put what matters most to you at the top. Your layout is kept on this device.</div>}
    <div style={{display:'grid',gridTemplateColumns:`repeat(${cols},minmax(0,1fr))`,gap:14,alignItems:'start'}}>
      {lay.order.map((id,i)=>{ const c=cards[id], folded=lay.folded.has(id);
        return <div key={id} data-testid="dash-card" data-card={id} draggable={edit} onDragStart={e=>{ setDrag(id); try{ e.dataTransfer.effectAllowed='move'; e.dataTransfer.setData('text/plain',id); }catch(x){} }} onDragEnd={()=>setDrag(null)}
          onDragOver={e=>{ if(edit&&drag&&drag!==id) e.preventDefault(); }} onDrop={e=>{ e.preventDefault(); if(drag&&drag!==id) move(drag,i); setDrag(null); }}
          style={{gridColumn:c.wide&&cols>1?'1 / -1':undefined,opacity:drag===id?0.5:1,outline:edit?`1px dashed ${drag&&drag!==id?cr:T.line}`:'none',outlineOffset:4,borderRadius:18}}>
          <Card>
            <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:folded?0:10}}>
              {edit&&<span aria-hidden="true" style={{cursor:'grab',color:T.mid,fontSize:16,letterSpacing:-2,userSelect:'none'}}>⋮⋮</span>}
              <div role="button" data-testid={'dash-fold-'+id} aria-expanded={!folded} onClick={()=>fold(id)} style={{flex:1,minWidth:0,display:'flex',alignItems:'center',gap:8,cursor:'pointer'}}>
                <span style={{fontSize:12,fontWeight:700,color:T.ink,fontFamily:C.P,letterSpacing:'0.08em',textTransform:'uppercase'}}>{c.title}</span>
                <span style={{color:T.mid,fontSize:12,transform:folded?'rotate(-90deg)':'none',transition:'transform .15s'}}>▾</span></div>
              {!edit&&!folded&&c.right}
              {edit&&<div style={{display:'flex',gap:6}}>{small('↑',()=>move(id,i-1),'dash-up-'+id,i===0)}{small('↓',()=>move(id,i+1),'dash-down-'+id,i===lay.order.length-1)}{small('Top',()=>move(id,0),'dash-top-'+id,i===0)}</div>}
            </div>
            {folded?<div data-testid="dash-summary" style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:6,lineHeight:1.45}}>{c.summary}</div>:c.body}
          </Card></div>; })}
    </div>
  </div>; }
/* One line of the sales briefing: a dot in its tone, the headline, the sentence; a tap opens what it's about. */
function _CBrief({b,open}){ const T=useTheme(), col=b.tone==='good'?T.green:b.tone==='bad'?T.tone.bad:T.amber;
  const whole=b.open&&!b.rows; // with rows, each row opens its own wine
  return <div role={whole?'button':undefined} data-testid="sales-brief" data-tone={b.tone} onClick={whole?()=>open(b.open):undefined} style={{display:'flex',gap:10,padding:'9px 0',borderTop:`1px solid ${T.line}`,cursor:whole?'pointer':'default'}}>
    <span style={{width:9,height:9,borderRadius:5,background:col,flexShrink:0,marginTop:6}}/>
    <div style={{minWidth:0,flex:1}}><div style={{fontSize:14,fontWeight:700,color:T.ink,fontFamily:C.P,lineHeight:1.35}}>{b.title}</div><div style={{fontSize:13,color:T.ink2,fontFamily:C.P,lineHeight:1.45,marginTop:2}}>{b.text}</div>
      {/* A list of wines: one row each, the name on the left and its figure on the right, each opening its wine. */}
      {b.rows&&<div data-testid="sales-brief-rows" style={{marginTop:6}}>{b.rows.map((r,i)=><div key={i} role={r.open?'button':undefined} onClick={r.open?e=>{e.stopPropagation();open(r.open);}:undefined}
        style={{display:'flex',alignItems:'baseline',gap:12,padding:'5px 0',borderTop:i?`1px solid ${T.line}`:'none',cursor:r.open?'pointer':'default'}}>
        <span style={{flex:1,minWidth:0,fontSize:13,fontWeight:600,color:T.ink,fontFamily:C.P,lineHeight:1.35}}>{r.label}</span>
        <span style={{flexShrink:0,fontSize:13,fontWeight:700,color:col,fontFamily:C.P,whiteSpace:'nowrap'}}>{r.value}</span></div>)}</div>}</div>
    {b.open&&!b.rows&&<Icon n="chevron" sz={12} col={T.mid}/>}</div>; }
/* Sales Insights: what a manager needs to know first, in sentences, then the detail from the till. */
function _CSalesTab({open,setSection}){ const T=useTheme(), cr=T.lift(C.cr), sales=TeamReport.salesSummary(7), brief=TeamReport.salesBrief(), demo=TeamSales.demo();
  return <div data-testid="console-sales-tab">{_cH(T,'Sales Insights',sales?`${demo?'Demo data':(TeamSales.source()||{}).label||'From your POS'} · the last 7 nights against the 7 before, and 28 nights of detail`:'Connect your POS to see what sells')}
    {!sales?<Card><div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>No sales yet. <span role="button" onClick={()=>setSection('pos')} style={{color:cr,fontWeight:700,cursor:'pointer'}}>Connect your POS or import a sales file</span> and this shows what sells, who sells it and what training is worth.</div></Card>
    :<><Card>{_cLabel(T,'What you need to know',<_CDemoTag/>)}<div data-testid="sales-brief-list">{brief.map(b=><_CBrief key={b.k} b={b} open={open}/>)}</div>
        {_cNote(T,'Sales set what the team learns first and what you see here; they never change anyone\'s readiness.')}</Card>
      <_CSales open={open} setSection={setSection} sales={sales} demo={demo}/></>}
  </div>; }
/* The sales row of the dashboard: this week against last, the trend, what sells, who sells, trained against untrained, slow movers, new on the till. One toggle (revenue, glasses, bottles) drives the week chart and the people bars. */
function _CSales({open,setSection,sales,demo}){ const T=useTheme(), cr=T.lift(C.cr), size=useLayoutSize(), cols=size==='roomy'?2:1;
  const byWine=TeamReport.salesByWine(28), slow=TeamReport.slowMovers(28), byServer=TeamReport.salesByServer(28), lift=TeamReport.trainedLift(28), trend=TeamReport.weeklyTrend(8), till=TeamReport.newOnTill();
  const grid={display:'grid',gridTemplateColumns:`repeat(${size==='phone'?2:4},minmax(0,1fr))`,gap:10,alignItems:'stretch'}, two={display:'grid',gridTemplateColumns:`repeat(${cols},minmax(0,1fr))`,gap:14,alignItems:'start',marginTop:14};
  const [measure,setMeasure]=React.useState('revenue');
  const M={revenue:{label:'Revenue',pts:trend.map(t=>Math.round(t.revenue)),fmt:v=>_cMoney(v),per:x=>x.revenuePerShift,perFmt:v=>_cMoney(v),perLabel:'revenue per shift'},
    glasses:{label:'Glasses',pts:trend.map(t=>t.glasses),fmt:v=>`${v}`,per:x=>x.glassesPerShift,perFmt:v=>v.toFixed(1),perLabel:'glasses per shift'},
    bottles:{label:'Bottles',pts:trend.map(t=>t.bottles),fmt:v=>`${v}`,per:x=>x.bottlesPerShift,perFmt:v=>v.toFixed(1),perLabel:'bottles per shift'}}, m=M[measure];
  const toggle=<div data-testid="sales-measure" style={{display:'flex',gap:6}}>{[['revenue','Revenue'],['glasses','Glasses'],['bottles','Bottles']].map(([k,l])=><div key={k} role="button" aria-pressed={measure===k} onClick={()=>setMeasure(k)} style={{padding:'4px 10px',borderRadius:10,border:`1px solid ${measure===k?cr:T.line}`,background:measure===k?T.soft:'transparent',color:measure===k?T.ink:T.mid,fontSize:12,fontWeight:600,fontFamily:C.P,cursor:'pointer',textTransform:'none',letterSpacing:0}}>{l}</div>)}</div>;
  const servers=byServer.filter(x=>x.shifts>0).map(x=>({...x,v:m.per(x)||0})).sort((a,b)=>b.v-a.v), topWine=Math.max(1,...byWine.slice(0,8).map(x=>x.revenue)), topSlow=Math.max(0.1,...byWine.filter(x=>TeamData.byGlass(x.wine)).map(x=>x.perNight));
  return <div data-testid="console-sales" style={{marginTop:22}}>
    <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:10,flexWrap:'wrap'}}><div style={{fontSize:18,fontWeight:800,color:T.ink,fontFamily:C.P}}>From your POS</div><_CDemoTag/><span style={{fontSize:12,color:T.mid,fontFamily:C.P}}>{demo?'':`${(TeamSales.source()||{}).label||''} · `}last 7 nights against the 7 before</span></div>
    <div style={grid}>
      <_CStat label="Wine sales, 7 nights" value={_cMoney(sales.revenue)} delta={sales.delta.revenue} sub={`${sales.glasses} glasses · ${sales.bottles} bottles · ${sales.covers} covers`} testid="sales-revenue"/>
      <_CStat label="Glasses per guest" value={sales.glassesPerCover==null?'—':sales.glassesPerCover.toFixed(2)} delta={sales.delta.glassesPerCover} sub={`${sales.glasses} glasses to ${sales.covers} covers`} testid="sales-glasses"/>
      <_CStat label="Bottles per guest" value={sales.bottlesPerCover==null?'—':sales.bottlesPerCover.toFixed(2)} delta={sales.delta.bottlesPerCover} sub={`${sales.bottles} bottles · ${_cPct(sales.bottleTakings)} of wine takings`} testid="sales-bottles"/>
      <_CStat label="Trained lift" value={lift.pct==null?'—':`${lift.pct>0?'+':''}${lift.pct}%`} up="good" sub={lift.wines?`a wine sells ${lift.x}× as much on the shifts of servers who know it (${lift.wines} wines compared)`:'needs servers who know and don\'t know the same wine'} testid="sales-lift"/>
    </div>
    <div style={two}>
      <Card>{_cLabel(T,'Wine sales by week',toggle)}<_CSpark points={m.pts} fmt={m.fmt}/>
        {_cNote(T,`${m.label} of wine sold, eight weeks, oldest first.`)}
        {_cSub(T,'Wine sold, by person',<span style={{fontSize:11,color:T.mid,fontFamily:C.P,textTransform:'none',letterSpacing:0,fontWeight:500,whiteSpace:'nowrap'}}>{m.perLabel}, 28 nights</span>)}
        <_CBars testid="sales-servers" fmt={m.perFmt} rows={servers.map(x=>({key:x.person.id,label:`${x.person.name.split(' ')[0]} · ${TeamLearn.ROLES[x.person.role].label}`,value:x.v,col:_tState[x.readiness?x.readiness.state:'not'].col,lead:<TeamFace person={x.person} size={22}/>,sub:`${x.shifts} shifts · ${x.glasses} glasses, ${x.bottles} bottles · readiness ${x.readiness?x.readiness.pct:0}%`,onClick:()=>open({view:'person',id:x.person.id})}))}/>
        {_cNote(T,'Each person\'s line is in their readiness colour. Roles differ (bartenders pour for walk-ins, the sommelier sells bottles), so compare within a role; shifts and sections confound the trained lift too. A pointer, not a proof.')}</Card>
      <Card>{_cLabel(T,'What sells',<span style={{fontSize:11,color:T.mid,fontFamily:C.P,textTransform:'none',letterSpacing:0,fontWeight:500}}>28 nights</span>)}
        <div data-testid="sales-wines">{byWine.slice(0,8).map(x=><_CRow key={x.id} lead={_cWineLead(T,x.wine)} label={TeamData.short(x.wine)} value={_cMoney(Math.round(x.revenue))} share={x.revenue/topWine} col={_tTypeCol(T,x.wine.type)} sub={`${x.glasses} glasses, ${x.bottles} bottles`} right={_cChip(T,`${x.knows} of ${x.of} know it`,x.knows<Math.ceil(x.of/2)?T.tone.bad:x.knows<x.of?T.amber:T.green)} onClick={()=>open({view:'wine',id:x.id})}/>)}</div>
        {_cSub(T,'Slow movers by the glass')}
        <div>{slow.map(x=><div key={x.wine.id} role="button" data-testid="sales-slow" onClick={()=>open({view:'wine',id:x.wine.id})} style={{padding:'8px 0',borderTop:`1px solid ${T.line}`,cursor:'pointer'}}>
          <div style={{display:'flex',justifyContent:'space-between',gap:8,alignItems:'center',fontSize:13,fontFamily:C.P,color:T.ink}}><span style={{display:'flex',alignItems:'center',gap:8,minWidth:0}}>{_cWineLead(T,x.wine)}<span style={{fontWeight:600,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{TeamData.short(x.wine)}</span></span><span style={{display:'flex',gap:6,flexShrink:0}}>{_cChip(T,`${x.perNight.toFixed(1)} a night`,T.amber)}{_cChip(T,`${x.knows} of ${x.of} know it`,x.knows<Math.ceil(x.of/2)?T.tone.bad:_cGrey)}</span></div>
          <div style={{position:'relative',height:6,borderRadius:3,background:T.line,marginTop:6}}><div style={{position:'absolute',left:0,top:0,bottom:0,width:`${Math.max(2,Math.min(100,100*x.perNight/topSlow))}%`,borderRadius:3,background:_tTypeCol(T,x.wine.type)}}/></div>
          {x.pitch&&<div style={{fontSize:12,color:T.ink2,fontFamily:C.P,lineHeight:1.45,marginTop:6,paddingLeft:10,borderLeft:`2px solid ${_tTypeCol(T,x.wine.type)}`}}>Say: “{x.pitch.length>120?x.pitch.slice(0,118)+'…':x.pitch}”</div>}</div>)}</div>
        {_cNote(T,'Each line is pours a night against the best-selling glass; the quote is what the staff card says to say.')}
        {till.length>0&&<>{_cSub(T,'In your POS, not on the list')}{till.map(x=><_CRow key={x.item} testid="sales-new-item" lead={<span style={{width:8,height:8,borderRadius:4,border:`1.5px solid ${T.amber}`,display:'inline-block'}}/>} label={x.item} right={_cChip(T,`${x.qty} sold · map it →`,T.amber)} onClick={()=>setSection('pos')}/>)}
          {_cNote(T,'A POS item with no wine on the list behind it: a new arrival nobody has uploaded, or a name to map.')}</>}
      </Card>
    </div>
  </div>; }

/* ── Team ── */
const _CONSOLE_ROLES=['server','bartender','sommelier','buyer','manager'];
/* A row of joined buttons, one of them on: the training level for the restaurant or for a role. */
function _CSeg({options,value,onPick,testid,label}){ const T=useTheme(), cr=T.lift(C.cr);
  return <div role="radiogroup" aria-label={label} style={{display:'inline-flex',border:`1px solid ${T.line}`,borderRadius:10,overflow:'hidden',flexWrap:'wrap'}}>
    {options.map(([k,text],i)=>{ const on=value===k; return <div key={k} role="radio" aria-checked={on} data-testid={typeof testid==='function'?testid(k):testid} onClick={()=>onPick(k)}
      style={{padding:'6px 12px',borderLeft:i?`1px solid ${T.line}`:'none',background:on?_alpha(cr,0.18):'transparent',color:on?T.ink:T.ink2,fontWeight:on?700:500,fontSize:13,fontFamily:C.P,cursor:'pointer',whiteSpace:'nowrap'}}>{text}</div>; })}</div>; }
/* Adding someone: a dialog over the console, their name and role, then they're on the team with the
   whole list and menu as their first assignment. */
/* A labelled on/off switch. */
function _CSwitch({on,onChange,label,sub,testid}){ const T=useTheme(), cr=T.lift(C.cr);
  return <div role="switch" aria-checked={on} aria-label={label} data-testid={testid} onClick={()=>onChange(!on)} style={{display:'flex',alignItems:'center',gap:12,cursor:'pointer',padding:'8px 0'}}>
    <span style={{width:40,height:24,borderRadius:12,background:on?cr:T.line,position:'relative',flexShrink:0,transition:'background .2s'}}><span style={{position:'absolute',top:3,left:on?19:3,width:18,height:18,borderRadius:9,background:'#fff',transition:'left .2s'}}/></span>
    <span style={{minWidth:0}}><span style={{display:'block',fontSize:14,fontWeight:700,color:T.ink,fontFamily:C.P}}>{label}</span>{sub&&<span style={{display:'block',fontSize:12,color:T.mid,fontFamily:C.P,lineHeight:1.4}}>{sub}</span>}</span></div>; }
function _CAddPerson({close,done}){ const T=useTheme(), cr=T.lift(C.cr), [first,setFirst]=React.useState(''), [last,setLast]=React.useState(''), [role,setRole]=React.useState('server'), [cons,setCons]=React.useState(null), ref=React.useRef(null);
  React.useEffect(()=>{ ref.current&&ref.current.focus(); const k=e=>{ if(e.key==='Escape') close(); }; window.addEventListener('keydown',k); return ()=>window.removeEventListener('keydown',k); },[]);
  const name=[first.trim(),last.trim()].filter(Boolean).join(' ');
  const consOn=cons==null?TeamLearn.manages(role):cons; // follows the role until it's set by hand
  const add=()=>{ if(!first.trim()) return; TeamLearn.addPerson(name,role,null,cons==null?undefined:cons); done(); };
  // A live restaurant (TeamSync): people come in on their own phones, so Add makes an invite code for the role, tied to
  // one email or for several people on the floor. They type their own name when they join.
  const live=typeof TeamSync!=='undefined'&&TeamSync.live(), [email,setEmail]=React.useState(''), [many,setMany]=React.useState(false), [made,setMade]=React.useState(null), [busy,setBusy]=React.useState(false), [err,setErr]=React.useState('');
  const makeCode=async()=>{ setBusy(true); setErr(''); try{ const r=await TeamSync.invite({role,console:cons==null?null:cons,email:email.trim()||null,uses:email.trim()?1:(many?50:1)}); setMade(r); }catch(e){ setErr(e.message||'We couldn\'t make a code. Try again.'); } setBusy(false); };
  const shareCode=()=>{ const v=(TeamData.get().venue||{}).name||'the restaurant'; Platform.shareText(`Join ${v} on Vinterest Teams: download the app, sign in with your email and enter the code ${made.code}.`,'https://vinterest.team'); };
  const about={server:'The list by the glass and bottle, and the menu.',bartender:'By the glass and the cocktails.',sommelier:'Every wine, at every rung.',buyer:'Every wine, at every rung.',manager:'The list by the glass and bottle, and the menu.'};
  if(live) return <div onClick={close} style={{position:'fixed',inset:0,zIndex:50,background:'rgba(0,0,0,0.55)',display:'flex',alignItems:'center',justifyContent:'center',padding:16}}>
    <div role="dialog" aria-modal="true" aria-label="Invite someone" data-testid="console-invite-dialog" onClick={e=>e.stopPropagation()} style={{width:'min(460px, 100%)',maxHeight:'90%',overflowY:'auto',background:T.card,border:`1px solid ${T.line}`,boxShadow:T.shadow,padding:'18px 18px 16px'}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:14}}><div style={{fontSize:19,fontWeight:800,color:T.ink,fontFamily:C.P}}>{made?'Their code':'Invite someone'}</div>
        <div role="button" aria-label="Close" onClick={made?done:close} style={{width:30,height:30,borderRadius:15,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',color:T.ink,fontSize:16}}>×</div></div>
      {made?<>
        <div data-testid="console-invite-code" style={{fontSize:34,fontWeight:700,letterSpacing:'0.18em',color:T.ink,fontFamily:C.P,textAlign:'center',padding:'14px 0',border:`1px solid ${T.line}`}}>{made.code.replace(/^(\d{3})(\d{3})$/,'$1 $2')}</div>
        <div style={{fontSize:14,color:T.mid,fontFamily:C.P,marginTop:12,lineHeight:1.5}}>{made.email?`Only ${made.email} can use it.`:made.max_uses>1?'Anyone on the floor can use it, up to 50 people.':'One person can use it.'} It works for 14 days. They download Vinterest Teams, sign in with their email and enter it, and start as {TeamLearn.ROLES[role].label.toLowerCase()} with their whole list and menu as their first assignment.</div>
        <div style={{display:'flex',justifyContent:'flex-end',gap:8,marginTop:16}}><Btn small onClick={shareCode}>Share</Btn><Btn small primary onClick={done}>Done</Btn></div>
      </>:<>
        <div style={{fontSize:13,fontWeight:600,color:T.mid,fontFamily:C.P,margin:'0 0 6px'}}>Role</div>
        <div style={{display:'flex',flexDirection:'column',gap:6}}>{_CONSOLE_ROLES.map(k=>{ const on=role===k; return <div key={k} role="radio" aria-checked={on} data-testid={'console-add-role-'+k} onClick={()=>setRole(k)}
          style={{display:'flex',alignItems:'center',gap:10,padding:'9px 12px',border:`1px solid ${on?cr:T.line}`,background:on?_alpha(cr,0.12):'transparent',cursor:'pointer'}}>
          <span style={{width:14,height:14,borderRadius:7,border:`2px solid ${on?cr:T.mid}`,background:on?cr:'transparent',flexShrink:0}}/>
          <span style={{fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P}}>{TeamLearn.ROLES[k].label}</span><span style={{fontSize:12,color:T.mid,fontFamily:C.P}}>{about[k]}</span></div>; })}</div>
        <div style={{marginTop:10}}><_CSwitch on={consOn} onChange={setCons} label="Can open the console" sub="Team, sales, the list and uploads. Managers, buyers and sommeliers have it unless you turn it off." testid="console-add-console"/></div>
        <label style={{display:'block',fontSize:13,fontWeight:600,color:T.mid,fontFamily:C.P,marginTop:14}}>Their email (optional)
          <input data-testid="console-invite-email" aria-label="Their email" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Leave empty for a code anyone can use" autoComplete="off" style={_cInput(T,{display:'block',width:'100%',marginTop:6})}/></label>
        {!email.trim()&&<div style={{marginTop:10}}><_CSwitch on={many} onChange={setMany} label="One code for the whole floor" sub="Up to 50 people can join with it: put it on the board in the back of house." testid="console-invite-many"/></div>}
        {err&&<div role="alert" style={{fontSize:14,color:cr,fontFamily:C.P,marginTop:10}}>{err}</div>}
        <div style={{display:'flex',justifyContent:'flex-end',gap:8,marginTop:16}}><Btn small onClick={close}>Cancel</Btn><span data-testid="console-invite-make" style={{opacity:busy?0.5:1}}><Btn small primary onClick={busy?undefined:makeCode}>{busy?'Making…':'Make the code'}</Btn></span></div>
      </>}
    </div></div>;
  return <div onClick={close} style={{position:'fixed',inset:0,zIndex:50,background:'rgba(0,0,0,0.55)',display:'flex',alignItems:'center',justifyContent:'center',padding:16}}>
    <div role="dialog" aria-modal="true" aria-label="Add someone" data-testid="console-add-dialog" onClick={e=>e.stopPropagation()} style={{width:'min(460px, 100%)',background:T.card,border:`1px solid ${T.line}`,borderRadius:16,boxShadow:T.shadow,padding:'18px 20px 20px'}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:14}}><div style={{fontSize:19,fontWeight:800,color:T.ink,fontFamily:C.P}}>Add someone</div>
        <div role="button" aria-label="Close" onClick={close} style={{width:30,height:30,borderRadius:15,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',color:T.ink,fontSize:16}}>×</div></div>
      <div style={{display:'flex',gap:10,flexWrap:'wrap'}}>
        <label style={{flex:'1 1 150px',fontSize:13,fontWeight:600,color:T.mid,fontFamily:C.P}}>First name
          <input ref={ref} aria-label="First name" value={first} onChange={e=>setFirst(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter') add(); }} autoComplete="off" style={_cInput(T,{display:'block',width:'100%',marginTop:6})}/></label>
        <label style={{flex:'1 1 150px',fontSize:13,fontWeight:600,color:T.mid,fontFamily:C.P}}>Last name
          <input aria-label="Last name" value={last} onChange={e=>setLast(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter') add(); }} autoComplete="off" style={_cInput(T,{display:'block',width:'100%',marginTop:6})}/></label></div>
      <div style={{fontSize:13,fontWeight:600,color:T.mid,fontFamily:C.P,margin:'14px 0 6px'}}>Role</div>
      <div style={{display:'flex',flexDirection:'column',gap:6}}>{_CONSOLE_ROLES.map(k=>{ const on=role===k; return <div key={k} role="radio" aria-checked={on} data-testid={'console-add-role-'+k} onClick={()=>setRole(k)}
        style={{display:'flex',alignItems:'center',gap:10,padding:'9px 12px',borderRadius:10,border:`1px solid ${on?cr:T.line}`,background:on?_alpha(cr,0.12):'transparent',cursor:'pointer'}}>
        <span style={{width:14,height:14,borderRadius:7,border:`2px solid ${on?cr:T.mid}`,background:on?cr:'transparent',flexShrink:0}}/>
        <span style={{minWidth:0}}><span style={{display:'block',fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P}}>{TeamLearn.ROLES[k].label}</span><span style={{display:'block',fontSize:12,color:T.mid,fontFamily:C.P}}>{about[k]} Trains at {TeamLearn.LEVEL_LABEL[TeamLearn.level(k)]}.</span></span></div>; })}</div>
      <div style={{marginTop:10}}><_CSwitch on={consOn} onChange={setCons} label="Can open the console" sub="Team, sales, the list and uploads. Managers, buyers and sommeliers have it unless you turn it off." testid="console-add-console"/></div>
      <div style={{fontSize:12,color:T.mid,fontFamily:C.P,marginTop:12,lineHeight:1.5}}>Their whole list and menu becomes their first assignment, due in {TeamData.get().settings.dueDays||7} days. In the pilot everyone trains on this device; their own phone comes with accounts.</div>
      <div style={{display:'flex',justifyContent:'flex-end',gap:8,marginTop:16}}><Btn small onClick={close}>Cancel</Btn><span data-testid="console-add-save" style={{opacity:first.trim()?1:0.5}}><Btn small primary onClick={add}>Add to the team</Btn></span></div>
    </div></div>; }
// noMins: the new console sets the minimums on Admin (_C2Mins), so its Manage drawer leaves them out.
function _CTeam({open,refresh,noMins}){ const T=useTheme(), cr=T.lift(C.cr), phone=useLayoutSize()==='phone';
  const ps=TeamReport.people().sort((a,b)=>a.r.pct-b.r.pct), [adding,setAdding]=React.useState(false), [,bump]=React.useReducer(x=>x+1,0);
  const changed=()=>{ bump(); refresh&&refresh(); };
  const remove=p=>{ if(confirm(`Remove ${p.name} and their training on this device?`)){ TeamLearn.removePerson(p.id); refresh&&refresh(); } };
  return <div data-testid="console-team">{_cH(T,'Team',`${ps.length} people · ${ps.filter(x=>x.r.state==='ready').length} ready`,<span data-testid="console-add-person"><Btn primary small onClick={()=>setAdding(true)}>+ Add someone</Btn></span>)}
    <Card style={{padding:'6px 8px'}}><_CTable testid="team-table" cols={[{h:'Person',w:'30%'},{h:'Readiness',w:'30%'},{h:'Behind',align:'center',w:90},{h:'Fading',align:'center',w:80},{h:'Last drill',align:'center',w:110},{h:'Re-checks',align:'center',w:100},{h:'',w:36,align:'right'}]}
      rows={ps.map(x=>({key:x.person.id,testid:'team-row',onClick:()=>open({view:'person',id:x.person.id}),cells:[
        <div style={{display:'flex',alignItems:'center',gap:10,minWidth:0}}><TeamFace person={x.person} size={34} ring={_tState[x.r.state].col}/><div style={{minWidth:0}}><div style={{fontWeight:700,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{x.person.name}</div><div style={{fontSize:12,color:T.mid}}>{TeamLearn.ROLES[x.r.role].label}</div></div></div>,
        <div style={{minWidth:150}}><div style={{display:'flex',alignItems:'center',gap:8}}><Prog val={x.r.pct/100} col={_tState[x.r.state].col} h={8} style={{flex:1}}/><span style={{width:40,textAlign:'right',fontWeight:600}}>{x.r.pct}%</span></div><div style={{marginTop:4,whiteSpace:'nowrap'}}><_CState r={x.r}/></div></div>,
        <span style={{color:x.r.behind?T.tone.bad:T.mid,whiteSpace:'nowrap'}}>{x.r.behind?`${x.r.behind} day${x.r.behind===1?'':'s'}`:'—'}</span>,<span style={{color:x.r.due?T.amber:T.mid}}>{x.r.due||'—'}</span>,<span style={{color:T.mid,whiteSpace:'nowrap'}}>{_cAgo(x.lastDrill)}</span>,<span style={{color:T.mid}}>{x.checks.asked?`${x.checks.right} of ${x.checks.asked}`:'—'}</span>,
        <span role="button" aria-label={`Remove ${x.person.name}`} onClick={e=>{ e.stopPropagation(); remove(x.person); }} style={{color:T.mid,cursor:'pointer',padding:'0 4px',display:'inline-flex'}}><Icon n="trash" sz={14} col={T.mid}/></span>]}))}/></Card>
    {(()=>{ const reg=TeamReport.allergenRegister(), total=reg.length?reg[0].total:0; const d=ms=>ms?new Date(ms).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}):'—';
      const save=()=>{ const csv=TeamReport.allergenCsv(); try{ Platform.saveFile(`allergen-register-${TeamData._slug(TeamData.get().venue.name||'venue')}.csv`,csv,'text/csv'); }catch(e){ const a=document.createElement('a'); a.href='data:text/csv;charset=utf-8,'+encodeURIComponent(csv); a.download='allergen-register.csv'; a.click(); } };
      return <div style={{marginTop:14}}>{_cLabel(T,'Allergen sign-off',<span role="button" data-testid="register-export" onClick={save} style={{fontSize:12,fontWeight:700,color:cr,fontFamily:C.P,cursor:'pointer',textTransform:'none',letterSpacing:0}}>Export CSV</span>)}
        <Card style={{padding:'6px 8px'}}>{total?<_CTable testid="register-table" cols={[{h:'Person',w:'34%'},{h:'Confirmed dishes held',align:'center'},{h:'Passed on',align:'center'},{h:'Falls due',align:'center'}]}
          rows={reg.map(x=>({key:x.person.id,testid:'register-row',cells:[<div style={{display:'flex',alignItems:'center',gap:10}}><TeamFace person={x.person} size={28}/><span><b>{x.person.name}</b> <span style={{color:T.mid,fontSize:12}}>{TeamLearn.ROLES[x.person.role].label}</span></span></div>,
            <span style={{color:x.state==='passed'?T.green:x.known?T.amber:T.mid,fontWeight:700}}>{x.known} of {x.total}</span>,<span style={{color:x.passed?T.green:T.mid}}>{x.state==='passed'?d(x.passed):x.known?'in progress':'not started'}</span>,<span style={{color:T.mid}}>{x.due?d(x.due):'—'}</span>]}))}/>
          :<div style={{fontSize:14,color:T.mid,fontFamily:C.P,padding:'8px 0'}}>No dish has its allergens confirmed by the kitchen yet. Confirm them on the Menu tab; the register fills as people hold them.</div>}
        {_cNote(T,'Only the kitchen\'s confirmed allergens count. A person has passed when they hold every confirmed dish; an answer falls due on its own review date, and a miss comes back within the shift.')}</Card></div>; })()}
    <TeamLevelCard changed={changed}/>
    {!noMins&&<TeamMinimumsCard changed={changed}/>}
    {adding&&<_CAddPerson close={()=>setAdding(false)} done={()=>{ setAdding(false); refresh&&refresh(); }}/>}
  </div>; }
/* The restaurant's training level with a level per role, and the minimum each role needs to work the floor: the same
   cards on the console's Team section and the phone's Team tab. On a phone the minimums are a list per role, not a
   table that scrolls sideways. */
/* Training depth (the tier) for the restaurant and per role, and inside Master the level (Low, Medium, High) for the
   restaurant and per role; the level row shows only while the restaurant, or that role, is on Master. */
function TeamLevelCard({changed}){ const T=useTheme(), lv=TeamLearn.level(), tr=TeamLearn.tier(), levelOpts=TeamLearn.LEVELS.map(k=>[k,TeamLearn.LEVEL_LABEL[k]]), tierOpts=TeamLearn.TIERS.map(k=>[k,TeamLearn.TIER_LABEL[k]]);
  const anyMaster=tr==='master'||_CONSOLE_ROLES.some(rk=>TeamLearn.tier(rk)==='master');
  return <>
    <Card style={{marginTop:14}}><div data-testid="console-tier">{_cLabel(T,'Training depth')}
      <div style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}><_CSeg label="Training depth for the restaurant" options={tierOpts} value={tr} onPick={k=>{ TeamLearn.setTier(k); changed(); }} testid={k=>'console-tier-'+k}/>
        <div data-testid="console-tier-about" style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5,flex:'1 1 240px'}}>{TeamLearn.TIER_ABOUT[tr]}</div></div>
      <div style={{marginTop:14,borderTop:`1px solid ${T.line}`}}>{_CONSOLE_ROLES.map(rk=>{ const own=TeamLearn.roleTier(rk); return <div key={rk} style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,flexWrap:'wrap',padding:'9px 0',borderBottom:`1px solid ${T.line}`}}>
        <div style={{fontSize:14,fontWeight:700,color:T.ink,fontFamily:C.P,minWidth:96}}>{TeamLearn.ROLES[rk].label}</div>
        <_CSeg label={`Training depth for ${TeamLearn.ROLES[rk].label}`} options={[['same',`Same (${TeamLearn.TIER_LABEL[tr]})`],...tierOpts]} value={own||'same'} onPick={k=>{ TeamLearn.setRoleTier(rk,k==='same'?null:k); changed(); }} testid="console-role-tier"/></div>; })}</div>
      {_cNote(T,"Changes the cards staff see, what they're asked and how, at once. Nothing is rewritten and no answer is lost: a question keeps its place in every depth, so moving up adds questions and moving down sets some aside until you move back.")}
    </div></Card>
    {anyMaster&&<Card style={{marginTop:14}}><div data-testid="console-level">{_cLabel(T,'Level inside Master')}
      <div style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}><_CSeg label="Training level for the restaurant" options={levelOpts} value={lv} onPick={k=>{ TeamLearn.setLevel(k); changed(); }} testid={k=>'console-level-'+k}/>
        <div data-testid="console-level-about" style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5,flex:'1 1 240px'}}>{TeamLearn.LEVEL_ABOUT[lv]}</div></div>
      <div style={{marginTop:14,borderTop:`1px solid ${T.line}`}}>{_CONSOLE_ROLES.filter(rk=>TeamLearn.tier(rk)==='master').map(rk=>{ const own=TeamLearn.roleLevel(rk); return <div key={rk} style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,flexWrap:'wrap',padding:'9px 0',borderBottom:`1px solid ${T.line}`}}>
        <div style={{fontSize:14,fontWeight:700,color:T.ink,fontFamily:C.P,minWidth:96}}>{TeamLearn.ROLES[rk].label}</div>
        <_CSeg label={`Training level for ${TeamLearn.ROLES[rk].label}`} options={[['same',`Same (${TeamLearn.LEVEL_LABEL[lv]})`],...levelOpts]} value={own||'same'} onPick={k=>{ TeamLearn.setRoleLevel(rk,k==='same'?null:k); changed(); }} testid="console-role-level"/></div>; })}</div>
      {_cNote(T,"Only roles on Master have a level. Moving up adds questions, moving down sets some aside until you move back.")}
    </div></Card>}
  </>; }
function TeamMinimumsCard({changed}){ const T=useTheme(), phone=useLayoutSize()==='phone';
  const parts=TeamLearn.AREAS.filter(k=>(k!=='cocktails'||TeamData.cocktails().length)&&(k!=='allergens'||TeamData.dishes().some(x=>TeamData.allergensOf(x.id)!=null)));
  const step=(rk,k,d)=>{ const v=Math.round(Math.max(0.5,Math.min(1,TeamLearn.need(rk)[k]+d))*10)/10; TeamLearn.setNeed(rk,k,v); changed(); };
  const cellBtn=(label,onClick,off)=><div role="button" aria-label={label} onClick={off?undefined:onClick} style={{width:26,height:26,borderRadius:13,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:off?'default':'pointer',color:off?T.line:T.ink,fontSize:15,fontFamily:C.P,userSelect:'none'}}>{label==='Lower'?'−':'+'}</div>;
  const th={fontSize:12,fontWeight:700,color:T.mid,fontFamily:C.P,letterSpacing:'0.06em',textTransform:'uppercase',padding:'0 8px 8px',textAlign:'center',whiteSpace:'nowrap'};
  if(phone) return <>
    <Card style={{marginTop:14}}><div data-testid="console-minimums">{_cLabel(T,'Minimum to work the floor')}
      {_CONSOLE_ROLES.map(rk=>{ const n=TeamLearn.need(rk), ps=parts.filter(k=>TeamLearn.ROLES[rk].need[k]>0); return <div key={rk} style={{padding:'10px 0',borderTop:`1px solid ${T.line}`}}>
        <div style={{fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P,marginBottom:6}}>{TeamLearn.ROLES[rk].label}</div>
        {ps.map(k=><div key={k} data-testid="console-need" style={{display:'flex',alignItems:'center',gap:10,padding:'4px 0'}}><span style={{flex:1,fontSize:15,color:T.ink2,fontFamily:C.P}}>{TeamLearn.PART_LABEL[k]}</span>
          {cellBtn('Lower',()=>step(rk,k,-0.1),n[k]<=0.5)}<span style={{width:48,textAlign:'center',fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P}}>{Math.round(n[k]*100)}%</span>{cellBtn('Raise',()=>step(rk,k,0.1),n[k]>=1)}</div>)}</div>; })}
      {_cNote(T,'The share of each part someone must know to be Ready, from 50% to 100% in steps of ten. Readiness is recomputed against the new minimum at once.')}
    </div></Card>
  </>;
  return <>
    <Card style={{marginTop:14}}><div data-testid="console-minimums">{_cLabel(T,'Minimum to work the floor')}
      <div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse',minWidth:phone?520:0}}>
        <thead><tr><th style={{...th,textAlign:'left',paddingLeft:0}}>Role</th>{parts.map(k=><th key={k} style={th}>{TeamLearn.PART_LABEL[k]}</th>)}</tr></thead>
        <tbody>{_CONSOLE_ROLES.map(rk=>{ const n=TeamLearn.need(rk); return <tr key={rk} style={{borderTop:`1px solid ${T.line}`}}>
          <td style={{padding:'10px 8px 10px 0',fontSize:14,fontWeight:700,color:T.ink,fontFamily:C.P,whiteSpace:'nowrap'}}>{TeamLearn.ROLES[rk].label}</td>
          {parts.map(k=><td key={k} style={{padding:'8px'}}>{TeamLearn.ROLES[rk].need[k]>0?<div data-testid="console-need" style={{display:'flex',alignItems:'center',justifyContent:'center',gap:8}}>
            {cellBtn('Lower',()=>step(rk,k,-0.1),n[k]<=0.5)}<span style={{width:44,textAlign:'center',fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P}}>{Math.round(n[k]*100)}%</span>{cellBtn('Raise',()=>step(rk,k,0.1),n[k]>=1)}</div>
            :<div style={{textAlign:'center',fontSize:13,color:T.mid,fontFamily:C.P}}>Not needed</div>}</td>)}</tr>; })}</tbody></table></div>
      {_cNote(T,'The share of each part someone must know to be Ready, from 50% to 100% in steps of ten. Readiness is recomputed against the new minimum at once.')}
    </div></Card>
  </>; }
function _CPersonConsole({id}){ const p=TeamLearn.person(id), [,bump]=React.useReducer(x=>x+1,0); if(!p) return null;
  return <_CSwitch on={TeamLearn.canConsole(p)} onChange={v=>{ TeamLearn.setConsole(id,v); bump(); }} label="Can open the console" sub={TeamLearn.manages(p.role)?`On for a ${TeamLearn.ROLES[p.role].label.toLowerCase()} unless turned off.`:'Off for this role unless turned on.'} testid="console-person-console"/>; }
/* One person: readiness by part, then every wine their role sells with its rungs, then the dishes. */
function _CPerson({id,open}){ const T=useTheme(), p=TeamLearn.person(id), r=TeamLearn.readiness(id); if(!p||!r) return null;
  const lad=TeamReport.ladder(id), as=TeamLearn.assignments(id), st=_tState[r.state], trend=TeamSales.has()?TeamReport.serverTrend(id,8).filter(t=>t.shifts>0):[];
  const rung=(k,done)=><span key={k} title={TeamLearn.KIND_LABEL[k]} style={{width:10,height:10,borderRadius:5,background:done?T.green:'transparent',border:`1.5px solid ${done?T.green:T.line}`,display:'inline-block'}}/>;
  return <div data-testid="console-person">
    <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:12}}><TeamFace person={p} size={56} ring={st.col}/><div><div style={{fontSize:20,fontWeight:800,color:T.ink,fontFamily:C.P}}>{p.name}</div><div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{TeamLearn.ROLES[p.role].label} · <_CState r={r}/> · {r.pct}%</div></div></div>
    <Card style={{marginBottom:12}}><_CPersonConsole id={id}/></Card>
    <Card>{Object.entries(r.parts).map(([k,x])=><div key={k} style={{marginBottom:8}}><div style={{display:'flex',justifyContent:'space-between',fontSize:13,fontFamily:C.P,color:T.ink2}}><span>{TeamLearn.PART_LABEL[k]}</span><span>{x.known} of {x.total} · need {Math.round(x.need*100)}%</span></div><div style={{position:'relative',marginTop:4}}><Prog val={x.partial} col={x.share>=x.need?T.green:T.lift(C.cr)} h={6}/><div style={{position:'absolute',left:`${x.need*100}%`,top:-3,width:2,height:12,background:T.ink,opacity:0.6}}/></div></div>)}
      <div style={{fontSize:12,color:T.mid,fontFamily:C.P}}>{(()=>{ const pl=TeamLearn.plan(id); return pl&&pl.current?`Wave ${pl.current.n} of ${pl.waves.length}, ${pl.current.label.toLowerCase()}: ${pl.current.done} of ${pl.current.total}, day ${pl.current.day} of ${pl.current.days}${pl.behind?`, ${pl.behind} day${pl.behind===1?'':'s'} behind`:''} · `:''; })()}{r.due} answer{r.due===1?'':'s'} fading</div>
      <div style={{marginTop:8}}><Btn small primary onClick={()=>open({view:'drill',pid:id})}>Drill as {p.name.split(' ')[0]} on the phone view</Btn></div></Card>
    {trend.length>1&&<div style={{marginTop:12}}>{_cLabel(T,'Glasses per shift, by week',<_CDemoTag/>)}<Card><_CSpark points={trend.map(t=>+(t.perShift||0).toFixed(1))} fmt={v=>v.toFixed(1)}/></Card></div>}
    <div style={{marginTop:12}}>{_cLabel(T,`Wines · ${lad.wines.filter(w=>w.known===w.total&&w.total).length} of ${lad.wines.length} known`)}
      <Card style={{padding:'4px 12px'}}>{lad.wines.map((w,i)=><div key={w.wine.id} role="button" onClick={()=>open({view:'wine',id:w.wine.id})} style={{display:'flex',alignItems:'center',gap:10,padding:'8px 0',borderTop:i?`1px solid ${T.line}`:'none',cursor:'pointer'}}>
        <div style={{width:8,height:8,borderRadius:4,background:_tTypeCol(T,w.wine.type),flexShrink:0}}/><div style={{flex:1,minWidth:0,fontSize:14,color:T.ink,fontFamily:C.P,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{TeamData.short(w.wine)}{TeamData.byGlass(w.wine)&&<span style={{color:T.mid,fontSize:12}}> · glass</span>}</div>
        <div style={{display:'flex',gap:5}}>{w.rungs.map(rg=>rung(rg.k,rg.done))}</div></div>)}</Card>
      <div style={{fontSize:12,color:T.mid,fontFamily:C.P,marginTop:6}}>Dots are the rungs their role needs: {TeamLearn.ROLES[p.role].kinds.map(k=>TeamLearn.KIND_LABEL[k]).join(', ')}.</div></div>
    {lad.dishes.length>0&&<div style={{marginTop:12}}>{_cLabel(T,`Dishes · ${lad.dishes.filter(x=>x.known===x.total&&x.total).length} of ${lad.dishes.length} known`)}
      <Card style={{padding:'4px 12px'}}>{lad.dishes.map((x,i)=><div key={x.dish.id} role="button" onClick={()=>open({view:'dish',id:x.dish.id})} style={{display:'flex',justifyContent:'space-between',gap:10,padding:'8px 0',borderTop:i?`1px solid ${T.line}`:'none',fontSize:14,fontFamily:C.P,color:T.ink,cursor:'pointer'}}><span style={{minWidth:0,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{x.dish.name}</span><span style={{color:x.total&&x.known===x.total?T.green:T.mid,whiteSpace:'nowrap'}}>{x.total?`${x.known} of ${x.total}`:'no pairing yet'}</span></div>)}</Card></div>}
  </div>; }

/* ── Wines ── */
/* The cocktail list (a restaurant that has one): by its own sections, with price, base spirit and who on the
   floor knows each one (TeamReport.cocktailCoverage). */
function _CCocktails({open}){ const T=useTheme(), cov=TeamReport.cocktailCoverage(), col=_tMixCol(T);
  const groups=[]; cov.forEach(x=>{ const s=x.cocktail.section||'Cocktails'; let g=groups.find(y=>y.s===s); if(!g) groups.push(g={s,xs:[]}); g.xs.push(x); });
  return <div data-testid="console-cocktails">{_cH(T,'Cocktails',`${cov.length} on the list · ${cov.filter(x=>x.of&&x.knows>=Math.ceil(x.of/2)).length} known by most of the floor`)}
    {groups.map(g=><div key={g.s} style={{marginBottom:14}}>{_cLabel(T,g.s)}<Card style={{padding:'6px 4px'}}>
      <_CTable testid="cocktails-table" cols={[{h:'Cocktail'},{h:'Price',align:'center',w:64},{h:'Base spirit',w:150},{h:'Known by',align:'center',w:84},{h:'Card',align:'center',w:52}]}
        rows={g.xs.map(x=>{ const c=x.cocktail, k=TeamData.cocktailCard(c.id); return {key:c.id,testid:'cocktails-row',onClick:()=>open({view:'cocktail',id:c.id}),cells:[
          <div style={{display:'flex',alignItems:'flex-start',gap:8,minWidth:160}}><span style={{width:8,height:8,borderRadius:4,background:col,flexShrink:0,marginTop:6}}/><div><div style={{fontWeight:600,color:T.ink}}>{c.name}</div><div style={{fontSize:12,color:T.mid,lineHeight:1.4}}>{_tCaps(c.ingredients)}</div></div></div>,
          c.price,<span style={{color:T.ink2}}>{(k&&_tCap(k.spirit))||'—'}</span>,
          <span style={{color:x.of&&x.knows<Math.ceil(x.of/2)?T.tone.bad:T.ink2,whiteSpace:'nowrap'}}>{x.knows} of {x.of}</span>,
          x.card?<Icon n="check" sz={14} col={T.green} style={{display:'inline-block',verticalAlign:'middle'}}/>:<span style={{color:T.mid}}>—</span>]}; })}/></Card></div>)}
  </div>; }
/* The app's own review of every question as the drill shows it (TeamLearn.reviewKept), on the Wines section, run when asked
   ("Check every question"): on a long list it takes seconds (The Princess Royal's 1,000 questions held the page for two),
   and every publish and npm run team:audit run it anyway. Once worked out it's kept until the list changes. */
function _CReview({open}){ const T=useTheme(), cr=T.lift(C.cr);
  const [rv,setRv]=React.useState(()=>TeamLearn.reviewIfKept()), [busy,setBusy]=React.useState(false);
  const run=()=>{ setBusy(true); setTimeout(()=>{ setRv(TeamLearn.reviewKept()); setBusy(false); },30); };
  if(!rv) return <Card style={{marginBottom:14}}><div data-testid="console-review-run">{_cLabel(T,"The app's review")}
    <div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5,marginBottom:10}}>Every question is checked the way the drill shows it at each publish. Check them again now, after editing a card.</div>
    <Btn small onClick={run}>{busy?'Checking every question…':'Check every question'}</Btn></div></Card>;
  if(!rv.length) return <Card style={{marginBottom:14}}><div data-testid="console-review">{_cLabel(T,"The app's review")}<div style={{fontSize:14,color:T.ink2,fontFamily:C.P}}>Every question checked: nothing to fix.</div></div></Card>;
      // The app's own review of every question as the drill shows it: what a reviewer would catch, before anyone drills it.
      const WORD={offsubject:'Off the subject',kind:'Mixed kinds',request:'Gives the answer away',echo:'Repeats the answer',long:'Too long to read',dupe:'Same option twice',cue:'Length gives it away',giveaway:'Gives the answer away'};
      return <Card style={{marginBottom:14}}><div data-testid="console-review">{_cLabel(T,`The app's review · ${rv.length} to fix`)}
        {rv.slice(0,10).map((f,i)=>{ const w=f.q.wine&&TeamData.wine(f.q.wine), d=f.q.dish&&TeamData.dish(f.q.dish);
          return <div key={f.q.id+f.code+i} role="button" onClick={()=>w?open({view:'wine',id:w.id}):d&&open({view:'dish',id:d.id})} style={{padding:'9px 0',borderTop:i?`1px solid ${T.line}`:'none',cursor:'pointer'}}>
            <div style={{display:'flex',justifyContent:'space-between',gap:10,alignItems:'baseline'}}><span style={{fontSize:14,color:T.ink,fontFamily:C.P,lineHeight:1.45}}>{f.q.q}</span>{_cChip(T,WORD[f.code]||f.code,T.amber)}</div>
            <div style={{fontSize:12,color:T.mid,fontFamily:C.P,marginTop:2}}>{w?TeamData.short(w):d?d.name:''} · {f.note}</div></div>; })}
        {_cNote(T,'Every question is checked the way the drill shows it. The next publish sends these back to be rewritten; until then they are still asked.')}</div></Card>; }
function _CWines({open,goUpload}){ const T=useTheme(), cr=T.lift(C.cr), ws=TeamData.wines(), cov=TeamReport.coverage(), by=Object.fromEntries(cov.rows.map(x=>[x.wine.id,x]));
  const [edit,setEdit]=React.useState(null); // {id, glass, bottle, section}
  const secs=[...new Set(ws.map(w=>w.section).filter(Boolean))];
  const save=()=>{ TeamData.draftEdit(edit.id,{glass:edit.glass.trim(),bottle:edit.bottle.trim(),section:edit.section}); setEdit(null); goUpload(); };
  const off=w=>{ if(confirm(`Take ${TeamData.short(w)} off the list? You review and publish the change on Upload.`)){ TeamData.draftRemove(w.id); goUpload(); } };
  const sold=TeamSales.has()?Object.fromEntries(TeamReport.salesByWine(28).map(x=>[x.id,x])):null;
  const groups=[]; ws.forEach(w=>{ const s=w.section||'The list'; let g=groups.find(x=>x.s===s); if(!g) groups.push(g={s,ws:[]}); g.ws.push(w); });
  return <div data-testid="console-wines">{_cH(T,'Wines',`${ws.length} on the list · ${ws.filter(TeamData.byGlass).length} by the glass · ${cov.glass.covered+cov.bottle.covered} covered by the floor`,<Btn small onClick={goUpload}>Upload a new list</Btn>)}
    {!ws.length&&<Card><div style={{fontSize:14,color:T.mid,fontFamily:C.P}}>No list yet. Upload one and it appears here with who knows what.</div></Card>}
    {(()=>{ const r=TeamData.reviewed(); if(!r) return null;
      // An install shown to a prospect can leave this card out (venue.console.hide in its list file, as Eloise's does): it's our
      // own check of the questions, and its list of held ones stood between them and their wines. The held questions stay held.
      if((((TeamData.get().venue||{}).console||{}).hide||[]).includes('sommelier')) return null;
      const qs=TeamLearn.allQs ? [...TeamData.wines().flatMap(w=>[...TeamLearn.wineQs(w.id,{all:true}),...TeamLearn.lightQs(w.id,{all:true})]),...TeamData.cocktails().flatMap(c=>TeamLearn.cocktailQs(c.id,{all:true})),...TeamData.dishes().flatMap(x=>TeamLearn.dishQs(x.id,{all:true}))] : [];
      // The sommelier's read before handover: how many questions, how many rewritten, and what's held out of the drill and why.
      return <Card style={{marginBottom:14}}><div data-testid="console-sommelier">{_cLabel(T,'Sommelier review',<span style={{fontSize:11,color:T.mid,fontFamily:C.P,textTransform:'none',letterSpacing:0,fontWeight:500}}>{new Date(r.at).toLocaleDateString(undefined,{day:'numeric',month:'short'})}</span>)}
        <div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>{r.asked} questions read as a server sees them · {r.fixed} rewritten · {r.held.length?<b style={{color:T.amber}}>{r.held.length} held out of the drill</b>:'nothing held'}</div>
        {r.held.slice(0,10).map((id,i)=>{ const q=qs.find(x=>x.id===id), n=r.notes[id]||{}, w=q&&q.wine&&TeamData.wine(q.wine), d=q&&q.dish&&TeamData.dish(q.dish);
          return <div key={id} role="button" onClick={()=>w?open({view:'wine',id:w.id}):d&&open({view:'dish',id:d.id})} style={{padding:'9px 0',borderTop:`1px solid ${T.line}`,cursor:'pointer',marginTop:i?0:8}}>
            <div style={{fontSize:14,color:T.ink,fontFamily:C.P,lineHeight:1.45}}>{q?q.q:id}</div>
            <div style={{fontSize:12,color:T.mid,fontFamily:C.P,marginTop:2}}>{w?TeamData.short(w):d?d.name:''} · {n.note||n.problem}</div></div>; })}
        {_cNote(T,'Held questions are left out of every drill until the next review, when they are read again.')}</div></Card>; })()}
    <_CReview open={open}/>
    {(()=>{ const hs=TeamLearn.questionHealth(); if(!hs.length) return null; const pct=x=>Math.round(x*100)+'%';
      return <Card style={{marginBottom:14}}><div data-testid="console-question-health">{_cLabel(T,'Questions to look at')}
        {hs.slice(0,8).map((h,i)=>{ const w=h.q.wine&&TeamData.wine(h.q.wine), d=h.q.dish&&TeamData.dish(h.q.dish);
          return <div key={h.q.id} role="button" onClick={()=>w?open({view:'wine',id:w.id}):d&&open({view:'dish',id:d.id})} style={{padding:'9px 0',borderTop:i?`1px solid ${T.line}`:'none',cursor:'pointer'}}>
            <div style={{display:'flex',justifyContent:'space-between',gap:10,alignItems:'baseline'}}><span style={{fontSize:14,color:T.ink,fontFamily:C.P,lineHeight:1.45}}>{h.q.q}</span>
              {_cChip(T,h.flag==='easy'?`${pct(h.share)} right first time`:`${pct(h.share)} right first time`,h.flag==='easy'?T.amber:T.tone.bad)}</div>
            <div style={{fontSize:12,color:T.mid,fontFamily:C.P,marginTop:2}}>{w?TeamData.short(w):d?d.name:''} · {h.n} people · {h.flag==='easy'?'Almost everyone gets it right straight away: it may give its answer away.':'Most people miss it first time: check the answer is right and fair.'}</div></div>; })}
        {_cNote(T,'From each person\'s first answer to each question, once four or more have answered it. A question here is still asked; a new list is checked again when it\'s published.')}</div></Card>; })()}
    {groups.map(g=><div key={g.s} style={{marginBottom:14}}>{_cLabel(T,g.s,sold&&<span style={{fontSize:11,color:T.mid,fontFamily:C.P,textTransform:'none',letterSpacing:0,fontWeight:500}}>sold in 28 nights</span>)}<Card style={{padding:'6px 4px'}}>
      <_CTable testid="wines-table" cols={[{h:'Wine'},{h:'Year',align:'center',w:56},{h:'Glass',align:'center',w:64},{h:'Bottle',align:'center',w:68},{h:'Window',align:'center',w:96},{h:'Known by',align:'center',w:84},...(sold?[{h:'Sold',align:'center',w:56}]:[]),{h:'Card',align:'center',w:52},{h:'',align:'right',w:72}]}
        rows={g.ws.flatMap(w=>{ const x=by[w.id]||{knows:0,of:0}, dw=TeamData.window(w), c=TeamData.card(w.id), s=sold&&sold[w.id]; const ed=edit&&edit.id===w.id;
          const row={key:w.id,testid:'wines-row',onClick:()=>open({view:'wine',id:w.id}),cells:[<div style={{display:'flex',alignItems:'flex-start',gap:8,minWidth:160}}><span style={{width:8,height:8,borderRadius:4,background:_tTypeCol(T,w.type),flexShrink:0,marginTop:6}}/><span><b>{TeamData.short(w)}</b><span style={{color:T.mid,fontSize:12,display:'flex',alignItems:'center',gap:5}}><Flag wine={w} size={12}/><span>{[w.region,w.country].filter(Boolean).join(', ')}</span></span></span></div>,w.vintage||'NV',
            w.glass||<span style={{color:T.mid}}>—</span>,w.bottle||<span style={{color:T.mid}}>—</span>,dw?<span style={{color:dw.stage==='ready'?T.green:dw.stage==='young'?'#7FB3F0':T.amber,fontSize:13,whiteSpace:'nowrap'}}>{dw.word}</span>:<span style={{color:T.mid}}>—</span>,
            <span style={{color:x.of&&x.knows<Math.ceil(x.of/2)?T.tone.bad:T.ink2,whiteSpace:'nowrap'}}>{x.knows} of {x.of}</span>,...(sold?[s?`${s.qty}`:'0']:[]),c?<Icon n="check" sz={14} col={T.green} style={{display:'inline-block',verticalAlign:'middle'}}/>:<span style={{color:T.amber,fontSize:12}}>none</span>,
            <span style={{display:'flex',gap:6,justifyContent:'flex-end'}}><span role="button" aria-label={`Edit ${TeamData.short(w)}`} data-testid="wines-edit" onClick={e=>{ e.stopPropagation(); setEdit(ed?null:{id:w.id,glass:w.glass||'',bottle:w.bottle||'',section:w.section||''}); }} style={{color:cr,cursor:'pointer',fontSize:13,fontWeight:700}}>Edit</span><span role="button" aria-label={`Take ${TeamData.short(w)} off the list`} onClick={e=>{ e.stopPropagation(); off(w); }} style={{cursor:'pointer',padding:'0 2px'}}><Icon n="trash" sz={14} col={T.mid}/></span></span>]};
          if(!ed) return [row];
          return [row,{key:w.id+'-edit',hi:true,cells:[<div data-testid="wines-edit-row" onClick={e=>e.stopPropagation()} style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}}>
            <select aria-label="Section" value={edit.section} onChange={e=>setEdit({...edit,section:e.target.value})} style={_cInput(T,{background:T.card,colorScheme:'dark',fontSize:14})}>{secs.map(x=><option key={x} value={x}>{x}</option>)}</select>
            <input aria-label="Glass price" value={edit.glass} onChange={e=>setEdit({...edit,glass:e.target.value})} placeholder="Glass (or blank)" style={_cInput(T,{width:130,fontSize:14})}/>
            <input aria-label="Bottle price" value={edit.bottle} onChange={e=>setEdit({...edit,bottle:e.target.value})} placeholder="Bottle" style={_cInput(T,{width:110,fontSize:14})}/>
            <Btn small primary onClick={save}>Review the change</Btn><Btn small onClick={()=>setEdit(null)}>Cancel</Btn>
            <span style={{fontSize:12,color:T.mid,fontFamily:C.P,flexBasis:'100%'}}>Saving opens the change on Upload for review; nothing reaches staff until you publish it.</span></div>,...Array(sold?8:7).fill(<span/>)]}];
        })}/></Card></div>)}
  </div>; }

/* ── Menu ── */
function _CMenu({open,goUpload,me}){ const T=useTheme(), cr=T.lift(C.cr), xs=TeamData.dishes(), [edit,setEdit]=React.useState(null), [conf,setConf]=React.useState(null), [,bump]=React.useReducer(x=>x+1,0);
  const unconfirmed=xs.filter(x=>TeamData.dishCard(x.id)&&TeamData.allergensOf(x.id)==null).length, noNotes=xs.filter(x=>!TeamData.dishCard(x.id)).length;
  const startConf=x=>{ const card=TeamData.dishCard(x.id)||{allergens:{draft:[]}}; const have=TeamData.allergensOf(x.id); setConf({id:x.id,codes:have||(card.allergens.draft||[]).map(a=>a.code)}); };
  const confirm=()=>{ TeamData.confirmAllergens(conf.id,conf.codes,me&&me.name); setConf(null); bump(); };
  const gaps=xs.filter(x=>{ const p=TeamData.pairing(x.id); return !p||!p.best||!p.best.length; });
  const save=()=>{ TeamData.draftEditDish(edit.id,{price:edit.price.trim(),desc:edit.desc.trim()}); setEdit(null); goUpload(); };
  const groups=[]; xs.forEach(x=>{ const s=x.section||'Menu'; let g=groups.find(y=>y.s===s); if(!g) groups.push(g={s,xs:[]}); g.xs.push(x); });
  const wn=b=>{ const w=b&&TeamData.wine(b.id); return w?<span style={{display:'inline-flex',alignItems:'center',gap:7}}>{_cWineLead(T,w)}<span>{TeamData.short(w)}</span></span>:<span style={{color:T.mid}}>—</span>; };
  // The glass pick, then a bottle for the table: the best match that isn't the glass pick, a bottle-only wine first.
  const picks=p=>{ const best=p.best||[], glass=p.glass||best.find(b=>{ const w=TeamData.wine(b.id); return w&&TeamData.byGlass(w); })||null, gid=glass&&glass.id;
    const bottle=best.find(b=>{ const w=TeamData.wine(b.id); return w&&b.id!==gid&&!TeamData.byGlass(w); })||best.find(b=>b.id!==gid)||null; return {glass,bottle}; };
  return <div data-testid="console-menu">{_cH(T,'Menu',`${xs.length} dishes · ${gaps.length?`${gaps.length} without a good match on the list`:'every dish has its wines'}`,<Btn small onClick={goUpload}>Upload a new menu</Btn>)}
    {gaps.length>0&&<Card style={{marginBottom:14,borderColor:T.amber+'66'}}><div style={{fontSize:14,color:T.amber,fontWeight:700,fontFamily:C.P}}>Dishes without pairings</div><div style={{fontSize:13,color:T.ink2,fontFamily:C.P,marginTop:4}}>{gaps.map(x=>x.name).join(' · ')}</div><div style={{fontSize:12,color:T.mid,fontFamily:C.P,marginTop:4}}>Written at the next publish, or from Upload with "Write them now".</div></Card>}
    {(unconfirmed>0||noNotes>0)&&<Card style={{marginBottom:14,borderColor:'#F28B7D66'}}><div data-testid="menu-allergen-todo" style={{fontSize:14,color:'#F28B7D',fontWeight:700,fontFamily:C.P}}>{unconfirmed?`${unconfirmed} dish${unconfirmed===1?'':'es'} with allergens to confirm`:''}{unconfirmed&&noNotes?' · ':''}{noNotes?`${noNotes} without dish notes yet`:''}</div>
      <div style={{fontSize:13,color:T.ink2,fontFamily:C.P,marginTop:4,lineHeight:1.5}}>The allergens on each dish are a draft read from the menu until the kitchen confirms them here. A server is never asked, and never shown, an allergen the kitchen hasn't confirmed. Confirming assigns the dish's allergen question to everyone, due in a week; readiness needs every confirmed dish at 100%.</div></Card>}
    {groups.map(g=><div key={g.s} style={{marginBottom:14}}>{_cLabel(T,g.s)}<Card style={{padding:'6px 8px'}}>
      <_CTable testid="menu-table" cols={[{h:'Dish'},{h:'Price',align:'center'},{h:'Allergens'},{h:'By the glass'},{h:'By the bottle'},{h:'',align:'right'}]}
        rows={g.xs.flatMap(x=>{ const p=TeamData.pairing(x.id)||{}, ed=edit&&edit.id===x.id, pk=picks(p);
          const card=TeamData.dishCard(x.id), have=TeamData.allergensOf(x.id), cf=conf&&conf.id===x.id;
          const al=<span data-testid="menu-allergens" onClick={e=>e.stopPropagation()} style={{display:'inline-flex',flexWrap:'wrap',gap:4,alignItems:'center'}}>{have?(have.length?have.map(code=>_cChip(T,TeamData.allergenName(code),'#F28B7D')):_cChip(T,'None confirmed','#5FD48F')):card?<span style={{color:T.amber,fontSize:12}}>Draft: {(card.allergens.draft||[]).map(a=>TeamData.allergenName(a.code)+(a.sure==='likely'?'?':'')).join(', ')||'none'}</span>:<span style={{color:T.mid,fontSize:12}}>no notes yet</span>}
            {card&&<span role="button" data-testid="menu-confirm" onClick={()=>cf?setConf(null):startConf(x)} style={{color:have?T.mid:cr,cursor:'pointer',fontSize:12,fontWeight:700,marginLeft:4}}>{have?'Change':'Confirm'}</span>}</span>;
          const row={key:x.id,testid:'menu-row',onClick:()=>open({view:'dish',id:x.id}),cells:[<span><b>{x.name}</b>{x.desc&&<span style={{color:T.mid,fontSize:12,display:'block'}}>{x.desc}</span>}</span>,x.price||<span style={{color:T.mid}}>—</span>,al,wn(pk.glass),wn(pk.bottle),
            <span role="button" aria-label={`Edit ${x.name}`} data-testid="menu-edit" onClick={e=>{ e.stopPropagation(); setEdit(ed?null:{id:x.id,price:x.price||'',desc:x.desc||''}); }} style={{color:cr,cursor:'pointer',fontSize:13,fontWeight:700}}>Edit</span>]};
          const confRow=cf&&{key:x.id+'-conf',hi:true,cells:[<div data-testid="menu-confirm-row" onClick={e=>e.stopPropagation()} style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}}>
            <span style={{fontSize:13,color:T.ink2,fontFamily:C.P,marginRight:4}}>In the {x.name}:</span>
            {TeamData.allergenList().map(a=>{ const on=conf.codes.includes(a.code), drafted=(card.allergens.draft||[]).find(z=>z.code===a.code); return <span key={a.code} role="button" aria-pressed={on} data-testid="menu-allergen-toggle" onClick={()=>setConf({...conf,codes:on?conf.codes.filter(z=>z!==a.code):[...conf.codes,a.code]})} style={{padding:'4px 10px',borderRadius:10,border:`1px solid ${on?'#F28B7D':T.line}`,background:on?_alpha('#F28B7D',0.14):'transparent',color:on?T.ink:T.mid,fontSize:13,fontFamily:C.P,cursor:'pointer'}}>{a.name}{drafted&&drafted.sure==='likely'&&!on?' ?':''}</span>; })}
            {card.allergens.note&&<span style={{fontSize:12,color:T.amber,fontFamily:C.P,width:'100%'}}>Note for the kitchen: {card.allergens.note}</span>}
            <Btn small primary onClick={confirm}>Confirm these</Btn><Btn small onClick={()=>setConf(null)}>Cancel</Btn></div>,<span/>,<span/>,<span/>,<span/>,<span/>]};
          if(!ed) return confRow?[row,confRow]:[row];
          return [row,...(confRow?[confRow]:[]),{key:x.id+'-edit',hi:true,cells:[<div onClick={e=>e.stopPropagation()} style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}}>
            <input aria-label="Price" value={edit.price} onChange={e=>setEdit({...edit,price:e.target.value})} placeholder="Price" style={_cInput(T,{width:90,fontSize:14})}/>
            <input aria-label="Description" value={edit.desc} onChange={e=>setEdit({...edit,desc:e.target.value})} placeholder="Description" style={_cInput(T,{flex:'1 1 240px',fontSize:14})}/>
            <Btn small primary onClick={save}>Review the change</Btn><Btn small onClick={()=>setEdit(null)}>Cancel</Btn></div>,<span/>,<span/>,<span/>,<span/>,<span/>]}];
        })}/></Card></div>)}
  </div>; }

/* ── Upload ── */
function _CUpload({refresh}){ const T=useTheme(), size=useLayoutSize(), d=TeamData.get(), vs=[...(d.versions||[])].reverse().slice(0,6);
  return <div data-testid="console-upload" style={{display:'grid',gridTemplateColumns:size==='roomy'?'minmax(0,1fr) 300px':'1fr',gap:18,alignItems:'start'}}>
    <div><TeamUpload onChanged={refresh} background/></div>
    <div>{_cLabel(T,'Live now')}<Card><div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.6}}>{TeamData.wines().length} wines, {TeamData.wines().filter(TeamData.byGlass).length} by the glass<br/>{TeamData.dishes().length} dishes<br/>{Object.keys(d.cards).length} staff cards, {Object.keys(d.pairings).length} pairings</div></Card>
      {vs.length>0&&<div style={{marginTop:12}}>{_cLabel(T,'Published')}<Card style={{padding:'4px 12px'}}>{vs.map((v,i)=><div key={v.at} style={{padding:'8px 0',borderTop:i?`1px solid ${T.line}`:'none',fontSize:13,fontFamily:C.P,color:T.ink2}}><b style={{color:T.ink}}>{_cDate(v.at)}</b> · {v.kind==='list'?'wine list':'menu'}: {v.added.length} new, {v.changed.length} changed, {v.removed.length} gone</div>)}</Card></div>}
    </div>
  </div>; }

/* ── Integrations ── */
function _CPos({open}){ const T=useTheme(), cr=T.lift(C.cr), src=TeamSales.source(), items=TeamSales.has()?TeamSales.items():[], [msg,setMsg]=React.useState(''), fileRef=React.useRef(null), [,bump]=React.useReducer(x=>x+1,0);
  const onFile=e=>{ const f=e.target.files&&e.target.files[0]; e.target.value=''; if(!f) return; const fr=new FileReader(); fr.onload=()=>{ const r=TeamSales.importCSV(String(fr.result)); setMsg(r.error?r.error:`${r.added} new line${r.added===1?'':'s'} read from ${r.rows}${r.skipped?`, ${r.skipped} skipped`:''}. Columns: ${r.columns.join(', ')}.`); bump(); }; fr.readAsText(f); };
  const wines=TeamData.wines(), unm=items.filter(x=>!x.mapped);
  return <div data-testid="console-pos">{_cH(T,'Integrations','Your POS, and later stock. Sales set what the team learns first and what the dashboard shows; they never change anyone\'s readiness.')}
    <div style={{display:'grid',gridTemplateColumns:useLayoutSize()==='phone'?'1fr':'1fr 1fr',gap:14,alignItems:'start'}}>
      <Card><div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8}}>{_cLabel(T,'Point of sale')}<_CDemoTag/></div>
        <div data-testid="pos-state" style={{fontSize:17,fontWeight:700,color:T.ink,fontFamily:C.P}}>{src?src.label||'Connected':'Not connected'}</div>
        <div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:3,lineHeight:1.5}}>{src?`Last sync ${_cAgo(src.at)} · ${src.rows} wine lines held (${TeamSales.KEEP_DAYS} days kept)`:'Nothing from your POS yet.'}{src&&src.note?<><br/>{src.note}</>:null}</div>
        <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:12}}>
          <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={onFile} data-testid="pos-csv" style={{display:'none'}}/>
          <Btn small primary onClick={()=>fileRef.current&&fileRef.current.click()}>Import a sales file (CSV)</Btn>
          {src&&<Btn small onClick={()=>{ if(confirm('Clear every sales line and the item map on this device?')){ TeamSales.clear(); bump(); } }}>Clear sales</Btn>}
        </div>
        {msg&&<div data-testid="pos-import-msg" style={{fontSize:13,color:T.ink2,fontFamily:C.P,marginTop:8,lineHeight:1.5}}>{msg}</div>}
        <div style={{fontSize:12,color:T.mid,fontFamily:C.P,marginTop:10,lineHeight:1.5}}>Any POS exports item sales by day as a CSV (Toast's nightly export, Square's Reports, Lightspeed's and Zonal's reports). We read the date, item, quantity, price and server columns by name and ignore the rest; a line is never counted twice.</div>
      </Card>
      <Card>{_cLabel(T,'Live connectors')}
        {[['Square','Self-serve: the owner approves us in a browser and we read Orders, Catalog and Inventory. First live connector.','soon'],['Toast','Nightly export to an SFTP folder the venue shares, or the partner API once Toast approves us.','later'],['Lightspeed Restaurant','Partner credentials, then sales pulled hourly.','later'],['Zonal, Tevalis, Epos Now','Arranged per venue with the vendor.','later']].map(([n,d,s])=><div key={n} style={{padding:'8px 0',borderTop:`1px solid ${T.line}`}}><div style={{display:'flex',justifyContent:'space-between',gap:8,fontSize:14,fontFamily:C.P,color:T.ink}}><b>{n}</b><span style={{fontSize:12,color:s==='soon'?T.amber:T.mid}}>{s==='soon'?'Needs accounts · next':'Planned'}</span></div><div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.45}}>{d}</div></div>)}
        <div style={{fontSize:12,color:T.mid,fontFamily:C.P,marginTop:8,lineHeight:1.5}}>A connector holds the venue's token on our server only, never in the app, and needs restaurant accounts first. Until then the CSV import does the same job by hand.</div>
      </Card>
    </div>
    {TeamSales.has()&&<div style={{marginTop:14}}>{_cLabel(T,`POS items → wines · ${unm.length?`${unm.length} to confirm`:'all mapped'}`)}
      <Card style={{padding:'6px 8px'}}><_CTable testid="pos-map" cols={[{h:'POS item'},{h:'Sold, 90 days',align:'center'},{h:'Our wine'},{h:'',align:'right'}]}
        rows={items.slice(0,80).map(x=>({key:x.item,testid:x.mapped?'pos-map-row':'pos-unmapped',hi:!x.mapped,cells:[<span><b>{x.item}</b>{!x.mapped&&<span style={{display:'block',fontSize:12,color:T.amber}}>New in your POS{x.suggest?` · looks like ${TeamData.short(x.suggest)}`:' · no wine on the list matches'}</span>}</span>,`${x.qty} · ${_cMoney(x.sales)}`,
          <select aria-label={`Wine for ${x.item}`} value={x.mapped?(x.wine?x.wine.id:''):(x.suggest?x.suggest.id:'?')} onChange={e=>{ if(e.target.value==='?') return; TeamSales.setMap(x.item,e.target.value); bump(); }} style={_cInput(T,{background:T.card,colorScheme:'dark',fontSize:13,maxWidth:260})}>
            {!x.mapped&&<option value="?">Choose…</option>}<option value="">Not a wine on the list</option>{wines.map(w=><option key={w.id} value={w.id}>{TeamData.short(w)}</option>)}</select>,
          !x.mapped&&x.suggest?<span role="button" data-testid="pos-confirm" onClick={()=>{ TeamSales.setMap(x.item,x.suggest.id); bump(); }} style={{color:cr,fontWeight:700,fontSize:13,cursor:'pointer',fontFamily:C.P}}>Confirm</span>:x.mapped&&!x.ignored&&x.wine?<span role="button" onClick={()=>open({view:'wine',id:x.wine.id})} style={{color:T.mid,fontSize:13,cursor:'pointer',fontFamily:C.P}}>Open →</span>:<span/>]}))}/></Card>
      <div style={{fontSize:12,color:T.mid,fontFamily:C.P,marginTop:6,lineHeight:1.5}}>POS item names never match a list ("HSE RED 175", "Rioja Res Btl"), so each is mapped once and kept. A glass and a bottle of one wine are two POS items mapped to the same wine. An item with no match is a new arrival nobody has uploaded yet.</div></div>}
    <div style={{marginTop:14}}>{_cLabel(T,'Stock')}<Card><div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.55}}>No stock source. Where a venue counts stock in Square, its Inventory API gives "running low" and "delivery arrived"; otherwise stock is a count entered here or a file from a beverage-inventory tool (WISK, BevSpot). We don't try to be the stock system.</div></Card></div>
  </div>; }

/* ── Admin ── */
function _CAdmin({refresh}){ const T=useTheme(), d=TeamData.get(), [name,setName]=React.useState(d.venue.name||''), [due,setDue]=React.useState(String(d.settings.dueDays||7)), [saved,setSaved]=React.useState(false);
  const save=()=>{ TeamData.setVenue({name:name.trim()||d.venue.name}); const n=Math.max(1,Math.min(60,parseInt(due,10)||7)); TeamData.setSetting('dueDays',n); setDue(String(n)); setSaved(true); refresh&&refresh(); };
  return <div data-testid="console-admin">{_cH(T,'Admin','The restaurant, its data and what comes next.')}
    <div style={{display:'grid',gridTemplateColumns:useLayoutSize()==='phone'?'1fr':'1fr 1fr',gap:14,alignItems:'start'}}>
      <Card>{_cLabel(T,'Restaurant')}<div style={{display:'flex',flexDirection:'column',gap:8}}>
        <label style={{fontSize:13,color:T.mid,fontFamily:C.P}}>Name<input aria-label="Restaurant name" value={name} onChange={e=>{ setName(e.target.value); setSaved(false); }} style={_cInput(T,{display:'block',width:'100%',marginTop:4})}/></label>
        <label style={{fontSize:13,color:T.mid,fontFamily:C.P}}>Days to learn something new<input aria-label="Days to learn" value={due} onChange={e=>{ setDue(e.target.value); setSaved(false); }} inputMode="numeric" style={_cInput(T,{display:'block',width:120,marginTop:4})}/></label>
        <div style={{fontSize:12,color:T.mid,fontFamily:C.P}}>Currency follows the device's location ({TeamData.currency().code}); one site in the pilot.</div>
        <div><Btn small primary onClick={save}>{saved?'Saved':'Save'}</Btn></div></div></Card>
      <Card>{_cLabel(T,'Data')}<div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.55}}>Everything is on this device: the list, menu, cards, pairings, every person's training and any sales. Nothing is synced until restaurants have accounts.</div>
        <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:10}}><Btn small onClick={()=>TeamData.exportFile()}>Export as a file</Btn>
          <Btn small onClick={()=>{ if(confirm('Start again? This clears the restaurant, everyone\'s training and sales on this device.')){ TeamData.reset(); Store.remove(TeamLearn.KEY); TeamLearn.resetProgress(); TeamSales.clear(); refresh&&refresh(); } }}>Start again</Btn></div></Card>
      <Card>{_cLabel(T,'Accounts and billing')}<div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.55}}>Next: an account per restaurant with sites and members, each person on their own phone, and billing per site through Stripe. The console then runs on the web with the same screens.</div></Card>
    </div>
  </div>; }

Object.assign(window,{TeamConsole,CONSOLE_SECTIONS,TeamLogo});
