/* Country courses and exams on Learn, and a course's own page (Courses, pwa-courses.js). */
function openCourse(country,nav,ch){ Handoff.course.set({country,ch:ch||null}); nav('course'); }

/* Learn's section: the courses that suit them first, then the exams. */
function CoursesSection({zoneLabel,nav,showPro,wines}){ const T=useTheme();
  const list=React.useMemo(()=>Courses.list(wines),[wines]), exams=Exams.list(), now=Date.now();
  const row=(key,testid,art,title,sub,right,go,i)=><div key={key} data-testid={testid} role="button" onClick={go} style={{display:'flex',alignItems:'center',gap:12,padding:'13px 0',borderTop:i?`1px solid ${T.line}`:'none',cursor:'pointer'}}>
    <div style={{width:34,textAlign:'center',flexShrink:0}}>{art}</div>
    <div style={{flex:1,minWidth:0}}><div style={{fontSize:16,fontWeight:500,color:T.ink,fontFamily:C.P}}>{title}</div><div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.4,marginTop:1}}>{sub}</div></div>
    {right||<Icon n="chevron" sz={13} col={T.mid}/>}
  </div>;
  const done=<Icon n="check" sz={16} col={T.green}/>;
  return <>
    <div style={zoneLabel}>Courses</div>
    <div data-testid="courses" style={{borderTop:`1px solid ${T.line}`,paddingTop:2,marginTop:-6}}>
      <ShowMore items={list} limit={3} render={(c,i)=>row(c.country,'course-row',<Flag country={c.country} size={24}/>,c.country,
        c.started||c.complete?`${c.done} of ${c.total} chapters done`:`${c.total} chapters${c.had?` · ${c.had} of your bottles`:''}`,c.complete?done:null,()=>openCourse(c.country,nav),i)}/>
    </div>
    <div style={zoneLabel}>Exams</div>
    <div data-testid="exams" style={{borderTop:`1px solid ${T.line}`,paddingTop:2,marginTop:-6}}>
      <ShowMore items={exams} limit={3} render={(x,i)=>row(x.id,'exam-row',x.kind==='country'?<Flag country={x.country} size={24}/>:<Icon n="trophy" sz={20} col={x.passed?T.green:T.mid}/>,x.title,
        x.passed?`Passed · best ${x.best} of ${x.n}`:x.waits>now?`Best ${x.best} of ${x.n} · try again tomorrow`:`${x.n} questions · ${Math.round(x.secs/60)} minutes${x.tries?` · best ${x.best}`:''}`,
        x.passed?done:!Entitlement.isPro()?<ProBadge/>:null,()=>{ if(!x.passed&&!Entitlement.isPro()) return showPro('exams'); Handoff.exam.set(x.id); nav('exam'); },i)}/>
    </div>
  </>;
}

function _CourseHead({title,right,back}){ const T=useTheme();
  return <div style={{padding:'14px 16px 12px',display:'flex',alignItems:'center',gap:12,flexShrink:0,borderBottom:`1px solid ${T.line}`}}>
    <div onClick={back} role="button" aria-label="Back" style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',flexShrink:0}}><Icon n="back" sz={16} col={T.ink}/></div>
    <div style={{flex:1,minWidth:0,fontSize:15,color:T.mid,fontFamily:C.P,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{title}</div>{right}
  </div>;
}

/* A course: its chapters as a path, and a chapter opened to read, ending on its questions. */
function CourseScreen({nav,back,showPro}){ const T=useTheme(), cr=T.lift(C.cr);
  const h=React.useMemo(()=>Handoff.course.get(null)||{},[]), wines=React.useMemo(()=>WineHistory.getAll(),[]);
  const country=Courses.INTRO[h.country]?h.country:Courses.list(wines)[0].country;
  const [ch,setCh]=React.useState(h.ch||null), scroll=React.useRef(null);
  React.useLayoutEffect(()=>{ if(scroll.current) scroll.current.scrollTop=0; },[ch]);
  const c=Courses.course(country,wines), pro=Entitlement.isPro(), at=ch&&c.chapters.find(x=>x.ch===ch);
  const go=x=>{ if(!x.free&&!pro) return showPro('courses'); Handoff.course.set({country,ch:x.ch}); setCh(x.ch); };
  const close=()=>{ Handoff.course.set({country,ch:null}); setCh(null); };
  const col={maxWidth:720,margin:'0 auto',padding:'0 20px 96px'}, cap={fontSize:12,fontWeight:600,fontFamily:C.P,letterSpacing:'0.12em',textTransform:'uppercase'};
  if(at){
    const parts=Courses.lesson(country,ch), mine=at.region?wines.filter(w=>Regions.resolve(w)===at.region).sort((a,b)=>(b.rating||0)-(a.rating||0)):[];
    // Reading it is done by starting its questions; then the page to come back to is the course.
    const quiz=()=>{ if(Courses.markRead(country,ch)) XPSystem.awardAndToast([{type:'article',articleKey:'course_'+Courses.key(country,ch)}]); Handoff.course.set({country,ch:null}); Handoff.quiz.set({mode:'course',country,ch}); setCh(null); nav('quiz'); };
    return <div data-testid="course-chapter" style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
      <_CourseHead title={`${country} · chapter ${at.n} of ${c.total}`} back={close}/>
      <div ref={scroll} style={{flex:1,overflowY:'auto'}}><div style={col}>
        <div style={{padding:'24px 0 6px'}}><Flag country={country} size={26}/>
          <h1 style={{margin:'10px 0 0',fontSize:32,fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.12,letterSpacing:'-0.02em'}}>{at.region||`${country} at a glance`}</h1></div>
        {mine.length>0&&<div data-testid="course-mine" style={{borderLeft:`2px solid ${cr}`,paddingLeft:14,margin:'14px 0 4px'}}>
          <div style={{...cap,color:cr}}>You've had {mine.length} from here</div>
          <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.45,marginTop:3}}>{mine.slice(0,3).map(w=>`${WineDNA.nameYear(w)}${w.rating>0?`, which you rated ${w.rating}`:''}`).join('; ')}.</div></div>}
        {parts.map((p,i)=><div key={p.head} data-testid="course-part" style={{borderTop:`1px solid ${T.line}`,marginTop:i?18:20,paddingTop:18}}>
          <h2 style={{margin:0,fontSize:22,fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.2}}>{p.head}</h2>
          {p.line&&<div style={{fontSize:17,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.4,marginTop:8}}>{p.line}</div>}
          {p.text&&<div style={{fontSize:16,color:T.ink2,fontFamily:C.P,lineHeight:1.6,marginTop:8}}>{p.text}</div>}
          {p.rows&&<div style={{marginTop:6}}>{p.rows.map((r,k)=><div key={r.a} style={{padding:'9px 0',borderTop:k?`1px solid ${T.line}`:'none',fontSize:15,fontFamily:C.P,lineHeight:1.45,color:T.mid}}><span style={{color:T.ink,fontWeight:500}}>{r.a}</span>{r.b?` · ${r.b}`:''}</div>)}</div>}
        </div>)}
        <div style={{borderTop:`1px solid ${T.line}`,marginTop:20,paddingTop:18}}>
          <div style={{fontSize:22,fontWeight:200,color:at.done?T.green:T.ink,fontFamily:C.P}}>{at.done?'You\'ve got this chapter':'Check yourself'}</div>
          <div style={{fontSize:14,color:T.mid,fontFamily:C.P,margin:'4px 0 12px'}}>{at.done?'Every question answered.':`${at.total} questions, all from this page${at.correct?` · ${at.correct} right so far`:''}.`}</div>
          <div data-testid="course-quiz" role="button" onClick={quiz} style={{display:'inline-block'}}><Btn primary>{at.done?'Practise again':'Answer the questions'}</Btn></div>
          {at.region&&<div style={{marginTop:14}}><span role="button" onClick={()=>openRegionPage(at.region,nav)} style={{fontSize:14,color:cr,fontFamily:C.P,cursor:'pointer'}}>More about {at.region} →</span></div>}
        </div>
      </div></div>
    </div>;
  }
  const exam=Exams.get1('country:'+country), openExam=()=>{ if(!pro&&!exam.passed) return showPro('exams'); Handoff.exam.set(exam.id); nav('exam'); };
  return <div data-testid="screen-course" style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
    <_CourseHead title="Country course" back={back}/>
    <div ref={scroll} style={{flex:1,overflowY:'auto'}}><div style={col}>
      <div style={{padding:'24px 0 18px'}}><Flag country={country} size={30}/>
        <h1 style={{margin:'10px 0 0',fontSize:38,fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.05,letterSpacing:'-0.02em'}}>{country}</h1>
        <div style={{fontSize:16,color:T.mid,fontFamily:C.P,lineHeight:1.45,marginTop:8}}>{c.line}</div>
        <div style={{display:'flex',alignItems:'center',gap:10,marginTop:14}}><Prog val={c.done/c.total} col={c.complete?T.green:cr} style={{flex:1}}/><span style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{c.done} of {c.total}</span></div></div>
      <div style={{borderTop:`1px solid ${T.line}`,paddingTop:18}}>
        {c.chapters.map((x,i)=>{ const next=c.next&&c.next.ch===x.ch, lock=!x.free&&!pro;
          return <PathStep key={x.ch} testid="course-step" kind={x.done?'goal':'read'} n={x.n} mark={x.done?<Icon n="check" sz={13} col={T.green}/>:null} first={next}
            label={x.done?'Done':x.correct?`${x.correct} of ${x.total} right`:next?(c.started?'Next':'Start here'):lock?'Pro':`Chapter ${x.n}`} title={x.region||'At a glance'}
            why={x.had?`You've had ${x.had} bottle${x.had===1?'':'s'} from here.`:x.region?Courses._list((KNOWLEDGE.regions[x.region].keyGrapes||[]).slice(0,3)):'The country in short, and its regions'}
            cta={x.read?'Carry on':'Read it'} onOpen={()=>go(x)}/>; })}
        <PathStep testid="course-exam" kind="goal" n="" mark={<Icon n="trophy" sz={13} col={exam.passed?T.green:T.mid}/>} last first={c.complete&&!exam.passed}
          label={exam.passed?'Passed':'The exam'} title={exam.passed?'See your certificate':`${exam.n} questions, ${Math.round(exam.secs/60)} minutes`} why={c.complete||exam.passed?'Pass it for a certificate with your name on it.':'Opens when every chapter is done.'}
          cta="Take the exam" onOpen={c.complete||exam.passed?openExam:undefined}/>
      </div>
    </div></div>
  </div>;
}
