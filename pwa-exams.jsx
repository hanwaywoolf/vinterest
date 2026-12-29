/* An exam (Exams, pwa-exams.js): what it is, the paper against the clock with nothing marked on the
   way, then the result, the certificate and what they missed. */
const _CERT_W=1080, _CERT_H=1350;
function _certDraw(canvas,c,name,logo){
  const W=_CERT_W, H=_CERT_H, x=canvas.getContext('2d'), P='Poppins, system-ui, sans-serif', G='#F2B84B'; canvas.width=W; canvas.height=H;
  const font=(sz,wt)=>{ x.font=`${wt} ${sz}px ${P}`; };
  const caps=(t,y,sz,col,gap=0.26)=>{ t=String(t).toUpperCase(); font(sz,500); const g=sz*gap, ws=[...t].map(ch=>x.measureText(ch).width), tot=ws.reduce((a,b)=>a+b,0)+g*(t.length-1); let at=(W-tot)/2; x.textAlign='left'; x.fillStyle=col; [...t].forEach((ch,i)=>{ x.fillText(ch,at,y); at+=ws[i]+g; }); };
  const mid=(t,y,sz,wt,col,max=W-220,min=30)=>{ font(sz,wt); while(x.measureText(t).width>max&&sz>min){ sz-=2; font(sz,wt); } x.textAlign='center'; x.fillStyle=col; x.fillText(t,W/2,y); };
  x.fillStyle='#08060a'; x.fillRect(0,0,W,H);
  const g=x.createRadialGradient(W/2,-60,0,W/2,-60,900); g.addColorStop(0,'rgba(139,26,47,0.85)'); g.addColorStop(1,'rgba(8,6,10,0)'); x.fillStyle=g; x.fillRect(0,0,W,H);
  x.strokeStyle='rgba(242,184,75,0.55)'; x.lineWidth=2; x.strokeRect(48,48,W-96,H-96); x.strokeStyle='rgba(255,255,255,0.12)'; x.strokeRect(64,64,W-128,H-128);
  if(logo){ const lh=64, lw=lh*logo.width/logo.height; x.drawImage(logo,(W-lw)/2,150,lw,lh); }
  caps('Certificate',330,34,G);
  mid('This is to say that',440,30,400,'rgba(255,255,255,0.66)');
  mid(name||'Your name',550,84,200,'#fff');
  x.fillStyle='rgba(255,255,255,0.22)'; x.fillRect(W/2-230,590,460,2);
  mid('passed the exam in',670,30,400,'rgba(255,255,255,0.66)');
  mid(c.title,772,68,300,'#fff');
  mid(`${c.score} of ${c.n}`,960,92,200,G); caps('right against the clock',1010,22,'rgba(255,255,255,0.66)');
  mid(new Date(c.at).toLocaleDateString('en-US',{day:'numeric',month:'long',year:'numeric'}),1130,30,400,'#fff');
  mid('vinterest.app',1200,28,500,G); mid('For the love of wine. Not a professional qualification.',1246,22,400,'rgba(255,255,255,0.5)');
}
function ExamCertificate({id}){ const T=useTheme();
  const c=React.useMemo(()=>Exams.certificate(id),[id]), ref=React.useRef(null), [name,setName]=React.useState(()=>Exams.name()), [logo,setLogo]=React.useState(undefined), [said,setSaid]=React.useState(null), [busy,setBusy]=React.useState(false);
  React.useEffect(()=>{ let on=true; const img=new Image(); const f=(document.fonts&&document.fonts.load)?Promise.all(['200 90px Poppins','300 60px Poppins','400 30px Poppins','500 30px Poppins'].map(x=>document.fonts.load(x))).catch(()=>{}):Promise.resolve();
    f.then(()=>{ img.onload=()=>on&&setLogo(_wrLogo(img)); img.onerror=()=>on&&setLogo(null); img.src='logo.png'; }); return()=>{ on=false; }; },[]);
  React.useEffect(()=>{ if(c&&logo!==undefined&&ref.current) _certDraw(ref.current,c,name.trim(),logo); },[c,name,logo]);
  if(!c) return null;
  const share=async()=>{ if(busy||!name.trim()) return; Exams.setName(name); setBusy(true); let r='failed'; try{ r=await Platform.shareImage(c.file,ref.current.toDataURL('image/png'),c.text); }catch(e){}
    setBusy(false); setSaid(r==='saved'?'Saved to your downloads.':r==='failed'?'That didn\'t work. Try again in a moment.':null); };
  return <div data-testid="exam-certificate" style={{padding:'18px 0',borderTop:`1px solid ${T.line}`}}>
    <canvas ref={ref} role="img" aria-label={`Certificate: ${name||'your name'} passed the exam in ${c.title}, ${c.score} of ${c.n}`} style={{display:'block',width:'100%',maxWidth:320,margin:'0 auto',aspectRatio:'4 / 5',background:'#08060a',border:`1px solid ${T.line}`,boxSizing:'border-box'}}/>
    <label style={{display:'block',fontSize:13,color:T.mid,fontFamily:C.P,marginTop:16}}>The name on it. It stays on this phone.
      <input value={name} maxLength={40} onChange={e=>setName(e.target.value)} onBlur={()=>Exams.setName(name)} placeholder="Your name" aria-label="Name on the certificate" style={{display:'block',width:'100%',boxSizing:'border-box',border:'none',borderBottom:`1px solid ${T.line}`,outline:'none',background:'transparent',fontSize:20,fontWeight:200,fontFamily:C.P,color:T.ink,padding:'8px 0'}}/></label>
    <div role="button" onClick={share} data-testid="exam-share" style={{marginTop:14,opacity:name.trim()&&!busy?1:0.5}}><Btn primary full>{busy?'Opening…':'Share it'}</Btn></div>
    {said&&<div role="status" style={{fontSize:14,color:T.mid,fontFamily:C.P,marginTop:8}}>{said}</div>}
  </div>;
}

function ExamScreen({nav,back,showPro}){ const T=useTheme(), cr=T.lift(C.cr);
  const id=React.useMemo(()=>Handoff.exam.get()||'',[]);
  const [paper,setPaper]=React.useState(null), [i,setI]=React.useState(0), [answers,setAnswers]=React.useState([]), [left,setLeft]=React.useState(0), [res,setRes]=React.useState(null), [ask,setAsk]=React.useState(false);
  const ex=Exams.get1(id), scroll=React.useRef(null), live=React.useRef({}); live.current={paper,answers,res};
  React.useLayoutEffect(()=>{ if(scroll.current) scroll.current.scrollTop=0; },[i,!!res]);
  const finish=a=>{ const L=live.current; if(!L.paper||L.res) return; const r=Exams.finish(L.paper,a||L.answers); live.current={...L,res:r}; Motion.tick(r.pass?'good':'bad'); setAsk(false); setRes(r); };
  // The clock is the paper's own end time, so a phone put down keeps counting.
  React.useEffect(()=>{ if(!paper||res) return; const tick=()=>{ const s=Math.ceil((paper.ends-Date.now())/1000); setLeft(Math.max(0,s)); if(s<=0) finish(); }; tick(); const t=setInterval(tick,500); return()=>clearInterval(t); },[paper,!!res]);
  if(!ex) return <div style={{flex:1,display:'flex',alignItems:'center',justifyContent:'center',background:T.bg}}><Btn onClick={()=>nav('learn')}>Back to Learn</Btn></div>;
  const pro=Entitlement.isPro(), now=Date.now(), col={maxWidth:720,margin:'0 auto',padding:'0 20px 40px'};
  const begin=()=>{ if(!pro) return showPro('exams'); const p=Exams.start(id); if(!p) return; setAnswers(p.questions.map(()=>null)); setI(0); setRes(null); setPaper(p); };
  const wrap=(title,b,body,foot,right)=><div data-testid="screen-exam" style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg,position:'relative'}}><_CourseHead title={title} back={b} right={right}/>
    <div ref={scroll} style={{flex:1,overflowY:'auto'}}><div style={col}>{body}</div></div>{foot&&<div style={{borderTop:`1px solid ${T.line}`,padding:'12px 20px calc(12px + env(safe-area-inset-bottom))',flexShrink:0}}><div style={{maxWidth:720,margin:'0 auto',display:'flex',flexDirection:'column',gap:8}}>{foot}</div></div>}</div>;
  if(res) return wrap(ex.title,()=>back(),<>
    <div data-testid="exam-result" style={{padding:'28px 0 18px'}}>
      <div style={{fontSize:'72px',fontWeight:200,lineHeight:1,letterSpacing:'-0.03em',color:res.pass?T.green:T.ink,fontFamily:C.P}}>{res.score}<span style={{fontSize:'26px',color:T.mid}}> of {res.n}</span></div>
      <div style={{fontSize:24,fontWeight:200,color:T.ink,fontFamily:C.P,marginTop:12}}>{res.pass?'You passed.':`Not this time. It takes ${ex.need}.`}</div>
      <div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginTop:4}}>{res.pass?(res.first?`Your certificate is ready. +${Exams.XP} XP.`:'Your certificate shows your best paper.'):'Read what you missed, then try again tomorrow.'}</div></div>
    {res.pass&&<ExamCertificate id={id}/>}
    {res.missed.length>0&&<div style={{borderTop:`1px solid ${T.line}`,paddingTop:16}}><div style={{fontSize:12,fontWeight:600,color:T.mid,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'}}>What you missed</div>
      {res.missed.map((q,k)=><div key={q.q} data-testid="exam-missed" style={{padding:'12px 0',borderTop:k?`1px solid ${T.line}`:'none',fontFamily:C.P}}>
        <div style={{fontSize:16,fontWeight:500,color:T.ink,lineHeight:1.35}}>{q.q}</div>
        <div style={{fontSize:14,color:T.green,marginTop:3}}>{q.opts[q.a]}</div><div style={{fontSize:14,color:T.mid}}>{q.said?`You said ${q.said}`:'Not answered'}</div>
        {q.fact&&<div style={{fontSize:14,color:T.mid,lineHeight:1.45,marginTop:3}}>{q.fact}</div>}</div>)}</div>}
  </>,<Btn full onClick={()=>back()}>Done</Btn>);
  if(paper){ const q=paper.questions[i], n=paper.questions.length, open=answers.filter(a=>a==null).length, last=i===n-1;
    const pick=k=>{ Motion.tick('light'); setAnswers(a=>a.map((v,j)=>j===i?k:v)); };
    return wrap(`Question ${i+1} of ${n}`,()=>setAsk(true),<>
      <div aria-hidden="true" style={{display:'flex',gap:3,paddingTop:14}}>{answers.map((a,k)=><div key={k} style={{flex:1,height:3,background:k===i?T.ink:a!=null?cr:T.line}}/>)}</div>
      <div data-testid="exam-question" style={{fontSize:24,fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.25,margin:'22px 0 14px'}}>{q.q}</div>
      <div role="radiogroup" aria-label={q.q}>{q.opts.map((o,k)=>{ const on=answers[i]===k; return <div key={o} role="radio" aria-checked={on} data-testid="exam-option" onClick={()=>pick(k)} style={{display:'flex',gap:14,padding:'15px 12px',borderTop:`1px solid ${T.line}`,borderLeft:`3px solid ${on?cr:'transparent'}`,background:on?_alpha(cr,T.dark?0.18:0.07):'transparent',fontSize:16,color:T.ink,fontFamily:C.P,lineHeight:1.4,cursor:'pointer'}}><span style={{color:T.mid,fontSize:13,paddingTop:2}}>{'ABCD'[k]}</span>{o}</div>; })}</div>
      {ask&&<div data-testid="exam-leave" role="dialog" aria-label="Leave the exam?" style={{position:'absolute',inset:0,background:'rgba(0,0,0,0.6)',display:'flex',alignItems:'flex-end',zIndex:80}}><div style={{background:T.dark?T.card:C.white,borderTop:`1px solid ${T.line}`,padding:'22px 20px calc(20px + env(safe-area-inset-bottom))',width:'100%',boxSizing:'border-box'}}>
        <div style={{fontSize:22,fontWeight:200,color:T.ink,fontFamily:C.P}}>Hand it in now?</div><div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.45,margin:'6px 0 14px'}}>{open?`${open} question${open===1?' is':'s are'} unanswered and will count as wrong. `:''}Today's try is used either way.</div>
        <div style={{display:'flex',gap:10}}><Btn primary small onClick={()=>setAsk(false)}>Keep going</Btn><Btn small onClick={()=>finish()}>Hand it in</Btn></div></div></div>}
    </>,<div style={{display:'flex',gap:10}}>{i>0&&<Btn onClick={()=>setI(i-1)}>Back</Btn>}<Btn primary style={{flex:1}} onClick={()=>last?(open?setAsk(true):finish()):setI(i+1)}>{last?'Hand it in':'Next'}</Btn></div>,
      <span data-testid="exam-clock" role="timer" style={{fontSize:'17px',fontWeight:300,fontVariantNumeric:'tabular-nums',color:left<=60?T.lift(C.amber):T.ink,fontFamily:C.P}}>{Math.floor(left/60)}:{String(left%60).padStart(2,'0')}</span>); }
  const waits=ex.waits>now;
  return wrap('Exam',back,<>
    <div style={{padding:'28px 0 18px'}}>{ex.kind==='country'?<Flag country={ex.country} size={28}/>:<Icon n="trophy" sz={26} col={T.lift(C.amber)}/>}
      <h1 style={{margin:'12px 0 0',fontSize:36,fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.08,letterSpacing:'-0.02em'}}>{ex.title}</h1></div>
    {ex.passed>0&&<ExamCertificate id={id}/>}
    <div style={{borderTop:`1px solid ${T.line}`}}>{[[ex.n,ex.kind==='country'?'questions from the whole course':'questions, the hardest we have on it'],[`${Math.round(ex.secs/60)} min`,'on the clock, which keeps going if you leave'],[ex.need,'right to pass'],[1,'try a day']].map(([v,l],k)=><div key={l} style={{display:'flex',alignItems:'baseline',gap:14,padding:'13px 0',borderTop:k?`1px solid ${T.line}`:'none',fontFamily:C.P}}><span style={{width:84,fontSize:'26px',fontWeight:200,color:T.ink,flexShrink:0}}>{v}</span><span style={{fontSize:15,color:T.mid}}>{l}</span></div>)}</div>
    {ex.tries>0&&<div style={{fontSize:14,color:T.mid,fontFamily:C.P,borderTop:`1px solid ${T.line}`,paddingTop:12}}>Your best so far: {ex.best} of {ex.n}.</div>}
  </>,!ex.open?<div style={{fontSize:14,color:T.mid,fontFamily:C.P}}>It opens when every chapter of the course is done.</div>:waits?<div data-testid="exam-waits" style={{fontSize:14,color:T.mid,fontFamily:C.P}}>You've had today's try. The next one opens {new Date(ex.waits).toLocaleString('en-US',{weekday:'long',hour:'numeric',minute:'2-digit'})}.</div>:<div data-testid="exam-start" role="button" onClick={begin}><Btn primary={!ex.passed} full>{ex.passed?'Take it again':'Start the exam'}</Btn></div>);
}
