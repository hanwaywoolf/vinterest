/* Vinterest — On-Ramp Article Screen (data-driven from data/onramp.json) */
function _loadText(path){ return _loadTextSync(path); }
function _fillTpl(tpl,vars){ let s=tpl; Object.keys(vars).forEach(k=>{ s=s.split('{{'+k+'}}').join(vars[k]??''); }); return s; }
let ON_RAMP=[];
try{ ON_RAMP=_loadJSON('data/onramp.json')||[]; }catch(e){ console.error('[Vinterest] onramp.json failed to load — the Learn tab will be missing its on-ramp articles until it is deployed.',e); }
function onRampDone(id){ return LearnProgress.onRampDone(id); }
function onRampProgress(){ return ON_RAMP.filter(a=>onRampDone(a.id)).length; }

/* The article hero lines its text up with the body below it: ReadingLayout's text column is 760px,
   and on an iPad on its side the column and its side panel together are 760 + 344. */
function _heroPad(size){ return `32px max(20px, calc((100% - ${size==='roomy'?1104:760}px) / 2)) 28px`; }
/* Side panels for reading screens on an iPad (ReadingLayout): cards of context beside the text. */
const _asideCardOf=T=>({background:T.glass,borderRadius:16,border:`1px solid ${T.line}`,padding:'14px 16px',display:'flex',flexDirection:'column',gap:8});
const _asideHead=t=><div style={{fontSize:12,fontWeight:700,color:C.mid,letterSpacing:'0.08em',textTransform:'uppercase',fontFamily:C.P}}>{t}</div>;
function _AsideWines({wines,nav,title}){ const T=useTheme(), cr=T.lift(C.cr);
  if(!wines||!wines.length) return null;
  const open=w=>{ Handoff.openWine({demo:false,wine:w,existingRating:w.rating||0}); nav('detail'); };
  return <div style={_asideCardOf(T)} data-testid="aside-wines">
    {_asideHead(title)}
    {wines.map((w,i)=><div key={(w.name||'')+i} role="button" onClick={()=>open(w)} style={{display:'flex',alignItems:'center',gap:8,paddingTop:i?8:0,borderTop:i?`1px solid ${T.line}`:'none',cursor:'pointer'}}>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:14,fontWeight:600,color:T.ink,fontFamily:C.P,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{WineDNA.nameYear(w)}</div>
        <div style={{fontSize:12,color:T.mid,fontFamily:C.P,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{[w.producer,w.region].filter(Boolean).join(' · ')}</div>
      </div>
      {w.rating>0&&<span style={{fontSize:15,fontWeight:800,color:T.lift(scoreCol(w.rating)),fontFamily:C.P}}>{w.rating}</span>}
    </div>)}
  </div>;
}
function _AsideLinks({links}){ const T=useTheme(), cr=T.lift(C.cr);
  links=(links||[]).filter(Boolean);
  if(!links.length) return null;
  return <div style={_asideCardOf(T)} data-testid="aside-links">
    {_asideHead('Go deeper')}
    {links.map(l=><div key={l.t} role="button" onClick={l.go} style={{display:'flex',alignItems:'center',gap:8,cursor:'pointer',fontSize:14,fontWeight:700,color:cr,fontFamily:C.P}}>
      {l.icon&&<Icon n={l.icon} sz={15} col={cr}/>}<span style={{flex:1}}>{l.t}</span><Icon n="chevron" sz={12} col={cr}/>
    </div>)}
  </div>;
}

/* The reading screens' shared pieces (a beginner article, a Wine Skills guide, a Written for you
   piece): the head on the page, and a numbered part: its topic, one line of what it means, the
   explanation, then what to look for. Flat between hairlines, no boxes (Carey, 28 Dec 2026). */
const _ART_CAP={fontSize:12,fontWeight:600,letterSpacing:'0.1em',textTransform:'uppercase',fontFamily:C.P};
function ArticleHead({icon='read',label,title,subtitle,wide,size,children}){ const T=useTheme(), cr=T.lift(C.cr);
  return <div data-testid="article-head" style={{padding:wide?_heroPad(size):'22px 20px 4px'}}>
    <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:12}}><Icon n={icon} sz={15} col={cr}/><span style={{..._ART_CAP,color:cr}}>{label}</span></div>
    <h1 style={{margin:0,fontSize:32,fontWeight:700,color:T.ink,fontFamily:C.P,lineHeight:1.12,letterSpacing:'-0.02em'}}>{title}</h1>
    {subtitle&&<div style={{fontSize:17,color:T.mid,fontFamily:C.P,lineHeight:1.5,marginTop:10}}>{subtitle}</div>}
    {children}
  </div>; }
function ArticleSection({n,s,innerRef,first}){ const T=useTheme(), cr=T.lift(C.cr);
  return <div ref={innerRef} data-testid="article-section" style={{padding:'26px 0 6px',marginTop:first?4:14,borderTop:`1px solid ${T.line}`,scrollMarginTop:8}}>
    <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:10}}><span style={{..._ART_CAP,color:cr}}>{String(n).padStart(2,'0')}</span><Icon n={s.iconName||'read'} sz={15} col={cr}/></div>
    <h2 style={{margin:0,fontSize:26,fontWeight:700,color:T.ink,fontFamily:C.P,lineHeight:1.15,letterSpacing:'-0.01em'}}>{s.term}</h2>
    {s.plain&&<div style={{fontSize:17,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.45,marginTop:10}}>{s.plain}</div>}
    <div style={{fontSize:17,color:T.ink2,fontFamily:C.P,lineHeight:1.7,marginTop:10}}>{s.detail}</div>
    {s.examples&&s.examples.length>0&&<div style={{marginTop:14}}>
      <div style={{..._ART_CAP,color:T.mid,marginBottom:2}}>Look for</div>
      {s.examples.map((ex,j)=><div key={j} style={{display:'flex',gap:12,alignItems:'baseline',padding:'9px 0',borderTop:j?`1px solid ${T.line}`:'none'}}>
        <span aria-hidden="true" style={{width:10,height:1,background:cr,flexShrink:0,transform:'translateY(-5px)'}}/>
        <span style={{flex:1,fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>{ex}</span>
      </div>)}
    </div>}
  </div>; }
function LearnArticleScreen({nav,back}){ const T=useTheme(), cr=T.lift(C.cr);
  const wide=useWide(), size=useLayoutSize();
  const idx=React.useMemo(()=>{ const i=parseInt(Handoff.onRampIdx.get()||'0',10); return isNaN(i)?0:Math.min(i,ON_RAMP.length-1); },[]);
  const article=ON_RAMP[idx];
  const [completed,setCompleted]=React.useState(()=>onRampDone(article.id));

  function markRead(){
    if(completed) return;
    XPSystem.awardAndToast([{type:'article',articleKey:article.id}]);
    LearnProgress.markOnRamp(article.id);
    setCompleted(true);
  }

  const nextArticle=ON_RAMP.find(a=>!onRampDone(a.id)&&a.id!==article.id);

  // Marking it read makes the box taller (Nice work, Back to Learn, Next read): bring the whole box into view, as the
  // Written for you article does, or its buttons sit under the navigation (Carey, 27 Dec 2026).
  const doneRef=React.useRef(null), wasDone=React.useRef(completed);
  React.useEffect(()=>{ const el=doneRef.current; if(completed&&!wasDone.current&&el&&el.scrollIntoView) el.scrollIntoView({block:'end',behavior:_reducedMotion()?'auto':'smooth'}); wasDone.current=completed; },[completed]);
  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
      {/* Header */}
      <div style={{background:`radial-gradient(ellipse at 50% -20%, ${_alpha(cr,T.dark?0.42:0.14)}, transparent 70%) ${T.dark?T.bg:C.white}`,padding:'14px 20px',display:'flex',alignItems:'center',gap:12,borderBottom:`1px solid ${T.line}`,flexShrink:0}}>
        <div onClick={back} style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}>
          <Icon n="back" sz={16} col={T.ink}/>
        </div>
        <div style={{flex:1}}>
          <div style={{fontSize:15,color:T.mid,fontFamily:C.P,fontWeight:500}}>Start here · {article.readTime}</div>
        </div>
        {completed&&<span style={{fontSize:15,fontWeight:700,color:T.green,fontFamily:C.P}}>✓ +50 XP</span>}
      </div>

      <div style={{flex:1,overflowY:'auto'}}>
        <ArticleHead icon="book" label={`Start here · ${idx+1} of ${ON_RAMP.length} · ${article.readTime}`} title={article.title} subtitle={article.subtitle} wide={wide} size={size}/>

        {/* Sections: on an iPad in a reading column, with the beginner series beside it */}
        <div style={{padding:'8px 20px 16px',display:'flex',flexDirection:'column'}}>
          <ReadingLayout aside={wide?<>
            <div style={_asideCardOf(T)} data-testid="aside-series">
              {_asideHead(`Beginner articles · ${ON_RAMP.filter(a=>onRampDone(a.id)).length} of ${ON_RAMP.length} read`)}
              {ON_RAMP.map((a,i)=><div key={a.id} role="button" onClick={()=>{ if(i===idx) return; Handoff.onRampIdx.set(String(i)); nav('article'); }} style={{display:'flex',alignItems:'center',gap:8,cursor:i===idx?'default':'pointer'}}>
                <Icon n={onRampDone(a.id)?'check':'book'} sz={14} col={onRampDone(a.id)?T.green:i===idx?cr:T.mid}/>
                <span style={{flex:1,fontSize:14,fontWeight:i===idx?800:500,color:i===idx?T.ink:T.ink2,fontFamily:C.P,lineHeight:1.35}}>{a.title}</span>
                <span style={{fontSize:12,color:T.mid,fontFamily:C.P,whiteSpace:'nowrap'}}>{a.readTime}</span>
              </div>)}
            </div>
            <div style={_asideCardOf(T)}>{_asideHead('Why read these')}<div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>Each one takes a couple of minutes and explains one thing wine people take for granted. Finish the first and your Written for you shelf opens.</div></div>
          </>:null}>
          {article.sections.map((x,i)=><ArticleSection key={i} n={i+1} s={x} first={i===0}/>)}

          {/* Completion CTA */}
          <div ref={doneRef} data-testid="onramp-done" style={{scrollMarginBottom:16,padding:'24px 0 8px',marginTop:14,borderTop:`1px solid ${T.line}`,borderLeft:completed?`3px solid ${T.green}`:'none',paddingLeft:completed?14:0}}>
            {completed?(
              <>
                <div style={{fontSize:'30px',fontWeight:200,color:T.green,fontFamily:C.P,lineHeight:1.1}}>Nice work!</div>
                <div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.5,margin:'6px 0 14px'}}>{nextArticle?'+50 XP. On to the next one whenever you\'re ready.':'+50 XP. That\'s the whole series: your shelf takes it from here.'}</div>
                {nextArticle&&<div style={{margin:'0 0 14px'}}><div style={{..._ART_CAP,color:T.mid,marginBottom:4}}>Up next</div><div style={{fontSize:17,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.3}}>{nextArticle.title}</div><div style={{fontSize:14,color:T.mid,fontFamily:C.P,marginTop:2}}>{nextArticle.readTime}</div></div>}
                <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
                  {nextArticle&&<Btn primary onClick={()=>{Handoff.onRampIdx.set(String(ON_RAMP.indexOf(nextArticle)));nav('article');}}>Next read</Btn>}
                  <Btn onClick={()=>nav('learn')}>Back to Learn</Btn>
                </div>
              </>
            ):(
              <>
                <div style={{fontSize:'26px',fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.15}}>Finished reading?</div>
                <div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.5,margin:'6px 0 14px'}}>Mark it read to earn 50 XP.</div>
                <Btn primary onClick={markRead}>Mark as Read · +50 XP</Btn>
              </>
            )}
          </div>
          </ReadingLayout>
          <div style={{height:16}}/>
        </div>
      </div>
    </div>
  );
}

Object.assign(window,{LearnArticleScreen});

/* ── WINE SKILLS GUIDE ──
   A fixed guide (Guides, pwa-guides.js): a line from the reader's own wines, the sections, then
   three questions and something to try. Read + every question right = finished. */
function GuideScreen({nav,back,showPro}){ const T=useTheme(), cr=T.lift(C.cr);
  const wide=useWide(), size=useLayoutSize();
  const guide=React.useMemo(()=>Guides.byId(Handoff.guide.get()||''),[]);
  const [read,setRead]=React.useState(()=>!!guide&&Guides.isRead(guide.id));
  const personal=React.useMemo(()=>guide?Guides.personal(guide):null,[guide&&guide.id]);
  if(!guide) return(
    <div style={{flex:1,display:'flex',alignItems:'center',justifyContent:'center',padding:32}}>
      <span style={{fontSize:16,color:T.mid,fontFamily:C.P}}>Guide not found.</span>
    </div>
  );
  const p=Guides.progress(guide.id), passed=p.total>0&&p.correct===p.total;
  function markRead(){ if(read) return; Guides.markRead(guide.id); XPSystem.awardAndToast([{type:'article',articleKey:'guide_'+guide.id}]); setRead(true); }
  function check(){ markRead(); Handoff.quiz.set({mode:'guide',guideId:guide.id}); nav('quiz'); }
  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
      <div style={{background:`radial-gradient(ellipse at 50% -20%, ${_alpha(cr,T.dark?0.42:0.14)}, transparent 70%) ${T.dark?T.bg:C.white}`,padding:'14px 20px',display:'flex',alignItems:'center',gap:12,borderBottom:`1px solid ${T.line}`,flexShrink:0}}>
        <div onClick={back} style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}><Icon n="back" sz={16} col={T.ink}/></div>
        <div style={{flex:1,fontSize:15,color:T.mid,fontFamily:C.P,fontWeight:500}}>Wine Skills · {Guides.group(guide.group).label} · {guide.readTime}</div>
        {read&&passed&&<span style={{fontSize:15,fontWeight:700,color:T.green,fontFamily:C.P}}>✓ Done</span>}
      </div>
      <div style={{flex:1,overflowY:'auto'}}>
        <ArticleHead icon="bolt" label={`Wine Skills · ${Guides.group(guide.group).label} · ${guide.readTime}`} title={guide.title} subtitle={guide.subtitle} wide={wide} size={size}/>
        <div style={{padding:'8px 20px 16px',display:'flex',flexDirection:'column'}}>
          <ReadingLayout aside={wide?<>
            {personal&&<div style={{padding:'12px 14px',borderRadius:14,background:T.crSoft,border:`1px solid ${_alpha(cr,0.4)}`}}>
            <div style={{fontSize:12,fontWeight:700,color:cr,fontFamily:C.P,textTransform:'uppercase',letterSpacing:'0.06em',marginBottom:3}}>For you</div>
            <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.55}}>{personal}</div>
          </div>}
          <div style={{background:passed?T.greenBg:T.crSoft,borderRadius:16,padding:'16px',border:`1px solid ${passed?T.green+'30':_alpha(cr,0.4)}`,display:'flex',flexDirection:'column',gap:10}}>
            <div style={{fontSize:17,fontWeight:700,color:passed?T.green:cr,fontFamily:C.P}}>{passed?'You\'ve got this one':'Check yourself'}</div>
            <div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>{passed?'Every question answered. It counts towards your Mastery.':`${p.total} quick questions on this guide${p.correct?` · ${p.correct}/${p.total} answered so far`:''}. Reading it and passing them counts towards your Mastery.`}</div>
            <Btn primary full onClick={check}>{passed?'Practise again':'Answer the questions'}</Btn>
            {!read&&<Btn full onClick={markRead}>Mark as read · +50 XP</Btn>}
          </div>
          {guide.tryIt&&<div role="button" onClick={()=>{ markRead(); Guides.openTry(guide.tryIt,nav,showPro); }} style={{padding:'12px 14px',borderRadius:14,background:T.glass,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',gap:10,cursor:'pointer'}}>
            <Icon n="bolt" sz={18} col={cr}/>
            <span style={{flex:1,fontSize:15,fontWeight:700,color:T.ink,fontFamily:C.P}}>Try it: {guide.tryIt.label}</span>
            <Icon n="chevron" sz={13} col={T.mid}/>
          </div>}
          </>:null}>
          {!wide&&personal&&<div data-testid="guide-for-you" style={{borderLeft:`2px solid ${cr}`,paddingLeft:14,margin:'10px 0 6px'}}>
            <div style={{..._ART_CAP,color:cr,marginBottom:4}}>For you</div>
            <div style={{fontSize:18,fontWeight:300,color:T.ink,fontFamily:C.P,lineHeight:1.45}}>{personal}</div>
          </div>}
          {guide.sections.map((sec,i)=><ArticleSection key={i} n={i+1} s={sec}/>)}
          {!wide&&<>
          <div data-testid="guide-check" style={{padding:'24px 0 8px',marginTop:14,borderTop:`1px solid ${T.line}`,borderLeft:passed?`3px solid ${T.green}`:'none',paddingLeft:passed?14:0}}>
            <div style={{fontSize:'26px',fontWeight:200,color:passed?T.green:T.ink,fontFamily:C.P,lineHeight:1.15}}>{passed?'You\'ve got this one':'Check yourself'}</div>
            <div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.5,margin:'6px 0 14px'}}>{passed?'Every question answered. It counts towards your Mastery.':`${p.total} quick questions on this guide${p.correct?` · ${p.correct}/${p.total} answered so far`:''}. Reading it and passing them counts towards your Mastery.`}</div>
            <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
              <Btn primary onClick={check}>{passed?'Practise again':'Answer the questions'}</Btn>
              {!read&&<Btn onClick={markRead}>Mark as read · +50 XP</Btn>}
            </div>
          </div>
          {guide.tryIt&&<div role="button" onClick={()=>{ markRead(); Guides.openTry(guide.tryIt,nav,showPro); }} style={{padding:'16px 0',marginTop:14,borderTop:`1px solid ${T.line}`,borderBottom:`1px solid ${T.line}`,display:'flex',alignItems:'center',gap:12,cursor:'pointer'}}>
            <Icon n="bolt" sz={16} col={cr}/>
            <div style={{flex:1}}><div style={{..._ART_CAP,color:cr,marginBottom:2}}>Try it</div><div style={{fontSize:16,fontWeight:500,color:T.ink,fontFamily:C.P}}>{guide.tryIt.label}</div></div>
            <span style={{color:T.mid}}>→</span>
          </div>}
          </>}
          </ReadingLayout>
          <div style={{height:16}}/>
        </div>
      </div>
    </div>
  );
}

Object.assign(window,{GuideScreen});

/* ── GENERATED ARTICLE SCREEN ── */
const GEN_ARTICLE_SECS=25; // about how long an article takes to write, until this phone has timed one
function GenArticleScreen({nav,back,showPro}){ const T=useTheme(), cr=T.lift(C.cr);
  const wide=useWide(), size=useLayoutSize();
  const stub=React.useMemo(()=>{
    try{ return Handoff.genArticle.get(); }catch(e){ return null; }
  },[]);

  const cacheKey=stub?`vinterest_gen_article_${stub.id}_content`:null;

  const [completed,setCompleted]=React.useState(()=>!!stub&&LearnProgress.articleDone(stub.id));
  // Cached as {sections, forYou}; articles written before forYou existed are a bare array.
  const [cached,setCached]=React.useState(()=>{
    if(!cacheKey) return null;
    // v2: articles written by the first personal brief (a forYou line, no v) could pull in a
    // different wine type than the piece's, so they're rewritten once.
    const c=Cache.get(cacheKey,null); return Array.isArray(c)?{sections:c}:c&&c.forYou&&!c.v?null:c;
  });
  const sections=cached&&cached.sections;
  const because=React.useMemo(()=>stub?ContentEngine.because(stub):null,[stub&&stub.id]);
  const ctx=React.useMemo(()=>stub?ContentEngine.context(stub):{bottles:[]},[stub&&stub.id]);
  const [generating,setGenerating]=React.useState(false);
  const [failed,setFailed]=React.useState(false), [tries,setTries]=React.useState(0);
  // How long an article takes on this phone, from the last ones written (the wait's bar and time left).
  const waitSecs=React.useMemo(()=>{ const v=Number(Cache.get('vinterest_article_secs',0)); return v>5&&v<180?v:GEN_ARTICLE_SECS; },[]);

  React.useEffect(()=>{
    if(!stub||sections||generating) return;
    setGenerating(true); setFailed(false);
    const began=Date.now();
    const wines=WineHistory.getAll();
    const types=[...new Set(wines.map(w=>(w.type||'red').toLowerCase()))].join(', ');
    const regions=[...new Set(wines.map(w=>WineDNA.region(w)||w.country).filter(Boolean))].slice(0,5).join(', ');
    const grapes=[...new Set(wines.flatMap(w=>w.grapes||[]).filter(Boolean))].slice(0,6).join(', ');
    const prompt=_fillTpl(_loadText('prompts/gen-article.txt'),{depth:UserPrefs.depthLine(),types,regions,grapes,reader:ContentEngine.readerBrief(stub,wines),because:ContentEngine.because(stub,wines),title:stub.title,brief:stub.brief||'Write a clear, specific educational piece on the title above.',facts:stub.facts||'No specific retrieved facts — keep claims general and hedge appropriately.'});

    window.claude.complete({purpose:'learn_article',messages:[{role:'user',content:prompt}]})
      .then(text=>{
        try{
          let clean=text.replace(/```json|```/g,'').trim();
          const s=clean.indexOf('{'),e=clean.lastIndexOf('}');
          if(s>=0&&e>s) clean=clean.slice(s,e+1);
          const parsed=JSON.parse(clean);
          const out={v:2,sections:(parsed.sections||[]).filter(x=>x&&x.term&&x.detail),forYou:typeof parsed.forYou==='string'?parsed.forYou:null,
            remember:Array.isArray(parsed.remember)?parsed.remember.filter(x=>typeof x==='string'&&x.trim()).slice(0,3):[]};
          if(!out.sections.length) throw new Error('empty');
          Cache.set(cacheKey,out);
          const took=(Date.now()-began)/1000, was=Number(Cache.get('vinterest_article_secs',0));
          Cache.set('vinterest_article_secs',Math.round(was>5?was*0.5+took*0.5:took));
          setCached(out);
        }catch(err){ setFailed(true); }
      })
      .catch(()=>setFailed(true))
      .finally(()=>setGenerating(false));
  },[stub?.id,tries]);
  const becauseWine=React.useMemo(()=>{ try{ return stub?ContentEngine.becauseWine(stub):null; }catch(e){ return null; } },[stub&&stub.id]);
  const secRefs=React.useRef([]);
  const links=[ctx.grape&&{t:`${ctx.grape}: the grape's page`,icon:'grape',go:()=>openGrapePage(ctx.grape,nav)},
    ctx.region&&{t:`${ctx.region}: the region's page`,icon:'map',go:()=>openRegionPage(ctx.region,nav)},
    ctx.grape&&{t:`Take the ${ctx.grape} quiz`,icon:'trophy',go:()=>_openLearn({kind:'grape',grape:ctx.grape},nav,showPro||(()=>{}))},
    ctx.region&&{t:`Take the ${ctx.region} quiz`,icon:'trophy',go:()=>_openLearn({kind:'region',region:ctx.region},nav,showPro||(()=>{}))}].filter(Boolean);
  const capS={fontSize:12,fontWeight:600,letterSpacing:'0.1em',textTransform:'uppercase',fontFamily:C.P};

  function markRead(){
    if(completed||!stub) return;
    XPSystem.awardAndToast([{type:'article',articleKey:stub.id}]);
    LearnProgress.markArticle(stub.id);
    setCompleted(true);
  }
  // Marking it read grows the box and pushed the Reading List button under the nav: bring it up.
  const ctaRef=React.useRef(null);
  // Only as it's marked read: one already read opens at its top.
  const wasDone=React.useRef(completed);
  React.useEffect(()=>{ const el=ctaRef.current; if(completed&&!wasDone.current&&el&&el.scrollIntoView) el.scrollIntoView({block:'end',behavior:_reducedMotion()?'auto':'smooth'}); wasDone.current=completed; },[completed]);

  const forYou=(cached&&stub&&ContentEngine.forYouLine(stub,cached.forYou))||'Every wine has its story, but this article is written just for you.';
  if(!stub) return(
    <div style={{flex:1,display:'flex',alignItems:'center',justifyContent:'center',padding:32}}>
      <span style={{fontSize:16,color:T.mid,fontFamily:C.P}}>Article not found.</span>
    </div>
  );

  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
      {/* Header */}
      <div style={{background:`radial-gradient(ellipse at 50% -20%, ${_alpha(cr,T.dark?0.42:0.14)}, transparent 70%) ${T.dark?T.bg:C.white}`,padding:'14px 20px',display:'flex',alignItems:'center',gap:12,borderBottom:`1px solid ${T.line}`,flexShrink:0}}>
        <div onClick={back} style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer'}}>
          <Icon n="back" sz={16} col={T.ink}/>
        </div>
        <div style={{flex:1}}>
          <div style={{fontSize:15,color:T.mid,fontFamily:C.P,fontWeight:500}}>Written for you · {stub.readTime}</div>
        </div>
        {completed&&<span style={{fontSize:15,fontWeight:700,color:T.green,fontFamily:C.P}}>✓ +50 XP</span>}
      </div>

      <div style={{flex:1,overflowY:'auto'}}>
        {/* The head stands on the page: what it is, its title, and the bottle it was written from. */}
        <div data-testid="article-head" style={{padding:wide?_heroPad(size):'22px 20px 4px'}}>
          <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:12}}>
            <Icon n={stub.iconName||'read'} sz={15} col={cr}/>
            <span style={{...capS,color:cr}}>{Headlines.subject(stub.slots)||'Written for you'} · {stub.readTime}</span>
          </div>
          <h1 style={{margin:0,fontSize:32,fontWeight:700,color:T.ink,fontFamily:C.P,lineHeight:1.12,letterSpacing:'-0.02em'}}>{stub.title}</h1>
          <div style={{fontSize:17,color:T.mid,fontFamily:C.P,lineHeight:1.5,marginTop:10}}>{stub.subtitle}</div>
          {because&&<div data-testid="article-because" style={{display:'flex',alignItems:'center',gap:12,marginTop:18,paddingTop:14,borderTop:`1px solid ${T.line}`}}>
            {becauseWine&&becauseWine.rating>0&&<RatingDot n={becauseWine.rating} size={40}/>}
            <div style={{fontSize:15,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.4}}>{because}.</div>
          </div>}
        </div>

        <div style={{padding:'8px 20px 16px',display:'flex',flexDirection:'column'}}>
          {/* On an iPad: why it's for them, their bottles it draws on and where to go deeper, beside the text. */}
          <ReadingLayout aside={wide?<>
            <div style={{..._asideCardOf(T),background:T.crSoft,border:`1px solid ${_alpha(cr,0.4)}`}} data-testid="aside-why">{_asideHead('Why this is for you')}<div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.55}}>{forYou}</div></div>
            <_AsideWines wines={ctx.bottles} nav={nav} title="Your bottles in this piece"/>
            <_AsideLinks links={links}/>
          </>:null}>
          {/* What it will help them notice, as the piece's opening line. */}
          {!wide&&sections&&<div data-testid="article-lede" style={{borderLeft:`2px solid ${cr}`,paddingLeft:14,margin:'10px 0 6px',fontSize:19,fontWeight:300,color:T.ink,fontFamily:C.P,lineHeight:1.45}}>{forYou}</div>}

          {/* The wait: how far along it is and about how long is left, with something to read. */}
          {generating&&<div style={{padding:'26px 0 20px',borderTop:`1px solid ${T.line}`,marginTop:10}}>
            <WritingWait slim title="Writing your article…" secs={waitSecs} wine={becauseWine}/>
          </div>}
          {failed&&!generating&&!sections&&<div data-testid="article-error" style={{padding:'22px 0',borderTop:`1px solid ${T.line}`,marginTop:10}}>
            <div style={{fontSize:19,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.3}}>We couldn't write this one just now.</div>
            <div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.5,margin:'6px 0 14px'}}>Check your connection and try again. Nothing was lost.</div>
            <Btn primary onClick={()=>setTries(n=>n+1)}>Try again</Btn>
          </div>}

          {/* In this piece: its parts, each a tap to that part. */}
          {sections&&sections.length>1&&<div data-testid="article-contents" style={{margin:'16px 0 4px'}}>
            <div style={{...capS,color:T.mid,marginBottom:6}}>In this piece</div>
            {sections.map((x,k)=><div key={k} role="button" onClick={()=>{ const el=secRefs.current[k]; if(el&&el.scrollIntoView) el.scrollIntoView({block:'start',behavior:_reducedMotion()?'auto':'smooth'}); }}
              style={{display:'flex',gap:12,alignItems:'baseline',padding:'9px 0',borderTop:`1px solid ${T.line}`,cursor:'pointer'}}>
              <span style={{...capS,color:cr,width:22,flexShrink:0}}>{String(k+1).padStart(2,'0')}</span>
              <span style={{flex:1,fontSize:15,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.35}}>{x.term}</span>
            </div>)}
          </div>}

          {/* The parts: a number, the topic, one line of what it means, the explanation, then what to look for. */}
          {sections&&sections.map((x,k)=>(
            <div key={k} ref={el=>{ secRefs.current[k]=el; }} data-testid="article-section" style={{padding:'26px 0 6px',marginTop:14,borderTop:`1px solid ${T.line}`,scrollMarginTop:8}}>
              <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:10}}>
                <span style={{...capS,color:cr}}>{String(k+1).padStart(2,'0')}</span>
                <Icon n={x.iconName||'read'} sz={15} col={cr}/>
              </div>
              <h2 style={{margin:0,fontSize:26,fontWeight:700,color:T.ink,fontFamily:C.P,lineHeight:1.15,letterSpacing:'-0.01em'}}>{x.term}</h2>
              {x.plain&&<div style={{fontSize:17,fontWeight:500,color:T.ink,fontFamily:C.P,lineHeight:1.45,marginTop:10}}>{x.plain}</div>}
              <div style={{fontSize:17,color:T.ink2,fontFamily:C.P,lineHeight:1.7,marginTop:10}}>{x.detail}</div>
              {x.examples&&x.examples.length>0&&<div style={{marginTop:14}}>
                <div style={{...capS,color:T.mid,marginBottom:2}}>Look for</div>
                {x.examples.map((ex,j)=><div key={j} style={{display:'flex',gap:12,alignItems:'baseline',padding:'9px 0',borderTop:j?`1px solid ${T.line}`:'none'}}>
                  <span aria-hidden="true" style={{width:10,height:1,background:cr,flexShrink:0,transform:'translateY(-5px)'}}/>
                  <span style={{flex:1,fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>{ex}</span>
                </div>)}
              </div>}
            </div>
          ))}

          {/* What to take away, in three lines. */}
          {sections&&cached.remember&&cached.remember.length>0&&<div data-testid="article-remember" style={{padding:'24px 0 6px',marginTop:14,borderTop:`1px solid ${T.line}`}}>
            <div style={{...capS,color:cr,marginBottom:6}}>Remember</div>
            {cached.remember.map((r,k)=><div key={k} style={{display:'flex',gap:14,alignItems:'baseline',padding:'10px 0',borderTop:k?`1px solid ${T.line}`:'none'}}>
              <span style={{fontSize:'24px',fontWeight:200,color:cr,fontFamily:C.P,lineHeight:1,width:18,flexShrink:0}}>{k+1}</span>
              <span style={{flex:1,fontSize:17,color:T.ink,fontFamily:C.P,lineHeight:1.45}}>{r}</span>
            </div>)}
          </div>}

          {/* Done: mark it read, then where to go from here. */}
          {sections&&(
            <div ref={ctaRef} data-testid="article-done" style={{scrollMarginBottom:72,padding:'24px 0 8px',marginTop:14,borderTop:`1px solid ${T.line}`,borderLeft:completed?`3px solid ${T.green}`:'none',paddingLeft:completed?14:0}}>
              {completed?(
                <>
                  <div style={{fontSize:'30px',fontWeight:200,color:T.green,fontFamily:C.P,lineHeight:1.1}}>Article complete!</div>
                  <div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.5,margin:'6px 0 12px'}}>+50 XP. It's in Your library on Learn whenever you want it again.</div>
                  {!wide&&links.length>0&&<div data-testid="article-next" style={{marginBottom:14}}>
                    <div style={{...capS,color:T.mid,marginBottom:2}}>Next from here</div>
                    {links.map((l,k)=><div key={k} role="button" onClick={l.go} style={{display:'flex',alignItems:'center',gap:12,padding:'11px 0',borderTop:k?`1px solid ${T.line}`:'none',cursor:'pointer'}}>
                      <Icon n={l.icon} sz={16} col={cr}/>
                      <span style={{flex:1,fontSize:15,fontWeight:500,color:T.ink,fontFamily:C.P}}>{l.t}</span>
                      <span style={{color:T.mid}}>→</span>
                    </div>)}
                  </div>}
                  <Btn primary onClick={()=>nav('learn')}>Reading List</Btn>
                </>
              ):(
                <>
                  <div style={{fontSize:'26px',fontWeight:200,color:T.ink,fontFamily:C.P,lineHeight:1.15}}>Finished reading?</div>
                  <div style={{fontSize:15,color:T.mid,fontFamily:C.P,lineHeight:1.5,margin:'6px 0 14px'}}>Mark it read to earn 50 XP and move it to your library.</div>
                  <Btn primary onClick={markRead}>Mark as Read · +50 XP</Btn>
                </>
              )}
            </div>
          )}
          </ReadingLayout>
          <div style={{height:16}}/>
        </div>
      </div>
    </div>
  );
}

Object.assign(window,{LearnArticleScreen,GenArticleScreen});

/* ── A grape's own page ──
   Opened from Mastery's grape bunches. An annotated ink-and-wash sketch of the grape's bunch
   (pwa-sketch.jsx; its berry size, how tight the bunch is and what stands out, from
   data/knowledge.json's `look`), where they stand with it and the next step, then what it
   tastes like, where it comes from and grows, the wines made from it, and how climate,
   winemaking, food and age change it (GrapeInfo in pwa-grape-learning.js). */
const _SKIN_LABEL={red:'Red-skinned',white:'White-skinned',pink:'Pink-skinned'};
function _wrapWords(text,max){ const out=[]; let line=''; String(text).split(' ').forEach(w=>{ if((line+' '+w).trim().length>max&&line){ out.push(line); line=w; } else line=(line+' '+w).trim(); }); if(line) out.push(line); return out; }
/* `notes` replaces the callouts (the reveal writes two: skin and bunch); `ink` is the pen's colour
   (a light one on the reveal's dark stage, where it's drawn straight onto the background); `animate` draws it in:
   the berries pop in one by one, then each arrow draws and its words appear (the reveal's
   rv-pop, rv-draw and rv-in classes; on the grape page it stands still). */
function GrapeSketch({info,notes:givenNotes,animate=false,ink=SKETCH_INK}){
  const {n,fill}=GrapeInfo.sketch(info.look);
  const L=KnowledgeMap.bunchSlots(n,{fill,seed:info.name});
  const W=340, H=260, BW=150, TOP=46;
  const k=Math.min(BW/L.w,(H-TOP-14)/L.h), xs=L.slots.map(p=>p.x), x0=20+BW/2-(Math.max(...xs)+Math.min(...xs))/2*k;
  const rnd=KnowledgeMap._rng('look'+info.name);
  const berries=[...L.slots].map((p,i)=>({...p,i,green:info.look.uneven&&rnd()<0.35,ripe:rnd()<0.3})).sort((a,b)=>a.y-b.y);
  const wash=b=>b.green?SKETCH_WASH.green:info.look.russet&&b.i%2?SKETCH_WASH.russet:null;
  const notes=givenNotes||[_SKIN_LABEL[info.skin],...(info.look.notes||[])].slice(0,4);
  const berryDelay=i=>animate?{animationDelay:`${(0.2+i*0.07).toFixed(2)}s`}:undefined, noteAt=i=>0.4+berries.length*0.07+i*0.9;
  const ys=notes.map((_,i)=>TOP+18+i*((H-TOP-30)/Math.max(1,notes.length)));
  const edge=y=>{ const near=L.slots.filter(p=>Math.abs(TOP+k+p.y*k-y)<k*1.4); const p=near.length?near.reduce((a,b)=>b.x>a.x?b:a):L.slots[0]; return [x0+p.x*k+k*0.9,TOP+k+p.y*k]; };
  return(
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Sketch of ${info.name}: ${notes.join('; ')}.`} data-testid="grape-sketch" style={{display:'block',maxWidth:460,margin:'0 auto',overflow:'visible'}}>
      <SketchVine x={x0} y={TOP-k*0.2} s={1.5} leafRed={info.look.leaf==='red'} ink={ink}/>
      {berries.map((b,j)=><g key={b.i} transform={`translate(${(x0+b.x*k).toFixed(1)} ${(TOP+k+b.y*k).toFixed(1)})`}>
        <g className={animate?'rv-pop':undefined} style={berryDelay(j)}><g transform={`scale(${k.toFixed(2)})`}>
          <SketchBerry seed={info.name+b.i} skin={info.skin} state={b.ripe?'ripe':'grow'} wash={wash(b)} ink={ink}/>
        </g></g>
      </g>)}
      {notes.map((t,i)=>{ const [ex,ey]=edge(ys[i]), tx=196, lines=_wrapWords(t,22);
        return <g key={i}>
          <path d={`M${tx-6} ${ys[i]-4} Q ${(tx+ex)/2} ${ys[i]-10} ${ex+2} ${ey}`} fill="none" stroke={ink} strokeWidth="0.8" opacity="0.7" pathLength="1" className={animate?'rv-draw':undefined} style={animate?{animationDelay:`${noteAt(i)}s`}:undefined}/>
          <circle cx={ex+2} cy={ey} r="1.6" fill={ink} className={animate?'rv-in':undefined} style={animate?{animationDelay:`${noteAt(i)+0.5}s`}:undefined}/>
          <text x={tx} y={ys[i]} className={animate?'rv-in':undefined} style={{fontSize:'12px',fill:ink,fontFamily:C.P,...(animate?{animationDelay:`${noteAt(i)+0.2}s`}:{})}}>
            {lines.map((l,j)=><tspan key={j} x={tx} dy={j?15:0}>{l}</tspan>)}
          </text>
        </g>; })}
    </svg>
  );
}
function GrapeScreen({nav,back,showPro}){ const T=useTheme(), cr=T.lift(C.cr);
  const name=Handoff.grapePage.get();
  const info=React.useMemo(()=>name?GrapeInfo.get(name):null,[name]);
  const card=flatOf(T);
  const head=t=><div style={{fontSize:13,fontWeight:600,color:T.mid,letterSpacing:'0.08em',textTransform:'uppercase',fontFamily:C.P,marginTop:4}}>{t}</div>;
  const para=t=><div style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.55}}>{t}</div>;
  if(!info) return <div style={{flex:1,padding:24,fontFamily:C.P,color:T.mid}}>That grape isn't in the guide yet. <span role="button" onClick={back} style={{color:cr,fontWeight:700,cursor:'pointer'}}>Back</span></div>;
  const ms=info.mastery;
  const act=()=>{
    if(ms.state==='open') return _openLearn({kind:'grape',grape:info.name},nav,showPro);
    if(ms.state==='held') return showPro('grape-library');
    if(!Entitlement.isPro()) return;
    GrapeUnlocks.unlockManual(info.name); _openLearn({kind:'grape',grape:info.name},nav,showPro);
  };
  const actLabel=ms.state==='open'?(ms.fading?`Refresh the ${info.name} quiz`:ms.score>=100?null:`Take the ${info.name} quiz`):ms.state==='held'?'Unlock with Pro':!Entitlement.isPro()?null:`Unlock and take the quiz`;
  const openMine=w=>{ Handoff.openWine({demo:false,wine:w,existingRating:w.rating||0}); nav('detail'); };
  const rows=[['Climate',info.climate],['In the winery',info.winemaking],['With food',info.food],['Ageing',info.ageing],['Often compared with',info.lookalike],['In blends',info.blends]].filter(r=>r[1]);
  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
      <div style={{background:`radial-gradient(ellipse at 50% -20%, ${_alpha(cr,T.dark?0.42:0.14)}, transparent 70%) ${T.dark?T.bg:C.white}`,padding:'14px 20px',display:'flex',alignItems:'center',gap:12,borderBottom:`1px solid ${T.line}`,flexShrink:0}}>
        <div role="button" aria-label="Back" onClick={back} style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',flexShrink:0}}><Icon n="back" sz={16} col={T.ink}/></div>
        <div style={{minWidth:0}}>
          <div style={{fontSize:20,fontWeight:800,color:T.ink,fontFamily:C.P,letterSpacing:'-0.4px'}}>{info.name}</div>
          <div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{_SKIN_LABEL[info.skin]} grape{info.type==='fortified'?' · best known in Port':info.type==='dessert'?' · famous for sweet wines':''}</div>
        </div>
      </div>
      <div style={{flex:1,overflowY:'auto',padding:'16px 20px',display:'flex',flexDirection:'column',gap:12}}>
        <div style={{...card,background:T.dark?T.soft:'#FBF8F3',padding:'10px 10px 6px'}}><GrapeSketch info={info} ink={T.dark?'rgba(255,255,255,0.88)':SKETCH_INK}/></div>

        <div style={card} data-testid="grape-progress">
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline'}}>
            <span style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P}}>{ms.state==='open'?`${ms.level} · ${ms.score}%`:ms.state==='held'?'Unlocked, kept for Pro':'Not unlocked yet'}<RiseTag n={ms.rise} style={{marginLeft:8,fontSize:13}}/></span>
            {ms.fading>0&&<span style={{fontSize:13,fontWeight:600,color:T.amber,fontFamily:C.P}}>{ms.fading} answer{ms.fading===1?'':'s'} fading</span>}
          </div>
          {ms.state==='open'&&<MasteryBar score={ms.score} col={grapeTypeColor(info.name)}/>}
          {info.mine.count>0&&<div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>
            You've had {info.mine.count===1?'one bottle':`${info.mine.count} bottles`} of it{info.mine.best?`; your best was ${info.mine.best.name} (${info.mine.best.rating})`:''}.
          </div>}
          {ms.state==='locked'&&!actLabel&&<div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.5}}>The next bottle of it you scan unlocks its quiz.</div>}
          {actLabel&&<div role="button" onClick={act} style={{fontSize:14,fontWeight:700,color:cr,fontFamily:C.P,cursor:'pointer'}}>{actLabel} →</div>}
        </div>

        {head('What it tastes like')}
        <div style={{...card,gap:12}}><FlavourSketches text={info.profile}/>{para(info.profile+'.')}</div>

        {head('Where it comes from')}
        <div style={card}>
          {para(info.origin+'.')}
          {info.aka&&<div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.5}}>{info.aka}.</div>}
        </div>

        {head('Where it grows')}
        <div style={{...card,flexDirection:'row',flexWrap:'wrap',gap:6}}>
          {[...new Set([...(info.famousIn||[]),...info.regions])].map(r=>(
            <span key={r} style={{display:'inline-flex',alignItems:'center',gap:5,padding:'5px 10px',borderRadius:999,border:`1px solid ${T.line}`,fontSize:13,color:T.ink2,fontFamily:C.P}}><Flag region={r} size={13}/>{r}</span>
          ))}
        </div>

        {head('Wines made from it')}
        <div style={{...card,flexDirection:'row',flexWrap:'wrap',gap:6}}>
          {(info.wines||[]).map(w=><span key={w} style={{padding:'5px 10px',borderRadius:999,background:T.soft,fontSize:13,color:T.ink2,fontFamily:C.P}}>{w}</span>)}
        </div>

        {info.mine.count>0&&<>
          {head(`Your bottles of ${info.name}`)}
          <div data-testid="grape-my-wines" style={{...card,gap:0,padding:'4px 16px'}}>
            {info.mine.wines.map((w,i)=>(
              <div key={(w.name||'')+'|'+(w.vintage||'')+'|'+i} role="button" tabIndex={0} onClick={()=>openMine(w)}
                onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openMine(w); } }}
                style={{display:'flex',alignItems:'center',gap:10,padding:'10px 0',borderTop:i?`1px solid ${T.line}`:'none',cursor:'pointer'}}>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{WineDNA.shownName(w)}</div>
                  <div style={{display:'flex',alignItems:'center',gap:5,fontSize:13,color:T.mid,fontFamily:C.P,minWidth:0}}>
                    <Flag wine={w} size={13}/>
                    <span style={{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{[w.producer,w.region,w.vintage].filter(Boolean).join(' · ')}</span>
                  </div>
                </div>
                {w.rating>0?<span style={{fontSize:16,fontWeight:800,color:T.lift(scoreCol(w.rating)),fontFamily:C.P}}>{w.rating}</span>
                  :<span style={{fontSize:13,color:T.mid,fontFamily:C.P}}>Not rated</span>}
                <Icon n="chevron" sz={14} col={T.mid}/>
              </div>
            ))}
          </div>
        </>}

        {head('From vine to glass')}
        <div style={{...card,gap:12}}>
          <FactRows rows={rows}/>
        </div>
        <div style={{height:12}}/>
      </div>
    </div>
  );
}

/* Facts as pictures where they are one (Carey, 26 Dec 2026: the grape and region pages were good facts set
   as paragraphs). FactRows: a label and its line beside a small icon. AgeingLadder: ageing rules that
   name tiers with a time each ("Crianza: 2yr … Reserva: 3yr …") as bars on one scale, the rule's own
   words under each. FlavourSketches: the flavours a profile names, each with its family's pen sketch. */
const _FACT_ICONS={'Climate':'globe','In the winery':'wine','With food':'fork','Ageing':'bookmark','Often compared with':'compass','In blends':'grape',
  "How it's classified":'star','Ageing rules':'bookmark','Producers to know':'trophy'};
function FactRows({rows}){ const T=useTheme(), cr=T.lift(C.cr);
  return <>{rows.map(([l,t])=><div key={l} data-testid="fact-row" style={{display:'flex',gap:12,alignItems:'flex-start'}}>
    <div aria-hidden="true" style={{width:32,height:32,borderRadius:16,border:`1px solid ${_alpha(cr,0.45)}`,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,marginTop:1}}><Icon n={_FACT_ICONS[l]||'book'} sz={15} col={cr}/></div>
    <div style={{flex:1,minWidth:0}}>
      <div style={{fontSize:12,fontWeight:600,color:T.mid,fontFamily:C.P,letterSpacing:'0.1em',textTransform:'uppercase'}}>{l}</div>
      <div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5,marginTop:2}}>{String(t).replace(/\.+$/,'')}.</div>
    </div>
  </div>)}</>;
}
function _ageTiers(text){
  const out=[]; String(text||'').split(/\.\s+|;\s+/).forEach(part=>{ const m=/^\s*([A-Z][A-Za-zÀ-ÿ' ]{2,28}):\s*(?:min\.?\s*)?(\d+(?:\.\d+)?)\s*(yr|yrs|years?|months?|mo)\b(.*)$/.exec(part);
    if(m) out.push({name:m[1].trim(),years:/^mo/i.test(m[3])?parseFloat(m[2])/12:parseFloat(m[2]),said:(m[2]+(/^mo/i.test(m[3])?' months':(m[2]==='1'?' year':' years'))),rest:m[4].replace(/^[\s,]+|\.+$/g,'')}); });
  return out.length>=2?out:null;
}
function AgeingLadder({text}){ const T=useTheme(), cr=T.lift(C.cr), tiers=_ageTiers(text);
  if(!tiers) return null; const max=Math.max(...tiers.map(t=>t.years));
  return <div data-testid="ageing-ladder" style={{display:'flex',flexDirection:'column',gap:10}}>
    <div style={{fontSize:12,fontWeight:600,color:T.mid,fontFamily:C.P,letterSpacing:'0.1em',textTransform:'uppercase'}}>Ageing rules</div>
    {tiers.map(t=><div key={t.name}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:8}}>
        <span style={{fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P}}>{t.name}</span>
        <span style={{fontSize:14,color:T.ink,fontFamily:C.P,whiteSpace:'nowrap'}}>{t.said}</span>
      </div>
      <div style={{height:6,background:T.soft,marginTop:5}}><div data-grow="" style={{height:'100%',width:`${Math.max(8,t.years/max*100)}%`,background:cr}}/></div>
      {t.rest&&<div style={{fontSize:13,color:T.mid,fontFamily:C.P,marginTop:4}}>{t.rest.charAt(0).toUpperCase()+t.rest.slice(1)}.</div>}
    </div>)}
  </div>;
}
function FlavourSketches({text}){ const T=useTheme();
  const seen={}, notes=String(text||'').split(/,|\band\b|;|\bwith\b/).map(x=>x.trim().replace(/\.$/,'')).filter(x=>x&&x.split(' ').length<=3)
    .filter(x=>{ const f=sketchNoteFamily(x); if(f==='glass'||seen[f]) return false; seen[f]=1; return true; }).slice(0,5);
  if(notes.length<2) return null;
  return <div data-testid="flavour-sketches" aria-hidden="true" style={{display:'flex',flexWrap:'wrap',gap:8}}>
    {notes.map(n=><span key={n} style={{display:'inline-flex',alignItems:'center',gap:6,padding:'5px 10px 5px 6px',border:`1px solid ${T.line}`,fontSize:13,color:T.ink,fontFamily:C.P}}>
      <svg viewBox="-18 -18 36 36" width="24" height="24" style={{flexShrink:0}}><SketchNoteIcon note={n} ink={T.dark?'#fff':C.ink}/></svg>{n.charAt(0).toUpperCase()+n.slice(1)}</span>)}
  </div>;
}

/* ── A region's own page ──
   Opened from the wine map's card ("More about …") or the region list, like a grape's page: where
   they stand with it and its next step, then its checked facts from the knowledge base (rules and
   classification, climate, ageing, the producers to know), the grapes it's known for (each opens
   its own page), the places inside it, and every bottle of theirs from it, best score first, each
   opening its wine (RegionInfo in pwa-content-engine.js). */
/* A region the guide doesn't have yet: on the same dark stage as a listed region's page, its name and country, a
   line saying it isn't written up yet (so there's no quiz or map pin), and their own bottles from it, each
   opening its wine. Reached from anything that names one of their label regions. */
function RegionUnlistedPage({name,nav,back}){ const T=useTheme(), cr=T.lift(C.cr);
  const info=React.useMemo(()=>RegionInfo.unlisted(name||''),[name]);
  const openMine=w=>{ Handoff.openWine({demo:false,wine:w,existingRating:w.rating||0}); nav('detail'); };
  const card={...flatOf(T),display:'block'};
  return(
    <div data-testid="region-unlisted" style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
      <div style={{background:`radial-gradient(ellipse at 50% -20%, ${_alpha(cr,T.dark?0.42:0.14)}, transparent 70%) ${T.dark?T.bg:C.white}`,padding:'14px 20px',display:'flex',alignItems:'center',gap:12,borderBottom:`1px solid ${T.line}`,flexShrink:0}}>
        <div role="button" aria-label="Back" onClick={back} style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',flexShrink:0}}><Icon n="back" sz={16} col={T.ink}/></div>
        {info.country&&<Flag country={info.country} size={24}/>}
        <div style={{minWidth:0}}>
          <div style={{fontSize:20,fontWeight:800,color:T.ink,fontFamily:C.P,letterSpacing:'-0.4px'}}>{name||'This region'}</div>
          <div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{[info.country,'wine region'].filter(Boolean).join(' · ')}</div>
        </div>
      </div>
      <div style={{flex:1,overflowY:'auto',padding:'16px 20px 32px',display:'flex',flexDirection:'column',gap:14}}>
        <div style={card}>
          <div style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P}}>Not in our region guide yet</div>
          <div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5,marginTop:4}}>We haven't written {name||'this region'} up yet, so it has no quiz or pin on your wine map. {info.mine.count?`Your ${info.mine.count===1?'bottle':info.mine.count+' bottles'} from it ${info.mine.count===1?'is':'are'} below${info.mine.avg?`, averaging ${info.mine.avg}`:''}.`:''}</div>
        </div>
        {info.mine.count>0&&<div data-testid="region-my-wines" style={{...card,padding:'4px 16px'}}>
          {info.mine.wines.map((w,i)=>(
            <div key={(w.name||'')+'|'+(w.vintage||'')+'|'+i} role="button" tabIndex={0} onClick={()=>openMine(w)}
              onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openMine(w); } }}
              style={{display:'flex',alignItems:'center',gap:10,padding:'10px 0',borderTop:i?`1px solid ${T.line}`:'none',cursor:'pointer'}}>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{WineDNA.shownName(w)}</div>
                <div style={{fontSize:13,color:T.mid,fontFamily:C.P,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{[w.producer,w.sub_region||w.region,w.vintage].filter(Boolean).join(' · ')}</div>
              </div>
              {w.rating>0?<span style={{fontSize:16,fontWeight:800,color:T.lift(scoreCol(w.rating)),fontFamily:C.P}}>{w.rating}</span>
                :<span style={{fontSize:13,color:T.mid,fontFamily:C.P}}>Not rated</span>}
              <Icon n="chevron" sz={14} col={T.mid}/>
            </div>
          ))}
        </div>}
      </div>
    </div>
  );
}

function RegionPageScreen({nav,back,showPro}){ const T=useTheme(), cr=T.lift(C.cr);
  const name=Handoff.regionPage.get();
  const info=React.useMemo(()=>name?RegionInfo.get(name):null,[name]);
  const card=flatOf(T);
  const head=t=><div style={{fontSize:13,fontWeight:600,color:T.mid,letterSpacing:'0.08em',textTransform:'uppercase',fontFamily:C.P,marginTop:4}}>{t}</div>;
  if(!info) return <RegionUnlistedPage name={name} nav={nav} back={back}/>;
  const ms=info.mastery;
  const act=()=>{
    if(ms.state==='open') return _openLearn({kind:'region',region:info.name},nav,showPro);
    if(ms.state==='held') return showPro('regions');
  };
  const actLabel=ms.state==='open'?(ms.fading?`Refresh the ${info.name} quiz`:ms.score>=100?null:`Take the ${info.name} quiz`):ms.state==='held'?'Unlock with Pro':null;
  const openMine=w=>{ Handoff.openWine({demo:false,wine:w,existingRating:w.rating||0}); nav('detail'); };
  const facts=[['How it\'s classified',info.classification],['Climate',info.climate],['Ageing rules',info.agingRules],['Producers to know',(info.classicProducers||[]).join(', ')]].filter(r=>r[1]);
  const wide=useWide();
  const mineCard=info.mine.count>0&&<div>
    {head(`Your bottles from ${info.name}`)}
    <div data-testid="region-my-wines" style={{...card,gap:0,padding:'4px 16px',marginTop:8}}>
      {info.mine.wines.map((w,i)=>(
        <div key={(w.name||'')+'|'+(w.vintage||'')+'|'+i} role="button" tabIndex={0} onClick={()=>openMine(w)}
          onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openMine(w); } }}
          style={{display:'flex',alignItems:'center',gap:10,padding:'10px 0',borderTop:i?`1px solid ${T.line}`:'none',cursor:'pointer'}}>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{WineDNA.shownName(w)}</div>
            <div style={{fontSize:13,color:T.mid,fontFamily:C.P,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{[w.producer,w.sub_region||w.region,w.vintage].filter(Boolean).join(' · ')}</div>
          </div>
          {w.rating>0?<span style={{fontSize:16,fontWeight:800,color:T.lift(scoreCol(w.rating)),fontFamily:C.P}}>{w.rating}</span>
            :<span style={{fontSize:13,color:T.mid,fontFamily:C.P}}>Not rated</span>}
          <Icon n="chevron" sz={14} col={T.mid}/>
        </div>
      ))}
    </div>
  </div>;
  const factsCard=<div>
    {head('At a glance')}
    <div style={{...card,gap:12,marginTop:8}}>
      <FactRows rows={facts.filter(f=>!(f[0]==='Ageing rules'&&_ageTiers(f[1])))}/>
      <AgeingLadder text={info.agingRules}/>
    </div>
  </div>;
  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
      <div style={{background:`radial-gradient(ellipse at 50% -20%, ${_alpha(cr,T.dark?0.42:0.14)}, transparent 70%) ${T.dark?T.bg:C.white}`,padding:'14px 20px',display:'flex',alignItems:'center',gap:12,borderBottom:`1px solid ${T.line}`,flexShrink:0}}>
        <div role="button" aria-label="Back" onClick={back} style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',flexShrink:0}}><Icon n="back" sz={16} col={T.ink}/></div>
        <Flag region={info.name} size={24}/>
        <div style={{minWidth:0}}>
          <div style={{fontSize:20,fontWeight:800,color:T.ink,fontFamily:C.P,letterSpacing:'-0.4px'}}>{info.name}</div>
          <div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>{info.country} · wine region</div>
        </div>
      </div>
      <div style={{flex:1,overflowY:'auto',padding:'16px 20px'}}>
        <div style={{maxWidth:wide?1100:undefined,margin:'0 auto',display:'flex',flexDirection:'column',gap:12}}>
        <div style={card} data-testid="region-progress">
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:8,flexWrap:'wrap'}}>
            <span style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:C.P}}>{ms.state==='open'?`${ms.level} · ${ms.score}%`:ms.state==='held'?'Unlocked, kept for Pro':'Not unlocked yet'}<RiseTag n={ms.rise} style={{marginLeft:8,fontSize:13}}/></span>
            {ms.fading>0&&<span style={{fontSize:13,fontWeight:600,color:T.amber,fontFamily:C.P}}>{ms.fading} answer{ms.fading===1?'':'s'} fading</span>}
          </div>
          {ms.state==='open'&&<MasteryBar score={ms.score} col={cr}/>}
          <div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>
            {info.mine.count>0?<>You've had {info.mine.count===1?'one bottle':`${info.mine.count} bottles`} from {info.name}{info.mine.avg!=null?`, rated ${info.mine.avg} on average`:''}{info.mine.best?`; your best was ${info.mine.best.name} (${info.mine.best.rating})`:''}.</>
              :`You haven't had a bottle from ${info.name} yet.`}
          </div>
          {ms.state==='locked'&&!actLabel&&<div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.5}}>{`The next bottle from ${info.name} you scan unlocks its quiz.`}</div>}
          {actLabel&&<div role="button" onClick={act} style={{fontSize:14,fontWeight:700,color:cr,fontFamily:C.P,cursor:'pointer'}}>{actLabel} →</div>}
        </div>

        <div style={{display:'grid',gridTemplateColumns:wide?'minmax(0,1fr) minmax(0,1fr)':'minmax(0,1fr)',gap:12,alignItems:'start'}}>
          {factsCard}
          <div style={{display:'flex',flexDirection:'column',gap:12}}>
            <div>
              {head('Regions inside it')}
              <div style={{...card,flexDirection:'row',flexWrap:'wrap',gap:6,marginTop:8}}>
                {info.places.length?info.places.slice(0,16).map(p=><span key={p.name} style={{display:'inline-flex',alignItems:'baseline',gap:5,padding:'5px 10px',borderRadius:999,background:p.theirs?(T.dark?C.cr:T.crSoft):T.soft,fontSize:13,color:p.theirs?T.ink:T.ink2,fontWeight:p.theirs?700:400,fontFamily:C.P}}>{p.name}<span style={{fontSize:11,fontWeight:400,opacity:0.7}}>{p.kind}</span></span>)
                  :<span style={{fontSize:13,color:T.mid,fontFamily:C.P}}>Nothing listed yet.</span>}
              </div>
              <div style={{fontSize:12,color:T.mid,fontFamily:C.P,marginTop:4}}>Pink: the ones on your own labels.</div>
            </div>
            <div>
              {head('Grapes and wines')}
              {/* The same colouring as the places above: pink for what they've had, grey for not yet;
                  grapes filled, wines outlined with a glass. A grape on the Learn list opens its page. */}
              <div style={{...card,marginTop:8,gap:10}}>
                <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
                  {info.grapes.map(g=>{ const known=typeof KNOWLEDGE!=='undefined'&&KNOWLEDGE.grapes&&KNOWLEDGE.grapes[g.name], had=g.had;
                    return <span key={g.name} role={known?'button':undefined} onClick={known?()=>openGrapePage(g.name,nav):undefined}
                      style={{display:'inline-flex',alignItems:'center',gap:6,padding:'6px 12px',borderRadius:999,background:had?(T.dark?C.cr:T.crSoft):T.soft,fontSize:14,fontWeight:had?700:400,color:had?T.ink:T.ink2,fontFamily:C.P,cursor:known?'pointer':'default'}}>{g.name}{known&&<Icon n="chevron" sz={11} col={had?(T.dark?'#fff':cr):T.mid}/>}</span>; })}
                </div>
                {info.wines.length>0&&<div data-testid="region-wines" style={{display:'flex',flexWrap:'wrap',gap:6}}>
                  {info.wines.map(w=><span key={w.name} style={{display:'inline-flex',alignItems:'center',gap:6,padding:'5px 11px',borderRadius:999,background:'transparent',border:`1.5px solid ${w.had?cr:(T.dark?'rgba(255,255,255,0.3)':T.line)}`,fontSize:13,fontWeight:w.had?700:600,color:w.had?cr:T.ink2,fontFamily:C.P}}><Icon n="wine" sz={12} col={w.had?cr:T.mid}/>{w.name}</span>)}
                </div>}
                <div style={{fontSize:12,color:T.mid,fontFamily:C.P}}>Filled: grapes. Outlined: wines. Pink: you've had it.</div>
              </div>
            </div>
            {info.terms.length>0&&<div>
              {head('Terms on the label')}
              <div data-testid="region-terms" style={{...card,marginTop:8,gap:0,padding:'4px 16px'}}>
                {info.terms.map((t,i)=><div key={t.term} style={{padding:'9px 0',borderTop:i?`1px solid ${T.line}`:'none',fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}><b style={{color:T.ink}}>{t.term}</b> <span style={{color:T.mid}}>·</span> {t.meaning}</div>)}
              </div>
            </div>}
          </div>
        </div>
        {mineCard}
        <div style={{height:12}}/>
        </div>
      </div>
    </div>
  );
}

/* ── A palate trait's own page ──
   Opened from Mastery's palate tiles, like a grape's page from the bunches: the trait sketched
   in its ring with how close their Blind Calls come on it, any habit, then what it is, how to
   notice it, wines at either end of its scale and a tip (Palate.TRAITS), then every Blind Call
   on it: their guess and the label's profile in words, and how close it was, each opening its
   wine. The next step is another Blind Call, or the tasting guide that teaches it. */
function PalateTraitScreen({nav,back}){ const T=useTheme(), cr=T.lift(C.cr);
  const id=Handoff.palateTrait.get();
  const t=React.useMemo(()=>id&&Palate.TRAITS[id]?Palate.trait(id):null,[id]);
  const card=flatOf(T);
  const head=x=><div style={{fontSize:13,fontWeight:600,color:T.mid,letterSpacing:'0.08em',textTransform:'uppercase',fontFamily:C.P,marginTop:4}}>{x}</div>;
  if(!t) return <div style={{flex:1,padding:24,fontFamily:C.P,color:T.mid}}>That trait isn't here. <span role="button" onClick={back} style={{color:cr,fontWeight:700,cursor:'pointer'}}>Back</span></div>;
  const R=44, circ=2*Math.PI*R, ring=SKETCH_TRAIT[t.id];
  const openWine=w=>{ Handoff.openWine({demo:false,wine:w,existingRating:w.rating||0}); nav('detail'); };
  const [lo,hi]=t.words;
  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden',background:T.bg}}>
      <div style={{background:`radial-gradient(ellipse at 50% -20%, ${_alpha(cr,T.dark?0.42:0.14)}, transparent 70%) ${T.dark?T.bg:C.white}`,padding:'14px 20px',display:'flex',alignItems:'center',gap:12,borderBottom:`1px solid ${T.line}`,flexShrink:0}}>
        <div role="button" aria-label="Back" onClick={back} style={{width:34,height:34,borderRadius:17,background:T.soft,border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',flexShrink:0}}><Icon n="back" sz={16} col={T.ink}/></div>
        <div style={{minWidth:0}}>
          <div style={{fontSize:20,fontWeight:800,color:T.ink,fontFamily:C.P,letterSpacing:'-0.4px'}}>{t.name}</div>
          <div style={{fontSize:13,color:T.mid,fontFamily:C.P}}>Your palate · from {lo} to {hi}</div>
        </div>
      </div>
      <div style={{flex:1,overflowY:'auto',padding:'16px 20px',display:'flex',flexDirection:'column',gap:12}}>
        <div data-testid="trait-hero" style={{...card,background:T.dark?T.soft:'#FBF8F3',flexDirection:'row',alignItems:'center',gap:14}}>
          <svg width="110" height="110" viewBox="-55 -55 110 110" aria-hidden="true" style={{flexShrink:0,overflow:'visible'}}>
            <circle r={R} fill="none" stroke={T.dark?'rgba(255,255,255,0.28)':SKETCH_PENCIL} strokeWidth="3.5" strokeDasharray="1 5" strokeLinecap="round"/>
            {t.score!=null&&<circle r={R} fill="none" stroke={ring} strokeWidth="6" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ*(1-t.score/100)} transform="rotate(-90)"/>}
            <g transform="scale(1.35)"><SketchTraitIcon id={t.id} ink={T.dark?'rgba(255,255,255,0.88)':SKETCH_INK}/></g>
          </svg>
          <div style={{display:'flex',flexDirection:'column',gap:2,minWidth:0}}>
            <span style={{fontSize:34,fontWeight:800,color:t.score==null?T.mid:T.ink,fontFamily:C.P,lineHeight:1.05}}>{t.score==null?'–':`${t.score}%`}</span>
            <span style={{fontSize:14,fontWeight:600,color:T.ink2,fontFamily:C.P}}>{t.score==null?'No Blind Calls yet':`${t.level} · ${t.n} call${t.n===1?'':'s'}`}</span>
            <span style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.4}}>{t.score==null?`Your Blind Calls on ${t.name.toLowerCase()} will show here.`:`How close your calls come to the label on ${t.name.toLowerCase()}.`}</span>
          </div>
        </div>
        {t.lean&&<div style={{...card,background:T.dark?T.amberBg:'#FFF4E0',border:'none'}}><span style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}><b>Your habit:</b> you tend to call {t.name.toLowerCase()} {t.lean} than the label's profile. Next time, try calling it a little {Palate.LEAN[t.id][0]===t.lean?Palate.LEAN[t.id][1]:Palate.LEAN[t.id][0]}.</span></div>}

        {head('What it is')}
        <div style={card}><span style={{fontSize:15,color:T.ink2,fontFamily:C.P,lineHeight:1.55}}>{t.what}</span></div>

        {head('How to notice it')}
        <div style={{...card,gap:10}}>
          {t.notice.map((x,i)=><div key={i} style={{display:'flex',gap:10}}>
            <span style={{width:22,height:22,borderRadius:11,background:T.dark?T.soft:'#FBF8F3',border:`1px solid ${T.line}`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:12,fontWeight:700,color:T.ink2,fontFamily:C.P,flexShrink:0}}>{i+1}</span>
            <span style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>{x}</span>
          </div>)}
        </div>

        {head(`From ${lo} to ${hi}`)}
        <div style={{...card,gap:10}}>
          <div><div style={{fontSize:13,fontWeight:700,color:T.ink,fontFamily:C.P,textTransform:'capitalize'}}>{lo}</div><div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>{t.low}</div></div>
          <div><div style={{fontSize:13,fontWeight:700,color:T.ink,fontFamily:C.P,textTransform:'capitalize'}}>{hi}</div><div style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>{t.high}</div></div>
          <div style={{fontSize:14,color:T.mid,fontFamily:C.P,lineHeight:1.5,borderTop:`1px solid ${T.line}`,paddingTop:10}}><b style={{color:T.ink2}}>Tip:</b> {t.tip}</div>
        </div>

        {head('Your Blind Calls')}
        {t.calls.length?<div data-testid="trait-calls" style={{...card,gap:0,padding:'4px 16px'}}>
          <ShowMore items={t.calls} limit={DNA_TRAIT_BOTTLES} noun={t.calls.length-DNA_TRAIT_BOTTLES===1?'call':'calls'} render={(c,i)=><div key={i} role="button" tabIndex={0} onClick={()=>openWine(c.wine)} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openWine(c.wine); } }}
            style={{display:'flex',alignItems:'center',gap:10,padding:'10px 0',borderTop:i?`1px solid ${T.line}`:'none',cursor:'pointer'}}>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:15,fontWeight:600,color:T.ink,fontFamily:C.P,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{c.wine.name}{c.wine.vintage?` ${c.wine.vintage}`:''}</div>
              <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.4}}>You: {c.said} · Label: {c.labelSaid}</div>
            </div>
            <span style={{fontSize:16,fontWeight:800,color:c.accuracy>=80?T.green:c.accuracy>=50?T.amber:T.tone.bad,fontFamily:C.P}}>{c.accuracy}%</span>
            <Icon n="chevron" sz={14} col={T.mid}/>
          </div>}/>
        </div>:<div style={card}><span style={{fontSize:14,color:T.ink2,fontFamily:C.P,lineHeight:1.5}}>Blind Call asks you to taste before you see the label's profile. Play it on your next bottle and your call on {t.name.toLowerCase()} lands here.</span></div>}
        <div style={{fontSize:13,color:T.mid,fontFamily:C.P,lineHeight:1.45}}>The label's profile is an estimate from the wine's details, so treat these as a guide, not a verdict on your palate.</div>

        <div style={{display:'flex',flexDirection:'column',gap:8}}>
          <div role="button" onClick={()=>nav('camera')} style={{fontSize:14,fontWeight:700,color:cr,fontFamily:C.P,cursor:'pointer'}}>Play Blind Call on your next bottle →</div>
          {t.guide&&<div role="button" onClick={()=>{ Handoff.guide.set(t.guide.id); nav('guide'); }} style={{fontSize:14,fontWeight:700,color:cr,fontFamily:C.P,cursor:'pointer'}}>Read "{t.guide.title}" →</div>}
        </div>
        <div style={{height:12}}/>
      </div>
    </div>
  );
}
