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
  /* The prospect's spirits and beer as printed ({spirits, beers}), or null when they haven't been read. */
  bar(){ const p=this.file(this.seed); return p&&p.bar&&(Array.isArray(p.bar.spirits)||Array.isArray(p.bar.beers))?p.bar:null; },
  /* What a rep sets on a prospect after it's loaded (its price tier, the visit's outcome). On an uploaded prospect it
     is part of the prospect, so it is kept and reaches the shared space; on the sample it is kept on this device. */
  NOTES:'vagency_notes_v1',
  _notes(){ try{ const j=JSON.parse(SellerDevice.get(this.NOTES)||'{}'); return j&&typeof j==='object'?j:{}; }catch(e){ return {}; } },
  /* A brief, a shortlist and a visit are one agency's: the second agency keeps its own beside the first's. */
  _ag(){ return typeof SellerAgency!=='undefined'&&!SellerAgency.main()?SellerAgency.id():null; },
  _nk(k){ const g=this._ag(); return g?k+'@'+g:k; },
  _brief(x){ const g=this._ag(); return x?(g?(x.briefs||{})[g]||null:x.brief||null):null; },
  _wire(x){ const o=x.briefs&&Object.keys(x.briefs).length?x.briefs:null; return o?{...(x.brief||{}),others:o}:x.brief||null; },
  noted(k){ k=this._nk(k); if(this.uploaded()&&this._put) return this._put[k]==null?null:this._put[k]; const n=this._notes()[this.seed]||{}; return n[k]==null?null:n[k]; },
  note(k,v){ k=this._nk(k); if(this.uploaded()&&this._put){ this._put[k]=v; const id=this._put.id; if(id){ const a=this._all(), x=a.items[id]; if(x){ x.p=this._put; this._write(a); clearTimeout(this._noteT); this._noteT=setTimeout(()=>this._up(id),1500); } } return; }
    const n=this._notes(); n[this.seed]={...(n[this.seed]||{}),[k]:v}; SellerDevice.set(this.NOTES,JSON.stringify(n)); },
  /* ---- prospects kept on this device (SellerDevice in seller-store.js), until agencies have accounts ----
     {open: id|'eloise', items: {id: {p, brief, at}}}: each uploaded prospect whole, with Seller's reading of it and the
     brief Vinny wrote for it. `keep` saves the one that's open, `open` brings one back (or the sample, 'eloise'),
     `forget` removes one. `unsaved` is true when the device wouldn't take the write (full or blocked). */
  KEY:'vagency_prospects_v1', unsaved:false,
  _all(){ try{ const j=JSON.parse(SellerDevice.get(this.KEY)||'null'); return j&&j.items?j:{open:null,items:{}}; }catch(e){ return {open:null,items:{}}; } },
  _write(all){ this.unsaved=!SellerDevice.set(this.KEY,JSON.stringify(all)); return !this.unsaved; },
  saved(){ return Object.entries(this._all().items).map(([id,x])=>({id,name:x.p.venue.name,city:x.p.venue.city||'',wines:(x.p.wines||[]).length,dishes:(x.p.dishes||[]).length,at:x.at,written:!!this._brief(x),by:x.by||'',shared:!!x.cloud})).sort((a,b)=>b.at-a.at); },
  openId(){ return this.uploaded()&&this._put?this._put.id||null:this.seed; },
  lastOpen(){ const a=this._all(); return a.open&&(a.open==='eloise'||a.items[a.open])?a.open:null; },
  keep(p,opt){ p=p||this._put; if(!p) return false; if(!p.id){ p.id='p-'+TeamData._slug(p.venue.name).slice(0,40)+'-'+Date.now().toString(36); try{ SellerCosts.claim(p.id,p.venue.name); }catch(e){} }
    const a=this._all(), was=a.items[p.id]; a.items[p.id]={...(was||{}),p,brief:was?was.brief:null,at:was?was.at:Date.now()}; if(!(opt&&opt.quiet)) a.open=p.id; const ok=this._write(a); this._up(p.id); return ok; },
  keepBrief(doc){ if(!this.uploaded()||!this._put||!this._put.id) return; const a=this._all(), x=a.items[this._put.id]; if(!x) return; const g=this._ag(), same=JSON.stringify(this._brief(x))===JSON.stringify(doc||null); if(g){ x.briefs={...(x.briefs||{})}; if(doc) x.briefs[g]=doc; else delete x.briefs[g]; } else x.brief=doc||null; this._write(a); if(!same) this._up(this._put.id,true); },
  /* ---- the shared space (SellerCloud): what's kept here goes up, what's there comes down ----
     Each kept prospect carries `cloud`, the server's stamp for the copy this device last had in step, and `by`, who
     added it. `_up` sends one (with its brief when asked); `sync` brings the server's list down: a prospect that's
     new or newer there replaces this device's copy, one kept here and never sent goes up, and one this device had in
     step that is no longer there was removed by someone and goes from here too. `shared` says how it stands:
     'off' (no shared space or not signed in), 'ok', 'saving' or 'failed'. */
  shared:'off', sharedError:null,
  _tell(){ try{ window.dispatchEvent(new CustomEvent('vinterest:seller-brief')); }catch(e){} },
  _up(id,withBrief){ if(typeof SellerCloud==='undefined'||!SellerCloud.signedIn()) return Promise.resolve(false); const x=this._all().items[id]; if(!x) return Promise.resolve(false);
    this.shared='saving'; this._tell();
    return SellerCloud.save({id,prospect:x.p,...(withBrief||!x.cloud?{brief:this._wire(x)}:{})}).then(r=>{ const a=this._all(), y=a.items[id]; if(y){ y.cloud=r.updated_at; y.by=r.added_by||y.by; this._write(a); } this.shared='ok'; this.sharedError=null; this._tell(); return true; })
      .catch(e=>{ this.shared=SellerCloud.off?'off':'failed'; this.sharedError=(e&&e.message)||null; this._tell(); return false; }); },
  async sync(){ if(typeof SellerCloud==='undefined'||!SellerCloud.signedIn()){ this.shared='off'; return false; }
    let rows; try{ rows=await SellerCloud.list(); }catch(e){ this.shared=SellerCloud.off?'off':'failed'; this.sharedError=(e&&e.message)||null; this._tell(); return false; }
    try{ if(typeof SellerAgency!=='undefined') SellerAgency.refresh(); }catch(e){}
    try{ if(typeof SellerShared!=='undefined') SellerShared.sync(); }catch(e){}
    const a=this._all(), there=new Set(rows.map(r=>r.id)), here=this.openId(); let reopen=false;
    rows.forEach(r=>{ const x=a.items[r.id]; if(x&&x.cloud===r.updated_at) return; if(!r.prospect||!r.prospect.venue) return;
      const rb=r.brief||null, others=rb&&rb.others&&typeof rb.others==='object'?rb.others:null, own=rb&&rb.venue?(({others:_o,...rest})=>rest)(rb):null;
      a.items[r.id]={p:{...r.prospect,id:r.id},brief:own,...(others?{briefs:others}:{}),at:Date.parse(r.created_at)||Date.now(),cloud:r.updated_at,by:r.added_by||''}; if(here===r.id) reopen=true; });
    const gone=Object.keys(a.items).filter(id=>a.items[id].cloud&&!there.has(id)); gone.forEach(id=>{ delete a.items[id]; if(a.open===id) a.open=null; });
    this._write(a); this.shared='ok'; this.sharedError=null;
    if(gone.includes(here)) this.open('eloise'); else if(reopen&&!(typeof SellerVinny!=='undefined'&&SellerVinny.writing())) this.open(here); else this._tell();
    for(const id of Object.keys(a.items)) if(!a.items[id].cloud) await this._up(id,true);
    return true; },
  open(id){ const a=this._all(), x=a.items[id]; if(id!=='eloise'&&!x) return false;
    if(x) this.put(x.p); else this.load('eloise');
    a.open=id; this._write(a); if(typeof SellerAsk!=='undefined') SellerAsk.reset();
    if(typeof SellerVinny!=='undefined'){ SellerVinny._doc=this._brief(x); try{ window.dispatchEvent(new CustomEvent('vinterest:seller-brief')); }catch(e){} }
    return true; },
  forget(id){ const a=this._all(); if(!a.items[id]) return; const here=this.openId()===id; if(a.items[id].cloud&&typeof SellerCloud!=='undefined'&&SellerCloud.signedIn()) SellerCloud.remove(id).catch(()=>{}); delete a.items[id]; if(a.open===id) a.open=null; this._write(a); if(here) this.open('eloise'); else try{ window.dispatchEvent(new CustomEvent('vinterest:seller-brief')); }catch(e){} },
  seeds(){ return ['eloise']; },
  /* The dishes a wine is poured with: food only. A menu read can hand back the cocktail page as dishes (Canoe's did), so
     anything named on the cocktail list, under a drinks heading or made of spirits is left out (two spirits in it, or its first ingredient is one: "tromba blanco tequila, …", never a
     bourbon glaze), bar bites stay, a holiday menu read as a section goes as a holiday menu does, here so a prospect kept
     before this is put right too. A set menu's price ("115. per person (three courses)") is the menu's, not each
     dish's, so it is dropped from the dish; a price loses a stray full stop. */
  DRINK_SEC:/cocktail|zero.?proof|spirit|\bbeers?\b|\bdrinks?\b|aperitif|digestif|libation/i, FOOD_SEC:/bites?|snacks?|food|plates?/i,
  BOOZE:/\b(vodka|gin|tequila|mezcal|rum|bourbon|rye|whisk(?:e)?y|scotch|cognac|brandy|aperol|campari|vermouth|amaro|bitters|liqueur|cr[eè]me de \w+|cointreau|chartreuse|cocchi|prosecco|pisco|absinthe)\b/ig,
  SET_PRICE:/per\s+(person|guest|head)|\bpp\b|courses?|tasting|prix|set menu/i,
  _key(n){ return String(n||'').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g,' ').trim(); },
  isDrink(x,names){ if(names.has(this._key(x.name))) return true; const sec=`${x.section||''} ${x.menu||''}`; if(this.DRINK_SEC.test(sec)&&!this.FOOD_SEC.test(sec)) return true;
    const d=String(x.desc||''), first=d.split(/[,;(]/)[0].trim().split(/\s+/).pop()||''; this.BOOZE.lastIndex=0;
    return (d.match(this.BOOZE)||[]).length>=2||(this.BOOZE.lastIndex=0,this.BOOZE.test(first)); },
  food(p){ const names=new Set((p.cocktails||[]).map(c=>this._key(c.name)));
    const off=x=>!x.menu&&SellerIntake.SEASONAL.test(x.section||'');
    return (p.dishes||[]).filter(x=>!this.isDrink(x,names)&&!off(x)).map(x=>{ const pr=String(x.price||''); return {...x,price:this.SET_PRICE.test(pr)?'':pr.replace(/\.\s*$/,'')}; }); },
  /* The restaurant document, from the prospect's file and nothing else. */
  build(p){ const now=Date.now(), d=TeamData._empty(), a=p.analysis||{}, v=p.venue||{};
    d.venue={name:v.name,city:v.city,region:v.region||'',country:v.country,style:v.style,currency:v.currency,about:v.about,created:now,sample:'seller'};
    (p.wines||[]).forEach((w,i)=>{ d.wines[w.id]={...w,onList:true,order:i,addedAt:now}; });
    this.food(p).forEach((x,i)=>{ d.dishes[x.id]={...x,onMenu:true,order:i,addedAt:now}; });
    (p.cocktails||[]).forEach((c,i)=>{ d.cocktails[c.id]={...c,onList:true,order:i,addedAt:now}; });
    Object.entries(a.styles||{}).forEach(([id,st])=>{ if(d.wines[id]) d.cards[id]={id,style:st,at:now}; });
    Object.entries(a.pairings||{}).forEach(([id,pr])=>{ if(d.dishes[id]) d.pairings[id]={...pr,at:now}; });
    return d; },
  load(seed){ const p=this.file(seed); if(!p) return false; this.seed=seed;
    TeamData.save(this.build(p)); TeamBuyer.save(p.analysis&&p.analysis.retail?{at:p.analysis.at||Date.now(),retail:p.analysis.retail}:{});
    // The catalogue follows the prospect: its own market's, where the agency is loaded in several (SellerAgency.ensure).
    try{ if(typeof SellerAgency!=='undefined') SellerAgency.ensure(); }catch(e){}
    return true; },
  analysed(){ const p=this.file(this.seed); return !!(p&&p.analysis&&Object.keys(p.analysis.styles||{}).length); },

  /* ---- Seller's own reading of the list and menu ---- */
  _wineLine(w){ return `${w.id} | ${TeamData.label(w)} | ${w.type} | ${(w.grapes||[]).join(', ')||'?'} | ${[w.region,w.country].filter(Boolean).join(', ')} | ${[w.glass&&'glass '+w.glass,w.bottle&&'bottle '+w.bottle].filter(Boolean).join(', ')||'no price printed'}`; },
  _market(){ const c=TeamData.currency().code; return c==='CAD'?((SellerCatalogue.agency()||{}).market||'Canada'):c==='GBP'?'the UK':c==='USD'?'the US':'this market'; },
  _n(x,lo,hi){ const n=Math.round(+x); return Number.isFinite(n)?Math.max(lo,Math.min(hi,n)):null; },
  cleanWines(j,ws){ const ok=new Set(ws.map(w=>w.id)), styles={}, retail={};
    ((j&&j.wines)||[]).forEach(x=>{ if(!x||!ok.has(x.id)) return; const b=this._n(x.body,1,5), a=this._n(x.acid,1,5), t=this._n(x.tannin,0,5), s=this._n(x.sweet,1,5);
      if(b&&a&&t!=null&&s) styles[x.id]={body:b,acid:a,tannin:t,sweet:s}; const r=Math.round(+x.retail); if(Number.isFinite(r)&&r>0) retail[x.id]=r; });
    return {styles,retail}; },
  cleanDishes(j,ds,find){ const ok=new Set(ds.map(d=>d.id)), W=find||(id=>TeamData.wine(String(id||''))), out={}, s=x=>String(x||'').replace(/\s+/g,' ').trim();
    ((j&&j.dishes)||[]).forEach(x=>{ if(!x||!ok.has(x.id)) return; const best=(Array.isArray(x.best)?x.best:[]).filter(b=>b&&W(b.id)).slice(0,3).map(b=>({id:b.id,why:s(b.why)})); if(!best.length) return;
      const g=W(x.glass), av=W(x.avoid); out[x.id]={best,...(g&&TeamData.byGlass(g)?{glass:{id:g.id}}:{}),...(av&&!best.some(b=>b.id===av.id)?{avoid:{id:av.id}}:{})}; });
    return out; },
  /* The prospect's own lists as read, for the Their lists tab: nothing worked out, only what was printed, and what
     each file yielded where the reading recorded it (`source.read`; a prospect read before that has none). */
  lists(){ const p=this.file(this.seed)||{}, src=p.source||{}; return {uploaded:this.uploaded(),venue:p.venue||{},wines:p.wines||[],dishes:this.uploaded()?(p.dishes||[]):this.food(p),cocktails:p.cocktails||[],spirits:(p.bar&&p.bar.spirits)||[],beers:(p.bar&&p.bar.beers)||[],read:src.read||null,at:Number.isFinite(+src.at)&&+src.at>0?+src.at:null,added:Number.isFinite(+src.added)&&+src.added>0?+src.added:null}; },
  /* What a reading left unread: wines with no style, dishes with no pour. A reading notes the ones whose call
     failed (`unread`); an older one notes nothing, so there it is whatever has no style or no pairing. A long list read
     straight after its files once hit the Worker's limit on calls and came back with a quarter of its wines and none
     of its dishes, saying nothing: the menu looked as if it had never been picked up. */
  gaps(){ const p=this.uploaded()&&this._put, a=p&&p.analysis; if(!a) return {wines:[],dishes:[],n:0};
    const ws=TeamBuyer.wines(), ds=TeamData.dishes(), u=a.unread, st=a.styles||{}, pr=a.pairings||{};
    const wines=ws.filter(w=>!st[w.id]&&(!u||(u.wines||[]).includes(w.id))).map(w=>w.id), dishes=ds.filter(d=>!pr[d.id]&&(!u||(u.dishes||[]).includes(d.id))).map(d=>d.id);
    return {wines,dishes,n:wines.length+dishes.length,ofWines:ws.length,ofDishes:ds.length}; },
  /* The calls: the wines a batch at a time, then the dishes against the whole list, AT_ONCE at a time. A call that
     fails is tried again (after a wait when it was the limit on calls); what still fails is noted as unread, and
     `analyse({rest:true})` reads only that. Resolves to the analysis and what each call used. */
  AT_ONCE:3, TRIES:3, WAIT_MS:2000, LIMIT_WAIT_MS:[30000,75000],
  _wait(ms){ const k=typeof window!=='undefined'?window.VINTEREST_SELLER_WAIT:null; return new Promise(r=>setTimeout(r,k!=null?+k:ms)); },
  async _pool(jobs,n){ const out=new Array(jobs.length); let i=0; await Promise.all(Array.from({length:Math.min(n,jobs.length)},async()=>{ while(i<jobs.length){ const k=i++; out[k]=await jobs[k](); } })); return out; },
  async analyse(opts){ opts=opts||{}; const allW=TeamBuyer.wines(), allD=TeamData.dishes(), cur=TeamData.currency(), calls=[], hear=e=>{ if(e.detail&&e.detail.purpose===this.PURPOSE) calls.push({model:e.detail.model,usage:e.detail.usage,ms:e.detail.ms}); };
    const old=opts.rest&&this._put&&this._put.analysis||null, g=old?this.gaps():null, ws=g?allW.filter(w=>g.wines.includes(w.id)):allW, ds=g?allD.filter(d=>g.dishes.includes(d.id)):allD;
    this.lastError=null;
    const ask=async prompt=>{ for(let t=0;t<this.TRIES;t++){ try{ return TeamData._json(await window.claude.complete({purpose:this.PURPOSE,messages:[{role:'user',content:prompt}]})); }
      catch(e){ this.lastError=(e&&e.message)||String(e); if(t+1>=this.TRIES) return null; const lim=e&&(e.status===429||e.code==='rate_limited'); await this._wait(lim?this.LIMIT_WAIT_MS[Math.min(t,this.LIMIT_WAIT_MS.length-1)]:this.WAIT_MS); } } return null; };
    const chunk=(xs,n)=>{ const out=[]; for(let i=0;i<xs.length;i+=n) out.push(xs.slice(i,i+n)); return out; };
    const wt=_loadTextSync('prompts/seller-prospect-wines.txt').replace(/\{\{market\}\}/g,this._market()).replace('{{currency}}',cur.code||'local currency'), list=allW.map(w=>this._wineLine(w)).join('\n');
    const dt=_loadTextSync('prompts/seller-prospect-dishes.txt').replace('{{list}}',list);
    window.addEventListener('vinterest:claude-usage',hear);
    try{ const styles={...(old&&old.styles)}, retail={...(old&&old.retail)}, pairings={...(old&&old.pairings)}, unread={wines:[],dishes:[]};
      // Every prompt is made here, before the first call, and wines are looked up in what was read at the start: a
      // prospect being built may stop being the one open (SellerIntake.build puts the rep's own back on screen).
      const line=d=>`${d.id} | ${d.name} | ${d.section||''} | ${d.desc||''} | ${d.price||''}`, byId=new Map(allW.map(w=>[w.id,w])), find=id=>byId.get(String(id||''))||null;
      const wJobs=chunk(ws,this.WINES_PER).map(part=>({part,prompt:wt.replace('{{wines}}',part.map(w=>this._wineLine(w)).join('\n'))})), dJobs=chunk(ds,this.DISHES_PER).map(part=>({part,prompt:dt.replace('{{dishes}}',part.map(line).join('\n'))}));
      const total=wJobs.length+dJobs.length; let did=0; const step=()=>{ did++; try{ opts.onStep&&opts.onStep(did,total); }catch(e){} }; try{ opts.onStep&&opts.onStep(0,total); }catch(e){}
      (await this._pool(wJobs.map(({part,prompt})=>()=>ask(prompt).then(j=>{ step(); if(!j) unread.wines.push(...part.map(w=>w.id)); return this.cleanWines(j,part); })),this.AT_ONCE)).forEach(r=>{ Object.assign(styles,r.styles); Object.assign(retail,r.retail); });
      const parts=dJobs, one=({part,prompt})=>ask(prompt).then(j=>{ step(); if(!j) unread.dishes.push(...part.map(d=>d.id)); return this.cleanDishes(j,part,find); });
      if(parts.length){ Object.assign(pairings,await one(parts[0])); (await this._pool(parts.slice(1).map(part=>()=>one(part)),this.AT_ONCE)).forEach(r=>Object.assign(pairings,r)); }
      const left=unread.wines.length+unread.dishes.length;
      return {analysis:{at:Date.now(),styles,retail,pairings,unread},calls,report:{wines:allW.length,styled:Object.keys(styles).length,priced:Object.keys(retail).length,dishes:allD.length,paired:Object.keys(pairings).length,unreadWines:unread.wines.length,unreadDishes:unread.dishes.length,left,why:left?this.lastError:null}}; }
    finally{ window.removeEventListener('vinterest:claude-usage',hear); } },
  /* Reads what the last reading left, for the prospect open: the styles and pours it has are kept. */
  finishing:false, progress:null, // progress: {did, total, at, eta:{secs}} for the bar at the top (SellerWork)
  async finish(){ const p=this.uploaded()&&this._put; if(!p||this.finishing) return null; this.finishing=true; this.progress={did:0,total:0,at:Date.now(),eta:{secs:0}}; this._tell();
    const onStep=(d,t)=>{ const g=this.progress; if(!g) return; if(!g.total&&t) g.eta={secs:Math.ceil(t/this.AT_ONCE)*SellerIntake.SECS_A_CALL}; g.did=d; g.total=t; this._tell(); };
    try{ const r=await this.analyse({rest:true,onStep}); p.analysis=r.analysis; this.finishing=false; this.progress=null; this.put(p); this.keep(p); try{ if(typeof SellerMatch!=='undefined'&&SellerMatch._tell) SellerMatch._tell(); }catch(e){}
      if(typeof SellerNotice!=='undefined') SellerNotice.finished((p.venue||{}).name,r.report); return r.report; }
    catch(e){ this.finishing=false; this.progress=null; this._tell(); if(typeof SellerNotice!=='undefined') SellerNotice.buildFailed(e); throw e; } },
};
