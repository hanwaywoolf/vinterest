/* How well a wine goes with a dish, from the dish itself (docs/seller.md "Pairing"; Carey, 8 Dec 2026: pair against
   the dish, not only against the wine the restaurant would pour beside it). No call: the dish's words (its name,
   description, section, and the main ingredient and flavours Agency's reading wrote) give what it is made of and how,
   and a fixed table of pairing rules sets that against the wine's style figures (body, acidity, tannin, sweetness, 1
   to 5) and its kind. Every point given or taken carries its reason, so a pair can be read and argued with.

   The rules are the ones a sommelier would call textbook (tests/seller.spec.js holds a set of them, pairs nobody
   argues over and clashes nobody pours, and fails if the table stops agreeing):
   - the wine's weight meets the dish's: a big red buries sole, a light white disappears under a ribeye;
   - tannin wants protein and fat, and turns bitter or metallic against raw fish, shellfish, miso, soy and chilli heat;
   - fat, cream, fried food and anything sharp want acidity at least as high;
   - a dessert wants a wine at least as sweet, and dark chocolate, coffee or nuts a fortified or sweet red;
   - a sweet wine with a savoury main is wrong, except with heat, blue cheese or foie gras;
   - bubbles and high acidity are made for fried, salty food, the raw bar and oysters.
   Then the evidence we hold that isn't a rule: the grape's own checked food line in knowledge.json and what the
   producer says to pour it with. Each names food the dish is made of, or doesn't.

   A pair `ok` has no clash and a score of at least PASS. SellerPairCheck (below) is the second opinion: Vinny reads
   the pairs a pitch would show, as a head sommelier, and a pair he calls poor or a clash isn't shown or written for. */
const SellerPair={
  PASS:55, BASE:60,
  // What a dish is made of, by family, from its words. The first family to match is its main; the rest are noted.
  FAMILY:[
    ['oyster',/\boysters?\b/],['caviar',/\bcaviar|\broe\b/],['raw',/\bsushi|sashimi|nigiri|maki|crudo|carpaccio|tartare|ceviche|tataki|usuzukuri|poke\b|raw bar/],
    ['shellfish',/\bprawns?|shrimps?|lobster|crab|scallops?|langoustine|mussels?|clams?|seafood|tower|bisque|calamari|squid|octopus/],
    ['oily',/\bsalmon|tuna|mackerel|sardines?|trout|\beel\b|unagi|hamachi|yellow ?tail|toro|akami/],
    ['fish',/\bfish|\bcod\b|halibut|\bsole\b|sea ?bass|seabass|branzino|turbot|hake|haddock|snapper|monkfish|bream|pollock|swordfish/],
    ['dessert',/\bchocolate|tart\b|cake|mousse|cr[eè]me br[uû]l[eé]e|tiramisu|panna cotta|sorbet|ice cream|gelato|pudding|souffl|pavlova|cheesecake|brownie|meringue|custard|profiterole/],
    ['blue',/\b(blue|stilton|roquefort|gorgonzola)\b(?!.*gnocchi)/],['foie',/\bfoie/],
    ['beef',/\bbeef|steak|filet|fillet|ribeye|rib eye|rib-eye|striploin|sirloin|porterhouse|t-?bone|tomahawk|wagyu|kobe|brisket|short rib|burger|tenderloin|tartare|carpaccio|bavette|hanger|onglet|picanha/],
    ['lamb',/\blamb|mutton|hogget/],['game',/\bvenison|duck|pigeon|squab|rabbit|hare|boar|game\b|elk|bison/],
    ['pork',/\bpork|\bham\b|jam[oó]n|prosciutto|chorizo|sausage|bacon|pancetta|porchetta|\bbelly\b|charcuterie|salumi|guanciale/],
    ['poultry',/\bchicken|\bhen\b|turkey|quail|poussin|poultry|guinea fowl/],
    ['cheese',/\bcheese|burrata|mozzarella|parmesan|parmigiano|pecorino|manchego|comt[eé]|cheddar|\bbrie\b|camembert|\bgoat|ricotta|halloumi|feta/],
    ['mushroom',/\bmushroom|truffle|porcini|morel|chanterelle|cep\b/],
    ['pasta',/\bpasta|risotto|gnocchi|ravioli|tagliatelle|pappardelle|spaghetti|linguine|rigatoni|orecchiette|lasagn|agnolotti|pizza/],
    ['veg',/\bsalad|vegetable|asparagus|\bbeet|squash|cauliflower|carrot|tomato|aubergine|eggplant|kale|spinach|broccoli|leek|pea\b|peas\b|bean/],
  ],
  // How it is cooked, what's on it and what it tastes of: each a feature the rules read.
  FEATURE:{
    char:/\bgrill|char|smok|bbq|barbecue|seared|flame|wood[- ]fired|plancha|blackened/, braise:/\bbrais|stew|slow[- ]cook|confit|ragu|rag[uù]|osso|daube|bourguignon|cassoulet/,
    fried:/\bfried|fry|fries|tempura|crispy|crisp|katsu|schnitzel|fritt|croquet|panko|battered|rings\b/, cream:/\bcream|butter|beurre|hollandaise|b[ée]arnaise|mornay|aioli|mayo|cheese|gratin|carbonara|alfredo|bisque|velout|truffle/,
    sharp:/\bcitrus|lemon|lime|yuzu|ponzu|vinaigrette|pickl|vinegar|caper|tomato|ceviche|tamarind|sumac|kimchi|cocktail sauce/,
    umami:/\bmiso|soy|teriyaki|dashi|anchov|parmesan|parmigiano|mushroom|truffle|gochujang|fish sauce|umami|wagyu|aged/,
    spice:/\bspic|chil+i|serrano|jalape|habanero|sriracha|harissa|gochujang|szechuan|sichuan|curry|nduja|'nduja|peppercorn|wasabi|pepper sauce|hot sauce|kimchi|piri/,
    sweetish:/\bhoney|maple|glaze|teriyaki|hoisin|caramel|bbq|barbecue|sweet chil|\bfig\b|\bdates?\b|\bjam\b|apple|\bpear\b|\bplum\b|cherr/,
    dark:/\bchocolate|coffee|espresso|mocha|caramel|toffee|\bnuts?\b|pecan|walnut|hazelnut|almond|praline|\bdates?\b/, salty:/\bsalt|olive|anchov|caper|prosciutto|jam[oó]n|parmesan|soy|cured|pancetta/,
  },
  // A family's weight (how much body it wants) and the most tannin it takes before it turns bitter or metallic.
  WEIGHT:{oyster:1,caviar:1,raw:2,shellfish:2,fish:2,oily:3,veg:2,pasta:3,mushroom:3,cheese:3,poultry:3,pork:3,foie:4,blue:4,game:4,lamb:4,beef:5,dessert:3},
  TANNIN:{oyster:1,caviar:1,raw:1,shellfish:1,fish:2,oily:3,veg:2,pasta:3,mushroom:4,cheese:3,poultry:3,pork:4,foie:2,blue:3,game:5,lamb:5,beef:5,dessert:5},
  // Words that say the same food in the grape's food line or the producer's note.
  SAY:{oyster:/oyster/,caviar:/caviar|roe/,raw:/sushi|sashimi|raw|crudo|tartare|ceviche/,shellfish:/shellfish|seafood|prawn|shrimp|lobster|crab|scallop|mussel|clam|langoustine/,
    oily:/salmon|tuna|trout|mackerel|oily fish/,fish:/fish|seafood|sole|cod|halibut|sea bass|turbot/,beef:/beef|steak|red meat|grilled meat|burger|rib/,lamb:/lamb|mutton/,game:/game|venison|duck|boar|rabbit/,
    pork:/pork|ham|jam[oó]n|charcuterie|salumi|sausage|chorizo|cured meat/,poultry:/chicken|poultry|turkey|white meat/,cheese:/cheese|manchego|parmesan|pecorino|comt|cheddar|goat/,blue:/blue cheese|stilton|roquefort|gorgonzola/,
    foie:/foie/,mushroom:/mushroom|truffle|earthy dishes|porcini/,pasta:/pasta|risotto|pizza/,veg:/vegetable|salad|asparagus/,dessert:/dessert|chocolate|tart|cake|pudding|fruit/},
  NAMES:{oyster:'oysters',caviar:'caviar',raw:'raw fish',shellfish:'shellfish',oily:'rich fish',fish:'white fish',beef:'beef',lamb:'lamb',game:'game',pork:'pork',poultry:'poultry',cheese:'cheese',blue:'blue cheese',foie:'foie gras',mushroom:'mushrooms',pasta:'pasta',veg:'vegetables',dessert:'dessert'},

  _memo:new WeakMap(),
  /* What a dish is: its main family, the others it holds and the features the rules read. */
  dish(d){ if(!d) return null; const have=this._memo.get(d); if(have) return have;
    const flav=(d.flav||[]).map(x=>String(x).toLowerCase()), t=' '+[d.name,d.desc,d.main,d.section,flav.join(' ')].join(' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'')+' ';
    const main=' '+[d.main,d.name].join(' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'')+' ';
    const fams=this.FAMILY.filter(([,re])=>re.test(t)).map(([k])=>k); let lead=(this.FAMILY.find(([,re])=>re.test(main))||[])[0]||fams[0]||null;
    const has={}; const tw=' '+[d.name,d.desc,d.main].join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')+' '; Object.entries(this.FEATURE).forEach(([k,re])=>{ has[k]=re.test(tw); }); // the dish's own words; the reading's flavours below
    if(flav.includes('salty')) has.salty=true; if(flav.includes('crispy')||flav.includes('fried')) has.fried=true;
    // The reading's own 'spicy' is trusted only where heat is likely; a mustard crust on a lamb rack isn't chilli.
    if(flav.includes('spicy')&&!['beef','lamb','game','pork'].includes(lead)) has.spice=true; if(flav.includes('umami')) has.umami=true; if(flav.includes('acidic')) has.sharp=true; if(flav.includes('creamy')||flav.includes('rich')) has.rich=true; if(flav.includes('charred')||flav.includes('smoky')) has.char=true;
    // A beef tartare or carpaccio is raw, but it is beef: it takes a red.
    if((/tartare|carpaccio|wagyu|kobe/.test(main))&&fams.includes('beef')&&!fams.some(k=>['oily','fish','shellfish'].includes(k))) lead='beef';
    const dessert=lead==='dessert'||/dessert|pudding|sweets?\b/.test(String(d.section||'').toLowerCase());
    const out={lead:dessert?'dessert':lead,fams,dessert,raw:fams.includes('raw')||fams.includes('oyster')||/\braw|chilled|crudo/.test(t),...has,
      tartare:/tartare|carpaccio/.test(t),fruitDessert:dessert&&!has.dark,bigShell:/lobster|crab|scallop|langoustine/.test(main),lean:/filet|fillet|tenderloin|mignon/.test(main)};
    this._memo.set(d,out); return out; },

  /* The wine as the rules read it. `w` is SellerMatch.shape() of a catalogue item or a list wine. */
  wine(sh){ const s=(sh&&sh.style)||{}, kind=sh.kind; return {kind,body:s.body||3,acid:s.acid||3,tannin:kind==='red'||kind==='orange'||(kind==='fortified'&&/port|ruby|lbv|vintage/.test(sh.text||''))?(s.tannin||(kind==='red'?3:1)):(s.tannin||0),sweet:s.sweet||1,bubbles:kind==='sparkling',red:kind==='red',
    fortified:kind==='fortified',vermouth:/vermouth|vermut/.test(sh.text||''),drySherry:kind==='fortified'&&(s.sweet||1)<=2,lead:sh.lead||null}; },

  /* The evidence beyond the rules: the grape's checked food line and the producer's own pairing note. */
  evidence(i,sh){ const out=[]; let g=null; try{ g=sh&&sh.lead?((_loadJSON('data/knowledge.json').grapes||{})[sh.lead]||{}).food:null; }catch(e){}
    if(g) out.push({from:'grape',name:sh.lead,text:String(g).toLowerCase()}); const n=i&&i.notes&&i.notes.food; if(n) out.push({from:'producer',text:String(n).toLowerCase()}); return out; },

  /* A score out of 100 for a wine shape with a dish, every point with its reason. */
  score(sh,d,ev){ const w=this.wine(sh), f=this.dish(d); if(!f||!sh||!sh.style) return null;
    let s=this.BASE; const good=[], bad=[], clash=[]; const plus=(n,t)=>{ s+=n; good.push({pts:n,t}); }, minus=(n,t)=>{ s-=n; bad.push({pts:-n,t}); }, no=t=>{ clash.push(t); };
    const fam=f.lead, food=this.NAMES[fam]||'the dish';
    // Desserts: only a sweet wine at least as sweet, and dark flavours want fortified or a sweet red.
    if(f.dessert){ if(w.sweet<4) no(`A dry wine tastes thin and sour against a dessert`); else if(f.dark&&!(w.fortified||w.red)&&w.sweet<5) minus(15,'Dark chocolate, coffee and nuts want a fortified wine or a sweet red');
      else if(f.dark&&(w.fortified||w.red)) plus(20,'Fortified richness for chocolate, coffee and nuts');
      else if(f.fruitDessert&&w.acid>=4) plus(20,'Sweet with the acidity to keep fruit fresh');
      else if(f.fruitDessert&&w.fortified) minus(10,'Too heavy and nutty for a fruit dessert');
      else plus(8,'As sweet as the dessert');
      if(w.vermouth) no('A vermouth is an aperitif, not a dessert wine');
      return this._done(s,good,bad,clash,w,f); }
    // A sweet wine with something savoury: wrong unless heat, blue cheese or foie gras ask for it.
    if(w.sweet>=4&&!w.drySherry){ if(fam==='blue'||fam==='foie'||f.fams.includes('blue')) plus(25,`Sweetness against the salt of ${food}`); else if(f.spice) minus(10,'Very sweet for a savoury dish, though heat takes some'); else no('A sweet wine with a savoury dish'); }
    // Weight.
    const want=(this.WEIGHT[fam]??3)+(fam==='shellfish'&&f.bigShell?1:0)-(fam==='beef'&&f.lean?1:0), weight=Math.min(5,want+(f.braise?1:0)+(f.rich&&want<4?0.5:0)-(f.raw&&want>1?0.5:0)), gap=Math.max(0,Math.abs(w.body-weight)-(f.lean&&w.red&&w.acid>=4?1:0)); // a lean cut and a bright red: Pinot with a filet
    if(gap<=0.5) plus(10,'The weight matches the dish'); else if(gap<=1.5) {} else if(gap<=2.5) minus(15,w.body>weight?`Heavier than ${food} wants`:`Light for ${food}`);
    else if(w.body>weight) { minus(30,`Would bury ${food}`); if(w.red&&w.tannin>=4&&weight<=2) no(`A big red over ${food}`); } else { minus(30,`Lost under ${food}`); if(!w.red&&want>=5&&w.body<=2) no(`A light white with ${food}`); }
    // Tannin.
    let tmax=this.TANNIN[fam]??3; if(f.spice) tmax=Math.min(tmax,2); if(f.umami&&['raw','fish','shellfish','oily'].includes(fam)) tmax=Math.min(tmax,1); else if(f.umami&&tmax<5&&/miso|soy/.test(String((d.desc||'')+' '+(d.name||'')).toLowerCase())) tmax=Math.min(tmax,2);
    if(w.tannin>tmax+1){ no(f.spice?'Tannin and chilli heat burn together':['raw','shellfish','oyster','caviar','fish'].includes(fam)?`Tannin turns metallic with ${food}`:f.umami?'Tannin turns bitter with miso and soy':`Too much tannin for ${food}`); }
    else if(w.tannin>tmax) minus(15,`Firmer tannin than ${food} likes`);
    else if(w.tannin>=3&&['beef','lamb','game'].includes(fam)) plus(f.char||f.rich?15:10,`Tannin to meet the protein and fat of ${food}`);
    // Colour where it is the whole question: red with the raw bar, a white beside red meat.
    if(w.red&&['oyster','caviar','raw'].includes(fam)&&!f.tartare) no(`A red with ${food}`);
    if(!w.red&&!w.bubbles&&['beef','lamb','game'].includes(fam)&&w.body<=3) minus(15,`A white or rosé is a stretch beside ${food}`);
    // Acidity.
    const acidWant=(f.sharp?4:0)||(f.fried||f.cream||f.rich?3:0);
    if(acidWant&&w.acid<acidWant) minus(f.sharp?15:10,f.sharp?'The dish is sharper than the wine: it will taste flat':'Wants more acidity to cut the richness');
    else if(acidWant&&w.acid>=4) plus(10,f.sharp?'Acidity to match the dish':'Acidity to cut the richness');
    // Bubbles and salt, fried food, the raw bar.
    if(w.bubbles&&(f.fried||f.salty||['oyster','caviar','raw','shellfish'].includes(fam))) plus(12,'Bubbles and acidity for salt, crisp and the raw bar');
    if(w.bubbles&&['beef','lamb','game'].includes(fam)&&!f.tartare) minus(15,`Bubbles are lost on ${food}`);
    if(w.drySherry&&(f.salty||['shellfish','raw','oyster','pork'].includes(fam))) plus(15,'A dry sherry is the classic with salty, cured and seafood plates');
    if(w.fortified&&!w.drySherry&&!f.dessert&&!(fam==='blue'||fam==='foie')) no('A fortified wine with a main course');
    if(w.vermouth) no('A vermouth is an aperitif');
    // Heat wants a little sweetness and no oak or alcohol, which the figures can't see beyond body.
    if(f.spice&&w.sweet>=2&&w.sweet<=3) plus(12,'A touch of sweetness to calm the heat'); else if(f.spice&&w.body>=5) minus(10,'Heat makes a big wine taste hotter');
    // Earthy dishes and the grapes that share it.
    if(fam==='mushroom'&&/pinot noir|nebbiolo|sangiovese|tempranillo|gamay/i.test(w.lead||'')) plus(10,'An earthy grape for mushrooms and truffle');
    // What we hold beyond the rules.
    (ev||[]).forEach(e=>{ const re=this.SAY[fam]; if(re&&re.test(e.text)) plus(e.from==='producer'?10:8,e.from==='producer'?`The producer pours it with ${food}`:`${e.name}'s classic matches include ${food}`); });
    return this._done(s,good,bad,clash,w,f); },
  _done(s,good,bad,clash,w,f){ const score=Math.max(0,Math.min(100,Math.round(clash.length?Math.min(s,30):s))); return {score,ok:!clash.length&&score>=this.PASS,good,bad,clash,dish:f}; },
  /* The one line a pair rests on: the clash, else its best reason. */
  why(r){ if(!r) return ''; return r.clash[0]||(r.good.slice().sort((a,b)=>b.pts-a.pts)[0]||{}).t||(r.bad[0]||{}).t||''; },
};

/* Vinny's second opinion on the pairs a pitch shows (Carey, 8 Dec 2026). The rules can't taste a sauce: once a brief
   is written, the dishes each shortlisted bottle would be written for go to Vinny in one call (purpose
   seller_pairing, prompts/seller-pairing.txt) as a head sommelier would read them, and each comes back good, fair,
   poor or a clash with a reason. Poor and clash aren't shown or written for; the fit score doesn't move, since a
   score shouldn't change with a call's mood. Kept with the prospect for this agency (`note('pairs')`), keyed by the
   bottle and dish, and asked only for pairs not read before. */
const SellerPairCheck={
  PURPOSE:'seller_pairing', PER:8, BATCH:48, HIDE:['poor','clash'],
  _key(item,dish){ return `${item}|${dish}`; },
  all(){ try{ return SellerProspect.noted('pairs')||{}; }catch(e){ return {}; } },
  of(item,dish){ return this.all()[this._key(item,dish)]||null; },
  hidden(item,dish){ const v=this.of(item,dish); return !!v&&this.HIDE.includes(v.v); },
  /* The pairs not yet read for these fits: each bottle's best PER dishes by the rules. */
  pending(fits){ const have=this.all(), out=[]; fits.forEach(f=>(f.suits||[]).slice(0,this.PER).forEach(s=>{ if(!have[this._key(f.item.id,s.dish.id)]) out.push({f,s}); })); return out; },
  _line(p,k){ const i=p.f.item, sh=SellerMatch.shape(i), st=sh.style||{}, d=p.s.dish;
    return `${k} | ${SellerCatalogue.label(i)} | ${sh.colour}${sh.grapes.length?', '+sh.grapes.join(', '):''}${sh.region?', '+sh.region:''} | body ${st.body}, acidity ${st.acid}, tannin ${st.tannin||0}, sweetness ${st.sweet} | ${d.name}${d.desc?': '+d.desc:''}${d.section?' ('+d.section+')':''}`; },
  prompt(pairs){ return _loadTextSync('prompts/seller-pairing.txt').replace('{{pairs}}',pairs.map((p,k)=>this._line(p,k+1)).join('\n')); },
  VERDICTS:['good','fair','poor','clash'],
  clean(j,pairs){ const out={}, rows=Array.isArray(j&&j.pairs)?j.pairs:Array.isArray(j)?j:[];
    rows.forEach(r=>{ const k=Number(r&&r.n)-1, p=pairs[k], v=String((r&&r.v)||'').toLowerCase(); if(!p||!this.VERDICTS.includes(v)) return; const why=String((r&&r.why)||'').replace(/\s+/g,' ').trim().slice(0,160);
      out[this._key(p.f.item.id,p.s.dish.id)]={v,why}; }); return out; },
  /* Reads what hasn't been read, a batch a call; resolves to how many were read and how many were turned down. */
  async review(fits){ const todo=this.pending(fits); if(!todo.length||typeof window==='undefined'||!window.claude) return {read:0,hid:0};
    let read=0, hid=0; for(let i=0;i<todo.length;i+=this.BATCH){ const part=todo.slice(i,i+this.BATCH);
      try{ const got=this.clean(TeamData._json(await window.claude.complete({purpose:this.PURPOSE,messages:[{role:'user',content:this.prompt(part)}]})),part); const n=Object.keys(got).length; if(!n) continue;
        read+=n; hid+=Object.values(got).filter(x=>this.HIDE.includes(x.v)).length; SellerProspect.note('pairs',{...this.all(),...got}); }catch(e){ this.lastError=(e&&e.message)||String(e); } }
    return {read,hid}; },
};
