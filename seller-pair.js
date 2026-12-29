/* Agency's pairing: the rules are FoodPair (pwa-pair.js), shared with the consumer app's cellar; what is Agency's
   own is Vinny's second opinion on the pairs a pitch shows. */
const SellerPair=FoodPair;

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
