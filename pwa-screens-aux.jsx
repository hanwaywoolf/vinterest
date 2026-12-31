/* Vinterest PWA — Taste Profile, Restaurant, Learn screens */

function TasteProfileScreen({nav,back,showPro}){
  const [tab,setTab]=React.useState(0);
  const [genScripts,setGenScripts]=React.useState({});
  const [scriptLength,setScriptLength]=React.useState(Settings.scriptLength());
  const [generating,setGenerating]=React.useState(null);
  const [copied,setCopied]=React.useState(false);


  const allWines=React.useMemo(()=>WineHistory.getAll(),[]);
  const profile=React.useMemo(()=>WineHistory.getProfile(),[]);

  function winesOfType(typeKey){
    return allWines.filter(w=>(w.type||'').toLowerCase().replace('é','e')===typeKey);
  }
  function deriveTagsFromWines(wines,defaults){
    const counts={};
    wines.forEach(w=>(w.tasting_notes||[]).forEach(t=>{counts[t]=(counts[t]||0)+1;}));
    const derived=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,8).map(e=>e[0]);
    return derived.length>=3?derived:defaults;
  }

  const cats=[
    {col:'#8B1A2F',label:'Reds',tab:'Red',typeKey:'red',
     defaultTags:['Full Body','Earthy','Dark Fruit','High Tannins','Dry','Cedar'],
     pct:profile.total?Math.round(profile.redPct*100):0},
    {col:'#B8963E',label:'Whites',tab:'White',typeKey:'white',
     defaultTags:['Crisp','Mineral','Citrus','Dry','Light Body','Herbaceous'],
     pct:profile.total?Math.round(profile.whitePct*100):0},
    {col:'#C47A8A',label:'Rosé',      typeKey:'rose',
     defaultTags:['Bone Dry','Delicate','Red Fruit','Light Body','Crisp'],
     pct:profile.total?Math.round(profile.rosePct*100):0},
    {col:'#5E8FA8',label:'Sparkling', typeKey:'sparkling',
     defaultTags:['Brut','Brioche','Citrus','Fine Bubbles','Toasty'],
     pct:profile.total?Math.round(profile.sparklingPct*100):0},
  ];

  const c=cats[tab];
  const tabWines=winesOfType(c.typeKey);
  const topWines=tabWines.slice(0,3);
  const displayTags=deriveTagsFromWines(tabWines,c.defaultTags);
  const displayScript=genScripts[c.typeKey]||null;
  const isGenerating=generating===c.typeKey;

  // Sommelier script — the same shared script Home and WineDNA show (SommelierScript).
  React.useEffect(()=>{
    if(!tabWines.length) return;
    const typeKey=c.typeKey;
    setGenerating(typeKey);
    SommelierScript.get(scriptLength,typeKey,c.label,tabWines,text=>{
      setGenerating(g=>g===typeKey?null:g);
      if(text) setGenScripts(s=>({...s,[typeKey]:text}));
    });
  },[tab,allWines.length,scriptLength]);

  if(allWines.length===0) return(
    <div style={{flex:1,display:'flex',flexDirection:'column',background:C.bg,overflow:'hidden'}}>
      <div style={{background:C.white,padding:'18px 20px',borderBottom:'1px solid '+C.line,flexShrink:0}}>
        <div style={{fontSize:22,fontWeight:800,color:C.ink,fontFamily:C.P}}>Profile</div>
      </div>
      <div style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:'32px 24px',textAlign:'center',gap:16}}>
        <div style={{width:88,height:88,borderRadius:22,background:C.crSoft,display:'flex',alignItems:'center',justifyContent:'center',border:'1px solid '+C.crDim}}>
          <Icon n="wine" sz={42} col={C.cr}/>
        </div>
        <div>
          <div style={{fontSize:22,fontWeight:800,color:C.ink,fontFamily:C.P,marginBottom:8,lineHeight:1.2}}>Your profile is waiting</div>
          <div style={{fontSize:17,color:C.mid,fontFamily:C.P,lineHeight:1.65,maxWidth:280}}>Scan and rate bottles to build your personal taste profile. The more you scan, the smarter it gets.</div>
        </div>
        <Btn primary full onClick={()=>nav('camera')}>Scan Your First Bottle</Btn>
        <Card style={{display:'flex',alignItems:'center',gap:12,padding:14,cursor:'pointer',width:'100%'}} onClick={()=>nav('learn')}>
          <span style={{fontSize:24}}>🎓</span>
          <div style={{flex:1,textAlign:'left'}}>
            <div style={{fontSize:17,fontWeight:600,color:C.ink,fontFamily:C.P}}>Take a quiz first</div>
            <div style={{fontSize:15,color:C.mid,fontFamily:C.P,marginTop:1}}>Earn XP while you build your collection</div>
          </div>
          <Icon n="chevron" sz={14} col={C.mid}/>
        </Card>
      </div>
    </div>
  );

  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden'}}>
      {/* Header */}
      <div style={{background:C.white,padding:'14px 20px 12px',display:'flex',alignItems:'center',gap:12,borderBottom:`1px solid ${C.line}`,flexShrink:0}}>
        <div onClick={back} style={{width:34,height:34,borderRadius:17,background:C.offWhite,border:`1px solid ${C.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}>
          <Icon n="back" sz={16} col={C.ink}/>
        </div>
        <div style={{flex:1}}>
          <div style={{fontSize:20,fontWeight:700,color:C.ink,fontFamily:C.P}}>Your Taste Profile</div>
          <div style={{fontSize:15,color:C.mid,fontFamily:C.P}}>
            {allWines.length>0?`${allWines.length} wine${allWines.length!==1?'s':''} scanned`:'No wines scanned yet'}
          </div>
        </div>
      </div>

      {/* Category tabs */}
      <div style={{display:'flex',background:C.white,borderBottom:`1px solid ${C.line}`,flexShrink:0}}>
        {cats.map((ct,i)=>(
          <div key={i} onClick={()=>setTab(i)} style={{flex:1,textAlign:'center',padding:'10px 4px',cursor:'pointer',borderBottom:i===tab?`2px solid ${ct.col}`:'2px solid transparent',marginBottom:-1}}>
            <div style={{width:8,height:8,borderRadius:4,background:ct.col,margin:'0 auto 3px'}}/>
            <div style={{fontSize:15,fontWeight:i===tab?700:400,color:i===tab?ct.col:C.mid,fontFamily:C.P}}>{ct.tab||ct.label}</div>
            <div style={{fontSize:13,color:C.mid,fontFamily:C.P}}>{ct.pct>0?`${ct.pct}%`:'—'}</div>
          </div>
        ))}
      </div>

      {/* Content */}
      <div style={{flex:1,overflowY:'auto'}}>
<div style={{padding:'14px 20px',display:'flex',flexDirection:'column',gap:12}}>

        {/* Sommelier script card */}
        <Card style={{background:c.col+'0D',border:`1.5px solid ${c.col}30`,padding:14}}>
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:10}}>
            <div style={{display:'flex',alignItems:'center',gap:8}}>
              <Icon n="message" sz={15} col={c.col}/>
              <span style={{fontSize:17,fontWeight:700,color:C.ink,fontFamily:C.P}}>Your {c.label} Script</span>
            </div>
            {tabWines.length>0&&!isGenerating&&(
              <div style={{display:'flex',gap:4,background:C.offWhite,borderRadius:6,padding:'3px 4px',border:`1px solid ${C.line}`}}>
                {['short','long'].map(len=>(
                  <div key={len} onClick={()=>{setScriptLength(len);Settings.setScriptLength(len);}} style={{padding:'4px 8px',borderRadius:4,background:scriptLength===len?C.cr:'transparent',cursor:'pointer'}}>
                    <span style={{fontSize:13,fontWeight:600,color:scriptLength===len?'#fff':C.mid,fontFamily:C.P}}>{len.charAt(0).toUpperCase()+len.slice(1)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {tabWines.length===0?(
            <div style={{display:'flex',flexDirection:'column',gap:10}}>
              <div style={{fontSize:15,color:C.mid,fontFamily:C.P,fontStyle:'italic',lineHeight:1.6}}>
                Scan and rate some {c.label.toLowerCase()} to generate your personalised sommelier script.
              </div>
              <Btn primary small onClick={()=>nav('camera')} style={{background:c.col,boxShadow:`0 3px 12px ${c.col}40`}}>Scan a Bottle</Btn>
            </div>
          ):isGenerating?(
            <div style={{display:'flex',alignItems:'center',gap:10,padding:'6px 0 10px'}}>
              <div style={{width:18,height:18,borderRadius:9,border:'2px solid rgba(0,0,0,0.1)',borderTopColor:c.col,animation:'vspin 0.8s linear infinite',flexShrink:0}}/>
              <WritingWait compact sub="Your sommelier script" wine={null}/>
            </div>
          ):(
            <>
              <div style={{fontSize:16,color:C.ink2,fontFamily:C.P,fontStyle:'italic',lineHeight:1.6,marginBottom:10}}>
                {displayScript||'Generating your script…'}
              </div>
              <div style={{display:'flex',gap:8}}>
                <Btn primary small
                  onClick={()=>{try{navigator.clipboard.writeText((displayScript||'').replace(/"/g,''));setCopied(true);setTimeout(()=>setCopied(false),2000);}catch(e){}}}
                  style={{background:c.col,boxShadow:`0 3px 12px ${c.col}40`}}>{copied?'Copied!':'Copy Script'}</Btn>
                <Btn small onClick={()=>{
                  const key=`vinterest_script_v2_${c.typeKey}_n${tabWines.length}`;
                  Cache.remove(key);
                  setGenScripts(s=>{const n={...s};delete n[c.typeKey];return n;});
                }}>Regenerate</Btn>
              </div>
            </>
          )}
        </Card>

        {/* Flavour tags — from actual tasting notes */}
        <Card style={{padding:12}}>
          <div style={{fontSize:16,fontWeight:600,color:C.ink,fontFamily:C.P,marginBottom:8}}>Flavour Profile</div>
          {tabWines.length===0?(
            <div style={{fontSize:15,color:C.mid,fontFamily:C.P,fontStyle:'italic'}}>Will populate from your scanned wines</div>
          ):(
            <div style={{display:'flex',flexWrap:'wrap',gap:5}}>
              {displayTags.map((t,i)=>(
                <span key={i} style={{padding:'4px 10px',borderRadius:20,background:i<3?c.col+'15':C.offWhite,color:i<3?c.col:C.ink2,fontSize:15,fontWeight:500,fontFamily:C.P,border:`1px solid ${i<3?c.col+'30':C.line}`}}>{t}</span>
              ))}
            </div>
          )}
        </Card>

        {/* Top wines — real data only */}
        <Card style={{padding:0}}>
          <div style={{padding:'12px 14px 8px',fontSize:16,fontWeight:600,color:C.ink,fontFamily:C.P}}>Your Top {c.label}</div>
          {topWines.length===0?(
            <div style={{padding:'10px 14px 14px',fontSize:15,color:C.mid,fontFamily:C.P,fontStyle:'italic'}}>Scan some {c.label.toLowerCase()} to see your top bottles here</div>
          ):topWines.map((w,i)=>(
            <div key={i} onClick={()=>{
              Handoff.openWine({demo:false,wine:w,confidence:0.9});
              nav('detail');
            }} style={{display:'flex',alignItems:'center',gap:12,padding:'9px 14px',borderTop:`1px solid ${C.line}`,cursor:'pointer'}}>
              <div style={{width:32,height:44,borderRadius:6,background:c.col+'12',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center'}}>
                <Icon n="wine" sz={14} col={c.col}/>
              </div>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:16,fontWeight:600,color:C.ink,fontFamily:C.P,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{WineDNA.shownName(w)}</div>
                <div style={{display:'flex',alignItems:'center',gap:6,marginTop:2}}>
                  {w.region&&<span style={{fontSize:13,color:C.mid,fontFamily:C.P}}>{w.region}</span>}
                  {w.rating>0&&<><span style={{fontSize:13,color:C.line,fontFamily:C.P}}>·</span><span style={{fontSize:13,fontWeight:700,color:C.amber,fontFamily:C.P}}>{w.rating}/100</span></>}
                </div>
              </div>
              <Icon n="chevron" sz={12} col={C.mid}/>
            </div>
          ))}          
        </Card>

        {/* XP Progress — live from XPSystem */}
        {(()=>{
          const xd=XPSystem.get();
          const lv=XPSystem.getLevel(xd.total);
          const nx=XPSystem.nextLevel(xd.total);
          const pg=XPSystem.levelProgress(xd.total);
          return(
            <Card style={{padding:12}} onClick={()=>nav('learn')}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:6}}>
                <span style={{fontSize:16,fontWeight:600,color:C.ink,fontFamily:C.P}}>{lv.badge} {lv.name}</span>
                <span style={{fontSize:15,color:C.cr,fontWeight:600,fontFamily:C.P}}>{xd.total} XP</span>
              </div>
              <Prog val={pg} h={7} col={lv.color}/>
              {nx&&<div style={{fontSize:15,color:C.mid,fontFamily:C.P,marginTop:4}}>{nx.min-xd.total} XP to {nx.name} — tap to quiz</div>}
            </Card>
          );
        })()}

        {/* App version */}
        <div style={{textAlign:'center',padding:'12px 0 4px',opacity:0.45}}>
          <span style={{fontSize:13,color:C.mid,fontFamily:C.P}}>Vinterest v1.0.38</span>
        </div>
        <div style={{height:8}}/>
      </div>
</div>

      <style>{`@keyframes vspin{to{transform:rotate(360deg)}} .sc-scroll::-webkit-scrollbar{display:none} .sc-scroll{scrollbar-width:none}`}</style>
    </div>
  );
}
/* ── MY WINES: a searchable, filterable list. MyWines (pwa-mywines.js) decides what's shown. ── */
const _MW_TONE={good:C.green,neutral:C.amber,bad:'#B04A3A'};
const _MW_TYPES=[['red','Red'],['white','White'],['rose','Rosé'],['sparkling','Sparkling'],['orange','Orange'],['dessert','Dessert'],['fortified','Fortified']];

/* One wine, as a compact row. Swipe left for Edit and Delete; tap to open. */
function WineRow({w,open,setOpen,onOpen,onScore,onEdit,onDelete}){ const T=useTheme(), cr=T.lift(C.cr);
  const ref=React.useRef(null), g=React.useRef(null), moved=React.useRef(false);
  const ACTIONS=144;
  const col=T.lift((typeof _TYPE_COLORS!=='undefined'&&_TYPE_COLORS[MyWines.type(w)])||C.cr);
  const saved=MyWines.isSaved(w), fav=Favorites.has(w), flag=Regions.wineFlag(w);
  const actionsRef=React.useRef(null);
  // The Edit/Delete buttons are hidden until the row moves, so they never tint the row's edges.
  function place(x,anim){
    const el=ref.current; if(!el) return;
    // At rest the row has no transform: one would make it its own layer, and the rating's circle
    // (RatingDot) couldn't rise above the Signature stage's lightening.
    el.style.transition=anim?'transform .22s ease':'none'; el.style.transform=x===0&&!anim?'none':`translateX(${x}px)`;
    if(x===0&&anim) setTimeout(()=>{ if(ref.current&&ref.current.style.transform==='translateX(0px)') ref.current.style.transform='none'; },240);
    if(actionsRef.current){ if(x<0) actionsRef.current.style.visibility='visible'; else if(!anim) actionsRef.current.style.visibility='hidden'; else setTimeout(()=>{ if(actionsRef.current&&ref.current&&/^(none|translateX\(0px\))$/.test(ref.current.style.transform)) actionsRef.current.style.visibility='hidden'; },230); }
  }
  React.useEffect(()=>{ place(open?-ACTIONS:0,true); },[open]);
  function down(e){ if(e.button>0||(e.target.closest&&e.target.closest('button,[data-noswipe]'))) return; g.current={id:e.pointerId,x:e.clientX,y:e.clientY,base:open?-ACTIONS:0,drag:false,dx:0}; moved.current=false; }
  function move(e){
    const s=g.current; if(!s||e.pointerId!==s.id) return;
    const dx=e.clientX-s.x, dy=e.clientY-s.y;
    if(!s.drag){ if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){ g.current=null; return; } if(Math.abs(dx)<8) return; s.drag=true; moved.current=true; try{ e.currentTarget.setPointerCapture(e.pointerId); }catch(err){} }
    s.dx=Math.max(-ACTIONS-24,Math.min(0,s.base+dx)); place(s.dx,false);
  }
  function up(e){
    const s=g.current; g.current=null; if(!s||!s.drag) return;
    const shouldOpen=s.dx<-ACTIONS/2.5;
    setOpen(shouldOpen?w:null); place(shouldOpen?-ACTIONS:0,true);
    setTimeout(()=>{ moved.current=false; },0);
  }
  function tap(){ if(moved.current) return; if(open){ setOpen(null); return; } onOpen(w); }
  return <div className="mw-row" style={{position:'relative',overflow:'hidden',borderBottom:`1px solid ${T.line}`}}>
    <div ref={actionsRef} style={{position:'absolute',top:0,bottom:0,right:0,width:ACTIONS,display:'flex',visibility:'hidden'}}>
      <button onClick={()=>{ setOpen(null); onEdit(w); }} aria-label="Edit" style={{flex:1,border:'none',background:'#8A8A8A',color:'#fff',fontFamily:C.P,fontSize:13,fontWeight:700,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:4,cursor:'pointer'}}><Icon n="edit" sz={18} col="#fff"/>Edit</button>
      <button onClick={()=>{ setOpen(null); onDelete(w); }} aria-label="Delete" style={{flex:1,border:'none',background:'#B04A3A',color:'#fff',fontFamily:C.P,fontSize:13,fontWeight:700,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:4,cursor:'pointer'}}><Icon n="trash" sz={18} col="#fff"/>Delete</button>
    </div>
    <div ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={tap}
      style={{position:'relative',background:T.dark?T.bg:C.white,display:'flex',alignItems:'center',gap:14,padding:'10px 16px',cursor:'pointer',userSelect:'none',WebkitUserSelect:'none'}}>
      {/* The rating leads (direction C, 27 Dec 2026: a row is read from what they thought of it), with the
          country's flag on it as on a Written for you row; an unrated bottle has a dashed ring in its type's colour. */}
      <div style={{position:'relative',width:44,height:44,flexShrink:0}}>
        {w.rating>0?<RatingDot n={w.rating} size={44}/>
          :<span aria-hidden="true" style={{width:44,height:44,borderRadius:22,border:`1.5px dashed ${col}`,display:'flex',alignItems:'center',justifyContent:'center',boxSizing:'border-box'}}>{saved?<Icon n="bookmark" sz={16} col={col}/>:<span style={{fontSize:'17px',color:col,fontFamily:C.P}}>?</span>}</span>}
        {flag&&<span aria-hidden="true" className="vflag" style={{position:'absolute',right:-5,bottom:-4,zIndex:42,fontSize:'16px',lineHeight:1,filter:'drop-shadow(0 0 2px rgba(0,0,0,0.55))'}}>{flag}</span>}
      </div>
      <div style={{flex:1,minWidth:0}}>
        {/* Its lead grape in its wine's colour (the strip down the edge said only the colour). */}
        <span data-testid="mw-lead" style={{display:'flex',alignItems:'center',gap:6,fontSize:12,fontWeight:600,color:col,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>
          {fav&&<svg viewBox="0 0 20 20" width={12} height={12} role="img" aria-label="Favourite" style={{flexShrink:0}}><path d="M10 16.5C10 16.5 3 12 3 7.5C3 5 5 3.2 7.2 3.2c1.5 0 2.5 1 2.8 1.8.3-.8 1.3-1.8 2.8-1.8C15 3.2 17 5 17 7.5c0 4.5-7 9-7 9z" fill={cr}/></svg>}
          {MyWines.lead(w)}</span>
        <div style={{fontSize:17,fontWeight:600,color:T.ink,fontFamily:C.P,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',lineHeight:1.25,marginTop:1}}>{WineDNA.shownName(w)}</div>
        <div style={{fontSize:13,color:T.mid,fontFamily:C.P,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',minWidth:0,marginTop:1}}>{MyWines.subline(w)}</div>
      </div>
      {w.times_consumed>1&&<span style={{fontSize:13,color:T.mid,fontFamily:C.P,flexShrink:0}}>×{w.times_consumed}</span>}
      {/* Saved, or Rate it, with no price (Carey, 20 Dec 2026); a rated bottle needs nothing here. */}
      {!(w.rating>0)&&<div style={{flexShrink:0}}>
        {saved||Cellar.unopened(w)
          ?<span style={{fontSize:13,fontWeight:600,color:T.mid,fontFamily:C.P}}>{saved?'Saved':'In cellar'}</span>
          :<button onClick={e=>{ e.stopPropagation(); onScore(w); }} style={{border:`1px solid ${_alpha(cr,0.5)}`,background:'transparent',color:T.ink,borderRadius:0,padding:'7px 11px',fontSize:12,fontWeight:600,letterSpacing:'0.1em',textTransform:'uppercase',fontFamily:C.P,cursor:'pointer'}}>Rate it</button>}
      </div>}
    </div>
  </div>;
}

const MW_ROWS=30;
function MyWinesScreen({nav,back}){ const T=useTheme(), cr=T.lift(C.cr); // the appearance picked on Profile
  const [swipeTip]=React.useState(()=>Device.winesTip());
  // Opened from a type's "See all" (WineDNA, Home): start on that type, sorted by score.
  const [entry]=React.useState(()=>Handoff.myWinesView.take());
  const [type,setType]=React.useState(entry.type||'all');
  const [status,setStatus]=React.useState(entry.status||null); // Home's match meter opens the unrated ones
  const [sort,setSort]=React.useState(entry.sort||'recent');
  const [q,setQ]=React.useState('');
  const [sortOpen,setSortOpen]=React.useState(false);
  const [openRow,setOpenRow]=React.useState(null);
  const [editing,setEditing]=React.useState(null);
  const [undo,setUndo]=React.useState(null);
  const undoTimer=React.useRef(null);
  React.useEffect(()=>()=>clearTimeout(undoTimer.current),[]);
  const [version,setVersion]=React.useState(0);
  const wines=React.useMemo(()=>WineHistory.getAll(),[version]);
  const counts=React.useMemo(()=>MyWines.counts(wines,type),[wines,type]);
  const list=React.useMemo(()=>MyWines.query(wines,{type,status,q,sort}),[wines,type,status,q,sort]);
  const groups=MyWines.groups(list,sort);
  // The first MW_ROWS rows, and more as the foot comes near: drawing every row of a long history held the tab up.
  const [rows,setRows]=React.useState(MW_ROWS); React.useEffect(()=>{ setRows(MW_ROWS); },[type,status,q,sort]);
  let left=rows; const drawn=groups.map(gr=>{ const ws=gr.wines.slice(0,Math.max(0,left)); left-=ws.length; return {...gr,drawn:ws}; }).filter(gr=>gr.drawn.length);
  const more=e=>{ const el=e.currentTarget; if(rows<list.length&&el.scrollTop+el.clientHeight>el.scrollHeight-1600) setRows(n=>n+MW_ROWS); };
  const filtered=type!=='all'||status||q;

  function open(w){ Handoff.openWine({demo:false,wine:w,existingRating:w.rating||0}); nav('detail'); }
  function score(w){ Handoff.openWine({demo:false,source:'history',view:'rate',wine:w}); nav('identified'); }
  function del(w){
    const index=wines.findIndex(x=>x.name===w.name&&String(x.vintage)===String(w.vintage));
    WineHistory.remove(w.name,w.vintage); setVersion(v=>v+1);
    setUndo({w,index}); clearTimeout(undoTimer.current); undoTimer.current=setTimeout(()=>setUndo(null),5000);
  }
  function saveEdit(patch){ WineHistory.update(editing.name,editing.vintage,patch); setEditing(null); setVersion(v=>v+1); }
  // A lit chip is outlined in its wine colour (lifted on the dark stage), or ink, over a wash of it:
  // never a filled block, in any look (Carey, 25 Dec 2026).
  const chip=(active,col)=>{ const c=col?T.lift(col):(T.dark?'#FFFFFF':C.ink);
    return {flexShrink:0,display:'inline-flex',alignItems:'center',gap:6,padding:'7px 12px',borderRadius:20,cursor:'pointer',
      border:`1.5px solid ${active?c:T.line}`,background:active?_alpha(c,T.dark?0.2:0.08):(T.dark?T.soft:C.white),color:active?T.ink:T.ink2,fontSize:14,fontWeight:600,fontFamily:C.P,whiteSpace:'nowrap'}; };
  const sortLabel=(MyWines.SORTS.find(s=>s.id===sort)||{}).label;

  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
      {/* The stage glows crimson at the top, as the story glows in a wine's colour. */}
      <div style={{background:`radial-gradient(ellipse at 50% -20%, ${_alpha(cr,T.dark?0.42:0.14)}, transparent 70%) ${T.dark?T.bg:C.white}`,padding:'14px 16px 10px',flexShrink:0,borderBottom:`1px solid ${T.line}`}}>
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          <div onClick={back} style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',flexShrink:0}}>
            <Icon n="back" sz={16} col={T.ink}/>
          </div>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:22,fontWeight:800,color:T.ink,fontFamily:C.P,letterSpacing:'-0.3px'}}>My Wines</div>
          </div>
          <div style={{position:'relative',flexShrink:0}}>
            <div onClick={()=>setSortOpen(o=>!o)} role="button" aria-label="Sort" style={{display:'flex',alignItems:'center',gap:6,padding:'7px 11px',borderRadius:10,border:`1px solid ${T.line}`,background:T.soft,cursor:'pointer'}}>
              <Icon n="sort" sz={15} col={T.ink2}/><span style={{fontSize:14,fontWeight:600,color:T.ink2,fontFamily:C.P}}>{sortLabel}</span>
            </div>
            {sortOpen&&<div style={{position:'absolute',right:0,top:'calc(100% + 6px)',background:T.dark?T.card:C.white,border:`1px solid ${T.line}`,borderRadius:12,boxShadow:'0 8px 24px rgba(0,0,0,0.3)',padding:4,zIndex:20,minWidth:150}}>
              {MyWines.SORTS.map(s=><div key={s.id} onClick={()=>{ setSort(s.id); setSortOpen(false); }} style={{padding:'10px 12px',borderRadius:8,fontSize:15,fontWeight:sort===s.id?700:500,color:T.ink,fontFamily:C.P,cursor:'pointer',background:sort===s.id?T.crSoft:'transparent'}}>{s.label}</div>)}
            </div>}
          </div>
        </div>
        {wines.length>0&&<>
          {/* The list at a glance, as figures (they follow the filters), in place of the summary sentence. */}
          <div data-testid="mw-glance" aria-label={MyWines.summary(list)} style={{display:'flex',gap:6,marginTop:12}}>
            {MyWines.glance(list).map((g,i)=><div key={i} style={{flex:1,minWidth:0,borderLeft:i?`1px solid ${T.line}`:'none',paddingLeft:i?10:0}}>
              <div style={{fontSize:'26px',fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1,letterSpacing:'-0.02em'}}>{g.v}</div>
              <div style={{fontSize:12,color:T.mid,fontFamily:C.P,marginTop:3,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{g.l}</div>
            </div>)}
          </div>
          <div style={{display:'flex',alignItems:'center',gap:8,marginTop:12,padding:'9px 12px',borderRadius:12,background:T.soft,border:`1px solid ${T.line}`}}>
            <Icon n="search" sz={17} col={T.mid}/>
            <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search wine, producer, grape, region" aria-label="Search your wines"
              style={{flex:1,minWidth:0,border:'none',outline:'none',background:'transparent',fontSize:16,fontFamily:C.P,color:T.ink}}/>
            {q&&<span onClick={()=>setQ('')} role="button" aria-label="Clear search" style={{fontSize:18,lineHeight:1,color:T.mid,cursor:'pointer',padding:'0 2px'}}>×</span>}
          </div>
          <div className="sc-scroll" style={{display:'flex',gap:8,overflowX:'auto',marginTop:10,paddingBottom:2}}>
            <div onClick={()=>setType('all')} style={chip(type==='all')}>All <span style={{opacity:0.7}}>{wines.length}</span></div>
            {_MW_TYPES.filter(([k])=>counts.types[k]).map(([k,l])=>{
              const col=_TYPE_COLORS[k];
              return <div key={k} onClick={()=>setType(type===k?'all':k)} style={chip(type===k,col)}>
                {type!==k&&<span style={{width:8,height:8,borderRadius:4,background:col}}/>}{l} <span style={{opacity:0.7}}>{counts.types[k]}</span></div>;
            })}
            <div style={{width:1,flexShrink:0,background:T.line,margin:'4px 2px'}}/>
            {MyWines.STATUSES.filter(s=>counts.shown[s.id]).map(s=>(
              <div key={s.id} onClick={()=>setStatus(status===s.id?null:s.id)} style={chip(status===s.id,C.cr)}>{s.label} <span style={{opacity:0.7}}>{counts.status[s.id]}</span></div>
            ))}
          </div>
        </>}
      </div>

      <div style={{flex:1,overflowY:'auto'}} data-testid="mw-scroll" onScroll={e=>{ more(e); if(openRow) setOpenRow(null); if(sortOpen) setSortOpen(false); }}>
        {wines.length===0?(
          <div style={{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',height:'100%',padding:40,textAlign:'center',gap:12}}>
            <Icon n="wine" sz={40} col={T.mid}/>
            <div style={{fontSize:20,fontWeight:700,color:T.ink,fontFamily:C.P}}>No wines yet</div>
            <div style={{fontSize:16,color:T.mid,fontFamily:C.P,lineHeight:1.5}}>Every bottle you scan lands here, with your rating.</div>
            <Btn primary onClick={()=>nav('camera')}>Scan a bottle</Btn>
          </div>
        ):list.length===0?(
          <div style={{padding:40,textAlign:'center',display:'flex',flexDirection:'column',alignItems:'center',gap:10}}>
            <div style={{fontSize:17,fontWeight:600,color:T.ink,fontFamily:C.P}}>No wines match</div>
            {filtered&&<span onClick={()=>{ setType('all'); setStatus(null); setQ(''); }} style={{fontSize:15,fontWeight:600,color:cr,fontFamily:C.P,cursor:'pointer'}}>Clear filters</span>}
          </div>
        ):(
          <div style={{paddingBottom:90}}>
            {!filtered&&<CellarLink wines={wines} nav={nav}/>}
            {drawn.map(gr=>(
              <div key={gr.label||'all'}>
                {gr.label&&<div data-testid="mw-month" style={{position:'sticky',top:0,zIndex:45,background:T.bg,padding:'16px 16px 8px',display:'flex',alignItems:'baseline',justifyContent:'space-between',gap:10}}>
                  <span style={{fontSize:12,fontWeight:600,color:T.ink,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'}}>{gr.label}</span>
                  <span style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{MyWines.groupLine(gr.wines)}</span>
                </div>}
                <div data-rise="" style={{background:T.dark?'transparent':C.white,borderTop:`1px solid ${T.line}`}}>
                  {gr.drawn.map(w=><WineRow key={w.name+'|'+w.vintage} w={w} open={openRow===w} setOpen={setOpenRow}
                    onOpen={open} onScore={score} onEdit={setEditing} onDelete={del}/>)}
                </div>
              </div>
            ))}
            {swipeTip&&list.length>3&&!filtered&&<div style={{textAlign:'center',fontSize:13,color:T.mid,fontFamily:C.P,padding:'14px 0'}}>Swipe a wine left to edit or delete it.</div>}
          </div>
        )}
      </div>

      {undo&&<div style={{position:'absolute',left:16,right:16,bottom:96,zIndex:30,background:C.ink,border:'1px solid rgba(255,255,255,0.16)',color:'#fff',borderRadius:12,padding:'12px 14px',display:'flex',alignItems:'center',gap:10,boxShadow:'0 8px 24px rgba(0,0,0,0.25)'}}>
        <span style={{flex:1,fontSize:14,fontFamily:C.P,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>Deleted {undo.w.name}</span>
        <span onClick={()=>{ WineHistory.restore(undo.w,undo.index); setUndo(null); setVersion(v=>v+1); }} role="button" style={{fontSize:14,fontWeight:700,color:'#F2C94C',fontFamily:C.P,cursor:'pointer'}}>Undo</span>
      </div>}
      {editing&&<EditWineSheet wine={editing} onSave={saveEdit} onClose={()=>setEditing(null)}/>}
      <style>{`.mw-row,.mw-row *{touch-action:pan-y}`}</style>
    </div>
  );
}

/* ── RESTAURANT SCREEN ── */
function RestaurantScreen({nav,back}){
  const [step,setStep]=React.useState(0); // 0=entry 1=setup 2=script
  const [budget,setBudget]=React.useState(1);
  const [foods,setFoods]=React.useState([0]);
  const foodItems=['Red Meat','Poultry','Seafood','Pasta','Salad','Cheese','Spicy Food'];
  const toggleFood=i=>setFoods(f=>f.includes(i)?f.filter(x=>x!==i):[...f,i]);

  if(step===2) return <RestaurantScript back={()=>setStep(1)}/>;

  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden'}}>
      <div style={{background:C.white,padding:'14px 20px',display:'flex',alignItems:'center',gap:12,borderBottom:`1px solid ${C.line}`,flexShrink:0}}>
        <div onClick={step>0?()=>setStep(s=>s-1):back} style={{width:34,height:34,borderRadius:17,background:C.offWhite,border:`1px solid ${C.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}>
          <Icon n="back" sz={16} col={C.ink}/>
        </div>
        <span style={{fontSize:20,fontWeight:700,color:C.ink,fontFamily:C.P}}>{step===0?'Restaurant Mode':'Your Preferences'}</span>
      </div>

      {step===0&&(
        <div style={{flex:1,overflowY:'auto'}}>
<div style={{padding:'20px 20px',display:'flex',flexDirection:'column',gap:12}}>
          <div style={{background:C.ink,borderRadius:20,padding:'20px',textAlign:'center'}}>
            <Icon n="fork" sz={32} col="rgba(255,255,255,0.5)" style={{margin:'0 auto 10px'}}/>
            <div style={{fontSize:20,fontWeight:700,color:'#fff',fontFamily:C.P}}>Dining Tonight?</div>
            <div style={{fontSize:16,color:'rgba(255,255,255,0.5)',fontFamily:C.P,marginTop:4}}>Get confident wine recommendations tailored to your meal and budget.</div>
          </div>
          {[
            {i:'camera',col:C.cr,t:'Scan Wine List',s:'Take a photo of the menu for instant picks',action:()=>setStep(1)},
            {i:'message',col:'#B06C00',t:'Quick Script',s:'No menu? Get a script to say to the sommelier',action:()=>setStep(1)},
          ].map((a,i)=>(
            <Card key={i} onClick={a.action} style={{display:'flex',alignItems:'center',gap:12,padding:14,cursor:'pointer'}}>
              <div style={{width:44,height:44,borderRadius:11,background:a.col+'12',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
                <Icon n={a.i} sz={22} col={a.col}/>
              </div>
              <div style={{flex:1}}>
                <div style={{fontSize:17,fontWeight:700,color:C.ink,fontFamily:C.P}}>{a.t}</div>
                <div style={{fontSize:15,color:C.mid,fontFamily:C.P}}>{a.s}</div>
              </div>
              <Icon n="chevron" sz={14} col={C.mid}/>
            </Card>
          ))}
        </div>
</div>
      )}

      {step===1&&(
        <div style={{flex:1,overflowY:'auto'}}>
<div style={{padding:'16px 20px',display:'flex',flexDirection:'column',gap:14}}>
          <div>
            <div style={{fontSize:17,fontWeight:600,color:C.ink,fontFamily:C.P,marginBottom:8}}>Budget per bottle</div>
            <div style={{display:'flex',gap:8}}>
              {['$20–40','$40–70','$70–120','$120+'].map((b,i)=>(
                <div key={i} onClick={()=>setBudget(i)} style={{flex:1,padding:'10px 4px',borderRadius:10,border:`1.5px solid ${i===budget?C.cr:C.line}`,background:i===budget?C.crSoft:'#fff',textAlign:'center',cursor:'pointer'}}>
                  <div style={{fontSize:16,fontWeight:600,color:i===budget?C.cr:C.ink2,fontFamily:C.P}}>{b}</div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div style={{fontSize:17,fontWeight:600,color:C.ink,fontFamily:C.P,marginBottom:8}}>What are you eating?</div>
            <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
              {foodItems.map((f,i)=>(
                <span key={i} onClick={()=>toggleFood(i)} style={{padding:'6px 12px',borderRadius:20,background:foods.includes(i)?C.cr:'#fff',color:foods.includes(i)?'#fff':C.mid,border:`1px solid ${foods.includes(i)?C.cr:C.line}`,fontSize:16,fontWeight:500,fontFamily:C.P,cursor:'pointer'}}>{f}</span>
              ))}
            </div>
          </div>
          <div style={{flex:1}}/>
          <Btn primary full onClick={()=>setStep(2)}>Get Recommendations</Btn>
          <div style={{height:8}}/>
        </div>
</div>
      )}
    </div>
  );
}

function RestaurantScript({back}){
  const copied=React.useRef(false);
  const [c,setC]=React.useState(false);
  const script='"I\'m looking for a full-bodied red in the $40–70 range. I typically enjoy wines with earthy notes and structured tannins — Bordeaux blends are a favourite. I\'m having the steak tonight. What would you recommend?"';
  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden'}}>
      <div style={{background:C.white,padding:'14px 20px',display:'flex',alignItems:'center',gap:12,borderBottom:`1px solid ${C.line}`,flexShrink:0}}>
        <div onClick={back} style={{width:34,height:34,borderRadius:17,background:C.offWhite,border:`1px solid ${C.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}>
          <Icon n="back" sz={16} col={C.ink}/>
        </div>
        <span style={{fontSize:20,fontWeight:700,color:C.ink,fontFamily:C.P}}>Your Script</span>
        <div style={{flex:1}}/>
        <Icon n="share" sz={18} col={C.mid}/>
      </div>
      <div style={{flex:1,overflowY:'auto'}}>
<div style={{padding:'16px 20px',display:'flex',flexDirection:'column',gap:12}}>
        <Card style={{background:C.crSoft,border:`1.5px solid ${C.crDim}`,padding:14}}>
          <div style={{display:'flex',alignItems:'center',gap:6,marginBottom:8}}>
            <Icon n="message" sz={16} col={C.cr}/>
            <span style={{fontSize:17,fontWeight:700,color:C.ink,fontFamily:C.P}}>Say This to Your Server</span>
          </div>
          <div style={{fontSize:17,color:C.ink2,fontFamily:C.P,lineHeight:1.6,fontStyle:'italic',marginBottom:10}}>{script}</div>
          <Btn primary small onClick={()=>{try{navigator.clipboard.writeText(script.replace(/"/g,''));setC(true);setTimeout(()=>setC(false),2000)}catch(e){}}}
            style={{width:'100%'}}>{c?'Copied!':'Copy Script'}</Btn>
        </Card>
        <div style={{fontSize:16,fontWeight:600,color:C.ink,fontFamily:C.P}}>Best Matches on This List</div>
        {[{name:'Clos du Val Cabernet',sub:'Napa Valley · $58',score:96,note:'Best match · In your budget'},
          {name:'Barolo Giacomo Conterno',sub:'Piedmont · $65',score:91,note:'Try something new — similar style'},
          {name:'Sancerre Henri Bourgeois',sub:'Loire Valley · $42',score:82,note:'White option · Pairs with seafood'}].map((w,i)=>(
          <Card key={i} style={{padding:10}}>
            <div style={{display:'flex',alignItems:'center',gap:10}}>
              <div style={{width:32,height:44,borderRadius:4,background:C.crSoft,flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center'}}>
                <Icon n="wine" sz={14} col={C.cr}/>
              </div>
              <div style={{flex:1}}>
                <div style={{fontSize:17,fontWeight:600,color:C.ink,fontFamily:C.P}}>{WineDNA.shownName(w)}</div>
                <div style={{fontSize:15,color:C.mid,fontFamily:C.P}}>{w.sub}</div>
              </div>
              <div style={{display:'flex',flexDirection:'column',alignItems:'flex-end',gap:3}}>
                <div style={{display:'inline-flex',alignItems:'center',gap:3,padding:'3px 8px',borderRadius:7,background:C.greenBg}}>
                  <span style={{fontSize:16,fontWeight:700,color:C.green,fontFamily:C.P}}>{w.score}%</span>
                </div>
              </div>
            </div>
            <div style={{fontSize:15,color:i===0?C.green:C.cr,fontFamily:C.P,marginTop:5,paddingLeft:42,fontWeight:500}}>{w.note}</div>
          </Card>
        ))}
        <div style={{height:8}}/>
      </div>
</div>
    </div>
  );
}

/* ── LEARN SCREEN ── */
// LearnScreen is now QuizHubScreen (defined in pwa-screens-quiz.jsx)
function LearnScreen(props){ return React.createElement(QuizHubScreen, props); }

/* ── WINE LIST RESULTS SCREEN ── */
function WineListScreen({nav,back,showPro}){ const T=useTheme(), cr=T.lift(C.cr);
  const data=React.useMemo(()=>{
    try{ return Handoff.wineList.get({}); }
    catch(e){ return {}; }
  },[]);
  const isDemo=data.demo===true;
  // A shelf scan (the camera's Shelf mode) shares this screen: bottles read from a shop shelf, best match first.
  const shelf=!!data.shelf;
  // Why the read failed, in words that point at the real fix: the Worker refusing (sign in, Pro,
  // this week's limit, can't reach it) is never the photo's fault, so only a list Claude couldn't
  // read says to reframe the page.
  const failure=(()=>{
    const retry={cta:'Try Again',icon:'camera',act:()=>{ Handoff.cameraMode.set(data.shelf?'shelf':'list'); nav('camera'); }};
    if(shelf){
      if(data.code==='fair_use'||data.code==='rate_limited') return {title:'Shelf scanning is paused for now',body:data.reason,...retry};
      if(/reach the wine-ID service/.test(data.reason||'')) return {title:'Couldn’t reach Vinterest',body:'Check your connection, then try again.',...retry};
      if(data.status>=400||data.code) return {title:'That didn’t work this time',body:data.reason,...retry};
      return {title:'No labels could be read',body:'Move closer, so each label fills more of the photo, and keep the bottles facing you.',...retry};
    }
    if(data.code==='pro_required'&&data.signIn) return Account.available()
      ?{title:'Sign in to scan wine lists',body:'Wine list scanning is part of Pro, which belongs to your account.',cta:'Sign in',icon:'user',act:()=>{ Handoff.accountIntent.set('listscan'); nav('account'); }}
      // This copy of the app hasn't got the sign-in settings yet (Platform.start fetches them online).
      :{title:'Sign in to scan wine lists',body:'Sign-in isn’t ready on this phone yet. Reopen Vinterest while you’re online, then sign in on Profile.',...retry};
    if(data.code==='pro_required') return {title:'Wine list scanning is part of Pro',body:'Your account is on the free plan.',cta:'See Pro',icon:'star',act:()=>showPro&&showPro('wine-list')};
    if(data.code==='fair_use'||data.code==='rate_limited') return {title:'Wine list scanning is paused for now',body:data.reason,...retry};
    if(/reach the wine-ID service/.test(data.reason||'')) return {title:'Couldn’t reach Vinterest',body:'Check your connection, then try again.',...retry};
    if(data.status>=400||data.code) return {title:'That didn’t work this time',body:data.reason,...retry};
    return {title:'List not detected — ensure the full page is in frame',...retry};
  })();


  // A failed read shows the retry banner and no wines: made-up wines with made-up scores would mislead.
  const wines=(data.wines&&data.wines.length>0)?data.wines:[];
  const listCurrency=data.currency||Regional.current().code||Settings.currency()||'GBP';
  // The type's own colour, lifted on the dark stage (crimson text on a crimson wash was unreadable there).
  const colFor=t=>T.lift(_TYPE_COLORS[(t||'red').toLowerCase().replace('é','e')]||C.cr);
  const currSym=(CURRENCY_LIST.find(c=>c.code===listCurrency)||{}).sym||'';
  // Parse tiered list prices ("GLASS:16 / 1/2LTR:33 / BOTTLE:59") into clean labeled segments.
  // Markup/value badges always compare against the BOTTLE price specifically.
  function parsePriceTiers(priceStr){
    const s=String(priceStr||'');
    const patterns=[{label:'Glass',re:/glass\s*:?\s*([0-9]+(?:\.[0-9]+)?)/i},{label:'1/2 L',re:/(?:1\s*\/\s*2\s*ltr|1\s*\/\s*2\s*litre|half)\s*:?\s*([0-9]+(?:\.[0-9]+)?)/i},{label:'Bottle',re:/bottle\s*:?\s*([0-9]+(?:\.[0-9]+)?)/i}];
    const tiers=[];
    patterns.forEach(p=>{const m=s.match(p.re); if(m) tiers.push({label:p.label,value:m[1]});});
    if(!tiers.length){
      const any=s.match(/[0-9]+(?:\.[0-9]+)?/);
      if(any) tiers.push({label:null,value:any[0]});
    }
    return tiers;
  }

  // Value vs. typical retail — parse the printed list price and compare to the fetched retail estimate
  function valueInfo(w,i){
    const est=retailMap[i];
    if(est==null||!w.price) return null;
    const priceStr=String(w.price);
    // Multi-tier lists ("GLASS:16 / 1/2LTR:33 / BOTTLE:59") — pull the bottle price specifically,
    // never concatenate every digit in the string (that produced wildly wrong ratios).
    const bottleMatch=priceStr.match(/bottle\s*:?\s*([0-9]+(?:\.[0-9]+)?)/i);
    const anyNums=priceStr.match(/[0-9]+(?:\.[0-9]+)?/g);
    const listNum=bottleMatch?Number(bottleMatch[1]):(anyNums?Number(anyNums[anyNums.length-1]):NaN);
    if(!listNum||!est) return null;
    const ratio=listNum/est;
    if(ratio<=2) return {label:'Good value',col:T.green,ratio};
    if(ratio<=3) return {label:'Fair markup',col:T.amber,ratio};
    return {label:'Marked up',col:T.tone.bad,ratio};
  }

  // TasteMatch, the same engine as the scan result and detail screen. Each list entry carries
  // Claude's rough style estimate and main grape; without enough scored history it's "too early".
  // Each is settled first against the bottle in My Wines or the reading kept from an earlier scan
  // (WineReadings), so a wine gets the match here that its label gives it.
  const [read]=React.useState(()=>WineReadings.settle(wines.map(w=>TasteMatch.fromListEntry(w)),shelf?'shelf':'list'));
  const [matches]=React.useState(()=>{
    const all=WineHistory.getAll(), cache={};
    return read.map(x=>TasteMatch.assess(x.wine,all,cache));
  });

  const [sortMode,setSortMode]=React.useState(shelf?'match':'list'); // 'list' | 'match'
  const [typeFilter,setTypeFilter]=React.useState(null); // null = all
  // Only the types that are on this list, each with its count.
  const tKey=w=>WineDNA._t(w.type)||'red', typeN={};
  wines.forEach(w=>{ typeN[tKey(w)]=(typeN[tKey(w)]||0)+1; });
  const types=_MW_TYPES.filter(([k])=>typeN[k]);

  // A bottle they've already rated (the same wine and year) shows that rating, not the match, and
  // one they rated 90+ goes to the top of the match sort as their own pick (TasteMatch.ratedOf).
  const [ratedOf]=React.useState(()=>read.map(x=>(x.existing&&x.existing.rating>0)?x.existing.rating:0));
  const indexed=wines.map((w,i)=>({w,i,m:matches[i],r:ratedOf[i]}));
  const sortKey=x=>x.r>=ParkerScale.LOVED?200+x.r:((x.m&&x.m.pct)??-1);
  const filtered=typeFilter?indexed.filter(x=>tKey(x.w)===typeFilter):indexed;
  const shown=sortMode==='match'?[...filtered].sort((a,b)=>sortKey(b)-sortKey(a)):filtered;
  /* Shop prices, for the value label (the same lookup and cache as the Shop tab). Each new one is a
     billed call, so a list never prices itself from end to end (ListPrices): the best matches are
     looked up, and any other wine when its "Check the shop price" is tapped, up to a limit a list.
     Anything this phone already knows shows for nothing. */
  const priceCurr=React.useMemo(()=>({sym:{GBP:'£',USD:'$',CAD:'CA$',AUD:'A$',NZD:'NZ$',EUR:'€'}[listCurrency]||listCurrency,label:listCurrency,code:listCurrency}),[listCurrency]);
  const priced=w=>!shelf&&parsePriceTiers(w.price).length>0; // a shelf's price is the shop's own: nothing to compare it with
  const [retailMap,setRetailMap]=React.useState(()=>{ const m={}; wines.forEach((w,i)=>{ if(!priced(w)) return; const d=cachedRetailEstimate(read[i].wine,priceCurr); if(d&&d.mid!=null) m[i]=d.mid; }); return m; });
  const [checking,setChecking]=React.useState({}); // row -> 'on' while it's looked up, 'none' when nothing was found
  const [tapsLeft,setTapsLeft]=React.useState(()=>ListPrices.left(data.wines));
  const alive=React.useRef(true); React.useEffect(()=>{ alive.current=true; return ()=>{ alive.current=false; }; },[]);
  const lookUp=i=>{
    setChecking(c=>({...c,[i]:'on'}));
    return fetchRetailEstimate(read[i].wine,priceCurr).catch(()=>null).then(d=>{
      if(!alive.current) return;
      const mid=d&&d.mid>0?d.mid:null; if(mid) setRetailMap(m=>({...m,[i]:mid}));
      setChecking(c=>({...c,[i]:mid?null:'none'}));
    });
  };
  React.useEffect(()=>{ (async()=>{
    const first=indexed.filter(x=>priced(x.w)&&!x.r&&x.m&&x.m.pct!=null).sort((a,b)=>sortKey(b)-sortKey(a)).slice(0,ListPrices.BEST);
    for(const x of first){ if(!alive.current) return; if(retailMap[x.i]==null) await lookUp(x.i); }
  })(); },[data.wines]);
  const checkPrice=i=>{ if(checking[i]||!ListPrices.spend(data.wines)) return; setTapsLeft(ListPrices.left(data.wines)); lookUp(i); };
  const toneCol={good:T.green,neutral:T.amber,bad:T.tone.bad};
  // The shelf's or the list's best bottle for them: the highest match, named only when it's at least a good bet.
  const best=indexed.filter(x=>x.r>=ParkerScale.LOVED||(!x.r&&x.m&&x.m.pct!=null&&x.m.pct>=TasteMatch.GOOD_FROM)).sort((a,b)=>sortKey(b)-sortKey(a))[0]||null;
  const anyMatch=indexed.some(x=>x.m&&x.m.pct!=null);

  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
      <div style={{padding:'14px 16px 12px',display:'flex',alignItems:'center',gap:12,flexShrink:0}}>
        <div onClick={back} role="button" aria-label="Back" style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',flexShrink:0}}>
          <Icon n="back" sz={16} col={T.ink}/>
        </div>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:22,fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.15}}>{shelf?'On This Shelf':'Wine List Results'}</div>
          {wines.length>0&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:2}}>{wines.length} wine{wines.length===1?'':'s'}{shelf?' read · matched to your taste':` · prices in ${listCurrency}`}</div>}
        </div>
        {!isDemo&&<Btn small onClick={()=>{ Handoff.cameraMode.set(shelf?'shelf':'list'); nav('camera'); }}>Rescan</Btn>}
      </div>

      {isDemo&&(
        <div data-testid="list-failed" style={{borderBottom:`1px solid ${T.line}`,borderLeft:`3px solid ${T.amber}`,padding:'16px 16px 18px',flexShrink:0}}>
          <div style={{fontSize:'24px',fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.2}}>{failure.title}</div>
          {failure.body&&<div style={{fontSize:15,color:T.mid,fontFamily:C.P,marginTop:6,lineHeight:1.45}}>{failure.body}</div>}
          <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:12}}>
            <Btn primary small onClick={failure.act}>{failure.cta}</Btn>
            <Btn small onClick={()=>nav('home')}>Close</Btn>
          </div>
        </div>
      )}

      {/* Two bordered cells for the order, as the sommelier script's controls; then the types on it. */}
      {wines.length>0&&<div style={{padding:'0 16px 12px',display:'flex',flexDirection:'column',gap:10,flexShrink:0,borderBottom:`1px solid ${T.line}`}}>
        <div role="tablist" aria-label="Order" style={{display:'flex',border:`1px solid ${T.line}`}}>
          {[{k:'match',l:'Best match'},{k:'list',l:shelf?'Shelf order':'List order'}].map((o,i)=>{ const on=sortMode===o.k;
            return <div key={o.k} role="tab" aria-selected={on} onClick={()=>setSortMode(o.k)} style={{flex:1,textAlign:'center',padding:'10px 6px',cursor:'pointer',borderLeft:i?`1px solid ${T.line}`:'none',background:on?_alpha(cr,T.dark?0.22:0.08):'transparent',fontSize:14,fontWeight:500,color:on?T.ink:T.mid,fontFamily:C.P}}>{o.l}</div>; })}
        </div>
        {types.length>1&&<div className="sc-scroll" style={{display:'flex',gap:8,overflowX:'auto'}}>
          {[[null,'All'],...types].map(([k,l])=>{ const on=typeFilter===k, col=k?colFor(k):T.ink, n=k?typeN[k]:wines.length;
            return <div key={l} role="button" aria-pressed={on} onClick={()=>setTypeFilter(on?null:k)} style={{flexShrink:0,display:'inline-flex',alignItems:'center',gap:6,padding:'6px 11px',border:`1px solid ${on?col:T.line}`,background:on&&k?_alpha(col,T.dark?0.2:0.08):'transparent',cursor:'pointer',fontSize:14,fontWeight:500,color:on?T.ink:T.mid,fontFamily:C.P}}>
              {k&&<span aria-hidden="true" style={{width:8,height:8,borderRadius:4,background:col}}/>}{l} <span style={{color:T.mid}}>{n}</span></div>; })}
        </div>}
      </div>}

      <div style={{flex:1,overflowY:'auto',padding:'0 16px 24px'}}>
        {shelf&&!isDemo&&data.unread>0&&<div data-testid="shelf-unread" style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.45,padding:'12px 0'}}>{data.unread===1?'1 other bottle was':`${data.unread} other bottles were`} too small or turned away to read. Move closer and scan again to include {data.unread===1?'it':'them'}.</div>}
        {shelf&&wines.length>0&&!anyMatch&&<div data-testid="shelf-early" style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.45,padding:'12px 0'}}>Too early for a match on these. Once you've rated {TasteMatch.MIN_SCORED} wines of a type, every bottle of that type on a shelf comes with one.</div>}
        {/* A row is read from what we think of it for them: the match large on the left (their own rating
            circle when they've had it), then the grape, the name, and the verdict with its one reason. */}
        <div data-rise="">{shown.map(({w,i,m,r},at)=>{
          const col=colFor(w.type), val=valueInfo(w,i), pct=m&&m.pct!=null?m.pct:null, top=best&&best.i===i;
          const tiers=w.price?parsePriceTiers(w.price):[], bottle=(tiers.find(t=>t.label==='Bottle')||tiers[0]||{}).value;
          const grape=w.grape||(w.grapes||[])[0], place=[w.region,w.country].filter(Boolean).filter((x,k,a)=>a.indexOf(x)===k).join(' · ');
          const flag=Regions.wineFlag(w);
          return(
            <div key={i} role="button" data-testid="list-row" onClick={()=>{
              // A wine picked from a list is a look, not a purchase: it's saved as a shelf check.
              const {style,grape,...rest}=read[i].wine;
              Handoff.openWine({demo:false,source:'list',wine:rest,listPrice:bottle?Number(bottle):null,listCurrency});
              nav('identified');
            }} style={{display:'flex',gap:14,padding:'16px 0',borderTop:at?`1px solid ${T.line}`:'none',cursor:'pointer'}}>
              <div style={{width:62,flexShrink:0,paddingTop:2}}>
                {r>0?<RatingDot n={r} size={48}/>
                  :pct!=null?<div style={{fontFamily:C.P,color:toneCol[m.tone],lineHeight:1,letterSpacing:'-0.03em',fontSize:'36px',fontWeight:200}}>{pct}<span style={{fontSize:'15px'}}>%</span></div>
                  :<div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.25}}>{m&&m.verdict==='early'?'Too early':'No read'}</div>}
              </div>
              <div style={{flex:1,minWidth:0}}>
                {top&&<div data-testid="shelf-best" style={{fontSize:13,fontWeight:500,color:T.green,fontFamily:C.P,marginBottom:4}}>{r?`Your pick on this ${shelf?'shelf':'list'}: you loved it`:`Your best match on this ${shelf?'shelf':'list'}`}</div>}
                <div data-testid="list-grape" style={{fontSize:12,fontWeight:600,color:col,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'}}>{grape?WineDNA.grape(grape):(_MW_TYPES.find(([k])=>k===tKey(w))||[,'Wine'])[1]}</div>
                <div style={{fontSize:17,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.25,marginTop:2}}>{WineDNA.shownName(w)}</div>
                <div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:2,lineHeight:1.4}}>{flag&&<span className="vflag" aria-hidden="true" style={{marginRight:6}}>{flag}</span>}{place}{w.vintage?` · ${w.vintage}`:''}</div>
                {r>0&&<div style={{fontSize:14,fontFamily:C.P,marginTop:6,lineHeight:1.4,color:T.mid}}><span data-testid="list-rated" style={{fontWeight:500,color:T.tone[ParkerScale.tone(r)]}}>You rated {r}</span> · {ParkerScale.label(r)}{m&&m.expected!=null?` · we'd have expected about ${m.expected}`:''}</div>}
                {!r&&pct!=null&&<div style={{fontSize:14,fontWeight:500,color:toneCol[m.tone],fontFamily:C.P,marginTop:6}}>{m.label}{m.confidence==='low'?' · rough guess':''}</div>}
                {!r&&m&&m.reasons[0]&&<div style={{fontSize:13,color:T.ink2,fontFamily:C.P,marginTop:2,lineHeight:1.4}}>{m.reasons[0].text}</div>}
                {m&&!m.reasons[0]&&m.style&&<div style={{fontSize:13,color:T.ink2,fontFamily:C.P,marginTop:4,lineHeight:1.4}}>{m.style}</div>}
                {tiers.length>0&&<div style={{display:'flex',alignItems:'baseline',flexWrap:'wrap',gap:'2px 14px',marginTop:8,fontFamily:C.P}}>
                  {tiers.map((t,ti)=><span key={ti} style={{fontSize:15,color:t.label==='Bottle'||tiers.length===1?T.ink:T.ink2}}>{t.label&&tiers.length>1&&<span style={{fontSize:13,color:T.mid}}>{t.label} </span>}{currSym}{t.value}</span>)}
                  {!val&&priced(w)&&checking[i]==='on'&&<span style={{fontSize:13,color:T.mid}}>Checking the shop price…</span>}
                  {!val&&priced(w)&&checking[i]==='none'&&<span style={{fontSize:13,color:T.mid}}>No shop price found</span>}
                  {!val&&priced(w)&&!checking[i]&&retailMap[i]==null&&tapsLeft>0&&<span role="button" data-testid="list-check-price" onClick={e=>{ e.stopPropagation(); checkPrice(i); }} style={{fontSize:13,fontWeight:500,color:T.lift(C.cr),cursor:'pointer',padding:'6px 0'}}>Check the shop price →</span>}
                  {val&&<span style={{fontSize:13,color:val.col}}>{val.label} · {val.ratio.toFixed(1)}× the shop price</span>}
                </div>}
              </div>
            </div>
          );
        })}</div>
      </div>
    </div>
  );
}

/* Export and restore a backup (Settings and WineDNA). The file format, checks and merge are
   Backup's (pwa-backup.js); this only moves the file and asks before restoring. */
/* Saves the backup file (Backup.exportData) to the phone: a download on the web, the share sheet
   in the app (Platform.saveFile). Also offered before deleting an account. */
function saveBackupFile(){
  Platform.saveFile(Backup.fileName(),JSON.stringify(Backup.exportData(),null,2)).then(r=>{
    if(r==='failed') alert('The backup file couldn\'t be saved. Try again.');
  });
}
/* Picks a backup file, says what restoring it will do, and restores it once they agree. The
   restored file is passed to `done` (Profile reloads; the welcome screen goes on from there). */
function restoreBackupFile(done){
  const inp=document.createElement('input'); inp.type='file'; inp.accept='.json,application/json';
  inp.onchange=e=>{
    const file=e.target.files[0]; if(!file) return;
    const reader=new FileReader();
    reader.onload=ev=>{
      const r=Backup.read(String(ev.target.result||''));
      if(!r.ok){ alert(r.error); return; }
      if(!window.confirm(Backup.describe(r.summary)+'\n\nRestore it?')) return;
      const plan=Backup.apply(r.data);
      done(plan,r.data);
    };
    reader.onerror=()=>alert('That file couldn\'t be opened. Try saving it to your phone again.');
    reader.readAsText(file);
  };
  inp.click();
}
Object.assign(window,{TasteProfileScreen,RestaurantScreen,LearnScreen,MyWinesScreen,WineListScreen,restoreBackupFile});
