/* Their year in wine as a picture to share (Wrapped in pwa-wrapped.js): the card is drawn in code on
   a canvas at a Story's size (1080×1920, everything that matters inside the part Instagram and
   TikTok leave clear), shown here, and handed to the share sheet as a PNG. No Claude call, nothing
   fetched; the card carries no name, place or price of theirs. */
const _WR_W=1080, _WR_H=1920, _WR_PINK='#ff8fa3';

/* The logo in white: its own pixels as a mask, so it reads on the dark card. */
function _wrLogo(img){ const c=document.createElement('canvas'); c.width=img.naturalWidth; c.height=img.naturalHeight;
  const x=c.getContext('2d'); x.drawImage(img,0,0); x.globalCompositeOperation='source-in'; x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height); return c; }

function _wrDraw(canvas,f,logo){
  const W=_WR_W, H=_WR_H, x=canvas.getContext('2d'), P='Poppins, system-ui, sans-serif', M=90, IN=W-M*2;
  canvas.width=W; canvas.height=H;
  const font=(sz,wt=800)=>{ x.font=`${wt} ${sz}px ${P}`; };
  // Text that never runs wider than its space: the size steps down until it fits.
  const fit=(t,sz,max,wt=800,min=28)=>{ font(sz,wt); while(x.measureText(t).width>max&&sz>min){ sz-=2; font(sz,wt); } return sz; };
  // Spaced capitals, centred on cx (canvas letter-spacing isn't on every phone).
  const caps=(t,cx,y,sz,col,gap=0.2)=>{ t=t.toUpperCase(); font(sz,700); const g=sz*gap, ws=[...t].map(ch=>x.measureText(ch).width), tot=ws.reduce((a,b)=>a+b,0)+g*(t.length-1);
    let px=cx-tot/2; x.fillStyle=col; x.textAlign='left'; [...t].forEach((ch,i)=>{ x.fillText(ch,px,y); px+=ws[i]+g; }); x.textAlign='center'; };
  const wrap=(t,max)=>{ const out=[]; let line=''; String(t).split(/\s+/).forEach(w=>{ const n=line?line+' '+w:w; if(x.measureText(n).width>max&&line){ out.push(line); line=w; } else line=n; }); if(line) out.push(line); return out; };
  const box=(bx,by,bw,bh,r=36)=>{ x.beginPath(); x.moveTo(bx+r,by); x.arcTo(bx+bw,by,bx+bw,by+bh,r); x.arcTo(bx+bw,by+bh,bx,by+bh,r); x.arcTo(bx,by+bh,bx,by,r); x.arcTo(bx,by,bx+bw,by,r); x.closePath();
    x.fillStyle='rgba(255,255,255,0.06)'; x.fill(); x.lineWidth=2; x.strokeStyle='rgba(255,255,255,0.14)'; x.stroke(); };

  // The stage: near-black with the app's crimson glow at the top and a fainter one at the foot.
  x.fillStyle='#0b0708'; x.fillRect(0,0,W,H);
  let g=x.createRadialGradient(W/2,420,0,W/2,420,1050); g.addColorStop(0,'rgba(179,36,63,0.95)'); g.addColorStop(0.5,'rgba(122,23,48,0.5)'); g.addColorStop(1,'rgba(11,7,8,0)'); x.fillStyle=g; x.fillRect(0,0,W,H);
  g=x.createRadialGradient(W/2,H,0,W/2,H,900); g.addColorStop(0,'rgba(122,23,48,0.55)'); g.addColorStop(1,'rgba(11,7,8,0)'); x.fillStyle=g; x.fillRect(0,0,W,H);
  x.textAlign='center'; x.textBaseline='alphabetic';

  // The name, then what this is.
  if(logo){ const lh=64, lw=lh*logo.width/logo.height; x.drawImage(logo,(W-lw)/2,262,lw,lh); }
  caps(`My ${f.year} in wine`,W/2,420,40,_WR_PINK);

  // The headline figure.
  font(300); x.fillStyle='#fff'; x.fillText(String(f.bottles),W/2,690);
  font(46,600); x.fillStyle='rgba(255,255,255,0.92)'; x.fillText(`${f.bottles===1?'bottle':'bottles'} scanned · ${f.rated} rated`,W/2,770);

  // Their taste in a few words.
  let y=880;
  if(f.words.length){
    caps(f.words.length===3?'My taste in three words':'My taste',W/2,y,30,'rgba(255,255,255,0.7)');
    const line=f.words.map(w=>w+'.').join(' '); fit(line,84,IN); x.fillStyle=_WR_PINK; x.fillText(line,W/2,y+104); y+=190;
  }

  // Four facts, two by two.
  const tiles=[
    ['Top grape',f.grape?f.grape.name:'—',f.grape?`${f.grape.count} ${f.grape.count===1?'bottle':'bottles'}`:''],
    ['Top region',f.region?f.region.name:'—',f.countries>1?`${f.countries} countries in all`:f.region?`${f.region.count} ${f.region.count===1?'bottle':'bottles'}`:''],
    ['Average rating',String(f.avg),f.band||''],
    ['Bottle of the year',f.best?f.best.name:'—',f.best?`${f.best.vintage?f.best.vintage+' · ':''}Rated ${f.best.rating}`:''],
  ];
  const gap=24, tw=(IN-gap)/2, th=250;
  tiles.forEach(([label,val,sub],i)=>{ const bx=M+(i%2)*(tw+gap), by=y+Math.floor(i/2)*(th+gap), cx=bx+tw/2;
    box(bx,by,tw,th); caps(label,cx,by+58,24,'rgba(255,255,255,0.66)',0.16);
    // A value that doesn't fit on one line (a bottle's name) takes two smaller ones.
    font(58); x.fillStyle='#fff';
    if(x.measureText(val).width<=tw-48){ x.fillText(val,cx,by+142); }
    else{ font(40); let ls=wrap(val,tw-48); if(ls.length>2){ ls=[ls[0],ls.slice(1).join(' ')]; }
      if(ls.length===1){ fit(val,58,tw-48); x.fillText(val,cx,by+142); }
      else{ const sz=Math.min(fit(ls[0],40,tw-48,800,26),fit(ls[1],40,tw-48,800,26)); font(sz); x.fillText(ls[0],cx,by+118); x.fillText(ls[1],cx,by+118+sz*1.18); } }
    if(sub){ fit(sub,30,tw-48,600,22); x.fillStyle=_WR_PINK; x.fillText(sub,cx,by+212); }
  });
  y+=th*2+gap+92;

  // The question that makes someone else want theirs.
  font(50); x.fillStyle='#fff'; x.fillText("What's your WineDNA?",W/2,y);
  font(34,600); x.fillStyle='rgba(255,255,255,0.8)'; x.fillText('vinterest.app',W/2,y+58);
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
