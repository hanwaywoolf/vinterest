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
  rows(){ if(this._rows&&this._for===TeamData.get()&&this._tier===SellerPrices.tier().k) return this._rows;
    const T=this.theirs(), uses=Object.fromEntries(SellerMatch.backBar().map(x=>[x.item.id,x.uses])), M=n=>TeamData.money(Math.round(n)), A=n=>SellerCatalogue.money(n,2);
    const rows=SellerCatalogue.spirits().map(i=>{ const cat=this.cat(i.family+' '+i.name)||'other', same=T?T.spirits.filter(s=>s.cat===cat).sort((a,b)=>(a.p||1e9)-(b.p||1e9)):[], use=uses[i.id]||[], pour=this.pour(i), mine=same.find(s=>this.sameBottle(i,s))||null;
      const kind=mine?'ours':!T?(use.length?'cocktail':'unread'):!same.length?'missing':'swap', names=same.slice(0,this.NAMES).map(s=>s.name+(s.p?` (${M(s.p)})`:'')).join(', '), more=same.length-this.NAMES;
      const fact=kind==='ours'?`You pour it${mine.p?` at ${M(mine.p)}${mine.size?` for ${mine.size}`:''}`:''}.`:kind==='missing'?`You list no ${cat}${T.spirits.length?` among your ${T.spirits.length} spirits`:''}.`:kind==='swap'?`You pour ${same.length} ${this.many(cat,same.length)}: ${names}${more>0?` and ${more} more`:''}.`:kind==='cocktail'?`Your ${use.map(u=>u.cocktail.name).join(' and ')} ${use.length===1?'is':'are'} made with ${cat}.`:'';
      return {item:i,id:i.id,name:SellerCatalogue.label(i),cat,kind,mine,same,uses:use,pour,fact,cost:A(i.price),pourLine:pour.cost?`${A(pour.cost)} a ${pour.label} pour to you, ${pour.n} pours a bottle`:null}; });
    const order={ours:0,missing:1,cocktail:2,swap:3,unread:4}; rows.sort((a,b)=>order[a.kind]-order[b.kind]||(b.uses.length-a.uses.length)||a.item.price-b.item.price);
    this._rows=rows; this._for=TeamData.get(); this._tier=SellerPrices.tier().k; return rows; },
  LABEL:{ours:'Already on their bar',missing:'Not on their bar',swap:'Like for like',cocktail:'In a cocktail',unread:'Bar not read'},
  /* Their beer list in a few facts, and whether we have beer to offer against it. */
  beer(){ const T=this.theirs(); if(!T||!T.beers.length) return null; const bs=T.beers, draft=bs.filter(b=>/draft|draught|tap/i.test(b.format||'')), named=bs.every(b=>String(b.brewery||'').trim()), by=named?[...new Set(bs.map(b=>String(b.brewery).trim().toLowerCase()))]:[], ours=SellerCatalogue.beers(), has=c=>bs.some(b=>b.cat===c), notes=[];
    if(draft.length>=3&&draft.every(b=>String(b.brewery||'').trim())&&new Set(draft.map(b=>String(b.brewery).trim().toLowerCase())).size===1) notes.push(`All ${draft.length} taps are from one brewery.`);
    if(!has('non-alcoholic')) notes.push('You list no non-alcoholic beer.');
    if(!has('ipa')&&!has('pale ale')) notes.push('You list no IPA or pale ale.');
    return {n:bs.length,draft:draft.length,breweries:by.length,notes,ours:ours.length}; },
  /* What the Brief's card says first. */
  summary(){ const T=this.theirs(), rows=this.rows(), cats=T?[...new Set(T.spirits.map(s=>s.cat).filter(c=>c!=='other'))]:[]; return {read:!!T,spirits:T?T.spirits.length:0,cats:cats.length,beers:T?T.beers.length:0,ours:rows.length,places:rows.filter(r=>r.kind==='missing'||r.kind==='cocktail').length,mine:rows.filter(r=>r.kind==='ours').length}; },
  /* For the leave-behind: the few with a clear place (nothing like it on their bar, or a cocktail that uses it). */
  leave(){ return this.rows().filter(r=>r.kind==='missing'||r.kind==='cocktail').slice(0,this.LEAVE).map(r=>({id:r.id,name:r.name,cat:r.cat,cost:r.cost,pour:r.pourLine,tag:r.kind==='missing'?'Nothing like it on your bar':'In your cocktails'})); },
  /* Their spirits and beer as lines, for Ask Vinny. */
  lines(){ const T=this.theirs(); if(!T) return '(their spirits and beer list has not been read)'; return [...T.spirits.map(s=>`spirit | ${s.name} | ${s.cat} | ${s.size||''} | ${s.price||''}`),...T.beers.map(b=>`beer | ${b.name} | ${b.cat||''} | ${b.format||''} ${b.size||''} | ${b.price||''}`)].join('\n')||'(none listed)'; },
};
