/* Beyond the wine (docs/seller.md "Spirits and beer"): where the rest of an agency's portfolio fits a prospect. Wine
   earns the meeting; a bourbon, a gin or a craft beer rides on the relationship. So this is plainer than the wine
   matching, and makes no call: no fit score, no dish pairing, three honest kinds of place for a bottle of ours.
     missing   they list nothing in its category
     swap      they list others in its category: like for like, ours beside theirs
     cocktail  a cocktail on their list is made with its category
   What the prospect lists comes from its drinks list as printed (`SellerIntake.read('bar')`, kept on the prospect as
   `bar`: {spirits, beers}). Until that has been read, only the cocktail use can be said. Beer is read and counted for
   every prospect, and matched only when the catalogue carries beer. */
const SellerBar={
  CATS:[['bourbon',/bourbon|american whisk|tennessee/],['rye',/\brye\b/],['Scotch',/scotch|single malt|islay|speyside|blended malt/],['Irish whiskey',/irish/],['Japanese whisky',/japanese/],['Canadian whisky',/canadian whisk/],['Cognac',/cognac/],['brandy',/brandy|armagnac|calvados|grappa|pisco/],['gin',/\bgin\b/],['vodka',/vodka/],['rum',/\brum\b|rhum|cacha[cç]a/],['tequila',/tequila/],['mezcal',/mezcal/],['ouzo',/ouzo|anise|pastis|sambuca/],['amaro',/\bamar[oi]\b/],['vermouth',/vermouth/],['liqueur',/liqueur|limoncello|amaretto|triple sec/]],
  BEER:['lager','pilsner','ipa','pale ale','stout','porter','wheat','sour','cider','non-alcoholic'],
  NAMES:3, LEAVE:3,
  /* A liqueur is not one thing: a cocktail that asks for orange liqueur is not asking for a passion-fruit one or a
     maple cream (Carey, 3 Dec 2026). So a liqueur, an aperitif or a bitter has a kind, and ours goes in a cocktail only
     when the menu's ingredient names the same kind; a liqueur of no kind we know goes in none. */
  KINDS:[['orange liqueur',/triple sec|cura[cç]ao|cointreau|grand marnier|orange liqueur|liqueur d'orange/],['amaretto',/amaretto|almond liqueur|d'amande/],['maraschino',/maraschino/],['limoncello',/limoncello/],['coffee liqueur',/coffee liqueur|kahl[uú]a|espresso liqueur|caff[eè]/],['elderflower liqueur',/elderflower|st[. -]germain/],['cherry liqueur',/cherry (liqueur|brandy)|sangue morlacco|kirsch/],['cream liqueur',/cream/],['sambuca',/sambuca/],['bitter aperitif',/\bbitter\b|campari|aperol|aperitivo/],['herbal liqueur',/chartreuse|b[eé]n[eé]dictine|herbal liqueur/]],
  kind(text){ const t=String(text||'').toLowerCase(), hit=this.KINDS.find(([,re])=>re.test(t)); return hit?hit[0]:null; },
  /* A base spirit as a cocktail takes it: never a flavoured one for a plain one, and never a bottle too expensive to mix. */
  MIX_MAX:80,
  /* One row per spirit, not per size: the bottle nearest 750ml stands for it and the others are named beside it. */
  products(){ const by=new Map(); SellerCatalogue.spirits().forEach(i=>{ const k=(i.producer+'|'+i.name).toLowerCase(); (by.get(k)||by.set(k,[]).get(k)).push(i); });
    return [...by.values()].map(g=>{ const s=g.slice().sort((a,b)=>Math.abs(a.ml-750)-Math.abs(b.ml-750)||a.price-b.price), main=s[0]; return {main,sizes:[...new Set(s.filter(x=>x.ml!==main.ml).map(x=>SellerCatalogue.format(x)||'750ml'))]}; }); },
  /* The words that tell one bottle from another: a name less its category, its maker's trade words and its age's "year old". */
  GENERIC:/^(the|and|of|by|de|la|le|el|co|corp|inc|ltd|company|distilling|distillery|distillers|liquor|spirits?|cognac|brandy|whisk(e)?y|whiskies|scotch|single|malt|blended|bourbon|straight|rum|rhum|gin|london|dry|vodka|tequila|mezcal|ouzo|amaro|liqueur|year|years|yr|yo|old|aged)$/,
  telling(name){ return [...new Set(String(name||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').split(' ').filter(w=>w&&!this.GENERIC.test(w)))].sort(); },
  /* Ours already on their bar: the same telling words, neither name holding one the other lacks. */
  sameBottle(i,theirs){ const a=this.telling(SellerCatalogue.short(i)), b=this.telling(theirs.name+' '+(theirs.maker||'')); return a.length>0&&a.length===b.length&&a.every((w,k)=>w===b[k]); },
  PLURAL:{Scotch:'Scotches',brandy:'brandies','Irish whiskey':'Irish whiskeys','Japanese whisky':'Japanese whiskies','Canadian whisky':'Canadian whiskies',ouzo:'ouzos',amaro:'amari'},
  many(cat,n){ return n===1?cat:this.PLURAL[cat]||cat+'s'; },
  cat(text){ const t=String(text||'').toLowerCase(), hit=this.CATS.find(([,re])=>re.test(t)); return hit?hit[0]:null; },
  /* What the prospect lists, as read: null when its spirits and beer haven't been read. */
  theirs(){ const b=SellerProspect.bar(); if(!b) return null; const m=x=>TeamBuyer._m(x);
    return {spirits:(b.spirits||[]).map(s=>({...s,cat:this.cat(s.cat)||this.cat(s.section+' '+s.name)||'other',p:m(s.price)||null})),beers:(b.beers||[]).map(x=>({...x,p:m(x.price)||null}))}; },
  /* A bottle of ours as a pour: the market's measure, and what one costs the buyer. */
  pour(i){ const sp=SellerMarket.get().spiritPour, n=Math.floor(i.ml/sp.ml); return {label:sp.label,n,cost:n?i.price/n:null}; },
  /* Every spirit in the catalogue with the place it has here, the surest first. */
  rows(){ if(this._rows&&SellerMatch._same(this._for)&&this._tier===SellerPrices.tier().k) return this._rows;
    const T=this.theirs(), uses=Object.fromEntries(SellerMatch.backBar().map(x=>[x.item.id,x.uses])), M=n=>TeamData.money(Math.round(n)), A=n=>SellerCatalogue.money(n,2);
    const rows=this.products().map(({main:i,sizes})=>{ const cat=this.cat(i.family+' '+i.name)||'other', kd=this.kind(i.family+' '+i.name), same=T?T.spirits.filter(s=>kd?this.kind(s.name+' '+(s.section||''))===kd:s.cat===cat).sort((a,b)=>(a.p||1e9)-(b.p||1e9)):[], use=uses[i.id]||[], pour=this.pour(i), mine=same.find(s=>this.sameBottle(i,s))||null, nm=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim(), mixed=(TeamData.cocktails?TeamData.cocktails():[]).filter(c=>(c.ingredients||[]).some(x=>nm(x).includes(nm(SellerCatalogue.short(i)))));
      const kind=mine||mixed.length?'ours':cat==='other'?'other':!T?(use.length?'cocktail':'unread'):!same.length?'missing':'swap', names=same.slice(0,this.NAMES).map(s=>s.name+(s.p?` (${M(s.p)})`:'')).join(', '), more=same.length-this.NAMES;
      const fact=kind==='ours'&&!mine?`Your ${mixed.map(c=>c.name).join(' and ')} ${mixed.length===1?'is':'are'} made with it.`:kind==='other'?'':kind==='ours'?`You pour it${mine.p?` at ${M(mine.p)}${mine.size?` for ${mine.size}`:''}`:''}.`:kind==='missing'?`You list no ${kd||cat}${T.spirits.length?` among your ${T.spirits.length} spirits`:''}.`:kind==='swap'?`You pour ${same.length} ${this.many(kd||cat,same.length)}: ${names}${more>0?` and ${more} more`:''}.`:kind==='cocktail'?`Your ${use.map(u=>u.cocktail.name).join(' and ')} ${use.length===1?'is':'are'} made with ${kd||cat}.`:'';
      return {item:i,id:i.id,name:SellerCatalogue.label(i)+(SellerCatalogue.format(i)?' '+SellerCatalogue.format(i):''),sizes,cat:kd||cat,kind,mine,same,uses:use,pour,fact,cost:A(i.price),pourLine:pour.cost?`${A(pour.cost)} a ${pour.label} pour to you, ${pour.n} pours a bottle`:null}; });
    const order={ours:0,missing:1,cocktail:2,swap:3,unread:4,other:5}; rows.sort((a,b)=>order[a.kind]-order[b.kind]||(b.uses.length-a.uses.length)||a.item.price-b.item.price);
    this._rows=rows; this._for=SellerMatch._stamp(); this._tier=SellerPrices.tier().k; return rows; },
  /* Ours already on their bar or in their cocktails, for the Brief's Already carrying section. */
  carried(){ return this.rows().filter(r=>r.kind==='ours').map(r=>({...r,where:r.mine?`On their bar${r.mine.p?` at ${TeamData.money(Math.round(r.mine.p))}${r.mine.size?` for ${r.mine.size}`:''}`:''}`:'In a cocktail on their menu'})); },
  LABEL:{other:'No clear place',ours:'Already on their bar',missing:'Not on their bar',swap:'Like for like',cocktail:'In a cocktail',unread:'Bar not read'},
  /* Their beer list in a few facts, and whether we have beer to offer against it. */
  beer(){ const T=this.theirs(); if(!T||!T.beers.length) return null; const bs=T.beers, draft=bs.filter(b=>/draft|draught|tap/i.test(b.format||'')), named=bs.every(b=>String(b.brewery||'').trim()), by=named?[...new Set(bs.map(b=>String(b.brewery).trim().toLowerCase()))]:[], ours=SellerCatalogue.beers(), has=c=>bs.some(b=>b.cat===c), notes=[];
    if(draft.length>=3&&draft.every(b=>String(b.brewery||'').trim())&&new Set(draft.map(b=>String(b.brewery).trim().toLowerCase())).size===1) notes.push(`All ${draft.length} taps are from one brewery.`);
    if(!has('non-alcoholic')) notes.push('You list no non-alcoholic beer.');
    if(!has('ipa')&&!has('pale ale')) notes.push('You list no IPA or pale ale.');
    return {n:bs.length,draft:draft.length,breweries:by.length,notes,ours:ours.length}; },
  /* What the Brief's card says first. */
  summary(){ const T=this.theirs(), rows=this.rows(), cats=T?[...new Set(T.spirits.map(s=>s.cat).filter(c=>c!=='other'))]:[]; return {read:!!T,spirits:T?T.spirits.length:0,cats:cats.length,beers:T?T.beers.length:0,ours:rows.length,places:rows.filter(r=>r.kind==='missing'||r.kind==='cocktail').length,mine:rows.filter(r=>r.kind==='ours').length}; },
  /* ---- Vinny's line for each spirit (prompts/seller-bar.txt) ----
     One thing to say to the buyer for every spirit with a place, written in one call and kept in the brief as
     `spirits: {id: {say, against}}`. `against` is the place and the price it was written for: move the bottle (a new
     tier, a bar read again) and the line is held back, as a wine's pitch is. The answer is never trusted: a line is
     dropped when it talks about the buyer in the third person, names a source, states a sale or an amount the facts
     never gave, runs long, or repeats six words of another line's phrasing. */
  PURPOSE:'seller_brief', WORDS:55,
  /* Said to the buyer: never about them. The brief's own rule misses a sentence that opens on They, and a bar. */
  ABOUT:/\b(they|the restaurant) (pay|pays|pour|pours|list|lists|sell|sells|charge|charges|carry|carries|stock|stocks|already)\b|\btheir (own |whole |back )?(bar|list|menu|cocktails?|spirits|shelf|well)\b/i,
  PLACE:{ours:'already on your bar',missing:'nothing like it on your bar',cocktail:'in your cocktails',swap:'like for like'},
  _doc(){ return (typeof SellerVinny!=='undefined'&&SellerVinny.held())||SellerMatch.written()||null; },
  lineFor(r){ const d=this._doc(), s=d&&d.spirits&&d.spirits[r.id]; return s&&s.say&&s.against&&s.against.kind===r.kind&&s.against.cost===r.cost?s.say:null; },
  unwritten(){ return this.rows().filter(r=>r.kind!=='unread'&&!this.lineFor(r)); },
  _fact(r){ const i=r.item, n=i.notes||{}, house=SellerCatalogue.spirits().filter(o=>o.id!==i.id&&o.producer===i.producer).map(o=>SellerCatalogue.label(o)), M=n2=>TeamData.money(Math.round(n2));
    return [`id ${r.id}: ${r.name}`, `  What it is: ${[r.cat,i.country,i.abv?i.abv+'% alcohol':null,i.ageing||null].filter(Boolean).join(', ')}.`, n.taste?`  How it tastes: ${String(n.taste).replace(/\s+/g,' ').slice(0,320)}`:null,
      `  Its place: ${this.PLACE[r.kind]}. ${r.fact}`, r.kind==='swap'||r.kind==='ours'?`  Every ${r.cat} on the list: ${r.same.map(s=>s.name+(s.p?` (${M(s.p)}${s.size?' for '+s.size:''})`:'')).join(', ')}.`:null,
      r.uses.length?`  Cocktails made with ${r.cat}: ${r.uses.map(u=>u.cocktail.name).join(', ')}.`:null, r.kind==='ours'&&house.length?`  Next from the same house in our catalogue: ${house.join(', ')}.`:null,
      `  It costs the buyer ${r.cost} a bottle${r.pourLine?`: ${r.pourLine}`:''}.`].filter(Boolean).join('\n'); },
  prompt(rows){ const v=SellerMatch.venue(), a=SellerCatalogue.agency()||{}, T=this.theirs()||{spirits:[]}, cs=TeamData.cocktails?TeamData.cocktails():[];
    return _loadTextSync('prompts/seller-bar.txt').replace(/\{\{venue\}\}/g,v.name||'the restaurant').replace('{{agency}}',a.name||'the agency').replace('{{market}}',SellerVinny.market()).replace('{{about}}',TeamData.about())
      .replace('{{theirs}}',T.spirits.map(s=>`${s.name} | ${s.cat} | ${s.size||''} | ${s.price||''}`).join('\n')||'(not read)').replace('{{cocktails}}',cs.map(c=>`${c.name} | ${(c.ingredients||[]).join(', ')} | ${c.price||''}`).join('\n')||'(none)')
      .replace('{{spirits}}',rows.map(r=>this._fact(r)).join('\n\n')); },
  clean(j,rows,prompt){ const V=SellerVinny, s=x=>typeof x==='string'?x.replace(/\s+/g,' ').replace(/\s[—–]\s/g,', ').replace(/"/g,'').trim():'', got=(j&&j.spirits)||{}, out={}, dropped=[], seen=new Set(), known=new Set(); V._amounts(prompt).forEach(n=>{ known.add(n); known.add(Math.round(n)); });
    // Names aren't phrasing: every bottle named in the facts is set aside before two lines are compared.
    const T=this.theirs()||{spirits:[]}, names=[...T.spirits.map(x=>x.name),...rows.map(r=>r.name),...SellerCatalogue.spirits().map(i=>SellerCatalogue.label(i))].filter(Boolean).sort((a,b)=>b.length-a.length), bare=t=>names.reduce((a,n)=>a.split(n).join(' # '),t);
    rows.forEach(r=>{ const t=s(got[r.id]); if(!t){ dropped.push({id:r.id,why:'none written'}); return; }
      const why=V.voice(t)||this.ABOUT.test(t)?'talks about the buyer':V.SOURCE.test(t)?'names a source':V.SALES.test(t)?'states a sale':V._words(t)>this.WORDS?'too long':V._amounts(t).some(n=>!known.has(n))?'an amount the facts never gave':null;
      const sh=V._shingles(bare(t)).filter(x=>!x.includes('#')), rep=!why&&sh.some(x=>seen.has(x)); if(why||rep){ dropped.push({id:r.id,why:why||'repeats another line'}); return; }
      sh.forEach(x=>seen.add(x)); out[r.id]={say:t,against:{kind:r.kind,cost:r.cost}}; });
    return {spirits:out,dropped}; },
  /* Resolves to {written, asked, dropped}. The lines join whatever brief is in place, or start one. */
  write(){ if(this._busy) return this._busy; const rows=this.rows().filter(r=>r.kind!=='unread'); if(!rows.length) return Promise.reject(new Error("There's no spirit with a place on this bar to write about."));
    const p=this.prompt(rows), once=async()=>{ try{ const j=TeamData._json(await window.claude.complete({purpose:this.PURPOSE,messages:[{role:'user',content:p}]})); return j&&j.spirits?j:null; }catch(e){ this.lastError=(e&&e.message)||String(e); return null; } };
    const tell=()=>{ try{ window.dispatchEvent(new CustomEvent('vinterest:seller-brief')); }catch(e){} };
    this._busy=(async()=>{ const j=(await once())||(await once()); if(!j) throw new Error("Vinny couldn't write those just now. Try again in a minute.");
      const r=this.clean(j,rows,p), v=SellerMatch.venue(), base=this._doc()||{venue:v.name,agency:(SellerCatalogue.agency()||{}).name,written:new Date().toISOString().slice(0,10),by:'Vinny',openings:{},bottles:{}};
      if(!Object.keys(r.spirits).length) throw new Error("Vinny's lines didn't pass their checks. Try again in a minute.");
      SellerVinny.set({...base,spirits:{...(base.spirits||{}),...r.spirits}}); return {written:Object.keys(r.spirits).length,asked:rows.length,dropped:r.dropped}; })().finally(()=>{ this._busy=null; tell(); });
    this._busy.then(r=>SellerNotice.bar(r),e=>SellerNotice.barFailed(e));
    tell(); return this._busy; },
  writing(){ return !!this._busy; },
  /* For the leave-behind: the few with a clear place (nothing like it on their bar, or a cocktail that uses it). */
  leave(){ return this.rows().filter(r=>r.kind==='missing'||r.kind==='cocktail').slice(0,this.LEAVE).map(r=>({id:r.id,name:r.name,cat:r.cat,cost:r.cost,pour:r.pourLine,say:this.lineFor(r),tag:r.kind==='missing'?'Nothing like it on your bar':'In your cocktails'})); },
  /* Their spirits and beer as lines, for Ask Vinny. */
  lines(){ const T=this.theirs(); if(!T) return '(their spirits and beer list has not been read)'; return [...T.spirits.map(s=>`spirit | ${s.name} | ${s.cat} | ${s.size||''} | ${s.price||''}`),...T.beers.map(b=>`beer | ${b.name} | ${b.cat||''} | ${b.format||''} ${b.size||''} | ${b.price||''}`)].join('\n')||'(none listed)'; },
};
