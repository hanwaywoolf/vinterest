/* Vinterest — Exams: a timed paper on a Wine Basics topic or a whole country, with a certificate to
   share when it's passed (Carey, 28 Dec 2026). Nothing is marked until the end, unlike a quiz.
   A topic's paper is its six expert questions (data/quiz-bank.json, asked nowhere else) and the rest
   from the deep bank's hardest depths (data/quiz-deep.json); a country's is its course's questions,
   open once the course is done. No Claude call. Pro (Pro sheet feature `exams`).
   One try a day per exam (WAIT_MS from when it was started), so it can't be passed by repetition.
   Kept as progress: per exam `best`, `tries`, `at` (last started) and `passed` (when first passed). */
const Exams = Object.assign(_accountStore('vinterest_exams_v1'), {
  fresh(){ return {e:{}}; },
  SIZE:20, PASS:0.8, SECS_EACH:30, WAIT_MS:20*3600e3, XP:200, NAME_KEY:'vinterest_cert_name',
  _read(id){ return (this._peek().e||{})[id]||{}; },
  _bank(topicId){
    const t=(typeof QUIZ_TOPICS!=='undefined'?QUIZ_TOPICS:[]).find(x=>x.id===topicId), hard=((t&&t.questions)||{}).expert||[];
    const deep=[5,4,3].flatMap(d=>BasicsBank.pool(topicId,d).map(q=>({...q,d})));
    return {hard,deep};
  },
  _questions(ex){
    const mix=a=>a.map(q=>[Math.random(),q]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);
    let qs;
    if(ex.kind==='topic'){ const b=this._bank(ex.topicId), seen=new Set(); qs=[...mix(b.hard),...mix(b.deep.filter(q=>q.d>=4)),...mix(b.deep.filter(q=>q.d<4))].filter(q=>{ const k=q.q.toLowerCase(); if(seen.has(k)) return false; seen.add(k); return true; }); }
    else qs=mix(Courses.allQs(ex.country));
    return mix(qs.slice(0,ex.n)).map(q=>{ const right=q.opts[q.a], opts=mix(q.opts); return {q:q.q,opts,a:opts.indexOf(right),fact:q.fact||null}; });
  },
  _make(x,size){ const n=Math.min(this.SIZE,size); return {...x,n,need:Math.ceil(n*this.PASS),secs:n*this.SECS_EACH,...this.standing(x.id)}; },
  standing(id,now=Date.now()){ const s=this._read(id); return {best:s.best||0,tries:s.tries||0,passed:s.passed||0,waits:s.at&&now-s.at<this.WAIT_MS?s.at+this.WAIT_MS:0}; },
  get1(id){ return this.all().find(x=>x.id===id)||null; },
  all(){
    const topics=(typeof QUIZ_TOPICS!=='undefined'?QUIZ_TOPICS:[]).map(t=>{ const b=this._bank(t.id); return this._make({id:'topic:'+t.id,kind:'topic',topicId:t.id,title:t.label,open:true},b.hard.length+b.deep.length); });
    const lands=Courses.countries().map(c=>this._make({id:'country:'+c,kind:'country',country:c,title:`The wines of ${c}`,open:Courses.course(c,[]).complete},Courses.allQs(c).length));
    return [...topics,...lands].filter(x=>x.n>=10);
  },
  /* What Learn lists: every topic, and a country once its course is done or its exam passed. */
  list(){ return this.all().filter(x=>x.kind==='topic'||x.open||x.passed).sort((a,b)=>!!a.passed-!!b.passed); },
  /* Starts a try: counted, and today's one used, from this moment. null when it isn't open or has to wait. */
  start(id,now=Date.now()){
    const ex=this.get1(id); if(!ex||!ex.open||ex.waits>now) return null;
    const d=this.get(); d.e=d.e||{}; const s=d.e[id]=d.e[id]||{}; s.tries=(s.tries||0)+1; s.at=now; this.save(d);
    return {...ex,questions:this._questions(ex),ends:now+ex.secs*1000};
  },
  /* Marks a paper (answers by question, null for one not reached). {score, n, pass, first, missed}. */
  finish(paper,answers,now=Date.now()){
    const right=paper.questions.map((q,i)=>answers[i]===q.a), score=right.filter(Boolean).length, pass=score>=paper.need;
    const d=this.get(); d.e=d.e||{}; const s=d.e[paper.id]=d.e[paper.id]||{}; s.best=Math.max(s.best||0,score); const first=pass&&!s.passed;
    if(first) s.passed=now; this.save(d);
    if(first){ XPSystem.toast(XPSystem.award([{type:'quiz_complete',quizKey:'exam_'+paper.id,amount:this.XP}]),{quiet:true}); Milestones.earn({id:'exam:'+paper.id,title:`Passed the exam: ${paper.title}`,icon:'trophy'},now); }
    return {score,n:paper.questions.length,pass,first,missed:paper.questions.map((q,i)=>({...q,said:answers[i]==null?null:q.opts[answers[i]]})).filter((q,i)=>!right[i])};
  },
  /* The name for the certificate, typed when it's made and kept on this phone only. */
  name(){ return Store.get(this.NAME_KEY)||''; },
  setName(n){ Store.set(this.NAME_KEY,String(n||'').trim().slice(0,40)); },
  certificate(id){ const ex=this.get1(id); return ex&&ex.passed?{title:ex.title,score:ex.best,n:ex.n,at:ex.passed,file:`vinterest-certificate-${id.replace(/[^a-z0-9]+/gi,'-').toLowerCase()}.png`,text:`I passed the ${ex.title} exam on Vinterest.`}:null; },
});
