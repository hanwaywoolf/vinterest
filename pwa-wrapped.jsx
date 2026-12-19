/* Their year in wine as a picture to share (Wrapped in pwa-wrapped.js): the card is drawn in code on
   a canvas at a Story's size (1080×1920, everything that matters inside the part Instagram and
   TikTok leave clear), shown here, and handed to the share sheet as a PNG. No Claude call, nothing
   fetched; the card carries no name, place or price of theirs. */
const _WR_W=1080, _WR_H=1920;
/* The card's colours, by the wine their top grape makes (Wrapped.facts().theme): the app's own wine
   colours as the glow, and a lifted tone of each for the type that isn't white. */
const _WR_THEMES={
  red:      {deep:'#8B1A2F', glow:'#c22a49', accent:'#ff8fa3'},
  white:    {deep:'#8a6c1f', glow:'#c9a23e', accent:'#f5d67b'},
  rose:     {deep:'#a8556a', glow:'#d98a9c', accent:'#ffc4d0'},
  sparkling:{deep:'#2f6682', glow:'#5E8FA8', accent:'#a5dcf7'},
  orange:   {deep:'#9a4a1c', glow:'#d9762f', accent:'#ffb787'},
  dessert:  {deep:'#7a4d20', glow:'#b8823f', accent:'#f0c58a'},
  fortified:{deep:'#5C2A1E', glow:'#a04a34', accent:'#f0a890'},
};

/* The logo in white: its own pixels as a mask, so it reads on the dark card. */
function _wrLogo(img){ const c=document.createElement('canvas'); c.width=img.naturalWidth; c.height=img.naturalHeight;
  const x=c.getContext('2d'); x.drawImage(img,0,0); x.globalCompositeOperation='source-in'; x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height); return c; }

/* An editorial page, set from the left: the figure large, their taste as three stacked words, then
   the facts. Everything sits between y 250 and 1640, clear of a Story's top bar and reply box. */
function _wrDraw(canvas,f,logo){
  const W=_WR_W, H=_WR_H, x=canvas.getContext('2d'), P='Poppins, system-ui, sans-serif', M=96, R=W-M, IN=W-M*2;
  const th=_WR_THEMES[f.theme]||_WR_THEMES.red, A=th.accent, rgb=h=>{ const n=parseInt(h.slice(1),16); return `${n>>16},${(n>>8)&255},${n&255}`; };
  canvas.width=W; canvas.height=H;
  const font=(sz,wt=800)=>{ x.font=`${wt} ${sz}px ${P}`; };
  // Text that never runs wider than its space: the size steps down until it fits.
  const fit=(t,sz,max,wt=800,min=26)=>{ font(sz,wt); while(x.measureText(t).width>max&&sz>min){ sz-=2; font(sz,wt); } return sz; };
  // Spaced capitals from px (canvas letter-spacing isn't on every phone); right: px is the right edge.
  const caps=(t,px,y,sz,col,{gap=0.24,right=false,wt=600}={})=>{ t=String(t).toUpperCase(); font(sz,wt); const g=sz*gap, ws=[...t].map(ch=>x.measureText(ch).width), tot=ws.reduce((a,b)=>a+b,0)+g*(t.length-1);
    let at=right?px-tot:px; x.fillStyle=col; x.textAlign='left'; [...t].forEach((ch,i)=>{ x.fillText(ch,at,y); at+=ws[i]+g; }); return tot; };
  const rule=y=>{ const g=x.createLinearGradient(M,0,R,0); g.addColorStop(0,`rgba(${rgb(A)},0.75)`); g.addColorStop(0.5,'rgba(255,255,255,0.2)'); g.addColorStop(1,'rgba(255,255,255,0.04)'); x.fillStyle=g; x.fillRect(M,y,IN,2); };

  // The stage: near-black, the wine's colour glowing from the top right and faintly from the foot.
  x.fillStyle='#08060a'; x.fillRect(0,0,W,H);
  let g=x.createRadialGradient(W*0.86,330,0,W*0.86,330,1150); g.addColorStop(0,`rgba(${rgb(th.glow)},0.9)`); g.addColorStop(0.42,`rgba(${rgb(th.deep)},0.5)`); g.addColorStop(1,'rgba(8,6,10,0)'); x.fillStyle=g; x.fillRect(0,0,W,H);
  g=x.createRadialGradient(W*0.1,H*0.98,0,W*0.1,H*0.98,820); g.addColorStop(0,`rgba(${rgb(th.deep)},0.6)`); g.addColorStop(1,'rgba(8,6,10,0)'); x.fillStyle=g; x.fillRect(0,0,W,H);
  // A glass seen from above: fine rings round the glow, one arc drawn bright, clear of the words.
  const cx=W*0.99, cy=470; x.lineWidth=2;
  for(let i=0;i<9;i++){ x.strokeStyle=`rgba(255,255,255,${(0.12-i*0.011).toFixed(3)})`; x.beginPath(); x.arc(cx,cy,190+i*62,0,Math.PI*2); x.stroke(); }
  g=x.createLinearGradient(cx-440,cy-300,cx,cy+440); g.addColorStop(0,A); g.addColorStop(1,`rgba(${rgb(A)},0)`);
  x.strokeStyle=g; x.lineWidth=10; x.lineCap='round'; x.beginPath(); x.arc(cx,cy,438,Math.PI*0.6,Math.PI*1.3); x.stroke();
  x.textBaseline='alphabetic'; x.textAlign='left';

  // The name, and what this is.
  if(logo){ const lh=60, lw=lh*logo.width/logo.height; x.drawImage(logo,M,262,lw,lh); }
  caps(`My ${f.year} in wine`,M,404,34,A);

  // The figure, with what it counts beside it.
  const num=String(f.bottles); font(300); const nw=x.measureText(num).width;
  g=x.createLinearGradient(0,450,0,672); g.addColorStop(0.15,'#fff'); g.addColorStop(1,A); x.fillStyle=g; x.fillText(num,M-10,668);
  const sx=M+nw+26;
  caps(f.bottles===1?'bottle':'bottles',sx,552,40,'#fff',{wt:800,gap:0.18});
  caps(`${f.rated} rated`,sx,606,30,'rgba(255,255,255,0.74)');
  caps(`average ${f.avg}`,sx,654,30,A);
  let y=716; rule(y);

  // What's left of the page is shared out, so a card with fewer words or facts isn't bunched at the top.
  const n=f.words.length, FOOT=1548;
  const need=(n?230+104*(n-1):0)+(f.grape?80:0)+(f.region?76:0)+(f.best?184:0)+54;
  const air=Math.max(0,(FOOT-y-need)/(n?2:1));

  // Their taste, a word a line.
  if(n){
    y+=air/2; caps(n===3?'My taste in three words':'My taste',M,y+70,28,'rgba(255,255,255,0.66)'); y+=70;
    f.words.forEach((w,i)=>{ const t=w+'.'; fit(t,100,IN); y+=i?104:110; x.fillStyle=i%2?A:'#fff'; x.fillText(t,M-4,y); });
    y+=50+air/2; rule(y);
  }

  // The facts: what it is on the left, the answer on the right; the bottle of the year has the width to itself.
  y+=air/2;
  const row=(label,val,step)=>{ y+=step; const lw=caps(label,M,y,26,'rgba(255,255,255,0.66)');
    fit(val,48,IN-lw-44,800,30); x.textAlign='right'; x.fillStyle='#fff'; x.fillText(val,R,y); x.textAlign='left'; };
  if(f.grape) row('Top grape',f.grape.name,80);
  if(f.region) row('Top region',f.region.name,76);
  if(f.best){ y+=82; caps('Bottle of the year',M,y,26,'rgba(255,255,255,0.66)');
    y+=58; fit(f.best.name,46,IN,800,28); x.fillStyle='#fff'; x.fillText(f.best.name,M,y);
    y+=44; font(28,600); x.fillStyle=A; x.fillText(`${f.best.vintage?f.best.vintage+' · ':''}Rated ${f.best.rating}`,M,y); }

  // The question that makes someone else want theirs, at the foot of the clear area.
  rule(FOOT);
  font(44); x.fillStyle='#fff'; x.fillText("What's your WineDNA?",M,FOOT+72);
  font(32,600); x.textAlign='right'; x.fillStyle=A; x.fillText('vinterest.app',R,FOOT+72); x.textAlign='left';
}

function WrappedScreen({nav,back}){ const T=useTheme(), cr=T.lift(C.cr);
  const f=React.useMemo(()=>Wrapped.facts(),[]);
  const ref=React.useRef(null), [drawn,setDrawn]=React.useState(false), [said,setSaid]=React.useState(null), [busy,setBusy]=React.useState(false);
  React.useEffect(()=>{ if(!f) return; let off=false;
    const img=new Image(); const go=l=>{ if(off||!ref.current) return; _wrDraw(ref.current,f,l); setDrawn(true); };
    // The card's own typeface and the logo, before the first stroke; it still draws if either is missing.
    const fonts=(document.fonts&&document.fonts.load)?Promise.all([document.fonts.load('800 100px Poppins'),document.fonts.load('700 40px Poppins'),document.fonts.load('600 40px Poppins')]).catch(()=>{}):Promise.resolve();
    fonts.then(()=>{ img.onload=()=>go(_wrLogo(img)); img.onerror=()=>go(null); img.src='logo.png'; });
    return()=>{ off=true; };
  },[f]);
  const share=async()=>{ if(busy||!ref.current) return; setBusy(true);
    let r='failed'; try{ r=await Platform.shareImage(Wrapped.fileName(f),ref.current.toDataURL('image/png'),Wrapped.shareText(f)); }catch(e){}
    setBusy(false); setSaid(r==='saved'?'Saved to your downloads.':r==='failed'?'That didn’t work. Try again in a moment.':null); };
  const short=f?0:Wrapped.short();
  return <div data-testid="screen-wrapped" style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
    <div style={{background:`radial-gradient(ellipse at 50% -20%, ${_alpha(cr,T.dark?0.42:0.14)}, transparent 70%) ${T.dark?T.bg:C.white}`,padding:'14px 20px 12px',display:'flex',alignItems:'center',gap:12,flexShrink:0}}>
      <div onClick={back} aria-label="Back" role="button" style={{width:36,height:36,borderRadius:18,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}><Icon n="back" sz={16} col={T.ink}/></div>
      <div style={{flex:1,fontSize:22,fontWeight:800,color:T.ink,fontFamily:C.P}}>Your year in wine</div>
    </div>
    <div style={{flex:1,overflowY:'auto',padding:'4px 20px 28px',display:'flex',flexDirection:'column',alignItems:'center',gap:14}}>
      {f?<>
        <div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.5,textAlign:'center',maxWidth:420}}>Your {f.year} from your WineDNA, as a picture for your Story or a friend. It shows only what's on the card.</div>
        <canvas ref={ref} data-testid="wrapped-card" data-drawn={drawn?'1':'0'} role="img"
          aria-label={`My ${f.year} in wine: ${f.bottles} bottles scanned, ${f.rated} rated, average rating ${f.avg}.${f.grape?` Top grape ${f.grape.name}.`:''}${f.region?` Top region ${f.region.name}.`:''}${f.best?` Bottle of the year ${f.best.name}, rated ${f.best.rating}.`:''}`}
          style={{width:'100%',maxWidth:300,aspectRatio:'9 / 16',borderRadius:22,border:`1px solid ${T.line}`,background:'#0b0708',flexShrink:0}}/>
        <div role="button" tabIndex={0} data-testid="wrapped-share" aria-disabled={busy||!drawn} onClick={share} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); share(); } }}
          style={{width:'100%',maxWidth:420,boxSizing:'border-box',padding:'14px 20px',borderRadius:14,background:C.cr,color:inkOn(C.cr),fontSize:16,fontWeight:700,fontFamily:C.P,textAlign:'center',cursor:'pointer',opacity:busy||!drawn?0.6:1}}>{busy?'Opening…':'Share my year in wine'}</div>
        {said&&<div data-testid="wrapped-said" role="status" style={{fontSize:14,color:T.mid,fontFamily:C.P,textAlign:'center'}}>{said}</div>}
      </>:<Card style={{padding:18,width:'100%',maxWidth:420}}>
        <div data-testid="wrapped-short" style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P}}>Rate {short} more {short===1?'wine':'wines'} and your card is ready</div>
        <div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.5,marginTop:6}}>Your year in wine is drawn from the bottles you've rated: your top grape and region, your bottle of the year and your taste in a few words.</div>
        <div role="button" onClick={()=>nav('mywines')} style={{display:'inline-block',marginTop:12,fontSize:15,fontWeight:700,color:cr,fontFamily:C.P,cursor:'pointer'}}>Open My Wines →</div>
      </Card>}
    </div>
  </div>;
}

/* Home's card for it, in December and January once there's a card to share (Wrapped.offer). */
function WrappedOffer({nav,wines}){ const T=useTheme();
  const [gone,setGone]=React.useState(false);
  if(gone||!Wrapped.offer(wines)) return null;
  const year=Wrapped.year();
  return <div data-testid="wrapped-offer"><Card style={{padding:14,display:'flex',flexDirection:'column',gap:8,border:`1px solid ${T.line}`}}>
    <div style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P}}>Your {year} in wine is ready</div>
    <div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.5}}>Your top grape, your bottle of the year and your taste in three words, as a picture to share.</div>
    <div style={{display:'flex',gap:14,alignItems:'center',marginTop:2}}>
      <div role="button" data-testid="wrapped-open" onClick={()=>nav('wrapped')} style={{padding:'10px 16px',borderRadius:12,background:C.cr,color:'#fff',fontSize:15,fontWeight:700,fontFamily:C.P,cursor:'pointer'}}>See my year</div>
      <span role="button" data-testid="wrapped-dismiss" onClick={()=>{ Wrapped.dismiss(); setGone(true); }} style={{fontSize:14,color:T.mid,fontFamily:C.P,cursor:'pointer'}}>Not now</span>
    </div>
  </Card></div>;
}
