/* Vinterest Agency's screens (docs/seller.md): the visit brief for one prospect restaurant, in the Teams console's
   new look (flat black, hairline squares, Poppins 300 headlines, small spaced capitals, gold for the accent).
   Every figure and every sentence is SellerMatch's; the screens only draw it. Any bottle, anywhere, opens its wine
   card (SellerWineCard) through `open(id)`. */
const _S_FLAT={..._DECK_DARK,flat:true,bg:'#000'};
const _sAcc=()=>TeamBrand.GOLD;
const _sLine='rgba(255,255,255,0.09)';
const _sCaps={fontFamily:C.P,fontWeight:500,textTransform:'uppercase',letterSpacing:'0.1em',fontSize:'12px'};
/* The fit score's colour: brilliant green at 100, through yellow in the middle, to bright red at 0. On the white
   cheat sheet the same hue, darker, so it reads on paper. */
const _sFit=(score,paper)=>`hsl(${Math.round(Math.max(0,Math.min(100,score))*1.25)},${paper?'78%':'92%'},${paper?'33%':'54%'})`;
/* What a line rests on: the restaurant's own list, the agency's product sheet, Vinterest's checked grape and region
   notes, or an estimate of ours. */
const _S_BASIS={list:{label:'Their list',col:'#FFFFFF'},sheet:{label:'Product sheet',col:'#D4A84B'},guide:{label:'Vinterest guide',col:'#9CC9F5'},estimate:{label:'Our estimate',col:'#8C8C92'},web:{label:'Found online',col:'#7FD1AE'}};
const _sTypeCol=(T,type)=>T.lift(_TYPE_COLORS[{rosé:'rose',sweet:'dessert'}[type]||type]||_TYPE_COLORS.red);
const _sRule=(T,type)=>({boxShadow:`inset 3px 0 0 ${_sTypeCol(T,type)}`});
const _sChev=(shut,col)=><svg width="11" height="11" viewBox="0 0 10 10" style={{flexShrink:0,transform:shut?'rotate(-90deg)':'none',transition:'transform .15s'}}><path d="M1.5 3.2 5 6.8l3.5-3.6" fill="none" stroke={col} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>;
/* A titled card. With `fold` it folds to its title and one line of what's in it (`summary`). */
/* A section that folds to its title and a line of what's in it, remembered on the device (SellerFold). */
function _sFold(key,def){ const [shut,set]=React.useState(()=>SellerFold.shut(key,def)); return [shut,v=>{ const n=typeof v==='function'?v(shut):v; SellerFold.set(key,n); set(n); }]; }
function _SFoldTitle({shut,toggle,col,children}){ return <div role="button" tabIndex={0} data-testid="seller-section-fold" aria-expanded={!shut} onClick={()=>toggle(!shut)} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); toggle(!shut); } }} style={{display:'inline-flex',alignItems:'center',gap:8,cursor:'pointer',..._sCaps,color:col}}>{_sChev(shut,col)}{children}</div>; }
function _SFoldLine({toggle,children}){ const T=useTheme(); return <div role="button" data-testid="seller-section-summary" onClick={()=>toggle(false)} style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.45,marginTop:6,marginLeft:19,cursor:'pointer'}}>{children}</div>; }
function _SCard({title,right,children,testid,feat,style,id,fold,summary,startShut}){ const T=useTheme(), acc=_sAcc(), [shut,setShut]=_sFold('card-'+(testid||title||''),!!startShut);
  return <div id={id} data-testid={testid} style={{border:`1px solid ${feat?_alpha(acc,0.4):_sLine}`,background:feat?_alpha(acc,0.06):'rgba(255,255,255,0.025)',padding:'18px 20px',minWidth:0,...style}}>
    {(title||right)&&<div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:12,marginBottom:shut?0:12}}>
      {fold?<div role="button" tabIndex={0} data-testid="seller-fold" aria-expanded={!shut} onClick={()=>setShut(v=>!v)} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); setShut(v=>!v); } }} style={{display:'flex',alignItems:'center',gap:8,cursor:'pointer',..._sCaps,color:feat?acc:T.mid}}>{_sChev(shut,feat?acc:T.mid)}{title}</div>:<div style={{..._sCaps,color:feat?acc:T.mid}}>{title}</div>}
      {right&&!shut&&<div style={{fontSize:13,fontFamily:C.P,color:T.mid}}>{right}</div>}</div>}
    {shut?summary&&<div role="button" onClick={()=>setShut(false)} style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.45,marginTop:6,marginLeft:19,cursor:'pointer'}}>{summary}</div>:children}</div>; }
function _SBasis({b}){ const x=_S_BASIS[b]; if(!x) return null; return <span data-cap title={x.label} style={{display:'inline-flex',alignItems:'center',gap:5,..._sCaps,fontSize:'10px',color:'rgba(255,255,255,0.5)',whiteSpace:'nowrap'}}><span style={{width:6,height:6,background:x.col,flexShrink:0}}/>{x.label}</span>; }
/* A wine's critics' scores and awards, one line each: the score large, who gave it, and where we have it from. One
   found online links the page it was found on, since a rep should check it before quoting it. */
function _SAcclaim({item}){ const T=useTheme(), acc=_sAcc(), xs=SellerAcclaim.of(item); if(!xs.length) return null;
  return <div data-testid="seller-acclaim" style={{display:'flex',flexDirection:'column',gap:8}}>{xs.map((x,k)=><div key={k} data-testid="seller-acclaim-line" style={{display:'flex',gap:'4px 12px',alignItems:'baseline',flexWrap:'wrap'}}>
    {x.points&&<span style={{fontSize:18,fontFamily:C.P,fontWeight:500,color:acc}}>{x.points}</span>}
    <span style={{fontSize:14,fontFamily:C.P,color:T.ink,lineHeight:1.45}}>{x.points?x.by+(x.year?' '+x.year:''):SellerAcclaim.line(x)}</span>
    <_SBasis b={x.basis}/>
    {x.url&&<a data-testid="seller-acclaim-source" href={x.url} target="_blank" rel="noopener noreferrer" style={{fontSize:13,fontFamily:C.P,color:T.mid,textDecoration:'underline'}}>Check the source</a>}</div>)}</div>; }
function _SLegend(){ return <div data-testid="seller-legend" style={{display:'flex',gap:'6px 18px',flexWrap:'wrap'}}>{Object.keys(_S_BASIS).map(k=><_SBasis key={k} b={k}/>)}</div>; }
/* The fit score. Given onTap it is the way in to how the score was reached (a phone has no room to keep the
   working open, so the score itself opens it in place): a button that says Why under the number. */
function _SScore({f,small,onTap,on}){ const T=useTheme(), s=small?(onTap?54:46):68, key=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); onTap(); } };
  // A prospect a rep loaded has two scores, each its own: the bottle list and by the glass (a dash where it can't be poured).
  const two=!!f.v2, box=(n,cap,testid)=>{ const col=n==null?T.mid:_sFit(n); return <div data-testid={testid} data-score={n==null?'':n} style={{width:s,height:s,flexShrink:0,border:`1px solid ${n==null?_sLine:col}`,background:n==null?'transparent':col.replace('hsl','hsla').replace(')',on?',0.24)':',0.12)'),display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:small?2:3}}>
    <span style={{fontSize:small?'19px':'27px',fontWeight:500,fontFamily:C.P,color:col,lineHeight:1}}>{n==null?'–':n}</span>{cap&&<span style={{..._sCaps,fontSize:'9px',letterSpacing:'.08em',color:n==null?T.mid:T.ink2}}>{cap}</span>}</div>; };
  const label=two?`Bottle list fit ${f.list} out of 100. By the glass ${f.btg?f.btg.score+' out of 100':'not a pour here'}.`:`Fit ${f.score} out of 100: ${f.word}`;
  return <div data-testid="seller-score" data-score={f.score} aria-label={onTap?`${label} ${on?'Hide':'Show'} how it scores`:label} {...(onTap?{role:'button',tabIndex:0,'aria-expanded':!!on,onClick:onTap,onKeyDown:key}:{})} style={{display:'flex',flexDirection:'column',alignItems:'center',gap:8,flexShrink:0,cursor:onTap?'pointer':'default'}}>
    <div style={{display:'flex',gap:4}}>{two?<>{box(f.list,'List','seller-score-list')}{box(f.btg?f.btg.score:null,'Glass','seller-score-glass')}</>:box(f.score,onTap?null:small?null:'Fit')}</div>
    {/* In the flow under the boxes, never laid over the line below them (Carey, 10 Dec 2026: it was too tight). */}
    {onTap&&<span data-testid="seller-score-why" style={{..._sCaps,fontSize:'10px',color:T.ink2,lineHeight:1}}>{on?'Hide ▴':'Why ▾'}</span>}</div>; }
/* A buying profile as a point on a range: five named stops on a hairline that warms from copper to gold, lit up to a
   glowing marker that can sit between two. It is a place, never a grade, so nothing here runs red to green. Where the
   program buys across several strategies (`mix`), each stop shows its share. */
function _SProfileBar({title,stops,at,mix,words,by,testid,phone,wordsId,kind}){ const T=useTheme(), last=stops.length-1, pc=Math.max(0,Math.min(100,at/last*100)), near=Math.round(at), short=l=>SellerDNA.short(l);
  const hue=(x,a)=>`hsla(${Math.round(20+x*24)},${Math.round(56+x*34)}%,${Math.round(42+x*24)}%,${a==null?1:a})`, here=hue(pc/100), all=`linear-gradient(90deg, ${hue(0)}, ${hue(0.5)}, ${hue(1)})`, top=mix?Math.max(...mix):0;
  return <div data-testid={testid} data-at={at.toFixed(2)} role="img" aria-label={`${title}: ${words}`} style={{minWidth:0}}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:10}}><span data-cap style={{..._sCaps,fontSize:'10px',color:T.mid}}>{title}</span>{by&&<span style={{fontSize:'11px',fontFamily:C.P,color:T.mid}}>{by}</span>}</div>
    <div data-testid={wordsId} data-kind={kind} style={{fontSize:phone?'15px':'17px',fontWeight:500,fontFamily:C.P,color:'#fff',lineHeight:1.25,marginTop:4,backgroundImage:all,WebkitBackgroundClip:'text',backgroundClip:'text',WebkitTextFillColor:'transparent'}}>{words}</div>
    <div style={{position:'relative',height:34,margin:'2px 9px 0'}}>
      <div style={{position:'absolute',left:0,right:0,top:17,height:3,marginTop:-1.5,borderRadius:3,background:all,opacity:0.22}}/>
      {!mix&&<div style={{position:'absolute',left:0,width:`${pc}%`,top:17,height:3,marginTop:-1.5,borderRadius:3,background:`linear-gradient(90deg, ${hue(0)}, ${here})`,boxShadow:`0 0 14px ${hue(pc/100,0.8)}`}}/>}
      {stops.map((st,k)=>{ const x=k/last, sh=mix?mix[k]:0, lit=mix?sh>=0.2:x*100<=pc+0.5, d=mix?6+Math.round(14*(top?sh/top:0)):lit?7:5;
        return <span key={st[0]} aria-hidden="true" style={{position:'absolute',left:`${x*100}%`,top:17,width:d,height:d,borderRadius:'50%',transform:'translate(-50%,-50%)',background:mix?hue(x,0.35+0.65*(top?sh/top:0)):lit?hue(x):'#0b0b0b',border:!mix&&!lit?'1px solid rgba(255,255,255,0.3)':'none',boxShadow:mix&&lit?`0 0 0 4px ${hue(x,0.16)}, 0 0 18px ${hue(x,0.75)}`:'none'}}/>; })}
      {!mix&&<><span aria-hidden="true" style={{position:'absolute',left:`${pc}%`,top:17,width:38,height:38,borderRadius:'50%',transform:'translate(-50%,-50%)',background:`radial-gradient(circle, ${hue(pc/100,0.5)} 0%, transparent 66%)`}}/>
        <span data-testid={testid&&testid+'-at'} aria-hidden="true" style={{position:'absolute',left:`${pc}%`,top:17,width:16,height:16,borderRadius:'50%',transform:'translate(-50%,-50%)',background:`radial-gradient(circle at 35% 30%, #fff 0%, #fff 38%, ${here} 100%)`,boxShadow:`0 0 0 2px #0b0b0b, 0 0 0 3.5px ${here}, 0 0 20px ${here}`}}/></>}</div>
    <div style={{display:'grid',gridTemplateColumns:`repeat(${stops.length},minmax(0,1fr))`,gap:4,marginTop:2}}>{stops.map((st,k)=>{ const on=mix?mix[k]>=0.2:k===near, a=k===0?'left':k===last?'right':'center';
      return <div key={st[0]} style={{textAlign:a,minWidth:0}}><div style={{fontSize:phone?'10px':'11px',fontFamily:C.P,lineHeight:1.25,color:on?T.ink:T.mid,fontWeight:on?500:400}}>{short(st[1])}</div>
        {mix&&<div style={{fontSize:'11px',fontFamily:C.P,fontWeight:on?500:400,color:on?hue(k/last):T.mid,marginTop:2}}>{Math.round(mix[k]*100)}%</div>}</div>; })}</div></div>; }
/* The two profiles side by side: how the bottle list buys, and how the glass program buys. */
function _SProfiles({phone,style}){ const P=SellerDNA.profile(), B=SellerDNA.btg(), by={rep:'Your pick',vinny:'Vinny’s read',figures:'From the list, an estimate'};
  return <div data-testid="seller-profiles" style={{display:'grid',gridTemplateColumns:phone||!B?'1fr':'repeat(2,minmax(0,1fr))',gap:phone?22:'18px 40px',...style}}>
    <_SProfileBar testid="seller-profile-list" wordsId="seller-dna-kind" kind={P.id} title="Bottle list" stops={SellerDNA.KINDS} at={P.at} mix={P.second&&P.second.by!=='blend'?P.mix:undefined} words={P.words} by={by[P.by]+(P.second&&P.second.by!=='blend'?` · secondary: ${{rep:'your pick',vinny:'Vinny’s read',figures:'an estimate'}[P.second.by]}`:'')} phone={phone}/>
    {B&&<_SProfileBar testid="seller-profile-glass" title={`By the glass · ${B.n} pours`} wordsId="seller-dna-btg" stops={SellerDNA.BTG} at={B.at} mix={B.mix} words={B.words} by={by[B.by]} phone={phone}/>}
    <_SProfileKey P={P} B={B} phone={phone}/></div>; }
/* What the profiles mean and how they're worked out (Carey, 11 Dec 2026): closed under the bars until asked, each
   category in a sentence, the one this restaurant sits at marked, then the working. Text from SellerDNA.MEANS. */
function _SProfileKey({P,B,phone}){ const T=useTheme(), [open,setOpen]=React.useState(false), D=SellerDNA;
  const row=(id,label,text,on,share)=><div key={id} data-testid="seller-key-row" data-on={on?'1':'0'} style={{padding:'7px 0 7px 10px',borderLeft:`2px solid ${on?_sAcc():'rgba(255,255,255,0.12)'}`,marginTop:6}}>
      <div style={{fontSize:14,fontFamily:C.P,fontWeight:500,color:on?T.ink:T.ink2}}>{label}{share!=null&&<span style={{fontWeight:400,color:T.mid}}> · {share}%</span>}{on&&<span data-cap style={{..._sCaps,fontSize:'10px',color:_sAcc(),marginLeft:8}}>Here</span>}</div>
      <div style={{fontSize:13,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginTop:2}}>{text}</div></div>;
  const how=t=><div style={{fontSize:13,fontFamily:C.P,color:T.mid,lineHeight:1.5,marginTop:10}}><span data-cap style={{..._sCaps,fontSize:'10px',color:T.mid,marginRight:6}}>How it’s worked out</span>{t}</div>;
  const head=t=><div data-cap style={{..._sCaps,color:_sAcc(),marginTop:4}}>{t}</div>;
  return <div style={{gridColumn:'1 / -1',minWidth:0}}>
    <span role="button" tabIndex={0} data-testid="seller-key-toggle" aria-expanded={open} onClick={()=>setOpen(!open)} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); setOpen(!open); } }}
      style={{..._sCaps,fontSize:'11px',color:_sAcc(),cursor:'pointer'}}>{open?'Hide what these mean ▴':'What these mean ▾'}</span>
    {open&&<div data-testid="seller-key" style={{display:'grid',gridTemplateColumns:phone||!B?'1fr':'repeat(2,minmax(0,1fr))',gap:phone?20:'14px 40px',marginTop:10}}>
      <div style={{minWidth:0}}>{head('Bottle list profiles')}{D.KINDS.map(([id,l])=>row(id,l,D.MEANS[id],id===P.id))}{how(D.HOW_LIST)}</div>
      {B&&<div style={{minWidth:0}}>{head('By the glass strategies')}{D.BTG.map(([id,l],j)=>row(id,l,D.BTG_MEANS[id],id===B.id,Math.round(B.mix[j]*100)))}{how(D.HOW_GLASS)}
        <div style={{fontSize:13,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginTop:10}}><span data-cap style={{..._sCaps,fontSize:'10px',color:T.mid,marginRight:6}}>Each pour’s purpose</span>{Object.entries(D.PURPOSE_MEANS).map(([k,t])=>`${D.PURPOSES[k][0].toUpperCase()+D.PURPOSES[k].slice(1)}: ${t}`).join('. ')}.{B.purposes.length?` Here: ${B.purposes.map(p=>`${p.n} ${p.label}${p.n>1?'s':''}`).join(', ')}.`:''}</div></div>}
    </div>}</div>; }
/* How a score was reached, on its own: the six weighed parts for the next fit, the plain ledger for the earlier one. */
function _SHow({f}){ const T=useTheme(), line={fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.6};
  if(f.v2){ const head=(t,n,testid)=><div data-testid={testid} style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:10,margin:'4px 0 6px'}}><span data-cap style={{..._sCaps,color:_sAcc()}}>{t}</span><span style={{fontSize:16,fontWeight:500,fontFamily:C.P,color:n==null?T.mid:_sFit(n)}}>{n==null?'–':n}<span style={{color:T.mid,fontWeight:400,fontSize:13}}>{n==null?'':' of 100'}</span></span></div>;
    return <div>{head('Bottle list fit',f.list,'seller-how-list')}<_SParts parts={f.parts} minus={f.minus} note={`Weighed for a ${f.profile.words} bottle list.`}/><_SPosition f={f}/><_SBottleSums f={f}/>
      <div style={{marginTop:16,paddingTop:12,borderTop:`1px solid ${_sLine}`}}>{head('By the glass fit',f.btg?f.btg.score:null,'seller-how-glass')}
        {f.btg?<><_SParts testid="seller-parts-glass" parts={f.btg.parts} minus={f.btg.minus} note={`Weighed for a ${f.btg.strategy.words} glass program.`}/><_SGlassSums f={f}/></>:<div style={{...line,color:T.mid}}>{f.noGlass?<span data-testid="seller-no-glass">{f.noGlass.stock!=null?<>Not a glass pour: a pour runs every night and needs {f.noGlass.min} cases behind it, and we have {f.noGlass.stock?`${f.noGlass.stock} in the warehouse and on the way`:'none in the warehouse or on the way'}.</>:<>Not a glass pour here: it would be about {TeamData.money(Math.round(f.noGlass.glass))} a glass, and their most expensive {f.noGlass.kind?f.noGlass.kind+' ':''}pour is {TeamData.money(Math.round(f.noGlass.top))}.</>}</span>:SellerDNA.btg()?'Not a wine for their glass list: a sweet pour or a size other than a bottle.':'They print nothing by the glass.'}</div>}</div></div>; }
  return <div>{f.reasons.map((r,k)=><div key={k} data-testid="seller-reason" style={{display:'flex',gap:'2px 10px',flexWrap:'wrap',alignItems:'baseline',padding:'6px 0',borderTop:k?`1px solid ${_sLine}`:'none'}}>
      <span style={{width:34,flexShrink:0,textAlign:'right',fontSize:14,fontFamily:C.P,fontWeight:500,color:r.pts>0?'#6FD79C':'#F58B7C'}}>{r.pts>0?'+':'−'}{Math.abs(r.pts)}</span>
      <span style={{flex:'1 1 220px',minWidth:0,...line,color:T.ink}}>{r.text}</span><span style={{marginLeft:44}}><_SBasis b={r.basis}/></span><_SNote text={r.note} indent={44}/></div>)}</div>; }
/* The working opened from a score, in place. */
function _SWhy({f}){ const T=useTheme();
  return <div data-testid="seller-why" style={{margin:'12px 0 2px',padding:'12px 12px 8px',border:`1px solid ${_sLine}`,background:'rgba(255,255,255,0.03)'}}>
    <div style={{..._sCaps,color:T.mid,marginBottom:6}}>{f.v2?'How it scores':`How it scores · ${f.score} of 100`}</div><_SHow f={f}/></div>; }
function _STag({text,tone}){ const col=tone||'#FFFFFF'; return <span data-pill style={{..._sCaps,fontSize:'11px',padding:'3px 8px',border:`1px solid ${_alpha(col,0.5)}`,background:_alpha(col,0.1),color:'#fff',whiteSpace:'nowrap'}}>{text}</span>; }
const _S_TONE={swap:'#C9A6F5',ladder:'#9CC9F5',call:'#F2B84B',glass:'#6FD79C',dish:'#F58B7C',window:'#C9A6F5',mix:'#9CC9F5',format:'#8C8C92',house:'#D4A84B'};
const _S_KIND={call:'Missing',ladder:'Price gaps',glass:'By the glass',dish:'Menu',mix:'Regions',window:'Windows',format:'Formats'};
function _STile({label,value,note,testid,col,onClick,go}){ const T=useTheme(); return <div data-testid={testid} {...(onClick?{role:'button',tabIndex:0,onClick,onKeyDown:e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); onClick(); } }}:{})} style={{border:`1px solid ${_sLine}`,padding:'13px 15px',minWidth:0,cursor:onClick?'pointer':'default'}}>
    <div style={{..._sCaps,color:T.mid}}>{label}</div><div style={{fontSize:23,fontWeight:300,fontFamily:C.P,color:col||T.ink,marginTop:5,lineHeight:1.15}}>{value}</div>{note&&<div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:4,lineHeight:1.4}}>{note}</div>}
    {go&&<div style={{..._sCaps,fontSize:'11px',color:col||_sAcc(),marginTop:8}}>{go} ↓</div>}</div>; }
const _sName=i=>SellerCatalogue.label(i)+(SellerCatalogue.format(i)?' · '+SellerCatalogue.format(i):'');
function _SWineChip({f,onClick}){ const T=useTheme(); return <span role="button" data-pill data-testid="seller-chip" onClick={onClick} style={{display:'inline-flex',alignItems:'center',gap:8,padding:'5px 10px',border:`1px solid ${_alpha(_sTypeCol(T,f.item.type),0.7)}`,fontSize:13,fontFamily:C.P,color:T.ink,cursor:'pointer',maxWidth:'100%'}}>
    <span style={{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{SellerCatalogue.short(f.item)}{SellerCatalogue.format(f.item)?' '+SellerCatalogue.format(f.item):''}</span>{!f.out&&<span style={{color:_sFit(f.score),fontWeight:600}}>{f.score}</span>}</span>; }
function _SPill({on,onClick,children,testid}){ const T=useTheme(), acc=_sAcc(), phone=useLayoutSize()==='phone'; return <span role="button" data-pill data-testid={testid} aria-pressed={on} onClick={onClick} style={{..._sCaps,display:'inline-block',maxWidth:'100%',boxSizing:'border-box',lineHeight:1.35,padding:phone?'11px 13px':'6px 11px',border:`1px solid ${on?acc:'rgba(255,255,255,0.22)'}`,background:on?acc:'transparent',color:on?inkOn(acc):T.ink,cursor:'pointer'}}>{children}</span>; }
function _SLogo({height=30}){ const T=useTheme(), name=(TeamData.get().venue||{}).name||''; return <span data-testid="seller-prospect-name" style={{fontSize:Math.round(height*0.7),fontWeight:300,fontFamily:C.P,color:T.ink2,letterSpacing:'0.02em'}}>{name}</span>; }
/* Vinterest Agency's logo, made the way Teams' is (TeamLogo in team-console.jsx, whose measurements of logo.png it
   shares): the Vinterest mark cropped to its drawing, with AGENCY spread under it from the V's point to the foot of
   the final T, in Seller's gold. `size` is the mark's height. On the dark page the mark is inverted and its hue turned back,
   so the lettering goes white and the grapes stay red (a plain invert made them teal). */
function SellerLogo({size=20}){ const T=useTheme(), imgH=size/(_LOGO.b-_LOGO.t), imgW=imgH*_LOGO.ar, w=imgW*(_LOGO.r-_LOGO.l);
  return <div data-testid="seller-logo" role="img" aria-label="Vinterest Agency" style={{display:'inline-block',width:w,flexShrink:0}}>
    <div style={{width:w,height:size,overflow:'hidden',position:'relative'}}><img src="/logo.png" alt="" style={{position:'absolute',left:-imgW*_LOGO.l,top:-imgH*_LOGO.t,width:imgW,height:imgH,maxWidth:'none',display:'block',filter:T.dark?'invert(1) hue-rotate(180deg)':'none'}} onError={e=>{ e.target.style.display='none'; }}/></div>
    <div aria-hidden="true" style={{marginLeft:w*_LOGO.wordL,width:w*(_LOGO.wordR-_LOGO.wordL),display:'flex',justifyContent:'space-between',fontSize:Math.round(size*0.55)+'px',fontWeight:700,color:_sAcc(),fontFamily:C.P,lineHeight:1,marginTop:4}}>{'AGENCY'.split('').map((ch,i)=><span key={i}>{ch}</span>)}</div>
  </div>; }
/* A consideration beside a finding (Carey, 10 Dec 2026): what the buyer might say back, said first. */
function _SNote({text,indent}){ const T=useTheme(); if(!text) return null;
  return <div data-testid="seller-note" style={{flex:'1 1 100%',marginLeft:indent||0,fontSize:13,fontFamily:C.P,color:T.ink2,lineHeight:1.45,marginTop:4}}><span data-cap style={{..._sCaps,fontSize:'10px',color:_sAcc(),marginRight:6}}>Note</span>{text}</div>; }
const _sSweet=f=>['sweet','fortified'].includes(f.shape.kind);

/* What it costs them and what it sells for: the bottle and the glass on their list, each with the multiple. */
function _SPrices({f,cols}){ const i=f.item, L=f.landing, m=SellerMatch.maths(f), sup=SellerCatalogue.supply(i), A=(n)=>SellerCatalogue.money(n,2), M=n=>TeamData.money(Math.round(n)), sweet=_sSweet(f), glassy=f.fills.some(o=>o.kind==='glass'), shelf=SellerCatalogue.onShelf(i), noPour=f.v2&&(!f.btg||f.noGlass);
  return <div data-testid="seller-prices" style={{display:'grid',gridTemplateColumns:`repeat(${cols},minmax(0,1fr))`,gap:0}}>
    <_STile testid="seller-price-cost" label="Costs them" value={A(i.price)} note={`Case of ${i.ucs}: ${A(m.cost)}${i.list?`. ${SellerPrices.tier().name} price; list is ${A(i.list)}`:''}${shelf?`. ${shelf.replace(/^the /,'The ')}'s shelf price: check what a licensee pays`:''}`}/>
    {sweet?<_STile testid="seller-price-pour" label={`By the ${SellerMarket.get().pour.label} glass`} value={`${A(m.pourCost)} a pour`} note={`${m.pours} pours to a ${i.ml}ml bottle`}/>
      :<_STile testid="seller-price-bottle" label="Bottle on their list" value={`About ${M(L.bottle)}`} note={`${L.x.toFixed(1)}× cost${L.lifted?`, their entry price (they usually take ${L.usualX.toFixed(1)}×)`:', their usual at this price'} · ${M(m.perBottle)} a bottle to them`}/>}
    {!sweet&&(noPour?<_STile testid="seller-price-noglass" label="By the glass" value="Not offered" note={f.noGlass&&f.noGlass.glass?`it would pour at about ${M(f.noGlass.glass)}, above their most expensive glass (${M(f.noGlass.top)})`:f.noGlass&&f.noGlass.stock!=null?`under ${f.noGlass.min} cases behind it`:'by the bottle only on this list'}/>:L.glass?<_STile testid="seller-price-glass" label={glassy?'By the glass':'If poured by the glass'} value={`About ${M(L.glass)}`} note={`${(L.glass/m.pourCost).toFixed(1)}× cost · a pour costs them ${A(m.pourCost)}; ${m.pours} glasses to a case`}/>:<_STile label="Format" value={SellerCatalogue.format(i)} note="sold by the bottle only"/>)}
    <_STile label="Supply" value={sup.k==='now'?`${sup.n} cases`:sup.k==='store'?'LCBO only':sup.k==='transit'?`${sup.n} on the way`:sup.line} note={sup.k==='now'?(sup.board?sup.where:'in our warehouse'):sup.k==='store'?'nothing in our warehouse':'check before the meeting'}/>
  </div>; }
/* The pitch for one bottle at this restaurant: the one thing to say, the story, every dish with why, the counted
   reasons, and what they'll say back. Shared by the shortlist and the wine card. */
const _S_DISHES=3;
/* Dish by dish, grouped by the menu's own sections, mains first (Carey, 8 Dec 2026: a line written for five dishes
   among forty, interleaved with the rest, read as lines missing). The written dishes lead with their lines; every
   other dish of a section is one quiet list of names under them; sections with nothing written wait behind
   Show every dish. Without a written pitch, the best three stand in for the written ones. */
/* How sure we are of a pairing, beside the dish (Carey, 9 Dec 2026): the rules' score out of 100 (SellerPair: weight,
   tannin, acidity, sweetness and bubbles against the dish, the grape's and producer's food notes), a word for its band,
   Vinny's verdict as a head sommelier where he has read it, and the reasons the rules found for and against. */
const _S_PAIR_BANDS=[[85,'Classic'],[70,'Strong'],[0,'Works']];
function _SPairScore({x}){ const T=useTheme(), word=(_S_PAIR_BANDS.find(([n])=>x.pair>=n)||[])[1], c=x.check, vc={good:'#3fbf6f',fair:'#e0a83a'}[c&&c.v]||T.mid;
  const why=[...(x.pairFor||[]).map(t=>'+ '+t),...(x.pairAgainst||[]).map(t=>'− '+t)];
  return <div data-testid="seller-pair-score" style={{marginTop:6}}>
    <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}>
      <span title="Pairing score out of 100, from the dish and the wine's style" style={{display:'inline-flex',alignItems:'baseline',gap:6,padding:'2px 8px',border:`1px solid ${_sFit(x.pair)}`}}>
        <span data-testid="seller-pair-figure" style={{fontSize:14,fontWeight:600,fontFamily:C.P,color:_sFit(x.pair)}}>{x.pair}</span>
        <span data-cap style={{..._sCaps,fontSize:'10px',color:T.ink}}>Pairing · {word}</span></span>
      {c?<span data-testid="seller-pair-vinny" data-cap title={c.why||''} style={{..._sCaps,fontSize:'10px',color:T.ink,padding:'3px 8px',border:`1px solid ${vc}`}}>Vinny: {c.v}</span>
        :<span data-cap style={{..._sCaps,fontSize:'10px',color:T.mid}}>Not yet checked by Vinny</span>}
    </div>
    {(c&&c.why)&&<div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:4,lineHeight:1.5}}>{c.why}</div>}
    {why.length>0&&<div data-testid="seller-pair-why" style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:3,lineHeight:1.5}}>{why.join(' · ')}</div>}
  </div>; }
function _SDishes({P,allD,setAllD}){ const T=useTheme(), acc=_sAcc(), M=n=>TeamData.money(Math.round(n)), line={fontSize:14,fontFamily:C.P,color:T.ink,lineHeight:1.6};
  const lead=new Set((P.pairings.some(x=>x.why)?P.pairings.filter(x=>x.why):P.pairings.slice(0,_S_DISHES)).map(x=>x.dish.id));
  const groups=[]; P.pairings.forEach(x=>{ const k=x.dish.section||'On the menu'; let g=groups.find(g=>g.k===k); if(!g){ g={k,lead:[],rest:[]}; groups.push(g); } (lead.has(x.dish.id)?g.lead:g.rest).push(x); });
  const shown=groups.filter(g=>allD||g.lead.length), hidden=groups.length-shown.length, cap=t=>String(t).toLowerCase().replace(/(^|[\s(–-])(\S)/g,(m,a,c)=>a+c.toUpperCase());
  const row=x=><div key={x.dish.id} data-testid="seller-pairing" style={{padding:'8px 0'}}>
    <div style={{display:'flex',justifyContent:'space-between',gap:10,alignItems:'baseline',flexWrap:'wrap'}}><span style={{fontSize:15,fontWeight:500,fontFamily:C.P,color:T.ink}}>{cap(x.dish.name)}{x.dish.price&&<span style={{color:T.mid,fontWeight:400}}> · {x.dish.price}</span>}</span>{x.like&&<span style={{fontSize:13,fontFamily:C.P,color:T.mid}}>beside {TeamData.nick(x.like)}{x.likePrice?` (${M(x.likePrice)})`:''}</span>}</div>
    {x.dish.desc&&<div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:2}}>{x.dish.desc}</div>}
    {x.pair!=null&&<_SPairScore x={x}/>}
    {x.why&&<div style={{...line,marginTop:5}}>{x.why}</div>}</div>;
  return <div style={{marginTop:18}} data-testid="seller-dishes">
    <div style={{display:'flex',justifyContent:'space-between',gap:10,alignItems:'baseline',marginBottom:8}}><div><div style={{..._sCaps,color:T.mid}}>Dish by dish · {P.pairings.some(x=>x.why)?`written for ${lead.size} of the ${P.pairings.length} it suits`:`${P.pairings.length} on their menu`}</div>{P.pairings.some(x=>x.pair!=null)&&<div data-testid="seller-pair-key" style={{fontSize:12,fontFamily:C.P,color:T.mid,marginTop:3}}>Pairing score out of 100 from the wine's style against the dish (55 works, 70 strong, 85 classic), with Vinny's check as a sommelier</div>}</div><_SBasis b="estimate"/></div>
    {shown.map((g,k)=><div key={g.k} data-testid="seller-dish-course" style={{borderTop:k?`1px solid ${_sLine}`:'none',paddingTop:k?10:0,marginTop:k?6:0}}>
      <div style={{..._sCaps,fontSize:11,color:acc}}>{cap(g.k)}</div>
      {g.lead.map(row)}
      {g.rest.length>0&&(allD?g.rest.map(row):<div data-testid="seller-pairing-rest" style={{fontSize:13,fontFamily:C.P,color:T.mid,lineHeight:1.5,padding:'6px 0'}}>{g.lead.length?'Also suits ':''}{g.rest.map(x=>cap(x.dish.name)+(x.pair!=null?` (${x.pair})`:'')).join(', ')}</div>)}
    </div>)}
    {groups.some(g=>g.rest.length)&&<span role="button" tabIndex={0} data-cap data-testid="seller-pairing-all" aria-expanded={allD} onClick={()=>setAllD(v=>!v)} onKeyDown={e=>{ if(e.key==='Enter') setAllD(v=>!v); }} style={{..._sCaps,color:acc,cursor:'pointer',display:'inline-block',padding:'8px 0',borderTop:`1px solid ${_sLine}`,marginTop:6}}>{allD?'Show the written ones':`Show all ${P.pairings.length} dishes${hidden?` · ${hidden} more section${hidden===1?'':'s'}`:''}`}</span>}
  </div>; }
function _SPitch({f,open,card}){ const T=useTheme(), acc=_sAcc(), phone=useLayoutSize()==='phone', [allD,setAllD]=React.useState(false), P=f.pitch, story=SellerMatch.story(f.item), pfood=SellerMatch.producerFood(f.item), serve=SellerMatch.serve(f.item), M=n=>TeamData.money(Math.round(n)), line={fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.6};
  const sec=(label,body,right)=><div style={{marginTop:18}}><div style={{display:'flex',justifyContent:'space-between',gap:10,alignItems:'baseline',marginBottom:8}}><div style={{..._sCaps,color:T.mid}}>{label}</div>{right}</div>{body}</div>;
  return <div>
    {!P.written&&<div data-testid="seller-unwritten" style={{...line,marginTop:16,color:T.mid}}>No pitch has been written for this bottle yet. Its figures, the dishes it suits and how it scores are below.</div>}
    {P.story.length>0&&sec('The pitch',<div>{P.story.map((s,k)=><div key={k} data-testid="seller-story" style={{display:'grid',gridTemplateColumns:phone?'minmax(0,1fr)':'minmax(0,118px) minmax(0,1fr)',gap:'4px 14px',padding:'9px 0',borderTop:k?`1px solid ${_sLine}`:'none'}}>
      <div><div style={{fontSize:14,fontWeight:500,fontFamily:C.P,color:T.ink}}>{s.h}</div><div style={{marginTop:3}}><_SBasis b={s.basis}/></div></div><div style={line}>{s.t}</div></div>)}</div>)}
    {/* The story the sheet tells, in full and with nothing to tap (Carey, 5 Dec 2026): its own section, when there is one. */}
    {story.length>0&&sec('The story',<div data-testid="seller-sheet-story">{story.map((x,k)=><div key={k} data-testid="seller-sheet-story-part" style={{display:'grid',gridTemplateColumns:phone?'minmax(0,1fr)':'minmax(0,118px) minmax(0,1fr)',gap:'4px 14px',padding:'9px 0',borderTop:k?`1px solid ${_sLine}`:'none'}}>
      <div style={{fontSize:14,fontWeight:500,fontFamily:C.P,color:T.ink}}>{x.h}</div><div style={line}>{x.t}</div></div>)}</div>,<_SBasis b="sheet"/>)}
    {serve.length>0&&sec('Serving and keeping',<div data-testid="seller-serve" style={{...line,color:T.ink}}>{serve.join(' · ')}</div>,<_SBasis b="sheet"/>)}
    {!card&&SellerAcclaim.of(f.item).length>0&&sec('Scores and awards',<_SAcclaim item={f.item}/>)}
    {pfood&&sec('The producer pours it with',<div data-testid="seller-producer-food" style={{...line,color:T.ink}}>{pfood}</div>,<_SBasis b="sheet"/>)}
    {P.pairings.length>0&&<_SDishes P={P} allD={allD} setAllD={setAllD}/>}
    {sec('How it scores',<_SHow f={f}/>)}
    {P.objections.length>0&&sec('If they push back',<div>{P.objections.map((o,k)=><div key={k} data-testid="seller-objection" style={{padding:'9px 0',borderTop:k?`1px solid ${_sLine}`:'none'}}><div style={{...line,color:T.ink,fontWeight:500}}>{o.q}</div><div style={{...line,marginTop:2}}>{o.a}</div></div>)}</div>)}
  </div>; }

/* The next fit's ledger (SellerFit): six components, each a row with what it earned out of its weight and its strongest
   line, opening on a tap to every line under it. A glance says where the score comes from; the detail is one tap. */
function _SParts({f,parts,minus,note,testid}){ parts=parts||f.parts; minus=minus||f.minus; const T=useTheme(), acc=_sAcc(), [open,setOpen]=React.useState(null), line={fontSize:14,fontFamily:C.P,lineHeight:1.5};
  const pt=n=><span style={{width:34,flexShrink:0,textAlign:'right',fontSize:14,fontFamily:C.P,fontWeight:500,color:n>0?'#6FD79C':n<0?'#F58B7C':T.mid}}>{n>0?'+':n<0?'−':''}{Math.abs(n)}</span>;
  return <div data-testid={testid||"seller-parts"}>
    <div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginBottom:8}}>{note||`Weighed for a ${f.profile.words} bottle list.`}</div>
    {parts.map((p,k)=>{ const on=open===p.id, share=p.max?p.pts/p.max:0, col=_sFit(Math.round(share*100)), top=p.lines[0];
      return <div key={p.id} data-testid="seller-part" data-part={p.id} style={{borderTop:k?`1px solid ${_sLine}`:'none'}}>
        <button type="button" aria-expanded={on} onClick={()=>setOpen(on?null:p.id)} style={{display:'block',width:'100%',textAlign:'left',background:'none',border:'none',padding:'9px 0',cursor:'pointer',color:T.ink}}>
          <div style={{display:'flex',gap:10,alignItems:'center'}}>
            <span data-cap style={{..._sCaps,flex:'0 0 132px',color:T.ink}}>{p.label}</span>
            <span aria-hidden="true" style={{flex:1,minWidth:30,height:6,background:'rgba(255,255,255,0.1)'}}><span style={{display:'block',height:6,width:`${Math.round(share*100)}%`,background:col}}/></span>
            <span data-testid="seller-part-pts" style={{flex:'0 0 58px',textAlign:'right',fontSize:14,fontFamily:C.P,fontWeight:500,color:T.ink}}>{p.pts}<span style={{color:T.mid,fontWeight:400}}> / {p.max}</span></span>
            <span aria-hidden="true" style={{flex:'0 0 12px',color:T.mid,fontSize:13,fontFamily:C.P}}>{on?'−':'+'}</span></div>
          {!on&&top&&<div style={{...line,fontSize:13,color:T.mid,marginTop:3}}>{top.text}{p.lines.length>1?` · ${p.lines.length-1} more`:''}</div>}</button>
        {on&&<div style={{paddingBottom:8}}>{p.lines.map((r,j)=><div key={j} data-testid="seller-reason" style={{display:'flex',gap:'2px 10px',flexWrap:'wrap',alignItems:'baseline',padding:'5px 0'}}>
          {pt(r.pts)}<span style={{flex:'1 1 220px',minWidth:0,...line,color:r.pts?T.ink:T.mid}}>{r.text}</span><span style={{marginLeft:44}}><_SBasis b={r.basis}/></span><_SNote text={r.note} indent={44}/>
          {r.more&&<div data-testid="seller-reason-story" style={{flex:'1 1 100%',margin:'6px 0 4px',padding:'10px 12px',borderLeft:`3px solid ${acc}`,background:_alpha(acc,0.07)}}>{r.more.map((x,q)=><div key={q} style={{marginTop:q?10:0}}><div data-cap style={{..._sCaps,fontSize:'10px',color:acc}}>{x.h}</div><div style={{...line,color:T.ink,marginTop:3}}>{x.t}</div></div>)}</div>}</div>)}</div>}</div>; })}
    {minus.map((r,j)=><div key={j} data-testid="seller-minus" style={{display:'flex',gap:10,alignItems:'baseline',padding:'9px 0',borderTop:`1px solid ${_sLine}`}}>{pt(r.pts)}<span style={{flex:1,minWidth:0,...line,color:T.ink}}>{r.text}</span></div>)}
  </div>; }

/* The glass maths: what a pour costs them and earns them, said to be an estimate (their own costs aren't ours to know). */
function _SGlassSums({f}){ const T=useTheme(), x=f.btg&&f.btg.sums; if(!x) return null; const A=n=>SellerCatalogue.money(n,2), M=n=>TeamData.money(Math.round(n));
  const cell=(l,v)=><div style={{minWidth:0}}><div data-cap style={{..._sCaps,fontSize:'10px',color:T.mid}}>{l}</div><div style={{fontSize:15,fontFamily:C.P,color:T.ink,marginTop:2}}>{v}</div></div>;
  return <div data-testid="seller-glass-sums" style={{marginTop:12,padding:'12px 14px',border:`1px solid ${_sLine}`,background:'rgba(255,255,255,0.03)'}}>
    <div data-cap style={{..._sCaps,fontSize:'10px',color:_sAcc(),marginBottom:8}}>The glass maths · an estimate</div>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(104px,1fr))',gap:'10px 14px'}}>
      {cell('Bottle costs them',A(x.cost))}{cell('Glass at',M(x.glass))}{cell(`Glasses, ${x.size||'a bottle'}`,x.glasses)}{cell('Cost a glass',A(x.per))}{cell('Profit a glass',`${A(x.profit)} · ${Math.round(x.margin*100)}%`)}{cell('Profit a bottle',M(x.bottle))}</div>
    <_SCostLine f={f} kind="glass"/>
    {f.btg.replaces&&<div style={{fontSize:13,fontFamily:C.P,color:T.mid,lineHeight:1.45,marginTop:9}}>Against {TeamData.nick(f.btg.replaces)}, which they pour at {M(x.theirs)}. What they pay for that wine isn't ours to know.</div>}
    {f.btg.thin&&<div data-testid="seller-glass-thin" style={{fontSize:13,fontFamily:C.P,color:'#F2B84B',lineHeight:1.45,marginTop:6}}>Stock is thin for a pour that runs every night: check supply before offering it as one.</div>}</div>; }
/* Cost % against what's usual for the kind of list, for the glass or the bottle, and a bottle against its glasses. */
function _SCostLine({f,kind}){ const T=useTheme(), c=SellerFit.cost(f), v=c[kind], r=c.ranges[kind]; if(v==null) return null; const col={in:'#6FD79C',under:'#9CC9F5',over:'#F2B84B'}[c[kind+'Tone']];
  return <div data-testid={'seller-cost-'+kind} style={{fontSize:13,fontFamily:C.P,color:T.ink2,lineHeight:1.45,marginTop:9}}>
    <span style={{color:col,fontWeight:500}}>{kind==='glass'?'Pour cost':'Bottle cost'} {v}%</span> of the menu price before tax · usual for a {c.ranges.label} list {r[0]} to {r[1]}% <span style={{color:T.mid}}>(our estimate; their target is their own)</span>
    {kind==='bottle'&&c.vsWord&&<div data-testid="seller-cost-vs" style={{color:T.mid,marginTop:3}}>By the glass and the bottle: {c.vsWord}.</div>}</div>; }
/* The bottle's own sums, the twin of the glass maths. */
function _SBottleSums({f}){ const T=useTheme(), L=f.landing; if(!L||!L.bottle) return null; const A=n=>SellerCatalogue.money(n,2), M=n=>TeamData.money(Math.round(n));
  const cell=(l,v)=><div style={{minWidth:0}}><div data-cap style={{..._sCaps,fontSize:'10px',color:T.mid}}>{l}</div><div style={{fontSize:15,fontFamily:C.P,color:T.ink,marginTop:2}}>{v}</div></div>;
  return <div data-testid="seller-bottle-sums" style={{marginTop:12,padding:'12px 14px',border:`1px solid ${_sLine}`,background:'rgba(255,255,255,0.03)'}}>
    <div data-cap style={{..._sCaps,fontSize:'10px',color:_sAcc(),marginBottom:8}}>The bottle maths · an estimate</div>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(104px,1fr))',gap:'10px 14px'}}>{cell('Costs them',A(f.item.price))}{cell('On their list at',M(L.bottle))}{cell('Profit a bottle',M(L.bottle/(1+((SellerMarket.get().menuTax||{}).rate||0))-f.item.price))}</div>
    <_SCostLine f={f} kind="bottle"/></div>; }
/* How the producer is positioned, and the agency's own word on it: one line, with the five steps a tap away. */
function _SPosition({f}){ const T=useTheme(), acc=_sAcc(), [open,setOpen]=React.useState(false), pos=SellerPosition.of(f.item), by={agency:'Set by you',vinny:"Vinny's estimate",figures:'Placed by its prices'}[pos.by];
  return <div data-testid="seller-position" style={{marginTop:14,paddingTop:12,borderTop:`1px solid ${_sLine}`}}>
    <div style={{display:'flex',gap:'6px 12px',alignItems:'baseline',flexWrap:'wrap'}}>
      <span data-cap style={{..._sCaps,color:T.mid}}>Producer</span><span data-testid="seller-position-now" style={{fontSize:14,fontWeight:500,fontFamily:C.P,color:T.ink}}>{pos.label}</span>
      <span style={{fontSize:13,fontFamily:C.P,color:T.mid}}>{by}</span>
      <button type="button" data-testid="seller-position-change" aria-expanded={open} onClick={()=>setOpen(!open)} style={{marginLeft:'auto',background:'none',border:'none',padding:0,cursor:'pointer',fontSize:13,fontFamily:C.P,color:acc}}>{open?'Close':'Change'}</button></div>
    {open&&<div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:10}}>{SellerPosition.TIERS.map(([id,label])=><button key={id} type="button" data-pill data-testid={'seller-position-'+id} aria-pressed={pos.id===id} onClick={()=>SellerPosition.set(f.item,id)}
        style={{..._sCaps,padding:'6px 10px',cursor:'pointer',border:`1px solid ${pos.id===id?acc:_sLine}`,background:pos.id===id?acc:'none',color:pos.id===id?inkOn(acc):T.ink}}>{label}</button>)}
      {pos.by==='agency'&&<button type="button" data-testid="seller-position-undo" onClick={()=>SellerPosition.set(f.item,null)} style={{background:'none',border:'none',cursor:'pointer',fontSize:13,fontFamily:C.P,color:T.mid}}>Undo</button>}
      <div style={{flexBasis:'100%',fontSize:13,fontFamily:C.P,color:T.mid}}>Applies to every wine from {f.item.producer} and is part of List alignment.</div></div>}
  </div>; }

/* ---- the brief ---- */
/* Who wrote the brief's words, and Vinny writing them now: one call (SellerVinny.write), a minute or two. Both stay
   to compare where a restaurant has a hand-written brief too. Nothing here says what a call costs. */
function SellerWriter(){ const T=useTheme(), acc=_sAcc(), [state,setState]=React.useState({busy:false,err:null,note:null}), [sure,setSure]=React.useState(false), b=SellerMatch.briefs(), who=SellerMatch.writer(), cap={..._sCaps,fontSize:'10px',color:T.mid}, names={hand:'By hand',vinny:'Vinny',draft:'Vinny, faster'};
  const miss=SellerVinny.missing(), gaps=who==='vinny'&&(SellerProspect.uploaded()||SellerMatch.edited())&&(miss.bottles.length>0||miss.openings);
  const write=()=>{ setState({busy:true,err:null,note:null}); SellerVinny.write(gaps?{rest:true}:{}).then(r=>{ SellerMatch.pick('vinny'); const d=r.report.dropped.length; setState({busy:false,err:null,note:`Written: ${r.report.bottles} of ${r.report.asked} bottles, ${r.report.openings} openings, ${r.report.dishes} dish lines${d?`. ${d} line${d===1?'':'s'} left out by the checks`:''}.`}); }).catch(e=>setState({busy:false,err:(e&&e.message)||"Vinny couldn't write the brief just now.",note:null})); };
  return <div data-testid="seller-writer" style={{display:'flex',gap:'10px 14px',flexWrap:'wrap',alignItems:'center',padding:'12px 16px',border:`1px solid ${_sLine}`,marginBottom:16}}>
    <span data-cap style={cap}>The words</span>
    <span data-testid="seller-writer-who" style={{fontSize:14,fontFamily:C.P,color:T.ink2}}>{who==='vinny'?`Written by Vinny${b.vinny&&b.vinny.written?' on '+b.vinny.written:''}${gaps&&miss.bottles.length?` · ${miss.of-miss.bottles.length} of ${miss.of} bottles so far`:''}`:who==='draft'?'Written by Vinny on the faster, cheaper model':who==='hand'?'Written by hand for the prototype':'Not written yet: figures only'}</span>
    {Object.keys(names).filter(k=>b[k]).length>1&&<div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{Object.keys(names).filter(k=>b[k]).map(k=><_SPill key={k} on={who===k} onClick={()=>SellerMatch.pick(k)} testid={'seller-writer-'+k}>{names[k]}</_SPill>)}</div>}
    <span style={{flex:1}}/>
    {state.busy||SellerVinny.writing()?<span data-testid="seller-writer-busy" style={{fontSize:14,fontFamily:C.P,color:acc}}>Vinny is writing the brief… a minute or two</span>:<TeamBtn primary onClick={write} testid="seller-writer-go">{gaps?(miss.bottles.length?`Write the ${miss.bottles.length} missing`:'Write the openings'):b.vinny?'Have Vinny write it again':'Have Vinny write it'}</TeamBtn>}
    {SellerVinny.held()&&!state.busy&&!SellerVinny.writing()&&<TeamBtn onClick={()=>{ if(!sure){ setSure(true); return; } setSure(false); SellerVinny.reset(); setState({busy:false,err:null,note:'The brief is cleared. The figures are as they were: have Vinny write it when you are ready.'}); }} testid="seller-writer-reset">{sure?'Tap again to clear every pitch':'Reset the brief'}</TeamBtn>}
    {(state.err||state.note)&&<div data-testid={state.err?'seller-writer-error':'seller-writer-note'} style={{flexBasis:'100%',fontSize:14,fontFamily:C.P,color:state.err?'#F2B84B':T.mid}}>{state.err||state.note}</div>}
  </div>; }
function SellerBrief({B,go,open}){ const T=useTheme(), acc=_sAcc(), [ref,w]=_c2Width(), two=w>=900, [kind,setKind]=React.useState('all');
  const can=B.openings.filter(o=>o.wines.length), shut=B.openings.filter(o=>!o.wines.length), lead=B.shortlist.filter(f=>f.score>=SellerMatch.LEAD);
  const kinds=Object.keys(_S_KIND).filter(k=>can.some(o=>o.kind===k)), shown=can.filter(o=>kind==='all'||o.kind===kind), cap={..._sCaps,fontSize:'10px',color:T.mid};
  return <div ref={ref} data-testid="seller-brief">
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:20,marginBottom:22}}>
      <div style={{minWidth:0}}>
        <div data-testid="seller-fact" style={{fontSize:two?38:28,lineHeight:1.15,fontWeight:300,letterSpacing:'-0.015em',fontFamily:C.P}}>{B.venue.name}'s list leaves <span style={{fontWeight:500,color:acc}}>{can.length} openings</span> this catalogue can answer.</div>
        <div style={{display:'flex',gap:'6px 26px',flexWrap:'wrap',marginTop:10}}>{[`${lead.length} bottle${lead.length===1?'':'s'} to lead with`,`${B.ours.length+SellerBar.carried().length} of ours already on their list`,`${B.ruled} of ${B.catalogue} listings ruled out before the meeting`].map((t,i)=><div key={i} style={{display:'flex',alignItems:'center',gap:8}}><span style={{width:6,height:6,background:acc}}/><span style={{fontSize:15,fontWeight:300,color:T.ink2,fontFamily:C.P}}>{t}</span></div>)}</div>
      </div>
      {two&&<div data-testid="seller-prospect" style={{flexShrink:0,paddingTop:6}}><_SLogo height={30}/></div>}
    </div>
    <SellerUnread/>
    <SellerCarry B={B} open={open}/>
    <SellerDNACard B={B}/>
    <SellerNext B={B} go={go}/>
    <SellerWriter/>
    <SellerAimCard/>
    <SellerRetail/>
    <div style={{display:'grid',gridTemplateColumns:`repeat(${two?4:2},minmax(0,1fr))`,gap:0,marginBottom:16}}>
      <_STile testid="seller-kpi-open" label="Openings" value={`${can.length} of ${B.openings.length}`} note="found on their list and menu that we can answer"/>
      <_STile label="Bottles that fit" value={B.fits} note={`of ${B.catalogue} listings; ${B.ruled} can't go on this list`}/>
      <_STile label="Their multiple" value={`${B.multiple.low.toFixed(1)}× to ${B.multiple.high.toFixed(1)}×`} note={`on a ${SellerCatalogue.money(20)} bottle down to a ${SellerCatalogue.money(100)} one, from ${B.multiple.points} of their wines we can price${SellerMarket.taxNote()?". "+SellerMarket.taxNote().replace("what you pay us","what they pay us"):""}`}/>
      <_STile label="Their glass" value={`Bottle ÷ ${B.glassRatio.toFixed(1)}`} note="what they charge for a glass of a bottle they also sell whole"/>
    </div>
    <div style={{display:'flex',flexDirection:'column',gap:16}}>
      <div style={{display:'grid',gridTemplateColumns:two?'minmax(0,1.55fr) minmax(0,1fr)':'minmax(0,1fr)',gap:16,alignItems:'start'}}>
        <_SCard feat fold title="Lead with" summary={B.shortlist.slice(0,3).map(f=>SellerCatalogue.short(f.item)).join(' · ')} right={<span role="button" data-testid="seller-all-short" onClick={()=>go('shortlist')} style={{cursor:'pointer',color:acc}}>All {B.shortlist.length} →</span>} testid="seller-lead">
          {B.shortlist.slice(0,3).map((f,i)=><div key={f.item.id} role="button" onClick={()=>go('shortlist',f.item.id)} style={{display:'flex',gap:14,alignItems:'flex-start',padding:'12px 0',borderTop:i?`1px solid ${_sLine}`:'none',cursor:'pointer'}}>
            <_SScore f={f} small/>
            <div style={{flex:1,minWidth:0}}><div style={{fontSize:16,fontWeight:500,fontFamily:C.P}}>{_sName(f.item)}</div>
              <div style={{fontSize:14,fontFamily:C.P,color:T.ink2,marginTop:3,lineHeight:1.5}}>{f.pitch.say||f.fills.map(o=>o.title).join('; ')}</div></div>
          </div>)}
        </_SCard>
        <div style={{display:'flex',flexDirection:'column',gap:16,minWidth:0}}>
          <_SCard fold startShut={two} title="How to read the fit" summary="The reasons for a bottle added up, from red at 0 to green at 100; not a forecast of a sale" testid="seller-how">
            <div style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.55}}>{SellerMatch.v2()?`Every bottle has two scores. List is how it fits their bottle list, weighed six ways for how that list buys. Glass is how it fits their glass program, weighed eight ways for how the pours are bought; a dash means it isn't a pour here. The shortlist goes by the better of the two.`:'Fit is the reasons for a bottle added up, less what counts against it.'} It is not a forecast of a sale: there is no sales history behind it yet.</div>
            <div style={{height:10,margin:'12px 0 4px',background:`linear-gradient(90deg, ${[0,25,50,75,100].map(s=>_sFit(s)).join(', ')})`}}/>
            <div style={{display:'flex',justifyContent:'space-between',fontSize:12,fontFamily:C.P,color:T.mid}}><span>0</span><span>{SellerMatch.SHOW} worth showing</span><span>{SellerMatch.LEAD} lead with it</span><span>100</span></div>
            <div style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.55,margin:'12px 0 10px'}}>Every line is marked with what it rests on. Where a bottle lands on their list, and its body and tannin, are our estimates.</div>
            <_SLegend/>
          </_SCard>
        </div>
      </div>

      {/* The openings take the page's whole width: one row each, read left to right: what's open, what their list has there today, what we'd bring. */}
      <_SCard fold title="What their list leaves open" summary={`${can.length} openings: ${kinds.map(k=>`${can.filter(o=>o.kind===k).length} ${_S_KIND[k].toLowerCase()}`).join(', ')}`} right={`${shown.length} of ${can.length}`} testid="seller-openings" style={{padding:'18px 22px 8px'}}>
        <div data-testid="seller-open-filters" style={{display:'flex',gap:8,flexWrap:'wrap',marginBottom:6}}>
          <_SPill on={kind==='all'} onClick={()=>setKind('all')} testid="seller-open-all">All {can.length}</_SPill>
          {kinds.map(k=><_SPill key={k} on={kind===k} onClick={()=>setKind(k)} testid={'seller-open-'+k}>{_S_KIND[k]} {can.filter(o=>o.kind===k).length}</_SPill>)}
        </div>
        {two&&<div style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,1.7fr) minmax(0,1.1fr)',gap:28,padding:'14px 0 8px 16px'}}><span data-cap style={cap}>The opening</span><span data-cap style={cap}>On their list today</span><span data-cap style={cap}>What we'd bring</span></div>}
        {shown.map((o,k)=><div key={o.k} data-testid="seller-opening" data-kind={o.kind} style={{display:'grid',gridTemplateColumns:two?'minmax(0,1fr) minmax(0,1.7fr) minmax(0,1.1fr)':'minmax(0,1fr)',gap:two?28:12,padding:'18px 0 18px 16px',borderTop:`1px solid ${_sLine}`,boxShadow:`inset 3px 0 0 ${_S_TONE[o.kind]}`}}>
          <div style={{minWidth:0}}><div data-cap style={{..._sCaps,fontSize:'11px',color:_S_TONE[o.kind],marginBottom:6}}>{o.tag}</div><div style={{fontSize:18,fontWeight:500,fontFamily:C.P,lineHeight:1.25}}>{o.title}</div></div>
          <div style={{minWidth:0}}>
            <div data-testid="seller-opening-fact" style={{fontSize:15,fontFamily:C.P,color:T.ink,lineHeight:1.55}}>{o.fact}</div>
            <_SNote text={o.note}/>
            {(o.facts||[]).filter(x=>x.label!=='We have').length>0&&<div style={{display:'grid',gridTemplateColumns:'auto minmax(0,1fr)',gap:'6px 14px',marginTop:10}}>{o.facts.filter(x=>x.label!=='We have').map((x,j)=><React.Fragment key={j}><span data-cap style={{...cap,paddingTop:3,whiteSpace:'nowrap'}}>{x.label}</span><span style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5}}>{x.text}</span></React.Fragment>)}</div>}
          </div>
          <div style={{minWidth:0}}>
            {(o.facts||[]).filter(x=>x.label==='We have').map((x,j)=><div key={j} style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginBottom:10}}>{x.text.replace(/^./,c=>c.toUpperCase())}.</div>)}
            <div style={{display:'flex',flexDirection:'column',gap:7,alignItems:'flex-start'}}>{o.wines.slice(0,3).map(f=><_SWineChip key={f.item.id} f={f} onClick={()=>open(f.item.id)}/>)}{o.wines.length>3&&<span style={{fontSize:13,fontFamily:C.P,color:T.mid}}>and {o.wines.length-3} more in the catalogue</span>}</div>
          </div>
        </div>)}
      </_SCard>

      <div style={{display:'grid',gridTemplateColumns:two?'repeat(2,minmax(0,1fr))':'minmax(0,1fr)',gap:16,alignItems:'start'}}>
        <SellerBarCard open={open}/>
        {(B.cocktailWines.length>0||B.backBar.some(x=>x.uses.length))&&<_SCard fold title="Their cocktails" summary={(()=>{ const g=SellerMatch.backBarLines(), n=g.reduce((a,x)=>a+x.cocktails.length,0)+B.cocktailWines.length; return g.length?`${g.slice(0,4).map(x=>x.category).join(' · ')}${g.length>4?` · and ${g.length-4} more`:''} · ours could be the pour in ${n} cocktail${n===1?'':'s'}`:`${B.cocktailWines.length} cocktail${B.cocktailWines.length===1?'':'s'} made with wine we could supply`; })()} testid="seller-bar">
          {B.cocktailWines.map((x,i)=><div key={'w'+i} style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginBottom:8}}><span style={{color:T.ink,fontWeight:500}}>{x.cocktail.name}</span> is made with {String(x.ingredient).toLowerCase()}: {x.wines.map((i,k)=><React.Fragment key={i.id}>{k?' or ':''}<span role="button" onClick={()=>open(i.id)} style={{color:T.ink,textDecoration:'underline',textDecorationColor:'rgba(255,255,255,0.3)',cursor:'pointer'}}>{SellerCatalogue.short(i)}</span></React.Fragment>)} could be the pour.</div>)}
          {SellerMatch.backBarLines().map(g=>{ const list=(xs,n)=>xs.slice(0,n).join(', ')+(xs.length>n?` and ${xs.length-n} more`:''); return <div key={g.category} data-testid="seller-bar-line" data-cat={g.category} style={{padding:'10px 0',borderTop:`1px solid ${_sLine}`}}>
            <div style={{display:'flex',gap:10,alignItems:'baseline',flexWrap:'wrap'}}><span style={{..._sCaps,color:acc}}>{g.category}</span><span style={{fontSize:15,fontWeight:500,fontFamily:C.P,color:T.ink}}>{list(g.cocktails,4)}</span></div>
            <div style={{fontSize:13,fontFamily:C.P,color:T.mid,lineHeight:1.5,marginTop:3}}>The menu names {list(g.named,3)}.</div>
            <div style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.6,marginTop:4}}>Ours: {g.items.map((i,k)=><React.Fragment key={i.id}>{k?' · ':''}<span role="button" onClick={()=>open(i.id)} style={{color:T.ink,textDecoration:'underline',textDecorationColor:'rgba(255,255,255,0.3)',cursor:'pointer'}}>{SellerCatalogue.short(i)}</span> {SellerCatalogue.money(i.price,2)}{SellerCatalogue.format(i)?' for '+SellerCatalogue.format(i):''}{g.ours.includes(i.id)?' (already the one they use)':''}</React.Fragment>)}</div></div>; })}
          <div style={{fontSize:13,fontFamily:C.P,color:T.mid,lineHeight:1.5,marginTop:8}}>The brands a menu names say who supplies the back bar today.</div>
        </_SCard>}
        {shut.length>0&&<_SCard fold startShut={shut.length>6} title="Openings we can't answer" summary={`${shut.length} the catalogue has nothing for at their prices`} right={shut.length} testid="seller-shut">
          {shut.slice(0,12).map((o,i)=><div key={o.k} style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5,padding:'7px 0',borderTop:i?`1px solid ${_sLine}`:'none'}}>{o.title}</div>)}
          <div style={{fontSize:13,fontFamily:C.P,color:T.mid,lineHeight:1.5,marginTop:8}}>{shut.length>12?`And ${shut.length-12} more. `:''}Nothing in the catalogue fits these at their prices. Worth knowing before they ask.</div>
        </_SCard>}
      </div>
    </div>
  </div>; }

/* ---- the shortlist ---- */
/* One bottle. Summary is the one thing to say and what it sells for; Full pitch adds the story, every dish, the
   reasons and the objections. The switch says which it is showing and what the other holds. */
function SellerBottle({f,focus,shut,toggle,open}){ const T=useTheme(), acc=_sAcc(), phone=useLayoutSize()==='phone', [why,setWhy]=React.useState(false), i=f.item, P=f.pitch, ref=React.useRef(null), [r2,w]=_c2Width(), cols=w>=820?4:w>=480?2:1;
  React.useEffect(()=>{ if(focus&&ref.current&&ref.current.scrollIntoView) ref.current.scrollIntoView({block:'start'}); },[focus]);
  const holds=[P.story.length?`the pitch`:null,P.pairings.length?`${P.pairings.length} dish${P.pairings.length===1?'':'es'}`:null,`${f.reasons.length} reasons`,P.objections.length?`${P.objections.length} objection${P.objections.length===1?'':'s'}`:null].filter(Boolean).join(' · ');
  const tags=<><span style={{..._sCaps,color:_sFit(f.score)}}>{f.word}</span>{P.primary&&<_STag text={P.primary.tag} tone={_S_TONE[P.primary.kind]}/>}{f.added&&<span data-testid="seller-bottle-added"><_STag text="Added by you"/></span>}<SellerPriorityTags f={f} shown={P.primary&&P.primary.tag}/></>;
  const seg=(on,label,tid)=><span role="button" data-pill data-testid={tid} aria-pressed={on} onClick={()=>{ if(!on) toggle(); }} style={{..._sCaps,fontSize:'11px',padding:phone?'11px 12px':'6px 10px',background:on?acc:'transparent',color:on?inkOn(acc):T.ink2,cursor:on?'default':'pointer',whiteSpace:'nowrap'}}>{label}</span>;
  return <div ref={ref} data-testid="seller-bottle" data-id={i.id} data-view={shut?'summary':'full'} style={{border:`1px solid ${focus?_alpha(acc,0.5):_sLine}`,background:'rgba(255,255,255,0.025)',padding:phone?'16px 14px':'20px 22px',..._sRule(T,i.type)}}><div ref={r2}>
    <div style={{display:'flex',gap:16,alignItems:'flex-start',flexWrap:'wrap'}}>
      {phone?<div data-testid="seller-bottle-top" style={{display:'flex',gap:12,alignItems:'flex-start',justifyContent:'space-between',flexBasis:'100%'}}>
        {shut?<_SScore f={f} onTap={()=>setWhy(v=>!v)} on={why}/>:<_SScore f={f}/>}
        {/* On a phone the verdict and the pills sit top right, opposite the scores, so the name has the card's width. */}
        <div style={{display:'flex',gap:8,alignItems:'center',justifyContent:'flex-end',flexWrap:'wrap',minWidth:0}}>{tags}</div>
      </div>:<_SScore f={f}/>}
      <div style={{flex:'1 1 240px',minWidth:0}}>
        {!phone&&<div style={{display:'flex',gap:10,alignItems:'baseline',flexWrap:'wrap'}}>{tags}</div>}
        <div role="button" data-testid="seller-bottle-name" onClick={()=>open(i.id)} style={{fontSize:phone?19:22,fontWeight:300,fontFamily:C.P,lineHeight:1.2,marginTop:phone?0:5,padding:phone?'5px 0':0,cursor:'pointer'}}>{_sName(i)}</div>
        <div style={{fontSize:14,fontFamily:C.P,color:T.mid,marginTop:4,lineHeight:1.45}}>{SellerMatch.placeLine(i)}{f.shape.grapes.length?` · ${f.shape.grapes.slice(0,3).join(', ')}`:''}{i.basis.grapes==='estimate'?' (typical, not on the sheet)':''} · {i.listingLabel}</div>
      </div>
      <div style={{display:'flex',flexDirection:phone?'row':'column',alignItems:phone?'center':'flex-end',justifyContent:'space-between',gap:10,flexShrink:0,flexBasis:phone?'100%':'auto'}}>
        <div data-testid="seller-bottle-view" role="group" aria-label="How much to show" style={{display:'inline-flex',border:`1px solid ${_alpha(acc,0.6)}`}}>{seg(shut,'Summary','seller-view-summary')}{seg(!shut,'Full pitch','seller-view-full')}</div>
        <span role="button" tabIndex={0} data-cap data-testid="seller-bottle-remove" aria-label={`Take ${_sName(i)} off the shortlist`} onClick={()=>SellerMatch.setShort(i.id,false)} onKeyDown={e=>{ if(e.key==='Enter') SellerMatch.setShort(i.id,false); }} style={{..._sCaps,fontSize:'11px',color:T.mid,cursor:'pointer',borderBottom:`1px solid ${_sLine}`,padding:phone?'11px 0 3px':'0 0 1px'}}>{phone?'Take off':'Take off the shortlist'}</span>
      </div>
    </div>
    {phone&&shut&&why&&<_SWhy f={f}/>}
    {P.say&&<div data-testid="seller-say" style={{margin:'16px 0',padding:'13px 16px',borderLeft:`3px solid ${acc}`,background:_alpha(acc,0.07)}}><div style={{..._sCaps,fontSize:'10px',color:acc,marginBottom:5}}>One thing to say</div><div style={{fontSize:16,fontFamily:C.P,color:T.ink,lineHeight:1.5}}>{P.say}</div></div>}
    {!P.say&&<div style={{height:16}}/>}
    <_SPrices f={f} cols={cols}/>
    {!shut&&<_SPitch f={f} open={open}/>}
    <div role="button" tabIndex={0} data-testid="seller-bottle-fold" aria-expanded={!shut} onClick={toggle} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); toggle(); } }} style={{display:'flex',alignItems:'center',gap:10,marginTop:16,paddingTop:13,borderTop:`1px solid ${_sLine}`,cursor:'pointer'}}>
      <span style={{display:'inline-flex',transform:shut?'none':'rotate(180deg)'}}>{_sChev(false,acc)}</span>
      <span style={{..._sCaps,color:acc}}>{shut?'Show the full pitch':'Back to the summary'}</span>
      {shut&&<span style={{fontSize:13,fontFamily:C.P,color:T.mid}}>{holds}</span>}
    </div>
  </div></div>; }
const _sFieldS={width:'100%',boxSizing:'border-box',background:'rgba(255,255,255,0.04)',border:'1px solid rgba(255,255,255,0.22)',color:'#fff',padding:'10px 12px',fontSize:15,fontFamily:C.P,outline:'none'};
function SellerShortlist({B,focus,open}){ const T=useTheme(), acc=_sAcc(), phone=useLayoutSize()==='phone', [shut,setShut0]=React.useState(()=>Object.fromEntries(B.shortlist.map((f,k)=>[f.item.id,f.item.id!==focus&&SellerFold.shut('bottle-'+f.item.id,phone||k>=1)]))), setShut=u=>setShut0(s=>{ const n=typeof u==='function'?u(s):u; Object.keys(n).forEach(id=>{ if(n[id]!==s[id]) SellerFold.set('bottle-'+id,n[id]!==false); }); return n; }), isShut=id=>shut[id]!==false, all=B.shortlist.every(f=>isShut(f.item.id)), none=B.shortlist.every(f=>!isShut(f.item.id)), [q,setQ]=React.useState(''), [busy,setBusy]=React.useState(false);
  const has=new Set(B.shortlist.map(f=>f.item.id)), more=SellerMatch.pool(has,q), back=SellerMatch.dropped(), full=SellerMatch.shortFull(), unwritten=B.shortlist.filter(f=>!f.pitch.written).length, writing=busy||SellerVinny.writing();
  const write=()=>{ setBusy(true); SellerVinny.write({rest:true}).then(()=>SellerMatch.pick('vinny')).catch(()=>{}).then(()=>setBusy(false)); };
  const row=(f,act)=><div key={f.item.id} data-testid="seller-short-row" data-id={f.item.id} style={{display:'flex',gap:14,alignItems:'center',padding:'11px 0',borderTop:`1px solid ${_sLine}`}}>
    <_SScore f={f} small/>
    <div style={{flex:1,minWidth:0}}><div role="button" onClick={()=>open(f.item.id)} style={{fontSize:15,fontFamily:C.P,color:T.ink,cursor:'pointer'}}>{_sName(f.item)}</div>
      <div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:2,lineHeight:1.4}}>{f.fills.length?f.fills.filter(o=>o.kind!=='house').concat(f.fills).slice(0,1).map(o=>o.title).join(''):'Fits their prices, but answers no opening on their list'} · {TeamData.money(Math.round(f.landing.bottle))} on their list</div></div>
    {act}</div>;
  const setAll=v=>setShut(Object.fromEntries(B.shortlist.map(f=>[f.item.id,v]))), seg=(on,label,tid,v)=><span role="button" data-pill data-testid={tid} aria-pressed={on} onClick={()=>setAll(v)} style={{..._sCaps,padding:'8px 13px',background:on?acc:'transparent',color:on?inkOn(acc):T.ink,cursor:'pointer',whiteSpace:'nowrap'}}>{label}</span>;
  return <div data-testid="seller-shortlist">
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-end',gap:16,flexWrap:'wrap',marginBottom:20}}>
      <div style={{minWidth:0}}><div style={{fontSize:phone?24:30,lineHeight:1.15,fontWeight:300,fontFamily:C.P}}>{B.shortlist.length} bottles to take to <span style={{fontWeight:500,color:acc}}>{B.venue.name}</span>.</div>
        {phone&&<div style={{fontSize:14,fontFamily:C.P,color:T.ink2,marginTop:6,lineHeight:1.5}}>{SellerAim.order()} Open a bottle for its full pitch.</div>}
        {!phone&&<div style={{fontSize:15,fontWeight:300,fontFamily:C.P,color:T.ink2,marginTop:8,lineHeight:1.5}}>{SellerAim.order()} We start it with no more than {SellerMatch.PER_HOUSE} from one house and one bottle for each opening, so the visit covers the list, and it's yours to change: take a bottle off, or add your own at the foot. A bottle's name opens its wine card.</div>}
        <SellerAimCard slim/>
        <SellerRetail slim/>
        {unwritten>0&&<div data-testid="seller-short-unwritten" style={{display:'flex',gap:12,alignItems:'center',flexWrap:'wrap',marginTop:12}}><span style={{fontSize:14,fontFamily:C.P,color:'#F2B84B'}}>{unwritten} {unwritten===1?'bottle has':'bottles have'} no pitch yet.</span>{writing?<span style={{fontSize:14,fontFamily:C.P,color:acc}}>Vinny is writing… a minute or two</span>:<TeamBtn small primary onClick={write} testid="seller-short-write">Have Vinny write {unwritten===1?'it':'them'}</TeamBtn>}</div>}
        {!phone&&<div style={{marginTop:12}}><_SLegend/></div>}</div>
      <div style={{display:phone?'none':'block'}}><div data-cap style={{..._sCaps,fontSize:'10px',color:T.mid,marginBottom:6}}>Show every bottle as</div><div data-testid="seller-view-all" role="group" style={{display:'inline-flex',border:`1px solid ${_alpha(acc,0.6)}`}}>{seg(all,'Summaries','seller-all-summary',true)}{seg(none,'Full pitches','seller-all-full',false)}</div></div></div>
    <div style={{display:'flex',flexDirection:'column',gap:16}}>{B.shortlist.map(f=><SellerBottle key={f.item.id} f={f} focus={focus===f.item.id} shut={isShut(f.item.id)} toggle={()=>setShut(s=>({...s,[f.item.id]:!isShut(f.item.id)}))} open={open}/>)}</div>
    {!B.shortlist.length&&<div data-testid="seller-short-empty" style={{fontSize:15,fontFamily:C.P,color:T.ink2,padding:'8px 0 4px'}}>Nothing on the shortlist. Add a bottle below, or go back to the one we suggested.</div>}
    {back.length>0&&<_SCard title="Taken off" right={`${back.length}`} style={{marginTop:18}} testid="seller-short-off">
      {back.map(f=>row(f,<TeamBtn small onClick={()=>SellerMatch.setShort(f.item.id,true)} testid="seller-short-back">Put back</TeamBtn>))}</_SCard>}
    <_SCard title="Add a bottle" right={full?`The shortlist holds ${SellerMatch.SHORT_CAP} at most`:null} style={{marginTop:18}} testid="seller-short-add">
      <input data-testid="seller-short-search" value={q} onChange={e=>setQ(e.target.value)} placeholder="Search the catalogue by name" style={{..._sFieldS,marginBottom:6}}/>
      <div style={{fontSize:13,fontFamily:C.P,color:T.mid,margin:'6px 0 4px'}}>{q.trim()?`${more.length?'Matching':'No'} wines that can go on their list`:'The next best fits'}</div>
      {more.map(f=>row(f,<TeamBtn small primary disabled={full} onClick={()=>SellerMatch.setShort(f.item.id,true)} testid="seller-short-add-go">Add</TeamBtn>))}</_SCard>
    {SellerMatch.edited()&&<div style={{marginTop:16,display:'flex',gap:12,alignItems:'center',flexWrap:'wrap'}}><TeamBtn small onClick={()=>SellerMatch.resetShort()} testid="seller-short-reset">Back to the suggested shortlist</TeamBtn><span style={{fontSize:13,fontFamily:C.P,color:T.mid}}>Undoes what you added and took off.</span></div>}
  </div>; }

/* ---- the whole catalogue against this list ---- */
function SellerCatalogueTab({B,open}){ const T=useTheme(), acc=_sAcc(), all=SellerMatch.all(), nat=SellerAgency.market()===SellerAgency.ALL, [f,setF]=React.useState(nat?'all':'fit'), [q,setQ]=React.useState('');
  // Every market together opens on every wine, best fit first; a single market opens on what fits this prospect.
  React.useEffect(()=>{ setF(nat?'all':'fit'); },[nat]);
  const groups={fit:all.filter(x=>!x.out&&x.fills.length),none:all.filter(x=>!x.out&&!x.fills.length),out:all.filter(x=>x.out),all}, norm=s=>SellerMatch._norm(s);
  const rows=groups[f].filter(x=>!q||norm([x.item.producer,x.item.name,x.item.region,x.item.country,x.item.grapes.join(' '),x.item.cspc].join(' ')).includes(norm(q)));
  return <div data-testid="seller-catalogue">
    <div style={{marginBottom:18}}><div style={{fontSize:30,lineHeight:1.15,fontWeight:300,fontFamily:C.P}}>{B.agency.name}: <span style={{fontWeight:500,color:acc}}>{groups.fit.length} of {all.length}</span> listings have a place here.</div>
      <div style={{fontSize:15,fontWeight:300,fontFamily:C.P,color:T.ink2,marginTop:8}}>{B.agency.market} catalogue as of {SellerMarket.date(B.agency.fetched+'T12:00:00',{day:'numeric',month:'long',year:'numeric'})}. A row opens the wine's card.</div></div>
    <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',marginBottom:14}}>
      {(nat?[['all','All'],['fit','Fit'],['none','No opening'],['out','Ruled out']]:[['fit','Fit'],['none','No opening'],['out','Ruled out'],['all','All']]).map(([k,l])=><_SPill key={k} on={f===k} onClick={()=>setF(k)} testid={'seller-filter-'+k}>{l} {groups[k].length}</_SPill>)}
      <input data-testid="seller-search" value={q} onChange={e=>setQ(e.target.value)} placeholder="Search a wine, grape or place" aria-label="Search the catalogue" style={{flex:'1 1 200px',maxWidth:320,marginLeft:'auto',background:'transparent',border:'1px solid rgba(255,255,255,0.22)',color:T.ink,padding:'8px 12px',fontSize:14,fontFamily:C.P,borderRadius:0,outline:'none'}}/>
    </div>
    <div style={{border:`1px solid ${_sLine}`}}>{rows.map((x,k)=>{ const i=x.item, sup=SellerCatalogue.supply(i);
      return <div key={i.id} role="button" data-testid="seller-row" data-id={i.id} onClick={()=>open(i.id)} style={{display:'flex',gap:14,alignItems:'center',padding:'11px 16px',cursor:'pointer',borderTop:k?`1px solid ${_sLine}`:'none',..._sRule(T,i.type)}}>
          <div style={{width:40,flexShrink:0,textAlign:'center',fontSize:18,fontWeight:500,fontFamily:C.P,color:x.out?T.mid:_sFit(x.score)}}>{x.out?'–':x.score}</div>
          <div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:500,fontFamily:C.P}}>{_sName(i)}</div>
            <div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:2,lineHeight:1.4}}>{x.out?x.out:x.fills.length?x.reasons[0].text:'Fits their prices, but fills nothing their list is missing'}</div></div>
          <div style={{textAlign:'right',flexShrink:0}}><div style={{fontSize:15,fontFamily:C.P}}>{SellerCatalogue.money(i.price,2)}</div><div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:2}}>{sup.k==='now'?`${sup.n} cs`:sup.k==='store'?'LCBO':sup.k==='transit'?'On the way':sup.k==='order'?'On order':'None'}</div></div>
        </div>; })}
      {!rows.length&&<div style={{padding:'18px 16px',fontSize:14,fontFamily:C.P,color:T.mid}}>Nothing in the catalogue matches that.</div>}</div>
  </div>; }

/* ---- the wine card: everything a seller could need about one bottle ---- */
const _S_TRAITS=[['body','Body','Weight in the mouth: skimmed milk against cream.'],['acid','Acidity','How much it makes your mouth water; more is fresher.'],['tannin','Tannin','The drying grip on your gums, like strong black tea.'],['sweet','Sweetness','From bone dry at one dot to dessert-sweet at five.']];
function SellerWineCard({id,close,open}){ const T=useTheme(), acc=_sAcc(), f=SellerMatch.card(id), ref=React.useRef(null), [bad,setBad]=React.useState(false);
  React.useEffect(()=>{ if(ref.current) ref.current.scrollTop=0; setBad(false); const k=e=>{ if(e.key==='Escape') close(); }; window.addEventListener('keydown',k); return ()=>window.removeEventListener('keydown',k); },[id]);
  if(!f) return null; const i=f.item, wine=i.kind==='wine', sup=SellerCatalogue.supply(i), A=n=>SellerCatalogue.money(n,2), talk=SellerMatch.talk(i), sib=SellerMatch.siblings(i), all=SellerMatch.all();
  const line={fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.6}, sec=(label,body,right)=><div style={{marginTop:22}}><div style={{display:'flex',justifyContent:'space-between',gap:10,alignItems:'baseline',marginBottom:9}}><div style={{..._sCaps,color:T.mid}}>{label}</div>{right}</div>{body}</div>;
  const facts=[[SellerMarket.get().sku,i.cspc],['UPC',i.upc],['Listing',i.listingLabel],['Price shown',i.priced||null],['Listed in',i.where&&i.where.length?i.where.map(w=>`${w.name} ${A(w.price)}`).join(' · '):null],['Pack',`${i.ucs} × ${i.ml}ml`],['Net of tax',i.net?A(i.net):null],['Alcohol',i.abv?`${i.abv}%`:null],['Sugar',i.sugar!=null?`${i.sugar} g/L`:null],['Acidity',i.acidity!=null?`${i.acidity} g/L`:null],['pH',i.ph],['Serve at',i.temp?`${i.temp}°C`:null],['Ageing',i.ageing],['Designation',i.designation],['Certified',i.certs.join(', ')],['Supplier',i.supplier],['Vintage',i.vintage||(wine?'Not on the sheet':null)]].filter(x=>x[1]!=null&&x[1]!=='');
  return <div data-testid="seller-card-layer" style={{position:'absolute',inset:0,zIndex:40,display:'flex',justifyContent:'flex-end'}}>
    <div onClick={close} style={{position:'absolute',inset:0,background:'rgba(0,0,0,0.62)'}}/>
    <div ref={ref} role="dialog" aria-modal="true" aria-label={_sName(i)} data-testid="seller-card" data-id={i.id} style={{position:'relative',width:'min(100%, 680px)',height:'100%',overflowY:'auto',background:'#060606',borderLeft:`1px solid ${_sLine}`,padding:'calc(env(safe-area-inset-top) + 22px) 24px calc(env(safe-area-inset-bottom) + 40px)',..._sRule(T,i.type)}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,marginBottom:16}}><div style={{..._sCaps,color:acc}}>{wine?i.type==='rosé'?'Rosé':i.type.charAt(0).toUpperCase()+i.type.slice(1):i.family||'Spirit'} · {i.country}</div>
        <div role="button" tabIndex={0} data-testid="seller-card-close" aria-label="Close" onClick={close} style={{width:34,height:34,border:'1px solid rgba(255,255,255,0.22)',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',fontSize:18,fontFamily:C.P}}>×</div></div>
      {/* The head is a sheet of warm paper. The catalogue's bottle shots are on white: multiplied onto the paper the white
          drops out, so the bottle stands on the page instead of in a white box on black. */}
      <div data-testid="seller-card-head" style={{display:'flex',gap:22,alignItems:'center',background:'linear-gradient(135deg,#F6F2EA,#E9E2D4)',color:'#15110A',padding:'22px 24px',margin:'0 -24px',borderTop:`3px solid ${_TYPE_COLORS[{rosé:'rose',sweet:'dessert'}[i.type]||i.type]||_TYPE_COLORS.red}`}}>
        {i.img&&!bad&&<img data-testid="seller-card-img" src={i.img} alt={`${_sName(i)} bottle`} onError={()=>setBad(true)} style={{width:112,height:250,flexShrink:0,objectFit:'contain',display:'block',mixBlendMode:'multiply',filter:'drop-shadow(0 10px 12px rgba(21,17,10,0.22))'}}/>}
        <div style={{flex:1,minWidth:0}}>
          {i.houseLogo&&i.houseLogo!==i.img&&<img data-testid="seller-card-logo" src={i.houseLogo} alt={`${i.producer} logo`} onError={e=>{ e.target.style.display='none'; }} style={{maxWidth:120,maxHeight:44,objectFit:'contain',objectPosition:'left center',display:'block',mixBlendMode:'multiply',marginBottom:8}}/>}
          <div style={{fontSize:14,fontFamily:C.P,color:'#5c5448',fontWeight:500}}>{i.producer}</div>
          <div data-testid="seller-card-name" style={{fontSize:28,fontWeight:300,fontFamily:C.P,lineHeight:1.15,marginTop:3,color:'#15110A'}}>{i.name}{i.vintage?` ${i.vintage}`:''}{SellerCatalogue.format(i)?` · ${SellerCatalogue.format(i)}`:''}</div>
          <div style={{fontSize:14,fontFamily:C.P,color:'#3d372e',lineHeight:1.6,marginTop:8}}>{SellerMatch.placeLine(i)}</div>
          {wine&&i.grapes.length>0&&<div style={{fontSize:14,fontFamily:C.P,color:'#15110A',lineHeight:1.6,marginTop:4,fontWeight:500}}>{SellerMatch.grapeLine(i)}{i.basis.grapes!=='sheet'&&<span style={{fontWeight:400,color:'#5c5448'}}> (typical, not on the sheet)</span>}</div>}
          {wine&&i.flavours.length>0&&<div style={{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center',marginTop:12}}>{i.flavours.map(x=><span key={x} data-pill style={{..._sCaps,fontSize:'11px',padding:'3px 8px',border:'1px solid rgba(21,17,10,0.45)',color:'#15110A'}}>{x}</span>)}{i.basis.flavours!=='sheet'&&<span data-cap style={{..._sCaps,fontSize:'10px',color:'#5c5448'}}>Our estimate</span>}</div>}
        </div>
      </div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:0,marginTop:20}}>
        <_STile label="Price" value={A(i.price)} note={i.reduced?`reduced from ${A(i.reduced)}`:'a bottle'}/>
        <_STile label="Case" value={A(SellerCatalogue.caseCost(i))} note={`${i.ucs} × ${i.ml}ml`}/>
        <_STile label="Supply" value={sup.k==='now'?`${sup.n} cases`:sup.k==='store'?'LCBO only':sup.k==='transit'?`${sup.n} coming`:sup.line} note={[i.stock.warehouse?`${i.stock.warehouse} ${sup.where||'in the warehouse'}`:null,i.stock.store?`${i.stock.store} in LCBO stores`:null,...(i.stock.transit||[]).map(t=>`${t.qty} in transit${t.eta?`, ETA ${t.eta}`:''}`)].filter(Boolean).join(' · ')||'nothing in stock'}/>
      </div>

      {/* At this restaurant */}
      <div data-testid="seller-card-fit" style={{marginTop:22,border:`1px solid ${f.out?_sLine:_alpha(acc,0.35)}`,padding:'16px 18px'}}>
        <div style={{..._sCaps,color:acc,marginBottom:10}}>At {(TeamData.get().venue||{}).name}</div>
        {f.out?<div style={{...line,color:T.ink}}>{f.out}.</div>:<>
          <div style={{display:'flex',gap:14,alignItems:'center'}}><_SScore f={f}/><div style={{minWidth:0}}><div style={{..._sCaps,color:_sFit(f.score)}}>{f.fills.length?f.word:'No opening'}</div><div style={{fontSize:16,fontFamily:C.P,color:T.ink,lineHeight:1.5,marginTop:4}}>{f.pitch.say||(f.fills.length?`Answers: ${f.fills.map(o=>o.title).join('; ')}.`:'It fits their prices, but fills nothing their list is missing.')}</div></div></div>
          <div style={{marginTop:14}}><_SPrices f={f} cols={2}/></div>
          <_SPitch f={f} open={open} card/>
          {(()=>{ const on=SellerMatch.shortlist().some(x=>x.item.id===i.id), full=!on&&SellerMatch.shortFull(); return <div style={{marginTop:16,paddingTop:14,borderTop:`1px solid ${_sLine}`,display:'flex',gap:12,alignItems:'center',flexWrap:'wrap'}}>
            <TeamBtn small primary={!on} disabled={full} onClick={()=>SellerMatch.setShort(i.id,!on)} testid="seller-card-short">{on?'Take off the shortlist':'Add to the shortlist'}</TeamBtn>
            <span data-testid="seller-card-short-state" style={{fontSize:13,fontFamily:C.P,color:T.mid}}>{on?'On your shortlist for this visit.':full?`The shortlist holds ${SellerMatch.SHORT_CAP} at most.`:'Not on your shortlist.'}</span></div>; })()}</>}
      </div>

      <SellerPriorityCard item={i}/>
      {wine&&i.style&&sec('Taste profile',<div style={{display:'grid',gridTemplateColumns:'auto auto minmax(0,1fr)',gap:'9px 14px',alignItems:'center'}}>{_S_TRAITS.filter(([k])=>k!=='tannin'||['red','fortified','orange'].includes(i.type)).map(([k,l,how])=><React.Fragment key={k}>
          <span style={{fontSize:14,fontWeight:500,fontFamily:C.P}}>{l}</span>
          <span aria-label={`${i.style[k]} out of 5`} style={{display:'inline-flex',gap:4}}>{[1,2,3,4,5].map(n=><span key={n} style={{width:10,height:10,borderRadius:5,background:n<=i.style[k]?_sTypeCol(T,i.type):'rgba(255,255,255,0.14)'}}/>)}</span>
          <span style={{fontSize:13,fontFamily:C.P,color:T.mid,lineHeight:1.4}}>{how}{i.measured&&i.measured[k]&&<span data-testid="seller-measured" style={{color:'#6FD79C'}}> · measured: {i.measured[k]}</span>}</span></React.Fragment>)}</div>,<_SBasis b={i.measured?'sheet':'estimate'}/>)}

      {SellerAcclaim.of(i).length>0&&sec('Scores and awards',<_SAcclaim item={i}/>)}
      {talk.length>0&&sec('How to talk about it',<div>{talk.map((x,k)=><div key={k} data-testid="seller-talk" style={{padding:'10px 0',borderTop:k?`1px solid ${_sLine}`:'none'}}><div style={{display:'flex',justifyContent:'space-between',gap:10,alignItems:'baseline'}}><span style={{fontSize:14,fontWeight:500,fontFamily:C.P}}>{x.label}</span><_SBasis b={x.basis}/></div><div style={{...line,marginTop:3}}>{x.text}</div></div>)}</div>)}

      {sec('From the product sheet',<div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:0,border:`1px solid ${_sLine}`}}>{facts.map(([l,v],k)=><div key={l} style={{padding:'9px 13px',borderTop:k>1?`1px solid ${_sLine}`:'none',borderLeft:k%2?`1px solid ${_sLine}`:'none',minWidth:0}}><div style={{..._sCaps,fontSize:'10px',color:T.mid}}>{l}</div><div style={{fontSize:14,fontFamily:C.P,color:T.ink,marginTop:2,overflowWrap:'anywhere'}}>{v}</div></div>)}</div>)}

      {sib.length>0&&sec('Other sizes and years',<div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{sib.map(x=>{ const g=all.find(y=>y.item.id===x.id); return <span key={x.id} role="button" data-pill onClick={()=>open(x.id)} style={{padding:'6px 10px',border:'1px solid rgba(255,255,255,0.22)',fontSize:13,fontFamily:C.P,cursor:'pointer'}}>{[x.vintage,SellerCatalogue.format(x)||'750ml'].filter(Boolean).join(' · ')} · {A(x.price)}{g&&!g.out?<span style={{color:_sFit(g.score),fontWeight:600}}> {g.score}</span>:null}</span>; })}</div>)}
      {i.lcbo&&<div style={{marginTop:22}}><a data-testid="seller-lcbo" href={i.lcbo} target="_blank" rel="noopener noreferrer" style={{..._sCaps,color:acc,textDecoration:'none',border:`1px solid ${acc}`,padding:'9px 14px',display:'inline-block'}}>See it at {(SellerMarket.get().board||{name:'the shop'}).name}</a></div>}
      <div style={{fontSize:13,fontFamily:C.P,color:T.mid,lineHeight:1.5,marginTop:22}}>From {SellerCatalogue.agency().name}'s {SellerCatalogue.agency().market} catalogue, read {SellerCatalogue.agency().fetched}. Check price and stock before quoting them.</div>
    </div>
  </div>; }

/* ---- the cheat sheet: one page for the meeting ---- */
function SellerSheet({B}){ const T=useTheme(), acc=_sAcc(), ref=React.useRef(null), M=n=>TeamData.money(Math.round(n)), can=B.openings.filter(o=>o.wines.length);
  const print=()=>{ try{ const w=window.open('','_blank'); if(!w) return; w.document.write(`<!doctype html><title>${B.venue.name}: cheat sheet</title><link rel="stylesheet" href="/fonts/fonts.css"><style>*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style><body style="margin:24px;font-family:Poppins,sans-serif">${ref.current.outerHTML}</body>`); w.document.close(); setTimeout(()=>w.print(),400); }catch(e){} };
  const ink='#15110A', mid='#5c5c63', rule='#d9d6cf', cell={padding:'8px 8px',fontSize:'11px',lineHeight:1.42,verticalAlign:'top',borderTop:`1px solid ${rule}`,fontFamily:C.P,color:ink}, th={...cell,borderTop:'none',fontSize:'9px',letterSpacing:'0.1em',textTransform:'uppercase',color:mid,fontWeight:500,textAlign:'left'};
  const gl=TeamBuyer.wines().filter(TeamData.byGlass).map(w=>SellerMatch._m(w.glass)), bt=TeamBuyer.wines().map(w=>SellerMatch._m(w.bottle)).filter(Boolean);
  return <div data-testid="seller-sheet">
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-end',gap:16,flexWrap:'wrap',marginBottom:18}}>
      <div><div style={{fontSize:30,lineHeight:1.15,fontWeight:300,fontFamily:C.P}}>One page for the <span style={{fontWeight:500,color:acc}}>meeting</span>.</div><div style={{fontSize:15,fontWeight:300,fontFamily:C.P,color:T.ink2,marginTop:8}}>What to know about their list, and each bottle with the one thing to say.</div></div>
      <TeamBtn primary onClick={print} testid="seller-print">Print</TeamBtn></div>
    <div style={{overflowX:'auto'}}><div ref={ref} data-testid="seller-paper" style={{background:'#fff',color:ink,padding:'26px 28px',minWidth:760,fontFamily:C.P}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:12,borderBottom:`2px solid ${ink}`,paddingBottom:8}}><div style={{fontSize:'20px',fontWeight:600}}>{B.venue.name} <span style={{fontWeight:300}}>· {B.venue.city}</span></div><div style={{fontSize:'10px',letterSpacing:'0.1em',textTransform:'uppercase',color:mid}}>{B.agency.name} · {SellerMarket.date(new Date())}</div></div>
      <div style={{fontSize:'9px',letterSpacing:'0.1em',textTransform:'uppercase',color:mid,fontWeight:500,margin:'14px 0 5px'}}>Their list</div>
      <div style={{fontSize:'11px',lineHeight:1.55,color:ink}}>
        <div>{TeamBuyer.wines().length} wines, {gl.length} by the glass ({M(Math.min(...gl))} to {M(Math.max(...gl))}); bottles from {M(Math.min(...bt))}.</div>
        <div>They put about {B.multiple.low.toFixed(1)}× on a {SellerCatalogue.money(20)} bottle and {B.multiple.high.toFixed(1)}× on a {SellerCatalogue.money(100)} one (our estimate{B.multiple.exact?`, checked against ${B.ours.map(o=>TeamData.nick(o.wine)).join(', ')}`:''}); a glass is the bottle ÷ {B.glassRatio.toFixed(1)}.</div>
        {B.ours.map(o=><div key={o.item.id}>Already ours: {TeamData.short(o.wine)} at {M(o.bottle)}.</div>)}
        <div>Openings: {can.slice(0,6).map(o=>o.title.charAt(0).toLowerCase()+o.title.slice(1)).join('; ')}.</div>
      </div>
      <div style={{fontSize:'9px',letterSpacing:'0.1em',textTransform:'uppercase',color:mid,fontWeight:500,margin:'16px 0 2px'}}>The bottles</div>
      <table style={{width:'100%',borderCollapse:'collapse'}}><thead><tr><th style={{...th,width:34}}>Fit</th><th style={{...th,width:'19%'}}>Bottle</th><th style={{...th,width:76}}>Cost</th><th style={{...th,width:88}}>On their list</th><th style={th}>One thing to say</th><th style={{...th,width:'24%'}}>Why, and what to pour it with</th></tr></thead>
        <tbody>{B.shortlist.map(f=>{ const i=f.item, sweet=_sSweet(f), col=_sFit(f.score,true), top=f.pitch.pairings[0]; return <tr key={i.id} data-testid="seller-sheet-row">
          <td style={cell}><span data-testid="seller-sheet-fit" style={{display:'inline-block',minWidth:26,textAlign:'center',padding:'3px 4px',background:col,color:'#fff',fontWeight:600}}>{f.score}</span></td>
          <td style={cell}><div style={{fontWeight:600}}>{_sName(i)}</div><div style={{color:mid}}>{SellerMatch.placeLine(i)}</div><div style={{color:mid}}>{i.flavours.join(', ')}</div><div style={{color:mid}}>{SellerMarket.get().sku} {i.cspc}</div>{SellerMatch.serve(i).length>0&&<div data-testid="seller-sheet-serve" style={{color:ink,marginTop:2}}>{SellerMatch.serve(i).join(' · ')}</div>}</td>
          <td style={cell}>{SellerCatalogue.money(i.price,2)}<div style={{color:mid}}>{i.ucs} × {SellerCatalogue.money(f.pitch.maths.cost,2)}</div><div style={{color:mid}}>{SellerCatalogue.supply(i).k==='now'?`${SellerCatalogue.supply(i).n} cs`:SellerCatalogue.supply(i).line}</div></td>
          <td style={cell}>{sweet?<>{SellerMarket.get().pour.label} glass<div style={{color:mid}}>{SellerCatalogue.money(f.pitch.maths.pourCost,2)} a pour</div></>:<>About {M(f.landing.bottle)}<div style={{color:mid}}>{f.landing.x.toFixed(1)}× cost</div>{f.landing.glass&&<div style={{color:mid}}>{M(f.landing.glass)} a glass</div>}</>}</td>
          <td style={{...cell,fontWeight:500}}>{f.pitch.say}</td>
          <td style={cell}>{f.fills.slice(0,2).map((o,k)=><div key={k}>{o.title}.</div>)}{top&&<div style={{marginTop:3}}><span style={{fontWeight:600}}>{top.dish.name}.</span> {top.why}</div>}{f.pitch.pairings.length>1&&<div style={{color:mid,marginTop:2}}>Also: {f.pitch.pairings.slice(1,4).map(x=>x.dish.name).join(', ')}.</div>}</td></tr>; })}</tbody></table>
      <div style={{fontSize:'9px',color:mid,marginTop:12,lineHeight:1.5}}>Fit is the reasons added up, not a forecast: green is the strongest fit, red the weakest. List prices and style are estimates; costs, pack sizes and stock are from the {B.agency.short} catalogue of {B.agency.fetched}.</div>
    </div></div>
  </div>; }
/* ---- what to bring: the bottles to taste in the meeting ---- */
function SellerBring({B,open}){ const T=useTheme(), acc=_sAcc(), [min,setMin]=React.useState(SellerMatch.BRING_DEFAULT), [packed,setPacked]=React.useState({}), K=SellerMatch.bring(min), [ref,w]=_c2Width(), wide=w>=760;
  const done=K.rows.filter(r=>packed[r.item.id]).length, cap={..._sCaps,fontSize:'10px',color:T.mid};
  return <div ref={ref} data-testid="seller-bring">
    <div style={{marginBottom:18}}><div style={{fontSize:30,lineHeight:1.15,fontWeight:300,fontFamily:C.P}}><span data-testid="seller-bring-count" style={{fontWeight:500,color:acc}}>{K.rows.length} bottle{K.rows.length===1?'':'s'}</span> to taste at {B.venue.name}.</div>
      <div style={{fontSize:15,fontWeight:300,fontFamily:C.P,color:T.ink2,marginTop:8,lineHeight:1.5}}>One bottle of each wine, best fit first. Raise the fit to carry less, lower it to carry more.</div></div>
    <div style={{display:'flex',gap:'10px 14px',flexWrap:'wrap',alignItems:'center',marginBottom:14}}>
      <span data-cap style={cap}>Fit of at least</span>
      <div data-testid="seller-bring-filters" style={{display:'flex',gap:8,flexWrap:'wrap'}}>
        {[...new Set([...SellerMatch.BRING_STEPS,SellerMatch.BRING_DEFAULT])].sort((a,b)=>b-a).map(t=><_SPill key={t} on={min===t} onClick={()=>setMin(t)} testid={'seller-bring-'+t}>{t?`${t}+`:'Any fit'} · {t===SellerMatch.BRING_DEFAULT?SellerMatch.bring(t).rows.length:K.counts[t]}</_SPill>)}
      </div>
    </div>
    <div style={{display:'grid',gridTemplateColumns:`repeat(${wide?4:2},minmax(0,1fr))`,gap:0,marginBottom:16}}>
      <_STile label="To carry" value={K.rows.length} note={`${done} packed`}/>
      <_STile label="To chill" value={K.cold} note="sparkling, white, rosé and sweet, before you leave"/>
      <_STile label="Sample cost" value={SellerCatalogue.money(K.cost,2)} note="one bottle of each at list price"/>
      <_STile label="Not to hand" value={K.missing.length} note={K.missing.length?'not in our warehouse: source these first':'everything is in the warehouse'} col={K.missing.length?'#F2B84B':undefined}/>
    </div>
    <div style={{border:`1px solid ${_sLine}`}}>
      {K.rows.map((r,k)=>{ const i=r.item, on=!!packed[i.id]; return <div key={i.id} data-testid="seller-bring-row" data-id={i.id} data-score={r.score} style={{display:'flex',gap:14,alignItems:'center',padding:'12px 16px',borderTop:k?`1px solid ${_sLine}`:'none',..._sRule(T,i.type),opacity:on?0.55:1}}>
        <div role="checkbox" tabIndex={0} aria-checked={on} aria-label={`${SellerCatalogue.short(i)} packed`} data-testid="seller-bring-pack" onClick={()=>setPacked(p=>({...p,[i.id]:!on}))} onKeyDown={e=>{ if(e.key===' '||e.key==='Enter'){ e.preventDefault(); setPacked(p=>({...p,[i.id]:!on})); } }} style={{width:22,height:22,flexShrink:0,border:`1px solid ${on?acc:'rgba(255,255,255,0.35)'}`,background:on?acc:'transparent',color:inkOn(acc),display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',fontSize:'14px',fontWeight:700,fontFamily:C.P}}>{on?'✓':''}</div>
        <_SScore f={r.f} small/>
        <div style={{flex:1,minWidth:0}}>
          <div style={{display:'flex',gap:10,alignItems:'baseline',flexWrap:'wrap'}}><span role="button" onClick={()=>open(i.id)} style={{fontSize:16,fontWeight:500,fontFamily:C.P,cursor:'pointer'}}>{SellerCatalogue.label(i)}</span>{r.shortlisted&&<_STag text="Shortlist" tone={acc}/>}</div>
          <div style={{fontSize:14,fontFamily:C.P,color:T.ink2,marginTop:3,lineHeight:1.45}}>{r.answers.join(' · ')}</div>
          {r.sample.id!==i.id&&<div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:2}}>Pitched in {SellerCatalogue.format(i)}; taste it from the 750ml.</div>}
        </div>
        <div style={{textAlign:'right',flexShrink:0}}>
          <div style={{fontSize:14,fontFamily:C.P,color:r.cold?'#9CC9F5':T.ink2}}>{r.chill}{r.temp?` · ${r.temp}°C`:''}</div>
          <div style={{fontSize:13,fontFamily:C.P,color:r.toHand?T.mid:'#F2B84B',marginTop:2}}>{r.toHand?`${r.supply.n} cs ${r.supply.where}`:r.supply.line}</div>
        </div>
      </div>; })}
      {!K.rows.length&&<div style={{padding:'18px 16px',fontSize:14,fontFamily:C.P,color:T.mid}}>No bottle fits that well. Lower the fit.</div>}
    </div>
    <div style={{fontSize:13,fontFamily:C.P,color:T.mid,lineHeight:1.5,marginTop:12}}>Fit is the reasons added up, not a forecast. Serving temperatures are from the product sheet where it gives one.</div>
  </div>; }
/* ---- Ask Vinny: a quick answer, bottom right on every page ---- */
/* The rep types a question (about this restaurant, a bottle, or wine at large) and gets two or three sentences to say,
   from what Vinterest holds (SellerAsk). It sits over the wine card too, and knows which bottle is open. */
/* A bottle Vinny's answer is about: its name, its size when it isn't a 750ml, and its price to the buyer, outlined in the
   wine's colour. A tap opens its card. */
function _SAskWine({item,onClick}){ const T=useTheme(), f=SellerCatalogue.format(item); return <span role="button" tabIndex={0} data-pill data-testid="seller-ask-wine" data-id={item.id} onClick={onClick} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); onClick(); } }}
  style={{display:'inline-flex',alignItems:'center',gap:8,padding:'6px 10px',border:`1px solid ${_alpha(_sTypeCol(T,item.type),0.75)}`,fontSize:13,fontFamily:C.P,color:T.ink,cursor:'pointer',maxWidth:'100%'}}>
    <span style={{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{SellerCatalogue.label(item)}{f?' · '+f:''}</span><span style={{color:T.mid,flexShrink:0}}>{SellerCatalogue.money(item.price,2)}</span></span>; }
/* Vinny's notices (SellerNotice): what finished while the rep waited, said in one line that pops up over whatever is
   open (bottom right above Ask Vinny; down from the top on a phone), goes by itself after a few seconds or on its ×,
   and can carry one link to where the result is. A pointer or a finger resting on one keeps it up. */
function _SNotice({n,go,can,phone}){ const T=useTheme(), acc=_sAcc(), [hold,setHold]=React.useState(false), col=n.warn?'#F2B84B':acc;
  React.useEffect(()=>{ if(hold||n.stay) return; const t=setTimeout(()=>SellerNotice.dismiss(n.id),SellerNotice.ms(n)); return ()=>clearTimeout(t); },[hold,n.id]);
  return <div data-testid="seller-notice" data-warn={n.warn?'1':'0'} role="status" onMouseEnter={()=>setHold(true)} onMouseLeave={()=>setHold(false)} onTouchStart={()=>setHold(true)}
    style={{pointerEvents:'auto',display:'flex',gap:12,alignItems:'flex-start',padding:'12px 12px 12px 14px',background:'#0c0c0d',border:`1px solid ${_alpha(col,0.55)}`,borderLeft:`3px solid ${col}`,boxShadow:'0 10px 40px rgba(0,0,0,0.7)',color:T.ink,animation:`${phone?'sNoticeDown':'sNoticeUp'} .28s ease both`}}>
    <div style={{flex:1,minWidth:0}}>
      <div style={{..._sCaps,fontSize:'10px',color:col}}>Vinny</div>
      <div data-testid="seller-notice-text" style={{fontSize:14,fontFamily:C.P,lineHeight:1.45,marginTop:4}}>{n.text}</div>
      {go&&n.go&&(!can||can(n.go))&&<div role="button" tabIndex={0} data-testid="seller-notice-go" onClick={()=>{ go(n.go); SellerNotice.dismiss(n.id); }} onKeyDown={e=>{ if(e.key==='Enter'){ go(n.go); SellerNotice.dismiss(n.id); } }} style={{..._sCaps,fontSize:'11px',color:acc,cursor:'pointer',marginTop:8,display:'inline-block'}}>{n.label||'Show me'} →</div>}
    </div>
    <span role="button" tabIndex={0} aria-label="Dismiss" data-testid="seller-notice-close" onClick={()=>SellerNotice.dismiss(n.id)} onKeyDown={e=>{ if(e.key==='Enter') SellerNotice.dismiss(n.id); }} style={{fontSize:'22px',lineHeight:'18px',color:T.ink2,cursor:'pointer',fontFamily:C.P,padding:'0 4px'}}>×</span>
  </div>; }
function SellerNotices({go,can,phone,lift}){ const [,tick]=React.useState(0);
  React.useEffect(()=>{ const f=()=>tick(x=>x+1); window.addEventListener('vinterest:seller-notice',f); return ()=>window.removeEventListener('vinterest:seller-notice',f); },[]);
  const up=SellerNotice.up(); if(!up.length) return null;
  return <div data-testid="seller-notices" aria-live="polite" style={{position:'absolute',zIndex:70,pointerEvents:'none',display:'flex',flexDirection:'column',gap:8,
      ...(phone?{top:'calc(env(safe-area-inset-top) + 8px)',left:10,right:10}:{right:'calc(env(safe-area-inset-right) + 20px)',bottom:`calc(env(safe-area-inset-bottom) + ${lift?78:20}px)`,width:360})}}>
    <style>{'@keyframes sNoticeUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}@keyframes sNoticeDown{from{opacity:0;transform:translateY(-12px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion: reduce){[data-testid=seller-notice]{animation:none!important}}'}</style>
    {up.map(n=><_SNotice key={n.id} n={n} go={go} can={can} phone={phone}/>)}
  </div>; }
function SellerAskVinny({tab,card,show,ctl}){ const T=useTheme(), acc=_sAcc(), own=React.useState(false), [open,setOpen]=ctl||own, [log,setLog]=React.useState([]), [q,setQ]=React.useState(''), [busy,setBusy]=React.useState(false), [err,setErr]=React.useState(null), boxRef=React.useRef(null), endRef=React.useRef(null), phone=useLayoutSize()==='phone';
  const send=text=>{ const ask=String(text||q).trim(); if(!ask||busy) return; setQ(''); setErr(null); setBusy(true); setLog(l=>[...l,{q:ask}]);
    SellerAsk.ask(ask,{focus:card||null}).then(r=>{ setLog(l=>l.map((x,i)=>i===l.length-1?{...x,...r}:x)); }).catch(e=>{ setLog(l=>l.slice(0,-1)); setErr((e&&e.message)||"Vinny couldn't answer that just now."); setQ(ask); }).finally(()=>setBusy(false)); };
  React.useEffect(()=>{ if(open&&boxRef.current) boxRef.current.focus(); },[open]);
  React.useEffect(()=>{ if(endRef.current&&endRef.current.scrollIntoView) endRef.current.scrollIntoView({block:'end'}); },[log,busy]);
  const [,ntick]=React.useState(0); React.useEffect(()=>{ const f=()=>ntick(x=>x+1); window.addEventListener('vinterest:seller-notice',f); return ()=>window.removeEventListener('vinterest:seller-notice',f); },[]);
  const sugs=SellerAsk.suggest(tab,card), cap={..._sCaps,fontSize:'10px',color:T.mid}, said=SellerNotice.list().slice(-4);
  if(!open&&ctl) return null;
  if(!open) return <div role="button" tabIndex={0} data-testid="seller-ask-open" aria-label="Ask Vinny" onClick={()=>setOpen(true)} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); setOpen(true); } }}
    style={{position:'absolute',right:'calc(env(safe-area-inset-right) + 20px)',bottom:'calc(env(safe-area-inset-bottom) + 20px)',zIndex:60,..._sCaps,padding:'13px 18px',background:acc,color:inkOn(acc),cursor:'pointer',boxShadow:'0 6px 24px rgba(0,0,0,0.55)'}}>Ask Vinny</div>;
  return <div data-testid="seller-ask" role="dialog" aria-label="Ask Vinny" style={{position:'absolute',right:phone?0:'calc(env(safe-area-inset-right) + 20px)',bottom:phone?0:'calc(env(safe-area-inset-bottom) + 20px)',left:phone?0:'auto',zIndex:60,width:phone?'auto':400,maxHeight:phone?'82%':'min(640px, 80%)',display:'flex',flexDirection:'column',background:'#0c0c0d',border:`1px solid ${_alpha(acc,0.5)}`,boxShadow:'0 10px 40px rgba(0,0,0,0.7)',color:T.ink}}>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,padding:'12px 16px',borderBottom:`1px solid ${_sLine}`}}>
      <div style={{minWidth:0}}><div style={{..._sCaps,color:acc}}>Ask Vinny</div>
        <div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:2,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{card&&SellerCatalogue.item(card)?`About ${SellerCatalogue.short(SellerCatalogue.item(card))}, or anything else`:`About ${SellerMatch.venue().name}, our wines, or wine at large`}</div></div>
      <div style={{display:'flex',gap:14,alignItems:'center',flexShrink:0}}>
        {(log.length>0||said.length>0)&&<span role="button" data-testid="seller-ask-clear" onClick={()=>{ SellerAsk.reset(); SellerNotice.clear(); setLog([]); setErr(null); }} style={{...cap,cursor:'pointer'}}>Clear</span>}
        <span role="button" aria-label="Close" data-testid="seller-ask-close" onClick={()=>setOpen(false)} style={{fontSize:'22px',lineHeight:1,color:T.ink2,cursor:'pointer',fontFamily:C.P}}>×</span></div>
    </div>
    <div style={{flex:1,minHeight:0,overflowY:'auto',padding:'14px 16px'}}>
      {said.map(n=><div key={'n'+n.id} data-testid="seller-ask-said" style={{marginBottom:12,padding:'10px 12px',borderLeft:`3px solid ${n.warn?'#F2B84B':acc}`,background:_alpha(n.warn?'#F2B84B':acc,0.07),fontSize:14,fontFamily:C.P,lineHeight:1.45}}><span style={{...cap,color:n.warn?'#F2B84B':acc,marginRight:8}}>Vinny · {new Date(n.at).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}</span>{n.text}</div>)}
      {!log.length&&<div><div style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginBottom:12}}>A quick answer you can say out loud, from what we hold on this list, our catalogue and wine itself.</div>
        <div style={cap}>Try</div>
        <div style={{display:'flex',flexDirection:'column',gap:8,marginTop:8}}>{sugs.map((x,i)=><div key={i} role="button" data-testid="seller-ask-suggest" onClick={()=>send(x)} style={{fontSize:14,fontFamily:C.P,color:T.ink,padding:'10px 12px',border:`1px solid ${_sLine}`,cursor:'pointer',lineHeight:1.4}}>{x}</div>)}</div></div>}
      {log.map((m,i)=><div key={i} style={{marginBottom:16}}>
        <div data-testid="seller-ask-q" style={{fontSize:14,fontFamily:C.P,color:T.mid,lineHeight:1.45}}>{m.q}</div>
        {m.answer&&<div data-testid="seller-ask-a" style={{marginTop:8,padding:'12px 14px',borderLeft:`3px solid ${acc}`,background:_alpha(acc,0.07),fontSize:15,fontFamily:C.P,lineHeight:1.55}}>{m.answer}</div>}
        {m.wines&&m.wines.length>0&&<div data-testid="seller-ask-wines" style={{display:'flex',flexWrap:'wrap',gap:6,marginTop:8}}>{m.wines.map(id=>{ const it=SellerCatalogue.item(id); return it?<_SAskWine key={id} item={it} onClick={()=>{ if(show) show(id); if(phone) setOpen(false); }}/>:null; })}</div>}
        {m.note&&<div data-testid="seller-ask-note" style={{marginTop:6,fontSize:13,fontFamily:C.P,color:'#F2B84B',lineHeight:1.45}}>For you: {m.note}</div>}
        {m.used&&m.used.length>0&&<div data-testid="seller-ask-used" style={{marginTop:6,fontSize:13,fontFamily:C.P,color:T.mid,lineHeight:1.45}}>From {[...new Set(m.used.map(u=>u.title?`${u.src}: ${u.title}`:u.src))].join(' · ')}</div>}
      </div>)}
      {busy&&<div data-testid="seller-ask-busy" style={{fontSize:14,fontFamily:C.P,color:acc}}>Vinny is looking…</div>}
      {err&&<div data-testid="seller-ask-error" style={{fontSize:14,fontFamily:C.P,color:'#F2B84B',lineHeight:1.45}}>{err}</div>}
      <div ref={endRef}/>
    </div>
    <form onSubmit={e=>{ e.preventDefault(); send(); }} style={{display:'flex',gap:8,padding:'12px 16px calc(env(safe-area-inset-bottom) + 12px)',borderTop:`1px solid ${_sLine}`}}>
      <input ref={boxRef} id="seller-ask-box" data-testid="seller-ask-box" value={q} onChange={e=>setQ(e.target.value)} maxLength={SellerAsk.MAX_Q} placeholder="Ask anything about the wine or the list" aria-label="Your question" autoComplete="off"
        style={{flex:1,minWidth:0,background:'transparent',border:`1px solid ${_sLine}`,color:T.ink,padding:'10px 12px',fontSize:'16px',fontFamily:C.P,outline:'none'}}/>
      <TeamBtn primary onClick={()=>send()} testid="seller-ask-send">Ask</TeamBtn>
    </form>
  </div>; }
Object.assign(window,{_SNote,SellerAskVinny,SellerBring,SellerLogo,SellerBrief,SellerShortlist,SellerCatalogueTab,SellerSheet,SellerWineCard,_S_FLAT,_sFit});

/* A new prospect from the rep's own files (seller-intake.js): the restaurant's name, its wine list, menu and cocktail
   list as PDFs or photos, read while the rep watches, checked on one screen, then built into a brief. It covers the
   page; nothing is kept beyond the visit. */
function _SFiles({label,need,hint,files,add,drop,testid,put}){ const T=useTheme(), acc=_sAcc(), ref=React.useRef(null), [url,setUrl]=React.useState(''), [web,setWeb]=React.useState({busy:false,err:null});
  // A list that is a web page, not a file: its address, read as the page is published.
  const fetchUrl=()=>{ if(!url.trim()||web.busy||!put) return; setWeb({busy:true,err:null}); SellerIntake.fromWeb(url,label,true).then(f=>{ put(f); setUrl(''); setWeb({busy:false,err:null}); }).catch(e=>setWeb({busy:false,err:(e&&e.message)||"That address couldn't be read."})); };
  return <div data-testid={testid} style={{border:`1px solid ${files.length?_alpha(acc,0.5):_sLine}`,padding:'16px 18px',minWidth:0,display:'flex',flexDirection:'column',gap:10}}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:10}}><span style={{..._sCaps,color:T.ink}}>{label}</span><span style={{..._sCaps,fontSize:'10px',color:need?acc:T.mid}}>{need?'Needed':'If you have it'}</span></div>
    <div style={{fontSize:14,fontFamily:C.P,color:T.mid,lineHeight:1.45}}>{hint}</div>
    {files.map((f,i)=><div key={i} data-testid="seller-intake-file" style={{display:'flex',justifyContent:'space-between',gap:10,alignItems:'center',fontSize:14,fontFamily:C.P,color:f.big?'#F2B84B':T.ink}}>
      <span style={{minWidth:0,lineHeight:1.4}}>{f.web?<a data-testid="seller-intake-source" href={f.web} target="_blank" rel="noopener noreferrer" style={{color:'inherit',textDecoration:'underline',textUnderlineOffset:3}}>{f.name}</a>:f.name}{f.big?' · too large to read (over 4MB for two pages): send it as photos or a smaller PDF':f.parts?` · ${f.parts.length} parts`:''}</span>
      <span role="button" aria-label={'Remove '+f.name} onClick={()=>drop(i)} style={{color:T.mid,cursor:'pointer',fontSize:'18px',lineHeight:1}}>×</span></div>)}
    <input ref={ref} type="file" accept="application/pdf,.pdf,image/*" multiple data-testid={testid+'-input'} style={{display:'none'}} onChange={e=>{ add([...e.target.files]); e.target.value=''; }}/>
    <div><TeamBtn onClick={()=>ref.current&&ref.current.click()} testid={testid+'-pick'}>{files.length?'Add another file':'Choose a PDF or photos'}</TeamBtn></div>
    {put&&<div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}>
      <input data-testid={testid+'-url'} value={url} onChange={e=>setUrl(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter') fetchUrl(); }} placeholder="Or paste the page's address" aria-label={`The web address of their ${label.toLowerCase()}`} inputMode="url" autoCapitalize="none" autoComplete="off" spellCheck={false}
        style={{flex:'1 1 160px',minWidth:0,background:'transparent',border:`1px solid ${_sLine}`,color:T.ink,fontFamily:C.P,fontSize:'14px',padding:'8px 10px',outline:'none'}}/>
      {url.trim()&&<TeamBtn onClick={fetchUrl} testid={testid+'-fetch'}>{web.busy?'Getting…':'Get the page'}</TeamBtn>}</div>}
    {web.err&&<div data-testid={testid+'-url-error'} style={{fontSize:13,fontFamily:C.P,color:'#F2B84B',lineHeight:1.45}}>{web.err}</div>}
  </div>; }
function SellerIntakeScreen({close,done,start}){ const T=useTheme(), acc=_sAcc(), I=SellerIntake, phone=useLayoutSize()==='phone';
  const [form,setForm]=React.useState({name:(start&&start.name)||'',city:(start&&start.city)||'',region:'',currency:SellerMarket.get().currency}), [files,setFiles]=React.useState({list:[],menu:[],drinks:[]}), [step,setStep]=React.useState('form'), [prog,setProg]=React.useState({}), [res,setRes]=React.useState(null), [err,setErr]=React.useState(null);
  const [bld,setBld]=React.useState(null); React.useEffect(()=>{ const h=()=>setBld(I.building?{...I.building}:null); window.addEventListener('vinterest:seller-building',h); return ()=>window.removeEventListener('vinterest:seller-building',h); },[]);
  const [off,setOff]=React.useState([]), [site,setSite]=React.useState(''), [web,setWeb]=React.useState({busy:false,step:'',err:null,got:null});
  const fromWeb=()=>{ const a=site.trim(); if(!a||web.busy) return; setWeb({busy:true,step:'Opening their website',err:null,got:null});
    I.web(a,t=>setWeb(w=>({...w,step:t}))).then(r=>{ const fs={list:[...files.list,...r.found.list],menu:[...files.menu,...r.found.menu],drinks:[...files.drinks,...r.found.drinks]}, fm={...form,name:form.name||r.name,city:form.city||(r.place&&r.place.city)||'',region:form.region||(r.place&&r.place.region)||''};
        setFiles(fs); setForm(fm); setWeb({busy:false,step:'',err:null,got:r});
        // With their wine list found and a name to call them by, there is nothing to wait for: read them.
        if(r.found.list.length&&fm.name.trim()&&fs.list.some(f=>!f.big)) read(fs,fm); })
      .catch(e=>setWeb({busy:false,step:'',err:(e&&e.message)||"The website couldn't be read.",got:null})); };
  const add=k=>picked=>Promise.all(picked.map(f=>_tReadFile(f).then(x=>I.prepare({...x,name:f.name})).catch(()=>null))).then(xs=>setFiles(s=>({...s,[k]:[...s[k],...xs.filter(Boolean)]})));
  const drop=k=>i=>setFiles(s=>({...s,[k]:s[k].filter((_,j)=>j!==i)})), put=k=>f=>setFiles(s=>({...s,[k]:[...s[k],f]}));
  // On the check screen: a menu or drinks list that didn't come in is read alone and joined to what was read; the wine list isn't read again.
  const [more,setMore]=React.useState({busy:null,step:'',err:null});
  const readMore=async k=>{ const fs=files[k].filter(f=>!f.big); if(!fs.length||more.busy||!res) return; setMore({busy:k,step:'Starting',err:null});
    try{ const cur=I.CURRENCIES.find(c=>c.code===res.form.currency), got={...res.got}; got[k]=await I.read(k,fs,cur,(d,t)=>setMore(m=>({...m,step:`${d} of ${t} parts`})));
      if(k==='drinks') got.bar=await I.read('bar',fs,cur,(d,t)=>setMore(m=>({...m,step:`Spirits and beer: ${d} of ${t} parts`})));
      const p=I.prospect(res.form,got), r=I.review(p,got,{shared:res.r.shared}); setOff(I.menus(p).filter(m=>m.off).map(m=>m.name)); setRes({p,r,got,form:res.form});
      const why=(got[k].parts.find(x=>x.why)||{}).why; setMore({busy:null,step:'',err:got[k].rows.length?null:`Nothing could be read from that${why?': '+why:''}.`}); }
    catch(e){ setMore({busy:null,step:'',err:(e&&e.message)||'That could not be read just now.'}); } };
  // One file can hold everything (Martin, 8 Dec 2026: the same PDF given as the wine list, the menu and the cocktails
  // read as three lists that each looked for one thing): with `one` on, the wine list's file is read for all of them.
  const [one,setOne]=React.useState(false);
  const usable=k=>(one?files.list:files[k]).filter(f=>!f.big), ready=form.name.trim()&&usable('list').length>0;
  const read=async(fs,fm)=>{ const F=fs&&fs.list?fs:files, form2=fm&&fm.name?fm:form, usable=k=>(one?F.list:F[k]).filter(f=>!f.big); if(!(form2.name.trim()&&usable('list').length)) return; setErr(null); setStep('reading'); setProg({});
    const cur=I.CURRENCIES.find(c=>c.code===form2.currency), got={};
    try{ for(const k of ['list','menu','drinks']){ if(usable(k).length) got[k]=await I.read(k,usable(k),cur,(d,t)=>setProg(p=>({...p,[k]:{d,t}}))); }
      // The back bar and the beer are on the drinks list: it is read once more for them.
      if(usable('drinks').length) got.bar=await I.read('bar',usable('drinks'),cur,(d,t)=>setProg(p=>({...p,bar:{d,t}})));
      const p=I.prospect(form2,got), r=I.review(p,got,{shared:I.shared(['list','menu','drinks'].reduce((o,k)=>({...o,[k]:usable(k)}),{}))});
      if(!r.wines){ const why=(got.list.parts.find(x=>x.why)||{}).why; setErr(`No wines could be read from the wine list${why?': '+why:''}. Check the file is the list itself, then try again.`); setStep('form'); return; }
      setOff(I.menus(p).filter(m=>m.off).map(m=>m.name)); setRes({p,r,got,form:form2}); setStep('review'); SellerNotice.read(form2.name.trim(),r); }
    catch(e){ setErr((e&&e.message)||'The files could not be read just now.'); setStep('form'); SellerNotice.readFailed(e); } };
  const build=async()=>{ setErr(null); setStep('building');
    try{ const rep=await I.build(I.without(res.p,off)); if(!rep.away) done(rep); }
    catch(e){ setErr((e&&e.message)||'The prospect could not be built just now.'); setStep('review'); } };
  const inp={background:'transparent',border:`1px solid ${_sLine}`,color:T.ink,padding:'11px 12px',fontSize:'16px',fontFamily:C.P,outline:'none',width:'100%',minWidth:0}, lab={..._sCaps,fontSize:'10px',color:T.mid,display:'block',marginBottom:6};
  const head=(k,t)=><div style={{marginBottom:20}}><div style={{..._sCaps,color:acc}}>{k}</div><div style={{fontSize:28,fontWeight:300,fontFamily:C.P,color:T.ink,lineHeight:1.2,marginTop:6}}>{t}</div></div>;
  const th={..._sCaps,fontSize:'10px',color:T.mid,textAlign:'left',padding:'8px 10px',position:'sticky',top:0,background:'#0b0b0c'}, td={fontSize:14,fontFamily:C.P,color:T.ink,padding:'7px 10px',borderTop:`1px solid ${_sLine}`,verticalAlign:'top'};
  return <div data-testid="seller-intake" role="dialog" aria-label="New prospect" style={{position:'absolute',inset:0,zIndex:50,background:'#000',overflowY:'auto',padding:'calc(env(safe-area-inset-top) + 22px) 24px calc(env(safe-area-inset-bottom) + 40px)'}}>
    <div style={{maxWidth:980,margin:'0 auto'}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:26}}><SellerLogo size={16}/>{step!=='building'&&<TeamBtn onClick={close} testid="seller-intake-close">Cancel</TeamBtn>}</div>
      {step==='form'&&<div>
        {head('New prospect','Give us their website, or their wine list and menu, and get a visit brief.')}
        <div data-testid="seller-intake-web" style={{border:`1px solid ${_alpha(acc,0.45)}`,background:_alpha(acc,0.05),padding:'16px 18px',marginBottom:18}}>
          <label style={{...lab,color:acc}} htmlFor="si-site">Their website</label>
          <div style={{display:'flex',gap:10,flexWrap:'wrap',alignItems:'center'}}>
            <input id="si-site" data-testid="seller-intake-site" style={{...inp,flex:1,minWidth:220,width:'auto'}} value={site} onChange={e=>setSite(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter') fromWeb(); }} placeholder="restaurant.com" autoComplete="off" inputMode="url"/>
            <TeamBtn primary disabled={web.busy||!site.trim()} onClick={fromWeb} testid="seller-intake-find">{web.busy?'Looking…':'Find their lists'}</TeamBtn></div>
          {web.busy&&<div data-testid="seller-intake-web-step" style={{fontSize:14,fontFamily:C.P,color:T.ink2,marginTop:10}}>{web.step}…</div>}
          {web.err&&<div data-testid="seller-intake-web-error" style={{fontSize:14,fontFamily:C.P,color:'#F58B7C',marginTop:10,lineHeight:1.5}}>{web.err} You can still add the files below.</div>}
          {web.got&&<div data-testid="seller-intake-web-found" style={{fontSize:14,fontFamily:C.P,color:T.ink,marginTop:10,lineHeight:1.55}}>
            {['list','menu','drinks'].filter(k=>!web.got.missing.includes(k)).length?<>Found on {web.got.host}: {['list','menu','drinks'].filter(k=>!web.got.missing.includes(k)).map(k=>I.KINDS[k].label.toLowerCase()).join(', ')}. Each is below with a link to where it came from. {web.got.found.list.length?'Take out anything that isn\'t right, then press Read them.':''}</>:<>Nothing we could read was found on {web.got.host}.</>}
            {web.got.missing.length>0&&<div data-testid="seller-intake-web-missing" style={{color:'#F2B84B'}}>Not found: {web.got.missing.map(k=>I.KINDS[k].label.toLowerCase()).join(', ')}. {web.got.missing.includes('list')?'Add the wine list below to go on.':'Add it below if they have one.'}</div>}
            {web.got.notes.map((n,k)=><div key={k} style={{color:T.mid}}>{n}</div>)}</div>}
          {!web.busy&&!web.err&&!web.got&&<div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:8,lineHeight:1.5}}>We look for their wine list, menu and cocktail list and read them as they're published. Or add the files yourself below.</div>}
        </div>
        <div style={{display:'grid',gridTemplateColumns:phone?'1fr':'2fr 1.2fr 1.1fr auto',gap:14,alignItems:'end',marginBottom:18}}>
          <div><label style={lab} htmlFor="si-name">Restaurant</label><input id="si-name" data-testid="seller-intake-name" style={inp} value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Its name as you'd say it" autoComplete="off"/></div>
          <div><label style={lab} htmlFor="si-city">City</label><input id="si-city" data-testid="seller-intake-city" style={inp} value={form.city} onChange={e=>setForm({...form,city:e.target.value})} autoComplete="off"/></div>
          <div><label style={lab} htmlFor="si-region">State or province</label><input id="si-region" data-testid="seller-intake-region" style={inp} value={form.region} onChange={e=>setForm({...form,region:e.target.value})} placeholder="Says what local wine means" autoComplete="off"/></div>
          <div><span style={lab}>Their prices are in</span><div style={{display:'flex',gap:6}}>{I.CURRENCIES.map(c=><_SPill key={c.code} on={form.currency===c.code} onClick={()=>setForm({...form,currency:c.code})} testid={'seller-intake-cur-'+c.code}>{c.label}</_SPill>)}</div></div>
        </div>
        <div data-testid="seller-intake-one" role="switch" aria-checked={one} tabIndex={0} onClick={()=>setOne(!one)} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); setOne(!one); } }} style={{display:'flex',gap:10,alignItems:'center',cursor:'pointer',marginBottom:12,fontSize:14,fontFamily:C.P,color:T.ink}}>
          <span aria-hidden style={{width:16,height:16,border:`1px solid ${one?acc:_sLine}`,background:one?acc:'transparent',color:inkOn(acc),fontSize:'12px',lineHeight:'16px',textAlign:'center',flexShrink:0}}>{one?'✓':''}</span>
          <span>One file holds everything <span style={{color:T.mid}}>· their wine list, menu, cocktails, spirits and beer in one PDF</span></span></div>
        {one?<_SFiles testid="seller-intake-list" label="Everything in one file" need hint="The whole document: we read it once for the wines, once for the dishes and once for the cocktails, spirits and beer, and keep each apart." files={files.list} add={add('list')} drop={drop('list')} put={put('list')}/>
        :<div style={{display:'grid',gridTemplateColumns:phone?'1fr':'repeat(3, minmax(0, 1fr))',gap:14}}>
          <_SFiles testid="seller-intake-list" label="Wine list" need hint="Every page with wines on it, by the glass and by the bottle." files={files.list} add={add('list')} drop={drop('list')} put={put('list')}/>
          <_SFiles testid="seller-intake-menu" label="Menu" hint="Dinner, and dessert if it's separate. It's what tells us which dishes a bottle suits." files={files.menu} add={add('menu')} drop={drop('menu')} put={put('menu')}/>
          <_SFiles testid="seller-intake-drinks" label="Drinks list" hint="Cocktails, spirits and beer: where the rest of the portfolio fits. If it's all one document, tick One file holds everything above." files={files.drinks} add={add('drinks')} drop={drop('drinks')} put={put('drinks')}/>
        </div>}
        {err&&<div data-testid="seller-intake-error" style={{marginTop:16,fontSize:14,fontFamily:C.P,color:'#F2B84B',lineHeight:1.5}}>{err}</div>}
        <div style={{display:'flex',gap:16,alignItems:'center',flexWrap:'wrap',marginTop:22}}>
          <TeamBtn primary solid={!!ready} disabled={!ready} onClick={read} testid="seller-intake-read">Read them</TeamBtn>
          <span style={{fontSize:14,fontFamily:C.P,color:T.mid,lineHeight:1.5}}>{ready?'About a minute for a short list. You check what was read before anything is built.':'A name and the wine list are all it needs to start.'}</span>
        </div>
        <div style={{marginTop:26,fontSize:13,fontFamily:C.P,color:T.mid,lineHeight:1.55,maxWidth:640}}>The brief is built from these files and our catalogue, nothing else. The prospect is kept, so it's here when you come back; sign in under Prospects and it's on any device and your colleagues see it too.</div>
      </div>}
      {step==='reading'&&<div data-testid="seller-intake-reading">
        {head('Reading',`Reading ${form.name.trim()}'s lists…`)}
        {['list','menu','drinks'].filter(k=>usable(k).length).map(k=>{ const p=prog[k]||{d:0,t:0}, full=p.t&&p.d>=p.t; return <div key={k} style={{display:'flex',alignItems:'center',gap:14,padding:'13px 0',borderTop:`1px solid ${_sLine}`}}>
          <span style={{..._sCaps,color:T.ink,width:130,flexShrink:0}}>{I.KINDS[k].label}</span>
          <div style={{flex:1,height:2,background:_sLine}}><div style={{height:2,width:(p.t?Math.round(100*p.d/p.t):0)+'%',background:acc,transition:'width .3s'}}/></div>
          <span style={{fontSize:14,fontFamily:C.P,color:full?T.ink:T.mid,width:150,textAlign:'right',flexShrink:0}}>{p.t?(full?'Read':`${p.d} of ${p.t} parts`):'Waiting'}</span></div>; })}
      </div>}
      {(step==='review'||step==='building')&&res&&<div data-testid="seller-intake-review">
        {head('Check what was read',`${res.p.venue.name}: ${res.r.wines} wines${res.r.dishes?`, ${res.r.dishes} dishes`:''}${res.r.cocktails?`, ${res.r.cocktails} cocktails`:''}${res.r.spirits?`, ${res.r.spirits} spirits`:''}${res.r.beers?`, ${res.r.beers} beers`:''}.`)}
        <div style={{display:'grid',gridTemplateColumns:phone?'1fr 1fr':'repeat(4, minmax(0, 1fr))',gap:0,marginBottom:16}}>
          <_STile testid="seller-intake-n-wines" label="Wines" value={res.r.wines} note={res.r.unpriced.length?`${res.r.unpriced.length} with no price read`:'every one with a price'} col={res.r.unpriced.length?'#F2B84B':null}/>
          <_STile label="By the glass" value={res.r.glass} note={res.r.glass?'with a glass price':'none printed by the glass'}/>
          <_STile testid="seller-intake-n-dishes" label="Dishes" value={res.r.dishes} note={res.r.dishes?'on the menu':'no menu: bottles will be matched on the list alone'} col={res.r.dishes?null:'#F2B84B'}/>
          <_STile label="Cocktails" value={res.r.cocktails} note={res.r.spirits||res.r.beers?[res.r.spirits&&`${res.r.spirits} spirits`,res.r.beers&&`${res.r.beers} beers`].filter(Boolean).join(' and ')+' too':res.r.cocktails?'at the bar':'none uploaded'}/>
        </div>
        {(res.r.failed.length>0||res.r.empty.length>0||(res.r.none||[]).length>0)&&<div data-testid="seller-intake-warn" style={{border:'1px solid rgba(242,184,75,0.5)',padding:'12px 16px',marginBottom:16,fontSize:14,fontFamily:C.P,color:'#F2B84B',lineHeight:1.5}}>
          {res.r.failed.map((x,i)=><div key={'f'+i}>{I.KINDS[x.kind].label}: {x.label} could not be read{x.why?` (${x.why})`:''}.</div>)}
          {res.r.empty.map((x,i)=><div key={'e'+i}>{I.KINDS[x.kind].label}: nothing was found on {x.label}. Fine if that part has none.</div>)}
          {(res.r.none||[]).map(k=><div key={'n'+k} data-testid="seller-intake-none">{k==='bar'?'No spirits or beer':k==='drinks'?'No cocktails':k==='menu'?'No dishes':'No wines'} found in the shared file.</div>)}</div>}
        {step==='review'&&(!res.r.dishes||!res.r.cocktails)&&<div data-testid="seller-intake-more" style={{border:`1px solid ${_alpha(acc,0.45)}`,background:_alpha(acc,0.05),padding:'16px 18px',marginBottom:16}}>
          <div style={{..._sCaps,color:acc,marginBottom:6}}>{!res.r.dishes?'No menu came in':'No cocktail list came in'}</div>
          <div style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginBottom:12}}>Add it here before you build: a PDF, photos, or the address of the page it's on. The wine list isn't read again.</div>
          <div style={{display:'grid',gridTemplateColumns:phone?'1fr':'repeat(2, minmax(0, 1fr))',gap:14}}>{['menu','drinks'].filter(k=>k==='menu'?!res.r.dishes:!res.r.cocktails).map(k=><div key={k} style={{display:'flex',flexDirection:'column',gap:10}}>
            <_SFiles testid={'seller-intake-more-'+k} label={I.KINDS[k].label} hint={k==='menu'?'Dinner, and dessert if it\'s separate.':'Cocktails, spirits and beer.'} files={files[k]} add={add(k)} drop={drop(k)} put={put(k)}/>
            {files[k].some(f=>!f.big)&&<div style={{display:'flex',gap:12,alignItems:'center'}}><TeamBtn primary solid disabled={!!more.busy} onClick={()=>readMore(k)} testid={'seller-intake-more-read-'+k}>{more.busy===k?'Reading…':'Read and add'}</TeamBtn>{more.busy===k&&<span data-testid="seller-intake-more-step" style={{fontSize:14,fontFamily:C.P,color:T.ink2}}>{more.step}</span>}</div>}</div>)}</div>
          {more.err&&<div data-testid="seller-intake-more-error" style={{fontSize:14,fontFamily:C.P,color:'#F2B84B',marginTop:10,lineHeight:1.5}}>{more.err}</div>}
        </div>}
        <_SCard title="The wine list as read" right={<span style={{fontSize:13,fontFamily:C.P,color:T.mid}}>Prices are what the brief stands on: check a few against the list</span>}>
          <div style={{maxHeight:340,overflow:'auto',margin:'0 -6px'}}><table data-testid="seller-intake-wines" style={{width:'100%',borderCollapse:'collapse'}}><thead><tr><th style={th}>Section</th><th style={th}>Wine</th><th style={th}>Year</th><th style={{...th,textAlign:'right'}}>Glass</th><th style={{...th,textAlign:'right'}}>Bottle</th></tr></thead>
            <tbody>{res.p.wines.map(w=><tr key={w.id}><td style={{...td,color:T.mid}}>{w.section}</td><td style={td}>{[w.producer,w.name].filter(Boolean).join(' ')}<span style={{color:T.mid}}>{w.region?' · '+w.region:''}</span></td><td style={{...td,color:T.mid}}>{w.vintage||'NV'}</td><td style={{...td,textAlign:'right'}}>{w.glass}</td><td style={{...td,textAlign:'right',color:w.bottle||w.glass?T.ink:'#F2B84B'}}>{w.bottle||(w.glass?'':'no price')}</td></tr>)}</tbody></table></div>
        </_SCard>
        {(()=>{ const ms=I.menus(res.p); if(!ms.length) return null; const kept=res.p.dishes.filter(d=>!off.includes(d.menu||'')).length;
          return <_SCard title="Which menus to use" right={<span data-testid="seller-intake-menus-kept" style={{fontSize:13,fontFamily:C.P,color:T.mid}}>{kept} of {res.r.dishes} dishes kept</span>} style={{marginTop:14}} testid="seller-intake-menus">
            <div style={{fontSize:14,fontFamily:C.P,color:T.ink2,lineHeight:1.5,marginBottom:10}}>Their page held {ms.length} menus. Bottles are paired with the dishes on the ones you keep; a holiday or group menu starts left out.</div>
            <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{ms.map(m=>{ const on=!off.includes(m.name); return <_SPill key={m.name||'-'} on={on} onClick={()=>setOff(o=>on?[...o,m.name]:o.filter(x=>x!==m.name))} testid="seller-intake-menu-pick">{m.name||'No menu named'} · {m.n}</_SPill>; })}</div>
          </_SCard>; })()}
        {res.r.dishes>0&&<_SCard title="The menu as read" fold startShut summary={res.p.dishes.filter(d=>!off.includes(d.menu||'')).slice(0,5).map(d=>d.name).join(' · ')} style={{marginTop:14}}>
          <div style={{columns:phone?1:2,columnGap:28}}>{res.p.dishes.filter(d=>!off.includes(d.menu||'')).map(d=><div key={d.id} style={{fontSize:14,fontFamily:C.P,color:T.ink,padding:'5px 0',breakInside:'avoid',display:'flex',justifyContent:'space-between',gap:10}}><span>{d.name}<span style={{color:T.mid}}>{[d.menu,d.section].filter(Boolean).length?' · '+[d.menu,d.section].filter(Boolean).join(' · '):''}</span></span><span style={{color:T.mid}}>{d.price}</span></div>)}</div>
        </_SCard>}
        {err&&<div data-testid="seller-intake-error" style={{marginTop:16,fontSize:14,fontFamily:C.P,color:'#F2B84B',lineHeight:1.5}}>{err}</div>}
        <div style={{display:'flex',gap:14,alignItems:'center',flexWrap:'wrap',marginTop:22}}>
          {step==='building'?<div data-testid="seller-intake-building" style={{flex:1,minWidth:0}}>
              <div style={{fontSize:15,fontFamily:C.P,color:acc,lineHeight:1.5}}>Working out each wine's style{res.r.dishes?" and what you'd pour with each dish":''}, then matching our catalogue… <span data-testid="seller-intake-eta">{I.eta(res.p).words}</span> for {res.r.wines.toLocaleString('en')} wines{bld&&bld.total?<span data-testid="seller-intake-progress" style={{color:T.ink2}}> · {bld.did} of {bld.total} parts done</span>:null}</div>
              {I.eta(res.p).secs>75&&<div style={{display:'flex',gap:14,alignItems:'center',flexWrap:'wrap',marginTop:12}}><TeamBtn onClick={()=>{ I.leave(); close(); }} testid="seller-intake-leave">Carry on, Vinny will tell me</TeamBtn><span style={{fontSize:13,fontFamily:C.P,color:T.mid}}>It keeps going in this tab. Keep the tab open.</span></div>}</div>
            :<React.Fragment><TeamBtn primary solid onClick={build} testid="seller-intake-build">Build the brief</TeamBtn><TeamBtn onClick={()=>{ setRes(null); setStep('form'); }} testid="seller-intake-again">Start again</TeamBtn></React.Fragment>}
        </div>
      </div>}
    </div>
  </div>; }

/* The prospects kept on this device: open one, go back to the sample, start a new one, remove one (asked twice). */
/* Whose catalogue is open: one workspace, a switch between the agencies loaded into it (SellerAgency). `rows` draws
   the choices alone, for the Prospects menu on a phone; otherwise a small button beside the agency's logo. */
function SellerAgencySwitch({rows}){ const T=useTheme(), acc=_sAcc(), [open,setOpen]=React.useState(false), list=SellerAgency.choices(), here=SellerAgency.id();
  // Signed in, an agency loaded in several markets also offers its markets: the prospect's own is picked for it, and
  // the rep can show another's catalogue for this prospect.
  const ms=SellerCloud.signedIn()?SellerAgency.markets():[], now=SellerAgency.market(), picked=ms.length>1?SellerProspect.noted('market'):null;
  if(list.length<2&&ms.length<2) return null;
  const mrow=(m)=><div key={m.market} role="button" tabIndex={0} data-testid="seller-market-pick" data-market={m.market} aria-current={m.market===now} onClick={()=>{ setOpen(false); SellerAgency.pick(m.market); }} onKeyDown={e=>{ if(e.key==='Enter'){ setOpen(false); SellerAgency.pick(m.market); } }}
    style={{padding:'8px 14px 8px 26px',borderLeft:`2px solid ${m.market===now?acc:'transparent'}`,cursor:'pointer',display:'flex',justifyContent:'space-between',gap:10,fontSize:14,fontFamily:C.P,color:m.market===now?T.ink:T.ink2}}><span>{m.name}</span><span style={{color:T.mid,fontSize:13}}>{m.items}</span></div>;
  const markets=ms.length>1&&<div data-testid="seller-markets" style={{borderTop:`1px solid ${_sLine}`,padding:'6px 0 8px'}}>
    <div style={{padding:'6px 14px 4px',..._sCaps,fontSize:'10px',color:T.mid}}>Market for this prospect</div>{ms.map(mrow)}
    {picked&&<div role="button" tabIndex={0} data-testid="seller-market-auto" onClick={()=>{ setOpen(false); SellerAgency.pick(null); }} style={{padding:'8px 14px 2px 26px',fontSize:13,fontFamily:C.P,color:acc,cursor:'pointer'}}>Back to where the prospect is</div>}</div>;
  const items=list.map(a=><div key={a.id} role="button" tabIndex={0} data-testid="seller-agency-pick" data-id={a.id} aria-current={a.id===here} onClick={()=>{ setOpen(false); SellerAgency.set(a.id); }} onKeyDown={e=>{ if(e.key==='Enter') SellerAgency.set(a.id); }}
    style={{padding:'11px 14px',borderTop:`1px solid ${_sLine}`,borderLeft:`2px solid ${a.id===here?acc:'transparent'}`,cursor:'pointer'}}><div style={{fontSize:15,fontFamily:C.P,color:T.ink}}>{a.name}</div><div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:2}}>{a.count.toLocaleString(SellerMarket.get().locale)} listings{a.market?' · '+a.market:''}{a.id===here?' · open now':''}</div></div>);
  // On a phone the catalogue is one line saying whose it is and which market, opening to the choices: listed in full it
  // pushed the prospects off the screen.
  if(rows){ const cur=list.find(a=>a.id===here)||{}, mk=ms.length>1&&now?(ms.find(m=>m.market===now)||{}).name:cur.market;
    return <div data-testid="seller-agency-rows">
      <div role="button" tabIndex={0} data-testid="seller-agency-fold" aria-expanded={open} onClick={()=>setOpen(o=>!o)} onKeyDown={e=>{ if(e.key==='Enter') setOpen(o=>!o); }} style={{padding:'12px 14px',display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,cursor:'pointer'}}>
        <div style={{minWidth:0}}><div style={{..._sCaps,fontSize:'10px',color:T.mid}}>Catalogue</div><div style={{fontSize:15,fontFamily:C.P,color:T.ink,marginTop:3,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{cur.name||'Catalogue'}{mk?' · '+mk:''}</div></div>
        <span style={{..._sCaps,fontSize:'11px',color:acc,flexShrink:0}}>{open?'Close':'Change'}</span></div>
      {open&&<>{list.length>1&&items}{markets}</>}<div style={{borderTop:`1px solid ${_sLine}`}}/></div>; }
  return <div style={{position:'relative'}}>
    <TeamBtn small onClick={()=>setOpen(o=>!o)} testid="seller-agency-switch">{ms.length>1&&now?(ms.find(m=>m.market===now)||{}).name||'Switch':'Switch'} ▾</TeamBtn>
    {open&&<div data-testid="seller-agency-menu" style={{position:'absolute',right:0,top:'calc(100% + 8px)',zIndex:45,width:300,maxWidth:'86vw',background:'#0c0c0d',border:`1px solid ${_alpha(acc,0.5)}`,boxShadow:'0 10px 40px rgba(0,0,0,0.7)'}}>
      <div style={{padding:'10px 14px 8px',..._sCaps,fontSize:'10px',color:T.mid}}>Whose catalogue</div>{items}{markets}</div>}
  </div>; }
function SellerProspects({go,fresh,label,notes}){ const T=useTheme(), acc=_sAcc(), [open,setOpen]=React.useState(false), [ask,setAsk]=React.useState(null), list=SellerProspect.saved(), here=SellerProspect.openId();
  const [login,setLogin]=React.useState({user:'',pass:'',busy:false,err:null,show:false}), inC=SellerCloud.signedIn(), st=SellerProspect.shared;
  React.useEffect(()=>{ if(open&&SellerCloud.signedIn()) SellerProspect.sync(); },[open]);
  const signIn=e=>{ e&&e.preventDefault(); setLogin(l=>({...l,busy:true,err:null})); SellerCloud.signIn(login.user,login.pass).then(()=>{ setLogin({user:'',pass:'',busy:false,err:null,show:false}); SellerTour._asked=false; try{ window.dispatchEvent(new Event('vinterest:seller-signin')); }catch(x){} return SellerProspect.sync(); }).catch(er=>setLogin(l=>({...l,busy:false,err:(er&&er.message)||'That did not work.'}))); };
  const lin={background:'transparent',border:`1px solid ${_sLine}`,color:T.ink,padding:'9px 10px',fontSize:'16px',fontFamily:C.P,outline:'none',width:'100%',minWidth:0};
  const pick=id=>{ setOpen(false); setAsk(null); if(SellerProspect.open(id)) go('brief'); }, day=t=>new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short'});
  const row=(id,name,note,rm)=><div key={id} data-testid="seller-prospect-row" data-id={id} style={{display:'flex',alignItems:'center',gap:12,padding:'11px 14px',borderTop:`1px solid ${_sLine}`,borderLeft:`2px solid ${here===id?acc:'transparent'}`}}>
    <div role="button" tabIndex={0} onClick={()=>pick(id)} onKeyDown={e=>{ if(e.key==='Enter') pick(id); }} style={{flex:1,minWidth:0,cursor:'pointer'}}><div style={{fontSize:15,fontFamily:C.P,color:T.ink,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{name}</div><div style={{fontSize:13,fontFamily:C.P,color:T.mid,marginTop:2}}>{note}</div></div>
    {rm&&(ask===id?<span style={{display:'flex',gap:10,..._sCaps,fontSize:'10px'}}><span role="button" data-testid="seller-prospect-remove-yes" onClick={()=>{ SellerProspect.forget(id); setAsk(null); }} style={{color:'#F2B84B',cursor:'pointer'}}>Remove</span><span role="button" onClick={()=>setAsk(null)} style={{color:T.mid,cursor:'pointer'}}>Keep</span></span>
      :<span role="button" aria-label={'Remove '+name} data-testid="seller-prospect-remove" onClick={()=>setAsk(id)} style={{color:T.mid,cursor:'pointer',fontSize:'18px',lineHeight:1}}>×</span>)}</div>;
  return <div style={{position:'relative',flexShrink:0}}>
    <TeamBtn small={!!label} onClick={()=>setOpen(o=>!o)} testid="seller-prospects">{label?<span style={{display:'inline-block',maxWidth:150,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',verticalAlign:'bottom'}}>{label} ▾</span>:<>Prospects{list.length?` (${list.length})`:''}</>}</TeamBtn>
    {open&&<div data-testid="seller-prospects-menu" style={{position:label?'fixed':'absolute',left:label?12:0,right:label?12:'auto',top:label?'calc(env(safe-area-inset-top) + 56px)':'calc(100% + 8px)',zIndex:45,width:label?'auto':340,maxWidth:label?'none':'86vw',maxHeight:label?'calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 76px)':'calc(100dvh - 120px)',overflowY:'auto',overscrollBehavior:'contain',WebkitOverflowScrolling:'touch',background:'#0c0c0d',border:`1px solid ${_alpha(acc,0.5)}`,boxShadow:'0 10px 40px rgba(0,0,0,0.7)'}}>
      {label&&<SellerAgencySwitch rows/>}
      <div data-testid="seller-shared" style={{padding:'10px 14px',display:'flex',justifyContent:'space-between',gap:10,alignItems:'baseline',..._sCaps,fontSize:'10px',color:T.mid}}>
        <span style={{color:inC&&st==='failed'?'#F2B84B':T.mid}}>{inC?(st==='failed'?'Shared space not reached: kept here for now':st==='saving'?'Saving to the shared space…':`Shared · signed in as ${SellerCloud.user()}`):list.length?'Kept in this browser only':'Nothing uploaded yet'}</span>
        {inC?<span role="button" data-testid="seller-shared-out" onClick={()=>{ SellerCloud.signOut(); SellerProspect.shared='off'; SellerAgency.ensure(); setLogin(l=>({...l})); }} style={{cursor:'pointer',color:T.ink2}}>Sign out</span>
          :!SellerCloud.off&&<span role="button" data-testid="seller-shared-in" onClick={()=>setLogin(l=>({...l,show:!l.show,err:null}))} style={{cursor:'pointer',color:acc}}>Sign in to share</span>}
      </div>
      {inC&&notes&&<div role="button" tabIndex={0} data-testid="seller-feedback-menu" onClick={()=>{ setOpen(false); notes(); }} onKeyDown={e=>{ if(e.key==='Enter'){ setOpen(false); notes(); } }} style={{padding:'10px 14px',borderTop:`1px solid ${_sLine}`,cursor:'pointer',fontSize:14,fontFamily:C.P,color:T.ink}}>Feedback <span style={{color:T.mid,fontSize:13}}>· right click anything to leave a note</span></div>}
      {!inC&&login.show&&<form data-testid="seller-shared-form" onSubmit={signIn} style={{padding:'0 14px 12px',display:'flex',flexDirection:'column',gap:8}}>
        <div style={{fontSize:13,fontFamily:C.P,color:T.mid,lineHeight:1.45}}>Signed in, every prospect is on any device and your colleagues see it too.</div>
        <input data-testid="seller-shared-user" style={lin} value={login.user} onChange={e=>setLogin({...login,user:e.target.value})} placeholder="Username" autoComplete="username" autoCapitalize="none"/>
        <input data-testid="seller-shared-pass" style={lin} type="password" value={login.pass} onChange={e=>setLogin({...login,pass:e.target.value})} placeholder="Password" autoComplete="current-password"/>
        {login.err&&<div data-testid="seller-shared-error" style={{fontSize:13,fontFamily:C.P,color:'#F2B84B',lineHeight:1.4}}>{login.err}</div>}
        <div><TeamBtn primary disabled={login.busy} onClick={signIn} testid="seller-shared-go">{login.busy?'Signing in…':'Sign in'}</TeamBtn></div>
      </form>}
      {list.map(x=>row(x.id,[x.name,x.city].filter(Boolean).join(' · '),`${x.wines} wines${x.dishes?`, ${x.dishes} dishes`:''} · added ${day(x.at)}${x.by?' by '+x.by:''}${x.written?' · brief written':''}`,true))}
      {row('eloise','Eloise · Toronto','The sample prospect',false)}
      <div style={{padding:'12px 14px',borderTop:`1px solid ${_sLine}`}}><TeamBtn primary onClick={()=>{ setOpen(false); fresh(); }} testid="seller-new-prospect">New prospect</TeamBtn></div>
    </div>}
  </div>; }
