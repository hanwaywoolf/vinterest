/* Wine Basics beyond the core (Carey, 19 Dec 2026: hours of questions to play with, never a round
   of repeats). Each topic's 16 core questions stay where they were (QuizMastery set `topic:<id>`,
   data/quiz-bank.json): they are what Mastery counts, what fades and what the set bonus is for.
   This is the bank behind them, data/quiz-deep.json, written and double-checked by
   scripts/basics-questions.mjs: about a hundred more a topic in four depths (2 to 5; the core is
   depth 1), each with an id that starts with its depth ("3-1x9k2f").

   A round of five never repeats an answer they already have: the core's unanswered and fading
   questions first, then up to MISSED_MAX deeper ones they missed before, then new ones at the depth
   they are working on. A short round is only what's left. A depth is passed with PASS_AT right
   first time there, or every question there right; the depths passed in a row, on top of a finished
   core, are the topic's level (1 to 5).

   What it never does: move Mastery (core only), fade (a deeper answer has no review date) or pay
   the core's XP. A deeper answer pays XP_EACH the first time it's right and a depth pays its bonus
   once (XP_CURVE.awards.depth_passed), so a topic played to the end is worth about 900 XP.

   Progress is by id, as flags that two phones combine by union: per topic `r` (right), `m` (missed
   at least once) and `p` (depths whose bonus was paid). Synced and backed up as progress. */
// Tests set window.VINTEREST_BASICS (helpers.stubNetwork: an empty bank unless a test asks for one).
const _BASICS_DEEP = (()=>{ try{ if(typeof window!=='undefined'&&window.VINTEREST_BASICS) return window.VINTEREST_BASICS; return _loadJSON('data/quiz-deep.json')||{}; }catch(e){ return {}; } })();

const BasicsBank = Object.assign(_accountStore('vinterest_basics_deep_v1'), {
  DEPTHS:[2,3,4,5], TOP:5, PASS_AT:10, MISSED_MAX:2,
  NAMES:{1:'Basics',2:'Beyond the basics',3:'Confident',4:'Advanced',5:'Expert'},
  fresh(){ return {t:{}}; },
  _t(d,topic){ d.t=d.t||{}; const x=d.t[topic]=d.t[topic]||{}; x.r=x.r||{}; x.m=x.m||{}; x.p=x.p||{}; return x; },
  _read(topic){ const x=(this._peek().t||{})[topic]||{}; return {r:x.r||{},m:x.m||{},p:x.p||{}}; },

  depthOf(id){ return Number(String(id||'')[0])||0; },
  pool(topic,depth){ const qs=_BASICS_DEEP[topic]||[]; return depth?qs.filter(q=>this.depthOf(q.id)===depth):qs; },
  has(topic){ return this.pool(topic).length>0; },
  coreDone(topic){ const pool=QuizMastery.topicPool(topic); return pool.length>0&&QuizMastery.isComplete('topic:'+topic,pool); },

  /* {right, first, total} at one depth: `first` is right without ever having been missed. */
  at(topic,depth){ const s=this._read(topic), qs=this.pool(topic,depth);
    return {total:qs.length,right:qs.filter(q=>s.r[q.id]).length,first:qs.filter(q=>s.r[q.id]&&!s.m[q.id]).length}; },
  passed(topic,depth){ const a=this.at(topic,depth); return a.total>0&&(a.first>=Math.min(this.PASS_AT,a.total)||a.right===a.total); },
  /* The depth being worked on: the first not passed, or null once all are (or there is no bank). */
  working(topic){ return this.DEPTHS.find(d=>this.pool(topic,d).length&&!this.passed(topic,d))||null; },
  /* 0 until the core is finished, then 1 plus the depths passed in a row. */
  level(topic){ if(!this.coreDone(topic)) return 0; let l=1; for(const d of this.DEPTHS){ if(this.pool(topic,d).length&&this.passed(topic,d)) l=d; else break; } return l; },
  left(topic){ const s=this._read(topic); return this.pool(topic).filter(q=>!s.r[q.id]).length; },

  /* Up to n deeper questions for a round: ones missed before (MISSED_MAX at most, never a whole
     round of them), then new ones from the depth being worked on upward, then whatever is left of
     the depths already passed. Never one that's already right. */
  draw(topic,n){
    if(n<=0) return [];
    const s=this._read(topic), open=this.pool(topic).filter(q=>!s.r[q.id]);
    const mix=a=>a.map(q=>[Math.random(),q]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);
    const missed=mix(open.filter(q=>s.m[q.id])).slice(0,Math.min(this.MISSED_MAX,n));
    const w=this.working(topic)||this.DEPTHS[0], unseen=open.filter(q=>!s.m[q.id]);
    const order=[...this.DEPTHS.filter(d=>d>=w),...this.DEPTHS.filter(d=>d<w)];
    const fresh=order.flatMap(d=>mix(unseen.filter(q=>this.depthOf(q.id)===d)));
    let out=[...missed,...fresh].slice(0,n);
    // Nothing new left: the rest of what they've missed makes up the round.
    if(out.length<n){ const more=mix(open.filter(q=>s.m[q.id]&&!out.includes(q))); out=[...out,...more].slice(0,n); }
    return mix(out).map(q=>({...q,deep:true,depth:this.depthOf(q.id)}));
  },

  /* Records one answer. {learned: first time right, passed: a depth this answer passed (its bonus
     not yet paid), or null}. A miss is remembered so it comes back, and so the answer no longer
     counts as right first time. */
  record(topic,id,correct){
    const d=this.get(), x=this._t(d,topic), depth=this.depthOf(id);
    if(!correct){ if(!x.r[id]&&!x.m[id]){ x.m[id]=1; this.save(d); } return {learned:false,passed:null}; }
    if(x.r[id]) return {learned:false,passed:null};
    x.r[id]=1; this.save(d);
    let passed=null;
    if(!x.p[depth]&&this.passed(topic,depth)){ const e=this.get(), y=this._t(e,topic); y.p[depth]=1; this.save(e); passed=depth; }
    return {learned:true,passed};
  },

  /* What a topic's row and the quiz result say: its level, the depth being worked on with how far
     along it is, and how many questions are still to be answered. */
  summary(topic){
    const core=QuizMastery.progress('topic:'+topic,QuizMastery.topicPool(topic)), coreDone=core.total>0&&core.correct===core.total;
    const level=this.level(topic), w=coreDone?this.working(topic):null, a=w?this.at(topic,w):null;
    return {has:this.has(topic),coreDone,core,level,top:this.TOP,name:this.NAMES[level]||null,working:w,workingName:w?this.NAMES[w]:null,
      need:a?Math.min(this.PASS_AT,a.total):0,first:a?a.first:0,left:this.left(topic),total:this.pool(topic).length,
      done:coreDone&&this.has(topic)&&!this.left(topic)};
  },
  /* A topic is finished only when its core is done and nothing deeper is left to answer. */
  finished(topic){ return this.coreDone(topic)&&this.left(topic)===0; },
  reset(topic){ const d=this.get(); if(d.t) delete d.t[topic]; this.save(d); },
});
