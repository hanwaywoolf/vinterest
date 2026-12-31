/* Vinterest — WineReadings: one reading of a wine, whichever way it was scanned.

   A match rests on what Claude reads or guesses about a wine: how full, how fresh, its grapes, its
   region. Those guesses move a little every time it's asked, and a wine list, a shelf, a label and a
   search each asked afresh, so one rosé came up 92% on a list and 87% from its label a minute later
   (Carey, 29 Dec 2026). The first reading of a wine is now kept on the phone and every later one is
   settled against it, so the same bottle gets the same match until their own ratings change it.

   What wins: a bottle in My Wines first (its saved reading, corrections included); then the reading
   kept here. Style figures are guesses either way, so the first ones stay, for any year of the wine.
   Grapes and region are facts when a label shows them, so a label's beat a list's guess; if that
   moves the match, `was` says what it was read as before and TasteMatch.moved says so on screen. */
const WineReadings = {
  KEY:'vinterest_readings', // this phone only: safe to lose, never synced or backed up
  MAX:400,
  FIGURES:['body','tannins','acidity','sweetness','texture','effervescence'],
  _BASIS:{label:3,known:2,typical:1},
  _PLAIN:new Set(['red','white','rose','sparkling','brut','nv','house','dry','sweet','reserva','riserva','reserve','blend','valley','estate']),
  _all(){ const v=Cache.get(this.KEY,[]); return Array.isArray(v)?v:[]; },
  /* The words that make it this wine and no other: never its grape, place or colour, so two
     different "Chardonnay, Adelaide Hills" lines on a list aren't taken for one wine. */
  _telling(w){
    const plain=WineHistory._tokens(w.region,w.sub_region,w.country,w.grapes||[],w.grape);
    return [...WineHistory._nameTokens([w.name,w.producer].filter(Boolean).join(' '))].filter(t=>!plain.has(t)&&!this._PLAIN.has(t));
  },
  _find(all,w,telling){
    const bare=x=>({...x,vintage:null,exact_year:undefined}), me=bare(w);
    return all.findIndex(r=>r&&r.w&&(r.k||[]).some(t=>telling.includes(t))&&WineHistory.same(bare(r.w),me));
  },
  _basis(w){ return (w.grapes||[]).length?(this._BASIS[w.grapes_basis]||1):0; },
  _placed(w){ return (typeof Regions!=='undefined'&&Regions.resolve(w))||''; },
  _num(v){ return typeof v==='number'&&isFinite(v); },

  /* Settle fresh readings against what's held. `source` is 'label' when they come off a bottle's own
     label. Returns, for each: {wine: the reading to match and save, existing: the saved bottle or
     null, was: the grapes and region it was matched on before, when a label has just corrected them}. */
  settle(list,source){
    const saved=WineHistory.getAll(), all=this._all(); let changed=false;
    const out=(list||[]).map(w=>{
      if(!w||!w.name) return {wine:w,existing:null,was:null};
      const i=WineHistory._index(saved,w), existing=i>=0?saved[i]:null;
      let wine=w, was=null;
      if(existing){
        const kept={};
        ScanFlow.STABLE_FIELDS.forEach(k=>{ const v=existing[k]; if(v!=null&&v!==''&&!(Array.isArray(v)&&!v.length)) kept[k]=v; });
        if(existing.tasted) kept.tasted=existing.tasted;
        wine={...w,...kept,name:existing.name,vintage:existing.vintage,producer:existing.producer||w.producer};
      }
      const telling=this._telling(wine); if(!telling.length) return {wine,existing,was};
      const at=this._find(all,wine,telling), had=at>=0?all[at]:null, h=had&&had.w;
      if(h){
        const next={...wine};
        this.FIGURES.forEach(k=>{ const mine=existing&&this._num(existing[k]); if(!mine&&this._num(h[k])) next[k]=h[k]; });
        if(!existing){
          const facts={producer:h.producer||'',grapes:h.grapes||[],grapes_basis:h.grapes_basis,blend:h.blend,region:h.region||'',sub_region:h.sub_region||'',country:h.country||''};
          if(!wine.producer&&h.producer) next.producer=h.producer;
          // Grapes: the better-founded reading; between two guesses, the first.
          const g=this._basis(h)>=this._basis(wine)&&(h.grapes||[]).length;
          if(g){ next.grapes=h.grapes; next.blend=h.blend; next.grapes_basis=h.grapes_basis; if(this._basis(h)===1) delete next.grape_shares; }
          // Region: a label's own words, unless they say less than the reading already held.
          const mine=this._placed(wine), theirs=this._placed(h);
          if(theirs&&(!mine||(source!=='label'&&mine!==theirs))){ next.region=h.region; next.sub_region=h.sub_region; next.country=h.country||wine.country; }
          if(source==='label'&&had.src!=='label') was=facts;
        }
        wine=next;
      }
      // Kept as it now stands, so the next reading of it lands here too.
      const w2={}; ['name','producer','vintage','type','region','sub_region','country','grapes','grapes_basis','blend',...this.FIGURES].forEach(k=>{ if(wine[k]!=null&&wine[k]!=='') w2[k]=wine[k]; });
      const src=source==='label'||(had&&had.src==='label')?'label':source||'list', row={k:telling,src,w:w2};
      if(!had||JSON.stringify(had)!==JSON.stringify(row)){ if(had) all.splice(at,1); all.unshift(row); changed=true; }
      return {wine,existing,was};
    });
    if(changed) Cache.set(this.KEY,all.slice(0,this.MAX));
    return out;
  },
  one(wine,source){ return this.settle([wine],source)[0]; },
};
