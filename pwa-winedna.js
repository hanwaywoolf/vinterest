/* Vinterest — WineDNA: every number and sentence on the WineDNA tab, computed from the user's
   scans and scores. The screen only renders what this returns.

   Two kinds of data meet here. A wine's body/tannins/acidity/etc. are Claude's estimates of that
   wine's typical style, read from the label at scan time; the only first-hand input is the
   user's score. So "what you choose" (averages over everything scanned) and "what you love"
   (what separates the wines they score highest) are kept apart, and the profile leads with the
   second once there's enough scored data to say something true. */

/* Robert Parker's 100-point scale, the one the app scores on. */
const ParkerScale = {
  BANDS:[
    {min:96,label:'Extraordinary'},{min:90,label:'Outstanding'},{min:80,label:'Very good'},
    {min:70,label:'Average'},{min:60,label:'Below average'},{min:1,label:'Poor'}
  ],
  PRESETS:[70,80,85,90,95],
  MIN:50,
  LOVED:90,     // Outstanding and up
  DISLIKED:80,  // below "very good": average or worse
  /* A score's colour band: 'good' (loved, 90+), 'neutral' (80-89), 'bad' (below 80). */
  tone(score){ return score>=this.LOVED?'good':score>=this.DISLIKED?'neutral':'bad'; },
  /* The fill of a rating's dot on Home and My Wines (Carey, 20 Dec 2026), white figures on it: green
     from 80, deepening to its strongest at 100; yellow under 80, orange under 60, red under 50. */
  // Every shade keeps white figures at 4.5:1 or better (the app's contrast rule), so the yellow is a deep gold.
  FILL:{green80:[46,125,50],green100:[0,88,34],yellow:'#946F00',orange:'#C04A00',red:'#C62828'},
  fill(score){
    const F=this.FILL;
    if(score>=80){ const t=Math.max(0,Math.min(1,(score-80)/20)), c=F.green80.map((v,i)=>Math.round(v+(F.green100[i]-v)*t)); return '#'+c.map(v=>v.toString(16).padStart(2,'0')).join(''); }
    return score>=60?F.yellow:score>=50?F.orange:F.red;
  },
  label(score){ if(!score) return ''; const b=this.BANDS.find(x=>score>=x.min); return b?b.label:''; }
};

const WineDNA = {
  // One scale for every label on the tab (bars, chips, personality, Explore Next).
  HIGH:0.67, LOW:0.40,
  level(v){ return v==null?null:v>=this.HIGH?'high':v<=this.LOW?'low':'mid'; },
  /* The everyday word for where a trait sits, for the taste tiles at the top of WineDNA: what a
     casual drinker would say ("Rich", "Mouth-watering"), with the wine term shown small beneath. */
  EVERYDAY:{
    body:{low:'Light',mid:'Rounded',high:'Rich'},
    tannins:{low:'Silky',mid:'Gentle grip',high:'Grippy'},
    acidity:{low:'Mellow',mid:'Fresh',high:'Mouth-watering'},
    sweetness:{low:'Dry',mid:'Off-dry',high:'Sweet'},
    texture:{low:'Crisp',mid:'Smooth',high:'Creamy'},
    effervescence:{low:'Gentle',mid:'Lively',high:'Vigorous'},
  },
  everyday(axis,v){ const l=this.level(v); return l&&this.EVERYDAY[axis]?this.EVERYDAY[axis][l]:null; },
  /* What sweetness and bubbles are, for WineDNA's trait page (body, acidity, tannins and texture
     share their wording with the palate pages, Palate.TRAITS). Fixed, checked text. */
  TRAIT_ABOUT:{
    sweetness:{what:'Sweetness is how much sugar is left in the wine after it has fermented.',
      notice:['Sweetness shows on the tip of your tongue, first thing.','Fruity is not the same as sweet: a ripe, fruity wine can still be completely dry.','High acidity hides sugar, so a sweet wine can still taste fresh.'],
      low:'Most reds, Chablis, Brut Champagne', high:'Sauternes, Moscato, Port', tip:'On a label, Brut, Sec and Trocken mean dry; Demi-sec, Doux and Süss mean sweeter.'},
    effervescence:{what:'Bubbles are the fizz in a sparkling wine: how fine, how many and how lively they feel.',
      notice:['Fine, small bubbles feel creamy; big ones feel frothy and sharp.','Wines made the traditional way (Champagne, Cava) tend to have finer, longer-lasting bubbles.','Watch the glass: a steady stream of tiny bubbles is a good sign.'],
      low:'Crémant, Moscato d\'Asti, Pét-Nat', high:'Champagne, Cava, Franciacorta', tip:'Serve it well chilled: warm sparkling wine loses its bubbles fast and tastes flat.'},
  },
  /* WineDNA's page for one trait of one wine type (DnaTraitScreen): where the wines they choose
     sit on it, where their 90+ wines sit, every bottle on the scale and what the word means. It's
     about their wines (Claude's label estimates), never their tasting: how well they taste a trait
     is Mastery's palate page (PalateTraitScreen), from their Blind Calls. */
  traitView(typeKey,axis,wines){
    const A=this.AXES[axis]; if(!A) return null;
    const ws=(wines||[]).filter(w=>this._t(w.type)===typeKey&&this.chosen(w));
    const at=ws.map(w=>({wine:w,v:this.axisValue(w,axis),rating:w.rating||0})).filter(x=>typeof x.v==='number').sort((a,b)=>a.v-b.v);
    if(!at.length) return null;
    const avg=this._mean(at.map(x=>x.v));
    const lovedWs=at.filter(x=>x.rating>=ParkerScale.LOVED), loved=lovedWs.length>=3?this._mean(lovedWs.map(x=>x.v)):null;
    const L=(this.NOUNS[typeKey]||['wine','wines'])[1];
    const lean=loved==null?null:loved-avg>=0.08?`Your 90+ ${L} sit ${A.highAdj} than the ${L} you choose overall.`
      :avg-loved>=0.08?`Your 90+ ${L} sit ${A.lowAdj} than the ${L} you choose overall.`:`Your 90+ ${L} sit about where the rest of your ${L} do.`;
    const P=typeof Palate!=='undefined'&&Palate.TRAITS[axis];
    const about=P?{what:P.what,notice:P.notice,low:P.low,high:P.high,tip:P.tip}:(this.TRAIT_ABOUT[axis]||null);
    // Five steps along the scale, each with its bottles (best first) and their average score, so
    // a page reads the same with five wines or five hundred. The verdict names the step their
    // scores are highest in, against the lowest, once two steps have two scored bottles each.
    const words=this.STEPS[axis]||[A.low,'','Medium','',A.high];
    const steps=words.map((label,i)=>{ const b=at.filter(x=>Math.min(4,Math.floor(x.v*5))===i).sort((p,q)=>q.rating-p.rating);
      const sc=b.filter(x=>x.rating>0); return {i,label,n:b.length,avg:sc.length?Math.round(this._mean(sc.map(x=>x.rating))):null,scored:sc.length,bottles:b}; });
    const rated=steps.filter(s=>s.scored>=2), most=[...steps].sort((a,b)=>b.n-a.n)[0];
    const hi=[...rated].sort((a,b)=>b.avg-a.avg)[0], lo=[...rated].sort((a,b)=>a.avg-b.avg)[0];
    const verdict=rated.length>=2&&hi.avg>lo.avg?`Your best ratings are in ${hi.label} (average ${hi.avg}), your lowest in ${lo.label} (average ${lo.avg}).`
      :`${most.n} of your ${at.length} ${L} sit in ${most.label}${most.avg!=null?`, rated ${most.avg} on average`:''}.`;
    // The match's own signal for this trait (the 90+ wines against the rest), as the portrait row says it.
    const signal=(()=>{ try{ const TP=(typeof _TYPES!=='undefined'?_TYPES:[]).find(x=>x.key===typeKey); const p=this.profile(typeKey,wines,TP?TP.label:L); return (p.signals||[]).find(x=>x.axis===axis)||null; }catch(e){ return null; } })();
    return {axis,name:A.name,lowWord:A.low,highWord:A.high,word:this.everyday(axis,avg),avg,loved,lean,signal,bottles:at,n:at.length,about,steps,verdict,start:most.i};
  },
  /* What each step of a scale means, in plain words (Teach while asking): the line under the
     portrait's scale leads with the step's own name and says this, so the word on the scale and
     the word in the sentence are always the same one. Fixed text, not their history. */
  STEP_MEANING:{
    body:['Light on the palate, like skimmed milk: easy, often lower in alcohol, best with lighter food.','Light to medium: a little more weight, still easy-drinking and not heavy.','Medium weight: neither delicate nor heavy, the middle of the scale and the most food-friendly.','Medium to full: real weight in the mouth, from riper fruit and more alcohol, without being heavy.','Full: coats the mouth like cream, from ripe fruit, higher alcohol and often oak. Built for rich food.'],
    tannins:['Silky: barely any grip, the tannin smooth and hidden. Think Pinot Noir.','Soft: a gentle grip you notice only at the finish.','Medium: a clear, dry grip on the gums that settles quickly. Suits most food.','Firm: tannin that dries the gums and asks for food or a few more years in bottle.','Grippy: strong, drying tannin, like strong black tea. Softens with age, steak or hard cheese.'],
    acidity:['Mellow: soft and round, little of the mouth-watering edge, feels gentle.','Soft: a touch of freshness, still rounded and easy.','Fresh: your mouth waters a little after each sip, which keeps the wine lively with food.','Bright: a clear, mouth-watering lift that cuts through rich or fatty dishes.','Zingy: sharp, tangy acidity like biting a lemon. Great with seafood and salty food.'],
    sweetness:['Bone dry: no sugar left at all, the finish clean and crisp.','Dry: no sweetness you\'d notice, the ripe fruit can read as rich.','Off-dry: a hint of sweetness that softens spice and heat in food.','Medium-sweet: openly sweet but balanced by acidity, for cheese or fruit desserts.','Sweet: dessert-level sweetness, kept lively by acidity. Serve cold and in small glasses.'],
    texture:['Crisp: clean and lean, like a cold apple, with no weight on the tongue.','Clean: fresh and light, with a little roundness.','Smooth: softly rounded, often from lees or a little oak, without being creamy.','Round: noticeably rich and rounded, from ripeness, oak or lees stirring.','Creamy: rich and buttery, usually from oak and malolactic conversion. For richer dishes.'],
    effervescence:['Gentle: a soft prickle rather than a sparkle, like a pétillant wine.','Soft: light bubbles that fade quickly in the glass.','Lively: a steady, fine bead that keeps the wine fresh.','Brisk: a vigorous mousse that fills the mouth, as in most Champagne.','Vigorous: a strong, persistent fizz with a creamy foam.'],
  },
  /* The step a value sits on, by the nearest of the five named stops (0, ¼, ½, ¾, 1), so the
     stop the marker sits by is the one named in bold and in the sentence. */
  stepAt(v){ return Math.max(0,Math.min(4,Math.round(Math.max(0,Math.min(1,v))*4))); },
  /* The five steps of each trait's scale on its WineDNA page, low to high. */
  STEPS:{
    body:['Light','Light-medium','Medium','Medium-full','Full'],
    tannins:['Silky','Soft','Medium','Firm','Grippy'],
    acidity:['Mellow','Soft','Fresh','Bright','Zingy'],
    sweetness:['Bone dry','Dry','Off-dry','Medium-sweet','Sweet'],
    texture:['Crisp','Clean','Smooth','Round','Creamy'],
    effervescence:['Gentle','Soft','Lively','Brisk','Vigorous'],
  },
  /* Price bands for Value, in the user's currency: [from, to) with the top band open. */
  PRICE_BANDS:{GBP:[0,15,25,40,60],EUR:[0,15,25,40,60],USD:[0,20,35,50,80],CAD:[0,20,35,55,80],AUD:[0,20,35,55,80],NZD:[0,20,35,55,80]},
  /* Where their bottles of a type come from (WineDNA's History): every region, most bottles first,
     with their average score, and up to three knowledge-base regions they haven't had that grow the
     grapes they choose most (`next`), each with the grape that links it. */
  places(p){
    const by={};
    p.chosen.forEach(w=>{ const r=this.region(w); if(!r) return; const e=by[r]=by[r]||{name:r,n:0,scores:[]}; e.n++; if(w.rating>0) e.scores.push(w.rating); });
    const list=Object.values(by).map(e=>({name:e.name,n:e.n,avg:e.scores.length?Math.round(this._mean(e.scores)):null})).sort((a,b)=>b.n-a.n||(b.avg||0)-(a.avg||0));
    const had=new Set(list.map(x=>x.name)), grapes=(p.topGrapes||[]).slice(0,3);
    const next=[];
    Object.entries(KNOWLEDGE.regions||{}).forEach(([name,r])=>{
      if(had.has(name)) return;
      const kg=(r.keyGrapes||[]).map(g=>this.grape(String(g).split(' (')[0]));
      const g=grapes.find(x=>kg.includes(x)); if(!g) return;
      next.push({name,country:r.country,grape:g,rank:grapes.indexOf(g)});
    });
    // One per grape first (their top grape's first region, then the next grape's…), so three
    // suggestions aren't all the same grape.
    next.sort((a,b)=>a.rank-b.rank||a.name.localeCompare(b.name));
    const picked=[], used=new Set();
    for(let round=0;picked.length<3&&round<3;round++) next.forEach(x=>{ if(picked.length<3&&!picked.includes(x)&&(round>0||!used.has(x.grape))){ picked.push(x); used.add(x.grape); } });
    return {list,countries:new Set(p.chosen.map(w=>w.country).filter(Boolean)).size,next:picked};
  },
  AXES:{
    body:         {name:'Body',         low:'Light',          mid:'Medium',        high:'Full',          lowAdj:'lighter',        highAdj:'fuller'},
    tannins:      {name:'Tannins',      low:'Silky',          mid:'Medium',        high:'Grippy',        lowAdj:'softer-tannin',  highAdj:'firmer-tannin'},
    acidity:      {name:'Acidity',      low:'Mellow',         mid:'Medium',        high:'Zingy',         lowAdj:'softer-acid',    highAdj:'fresher, higher-acid'},
    sweetness:    {name:'Sweetness',    low:'Bone dry',       mid:'Off-dry',       high:'Sweet',         lowAdj:'drier',          highAdj:'sweeter'},
    texture:      {name:'Texture',      low:'Crisp & steely', mid:'Medium',        high:'Rich & creamy', lowAdj:'crisper',        highAdj:'richer, creamier'},
    effervescence:{name:'Bubbles',      low:'Soft & delicate',mid:'Medium',        high:'Vigorous',      lowAdj:'softer-bubbled', highAdj:'livelier'},
  },
  AXES_FOR:{red:['body','tannins','acidity','sweetness'],white:['body','acidity','texture','sweetness'],rose:['body','acidity','sweetness'],
    sparkling:['body','acidity','effervescence','sweetness'],orange:['body','tannins','acidity','texture'],dessert:['body','acidity','sweetness','texture'],
    fortified:['body','tannins','sweetness','texture']},
  // Where to look when a preference shows up — practical buying guidance, by axis and direction.
  /* Flavour families and the words that place a tasting note in one (Flavour Signatures, and the
     flavours What You Love names). Longer words are matched first, so "black cherry" isn't also
     "cherry". */
  NOTE_CLUSTERS:[
    {name:'Dark Fruit & Spice',    kw:['blackberry','blackcurrant','black cherry','plum','dark cherry','black fruit','blueberry','clove','pepper','spice','anise','liquorice']},
    {name:'Red Fruit & Floral',    kw:['cherry','raspberry','strawberry','redcurrant','red fruit','pomegranate','violet','rose','hibiscus']},
    {name:'Earth & Leather',       kw:['earth','leather','tobacco','truffle','forest floor','mushroom','barnyard','smoke','tar','graphite','iron']},
    {name:'Citrus & Mineral',      kw:['lemon','lime','grapefruit','citrus','mineral','chalk','flint','oyster','saline','wet stone','slate']},
    {name:'Oak & Vanilla',         kw:['vanilla','caramel','toast','oak','cedar','sandalwood','coconut','cream','butterscotch']},
    {name:'Herb & Savour',         kw:['herb','thyme','rosemary','olive','green pepper','eucalyptus','menthol','garrigue','dried herb']},
    {name:'Tropical & Stone Fruit',kw:['peach','apricot','nectarine','mango','pineapple','passion fruit','melon','guava','lychee']},
    {name:'Brioche & Yeast',       kw:['brioche','toast','biscuit','bread','yeast','pastry','almonds','hazelnut']},
  ],
  /* The flavour words that come up in at least two of these bottles' tasting notes, most first. */
  flavourWords(ws,max=3){
    const kws=this._kws||(this._kws=[...new Set(this.NOTE_CLUSTERS.flatMap(c=>c.kw))].sort((a,b)=>b.length-a.length)), c={};
    ws.forEach(w=>{ const seen=new Set(); let t=(w.tasting_notes||[]).join(' ').toLowerCase();
      kws.forEach(k=>{ if(t.includes(k)){ seen.add(k); t=t.split(k).join(' '); } }); seen.forEach(k=>{ c[k]=(c[k]||0)+1; }); });
    return Object.entries(c).filter(([,n])=>n>=Math.min(2,ws.length)).sort((a,b)=>b[1]-a[1]).slice(0,max).map(([k])=>k);
  },
  /* A set of bottles' style in words ("full-bodied and firm"), from the traits that aren't middling. */
  styleWords(ws,axes){
    const W={body:['light','full-bodied'],tannins:['silky','firm'],acidity:['soft','fresh'],texture:['crisp','rich'],sweetness:['dry','sweet']};
    const out=[]; (axes||Object.keys(W)).forEach(k=>{ if(!W[k]) return; const v=this._mean(ws.map(w=>this.axisValue(w,k)).filter(x=>typeof x==='number'));
      const l=this.level(v); if(l==='high') out.push(W[k][1]); else if(l==='low'&&k!=='sweetness') out.push(W[k][0]); });
    return out;
  },
  /* A wine's name with its vintage, unless the name already carries the year ("Mlavac 2016"). */
  /* A wine's name as it's shown, without its vintage: the label reader sometimes puts the year in the
     name ("Viña Ardanza Reserva 2016"), and the year has its own place beside it. Only the wine's own
     vintage comes out, so a year that is part of a name stays. Stored names aren't changed: they key
     the wine in sync. */
  /* Home's strip of their own numbers: bottles, how many rated and their average, the countries
     they've drunk from, and (once TasteMatch.calibration is ready for the type they have most of)
     how often the match landed within 5 points of the rating they gave. */
  glance(allWines){
    const ws=allWines||[], rated=ws.filter(w=>w.rating>0);
    const countries=new Set(ws.map(w=>w.country).filter(Boolean)).size;
    const counts={}; rated.forEach(w=>{ const t=this._t(w.type); if(t) counts[t]=(counts[t]||0)+1; });
    const top=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0];
    let accuracy=null; try{ const c=top&&typeof TasteMatch!=='undefined'?TasteMatch.calibration(top[0],ws):null; if(c&&c.ready) accuracy=Math.round(c.near/c.n*100); }catch(e){}
    return {bottles:ws.length,rated:rated.length,avg:rated.length?Math.round(this._mean(rated.map(w=>w.rating))):null,countries,accuracy};
  },
  // How long ago, in a few words, for Home's last bottle.
  ago(when,now){ const t=Date.parse(when||''); if(!t) return ''; const d=Math.floor(((now||Date.now())-t)/86400000);
    return d<=0?'today':d===1?'yesterday':d<7?`${d} days ago`:d<14?'last week':d<60?`${Math.floor(d/7)} weeks ago`:`${Math.floor(d/30)} months ago`; },
  // A note in brackets is never part of a wine's name ("… Chardonnay (different vintage)", "(possibly)",
  // "(vintage unclear)"): the label reader's second guess once carried one into a saved name. A real
  // bracket (a cuvée, "(Magnum)") is kept.
  NAME_NOTE:/\s*\((?=[^)]*\b(?:vintage|year|possibly|probably|likely|maybe|unsure|uncertain|unclear|unknown|not sure|alternative|or similar)\b)[^)]*\)/gi,
  plainName:memoStr(function(n){ return n.replace(this.NAME_NOTE,'').replace(/\s{2,}/g,' ').trim()||n.trim(); }),
  /* A name said once (Carey, 28 Dec 2026: "Sassicaia Bolgheri Sassicaia" is just Sassicaia). The label
     reader sometimes runs the wine's name and its appellation together. Two cases are put right: a
     run of words said again straight after itself (two words or more, or one long one: Boga Boga is a real name), and the wine's own region or appellation inside
     the name when what's left over is already said by that appellation (Sassicaia + Bolgheri
     Sassicaia). A place that is the name's own (Chablis Premier Cru, Tignanello Toscana) stays, since
     what's left would not be the wine. */
  tidyName(n,w){ const k=[n,w&&w.appellation,w&&w.sub_region,w&&w.region].join('\u0001'), m=this._tidy; let v=m.get(k); if(v===undefined){ v=this._tidyName(n,w); if(m.size>6000) m.clear(); m.set(k,v); } return v; },
  _tidy:new Map(),
  _foldName:memoStr(x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()),
  _tidyName(n,w){
    let out=String(n||'').replace(/\s{2,}/g,' ').trim(); if(!out) return out;
    const fold=this._foldName;
    // "X Y X Y" or "X X": the same run twice in a row.
    const ws=out.split(' ');
    for(let len=Math.floor(ws.length/2);len>=1;len--){ for(let i=0;i+2*len<=ws.length;i++){
      if(ws.slice(i,i+len).map(fold).join(' ')===ws.slice(i+len,i+2*len).map(fold).join(' ')&&(len>1||ws[i].length>=6)){ ws.splice(i+len,len); len=Math.floor(ws.length/2)+1; break; } } }
    out=ws.join(' ');
    const places=[w&&w.appellation,w&&w.sub_region,w&&w.region].filter(x=>typeof x==='string'&&x.trim().split(/\s+/).length>=2);
    for(const pl of places){ const at=fold(out).indexOf(fold(pl)); if(at<0) continue;
      const rest=(out.slice(0,at)+' '+out.slice(at+pl.length)).replace(/\s{2,}/g,' ').replace(/^[\s,·-]+|[\s,·-]+$/g,'').trim();
      const rw=fold(rest).split(/[^a-z0-9]+/).filter(x=>x.length>=4), pw=new Set(fold(pl).split(/[^a-z0-9]+/));
      if(rest&&rw.length&&rw.every(x=>pw.has(x))){ out=rest; break; } }
    return out||String(n||'').trim();
  },
  shownName(w){ const n=this.tidyName(this.plainName(w&&w.name),w), v=w&&w.vintage; if(!v||!/^\d{4}$/.test(String(v))) return n;
    const out=n.replace(new RegExp('(^|[\\s,(])'+v+'(?=[\\s,)]|$)'),'$1').replace(/\(\s*\)/g,'').replace(/\s{2,}/g,' ').replace(/[\s,]+$/,'').trim();
    return out||n; },
  nameYear(w){ const n=this.tidyName(this.plainName(w&&w.name),w), v=w&&w.vintage; return v&&!n.includes(String(v))?`${n} ${v}`:n; },
  _list(xs){ return xs.length<2?(xs[0]||''):xs.slice(0,-1).join(', ')+' and '+xs[xs.length-1]; },
  TIPS:{
    body:{high:'Fuller wines come from warmer places and riper grapes: look at Barossa, Napa, Priorat or Châteauneuf-du-Pape.',
          low:'Lighter styles come from cooler places: Burgundy, Beaujolais, Oregon Pinot Noir or Etna.'},
    tannins:{high:'For more grip, reach for Nebbiolo, Cabernet Sauvignon or Aglianico, and pair them with steak or hard cheese.',
             low:'For silky reds, look for Pinot Noir, Gamay, Grenache or Merlot.'},
    acidity:{high:'Cool climates keep acidity high: Chianti, Barbera, Burgundy, the Loire and the Mosel.',
             low:'Warm climates soften acidity: Barossa, Napa, Mendoza, the southern Rhône and Puglia.'},
    sweetness:{high:'For a touch of sweetness, try German Kabinett or Spätlese Riesling, Vouvray demi-sec or Moscato d\'Asti.',
               low:'On labels, "brut", "trocken", "sec" and "dry" mark the driest styles.'},
    texture:{high:'Richer whites come from oak, lees ageing and malolactic fermentation: think white Burgundy or Rioja blanco.',
             low:'For crisp, steely whites, look for "unoaked" or stainless steel: Chablis, Albariño, Assyrtiko.'},
    effervescence:{high:'Traditional-method sparkling (Champagne, Crémant, Cava) has the finest, most persistent bubbles.',
                   low:'Gentler bubbles: Moscato d\'Asti, Pét-Nat or a softer Prosecco.'},
  },
  GRAPE_SYNONYMS:{'garnacha':'Grenache','garnacha tinta':'Grenache','cannonau':'Grenache','shiraz':'Syrah','tinta roriz':'Tempranillo','tinto fino':'Tempranillo',
    'tinta de toro':'Tempranillo','cencibel':'Tempranillo','pinot gris':'Pinot Grigio','grauburgunder':'Pinot Grigio','monastrell':'Mourvèdre','mataro':'Mourvèdre',
    'mourvedre':'Mourvèdre','cot':'Malbec','côt':'Malbec','spätburgunder':'Pinot Noir','spatburgunder':'Pinot Noir','pinot nero':'Pinot Noir',
    'mazuelo':'Carignan','cariñena':'Carignan','carignane':'Carignan','montepulciano d\'abruzzo':'Montepulciano','plavac':'Plavac Mali','mlavac':'Plavac Mali',
    'blaufränkisch':'Blaufränkisch','lemberger':'Blaufränkisch','alvarinho':'Albariño','albarino':'Albariño','gruner veltliner':'Grüner Veltliner',
    'ugni blanc':'Trebbiano','moscato':'Muscat','moscatel':'Muscat','sémillon':'Sémillon','semillon':'Sémillon',
    // Local names and clones: Brunello's "Sangiovese Grosso" and Montepulciano's "Prugnolo Gentile" are Sangiovese.
    'sangiovese grosso':'Sangiovese','brunello':'Sangiovese','prugnolo gentile':'Sangiovese','prugnolo':'Sangiovese','morellino':'Sangiovese',
    'nielluccio':'Sangiovese','sangioveto':'Sangiovese','sangiovese piccolo':'Sangiovese','chiavennasca':'Nebbiolo','spanna':'Nebbiolo',
    'tinta del pais':'Tempranillo','tinta del país':'Tempranillo','tinta fina':'Tempranillo','ull de llebre':'Tempranillo','aragonez':'Tempranillo',
    // Short and local names a list prints (Carey, 10 Dec 2026): each is the same variety, never a look-alike.
    'rulander':'Pinot Grigio','ruländer':'Pinot Grigio','samso':'Carignan','samsó':'Carignan','carignano':'Carignan','rolle':'Vermentino','pigato':'Vermentino','favorita':'Vermentino',
    'melon':'Melon de Bourgogne','melon b':'Melon de Bourgogne','melon b.':'Melon de Bourgogne','kekfrankos':'Blaufränkisch','kékfrankos':'Blaufränkisch','jaen':'Mencía','jaén':'Mencía',
    'garnacha blanca':'Grenache Blanc','gruner':'Grüner Veltliner','grüner':'Grüner Veltliner','meunier':'Pinot Meunier','cab sauv':'Cabernet Sauvignon','cabernet':'Cabernet Sauvignon',
    'chenin':'Chenin Blanc','sauvignon':'Sauvignon Blanc','prosecco':'Glera','cabernet franc':'Cabernet Franc',
    'tai':'Friulano','tocai':'Friulano','tocai friulano':'Friulano','trebbiano abruzzese':'Trebbiano d\'Abruzzo',
    'muscat d\'alexandrie':'Muscat','muskateller':'Muscat','gelber muskateller':'Muscat','malvazija':'Malvasia','malvazija istarska':'Malvasia','malvasía':'Malvasia','malvasia':'Malvasia','malvasía aromática':'Malvasia','grecanico':'Garganega','grecanico dorato':'Garganega',
    'turbiana':'Verdicchio','trebbiano di lugana':'Verdicchio','trebbiano di soave':'Verdicchio','catarratto bianco':'Catarratto','lucido':'Catarratto','schwarzriesling':'Pinot Meunier',
    'viura':'Macabeo','macabeu':'Macabeo','xarel-lo':'Xarel·lo','xarello':'Xarel·lo','xarel lo':'Xarel·lo','pansa blanca':'Xarel·lo','gouveio':'Godello',
    'trajadura':'Treixadura','merenzao':'Trousseau','bastardo':'Trousseau','insolia':'Inzolia','ansonica':'Inzolia','zibibbo':'Muscat','moscato bianco':'Muscat',
    'muscat blanc a petits grains':'Muscat','muscat blanc à petits grains':'Muscat','moscatel de alejandria':'Muscat','moscatel de alejandría':'Muscat','muscat of alexandria':'Muscat',
    'garnacha tintorera':'Alicante Bouschet','garnacha gris':'Grenache Gris','garnatxa':'Grenache','garnatxa blanca':'Grenache Blanc','tinta pinheira':'Rufete',
    'sousao':'Sousão','tinta amarela':'Trincadeira','periquita':'Castelão','maria gomes':'Fernão Pires','pederna':'Arinto','pedernã':'Arinto','listan prieto':'País',
    'listán prieto':'País','mission':'País','silvaner':'Sylvaner','gutedel':'Chasselas','fendant':'Chasselas','roussette':'Altesse','uva di troia':'Nero di Troia',
    'pedro ximenez':'Pedro Ximénez','px':'Pedro Ximénez','palomino fino':'Palomino','listan blanco':'Palomino','listán blanco':'Palomino','cinsaut':'Cinsault',
    'durif':'Petite Sirah','petite syrah':'Petite Sirah','blauer zweigelt':'Zweigelt','sankt laurent':'St. Laurent','saint laurent':'St. Laurent','morillon':'Chardonnay',
    'johannisberg riesling':'Riesling','rhine riesling':'Riesling','white riesling':'Riesling','riesling italico':'Welschriesling','olaszrizling':'Welschriesling',
    'laski rizling':'Welschriesling','grauer burgunder':'Pinot Grigio','weißburgunder':'Pinot Blanc','weisser burgunder':'Pinot Blanc','blauer spätburgunder':'Pinot Noir',
    'gamay noir':'Gamay','breton':'Cabernet Franc','bouchet':'Cabernet Franc','pineau de la loire':'Chenin Blanc','piquepoul blanc':'Picpoul','piquepoul':'Picpoul','picpoul blanc':'Picpoul',
    'grenache noir':'Grenache','garnacha negra':'Grenache','blauburgunder':'Pinot Noir','pinot noir précoce':'Pinot Noir','weissburgunder':'Pinot Blanc',
    'pinot bianco':'Pinot Blanc','fumé blanc':'Sauvignon Blanc','fume blanc':'Sauvignon Blanc','steen':'Chenin Blanc','pinot grigio ramato':'Pinot Grigio'},
  /* The region a wine counts under whenever wines are grouped, counted or compared by region: the
     knowledge-base region (Regions.of: Côtes de Provence and Bandol are Provence, Brunello di
     Montalcino is Tuscany), else the label's own region. The label's appellation is still what a
     wine's own screens show; only grouping goes through here, so one region never splits in two. */
  region(w){ return typeof Regions!=='undefined'?Regions.of(w):((w&&w.region)||null); },
  /* The one name a grape goes by everywhere (WineDNA, matching, unlocks, quizzes, articles, XP):
     label synonyms first ("Shiraz" is Syrah, "Pinot Gris" is Pinot Grigio), then the spelling
     on the Learn list, ignoring case and accents ("Gewurztraminer", "Albarino"), so a
     grape never shows under one name in WineDNA and another in Learn. */
  _fold(s){ return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim(); },
  _grapeMemo:new Map(),
  grape(g){
    const k=String(g||'');
    if(this._grapeMemo.has(k)) return this._grapeMemo.get(k);
    const v=this._grape(g);
    if(this._grapeMemo.size>5000) this._grapeMemo.clear();
    this._grapeMemo.set(k,v);
    return v;
  },
  _grape(g){
    const raw=(g||'').trim(), k=raw.toLowerCase(); if(!k) return null;
    const syn=this.GRAPE_SYNONYMS[k]||this.GRAPE_SYNONYMS[this._fold(k)];
    const name=syn||(raw===k?raw.split(' ').map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(' '):raw);
    const list=typeof GRAPE_ALLOWLIST!=='undefined'?GRAPE_ALLOWLIST:[];
    return list.find(x=>this._fold(x)===this._fold(name))||name;
  },
  /* Grapes are variety names only. Scans sometimes return phrases ("Blend - likely Grenache,
     Syrah, or Cinsault", "Red blend", "Mostly Merlot"): split them into varieties, and note
     whether the wine is a blend and whether the grapes were guessed ("typical" for that wine
     or appellation) rather than printed on the label. Idempotent. */
  _NOT_GRAPE:/^(blend|blends|red|white|rose|rosé|wine|grapes?|varieties|variety|various|unknown|other|others|field|cuvee|cuvée|assemblage|traditional|local|indigenous|mostly|mainly|primarily|predominantly|likely|probably|possibly|typically|usually|based|led|e\.?g\.?|etc\.?|of|with|the|a|an|some|may|include|includes|including)$/i,
  cleanGrapes(list){
    const raw=(Array.isArray(list)?list:list?[list]:[]).filter(g=>typeof g==='string'&&g.trim());
    const text=raw.join(', ');
    const blend=/\bblend|assemblage|cuv[ée]e\b/i.test(text)||raw.length>1;
    const typical=/\b(likely|probably|possibly|typically|usually|may include|e\.?g\.?)\b/i.test(text);
    const out=[];
    raw.forEach(g=>{
      g.replace(/\([^)]*\)/g,' ').replace(/\d+\s*%/g,' ').split(/,|;|\/|&|\+|\bor\b|\band\b|\s[-–—]\s|:/i).forEach(part=>{
        const words=part.trim().split(/\s+/).filter(w=>w&&!this._NOT_GRAPE.test(w.replace(/[.'"]/g,'')));
        const name=words.join(' ').replace(/^[-–—\s]+|[-–—\s.]+$/g,'').trim();
        if(name.length>=3&&!out.some(x=>x.toLowerCase()===name.toLowerCase())) out.push(name);
      });
    });
    return {grapes:out,blend,typical};
  },
  /* Tasting notes read as one style everywhere: first letter capitalised ("Dried cherry and
     plum"), since Claude sometimes returns them all lower case. */
  capNotes(notes){ return (Array.isArray(notes)?notes:[]).map(n=>{ const t=String(n||'').trim(); return t?t.charAt(0).toUpperCase()+t.slice(1):t; }).filter(Boolean); },
  /* The first wine list screen gave every wine picked from it the same four figures, whatever it was: a Riesling,
     a Gavi and a peach wine all as full as each other. They were never a reading, so they are taken off wherever
     a saved wine is read (WineDNA and the match go without) until its own screen asks for real ones
     (ScanFlow.fillDetails). A label scan always gives the alcohol, so a red that really reads so is left alone. */
  STAND_IN:{body:0.75,tannins:0.7,acidity:0.6,sweetness:0.1},
  standIn(w){ return !!w&&Object.entries(this.STAND_IN).every(([k,v])=>w[k]===v)&&(!['red','orange','fortified'].includes(this._t(w.type))||!(w.abv>0)); },
  /* A label reader sometimes writes "Unknown" or "Not stated" where a place or a producer should be empty. It's no
     country: it was once counted as one, a first wine from "Unknown" in a month's report. */
  NO_WORD:/^(?:unknown|unspecified|unclear|undisclosed|unidentified|undetermined|not (?:known|stated|specified|shown|visible|given|listed|legible|clear|available|indicated)|n\/?a|none|null|undefined|[?\-–—.]+)(?: (?:country|region|sub-?region|origin|appellation|producer|winery))?(?: on (?:the )?label)?\.?$/i,
  cleanWine(w){
    if(w) ['country','region','sub_region','producer'].forEach(k=>{ if(typeof w[k]==='string'&&w[k]&&this.NO_WORD.test(w[k].trim())) w={...w,[k]:''}; });
    // The label reader's best years belong to the vintage it read (ScanFlow.peak).
    if(w&&w.peak&&typeof w.peak==='object'&&!w.peak.year&&+w.vintage>0) w={...w,peak:{...w.peak,year:+w.vintage}};
    if(this.standIn(w)) w={...w,body:null,tannins:null,acidity:null,sweetness:null};
    // A fresh reading never keeps a bracketed note in its name (a saved wine's stored name is left as it is: it keys the wine in sync; shownName hides the note).
    if(w&&w.confidence&&typeof w.name==='string'){ const nm=this.tidyName(this.plainName(w.name),w); if(nm!==w.name) w={...w,name:nm}; }
    if(w&&Array.isArray(w.tasting_notes)&&w.tasting_notes.some(n=>typeof n==='string'&&/^\s*[a-z]/.test(n))) w={...w,tasting_notes:this.capNotes(w.tasting_notes)};
    if(!w||!Array.isArray(w.grapes)||!w.grapes.some(g=>/[,;/&+]|\b(or|and|blend|likely|probably|possibly|typically|usually|mostly)\b|\s[-–—]\s|:|\(|%/i.test(g||''))) return w;
    const c=this.cleanGrapes(w.grapes);
    return {...w,grapes:c.grapes,blend:w.blend||c.blend,grapes_basis:w.grapes_basis||(c.typical?'typical':undefined)};
  },
  /* "Grenache, Syrah, Cinsault" / "Usually Grenache, Syrah and Cinsault" for display. "Usually"
     only when the grapes were guessed (grapes_basis 'typical'); a blend the label or the house
     states is said plainly. With `shares` and the label's or house's percentages (grape_shares,
     only when the scan knew them): "Tempranillo 80%, Garnacha 20%". */
  grapeLine(w,{shares=false}={}){
    const g=(w&&w.grapes||[]).filter(Boolean);
    if(!g.length) return '';
    const sh=shares&&w.grape_shares&&typeof w.grape_shares==='object'?w.grape_shares:null;
    if(sh&&w.grapes_basis!=='typical'&&g.every(x=>sh[x]>0)) return g.map(x=>`${x} ${Math.round(sh[x])}%`).join(', ');
    const list=g.length>1?g.slice(0,-1).join(', ')+' and '+g[g.length-1]:g[0];
    return w.grapes_basis==='typical'?`Usually ${list}`:g.join(', ');
  },
  _t(v){ return (v||'').toLowerCase().replace('é','e'); },
  /* A wine's value on one axis: Claude's label estimate, nudged by the user's own tasting where
     they told us it was lighter/fuller (etc.) than the label suggested (w.tasted[k] = -1, 0 or 1). */
  TASTED_STEP:0.15,
  axisValue(w,k){
    const v=w&&w[k]; if(typeof v!=='number') return null;
    const d=w.tasted&&typeof w.tasted[k]==='number'?w.tasted[k]:0;
    return Math.max(0,Math.min(1,v+d*this.TASTED_STEP));
  },
  /* Scans that count as the user's choices: everything except a shelf check they didn't buy
     (a "just checking" scan counts once they say they bought it, or once they score it). */
  chosen(w){ return w.scan_intent!=='checking'||w.bought===true||w.rating>0; },
  // "1 white", "3 whites", "7 sparkling wines": wine-type nouns for counts in copy.
  NOUNS:{red:['red','reds'],white:['white','whites'],rose:['rosé','rosés'],sparkling:['sparkling wine','sparkling wines'],
    orange:['orange wine','orange wines'],dessert:['dessert wine','dessert wines'],fortified:['fortified wine','fortified wines']},
  noun(typeKey,n){ const x=this.NOUNS[typeKey]||['wine','wines']; return `${n} ${n===1?x[0]:x[1]}`; },
  _mean(a){ return a.length?a.reduce((s,x)=>s+x,0)/a.length:null; },
  _r(xs,ys){ const n=xs.length; if(n<3) return 0; const mx=this._mean(xs),my=this._mean(ys); let a=0,b=0,c=0;
    for(let i=0;i<n;i++){ a+=(xs[i]-mx)*(ys[i]-my); b+=(xs[i]-mx)**2; c+=(ys[i]-my)**2; } return b&&c?a/Math.sqrt(b*c):0; },
  // Changes whenever a wine is added or re-scored, so cached summaries and memoised views refresh.
  signature(wines){ let h=0; const s=wines.map(w=>`${w.name}|${w.vintage||''}|${w.rating||0}|${this._t(w.type)}`).sort().join(';');
    for(let i=0;i<s.length;i++) h=(h*31+s.charCodeAt(i))|0; return (h>>>0).toString(36); },

  /* Everything the tab shows for one wine type. */
  profile(typeKey,allWines,label){ const n=new Date();
    return WineHistory.kept(['dna',typeKey,label,Regional.current().code,n.getMonth(),n.getDate()].join('|'),allWines,()=>this._profile(typeKey,allWines,label)); },
  _profile(typeKey,allWines,label){
    const wines=allWines.filter(w=>this._t(w.type)===typeKey);
    const scored=wines.filter(w=>w.rating>0);
    const loved=scored.filter(w=>w.rating>=ParkerScale.LOVED);
    const disliked=scored.filter(w=>w.rating<ParkerScale.DISLIKED);
    const axes=this.AXES_FOR[typeKey]||['body','acidity','sweetness'];
    const chosen=wines.filter(w=>this.chosen(w));
    const avgOf=(ws,k)=>this._mean(ws.map(w=>this.axisValue(w,k)).filter(v=>typeof v==='number'));
    const avg={}, lovedAvg={};
    axes.forEach(k=>{ avg[k]=avgOf(chosen,k); lovedAvg[k]=loved.length>=3?avgOf(loved,k):null; });
    // The personality describes what they love once there are 3+ Outstanding wines to go on.
    const basis=loved.length>=3?'loved':'chosen';
    const dnaAvg=basis==='loved'?lovedAvg:avg;
    const stats=(pairs)=>{ const m={}; pairs.forEach(([k,r])=>{ if(!k) return; const e=m[k]=m[k]||{name:k,count:0,scores:[]}; e.count++; if(r>0) e.scores.push(r); });
      return Object.values(m).map(e=>({name:e.name,count:e.count,avg:e.scores.length?Math.round(this._mean(e.scores)):null,scored:e.scores.length})); };
    const grapeStats=stats(wines.flatMap(w=>[...new Set((w.grapes||[]).map(g=>this.grape(g)).filter(Boolean))].map(g=>[g,w.rating])));
    const regionStats=stats(wines.map(w=>[this.region(w),w.rating]));
    const byCount=(a,b)=>b.count-a.count||(b.avg||0)-(a.avg||0);
    const p={typeKey,label,wines,chosen,scored,loved,disliked,axes,avg,lovedAvg,dnaAvg,basis,
      topGrapes:[...grapeStats].sort(byCount).map(g=>g.name).slice(0,4),
      topRegions:[...regionStats].sort(byCount).map(r=>r.name).slice(0,4),
      grapeStats,regionStats};
    p.showAxis=k=>avg[k]!=null&&(k!=='sweetness'||['dessert','fortified'].includes(typeKey)||this.level(avg[k])!=='low');
    p.personality=this.personality(typeKey,dnaAvg);
    p.signals=this.signals(p);
    p.favourites=this.favourites(p);
    p.loves=this.loves(p);
    p.house=this.houseWines(p);
    p.value=this.value(p);
    p.blindCall=this.blindCall(wines);
    p.confidence=this.confidence(p);
    p.journey=this.journey(wines);
    p.places=this.places(p);
    p.axisNotes=Object.fromEntries(axes.map(k=>[k,this.axisNote(p,k)]));
    return p;
  },

  personality(typeKey,a){
    const L=k=>this.level(a[k]);
    const b=L('body'),t=L('tannins'),ac=L('acidity'),s=L('sweetness'),x=L('texture');
    if(typeKey==='red'){
      if(b==='high'&&t==='high') return 'Bold & Structured';
      if(b==='high') return 'Full & Velvety';
      if(b==='low') return 'Light & Elegant';
      if(ac==='high') return 'Bright & Fresh';
      return 'Classic & Balanced';
    }
    if(typeKey==='white'){
      if(ac==='high'&&b!=='high') return 'Crisp & Mineral';
      if(b==='high'||x==='high') return 'Rich & Textured';
      if(ac==='high') return 'Zingy & Aromatic';
      return 'Clean & Precise';
    }
    if(typeKey==='rose') return s==='low'?(b==='high'?'Dry & Structured':'Bone Dry & Delicate'):'Fruity & Expressive';
    if(typeKey==='sparkling') return b==='high'?'Classic & Toasty':ac==='high'?'Taut & Precise':'Elegant & Fine';
    if(typeKey==='orange') return t==='high'?'Textured & Tannic':ac==='high'?'Bright & Wild':'Amber & Aromatic';
    if(typeKey==='dessert') return s==='high'&&ac==='high'?'Honeyed & Vibrant':s==='high'?'Lusciously Sweet':'Rich & Nectarous';
    if(typeKey==='fortified') return s==='low'?'Dry & Nutty':'Sweet & Fortified';
    return 'Eclectic Palate';
  },

  // How much weight to put on what the tab says, and what would sharpen it.
  /* Why they rate what they rate (the card under the portrait): patterns in their own ratings, each
     as points against their average rating, which the card shows large so + and − can't be misread.
     Nothing here is about the match, which explains itself on each scan ("Why N%?").
       named: grapes, regions and producers (lifts then drags; a country is dropped, it repeats the
       regions); price, age and where they had it as one sentence each, only with a real lean. */
  patterns(p){
    const L=p.label.toLowerCase(), lv=p.loves; if(!lv||!lv.ready) return null;
    const named=[...lv.up,...lv.down].filter(x=>['Grape','Region','Producer'].includes(x.kind));
    const say=(kind,b,more,less)=>{ if(!b||b.length<2) return null; const hi=b[0], lo=b[b.length-1]; if(hi.avg-lo.avg<2) return null;
      return `${more(hi)}: ${hi.name.toLowerCase()} averages ${hi.avg}, ${lo.name.toLowerCase()} ${lo.avg}.`; };
    const B=lv.bands||{};
    const price=lv.money&&B.price&&B.price.length>=2?`${lv.money.split(':')[0]}: ${B.price[0].name.toLowerCase()} averages ${B.price[0].avg}, ${B.price[B.price.length-1].name.toLowerCase()} ${B.price[B.price.length-1].avg}.`:lv.money;
    const age=lv.age?`${lv.age.split(':')[0]}${B.age&&B.age.length>=2?`: ${B.age[0].name.toLowerCase()} averages ${B.age[0].avg}, ${B.age[B.age.length-1].name.toLowerCase()} ${B.age[B.age.length-1].avg}.`:'.'}`:null;
    const where=say('Where',B.where,hi=>`You rate the ${L} you have at ${hi.name} highest`);
    // Each lift or drag as a finding, said in a few words (WineDNA's How we know reads as findings).
    let up=0, down=0;
    named.forEach(x=>{ x.title=x.lift>0?(up++===0?`${x.name} lifts you most`:`${x.name} lifts your ${L}`):(down++===0?`${x.name} holds you back`:`${x.name} drags too`); });
    return {usual:lv.usual,n:lv.n,named,price,age,where,priceBands:(B.price||[]).map(b=>({name:b.name,avg:b.avg,n:b.count}))
      // Cheapest first, as a price axis reads: "Under …", the bands between by their first figure, then "Over …".
      .sort((a,b)=>{ const at=x=>/^under/i.test(x.name)?-1:/^over/i.test(x.name)?1e9:(parseFloat(String(x.name).replace(/[^0-9.]+/,''))||0); return at(a)-at(b); })};
  },

  /* What's thin: the one line saying what would sharpen this tab most, or null once it's strong.
     Unrated bottles first (they're already scanned), then the ratings the signals need, then a
     trait few of their labels gave a figure for (the lead grape or region scan missed it). */
  thin(p){
    const c=p.confidence||this.confidence(p), L=p.label.toLowerCase();
    if(c.unscored>=2) return `${c.unscored} of your ${L} are unrated: rating them sharpens everything here.`;
    if(c.next) return `${c.next}.`;
    const few=p.axes.filter(p.showAxis).map(k=>({k,n:p.scored.filter(w=>typeof this.axisValue(w,k)==='number').length})).filter(x=>x.n<8)[0];
    if(few) return `Only ${few.n} of your rated ${L} carry a ${this.AXES[few.k].name.toLowerCase()} estimate, so that line is a rough one.`;
    return null;
  },
  confidence(p){
    const n=p.scored.length;
    const level=n>=12?'strong':n>=8?'good':n>=3?'early':'none';
    const next=level==='strong'?null:level==='good'?`Rate ${12-n} more to firm it up`:`Rate ${this.noun(p.typeKey,8-n)} more to unlock your preference signals`;
    return {n,level,next,unscored:p.wines.filter(w=>!(w.rating>0)&&!(typeof Cellar!=='undefined'&&Cellar.unopened(w))).length};
  },

  /* What separates the wines they score highest from the rest, axis by axis: a correlation
     between the estimated trait and their score, shown as the means of their Outstanding
     wines vs the others. Needs 8+ scored wines, 3+ on each side, and a real relationship. */
  signals(p){
    if(p.scored.length<8) return [];
    const out=[];
    p.axes.forEach(k=>{
      const ws=p.scored.filter(w=>typeof this.axisValue(w,k)==='number');
      const hi=ws.filter(w=>w.rating>=ParkerScale.LOVED), rest=ws.filter(w=>w.rating<ParkerScale.LOVED);
      if(ws.length<8||hi.length<3||rest.length<3) return;
      const r=this._r(ws.map(w=>this.axisValue(w,k)),ws.map(w=>w.rating));
      const hiM=this._mean(hi.map(w=>this.axisValue(w,k))), restM=this._mean(rest.map(w=>this.axisValue(w,k)));
      if(Math.abs(r)<0.3||Math.abs(hiM-restM)<0.03) return;
      const dir=hiM>restM?'high':'low', A=this.AXES[k];
      out.push({axis:k,dir,r,strength:Math.abs(r)>=0.5?'consistently':'tend to',
        lovedMean:hiM,restMean:restM,adj:dir==='high'?A.highAdj:A.lowAdj,
        text:`You ${Math.abs(r)>=0.5?'consistently':'tend to'} rate ${dir==='high'?A.highAdj:A.lowAdj} ${p.label.toLowerCase()} higher.`,
        detail:`Your ${hi.length} Outstanding (90+) ${p.label.toLowerCase()} average ${this.AXES[k].name.toLowerCase()} ${Math.round(hiM*100)}/100, against ${Math.round(restM*100)}/100 for the rest.`,
        tip:this.TIPS[k][dir]});
    });
    return out.sort((a,b)=>Math.abs(b.r)-Math.abs(a.r));
  },

  /* "What you love", measured on their own scale rather than a fixed 90: someone who scores most
     reds 90+ still has a best third and a lowest third. From LOVES_MIN scored wines of the type:
     - their average, and the cut-offs of their best and lowest thirds;
     - style: each estimated trait whose relationship with their score is real (|r| >= STYLE_R),
       as their best third's mean against their lowest third's;
     - lifts: every grape, region, country, producer, price band and age that their scores rise
       or fall with, as points above or below their average. Each is shrunk toward the average
       by SHRINK_K phantom average bottles and listed by the evidence behind it, so two bottles at 98
       don't head the list over nine at 95, and
       a grape and the region it comes from that are the same bottles show as one line;
     - price and age: whether their score climbs with what a bottle costs, or with its years.
     The headline is the single strongest of these. */
  LOVES_MIN:6, SHRINK_K:3, LIFT_MIN:1, STYLE_R:0.25,
  _q(xs,f){ const a=[...xs].sort((x,y)=>x-y); if(!a.length) return null; const i=(a.length-1)*f, lo=Math.floor(i); return a[lo]+(a[Math.min(a.length-1,lo+1)]-a[lo])*(i-lo); },
  _producerKey(w){
    const stop=typeof TasteMatch!=='undefined'?TasteMatch._PRODUCER_STOP:new Set();
    return String(w&&w.producer||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').split(' ').filter(x=>x.length>2&&!stop.has(x)).sort().join(' ');
  },
  loves(p){
    const sc=p.scored, n=sc.length;
    if(n<this.LOVES_MIN) return {n,ready:false};
    const rs=sc.map(w=>w.rating), avg=this._mean(rs);
    const hiCut=Math.round(this._q(rs,2/3)), loCut=Math.round(this._q(rs,1/3));
    const best=sc.filter(w=>w.rating>=hiCut), low=sc.filter(w=>w.rating<=loCut);
    const flat=hiCut-loCut<2;
    // The style of their best third, per trait (Explore Next builds on it).
    const bestAvg={}; Object.keys(this.AXES).forEach(k=>{ const v=this._mean(best.map(w=>this.axisValue(w,k)).filter(x=>typeof x==='number')); if(v!=null) bestAvg[k]=v; });
    const L=p.label.toLowerCase();
    // Style, on their own scale.
    const style=[];
    if(!flat) p.axes.forEach(k=>{
      const ws=sc.filter(w=>typeof this.axisValue(w,k)==='number'); if(ws.length<8) return;
      const r=this._r(ws.map(w=>this.axisValue(w,k)),ws.map(w=>w.rating));
      const b=best.filter(w=>typeof this.axisValue(w,k)==='number'), l=low.filter(w=>typeof this.axisValue(w,k)==='number');
      if(b.length<3||l.length<3||Math.abs(r)<this.STYLE_R) return;
      const bm=this._mean(b.map(w=>this.axisValue(w,k))), lm=this._mean(l.map(w=>this.axisValue(w,k)));
      if(Math.abs(bm-lm)<0.06) return;
      const A=this.AXES[k], dir=bm>lm?'high':'low';
      style.push({axis:k,r,dir,text:`Your best ${L} are ${dir==='high'?A.highAdj:A.lowAdj}.`,
        detail:`${A.name} averages ${Math.round(bm*100)}/100 in your top third (${hiCut}+) against ${Math.round(lm*100)}/100 in your lowest (${loCut} and under). It's an estimate from each label, so a guide.`,
        tip:this.TIPS[k]&&this.TIPS[k][dir]});
    });
    style.sort((a,b)=>Math.abs(b.r)-Math.abs(a.r));
    // Where the match engine's own style signals (90+ against the rest) exist, they lead, so this
    // card and "Why N%?" never disagree; the own-scale comparison fills in when they don't.
    const sig=(p.signals||[]).map(x=>({axis:x.axis,r:x.r,dir:x.dir,text:x.text,detail:x.detail,tip:x.tip}));
    const styleAll=[...sig,...style.filter(x=>!sig.some(y=>y.axis===x.axis))];
    // Lifts: what their scores rise or fall with.
    const K=this.SHRINK_K, groups={};
    const add=(kind,key,name,w)=>{ if(!key) return; const g=groups[kind+'|'+key]=groups[kind+'|'+key]||{kind,key,names:{},ws:[]}; g.names[name]=(g.names[name]||0)+1; g.ws.push(w); };
    const prices=sc.map(w=>this.priceOf(w)).filter(x=>x>0), year=new Date().getFullYear();
    const pq=prices.length>=8?[this._q(prices,1/3),this._q(prices,2/3)]:null, cur=typeof Regional!=='undefined'?Regional.current().base:'';
    sc.forEach(w=>{
      new Set((w.grapes||[]).map(g=>this.grape(g)).filter(Boolean)).forEach(g=>add('Grape',g,g,w));
      const rg=this.region(w); if(rg) add('Region',rg,rg,w);
      if(w.country) add('Country',String(w.country).toLowerCase(),w.country,w);
      const pk=this._producerKey(w); if(pk) add('Producer',pk,w.producer,w);
      const pr=this.priceOf(w);
      if(pq&&pr>0){ const band=pr<pq[0]?'under':pr>pq[1]?'over':'mid';
        add('Price',band,band==='under'?`Under ${cur}${Math.round(pq[0])}`:band==='over'?`Over ${cur}${Math.round(pq[1])}`:`${cur}${Math.round(pq[0])}–${Math.round(pq[1])}`,w); }
      const v=parseInt(w.vintage); if(v>1900&&v<=year){ const age=year-v, b=age<5?'young':age<=10?'5to10':'old';
        add('Age',b,b==='young'?'Under 5 years old':b==='5to10'?'5–10 years old':'Over 10 years old',w); }
      // Where they had it (TastingExtras' where_had), so "the ones you open at home rate higher" can be said.
      const at=String(w.where_had||'').trim(); if(at) add('Where',at.toLowerCase(),at,w);
    });
    let lifts=Object.values(groups).filter(g=>g.ws.length>=2).map(g=>{
      const m=g.ws.length, sum=g.ws.reduce((a,w)=>a+w.rating,0), shrunk=(sum+K*avg)/(m+K);
      const name=Object.entries(g.names).sort((a,b)=>b[1]-a[1])[0][0];
      return {kind:g.kind,name,count:m,avg:Math.round(sum/m),lift:Math.round((shrunk-avg)*10)/10,set:g.ws.map(w=>w.name+'|'+(w.vintage||'')).sort().join(';'),ws:g.ws};
    }).filter(x=>Math.abs(x.lift)>=this.LIFT_MIN&&!(x.kind==='Country'&&x.count===n));
    // The same bottles under two names (Brunello the grape and Tuscany the region): keep the more specific line.
    const order={Producer:0,Grape:1,Region:2,Country:3,Price:4,Age:5,Where:6};
    lifts.sort((a,b)=>Math.abs(b.lift)-Math.abs(a.lift)||order[a.kind]-order[b.kind]);
    const seen=new Map(); lifts=lifts.filter(x=>{ const o=seen.get(x.set); if(o){ o.also=o.also||x.name; return false; } seen.set(x.set,x); return true; });
    // Listed by how much evidence is behind each lift (its size × √bottles), so nine bottles a
    // couple of points up come before two bottles a few points up; the number shown is the lift.
    const weight=x=>Math.abs(x.lift)*Math.sqrt(x.count);
    // Each line says whether the match reads it: TasteMatch counts the same grape, region and
    // producer, never a country, price, age or place, which only shape the words and the rules.
    const MATCH_KINDS=['Grape','Region','Producer'];
    lifts.forEach(x=>{ x.match=MATCH_KINDS.includes(x.kind);
      x.examples=[...x.ws].sort((a,b)=>x.lift>0?b.rating-a.rating:a.rating-b.rating).slice(0,2).map(w=>({name:this.nameYear(w),rating:w.rating})); });
    const up=lifts.filter(x=>x.lift>0).sort((a,b)=>weight(b)-weight(a)).slice(0,5), down=lifts.filter(x=>x.lift<0).sort((a,b)=>weight(b)-weight(a)).slice(0,3);
    // Price and age as a whole.
    const pw=sc.filter(w=>this.priceOf(w)>0), aw=sc.filter(w=>{ const v=parseInt(w.vintage); return v>1900&&v<=year; });
    const pr=pw.length>=8?this._r(pw.map(w=>Math.log(this.priceOf(w))),pw.map(w=>w.rating)):null;
    const ar=aw.length>=8?this._r(aw.map(w=>year-parseInt(w.vintage)),aw.map(w=>w.rating)):null;
    const money=pr==null?null:pr>=0.3?`Your ratings climb with price: the more a ${L.replace(/s$/,'')} costs, the more you tend to like it.`
      :pr<=-0.2?`Price doesn't buy your favourites: your cheaper ${L} rating as well as or better than the expensive ones.`
      :`Price barely moves your ratings, so the best value is where your top ratings and lower prices meet.`;
    const age=ar==null?null:ar>=0.3?`You rate older ${L} higher: bottle age suits you.`:ar<=-0.3?`You rate younger ${L} higher: you like them fresh rather than aged.`:null;
    // In words: what each favourite is like, and the bottles that show it.
    const one=L.replace(/s$/,''), usual=Math.round(avg);
    const title=x=>x.kind==='Grape'?x.name:x.kind==='Region'?`${L.charAt(0).toUpperCase()+L.slice(1)} from ${x.name}`:x.kind==='Producer'?`${x.name}'s ${L}`
      :x.kind==='Country'?`${x.name} ${L}`:x.kind==='Price'?`${L.charAt(0).toUpperCase()+L.slice(1)} ${x.name.toLowerCase()}`:x.kind==='Where'?`${L.charAt(0).toUpperCase()+L.slice(1)} you had at ${x.name}`:`${L.charAt(0).toUpperCase()+L.slice(1)} ${x.name.toLowerCase()}`;
    const strength=x=>Math.abs(x.lift)>=2.5?(x.lift>0?'Your clearest favourite':'Clearly not your thing'):Math.abs(x.lift)>=1.5?(x.lift>0?'A real favourite':'Usually not your thing'):(x.lift>0?'A gentle lean':'A slight drag');
    const describe=x=>{
      const st=this.styleWords(x.ws,p.axes), fl=this.flavourWords(x.ws);
      const character=st.length||fl.length?`${st.length?this._list(st).charAt(0).toUpperCase()+this._list(st).slice(1):'Often'}${fl.length?`${st.length?', with':''} ${this._list(fl)}`:''}.`:null;
      const pts=Math.round(Math.abs(x.avg-usual));
      const evidence=x.lift>0?`${x.count} bottles, usually around ${x.avg}${pts>=1?`: about ${pts} point${pts===1?'':'s'} above your usual ${usual}`:''}.`
        :`${x.count} bottles, usually around ${x.avg}${pts>=1?`: about ${pts} point${pts===1?'':'s'} below your usual ${usual}`:''}.`;
      const ex=[...x.ws].sort((a,b)=>x.lift>0?b.rating-a.rating:a.rating-b.rating).slice(0,2);
      return {...x,title:title(x),strength:strength(x),character,evidence,examples:ex,ws:undefined};
    };
    // Things you'd name on a wine list (a grape, a region, a producer) come before a price band,
    // an age or a whole country, which only fill in when nothing more specific stands out.
    const named=x=>['Grape','Region','Producer'].includes(x.kind)?0:1;
    const favs=[...up].sort((a,b)=>named(a)-named(b)).slice(0,3).map(describe), nots=[...down].sort((a,b)=>named(a)-named(b)).slice(0,2).map(describe);
    // The portrait: what their best third is like, and the favourites by name.
    const bStyle=this.styleWords(best,p.axes), bFl=this.flavourWords(best,3);
    const names=favs.filter(f=>named(f)===0).slice(0,2).map(f=>f.kind==='Producer'?`${f.name}'s bottles`:f.name);
    const portrait=(bStyle.length||bFl.length||names.length)?`You love ${bStyle.length?this._list(bStyle)+' ':''}${L}${bFl.length?` with ${this._list(bFl)}`:''}${names.length?`, ${names.length>1?'above all':'especially'} ${this._list(names)}`:''}.`:null;
    const headline=portrait||(styleAll[0]?styleAll[0].text:null)||(up[0]?`${up[0].name} lifts your ratings most: ${up[0].count} bottles averaging ${up[0].avg}, ${up[0].lift>0?'+':''}${up[0].lift} on your average.`
      :flat?`You rate your ${L} very evenly, mostly between ${loCut} and ${hiCut}.`:null);
    const bands=kind=>Object.values(groups).filter(g=>g.kind===kind&&g.ws.length>=2).map(g=>({name:Object.keys(g.names)[0],count:g.ws.length,avg:Math.round(g.ws.reduce((a,w)=>a+w.rating,0)/g.ws.length)})).sort((a,b)=>b.avg-a.avg);
    return {ready:true,n,avg:Math.round(avg*10)/10,usual,bestAvg,hiCut,loCut,flat,style:styleAll,up:up.map(({ws,...x})=>x),down:down.map(({ws,...x})=>x),favs,nots,portrait,money,age,headline,
      bands:{price:bands('Price'),age:bands('Age'),where:bands('Where')}};
  },

  /* Your rules: three things to do next time they're buying, written from what the profile already
     knows (WineDNA.loves, Explore Next), so the tab leads with the decision rather than the data.
     - reach: the grape, region or producer that lifts their ratings most, with the price band
       that lifts them too when there is one ("Reach for Sangiovese, over £36");
     - skip: the one that holds them back most, else a price band that does;
     - try: Explore Next's top pick for the type, which they haven't had.
     Each carries its evidence in a line and where a tap goes (a region's page, Explore). Below
     LOVES_MIN rated wines there's one rule: rate more. `explore` is ExploreNext.suggest's answer. */
  rules(p,explore){
    const L=(this.NOUNS[p.typeKey]||['wine','wines'])[1], lv=p.loves, out=[];
    const named=x=>['Grape','Region','Producer'].includes(x.kind);
    const band=x=>{ const n=x.name; if(/^Over /.test(n)) return 'over '+n.slice(5); if(/^Under /.test(n)) return 'under '+n.slice(6); const cur=(n.match(/^[^0-9]*/)||[''])[0]; return 'between '+n.replace('–',' and '+cur); };
    const pts=x=>`${x.count} bottles, average rating ${x.avg}: ${Math.abs(x.lift)>=1?Math.round(Math.abs(x.lift)):1} point${Math.round(Math.abs(x.lift))===1?'':'s'} ${x.lift>0?'above':'below'} your average ${lv&&lv.usual}.`;
    if(lv&&lv.ready){
      const up=lv.up.find(named), upPrice=lv.up.find(x=>x.kind==='Price');
      if(up) out.push({kind:'reach',lead:`Reach for ${up.kind==='Producer'?up.name+"'s bottles":up.name}${upPrice?`, ${band(upPrice)}`:''}`,why:pts(up),name:up.name,link:up.kind==='Region'&&RegionInfo.listed(up.name)?{region:up.name}:null});
      const down=lv.down.find(named), downPrice=lv.down.find(x=>x.kind==='Price');
      if(down) out.push({kind:'skip',lead:`Skip ${down.kind==='Producer'?down.name+"'s bottles":down.name}`,why:pts(down),name:down.name,link:down.kind==='Region'&&RegionInfo.listed(down.name)?{region:down.name}:null});
      else if(downPrice) out.push({kind:'skip',lead:`Skip ${L} ${band(downPrice)}`,why:pts(downPrice),name:downPrice.name,link:null});
    }
    const pick=explore&&explore.picks&&explore.picks[0];
    if(pick) out.push({kind:'try',lead:`Try ${pick.style.name}`,why:(pick.why||'').split('. ')[0].replace(/\s*\([^)]*\)/,'').replace(/\.?$/,'.'),name:pick.style.name,link:{explore:true}});
    if(!out.length){ const need=Math.max(0,this.LOVES_MIN-p.scored.length); out.push({kind:'more',lead:need?`Rate ${need} more ${need===1?L.replace(/s$/,''):L}`:`Rate a few more ${L}`,why:`Your rules appear once there's enough to go on.`,name:'',link:null}); }
    return out.slice(0,3);
  },

  /* Their house wines: the bottles they keep coming back to, rather than just their top scores.
     A wine earns a place by being had more than once (times_consumed), marked to buy again, or
     hearted (Favorites); more of those, then a higher score, rank it higher. A wine they scored
     under 80 never counts. */
  HOUSE_MAX:6,
  houseWines(p){
    return p.wines.filter(w=>!(w.rating>0&&w.rating<ParkerScale.DISLIKED)).map(w=>{ // one they scored under 80 isn't a house wine, however often it's been opened
      const times=w.times_consumed||1, fav=typeof Favorites!=='undefined'&&Favorites.has(w), again=w.buy_again===true;
      const why=[]; if(times>=2) why.push(`had ${times} times`); if(again) why.push("you'd buy it again"); if(fav) why.push('a favourite');
      return why.length?{wine:w,times,fav,again,why,rank:(times-1)*2+(again?2:0)+(fav?2:0)+(w.rating||0)/50}:null;
    }).filter(Boolean).sort((a,b)=>b.rank-a.rank).slice(0,this.HOUSE_MAX);
  },

  // Where they drink a lot vs where they score highest, and what to rethink.
  favourites(p){
    const rank=list=>list.filter(x=>x.scored>=2&&x.avg!=null);
    const regions=rank(p.regionStats), grapes=rank(p.grapeStats);
    const bottles=x=>p.wines.filter(w=>x.kind==='region'?this.region(w)===x.name:(w.grapes||[]).some(g=>this.grape(g)===x.name)).map(w=>w.name).sort().join('|');
    const best=list=>[...list].filter(x=>x.avg>=ParkerScale.LOVED-5).sort((a,b)=>b.avg-a.avg||b.count-a.count).slice(0,3);
    return {
      regions:best(regions), grapes:best(grapes),
      mostScanned:[...p.regionStats].sort((a,b)=>b.count-a.count)[0]||null,
      // A low-scoring region and the grape that makes it are usually the same bottles: show one line.
      rethink:(()=>{ const out=[]; const low=[...regions.map(x=>({...x,kind:'region'})),...grapes.map(x=>({...x,kind:'grape'}))].filter(x=>x.avg<ParkerScale.DISLIKED).sort((a,b)=>a.avg-b.avg);
        low.forEach(x=>{ const same=out.find(o=>bottles(o)===bottles(x)); if(same){ same.also=x.name; } else if(out.length<2) out.push({...x}); }); return out; })(),
      disliked:[...p.disliked].sort((a,b)=>a.rating-b.rating).slice(0,3),
      // Bottles they said they'd buy again: their own shortlist for the next shop.
      buyAgain:p.wines.filter(w=>w.buy_again===true).sort((a,b)=>(b.rating||0)-(a.rating||0)).slice(0,4)
    };
  },

  /* A wine's price in the user's currency: what they paid when they told us, otherwise Claude's
     shop-price estimate from the scan. */
  // Had at a restaurant or bar (TastingExtras' had_at), so what they paid was a wine-list price.
  hadOut(w){ return !!w&&(w.had_at==='restaurant'||w.had_at==='bar'); },
  /* What the bottle costs in a shop: priceOf, except that a price paid on a wine list is passed over
     for the shop price or the label's estimate. The sommelier script's shop budget reads it. */
  shopPriceOf(w,rc){
    if(!this.hadOut(w)) return this.priceOf(w,rc);
    return this.priceOf({...w,price_paid:null},rc);
  },
  priceOf(w,rc){
    rc=rc||Regional.current(); const fx=USD_FX[rc.code]||1;
    const pp=w.price_paid;
    if(pp&&pp.amount>0) return pp.code===rc.code?pp.amount:pp.amount/(USD_FX[pp.code]||1)*fx;
    // Then the shop price the Price tab showed (fetchRetailEstimate saves it), then the label guess.
    const sp=w.shop_price;
    if(sp&&sp.amount>0) return sp.code===rc.code?sp.amount:sp.amount/(USD_FX[sp.code]||1)*fx;
    return w.price_usd>0?w.price_usd*fx:null;
  },

  /* Price against score, in local currency. Prices are what the user paid where they said,
     otherwise estimates, and are labelled that way. Needs 6+ scored, priced wines. */
  value(p){
    const rc=Regional.current();
    const ws=p.scored.map(w=>({w,price:this.priceOf(w,rc)})).filter(x=>x.price>0);
    if(ws.length<6) return null;
    const hi=ws.filter(x=>x.w.rating>=ParkerScale.LOVED), rest=ws.filter(x=>x.w.rating<ParkerScale.LOVED);
    const money=v=>`${rc.base}${Math.round(v)}`;
    const sorted=[...ws].sort((a,b)=>a.price-b.price);
    const median=sorted[Math.floor(sorted.length/2)].price;
    const bestValue=hi.filter(x=>x.price<=median).sort((a,b)=>b.w.rating-a.w.rating||a.price-b.price).slice(0,3)
      .map(x=>({wine:x.w,price:money(x.price),paid:!!(x.w.price_paid&&x.w.price_paid.amount>0)}));
    const r=this._r(ws.map(x=>x.price),ws.map(x=>x.w.rating));
    let verdict=null;
    if(hi.length>=2&&rest.length>=2){
      const hiP=this._mean(hi.map(x=>x.price)), restP=this._mean(rest.map(x=>x.price));
      const L=p.label.toLowerCase(), cmp=`(${money(hiP)} vs ${money(restP)})`;
      verdict=hiP<restP*0.9
        ?{kind:'cheaper',text:`Your Outstanding ${L} actually cost less than the rest on average ${cmp}. Price is no guide to what you'll love, so trust your own picks.`}
        :hiP<=restP*1.15
          ?{kind:'flat',text:`Your Outstanding ${L} cost about the same as the rest ${cmp}. Spending more hasn't bought you more enjoyment, so there's no need to trade up to find wines you love.`}
          :r>=0.3
            ?{kind:'pays',text:`Your Outstanding ${L} cost more on average ${cmp}, and higher prices have tended to mean higher ratings for you. Stepping up can pay off, especially within your sweet spot.`}
            :{kind:'loose',text:`Your Outstanding ${L} cost a little more on average ${cmp}, but across all your ${L} price and rate barely move together. A higher price hasn't reliably meant a better bottle for you.`};
    }
    // Their average score in each price band, the bottles in it best first, and the band their
    // scores are highest in (from two bottles): the picture Value opens on.
    const cuts=this.PRICE_BANDS[rc.code]||this.PRICE_BANDS.USD;
    const bands=cuts.map((lo,i)=>{ const hiP=cuts[i+1]; const b=ws.filter(x=>x.price>=lo&&(hiP==null||x.price<hiP)).sort((p,q)=>q.w.rating-p.w.rating);
      return {label:lo===0?`Under ${money(hiP)}`:hiP==null?`${money(lo)} +`:`${money(lo)} – ${money(hiP)}`,n:b.length,avg:b.length?Math.round(this._mean(b.map(x=>x.w.rating))):null,
        bottles:b.map(x=>({wine:x.w,price:money(x.price),paid:!!(x.w.price_paid&&x.w.price_paid.amount>0)}))}; }).filter(b=>b.n>0);
    const top=bands.filter(b=>b.n>=2).sort((a,b)=>b.avg-a.avg)[0]||null;
    const dearest=bands[bands.length-1];
    const bandVerdict=top?`Your best ratings come from ${top.label} (average ${top.avg})${dearest&&dearest!==top&&dearest.avg!=null&&dearest.avg<=top.avg?': spending more hasn\'t bought you better':''}.`:null;
    return {n:ws.length,paid:ws.filter(x=>x.w.price_paid&&x.w.price_paid.amount>0).length,code:rc.code,sweetSpot:hi.length>=2?SommelierScript.budget(hi.map(x=>x.w),rc):null,bestValue,verdict,bands,topBand:top?top.label:null,bandVerdict};
  },

  // Blind Call guesses made after scanning these wines (accuracy 0–1 per wine).
  blindCall(wines){
    const acc=[];
    wines.forEach(w=>{
      const key='vinterest_blindcall_result_'+((w.name||'')+'_'+(w.vintage||'nv')).replace(/\s/g,'_');
      try{ const r=JSON.parse(Store.get(key)||'null'); if(r&&typeof r.accuracy==='number') acc.push(r.accuracy); }catch(e){}
    });
    return acc.length?{played:acc.length,accuracy:Math.round(this._mean(acc)*100)}:null;
  },

  // One plain sentence per bar, from the user's own wines only (no generic grape claims).
  axisNote(p,k){
    const ws=p.chosen.filter(w=>typeof this.axisValue(w,k)==='number');
    if(ws.length<2) return null;
    const A=this.AXES[k], lvl=this.level(p.avg[k]);
    const sorted=[...ws].sort((a,b)=>this.axisValue(b,k)-this.axisValue(a,k));
    const top=sorted[0], bottom=sorted[sorted.length-1];
    const word={high:A.high.toLowerCase(),mid:'medium',low:A.low.toLowerCase()}[lvl];
    let s=`The ${p.label.toLowerCase()} you choose are ${word} on average, from ${bottom.name} at the ${A.lowAdj.split(',')[0]} end to ${top.name} at the ${A.highAdj.split(',')[0]} end.`;
    const sig=p.signals.find(x=>x.axis===k);
    if(sig) s+=` Your Outstanding ones lean ${sig.adj}.`;
    return s;
  },

  // How their choices are changing: bottles per period, and places/grapes new to them.
  _fmt:{},
  journey(wines){
    const dated=wines.filter(w=>w.scanned_at||w.last_scanned).map(w=>({w,d:new Date(w.scanned_at||w.last_scanned)})).filter(x=>!isNaN(x.d)).sort((a,b)=>a.d-b.d);
    if(dated.length<3) return [];
    const span=(dated[dated.length-1].d-dated[0].d)/86400000;
    const g=span<=10?'day':span<=70?'week':span<=700?'month':'year';
    const key=d=>g==='day'?d.toISOString().slice(0,10):g==='week'?d.getFullYear()+'-'+Math.ceil(((d-new Date(d.getFullYear(),0,1))/86400000+1)/7):g==='month'?d.getFullYear()+'-'+d.getMonth():String(d.getFullYear());
    const lab=d=>g==='year'?String(d.getFullYear()):(this._fmt[g==='month'?'m':'d']||(this._fmt[g==='month'?'m':'d']=new Intl.DateTimeFormat('en',g==='month'?{month:'short',year:'2-digit'}:{month:'short',day:'numeric'}))).format(d); // kept: making one is slow
    const seenR=new Set(), seenG=new Set(), buckets=new Map();
    dated.forEach(({w,d})=>{
      const k=key(d); if(!buckets.has(k)) buckets.set(k,{label:lab(d),count:0,newRegions:[],newGrapes:[],scores:[]});
      const b=buckets.get(k); b.count++; if(w.rating>0) b.scores.push(w.rating);
      const r=this.region(w); if(r&&!seenR.has(r)){ seenR.add(r); b.newRegions.push(r); }
      (w.grapes||[]).map(x=>this.grape(x)).filter(Boolean).forEach(x=>{ if(!seenG.has(x)){ seenG.add(x); b.newGrapes.push(x); } });
    });
    return [...buckets.values()].slice(-6).map(b=>({...b,unit:g,avgScore:b.scores.length?Math.round(this._mean(b.scores)):null}));
  },

  /* The facts the Claude-written summary is allowed to use, so it can only restate what's true. */
  summaryFacts(p){
    const f=[];
    f.push(`Wine type: ${p.label}. ${p.wines.length} scanned, ${p.scored.length} rated on the 100-point scale, ${p.loved.length} rated 90+ (Outstanding).`);
    f.push(`Personality label: ${p.personality} (based on ${p.basis==='loved'?'their 90+ wines':'all the wines they chose'}).`);
    f.push(`Style of the wines they choose: ${p.axes.filter(k=>p.avg[k]!=null).map(k=>`${this.AXES[k].name.toLowerCase()} ${this.level(p.avg[k])}`).join(', ')}.`);
    p.signals.forEach(s=>f.push(`Preference signal: ${s.text} ${s.detail}`));
    // What they love, on their own scale (WineDNA.loves): the summary's "What You Love" is built from this.
    const lv=p.loves;
    if(lv&&lv.ready){
      f.push(`Their usual rating for ${p.label.toLowerCase()} is ${lv.usual}; their best third rate ${lv.hiCut}+.`);
      if(lv.portrait) f.push(`What they love, in a line: ${lv.portrait}`);
      lv.favs.forEach(x=>f.push(`What they love: ${x.title}${x.also?` (also ${x.also})`:''}. ${x.strength}. ${x.character||''} ${x.evidence} Best bottles: ${x.examples.map(w=>`${w.name} (${w.rating})`).join(', ')}.`));
      lv.nots.forEach(x=>f.push(`Less their thing: ${x.title}${x.also?` (also ${x.also})`:''}. ${x.character||''} ${x.evidence} Lowest: ${x.examples.map(w=>`${w.name} (${w.rating})`).join(', ')}.`));
      [lv.money,lv.age].filter(Boolean).forEach(x=>f.push(x));
    } else {
      if(p.favourites.regions.length) f.push(`Highest-rated regions: ${p.favourites.regions.map(r=>`${r.name} (${r.count} bottles, avg ${r.avg})`).join('; ')}.`);
      if(p.favourites.grapes.length) f.push(`Highest-rated grapes: ${p.favourites.grapes.map(g=>`${g.name} (${g.count}, avg ${g.avg})`).join('; ')}.`);
    }
    if(p.favourites.disliked.length) f.push(`Rated below 80: ${p.favourites.disliked.map(w=>`${w.name}${w.region?' from '+w.region:''} (${w.rating})`).join('; ')}.`);
    if(p.value&&p.value.verdict) f.push(`Value: ${p.value.verdict.text}`);
    return f.join('\n');
  }
};
