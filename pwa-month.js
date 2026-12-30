/* Vinterest — the monthly taste report (Carey, 28 Dec 2026): what a month of bottles did to their
   taste. Worked out on the phone from the wines already there, with no Claude call and nothing sent
   anywhere. The report on screen is the month just gone, ready on the 1st, and earlier ones can be
   opened again since they are worked out afresh each time.
   Everything is a comparison with their wines before that month (`before`), so it says what changed
   and not only what happened: a step their wines moved on a WineDNA scale, what was new to them, the
   bottle the match got most wrong, and where the month's average sits against their usual.
   A month needs MIN bottles. Free shows the month's figures and its best bottle; what changed is Pro
   (Pro sheet feature `month`). */
const TasteMonth = {
  MIN:3, MIN_BEFORE:4, MIN_TYPE:2, SURPRISE:5, BACK:12, NEW_SHOWN:4,
  _when(w){ return new Date(w.scanned_at||w.last_scanned||0).getTime()||0; },
  // 'YYYY-MM' in the phone's own time.
  id(d){ return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`; },
  _start(id){ const [y,m]=id.split('-').map(Number); return new Date(y,m-1,1); },
  shift(id,n){ const d=this._start(id); return this.id(new Date(d.getFullYear(),d.getMonth()+n,1)); },
  latest(now=Date.now()){ return this.shift(this.id(new Date(now)),-1); },
  name(id,year=true){ return this._start(id).toLocaleDateString('en-US',year?{month:'long',year:'numeric'}:{month:'long'}); },
  /* The months that have a report, newest first. */
  months(wines,now=Date.now()){ wines=wines||WineHistory.getAll(); const out=[]; let id=this.latest(now); for(let i=0;i<this.BACK;i++,id=this.shift(id,-1)) if(this._of(id,wines).length>=this.MIN) out.push(id); return out; },
  _of(id,wines){ const a=this._start(id).getTime(), b=this._start(this.shift(id,1)).getTime(); return wines.filter(w=>WineDNA.chosen(w)&&this._when(w)>=a&&this._when(w)<b); },

  /* The report, or null under MIN bottles: {id, name, bottles, rated, avg, usual, best, news, moves, surprise, lines}. */
  report(id,wines){
    wines=wines||WineHistory.getAll(); const ws=this._of(id,wines); if(ws.length<this.MIN) return null;
    const a=this._start(id).getTime(), before=wines.filter(w=>WineDNA.chosen(w)&&this._when(w)>0&&this._when(w)<a);
    const rated=ws.filter(w=>w.rating>0), mean=xs=>Math.round(WineDNA._mean(xs.map(w=>w.rating))), old=before.filter(w=>w.rating>0);
    const avg=rated.length?mean(rated):null, usual=old.length>=this.MIN_BEFORE?mean(old):null;
    const best=[...rated].sort((x,y)=>y.rating-x.rating||this._when(y)-this._when(x))[0]||null;
    return {id,name:this.name(id),month:this.name(id,false),bottles:ws.length,wines:ws,rated:rated.length,avg,usual,best,
      news:before.length?this._news(ws,before):[],moves:this._moves(ws,before),surprise:this._surprise(rated,before),liked:this._liked(rated)};
  },
  /* What they had never had before: countries, regions and grapes, each with the bottle it came in. */
  _news(ws,before){
    const kinds=[['country',w=>[String(w.country||'').trim()]],['region',w=>[WineDNA.region(w)]],['grape',w=>(w.grapes_basis==='typical'?[]:(w.grapes||[]).slice(0,1)).map(g=>WineDNA.grape(g))]], out=[], used=new Set();
    kinds.forEach(([kind,of])=>{ const had=new Set(before.flatMap(of).filter(Boolean)), seen=new Set();
      ws.forEach(w=>of(w).filter(Boolean).forEach(n=>{ if(had.has(n)||seen.has(n)||used.has(n)) return; seen.add(n); used.add(n); out.push({kind,name:n,wine:w}); })); });
    // A region and its country that arrived in one bottle are one line ("Mendoza, Argentina"), not the bottle told twice.
    return out.filter(x=>{ if(x.kind!=='region') return true; const c=out.find(y=>y.kind==='country'&&y.wine===x.wine); if(!c) return true; c.label=`${x.name}, ${c.name}`; return false; });
  },
  /* A step moved on a WineDNA scale (WineDNA.STEPS) once this month's bottles of a type joined the ones before. */
  _moves(ws,before){
    const out=[]; const t=w=>TasteMatch._typeKey(w);
    [...new Set(ws.map(t))].forEach(type=>{
      const now=ws.filter(w=>t(w)===type), was=before.filter(w=>t(w)===type); if(now.length<this.MIN_TYPE||was.length<this.MIN_BEFORE) return;
      (WineDNA.AXES_FOR[type]||[]).forEach(axis=>{ const v=xs=>xs.map(w=>WineDNA.axisValue(w,axis)).filter(x=>typeof x==='number'), A=v(was), B=v(now);
        if(A.length<this.MIN_BEFORE||B.length<this.MIN_TYPE||!WineDNA.STEPS[axis]) return;
        const a=WineDNA._mean(A), b=WineDNA._mean([...A,...B]), m=WineDNA._mean(B), from=WineDNA.stepAt(a), to=WineDNA.stepAt(b);
        if(from!==to) out.push({type,axis,from:WineDNA.STEPS[axis][from],to:WineDNA.STEPS[axis][to],size:1+Math.abs(b-a),moved:true});
        // Not enough to move the scale, but a month that leaned a clear step away from their usual.
        else if(Math.abs(m-a)>=0.2) out.push({type,axis,from:WineDNA.STEPS[axis][from],to:WineDNA.STEPS[axis][WineDNA.stepAt(m)],size:Math.abs(m-a),up:m>a}); }); });
    return out.filter(x=>x.from!==x.to).sort((x,y)=>y.size-x.size).slice(0,2);
  },
  /* The bottle the match, from their wines before the month, got most wrong. */
  _surprise(rated,before){
    const c={}; return rated.map(w=>{ let m=null; try{ m=TasteMatch.assess(w,before,c); }catch(e){} return m&&m.expected!=null?{wine:w,expected:m.expected,diff:w.rating-m.expected}:null; })
      .filter(x=>x&&Math.abs(x.diff)>=this.SURPRISE).sort((a,b)=>Math.abs(b.diff)-Math.abs(a.diff))[0]||null;
  },
  /* What the month's best-rated bottles share, when two or more do. */
  _liked(rated){ const top=rated.filter(w=>w.rating>=ParkerScale.LOVED); if(top.length<2) return null;
    const n={}; top.forEach(w=>{ [WineDNA.region(w),(w.grapes||[])[0]&&WineDNA.grape(w.grapes[0])].filter(Boolean).forEach(k=>{ n[k]=(n[k]||0)+1; }); });
    const e=Object.entries(n).filter(([,k])=>k>1).sort((a,b)=>b[1]-a[1])[0]; return e?{name:e[0],n:e[1],of:top.length}:null; },

  /* The bell, once a month from the 1st. */
  notice(wines,now=Date.now()){ const id=this.latest(now), n=this._of(id,wines||WineHistory.getAll()).length; return n>=this.MIN?{id:'month:'+id,type:'content',title:`Your ${this.name(id,false)} in wine is ready`,text:`${n} bottles, and what they did to your taste.`,link:{screen:'month'}}:null; },
  /* Home offers it until it's opened, whatever the day (Carey, 29 Dec 2026: offered for a month's first
     week only, November's was never seen); after that it stays as a row under Home's WineDNA. */
  SEEN:'vinterest_month_seen',
  offer(wines,now=Date.now()){ return Store.get(this.SEEN)!==this.latest(now)?this.report(this.latest(now),wines):null; },
  seen(now=Date.now()){ Store.set(this.SEEN,this.latest(now)); },
};
