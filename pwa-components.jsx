/* Vinterest PWA — Shared tokens, icons, primitives */

const C = {
  cr:'#8B1A2F', crDeep:'#5E1121', crL:'#B02440', crDim:'rgba(139,26,47,0.13)', crSoft:'rgba(139,26,47,0.07)',
  ink:'#0F0F0F', ink2:'#3A3A3A', mid:'#8A8A8A', line:'#E8E8E8',
  bg:'#FAFAFA', white:'#FFFFFF', offWhite:'#F5F3F0',
  green:'#1E7B4B', greenBg:'#EAF7F0', amber:'#B06C00', amberBg:'#FFF4E0',
  P:"'Poppins',sans-serif",
  serif:"'Instrument Serif',serif",
};

/* A country's flag, for colour on quiz and region containers only (region quiz rows and titles,
   Keep learning region tiles, Mastery's regions, WineDNA's best regions), not wherever a place
   is mentioned. By wine (its country, else its
   region's), by region name (Regions.nameFlag) or by country. Nothing when the country isn't known.
   A string size: a flag is a picture, so the reader's text size leaves it alone. Decorative: the
   place is always named beside it, so screen readers skip it (and previews stay one picture). */
function Flag({wine,region,country,size=15,style}){
  const f=wine?Regions.wineFlag(wine):region?Regions.nameFlag(region):Regions.countryFlag(country);
  if(!f) return null;
  return <span className="vflag" aria-hidden="true" style={{fontSize:size+'px',lineHeight:1,flexShrink:0,...style}}>{f}</span>;
}
/* A Parker score's colour, the same everywhere: green 90+, amber 80-89, red below 80 (ParkerScale.tone). */
const _SCORE_COL={good:C.green,neutral:C.amber,bad:'#B04A3A'};
/* A rating as a filled circle with its figure in white (ParkerScale.fill), on Home and My Wines. It sits
   above the Signature stage (z-index 40), whose lightening would turn the deep greens grey. */
// A rating circle sits above the Signature stage (zIndex 41); a sticky header that a list of them scrolls under
// sits above that (45: WineDNA's view tabs, Learn's chips, My Wines' month headings).
function RatingDot({n,size=36}){
  return <span data-testid="rating-dot" data-pop="" aria-label={`Rated ${n}`} style={{position:'relative',zIndex:41,width:size,height:size,borderRadius:size/2,background:ParkerScale.fill(n),color:'#FFFFFF',display:'inline-flex',alignItems:'center',justifyContent:'center',flexShrink:0,fontSize:`${Math.round(size*0.42)}px`,fontWeight:600,fontFamily:C.P,letterSpacing:'-0.02em',lineHeight:1}}>{n}</span>;
}
/* BottleRow: one of their bottles in a list, the same everywhere one is listed (Carey, 28 Dec 2026: the grape
   page still wrote ratings as bare numbers): My Wines' rating circle with the bottle's flag on it, a dashed
   ring while unrated, then its name and a line under it. */
function BottleRow({wine:w,onOpen,first,sub,right,size=40,year}){ const T=useTheme();
  const flag=typeof Regions!=='undefined'?Regions.wineFlag(w):null, cut={overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'};
  return <div data-testid="bottle-row" role="button" tabIndex={0} onClick={onOpen} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); onOpen(); } }}
    style={{display:'flex',alignItems:'center',gap:14,padding:'11px 0',borderTop:first?'none':`1px solid ${T.line}`,cursor:'pointer',minWidth:0}}>
    <div style={{position:'relative',width:size,height:size,flexShrink:0}}>
      {w.rating>0?<RatingDot n={w.rating} size={size}/>:<span aria-label="Not rated" style={{width:size,height:size,borderRadius:size/2,border:`1.5px dashed ${T.mid}`,display:'flex',alignItems:'center',justifyContent:'center',boxSizing:'border-box',fontSize:'16px',color:T.mid,fontFamily:C.P}}>?</span>}
      {flag&&<span aria-hidden="true" className="vflag" style={{position:'absolute',right:-5,bottom:-4,zIndex:42,fontSize:'15px',lineHeight:1,filter:'drop-shadow(0 0 2px rgba(0,0,0,0.55))'}}>{flag}</span>}
    </div>
    <div style={{flex:1,minWidth:0}}>
      <div style={{fontSize:16,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.25,...cut}}>{year?WineDNA.nameYear(w):WineDNA.shownName(w)}</div>
      {sub&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:1,...cut}}>{sub}</div>}
    </div>
    {right}
    <Icon n="chevron" sz={13} col={T.mid}/>
  </div>;
}
/* An on/off setting as two square cells, OFF and ON, the chosen one lit (Carey, 25 Dec 2026: the sliding
   switches lost their shape under the square look and read as a pink block). It is still a switch to a
   screen reader and the keyboard; a tap anywhere on it flips it. */
function OnOff({on,onFlip,label,busy,testid}){
  const T=typeof useTheme==='function'?useTheme():null, dark=!!(T&&T.dark);
  const cr=T&&T.lift?T.lift(C.cr):C.cr, line=T?T.line:C.line, mid=T?T.mid:C.mid;
  const cell=lit=>({padding:'9px 0',width:46,textAlign:'center',fontSize:'13px',fontWeight:500,letterSpacing:'0.12em',fontFamily:C.P,lineHeight:1,boxSizing:'border-box',transition:'background .15s, color .15s'});
  return <div role="switch" aria-checked={!!on} aria-label={label} tabIndex={0} data-testid={testid} onClick={()=>{ Motion.tick('light'); onFlip(); }}
    onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); onFlip(); } }}
    style={{display:'inline-flex',flexShrink:0,border:`1px solid ${on?cr:line}`,cursor:'pointer',opacity:busy?0.6:1,userSelect:'none'}}>
    <span aria-hidden="true" style={{...cell(!on),color:on?mid:(T?T.ink:C.ink),background:on?'transparent':(dark?'rgba(255,255,255,0.10)':'rgba(26,20,22,0.07)'),opacity:on?0.55:1}}>OFF</span>
    <span aria-hidden="true" style={{...cell(on),color:on?cr:mid,background:on?_alpha(cr,dark?0.22:0.10):'transparent',opacity:on?1:0.55,borderLeft:`1px solid ${on?cr:line}`}}>ON</span>
  </div>;
}
/* A figure that counts up to its value as it arrives (Motion, pwa-motion.js); still when motion is off. */
function CountUp({to,ms=650,format}){
  const n=Number(to)||0, f=format||(v=>String(Math.round(v)));
  const [v,setV]=React.useState(()=>Motion.on()?0:n);
  React.useEffect(()=>{ if(!Motion.on()){ setV(n); return; }
    let raf, t0=null; const step=t=>{ if(t0==null) t0=t; const k=Math.min(1,(t-t0)/ms), e=1-Math.pow(1-k,3); setV(n*e); if(k<1) raf=requestAnimationFrame(step); };
    raf=requestAnimationFrame(step); return ()=>cancelAnimationFrame(raf); },[n]);
  return <span aria-label={f(n)}>{f(v)}</span>;
}
function scoreCol(score){ return _SCORE_COL[ParkerScale.tone(score)]; }
/* "Partner" beside a link that earns Vinterest a commission (Shops.link), so it's never hidden. */
/* Said in words wherever shop links are (the Price tab, "House" Wines), since a tooltip never
   shows on a phone: the UK's ad rules and the FTC both want a clear note. */
function ShopDisclosure({style}){ const T=typeof useTheme==='function'?useTheme():null; return <div data-testid="shop-disclosure" style={{fontSize:12,color:T&&T.dark?T.mid:C.mid,fontFamily:C.P,lineHeight:1.45,...style}}>We may earn a commission if you buy through these links. It never changes your match or what we suggest.</div>; }
function PartnerTag(){ const T=typeof useTheme==='function'?useTheme():null, d=!!(T&&T.dark); return <span title="Vinterest may earn a commission if you buy through this link." style={{fontSize:11,fontWeight:700,color:d?T.mid:C.mid,fontFamily:C.P,border:`1px solid ${d?T.line:C.line}`,borderRadius:6,padding:'1px 6px',letterSpacing:'0.04em',whiteSpace:'nowrap'}}>Partner</span>; }
function Icon({n,sz=20,col=C.ink,style:s}){
  const d={
    scan:<><rect x="3" y="3" width="6" height="6" rx="1" stroke={col} strokeWidth="1.6" fill="none"/><rect x="11" y="3" width="6" height="6" rx="1" stroke={col} strokeWidth="1.6" fill="none"/><rect x="3" y="11" width="6" height="6" rx="1" stroke={col} strokeWidth="1.6" fill="none"/><circle cx="14" cy="14" r="2.5" stroke={col} strokeWidth="1.6" fill="none"/><line x1="16.5" y1="16.5" x2="18.5" y2="18.5" stroke={col} strokeWidth="1.6" strokeLinecap="round"/></>,
    fork:<><path d="M7 2v5c0 1.5.8 2.5 2 3v8" stroke={col} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round"/><path d="M5 2v3" stroke={col} strokeWidth="1.6" fill="none" strokeLinecap="round"/><path d="M9 2v3" stroke={col} strokeWidth="1.6" fill="none" strokeLinecap="round"/><path d="M14 2v4l2-1v-3" stroke={col} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round"/><path d="M14 6c0 2.5 2 3 2 5v7" stroke={col} strokeWidth="1.6" fill="none" strokeLinecap="round"/></>,
    bell:<><path d="M10 3a5 5 0 0 0-5 5v3.2L3.6 14h12.8L15 11.2V8a5 5 0 0 0-5-5z" stroke={col} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round"/><path d="M8 16.5a2 2 0 0 0 4 0" stroke={col} strokeWidth="1.6" fill="none" strokeLinecap="round"/></>,
    cart:<><path d="M2 3h2.5l2.2 10h8.6l1.8-7H6.5" stroke={col} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round"/><circle cx="9" cy="17" r="1.2" fill={col}/><circle cx="14.5" cy="17" r="1.2" fill={col}/></>,
    grape:<>{[[7,7],[13,7],[10,11],[4,11],[16,11],[7,15],[13,15],[10,18.5]].slice(0,7).map(([x,y],k)=><circle key={k} cx={x} cy={y} r="2.6" stroke={col} strokeWidth="1.5" fill="none"/>)}<path d="M10 4V1.5M10 3.5c1.5-1.5 3.5-1.5 4.5-1" stroke={col} strokeWidth="1.5" fill="none" strokeLinecap="round"/></>,
    torch:<><path d="M11.5 2L4.5 11h5l-1 7 7-9h-5l1-7z" stroke={col} strokeWidth="1.6" fill="none" strokeLinejoin="round"/></>,
    torchOn:<path d="M11.5 2L4.5 11h5l-1 7 7-9h-5l1-7z" fill={col} stroke={col} strokeWidth="1.2" strokeLinejoin="round"/>,
    gallery:<><rect x="2.5" y="4" width="15" height="12" rx="2" stroke={col} strokeWidth="1.6" fill="none"/><circle cx="7" cy="8.2" r="1.4" fill={col}/><path d="M3 14.5l4.2-4 3 2.8 2.6-2.3L17 14.5" stroke={col} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round"/></>,
    home:<><path d="M3 9.5L10 3l7 6.5" stroke={col} strokeWidth="1.6" fill="none" strokeLinecap="round"/><path d="M5 8.5V17h4v-4.5h2V17h4V8.5" stroke={col} strokeWidth="1.6" fill="none" strokeLinecap="round"/></>,
    compass:<><circle cx="10" cy="10" r="7" stroke={col} strokeWidth="1.6" fill="none"/><polygon points="10,5.5 12,9.5 10,10.5 8,9.5" fill={col}/><polygon points="10,14.5 8,10.5 10,10.5 12,10.5" fill={col} opacity=".35"/></>,
    book:<><path d="M4 4.5C4 4.5 7 3.5 10 5C13 3.5 16 4.5 16 4.5V15C16 15 13 14 10 15.5C7 14 4 15 4 15V4.5Z" stroke={col} strokeWidth="1.6" fill="none" strokeLinejoin="round"/><line x1="10" y1="5" x2="10" y2="15.5" stroke={col} strokeWidth="1.2"/></>,
    user:<><circle cx="10" cy="7.5" r="3.2" stroke={col} strokeWidth="1.6" fill="none"/><path d="M3.5 18C3.5 14 6.5 12 10 12s6.5 2 6.5 6" stroke={col} strokeWidth="1.6" fill="none" strokeLinecap="round"/></>,
    back:<polyline points="12,4 5,10 12,16" stroke={col} strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round"/>,
    chevron:<polyline points="7,4 13,10 7,16" stroke={col} strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round"/>,
    heart:<path d="M10 16.5C10 16.5 3 12 3 7.5C3 5 5 3.2 7.2 3.2c1.5 0 2.5 1 2.8 1.8.3-.8 1.3-1.8 2.8-1.8C15 3.2 17 5 17 7.5c0 4.5-7 9-7 9z" stroke={col} strokeWidth="1.6" fill="none"/>,
    share:<><circle cx="14.5" cy="4.5" r="2" stroke={col} strokeWidth="1.5" fill="none"/><circle cx="5.5" cy="10" r="2" stroke={col} strokeWidth="1.5" fill="none"/><circle cx="14.5" cy="15.5" r="2" stroke={col} strokeWidth="1.5" fill="none"/><line x1="7.4" y1="9" x2="12.6" y2="5.5" stroke={col} strokeWidth="1.5"/><line x1="7.4" y1="11" x2="12.6" y2="14.5" stroke={col} strokeWidth="1.5"/></>,
    camera:<><rect x="2.5" y="6" width="15" height="11" rx="2" stroke={col} strokeWidth="1.6" fill="none"/><circle cx="10" cy="11.5" r="3" stroke={col} strokeWidth="1.6" fill="none"/><path d="M7.5 6L8.5 4h3l1 2" stroke={col} strokeWidth="1.4" fill="none" strokeLinejoin="round"/></>,
    check:<polyline points="3.5,10 7.5,14.5 16.5,5" stroke={col} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/>,
    search:<><circle cx="9" cy="9" r="5.5" stroke={col} strokeWidth="1.6" fill="none"/><path d="M13 13l4 4" stroke={col} strokeWidth="1.6" strokeLinecap="round"/></>,
    bookmark:<><path d="M6 3.5h8a1 1 0 011 1V17l-5-3.2L5 17V4.5a1 1 0 011-1z" stroke={col} strokeWidth="1.6" fill="none" strokeLinejoin="round"/></>,
    edit:<><path d="M13.5 3.5l3 3L7 16H4v-3l9.5-9.5z" stroke={col} strokeWidth="1.6" fill="none" strokeLinejoin="round"/></>,
    sort:<><path d="M4 6h12M6 10h8M8 14h4" stroke={col} strokeWidth="1.6" strokeLinecap="round"/></>,
    trash:<><path d="M4 6h12" stroke={col} strokeWidth="1.6" strokeLinecap="round"/><path d="M8 6V4.5a1 1 0 011-1h2a1 1 0 011 1V6" stroke={col} strokeWidth="1.6" fill="none"/><path d="M5.5 6l.7 9.5a1.5 1.5 0 001.5 1.4h4.6a1.5 1.5 0 001.5-1.4L14.5 6" stroke={col} strokeWidth="1.6" fill="none" strokeLinejoin="round"/><line x1="8.3" y1="9" x2="8.6" y2="14" stroke={col} strokeWidth="1.3" strokeLinecap="round"/><line x1="11.7" y1="9" x2="11.4" y2="14" stroke={col} strokeWidth="1.3" strokeLinecap="round"/></>,
    wine:<><path d="M7.5 2.5h5v5c0 3.5-1.8 5-2.5 5S7.5 11 7.5 8V2.5z" stroke={col} strokeWidth="1.5" fill="none" strokeLinejoin="round"/><line x1="10" y1="12.5" x2="10" y2="17" stroke={col} strokeWidth="1.5"/><line x1="7" y1="17" x2="13" y2="17" stroke={col} strokeWidth="1.5" strokeLinecap="round"/></>,
    globe:<><circle cx="10" cy="10" r="7.5" stroke={col} strokeWidth="1.5" fill="none"/><ellipse cx="10" cy="10" rx="3.5" ry="7.5" stroke={col} strokeWidth="1.2" fill="none"/><line x1="2.5" y1="10" x2="17.5" y2="10" stroke={col} strokeWidth="1.2"/></>,
    message:<><path d="M3 5h14a1 1 0 011 1v8a1 1 0 01-1 1H5l-3 2V6a1 1 0 011-1z" stroke={col} strokeWidth="1.5" fill="none" strokeLinejoin="round"/></>,
    flame:<path d="M10 2C10 2 14.5 6.5 14.5 10.5C14.5 13.5 12.5 16 10 16C7.5 16 5.5 13.5 5.5 10.5C5.5 6.5 10 2 10 2Z" stroke={col} strokeWidth="1.5" fill="none"/>,
    bolt:<path d="M11 2L4.5 11.5H9.5L8.5 18L15.5 8H10.5L11 2Z" stroke={col} strokeWidth="1.4" strokeLinejoin="round" fill="none"/>,
    trophy:<><path d="M5.5 3h9v5c0 3-2 5-4.5 5S5.5 11 5.5 8V3z" stroke={col} strokeWidth="1.5" fill="none"/><path d="M5.5 5H3c0 3 1.5 4.5 2.5 4.5" stroke={col} strokeWidth="1.3" fill="none"/><path d="M14.5 5H17c0 3-1.5 4.5-2.5 4.5" stroke={col} strokeWidth="1.3" fill="none"/><line x1="10" y1="13" x2="10" y2="16.5" stroke={col} strokeWidth="1.5"/><line x1="7" y1="16.5" x2="13" y2="16.5" stroke={col} strokeWidth="1.5" strokeLinecap="round"/></>,
    lock:<><rect x="5.5" y="9.5" width="9" height="7.5" rx="1.5" stroke={col} strokeWidth="1.5" fill="none"/><path d="M7.5 9.5V7C7.5 5 8.5 3.5 10 3.5S12.5 5 12.5 7v2.5" stroke={col} strokeWidth="1.5" fill="none"/><circle cx="10" cy="13" r="1" fill={col}/></>,
    star:<polygon points="10,2 12.4,7.6 18.5,8.2 14,12.3 15.4,18.3 10,15.1 4.6,18.3 6,12.3 1.5,8.2 7.6,7.6" fill={col}/>,
    list:<><line x1="7" y1="5" x2="17" y2="5" stroke={col} strokeWidth="1.5" strokeLinecap="round"/><line x1="7" y1="10" x2="17" y2="10" stroke={col} strokeWidth="1.5" strokeLinecap="round"/><line x1="7" y1="15" x2="17" y2="15" stroke={col} strokeWidth="1.5" strokeLinecap="round"/><circle cx="4" cy="5" r="1" fill={col}/><circle cx="4" cy="10" r="1" fill={col}/><circle cx="4" cy="15" r="1" fill={col}/></>,
    brain:<><path d="M10 15V7.5" stroke={col} strokeWidth="1.2" strokeLinecap="round" strokeDasharray="1.2 1.8" opacity=".4"/><path d="M10 7.5C10 5.5 8.5 4 7 4C5.3 4 4 5.2 4 6.8C3.1 7.1 2.4 8 2.4 9.2C2.4 10.4 3.2 11.4 4.3 11.7C4.1 12.2 4 12.7 4 13.3C4 14.9 5.3 16.1 7 16.2L10 16.3" stroke={col} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/><path d="M10 7.5C10 5.5 11.5 4 13 4C14.7 4 16 5.2 16 6.8C16.9 7.1 17.6 8 17.6 9.2C17.6 10.4 16.8 11.4 15.7 11.7C15.9 12.2 16 12.7 16 13.3C16 14.9 14.7 16.1 13 16.2L10 16.3" stroke={col} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/><path d="M5.5 8.2C6 7.8 7 7.7 7.8 8.2" stroke={col} strokeWidth="1" strokeLinecap="round" opacity=".55"/><path d="M5.5 11C6 10.6 7 10.6 7.8 11" stroke={col} strokeWidth="1" strokeLinecap="round" opacity=".55"/></>,
    // Food pairing icons — clean 1px line art
    'food-lamb':<>
      {/* sheep body */}
      <ellipse cx="9" cy="10" rx="5.5" ry="3.5" stroke={col} strokeWidth="1.4" fill="none"/>
      {/* head */}
      <circle cx="15" cy="8.5" r="2" stroke={col} strokeWidth="1.3" fill="none"/>
      {/* ear */}
      <path d="M14 6.8L13.5 5.5" stroke={col} strokeWidth="1.2" strokeLinecap="round"/>
      {/* legs */}
      <line x1="6" y1="13.5" x2="5.5" y2="17" stroke={col} strokeWidth="1.3" strokeLinecap="round"/>
      <line x1="9" y1="13.5" x2="9" y2="17" stroke={col} strokeWidth="1.3" strokeLinecap="round"/>
      <line x1="12" y1="13.5" x2="12.5" y2="17" stroke={col} strokeWidth="1.3" strokeLinecap="round"/>
    </>,
    'food-beef':<>
      {/* steak cut */}
      <path d="M5.5 6C4.8 7 4.5 9 5 12C5.5 15 7.5 16 10 16C12.5 16 14.5 15 15 12C15.5 9 15.2 7 14.5 6C13.5 5 11.5 4.5 10 4.5C8.5 4.5 6.5 5 5.5 6Z" stroke={col} strokeWidth="1.4" fill="none"/>
      {/* T-bone */}
      <line x1="10" y1="4.5" x2="10" y2="16" stroke={col} strokeWidth="1.1" strokeLinecap="round" opacity=".45"/>
      <path d="M7.5 8.5C8.5 8 11.5 8 12.5 8.5" stroke={col} strokeWidth="1" strokeLinecap="round" opacity=".35"/>
    </>,
    'food-meat':<>
      {/* generic meat / drumstick */}
      <path d="M8 4.5C8 4.5 5.5 5.5 5 8C4.5 10.5 6 13 8.5 13.5L10 16.5" stroke={col} strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M10 16.5C10 16.5 9 17.5 10.5 18C12 18.5 13 17 13 17L14.5 14.5C14.5 14.5 15 13 14 12.5L11.5 11.5C10 11 8.5 13.5 8.5 13.5" stroke={col} strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
    </>,
    'food-cheese':<>
      {/* wedge from side */}
      <path d="M2.5 15.5L10 4.5L17.5 15.5H2.5Z" stroke={col} strokeWidth="1.4" fill="none" strokeLinejoin="round"/>
      {/* holes */}
      <circle cx="9" cy="12" r="1.1" fill={col} opacity=".45"/>
      <circle cx="12.5" cy="12.5" r="0.9" fill={col} opacity=".45"/>
      <circle cx="7" cy="13.5" r="0.7" fill={col} opacity=".35"/>
    </>,
    'food-fish':<><path d="M3 10C3 10 5.5 5.5 10 5.5C14.5 5.5 17 10 17 10C17 10 14.5 14.5 10 14.5C5.5 14.5 3 10 3 10Z" stroke={col} strokeWidth="1.4" fill="none"/><circle cx="13" cy="9.5" r="0.9" fill={col}/><path d="M3 10L1 7.5M3 10L1 12.5" stroke={col} strokeWidth="1.3" strokeLinecap="round"/></>,
    'food-pasta':<><ellipse cx="10" cy="9" rx="6.5" ry="3" stroke={col} strokeWidth="1.4" fill="none"/><path d="M3.5 9v2c0 2 3 3.5 6.5 3.5s6.5-1.5 6.5-3.5V9" stroke={col} strokeWidth="1.4" fill="none"/><path d="M7 9.5c.8 1 2 1.5 3 1.5s2.2-.5 3-1.5" stroke={col} strokeWidth="1.2" fill="none" strokeLinecap="round"/></>,
    'food-veg':<><path d="M10 16V8" stroke={col} strokeWidth="1.4" strokeLinecap="round"/><path d="M10 11C10 11 7 9 6 6C8 5.5 10 7 10 7" stroke={col} strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round"/><path d="M10 9C10 9 13 7 14 4C12 3.5 10 5 10 5" stroke={col} strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round"/></>,
    'food-chicken':<><path d="M8 4.5C8 4.5 6 5 5.5 7C5 9 6.5 10.5 8 11L12 15.5" stroke={col} strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round"/><path d="M12 15.5C12 15.5 10.5 17 12 17.5C13.5 18 14.5 16.5 14.5 16.5L16 14C16 14 16.5 12.5 15.5 12L13 11C11.5 10.5 8 11 8 11" stroke={col} strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round"/></>,
    'food-bread':<><path d="M4 13.5C4 13.5 3 12 3 10C3 7.5 5 5.5 7.5 5.5H12.5C15 5.5 17 7.5 17 10C17 12 16 13.5 16 13.5H4Z" stroke={col} strokeWidth="1.4" fill="none" strokeLinejoin="round"/><line x1="4" y1="13.5" x2="16" y2="13.5" stroke={col} strokeWidth="1.4" strokeLinecap="round"/></>,
    'food-generic':<><circle cx="10" cy="10" r="7" stroke={col} strokeWidth="1.4" fill="none"/><path d="M7 10h6M10 7v6" stroke={col} strokeWidth="1.3" strokeLinecap="round" opacity=".5"/></>,
    // Article/reading icons
    'read':<><path d="M4 5h12v11a1 1 0 01-1 1H5a1 1 0 01-1-1V5Z" stroke={col} strokeWidth="1.4" fill="none"/><line x1="7" y1="9" x2="13" y2="9" stroke={col} strokeWidth="1.2" strokeLinecap="round"/><line x1="7" y1="12" x2="11" y2="12" stroke={col} strokeWidth="1.2" strokeLinecap="round"/><path d="M7.5 5V3.5" stroke={col} strokeWidth="1.2" strokeLinecap="round"/><path d="M12.5 5V3.5" stroke={col} strokeWidth="1.2" strokeLinecap="round"/></>,
    'map':<><path d="M7 3.5L3 5.5v11l4-2 6 2 4-2v-11l-4 2-6-2Z" stroke={col} strokeWidth="1.4" fill="none" strokeLinejoin="round"/><line x1="7" y1="3.5" x2="7" y2="14.5" stroke={col} strokeWidth="1.2"/><line x1="13" y1="5.5" x2="13" y2="16.5" stroke={col} strokeWidth="1.2"/></>,
    'leaf':<><path d="M10 17C10 17 4 14 4 8C4 8 8 5 14 6C14 6 15 12 10 17Z" stroke={col} strokeWidth="1.4" fill="none" strokeLinejoin="round"/><path d="M10 17C10 17 10 12 7 9" stroke={col} strokeWidth="1.2" strokeLinecap="round"/></>,
    'glass':<><path d="M6 3h8l-1 7.5c-.3 2.3-2.2 4-3 4s-2.7-1.7-3-4L6 3Z" stroke={col} strokeWidth="1.4" fill="none" strokeLinejoin="round"/><line x1="10" y1="14.5" x2="10" y2="17.5" stroke={col} strokeWidth="1.4"/><line x1="6.5" y1="17.5" x2="13.5" y2="17.5" stroke={col} strokeWidth="1.4" strokeLinecap="round"/></>,
    'grape':<><circle cx="7" cy="8" r="2" stroke={col} strokeWidth="1.3" fill="none"/><circle cx="10.5" cy="6" r="2" stroke={col} strokeWidth="1.3" fill="none"/><circle cx="10.5" cy="10" r="2" stroke={col} strokeWidth="1.3" fill="none"/><circle cx="14" cy="8" r="2" stroke={col} strokeWidth="1.3" fill="none"/><circle cx="10.5" cy="14" r="2" stroke={col} strokeWidth="1.3" fill="none"/><path d="M10.5 4V2" stroke={col} strokeWidth="1.3" strokeLinecap="round"/></>,
    'drop':<path d="M10 3C10 3 5.5 9 5.5 12.5C5.5 15.5 7.5 17.5 10 17.5C12.5 17.5 14.5 15.5 14.5 12.5C14.5 9 10 3 10 3Z" stroke={col} strokeWidth="1.4" fill="none" strokeLinejoin="round"/>,
  };
  return <svg viewBox="0 0 20 20" width={sz} height={sz} style={{display:'block',flexShrink:0,...s}}>{d[n]||<circle cx="10" cy="10" r="7" stroke={col} strokeWidth="1.5" fill="none"/>}</svg>;
}

/* Tab labels are a fixed 13px (a string size, so Text size doesn't scale them) on one line:
   five tabs share the width of a small phone, and a wrapped label pushes the whole bar up. */
/* The Scan button wears the Appearance (Carey, 1 Jan 2027): on Signature their own four WineDNA colours turning
   round it, on Dark & neon crimson with a neon glow, on Paper white a hollow paper circle in a crimson ring.
   Anywhere the consumer look isn't on, it is the crimson circle it always was. */
function scanButtonLook(){
  const plain={look:'plain',fill:C.cr,ink:'#fff',glow:`0 4px 22px ${C.cr}60`};
  if(typeof Signature==='undefined'||!Signature.active||typeof Settings==='undefined') return plain;
  const look=Settings.look();
  if(look==='light') return {look,fill:'#FFFFFF',ink:C.cr,glow:`0 0 0 1.5px ${C.cr}, 0 3px 12px rgba(40,20,10,0.12)`};
  if(look==='dark') return {look:'neon',fill:'#C2183A',ink:'#fff',glow:'0 0 0 1px #FF5C7E, 0 0 22px rgba(255,46,92,0.8), 0 0 48px rgba(255,46,92,0.35)'};
  let c=null; try{ c=Signature.mine(); }catch(e){}
  if(!c) return plain;
  return {look,fill:`conic-gradient(from 210deg, ${c.a}, ${c.b}, ${c.d}, ${c.c}, ${c.a})`,ink:inkOn(c.a),glow:`0 4px 24px ${c.a}88`};
}
function BottomNav({active, nav, showPro, dark}){
  const fab=scanButtonLook();
  // Under a dark screen (Home, the scan story) the bar is dark too, so the screen runs to the edge.
  // Signature (pwa-signature.js): the bar is the stage's black, the tab they're on white, labels small spaced capitals, Scan the raised crimson circle, larger than the other tabs.
  const sig=dark&&typeof Signature!=='undefined'&&Signature.active, look=typeof Signature!=='undefined'&&Signature.active; // look: every Appearance takes the capitals
  const bg=sig?Signature.BG:dark?'#161618':C.white, line=dark?'rgba(255,255,255,0.14)':C.line, on=sig?'#FFFFFF':dark?'#E05A74':C.cr, off=dark?'rgba(255,255,255,0.62)':C.mid;
  const lab=look?{fontSize:'13px',letterSpacing:'0.03em',textTransform:'uppercase'}:{fontSize:'13px'};
  const homeActive=active==='home'||active==='scan';
  const cellarActive=active==='mywines';
  const learnActive=active==='learn'||active==='quiz'||active==='article';
  const profileActive=active==='profile';
  return(
    <div style={{flexShrink:0,position:'relative',zIndex:50,overflow:'visible'}}>
      <div style={{display:'flex',background:bg,borderTop:`1px solid ${line}`,zIndex:100,overflow:'visible'}}>
        {/* Home */}
        <div onClick={()=>{ Motion.tick('light'); nav('home'); }} style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:3,cursor:'pointer',padding:'9px 0 max(env(safe-area-inset-bottom,9px),9px)'}}>
          <Icon n="home" sz={22} col={homeActive?on:off}/>
          <span style={{...lab,whiteSpace:'nowrap',fontWeight:homeActive?600:400,color:homeActive?on:off,fontFamily:C.P}}>Home</span>
        </div>
        {/* My Wines */}
        <div onClick={()=>{ Motion.tick('light'); nav('mywines'); }} style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:3,cursor:'pointer',padding:'9px 0 max(env(safe-area-inset-bottom,9px),9px)'}}>
          <Icon n="wine" sz={22} col={cellarActive?on:off}/>
          <span style={{...lab,whiteSpace:'nowrap',fontWeight:cellarActive?600:400,color:cellarActive?on:off,fontFamily:C.P}}>My Wines</span>
        </div>
        {/* Scan FAB: raised and larger than the other tabs, on every stage */}
        <div style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'flex-end',cursor:'pointer',paddingBottom:'max(env(safe-area-inset-bottom,9px),9px)'}} onClick={()=>{ Motion.tick('light'); nav('camera'); }}>
          <div data-testid="nav-scan" data-look={fab.look} style={{width:54,height:54,borderRadius:27,background:fab.fill,display:'flex',alignItems:'center',justifyContent:'center',marginTop:-20,boxShadow:fab.glow,border:`3px solid ${bg}`}}>
            <Icon n="camera" sz={22} col={fab.ink}/>
          </div>
          <span style={{...lab,whiteSpace:'nowrap',fontWeight:600,color:on,fontFamily:C.P,marginTop:3}}>Scan</span>
        </div>
        {/* Learn */}
        <div onClick={()=>{ Motion.tick('light'); nav('learn'); }} style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:3,cursor:'pointer',padding:'9px 0 max(env(safe-area-inset-bottom,9px),9px)'}}>
          <Icon n="book" sz={22} col={learnActive?on:off}/>
          <span style={{...lab,whiteSpace:'nowrap',fontWeight:learnActive?600:400,color:learnActive?on:off,fontFamily:C.P}}>Learn</span>
        </div>
        {/* WineDNA */}
        <div onClick={()=>{ Motion.tick('light'); nav('profile'); }} style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:3,cursor:'pointer',padding:'9px 0 max(env(safe-area-inset-bottom,9px),9px)'}}>
          <Icon n="brain" sz={22} col={profileActive?on:off}/>
          <span style={{...lab,whiteSpace:'nowrap',fontWeight:profileActive?600:400,color:profileActive?on:off,fontFamily:C.P}}>WineDNA</span>
        </div>
      </div>
    </div>
  );
}

/* ── Sidebar navigation (tablet/iPad) ── */
/* iPad and other tablets (768px and wider, portrait or landscape, unless the preview panel forces
   the phone layout): screens lay their sections out in two columns instead of one long phone
   column. useWide() re-renders when the window turns or resizes. */
function _isWide(){ try{ return !Device.forceMobile()&&window.innerWidth>=768; }catch(e){ return false; } }
// 'phone', 'tablet' (an iPad upright, 768px+) or 'roomy' (an iPad on its side, 1024px+).
function _layoutSize(){ if(!_isWide()) return 'phone'; return window.innerWidth>=1024?'roomy':'tablet'; }
function useLayoutSize(){
  const [w,setW]=React.useState(_layoutSize);
  React.useEffect(()=>{ const h=()=>setW(_layoutSize()); window.addEventListener('resize',h); window.addEventListener('orientationchange',h);
    return()=>{ window.removeEventListener('resize',h); window.removeEventListener('orientationchange',h); }; },[]);
  return w;
}
function useWide(){ return useLayoutSize()!=='phone'; }
/* Reading screens (articles, guides, quizzes) on an iPad: the text in a comfortable column rather
   than stretched across the screen, and a side panel of context beside it on its side (below it
   when upright). On a phone, exactly as before: the children only. */
function ReadingLayout({children,aside,max=760}){
  const size=useLayoutSize();
  if(size==='phone') return <>{children}</>;
  if(size==='roomy'&&aside) return <div data-reading="roomy" style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) 320px',gap:24,maxWidth:max+344,margin:'0 auto',width:'100%',alignItems:'start'}}>
    <div style={{display:'flex',flexDirection:'column',gap:12,minWidth:0}}>{children}</div>
    <div data-reading-aside style={{display:'flex',flexDirection:'column',gap:12,position:'sticky',top:12}}>{aside}</div>
  </div>;
  return <div data-reading="column" style={{display:'flex',flexDirection:'column',gap:12,maxWidth:max,margin:'0 auto',width:'100%'}}>{children}{aside&&<div data-reading-aside style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:12,alignItems:'start'}}>{aside}</div>}</div>;
}
/* Sections side by side on a tablet, one column on a phone. Children that are false or null are
   skipped, so a missing section never leaves a gap. */
function WideColumns({children,gap=16,cols=2,style}){
  const wide=useWide(), kids=React.Children.toArray(children).filter(Boolean);
  if(!wide||kids.length<2) return <>{kids}</>;
  return <div data-wide-columns style={{display:'grid',gridTemplateColumns:`repeat(${cols},minmax(0,1fr))`,gap,alignItems:'start',...style}}>{kids}</div>;
}
function SideNav({active,nav,showPro,xpBadge,onXpClick}){
  const homeActive=['home','scan'].includes(active);
  const cellarActive=active==='mywines';
  const learnActive=['learn','quiz','article','gen-article','guide','mastery-map'].includes(active);
  const profileActive=active==='profile';
  const isPro=Entitlement.isPro();
  const atLimit=Entitlement.atScanLimit();
  const lv=xpBadge?XPSystem.getLevel(xpBadge.total):null;
  const items=[
    {key:'home',   icon:'home',  label:'Home',     isActive:homeActive},
    {key:'scan',   icon:'camera',label:'Scan',     isActive:active==='scan'||active==='camera'},
    {key:'mywines',icon:'wine',  label:'My Wines', isActive:cellarActive},
    {key:'learn',  icon:'book',  label:'Learn',    isActive:learnActive},
    {key:'profile',icon:'brain', label:'WineDNA',  isActive:profileActive},
  ];
  const navItems=items.filter(i=>i.key!=='scan');
  return(
    <div style={{width:200,flexShrink:0,height:'100%',background:C.white,borderRight:`1px solid ${C.line}`,display:'flex',flexDirection:'column',overflow:'hidden'}}>
      {/* Logo + XP */}
      <div style={{padding:'18px 16px 12px'}}>
        <img src="logo.png" alt="Vinterest" style={{height:26,width:'auto',display:'block',marginBottom:10}}/>
        {xpBadge&&lv&&(
          <div onClick={onXpClick} style={{padding:'6px 8px',borderRadius:8,background:C.crSoft,border:`1px solid ${C.crDim}`,cursor:'pointer',display:'flex',alignItems:'center',gap:8}}>
            <span style={{fontSize:15,lineHeight:1}}>{lv.badge}</span>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:13,fontWeight:700,color:C.cr,fontFamily:C.P,lineHeight:1.2}}>{xpBadge.total} XP</div>
              <div style={{fontSize:11,fontWeight:400,color:C.mid,fontFamily:C.P,lineHeight:1.3,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{lv.name}</div>
            </div>
            {Entitlement.isPro()&&<span style={{fontSize:10,fontWeight:700,color:'#fff',background:'linear-gradient(135deg,#9B5E00,#C4870A)',borderRadius:6,padding:'2px 5px',flexShrink:0}}>PRO</span>}
          </div>
        )}
      </div>
      {/* Divider */}
      <div style={{height:1,background:C.line,margin:'0 0 8px'}}/>
      {/* Nav items */}
      <div style={{padding:'2px 10px 0',display:'flex',flexDirection:'column',gap:2}}>
        {navItems.map(item=>(
          <div key={item.key} onClick={()=>nav(item.key)} style={{display:'flex',alignItems:'center',gap:10,padding:'10px 12px',borderRadius:10,background:item.isActive?C.crSoft:'transparent',cursor:'pointer',transition:'background .15s'}}>
            <Icon n={item.icon} sz={19} col={item.isActive?C.cr:C.mid}/>
            <span style={{fontSize:14,fontWeight:item.isActive?600:400,color:item.isActive?C.cr:C.ink2,fontFamily:C.P}}>{item.label}</span>
          </div>
        ))}
      </div>
      {/* Spacer */}
      <div style={{flex:1}}/>
      {/* Scan CTA at bottom */}
      <div style={{padding:'0 10px 20px'}}>
        <div onClick={()=>atLimit?showPro('unlimited-scans'):nav('camera')} style={{background:atLimit?'#999':C.cr,borderRadius:8,padding:'10px 12px',display:'flex',alignItems:'center',gap:10,cursor:'pointer',boxShadow:atLimit?'none':`0 3px 10px ${C.cr}40`}}>
          <Icon n={atLimit?'lock':'camera'} sz={19} col="#fff"/>
          <span style={{fontSize:14,fontWeight:500,color:'#fff',fontFamily:C.P}}>Scan</span>
        </div>
      </div>
    </div>
  );
}

/* The Pro tag: small gold capitals in a hairline, never a filled block (Carey, 28 Dec 2026). */
function ProBadge({style:s}){
  const T=typeof useTheme==='function'?useTheme():null, gold=_proGold(!!(T&&T.dark));
  return(
    <span style={{display:'inline-flex',alignItems:'center',padding:'1px 6px',border:`1px solid ${gold}`,fontSize:12,fontWeight:500,color:gold,fontFamily:C.P,letterSpacing:'0.12em',flexShrink:0,...s}}>PRO</span>
  );
}
const _proGold=dark=>dark?'#F2B84B':'#8A5500';

/* The Pro sheet's colours: a solid dark sheet on the consumer app's dark looks (a white sheet there was
   turned see-through by the Signature rules, over the page behind it), the light sheet everywhere else. */
function _proPalette(){
  const dark=typeof Signature!=='undefined'&&Signature.active&&!Signature.light;
  return dark?{dark:true,white:'#151012',edge:'1px solid rgba(255,255,255,0.18)',ink:'#FFFFFF',ink2:'rgba(255,255,255,0.88)',mid:'rgba(255,255,255,0.68)',line:'rgba(255,255,255,0.22)',cr:'#F06A86',green:'#7FD3A6',greenBg:'rgba(127,211,166,0.16)'}
    :{dark:false,white:C.white,edge:'none',ink:C.ink,ink2:C.ink2,mid:C.mid,line:C.line,cr:C.cr,green:C.green,greenBg:C.greenBg};
}
/* The Pro sheet: what they reached for, large, what Pro adds as lines between hairlines, then the way in
   (ProBuy in the apps). No emoji, badge or filled button (Carey, 28 Dec 2026); `P` is a solid sheet in every look. */
function ProGate({feature,onClose}){
  const FEAT={
    'wine-list':{title:'Wine list scanning',desc:'Photograph the list and see which bottles suit you before the waiter comes back.',bullets:['Your match beside every wine on the list','What each bottle costs in a shop, next to the list price','Shelf scans too, every month']},
    'shelf-scan':{title:`That's your ${Entitlement.FREE_SHELF} free shelf scans this month`,desc:`They come back on 1 ${Entitlement.scansBackOn()}. Pro scans any shelf, and every bottle on it comes with your match.`,bullets:['Scan any shelf and see which bottle suits you','Wine list scanning at restaurants','Every bottle you open, every month']},
    'unlimited-scans':{title:'Keep scanning',desc:`Free includes ${Entitlement.FREE_SCANS} label scans a month. Pro scans every bottle you open.`,bullets:['Every bottle you open, every month','Wine list scanning at restaurants','Every grape and region you meet']},
    'scan-limit':{title:`That's your ${Entitlement.FREE_SCANS} free scans this month`,desc:`They come back on 1 ${Entitlement.scansBackOn()}. Pro scans every bottle you open, and whole wine lists too.`,bullets:['Every bottle you open, every month','Wine list scanning at restaurants','Every grape and region you meet']},
    'grape-library':{title:'Every grape',desc:`You've unlocked your ${typeof FREE_GRAPE_CAP!=='undefined'?FREE_GRAPE_CAP:5} free grapes. Pro opens all ${GRAPE_ALLOWLIST.length}.`,bullets:['A quiz and article for every grape you meet','Learn what each grape tastes like, and why','New grapes unlock the moment you scan them']},
    'podglass':{title:'Your PodGlass, every Monday',desc:'A short episode about your own wines, to listen to. The sample is the same for everyone; with Pro each week\'s is yours.',bullets:['Your week\'s bottles and ratings, talked through','What your WineDNA says to reach for next','A guide taught for the ear, three to four minutes','Every episode you generate saved to listen to again']},
    'mastery-map':{title:'Your Mastery',desc:'See how rounded your wine knowledge is, built from what you\'ve read and the quizzes you\'ve passed.',bullets:['A rating for every wine type, region, grape and skill','Your strongest areas and your biggest gaps','The next thing to read or pass in each one']},
    'regions':{title:'Every region',desc:`You've unlocked your ${typeof FREE_REGION_CAP!=='undefined'?FREE_REGION_CAP:5} free regions. Pro opens every region you scan.`,bullets:['Region quizzes and articles for every wine you scan','How each place shapes the wine in your glass','Personalised pieces on the regions you drink']},
    'cellar':{title:'Your whole cellar',desc:`Free holds ${Cellar.FREE_WINES} wines. Pro holds every bottle you have at home.`,bullets:['When each bottle is ready, and which to open first','Tonight\'s bottle, picked from your own ratings','A note when a bottle reaches its best years']},
    'courses':{title:'Country courses',desc:'A whole country in one course, starting with the places you drink from. The first chapter of each is free.',bullets:['Twelve countries, a chapter for every region','What grows there, the label words and the houses to know','An exam at the end, with a certificate to share']},
    'exams':{title:'Exams, with a certificate',desc:'Twenty questions against the clock, marked at the end.',bullets:['An exam for every Wine Basics topic and country course','The hardest questions we have, asked nowhere else','A certificate with your name on it']},
    'month':{title:'Your monthly taste report',desc:'What a month of bottles did to your taste, ready on the 1st.',bullets:['Where your wines moved, and which way','What was new to you, and what you thought of it','The bottle that surprised us most','Every month before it, to look back on']},
    'upgrade':{title:'Everything in Vinterest',desc:'Nothing held back, and more of it written about you.',bullets:['Wine list scanning, and every bottle and shelf you scan','Your whole cellar, and when to open each bottle','Your own PodGlass every Monday','Every grape and region you meet, with quizzes and articles','Country courses, exams and your full Mastery map','A taste report every month']},
  };
  const f=FEAT[feature]||FEAT['upgrade'], P=_proPalette(), gold=_proGold(P.dark);
  const quiet={fontSize:15,fontFamily:C.P,cursor:'pointer',padding:'6px 0'};
  return(
    <DeckTheme.Provider value={P.dark?_DECK_DARK:_DECK_LIGHT}>
    <div onClick={onClose} style={{position:'absolute',inset:0,background:'rgba(0,0,0,0.62)',zIndex:600,display:'flex',alignItems:'flex-end',backdropFilter:'blur(4px)'}}>
      {/* A floating sheet with a gap below, so its end is plain to see, kept clear of the notch; it
          scrolls inside when a small phone at large text can't fit it. */}
      <div data-sheet="pro" onClick={e=>e.stopPropagation()} style={{background:P.white,border:P.edge==='none'?`1px solid ${P.line}`:P.edge,borderTop:`2px solid ${gold}`,width:'calc(100% - 20px)',margin:'0 10px calc(10px + env(safe-area-inset-bottom,0px))',maxHeight:'calc(100% - 30px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px))',overflowY:'auto',boxSizing:'border-box',padding:'20px 22px 14px',animation:'su .3s cubic-bezier(.34,1.1,.64,1)'}}>
        <div style={{fontSize:12,fontWeight:500,color:gold,fontFamily:C.P,letterSpacing:'0.16em',textTransform:'uppercase'}}>Vinterest Pro</div>
        <div style={{fontSize:30,fontWeight:200,color:P.ink,fontFamily:C.P,lineHeight:1.12,letterSpacing:'-0.02em',marginTop:10}}>{f.title}</div>
        <div style={{fontSize:15,color:P.mid,fontFamily:C.P,lineHeight:1.45,marginTop:8}}>{f.desc}</div>
        <div style={{margin:'16px 0 18px',borderBottom:`1px solid ${P.line}`}}>
          {f.bullets.map((b,i)=><div key={i} style={{borderTop:`1px solid ${P.line}`,padding:'11px 0',fontSize:15,color:P.ink2,fontFamily:C.P,lineHeight:1.35}}>{b}</div>)}
        </div>
        <div style={{display:'flex',flexDirection:'column',gap:12}}>
          {typeof Billing!=='undefined'&&Billing.available()?<ProBuy onClose={onClose}/>:Account.signedIn()?<div style={{fontSize:14,color:P.mid,fontFamily:C.P,lineHeight:1.5}}>You're signed in, so Pro goes on your account. It isn't on sale yet: we'll let you know when it is.</div>:
          <div role="button" onClick={()=>{Entitlement.startPro();onClose();}}><Btn primary full>Upgrade to Pro</Btn></div>}
          <div style={{display:'flex',justifyContent:'space-between',gap:18}}>
            <span role="button" onClick={onClose} style={{...quiet,color:P.mid}}>Maybe later</span>
            {/* A reviewer's or tester's code: Profile opens on the code field (sign-in first if need be). */}
            {typeof Account!=='undefined'&&Account.available()&&<span role="button" onClick={()=>{ Handoff.accountIntent.set('promo'); onClose(); window.location.hash='#account'; window.dispatchEvent(new Event('vinterest:promo')); }}
              style={{...quiet,color:P.cr}}>Have a promo code?</span>}
          </div>
        </div>
      </div>
    </div>
    </DeckTheme.Provider>
  );
}

/* The text colour for a solid fill: white or near-black, whichever reads better on it, so a filled
   pill never has white on yellow or a colour on its own colour. Tinted pills (a wash of a colour) use
   the screen's own text colour (T.ink) instead; the colour stays in the wash and the border. */
function inkOn(bg){
  const m=String(bg||'').match(/^#([0-9a-f]{6})$/i), p=m?[0,2,4].map(i=>parseInt(m[1].slice(i,i+2),16)):(String(bg).match(/\d+(\.\d+)?/g)||[]).slice(0,3).map(Number);
  if(p.length<3) return '#fff';
  const L=p.map(v=>{ v/=255; return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4); }), lum=0.2126*L[0]+0.7152*L[1]+0.0722*L[2];
  return (1.05/(lum+0.05))>=((lum+0.05)/(0.0075+0.05))?'#fff':'#151515';
}
function Pill({children,active,sm,style:s}){
  const T=typeof useTheme==='function'?useTheme():null, mid=T?T.mid:C.mid, line=T?T.line:C.line;
  // Filled, it's brand crimson (never the lifted pink, which white can't be read on) with the text that contrasts with the fill.
  const fill=(s&&s.background)||C.cr;
  return <span style={{display:'inline-flex',alignItems:'center',padding:sm?'3px 9px':'5px 12px',borderRadius:20,background:active?C.cr:'transparent',color:active?inkOn(fill):mid,border:`1px solid ${active?C.cr:line}`,fontSize:sm?12:13,fontWeight:500,fontFamily:C.P,...s}}>{children}</span>;
}
function Prog({val=0.5,col,h=4,style:s}){
  const T=typeof useTheme==='function'?useTheme():null;
  return <div style={{height:h,borderRadius:h,background:T&&T.dark?'rgba(255,255,255,0.14)':'rgba(0,0,0,0.07)',overflow:'hidden',...s}}><div style={{height:'100%',width:`${Math.min(1,val)*100}%`,borderRadius:h,background:col||C.cr}} data-grow=""/></div>;
}
/* A section with no box (Carey, 26 Dec 2026, direction C: content sits on the page between hairlines, never in
   stacked cards): a rule above it and the page's own width. It takes a Card's style and drops what made the box. */
function Flat({children,style:s,onClick,first}){ const T=useTheme();
  const {padding,border,background,borderRadius,boxShadow,...rest}=s||{};
  return <div onClick={onClick} style={{borderTop:first?'none':`1px solid ${T.line}`,padding:first?'2px 0 16px':'16px 0',...rest}}>{children}</div>;
}
/* Something set apart on a page without a box (Carey, 29 Dec 2026): what it is, a line on why, one button and a
   way to say no. Home's offers (an update, the year in wine, backing up) are all this. `data` puts test ids on them. */
function Offer({title,text,cta,onGo,onNo,no='Not now',data={}}){ const T=useTheme();
  return <div data-testid={data.box} style={{borderTop:`1px solid ${T.line}`,padding:'16px 0'}}>
    <div style={{fontSize:20,fontWeight:300,color:T.ink,fontFamily:C.P,lineHeight:1.25}}>{title}</div>
    {text&&<div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.5,marginTop:4}}>{text}</div>}
    <div style={{display:'flex',gap:16,alignItems:'center',marginTop:12}}>
      <div data-testid={data.go}><Btn small primary onClick={onGo}>{cta}</Btn></div>
      {onNo&&<span role="button" data-testid={data.no} onClick={onNo} style={{fontSize:14,color:T.mid,fontFamily:C.P,cursor:'pointer',padding:'8px 0'}}>{no}</span>}
    </div>
  </div>;
}
/* The same thing as a style, for a page that writes its sections as plain divs (the grape, region,
   palate and trait pages): a hairline over it, its content on the page, no box. */
const flatOf=T=>({borderTop:`1px solid ${T.line}`,padding:'18px 0',display:'flex',flexDirection:'column',gap:8});
function Card({children,style:s,onClick}){
  // On a dark stage (DeckTheme, pwa-scancards.jsx: the scan story, its deck, the scan result and
  // Home) a card is glass: a faint wash with a hairline, no shadow.
  const T=typeof useTheme==='function'?useTheme():null, dark=!!(T&&T.dark);
  // Vinterest Teams' own look (`T.flat`, set by team-app.jsx; never the consumer app): square, a hairline, barely a wash.
  if(T&&T.flat) return <div onClick={onClick} style={{background:'rgba(255,255,255,0.035)',border:`1px solid ${T.line}`,borderRadius:0,padding:14,...s}}>{children}</div>;
  // Paper white with the Signature rules on: a white card with a hairline and no shadow, as glass is on the dark stage.
  const paper=!dark&&typeof Signature!=='undefined'&&Signature.active;
  return <div onClick={onClick} style={dark?{background:T.soft,border:`1px solid ${T.line}`,borderRadius:16,padding:14,...s}:paper?{background:C.white,border:`1px solid ${C.line}`,padding:14,...s}:{background:C.white,borderRadius:16,padding:14,boxShadow:'0 1px 4px rgba(0,0,0,0.06)',...s}}>{children}</div>;
}
function Btn({children,primary,full,small,style:s,onClick}){
  // On the scan story's dark stage (DeckTheme, pwa-scancards.jsx) a plain button is a dark glass pill.
  const T=typeof useTheme==='function'?useTheme():null, dark=!!(T&&T.dark);
  // In Teams' look a button is the Teams button (TeamBtn in team-screens.jsx): square, hollow, spaced capitals.
  if(T&&T.flat&&typeof TeamBtn==='function') return <TeamBtn primary={primary} small={small} onClick={onClick} style={{...(full?{display:'flex',width:'100%'}:{}),...s}}>{children}</TeamBtn>;
  // Signature (the dark stage): square, spaced capitals, never a filled block; the main one a brighter hairline.
  // A caller's own fill (a wine colour, a shadow) becomes the outline's colour: no button is a filled block.
  const sg=typeof Signature!=='undefined'&&Signature.active, own=sg&&s&&typeof s.background==='string'&&/^#/.test(s.background)?s.background:null;
  if(sg&&s){ const {background:_b,boxShadow:_s,color:_c,borderRadius:_r,border:_o,...rest}=s; s=rest; }
  if(dark&&sg) return <div onClick={onClick} style={{padding:small?'10px 16px':'16px 22px',background:own?_alpha(T.lift(own),0.14):'transparent',color:'#fff',border:`1px solid ${own?T.lift(own):primary?'rgba(255,255,255,0.85)':'rgba(255,255,255,0.32)'}`,fontFamily:C.P,fontSize:small?12:13,fontWeight:500,letterSpacing:'0.16em',textTransform:'uppercase',textAlign:'center',width:full?'100%':'auto',cursor:'pointer',boxSizing:'border-box',...s}}>{children}</div>;
  // The same button on Paper white: crimson hairline and capitals for the main one, an ink hairline for the rest.
  if(!dark&&sg) return <div onClick={onClick} style={{padding:small?'10px 16px':'16px 22px',background:own?_alpha(own,0.07):'transparent',color:primary?C.cr:C.ink,border:`1px solid ${own||(primary?C.cr:'rgba(26,20,22,0.3)')}`,fontFamily:C.P,fontSize:small?12:13,fontWeight:500,letterSpacing:'0.16em',textTransform:'uppercase',textAlign:'center',width:full?'100%':'auto',cursor:'pointer',boxSizing:'border-box',...s}}>{children}</div>;
  return <div onClick={onClick} style={{padding:small?'8px 14px':'12px 20px',borderRadius:12,background:primary?C.cr:dark?T.soft:C.white,color:primary?inkOn(C.cr):dark?T.ink:C.ink,border:primary?'none':`1px solid ${dark?T.line:C.line}`,fontFamily:C.P,fontSize:small?13:15,fontWeight:600,textAlign:'center',width:full?'100%':'auto',boxShadow:primary?`0 4px 16px ${C.cr}40`:'none',cursor:'pointer',boxSizing:'border-box',...s}}>{children}</div>;
}

/* Catches a render-time exception in a screen (e.g. static data that failed to load) so the
   screen shows a recoverable message instead of leaving the app permanently blank — there's no
   page refresh to fall back on once this is wrapped in a native shell. "Try Again" just re-attempts
   the render; it doesn't re-fetch anything, so pair it with safe fallback values at the data layer. */
class ScreenErrorBoundary extends React.Component{
  constructor(p){ super(p); this.state={hasError:false}; }
  static getDerivedStateFromError(){ return {hasError:true}; }
  componentDidCatch(err,info){ console.error('[Vinterest] screen failed to render:',err,info); }
  render(){
    if(this.state.hasError){
      return <div style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:14,padding:32}}>
        <div style={{fontSize:16,color:C.mid,fontFamily:C.P,textAlign:'center'}}>Something didn't load right.</div>
        <Btn primary onClick={()=>this.setState({hasError:false})}>Try Again</Btn>
      </div>;
    }
    return this.props.children;
  }
}

Object.assign(window,{C,Icon,BottomNav,SideNav,Pill,Prog,Card,Btn,ScreenErrorBoundary,WineHistory,ProBadge,ProGate,calcMatchScore,Regional,FindOnline,CURRENCY_LIST,lookupCountryCurrency,fetchRetailEstimate,retailPriceCacheKey,PRICE_SEARCH_FROM_USD});

/* The path's pieces (Carey, 26 Dec 2026, direction C: one way of saying "what next" and "what we found"
   on Home, Learn and WineDNA, in place of boxes of small rows).
   PathStep: one numbered step on a line running down the page: a node (filled for the first), a small
   capitals label in the step's colour, the title, one line of why, and a button on the first only.
   Kinds: rate, quiz, read, scan, reach, skip, try, more, goal. */
function PathStep({n,kind,label,title,why,meta,first,last,cta,onOpen,testid,mark,extra}){ const T=useTheme();
  const col={rate:T.lift(C.cr),scan:T.lift(C.cr),try:T.lift(C.cr),quiz:T.ink,read:T.dark?T.lift(C.amber):'#8A5500',reach:T.green,goal:T.green,skip:T.tone.bad,more:T.mid}[kind]||T.lift(C.cr);
  const tap=!!onOpen;
  return <div role={tap?'button':undefined} tabIndex={tap?0:undefined} data-testid={testid||'path-step'} data-kind={kind} {...(extra||{})}
    onClick={onOpen} onKeyDown={tap?(e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); onOpen(); } }):undefined}
    style={{display:'flex',gap:14,position:'relative',paddingBottom:last?0:20,cursor:tap?'pointer':'default'}}>
    {!last&&<div aria-hidden="true" style={{position:'absolute',left:14,top:30,bottom:0,width:1.5,background:T.line}}/>}
    <div aria-hidden="true" style={{width:30,height:30,borderRadius:15,border:`1.5px ${kind==='rate'?'dashed':'solid'} ${col}`,background:first?col:T.bg,color:first?inkOn(col):col,display:'flex',alignItems:'center',justifyContent:'center',fontSize:'12px',fontWeight:500,fontFamily:C.P,flexShrink:0,position:'relative',boxSizing:'border-box'}}>{mark||n}</div>
    <div style={{flex:1,minWidth:0,paddingTop:(label||meta)?2:4}}>
      {(label||meta)&&<div style={{display:'flex',justifyContent:'space-between',gap:10,alignItems:'baseline'}}>
        <span style={{fontSize:12,fontWeight:600,color:col,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'}}>{label}</span>
        {meta&&<span style={{fontSize:13,color:T.mid,fontFamily:C.P,whiteSpace:'nowrap'}}>{meta}</span>}
      </div>}
      <div style={{fontSize:first?20:16,fontWeight:first?300:500,color:T.ink,fontFamily:C.P,lineHeight:1.22,marginTop:(label||meta)?2:0}}>{title}</div>
      {why&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.4,marginTop:2,display:'-webkit-box',WebkitLineClamp:first?3:2,WebkitBoxOrient:'vertical',overflow:'hidden'}}>{why}</div>}
      {first&&cta&&<div style={{marginTop:10}}><Btn primary small>{cta}</Btn></div>}
    </div>
  </div>;
}
/* Finding: one thing the app worked out, as a large light figure beside a sentence, its evidence and
   (optionally) the bottles behind it. A hairline above each but the first. */
function Finding({fig,col,title,body,foot,onOpen,testid,first,wide}){ const T=useTheme();
  const tap=!!onOpen;
  return <div data-testid={testid||'finding'} role={tap?'button':undefined} tabIndex={tap?0:undefined} onClick={onOpen}
    onKeyDown={tap?(e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); onOpen(); } }):undefined}
    style={{borderTop:first?'none':`1px solid ${T.line}`,padding:first?'0 0 14px':'14px 0',display:'flex',gap:12,cursor:tap?'pointer':'default'}}>
    <div style={{flex:`0 0 ${wide||70}px`,fontSize:String(fig).length>4?'30px':'42px',fontWeight:200,lineHeight:0.95,letterSpacing:'-0.03em',fontFamily:C.P,color:col||T.ink,paddingTop:String(fig).length>4?5:0}}>{fig}</div>
    <div style={{flex:1,minWidth:0}}>
      <div style={{fontSize:18,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.22}}>{title}</div>
      {body&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginTop:3}}>{body}</div>}
      {foot&&<div style={{display:'flex',gap:6,alignItems:'center',marginTop:9,minWidth:0}}>{foot}</div>}
    </div>
  </div>;
}
/* ReadRow: a Written for you piece, set like the rest of the app (Carey, 28 Dec 2026: the green disc, bold
   title and colored reason read as the old look): what it's about and how long, the title large and
   light, a line on what it covers, then the bottle it was written from as its evidence. */
function ReadRow({stub,wine,because,locked,done,onOpen,first,col}){ const T=useTheme(), cr=col?T.lift(col):T.lift(C.cr);
  const s=stub.slots||{}, place=s.region||s.regionB, flag=typeof Regions==='undefined'?null:wine?Regions.wineFlag(wine):place?Regions.nameFlag(place):null; // the bottle's own flag: it sits beside its name
  // The row names its subject, since a headline doesn't have to (Headlines).
  const kind=(typeof Headlines!=='undefined'&&Headlines.subject(s))||'For you';
  const tap=!!onOpen, cap={fontSize:12,fontWeight:600,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'};
  return <div role={tap?'button':undefined} tabIndex={tap?0:undefined} data-testid="shelf-row" onClick={onOpen}
    onKeyDown={tap?(e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); onOpen(); } }):undefined}
    style={{padding:done?'12px 0':first?'4px 0 18px':'18px 0',borderTop:first?'none':`1px solid ${T.line}`,cursor:tap?'pointer':'default',minWidth:0,opacity:done?0.75:1}}>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10}}>
      <span style={{...cap,color:done?T.mid:cr}}>{kind}</span>{locked?<ProBadge/>:done?<Icon n="check" sz={14} col={T.green}/>:<span style={{fontSize:13,color:T.mid,fontFamily:C.P,whiteSpace:'nowrap'}}>{stub.readTime}</span>}
    </div>
    <div style={{fontSize:done?18:24,fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.18,letterSpacing:'-0.01em',marginTop:4}}>{stub.title}</div>
    {!done&&stub.subtitle&&<div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginTop:4,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}}>{stub.subtitle}</div>}
    {!done&&because&&<div style={{display:'flex',alignItems:'center',gap:10,marginTop:11,minWidth:0}}>
      {wine&&wine.rating>0&&<RatingDot n={wine.rating} size={28}/>}
      <span style={{flex:1,minWidth:0,fontSize:13,color:T.ink2,fontFamily:C.P,lineHeight:1.4}}>{flag&&<span aria-hidden="true" className="vflag" style={{marginRight:6}}>{flag}</span>}{because}</span></div>}
  </div>;
}
/* SegMeter: progress in the steps it is really made of (levels, rounds, chapters), drawn as WineDNA's
   scale is: full ones soft, the one being worked on lit and filled as far as they've got. */
function SegMeter({n,val,col}){ const T=useTheme(), c=T.lift(col), v=Math.max(0,Math.min(n,val||0)), at=Math.floor(v), full=v>=n;
  return <div aria-hidden="true" data-testid="seg-meter" style={{display:'flex',gap:n>8?3:4}}>{Array.from({length:n},(_,i)=>{ const f=i<at?1:i===at?v-at:0;
    return <div key={i} style={{flex:1,height:5,background:T.dark?'rgba(255,255,255,0.12)':'rgba(0,0,0,0.09)'}}><div data-grow="1" style={{height:'100%',width:`${Math.round(f*100)}%`,background:i<at&&!full?_alpha(c,0.55):c,boxShadow:i===at&&f>0&&T.dark?`0 0 8px ${_alpha(c,0.7)}`:'none'}}/></div>; })}</div>;
}
/* LearnRow: a set to study on Learn (a topic, a region, a guide, a course), one row for all of them: the
   title large and light, what's owed or its state on the right, its meter, then one line under it. */
function LearnRow({title,flag,cap,right,segs,line,lineId,col,dim,onOpen,testid,first}){ const T=useTheme();
  return <div data-testid={testid} role="button" tabIndex={0} onClick={onOpen} onKeyDown={e=>{ if(e.target===e.currentTarget&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); onOpen(); } }}
    style={{padding:'16px 0',borderTop:first?'none':`1px solid ${T.line}`,cursor:'pointer',opacity:dim?0.7:1,minWidth:0}}>
    {cap&&<div style={{fontSize:12,fontWeight:600,color:T.mid,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase',marginBottom:3}}>{cap}</div>}
    <div style={{display:'flex',alignItems:'center',gap:12}}>
      {flag}<div style={{flex:1,minWidth:0,fontSize:22,fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.2,letterSpacing:'-0.01em'}}>{title}</div>
      <div style={{flexShrink:0,display:'flex',alignItems:'center'}}>{right||<Icon n="chevron" sz={13} col={T.mid}/>}</div></div>
    {segs&&segs.n>0&&<div style={{marginTop:11}}><SegMeter n={segs.n} val={segs.val} col={col||C.cr}/></div>}
    {line&&<div data-testid={lineId} style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.4,marginTop:segs&&segs.n>0?8:3}}>{line}</div>}
  </div>;
}
