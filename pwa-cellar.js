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

  /* ---- with a dish (Carey, 28 Dec 2026) ----
     Which bottle at home goes with what they're cooking, by the textbook rules Agency pairs with
     (FoodPair, pwa-pair.js); no Claude call. */
  DISHES:['Steak','Roast chicken','Salmon','Pasta in tomato sauce','Burgers','Curry','Pizza','Roast lamb','Cheese board','Chocolate dessert'],
  /* What people call dinner at home, in the words the rules read. SAY always applies ("stir fry" isn't
     fried food); HOME fills in only a dish whose own words name no food the rules know ("chili", "tacos"). */
  SAY:[[/stir[- ]?fr(y|ied)|stir[- ]?fries/g,'soy'],[/\bjerk\b/g,'spicy grilled'],[/tomato sauce|marinara|arrabbiata/g,'tomato'],[/cheese ?board|cheese plate/g,'cheese'],[/\bribs\b/g,'pork barbecue'],[/pot roast/g,'braised beef'],[/butter chicken|(chicken )?tikka( masala)?/g,'chicken curry'],
    [/chil+i con carne|^(beef |turkey )?chil+i$/g,'beef tomato stew']],
  HOME:[[/bolognese|meat ?balls?|meatloaf|cottage pie|meat sauce/,'beef ragu tomato'],[/shepherd/,'lamb'],[/tacos?|burritos?|fajitas?|enchiladas?|quesadillas?|mexican/,'pork spicy lime'],
    [/curry|masala|korma|vindaloo|jalfrezi|biryani|indian/,'chicken curry'],[/thai|pad thai/,'prawn spicy lime'],[/ramen|chinese|dumplings?|noodles/,'pork soy'],[/sunday roast|roast dinner/,'beef'],
    [/thanksgiving|christmas dinner/,'turkey'],[/kebabs?|kofta|gyros|souvlaki/,'lamb grilled'],[/moussaka/,'lamb cream'],[/paella/,'prawn'],[/omelet(te)?|eggs?\b|quiche|fondue|raclette/,'cheese'],
    [/tofu|lentils?|chick ?peas?|falafel|hummus|vegetarian|vegan|veggie|soup|potato(es)?|ratatouille/,'vegetable'],[/chips|crisps|popcorn/,'fried salty potato vegetable'],[/pie\b|crumble|dessert|something sweet|ice[- ]?cream|fruit salad/,'pudding dessert'],[/\bmeat\b|barbecue|bbq/,'beef grilled'],[/\bnuts\b/,'cheese salty']],
  /* A typed dish as the rules read it, or null when it names nothing they know. */
  dish(text){
    let t=String(text||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim(); if(!t) return null;
    this.SAY.forEach(([re,to])=>{ t=t.replace(re,to); });
    let d={name:t}; if(FoodPair.dish(d).lead) return d;
    const h=this.HOME.find(([re])=>re.test(t)); if(!h) return null;
    d={name:`${h[1]} ${t}`}; return FoodPair.dish(d).lead?d:null;
  },
  /* A wine as the rules read it: the label's style on their 1 to 5, and what's usual for its type where the label gave no figure. */
  shape(w){
    const type=WineDNA._t(w.type)||'red', kind={rose:'rosé',dessert:'sweet'}[type]||type, text=[w.name,w.producer,w.region,w.sub_region].filter(Boolean).join(' ').toLowerCase();
    const dry=/fino|manzanilla|amontillado|oloroso|palo cortado|sercial|\bdry\b|\bsec\b/.test(text);
    const U={red:[3,3,3,1],white:[2,4,0,1],rose:[2,4,1,1],sparkling:[2,5,0,1],orange:[3,3,2,1],dessert:[4,4,0,5],fortified:[4,3,2,dry?1:5]}[type]||[3,3,0,1];
    const at=(k,i)=>{ const v=WineDNA.axisValue(w,k); return typeof v==='number'&&v>0?(k==='body'?Math.round(2+v*8)/2:Math.round(1+v*4)):U[i]; }; // body to the half step, which is all that parts a Pinot from a Chianti
    const sweet=at('sweetness',3);
    return {kind,text:type==='fortified'&&!dry?text+' port':text,lead:(w.grapes||[])[0]?WineDNA.grape(w.grapes[0]):null,
      // A dessert or fortified wine is sweet whatever the label's figure left out, unless its name says dry.
      style:{body:at('body',0),acid:at('acidity',1),tannin:type==='red'||type==='orange'||type==='fortified'?at('tannins',2):0,sweet:type==='dessert'||type==='fortified'&&!dry?Math.max(4,sweet):sweet}};
  },
  // The rules' reasons as someone would say them at home, each wine word explained where it's used.
  WHY:[[/^Tannin to meet/,f=>`Tannin, the drying grip in it, softens against ${f}`],[/^Acidity to cut/,()=>'Its acidity, the mouth-watering part, cuts the richness'],[/^Acidity to match/,()=>'It has the acidity to keep up with a sharp dish'],
    [/^The weight/,()=>'It\'s about as full as the dish, so neither drowns the other'],[/^Bubbles and/,()=>'Bubbles love salt and crunch'],[/^A touch of sweetness/,()=>'A touch of sweetness calms the heat'],[/^An earthy/,()=>'An earthy grape for an earthy dish'],
    [/^(.+)'s classic matches/,(f,x)=>`${x[1]} with ${f} is a classic`],[/^Fortified/,()=>'It\'s rich enough for chocolate, coffee and nuts'],[/^Sweet with/,()=>'Sweet, with the acidity to keep fruit fresh'],[/^As sweet/,()=>'It\'s as sweet as the dessert, so it won\'t taste thin'],
    [/^Sweetness against/,f=>`Sweetness against the salt of ${f} is a classic`],[/^A dry sherry/,()=>'Dry sherry is the classic with salty and cured food']],
  _say(r){
    const food=FoodPair.NAMES[r.dish.lead]||'the dish';
    return r.good.slice().sort((a,b)=>b.pts-a.pts).map(g=>{ for(const [re,say] of this.WHY){ const x=re.exec(g.t); if(x) return say(food,x); } return null; }).filter((x,i,a)=>x&&a.indexOf(x)===i).slice(0,2);
  },
  // A grape's classic foods, left out for a dish with heat: "Chardonnay goes with chicken" isn't about a curry.
  _ev(sh,d){ return FoodPair.dish(d).spice?[]:FoodPair.evidence(null,sh); },
  PAIR_MAX:3, CLOSE_AT:70,
  /* The bottles at home for a dish, best first: {known, close, picks:[{w, score, why, say, taste, key, win, line, young}], buy}. The pair
     leads, then what they'd think of the wine and whether its best years are running out. A clash, or a wine they
     rated or we'd expect under 80, is never offered; a young bottle only when nothing that's ready goes. With no
     bottle for it, `buy` names the kinds of wine to look for. */
  pairWith(text,list,wines,now=Date.now()){
    const d=this.dish(text); if(!d) return {known:false,picks:[],buy:[]};
    wines=wines||WineHistory.getAll(); const cache={};
    const all=list.map(w=>{ const sh=this.shape(w), r=FoodPair.score(sh,d,this._ev(sh,d)); if(!r||!r.ok) return null;
      const at=this.when(w,now); let m=null; if(!(w.rating>0)){ try{ m=TasteMatch.assess(w,wines,cache); }catch(e){} }
      const exp=w.rating>0?w.rating:m&&m.pct!=null?m.expected:null; if(exp!=null&&exp<ParkerScale.DISLIKED) return null;
      const say=this._say(r), taste=w.rating>0?`You rated it ${w.rating}`:m&&m.pct!=null?`${m.pct}% match for you`:null;
      return {w,...at,m,young:at.key==='keep',score:r.score,say:say.join('. '),taste:taste?taste+'.':'',rank:r.score+(exp==null?0:(exp-87))+(at.key==='soon'?4:at.key==='past'?-6:0),why:[...say,taste].filter(Boolean).map(x=>x+'.').join(' ')}; }).filter(Boolean);
    const ready=all.filter(x=>!x.young), picks=(ready.length?ready:all).sort((a,b)=>b.rank-a.rank).slice(0,this.PAIR_MAX);
    // A pair with one thing going for it is the closest they have, and said to be, beside what would be better.
    const close=!!picks[0]&&picks[0].score<=this.CLOSE_AT;
    return {known:true,picks,close,buy:!picks.length||close?this.look(d):[]};
  },
  // Kinds of wine to look for, on the same scale, when nothing at home goes.
  KINDS:[['Muscadet','white','Melon de Bourgogne',1,5,0,1],['Chablis','white','Chardonnay',2,5,0,1],['a Sauvignon Blanc','white','Sauvignon Blanc',2,5,0,1],['an off-dry Riesling','white','Riesling',2,5,0,3],['a white Burgundy','white','Chardonnay',3,4,0,1],['Champagne or Crémant','sparkling','Chardonnay',2,5,0,1],
    ['a Provence rosé','rosé','Grenache',2,4,1,1],['Beaujolais','red','Gamay',2,4,1,1],['a Pinot Noir','red','Pinot Noir',2.5,4,2,1],['Chianti','red','Sangiovese',3,4,3,1],['Rioja','red','Tempranillo',3,3,3,1],['a Malbec','red','Malbec',4,3,4,1],['a Cabernet Sauvignon','red','Cabernet Sauvignon',5,3,5,1],['Sauternes','sweet','Sémillon',4,4,0,5],['a tawny port','fortified','Touriga Nacional',4,3,2,5]],
  look(d){ return this.KINDS.map(([name,kind,lead,body,acid,tannin,sweet])=>{ const sh={kind,lead,text:name.toLowerCase(),style:{body,acid,tannin,sweet}}, r=FoodPair.score(sh,d,this._ev(sh,d)); return {name,s:r&&r.ok?r.score:0}; }).filter(x=>x.s).sort((a,b)=>b.s-a.s).slice(0,2).map(x=>x.name); },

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
