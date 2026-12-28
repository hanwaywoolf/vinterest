/* Vinterest PWA — WineDNA Screen */

/* ── helpers ── */
function _norm(s){return(s||'').toLowerCase().replace('é','e');}
function _avg(wines,field,fb){const ws=wines.filter(w=>w[field]!=null);return ws.length?ws.reduce((s,w)=>s+w[field],0)/ws.length:fb;}
/* Rating-weighted tally — an attribute (grape/region/note) earns weight from every wine it appears in, scaled by that wine's rating, so one obscure low-rated bottle can't outrank several wines you actually rated well. */
function _topByWeightedCount(items){const c={};items.forEach(({v,rating})=>{if(v)c[v]=(c[v]||0)+Math.max(rating||55,5);});return Object.entries(c).sort((a,b)=>b[1]-a[1]).map(e=>e[0]);}
function _topNotes(wines,n){const all=[];wines.forEach(w=>(w.tasting_notes||[]).forEach(t=>{if(t)all.push({v:t,rating:w.rating});}));return _topByWeightedCount(all).slice(0,n);}

/* ── Flavour clusters ── */
const _NOTE_CLUSTERS=WineDNA.NOTE_CLUSTERS;
const _FOOD_PAIRINGS={
  'Dark Fruit & Spice':   'Grilled red meat, aged hard cheese, braised short rib',
  'Red Fruit & Floral':   'Duck breast, mushroom risotto, charcuterie',
  'Earth & Leather':      'Truffles, aged Parmigiano, roasted lamb',
  'Citrus & Mineral':     'Oysters, grilled white fish, goat cheese',
  'Oak & Vanilla':        'Lobster, roast chicken, crème brûlée',
  'Herb & Savour':        'Herb-roasted chicken, tapenade, grilled vegetables',
  'Tropical & Stone Fruit':'Spiced Asian dishes, crab, soft fresh cheese',
  'Brioche & Yeast':      'Aged Gruyère, smoked salmon, caviar',
};
function _clusterNotes(notes){
  const result=[];const used=new Set();
  _NOTE_CLUSTERS.forEach(cl=>{
    const matches=notes.filter(n=>{const nl=n.toLowerCase();return cl.kw.some(k=>nl.includes(k))&&!used.has(n);});
    // Drop near-duplicates ("Dark cherry and blackberry" next to "…blackberry fruit").
    const core=n=>n.toLowerCase().replace(/\b(fruit|fruits|notes?|flavou?rs?|aromas?)\b/g,'').replace(/\s+/g,' ').trim();
    const kept=[]; matches.forEach(m=>{ const c=core(m); if(!kept.some(k=>{const kc=core(k);return kc.includes(c)||c.includes(kc);})) kept.push(m); });
    if(kept.length>=1){matches.forEach(m=>used.add(m));result.push({name:cl.name,notes:kept.slice(0,4)});}
  });
  return result.slice(0,3);
}

const _TYPE_COLORS={red:'#8B1A2F',white:'#B8963E',rose:'#C47A8A',sparkling:'#5E8FA8',orange:'#C1652B',dessert:'#8A5A2B',fortified:'#5C2A1E'};
/* label is the plural used in sentences ("your 6 Outstanding reds"); tab is the type's name on
   tabs, pills and row titles, one word each and never plural (Red, White, Rosé, Sparkling…). */
const _TYPES=[
  {key:'red',       label:'Reds',     tab:'Red',      col:'#8B1A2F'},
  {key:'white',     label:'Whites',   tab:'White',    col:'#B8963E'},
  {key:'rose',      label:'Rosé',     tab:'Rosé',     col:'#C47A8A'},
  {key:'sparkling', label:'Sparkling',tab:'Sparkling',col:'#5E8FA8'},
  {key:'orange',    label:'Orange',   tab:'Orange',   col:'#C1652B'},
  {key:'dessert',   label:'Dessert',  tab:'Dessert',  col:'#8A5A2B'},
  {key:'fortified', label:'Fortified',tab:'Fortified',col:'#5C2A1E'},
];

/* How well the match knows them (TasteMatch.calibration): how often it lands close to the score
   they gave, a strip of every scored wine by how far off it was, which way it leans, and their
   biggest surprises either way, each opening the wine. */
function _KnowsCard({k,t,tLabel,openWine}){ const T=useTheme();
  const wide=useWide();
  const cap={fontSize:12,fontWeight:600,color:T.mid,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'};
  if(!k.ready) return <Finding first testid="knows-wait" fig={k.need} col={T.mid} title={`more ${k.need===1?(WineDNA.NOUNS[t.key]||['wine'])[0]:tLabel} to rate`}
    body={`Each time you scan, we predict the rating you'll give a bottle. Rate ${WineDNA.noun(t.key,k.need)} more and this will show how close those predictions come, and which bottles surprised you.`}/>;
  const head=k.level==='well'?`We know your ${tLabel} well`:k.level==='getting'?`We're getting to know your ${tLabel}`:`Your ${tLabel} still surprise us`;
  const W=300, H=46, span=15, x=d=>W/2+Math.max(-span,Math.min(span,d))/span*(W/2-10);
  const lane={};
  const Surprise=({r,up})=><Finding testid="knows-surprise" fig={`${up?'+':'−'}${Math.abs(r.diff)}`} col={up?T.green:T.tone.bad} title={WineDNA.nameYear(r.wine)} onOpen={()=>openWine(r.wine)}
    body={`Your other ${tLabel} pointed to about ${r.expected}; you gave it ${r.actual}.`}/>;
  // On an iPad the surprises sit beside the summary and its strip, using the whole width.
  const twoCol=wide&&(k.above.length>0||k.below.length>0);
  return <div data-testid="knows" style={twoCol?{display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,1fr)',gap:24,alignItems:'start'}:{display:'flex',flexDirection:'column'}}>
      <div style={{display:'flex',flexDirection:'column'}}>
      <Finding first wide={86} fig={`${Math.round(k.near/k.n*100)}%`} title={head}
        body={<>We matched each of your {k.n} rated {tLabel} again from your other {tLabel} alone. The expected rating landed within {TasteMatch.CAL_CLOSE} points of yours <span style={{color:T.ink,fontWeight:500}}>{k.close} times in {k.n}</span>, and within 5 points {k.near} times.</>}/>
      <svg viewBox={`0 0 ${W} ${H+18}`} width="100%" role="img" aria-label={`How far each prediction was from your rating: ${k.close} of ${k.n} within ${TasteMatch.CAL_CLOSE} points.`} style={{display:'block',maxWidth:420,marginBottom:14}}>
        <rect x={x(-TasteMatch.CAL_CLOSE)} y="4" width={x(TasteMatch.CAL_CLOSE)-x(-TasteMatch.CAL_CLOSE)} height={H-8} fill={T.greenBg}/>
        <line x1={W/2} y1="2" x2={W/2} y2={H-2} stroke={T.green} strokeWidth="1.5"/>
        <line x1="10" y1={H/2} x2={W-10} y2={H/2} stroke={T.line} strokeWidth="1"/>
        {k.rows.map((r,i)=>{ const cx=Math.round(x(r.diff)/6); const n=lane[cx]=(lane[cx]||0)+1; const y=H/2+((n%2?-1:1)*Math.floor(n/2))*6.5;
          return <circle key={i} cx={x(r.diff)} cy={Math.max(6,Math.min(H-6,y))} r="3.6" fill={Math.abs(r.diff)<=TasteMatch.CAL_CLOSE?T.green:r.diff>0?T.lift(t.col):'#B9AFA4'} opacity="0.85"/>; })}
        <text x="10" y={H+14} style={{fontSize:'11px',fill:T.mid,fontFamily:C.P}}>You rated lower</text>
        <text x={W/2} y={H+14} textAnchor="middle" style={{fontSize:'11px',fontWeight:700,fill:T.green,fontFamily:C.P}}>spot on</text>
        <text x={W-10} y={H+14} textAnchor="end" style={{fontSize:'11px',fill:T.mid,fontFamily:C.P}}>You rated higher</text>
      </svg>
      {Math.abs(k.bias)>=2&&<Finding testid="knows-bias" fig={`${k.bias>0?'+':'−'}${Math.round(Math.abs(k.bias))}`} col={T.mid} title={k.bias>0?'You rate above what we expect':'You\'re getting harder to impress'}
        body={k.bias>0?`By about ${Math.round(k.bias)}: your ${tLabel} keep pleasing you more than your history says.`:`You rate about ${Math.round(-k.bias)} below what your history says.`}/>}
      </div>
      <div style={{display:'flex',flexDirection:'column'}}>
      {k.above.length>0&&<div data-testid="knows-above">
        <div style={{...cap,borderTop:twoCol?'none':`1px solid ${T.line}`,paddingTop:twoCol?0:14}}>Loved more than we expected</div>
        <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.45,margin:'4px 0 12px'}}>Surprises like these are where your taste is growing.</div>
        {k.above.map((r,i)=><Surprise key={i} r={r} up/>)}
      </div>}
      {k.below.length>0&&<div data-testid="knows-below">
        <div style={{...cap,borderTop:`1px solid ${T.line}`,padding:'14px 0 12px'}}>Let you down</div>
        {k.below.map((r,i)=><Surprise key={i} r={r}/>)}
      </div>}
      </div>
    </div>;
}

/* Collapsible section header — collapsed state shows a short useful summary + expand CTA below the title */
function CSH({label,cKey,collapsed,toggle,summary,visual}){ const T=useTheme();
  const isC=collapsed[cKey];
  return(
    <div data-section={cKey} style={{marginTop:6,marginBottom:isC?12:6,scrollMarginTop:12}}>
      <div onClick={()=>toggle(cKey)} style={{display:'flex',justifyContent:'space-between',alignItems:'center',cursor:'pointer',padding:'2px 0'}}>
        <span style={{fontSize:13,fontWeight:700,color:T.mid,letterSpacing:'0.09em',textTransform:'uppercase',fontFamily:C.P}}>{label}</span>
        <svg viewBox="0 0 20 20" width={16} height={16} style={{transform:isC?'none':'rotate(180deg)',transition:'transform .2s',flexShrink:0,marginLeft:8,opacity:0.45}}>
          <polyline points="4,7 10,13 16,7" stroke={T.mid} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </div>
      {isC&&summary&&(
        <div style={{marginTop:4,display:'flex',gap:12,alignItems:'center'}}>
          {/* A folded section's picture (the target, the price dots, the map) beside its one line. */}
          {visual&&<div role="button" aria-hidden="true" onClick={()=>toggle(cKey)} style={{flexShrink:0,cursor:'pointer'}}>{visual}</div>}
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:14.5,color:T.ink2,fontFamily:C.P,lineHeight:1.55,textWrap:'pretty'}}>{summary}</div>
            <span onClick={()=>toggle(cKey)} style={{fontSize:13,fontWeight:700,color:T.lift(C.cr),fontFamily:C.P,cursor:'pointer',display:'inline-block',marginTop:6}}>{visual?'See more →':'Expand for full details →'}</span>
          </div>
        </div>
      )}
    </div>
  );
}

/* A taste bar with two readings: the fill is the average of the wines you choose; the dot is
   where your Outstanding (90+) wines sit, shown once there are three of them. */
function DnaBar({v,loved,col}){ const T=useTheme();
  return(
    <div style={{position:'relative',height:14,display:'flex',alignItems:'center'}}>
      <div style={{position:'absolute',left:0,right:0,height:6,borderRadius:6,background:T.dark?'rgba(255,255,255,0.14)':'rgba(0,0,0,0.07)',overflow:'hidden'}}>
        <div className="dna-fill" style={{height:'100%',width:`${Math.min(1,v||0)*100}%`,borderRadius:6,background:col,opacity:0.85}}/>
      </div>
      {loved!=null&&<div className="dna-dot" title="Your 90+ wines" style={{position:'absolute',left:`calc(${Math.min(1,loved)*100}% - 6px)`,width:12,height:12,borderRadius:'50%',background:T.ink,boxShadow:'0 1px 2px rgba(0,0,0,0.2)'}}/>}
    </div>
  );
}

/* The WineDNA tab's pieces, shared with the welcome slides' preview (flow-welcome.jsx), which
   renders them from data/onboarding-sample.json. t is WineDNA.profile plus the tab's colour. */
function DnaTitle({t,basisLine}){ const T=useTheme();
  return <div>
    <div style={{display:'flex',alignItems:'center',gap:7,marginBottom:4}}>
      <span style={{fontSize:13,fontWeight:600,color:T.mid,fontFamily:C.P,letterSpacing:'0.09em',textTransform:'uppercase'}}>WineDNA</span>
      <div style={{display:'inline-flex',alignItems:'center',gap:4,padding:'2px 8px',borderRadius:20,background:`${t.col}15`,border:`1px solid ${t.col}35`}}>
        <div style={{width:5,height:5,borderRadius:3,background:t.col}}/>
        <span style={{fontSize:12,fontWeight:700,color:T.ink,fontFamily:C.P}}>{t.tab||t.label}</span>
      </div>
    </div>
    <div style={{fontSize:20,fontWeight:800,color:T.ink,fontFamily:C.P,letterSpacing:'-0.3px',lineHeight:1.15}}>{t.personality}</div>
    <div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:3}}>{basisLine}</div>
  </div>;
}
/* Fact chips (what they drink most next to what they score highest), then how much to trust it. */
function DnaFacts({t,chips,conf}){ const T=useTheme();
  return <>
    <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
      {chips.map((ch,i)=>(
        <div key={i} style={{padding:'5px 11px',borderRadius:20,background:i===0?`${t.col}10`:T.soft,border:`1px solid ${i===0?t.col+'30':T.line}`,display:'flex',gap:5,alignItems:'center'}}>
          <span style={{fontSize:13,color:T.mid,fontFamily:C.P,whiteSpace:'nowrap'}}>{ch.label}</span>
          <span style={{fontSize:13,fontWeight:700,color:i===0?t.col:T.ink2,fontFamily:C.P,whiteSpace:'nowrap'}}>{ch.value}</span>
        </div>
      ))}
    </div>
    <div style={{display:'flex',alignItems:'center',gap:8}}>
      <div style={{display:'flex',gap:3}}>
        {['early','good','strong'].map((l,i)=><div key={l} style={{width:16,height:5,borderRadius:3,background:['early','good','strong'].indexOf(conf.level)>=i?t.col:T.line}}/>)}
      </div>
      <span style={{fontSize:13,color:T.mid,fontFamily:C.P}}>
        {conf.n} rated{conf.next?` · ${conf.next}`:' · a strong read'}
      </span>
    </div>
  </>;
}
/* Their style, axis by axis: the fill is the wines they choose, the dot their 90+ wines. */
function DnaTasteCard({t,tLabel,notes=true}){ const T=useTheme();
  return(
  <Card style={{padding:14}}>
    <div style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P,marginBottom:4}}>Your {tLabel} style</div>
    <div style={{display:'flex',flexWrap:'wrap',gap:12,fontSize:13,color:T.mid,fontFamily:C.P,marginBottom:12}}>
      <span style={{display:'inline-flex',alignItems:'center',gap:5}}><span style={{width:16,height:5,borderRadius:3,background:t.col,display:'inline-block'}}/>The {tLabel} you choose</span>
      {t.loved.length>=3&&<span style={{display:'inline-flex',alignItems:'center',gap:5}}><span style={{width:9,height:9,borderRadius:'50%',background:T.ink,display:'inline-block'}}/>Your 90+ {tLabel}</span>}
    </div>
    <div style={{display:'flex',flexDirection:'column',gap:14}}>
      {t.axes.filter(t.showAxis).map(k=>{
        const A=WineDNA.AXES[k];
        return(
          <div key={k}>
            <div style={{display:'flex',justifyContent:'space-between',marginBottom:4}}>
              <span style={{fontSize:15,color:T.mid,fontFamily:C.P}}>{A.name}</span>
              <span style={{fontSize:13,fontWeight:600,color:t.col,fontFamily:C.P}}>{A[WineDNA.level(t.avg[k])]}</span>
            </div>
            <DnaBar v={t.avg[k]} loved={t.lovedAvg[k]} col={t.col}/>
            <div style={{display:'flex',justifyContent:'space-between',fontSize:12,color:T.mid,fontFamily:C.P,opacity:0.7,marginTop:2}}><span>{A.low}</span><span>{A.high}</span></div>
            {notes&&t.axisNotes[k]&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:4,lineHeight:1.55,textWrap:'pretty'}}>{t.axisNotes[k]}</div>}
          </div>
        );
      })}
    </div>
    {notes&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:12,lineHeight:1.5,opacity:0.8}}>Each wine's style is estimated from its label when you scan it: what the wine is typically like, not a tasting note.</div>}
  </Card>  );
}

/* Your rules (WineDNA.rules): three things to do next time they're buying, at the top of the
   tab. Reach, skip, try: each a lead line, its evidence, and a tap to the region's page or to
   Explore Next. */
function DnaRules({t,nav,onExplore,bare,given}){ const T=useTheme();
  // `given`: rules worked out ahead (the welcome slide's sample user, data/onboarding-sample.json).
  const rules=given||WineDNA.rules(t,t.explore);
  if(!rules.length) return null;
  const go=r=>{ if(!r.link) return; if(r.link.region) return openRegionPage(r.link.region,nav); if(r.link.explore) return onExplore&&onExplore(); };
  // Three steps on the same line as Home's path: green to reach for, red to skip, the type's colour to try.
  return <div data-testid="dna-rules" style={{display:'flex',flexDirection:'column'}}>
    {!bare&&<div style={{fontSize:12,fontWeight:600,letterSpacing:'0.12em',color:T.mid,fontFamily:C.P,textTransform:'uppercase',marginBottom:12}}>Next time you're buying</div>}
    {rules.map((r,i)=><PathStep key={i} n={i+1} kind={r.kind} title={r.lead} why={r.why} first={i===0} last={i===rules.length-1} testid="dna-rule" extra={{'data-rule':r.kind}} onOpen={r.link?()=>go(r):undefined}/>)}
  </div>;
}
/* The portrait at the top of WineDNA (DetailLevel): one glass panel, a row per trait, each a
   named scale (`_DnaScale`): nine dots across the full width with the five step names
   (WineDNA.STEPS) under alternate ones, the line lit to where the wines they choose sit, a ring
   marker there and a white dot where their 90+ wines sit (three or more), the step they're on
   named in white; under it the everyday word (WineDNA.everyday), what their 90+ wines do
   against their choices, and "Shapes your match" where that trait is one of the match's signals
   (WineDNA.signals). Rows arrive one after another. Each opens WineDNA's own page for that trait
   (DnaTraitScreen). */
const _DNA_SCALE={w:326,h:34,y:4,bar:8,gap:4};
/* A trait's scale as a segmented meter (Carey, 26 Dec 2026: the dotted slider with a knob and five
   cramped names read as an old form control): five square segments, one per named step
   (WineDNA.STEPS), the steps below theirs lit softly, theirs at full strength, the rest a faint
   track; a fine tick at exactly where the wines they choose sit; and only the two ends named under
   it, since the step they're on is said in words beside the trait. Drawn in screen pixels at the
   width it's given (measured, ResizeObserver), so on an iPad the meter runs the row while the tick
   and the names stay their size. */
// `mark` moves the tick off the value (a wine's own screen lights the wine's step and ticks where their 90+ wines sit); null leaves it out.
function _DnaScale({axis,v,col,T,step,mark}){
  const ref=React.useRef(null), [w,setW]=React.useState(_DNA_SCALE.w);
  React.useLayoutEffect(()=>{ const el=ref.current; if(!el) return; const m=()=>{ const cw=el.clientWidth; if(cw>0) setW(cw); }; m();
    if(typeof ResizeObserver==='undefined') return; const ro=new ResizeObserver(m); ro.observe(el); return ()=>ro.disconnect(); },[]);
  const {h,y,bar,gap}=_DNA_SCALE, steps=WineDNA.STEPS[axis]||['','','','',''], seg=(w-gap*4)/5, c=T.lift(col);
  const track=T.dark?'rgba(255,255,255,0.12)':'rgba(0,0,0,0.09)', name=T.dark?'rgba(255,255,255,0.55)':'rgba(0,0,0,0.55)';
  const at=mark===undefined?v:mark, tx=at==null?null:Math.max(1,Math.min(w-1,w*at));
  return <div ref={ref} data-testid="dna-scale" style={{width:'100%'}}><svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true" style={{display:'block',overflow:'visible'}}>
    {[0,1,2,3,4].map(i=><rect key={i} data-seg={i===step?'on':i<step?'under':'off'} x={i*(seg+gap)} y={y} width={seg} height={bar} fill={i===step?c:i<step?_alpha(c,0.38):track} style={{filter:i===step&&T.dark?`drop-shadow(0 0 6px ${_alpha(c,0.7)})`:'none'}}/>)}
    {tx!=null&&<rect data-testid="dna-scale-tick" x={tx-1} y={y-4} width="2" height={bar+8} fill={T.ink}/>}
    <text x="0" y={h-2} textAnchor="start" style={{fontSize:'11px',fill:name,fontFamily:C.P,letterSpacing:'0.06em'}}>{steps[0]}</text>
    <text x={w} y={h-2} textAnchor="end" style={{fontSize:'11px',fill:name,fontFamily:C.P,letterSpacing:'0.06em'}}>{steps[4]}</text>
  </svg></div>;
}
function DnaTasteTiles({t,nav}){ const T=useTheme();
  const axes=t.axes.filter(t.showAxis).filter(k=>t.avg[k]!=null);
  if(!axes.length) return null;
  // WineDNA's own trait page (the wines they choose), never the palate page (their Blind Calls).
  const open=id=>{ Handoff.dnaTrait.set({type:t.key,axis:id}); nav('dna-trait'); };
  const col=t.col, ink=T.dark?'rgba(255,255,255,0.88)':SKETCH_INK, signalFor=k=>(t.signals||[]).find(s=>s.axis===k);
  return <div data-testid="dna-taste-tiles">
    <style>{`@keyframes dnaRow{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}.dna-row{animation:dnaRow .5s cubic-bezier(.2,.8,.3,1) both}
      @media (prefers-reduced-motion:reduce){.dna-row{animation:none}}`}</style>
    {axes.map((k,i)=>{
      const v=Math.max(0,Math.min(1,t.avg[k])), A=WineDNA.AXES[k], step=WineDNA.stepAt(v);
      // The stop the marker sits by is the word in bold and the word the sentence leads with;
      // then what that step means (fixed), and the match signal where this trait shapes the match.
      const label=(WineDNA.STEPS[k]||[])[step]||WineDNA.everyday(k,v), meaning=(WineDNA.STEP_MEANING[k]||[])[step]||'', sg=signalFor(k);
      return <div key={k} role="button" tabIndex={0} data-trait={k} className="dna-row" style={{animationDelay:`${i*.18}s`}}
        onClick={()=>open(k)} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); open(k); } }}
        aria-label={`${A.name}: ${label}. What this means.`}>
        <div style={{padding:i?'16px 0':'4px 0 16px',borderTop:i?`1px solid ${T.line}`:'none',cursor:'pointer',display:'flex',flexDirection:'column',gap:10}}>
          <div style={{display:'flex',alignItems:'center',gap:8}}>
            <svg width="24" height="24" viewBox="-12 -12 24 24" aria-hidden="true" style={{flexShrink:0,overflow:'visible'}}>
              <g transform="scale(0.46)">{SKETCH_TRAIT[k]?<SketchTraitIcon id={k} inkOnly wine={col} ink={ink}/>:<_DnaTraitSketch id={k} ink={ink}/>}</g>
            </svg>
            <span style={{fontSize:12,fontWeight:600,color:T.mid,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase',flex:1}}>{A.name}</span>
            <span data-testid="dna-step" style={{fontSize:20,fontWeight:300,color:T.ink,fontFamily:C.P,lineHeight:1.1,whiteSpace:'nowrap'}}>{label}</span>
            <Icon n="chevron" sz={13} col={T.mid}/>
          </div>
          <_DnaScale axis={k} v={v} col={col} T={T} step={step}/>
          <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.45}}>{(m=>m.charAt(0).toUpperCase()+m.slice(1))(meaning.replace(/^[^:]+:\s*/,''))}{sg&&<> <span style={{color:T.green,fontWeight:700}}>{sg.text} Shapes your match.</span></>}</div>
        </div>
      </div>; })}
  </div>;
}
/* Sweetness and bubbles have no Mastery sketch: a sugar cube and a few bubbles, in ink like the
   rest of WineDNA's tiles. */
function _DnaTraitSketch({id,ink:inkCol=SKETCH_INK}){
  const ink={fill:'none',stroke:inkCol,strokeLinecap:'round',strokeLinejoin:'round',strokeWidth:1.6};
  if(id==='sweetness') return <g>
        <path d="M-12 -5 L0 -12 L12 -6 L12 7 L0 14 L-12 7 Z M-12 -5 L0 1 L12 -6 M0 1 L0 14" {...ink}/>
  </g>;
  if(id==='effervescence') return <g>
    {[[-6,6,7],[7,-2,5],[-3,-9,4],[9,10,3]].map(([x,y,r],i)=><circle key={i} cx={x} cy={y} r={r} {...ink}/>)}
  </g>;
  return null;
}
/* Their top flavour families, as pills in the type's colour. */
function DnaFlavourPills({t}){ const T=useTheme();
  const cl=(t.noteClusters||[]).slice(0,3);
  if(t.wines.length<2||!cl.length) return null;
  return <div data-testid="dna-flavours" style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}}>
    <span style={{fontSize:13,color:T.mid,fontFamily:C.P}}>Flavours you go for</span>
    {cl.map(c=><span key={c.name} style={{padding:'4px 11px',borderRadius:20,background:`${t.col}22`,border:`1px solid ${t.col}55`,fontSize:13,fontWeight:700,color:T.ink,fontFamily:C.P}}>{c.name}</span>)}
  </div>;
}
/* What moves their ratings (WineDNA.loves): every grape, region, producer, country, price band,
   age and place that lifts or drags their ratings, as points against their usual, each with the
   bottles behind it; lifts first, then drags. A grape, region or producer is read by the match
   (TasteMatch counts the same grape, region and producer), so its line is tagged MATCH; the
   rest shape the words here and Your rules, tagged WORDS. This is the one place the lifts are
   listed: Your rules picks from the same list, and the written summary says it in sentences. */
function DnaMoves({t}){ const T=useTheme();
  const P=WineDNA.patterns(t); if(!P||(!P.named.length&&!P.price&&!P.age&&!P.where)) return null;
  const L=t.label.toLowerCase(), one=(WineDNA.NOUNS[t.key]||['wine'])[0];
  // Findings, each a big figure beside a sentence (Carey, 26 Dec 2026, direction C: the boxes of small
  // rows read as low fidelity): the lift or drag in points, what it is, the evidence, and the bottles.
  const finding=(key,fig,col,title,body,foot)=><Finding key={key} testid="dna-finding" fig={fig} col={col} title={title} body={body} foot={foot}/>;
  const row=x=>{ const good=x.lift>0, ex=(x.examples||[]).filter(w=>w.rating>0).slice(0,3);
    return finding(x.kind+x.name,`${good?'+':'−'}${Math.abs(Math.round(x.lift))||1}`,good?T.green:T.tone.bad,
      <span style={{display:'inline-flex',alignItems:'center',gap:6}}>{x.kind==='Region'&&<Flag region={x.name} size={15}/>}{x.title}</span>,
      `${WineDNA.noun(t.key,x.count)}, average rating ${x.avg}${x.also?` · the same bottles as ${x.also}`:''}`,
      ex.length>0&&<>{ex.map((w,i)=><RatingDot key={i} n={w.rating} size={30}/>)}<span style={{fontSize:13,color:T.mid,fontFamily:C.P,marginLeft:4,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{ex.map(w=>w.name).join(', ')}</span></>); };
  const bands=P.priceBands||[], lo=bands.length?Math.min(...bands.map(b=>b.avg)):0, hi=bands.length?Math.max(...bands.map(b=>b.avg)):0;
  const said=txt=>{ const i=String(txt).indexOf(':'); return i>0?[txt.slice(0,i),txt.slice(i+1).trim().replace(/^./,c=>c.toUpperCase())]:[txt,'']; };
  return <div data-testid="dna-moves" style={{display:'flex',flexDirection:'column'}}>
    <div style={{display:'flex',alignItems:'center',gap:14,paddingBottom:14}}>
      <span data-testid="dna-avg" style={{fontSize:'68px',fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1,letterSpacing:'-0.04em',flexShrink:0}}><CountUp to={P.usual}/></span>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:18,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.2}}>Your average rating for {L}.</div>
        <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginTop:2}}>From {WineDNA.noun(t.key,P.n)}. Every + and − below is points above or below it.</div>
      </div>
    </div>
    {P.named.map(row)}
    {/* Price as a chart of its own (Carey, 27 Dec 2026: a "95" beside three squashed bars said nothing): the
        finding in words, then a column a price band, cheapest first, each with its average over it and its
        band under it, the best one in the type's colour. Heights run from the lowest average to the highest. */}
    {P.price&&<div data-testid="dna-price" style={{borderTop:`1px solid ${T.line}`,padding:'14px 0'}}>
      <div style={{fontSize:18,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.22}}>{said(P.price)[0]}</div>
      <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginTop:3}}>{said(P.price)[1]||`From the ${L} you have a price for.`}</div>
      {bands.length>1&&<div data-testid="dna-price-bands" style={{display:'flex',gap:10,alignItems:'flex-end',marginTop:14}}>
        {bands.map((b,i)=>{ const top=b.avg===hi, c=T.lift(t.col);
          return <div key={i} style={{flex:1,minWidth:0,display:'flex',flexDirection:'column'}}>
            <div style={{fontSize:'26px',fontWeight:top?300:200,color:top?T.ink:T.mid,fontFamily:C.P,lineHeight:1,letterSpacing:'-0.02em'}}>{b.avg}</div>
            <div aria-hidden="true" style={{height:Math.round(hi>lo?18+54*(b.avg-lo)/(hi-lo):48),marginTop:6,background:top?c:_alpha(c,T.dark?0.3:0.22)}}/>
            <div style={{fontSize:12,fontWeight:top?600:500,color:top?T.ink:T.mid,fontFamily:C.P,marginTop:6,lineHeight:1.3}}>{b.name}</div>
            {b.n>0&&<div style={{fontSize:12,color:T.mid,fontFamily:C.P,lineHeight:1.3}}>{WineDNA.noun(t.key,b.n)}</div>}
          </div>; })}
      </div>}
    </div>}
    {P.age&&finding('age','◷',T.mid,said(P.age)[0],said(P.age)[1]||`From the vintages of your rated ${L}.`)}
    {P.where&&finding('where','⌂',T.mid,said(P.where)[0],said(P.where)[1]||`From where you said you had each ${one}.`)}
  </div>;
}
/* How Well We Know You as a target (TasteMatch.calibration): a dot per scored wine, as far from
   the centre as the match missed its score, inside rings at CAL_CLOSE (3) and 5 points; green
   inside the first ring, amber inside the second, red beyond. Spread round by a fixed angle. */
function DnaTarget({k,size=84}){ const T=useTheme();
  if(!k||!k.ready) return null;
  const R=size/2-3, step=R/10, ring=n=>Math.min(R,n*step);
  return <svg data-testid="dna-target" width={size} height={size} viewBox={`${-size/2} ${-size/2} ${size} ${size}`} aria-hidden="true">
    <circle r={R} fill={T.dark?T.soft:"#FBF8F3"} stroke={T.line}/>
    <circle r={ring(5)} fill="none" stroke={T.amber} strokeOpacity="0.35" strokeDasharray="2 3"/>
    <circle r={ring(TasteMatch.CAL_CLOSE)} fill={T.greenBg} stroke={T.green} strokeOpacity="0.45"/>
    {k.rows.map((r,i)=>{ const m=Math.abs(r.diff), d=Math.min(R-2,m*step), a=i*2.39996;
      const col=m<=TasteMatch.CAL_CLOSE?T.green:m<=5?T.amber:T.tone.bad;
      return <circle key={i} cx={Math.cos(a)*d} cy={Math.sin(a)*d} r={Math.max(2.2,size/34)} fill={col} fillOpacity="0.85"/>; })}
  </svg>;
}
/* Value as their average score in each price band (WineDNA.value().bands): a bar per band as long
   as that score, the band their scores are highest in in the type's colour. `onPick` makes the bars
   buttons; `small` is the folded row's picture. */
function DnaBandBars({v,col,sel,onPick,small}){ const T=useTheme();
  const B=v&&v.bands; if(!B||!B.length) return null;
  if(small) return <svg data-testid="dna-band-bars" width="96" height="56" viewBox="0 0 96 56" aria-hidden="true" style={{display:'block'}}>
    <rect x="0.5" y="0.5" width="95" height="55" rx="8" fill={T.dark?T.soft:"#FBF8F3"} stroke={T.line}/>
    {B.slice(0,5).map((b,i)=>{ const h=Math.max(3,((b.avg||70)-70)/30*40), w=(96-6*(B.length+1))/B.length, x=6+i*(w+6);
      return <rect key={i} x={x} y={51-h} width={w} height={h} rx="2" fill={b.label===v.topBand?col:T.line}/>; })}
  </svg>;
  return <div data-testid="dna-band-bars" style={{display:'flex',flexDirection:'column',gap:6}}>
    {B.map((b,i)=>{ const on=sel===i, top=b.label===v.topBand, thin=b.n<2;
      return <div key={i} role="button" tabIndex={0} aria-pressed={on} onClick={()=>onPick&&onPick(i)} onKeyDown={e=>{ if(onPick&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); onPick(i); } }}
        style={{display:'grid',gridTemplateColumns:'minmax(84px,auto) 1fr 30px',gap:8,alignItems:'center',cursor:'pointer',padding:'3px 6px',margin:'0 -6px',borderRadius:8,background:on?`${col}10`:'transparent',opacity:thin&&!on?0.5:1}}>
        <span style={{fontSize:13,fontWeight:on?700:500,color:T.ink2,fontFamily:C.P,whiteSpace:'nowrap',lineHeight:1.2}}>{b.label}<br/><span style={{fontSize:12,fontWeight:400,color:T.mid}}>{b.n===1?'1 bottle':`${b.n} bottles`}</span></span>
        <div style={{height:14,borderRadius:4,background:T.soft,overflow:'hidden'}}><div style={{height:'100%',width:`${Math.max(4,((b.avg||70)-70)/30*100)}%`,borderRadius:4,background:top?col:on?`${col}88`:T.line}}/></div>
        <span style={{fontSize:14,fontWeight:800,color:b.avg?T.lift(scoreCol(b.avg)):T.mid,fontFamily:C.P,textAlign:'right',fontVariantNumeric:'tabular-nums'}}>{b.avg}</span>
      </div>; })}
    <div style={{fontSize:12,color:T.mid,fontFamily:C.P}}>Bar length is your average rating. Tap a price to see its bottles.{B.some(b=>b.n<2)?' One bottle is too few to judge a price by, so those are faded.':''}</div>
  </div>;
}
/* WineDNA's Value: where their money buys the wines they love (the bands, the band they score
   highest named), the bottles at the price they tap, then their best value. */
function DnaValueCard({t,tLabel,openWine}){ const T=useTheme();
  const v=t.value, B=v.bands||[];
  const [sel,setSel]=React.useState(()=>Math.max(0,B.findIndex(b=>b.label===v.topBand)));
  const band=B[sel];
  const row=(b,i)=><div key={i} role="button" onClick={()=>openWine(b.wine)} style={{display:'flex',alignItems:'center',gap:8,padding:'7px 0',borderTop:`1px solid ${T.line}`,cursor:'pointer'}}>
    <span style={{fontSize:15,color:T.ink,fontFamily:C.P,flex:1,minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{WineDNA.nameYear(b.wine)}</span>
    <span style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{b.price}{b.paid?' paid':''}</span>
    <span style={{fontSize:15,fontWeight:800,color:T.lift(scoreCol(b.wine.rating)),fontFamily:C.P,width:30,textAlign:'right'}}>{b.wine.rating}</span>
    <Icon n="chevron" sz={12} col={T.mid}/>
  </div>;
  const sub={fontSize:12,fontWeight:600,color:T.mid,fontFamily:C.P,textTransform:'uppercase',letterSpacing:'0.12em'};
  return <div style={{display:'flex',flexDirection:'column',gap:12}}>
    {v.bandVerdict&&<div data-testid="dna-value-verdict" style={{fontSize:20,fontWeight:300,color:T.ink,fontFamily:C.P,lineHeight:1.28}}>{v.bandVerdict}</div>}
    <div style={sub}>Your rating at each price</div>
    <DnaBandBars v={v} col={t.col} sel={sel} onPick={setSel}/>
    {band&&<div data-testid="dna-band-bottles"><div style={{...sub,marginBottom:2}}>{band.label} · {WineDNA.noun(t.key,band.n)}</div>{band.bottles.slice(0,5).map(row)}</div>}
    {v.bestValue.length>0&&<div><div style={{...sub,marginBottom:2}}>Best value so far</div>{v.bestValue.map(row)}</div>}
    <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.45}}>{v.paid?`Prices are what you paid for ${v.paid} of these, and estimates from your scans for the rest (${v.code}).`:`Prices are estimates from your scans (${v.code}). Add what you paid when you rate a bottle to make this exact.`}</div>
  </div>;
}
/* WineDNA's History: where their bottles of a type come from, most first, each with their
   average score and opening the region's page; then a few regions they haven't had that grow
   the grapes they choose most (WineDNA.places). */
function DnaPlaces({t,nav}){ const T=useTheme();
  const [all,setAll]=React.useState(false);
  const P=t.places; if(!P||!P.list.length) return null;
  const L=t.label.toLowerCase(), list=all?P.list:P.list.slice(0,5);
  const open=name=>{ if(KNOWLEDGE.regions[name]) openRegionPage(name,nav); };
  return <div data-testid="dna-places" style={{display:'flex',flexDirection:'column',gap:8,marginBottom:6}}>
    <div style={{fontSize:13,fontWeight:700,color:T.mid,fontFamily:C.P,textTransform:'uppercase',letterSpacing:'0.06em'}}>Where your {L} come from</div>
    <div>
      {list.map((x,i)=><div key={x.name} role={KNOWLEDGE.regions[x.name]?'button':undefined} onClick={()=>open(x.name)} style={{display:'flex',alignItems:'center',gap:10,padding:'8px 0',borderTop:i?`1px solid ${T.line}`:'none',cursor:KNOWLEDGE.regions[x.name]?'pointer':'default'}}>
        <Flag region={x.name} size={18}/>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{x.name}</div>
          <div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{WineDNA.noun(t.key,x.n)}</div>
        </div>
        {x.avg!=null&&<RatingDot n={x.avg} size={32}/>}
        {KNOWLEDGE.regions[x.name]&&<Icon n="chevron" sz={12} col={T.mid}/>}
      </div>)}
      {P.list.length>5&&<div role="button" onClick={()=>setAll(a=>!a)} style={{padding:'8px 0',borderTop:`1px solid ${T.line}`,fontSize:14,fontWeight:700,color:T.lift(C.cr),fontFamily:C.P,cursor:'pointer'}}>{all?'Show fewer':`Show all ${P.list.length}`}</div>}
    </div>
    {P.next.length>0&&<div data-testid="dna-places-next">
      <div style={{fontSize:13,fontWeight:700,color:T.mid,fontFamily:C.P,textTransform:'uppercase',letterSpacing:'0.06em',marginBottom:6}}>Not tried yet, from grapes you choose</div>
      <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
        {P.next.map(x=><div key={x.name} role="button" onClick={()=>open(x.name)} style={{display:'inline-flex',alignItems:'center',gap:6,padding:'6px 11px',borderRadius:999,border:`1px solid ${T.line}`,background:T.soft,cursor:'pointer'}}>
          <Flag region={x.name} size={15}/><span style={{fontSize:13,fontWeight:600,color:T.ink,fontFamily:C.P}}>{x.name}</span><span style={{fontSize:12,color:T.mid,fontFamily:C.P}}>{x.grape}</span>
        </div>)}
      </div>
    </div>}
  </div>;
}
/* Your Journey as bars (WineDNA.journey): a bar per period, as tall as the bottles they tried,
   the part from a region new to them in the type's colour. */
function DnaJourneyBars({J,col,w=96,h=56}){ const T=useTheme();
  if(!J||J.length<2) return null;
  const B=J.slice(-8), max=Math.max(...B.map(b=>b.count),1), gap=3, bw=(w-gap*(B.length+1))/B.length;
  return <svg data-testid="dna-journey-bars" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" style={{display:'block'}}>
    <rect x="0.5" y="0.5" width={w-1} height={h-1} rx="8" fill={T.dark?T.soft:"#FBF8F3"} stroke={T.line}/>
    {B.map((b,i)=>{ const x=gap+i*(bw+gap), full=(h-10)*b.count/max, nw=(h-10)*Math.min(b.count,b.newRegions.length)/max;
      return <g key={i}><rect x={x} y={h-5-full} width={bw} height={full} rx="2" fill={T.line}/><rect x={x} y={h-5-nw} width={bw} height={nw} rx="2" fill={col}/></g>; })}
  </svg>;
}
/* WineDNA's page for one trait of one wine type (WineDNA.traitView): where the wines they choose
   sit and where their 90+ wines sit, every bottle on the scale, then what the word means and how
   to notice it. It's about their wines, from the labels; how well they taste it is Mastery's
   palate page, from Blind Calls, and the two never share a screen. */
/* How many of a step's bottles a trait page lists before "Show N more". */
const DNA_TRAIT_BOTTLES=5;
function DnaTraitScreen({nav,back}){
  const h=Handoff.dnaTrait.get(null)||{};
  const TP=_TYPES.find(x=>x.key===h.type)||_TYPES[0], T=useTheme(); // the appearance picked on Profile
  const tv=React.useMemo(()=>h.axis?WineDNA.traitView(TP.key,h.axis,WineHistory.getAll()):null,[h.type,h.axis]);
  const [pick,setPick]=React.useState(null);
  const [moreAbout,setMoreAbout]=React.useState(false);
  const card=flatOf(T);
  const head=x=><div style={{fontSize:13,fontWeight:600,color:T.mid,letterSpacing:'0.08em',textTransform:'uppercase',fontFamily:C.P,marginTop:4}}>{x}</div>;
  const L=TP.label.toLowerCase(), col=T.lift(_TYPE_COLORS[TP.key]||C.cr);
  if(!tv) return <div style={{flex:1,padding:24,fontFamily:C.P,color:T.mid}}>Nothing to show for that yet. <span role="button" onClick={back} style={{color:T.lift(C.cr),fontWeight:700,cursor:'pointer'}}>Back</span></div>;
  const R=44, circ=2*Math.PI*R, ring=col, ink=T.dark?'rgba(255,255,255,0.88)':SKETCH_INK, pencil=T.dark?'rgba(255,255,255,0.28)':SKETCH_PENCIL;
  const openWine=w=>{ Handoff.openWine({demo:false,wine:w,existingRating:w.rating||0}); nav('detail'); };
  const sel=pick==null?tv.start:pick, step=tv.steps[sel], maxN=Math.max(...tv.steps.map(x=>x.n),1);
  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
      <div style={{background:`radial-gradient(ellipse at 50% -20%, ${_alpha(col,T.dark?0.42:0.14)}, transparent 70%) ${T.dark?T.bg:C.white}`,padding:'14px 20px',display:'flex',alignItems:'center',gap:12,borderBottom:`1px solid ${T.line}`,flexShrink:0}}>
        <div role="button" aria-label="Back" onClick={back} style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',flexShrink:0}}><Icon n="back" sz={16} col={T.ink}/></div>
        <div style={{minWidth:0}}>
          <div style={{fontSize:20,fontWeight:800,color:T.ink,fontFamily:C.P,letterSpacing:'-0.4px'}}>{tv.name}</div>
          <div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>Your {L} · from {tv.lowWord.toLowerCase()} to {tv.highWord.toLowerCase()}</div>
        </div>
      </div>
      <div style={{flex:1,overflowY:'auto',padding:'16px 20px',display:'flex',flexDirection:'column',gap:12}}>
        {/* A short explainer first, so their chart reads in its terms: what the word means and the
            one best way to notice it, the rest folded behind "More about …" so the chart stays
            near the top. */}
        {tv.about&&<div data-testid="dna-trait-about" style={{...card,gap:6,padding:'12px 16px'}}>
          <span style={{fontSize:15,color:T.ink,fontFamily:C.P,lineHeight:1.5}}>{tv.about.what}</span>
          <span style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}><b style={{color:col}}>How to notice it:</b> {tv.about.notice[0]}</span>
          <div role="button" aria-expanded={moreAbout} onClick={()=>setMoreAbout(o=>!o)} style={{fontSize:14,fontWeight:700,color:T.lift(C.cr),fontFamily:C.P,cursor:'pointer',marginTop:2}}>{moreAbout?'Less':`More about ${tv.name.toLowerCase()}`} {moreAbout?'↑':'↓'}</div>
          {moreAbout&&<div style={{display:'flex',flexDirection:'column',gap:10,marginTop:4}}>
            {tv.about.notice.slice(1).map((n,i)=><div key={i} style={{display:'flex',gap:9,fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}><span style={{color:col,fontWeight:800}}>•</span><span>{n}</span></div>)}
            <div style={{display:'flex',gap:12}}>
              <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:700,color:T.mid,fontFamily:C.P}}>{tv.lowWord}</div><div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.45}}>{tv.about.low}</div></div>
              <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:700,color:T.mid,fontFamily:C.P}}>{tv.highWord}</div><div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.45}}>{tv.about.high}</div></div>
            </div>
            <span style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}><b>Tip:</b> {tv.about.tip}</span>
          </div>}
        </div>}

        {/* The same scale as the portrait row they tapped: the step word, the nine-dot line with the
            ring where the wines they choose sit, and what that step means, then where their 90+
            wines sit against it and whether the trait shapes their match. */}
        {(()=>{ const v=Math.max(0,Math.min(1,tv.avg)), st=WineDNA.stepAt(v), word=(WineDNA.STEPS[tv.axis]||[])[st]||tv.word, meaning=((WineDNA.STEP_MEANING[tv.axis]||[])[st]||'').replace(/^[^:]+:\s*/,'');
          const sg=(tv.signal||null);
          return <div data-testid="dna-trait-hero" style={{...card,gap:6}}>
          <div style={{display:'flex',alignItems:'center',gap:12}}>
            <svg width="54" height="54" viewBox="-27 -27 54 54" aria-hidden="true" style={{flexShrink:0,overflow:'visible'}}>
              <circle r="26" fill={_alpha(col,T.dark?0.16:0.1)}/>
              <g transform="scale(1.05)">{SKETCH_TRAIT[tv.axis]?<SketchTraitIcon id={tv.axis} inkOnly wine={col} ink={ink}/>:<_DnaTraitSketch id={tv.axis} ink={ink}/>}</g>
            </svg>
            <div style={{display:'flex',flexDirection:'column',gap:2,minWidth:0}}>
              <span style={{fontSize:28,fontWeight:800,color:T.ink,fontFamily:C.P,lineHeight:1.1}}>{word}</span>
              <span style={{fontSize:13,color:T.mid,fontFamily:C.P}}>The {L} you choose · from {WineDNA.noun(TP.key,tv.n)}</span>
            </div>
          </div>
          <_DnaScale axis={tv.axis} v={v} col={col} T={T} step={st}/>
          <div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}><b style={{color:T.ink}}>{word}.</b> {meaning.charAt(0).toUpperCase()+meaning.slice(1)}{tv.lean?` ${tv.lean}`:''}{sg&&<> <span style={{color:T.green,fontWeight:700}}>{sg.text} Shapes your match.</span></>}</div>
        </div>; })()}

        {head(`Your ${L}, ${tv.lowWord.toLowerCase()} to ${tv.highWord.toLowerCase()}`)}
        {/* Five steps along the scale: how many of their bottles sit at each, the one picked in the
            type's colour; a tap lists that step's bottles, best first. */}
        <div data-testid="dna-trait-steps" style={card}>
          <div style={{display:'grid',gridTemplateColumns:'repeat(5,minmax(0,1fr))',gap:6,alignItems:'end',height:120}}>
            {tv.steps.map(x=><div key={x.i} role="button" tabIndex={0} aria-pressed={sel===x.i} aria-label={`${x.label}: ${x.n}`} onClick={()=>setPick(x.i)} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); setPick(x.i); } }}
              style={{display:'flex',flexDirection:'column',justifyContent:'flex-end',alignItems:'center',gap:4,height:'100%',cursor:'pointer'}}>
              <span style={{fontSize:13,fontWeight:800,color:sel===x.i?col:T.ink2,fontFamily:C.P}}>{x.n}</span>
              <div style={{width:'100%',height:`${Math.max(3,x.n/maxN*84)}%`,borderRadius:'6px 6px 2px 2px',background:sel===x.i?col:T.line}}/>
            </div>)}
          </div>
          <div style={{display:'grid',gridTemplateColumns:'repeat(5,minmax(0,1fr))',gap:6}}>
            {tv.steps.map(x=><span key={x.i} style={{fontSize:12,color:sel===x.i?T.ink:T.mid,fontWeight:sel===x.i?700:400,fontFamily:C.P,textAlign:'center',lineHeight:1.2}}>{x.label}</span>)}
          </div>
          <div data-testid="dna-trait-verdict" style={{fontSize:15,color:T.ink,fontFamily:C.P,lineHeight:1.5,padding:'10px 12px',borderRadius:12,background:`${col}10`}}>{tv.verdict}</div>
        </div>

        {head(`${step.label} · ${WineDNA.noun(TP.key,step.n)}${step.avg!=null?` · average ${step.avg}`:''}`)}
        <div data-testid="dna-trait-bottles" style={{...card,gap:0,padding:step.n?'4px 16px':'14px 16px'}}>
          {/* The best few, then the rest behind "Show N more" (a step can hold dozens). */}
          {step.n?<ShowMore key={sel} items={step.bottles} limit={DNA_TRAIT_BOTTLES} noun={step.bottles.length-DNA_TRAIT_BOTTLES===1?'bottle':'bottles'} render={(b,i)=><div key={i} role="button" tabIndex={0} onClick={()=>openWine(b.wine)} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openWine(b.wine); } }}
            style={{display:'flex',alignItems:'center',gap:10,padding:'10px 0',borderTop:i?`1px solid ${T.line}`:'none',cursor:'pointer'}}>
            <div style={{flex:1,minWidth:0,fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{WineDNA.nameYear(b.wine)}</div>
            {b.rating>0&&<span style={{fontSize:15,fontWeight:800,color:T.lift(scoreCol(b.rating)),fontFamily:C.P}}>{b.rating}</span>}
            <Icon n="chevron" sz={12} col={T.mid}/>
          </div>}/>:<span style={{fontSize:14,color:T.mid,fontFamily:C.P}}>None of your {L} sit here yet.</span>}
        </div>
        <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.45}}>Where each wine sits is estimated from its label when you scan it: what the wine is typically like, not a tasting note.</div>

        <div style={{height:8}}/>
      </div>
    </div>
  );
}
/* Optional reading folded under the portrait ("Read more"). */
function DnaReadMore({label='Read more',children}){ const T=useTheme();
  const [open,setOpen]=React.useState(false);
  return <div>
    <div role="button" aria-expanded={open} onClick={()=>setOpen(o=>!o)} style={{fontSize:14,fontWeight:700,color:T.lift(C.cr),fontFamily:C.P,cursor:'pointer'}}>{open?'Show less':label} {open?'↑':'→'}</div>
    {open&&<div style={{marginTop:8}}>{children}</div>}
  </div>;
}

/* ──────────────────────────────────────────────────
   WineDNA Screen — renders WineDNA.profile (pwa-winedna.js) for each wine type
────────────────────────────────────────────────── */
/* "Explore Next is ready for your reds": shown once, the first time a type reaches
   ExploreNext.READY_AT wines and has picks (ExploreNext.toCelebrate). In the type's colour; "See my
   picks" opens that type's Explore section. */
function ExploreReadyMoment({type,count,onDone}){
  const T=_TYPES.find(t=>t.key===type)||_TYPES[0], word=type==='red'||type==='white'?T.label.toLowerCase():`${T.tab.toLowerCase()} wines`;
  return(
    <div role="dialog" aria-label={`Explore Next is ready for your ${word}`} style={{position:'absolute',inset:0,background:C.ink,zIndex:200,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:32,gap:14}}>
      <div style={{width:64,height:64,borderRadius:32,background:T.col+'33',border:`2px solid ${T.col}`,display:'flex',alignItems:'center',justifyContent:'center',animation:'dnaRise 1.1s ease both'}}><Icon n="compass" sz={30} col="#fff"/></div>
      <div style={{fontSize:13,fontWeight:700,color:'rgba(255,255,255,0.6)',fontFamily:C.P,letterSpacing:'0.1em',textTransform:'uppercase',animation:'dnaRise 1.1s .05s ease both'}}>{count} {word} scanned</div>
      <div style={{fontSize:30,fontWeight:700,color:'#fff',fontFamily:C.P,textAlign:'center',lineHeight:1.2,animation:'dnaRise 1.1s .1s ease both'}}>Explore Next is ready for your {word}.</div>
      <div style={{fontSize:16,color:'rgba(255,255,255,0.7)',fontFamily:C.P,textAlign:'center',lineHeight:1.5,maxWidth:300,animation:'dnaRise 1.1s .2s ease both'}}>That's enough to see what you go for. Here are styles to try next, picked from the {word} you love.</div>
      <div role="button" onClick={onDone} style={{marginTop:14,background:T.col,borderRadius:14,padding:'13px 28px',cursor:'pointer',animation:'dnaRise 1.1s .3s ease both'}}>
        <span style={{fontSize:16,fontWeight:700,color:'#fff',fontFamily:C.P}}>See my picks</span>
      </div>
      <style>{`@keyframes dnaRise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}`}</style>
    </div>
  );
}

function WineDNAScreen({nav,back,showPro}){
  const wide=useWide(), isPro=Entitlement.isPro();
  const T=useTheme(); // the appearance picked on Profile; on the dark stage the type's colour is lifted
  // Opens on the type they've chosen most (UserPrefs.openingType), or the tab they last picked.
  const [typeIdx,setTypeIdxState]=React.useState(()=>Math.max(0,_TYPES.findIndex(t=>t.key===UserPrefs.openingType(WineHistory.getAll()))));
  const setTypeIdx=i=>{ setTypeIdxState(i); if(_TYPES[i]) UserPrefs.rememberType(_TYPES[i].key); };
  const [genSummaries,setGenSummaries]=React.useState({});
  const [welcomed,setWelcomed]=React.useState(()=>Flags.dnaWelcomeSeen());
  const [generatingSummary,setGeneratingSummary]=React.useState(null);
  const [genScripts,setGenScripts]=React.useState({});
  const [generatingScript,setGeneratingScript]=React.useState(null);
  const [scriptErr,setScriptErr]=React.useState({}); // type -> why its script couldn't be written
  const [scriptTry,setScriptTry]=React.useState(0); // Try again bumps it, which re-runs the effect
  const [copied,setCopied]=React.useState(null);
  const [scriptLength,setScriptLength]=React.useState(Settings.scriptLength());
  const [scriptPlace,setScriptPlace]=React.useState(Settings.scriptPlace());
  const [collapsed,setCollapsed]=React.useState(()=>{
    // Below Everything (DetailLevel) the longer sections start folded to their one-line summary.
    const fold=!DetailLevel.at('everything');
    const def={rules:false,portrait:false,moves:false,value:false,explore:false,journey:fold,knows:fold,scripts:fold,history:fold};
    try{
      const saved=Device.dnaCollapsed();
      if(saved) return {...def,...saved};
    }catch(e){}
    return def;
  });
  const toggle=React.useCallback(k=>setCollapsed(c=>{
    const next={...c,[k]:!c[k]};
    Device.setDnaCollapsed(next);
    return next;
  }),[]);
  // Open a folded section and scroll to it (the Scripts row at the top, Your rules' Explore line,
  // and arriving from Home with a section to show, UserPrefs.openDNA).
  // Three views on a phone, so no one page runs eight screens (Carey, 26 Dec 2026): Your taste (the
  // portrait, flavours, the written summary and the pieces written from it), What to buy (the rules,
  // the script, Buy again, Value, Explore) and How we know (why they rate what they rate, how well
  // we know them, the journey and history). An iPad, and anything that asks for 'all' (the tests,
  // the website's demos), shows every section at once, as before.
  const DNA_VIEWS=[['taste','Your taste'],['buy','What to buy'],['know','How we know']];
  const VIEW_OF={portrait:'taste',flavours:'taste',words:'taste',written:'taste',rules:'buy',scripts:'taste',house:'buy',value:'buy',explore:'buy',moves:'know',knows:'know',journey:'know',history:'know'};
  const allViews=wide||(typeof window!=='undefined'&&window.VINTEREST_DNA_VIEW==='all');
  const [view,setViewState]=React.useState(()=>Device.dnaView());
  const setView=v=>{ Motion.tick('light'); Device.setDnaView(v); setViewState(v); };
  const inView=k=>allViews||VIEW_OF[k]===view;
  const openSection=sec=>{
    if(!allViews&&VIEW_OF[sec]&&VIEW_OF[sec]!==view){ Device.setDnaView(VIEW_OF[sec]); setViewState(VIEW_OF[sec]); }
    setCollapsed(c=>{ const n={...c,[sec]:false}; Device.setDnaCollapsed(n); return n; });
    setTimeout(()=>{ const el=document.querySelector(`[data-section="${sec}"]`); if(el) el.scrollIntoView({block:'start',behavior:'smooth'}); },60);
  };
  React.useEffect(()=>{ const sec=UserPrefs.takeDNASection(); if(sec) openSection(sec); },[]);
  // A wine type whose Explore Next has just opened: celebrated once, then its picks are shown.
  const [ready,setReady]=React.useState(()=>ExploreNext.toCelebrate(WineHistory.getAll()));
  React.useEffect(()=>{ if(ready) ExploreNext.markCelebrated(ready); },[ready]);
  function seePicks(){
    const i=_TYPES.findIndex(t=>t.key===ready); if(i>=0) setTypeIdx(i);
    setCollapsed(c=>({...c,explore:false})); setReady(null); if(!allViews){ Device.setDnaView('buy'); setViewState('buy'); }
    setTimeout(()=>{ const el=document.querySelector('[data-section="explore"]'); if(el) el.scrollIntoView({block:'start'}); },80);
  }
  const touchX=React.useRef(null);
  const touchY=React.useRef(null);

  const allWines=WineHistory.getAll();
  // Recompute whenever a wine is added or re-scored, not just when the count changes.
  const sig=WineDNA.signature(allWines);
  const _rc=Regional.current();
  const _cbase=_rc.base;
  const _ccode=_rc.code;
  const _cfx=USD_FX[_rc.code]||1.0;

  /* Per-type profiles */
  const typeStats=React.useMemo(()=>_TYPES.map(tp=>{
    const p=WineDNA.profile(tp.key,allWines,tp.label);
    const pct=allWines.length?Math.round(p.wines.length/allWines.length*100):0;
    const topNotes=_topNotes(p.wines,14);
    const explore=ExploreNext.suggest(tp.key,allWines,tp.label);
    const topWines=[...p.scored].sort((a,b)=>b.rating-a.rating).slice(0,3);
    const knows=TasteMatch.calibration(tp.key,allWines);
    return{...tp,...p,col:T.lift(tp.col),pct,topNotes,noteClusters:_clusterNotes(topNotes),explore,topWines,knows};
  }),[sig]);

  const t=typeStats[typeIdx];
  const visibleIdxs=typeStats.reduce((arr,ts,i)=>{ if(i<4||ts.wines.length>0) arr.push(i); return arr; },[]);
  // A type with no wines yet opens like any other: its tab says what to scan (as swiping there does).
  function pickType(i){ setTypeIdx(i); }
  function stepType(dir){
    const pos=visibleIdxs.indexOf(typeIdx);
    const next=visibleIdxs[Math.min(visibleIdxs.length-1,Math.max(0,pos+dir))];
    setTypeIdx(next);
  }

  /* Written summary: Claude restates the computed facts (WineDNA.summaryFacts) in plain language.
     Keyed on the wine signature so a new scan or a changed score refreshes it. */
  React.useEffect(()=>{
    if(!t.wines.length) return;
    const key=`vinterest_dna_v7_${t.key}_${sig}`;
    const cached=Cache.getText(key);
    if(cached){setGenSummaries(s=>({...s,[t.key]:cached}));return;}
    if(generatingSummary===t.key) return;
    setGeneratingSummary(t.key);
    const hasDislikes=t.favourites.disliked.length>0||(t.loves.nots||[]).length>0;
    const prompt=`You write the summary at the top of a wine drinker's WineDNA profile. The app is educational: be warm, specific and confidence-building, and help them buy better next time. Use ONLY these facts, computed from their own scans and 100-point ratings; never invent grapes, regions, wines or numbers, and don't claim a preference the facts don't state. If they've rated fewer than 8, say gently that the picture is still forming.\n\nFacts:\n${WineDNA.summaryFacts(t)}\n\nReturn ONLY raw JSON, no markdown: {"style":"one sentence on the style of ${t.label.toLowerCase()} they reach for, max 22 words","love":"two short sentences in plain words: what they love (the style, the flavours and the grapes, regions or producers that lift their ratings, from the What they love facts) and one or two of their best bottles by name as proof, then what to look for next; at most one number, max 45 words"${hasDislikes?',"miss":"one sentence on what holds their ratings down (from the Less their thing facts and the wines under 80), framed as useful to know when buying, max 26 words"':''}}`;
    window.claude.complete({purpose:'winedna_summary',messages:[{role:'user',content:prompt}]})
      .then(text=>{const s=(text||'').trim(); if(s){Cache.setText(key,s);setGenSummaries(g=>({...g,[t.key]:s}));}})
      .catch(()=>{})
      .finally(()=>setGeneratingSummary(null));
  },[typeIdx,sig]);

  // Explore Next picks seen today count toward their rest (ExploreNext.noteShown), so ones they
  // keep passing over make way for new styles.
  React.useEffect(()=>{ if(t.explore&&t.explore.picks.length) ExploreNext.noteShown(t.explore.picks); },[typeIdx,sig]);

  /* Sommelier script — shared with Home through SommelierScript (pwa-content-engine.js), so
     both screens show the same text and the same budget. */
  React.useEffect(()=>{
    if(!t.wines.length) return;
    const typeKey=t.key;
    setGeneratingScript(typeKey);
    setScriptErr(e=>e[typeKey]?{...e,[typeKey]:null}:e);
    SommelierScript.get(scriptLength,typeKey,t.label,t.wines,(text,err)=>{
      setGeneratingScript(g=>g===typeKey?null:g);
      if(text) setGenScripts(g=>({...g,[typeKey]:text}));
      else setScriptErr(e=>({...e,[typeKey]:(err&&err.message)||'Something went wrong.'}));
    });
  },[typeIdx,allWines.length,scriptLength,scriptTry,scriptPlace]);

  /* Swipe */
  function onTouchStart(e){touchX.current=e.touches[0].clientX;touchY.current=e.touches[0].clientY;}
  function onTouchEnd(e){
    if(touchX.current===null)return;
    const dx=e.changedTouches[0].clientX-touchX.current;
    const dy=e.changedTouches[0].clientY-(touchY.current||0);
    if(Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>40){
      if(dx<0)stepType(1);
      else stepType(-1);
    }
    touchX.current=null;touchY.current=null;
  }

  // A wine named in a list (Worth buying again, Best value, Worth knowing) opens its details.
  const openWine=w=>{ Handoff.openWine({demo:false,wine:w,existingRating:w.rating||0}); nav('detail'); };

  /* Per-type stats */
  const tLabel=t.label.toLowerCase();
  const tAvgScore=t.scored.length?Math.round(t.scored.reduce((s,w)=>s+w.rating,0)/t.scored.length):0;
  const tCountries=new Set(t.wines.map(w=>w.country).filter(Boolean)).size;
  const tAvgPrice=_avg(t.wines,'price_usd',0);
  const SH=({label})=>(<div style={{fontSize:13,fontWeight:700,color:T.mid,letterSpacing:'0.09em',textTransform:'uppercase',fontFamily:C.P,marginTop:6,marginBottom:-4}}>{label}</div>);
  const sub={fontSize:13,fontWeight:700,color:T.mid,fontFamily:C.P,textTransform:'uppercase',letterSpacing:'0.06em'};

  /* Empty state */
  if(!allWines.length) return(
    <div style={{flex:1,display:'flex',flexDirection:'column',background:T.bg,overflow:'hidden'}}>
      <div style={{background:`radial-gradient(ellipse at 50% -20%, ${_alpha(T.lift(C.cr),T.dark?0.42:0.14)}, transparent 70%) ${T.dark?T.bg:C.white}`,padding:'16px 20px 14px',borderBottom:`1px solid ${T.line}`,flexShrink:0}}>
        <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:2}}>
          <div onClick={back} style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',flexShrink:0}}>
            <Icon n="back" sz={16} col={T.ink}/>
          </div>
          <div style={{fontSize:22,fontWeight:800,color:T.ink,fontFamily:C.P}}>WineDNA</div>
        </div>
        <div style={{fontSize:15,color:T.mid,fontFamily:C.P,marginLeft:46}}>Your personal taste intelligence</div>
      </div>
      <div style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:'32px 24px',textAlign:'center',gap:16}}>
        <div style={{width:88,height:88,borderRadius:22,background:T.crSoft,display:'flex',alignItems:'center',justifyContent:'center',border:`1px solid ${T.line}`}}>
          <Icon n="brain" sz={42} col={T.lift(C.cr)}/>
        </div>
        <div>
          <div style={{fontSize:22,fontWeight:800,color:T.ink,fontFamily:C.P,marginBottom:8,lineHeight:1.2}}>Your WineDNA is waiting</div>
          <div style={{fontSize:17,color:T.mid,fontFamily:C.P,lineHeight:1.65,maxWidth:280}}>Scan and rate bottles to unlock your personal taste profile: what you love, where to find more of it, and how to buy with confidence.</div>
        </div>
        <Btn primary full onClick={()=>nav('camera')}>Scan Your First Bottle</Btn>
      </div>
    </div>
  );

  const conf=t.confidence;
  const basisLine=t.basis==='loved'
    ?`Based on your ${t.loved.length} Outstanding (90+) ${tLabel}`
    :`Based on the ${WineDNA.noun(t.key,t.wines.length)} you've ${conf.n>0?'chosen':'scanned'}`;

  if(ready) return <ExploreReadyMoment type={ready} count={ExploreNext._typeWines(ready,allWines).length} onDone={seePicks}/>;
  /* Each section of the type's DNA once, laid out below: one column on a phone, in pairs side by
     side on an iPad (useWide), with How Well We Know You and Explore across the full width. */
  const more=DetailLevel.at('more'), all=DetailLevel.at('everything');
  const S={
    written:<>
        {/* ── Written for you: unread Learn pieces about this type's bottles (ContentEngine.forType) ── */}
        {(()=>{
          const reads=ContentEngine.forType(t.key,allWines).slice(0,2);
          if(!reads.length) return null;
          const open=stub=>{ Handoff.genArticle.set(stub); nav('gen-article'); };
          return <div data-testid="dna-written">
            <div style={{fontSize:12,fontWeight:600,color:T.mid,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase',marginBottom:10}}>Written from your WineDNA</div>
            {reads.map((stub,i)=><ReadRow key={stub.id} stub={stub} first={i===0} col={t.col} wine={ContentEngine.becauseWine(stub,allWines)} because={ContentEngine.because(stub,allWines)} onOpen={()=>open(stub)}/>)}
          </div>;
        })()}
    </>,
    knows:<>
        {/* ── How well we know you: every scored wine matched again from the rest (TasteMatch.calibration) ── */}
        {t.scored.length>0&&<CSH label="How Well We Know You" visual={<DnaTarget k={t.knows} size={72}/>} cKey="knows" collapsed={collapsed} toggle={toggle}
          summary={t.knows.ready?`Your match lands within ${TasteMatch.CAL_CLOSE} points of your rating ${t.knows.close} times in ${t.knows.n}.${t.knows.above[0]?` Biggest surprise: ${t.knows.above[0].wine.name}.`:''}`:`Rating ${WineDNA.noun(t.key,t.knows.need)} more and we'll show how well your match predicts your ratings.`}/>}
        {t.scored.length>0&&!collapsed.knows&&<_KnowsCard k={t.knows} t={t} tLabel={tLabel} openWine={openWine}/>}
    </>,
    house:<>
        {/* ── House wines: the bottles they keep coming back to (WineDNA.houseWines) ── */}
        {t.house.length>0&&<CSH label="Buy again" cKey="house" collapsed={collapsed} toggle={toggle}
          summary={`${t.house.length===1?'One bottle':`${t.house.length} bottles`} you'd buy again, led by ${t.house[0].wine.name}.`}/>}
        {t.house.length>0&&!collapsed.house&&(
          <div>
            <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.5,marginBottom:4}}>Had more than once, marked to buy again, or hearted. Restock opens the bottle's Shop tab.</div>
            <div data-testid="house-wines">
            {t.house.map((h,i)=>{ const w=h.wine; return (
              <div key={'h'+w.name+(w.vintage||'')} role="button" onClick={()=>openWine(w)} style={{display:'flex',alignItems:'center',gap:12,padding:'11px 0',borderTop:i?`1px solid ${T.line}`:'none',cursor:'pointer'}}>
                {w.rating>0?<RatingDot n={w.rating} size={40}/>:<div aria-hidden="true" style={{width:40,height:40,borderRadius:20,border:`1.5px dashed ${T.line}`,flexShrink:0,boxSizing:'border-box'}}/>}
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:16,fontWeight:500,color:T.ink,fontFamily:C.P,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{h.fav&&<span style={{color:T.lift(C.cr),marginRight:5}}>♥</span>}{WineDNA.nameYear(w)}</div>
                  <div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{h.why.map(x=>x.charAt(0).toUpperCase()+x.slice(1)).join(' · ')}</div>
                </div>
                {/* Their own shortlist, so the shortest path to buying it again (a partner shop when one is on). */}
                <button onClick={e=>{ e.stopPropagation(); Handoff.openWine({demo:false,wine:w,existingRating:w.rating||0,tab:'shop'}); nav('detail'); }} aria-label={`Restock ${w.name}`} style={{flexShrink:0,border:`1px solid ${T.green}`,background:'transparent',color:T.green,padding:'7px 12px',fontSize:12,fontWeight:600,letterSpacing:'0.1em',textTransform:'uppercase',fontFamily:C.P,cursor:'pointer'}}>Restock</button>
              </div>); })}
            </div>
          </div>
        )}
    </>,
    value:!all?<>
        {/* At Simple and More, Value is one line: their best value so far (the full section at Everything). */}
        {t.value&&t.value.bestValue[0]&&(()=>{ const b=t.value.bestValue[0]; return <Finding first testid="dna-best-value" wide={86} fig={b.price} title="Best value so far" onOpen={()=>openWine(b.wine)}
          body={WineDNA.nameYear(b.wine)} foot={<><RatingDot n={b.wine.rating} size={30}/><span style={{fontSize:13,color:T.mid,fontFamily:C.P,marginLeft:4}}>{ParkerScale.label(b.wine.rating)} at {b.price}</span></>}/>; })()}
    </>:<>
        {/* ── Value: price against score ── */}
        {t.value&&<CSH label="Value" visual={<DnaBandBars v={t.value} col={t.col} small/>} cKey="value" collapsed={collapsed} toggle={toggle} summary={t.value.verdict?t.value.verdict.text:`Your best-value ${tLabel}, from ${t.value.n} rated bottles with prices.`}/>}
        {t.value&&!collapsed.value&&<DnaValueCard t={t} tLabel={tLabel} openWine={openWine}/>}
    </>,
    explore:<>
        {t.explore.picks.length>0&&<CSH label="Explore Next" cKey="explore" collapsed={collapsed} toggle={toggle} summary={`${t.explore.picks.length} styles picked from your ${tLabel} DNA. Top pick: ${t.explore.picks[0].style.name} (${t.explore.picks[0].style.country}).${t.explore.explored.length?` You've explored ${t.explore.explored.length} so far.`:''}`}/>}
        {/* ── Explore Next: styles to try, ranked from this type's WineDNA (ExploreNext, pwa-content-engine.js) ── */}
        {t.explore.picks.length>0&&!collapsed.explore&&(
          <div data-testid="explore-card">
            <div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginBottom:6,lineHeight:1.5}}>{more?`Close to the ${tLabel} you love, with something new in each. Tap one to learn what it's like and how to find it.`:`Styles to try next, picked from your ${tLabel}.`}</div>
            {/* A row a style, led by its flag (Carey, 26 Dec 2026: the boxed cards on a shelf hid all but one): what it
                shares with their wines in green, what's new in the type's colour, then the reason. Three show at first. */}
            {/* Every pick says the same three things (Carey, 28 Dec 2026: only the first had its reason): what it shares, with
                one of their own bottles that shows it (a different one each where they have it), and what's new. */}
            <div data-testid="explore-shelf">
              <ShowMore items={t.explore.picks} limit={3} noun="styles" render={(p,i)=>{ const name=w=>WineDNA.shownName(w), taken=t.explore.picks.slice(0,i).reduce((u,q)=>{ const w=(q.exs||[]).find(x=>!u.includes(name(x))); return w?[...u,name(w)]:u; },[]), ex=(p.exs||[]).find(x=>!taken.includes(name(x)))||p.ex; return (
                <div key={p.style.id} data-testid="explore-pick" role="button" tabIndex={0}
                  onClick={()=>{ExploreNext.markOpened(p.style.id);Handoff.styleExplore.set({id:p.style.id,typeKey:t.key,label:t.label});nav('style-explore');}}
                  style={{display:'flex',gap:14,padding:i?'14px 0':'6px 0 14px',borderTop:i?`1px solid ${T.line}`:'none',cursor:'pointer',minWidth:0}}>
                  <div style={{flex:'0 0 44px',display:'flex',flexDirection:'column',alignItems:'center',gap:4,paddingTop:2}}>
                    <Flag country={p.style.country} size={32}/>
                    <span style={{fontSize:'12px',fontWeight:500,color:T.mid,fontFamily:C.P}}>{i+1}</span>
                  </div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:12,fontWeight:600,letterSpacing:'0.12em',textTransform:'uppercase',color:i===0?T.lift(t.col):T.mid,fontFamily:C.P}}>{i===0?'Top pick · ':''}{p.style.country}</div>
                    <div style={{fontSize:22,fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.2,marginTop:2}}>{p.style.name}</div>
                    {p.shares&&<div style={{fontSize:13,color:T.ink2,fontFamily:C.P,lineHeight:1.4,marginTop:5}}><span style={{color:T.green,fontWeight:500}}>Like yours:</span> {p.shares}{ex?`, as in ${name(ex)}, which you rated ${ex.rating}`:''}</div>}
                    <div style={{fontSize:13,color:T.ink2,fontFamily:C.P,lineHeight:1.4,marginTop:2}}><span style={{color:T.lift(t.col),fontWeight:500}}>New:</span> {p.style.adds}</div>
                  </div>
                  <Icon n="chevron" sz={13} col={T.mid} style={{marginTop:8,flexShrink:0}}/>
                </div>); }}/>
            </div>
            {t.explore.explored.length>0&&(
              <div style={{marginTop:12,paddingTop:10,borderTop:`1px solid ${T.line}`}}>
                <div style={{...sub,marginBottom:6}}>Already explored</div>
                {t.explore.explored.map(e=>(
                  <div key={e.style.id} style={{display:'flex',alignItems:'center',gap:8,padding:'4px 0'}}>
                    <span style={{fontSize:15,fontWeight:700,color:T.green,fontFamily:C.P}}>✓</span>
                    <span style={{fontSize:15,color:T.ink,fontFamily:C.P,flex:1}}>{e.style.name}</span>
                    <span style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{e.wine.rating?`you rated it ${e.wine.rating}`:'scanned'}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
    </>,
    journey:<>
        {/* ── Your Journey: how your choices are changing ── */}
        {t.journey.length>=2&&(()=>{
          const J=t.journey, last=J[J.length-1];
          const totalRegions=new Set(t.wines.map(w=>WineDNA.region(w)).filter(Boolean)).size;
          const totalGrapes=t.grapeStats.length;
          const maxN=Math.max(...J.map(b=>b.count));
          const lastNew=[...last.newRegions];
          const summary=lastNew.length
            ?`${['day','week'].includes(last.unit)?(last.unit==='day'?'On':'The week of'):'In'} ${last.label} you tried ${lastNew.length} new region${lastNew.length!==1?'s':''}: ${lastNew.slice(0,3).join(', ')}${lastNew.length>3?` and ${lastNew.length-3} more`:''}.`
            :`You've explored ${totalRegions} regions and ${totalGrapes} grapes in your ${tLabel} so far.`;
          return(
            <>
              <CSH label="Your Journey" visual={<DnaJourneyBars J={J} col={t.col}/>} cKey="journey" collapsed={collapsed} toggle={toggle} summary={summary}/>
              {!collapsed.journey&&(
                <div data-testid="dna-journey">
                  <Finding first fig={totalRegions} col={T.lift(t.col)} title={`region${totalRegions===1?'':'s'} in your ${tLabel}, and ${totalGrapes} grape${totalGrapes===1?'':'s'}`} body={summary}/>
                  <div style={{fontSize:12,fontWeight:600,color:T.mid,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase',marginBottom:10}}>How your choices are changing</div>
                  <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.45,margin:'-4px 0 12px'}}>Bottles over time; a lit bar is a period with your first taste of a region.</div>
                  <div style={{display:'flex',gap:4,alignItems:'flex-end',height:72,marginBottom:6}}>
                    {J.map((b,i)=>(
                      <div key={i} style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',gap:3,height:'100%',justifyContent:'flex-end'}}>
                        <span style={{fontSize:13,fontWeight:500,color:T.ink,fontFamily:C.P}}>{b.count}</span>
                        <div style={{width:'70%',height:`${Math.max(8,Math.round(b.count/maxN*100))}%`,background:b.newRegions.length?T.lift(t.col):T.line}}/>
                      </div>
                    ))}
                  </div>
                  <div style={{display:'flex',gap:4}}>
                    {J.map((b,i)=>(
                      <div key={i} style={{flex:1,textAlign:'center'}}>
                        <span style={{fontSize:12,color:T.mid,fontFamily:C.P}}>{b.label}</span>
                        <div style={{fontSize:12,fontWeight:600,color:b.newRegions.length?T.green:T.mid,fontFamily:C.P,opacity:b.newRegions.length?1:0.6}}>{b.newRegions.length?`+${b.newRegions.length} new`:'—'}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:10,lineHeight:1.5}}>
                    {totalRegions<6?'Every new region teaches your palate something: Explore Next has ideas.':'That breadth is what makes your ratings meaningful: you know what you like because you have tried the alternatives.'}
                  </div>
                </div>
              )}
            </>
          );
        })()}
    </>,
    history:<>
        <CSH label="Your History" visual={t.places&&t.places.list.length?<div style={{display:"flex",gap:2}}>{t.places.list.slice(0,3).map(x=><Flag key={x.name} region={x.name} size={22}/>)}</div>:null} cKey="history" collapsed={collapsed} toggle={toggle} summary={`You've scanned ${t.wines.length} ${tLabel} across ${tCountries} countr${tCountries!==1?'ies':'y'}${tAvgScore?`, rating them ${tAvgScore} on average`:''}.`}/>
        {/* ── History: one card in the same style as the sections above ── */}
        {!collapsed.history&&(()=>{
          const stats=[
            {label:`${t.label} scanned`,  val:t.wines.length},
            {label:'Average rating',       val:tAvgScore||'—', note:tAvgScore?ParkerScale.label(tAvgScore):null, col:tAvgScore?T.lift(scoreCol(tAvgScore)):null},
            {label:'Countries',           val:tCountries||'—'},
            {label:'Blind Call accuracy', val:t.blindCall?`${t.blindCall.accuracy}%`:'—', note:t.blindCall?`${t.blindCall.played} played`:'Play after a scan'},
          ];
          return(
            <div data-testid="dna-history">
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr'}}>
                {stats.map((x,i)=>(
                  <div key={x.label} style={{padding:'12px 0',paddingLeft:i%2?14:0,borderLeft:i%2?`1px solid ${T.line}`:'none',borderBottom:i<2?`1px solid ${T.line}`:'none'}}>
                    <div style={{fontSize:'38px',fontWeight:200,letterSpacing:'-0.03em',color:x.val==='—'?T.mid:T.ink,fontFamily:C.P,lineHeight:1}}>{x.val}</div>
                    <div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:4}}>{x.label}</div>
                    {x.note&&<div style={{fontSize:12,color:T.mid,fontFamily:C.P,opacity:0.75,marginTop:1}}>{x.note}</div>}
                  </div>
                ))}
              </div>
              <div style={{marginTop:12}}><DnaPlaces t={t} nav={nav}/></div>
              {tAvgPrice>0&&(
                <div style={{display:'flex',alignItems:'baseline',gap:8,padding:'10px 0',borderTop:`1px solid ${T.line}`}}>
                  <span style={{fontSize:15,color:T.ink,fontFamily:C.P,flex:1}}>Average price</span>
                  <span style={{fontSize:15,fontWeight:800,color:T.ink,fontFamily:C.P}}>{_cbase}{Math.round(tAvgPrice*_cfx)}</span>
                  <span style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{_ccode} per bottle, est.</span>
                </div>
              )}
              {t.topWines.length>0&&(
                <>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',marginTop:10,marginBottom:6}}>
                    <span style={sub}>Top {t.label}</span>
                    <span onClick={()=>{ try{ Handoff.myWinesView.set({type:t.key,sort:'rating'}); }catch(e){} nav('mywines'); }} style={{fontSize:13,fontWeight:600,color:t.col,fontFamily:C.P,cursor:'pointer'}}>See all →</span>
                  </div>
                  {t.topWines.map((w,i)=>(
                    <div key={i} onClick={()=>{
                      Handoff.openWine({demo:false,wine:w,confidence:0.9,existingRating:w.rating||0});
                      nav('detail');
                    }} style={{display:'flex',alignItems:'center',gap:10,padding:'8px 0',borderTop:`1px solid ${T.line}`,cursor:'pointer'}}>
                      <span style={{fontSize:13,fontWeight:700,color:T.mid,fontFamily:C.P,width:22,flexShrink:0}}>#{i+1}</span>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{WineDNA.shownName(w)}</div>
                        <div style={{fontSize:13,color:T.mid,fontFamily:C.P,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{[w.region,w.vintage?String(w.vintage):null,ParkerScale.label(w.rating)].filter(Boolean).join(' · ')}</div>
                      </div>
                      <RatingDot n={w.rating} size={32}/>
                    </div>
                  ))}
                </>
              )}
            </div>
          );
        })()}
    </>,
  };
  const cell=x=><div style={{display:'flex',flexDirection:'column',gap:12,minWidth:0}}>{x}</div>;
  // Which sections show for this type, so the iPad pairs only those (no empty half beside one).
  // How much they see (DetailLevel): Simple is the useful rows (Buy again, Explore Next, the
  // script, History) and a line on their best value; More adds Journey and How Well We Know You;
  // Everything the full Value.
  const shown={written:ContentEngine.forType(t.key,allWines).length>0,knows:more&&t.scored.length>0,house:t.house.length>0,
    value:all?!!t.value:!!(t.value&&t.value.bestValue.length),
    explore:t.explore.picks.length>0,journey:more&&t.journey.length>=2,history:true};
  Object.keys(S).forEach(k=>{ if(!shown[k]) S[k]=null; });
  const FULL={knows:1,explore:1};
  const tablet=[];
  { let half=null; const flush=()=>{ if(half){ tablet.push(<React.Fragment key={half}>{S[half]}</React.Fragment>); half=null; } };
    // On an iPad Journey sits beside Value, so the script and history stay side by side.
    ['written','house','value','journey','explore','knows','history'].filter(k=>shown[k]).forEach(k=>{
      if(FULL[k]){ flush(); tablet.push(<React.Fragment key={k}>{S[k]}</React.Fragment>); return; }
      if(half){ tablet.push(<WideColumns key={half+k}>{cell(S[half])}{cell(S[k])}</WideColumns>); half=null; } else half=k; });
    flush(); }
  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>

      {/* Header: the stage glows in the colour of the type on show, as the story glows in the wine's. */}
      <div style={{background:`radial-gradient(ellipse at 50% -20%, ${_alpha(t.col,T.dark?0.42:0.14)}, transparent 70%) ${T.dark?T.bg:C.white}`,padding:'14px 20px 12px',borderBottom:`1px solid ${T.line}`,flexShrink:0,transition:'background .4s'}}>
        <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:4}}>
          <div onClick={back} style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',flexShrink:0}}>
            <Icon n="back" sz={16} col={T.ink}/>
          </div>
          <div style={{fontSize:22,fontWeight:800,color:T.ink,fontFamily:C.P,letterSpacing:'-0.3px'}}>WineDNA</div>
        </div>
        <div style={{display:'flex',alignItems:'center',gap:8,marginLeft:46}}>
          <span style={{fontSize:15,color:T.mid,fontFamily:C.P}}>{allWines.length} bottle{allWines.length!==1?'s':''} scanned · {allWines.filter(w=>w.rating>0).length} rated</span>
        </div>
      </div>

      <div style={{flex:1,overflowY:'auto'}}>
      <div style={{padding:'14px 20px',display:'flex',flexDirection:'column',gap:12}} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>

        {/* First visits: what WineDNA is, until they've read it once. */}
        {!welcomed&&<div data-testid="dna-welcome" style={{background:T.crSoft,border:`1px solid ${_alpha(T.lift(C.cr),0.4)}`,borderRadius:16,padding:'14px 16px',display:'flex',flexDirection:'column',gap:6}}>
          <div style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P}}>What is WineDNA?</div>
          <div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>Every bottle you rate teaches us your taste. This page shows what the wines you love have in common, so you can pick the next one with confidence. Tap any picture to see what it means.</div>
          <div role="button" onClick={()=>{ Flags.markDnaWelcomeSeen(); setWelcomed(true); }} style={{alignSelf:'flex-start',fontSize:14,fontWeight:700,color:T.lift(C.cr),fontFamily:C.P,cursor:'pointer',marginTop:2}}>Got it</div>
        </div>}
        <SH label="Your WineDNA"/>
        {/* ── Synthesis Card ── */}
        {/* No card round the tab (Carey, 26 Dec 2026: the box crammed the scales in and wasted the screen's width). */}
        <div data-testid="dna-body">

          <div style={{padding:'14px 0 16px',display:'flex',flexDirection:'column',gap:12}}>

            {/* The types as one picker (Carey, 26 Dec 2026: a fifth type at 1% took a whole second row to itself):
                a bar split by share, each part in its type's colour, then one row of the types they can open: the base
                four always (dimmed until scanned), Orange, Dessert and Fortified once scanned. Up to four share the
                width; from five the row scrolls sideways, the chosen one kept in view. A share under 1% says "<1%". */}
            <div data-testid="dna-types">
              <div aria-hidden="true" style={{height:6,display:'flex',gap:2}}>
                {typeStats.filter(ts=>ts.wines.length>0).map(ts=><div key={ts.key} style={{flex:`${Math.max(ts.wines.length,0.0001)} 0 3px`,background:T.lift(ts.col),opacity:ts.key===t.key?1:0.4}}/>)}
              </div>
              <div role="tablist" aria-label="Wine types" className="dna-shelf" style={{display:'flex',overflowX:visibleIdxs.length>4?'auto':'visible',scrollbarWidth:'none',WebkitOverflowScrolling:'touch',borderBottom:`1px solid ${T.line}`,margin:visibleIdxs.length>4?'10px -16px 0':'10px 0 0',padding:visibleIdxs.length>4?'0 16px':0}}>
                {visibleIdxs.map(i=>{ const tp=_TYPES[i], c=T.lift(tp.col), on=i===typeIdx, has=typeStats[i].wines.length>0, pct=typeStats[i].pct;
                  return <div key={i} role="tab" aria-selected={on} tabIndex={0} data-testid={'dna-type-'+tp.key} ref={on?(el=>{ if(el&&visibleIdxs.length>4&&el.scrollIntoView){ try{ el.scrollIntoView({block:'nearest',inline:'nearest'}); }catch(e){} } }):undefined}
                    onClick={()=>pickType(i)} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); pickType(i); } }}
                    style={{flex:visibleIdxs.length>4?'0 0 auto':'1 1 0',minWidth:visibleIdxs.length>4?58:0,padding:visibleIdxs.length>4?'2px 16px 9px 2px':'2px 4px 9px',cursor:'pointer',opacity:has?1:0.45,boxShadow:on?`inset 0 -3px 0 ${c}`:'none',boxSizing:'border-box'}}>
                    <div style={{fontSize:'22px',fontWeight:on?300:200,color:on?T.ink:T.mid,fontFamily:C.P,lineHeight:1.05,letterSpacing:'-0.02em'}}>{has&&pct<1?'<1':pct}<span style={{fontSize:'12px',fontWeight:400,marginLeft:1}}>%</span></div>
                    <div style={{display:'flex',alignItems:'center',gap:5,marginTop:3}}>
                      <span aria-hidden="true" style={{width:7,height:7,borderRadius:4,background:c,flexShrink:0}}/>
                      <span style={{fontSize:'12px',fontWeight:on?600:500,letterSpacing:'0.06em',textTransform:'uppercase',color:on?T.ink:T.mid,fontFamily:C.P,whiteSpace:'nowrap'}}>{tp.tab}</span>
                    </div>
                  </div>; })}
              </div>
            </div>

            {t.wines.length===0?(
              <div style={{textAlign:'center',padding:'8px 0'}}>
                <div style={{fontSize:15,color:T.mid,fontFamily:C.P,fontStyle:'italic',lineHeight:1.6}}>No {tLabel} scanned yet.</div>
                <Btn primary small onClick={()=>nav('camera')} style={{background:t.col,boxShadow:`0 3px 12px ${t.col}40`,marginTop:10}}>Scan a Bottle</Btn>
              </div>
            ):(
              <>
                <DnaTitle t={t} basisLine={basisLine}/>
                <div data-testid="dna-intro" style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5,marginTop:-4}}>Your taste, worked out from the {WineDNA.noun(t.key,t.wines.length)} you've scanned and rated. The more you rate, the sharper it gets.</div>
                {/* Your rules, then the portrait (DetailLevel): the decision first, the pictures, the written summary one tap away. */}
                {/* Their year in wine as a picture to share (Wrapped): here all year once there's a card. */}
                {Wrapped.ready()&&<div role="button" tabIndex={0} data-testid="dna-wrapped-link" onClick={()=>nav('wrapped')} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); nav('wrapped'); } }}
                  style={{fontSize:14,fontWeight:700,color:T.lift(C.cr),fontFamily:C.P,cursor:'pointer',marginTop:-4}}>Share your {Wrapped.year()} in wine →</div>}
                {TasteMonth.months(allWines).length>0&&<div role="button" data-testid="dna-month-link" onClick={()=>nav('month')} style={{fontSize:14,color:T.lift(C.cr),fontFamily:C.P,cursor:'pointer',marginTop:-4}}>Your {TasteMonth.name(TasteMonth.months(allWines)[0],false)} taste report →</div>}
                {(thin=>thin&&<div data-testid="dna-thin" style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginTop:-6}}>{thin}</div>)(WineDNA.thin(t))}
                {/* The three views as one bordered control that stays at the top as the page scrolls (Carey, 26 Dec 2026:
                    as plain words on a hairline they blended into the page and people didn't know they were there). */}
                {!allViews&&<div role="tablist" aria-label="WineDNA views" data-testid="dna-views" style={{position:'sticky',top:0,zIndex:45,display:'flex',background:T.bg,border:`1px solid ${T.dark?'rgba(255,255,255,0.42)':'rgba(26,20,22,0.45)'}`,margin:'4px 0 2px'}}>
                  {DNA_VIEWS.map(([k,lab],i)=>{ const on=view===k, c=T.lift(t.col); return <div key={k} role="tab" aria-selected={on} tabIndex={0} data-testid={'dna-view-'+k} onClick={()=>{ Motion.tick('light'); setView(k); }} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); setView(k); } }}
                    style={{flex:1,textAlign:'center',padding:'12px 2px 11px',cursor:'pointer',fontSize:'12px',fontWeight:on?600:500,letterSpacing:'0.06em',textTransform:'uppercase',fontFamily:C.P,color:T.ink,opacity:on?1:0.72,background:on?_alpha(c,T.dark?0.34:0.16):'transparent',boxShadow:on?`inset 0 -3px 0 ${c}`:'none',borderLeft:i?`1px solid ${T.dark?'rgba(255,255,255,0.25)':'rgba(26,20,22,0.25)'}`:'none',whiteSpace:'nowrap'}}>{lab}</div>; })}
                </div>}
                {/* Every section folds to one line under its header (CSH), remembered on the phone (Device.dnaCollapsed). */}
                {inView('rules')&&(()=>{ const rules=WineDNA.rules(t,t.explore); return rules.length>0&&<>
                  <CSH label="Next time you're buying" cKey="rules" collapsed={collapsed} toggle={toggle} summary={rules.map(r=>r.lead).join(' · ')}/>
                  {!collapsed.rules&&<DnaRules t={t} nav={nav} onExplore={()=>openSection('explore')} bare/>}
                </>; })()}
                {inView('portrait')&&<CSH label="Your portrait" cKey="portrait" collapsed={collapsed} toggle={toggle}
                  summary={t.axes.filter(t.showAxis).filter(k=>t.avg[k]!=null).map(k=>(WineDNA.STEPS[k]||[])[WineDNA.stepAt(Math.max(0,Math.min(1,t.avg[k])))]||WineDNA.everyday(k,t.avg[k])).join(' · ')}/>}
                {inView('portrait')&&!collapsed.portrait&&<>
                  <DnaTasteTiles t={t} nav={nav}/>
                  {/* The portrait is what they choose; how well they taste these traits is Mastery's palate. */}
                  <div role="button" tabIndex={0} data-testid="dna-palate-link" onClick={()=>{ Handoff.masterySection.set('palate'); isPro?nav('mastery-map'):showPro('mastery-map'); }} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); Handoff.masterySection.set('palate'); isPro?nav('mastery-map'):showPro('mastery-map'); } }}
                    style={{display:'flex',alignItems:'center',gap:8,fontSize:13,color:T.mid,fontFamily:C.P,cursor:'pointer',marginTop:-4}}>
                    <span style={{flex:1}}>The wines you choose. How well you can taste these is your palate.</span>
                    <span style={{color:T.lift(C.cr),fontWeight:700,whiteSpace:'nowrap'}}>Your palate →</span>
                  </div>
                </>}
                {/* The sommelier script itself, here under the portrait it's written from (Home's link lands on it). */}
        {inView('scripts')&&t.wines.length>0&&<CSH label="What to say to a sommelier" cKey="scripts" collapsed={collapsed} toggle={toggle} summary={genScripts[t.key]?`Your ${tLabel} sommelier script is ready to use at your next dinner. "${genScripts[t.key].replace(/^"|"$/g,'').slice(0,90)}${genScripts[t.key].length>92?'…':''}"`:`What to say to a sommelier about the ${tLabel} you like.`}/>}
        {/* ── Sommelier Script ── */}
        {inView('scripts')&&t.wines.length>0&&!collapsed.scripts&&(
          <div data-testid="script-card">
            {/* What to say, as words to read out (Carey, 27 Dec 2026: the boxed card with small pills read as a form):
                two bordered controls like the view tabs above (where it's for, how long), then the script itself
                large and upright under an opening quotation mark in the type's colour. Where it's for changes only
                the amount (SommelierScript.fill), so switching costs no call. */}
            {(()=>{ const c=T.lift(t.col), edge=T.dark?'rgba(255,255,255,0.32)':'rgba(26,20,22,0.35)';
              const cell=(on,i)=>({padding:'9px 8px',cursor:'pointer',fontSize:'12px',fontWeight:on?600:500,letterSpacing:'0.04em',textTransform:'uppercase',fontFamily:C.P,color:T.ink,opacity:on?1:0.7,background:on?_alpha(c,T.dark?0.3:0.14):'transparent',boxShadow:on?`inset 0 -2px 0 ${c}`:'none',borderLeft:i?`1px solid ${edge}`:'none',whiteSpace:'nowrap'});
              return <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,flexWrap:'wrap',marginBottom:16}}>
                <div role="tablist" aria-label="Where you'll use it" data-testid="script-place" style={{display:'flex',border:`1px solid ${edge}`}}>
                  {[['list','At a restaurant'],['shop','In a shop']].map(([k,lab],i)=>{ const on=scriptPlace===k;
                    return <div key={k} role="tab" aria-selected={on} tabIndex={0} data-place={k}
                      onClick={()=>{ setScriptPlace(k); Settings.setScriptPlace(k); }}
                      onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); setScriptPlace(k); Settings.setScriptPlace(k); } }}
                      style={cell(on,i)}>{lab}</div>; })}
                </div>
                {!generatingScript&&<div data-testid="script-length" style={{display:'flex',border:`1px solid ${edge}`}}>
                  {['short','long'].map((len,i)=>(
                    <div key={len} role="button" aria-pressed={scriptLength===len} onClick={()=>{ if(len===scriptLength) return; /* the one already showing: clearing it would leave the card on Writing…, since nothing asks for it again */ setScriptLength(len);Settings.setScriptLength(len);setGenScripts(s=>{const n={...s};delete n[t.key];return n;});}} style={cell(scriptLength===len,i)}>{len.charAt(0).toUpperCase()+len.slice(1)}</div>
                  ))}
                </div>}
              </div>; })()}
            {generatingScript===t.key?(
              <div style={{display:'flex',alignItems:'center',gap:8}}>
                <div style={{width:14,height:14,borderRadius:7,border:`2px solid ${T.line}`,borderTopColor:t.col,animation:'dnaSpin .8s linear infinite',flexShrink:0}}/>
                <span style={{fontSize:15,color:T.mid,fontFamily:C.P}}>Writing what to say…</span>
              </div>
            ):(
              <>
                {genScripts[t.key]?<div data-testid="script-text" style={{marginBottom:12}}>
                    <div aria-hidden="true" style={{fontSize:'64px',fontWeight:200,lineHeight:0.7,height:30,color:T.lift(t.col),fontFamily:C.P}}>“</div>
                    <div style={{fontSize:19,fontWeight:300,color:T.ink,fontFamily:C.P,lineHeight:1.5,textWrap:'pretty'}}>{String(genScripts[t.key]).replace(/^["“]|["”]$/g,'')}</div>
                  </div>
                  :scriptErr[t.key]?<div data-testid="script-error" style={{display:'flex',flexDirection:'column',gap:10,alignItems:'flex-start'}}>
                    <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>We couldn't write your script just now.</div>
                    <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.4}}>{scriptErr[t.key]}</div>
                    <Btn primary small style={{background:t.col}} onClick={()=>setScriptTry(n=>n+1)}>Try again</Btn>
                  </div>
                  :<div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.65}}>Writing what to say…</div>}
                {genScripts[t.key]&&(s=>s?<div data-testid="script-spend-note" style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginBottom:10}}>{s.note}</div>:null)(SommelierScript.spend(t.wines,Regional.current(),scriptPlace))}
                {genScripts[t.key]&&(
                  <Btn primary small style={{background:t.col,boxShadow:`0 3px 12px ${t.col}40`,marginTop:4}} onClick={()=>{
                    try{navigator.clipboard.writeText((genScripts[t.key]||'').replace(/"/g,''));setCopied(t.key);setTimeout(()=>setCopied(null),2000);}catch(e){}
                  }}>{copied===t.key?'✓ Copied':'Copy Script'}</Btn>
                )}
              </>
            )}
          </div>
        )}

                {inView('flavours')&&<DnaFlavourPills t={t}/>}
                {inView('moves')&&DetailLevel.at('more')&&t.loves&&t.loves.ready&&(t.loves.up.length||t.loves.down.length)>0&&<>
                  <CSH label="Why you rate what you rate" cKey="moves" collapsed={collapsed} toggle={toggle}
                    summary={(P=>P?[`Your average: ${P.usual}`,...P.named.slice(0,3).map(x=>`${x.name} ${x.lift>0?'+':'−'}${Math.abs(Math.round(x.lift))||1}`)].join(' · '):'')(WineDNA.patterns(t))}/>
                  {!collapsed.moves&&<DnaMoves t={t}/>}
                </>}
                {inView('words')&&(genSummaries[t.key]||generatingSummary===t.key)&&<DnaReadMore label="Read your WineDNA in words">
                {generatingSummary===t.key&&!genSummaries[t.key]?(
                  <div style={{display:'flex',alignItems:'center',gap:8}}>
                    <div style={{width:14,height:14,borderRadius:7,border:`2px solid ${T.line}`,borderTopColor:t.col,animation:'dnaSpin .8s linear infinite',flexShrink:0}}/>
                    <span style={{fontSize:15,color:T.mid,fontFamily:C.P,fontStyle:'italic'}}>Reading your palate…</span>
                  </div>
                ):(()=>{
                  const raw=genSummaries[t.key];
                  let sections=null;
                  if(raw){try{sections=JSON.parse(raw.replace(/```json|```/g,'').trim());}catch(e){sections=null;}}
                  if(!sections) return raw?<p style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.68,margin:0}}>{raw}</p>:null;
                  return(
                    <div style={{display:'flex',flexDirection:'column',gap:9}}>
                      {[
                        {label:'Your Style',text:sections.style},
                        {label:'What You Love',text:sections.love},
                        {label:'What Didn’t Work',text:t.favourites.disliked.length||(t.loves.nots||[]).length?sections.miss:null},
                      ].filter(s=>s.text).map((s,i)=>(
                        <div key={i}>
                          <div style={{fontSize:12,fontWeight:700,color:t.col,letterSpacing:'0.08em',textTransform:'uppercase',fontFamily:C.P,marginBottom:2}}>{s.label}</div>
                          <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.6,textWrap:'pretty'}}>{s.text}</div>
                        </div>
                      ))}
                    </div>
                  );
                })()}
                </DnaReadMore>}
              </>
            )}
          </div>
        </div>

        {wide?<>{tablet}</>:<div data-rise="" key={allViews?'all':view} style={{display:'flex',flexDirection:'column',gap:12}}>{['written','house','value','explore','knows','journey','history'].filter(k=>inView(k)).map(k=><React.Fragment key={k}>{S[k]}</React.Fragment>)}</div>}

        {!DetailLevel.at('everything')&&<div data-testid="dna-more-later" style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.5,textAlign:'center',padding:'2px 8px'}}>
          More of your WineDNA appears here as you learn. <span role="button" onClick={()=>DetailLevel.setShowAll(true)} style={{color:T.lift(C.cr),fontWeight:700,cursor:'pointer'}}>Show all details</span>
        </div>}

        {/* App version */}
        <div style={{textAlign:'center',padding:'12px 0 4px',opacity:0.45}}>
          <span style={{fontSize:13,color:T.mid,fontFamily:C.P}}>Vinterest v{__APP_VERSION__}</span>
        </div>

        <div style={{height:8}}/>
      </div>
      </div>
      <style>{`@keyframes dnaSpin{to{transform:rotate(360deg)}} .dna-shelf::-webkit-scrollbar{display:none}`}</style>
    </div>
  );
}

Object.assign(window,{WineDNAScreen,WineIQScreen:WineDNAScreen});
