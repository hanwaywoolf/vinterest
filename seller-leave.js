/* The leave-behind (docs/seller.md "The leave-behind"): the page a rep hands or sends the buyer after the visit. The
   shortlist's bottles, each tied to the opening on the buyer's own list it answers, where it would sit on that list at the markup
   the list already uses, and the dishes on their menu it pours with, then those bottles against the menu as a grid.

   Everything on it is said to the buyer and none of it is assembled here: the lines are the brief's own (the opening's
   line, the one thing to say, a dish's reason). It features everything on the shortlist, and the rep takes bottles off it
   or adds others for this page alone (`leave` {add, drop}, kept with the prospect); a bottle nobody has written about
   yet goes on with its facts and prices and no line to say. It never shows the
   fit score, an objection or anything else meant for the rep. Who prepared it (a name, a way to reach them and a note
   in their own words) is the rep's, kept on this device (`vagency_rep_v1`). The screen only draws what `doc` returns. */
const SellerLeave={
  KEY:'vagency_rep_v1', DISHES:16, POUR:3, TURN:6, TURN_WIDE:10,
  rep(){ try{ const j=JSON.parse(SellerDevice.get(this.KEY)||'null'); return j&&typeof j==='object'?j:{}; }catch(e){ return {}; } },
  setRep(r){ const s=(v,n)=>String(v||'').slice(0,n); SellerDevice.set(this.KEY,JSON.stringify({name:s(r.name,80),contact:s(r.contact,120)})); },
  /* What is on the page: the shortlist, less what the rep took off this page, plus what they added to it. */
  edits(){ const e=SellerProspect.noted('leave'), a=x=>Array.isArray(x)?x.filter(s=>typeof s==='string'):[]; return {add:a(e&&e.add),drop:a(e&&e.drop)}; },
  ids(B){ const e=this.edits(), drop=new Set(e.drop), ids=B.shortlist.map(f=>f.item.id).filter(id=>!drop.has(id)); e.add.forEach(id=>{ if(!ids.includes(id)&&SellerMatch.canShort(id)) ids.push(id); }); return ids; },
  set(B,id,on){ const e=this.edits(), short=new Set(B.shortlist.map(f=>f.item.id)), add=e.add.filter(x=>x!==id), drop=e.drop.filter(x=>x!==id);
    if(on&&!short.has(id)) add.push(id); if(!on&&short.has(id)) drop.push(id); SellerProspect.note('leave',add.length||drop.length?{add,drop}:null); },
  reset(){ SellerProspect.note('leave',null); },
  /* Portrait to hand over or read on a phone; landscape for a long shortlist or a screen across the table: each bottle
     reads across the page and the grid's names stay upright for longer. The rep's choice, kept with the prospect. */
  wide(){ return SellerProspect.noted('leaveWide')===true; },
  setWide(v){ SellerProspect.note('leaveWide',v?true:null); },
  edited(){ const e=this.edits(); return e.add.length+e.drop.length>0; },
  /* Each bottle with its pitch: the shortlist's own, or the wine card's for one added to this page alone. */
  fits(B,ids){ const by=new Map(B.shortlist.map(f=>[f.item.id,f])); return ids.map(id=>by.get(id)||SellerMatch.card(id)).filter(f=>f&&f.pitch); },
  /* The pills on the setup card: everything on the page or taken off it, then bottles that could be added. */
  choices(B,q){ const ids=this.ids(B), on=new Set(ids), off=B.shortlist.filter(f=>!on.has(f.item.id)), has=new Set([...ids,...off.map(f=>f.item.id)]);
    return {on:this.fits(B,ids),off,more:SellerMatch.pool(has,q)}; },
  WORDS:['No','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve'],
  doc(B,ids=this.ids(B)){ const fs=this.fits(B,ids).sort((a,b)=>(b.pitch.written?1:0)-(a.pitch.written?1:0)), M=n=>TeamData.money(Math.round(n)), side=y=>y?{name:TeamData.short(y.w),price:M(y.p)}:null;
    const bottles=fs.map(f=>{ const i=f.item, L=f.landing, m=f.pitch.maths, o=f.pitch.primary&&B.openings.find(x=>x.k===f.pitch.primary.k), sweet=['sweet','fortified'].includes(f.shape.kind);
      return {id:i.id,item:i,type:f.shape.kind,name:SellerCatalogue.label(i),format:SellerCatalogue.format(i),place:SellerMatch.placeLine(i),about:SellerMatch.about(i),
        opening:o?{title:o.title,line:o.fact}:null,say:f.pitch.written?f.pitch.say:null,written:!!(f.pitch.written&&f.pitch.say),sweet,
        bottle:M(L.bottle),glass:!sweet&&L.glass?M(L.glass):null,pour:sweet?SellerCatalogue.money(m.pourCost,2):null,below:side(L.below||L.beside),above:side(L.above),
        cost:SellerCatalogue.money(i.price,2),breaks:SellerPrices.breaks(i).map(b=>({cases:b.cases,label:b.label,price:SellerCatalogue.money(b.price,2)})),caseOf:i.ucs,caseCost:SellerCatalogue.money(m.cost,2),
        dishes:f.pitch.pairings.slice(0,this.POUR).map(p=>({name:p.dish.name,why:p.why})),suits:new Set(f.pitch.pairings.map(p=>p.dish.id))}; });
    // The grid: every dish at least one of these bottles pours with, in the menu's own order, and how many each covers.
    const order=new Map(); fs.forEach(f=>f.pitch.pairings.forEach(p=>{ if(!order.has(p.dish.id)) order.set(p.dish.id,p.dish); }));
    const menu=(TeamData.dishes?TeamData.dishes():[]).map(d=>d.id), at=id=>{ const k=menu.indexOf(id); return k<0?1e6:k; };
    const all=[...order.values()].sort((a,b)=>at(a.id)-at(b.id)), rows=all.slice(0,this.DISHES).map(d=>({dish:d,cells:bottles.map(b=>b.suits.has(d.id))}));
    return {venue:B.venue,agency:B.agency,bar:SellerBar.leave(),count:bottles.length,unwritten:bottles.filter(b=>!b.written).length,wide:this.wide(),turn:bottles.length>(this.wide()?this.TURN_WIDE:this.TURN),title:`${this.WORDS[bottles.length]||bottles.length} bottle${bottles.length===1?'':'s'} for your list`,bottles,
      grid:{rows,more:all.length-rows.length,covered:bottles.map(b=>b.suits.size)},pour:SellerMarket.get().pour.label,tax:SellerMarket.taxNote(),date:SellerMarket.date(new Date(),{day:'numeric',month:'long',year:'numeric'})}; },
};
