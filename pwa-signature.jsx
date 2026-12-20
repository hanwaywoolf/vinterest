/* Vinterest — Signature's drawing (the logic is pwa-signature.js): the stage behind every screen and
   the hello on coming back. */

/* A fine grain, drawn once by the browser as a background image, so the colour reads as printed
   rather than as a flat gradient. */
const _SIG_GRAIN = "url(\"data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.5 0"/></filter><rect width="220" height="220" filter="url(#n)"/></svg>') + "\")";

/* The stage: their signature laid over the top of whatever screen is open. It is lightened onto the
   screen (mix-blend-mode: screen), so black takes the colour, white text stays white, and no screen
   has to be see-through for it; it takes no touches. `full` covers the whole screen (the hello). */
function SignatureStage({ full, sig }){
  const s = sig || Signature.mine();
  return <div aria-hidden="true" data-testid="signature-stage" style={{position:'absolute',left:0,right:0,top:0,height:full?'100%':'64%',pointerEvents:'none',zIndex:full?0:40,mixBlendMode:full?'normal':'screen',
    WebkitMaskImage:'linear-gradient(to bottom, #000 0%, #000 46%, transparent 100%)',maskImage:'linear-gradient(to bottom, #000 0%, #000 46%, transparent 100%)'}}>
    <div style={{position:'absolute',inset:0,background:Signature.css(s)}}/>
    <div style={{position:'absolute',inset:0,backgroundImage:_SIG_GRAIN,mixBlendMode:'overlay',opacity:0.5}}/>
  </div>;
}

const _HELLO_CSS = `
@keyframes sgBloom{from{opacity:0;transform:scale(.06)}}
@keyframes sgScene{0%{opacity:0;transform:scale(.8)}14%{opacity:1;transform:scale(1)}80%{opacity:1;transform:scale(1.04)}100%{opacity:0;transform:scale(1.1)}}
@keyframes sgWipe{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes sgUp{from{opacity:0;transform:translateY(30px)}}
@keyframes sgFade{from{opacity:0}}
.sg-stage{animation:sgBloom 1.5s cubic-bezier(.2,.8,.2,1) backwards;transform-origin:30% 30%}
.sg-s1{animation:sgScene 2.4s cubic-bezier(.2,.7,.2,1) .3s}
.sg-e0{animation:sgFade .8s 2.7s backwards}
.sg-e1{animation:sgWipe 1s cubic-bezier(.6,0,.2,1) 2.8s backwards}
.sg-e2{animation:sgUp .9s ease-out 3.7s backwards}
.sg-f0{animation:sgUp .7s ease-out 4.4s backwards}
.sg-f1{animation:sgUp .7s ease-out 4.6s backwards}
.sg-f2{animation:sgUp .7s ease-out 4.8s backwards}
.sg-cta{animation:sgFade .9s 5.5s backwards}
@media (prefers-reduced-motion: reduce){.sg-stage,.sg-s1,.sg-e0,.sg-e1,.sg-e2,.sg-f0,.sg-f1,.sg-f2,.sg-cta{animation:none}}
`;

/* The hello: a warm welcome back, about them. The signature blooms, "Hello again." fills the
   screen, then their taste wipes in as the headline with one line and three figures to be glad of
   (Signature.hello). What's waiting on them comes after, on Home; nothing here is owed. A tap
   anywhere but a button skips to the settled screen. Its display type has set sizes (px strings),
   stepped down for a long title, so the reader's text size can't push it off the screen. */
function HelloScreen({ facts, onGo, onShare }){
  const sig = Signature.mine();
  const [still, setStill] = React.useState(false);
  const words = String(facts.title).split(' & '), long = facts.title.length > 18;
  const cap = { fontSize:'13px', fontWeight:500, letterSpacing:'0.16em', textTransform:'uppercase', fontFamily:C.P };
  const a = n => still ? undefined : n;
  return <div data-testid="hello" onClick={()=>setStill(true)} style={{position:'absolute',inset:0,zIndex:900,background:Signature.BG,color:'#fff',fontFamily:C.P,overflow:'hidden'}}>
    <style>{_HELLO_CSS}</style>
    <div className={a('sg-stage')} style={{position:'absolute',inset:0}}><SignatureStage full sig={sig}/></div>
    {!still&&<div className="sg-s1" aria-hidden="true" style={{position:'absolute',left:0,right:0,top:'32%',textAlign:'center',opacity:0}}>
      <div style={{fontSize:'104px',lineHeight:0.95,fontWeight:200,letterSpacing:'-0.06em'}}>Hello</div>
      <div style={{fontSize:'104px',lineHeight:0.95,fontWeight:500,letterSpacing:'-0.06em'}}>again.</div>
    </div>}
    <div style={{position:'absolute',inset:0,display:'flex',flexDirection:'column',padding:'calc(env(safe-area-inset-top) + 22px) 24px calc(env(safe-area-inset-bottom) + 26px)',boxSizing:'border-box'}}>
      <div className={a('sg-e0')} style={{...cap,display:'flex',justifyContent:'space-between',gap:12}}><span>Hello again</span><span>Your taste in {facts.label}</span></div>
      <div style={{flex:1,minHeight:24}}/>
      <h1 data-testid="hello-title" className={a('sg-e1')} style={{margin:0,fontSize:long?'54px':'66px',lineHeight:1,fontWeight:200,letterSpacing:'-0.05em'}}>
        {words.length===2?<React.Fragment><span style={{display:'block'}}>{words[0]} &amp;</span><span style={{display:'block',fontWeight:500}}>{words[1]}.</span></React.Fragment>:<span style={{fontWeight:500}}>{facts.title}.</span>}
      </h1>
      <p data-testid="hello-line" className={a('sg-e2')} style={{margin:'18px 0 0',fontSize:18,lineHeight:1.42,fontWeight:300,maxWidth:330}}>{facts.line}</p>
      <div style={{marginTop:30,display:'grid',gridTemplateColumns:'repeat(3, minmax(0, 1fr))',gap:12,borderTop:'1px solid rgba(255,255,255,0.3)',paddingTop:16}}>
        {facts.figures.map((f,i)=><div key={i} data-testid="hello-figure" className={a('sg-f'+i)}>
          <div style={{fontSize:'52px',lineHeight:1,fontWeight:200,letterSpacing:'-0.05em'}}>{f.n}</div>
          <div style={{...cap,marginTop:8,lineHeight:1.5}}>{f.label}</div>
        </div>)}
      </div>
      <div className={a('sg-cta')} style={{marginTop:34,display:'flex',gap:10}}>
        <div role="button" data-testid="hello-go" onClick={e=>{ e.stopPropagation(); onGo(); }} style={{flex:onShare?1.5:1,height:56,display:'flex',alignItems:'center',justifyContent:'center',border:'1px solid rgba(255,255,255,0.85)',color:'#fff',fontSize:'13px',fontWeight:500,letterSpacing:'0.16em',cursor:'pointer',boxSizing:'border-box'}}>LET'S GO</div>
        {onShare&&<div role="button" data-testid="hello-share" onClick={e=>{ e.stopPropagation(); onShare(); }} style={{flex:1,height:56,display:'flex',alignItems:'center',justifyContent:'center',border:'1px solid rgba(255,255,255,0.45)',color:'#fff',fontSize:'13px',fontWeight:400,letterSpacing:'0.16em',cursor:'pointer',boxSizing:'border-box'}}>SHARE IT</div>}
      </div>
    </div>
  </div>;
}
