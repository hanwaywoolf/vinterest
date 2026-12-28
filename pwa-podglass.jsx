/* PodGlass on screen (PodGlass in pwa-podglass.js does the work): the card on Home and Learn, and the
   screen that records the episode, plays it and keeps every earlier one. Screens only draw. */

/* A small waveform, drawn in code: the mark of something to listen to. */
function PodWave({col,n=18,h=22,live=false}){
  const bars=React.useMemo(()=>Array.from({length:n},(_,i)=>0.3+0.7*Math.abs(Math.sin(i*1.7)*Math.cos(i*0.6))),[n]);
  return <span aria-hidden="true" style={{display:'inline-flex',alignItems:'center',gap:2,height:h}}>
    {bars.map((b,i)=><span key={i} className={live?'pod-bar':undefined} style={{width:2,height:Math.max(3,Math.round(h*b)),background:col,opacity:0.55+0.45*b,animationDelay:live?`${(i%6)*0.12}s`:undefined}}/>)}
  </span>;
}
const _POD_CSS=`@keyframes podBar{0%,100%{transform:scaleY(0.45)}50%{transform:scaleY(1)}} .pod-bar{animation:podBar 0.9s ease-in-out infinite;transform-origin:center} @media (prefers-reduced-motion: reduce){.pod-bar{animation:none}}`;
const _podTime=s=>{ s=Math.max(0,Math.round(s||0)); return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; };

/* Re-draws when an episode is recorded, the list arrives, the plan or the sign-in changes. */
function usePodGlass(){ const [,tick]=React.useState(0);
  React.useEffect(()=>{ const h=()=>tick(t=>t+1), ev=['vinterest:podglass','vinterest:account','vinterest:pro','vinterest:sync']; ev.forEach(e=>window.addEventListener(e,h));
    if(!PodGlass.needs()) PodGlass.episodes().catch(()=>{});
    return()=>ev.forEach(e=>window.removeEventListener(e,h)); },[]);
}

/* Home's and Learn's card: what the episode holds, and one button. Pro's is this week's; everyone
   else's is the sample, with what Pro adds said under it. */
function PodGlassCard({nav,wines}){ const T=useTheme(), cr=T.lift(C.cr);
  usePodGlass();
  const c=PodGlass.card(wines); if(!c) return null;
  const o=c.outline, sm=c.sample, job=PodGlass.recording();
  const go=auto=>{ PodGlass.autostart=auto&&o?o.period:null; nav('podglass'); };
  const cta=sm?'Listen':c.need==='signin'?'Sign in to generate it':job?'Generating…':c.recorded?'Listen':'Generate my PodGlass';
  const lines=sm?sm.summary:o.lines;
  return <div data-testid="podglass-card" style={{borderTop:`1px solid ${T.line}`,borderBottom:`1px solid ${T.line}`,padding:'14px 0'}}>
    <style>{_POD_CSS}</style>
    <div style={{display:'flex',alignItems:'center',gap:10}}>
      <PodWave col={cr} live={!!job}/>
      <div style={{flex:1,fontSize:12,fontWeight:600,color:cr,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'}}>PodGlass · {sm?'Sample episode':o.label}</div>
      <div style={{fontSize:12,color:T.mid,fontFamily:C.P}}>{sm?_podTime(sm.seconds):o.minutes}</div>
    </div>
    <div style={{fontSize:19,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.25,marginTop:8}}>{sm?'Wine, to listen to':'Your week in wine, to listen to'}</div>
    <div data-testid="podglass-lines" style={{marginTop:8,display:'flex',flexDirection:'column',gap:4}}>
      {lines.map((l,i)=><div key={i} style={{display:'flex',gap:8,fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.4}}><span aria-hidden="true" style={{color:cr}}>·</span><span>{l}</span></div>)}
    </div>
    <div style={{display:'flex',alignItems:'center',gap:14,marginTop:12,flexWrap:'wrap'}}>
      <Btn primary small onClick={()=>!sm&&c.need==='signin'?(Handoff.accountIntent.set('backup'),nav('account')):go(!sm&&!c.recorded)}><span data-testid="podglass-go">{cta}</span></Btn>
      {!sm&&!c.recorded&&<span data-testid="podglass-until" style={{fontSize:13,color:T.mid,fontFamily:C.P}}>Here until Monday</span>}
      {c.count>0&&<span role="button" data-testid="podglass-all" onClick={()=>go(false)} style={{fontSize:13,fontWeight:500,color:T.ink,fontFamily:C.P,cursor:'pointer',textDecoration:'underline',textUnderlineOffset:3}}>{c.count===1?'1 saved episode':`${c.count} saved episodes`}</span>}
    </div>
    {sm&&<div data-testid="podglass-pro-line" style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginTop:10}}>With Pro, a new one every Monday about the bottles you scanned and rated.</div>}
  </div>;
}

/* The player: play and pause, back 15 seconds, a bar to move along, the speed, and the words. */
function PodPlayer({ep,autoplay}){ const T=useTheme(), cr=T.lift(C.cr);
  const ref=React.useRef(null);
  const [st,setSt]=React.useState({t:0,d:ep.seconds||0,playing:false,rate:1,err:false});
  const [words,setWords]=React.useState(false);
  React.useEffect(()=>{ setSt(s=>({...s,t:0,d:ep.seconds||0,playing:false,err:false})); },[ep.period,ep.audio]);
  const a=()=>ref.current;
  const toggle=()=>{ const el=a(); if(!el) return; if(el.paused){ const p=el.play(); if(p&&p.catch) p.catch(()=>setSt(s=>({...s,err:true}))); } else el.pause(); Motion.tick('light'); };
  const seek=e=>{ const el=a(); if(!el||!st.d) return; const r=e.currentTarget.getBoundingClientRect(); el.currentTime=Math.min(st.d,Math.max(0,(e.clientX-r.left)/r.width*st.d)); };
  const speed=()=>{ const next=st.rate===1?1.25:st.rate===1.25?1.5:1; if(a()) a().playbackRate=next; setSt(s=>({...s,rate:next})); };
  const frac=st.d?Math.min(1,st.t/st.d):0;
  const sm={fontSize:12,fontWeight:600,color:T.ink,fontFamily:C.P,letterSpacing:'0.08em',cursor:'pointer',padding:'8px 10px',border:`1px solid ${T.line}`};
  return <div data-testid="podglass-player">
    {ep.audio&&<audio ref={ref} src={ep.audio} preload="metadata" autoPlay={!!autoplay}
      onTimeUpdate={e=>{ const t=e.currentTarget.currentTime; setSt(s=>({...s,t})); }}
      onLoadedMetadata={e=>{ const d=e.currentTarget.duration; if(isFinite(d)&&d>0) setSt(s=>({...s,d})); }}
      onPlay={()=>setSt(s=>({...s,playing:true,err:false}))} onPause={()=>setSt(s=>({...s,playing:false}))} onEnded={()=>setSt(s=>({...s,playing:false}))}
      onError={()=>setSt(s=>({...s,err:true,playing:false}))}/>}
    <div style={{display:'flex',alignItems:'center',gap:14}}>
      <div role="button" aria-label={st.playing?'Pause':'Play'} data-testid="podglass-play" onClick={toggle} style={{width:60,height:60,borderRadius:30,border:`1.5px solid ${cr}`,background:_alpha(cr,0.14),display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',flexShrink:0}}>
        {st.playing?<span aria-hidden="true" style={{display:'flex',gap:5}}><span style={{width:5,height:20,background:T.ink}}/><span style={{width:5,height:20,background:T.ink}}/></span>
          :<span aria-hidden="true" style={{width:0,height:0,borderLeft:`18px solid ${T.ink}`,borderTop:'11px solid transparent',borderBottom:'11px solid transparent',marginLeft:5}}/>}
      </div>
      <div style={{flex:1,minWidth:0}}>
        <div role="slider" aria-label="Position" aria-valuemin={0} aria-valuemax={Math.round(st.d)} aria-valuenow={Math.round(st.t)} onClick={seek} style={{padding:'10px 0',cursor:'pointer'}}>
          <div style={{height:4,background:T.line,position:'relative'}}><div style={{position:'absolute',left:0,top:0,bottom:0,width:`${frac*100}%`,background:cr}}/></div>
        </div>
        <div style={{display:'flex',justifyContent:'space-between',fontSize:'12px',color:T.mid,fontFamily:C.P}}><span data-testid="podglass-time">{_podTime(st.t)}</span><span>{_podTime(st.d)}</span></div>
      </div>
    </div>
    <div style={{display:'flex',gap:8,marginTop:12,flexWrap:'wrap'}}>
      <span role="button" onClick={()=>{ if(a()) a().currentTime=Math.max(0,a().currentTime-15); }} style={sm}>−15 S</span>
      <span role="button" onClick={()=>{ if(a()) a().currentTime=Math.min(st.d||1e9,a().currentTime+30); }} style={sm}>+30 S</span>
      <span role="button" data-testid="podglass-speed" onClick={speed} style={sm}>{st.rate}×</span>
      {ep.script&&<span role="button" data-testid="podglass-words" onClick={()=>setWords(w=>!w)} style={sm}>{words?'HIDE THE WORDS':'READ IT INSTEAD'}</span>}
    </div>
    {st.err&&<div data-testid="podglass-audio-error" style={{fontSize:13,color:T.tone.bad,fontFamily:C.P,marginTop:10,lineHeight:1.45}}>The recording wouldn't play. Check your connection and open the episode again.</div>}
    {words&&ep.script&&<div data-testid="podglass-script" style={{marginTop:14,display:'flex',flexDirection:'column',gap:12}}>
      {ep.script.split(/\n{2,}/).map((p,i)=><div key={i} style={{fontSize:16,fontWeight:300,color:T.ink,fontFamily:C.P,lineHeight:1.6}}>{p}</div>)}
    </div>}
  </div>;
}

/* The wait: "Generating your personal PodGlass", a bar that fills by the clock and about how long is left. */
function PodRecording(){ const T=useTheme(), cr=T.lift(C.cr);
  const [,tick]=React.useState(0);
  React.useEffect(()=>{ const t=setInterval(()=>tick(x=>x+1),500); return()=>clearInterval(t); },[]);
  const p=PodGlass.progress();
  return <div data-testid="podglass-recording" role="status">
    <div style={{display:'flex',alignItems:'center',gap:10}}><PodWave col={cr} live n={24} h={26}/></div>
    <div style={{fontSize:19,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.25,marginTop:10}}>Generating your personal PodGlass…</div>
    <div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginTop:4}}>{p.step==='voice'?'Vinny is reading it aloud.':'Vinny is writing this episode from your bottles.'}</div>
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p.frac*100)} data-testid="podglass-progress" style={{height:4,background:T.line,marginTop:14,position:'relative'}}>
      <div style={{position:'absolute',left:0,top:0,bottom:0,width:`${p.frac*100}%`,background:cr,transition:'width 0.5s linear'}}/>
    </div>
    <div style={{display:'flex',justifyContent:'space-between',fontSize:13,color:T.mid,fontFamily:C.P,marginTop:6}}><span>{Math.round(p.frac*100)}%</span><span data-testid="podglass-left">About {p.left<60?`${p.left} seconds`:'a minute'} left</span></div>
    <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginTop:10}}>You can leave this screen. It'll be here when it's done.</div>
  </div>;
}

function PodGlassScreen({nav,back,showPro}){ const T=useTheme(), cr=T.lift(C.cr);
  usePodGlass();
  const wines=React.useMemo(()=>WineHistory.getAll(),[]);
  const c=PodGlass.card(wines), o=c&&c.outline, sm=c&&c.sample, job=PodGlass.recording();
  const [ep,setEp]=React.useState(null);        // the episode in the player
  const [fresh,setFresh]=React.useState(false); // just recorded: start playing
  const [err,setErr]=React.useState('');
  const [loading,setLoading]=React.useState('');
  const said=e=>(e&&e.message)||'Something went wrong. Try again in a minute.';
  const record=()=>{ if(!o) return; setErr(''); PodGlass.record(o).then(e=>{ setEp(e); setFresh(true); Motion.tick('good'); }).catch(e=>setErr(said(e))); };
  const open=id=>{ setErr(''); setLoading(id); setFresh(false); PodGlass.open(id).then(e=>{ setEp(e); setLoading(''); }).catch(e=>{ setLoading(''); setErr(said(e)); }); };
  const openSample=()=>{ setErr(''); setLoading('sample'); setFresh(false); PodGlass.sample().then(e=>{ setEp(e); setLoading(''); }).catch(e=>{ setLoading(''); setEp(PodGlass.sampleInfo()); setErr(said(e)); }); };
  React.useEffect(()=>{
    if(!c) return;
    if(sm) openSample();
    else if(c.need){ /* the sign-in line below */ }
    else if(job){ job.promise.then(e=>{ setEp(e); setFresh(true); }).catch(e=>setErr(said(e))); }
    else if(c.recorded) open(o.period);
    else if(PodGlass.autostart===o.period) record();
    PodGlass.autostart=null;
  },[]);
  const eps=PodGlass.cached(), cap={fontSize:12,fontWeight:600,color:T.mid,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'};
  const isSample=ep?ep.period==='sample':!!sm, current=ep&&o&&ep.period===o.period;
  const head=ep&&!current?{label:PodGlass.labelOf(ep.period),title:isSample?'Wine, to listen to':(ep.title||'Your PodGlass').replace(/^Your PodGlass · /,''),lines:ep.summary||[]}
    :sm?{label:'Sample episode',title:'Wine, to listen to',lines:sm.summary}:o?{label:o.label,title:'Your week in wine',lines:o.lines}:null;
  return <div data-testid="screen-podglass" style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
    <style>{_POD_CSS}</style>
    <div style={{padding:'14px 20px 12px',display:'flex',alignItems:'center',gap:12,flexShrink:0}}>
      <div onClick={back} aria-label="Back" role="button" style={{width:36,height:36,borderRadius:18,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}><Icon n="back" sz={16} col={T.ink}/></div>
      <div style={{flex:1,fontSize:22,fontWeight:800,color:T.ink,fontFamily:C.P}}>PodGlass</div>
    </div>
    <div data-scroll style={{flex:1,overflowY:'auto',padding:'4px 20px calc(28px + env(safe-area-inset-bottom))'}}>
      <div style={{maxWidth:720,margin:'0 auto'}}>
        {!c&&<div data-testid="podglass-empty" style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.5,paddingTop:10}}>
          {!Account.available()?'PodGlass isn\'t available here yet.':`Your weekly PodGlass is a short episode about your own wines. It starts once you have ${PodGlass.MIN_WINES} bottles in My Wines.`}</div>}
        {c&&head&&<div>
          <div style={{...cap,color:cr}}>{head.label}</div>
          <div style={{fontSize:26,fontWeight:300,color:T.ink,fontFamily:C.P,lineHeight:1.18,marginTop:6}}>{head.title}</div>
          <div data-testid="podglass-summary" style={{marginTop:12,display:'flex',flexDirection:'column',gap:5}}>
            {head.lines.map((l,i)=><div key={i} style={{display:'flex',gap:8,fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.4}}><span aria-hidden="true" style={{color:cr}}>·</span><span>{l}</span></div>)}
          </div>
          <div style={{marginTop:18,paddingTop:16,borderTop:`1px solid ${T.line}`}}>
            {job?<PodRecording/>
              :loading?<div style={{fontSize:14,color:T.mid,fontFamily:C.P}}>Opening the episode…</div>
              :ep?<div>
                <PodPlayer ep={ep} autoplay={fresh}/>
                {isSample&&!ep.audio&&!err&&<div data-testid="podglass-sample-pending" style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginTop:10}}>The recording isn't ready yet. You can read it for now.</div>}
              </div>
              :c.need==='signin'?<div>
                <div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.5,marginBottom:12}}>Your episodes are saved to your account, so you can listen again on any phone. Sign in to generate this one.</div>
                <Btn primary onClick={()=>{ Handoff.accountIntent.set('backup'); nav('account'); }}><span data-testid="podglass-signin">Sign in</span></Btn></div>
              :o?<div>
                <Btn primary onClick={record}><span data-testid="podglass-record">Generate my PodGlass</span></Btn>
                <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginTop:10}}>{o.minutes} to listen to. Generating it takes about a minute. This week's is here until Monday, then the next one takes its place.</div>
              </div>:null}
            {err&&<div data-testid="podglass-error" style={{marginTop:12}}>
              <div style={{fontSize:14,color:T.tone.bad,fontFamily:C.P,lineHeight:1.45}}>{err}</div>
              {!job&&!ep&&o&&!c.need&&<span role="button" onClick={record} style={{display:'inline-block',marginTop:8,fontSize:14,fontWeight:500,color:T.ink,fontFamily:C.P,textDecoration:'underline',textUnderlineOffset:3,cursor:'pointer'}}>Try again</span>}
            </div>}
          </div>
          {sm&&<div data-testid="podglass-plan" style={{marginTop:18,paddingTop:14,borderTop:`1px solid ${T.line}`}}>
            <div style={{fontSize:19,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.25}}>Yours, every Monday, with Pro</div>
            <div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.5,marginTop:6}}>This sample is the same for everyone. With Pro, each week's episode is about you: the bottles you scanned and rated, what your WineDNA says to reach for next, and a guide picked for where you are.</div>
            <div style={{marginTop:12}}><Btn primary small onClick={()=>showPro&&showPro('podglass')}><span data-testid="podglass-upgrade">See Pro</span></Btn></div>
          </div>}
          {eps.length>0&&<div data-testid="podglass-episodes" style={{marginTop:24}}>
            <div style={cap}>Your episodes</div>
            {eps.map(e=>{ const on=ep&&ep.period===e.period;
              return <div key={e.period} role="button" data-testid="podglass-episode" aria-current={on?'true':undefined} onClick={()=>open(e.period)} style={{display:'flex',alignItems:'center',gap:12,padding:'13px 0',borderTop:`1px solid ${T.line}`,cursor:'pointer',marginTop:e===eps[0]?10:0}}>
                <PodWave col={on?cr:T.mid} n={7} h={18}/>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:16,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.3}}>{PodGlass.labelOf(e.period)}</div>
                  {e.summary&&e.summary[0]&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.4,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{e.summary[0]}</div>}
                </div>
                <div style={{fontSize:13,color:T.mid,fontFamily:C.P,flexShrink:0}}>{loading===e.period?'Opening…':_podTime(e.seconds)}</div>
              </div>; })}
            {(sm||ep)&&PodGlass.sampleInfo()&&!sm&&<div role="button" data-testid="podglass-open-sample" onClick={openSample} style={{padding:'13px 0',borderTop:`1px solid ${T.line}`,fontSize:14,color:T.mid,fontFamily:C.P,cursor:'pointer'}}>The sample episode</div>}
          </div>}
        </div>}
      </div>
    </div>
  </div>;
}
