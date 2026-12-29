/* Vinterest PWA — Home, Scan, Wine Identified screens */



/* ── SCAN CAMERA ── */
// Preview has no camera — capturePhoto's "camera not ready" branch simulates a real scan of one
// of these three real bottles instead of the old generic demo fallback, so testing doesn't need
// an actual label. Picked at random each time the shutter is tapped.
/* On the first few camera visits (Flags.galleryHintDue) the framing pill says, for a few seconds,
   that a photo from the gallery works too, and the gallery button pulses; then the pill goes back
   to its usual words. Nothing covers the controls. */
// Only once the camera is live: without it the screen already says to choose a photo, and a visit
// with no camera doesn't use up one of the showings.
function useGalleryHint(live){
  const [on,setOn]=React.useState(false);
  const done=React.useRef(false);
  React.useEffect(()=>{
    if(!live||done.current) return;
    done.current=true;
    if(!Flags.galleryHintDue()) return;
    Flags.markGalleryHint(); setOn(true);
    const t=setTimeout(()=>setOn(false),5500); return()=>clearTimeout(t);
  },[live]);
  return on;
}

/* A 1×1 transparent image: the camera preview's poster, so Android shows no play button. */
const _BLANK_POSTER='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/* The scan screen's accent: brand crimson lifted for the dark camera view (the chosen mode, the frame's corners). */
const _SCAN_PINK='#ff8fa3';
function ScanScreen({nav,back,showPro,onComplete,onSkip}){
  const [camLive,setCamLive]=React.useState(false);
  const galleryHint=useGalleryHint(camLive);
  const onboarding=!!onComplete; // onboarding: save the scan & advance the flow instead of navigating
  const videoRef=React.useRef(null);
  const [videoLive,setVideoLive]=React.useState(false);
  const streamRef=React.useRef(null);
  const [phase,setPhase]=React.useState('viewfinder'); // viewfinder | processing
  const [capturedImg,setCapturedImg]=React.useState(null);
  const [mode,setMode]=React.useState(()=>{ if(onComplete) return 'bottle'; const m=Handoff.cameraMode.take();
    return m==='list'&&!Entitlement.listScanNeeds()?'list':m==='shelf'&&Entitlement.shelfLeft()>0?'shelf':'bottle'; }); // bottle | shelf | list
  const [camErr,setCamErr]=React.useState(false);
  const [listAsk,setListAsk]=React.useState(false); // the sign-in sheet for List, signed out
  // The phone's torch, for dark restaurants: only offered when the camera says it has one (Android
  // Chrome does; iPhone Safari doesn't let a web page use it, so the button stays hidden there).
  const [torchOk,setTorchOk]=React.useState(false);
  const [torchOn,setTorchOn]=React.useState(false);
  function checkTorch(){
    const track=streamRef.current&&streamRef.current.getVideoTracks()[0];
    try{ const caps=track&&track.getCapabilities?track.getCapabilities():null; if(caps&&caps.torch) setTorchOk(true); }catch(e){}
  }
  function toggleTorch(){
    const track=streamRef.current&&streamRef.current.getVideoTracks()[0];
    if(!track) return;
    const next=!torchOn;
    track.applyConstraints({advanced:[{torch:next}]}).then(()=>setTorchOn(next)).catch(()=>setTorchOk(false));
  }
  const CURRENCIES=[{code:'GBP',sym:'£'},{code:'USD',sym:'$'},{code:'CAD',sym:'CA$'},{code:'AUD',sym:'A$'},{code:'NZD',sym:'NZ$'},{code:'EUR',sym:'€'}];
  const homeCurrency=(Regional.current().code)||Settings.currency()||'GBP';
  const [listCurrency,setListCurrency]=React.useState(homeCurrency);
  const [currPickerOpen,setCurrPickerOpen]=React.useState(false);

  const modeRef=React.useRef(mode); modeRef.current=mode;
  // The lens for what's being scanned (ScanFlow.cameraZoom): the main one for a label, pulled back for a page or a shelf.
  function applyZoom(m){
    const track=streamRef.current&&streamRef.current.getVideoTracks()[0]; if(!track) return;
    let caps=null; try{ caps=track.getCapabilities?track.getCapabilities():null; }catch(e){}
    const zoom=ScanFlow.cameraZoom(caps,track.label,m);
    if(zoom!=null) track.applyConstraints({advanced:[{zoom}]}).catch(()=>{});
  }
  function startCam(){
    // ScanFlow.CAMERA asks for the sensor's own 4:3 shape at a size small print survives; never a
    // portrait size, which can push some phones into a cropped, digitally-zoomed mode.
    if(streamRef.current) streamRef.current.getTracks().forEach(t=>t.stop());
    setCamErr(false);
    const p=navigator.mediaDevices&&navigator.mediaDevices.getUserMedia?navigator.mediaDevices.getUserMedia({video:ScanFlow.CAMERA}):Promise.reject(new Error('no camera'));
    p.then(s=>{
        streamRef.current=s; if(videoRef.current) videoRef.current.srcObject=s; setCamLive(true);
        // Start on the main 1x lens (ScanFlow.cameraZoom): some Android phones open on a 2x
        // telephoto, and an iPhone with an ultra-wide counts that as its widest zoom.
        applyZoom(modeRef.current);
        checkTorch();
      })
      .catch(()=>setCamErr(true));
  }
  React.useEffect(()=>{ startCam(); return ()=>{ if(streamRef.current) streamRef.current.getTracks().forEach(t=>t.stop()); }; },[]);
  React.useEffect(()=>{ applyZoom(mode); },[mode]);
  /* A label, page or shelf that couldn't be read stays here (Carey, 28 Dec 2026: the results screen's Try
     Again left people stuck with no way out): what went wrong, Try again (the camera, in the same
     mode), a photo from the gallery instead, or Close. Refusals with their own next step (sign in,
     Pro, a limit) still go to the results screen, which says so. */
  const [fail,setFail]=React.useState(null);
  function readFailed(e,kind){
    const net=/reach the wine-ID service|network|fetch/i.test((e&&e.message)||'');
    setFail(e&&(e.code||e.status)&&e.message&&!net?{title:'The scan didn’t go through',body:e.message} // the Worker's own words, never blamed on the photo
      :net?{title:'Couldn’t reach Vinterest',body:'Check your connection, then try again.'}
      :kind==='shelf'?{title:'No labels could be read',body:'Move closer, so each label fills more of the photo, and keep the bottles facing you.'}
      :kind==='label'?{title:'No label detected',body:'Point the camera straight at the front label, move in until it fills the frame, and hold steady. Glare on the glass hides it, so tilt the bottle a little.',search:true}
      :{title:'List not detected',body:'Fill the frame with one page, hold the phone flat over it and keep it steady. A long list reads best a page at a time.'});
    setPhase('failed');
  }
  function retryScan(){ setFail(null); setCapturedImg(null); setCamLive(false); setPhase('viewfinder'); startCam(); }



  const fileRef=React.useRef(null);
  // Resize to keep detail without a heavy payload: 1024px on the longest side is plenty for a label,
  // but a whole wine list in 1024px leaves its small print unreadable, so lists get 1600px.
  function processSource(src,w,h,crop){
    // The free plan's 10 scans a month (Entitlement.scansLeft): the Pro sheet, before anything is sent.
    if(mode==='bottle'&&!onboarding&&Entitlement.atScanLimit()){ if(showPro) showPro('scan-limit'); return; }
    // A shelf scan has its own small free allowance (Entitlement.shelfLeft).
    if(mode==='shelf'&&Entitlement.shelfLeft()<=0){ if(showPro) showPro('shelf-scan'); return; }
    // Only what was inside the red frame (ScanFlow.frameCrop): that's what is read and what the
    // processing screen shows. A photo from the gallery is sent whole.
    const r=crop||{sx:0,sy:0,sw:w,sh:h};
    const maxDim=mode==='bottle'?1024:1600; // a list's small print and a shelf's small labels need the detail
    const scale=Math.min(1,maxDim/Math.max(r.sw,r.sh));
    const canvas=document.createElement('canvas');
    canvas.width=Math.round(r.sw*scale);
    canvas.height=Math.round(r.sh*scale);
    canvas.getContext('2d').drawImage(src,r.sx,r.sy,r.sw,r.sh,0,0,canvas.width,canvas.height);
    const dataUrl=canvas.toDataURL('image/jpeg',0.82);
    if(streamRef.current) streamRef.current.getTracks().forEach(t=>t.stop());
    setCapturedImg(dataUrl);
    setPhase('processing');
    const b64=dataUrl.split(',')[1];
    if(mode==='list') processListCapture(b64);
    else if(mode==='shelf') processShelfCapture(b64);
    else processLabelCapture(b64);
  }
  /* A photo from the library: the fallback when the camera isn't available, and handy for a
     label photographed earlier. */
  function onPickFile(e){
    const file=e.target.files&&e.target.files[0];
    if(!file) return;
    const url=URL.createObjectURL(file);
    const img=new Image();
    img.onload=()=>{ processSource(img,img.naturalWidth,img.naturalHeight); URL.revokeObjectURL(url); };
    img.src=url;
  }
  function capturePhoto(){
    // No live camera (permission denied, no camera, not ready yet): pick a photo instead.
    // Never substitute a sample wine: it would be saved as a real scan.
    if(!videoRef.current||!videoRef.current.videoWidth){
      if(fileRef.current) fileRef.current.click();
      return;
    }
    // Capture the frame before stopping the stream (stopping first can blank the frame on mobile).
    const v=videoRef.current, vw=v.videoWidth, vh=v.videoHeight;
    const crop=frameRef.current?ScanFlow.frameCrop(vw,vh,v.getBoundingClientRect(),frameRef.current.getBoundingClientRect()):null;
    processSource(v,vw,vh,crop);
  }
  /* Tap to focus: the camera focuses where the finger landed when it can (ScanFlow.focusConstraints),
     and a ring shows the tap either way. */
  const frameRef=React.useRef(null);
  const [focusAt,setFocusAt]=React.useState(null);
  /* A page is framed as the phone's own camera would show it (Carey, 29 Dec 2026: fitting a list was hard
     here and easy in the camera app): in List the whole picture shows, scaled into the space, and all
     of it is read. The other modes fill the screen and read what's inside the frame. */
  const stageRef=React.useRef(null), spaceRef=React.useRef(null);
  const [shape,setShape]=React.useState(3/4); // the picture's width over its height
  const [page,setPage]=React.useState(null);  // where it sits on the screen, in List
  React.useLayoutEffect(()=>{
    const box=spaceRef.current, stage=stageRef.current;
    if(mode!=='list'||phase!=='viewfinder'||!box||!stage){ setPage(null); return; }
    const fit=()=>{ const b=box.getBoundingClientRect(), s=stage.getBoundingClientRect(), {w,h}=ScanFlow.pageFit(b.width,b.height,shape); if(!w) return;
      const n={left:Math.round(b.left-s.left+(b.width-w)/2),top:Math.round(b.top-s.top+(b.height-h)/2),width:w,height:h};
      setPage(o=>o&&['left','top','width','height'].every(k=>o[k]===n[k])?o:n); };
    fit(); const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(fit):null; if(ro){ ro.observe(box); ro.observe(stage); } return ()=>ro&&ro.disconnect();
  },[mode,shape,phase]);
  const noteShape=()=>{ const v=videoRef.current; if(v&&v.videoWidth&&v.videoHeight) setShape(v.videoWidth/v.videoHeight); };
  function tapFocus(e){
    const v=videoRef.current, track=streamRef.current&&streamRef.current.getVideoTracks()[0];
    if(!v||!track||!v.videoWidth) return;
    const box=e.currentTarget.getBoundingClientRect();
    setFocusAt({x:e.clientX-box.left,y:e.clientY-box.top,k:Date.now()});
    let caps=null; try{ caps=track.getCapabilities?track.getCapabilities():null; }catch(err){}
    const c=ScanFlow.focusConstraints(caps,ScanFlow.focusPoint(v.videoWidth,v.videoHeight,v.getBoundingClientRect(),e.clientX,e.clientY));
    if(c) track.applyConstraints({advanced:[c]}).catch(()=>{});
  }
  React.useEffect(()=>{ if(!focusAt) return; const t=setTimeout(()=>setFocusAt(null),900); return ()=>clearTimeout(t); },[focusAt]);

  async function processLabelCapture(b64){
    try{
      const text=await window.claude.complete({purpose:'label_scan',messages:[{role:'user',content:[
        {type:'image',source:{type:'base64',media_type:'image/jpeg',data:b64}},
        {type:'text',text:ScanFlow.labelPrompt()}
      ]}]});
      const wine=WineDNA.cleanWine(JSON.parse(text.replace(/```json|```/g,'').trim()));
      if(wine.error||!String(wine.name||'').trim()) throw new Error('no_wine_label');
      // The year has its own place: a name read as "Viña Ardanza Reserva 2016" is saved without it.
      if(wine.name&&wine.vintage) wine.name=WineDNA.shownName(wine);
      Handoff.openWine({demo:false,wine,confidence:0.95});
      Entitlement.addScan();
      // Scan XP is awarded once the wine is confirmed and saved (ScanFlow.awardScanXP), so a
      // misread label never earns a "new grape" for the wrong grape.
      if(onboarding){ try{ WineHistory.track(wine); ScanFlow.unlockLearning(wine); ScanFlow.awardScanXP(wine,{defer:true}); }catch(e){} onComplete(wine); return; }
    }catch(e){
      if(onboarding){ onComplete(null); return; }
      // The server counted this month's scans as used (another phone, a reinstall): say so, not "try again".
      if(e&&e.code==='scan_limit'){ Entitlement.noteScanLimit(); if(showPro) showPro('scan-limit'); back(); return; }
      readFailed(e,'label'); return;
    }
    nav('identified');
  }

  async function processListCapture(b64){
    try{
      const text=await window.claude.complete({purpose:'list_scan',max_tokens:8192,messages:[{role:'user',content:[
        {type:'image',source:{type:'base64',media_type:'image/jpeg',data:b64}},
        {type:'text',text:ContentEngine.fillTpl(_loadTextSync('prompts/list-scan.txt'),{currency:listCurrency})}
      ]}]});
      // Robustly extract JSON — handles extra prose, code fences, truncation
      let cleaned=text.replace(/```json|```/g,'').trim();
      const s=cleaned.indexOf('{'); const e=cleaned.lastIndexOf('}');
      if(s>=0&&e>s) cleaned=cleaned.slice(s,e+1);
      const data=JSON.parse(cleaned);
      if(data.error) throw new Error(data.error);
      // Normalise compact keys (n/t/r/c/v/p) to full names
      const raw=data.wines||data.wine_list||data.results||[];
      const wines=raw.map(w=>({
        name:w.name||w.n||'Unknown',
        producer:String(w.producer||w.pr||'').trim(),
        type:w.type||w.t||'red',
        region:w.region||w.r||'',
        country:w.country||w.c||'',
        vintage:w.vintage||w.v||null,
        price:w.price||w.p||'',
        ...ScanFlow.listGrapes(w.grape||w.g),
        style:w.style||w.s||''
      }));
      if(!wines.length) throw new Error('no_wines_found');
      Handoff.wineList.set({demo:false,wines,currency:listCurrency});
    }catch(e){
      // Keep why it failed: the Worker's own words for "needs Pro / sign in" or a limit, so the
      // results screen never blames the photo for something the photo didn't do.
      if(!(e&&(e.code||e.status||e.signIn))){ readFailed(e,'list'); return; }
      Handoff.wineList.set({demo:true,reason:e.message,code:e.code||null,status:e.status||null,signIn:!!e.signIn});
    }
    nav('winelist');
  }

  /* A shelf: one photo of many bottles, each read from its label and matched like a list entry. It
     shares the list's results screen (Handoff.wineList with `shelf`), where every bottle carries the
     match and a tap opens it as a look, not a purchase. Bottles Claude couldn't read are counted
     (`unread`), never guessed. */
  async function processShelfCapture(b64){
    try{
      const text=await window.claude.complete({purpose:'shelf_scan',max_tokens:8192,messages:[{role:'user',content:[
        {type:'image',source:{type:'base64',media_type:'image/jpeg',data:b64}},
        {type:'text',text:ContentEngine.fillTpl(_loadTextSync('prompts/shelf-scan.txt'),{currency:homeCurrency})}
      ]}]});
      const res=ScanFlow.shelfWines(text);
      if(!res.wines.length) throw new Error('no_bottles');
      Entitlement.addShelfScan();
      Handoff.wineList.set({demo:false,shelf:true,wines:res.wines,unread:res.unread,currency:homeCurrency});
    }catch(e){
      if(e&&e.code==='shelf_limit'){ Entitlement.noteShelfLimit(); if(showPro) showPro('shelf-scan'); back(); return; }
      if(!(e&&(e.code||e.status||e.signIn))){ readFailed(e,'shelf'); return; }
      Handoff.wineList.set({demo:true,shelf:true,reason:e.message,code:e.code||null,status:e.status||null,signIn:!!e.signIn});
    }
    nav('winelist');
  }
  function pickShelf(){
    if(Entitlement.shelfLeft()<=0){ if(showPro) showPro('shelf-scan'); return; }
    setMode('shelf');
  }

  // Wine List follows what the Worker allows (Entitlement.listScanNeeds), so a phone that only
  // looks like Pro isn't sent to a scan the server will refuse.
  function pickList(){
    const needs=Entitlement.listScanNeeds();
    if(!needs){ setMode('list'); return; }
    // Signed out: ask here, over the camera, and leave only when they choose to sign in. Tapping List
    // used to jump straight to Profile, which read as the camera crashing.
    if(needs==='signin'){ setListAsk(true); return; }
    if(showPro) showPro('wine-list');
  }

  if(phase==='failed'&&fail){
    const hair={padding:'14px 22px',border:'1px solid rgba(255,255,255,0.55)',color:'#fff',fontSize:13,fontWeight:600,letterSpacing:'0.14em',textTransform:'uppercase',fontFamily:C.P,cursor:'pointer',textAlign:'center'};
    return(
      <div data-testid="scan-failed" style={{flex:1,background:'#0A0A0A',display:'flex',flexDirection:'column',justifyContent:'center',gap:22,padding:'calc(env(safe-area-inset-top) + 64px) 28px calc(env(safe-area-inset-bottom) + 28px)',position:'relative',overflowY:'auto'}}>
        <div role="button" aria-label="Close" data-testid="scan-failed-close" onClick={()=>{ if(back) back(); else nav('home'); }} style={{position:'absolute',top:'calc(env(safe-area-inset-top) + 12px)',left:20,width:38,height:38,borderRadius:19,background:'rgba(255,255,255,0.08)',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}>
          <Icon n="back" sz={18} col="#fff"/>
        </div>
        {capturedImg&&<img src={capturedImg} alt="" style={{display:'block',alignSelf:'center',maxWidth:'60%',maxHeight:'34%',minHeight:0,objectFit:'contain',opacity:0.55,border:'1px solid rgba(255,255,255,0.25)'}}/>}
        <div>
          <div style={{fontSize:'30px',fontWeight:200,color:'#fff',fontFamily:C.P,lineHeight:1.15}}>{fail.title}</div>
          <div style={{fontSize:16,color:'rgba(255,255,255,0.65)',fontFamily:C.P,lineHeight:1.5,marginTop:10}}>{fail.body}</div>
        </div>
        <div style={{display:'flex',flexDirection:'column',gap:10}}>
          <div role="button" data-testid="scan-retry" onClick={retryScan} style={{...hair,background:_SCAN_PINK,borderColor:_SCAN_PINK,color:'#1a0a0e'}}>Try Again</div>
          <div role="button" data-testid="scan-failed-photo" onClick={()=>{ retryScan(); setTimeout(()=>{ if(fileRef.current) fileRef.current.click(); },60); }} style={hair}>Choose a photo instead</div>
          {fail.search&&<div role="button" data-testid="scan-failed-search" onClick={()=>nav('search')} style={hair}>Search by name</div>}
          <div role="button" onClick={()=>nav('home')} style={{...hair,border:'none',color:'rgba(255,255,255,0.6)'}}>Close</div>
        </div>
      </div>
    );
  }

  // ── Processing state ──
  if(phase==='processing'){
    return(
      <div style={{flex:1,background:'#0A0A0A',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:28,padding:'0 32px',position:'relative'}}>
        <div onClick={back} style={{position:'absolute',top:'calc(env(safe-area-inset-top) + 12px)',left:20,width:38,height:38,borderRadius:19,background:'rgba(255,255,255,0.08)',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}>
          <Icon n="back" sz={18} col="#fff"/>
        </div>
        {capturedImg&&(
          <img data-testid="scan-captured" src={capturedImg} alt="" style={{display:'block',maxWidth:'78%',maxHeight:'52%',minHeight:0,objectFit:'contain',borderRadius:16,border:`2px solid ${C.cr}`,boxShadow:`0 0 40px ${C.cr}35`}}/>
        )}
        <div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:12}}>
          <div style={{width:44,height:44,borderRadius:22,border:'3px solid rgba(255,255,255,0.1)',borderTopColor:C.cr,animation:'vspin 0.85s linear infinite'}}/>
          <span style={{fontSize:19,fontWeight:700,color:'#fff',fontFamily:C.P}}>{mode==='list'?'Analysing wine list…':mode==='shelf'?'Reading the shelf…':'Analysing label…'}</span>
          <span style={{fontSize:16,color:'rgba(255,255,255,0.4)',fontFamily:C.P}}>Identifying {mode==='bottle'?'wine':'wines'} with AI</span>
        </div>
        <style>{`@keyframes vspin{to{transform:rotate(360deg)}}`}</style>
      </div>
    );
  }

  // ── Viewfinder state ──
  return(
    <div ref={stageRef} style={{flex:1,display:'flex',flexDirection:'column',background:'#0A0A0A',position:'relative',overflow:'hidden'}}>
      {/* Camera feed. Android's WebView draws a big grey play button over any video element that
          hasn't started, whatever its opacity or poster, and it showed behind the camera
          permission prompt. So the video element only exists once the camera has started (after
          permission); it picks up the stream as it mounts, and fades in on its first frame. */}
      {!camErr?(camLive&&
        <video ref={el=>{ videoRef.current=el; if(el&&streamRef.current&&el.srcObject!==streamRef.current) el.srcObject=streamRef.current; }} autoPlay playsInline muted poster={_BLANK_POSTER} onPlaying={()=>{ setVideoLive(true); checkTorch(); }} onLoadedMetadata={noteShape} onResize={noteShape} onLoadedData={()=>{ noteShape(); setVideoLive(true); }}
          style={{position:'absolute',...(page||{inset:0,width:'100%',height:'100%'}),objectFit:'cover',opacity:videoLive?.88:0,transition:'opacity .2s'}}/>
      ):(
        <div style={{position:'absolute',inset:0,background:'linear-gradient(135deg,#1a1a1a,#2d1b2e)',display:'flex',alignItems:'center',justifyContent:'center',flexDirection:'column',gap:8}}>
          <Icon n="camera" sz={42} col="rgba(255,255,255,0.18)"/>
          <span style={{fontSize:16,color:'rgba(255,255,255,0.6)',fontFamily:C.P,textAlign:'center',padding:'0 32px'}}>Camera unavailable. Choose a photo of the {mode==='list'?'wine list':mode==='shelf'?'shelf':'label'} instead.</span>
          <div onClick={()=>fileRef.current&&fileRef.current.click()} style={{marginTop:8,padding:'10px 20px',borderRadius:22,background:C.cr,color:'#fff',fontSize:16,fontWeight:700,fontFamily:C.P,cursor:'pointer',position:'relative',zIndex:4}}>Choose a photo</div>
        </div>
      )}

      {/* Top bar */}
      <div style={{position:'relative',zIndex:3,display:'flex',justifyContent:'space-between',alignItems:'center',padding:'calc(env(safe-area-inset-top) + 12px) 20px 16px',flexShrink:0}}>
        <div onClick={back} style={{width:38,height:38,borderRadius:19,background:'rgba(0,0,0,0.45)',backdropFilter:'blur(8px)',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}>
          <Icon n="back" sz={18} col="#fff"/>
        </div>
        <div style={{display:'flex',flexDirection:'column',alignItems:'center'}}>
          <span style={{fontSize:18,fontWeight:600,color:'#fff',fontFamily:C.P,whiteSpace:'nowrap'}}>{onboarding?'Scan your first bottle':'Scan Wine'}</span>
          {!onboarding&&mode==='bottle'&&Entitlement.scansLeft()<=5&&<span data-testid="scans-left" style={{fontSize:13,color:'rgba(255,255,255,0.8)',fontFamily:C.P,marginTop:2}}>{Entitlement.scansLeft()===0?'No free scans left this month':`${Entitlement.scansLeft()} free scan${Entitlement.scansLeft()===1?'':'s'} left this month`}</span>}
          {!onboarding&&mode==='shelf'&&Entitlement.shelfLeft()!==Infinity&&<span data-testid="shelf-left" style={{fontSize:13,color:'rgba(255,255,255,0.8)',fontFamily:C.P,marginTop:2}}>{`${Entitlement.shelfLeft()} free shelf scan${Entitlement.shelfLeft()===1?'':'s'} left this month`}</span>}
        </div>
        {onSkip
          ?<span onClick={onSkip} style={{minWidth:38,textAlign:'right',fontSize:15,fontWeight:600,color:'rgba(255,255,255,0.75)',fontFamily:C.P,cursor:'pointer'}}>Skip</span>
          :<div style={{width:38,height:38}}/>}
      </div>

      {/* Large portrait framing box */}
      {/* Both modes fill the space between the top bar and the controls (minHeight 0 lets it shrink):
          a list frame sized from the width (2:3) was taller than that space on tall phones and pushed
          the shutter off the bottom of the screen. */}
      <div ref={spaceRef} style={{flex:1,minHeight:0,position:'relative',zIndex:2,display:'flex',alignItems:'center',justifyContent:'center'}}>
        {/* The frame takes the shape of what's being scanned (squarer for a label, wide for a shelf,
            tall for a page), smaller than the space so the four modes under it are read at a glance. Plain
            width and height, changed at once: animating the frame's size (it carries the 2000px dim
            around it, over live video) crashed the page on a phone when List was tapped. */}
        <div ref={frameRef} data-testid="scan-frame" onPointerUp={tapFocus} style={{...(mode==='list'?(page?{width:page.width,height:page.height}:{width:'92%',height:'100%'}):mode==='shelf'?{width:'94%',height:'60%'}:{width:'70%',height:'80%'}),position:'relative',cursor:'crosshair'}}>
          {focusAt&&<div key={focusAt.k} data-testid="focus-ring" aria-hidden="true" style={{position:'absolute',zIndex:3,left:focusAt.x-34,top:focusAt.y-34,width:68,height:68,borderRadius:34,border:'2px solid #fff',boxShadow:'0 0 12px rgba(0,0,0,0.5)',pointerEvents:'none',animation:'vinFocus .9s ease-out forwards'}}><style>{'@keyframes vinFocus{0%{transform:scale(1.4);opacity:0}20%{transform:scale(1);opacity:1}75%{opacity:1}100%{opacity:0}}'}</style></div>}
          {/* Dim overlay outside frame */}
          <div style={{position:'absolute',top:0,left:0,right:0,bottom:0,boxShadow:'0 0 0 2000px rgba(0,0,0,0.52)',pointerEvents:'none',zIndex:1}}/>
          {/* Corner brackets */}
          {[[0,0],[1,0],[0,1],[1,1]].map(([x,y],i)=>(
            <div key={i} style={{
              position:'absolute',zIndex:2,
              [y?'bottom':'top']:-2,[x?'right':'left']:-2,
              width:48,height:48,
              borderTop:y?'none':`3px solid ${_SCAN_PINK}`,
              borderBottom:y?`3px solid ${_SCAN_PINK}`:'none',
              borderLeft:x?'none':`3px solid ${_SCAN_PINK}`,
              borderRight:x?`3px solid ${_SCAN_PINK}`:'none',
              borderRadius:y?(x?'0 0 3px 0':'0 0 0 3px'):(x?'0 3px 0 0':'3px 0 0 0')
            }}/>
          ))}
        </div>
      </div>

      {/* Bottom controls */}
      <div style={{position:'relative',zIndex:3,padding:'14px 16px 40px',display:'flex',flexDirection:'column',alignItems:'center',gap:14,flexShrink:0}}>
        {/* List currency picker — only relevant when scanning a wine list, e.g. while travelling */}
        {!onboarding&&mode==='list'&&(
          <div style={{position:'relative'}}>
            <div onClick={()=>setCurrPickerOpen(o=>!o)} style={{display:'flex',alignItems:'center',gap:6,padding:'8px 14px',borderRadius:20,background:'rgba(0,0,0,0.55)',backdropFilter:'blur(12px)',cursor:'pointer'}}>
              <span style={{fontSize:15,fontWeight:600,color:'#fff',fontFamily:C.P}}>List prices in {listCurrency}</span>
              <Icon n="chevron" sz={11} col="rgba(255,255,255,0.6)" style={{transform:currPickerOpen?'rotate(-90deg)':'rotate(90deg)'}}/>
            </div>
            {currPickerOpen&&(
              <div style={{position:'absolute',bottom:'calc(100% + 8px)',left:'50%',transform:'translateX(-50%)',background:'rgba(20,20,20,0.92)',backdropFilter:'blur(12px)',borderRadius:12,padding:6,display:'flex',flexDirection:'column',gap:2,minWidth:150}}>
                {CURRENCIES.map(c=>(
                  <div key={c.code} onClick={()=>{setListCurrency(c.code);setCurrPickerOpen(false);}} style={{padding:'8px 12px',borderRadius:8,background:listCurrency===c.code?C.cr:'transparent',display:'flex',justifyContent:'space-between',cursor:'pointer'}}>
                    <span style={{fontSize:15,fontWeight:600,color:'#fff',fontFamily:C.P}}>{c.code}</span>
                    <span style={{fontSize:15,color:'rgba(255,255,255,0.6)',fontFamily:C.P}}>{c.sym}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {/* The four ways in, as equal squared buttons: Label, Shelf and List set what the camera
            reads; Search is for a bottle known by name with no label to hand (WineSearchScreen,
            pwa-screens-search.jsx). Hidden during onboarding (one bottle only). Their text is in px:
            four must fit across a 375px phone at any text size. */}
        {!onboarding&&<div data-testid="scan-modes" style={{display:'flex',gap:8,width:'100%',maxWidth:460}}>
          {[['bottle','Label',()=>setMode('bottle')],['shelf','Shelf',pickShelf],['list','List',pickList],['search','Search',()=>nav('search')]].map(([k,l,pick])=>{
            const on=mode===k;
            return <div key={k} role="button" data-testid={k==='search'?'search-by-name':'scan-mode-'+k} aria-pressed={k==='search'?undefined:on} aria-label={k==='search'?'Search by name':k==='list'?'Wine list':l} onClick={pick} style={{flex:1,padding:'15px 0 14px',borderRadius:2,textAlign:'center',background:on?_SCAN_PINK:'rgba(0,0,0,0.35)',border:`1px solid ${on?_SCAN_PINK:'rgba(255,255,255,0.32)'}`,fontSize:'12px',fontWeight:600,letterSpacing:'.18em',textTransform:'uppercase',color:on?'#2a0710':'#fff',fontFamily:C.P,cursor:'pointer',transition:'background .15s, color .15s',whiteSpace:'nowrap',backdropFilter:'blur(8px)'}}>{l}</div>;
          })}
        </div>}
        {/* One line saying what the chosen mode reads; the gallery tip takes its place on first visits. */}
        <span role="status" data-testid="scan-caption" style={{fontSize:14,color:galleryHint?'#fff':'rgba(255,255,255,0.78)',fontWeight:galleryHint?600:400,fontFamily:C.P,textAlign:'center',lineHeight:1.35,textShadow:'0 1px 6px rgba(0,0,0,0.7)',transition:'color .4s'}}>
          {galleryHint?'Or pick a photo from your gallery ↓':mode==='list'?'A wine list · frame the page':mode==='shelf'?'A shop shelf · frame the bottles up close':'One bottle · frame its label'}
        </span>
        {/* Capture button, with a photo-library picker beside it */}
        <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:28,width:'100%'}}>
          {torchOk&&camLive
            ?<div onClick={toggleTorch} role="button" aria-label={torchOn?'Turn the torch off':'Turn the torch on'} aria-pressed={torchOn} style={{width:48,height:48,borderRadius:12,background:torchOn?'#fff':'rgba(0,0,0,0.55)',backdropFilter:'blur(12px)',border:'1.5px solid rgba(255,255,255,0.35)',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}>
              <Icon n={torchOn?'torchOn':'torch'} sz={24} col={torchOn?'#0A0A0A':'#fff'}/>
            </div>
            :<div style={{width:48}}/>}
          <div onClick={capturePhoto} aria-label="Take photo" style={{width:74,height:74,borderRadius:37,background:'rgba(255,255,255,0.92)',border:'4px solid rgba(255,255,255,0.35)',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',boxShadow:'0 4px 28px rgba(0,0,0,0.5)'}}>
            <div style={{width:56,height:56,borderRadius:28,background:C.cr}}/>
          </div>
          <div style={{position:'relative',width:48,height:48}}>
            <div onClick={()=>fileRef.current&&fileRef.current.click()} role="button" aria-label="Choose a photo from your gallery" style={{width:48,height:48,borderRadius:12,background:'rgba(0,0,0,0.55)',backdropFilter:'blur(12px)',border:`1.5px solid ${galleryHint?'#fff':'rgba(255,255,255,0.35)'}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',animation:galleryHint?'vinGalleryPulse 1.2s ease-in-out 3':'none'}}>
              <style>{'@keyframes vinGalleryPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}'}</style>
              <Icon n="gallery" sz={24} col="#fff"/>
            </div>
          </div>
        </div>
        <input ref={fileRef} type="file" accept="image/*" onChange={onPickFile} data-testid="scan-file" style={{display:'none'}}/>
      </div>
      {listAsk&&<div data-testid="list-signin" onClick={()=>setListAsk(false)} style={{position:'absolute',inset:0,zIndex:20,background:'rgba(0,0,0,0.62)',display:'flex',alignItems:'flex-end'}}>
        <div role="dialog" aria-label="Sign in to scan wine lists" onClick={e=>e.stopPropagation()} style={{width:'calc(100% - 20px)',margin:'0 10px calc(14px + env(safe-area-inset-bottom,0px))',boxSizing:'border-box',background:'#141414',border:'1px solid rgba(255,255,255,0.16)',borderRadius:4,padding:'22px 20px 18px',display:'flex',flexDirection:'column',gap:10}}>
          <span style={{fontSize:19,fontWeight:600,color:'#fff',fontFamily:C.P}}>Sign in to scan wine lists</span>
          <span style={{fontSize:15,color:'rgba(255,255,255,0.75)',fontFamily:C.P,lineHeight:1.45}}>Wine list scanning is part of Pro, which belongs to your account. Sign in first, then come back to the camera.</span>
          <div role="button" data-testid="list-signin-go" onClick={()=>{ Handoff.accountIntent.set('listscan'); nav('account'); }} style={{marginTop:8,padding:'14px 0',borderRadius:2,textAlign:'center',background:_SCAN_PINK,color:'#2a0710',fontSize:15,fontWeight:600,fontFamily:C.P,cursor:'pointer'}}>Sign in</div>
          <div role="button" onClick={()=>setListAsk(false)} style={{padding:'12px 0',textAlign:'center',color:'rgba(255,255,255,0.75)',fontSize:15,fontFamily:C.P,cursor:'pointer'}}>Not now</div>
        </div>
      </div>}
    </div>
  );
}

/* ── WINE IDENTIFIED ──
   Goes straight to the same full wine-detail presentation used everywhere
   else in the app — no separate "Wine Identified!" holding screen. */
function WineIdentifiedScreen({nav,back,showPro}){
  const scanData=React.useMemo(()=>{
    try{ return Handoff.scanResult.get({}); }
    catch(e){ return {}; }
  },[]);
  // No tracking here — ScanCardsScreen (rendered below) already calls WineHistory.track() once
  // per scan. Tracking twice was double-incrementing times_consumed on every single scan.
  return <ScanCardsScreen nav={nav} back={back} showPro={showPro}/>;
}

Object.assign(window,{ScanScreen,WineIdentifiedScreen});
