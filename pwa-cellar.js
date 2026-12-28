/* Vinterest — Cellar: the bottles they have at home, how many of each, and when each is ready.

   It isn't a second list of wines: a bottle at home is a wine in WineHistory carrying
   `cellar: {n, at, since, opened}` (how many, when that was last changed, when it first went in, when
   one was last opened), so it syncs, backs up and merges with the wine. Two phones that changed the
   count keep the later change (WineHistory._merge).
   When to open one is ScanFlow.drinkWindow: Claude's window where the wine's own screen has already
   fetched it, else the estimate from its type and style. Nothing here makes a Claude call.
   Pro (Carey, 28 Dec 2026): the free plan keeps FREE_WINES different wines; what's already in stays
   in, countable and openable, whatever the plan later is. The cellar never moves a match or a rating. */
const Cellar = {
  FREE_WINES:3, MAX_EACH:120, SOON_YEARS:1,
  n(w){ const n=w&&w.cellar&&Math.floor(+w.cellar.n); return n>0?n:0; },
  list(wines){ return (wines||WineHistory.getAll()).filter(w=>this.n(w)>0); },
  bottles(wines){ return this.list(wines).reduce((t,w)=>t+this.n(w),0); },
  /* Still corked and not rated: no screen asks for its rating yet (WineHistory.pending, My Wines, the
     Worker's reminders), since they bought it to keep. Once one is opened it can be asked about. */
  unopened(w){ return this.n(w)>0&&!(w.rating>0)&&!w.cellar.opened; },
  canAdd(w,wines){ return Entitlement.isPro()||this.n(w)>0||this.list(wines).length<this.FREE_WINES; },
  left(wines){ return Entitlement.isPro()?Infinity:Math.max(0,this.FREE_WINES-this.list(wines).length); },

  /* Sets how many they have. A wine not saved yet (a search or suggestion) is saved; one that was only
     "saved for later" is now bought. Returns the saved wine, or null when the free plan is full. */
  set(wine,n,now=Date.now()){
    n=Math.max(0,Math.min(this.MAX_EACH,Math.floor(+n)||0));
    let w=WineHistory.find(wine);
    if(n>0&&!this.canAdd(w||wine)) return null;
    if(!w){ if(!n) return null; WineHistory.track(wine); w=WineHistory.find(wine); if(!w) return null; }
    const was=w.cellar||{};
    return WineHistory.update(w.name,w.vintage,{cellar:{n,at:now,since:this.n(w)>0?was.since||now:now,...(this.n(w)>0&&was.opened?{opened:was.opened}:{})},
      ...(n>0&&w.scan_intent==='checking'&&w.bought!==true?{bought:true,bought_answered_at:new Date(now).toISOString()}:{})});
  },
  /* One opened: the count goes down, and a bottle they've had before counts as had once more. Returns
     {wine, undo}, undo being what to put back. */
  open(wine,now=Date.now()){
    const w=WineHistory.find(wine), n=this.n(w); if(!n) return null;
    const undo={cellar:w.cellar,times_consumed:w.times_consumed,last_scanned:w.last_scanned,scan_intent:w.scan_intent};
    const had=w.rating>0||!!w.cellar.opened;
    const next=WineHistory.update(w.name,w.vintage,{cellar:{...w.cellar,n:n-1,at:now,opened:now},last_scanned:new Date(now).toISOString(),
      times_consumed:(w.times_consumed||1)+(had?1:0),...(w.rating>0?{}:{scan_intent:'tasted'})});
    return {wine:next,undo};
  },
  undo(wine,undo,now=Date.now()){ return WineHistory.update(wine.name,wine.vintage,{...undo,cellar:{...undo.cellar,at:now}}); },

  /* Where a bottle is: 'soon' (ready, and this year or next is the last of its best), 'ready', 'any'
     (no year on the label), 'keep' (still young) or 'past'. */
  when(w,now=Date.now()){
    const win=ScanFlow.drinkWindow(w,now), year=new Date(now).getFullYear();
    if(!win) return {key:'any',win:null,line:'No year on the label: open it when you like'};
    const key=win.stage==='young'?'keep':win.stage==='old'?'past':win.to<=year+this.SOON_YEARS?'soon':'ready';
    return {key,win,line:win.line};
  },
  GROUPS:[
    {key:'soon',label:'Open these first',why:'Close to the end of their best years.'},
    {key:'ready',label:'Ready now',why:'In their best years, with time to spare.'},
    {key:'any',label:'Any time',why:'No year on the label, so there\'s no window to wait for.'},
    {key:'keep',label:'Still young',why:'Better if you can wait.'},
    {key:'past',label:'Past our estimate',why:'They may still be lovely. Open one and see.'},
  ],
  groups(list,now=Date.now()){
    const rows=list.map(w=>({w,...this.when(w,now)}));
    const yr=x=>x.win?(x.key==='keep'?x.win.from:x.win.to):0;
    return this.GROUPS.map(g=>({...g,rows:rows.filter(r=>r.key===g.key).sort((a,b)=>yr(a)-yr(b)||(b.w.rating||0)-(a.w.rating||0))})).filter(g=>g.rows.length);
  },

  /* The one to open tonight, and why: what they rated it, else what we'd expect, a little ahead when
     its best years are running out. Never a young bottle, and never one we think they won't like. */
  tonight(list,wines,now=Date.now()){
    wines=wines||WineHistory.getAll();
    const cache={}, out=list.map(w=>{ const at=this.when(w,now); if(at.key==='keep'||at.key==='past') return null;
      let m=null; if(!(w.rating>0)){ try{ m=TasteMatch.assess(w,wines,cache); }catch(e){} }
      const exp=w.rating>0?w.rating:m&&m.pct!=null?m.expected:null;
      if(exp!=null&&exp<ParkerScale.DISLIKED) return null;
      return {w,...at,m,score:(exp==null?82:exp)+(at.key==='soon'?4:0)};
    }).filter(Boolean).sort((a,b)=>b.score-a.score||(a.win?a.win.to:9999)-(b.win?b.win.to:9999));
    const x=out[0]; if(!x) return null;
    const taste=x.w.rating>0?`You rated it ${x.w.rating}`:x.m&&x.m.pct!=null?`${x.m.pct}% match`:null;
    const time=x.key==='soon'?`its best years run out ${x.win.to<=new Date(now).getFullYear()?'this year':'next year'}`:x.win?`it's at its best until about ${x.win.to}`:null;
    x.why=[taste,time].filter(Boolean).join(', and ')||'You have it, and it\'s ready';
    x.why=x.why.charAt(0).toUpperCase()+x.why.slice(1)+'.';
    return x;
  },

  /* The figures at the head of the screen. */
  glance(list,now=Date.now()){
    const rc=Regional.current(), n=this.bottles(list), open=list.filter(w=>['soon','ready','any'].includes(this.when(w,now).key));
    const priced=list.map(w=>[WineDNA.priceOf(w,rc),this.n(w)]).filter(([p])=>p>0), sum=priced.reduce((t,[p,k])=>t+p*k,0);
    const out=[{v:String(n),l:n===1?'bottle':'bottles'},{v:String(this.bottles(open)),l:'ready to open'}];
    if(sum>0) out.push({v:rc.base+Math.round(sum).toLocaleString('en'),l:priced.length===list.length?'worth about':'worth at least'});
    return out;
  },
  /* One line for the ways in: "12 bottles · 4 to open soon". */
  line(wines,now=Date.now()){
    const l=this.list(wines), n=this.bottles(l); if(!n) return null;
    const c=k=>this.bottles(l.filter(w=>k.includes(this.when(w,now).key))), soon=c(['soon']), ready=c(['ready','any']);
    return `${n} bottle${n===1?'':'s'}${soon?` · ${soon} to open soon`:ready?` · ${ready} ready now`:''}`;
  },
  /* What Vinny is told, so "what should I open tonight?" is answered from their own rack. */
  VINNY_MAX:20,
  forVinny(wines,now=Date.now()){
    const l=this.groups(this.list(wines),now).flatMap(g=>g.rows.map(r=>({...r,label:g.label.toLowerCase()}))).slice(0,this.VINNY_MAX);
    return l.map(r=>`- ${WineDNA.nameYear(r.w)} (${WineDNA._t(r.w.type)||'wine'}) x${this.n(r.w)}: ${r.label}${r.win?`, best about ${r.win.from} to ${r.win.to}`:''}${r.w.rating>0?`, rated ${r.w.rating}`:', not tried yet'}`).join('\n');
  },
  /* The bell: a bottle reaching its best years since it went in, and once a year what to open before
     they pass. A bottle that was already ready when it was added isn't news. */
  notices(wines,now=Date.now()){
    const year=new Date(now).getFullYear(), l=this.list(wines), out=[], link={screen:'cellar'};
    const inYear=w=>new Date((w.cellar&&w.cellar.since)||now).getFullYear();
    l.forEach(w=>{ const {win}=this.when(w,now); if(win&&win.from===year&&inYear(w)<year) out.push({id:`cellar:from:${Notices._wineKey(w)}`,type:'reminder',title:`Your ${WineDNA.nameYear(w)} is ready`,text:'It has reached its best years.',link}); });
    const last=l.filter(w=>{ const {win}=this.when(w,now); return win&&win.to===year&&now-((w.cellar||{}).since||now)>30*864e5; });
    if(last.length) out.push({id:`cellar:last:${year}`,type:'reminder',title:last.length===1?`Open your ${WineDNA.nameYear(last[0])} this year`:`${last.length} wines to open this year`,text:'By our estimate their best years end now.',link});
    return out;
  },
};
