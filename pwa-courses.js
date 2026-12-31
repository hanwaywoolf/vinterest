/* Vinterest — Courses: a whole country as one ordered course (Carey, 28 Dec 2026), put together from
   what the app already holds and has checked (data/knowledge.json: each region's grapes, climate,
   rules, places, houses, wines and label words). No Claude call: the lessons are those facts and the
   questions are built from them, every wrong answer a real answer about somewhere else.

   A course is its chapters: the country at a glance (INTRO, written once by hand), then a chapter a
   region, the region they've had most from first, then its exam (Exams, pwa-exams.js). A chapter's
   questions are a QuizMastery set (`course:<country>:<chapter>`), so progress, XP for a first right
   answer and fading work as everywhere else; its set never gets a second wording, which is a billed
   call (QuizMastery.prepareRefresher skips it), and pays no set bonus: a country has too many chapters
   for the level curve. It is its own progress and moves no Mastery score.
   The first chapter of every course is free; the rest is Pro (Pro sheet feature `courses`). */
const Courses = Object.assign(_accountStore('vinterest_courses_v1'), {
  fresh(){ return {r:{}}; },   // r[`<country>:<chapter>`]: when its lesson was read
  MIN_REGIONS:2, GLANCE:'At a glance',
  SAME:{USA:'United States'},
  INTRO:{
    France:{line:'Where most of the world\'s wine words come from.',text:'France names its wines after places, not grapes. A label says Chablis or Pomerol and leaves you to know it points to Chardonnay or Merlot, which is why learning the regions pays off faster here than anywhere else. The letters AOC or AOP mean the place name is protected, along with which grapes may be used.'},
    Italy:{line:'Hundreds of local grapes, and wine in every region.',text:'Every one of Italy\'s twenty regions makes wine, mostly from grapes that grow almost nowhere else. DOCG is the strictest tier on a label, DOC the one under it, and IGT gives a producer more freedom, which is how some of Tuscany\'s most famous reds began outside the rules.'},
    Spain:{line:'Old vines, long ageing and a lot of wine for the money.',text:'Spain has more land under vine than any other country. Its reds often tell you how long they were aged: Crianza, then Reserva, then Gran Reserva. The north west is cool and green and makes crisp whites; the center is high, dry and hot by day; the south gives us Sherry.'},
    Portugal:{line:'The home of Port, and of grapes you won\'t meet elsewhere.',text:'Portugal kept its own grapes when others planted French ones, so names like Touriga Nacional and Alvarinho are worth learning. The Douro makes both Port and dry reds from the same steep terraces, and Vinho Verde in the rainy north makes some of the freshest whites around.'},
    Germany:{line:'Riesling country, from bone dry to very sweet.',text:'Germany\'s vineyards sit far north, so the best are steep, face the sun and stay close to a river. A label can tell you how ripe the grapes were, from Kabinett upward, and Trocken means dry. High acidity is what keeps even a sweet German wine tasting fresh.'},
    Greece:{line:'One of the oldest wine countries, with a fresh side.',text:'People have made wine in Greece for thousands of years, and most of it still comes from local grapes. Sea breezes and height keep the wines fresher than the sun would suggest: Assyrtiko from volcanic Santorini is the famous white, Agiorgitiko from Nemea the red to try first.'},
    'United States':{line:'Grapes on the label, sunshine in the glass.',text:'American wines usually name the grape on the front, which makes them easy to start with. An AVA is a named growing area; it says where the grapes grew, not how the wine was made. California is warm and makes most of the country\'s wine, while Oregon is cooler and known for Pinot Noir.'},
    Australia:{line:'Far more than big Shiraz.',text:'Australia is the size of a continent, so its wines run from full Barossa Shiraz to cool, sparkling Tasmania. Labels name the grape and the region plainly, and the country has some of the oldest vines still giving fruit anywhere. Most bottles are closed with a screw cap, good ones included.'},
    'New Zealand':{line:'Cool, bright and easy to recognize.',text:'No vineyard in New Zealand is far from the sea, and the cool, sunny days give wines with loud, clear flavors. Marlborough Sauvignon Blanc made the country famous; Central Otago, inland and further south, is where to look for Pinot Noir.'},
    Chile:{line:'Between the Andes and the Pacific.',text:'Chile is long and thin, with mountains down one side and a cold ocean down the other. The closer to the coast, the cooler and fresher the wine. It is also the home of Carmenère, a Bordeaux grape that was mistaken for Merlot there until the 1990s.'},
    Canada:{line:'Cool-climate wines, and plenty of Icewine.',text:'Canada\'s vineyards sit near big lakes that soften the winters. Ontario and British Columbia make most of the wine, and VQA on the label means it was grown and checked there. Icewine is made from grapes picked frozen on the vine, which is why it is so sweet and comes in small bottles.'},
    'South Africa':{line:'Old World shape, New World sun.',text:'Vines have grown around Cape Town since the 1600s. Chenin Blanc is the grape South Africa has made its own among whites, and Pinotage, a crossing of Pinot Noir and Cinsault, was bred there. Swartland is where to look for old bush vines and small producers.'},
  },
  // Two questions a country on what INTRO says, written by hand: [question, right, three wrong].
  ASK:{"France": [["What does a French label usually name on the front?", "The place the wine is from", "The grape it's made from", "The food it goes with", "The color of the grapes"],
    ["What do the letters AOC or AOP on a French label tell you?", "The place name is protected by law", "The wine was aged in oak", "The wine won a medal", "The wine is always sweet"]], "Italy": [["Which is the strictest tier on an Italian label?", "DOCG", "DOC", "IGT", "Vino"],
    ["Why might a famous Tuscan red be labeled IGT?", "The producer wanted more freedom than the stricter rules allow", "It was made outside Italy", "It's too young to be sold as anything else", "It has no grapes from Tuscany in it"]], "Spain": [["Which of these Spanish reds has been aged the longest?", "Gran Reserva", "Reserva", "Crianza", "Joven"],
    ["What is Spain's green, rainy north west best known for?", "Crisp white wines", "Sweet fortified wines", "Heavy, oaky reds", "Icewine"]], "Portugal": [["Which two wines come from the same steep terraces in the Douro?", "Port and dry reds", "Sherry and dry whites", "Champagne and rosé", "Icewine and Riesling"],
    ["What makes Portugal's wines unusual to explore?", "It kept its own local grapes", "It makes only one grape", "It never makes white wine", "Its wines have no alcohol"]], "Germany": [["What does Trocken mean on a German label?", "Dry", "Sweet", "Sparkling", "Red"],
    ["Why are Germany's best vineyards steep?", "To catch as much sun as they can that far north", "To keep the grapes in the shade", "To make picking quicker", "To hold more rainwater"]], "Greece": [["Which grape makes the famous white wines of volcanic Santorini?", "Assyrtiko", "Agiorgitiko", "Chardonnay", "Pinot Grigio"],
    ["What keeps many Greek wines fresh in a hot country?", "Sea breezes and height", "Snow in summer", "Adding lemon", "Picking the grapes frozen"]], "United States": [["What does an AVA on an American label tell you?", "Where the grapes were grown", "How the wine was made", "How sweet the wine is", "How long it was aged"],
    ["Which cooler state is known for Pinot Noir?", "Oregon", "Florida", "Texas", "Hawaii"]], "Australia": [["Where in Australia would you look for cool-climate sparkling wine?", "Tasmania", "Barossa Valley", "McLaren Vale", "Heathcote"],
    ["What does a screw cap tell you about an Australian wine's quality?", "Nothing: good bottles have them too", "It's the producer's cheapest", "It's past its best", "It's meant for cooking"]], "New Zealand": [["Which wine made New Zealand famous?", "Marlborough Sauvignon Blanc", "Hawke's Bay Port", "Marlborough Malbec", "Central Otago Prosecco"],
    ["Which grape should you look for from Central Otago?", "Pinot Noir", "Tempranillo", "Zinfandel", "Nero d'Avola"]], "Chile": [["Which grape was mistaken for Merlot in Chile until the 1990s?", "Carmenère", "Malbec", "Syrah", "Pinot Noir"],
    ["As you get closer to the coast in Chile, what happens to the wine?", "It gets cooler and fresher", "It gets sweeter", "It gets heavier", "It turns sparkling"]], "Canada": [["What does VQA on a Canadian label tell you?", "It was grown and checked in its province", "It's always a sweet wine", "It was imported and bottled there", "It's made without grapes"],
    ["Why is Icewine so sweet?", "The grapes are picked frozen on the vine", "Sugar is added at the end", "It's aged in snow", "It's mixed with maple syrup"]], "South Africa": [["Which grape was bred in South Africa from Pinot Noir and Cinsault?", "Pinotage", "Carmenère", "Zinfandel", "Malbec"],
    ["Which white grape has South Africa made its own?", "Chenin Blanc", "Grüner Veltliner", "Assyrtiko", "Albariño"]]},
  _of(region){ const c=(KNOWLEDGE.regions[region]||{}).country; return this.SAME[c]||c; },
  regions(country){ return Object.keys(KNOWLEDGE.regions).filter(r=>this._of(r)===country); },
  countries(){ return Object.keys(this.INTRO).filter(c=>this.regions(c).length>=this.MIN_REGIONS); },
  _had(wines){ const n={}; (wines||[]).forEach(w=>{ const r=Regions.resolve(w); if(r) n[r]=(n[r]||0)+1; }); return n; },
  key(country,ch){ return `${country}:${ch}`; },
  setId(country,ch){ return 'course:'+this.key(country,ch); },

  /* A course's chapters in order: at a glance, then its regions, the ones they've had most from first. */
  chapters(country,wines){
    const had=this._had(wines||WineHistory.getAll()), rs=this.regions(country);
    return [this.GLANCE,...rs.map((r,i)=>({r,i})).sort((a,b)=>(had[b.r]||0)-(had[a.r]||0)||a.i-b.i).map(x=>x.r)]
      .map((ch,i)=>{ const p=QuizMastery.progress(this.setId(country,ch),this.pool(country,ch)), read=!!(this._peek().r||{})[this.key(country,ch)];
        return {ch,n:i+1,region:i?ch:null,had:had[ch]||0,read,correct:p.correct,total:p.total,done:p.total>0&&p.correct===p.total,free:!i}; });
  },
  markRead(country,ch){ const d=this.get(); d.r=d.r||{}; if(d.r[this.key(country,ch)]) return false; d.r[this.key(country,ch)]=Date.now(); this.save(d); return true; },
  /* {country, line, chapters, done, total, next, started, had, complete}, for a row and the course's own page. */
  course(country,wines){
    const cs=this.chapters(country,wines), done=cs.filter(c=>c.done).length;
    return {country,line:this.INTRO[country].line,chapters:cs,done,total:cs.length,next:cs.find(c=>!c.done)||null,started:cs.some(c=>c.read||c.correct>0),had:cs.reduce((t,c)=>t+c.had,0),complete:done===cs.length};
  },
  /* Every course: ones begun first, then by how many of their bottles come from there, then the longest. */
  list(wines){ wines=wines||WineHistory.getAll();
    return this.countries().map(c=>this.course(c,wines)).sort((a,b)=>(b.started&&!b.complete)-(a.started&&!a.complete)||a.complete-b.complete||b.had-a.had||b.total-a.total); },

  /* ---- the lesson ---- */
  _list(xs){ xs=xs.filter(Boolean); return xs.length<2?xs.join(''):xs.slice(0,-1).join(', ')+' and '+xs[xs.length-1]; },
  _grapeInfo(g){ const G=KNOWLEDGE.grapes||{}; return G[g]||G[WineDNA.grape(String(g).replace(/\s*\(.*\)/,''))]||null; },
  /* A chapter as parts to read: [{head, line, text, rows:[{a, b}]}]. */
  lesson(country,ch){
    if(ch===this.GLANCE){ const I=this.INTRO[country], rs=this.regions(country);
      return [{head:`${country} in short`,line:I.line,text:I.text},
        {head:'Its regions, and what they\'re known for',rows:rs.map(r=>({a:r,b:this._list((KNOWLEDGE.regions[r].keyGrapes||[]).slice(0,2))}))}]; }
    const R=KNOWLEDGE.regions[ch]; if(!R) return [];
    const gs=(R.keyGrapes||[]), out=[];
    out.push({head:'What grows here',line:`${ch} is best known for ${this._list(gs.slice(0,3))}.`,rows:gs.map(g=>({a:g,b:(this._grapeInfo(g)||{}).profile})).filter(x=>x.b)});
    if(R.climate) out.push({head:'The climate',text:/[.!?]$/.test(R.climate)?R.climate:R.climate+'.'});
    if((R.wines||[]).length) out.push({head:'Wines to know by name',text:this._list(R.wines.map(w=>typeof w==='string'?w:w.name))+'.'});
    if((R.places||[]).length) out.push({head:'Places inside it',rows:R.places.slice(0,8).map(p=>({a:p.name,b:p.kind}))});
    if((R.terms||[]).length) out.push({head:'Words on the label',rows:R.terms.map(t=>({a:t.term,b:t.meaning}))});
    if(R.agingRules) out.push({head:'How long it\'s aged',text:/[.!?]$/.test(R.agingRules)?R.agingRules:R.agingRules+'.'});
    if((R.classicProducers||[]).length) out.push({head:'Houses to look for',text:this._list(R.classicProducers)+'.'});
    return out;
  },

  /* ---- the questions ----
     The same every time (a seeded pick, so a question's text keys its progress), each with three wrong
     answers that are true of another place, nearest in length so the right one never stands out. */
  _seed(s){ let h=2166136261; for(const c of String(s)){ h^=c.charCodeAt(0); h=Math.imul(h,16777619); } return ()=>{ h+=0x6D2B79F5; let t=h; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; },
  _fold:memoStr(s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()),
  _says(text,name){ const t=this._fold(text); return this._fold(name).split(/[^a-z0-9]+/).filter(w=>w.length>3).some(w=>t.includes(w)); },
  _q(q,right,wrongs,fact){
    const rnd=this._seed(q+right), seen=new Set([this._fold(right)]);
    const pool=wrongs.filter(w=>{ const k=this._fold(w); if(!w||seen.has(k)) return false; seen.add(k); return true; });
    if(pool.length<3) return null;
    const near=pool.map(w=>({w,d:Math.abs(w.length-right.length)/(right.length+8)+rnd()*0.5})).sort((a,b)=>a.d-b.d).slice(0,3).map(x=>x.w);
    return {q,opts:[right,...near],a:0,fact:fact||null};
  },
  _lc(t){ return t.charAt(0).toLowerCase()+t.slice(1); },
  _bare(n){ return String(n).replace(/\s*\(.*\)/,'').trim(); },
  /* Text that names a country, a people, a region or one of its places: as a wrong answer it gives itself away. */
  _named(t){ if(!this._names){ const K=KNOWLEDGE.regions, w=new Set('french italian italy tuscan spanish spain portuguese german austrian greek american australian chilean canadian african british cava sherry champagne icewine port rhine moselle burgundian'.split(' '));
      Object.keys(K).forEach(r=>[r,K[r].country,...(K[r].places||[]).map(p=>p.name)].forEach(n=>this._fold(n).split(/[^a-z]+/).filter(x=>x.length>4&&!/^(valley|county|central|coast|north|south|village|river|hills?)$/.test(x)).forEach(x=>w.add(x)))); this._names=w; }
    return this._fold(t).split(/[^a-z]+/).some(x=>this._names.has(x)); },
  _pools:{},
  pool(country,ch){ const k=this.key(country,ch); return this._pools[k]||(this._pools[k]=ch===this.GLANCE?this._glanceQs(country):this._regionQs(country,ch)); },
  /* Every chapter's questions made ahead, a chapter at a time with room for a tap between them: made all at once as Learn
     opened they held the screen up. warm(cb) calls back when they're ready. */
  _warm:null,
  warm(cb){ if(this._warm===true){ if(cb) cb(); return; } if(this._warm){ if(cb) this._warm.push(cb); return; }
    const wait=this._warm=cb?[cb]:[], todo=this.countries().flatMap(c=>[this.GLANCE,...this.regions(c)].map(ch=>[c,ch]));
    const step=()=>{ const t=performance.now(); while(todo.length&&performance.now()-t<8) this.pool(...todo.shift()); if(todo.length) return void setTimeout(step,12); this._warm=true; wait.forEach(f=>f()); };
    setTimeout(step,0); },
  _others(country,ch){ const all=Object.keys(KNOWLEDGE.regions).filter(r=>r!==ch); return [...all.filter(r=>this._of(r)===country),...all.filter(r=>this._of(r)!==country)]; },
  _canon(g){ const s=String(g).replace(/\s*\(.*\)/,'').trim(); return this._fold(WineDNA.grape(s)||s); },
  _glanceQs(country){
    const rs=this.regions(country), out=(this.ASK[country]||[]).map(([q,...opts])=>({q,opts,a:0,fact:null})), used=new Set(), g0=r=>(KNOWLEDGE.regions[r].keyGrapes||[])[0];
    const owns={}; rs.forEach(r=>(KNOWLEDGE.regions[r].keyGrapes||[]).forEach(g=>{ const k=this._canon(g); owns[k]=(owns[k]||0)+1; }));
    // A region for a grape only it is known for, where the country has four regions to choose among.
    if(rs.length>=4) rs.forEach(r=>{ const g=g0(r); if(!g||owns[this._canon(g)]>1||used.has(this._canon(g))||out.length>=6) return; used.add(this._canon(g));
      out.push(this._q(`Which region of ${country} is best known for ${g}?`,r,rs.filter(x=>x!==r&&!this._says(g,x)),`${r} is known for ${this._list((KNOWLEDGE.regions[r].keyGrapes||[]).slice(0,3))}.`)); });
    const away=Object.keys(KNOWLEDGE.regions).filter(r=>this._of(r)!==country);
    rs.filter(r=>!this._says(r,country)).slice(0,2).forEach(r=>out.push(this._q(`${rs.find(x=>x!==r)} is in ${country}. Which of these is too?`,r,away,`${r} is in ${country}, known for ${this._list((KNOWLEDGE.regions[r].keyGrapes||[]).slice(0,2))}.`)));
    const seen=new Set(); return out.filter(q=>q&&!seen.has(q.q)&&seen.add(q.q)).slice(0,7);
  },
  _regionQs(country,ch){
    const R=KNOWLEDGE.regions[ch], others=this._others(country,ch), K=r=>KNOWLEDGE.regions[r], out=[];
    const mine=new Set((R.keyGrapes||[]).map(g=>this._canon(g))), G=(R.keyGrapes||[])[0];
    if(G&&!this._says(ch,G)){ const skin=grapeSkin(WineDNA.grape(String(G).replace(/\s*\(.*\)/,'')));
      const gs=others.flatMap(r=>K(r).keyGrapes||[]).filter(g=>!mine.has(this._canon(g))), same=gs.filter(g=>grapeSkin(WineDNA.grape(g))===skin);
      out.push(this._q(`Which grape is ${ch} best known for?`,G,same.length>5?same:gs,(this._grapeInfo(G)||{}).profile?`${G}: ${this._lc(this._grapeInfo(G).profile)}.`:null)); }
    const places=(R.places||[]).map(p=>p.name).filter(n=>!this._says(n,ch)), theirs=new Set((R.places||[]).map(p=>this._fold(p.name)));
    const away=others.flatMap(r=>(K(r).places||[]).map(p=>p.name).filter(n=>!theirs.has(this._fold(n))&&!this._says(n,r)));
    if(places[0]) out.push(this._q(`Which of these places is in ${ch}?`,places[0],away,`Others there: ${this._list(places.slice(1,4))||ch}.`.replace(`Others there: ${ch}.`,`${places[0]} is one to look for on the label.`)));
    const houses=(R.classicProducers||[]).filter(n=>!this._says(n,ch)&&!this._says(n,country));
    if(houses[0]) out.push(this._q(`Which of these producers would you look for from ${ch}?`,houses[0],others.flatMap(r=>(K(r).classicProducers||[]).filter(n=>!(R.classicProducers||[]).includes(n)&&!this._says(n,r))),houses.length>1?`Also from ${ch}: ${this._list(houses.slice(1,4))}.`:null));
    const plain=(R.terms||[]).filter(t=>!this._says(t.meaning,t.term)), quiet=plain.filter(t=>!this._says(t.meaning,country)&&!this._says(t.meaning,ch)), terms=quiet.length>1?quiet:plain, names=new Set((R.terms||[]).map(t=>this._fold(t.term)));
    terms.slice(0,3).forEach(t=>out.push(this._q(`On a label from ${ch}, what does "${t.term}" tell you?`,t.meaning,others.flatMap(r=>(K(r).terms||[]).filter(x=>!names.has(this._fold(x.term))&&!this._named(x.meaning)&&!this._says(x.meaning,x.term)).map(x=>x.meaning)),null)));
    const wines=(R.wines||[]).map(w=>this._bare(typeof w==='string'?w:w.name)).filter(n=>!this._says(n,ch)&&!places.slice(0,1).includes(n));
    if(wines[0]) out.push(this._q(`Which of these wines comes from ${ch}?`,wines[0],others.flatMap(r=>(K(r).wines||[]).map(w=>this._bare(typeof w==='string'?w:w.name)).filter(n=>!this._says(n,r))),null));
    if(R.climate&&!this._says(R.climate,ch)&&!(R.places||[]).some(p=>this._says(R.climate,p.name))) out.push(this._q(`Which describes the climate of ${ch}?`,R.climate,others.filter(r=>K(r).climate&&!this._named(K(r).climate)).map(r=>K(r).climate),null));
    return out.filter(Boolean);
  },
  /* Everything the course asks, for its exam. */
  allQs(country){ return [this.GLANCE,...this.regions(country)].flatMap(ch=>this.pool(country,ch)); },
});
