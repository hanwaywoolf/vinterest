/* Vinterest Store: the Training tab (docs/store.md "Training"). It only draws RetailLearn: the basics as short courses
   (red, white, sparkling and rosé first, then fortified, dessert and orange, and one on the counter itself), and a
   selling card with questions for each wine the store carries. Progress is the signed-in person's own, and a course's
   questions never run out: its level (Newcomer to Wine Master) is shown as six steps wherever the course is. */
const _R_OK='#4CC38A', _R_NO='#F2777A';
function useRetailLearn(){ const [,set]=React.useState(0); React.useEffect(()=>{ const h=()=>set(n=>n+1); window.addEventListener('vinterest:retail-learn',h); return ()=>window.removeEventListener('vinterest:retail-learn',h); },[]); return RetailLearn; }
function _RBar({pct,col}){ return <div aria-hidden="true" style={{height:3,background:'rgba(255,255,255,0.12)',marginTop:8}}><div style={{height:3,width:Math.max(0,Math.min(100,pct))+'%',background:col||_rAcc(),transition:'width .3s'}}/></div>; }
function _RDone(){ const T=useTheme(); return <span data-pill data-testid="retail-done" style={{display:'inline-flex',alignItems:'center',gap:6,padding:'7px 11px',border:`1px solid ${_R_OK}`,color:T.ink,..._rCaps,whiteSpace:'nowrap'}}><span aria-hidden="true" style={{color:_R_OK}}>✓</span>Done</span>; }
/* Six steps, Newcomer to Wine Master, lit up to where the person stands. */
function _RLevels({level,col,testid,small}){ const T=useTheme(), c=col||_rAcc(), L=RetailLearn;
  return <div data-testid={testid} data-level={level} role="img" aria-label={`Level ${level+1} of ${L.LEVELS.length}: ${L.LEVELS[level]}`} style={{display:'grid',gridTemplateColumns:`repeat(${L.LEVELS.length},1fr)`,gap:4,maxWidth:small?260:560}}>{L.LEVELS.map((n,i)=><div key={n}>
    <div style={{height:small?3:4,background:i<=level?c:'rgba(255,255,255,0.14)'}}/>
    {!small&&<div data-cap style={{..._rCaps,fontSize:'10px',letterSpacing:'0.06em',marginTop:6,color:i===level?T.ink:T.mid,fontWeight:i===level?600:400,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{n}</div>}</div>)}</div>; }
/* What the next level takes, in one line. */
function _rNextLine(id){ const L=RetailLearn, P=L.courseProgress(id); if(!P||!P.at) return 'Wine Master: every step passed.';
  if(!P.at.total) return `${P.next} opens when more questions are added.`;
  return `${P.next}: ${P.at.need} right first time at ${L.stepName(id,P.at.depth)} (${Math.min(P.at.first,P.at.need)} so far).`; }
function _RBack({onClick,children}){ const T=useTheme(); return <div role="button" tabIndex={0} data-testid="retail-train-back" onClick={onClick} onKeyDown={e=>{ if(e.key==='Enter') onClick(); }} style={{..._rCaps,color:T.mid,cursor:'pointer',display:'inline-block',padding:'4px 0 14px'}}>← {children}</div>; }

/* A round of questions, one at a time: four answers, the right one shown with why once they pick, then the next. */
function _RQuiz({keyId,qs,done,course}){ const T=useTheme(), acc=_rAcc(), L=useRetailLearn(), [seed,setSeed]=React.useState(()=>Date.now()), was=React.useMemo(()=>course?L.level(course):0,[keyId,seed]), round=React.useMemo(()=>L.round(keyId,qs,L.ROUND,seed,!course),[keyId,seed]), [i,setI]=React.useState(0), [pick,setPick]=React.useState(null), [tally,setTally]=React.useState(0), top=React.useRef(null);
  React.useEffect(()=>{ if(top.current&&top.current.scrollIntoView) top.current.scrollIntoView({block:'nearest'}); },[i]);
  const q=round[i];
  const choose=n=>{ if(pick!=null) return; setPick(n); const right=n===q.a; if(right) setTally(t=>t+1); L.answer(keyId,q.id,right); };
  const next=()=>{ setPick(null); setI(i+1); };
  if(!q){ const left=L.left(keyId,qs), now=course?L.level(course):0, up=course&&now>was;
    if(!round.length) return <div data-testid="retail-quiz-end" style={{border:`1px solid ${_rLine}`,padding:'22px 22px',fontFamily:C.P}}>
      <div data-card-big style={{fontSize:26,fontWeight:300,color:T.ink,lineHeight:1.25}}>You've answered every question here.</div>
      <div data-testid="retail-quiz-left" style={{fontSize:15,color:T.ink2,lineHeight:1.5,marginTop:8}}>New ones are added as people reach the end, so look in again.</div>
      <div style={{marginTop:18}}><_RBtn testid="retail-quiz-done" onClick={done}>Done</_RBtn></div></div>;
    return <div data-testid="retail-quiz-end" style={{border:`1px solid ${_rLine}`,padding:'22px 22px',fontFamily:C.P}}>
      <div data-card-big style={{fontSize:26,fontWeight:300,color:T.ink,lineHeight:1.25}}><span style={{fontWeight:500}}>{tally} of {round.length}</span> right.</div>
      {course&&<div style={{marginTop:14}}>
        {up&&<div data-testid="retail-quiz-up" style={{fontSize:17,fontWeight:500,color:_R_OK,marginBottom:10}}>You've reached {L.LEVELS[now]}.</div>}
        <_RLevels level={now} testid="retail-quiz-levels"/>
        <div data-testid="retail-quiz-next-level" style={{fontSize:15,color:T.ink,lineHeight:1.5,marginTop:12}}>{_rNextLine(course)}</div></div>}
      <div data-testid="retail-quiz-left" style={{fontSize:15,color:T.ink2,lineHeight:1.5,marginTop:8}}>{course?(tally<round.length?`The ${round.length-tally===1?'one you missed comes':round.length-tally+' you missed come'} back in a later round.`:left?'All new next round.':'You have answered every question here. New ones are added as people reach the end.'):left?`${_rPlural(left,'question')} still to get right. A question counts once you've answered it right.`:'Every question here answered right.'}</div>
      <div style={{display:'flex',gap:10,flexWrap:'wrap',marginTop:18}}>{left>0&&<_RBtn primary testid="retail-quiz-again" onClick={()=>{ setI(0); setPick(null); setTally(0); setSeed(Date.now()); }}>Another round</_RBtn>}<_RBtn testid="retail-quiz-done" onClick={done}>Done</_RBtn></div></div>; }
  return <div ref={top} data-testid="retail-quiz" data-answer={q.a} data-qid={q.id} style={{border:`1px solid ${_rLine}`,padding:'20px 22px',fontFamily:C.P}}>
    <div data-cap style={{..._rCaps,color:T.mid}}>Question {i+1} of {round.length}</div>
    <div data-testid="retail-quiz-q" style={{fontSize:19,fontWeight:400,color:T.ink,lineHeight:1.4,marginTop:10}}>{q.q}</div>
    <div style={{display:'grid',gap:8,marginTop:16}}>{q.options.map((o,n)=>{ const shown=pick!=null, right=n===q.a, mine=n===pick, line=shown&&right?_R_OK:shown&&mine?_R_NO:'rgba(255,255,255,0.2)';
      return <div key={n} role="button" tabIndex={0} data-testid="retail-quiz-opt" aria-disabled={shown||undefined} onClick={()=>choose(n)} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); choose(n); } }}
        style={{display:'flex',alignItems:'flex-start',gap:10,padding:'12px 14px',border:`1px solid ${line}`,background:shown&&right?_alpha(_R_OK,0.1):shown&&mine?_alpha(_R_NO,0.1):'transparent',color:T.ink,fontSize:15,lineHeight:1.45,cursor:shown?'default':'pointer',opacity:shown&&!right&&!mine?0.5:1}}>
        <span aria-hidden="true" style={{width:16,flexShrink:0,color:right?_R_OK:_R_NO,fontWeight:600}}>{shown&&right?'✓':shown&&mine?'✕':''}</span><span>{o}</span></div>; })}</div>
    {pick!=null&&<div data-testid="retail-quiz-why" style={{marginTop:16}}>
      <div style={{fontSize:16,fontWeight:500,color:pick===q.a?_R_OK:_R_NO}}>{pick===q.a?'Right.':'Not quite.'}</div>
      {q.why&&<div style={{fontSize:15,color:T.ink2,lineHeight:1.5,marginTop:6}}>{q.why}</div>}
      <div style={{marginTop:16}}><_RBtn primary testid="retail-quiz-next" onClick={next}>{i+1<round.length?'Next question':'See how you did'}</_RBtn></div></div>}
  </div>; }

/* One basics course: its lessons to read, then its questions. */
function _RCourse({id,back}){ const T=useTheme(), L=useRetailLearn(), c=L.course(id), [quiz,setQuiz]=React.useState(false);
  React.useEffect(()=>{ L.loadBank(id); },[id]);
  if(!c) return null;
  const P=L.courseProgress(id), s=L.state['course:'+id]||{read:{}}, col=c.kind?_rKindCol(T,c.kind):_rAcc(), qs=L.qsOf(id), ready=L.banked(id), left=L.left('course:'+id,qs);
  return <div data-testid={'retail-course-'+id}>
    <_RBack onClick={back}>Training</_RBack>
    <div data-cap style={{..._rCaps,color:col}}>{c.tier==='counter'?'For every wine':'The basics'}</div>
    <div style={{fontSize:26,fontWeight:300,color:T.ink,fontFamily:C.P,lineHeight:1.25,marginTop:4}}>{c.title}. <span style={{color:T.ink2}}>{c.line}</span></div>
    <div style={{marginTop:16}}><_RLevels level={P.level} col={col} testid="retail-course-levels"/></div>
    <div style={{fontSize:14,color:T.mid,fontFamily:C.P,marginTop:10}} data-testid="retail-course-progress">{P.read} of {P.lessons} lessons read · {_rPlural(P.right,'question')} right</div>
    {quiz?<div style={{marginTop:20,maxWidth:760}}><_RQuiz keyId={'course:'+id} qs={qs} course={id} done={()=>setQuiz(false)}/></div>:<>
      <div style={{display:'grid',gap:12,marginTop:20,maxWidth:760}}>{c.lessons.map((l,n)=>{ const read=!!s.read[l.id];
        return <div key={l.id} data-testid={'retail-lesson-'+l.id} style={{border:`1px solid ${_rLine}`,background:'rgba(255,255,255,0.025)',padding:'18px 20px',fontFamily:C.P,boxShadow:`inset 3px 0 0 ${read?_R_OK:col}`}}>
          <div data-cap style={{..._rCaps,color:T.mid}}>Lesson {n+1}</div>
          <div style={{fontSize:19,fontWeight:400,color:T.ink,marginTop:6}}>{l.title}</div>
          <ul style={{margin:'12px 0 0',padding:'0 0 0 18px',display:'grid',gap:8}}>{l.points.map((p,k)=><li key={k} style={{fontSize:15,color:T.ink,lineHeight:1.5}}>{p}</li>)}</ul>
          <div style={{marginTop:14}}>{read?<span data-testid="retail-lesson-read" style={{fontSize:14,color:_R_OK}}>✓ Read</span>:<_RBtn small testid={'retail-lesson-got-'+l.id} onClick={()=>L.read(id,l.id)}>Got it</_RBtn>}</div></div>; })}</div>
      <div style={{marginTop:22,maxWidth:760,border:`1px solid ${_rLine}`,padding:'18px 20px',fontFamily:C.P}}>
        <div style={{fontSize:19,fontWeight:400,color:T.ink}}>What a customer would ask</div>
        <div style={{fontSize:15,color:T.ink2,lineHeight:1.5,marginTop:6}}>Five at a time: any you missed, mixed with new ones. They get harder as your level rises.</div>
        <div data-testid="retail-course-next" style={{fontSize:15,color:T.ink,lineHeight:1.5,marginTop:8}}>{_rNextLine(id)}</div>
        <div style={{marginTop:14}}>{ready&&!left?<div data-testid="retail-course-all" style={{fontSize:15,color:T.ink2,lineHeight:1.5}}>You've answered every question here. New ones are added as people reach the end.</div>:<_RBtn primary disabled={!ready} testid="retail-course-quiz" onClick={()=>setQuiz(true)}>{!ready?'Getting the questions…':P.started&&P.right+Object.keys(s.miss||{}).length>0?'Carry on with the questions':'Start the questions'}</_RBtn>}</div></div></>}
  </div>; }

/* How to sell one wine, on its own card and in the wine's drawer. */
function RetailSellCard({w,open,flat}){ const T=useTheme(), k=RetailCatalogue.kind(w), col=_rKindCol(T,k), S=RetailLearn.card(w); if(!S) return null;
  const row=(a,b)=><div style={{display:'flex',gap:14,padding:'9px 0',borderTop:`1px solid ${_rLine}`,fontSize:14,fontFamily:C.P,lineHeight:1.45}}><span data-cap style={{..._rCaps,fontSize:'11px',color:T.mid,flex:'0 0 104px',paddingTop:2}}>{a}</span><span style={{color:T.ink,minWidth:0}}>{b}</span></div>;
  return <div data-testid="retail-sell" style={flat?{}:{border:`1px solid ${_rLine}`,background:'rgba(255,255,255,0.025)',padding:'18px 20px'}}>
    {!flat&&<div data-testid="retail-sell-say" style={{padding:'14px 16px',background:_alpha(col,0.12),borderLeft:`3px solid ${col}`,fontSize:16,color:T.ink,lineHeight:1.5,fontFamily:C.P,marginBottom:12}}>{S.say}</div>}
    {row('What it is',S.is)}{row('Who it is for',S.who+'.')}{row('They might say',`"I'm after ${S.ask}."`)}{row('With food',S.food+'.')}{row('Offer it for',S.when.join(' · '))}
    {S.also.length>0&&row('Also on your shelf',<span data-testid="retail-sell-also">{S.also.map((x,i)=><span key={x.sku}>{i>0&&' · '}<span role="button" tabIndex={0} onClick={()=>open&&open(x.sku)} onKeyDown={e=>{ if(e.key==='Enter'&&open) open(x.sku); }} style={{cursor:open?'pointer':'default',borderBottom:open?'1px solid rgba(255,255,255,0.3)':'none'}}>{x.name}</span></span>)}</span>)}
  </div>; }

/* One carried wine: its selling card, then its questions. */
function _RWineLearn({sku,back,open}){ const T=useTheme(), L=useRetailLearn(), w=RetailCatalogue.get(sku), [quiz,setQuiz]=React.useState(false); if(!w||!L.bucket(w)) return <div><_RBack onClick={back}>Training</_RBack><div style={{fontSize:15,color:T.ink2,fontFamily:C.P}}>There is nothing to practise for this wine yet.</div></div>;
  const P=L.wineProgress(w), qs=L.wineQs(w), k=RetailCatalogue.kind(w);
  return <div data-testid="retail-wine-learn">
    <_RBack onClick={back}>Training</_RBack>
    <div data-cap style={{..._rCaps,color:_rKindCol(T,k)}}>How to sell it · {L.BUCKETS[L.bucket(w)].label}</div>
    <div style={{fontSize:26,fontWeight:300,color:T.ink,fontFamily:C.P,lineHeight:1.25,marginTop:4}}>{w.name}</div>
    <div style={{fontSize:14,color:T.mid,fontFamily:C.P,marginTop:8}} data-testid="retail-wine-progress">{P.done?'You can sell this one.':`${P.right} of ${P.qs} questions right`}</div>
    <div style={{marginTop:20,maxWidth:760}}>{quiz?<_RQuiz keyId={'wine:'+sku} qs={qs} done={()=>setQuiz(false)}/>:<>
      <RetailSellCard w={w} open={open}/>
      <div style={{fontSize:12,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginTop:10}}>Built from Vinny's reading of the wine's name and kind: our estimate, to be checked against the bottle.</div>
      <div style={{marginTop:16,display:'flex',gap:10,flexWrap:'wrap'}}><_RBtn primary testid="retail-wine-quiz" onClick={()=>setQuiz(true)}>{P.done?'Practise again':P.started?'Carry on':'Practise this wine'}</_RBtn><_RBtn onClick={()=>open(sku)} testid="retail-wine-card">Open its card</_RBtn></div></>}</div>
  </div>; }

function RetailTrainTab({at,setAt,open,go}){ const T=useTheme(), acc=_rAcc(), L=useRetailLearn(), R=useRetailRange(), [all,setAll]=React.useState(false);
  React.useEffect(()=>{ if(!L.loaded&&!L.loading) L.load(); },[]);
  if(!L.loaded) return <div data-testid="retail-train" style={{padding:'60px 0',textAlign:'center',fontFamily:C.P,fontSize:18,fontWeight:300,color:T.ink2}}>{L.error||'Opening your training…'}{L.error&&<div style={{marginTop:14}}><_RBtn onClick={()=>L.load()}>Try again</_RBtn></div>}</div>;
  const back=()=>setAt(null);
  if(at&&at.course) return <div data-testid="retail-train"><_RCourse id={at.course} back={back}/></div>;
  if(at&&at.wine) return <div data-testid="retail-train"><_RWineLearn sku={at.wine} back={back} open={open}/></div>;
  const S=L.summary(), wines=R.list().filter(x=>x.wine&&L.bucket(x.wine)).map(x=>x.wine).sort((a,b)=>L.wineProgress(a).done-L.wineProgress(b).done||a.name.localeCompare(b.name)), vis=all?wines:wines.slice(0,8);
  const course=c=>{ const P=L.courseProgress(c.id), col=c.kind?_rKindCol(T,c.kind):acc;
    return <div key={c.id} data-testid={'retail-course-row-'+c.id} role="button" tabIndex={0} onClick={()=>setAt({course:c.id})} onKeyDown={e=>{ if(e.key==='Enter') setAt({course:c.id}); }} style={{display:'flex',alignItems:'center',gap:16,padding:'14px 16px',borderTop:`1px solid ${_rLine}`,cursor:'pointer',fontFamily:C.P,boxShadow:`inset 3px 0 0 ${col}`}}>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:17,fontWeight:500,color:T.ink}}>{c.title}</div>
        <div style={{fontSize:14,color:T.ink2,lineHeight:1.4,marginTop:2}}>{c.line}</div>
        <div style={{fontSize:13,color:T.mid,marginTop:6}}><span data-testid={'retail-course-level-'+c.id} style={{color:T.ink,fontWeight:500}}>{P.name}</span> · {P.read} of {P.lessons} lessons · {_rPlural(P.right,'question')} right</div>
        <div style={{marginTop:8}}><_RLevels small level={P.level} col={col}/></div></div>
      {P.done?<_RDone/>:<_RBtn small primary={S.next&&S.next.id===c.id}>{P.started?'Continue':'Start'}</_RBtn>}</div>; };
  return <div data-testid="retail-train">
    <div data-testid="retail-train-head" style={{fontSize:26,fontWeight:300,color:T.ink,fontFamily:C.P,lineHeight:1.25}}>Training. Your level: <span data-testid="retail-train-level" style={{fontWeight:500}}>{S.name}</span>{S.wines>0&&<span style={{color:T.ink2}}>, and you can sell <span style={{color:T.ink,fontWeight:500}}>{S.learned} of {S.wines}</span> of the wines you carry.</span>}{!S.wines&&'.'}</div>
    <div style={{marginTop:16}}><_RLevels level={S.level} testid="retail-train-levels"/></div>
    <div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.5,marginTop:12,maxWidth:640}}>This is your own progress, {RetailCloud.user()}, not the store's. Your level is the lowest of red, white, sparkling and rosé{S.nextName?`, so ${S.nextName} takes all four`:''}. Every question is something a customer might say.</div>
    {L.error&&<div role="alert" data-testid="retail-train-error" style={{fontSize:14,fontFamily:C.P,color:'#F2B84B',marginTop:10}}>{L.error}</div>}
    {S.next&&<div style={{marginTop:16}}><_RBtn primary testid="retail-train-next" onClick={()=>setAt({course:S.next.id})}>{L.courseProgress(S.next.id).started?'Carry on with':'Start with'} {S.next.title}</_RBtn></div>}
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,440px),1fr))',gap:16,marginTop:22,alignItems:'start'}}>
      <div data-testid="retail-train-basics" style={{border:`1px solid ${_rLine}`,background:'rgba(255,255,255,0.025)'}}>
        <div style={{..._rCaps,color:T.mid,padding:'16px 16px 12px'}}>Start here</div>{L.courses('first').map(course)}
        <div style={{..._rCaps,color:T.mid,padding:'20px 16px 12px',borderTop:`1px solid ${_rLine}`}}>Then these</div>{L.courses('second').map(course)}</div>
      <div style={{display:'grid',gap:16}}>
        <div data-testid="retail-train-counter" style={{border:`1px solid ${_rLine}`,background:'rgba(255,255,255,0.025)'}}><div style={{..._rCaps,color:T.mid,padding:'16px 16px 12px'}}>For every wine</div>{L.courses('counter').map(course)}</div>
        <div data-testid="retail-train-wines" style={{border:`1px solid ${_rLine}`,background:'rgba(255,255,255,0.025)'}}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:12,padding:'16px 16px 12px'}}><div style={{..._rCaps,color:T.mid}}>The wines you carry</div>{wines.length>0&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{S.learned} of {wines.length} learned</div>}</div>
          {!wines.length&&<div data-testid="retail-train-nowines" style={{padding:'0 16px 18px',fontFamily:C.P}}>
            <div style={{fontSize:15,color:T.ink2,lineHeight:1.5}}>Each wine you tick in the catalogue gets a card here: what it is, who it is for, what to eat with it, and a few questions to practise.</div>
            <div style={{marginTop:14}}><_RBtn small onClick={()=>go('catalogue',{})}>Open the catalogue</_RBtn></div></div>}
          {vis.map(w=>{ const P=L.wineProgress(w), k=RetailCatalogue.kind(w);
            return <div key={w.sku} data-testid="retail-train-wine" role="button" tabIndex={0} onClick={()=>setAt({wine:w.sku})} onKeyDown={e=>{ if(e.key==='Enter') setAt({wine:w.sku}); }} style={{display:'flex',alignItems:'center',gap:14,padding:'12px 16px',borderTop:`1px solid ${_rLine}`,cursor:'pointer',fontFamily:C.P,..._rRule(T,k)}}>
              <div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:500,color:T.ink,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{w.name}</div><div style={{fontSize:13,color:T.mid,marginTop:2}}>{L.BUCKETS[L.bucket(w)].label} · {P.right} of {P.qs} right</div></div>
              {P.done?<_RDone/>:<_RBtn small>{P.started?'Continue':'Learn it'}</_RBtn>}</div>; })}
          {wines.length>8&&<div style={{padding:'12px 16px',borderTop:`1px solid ${_rLine}`}}><_RBtn small testid="retail-train-allwines" onClick={()=>setAll(!all)}>{all?'Show fewer':`Show all ${wines.length}`}</_RBtn></div>}
        </div></div>
    </div>
  </div>; }
Object.assign(window,{RetailTrainTab,RetailSellCard,useRetailLearn});
