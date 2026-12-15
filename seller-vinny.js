/* Vinny writes the visit brief (docs/seller.md "Vinny writes the brief"). SellerMatch works out everything that is a
   fact or a figure, with no call: the openings, the shortlist, where each bottle lands and the dishes it suits. The
   words were written by hand for Eloise (data/seller-brief-eloise.json); this is the same brief written by one call
   (purpose seller_brief, prompts/seller-brief.txt) for whichever restaurant is open, in the same shape, so the screens
   and SellerMatch.writtenFor don't change.

   What comes back is never trusted as it stands (clean):
   - only the openings and bottles asked about are kept, and only the dishes each bottle suits;
   - the figures each bottle was written `against` are stamped here from the engine, never taken from the answer, so
     a later change in matching holds its words back as it does the hand-written ones;
   - a piece that states an amount of money the facts never gave is dropped (a made-up price is worse than a gap);
   - a piece that repeats six words in a row from an earlier piece is dropped (the rule the tests hold the brief to).
   A bottle whose one thing to say was dropped is left unwritten and shows its figures alone.

   The brief written in a visit is kept in memory only (seller-store.js): a prospect's brief belongs on a server once
   Seller has accounts. `npm run seller:brief -- <seed>` runs the same call and writes it to data/ for the build. */
const SellerVinny={
  /* Two writers (Carey's blind ballot of 28 Nov 2026, 89 rows, and his word on 3 Dec to go by it): the pieces about
     the buyer's own list (the openings, the one thing to say, why it sells, the price, the objections) are written on
     the stronger model, purpose seller_brief; the pieces about the wine and the food (the wine, at the table, the dish
     lines), where the quicker model's shorter, plainer lines were preferred, on purpose seller_wine. Each bottle is
     therefore two calls, joined before the checks, which run over the whole brief as before. */
  WINE:'seller_wine', STORY:['The wine','Why it sells','At the table','The price'], HALF:{list:['Why it sells','The price'],wine:['The wine','At the table']},
  ASK:{all:'every piece described below.',
    list:'ONLY "say", the two story parts "Why it sells" and "The price" (in that order), and "objections". Leave out "The wine", "At the table" and "dishes": another call writes those, so do not cover what the wine tastes like or which food it suits.',
    say:'ONLY "say" for each bottle in this call: one new line. Leave out "story", "dishes" and "objections", which are already written.',
    wine:'ONLY the two story parts "The wine" and "At the table" (in that order), and "dishes". Leave out "say", "Why it sells", "The price" and "objections": another call writes those, so do not argue the price or where the bottle sits on the list.'},
  PURPOSE:'seller_brief', WORDS:{opening:60,say:55,story:90,dish:42,q:30,a:70}, BASIS:['sheet','list','guide','estimate'],
  _doc:null, _busy:null, last:null, progress:null, // progress: {did, total, at, eta:{secs}} for the bar at the top (SellerWork)
  /* The brief written this visit for the restaurant that's open, if any. */
  held(){ const d=this._doc, a=(SellerCatalogue.agency()||{}).name; return d&&d.venue===SellerMatch.venue().name&&(!d.agency||!a||d.agency===a)?d:null; },
  set(doc){ this._doc=doc||null; SellerProspect.keepBrief(this._doc); try{ window.dispatchEvent(new CustomEvent('vinterest:seller-brief')); }catch(e){} },
/* Start the words again for the restaurant that's open: every pitch, opening line and spirit line Vinny wrote for
     this agency goes (from the device and, signed in, the shared space), the figures stay, and the brief can be
     written fresh. Only what was written in the app: a brief that ships in the build is not ours to clear. */
  reset(){ if(this._busy||!this.held()) return false; this.last=null; this.set(null); SellerMatch.pick(null); return true; },
    market(){ return SellerMarket.get().name; },

  /* ---- what Vinny is told ---- */
  _opening(o){ const names=o.wines.slice(0,3).map(f=>SellerCatalogue.label(f.item)).join('; ');
    return `${o.k} | ${o.kind} | ${o.title} | ${o.engineFact||o.fact||''} | ${(o.facts||[]).map(x=>`${x.label}: ${x.text}`).join(' · ')}${names?` · Our bottles: ${names}`:''}`; },
  _bottle(f){ const i=f.item, L=f.landing, m=SellerMatch.maths(f), M=n=>TeamData.money(Math.round(n)), M2=n=>SellerCatalogue.money(n,2), n=i.notes||{}, b=i.basis||{}, est=k=>b[k]&&b[k]!=='sheet'?' (inferred)':'';
    const lines=[`BOTTLE ${i.id}: ${SellerCatalogue.label(i)}${i.vintage&&!SellerCatalogue.label(i).includes(String(i.vintage))?' '+i.vintage:''}, ${SellerCatalogue.format(i)||'750ml'}`,
      `What it is: ${SellerMatch.about(i)}${b.flavours&&b.flavours!=='sheet'?' (flavours inferred from the grape and style)':''}`,
      `From: ${SellerMatch.placeLine(i)}${est('region')}. Grapes: ${SellerMatch.grapeLine(i)||'not given'}${est('grapes')}. Style: ${SellerMatch.styleWords(i)}${est('style')}.${i.abv?` ${i.abv}% alcohol.`:''}${i.sugar!=null?` Sugar ${i.sugar} g/L.`:''}${i.ageing?` Ageing: ${i.ageing}.`:''}${(i.certs||[]).length?` ${i.certs.join(', ')}.`:''}`,
      SellerAcclaim.of(i).length?`Critics and awards (quote exactly as written, with the name, or not at all): ${SellerAcclaim.of(i).map(x=>SellerAcclaim.line(x)).join('; ')}.`:null,
      n.taste?`Producer's tasting note: ${SellerMatch.sentences(n.taste,3)}`:null,
      n.food?`Producer on food: ${SellerMatch.sentences(n.food,2)}`:null, n.made?`How it's made: ${SellerMatch.sentences(n.made,3)}`:null, String(i.house||'').trim().length>=SellerMatch.STORY_MIN?`The house: ${SellerMatch.sentences(i.house,3)}`:null, n.vines?`The vineyard: ${SellerMatch.sentences(n.vines,2)}`:null,
      `The restaurant pays ${M2(i.price)} a bottle, ${M2(m.cost)} for a case of ${i.ucs}. Supply: ${SellerCatalogue.supply(i).line}. ${i.listingLabel||''}`.trim(),
      `On the restaurant's list it lands at ${M(L.bottle)} a bottle${L.glass?` and ${M(L.glass)} a glass`:''}, ${L.x.toFixed(1)} times cost${L.lifted?` (the restaurant's usual ${L.usualX.toFixed(1)} times would put it under its cheapest bottle, so it goes on at the entry price)`:''}.${L.beside?` Level with it: ${TeamData.short(L.beside.w)} at ${M(L.beside.p)}.`:''}${L.below?` Just below it: ${TeamData.short(L.below.w)} at ${M(L.below.p)}.`:''}${L.above?` Just above it: ${TeamData.short(L.above.w)} at ${M(L.above.p)}.`:''}`,
      m.sweet?`Poured by the ${SellerMarket.get().pour.label} glass: ${m.pours} pours a bottle at ${M2(m.pourCost)} cost each.`:m.pourCost&&L.glass?`By the glass: ${SellerMatch.POURS} pours a bottle, ${M2(m.pourCost)} cost a pour.`:null,
      `Answers: ${f.fills.filter(o=>o.kind!=='house').map(o=>o.title).join('; ')||'no single opening'}`,
      `Fit ${f.score}. For it: ${f.reasons.filter(r=>r.pts>0).map(r=>r.text).join('; ')}.${f.reasons.some(r=>r.pts<0)?` Against it: ${f.reasons.filter(r=>r.pts<0).map(r=>r.text).join('; ')}.`:''}`,
      f.suits.length?'Dishes it suits (dish id | dish | description | the nearest wine on their list for it, by our pairing):':'Dishes it suits: none found',
      ...SellerMatch.toWrite(f.suits,this.DISH_MAX,f.item).map(s=>`  ${s.dish.id} | ${s.dish.name} | ${s.dish.desc||''} | ${s.like?`${TeamData.short(s.like)}${s.like.bottle?' at '+s.like.bottle:''}`:'none'}`)];
    return lines.filter(Boolean).join('\n'); },
  /* Their list as printed and nothing else. A rep has the wine list, the cocktail list and the menu: never what sells
     (Teams' demo restaurants carry invented sales, and TeamBuyer's own list lines include them), and never what is
     poured with which dish, which is our pairing. */
  _list(){ return TeamBuyer.wines().map(w=>`${w.id} | ${TeamData.label(w)} | ${w.type} | ${(w.grapes||[]).join(', ')||'?'} | ${[w.region,w.country].filter(Boolean).join(', ')} | ${[w.glass&&'glass '+w.glass,w.bottle&&'bottle '+w.bottle].filter(Boolean).join(', ')||'no price printed'}`).join('\n'); },
  /* A line that says where a fact came from, or that one is missing (Carey, 28 Nov 2026: the sheet has been read and
     worked out already; a rep states what the wine is, and a grape tells you what it tastes of). */
  SOURCE:/\b(product |sell |spec |tech )?sheets?\b|\b(tasting )?notes? (are|were|is|was)(n't| not) (given|provided|listed|supplied)\b|\b(gives?|lists?|has|carries|offers?) no (tasting )?notes?\b/i,
  /* A line that talks about the buyer instead of to them (Carey, 28 Nov 2026: a rep says "your list", "your three
     Chardonnays", "you pay"; never "their list" or "they pay"). Guests, servers and producers stay "they". */
  VOICE:/\b(they|the restaurant) (pay|pays|pour|pours|list|lists|sell|sells|charge|charges|carry|carries|stock|stocks|print|prints|suggest|suggests|pair|pairs|normally|usually)\b|\btheir (own |usual |normal |cheapest |dearest |most expensive |current |whole )?(wine list|list|menu|multiple|mark-?up|glass list|glasses|pours?|bottles|reds|whites|ros[ée]s|desserts?|entry price|floor|kitchen)\b|\bcosts? them\b|(^|[.!?] )Their (\w+ )?(list|menu|three|four|five|only|own|\d+)\b/,
  voice(t){ const v=String((SellerMatch.venue()||{}).name||'').replace(/[.*+?^${}()|[\]\\]/g,'\\$&'); return this.VOICE.test(t)||(v?new RegExp('\\b'+v+"(('|’)s| (has|have|lists?|pours?|sells?|pays?))\\b").test(t):false); },
  /* A line that claims to know what they sell or pour: nothing the rep was given says so. */
  SALES:/\b(sell-?through|best-?sell\w*|top-?sell\w*|sales (figures|data|numbers))\b|\b(sold|sells?|mov(?:e|es|ed)|pour(?:s|ed)?) (about |around |some |only )?\d+ (glasses|bottles|cases|covers)\b|\b\d+ (glasses|bottles|covers) (of (it|this|that|the \w+) )?(sold|lately|a week|a month|a night|last (week|month))\b|\b(pour(?:s|ed)?|suggest(?:s|ed)?) (it |this |that )?(here|there) (now|today)\b|\b(does|covers) (this|that) (job|plate|dish) (now|today)\b/i,
  /* What a brief is about: the shortlist, and the openings worth a line: those the shortlist answers first, then the
     weightiest, OPENS_MAX at most (a 636-wine list had over a hundred, and asking for a line on each ran the call out). */
  OPENS_MAX:16,
  ctx(){ const short=SellerMatch.shortlist(), lead=new Set(short.map(f=>f.primary&&f.primary.k)), all=SellerMatch.answered({plain:true}).filter(o=>o.wines.length);
    const opens=[...all.filter(o=>lead.has(o.k)),...all.filter(o=>!lead.has(o.k))].slice(0,this.OPENS_MAX); return {opens,short}; },
  /* The aim of the visit, as Vinny is told it (seller-priority.js): what each piece leads with, and which of this
     call's bottles it bears on. "Our priorities" changes the order of the shortlist and nothing a buyer hears, so its
     words are best fit's. Never part of the cached prompt: it sits with the call's own bottles. */
  AIM:{fit:'Best fit. No bottle and no kind of placement comes first: write each bottle on its own merits.',
    glass:'A glass pour. The rep wants a wine poured by the glass. For each bottle marked below, "say" is about the glass: the pour on your list it would sit beside or take the place of, and its glass price. "The price" gives the glass price and the cost of a pour before the bottle price, and one objection is the one a buyer raises about a new pour by the glass. Bottles not marked are written as usual.',
    grow:'Grow what they buy. The rep wants more from the houses the buyer already lists. For each bottle marked below, "say" starts from the wine of that house already on your list, and "Why it sells" is that the name is one your guests and your floor already know from it. Bottles not marked are written as usual.',
    one:'One wine. The rep is there to place the one bottle marked below; the others in the brief are in reserve, shown only if it does not land. For the marked bottle, "say" is the ask itself: where it goes on your list and why there. Its objections are the three most likely ways the buyer says no, each answered. For every other bottle, "say" is what it would do on your list in its own right, without mentioning the first.',
    rebuild:'Rebuilding the list. The buyer is rewriting the list for a new season or menu, so the rep is there to swap as much as they can. For each bottle marked below, "say" is the swap: the wine on your list it takes the place of and why ours is the better choice in that slot. Here, and only here, a pour of the same grape or style as one of theirs by the glass may be offered, as its replacement or beside it while the list is rewritten. Bottles not marked are written as usual.'},
  aimKey(){ const a=SellerAim.get(); return a.id==='push'?'fit':a.id==='one'?'one:'+(SellerAim.theOne()||''):a.id; },
  _aim(bottles){ const a=SellerAim.get(), id=a.id==='push'?'fit':a.id, one=id==='one'?SellerAim.theOne():null, M=n=>TeamData.money(Math.round(n));
    const marks=(bottles||[]).map(f=>{ const i=f.item.id; if(!this._marked(f,id==='one'?'one:'+(one||''):id)) return null;
      if(id==='glass'){ const g=f.fills.find(o=>o.kind==='glass'); return `BOTTLE ${i}: ${g.swap&&g.wine?`a glass swap for ${TeamData.short(g.wine)}`:'could go on by the glass'} at ${M(f.landing.glass)} a glass`; }
      if(id==='grow') return `BOTTLE ${i}: the same house as ${TeamData.short(f.house)}, already on their list`;
      if(id==='rebuild'){ const sw=f.fills.find(o=>o.swap); return `BOTTLE ${i}: ${sw.kind==='glass'?'a glass swap':'a swap'}${sw.wine?` for ${TeamData.short(sw.wine)}`:''}`; }
      return `BOTTLE ${i}: the one to place`; }).filter(Boolean);
    return this.AIM[id]+(id==='fit'?'':marks.length?'\nMarked in this call:\n'+marks.map(x=>'  '+x).join('\n'):'\nNo bottle in this call is marked.'); },
  /* Whether an aim (as a brief records it: 'glass', 'grow', 'one:<id>', 'fit') bears on a bottle's words. */
  _marked(f,key){ const [id,one]=String(key||'fit').split(':'); return id==='glass'?!!(f.landing.glass&&f.fills.some(o=>o.kind==='glass')):id==='grow'?!!f.house:id==='one'?f.item.id===one:id==='rebuild'?f.fills.some(o=>o.swap):false; },
  /* What a change of aim leaves to write: the aim moves only the pieces about the buyer's list (the one thing to say,
     why it sells, the price, the objections), and only for a bottle the old aim or the new one marks. The openings,
     the wine, at the table and the dish lines read the same under any aim, so they're kept. `full` is a shortlisted
     bottle with no writing at all (the aim can bring one in). */
  touched(was=this.held()){ const short=SellerMatch.shortlist(), has=f=>!!(was&&was.bottles&&was.bottles[f.item.id]), old=String((was&&was.aim)||'fit'), now=this.aimKey();
    return {list:short.filter(f=>has(f)&&(this._marked(f,old)||this._marked(f,now))),full:short.filter(f=>!has(f))}; },
  /* A brief written for another aim than the visit now has: its words still stand (the figures haven't moved), and
     the screens offer to have it written again. */
  stale(){ const d=this.held(); if(!d||!SellerAim.on()) return null; const was=String(d.aim||'fit'), now=this.aimKey(); return was===now?null:{was:SellerAim.info(was.split(':')[0]).label,now:SellerAim.info().label}; },
  /* The prompt for one call: everything about the restaurant and its openings above the cache mark (the same for
     every call of a brief, so the Worker's prompt cache serves it to the later ones), then this call's own bottles. */
  PER_CALL:2,
  /* A line is written for a bottle's best few dishes, not every dish it suits: a pitch opens on the best three, and a
     long menu once meant a line for each of twenty. The rest show with the wine they'd be poured beside and no line. */
  DISH_MAX:5,
  prompt(c=this.ctx(),part=null){ const v=SellerMatch.venue(), a=SellerCatalogue.agency()||{}, p=part||{openings:true,bottles:c.short};
    return _loadTextSync('prompts/seller-brief.txt').replace(/\{\{venue\}\}/g,v.name||'the restaurant').replace('{{agency}}',a.name||'the agency').replace('{{market}}',this.market()).replace('{{about}}',TeamData.about())
      .replace('{{list}}',this._list()).replace('{{cocktails}}',TeamData.cocktails&&TeamData.cocktails().length?TeamData._drinkLines():'(none uploaded)').replace('{{menu}}',TeamData._menuFull()).replace('{{openings}}',c.opens.map(o=>this._opening(o)).join('\n'))
      .replace('{{ask_openings}}',p.openings?'yes, every key in the table above':'none in this call').replace('{{ask_pieces}}',this.ASK[p.pieces||'all']+(p.avoid&&p.avoid.length?' The line written before could not be used, so say it another way, with no phrase from the old one: '+p.avoid.map(x=>`BOTTLE ${x.id}: ${x.why}`).join('; ')+'.':'')).replace('{{aim}}',this._aim(p.bottles)).replace('{{bottles}}',p.bottles.map(f=>this._bottle(f)).join('\n\n')||'(none in this call)'); },
  /* The calls of one brief: the openings with the first bottles, then the rest a few at a time. */
  parts(c=this.ctx(),opt={}){ const out=opt.openings===false?[]:[{openings:true,bottles:[]}], bs=opt.bottles||c.short; for(let i=0;i<bs.length;i+=this.PER_CALL){ const b=bs.slice(i,i+this.PER_CALL); out.push({openings:false,bottles:b,pieces:'list'},{openings:false,bottles:b,pieces:'wine'}); } return out; },
  /* The shortlist's bottles with no writing yet, and whether the openings have any: what `write({rest:true})` asks for. */
  missing(){ const d=this.held()||SellerMatch.written()||{}, short=SellerMatch.shortlist(); return {bottles:short.filter(f=>!SellerMatch.writtenFor(f)),openings:!Object.keys(d.openings||{}).length,of:short.length}; },

  /* ---- what comes back ---- */
  _amounts(text){ return (String(text||'').match(/[$£€]\s?\d[\d,]*(?:\.\d+)?/g)||[]).map(x=>+x.replace(/[^\d.]/g,'')); },
  _shingles(text){ const ws=String(text||'').toLowerCase().replace(/[$\d.,×%]+/g,'#').replace(/[^a-zà-ÿ#' ]+/g,' ').split(/\s+/).filter(Boolean), out=[]; for(let i=0;i+6<=ws.length;i++) out.push(ws.slice(i,i+6).join(' ')); return out; },
  _words(t){ return String(t||'').trim().split(/\s+/).filter(Boolean).length; },
  clean(j,c=this.ctx(),prompt=this.prompt(c)){ const s=x=>typeof x==='string'?x.replace(/\s+/g,' ').replace(/\s[—–]\s/g,', ').trim():'', dropped=[], seen=new Set();
    // Every amount of money the facts gave, to the cent and to the dollar: anything else in the answer was made up.
    const known=new Set(); this._amounts(prompt).forEach(n=>{ known.add(n); known.add(Math.round(n)); });
    // A run of six words is a repeat only when it's phrasing: not when it holds a figure ("they pay # a bottle") or
    // is mostly a name (a wine's, a dish's or its ingredients'), which a brief has to say more than once.
    const names=new Set(), nw=t=>String(t||'').toLowerCase().replace(/[^a-zà-ÿ' ]+/g,' ').split(/\s+/).filter(w=>w.length>=4).forEach(w=>names.add(w));
    TeamBuyer.wines().forEach(w=>nw(TeamData.label(w))); TeamData.dishes().forEach(x=>{ nw(x.name); nw(x.desc); }); c.short.forEach(f=>{ const i=f.item; nw(SellerCatalogue.label(i)); nw([i.region,i.sub,i.appellation,i.country].filter(Boolean).join(' ')); });
    const ok=(text,max,where,figures)=>{ const t=s(text); if(!t) return null;
      if(this._words(t)>max*1.5){ dropped.push({where,why:'too long'}); return null; }
      if(this.SOURCE.test(t)){ dropped.push({where,why:'says where a fact came from or that one is missing'}); return null; }
      if(this.voice(t)){ dropped.push({where,why:'talks about the buyer instead of to them'}); return null; }
      if(this.SALES.test(t)){ dropped.push({where,why:'says what they sell or pour, which nobody told us'}); return null; }
      const bad=this._amounts(t).find(n=>!known.has(n)); if(bad!=null){ dropped.push({where,why:`an amount the facts never gave (${bad})`}); return null; }
      const sh=this._shingles(t).filter(k=>!k.includes('#')&&k.split(' ').filter(w=>names.has(w)).length<2), rep=figures?null:sh.find(k=>seen.has(k)); if(rep){ dropped.push({where,why:`repeats "${rep}"`}); return null; }
      sh.forEach(k=>seen.add(k)); return t; };
    const out={venue:SellerMatch.venue().name,agency:(SellerCatalogue.agency()||{}).name||'',written:new Date().toISOString().slice(0,10),by:'Vinny',aim:this.aimKey(),openings:{},bottles:{}}, W=this.WORDS;
    // Bottles first: their words are what the rep says, so they win a clash with an opening's line.
    const jb=(j&&j.bottles)||{};
    c.short.forEach(f=>{ const id=f.item.id, b=jb[id]; if(!b||typeof b!=='object') return; const say=ok(b.say,W.say,`${id} say`); if(!say) return;
      const L=f.landing, m=SellerMatch.maths(f), against={bottle:L.bottle}; if(L.glass!=null) against.glass=L.glass; if(m.sweet&&m.pourCost!=null) against.pourCost=Math.round(m.pourCost*100)/100;
      const at=p=>{ const k=this.STORY.findIndex(h=>h.toLowerCase()===String((p&&p.h)||'').trim().toLowerCase()); return k<0?9:k; };
      const story=(Array.isArray(b.story)?b.story:[]).slice().sort((x,y)=>at(x)-at(y)).slice(0,4).map((p,k)=>{ const t=p&&ok(p.t,W.story,`${id} story ${k+1}`,/price/i.test(p.h||'')); return t&&s(p.h)?{h:s(p.h),t,basis:this.BASIS.includes(p.basis)?p.basis:'estimate'}:null; }).filter(Boolean);
      const dishes={}; SellerMatch.toWrite(f.suits,this.DISH_MAX,f.item).forEach(x=>{ const t=ok((b.dishes||{})[x.dish.id],W.dish,`${id} ${x.dish.id}`); if(t) dishes[x.dish.id]=t; });
      const objections=(Array.isArray(b.objections)?b.objections:[]).slice(0,3).map((o,k)=>{ let q=o&&s(o.q).replace(/^["'“‘]+|["'”’]+$/g,''); if(!q||this._words(q)>W.q*1.5) return null; q=`"${q}"`; const a=ok(o.a,W.a,`${id} objection ${k+1}`); return a?{q,a}:null; }).filter(Boolean);
      out.bottles[id]={against,say,story,dishes,objections}; });
    const jo=(j&&j.openings)||{}; c.opens.forEach(o=>{ const t=ok(jo[o.k],W.opening,`opening ${o.k}`); if(t) out.openings[o.k]=t; });
    const missing=c.short.filter(f=>!out.bottles[f.item.id]).map(f=>f.item.id), dishesAsked=c.short.reduce((a,f)=>a+Math.min(f.suits.length,this.DISH_MAX),0), dishesGot=Object.values(out.bottles).reduce((a,b)=>a+Object.keys(b.dishes).length,0);
    return {doc:out,report:{bottles:Object.keys(out.bottles).length,asked:c.short.length,missing,openings:Object.keys(out.openings).length,openingsAsked:c.opens.length,dishes:dishesGot,dishesAsked,dropped}}; },

  /* A few calls: the first alone (it writes the prompt cache the others read), then the rest together. A call that
     fails or can't be read leaves its bottles unwritten; the rest still stand. Resolves to {doc, report, calls}; the
     brief is in place for the visit once it does. */
  write(opt={}){ if(this._busy) return this._busy;
    const run=async()=>{ const c=this.ctx(), was=opt.rest||opt.aim?(this.held()||SellerMatch.written()||null):null, need=was&&!opt.aim?this.missing():null, tch=was&&opt.aim?this.touched(was):null, half=[];
      if(tch) for(let i=0;i<tch.list.length;i+=this.PER_CALL) half.push({openings:false,bottles:tch.list.slice(i,i+this.PER_CALL),pieces:'list'});
      const parts=tch?[...this.parts(c,{openings:false,bottles:tch.full}),...half]:was?this.parts(c,{openings:need.openings,bottles:need.bottles}):this.parts(c), calls=[], j={openings:{},bottles:{}}, hear=e=>{ if(e.detail&&(e.detail.purpose===this.PURPOSE||e.detail.purpose===this.WINE)) calls.push({model:e.detail.model,usage:e.detail.usage,ms:e.detail.ms}); };
      const once=async part=>{ try{ const got=TeamData._json(await window.claude.complete({purpose:part.pieces==='wine'?this.WINE:this.PURPOSE,messages:[{role:'user',content:this.prompt(c,part)}]})); if(got&&typeof got==='object'){ Object.assign(j.openings,got.openings||{});
          // A bottle's two halves come from two calls: joined piece by piece, neither replacing the other.
          // Each half keeps only its own pieces, whatever else the writer sent (the quick model wrote a second Why it sells).
          Object.entries(got.bottles||{}).forEach(([id,b])=>{ if(!b||typeof b!=='object') return; if(part.pieces==='say'){ if(typeof b.say==='string'&&b.say.trim()&&j.bottles[id]) j.bottles[id]={...j.bottles[id],say:b.say}; return; } const o=j.bottles[id]||{}, mine=this.HALF[part.pieces], st=(Array.isArray(b.story)?b.story:[]).filter(p=>!mine||mine.some(h=>h.toLowerCase()===String((p&&p.h)||'').trim().toLowerCase()));
            const w=part.pieces==='wine', l=part.pieces==='list'; j.bottles[id]={...o,...(w?{}:{say:b.say,objections:b.objections}),...(l?{}:{dishes:{...(o.dishes||{}),...(b.dishes||{})}}),story:[...(Array.isArray(o.story)?o.story:[]),...st]}; });
          return true; } }catch(e){ this.lastError=(e&&e.message)||String(e); } return false; };
      // The bar at the top fills as calls come back: the first goes alone, the rest together, so about SOLO_SECS then PER_SECS a call.
      this.progress={did:0,total:parts.length,at:Date.now(),eta:{secs:this.SOLO_SECS+this.PER_SECS*Math.max(0,parts.length-1)}}; tell();
      const one=async part=>{ const ok=(await once(part))||(await once(part)); if(this.progress){ this.progress.did++; tell(); } return ok; };
      window.addEventListener('vinterest:claude-usage',hear);
      const acclaim=SellerAcclaim.findFor(c.short.map(f=>f.item)).catch(()=>0);
      // Vinny's second opinion on the pairs (SellerPairCheck): read before the bottles' dish lines are written, so a
      // pair he turns down is never written for. Only fit 2.0's pairing is read; a failure leaves the rules' pairs.
      const pairs=SellerMatch.v2()&&typeof SellerPairCheck!=='undefined'&&parts.some(p=>p.pieces==='wine')?SellerPairCheck.review(c.short).catch(()=>null):Promise.resolve(null);
      try{ // A change of aim that marks no bottle either way has nothing to write: the brief just takes the new aim.
        if(tch&&!parts.length){ const doc={...was,aim:this.aimKey()}; this.last={doc,report:{bottles:Object.keys(doc.bottles||{}).length,asked:c.short.length,openings:Object.keys(doc.openings||{}).length,dishes:0,dropped:[],missing:[],calls:0},calls}; this.set(doc); return this.last; }
        if(!parts.length) return this.last||{report:{bottles:0,asked:0,openings:0,dishes:0,dropped:[]}};
        // The first call of each writer goes alone, since it writes the prompt cache that writer's other calls read.
        // Scores and awards for the shortlist are looked up while the first call writes (seller-acclaim.js): whatever
        // has arrived is in each bottle's facts, and a slow search never holds the brief for long.
        const wait=ms=>Promise.race([acclaim,new Promise(ok=>setTimeout(ok,ms))]); if(parts[0].bottles&&parts[0].bottles.length) await wait(25000);
        const first=await one(parts[0]); await wait(15000); await pairs; const later=parts.slice(1), wine=later.filter(p=>p.pieces==='wine'), main=later.filter(p=>p.pieces!=='wine');
        const rest=(await Promise.all([Promise.all(main.map(one)),(async()=>wine.length?[await one(wine[0]),...(await Promise.all(wine.slice(1).map(one)))]:[])()])).flat(), failed=[first,...rest].filter(x=>!x).length;
        if(tch&&failed===parts.length){ this.last={calls}; throw new Error("Vinny couldn't rewrite the pitches just now. Try again in a minute."); }
        let r=this.clean(j,c,this.prompt(c));
        // A bottle whose one thing to say the checks left out would go unwritten for that one line (it once cost a
        // whole pitch for six repeated words): the line alone is asked for again, once, told why the first failed.
        const lost=r.report.dropped.filter(d=>/ say$/.test(d.where)).map(d=>({id:d.where.replace(/ say$/,''),why:d.why})).filter(x=>j.bottles[x.id]); let again=0;
        if(lost.length){ again=1; if(await one({openings:false,bottles:c.short.filter(f=>lost.some(x=>x.id===f.item.id)),pieces:'say',avoid:lost})){ r=this.clean(j,c,this.prompt(c)); r.report.retried=lost.length; } }
        r.report.calls=parts.length+again; r.report.failed=failed; r.raw=j;
        // Writing the rest keeps what was already written and adds to it.
        if(was){ // A bottle written again for the aim keeps its old words for whatever this run didn't write (the wine, at the table, its dish lines; a list piece the checks left out).
          Object.entries(r.doc.bottles).forEach(([id,b])=>{ const o=was.bottles&&was.bottles[id]; if(!tch||!o) return; const part=(x,h)=>(x.story||[]).find(p=>String(p.h).toLowerCase()===h.toLowerCase());
            r.doc.bottles[id]={...o,...b,story:this.STORY.map(h=>part(b,h)||part(o,h)).filter(Boolean),dishes:Object.keys(b.dishes||{}).length?b.dishes:o.dishes,objections:(b.objections||[]).length?b.objections:o.objections}; });
          r.doc.bottles={...was.bottles,...r.doc.bottles}; r.doc.openings={...was.openings,...r.doc.openings}; r.report.bottles=Object.keys(r.doc.bottles).length; r.report.openings=Object.keys(r.doc.openings).length; }
        // The spirits' lines are written apart (SellerBar.write) and stay with the brief whichever way it is written again.
        { const prev=this.held()||SellerMatch.written(); if(prev&&prev.spirits) r.doc.spirits=prev.spirits; }
        if(!r.report.bottles){ this.last={calls}; throw new Error(failed?"Vinny couldn't write the brief just now. Try again in a minute.":"Vinny's brief didn't pass its checks. Try again in a minute."); }
        this.last={...r,calls}; this.set(r.doc); return this.last; }
      finally{ window.removeEventListener('vinterest:claude-usage',hear); } };
    const tell=()=>{ try{ window.dispatchEvent(new CustomEvent('vinterest:seller-brief')); }catch(e){} };
    this._busy=run().finally(()=>{ this._busy=null; this.progress=null; tell(); }); tell();
    // Vinny says so when it's done, wherever the rep now is (SellerNotice). Nothing to say when there was nothing to write.
    this._busy.then(r=>{ if(r&&r.report&&(r.report.calls||r.report.bottles)) SellerNotice.brief(r); },e=>SellerNotice.briefFailed(e));
    return this._busy; },
  writing(){ return !!this._busy; },
  SOLO_SECS:45, PER_SECS:18,
};
