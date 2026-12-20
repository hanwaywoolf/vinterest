/* Vinterest Store: the Training tab (docs/store.md "Training"). It only draws RetailLearn: the basics as short courses
   (red, white, sparkling and rosé first, then fortified, dessert and orange, and one on the counter itself), and a
   selling card with questions for each wine the store carries. Progress is the signed-in person's own, and a course's
   questions never run out: its level (Newcomer to Wine Master) is shown as six steps wherever the course is. */
const _R_OK='#4CC38A', _R_NO='#F2777A';
function useRetailLearn(){ const [,set]=React.useState(0); React.useEffect(()=>{ const h=()=>set(n=>n+1); window.addEventListener('vinterest:retail-learn',h); return ()=>window.removeEventListener('vinterest:retail-learn',h); },[]); return RetailLearn; }
function _RBar({pct,col}){ return <div aria-hidden="true" style={{height:3,background:'rgba(255,255,255,0.12)',marginTop:8}}><div style={{height:3,width:Math.max(0,Math.min(100,pct))+'%',background:col||_rAcc(),transition:'width .3s'}}/></div>; }
function _RDone(){ const T=useTheme(); return <span data-pill data-testid="retail-done" style={{display:'inline-flex',alignItems:'center',gap:6,padding:'7px 11px',border:`1px solid ${_R_OK}`,color:T.ink,..._rCaps,whiteSpace:'nowrap'}}><span aria-hidden="true" style={{color:_R_OK}}>✓</span>Completed</span>; }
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

/* The end of a round, drawn: a ring of a segment per question, filling in the order answered, green or red, the count
   rising in the middle. A perfect round (Carey, 19 Dec 2026: acing a section should feel like it) glows, pops a tick and
   throws sparks; the step's bar moves from where the round started to where it ends. Still, with reduced motion. */
const _R_QUIZ_CSS=`@keyframes rqSeg{from{stroke-dasharray:0 9999}}
@keyframes rqIn{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:none}}
@keyframes rqPop{0%{opacity:0;transform:scale(.2)}60%{opacity:1;transform:scale(1.25)}100%{opacity:1;transform:scale(1)}}
@keyframes rqGlow{0%,100%{filter:drop-shadow(0 0 0 transparent)}50%{filter:drop-shadow(0 0 18px var(--glow))}}
@keyframes rqSpark{0%{opacity:0;transform:translate(-50%,-50%) rotate(var(--a)) translateY(0) scale(.4)}15%{opacity:1}100%{opacity:0;transform:translate(-50%,-50%) rotate(var(--a)) translateY(calc(var(--d) * -1)) scale(1)}}
@keyframes rqBar{from{width:var(--from)}to{width:var(--to)}}
@keyframes rqRise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes rqOut{to{opacity:0;transform:translateX(-48px)}}
@keyframes rqDrop{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes rqPick{0%{transform:scale(1)}40%{transform:scale(1.03)}100%{transform:scale(1)}}
@keyframes rqShake{0%,100%{transform:none}20%{transform:translateX(-7px)}40%{transform:translateX(6px)}60%{transform:translateX(-4px)}80%{transform:translateX(2px)}}
@keyframes rqInR{from{opacity:0;transform:translateX(28px)}to{opacity:1;transform:none}}
.rq-out{animation:rqOut .3s ease-in both}.rq-drop{animation:rqDrop .3s ease-out both}.rq-pick{animation:rqPick .4s ease-out}.rq-shake{animation:rqShake .4s ease-out}.rq-in-r{animation:rqInR .3s ease-out both}
.rq-seg{animation:rqSeg .45s cubic-bezier(.2,.8,.2,1) both}.rq-in{animation:rqIn .4s ease-out both}.rq-pop{animation:rqPop .55s cubic-bezier(.2,.9,.3,1.3) both}
.rq-glow{animation:rqGlow 1.6s ease-in-out 2}.rq-spark{animation:rqSpark 1s cubic-bezier(.1,.7,.3,1) both}.rq-bar{animation:rqBar 1s cubic-bezier(.2,.8,.2,1) both}.rq-rise{animation:rqRise .5s ease-out both}
@media (prefers-reduced-motion: reduce){.rq-out,.rq-drop,.rq-pick,.rq-shake,.rq-in-r,.rq-seg,.rq-in,.rq-pop,.rq-glow,.rq-spark,.rq-bar,.rq-rise{animation:none!important}.rq-spark{display:none}}`;
const _rSpeed=()=>Number(window.VINTEREST_QUIZ_SPEED)||1;
function _RRoundRing({marks,col}){ const T=useTheme(), n=marks.length, right=marks.filter(Boolean).length, perfect=n>0&&right===n, size=132, w=11, r=(size-w)/2, c=2*Math.PI*r, gap=Math.min(7,c/n*0.14), len=c/n-gap, k=_rSpeed(), step=0.22/k, end=(0.2+n*step+0.25);
  const sparks=perfect?Array.from({length:16},(_,i)=>({a:i*22.5+(i%2?6:-4),d:78+(i%3)*16,col:[_R_OK,col,'#F2C14E','#fff'][i%4],sz:i%3?6:9})):[];
  return <div data-testid="retail-quiz-ring" data-perfect={perfect?'1':'0'} style={{position:'relative',width:size,height:size,flexShrink:0,'--glow':_alpha(_R_OK,0.7)}}>
    <svg width={size} height={size} className={perfect?'rq-glow':''} style={{transform:'rotate(-90deg)',display:'block',overflow:'visible',animationDelay:end+'s'}} aria-hidden="true">
      {marks.map((ok,i)=>{ const off=-(i*c/n); return <g key={i}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={w} strokeDasharray={`${len} ${c-len}`} strokeDashoffset={off}/>
        <circle className="rq-seg" cx={size/2} cy={size/2} r={r} fill="none" stroke={ok?_R_OK:_R_NO} strokeWidth={w} strokeDasharray={`${len} ${c}`} transform={`rotate(${i*360/n} ${size/2} ${size/2})`} style={{animationDelay:(0.2+i*step)+'s',animationDuration:(0.45/k)+'s',filter:ok?`drop-shadow(0 0 5px ${_alpha(_R_OK,0.5)})`:'none'}}/></g>; })}</svg>
    <div style={{position:'absolute',inset:0,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',fontFamily:C.P}}>
      {perfect?<div className="rq-pop" style={{fontSize:40,color:_R_OK,lineHeight:1,animationDelay:end+'s'}}>✓</div>
        :<div className="rq-in" style={{fontSize:30,fontWeight:300,color:T.ink,lineHeight:1,animationDelay:end+'s'}}>{right}<span style={{fontSize:18,color:T.mid}}>/{n}</span></div>}</div>
    {sparks.map((p,i)=><span key={i} className="rq-spark" aria-hidden="true" style={{position:'absolute',left:'50%',top:'50%',width:p.sz,height:p.sz,borderRadius:i%4===3?1:'50%',background:p.col,'--a':p.a+'deg','--d':p.d+'px',animationDelay:(end+0.05+(i%4)*0.04)+'s',boxShadow:`0 0 8px ${p.col}`}}/>)}
  </div>; }
/* The step's bar, moving from where the round started to where it ended. */
function _RStepGain({id,depth,before}){ const T=useTheme(), L=RetailLearn, s=L.step(id,depth); if(!s||!s.need) return null;
  const from=Math.min(1,before/s.need), to=s.passed?1:Math.min(1,s.first/s.need), col=_R_OK, k=_rSpeed();
  return <div data-testid="retail-quiz-gain" className="rq-rise" style={{marginTop:16,maxWidth:420,animationDelay:(1.2/k)+'s'}}>
    <div style={{display:'flex',justifyContent:'space-between',gap:12,fontSize:14,color:T.ink2}}><span>{L.stepName(id,depth)}</span><span style={{color:T.ink}}>{s.passed?'Passed':`${Math.min(s.first,s.need)} of ${s.need}`}{s.first>before&&!s.passed?<span style={{color:_R_OK}}> · +{s.first-before}</span>:null}</span></div>
    <div style={{height:6,background:'rgba(255,255,255,0.1)',marginTop:7}}><div className="rq-bar" style={{height:6,background:col,boxShadow:`0 0 10px ${_alpha(col,0.5)}`,'--from':from*100+'%','--to':to*100+'%',width:to*100+'%',animationDelay:(1.3/k)+'s',animationDuration:(1/k)+'s'}}/></div></div>; }

/* The end of a course's round (Carey, 20 Dec 2026, mockup C with B's ring): the step's own ring, a segment for each of
   the answers it needs right first time, the ones held before dim, this round's lighting up one after another. */
function _RStepRing({id,depth,before,perfect,col,size=128}){ const T=useTheme(), L=RetailLearn, s=L.step(id,depth); if(!s||!s.need) return null;
  const n=s.need, had=Math.min(before,n), now=s.passed?n:Math.min(s.first,n), w=size>110?11:9, r=(size-w)/2, c=2*Math.PI*r, gap=Math.min(5,c/n*0.16), len=c/n-gap, k=_rSpeed(), step=0.14/k, end=0.2+Math.max(0,now-had)*step+0.25;
  const sparks=perfect?Array.from({length:14},(_,i)=>({a:i*25.7+(i%2?6:-4),d:size*0.62+(i%3)*12,col:[_R_OK,col,'#F2C14E','#fff'][i%4],sz:i%3?5:8})):[];
  return <div data-testid="retail-quiz-ring" data-perfect={perfect?'1':'0'} data-had={had} data-now={now} style={{position:'relative',width:size,height:size,flexShrink:0,'--glow':_alpha(col,0.7)}}>
    <svg width={size} height={size} className={perfect?'rq-glow':''} style={{transform:'rotate(-90deg)',display:'block',overflow:'visible',animationDelay:end+'s'}} aria-hidden="true">
      {Array.from({length:n},(_,i)=>{ const off=-(i*c/n), lit=i<now, fresh=i>=had&&i<now; return <g key={i}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={w} strokeDasharray={`${len} ${c-len}`} strokeDashoffset={off}/>
        {lit&&<circle className={fresh?'rq-seg':''} cx={size/2} cy={size/2} r={r} fill="none" stroke={col} strokeOpacity={fresh?1:0.45} strokeWidth={w} strokeDasharray={`${len} ${c}`} transform={`rotate(${i*360/n} ${size/2} ${size/2})`} style={{animationDelay:(0.2+(i-had)*step)+'s',animationDuration:(0.45/k)+'s',filter:fresh?`drop-shadow(0 0 5px ${_alpha(col,0.6)})`:'none'}}/>}</g>; })}</svg>
    <div style={{position:'absolute',inset:0,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',fontFamily:C.P,textAlign:'center'}}>
      {s.passed?<div className="rq-pop" style={{fontSize:size*0.3,color:_R_OK,lineHeight:1,animationDelay:end+'s'}}>✓</div>
        :<div className="rq-in" style={{fontSize:`${Math.round(size*0.26)}px`,fontWeight:500,color:T.ink,lineHeight:1,animationDelay:end+'s'}}>{now}<span style={{fontSize:`${Math.round(size*0.13)}px`,color:T.mid,fontWeight:400}}>/{n}</span></div>}
      {now>had&&<div data-testid="retail-quiz-gain" className="rq-in" style={{fontSize:'12px',color:_R_OK,marginTop:4,animationDelay:end+'s'}}>+{now-had}</div>}</div>
    {sparks.map((p,i)=><span key={i} className="rq-spark" aria-hidden="true" style={{position:'absolute',left:'50%',top:'50%',width:p.sz,height:p.sz,borderRadius:i%4===3?1:'50%',background:p.col,'--a':p.a+'deg','--d':p.d+'px',animationDelay:(end+0.05+(i%4)*0.04)+'s',boxShadow:`0 0 8px ${p.col}`}}/>)}
  </div>; }
/* What the course still needs for its next level, in one line. */
function _rStepLeft(id){ const L=RetailLearn, P=L.courseProgress(id), sh=_rShort(L.course(id)); if(!P||!P.at) return `${sh} is at Wine Master.`;
  if(!P.at.total) return `${P.next} opens when more questions are added.`;
  const left=Math.max(0,P.at.need-P.at.first); return `${left} more right first time at ${L.stepName(id,P.at.depth).replace(/^\w/,x=>x.toLowerCase())} and ${sh} reaches ${P.next}.`; }
/* The end of a course's round: the round and the step ring, where it leaves the four courses, and what to practise next. */
function _RCourseEnd({course,marks,start,was,wasAll,left,again,done,go}){ const T=useTheme(), L=RetailLearn, c=L.course(course), col=c&&c.kind?_rKindCol(T,c.kind):_rAcc(), n=marks.length, tally=marks.filter(Boolean).length, perfect=n>0&&tally===n;
  const now=L.level(course), up=now>was, B=L.board(), allUp=B.level>wasAll, plan=c&&c.tier==='first'?L.afterRound(course):null, other=plan&&plan.go!==course?L.course(plan.go):null, lay=useLayoutSize(), phone=lay==='phone', wide=lay==='roomy';
  // On a laptop the round's result sits on the left and what to do next on the right (Carey, 20 Dec 2026).
  return <div data-testid="retail-quiz-end" data-wide={wide?'1':'0'} style={{fontFamily:C.P,...(wide?{display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,1fr)',gap:32,alignItems:'start'}:{})}}>
    <style>{_R_QUIZ_CSS}</style>
    <div>
    <div style={{display:'flex',alignItems:'center',gap:phone?16:22,padding:phone?'16px':'20px 22px',border:`1px solid ${perfect?_alpha(_R_OK,0.5):_rLine}`,background:perfect?`linear-gradient(120deg,${_alpha(_R_OK,0.16)},transparent 70%)`:'rgba(255,255,255,0.02)'}}>
      {start&&<_RStepRing id={course} depth={start.d} before={start.first} perfect={perfect} col={col} size={phone?104:128}/>}
      <div style={{minWidth:0,flex:1}}>
        <div data-testid={perfect?'retail-quiz-perfect':'retail-quiz-done-cap'} data-cap className="rq-rise" style={{..._rCaps,color:perfect?_R_OK:T.mid,animationDelay:(0.5/_rSpeed())+'s'}}>{perfect?'Perfect round':'Round complete'}</div>
        <div data-card-big style={{fontSize:phone?24:28,fontWeight:500,color:T.ink,lineHeight:1.2,marginTop:4}}>{perfect?`${tally} for ${n}`:`${tally} of ${n} right`}</div>
        <div style={{fontSize:14,color:T.ink2,lineHeight:1.45,marginTop:4}}>{_rShort(c)} · {start?L.stepName(course,start.d):''}</div></div></div>
    {up&&<div data-testid="retail-quiz-up" style={{fontSize:17,fontWeight:500,color:_R_OK,marginTop:14}}>{_rShort(c)} has reached {L.LEVELS[now]}.{allUp?` You're now a ${L.LEVELS[B.level]}.`:''}</div>}
    <div data-testid="retail-quiz-next-level" style={{fontSize:15,color:T.ink,lineHeight:1.5,marginTop:up?6:14}}>{_rStepLeft(course)}</div>
    <div data-testid="retail-quiz-left" style={{fontSize:14,color:T.mid,lineHeight:1.5,marginTop:4}}>{tally<n?`The ${n-tally===1?'one you missed comes':n-tally+' you missed come'} back in a later round.`:left?'All new next round.':'You have answered every question here. New ones are added as people reach the end.'}</div>
    </div><div>
    {c&&c.tier==='first'&&<div style={{marginTop:wide?0:22}}>
      <div data-cap style={{..._rCaps,color:T.mid}}>Your level · {L.LEVELS[B.level]}</div>
      <div data-testid="retail-quiz-levels" data-level={now} style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:phone?6:10,marginTop:12,maxWidth:560}}>{B.first.map(r=>{ const me=r.c.id===course, rc=r.c.kind?_rKindCol(T,r.c.kind):_rAcc(), sz=phone?62:78, gain=me&&start?L.step(course,start.d):null, plus=gain?Math.min(gain.first,gain.need)-Math.min(start.first,gain.need):0;
        return <div key={r.c.id} data-testid={'retail-quiz-course-'+r.c.id} style={{position:'relative',display:'flex',flexDirection:'column',alignItems:'center',gap:6,padding:phone?'12px 2px 10px':'14px 6px 12px',border:`1px solid ${me?rc:_rLine}`,background:me?_alpha(rc,0.1):'transparent'}}>
          {me&&plus>0&&<div data-pill style={{position:'absolute',top:0,left:'50%',transform:'translate(-50%,-50%)',background:_R_OK,color:inkOn(_R_OK),fontSize:'10px',fontWeight:600,padding:'2px 6px'}}>+{plus}</div>}
          <_RRing id={r.c.id} segs={r.steps.map(_rStepPct)} col={rc} size={sz} w={phone?6:7} mark={r.P.done?null:r.P.level}>
            <div style={{fontSize:`${phone?12:14}px`,color:T.ink,fontWeight:500}}>{r.P.level>B.level?'✓':r.P.at&&r.P.at.need?`${Math.min(r.P.at.first,r.P.at.need)}/${r.P.at.need}`:'–'}</div></_RRing>
          <div data-cap style={{..._rCaps,fontSize:'10px',color:rc}}>{_rShort(r.c)}</div></div>; })}</div></div>}
    {plan&&<div data-testid="retail-quiz-plan" style={{marginTop:16,padding:'16px 18px',border:`1px solid ${_rLine}`,maxWidth:560}}>
      <div data-cap style={{..._rCaps,color:_rAcc()}}>Next: {L.LEVELS[B.level+1]}</div>
      <div style={{fontSize:15,color:T.ink,lineHeight:1.5,marginTop:6}}>{plan.line}</div></div>}
    <div style={{display:'flex',flexDirection:phone?'column':'row',gap:10,flexWrap:'wrap',marginTop:20,alignItems:phone?'stretch':'center'}}>
      {other&&<_RBtn primary testid="retail-quiz-go" onClick={()=>go(other.id)}>Practice {_rShort(other)}</_RBtn>}
      {left>0&&<_RBtn primary={!other} testid="retail-quiz-again" onClick={again}>{other?`Another ${_rShort(c)} round`:'Another round'}</_RBtn>}
      <_RBtn testid="retail-quiz-done" onClick={done}>Finish</_RBtn></div></div></div>; }

/* Beside a question on a laptop: where the step stands, live; before answering, the wine words in the question; after,
   the answer put to work on the store's own shelf (or, for one of its wines, that wine's selling card); and the
   step's lessons, folded, for a refresher. Never anything from the answers before they are chosen. */
function _RQuizSide({keyId,course,wine,q,phase,start}){ const T=useTheme(), L=useRetailLearn(), done=phase==='done', terms=q?L.termsIn(q.q):[];
  const box={border:`1px solid ${_rLine}`,background:'rgba(255,255,255,0.02)',padding:'16px 18px',fontFamily:C.P};
  const head=(t,tid)=><div data-cap data-testid={tid} style={{..._rCaps,color:T.mid,marginBottom:10}}>{t}</div>;
  const c=course?L.course(course):null, col=c&&c.kind?_rKindCol(T,c.kind):_rAcc(), st=course&&start?L.step(course,start.d):null;
  const R=course?L.inRange(course):null, P=wine?L.wineProgress(wine):null, lessons=course&&start?L.lessonsAt(course,start.d):[];
  return <aside data-testid="retail-quiz-side" style={{display:'grid',gap:12,position:'sticky',top:12}}>
    {st&&st.need>0&&<div style={{...box,display:'flex',alignItems:'center',gap:16}}>
      <_RStepRing id={course} depth={start.d} before={start.first} col={col} size={88}/>
      <div style={{minWidth:0}}>{head('Your progress')}<div data-testid="retail-side-step" style={{fontSize:14,color:T.ink,lineHeight:1.45}}>{L.stepName(course,start.d)}: {st.passed?'passed':`${Math.min(st.first,st.need)} of ${st.need} right first time`}</div></div></div>}
    {P&&<div style={box}>{head('Your progress')}<div data-testid="retail-side-step" style={{fontSize:14,color:T.ink}}>{P.right} of {P.qs} questions right</div></div>}
    {!done&&terms.length>0&&<div data-testid="retail-side-words" style={box}>{head('Words in this question')}
      <div style={{display:'grid',gap:10}}>{terms.map(g=><div key={g.term} data-testid="retail-side-word"><div style={{fontSize:15,fontWeight:500,color:T.ink}}>{g.term}</div><div style={{fontSize:14,color:T.ink2,lineHeight:1.5,marginTop:2}}>{g.means}</div></div>)}</div></div>}
    {done&&wine&&<div data-testid="retail-side-sell" style={box}>{head('How to sell it')}<RetailSellCard w={wine} flat/></div>}
    {done&&R&&<div data-testid="retail-side-range" style={box}>{head(c&&c.kind?`Your ${_rShort(c).toLowerCase()} on the shelf`:'On your shelf')}
      {R.wines.length?<div style={{display:'grid',gap:10}}>{R.wines.map(x=><div key={x.w.sku} data-testid="retail-side-wine" style={{paddingLeft:10,boxShadow:`inset 2px 0 0 ${_rKindCol(T,RetailCatalogue.kind(x.w))}`}}>
          <div style={{fontSize:14,fontWeight:500,color:T.ink,lineHeight:1.35}}>{x.w.name}</div>
          <div style={{fontSize:13,color:T.ink2,lineHeight:1.45,marginTop:2}}>{x.style}: for the customer after {x.ask}.</div></div>)}
        {R.more>0&&<div style={{fontSize:13,color:T.mid}}>And {R.more} more in My range.</div>}</div>
      :<div style={{fontSize:14,color:T.ink2,lineHeight:1.5}}>Nothing of this kind in your range yet. Customers ask for:</div>}
      {!R.wines.length&&R.missing.length>0&&<div style={{display:'grid',gap:6,marginTop:8}}>{R.missing.slice(0,3).map(m=><div key={m.k} style={{fontSize:14,color:T.ink,lineHeight:1.45}}>"I'm after {m.ask}." <span style={{color:T.mid}}>· {m.label}</span></div>)}</div>}</div>}
    {lessons.length>0&&<details data-testid="retail-side-lessons" style={{...box,cursor:'pointer'}}><summary style={{..._rCaps,color:T.mid,listStyle:'none'}}>Refresher · {L.stepName(course,start.d)} ▾</summary>
      <div style={{display:'grid',gap:12,marginTop:12,cursor:'auto'}}>{lessons.map(l=><div key={l.id}><div style={{fontSize:14,fontWeight:500,color:T.ink}}>{l.title}</div>
        <ul style={{margin:'6px 0 0',padding:'0 0 0 16px',display:'grid',gap:4}}>{l.points.map((pt,k)=><li key={k} style={{fontSize:13,color:T.ink2,lineHeight:1.5}}>{pt}</li>)}</ul></div>)}</div></details>}
  </aside>; }

/* A round of questions, one at a time: four answers, the right one shown with why once they pick, then the next. */
function _RQuiz({keyId,qs,done,course,go,wine,side=true}){ const wideQ=useLayoutSize()==='roomy', T=useTheme(), acc=_rAcc(), L=useRetailLearn(), [seed,setSeed]=React.useState(()=>Date.now()), was=React.useMemo(()=>course?L.level(course):0,[keyId,seed]), wasAll=React.useMemo(()=>L.overall(),[keyId,seed]), round=React.useMemo(()=>L.round(keyId,qs,L.ROUND,seed,!course),[keyId,seed]), [i,setI]=React.useState(0), [pick,setPick]=React.useState(null), [phase,setPhase]=React.useState('q'), [marks,setMarks]=React.useState([]), tally=marks.filter(Boolean).length, top=React.useRef(null);
  const start=React.useMemo(()=>{ if(!course) return null; const d=Math.min(L.DEPTHS,L.level(course)+1), st=L.step(course,d); return {d,first:st?st.first:0}; },[keyId,seed]);
  React.useEffect(()=>{ if(top.current&&top.current.scrollIntoView) top.current.scrollIntoView({block:'start'}); },[i]);
  const q=round[i];
  // An answer plays out as the consumer quiz's does: the pick turns green or red, the options slide away one after
  // another, and the verdict rises in their place, so nothing waits below the screen (Carey, 20 Dec 2026).
  const choose=n=>{ if(pick!=null) return; setPick(n); setPhase(_rCalm()?'done':'reveal'); const right=n===q.a; setMarks(m=>[...m,right]); L.answer(keyId,q.id,right); };
  React.useEffect(()=>{ if(phase==='q'||phase==='done') return; const k=_rSpeed(), t=setTimeout(()=>setPhase(phase==='reveal'?'leave':'done'),(phase==='reveal'?750:520)/k); return ()=>clearTimeout(t); },[phase]);
  React.useEffect(()=>{ if(phase==='done'&&top.current&&top.current.scrollIntoView) top.current.scrollIntoView({block:'start'}); },[phase]);
  const next=()=>{ setPick(null); setPhase('q'); setI(i+1); };
  if(!q){ const left=L.left(keyId,qs), now=course?L.level(course):0, up=course&&now>was;
    if(!round.length) return <div data-testid="retail-quiz-end" style={{border:`1px solid ${_rLine}`,padding:'22px 22px',fontFamily:C.P}}>
      <div data-card-big style={{fontSize:26,fontWeight:300,color:T.ink,lineHeight:1.25}}>You've answered every question here.</div>
      <div data-testid="retail-quiz-left" style={{fontSize:15,color:T.ink2,lineHeight:1.5,marginTop:8}}>New ones are added as people reach the end, so look in again.</div>
      <div style={{marginTop:18}}><_RBtn testid="retail-quiz-done" onClick={done}>Finish</_RBtn></div></div>;
    const again=()=>{ setI(0); setPick(null); setPhase('q'); setMarks([]); setSeed(Date.now()); };
    if(course) return <_RCourseEnd course={course} marks={marks} start={start} was={was} wasAll={wasAll} left={left} again={again} done={done} go={go||(()=>{})}/>;
    const perfect=tally===round.length, ccol=course?(()=>{ const c=L.course(course); return c&&c.kind?_rKindCol(T,c.kind):acc; })():acc;
    return <div data-testid="retail-quiz-end" style={{border:`1px solid ${perfect?_alpha(_R_OK,0.55):_rLine}`,background:perfect?`radial-gradient(ellipse at 20% 0%,${_alpha(_R_OK,0.14)},transparent 65%)`:'transparent',padding:'22px 22px',fontFamily:C.P}}>
      <style>{_R_QUIZ_CSS}</style>
      <div style={{display:'flex',alignItems:'center',gap:22,flexWrap:'wrap'}}><_RRoundRing marks={marks} col={ccol}/>
        <div style={{flex:'1 1 220px',minWidth:0}}>
          {perfect&&<div data-testid="retail-quiz-perfect" data-cap className="rq-rise" style={{..._rCaps,color:_R_OK,animationDelay:(0.9/_rSpeed())+'s'}}>Perfect round</div>}
          <div data-card-big style={{fontSize:26,fontWeight:300,color:T.ink,lineHeight:1.25,marginTop:perfect?6:0}}>{perfect?<><span style={{fontWeight:500}}>{tally} for {round.length}.</span> Every one right.</>:<><span style={{fontWeight:500}}>{tally} of {round.length}</span> right.</>}</div>
          {start&&<_RStepGain id={course} depth={start.d} before={start.first}/>}</div></div>
      {course&&<div style={{marginTop:14}}>
        {up&&<div data-testid="retail-quiz-up" style={{fontSize:17,fontWeight:500,color:_R_OK,marginBottom:10}}>You've reached {L.LEVELS[now]}.</div>}
        <_RLevels level={now} testid="retail-quiz-levels"/>
        <div data-testid="retail-quiz-next-level" style={{fontSize:15,color:T.ink,lineHeight:1.5,marginTop:12}}>{_rNextLine(course)}</div></div>}
      <div data-testid="retail-quiz-left" style={{fontSize:15,color:T.ink2,lineHeight:1.5,marginTop:8}}>{course?(tally<round.length?`The ${round.length-tally===1?'one you missed comes':round.length-tally+' you missed come'} back in a later round.`:left?'All new next round.':'You have answered every question here. New ones are added as people reach the end.'):left?`${_rPlural(left,'question')} still to get right. A question counts once you've answered it right.`:'Every question here answered right.'}</div>
      <div style={{display:'flex',gap:10,flexWrap:'wrap',marginTop:18}}>{left>0&&<_RBtn primary testid="retail-quiz-again" onClick={()=>{ setI(0); setPick(null); setPhase('q'); setMarks([]); setSeed(Date.now()); }}>Another round</_RBtn>}<_RBtn testid="retail-quiz-done" onClick={done}>Finish</_RBtn></div></div>; }
  const k=_rSpeed(), ok=pick===q.a, col=pick==null?null:ok?_R_OK:_R_NO;
  const body=<div ref={top} data-testid="retail-quiz" data-answer={q.a} data-qid={q.id} data-phase={phase} style={{border:`1px solid ${_rLine}`,padding:'20px 22px',fontFamily:C.P,scrollMarginTop:12}}>
    <style>{_R_QUIZ_CSS}</style>
    <div data-cap style={{..._rCaps,color:T.mid}}>Question {i+1} of {round.length}</div>
    <div key={'q'+i} className="rq-in-r" data-testid="retail-quiz-q" style={{fontSize:phase==='done'?17:19,fontWeight:400,color:phase==='done'?T.ink2:T.ink,lineHeight:1.4,marginTop:10,transition:'font-size .3s, color .3s'}}>{q.q}</div>
    {phase!=='done'&&<div style={{display:'grid',gap:8,marginTop:16}}>{q.options.map((o,n)=>{ const shown=pick!=null, right=n===q.a, mine=n===pick, line=shown&&right?_R_OK:shown&&mine?_R_NO:'rgba(255,255,255,0.2)';
      const cls=phase==='leave'?'rq-out':shown&&mine?(right?'rq-pick':'rq-shake'):'rq-drop';
      const delay=phase==='leave'?(n*70)/k:shown?0:(0.06+n*0.06)/k*1000;
      return <div key={i+'-'+n} role="button" tabIndex={0} data-testid="retail-quiz-opt" aria-disabled={shown||undefined} onClick={()=>choose(n)} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); choose(n); } }} className={cls}
        style={{display:'flex',alignItems:'flex-start',gap:10,padding:'12px 14px',border:`1px solid ${line}`,background:shown&&right?_alpha(_R_OK,0.1):shown&&mine?_alpha(_R_NO,0.1):'transparent',color:T.ink,fontSize:15,lineHeight:1.45,cursor:shown?'default':'pointer',opacity:shown&&!right&&!mine?0.45:1,transition:'opacity .25s, border-color .2s, background .2s',animationDelay:delay+'ms'}}>
        <span aria-hidden="true" style={{width:16,flexShrink:0,color:right?_R_OK:_R_NO,fontWeight:600}}>{shown&&right?'✓':shown&&mine?'✕':''}</span><span>{o}</span></div>; })}</div>}
    {phase==='done'&&<div data-testid="retail-quiz-why" className="rq-rise" style={{marginTop:18}}>
      <div style={{display:'flex',alignItems:'center',gap:12}}>
        <div className="rq-pop" aria-hidden="true" style={{width:40,height:40,borderRadius:'50%',border:`2px solid ${col}`,background:_alpha(col,0.14),display:'flex',alignItems:'center',justifyContent:'center',color:col,fontSize:20,fontWeight:700,flexShrink:0,boxShadow:`0 0 16px ${_alpha(col,0.35)}`}}>{ok?'✓':'✕'}</div>
        <div style={{fontSize:20,fontWeight:500,color:col}}>{ok?'Right.':'Not quite.'}</div></div>
      <div data-testid="retail-quiz-answer" style={{marginTop:14,fontSize:15,lineHeight:1.5,color:T.ink}}>
        {!ok&&<div style={{color:T.mid,marginBottom:4}}>You said <span style={{textDecoration:'line-through'}}>{q.options[pick]}</span></div>}
        <div><span style={{color:T.mid}}>The answer: </span><span style={{fontWeight:500}}>{q.options[q.a]}</span></div></div>
      {q.why&&<div style={{fontSize:16,color:T.ink2,lineHeight:1.55,marginTop:12,paddingTop:12,borderTop:`1px solid ${_rLine}`}}>{q.why}</div>}
      <div style={{marginTop:18}}><_RBtn primary testid="retail-quiz-next" onClick={next}>{i+1<round.length?'Next question':'See how you did'}</_RBtn></div></div>}
  </div>;
  // On a laptop the round sits beside a panel that teaches from the question on screen (Carey, 20 Dec 2026).
  if(!(wideQ&&side)) return body;
  return <div data-testid="retail-quiz-wide" style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) 340px',gap:28,alignItems:'start'}}>{body}<_RQuizSide keyId={keyId} course={course} wine={wine} q={q} phase={phase} start={start}/></div>; }

/* A lesson to read, with Got it. */
function _RLesson({l,n,col,onRead}){ const T=useTheme();
  return <div data-testid={'retail-lesson-'+l.id} style={{border:`1px solid ${_rLine}`,background:'rgba(255,255,255,0.025)',padding:'18px 20px',fontFamily:C.P,boxShadow:`inset 3px 0 0 ${col}`}}>
    <div data-cap style={{..._rCaps,color:T.mid}}>Lesson {n+1}</div>
    <div style={{fontSize:19,fontWeight:400,color:T.ink,marginTop:6}}>{l.title}</div>
    <ul style={{margin:'12px 0 0',padding:'0 0 0 18px',display:'grid',gap:8}}>{l.points.map((p,k)=><li key={k} style={{fontSize:15,color:T.ink,lineHeight:1.5}}>{p}</li>)}</ul>
    <div style={{marginTop:14}}><_RBtn small testid={'retail-lesson-got-'+l.id} onClick={onRead}>Got it</_RBtn></div></div>; }
/* One basics course: its lessons to read, then its questions. */
function _RCourse({id,back,start,open}){ const T=useTheme(), L=useRetailLearn(), c=L.course(id), [quiz,setQuiz]=React.useState(!!start);
  React.useEffect(()=>{ L.loadBank(id); },[id]);
  if(!c) return null;
  const P=L.courseProgress(id), s=L.state['course:'+id]||{read:{}}, col=c.kind?_rKindCol(T,c.kind):_rAcc(), qs=L.qsOf(id), ready=L.banked(id), left=L.left('course:'+id,qs);
  // Only the step being worked on has lessons on show, and only until each is marked Got it (Carey, 20 Dec 2026).
  const work=P.done?5:P.level+1, step=L.lessonStep(id), ls=step?L.lessonsAt(id,step):[], unread=ls.filter(l=>!s.read[l.id]);
  // During a round the header steps aside, so a question sits at the top of a phone's screen (Carey, 20 Dec 2026).
  if(quiz) return <div data-testid={'retail-course-'+id}>
    <_RBack onClick={()=>setQuiz(false)}>{c.title}</_RBack>
    <div style={{maxWidth:1120}}><_RQuiz keyId={'course:'+id} qs={qs} course={id} done={()=>setQuiz(false)} go={cid=>open&&open(cid)}/></div></div>;
  return <div data-testid={'retail-course-'+id}>
    <_RBack onClick={back}>Training</_RBack>
    <div data-cap style={{..._rCaps,color:col}}>{c.tier==='counter'?'For every wine':'The basics'}</div>
    <div style={{fontSize:26,fontWeight:300,color:T.ink,fontFamily:C.P,lineHeight:1.25,marginTop:4}}>{c.title}. <span style={{color:T.ink2}}>{c.line}</span></div>
    <div style={{marginTop:16}}><_RLevels level={P.level} col={col} testid="retail-course-levels"/></div>
    <div style={{fontSize:14,color:T.mid,fontFamily:C.P,marginTop:10}} data-testid="retail-course-progress">{L.stepName(id,work)}{step?`: ${ls.length-unread.length} of ${ls.length} lessons read`:''} · {_rPlural(P.right,'question')} right</div>
    <>
      <div data-testid="retail-course-ask" style={{marginTop:22,maxWidth:760,border:`1px solid ${_alpha(col,0.5)}`,background:`linear-gradient(120deg,${_alpha(col,0.12)},rgba(255,255,255,0.02) 70%)`,padding:'18px 20px',fontFamily:C.P}}>
        <div style={{fontSize:19,fontWeight:400,color:T.ink}}>What a customer would ask</div>
        <div style={{fontSize:15,color:T.ink2,lineHeight:1.5,marginTop:6}}>Five at a time: any you missed, mixed with new ones. They get harder as your level rises.</div>
        <div data-testid="retail-course-next" style={{fontSize:15,color:T.ink,lineHeight:1.5,marginTop:8}}>{_rNextLine(id)}</div>
        <div style={{marginTop:14}}>{ready&&!left?<div data-testid="retail-course-all" style={{fontSize:15,color:T.ink2,lineHeight:1.5}}>You've answered every question here. New ones are added as people reach the end.</div>:<_RBtn primary disabled={!ready} testid="retail-course-quiz" onClick={()=>setQuiz(true)}>{!ready?'Getting the questions…':P.started&&P.right+Object.keys(s.miss||{}).length>0?'Carry on with the questions':'Start the questions'}</_RBtn>}</div></div>
      {unread.length>0&&<div data-testid="retail-lessons-step" data-step={step} style={{marginTop:22,maxWidth:760}}>
        <div data-cap style={{..._rCaps,color:col}}>Lessons for {L.stepName(id,step)}</div>
        <div style={{display:'grid',gap:12,marginTop:10}}>{unread.map(l=><_RLesson key={l.id} l={l} n={ls.indexOf(l)} col={col} onRead={()=>L.read(id,l.id)}/>)}</div></div>}</>
  </div>; }

/* How to sell one wine, on its own card and in the wine's drawer. */
function RetailSellCard({w,open,flat}){ const T=useTheme(), k=RetailCatalogue.kind(w), col=_rKindCol(T,k), S=RetailLearn.card(w); if(!S) return null;
  const row=(a,b)=><div style={{display:'flex',gap:14,padding:'9px 0',borderTop:`1px solid ${_rLine}`,fontSize:14,fontFamily:C.P,lineHeight:1.45}}><span data-cap style={{..._rCaps,fontSize:'11px',color:T.mid,flex:'0 0 104px',paddingTop:2}}>{a}</span><span style={{color:T.ink,minWidth:0}}>{b}</span></div>;
  return <div data-testid="retail-sell" style={flat?{}:{border:`1px solid ${_rLine}`,background:'rgba(255,255,255,0.025)',padding:'18px 20px'}}>
    {!flat&&<div data-testid="retail-sell-say" style={{padding:'14px 16px',background:_alpha(col,0.12),borderLeft:`3px solid ${col}`,fontSize:16,color:T.ink,lineHeight:1.5,fontFamily:C.P,marginBottom:12}}>{S.say}</div>}
    {row('What it is',S.is)}{row('Who it is for',S.who+'.')}{row('They might say',`"I'm after ${S.ask}."`)}{row('With food',S.food+'.')}{row('Offer it for',S.when.join(' · '))}
    {S.also.length>0&&row('Also on your shelf',<span data-testid="retail-sell-also">{S.also.map((x,i)=><span key={x.sku}>{i>0&&' · '}<span role="button" tabIndex={0} onClick={()=>open&&open(x.sku)} onKeyDown={e=>{ if(e.key==='Enter'&&open) open(x.sku); }} style={{cursor:open?'pointer':'default',borderBottom:open?'1px solid rgba(255,255,255,0.3)':'none'}}>{x.name}</span></span>)}</span>)}
  </div>; }

/* On a wine's card: how far this person has got with it, and the way in. A wine they know says so. */
function RetailCardLearn({w,learn}){ const T=useTheme(), L=useRetailLearn();
  React.useEffect(()=>{ if(!L.loaded&&!L.loading) L.load(); },[]);
  const P=L.loaded?L.wineProgress(w):null;
  return <div data-testid="retail-card-learned" data-done={P&&P.done?'1':'0'} style={{marginTop:12,display:'flex',alignItems:'center',gap:12,flexWrap:'wrap',fontFamily:C.P}}>
    {P&&P.done&&<span style={{fontSize:14,color:_R_OK}}>✓ You know this wine · {P.right} of {P.qs} right</span>}
    {P&&!P.done&&P.started&&<span style={{fontSize:14,color:T.ink2}}>{P.right} of {P.qs} right</span>}
    <_RBtn small primary={!(P&&P.done)} testid="retail-card-learn" onClick={learn}>{P&&P.done?'Practice again':P&&P.started?'Carry on':'Practice this wine'}</_RBtn></div>; }

/* One carried wine: its selling card, then its questions. */
function _RWineLearn({sku,back,open}){ const T=useTheme(), L=useRetailLearn(), w=RetailCatalogue.get(sku), [quiz,setQuiz]=React.useState(false); if(!w||!L.bucket(w)) return <div><_RBack onClick={back}>Training</_RBack><div style={{fontSize:15,color:T.ink2,fontFamily:C.P}}>There is nothing to practice for this wine yet.</div></div>;
  const P=L.wineProgress(w), qs=L.wineQs(w), k=RetailCatalogue.kind(w);
  if(quiz) return <div data-testid="retail-wine-learn">
    <_RBack onClick={()=>setQuiz(false)}>{w.name}</_RBack>
    <div style={{maxWidth:1120}}><_RQuiz keyId={'wine:'+sku} qs={qs} wine={w} done={()=>setQuiz(false)}/></div></div>;
  return <div data-testid="retail-wine-learn">
    <_RBack onClick={back}>Training</_RBack>
    <div data-cap style={{..._rCaps,color:_rKindCol(T,k)}}>How to sell it · {L.BUCKETS[L.bucket(w)].label}</div>
    <div style={{fontSize:26,fontWeight:300,color:T.ink,fontFamily:C.P,lineHeight:1.25,marginTop:4}}>{w.name}</div>
    <div style={{fontSize:14,color:T.mid,fontFamily:C.P,marginTop:8}} data-testid="retail-wine-progress">{P.done?'You can sell this one.':`${P.right} of ${P.qs} questions right`}</div>
    <div style={{marginTop:20,maxWidth:760}}><>
      <RetailSellCard w={w} open={open}/>
      <div style={{fontSize:12,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginTop:10}}>Built from Vinny's reading of the wine's name and kind: our estimate, to be checked against the bottle.</div>
      <div style={{marginTop:16,display:'flex',gap:10,flexWrap:'wrap'}}><_RBtn primary testid="retail-wine-quiz" onClick={()=>setQuiz(true)}>{P.done?'Practice again':P.started?'Carry on':'Practice this wine'}</_RBtn><_RBtn onClick={()=>open(sku)} testid="retail-wine-card">Open its card</_RBtn></div></></div>
  </div>; }

/* ---- The Training dashboard (Carey, 19 Dec 2026: the rings, picked from three mockups). A ring per course, a segment
   a step, each filled to its share; the ring holding the level back is marked; rings sweep in from what this visit last
   showed, so the step a round earned fills while they watch. It only draws RetailLearn.board(). ---- */
const _rShort=c=>c.title.replace(/ wine$/,'');
const _rStepPct=s=>s.passed?1:s.need?Math.min(1,s.first/s.need):0;
const _rA=n=>/^[AEIOU]/i.test(n)?'an':'a';
const _rShown={}; // what each ring last showed this visit, never kept on the device
const _rCalm=()=>{ try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch(e){ return false; } };
/* A ring in segments, a step each, filled to its own share, with a dot where they are. */
function _RRing({id,segs,col,size=120,w=10,mark,tips,onSeg,children,testid}){ const r=(size-w)/2, c=2*Math.PI*r, mid=size/2, n=segs.length, gap=Math.min(6,c/n*0.12), len=c/n-gap, key=segs.join(','), calm=_rCalm();
  const [cur,setCur]=React.useState(()=>calm?segs:(_rShown[id]||segs.map(()=>0)));
  React.useEffect(()=>{ _rShown[id]=segs; if(calm){ setCur(segs); return; } let b; const a=requestAnimationFrame(()=>{ b=requestAnimationFrame(()=>setCur(segs)); }); return ()=>{ cancelAnimationFrame(a); cancelAnimationFrame(b); }; },[key]);
  const ease=i=>calm?'none':`stroke-dasharray .9s cubic-bezier(.2,.8,.2,1) ${0.15+i*0.12}s`, deg=mark!=null?((mark*c/n)+len*(cur[mark]||0))/c*360:0;
  return <div data-testid={testid} style={{position:'relative',width:size,height:size,flexShrink:0}}>
    <svg width={size} height={size} style={{transform:'rotate(-90deg)',display:'block',overflow:'visible'}} aria-hidden={onSeg?undefined:'true'}>
      {segs.map((_,i)=>{ const off=-(i*c/n); return <g key={i}>
        <circle cx={mid} cy={mid} r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={w} strokeDasharray={`${len} ${c-len}`} strokeDashoffset={off}/>
        <circle cx={mid} cy={mid} r={r} fill="none" stroke={col} strokeWidth={w} strokeDasharray={`${len*(cur[i]||0)} ${c}`} strokeDashoffset={off} style={{transition:ease(i),filter:`drop-shadow(0 0 6px ${_alpha(col,0.45)})`}}/>
        {onSeg&&<circle data-testid={testid?testid+'-seg':undefined} cx={mid} cy={mid} r={r} fill="none" stroke="transparent" strokeWidth={w+14} strokeDasharray={`${len} ${c-len}`} strokeDashoffset={off} style={{pointerEvents:'stroke',cursor:'pointer'}} onClick={e=>{ e.stopPropagation(); onSeg(i); }}>{tips&&<title>{tips[i]}</title>}</circle>}</g>; })}
      {mark!=null&&<g style={{transformOrigin:`${mid}px ${mid}px`,transformBox:'view-box',transform:`rotate(${deg}deg)`,transition:calm?'none':`transform .9s cubic-bezier(.2,.8,.2,1) ${0.15+mark*0.12}s`,pointerEvents:'none'}}>
        <circle cx={mid+r} cy={mid} r={w/2+2.5} fill="#fff" style={{filter:`drop-shadow(0 0 5px ${col})`}}/></g>}
    </svg>
    <div style={{position:'absolute',inset:0,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',textAlign:'center',padding:w+4,pointerEvents:'none'}}>{children}</div></div>; }
/* What a ring says under it: the step they're on, or the one tapped. */
function _rStepLine(r,i){ const L=RetailLearn, s=i==null?(r.P.at?r.steps[r.P.at.depth-1]:null):r.steps[i];
  if(i==null&&r.P.done) return 'Every step passed';
  if(!s) return 'More questions on the way';
  const name=L.stepName(r.c.id,s.depth);
  return s.passed?`${name} · passed`:!s.total?`${name} · questions on the way`:`${name} · ${Math.min(s.first,s.need)} of ${s.need}`; }
/* A figure with its caption. */
function _RTile({n,label,sub,col,testid}){ const T=useTheme();
  return <div data-testid={testid} style={{border:`1px solid ${_rLine}`,background:'rgba(255,255,255,0.025)',padding:'14px 16px',fontFamily:C.P,minWidth:0}}>
    <div style={{fontSize:28,fontWeight:300,color:col||T.ink,lineHeight:1.1}}>{n}</div>
    <div data-cap style={{..._rCaps,fontSize:'11px',color:T.mid,marginTop:6}}>{label}</div>
    {sub&&<div style={{fontSize:13,color:T.ink2,marginTop:4,lineHeight:1.35}}>{sub}</div>}</div>; }
function _RTiles({B}){ return <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(140px,1fr))',gap:10}}>
  <_RTile testid="retail-stat-right" n={B.right.toLocaleString('en')} label="Questions right"/>
  <_RTile testid="retail-stat-first" n={B.accuracy==null?'–':B.accuracy+'%'} label="Right first time" col={B.accuracy>=80?_R_OK:undefined}/>
  <_RTile testid="retail-stat-fix" n={B.toFix} label="To get right" sub={B.toFix?'They come back first in your next round.':'Nothing missed and waiting.'}/>
  <_RTile testid="retail-stat-wines" n={B.wines?`${B.learned}/${B.wines}`:'–'} label="Wines you can sell" sub={B.wines?null:'Tick wines in the catalogue to learn them.'}/></div>; }
/* The one thing to do next, and why. */
function _RNextCard({B,setAt}){ const T=useTheme(), acc=_rAcc(), g=B.gate, tgt=g?g.c:B.next, unread=tgt&&B.rows.find(r=>r.c.id===tgt.id&&r.P.read<r.P.lessons);
  /* Their level is the lowest of the four, so every course still at it is needed for the next; the one furthest to go is where to start. */
  const names=B.first.filter(r=>B.behind.includes(r)).map(r=>_rShort(r.c)), list=names.length>1?names.slice(0,-1).join(', ')+' and '+names[names.length-1]:names[0], at=g&&g.P.at, many=B.behind.length>1;
  const what=g&&at&&B.nextName?`Pass ${RetailLearn.stepName(g.c.id,at.depth).replace(/^\w/,c=>c.toLowerCase())} in ${list} to reach ${B.nextName}.`:null;
  const how=unread?(many?`${_rShort(tgt)} is furthest to go, so start there: its ${_rPlural(unread.P.lessons,'short lesson')}, then the questions.`:`Start with its ${_rPlural(unread.P.lessons,'short lesson')}, then the questions.`)
    :at?(many?`${_rShort(g.c)} is furthest to go (${Math.min(at.first,at.need)} of ${at.need} right first time), so start there.`:`${Math.min(at.first,at.need)} of ${at.need} right first time so far.`):'Every course is at Wine Master.';
  const col=tgt&&tgt.kind?_rKindCol(T,tgt.kind):acc, gp=g&&g.P.at&&g.P.at.need?Math.min(1,g.P.at.first/g.P.at.need):0;
  return <div data-testid="retail-next-card" style={{border:`1px solid ${_alpha(col,0.5)}`,background:`linear-gradient(120deg,${_alpha(col,0.16)},rgba(255,255,255,0.02) 70%)`,padding:'18px 20px',fontFamily:C.P,display:'flex',gap:18,alignItems:'center',flexWrap:'wrap'}}>
    <div style={{flex:'1 1 260px',minWidth:0}}>
      <div data-cap style={{..._rCaps,color:col}}>{B.nextName?`Next: ${B.nextName}`:'Up next'}</div>
      <div style={{fontSize:20,fontWeight:400,color:T.ink,marginTop:6,lineHeight:1.3}}>{tgt?tgt.title:'All done'}</div>
      {what&&<div data-testid="retail-next-what" style={{fontSize:15,color:T.ink,marginTop:6,lineHeight:1.45}}>{what}</div>}
      <div data-testid="retail-next-how" style={{fontSize:14,color:T.ink2,marginTop:6,lineHeight:1.45}}>{how}</div>
      {!unread&&g&&g.P.at&&<div aria-hidden="true" style={{height:4,background:'rgba(255,255,255,0.12)',marginTop:12,maxWidth:360}}><div style={{height:4,width:gp*100+'%',background:col,transition:'width .4s'}}/></div>}
      </div>
    {tgt&&<_RBtn primary testid="retail-train-next" onClick={()=>setAt({course:tgt.id})}>{unread?'Start':'Practice'} {_rShort(tgt)}</_RBtn>}</div>; }

/* One of the four first courses as a big ring; the one to start on is marked. */
function _RCourseRing({r,hold,size,setAt}){ const T=useTheme(), L=RetailLearn, col=r.c.kind?_rKindCol(T,r.c.kind):_rAcc(), [tip,setTip]=React.useState(null), phone=size<130;
  const go=()=>setAt({course:r.c.id}), mark=r.P.done?null:r.P.level;
  return <div data-testid={'retail-course-row-'+r.c.id} data-hold={hold?'1':undefined} role="button" tabIndex={0} aria-label={`${r.c.title}: ${r.P.name}, ${r.P.level} of 5 steps`} onClick={go} onKeyDown={e=>{ if(e.key==='Enter') go(); }}
    style={{position:'relative',display:'flex',flexDirection:'column',alignItems:'center',gap:phone?8:10,cursor:'pointer',fontFamily:C.P,padding:phone?'26px 6px 14px':'30px 10px 18px',border:`1px solid ${hold?col:_rLine}`,background:hold?`linear-gradient(180deg,${_alpha(col,0.14)},rgba(255,255,255,0.02))`:'rgba(255,255,255,0.025)',boxShadow:hold?`0 0 24px ${_alpha(col,0.18)}`:'none',minWidth:0}}>
    {hold&&<div data-pill data-testid="retail-hold" style={{position:'absolute',top:0,left:'50%',transform:'translate(-50%,-50%)',background:col,color:inkOn(col),..._rCaps,fontSize:'10px',letterSpacing:'0.08em',padding:'4px 9px',whiteSpace:'nowrap'}}>Start here</div>}
    <_RRing id={r.c.id} segs={r.steps.map(_rStepPct)} col={col} size={size} w={phone?10:12} mark={mark} testid={'retail-ring-'+r.c.id}
      tips={r.steps.map((_,i)=>_rStepLine(r,i))} onSeg={i=>setTip(t=>t===i?null:i)}>
      <div data-testid={'retail-course-level-'+r.c.id} style={{fontSize:phone?15:17,fontWeight:500,color:T.ink,lineHeight:1.15}}>{r.P.name}</div>
      <div style={{fontSize:'11px',color:T.mid,marginTop:4}}>{r.P.level} of 5 steps</div></_RRing>
    <div style={{textAlign:'center',minWidth:0}}><div data-cap style={{..._rCaps,color:col}}>{_rShort(r.c)}</div>
      {(()=>{ const [a,b]=_rStepLine(r,tip).split(' · '); return <div data-testid={'retail-step-line-'+r.c.id} style={{fontSize:phone?12:13,color:tip!=null?T.ink:T.ink2,marginTop:5,lineHeight:1.35}}><div>{a}</div>{b&&<div style={{color:tip!=null?T.ink:T.mid,marginTop:1}}>{b}</div>}</div>; })()}</div></div>; }
/* The courses that don't count towards the level yet, one line each. */
function _RCourseLine({r,setAt}){ const T=useTheme(), col=r.c.kind?_rKindCol(T,r.c.kind):_rAcc(), go=()=>setAt({course:r.c.id});
  return <div data-testid={'retail-course-row-'+r.c.id} role="button" tabIndex={0} onClick={go} onKeyDown={e=>{ if(e.key==='Enter') go(); }} style={{display:'flex',alignItems:'center',gap:12,padding:'8px 10px',cursor:'pointer',fontFamily:C.P,minWidth:0}}>
    <_RRing id={r.c.id} segs={r.steps.map(_rStepPct)} col={col} size={42} w={5}/>
    <div style={{minWidth:0}}><div style={{fontSize:15,fontWeight:500,color:T.ink,lineHeight:1.2}}>{_rShort(r.c)}</div>
      <div style={{fontSize:13,color:T.mid,marginTop:2}}><span data-testid={'retail-course-level-'+r.c.id} style={{color:T.ink2}}>{r.P.name}</span> · {r.P.level} of 5</div></div></div>; }

/* The wines the store carries, with how far this person can sell each. */
function _RWinesCard({wines,setAt,go}){ const T=useTheme(), L=useRetailLearn(), [all,setAll]=React.useState(false), S=L.summary(), vis=all?wines:wines.slice(0,8);
  return <div data-testid="retail-train-wines" style={{border:`1px solid ${_rLine}`,background:'rgba(255,255,255,0.025)'}}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:12,padding:'16px 16px 12px'}}><div style={{..._rCaps,color:T.mid}}>The wines you carry</div>{wines.length>0&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{S.learned} of {wines.length} learned</div>}</div>
    {!wines.length&&<div data-testid="retail-train-nowines" style={{padding:'0 16px 18px',fontFamily:C.P}}>
      <div style={{fontSize:15,color:T.ink2,lineHeight:1.5}}>Each wine you tick in the catalogue gets a card here: what it is, who it is for, what to eat with it, and a few questions to practice.</div>
      <div style={{marginTop:14}}><_RBtn small onClick={()=>go('catalogue',{})}>Open the catalogue</_RBtn></div></div>}
    {vis.map(w=>{ const P=L.wineProgress(w), k=RetailCatalogue.kind(w);
      return <div key={w.sku} data-testid="retail-train-wine" role="button" tabIndex={0} onClick={()=>setAt({wine:w.sku})} onKeyDown={e=>{ if(e.key==='Enter') setAt({wine:w.sku}); }} style={{display:'flex',alignItems:'center',gap:14,padding:'12px 16px',borderTop:`1px solid ${_rLine}`,cursor:'pointer',fontFamily:C.P,..._rRule(T,k)}}>
        <div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:500,color:T.ink,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{w.name}</div><div style={{fontSize:13,color:T.mid,marginTop:2}}>{L.BUCKETS[L.bucket(w)].label} · {P.right} of {P.qs} right</div></div>
        {P.done?<_RDone/>:<_RBtn small>{P.started?'Continue':'Learn it'}</_RBtn>}</div>; })}
    {wines.length>8&&<div style={{padding:'12px 16px',borderTop:`1px solid ${_rLine}`}}><_RBtn small testid="retail-train-allwines" onClick={()=>setAll(!all)}>{all?'Show fewer':`Show all ${wines.length}`}</_RBtn></div>}</div>; }

function RetailTrainTab({at,setAt,open,go}){ const T=useTheme(), acc=_rAcc(), L=useRetailLearn(), R=useRetailRange(), phone=useLayoutSize()==='phone';
  React.useEffect(()=>{ if(!L.loaded&&!L.loading) L.load(); },[]);
  if(!L.loaded) return <div data-testid="retail-train" style={{padding:'60px 0',textAlign:'center',fontFamily:C.P,fontSize:18,fontWeight:300,color:T.ink2}}>{L.error||'Opening your training…'}{L.error&&<div style={{marginTop:14}}><_RBtn onClick={()=>L.load()}>Try again</_RBtn></div>}</div>;
  const back=()=>setAt(null);
  if(at&&at.course) return <div data-testid="retail-train"><_RCourse key={at.course+(at.quiz?':q':'')} id={at.course} start={at.quiz} back={back} open={cid=>setAt({course:cid,quiz:true})}/></div>;
  if(at&&at.wine) return <div data-testid="retail-train"><_RWineLearn sku={at.wine} back={back} open={open}/></div>;
  const B=L.board(), wines=R.list().filter(x=>x.wine&&L.bucket(x.wine)).map(x=>x.wine).sort((a,b)=>L.wineProgress(a).done-L.wineProgress(b).done||a.name.localeCompare(b.name));
  const up=B.first.filter(r=>r.P.level>B.level);
  return <div data-testid="retail-train">
    <div data-testid="retail-train-head" style={{fontSize:phone?26:30,fontWeight:300,color:T.ink,fontFamily:C.P,lineHeight:1.25}}>You're {_rA(B.name)} <span data-testid="retail-train-level" style={{fontWeight:500}}>{B.name}</span>.{B.nextName&&<span style={{color:T.ink2}}> {B.nextName} is next.</span>}</div>
    {B.nextName&&<div data-testid="retail-train-meter" data-count={up.length} style={{display:'flex',alignItems:'center',gap:12,marginTop:10,fontFamily:C.P,flexWrap:'wrap'}}>
      <div aria-hidden="true" style={{display:'flex',gap:4}}>{B.first.map(r=>{ const col=r.c.kind?_rKindCol(T,r.c.kind):acc, on=r.P.level>B.level; return <div key={r.c.id} style={{width:28,height:6,background:on?col:'rgba(255,255,255,0.12)',boxShadow:on?`0 0 8px ${_alpha(col,0.5)}`:'none'}}/>; })}</div>
      <div style={{fontSize:14,color:T.ink2}}><span style={{color:T.ink,fontWeight:500}}>{up.length} of {B.first.length}</span> courses at {B.nextName}</div></div>}
    {L.error&&<div role="alert" data-testid="retail-train-error" style={{fontSize:14,fontFamily:C.P,color:'#F2B84B',marginTop:10}}>{L.error}</div>}
    <div data-testid="retail-rings" style={{display:'grid',gridTemplateColumns:phone?'repeat(2,minmax(0,1fr))':'repeat(auto-fit,minmax(200px,1fr))',gap:phone?10:12,marginTop:phone?20:24}}>
      {B.first.map(r=><_RCourseRing key={r.c.id} r={r} hold={B.gate&&B.gate.c.id===r.c.id} size={phone?112:150} setAt={setAt}/>)}</div>
    <div style={{marginTop:14}}><_RNextCard B={B} setAt={setAt}/></div>
    <div data-testid="retail-train-more" style={{border:`1px solid ${_rLine}`,background:'rgba(255,255,255,0.025)',padding:'12px 8px 8px',marginTop:14}}>
      <div data-cap style={{..._rCaps,color:T.mid,padding:'0 10px 4px'}}>Then these</div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,190px),1fr))',gap:2}}>{B.rows.filter(r=>r.c.tier!=='first').map(r=><_RCourseLine key={r.c.id} r={r} setAt={setAt}/>)}</div></div>
    <div style={{marginTop:14}}><_RTiles B={B}/></div>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,440px),1fr))',gap:16,marginTop:16,alignItems:'start'}}>
      <_RWinesCard wines={wines} setAt={setAt} go={go}/>
      <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.5,padding:'4px 2px'}}>This is your own progress, {RetailCloud.user()}, not the store's. Every question is something a customer might say.</div></div>
  </div>; }
Object.assign(window,{RetailTrainTab,RetailSellCard,useRetailLearn});
