/* A prospect in Seller (docs/seller.md "The prospect is the seller's own"): the restaurant a rep is visiting, built
   only from what the seller gives us, its wine list, cocktail list and menu as printed, plus Seller's own reading of
   them. Nothing comes from Teams: not a restaurant's training cards, its pairings, its buyer review, its team or its
   sales, even when the restaurant is a Teams customer (Carey, 28 Nov 2026). Seller shares Teams' code for reading a
   list, never a restaurant's Teams data.

   A prospect's file (data/seller-prospect-<seed>.json) holds the printed list, menu and cocktails and an `analysis`
   Seller wrote from those alone: a style for each wine (body, acidity, tannin, sweetness), what a bottle costs in a
   shop, and for each dish the wines on the list we would pour with it. `load` puts them into the in-memory restaurant
   document the matching reads (seller-store.js keeps it off the device); `analyse` makes the calls (purposes
   seller_prospect, prompts/seller-prospect-*.txt), and `npm run seller:prospect -- <seed>` runs them and writes the
   file. Drinking windows are the consumer app's own estimate from the vintage and type. */
const SellerProspect={
  PURPOSE:'seller_prospect', WINES_PER:40, DISHES_PER:9,
  file(seed){ return seed==='upload'?this._put||null:seed==='eloise'?_loadJSON('data/seller-prospect-eloise.json'):null; },
  /* A prospect the rep uploaded this visit (seller-intake.js), kept in memory like everything else here. */
  put(p){ this._put=p; return this.load('upload'); },
  uploaded(){ return this.seed==='upload'; },
  seeds(){ return ['eloise']; },
  /* The restaurant document, from the prospect's file and nothing else. */
  build(p){ const now=Date.now(), d=TeamData._empty(), a=p.analysis||{}, v=p.venue||{};
    d.venue={name:v.name,city:v.city,country:v.country,style:v.style,currency:v.currency,about:v.about,created:now,sample:'seller'};
    (p.wines||[]).forEach((w,i)=>{ d.wines[w.id]={...w,onList:true,order:i,addedAt:now}; });
    (p.dishes||[]).forEach((x,i)=>{ d.dishes[x.id]={...x,onMenu:true,order:i,addedAt:now}; });
    (p.cocktails||[]).forEach((c,i)=>{ d.cocktails[c.id]={...c,onList:true,order:i,addedAt:now}; });
    Object.entries(a.styles||{}).forEach(([id,st])=>{ if(d.wines[id]) d.cards[id]={id,style:st,at:now}; });
    Object.entries(a.pairings||{}).forEach(([id,pr])=>{ if(d.dishes[id]) d.pairings[id]={...pr,at:now}; });
    return d; },
  load(seed){ const p=this.file(seed); if(!p) return false; this.seed=seed;
    TeamData.save(this.build(p)); TeamBuyer.save(p.analysis&&p.analysis.retail?{at:p.analysis.at||Date.now(),retail:p.analysis.retail}:{}); return true; },
  analysed(){ const p=this.file(this.seed); return !!(p&&p.analysis&&Object.keys(p.analysis.styles||{}).length); },

  /* ---- Seller's own reading of the list and menu ---- */
  _wineLine(w){ return `${w.id} | ${TeamData.label(w)} | ${w.type} | ${(w.grapes||[]).join(', ')||'?'} | ${[w.region,w.country].filter(Boolean).join(', ')} | ${[w.glass&&'glass '+w.glass,w.bottle&&'bottle '+w.bottle].filter(Boolean).join(', ')||'no price printed'}`; },
  _market(){ const c=TeamData.currency().code; return c==='CAD'?((SellerCatalogue.agency()||{}).market||'Canada'):c==='GBP'?'the UK':c==='USD'?'the US':'this market'; },
  _n(x,lo,hi){ const n=Math.round(+x); return Number.isFinite(n)?Math.max(lo,Math.min(hi,n)):null; },
  cleanWines(j,ws){ const ok=new Set(ws.map(w=>w.id)), styles={}, retail={};
    ((j&&j.wines)||[]).forEach(x=>{ if(!x||!ok.has(x.id)) return; const b=this._n(x.body,1,5), a=this._n(x.acid,1,5), t=this._n(x.tannin,0,5), s=this._n(x.sweet,1,5);
      if(b&&a&&t!=null&&s) styles[x.id]={body:b,acid:a,tannin:t,sweet:s}; const r=Math.round(+x.retail); if(Number.isFinite(r)&&r>0) retail[x.id]=r; });
    return {styles,retail}; },
  cleanDishes(j,ds){ const ok=new Set(ds.map(d=>d.id)), W=id=>TeamData.wine(String(id||'')), out={}, s=x=>String(x||'').replace(/\s+/g,' ').trim();
    ((j&&j.dishes)||[]).forEach(x=>{ if(!x||!ok.has(x.id)) return; const best=(Array.isArray(x.best)?x.best:[]).filter(b=>b&&W(b.id)).slice(0,3).map(b=>({id:b.id,why:s(b.why)})); if(!best.length) return;
      const g=W(x.glass), av=W(x.avoid); out[x.id]={best,...(g&&TeamData.byGlass(g)?{glass:{id:g.id}}:{}),...(av&&!best.some(b=>b.id===av.id)?{avoid:{id:av.id}}:{})}; });
    return out; },
  /* The calls: the wines a batch at a time, then the dishes against the whole list. Resolves to the analysis and what
     each call used. A batch that fails leaves its wines or dishes unread; the rest stand. */
  async analyse(){ const ws=TeamBuyer.wines(), ds=TeamData.dishes(), cur=TeamData.currency(), calls=[], hear=e=>{ if(e.detail&&e.detail.purpose===this.PURPOSE) calls.push({model:e.detail.model,usage:e.detail.usage,ms:e.detail.ms}); };
    const ask=async prompt=>{ try{ return TeamData._json(await window.claude.complete({purpose:this.PURPOSE,messages:[{role:'user',content:prompt}]})); }catch(e){ this.lastError=(e&&e.message)||String(e); return null; } };
    const chunk=(xs,n)=>{ const out=[]; for(let i=0;i<xs.length;i+=n) out.push(xs.slice(i,i+n)); return out; };
    const wt=_loadTextSync('prompts/seller-prospect-wines.txt').replace(/\{\{market\}\}/g,this._market()).replace('{{currency}}',cur.code||'local currency'), list=ws.map(w=>this._wineLine(w)).join('\n');
    const dt=_loadTextSync('prompts/seller-prospect-dishes.txt').replace('{{list}}',list);
    window.addEventListener('vinterest:claude-usage',hear);
    try{ const styles={}, retail={}, pairings={};
      (await Promise.all(chunk(ws,this.WINES_PER).map(part=>ask(wt.replace('{{wines}}',part.map(w=>this._wineLine(w)).join('\n'))).then(j=>this.cleanWines(j,part))))).forEach(r=>{ Object.assign(styles,r.styles); Object.assign(retail,r.retail); });
      const parts=chunk(ds,this.DISHES_PER), line=d=>`${d.id} | ${d.name} | ${d.section||''} | ${d.desc||''} | ${d.price||''}`, one=part=>ask(dt.replace('{{dishes}}',part.map(line).join('\n'))).then(j=>this.cleanDishes(j,part));
      if(parts.length){ Object.assign(pairings,await one(parts[0])); (await Promise.all(parts.slice(1).map(one))).forEach(r=>Object.assign(pairings,r)); }
      return {analysis:{at:Date.now(),styles,retail,pairings},calls,report:{wines:ws.length,styled:Object.keys(styles).length,priced:Object.keys(retail).length,dishes:ds.length,paired:Object.keys(pairings).length}}; }
    finally{ window.removeEventListener('vinterest:claude-usage',hear); } },
};
