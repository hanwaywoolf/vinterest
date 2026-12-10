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
  note(k,v){ k=this._nk(k); if(this.uploaded()&&this._put){ this._put[k]=v; const id=this._put.id, b=id&&this._body(id); if(b){ b.p=this._put; this._dirty(id); clearTimeout(this._noteT); this._noteT=setTimeout(()=>{ this._store(id,b); this._up(id); },1200); } return; }
    const n=this._notes(); n[this.seed]={...(n[this.seed]||{}),[k]:v}; SellerDevice.set(this.NOTES,JSON.stringify(n)); },
  /* ---- the prospects: on the server when signed in, cached on this device (SellerDevice in seller-store.js) ----
     The server (SellerCloud, agency_prospects) is where a prospect lives once someone is signed in; this device keeps
     an index and a cache. The index (`vagency_prospects_v2`: {open, items: {id: {name, city, wines, dishes, w, at, by,
     cloud, local, kept, seen}}}) is small whatever the lists are: `w` is whose briefs are written ("" for the main
     agency), `cloud` the server's stamp for the copy last in step, `local` that this device holds changes the server
     hasn't taken yet, `kept` that a copy is cached here. Each prospect's body ({p, brief, briefs}) is cached under its own
     key (`vagency_p_<id>`), so one long list never blocks another's save; a browser that is full drops the cached
     copies of prospects the server already holds, the longest unopened first, and a dropped one comes down again when
     it's opened. What goes up is always the copy in memory (`_mem`), never one read back from the device, so a save the
     browser refused never leaves the server behind. Signed out the device is all there is, and `unsaved` says, in the
     header, when the open prospect couldn't be kept anywhere. `opening` is a prospect on its way down. */
  KEY:'vagency_prospects_v2', OLD:'vagency_prospects_v1', BODY:'vagency_p_', unsaved:null, opening:null, _mem:{}, _ix:null,
  _idx(){ if(this._ix) return this._ix; let ix=null; try{ const j=JSON.parse(SellerDevice.get(this.KEY)||'null'); if(j&&j.items) ix=j; }catch(e){} this._ix=ix||{open:null,items:{}}; this._migrate(); return this._ix; },
  _saveIdx(){ const s=JSON.stringify(this._ix); if(SellerDevice.set(this.KEY,s)) return true; this._room(null); return SellerDevice.set(this.KEY,s); },
  /* A device from before the index kept every prospect in one entry: split it, freeing that entry first. */
  _migrate(){ const raw=SellerDevice.get(this.OLD); if(raw==null) return; let a=null; try{ a=JSON.parse(raw); }catch(e){} SellerDevice.remove(this.OLD); if(!a||!a.items) return;
    const ix=this._ix; if(a.open&&!ix.open) ix.open=a.open;
    Object.entries(a.items).forEach(([id,x])=>{ if(!x||!x.p||!x.p.venue||ix.items[id]) return; const b={p:{...x.p,id},brief:x.brief||null,...(x.briefs?{briefs:x.briefs}:{})};
      ix.items[id]={...this._meta(b),at:x.at||Date.now(),by:x.by||'',cloud:x.cloud||null,local:!x.cloud,kept:false}; this._mem[id]=b; });
    Object.keys(a.items).forEach(id=>{ const it=ix.items[id]; if(it&&this._mem[id]) it.kept=this._cache(id,this._mem[id]); if(it&&it.kept&&!it.local&&id!==ix.open) delete this._mem[id]; });
    this._saveIdx(); },
  _meta(b){ const p=b.p||{}, v=p.venue||{}; return {name:v.name||'',city:v.city||'',wines:(p.wines||[]).length,dishes:(p.dishes||[]).length,w:[...(b.brief?['']:[]),...Object.keys(b.briefs||{})]}; },
  _body(id){ if(this._mem[id]) return this._mem[id]; try{ const j=JSON.parse(SellerDevice.get(this.BODY+id)||'null'); if(j&&j.p&&j.p.venue) return j; }catch(e){} return null; },
  /* Room on a full device: the cached copies the server already holds go, the longest unopened first. */
  _room(keep){ const ix=this._ix||this._idx(); return Object.keys(ix.items).filter(i=>i!==keep&&i!==ix.open&&ix.items[i].kept&&ix.items[i].cloud&&!ix.items[i].local).sort((a,b)=>(ix.items[a].seen||0)-(ix.items[b].seen||0)); },
  _cache(id,b){ const k=this.BODY+id, s=JSON.stringify(b); if(SellerDevice.set(k,s)) return true;
    for(const i of this._room(id)){ SellerDevice.remove(this.BODY+i); this._ix.items[i].kept=false; if(SellerDevice.set(k,s)) return true; }
    return false; },
  _dirty(id){ const it=this._idx().items[id]; if(it){ it.local=true; it.v=(it.v||0)+1; } },
  _store(id,b){ this._mem[id]=b; const ix=this._idx(), was=ix.items[id]; const it=ix.items[id]={...(was||{at:Date.now(),by:'',cloud:null}),...this._meta(b),local:true,v:((was&&was.v)||0)+1};
    it.kept=this._cache(id,b); this._saveIdx(); this._flag(); return it.kept; },
  /* What the header says about the open prospect: null when it's kept somewhere. */
  _flag(){ const id=this.uploaded()&&this._put?this._put.id:null, it=id&&this._idx().items[id], on=typeof SellerCloud!=='undefined'&&SellerCloud.signedIn();
    this.unsaved=!it||it.kept||!it.local?null:on?(this.shared==='failed'?'not on the server yet: it will try again':null):'not saved: this browser is full. Sign in to keep it on the server';
    return this.unsaved; },
  saved(){ const g=this._ag()||''; return Object.entries(this._idx().items).map(([id,x])=>({id,name:x.name,city:x.city||'',wines:x.wines||0,dishes:x.dishes||0,at:x.at,written:(x.w||[]).includes(g),by:x.by||'',shared:!!x.cloud})).sort((a,b)=>b.at-a.at); },
  /* Every prospect this device holds a copy of (the visits' tally reads them). */
  bodies(){ return Object.keys(this._idx().items).map(id=>this._body(id)).filter(Boolean); },
  openId(){ return this.uploaded()&&this._put?this._put.id||null:this.seed; },
  lastOpen(){ const ix=this._idx(); return ix.open&&(ix.open==='eloise'||ix.items[ix.open])?ix.open:null; },
  keep(p,opt){ p=p||this._put; if(!p) return false; if(!p.id){ p.id='p-'+TeamData._slug(p.venue.name).slice(0,40)+'-'+Date.now().toString(36); try{ SellerCosts.claim(p.id,p.venue.name); }catch(e){} }
    const was=this._body(p.id), b={...(was||{brief:null}),p}; this._store(p.id,b); if(!(opt&&opt.quiet)){ this._ix.open=p.id; this._saveIdx(); } this._up(p.id); return true; },
  keepBrief(doc){ if(!this.uploaded()||!this._put||!this._put.id) return; const id=this._put.id, b=this._body(id); if(!b) return; const g=this._ag(), same=JSON.stringify(this._brief(b))===JSON.stringify(doc||null);
    if(g){ b.briefs={...(b.briefs||{})}; if(doc) b.briefs[g]=doc; else delete b.briefs[g]; } else b.brief=doc||null; this._store(id,b); if(!same) this._up(id,true); },
  /* ---- the shared space (SellerCloud) ----
     `_up` sends one from memory (with its brief when asked, or when the server has never had it); `sync` reads the
     server's index: a prospect new or newer there takes its place in the index and its cached copy goes (it comes down
     when opened, the open one straight away), one changed here and not yet taken goes up (the later save wins), and one
     the server no longer has was removed by someone and goes from here too. `shared` says how it stands: 'off' (no
     shared space or not signed in), 'ok', 'saving' or 'failed'. */
  shared:'off', sharedError:null,
  _tell(){ try{ window.dispatchEvent(new CustomEvent('vinterest:seller-brief')); }catch(e){} },
  _up(id,withBrief){ if(typeof SellerCloud==='undefined'||!SellerCloud.signedIn()) return Promise.resolve(false); const b=this._body(id), it=this._idx().items[id]; if(!b||!it) return Promise.resolve(false);
    const v=it.v||0; this.shared='saving'; this._tell();
    return SellerCloud.save({id,prospect:b.p,...(withBrief||!it.cloud?{brief:this._wire(b)}:{})}).then(r=>{ const y=this._idx().items[id]; if(y){ y.cloud=r.updated_at; y.by=r.added_by||y.by; if((y.v||0)===v){ y.local=false; if(id!==this.openId()) delete this._mem[id]; } this._saveIdx(); } this.shared='ok'; this.sharedError=null; this._flag(); this._tell(); return true; })
      .catch(e=>{ this.shared=SellerCloud.off?'off':'failed'; this.sharedError=(e&&e.message)||null; this._flag(); this._tell(); return false; }); },
  _fromRow(r){ const rb=r.brief||null, others=rb&&rb.others&&typeof rb.others==='object'?rb.others:null, own=rb&&rb.venue?(({others:_o,...rest})=>rest)(rb):null;
    return {p:{...r.prospect,id:r.id},brief:own,...(others?{briefs:others}:{})}; },
  async sync(){ if(typeof SellerCloud==='undefined'||!SellerCloud.signedIn()){ this.shared='off'; this._flag(); return false; }
    let rows; try{ rows=await SellerCloud.index(); }catch(e){ this.shared=SellerCloud.off?'off':'failed'; this.sharedError=(e&&e.message)||null; this._flag(); this._tell(); return false; }
    try{ if(typeof SellerAgency!=='undefined') SellerAgency.refresh(); }catch(e){}
    try{ if(typeof SellerShared!=='undefined') SellerShared.sync(); }catch(e){}
    const ix=this._idx(), there=new Set(rows.map(r=>r.id)), here=this.openId(); let reopen=false;
    rows.forEach(r=>{ const it=ix.items[r.id]; if(it&&(it.cloud===r.updated_at||it.local)) return;
      ix.items[r.id]={name:r.name||'',city:r.city||'',wines:r.wines||0,dishes:r.dishes||0,w:Array.isArray(r.briefs)?r.briefs:[],at:Date.parse(r.created_at)||Date.now(),by:r.added_by||'',cloud:r.updated_at,local:false,kept:false,seen:it&&it.seen||0};
      SellerDevice.remove(this.BODY+r.id); delete this._mem[r.id]; if(here===r.id) reopen=true; });
    const gone=Object.keys(ix.items).filter(id=>ix.items[id].cloud&&!there.has(id)); gone.forEach(id=>{ delete ix.items[id]; delete this._mem[id]; SellerDevice.remove(this.BODY+id); if(ix.open===id) ix.open=null; });
    this._saveIdx(); this.shared='ok'; this.sharedError=null; this._flag();
    if(gone.includes(here)) this.open('eloise'); else if(reopen&&!(typeof SellerVinny!=='undefined'&&SellerVinny.writing())) this.open(here); else this._tell();
    for(const id of Object.keys(ix.items)) if(ix.items[id]&&(ix.items[id].local||!ix.items[id].cloud)) await this._up(id,true);
    return true; },
  /* Open a prospect: from memory or this device's copy at once, else from the server (it shows when it lands; the
     header says it's on its way). False when there is no such prospect to open. */
  open(id){ const ix=this._idx(); if(id!=='eloise'&&!ix.items[id]) return false;
    if(id==='eloise'){ this.opening=null; this.load('eloise'); return this._opened(id,null); }
    const b=this._body(id); if(b){ this.opening=null; this._mem[id]=b; this.put(b.p); return this._opened(id,b); }
    if(typeof SellerCloud==='undefined'||!SellerCloud.signedIn()) return false;
    this.opening={id,name:ix.items[id].name}; this._tell();
    SellerCloud.get(id).then(r=>{ if(!this.opening||this.opening.id!==id) return; this.opening=null; const got=this._fromRow(r), it=this._idx().items[id];
      if(it){ it.cloud=r.updated_at; it.w=this._meta(got).w; it.kept=this._cache(id,got); this._saveIdx(); }
      this._mem[id]=got; this.put(got.p); this._opened(id,got); })
      .catch(e=>{ if(!this.opening||this.opening.id!==id) return; this.opening=null; this.sharedError=(e&&e.message)||null; if(e&&e.code==='gone'){ delete this._idx().items[id]; this._saveIdx(); } this._tell(); });
    return true; },
  _opened(id,b){ const ix=this._idx(); ix.open=id; if(ix.items[id]) ix.items[id].seen=Date.now();
    // Memory keeps the open prospect and any the server hasn't taken yet; the rest are on the server or this device.
    Object.keys(this._mem).forEach(i=>{ const it=ix.items[i]; if(i!==id&&(!it||(it.kept||it.cloud)&&!it.local)) delete this._mem[i]; });
    this._saveIdx(); this._flag(); if(typeof SellerAsk!=='undefined') SellerAsk.reset();
    if(typeof SellerVinny!=='undefined') SellerVinny._doc=this._brief(b);
    this._tell(); return true; },
  forget(id){ const ix=this._idx(), it=ix.items[id]; if(!it) return; const here=this.openId()===id; if(it.cloud&&typeof SellerCloud!=='undefined'&&SellerCloud.signedIn()) SellerCloud.remove(id).catch(()=>{});
    delete ix.items[id]; delete this._mem[id]; SellerDevice.remove(this.BODY+id); if(ix.open===id) ix.open=null; this._saveIdx(); if(here) this.open('eloise'); else this._tell(); },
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
  /* Wine is made from grapes: a sake (its "grapes" are rice), a cider or a perry the reader filed among the wines is
     left out of everything Agency works out (Ki's list carried its sakes as wines, Archive's a cider). They still show
     under Their lists as read. */
  NOT_WINE:/\b(sake|nihonshu|junmai|ginjo|daiginjo|honjozo|nigori|namazake|yamahai|kimoto|shochu|umeshu|doburoku|shu|cider|cidre|sidra|sagardoa|sagardo|perry|poire|mead)\b/,
  RICE:/^(yamada nishiki|omachi|gohyakumangoku|miyama nishiki|dewasansan|yumesasara|sankei nishiki|aiyama|hattan nishiki|oseto|kame no o|ginpu|hitogokochi|akita sake komachi|rice|apples?|cider apples|pears?|honey)$/,
  grapeWines(p){ const n=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
    return (p.wines||[]).filter(w=>{ const gs=(w.grapes||[]).map(n); if(gs.length&&gs.every(g=>this.RICE.test(g))) return false;
      // A section counts only when it names nothing that is wine: Fat Rabbit prints its Cava under "SPARKLING / CIDER",
      // Ki its sakes under "ginjō-shu" and "sake by the bottle".
      const sec=n(w.section); if(sec&&this.NOT_WINE.test(sec)&&!this.WINE_WORD.test(sec)) return false;
      return !this.NOT_WINE.test(n([w.name,w.producer].join(' '))); }); },
  WINE_WORD:/\b(wine|wines|vin|vino|vinho|wein|sparkling|champagne|cava|prosecco|red|white|rose|orange|fizz|bubbles|cremant)\b/,
  build(p){ const now=Date.now(), d=TeamData._empty(), a=p.analysis||{}, v=p.venue||{};
    d.venue={name:v.name,city:v.city,region:v.region||'',country:v.country,style:v.style,currency:v.currency,about:v.about,created:now,sample:'seller'};
    this.grapeWines(p).forEach((w,i)=>{ d.wines[w.id]={...w,onList:true,order:i,addedAt:now}; });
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
