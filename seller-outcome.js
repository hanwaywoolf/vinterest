/* Price tiers and the visit's outcome (docs/seller.md "Price tiers", "The visit's outcome").

   SellerPrices: where a market allows it (not Ontario, where the liquor board sets one price for every licensee), an
   agency sells at tiers, and a prospect is on one. The tier's price is the price everywhere: `SellerCatalogue.items()`
   hands the engine the catalogue at the open prospect's tier (each item keeping `list`, the list price), so where a
   bottle lands, its case, its pour and the leave-behind all follow, and words written against other figures are held.
   The tiers and volume breaks here are SAMPLES until an agency's own come in with its catalogue (`agency.tiers`,
   `agency.breaks`).

   SellerOutcome: what happened to each bottle shown, recorded in half a minute after the meeting. It is kept with the
   prospect (so it reaches the shared space), it is what gets written back to the agency's CRM, and it is the only
   thing the fit score can ever be checked against. Agency keeps no pipeline: this is a visit's result, not a deal. */
const SellerPrices={
  TIERS:[{k:'list',name:'List',off:0,line:'What any account pays'},{k:'key',name:'Key account',off:0.05,line:'Accounts that list several of your wines'},{k:'group',name:'Group',off:0.08,line:'A restaurant group buying across its sites'}],
  BREAKS:[{cases:3,off:0.03},{cases:5,off:0.06}],
  on(){ return !!SellerMarket.get().tiers; },
  sample(){ const a=SellerCatalogue.agency()||{}; return !a.tiers; },
  tiers(){ const a=SellerCatalogue.agency()||{}; return a.tiers||this.TIERS; },
  tier(){ const ts=this.tiers(); if(!this.on()) return ts[0]; const k=SellerProspect.noted('tier'); return ts.find(t=>t.k===k)||ts[0]; },
  setTier(k){ SellerProspect.note('tier',k); SellerMatch.reset(); try{ window.dispatchEvent(new Event('vinterest:seller-brief')); }catch(e){} },
  at(base,off){ return Math.round(base*(1-off)*100)/100; },
  /* The catalogue at the open prospect's tier. The same array while the tier is the same, so the engine's caches hold. */
  _memo:{},
  items(raw){ const t=this.tier(); if(!t.off) return raw; const m=this._memo[t.k]; if(m&&m.raw===raw) return m.items;
    const items=raw.map(i=>({...i,list:i.price,price:this.at(i.price,t.off)})); this._memo[t.k]={raw,items}; return items; },
  /* A bottle's price by the case count, for the buyer: the breaks under the tier's own price. */
  /* An agency whose price list prints its own break prices (Alliance Wine's 30-55 and 56+ cases on an order) carries
     them on each bottle, at list: they follow the tier the same way the bottle's price does. */
  breaks(i){ if(!this.on()) return []; const a=SellerCatalogue.agency()||{};
    if(Array.isArray(i.breaks)&&i.breaks.length){ const off=this.tier().off||0; return i.breaks.map(b=>({cases:b.cases,label:b.label||null,price:this.at(b.price,off)})); }
    return (a.breaks||this.BREAKS).map(b=>({cases:b.cases,price:this.at(i.price,b.off)})); },
};
const SellerOutcome={
  RESULTS:[{k:'listed',label:'Listing it',tone:'#6FD79C',won:true},{k:'glass',label:'Pouring by the glass',tone:'#6FD79C',won:true},{k:'thinking',label:'Thinking it over',tone:'#F2B84B'},{k:'no',label:'No',tone:'#F58B7C'},{k:'skip',label:'Not shown',tone:'#8C8C92'}],
  WHY:[['price','The price'],['style','Not their style'],['has','Has one like it'],['room','No room on the list'],['timing','Not now'],['other','Something else']],
  get(){ const v=SellerProspect.noted('visit'); return v&&typeof v==='object'?{bottles:{},...v}:{bottles:{}}; },
  _save(v){ SellerProspect.note('visit',{...v,at:Date.now(),by:(typeof SellerCloud!=='undefined'&&SellerCloud.user())||v.by||''}); try{ window.dispatchEvent(new Event('vinterest:seller-outcome')); }catch(e){} },
  /* One bottle's result. Picking the same result again clears it; a reason only stays with a No. */
  set(id,r){ const v=this.get(), was=v.bottles[id]; if(was&&was.r===r){ delete v.bottles[id]; } else v.bottles[id]={r,why:r==='no'&&was?was.why||null:null}; this._save(v); },
  why(id,k){ const v=this.get(); if(v.bottles[id]&&v.bottles[id].r==='no'){ v.bottles[id].why=v.bottles[id].why===k?null:k; this._save(v); } },
  NOTE_MAX:20000,
  note(text){ const v=this.get(); v.note=String(text||'').slice(0,this.NOTE_MAX); this._save(v); },
  /* The rep's own notes beyond the one line (Martin, 11 Dec 2026: reps need a place to add their own, and the
     follow-up email with all the notes matters most): who they met, what they promised to send, and the email. */
  set2(k,val){ const v=this.get(), max={buyer:80,email:120,promised:600}[k]; if(!max) return; v[k]=String(val||'').slice(0,max); this._save(v); },
  /* What to send in the follow-up, one item at a time (Carey, 15 Dec 2026: add an item, then another, each one a bullet
     that can be edited). A visit recorded before this kept one line, `promised`, which reads as the first item. */
  ITEM_MAX:240, ITEMS_MAX:20,
  items(){ const v=this.get(); return Array.isArray(v.items)?v.items.slice():(v.promised||'').trim()?[v.promised.trim()]:[]; },
  _items(xs){ const v=this.get(); v.items=xs.map(x=>String(x||'').replace(/\s+/g,' ').trim().slice(0,this.ITEM_MAX)).filter(Boolean).slice(0,this.ITEMS_MAX); delete v.promised; this._save(v); },
  addItem(text){ const t=String(text||'').trim(); if(!t) return false; const xs=this.items(); if(xs.length>=this.ITEMS_MAX) return false; this._items([...xs,t]); return true; },
  /* An item edited to nothing is taken off the list. */
  editItem(k,text){ const xs=this.items(); if(k<0||k>=xs.length) return; xs[k]=text; this._items(xs); },
  removeItem(k){ this._items(this.items().filter((x,j)=>j!==k)); },
  setInclude(on){ const v=this.get(); v.include=!!on; this._save(v); },
  /* The follow-up email, written from what was recorded: no sentence about a wine but its name, so nothing here is a
     pitch assembled from parts. The rep's notes go in only when they say so, since some are for them alone. */
  email(B){ const v=this.get(), rows=this.rows(B), by=k=>rows.filter(x=>x.got&&x.got.r===k).map(x=>x.name), list=xs=>xs.length<3?xs.join(' and '):xs.slice(0,-1).join(', ')+' and '+xs[xs.length-1];
    const rep=typeof SellerLeave!=='undefined'?SellerLeave.rep():{}, a=(SellerCatalogue.agency()||{}).name||'', venue=B.venue.name, out=[];
    out.push(`Hi ${(v.buyer||'').trim().split(/\s+/)[0]||'there'},`,'',`Thank you for your time at ${venue} and for tasting with me.`);
    const L=by('listed'), G=by('glass'), K=by('thinking');
    if(L.length||G.length) out.push('',[L.length?`I'm glad the ${list(L)} ${L.length>1?'are':'is'} going on your list`:'',G.length?`${L.length?', and that ':'I\'m glad '}the ${list(G)} ${G.length>1?'are':'is'} going on by the glass`:''].join('')+'. I\'ll confirm the order and delivery with you.');
    if(K.length) out.push('',`For the ${list(K)}, I'll check back with you${v.next?` on ${SellerMarket.date(v.next+'T12:00:00',{weekday:'long',day:'numeric',month:'long'})}`:' soon'}.`);
    const S=this.items(); if(S.length===1) out.push('',`As promised, I'll send ${S[0].replace(/[.]+$/,'')}.`); else if(S.length) out.push('',"As promised, I'll send:",...S.map(x=>`- ${x}`));
    if(v.include&&(v.note||'').trim()) out.push('','Notes from our meeting:',v.note.trim());
    out.push('','Best,',rep.name||'',[a,rep.contact].filter(Boolean).join(' · '));
    const body=out.join('\n').replace(/\n{3,}/g,'\n\n').trim(), subject=`Following up on our tasting at ${venue}`;
    return {subject,body,to:v.email||'',mailto:`mailto:${encodeURIComponent(v.email||'')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}; },
  next(date){ const v=this.get(); v.next=/^\d{4}-\d{2}-\d{2}$/.test(date||'')?date:null; this._save(v); },
  /* The bottles to answer for: the shortlist, each with what was recorded. */
  rows(B){ const v=this.get(); return B.shortlist.map(f=>({f,id:f.item.id,name:SellerCatalogue.label(f.item),score:f.score,got:v.bottles[f.item.id]||null})); },
  summary(B){ const v=this.get(), rows=this.rows(B), by=k=>rows.filter(x=>x.got&&x.got.r===k), names=xs=>xs.map(x=>x.name).join(', '), why=x=>{ const w=this.WHY.find(y=>y[0]===x.got.why); return w?` (${w[1].toLowerCase()})`:''; };
    const won=[...by('listed'),...by('glass')], shown=rows.filter(x=>x.got&&x.got.r!=='skip'), lines=[];
    if(by('listed').length) lines.push(`Listing: ${names(by('listed'))}.`);
    if(by('glass').length) lines.push(`By the glass: ${names(by('glass'))}.`);
    if(by('thinking').length) lines.push(`Thinking it over: ${names(by('thinking'))}.`);
    if(by('no').length) lines.push(`No: ${by('no').map(x=>x.name+why(x)).join(', ')}.`);
    if(v.next) lines.push(`Follow up on ${SellerMarket.date(v.next+'T12:00:00')}.`);
    if(v.note) lines.push(v.note);
    return {recorded:shown.length,of:rows.length,won:won.length,left:rows.filter(x=>!x.got).length,lines,next:v.next||null,note:v.note||'',done:rows.length>0&&rows.every(x=>x.got)}; },
  /* Every result recorded on this device, for the day the fit can be checked: how often a bottle shown was taken. */
  tally(){ const all=[]; const add=v=>{ if(v&&v.bottles) Object.values(v.bottles).forEach(b=>{ if(b.r!=='skip') all.push(b); }); };
    try{ SellerProspect.bodies().forEach(x=>add(x.p&&x.p.visit)); Object.values(SellerProspect._notes()).forEach(n=>add(n.visit)); }catch(e){}
    return {shown:all.length,won:all.filter(b=>this.RESULTS.find(r=>r.k===b.r&&r.won)).length}; },
};
