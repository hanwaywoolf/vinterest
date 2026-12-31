/* Vinterest Agency: the agency's catalogue, and which of its bottles fit a prospect restaurant (docs/seller.md).

   SellerCatalogue is the agency's listings as data/seller-awsm.json holds them (scripts/seller-catalogue.mjs).
   SellerMatch reads the prospect through the Teams modules (TeamData: its list, menu, cards and pairings; TeamBuyer:
   its price ladder, markups and drinking windows) and works out, with no Claude call:

     openings   what the list and menu leave room for: a gap in a colour's price ladder, a wine guests ask for by name
                that isn't there (or only far up the list), something missing by the glass, a dish with no good
                pairing, a house already on the list, large formats.
     fit        each catalogue wine against those openings, as counted reasons that add up to a fit score.
     shortlist  the bottles to lead with, spread over openings and producers, each with where it lands on their list.

   The fit score is NOT a chance of a sale: there are no outcomes behind it yet (an agency's sales history comes
   later, and is what would let the weights be fitted). It is the reasons added up, and every reason says what it
   rests on: `list` (the restaurant's own list or menu), `sheet` (the agency's product sheet) or `estimate` (ours:
   a style figure the sheet lacks, or the price it would land at). The screens show that beside each reason. */
/* Which agency's catalogue is open (Carey, 3 Dec 2026: one workspace and one sign-in, a switcher between Authentic
   and its parent, each showing only the catalogue loaded for it, under its own logo). The choice is kept on the
   device (`vagency_agency_v1`); `?agency=<id>` opens one from a link. Prospects are shared between them; a brief, a
   shortlist and a visit's outcome are an agency's own (seller-prospect.js). Names and logos come from each
   catalogue's file, never from here. */
const SellerAgency = {
  KEY:'vagency_agency_v1', DEFAULT:'awsm', IDS:['awsm','charton','alliance'], _id:null,
  id(){ if(this._id) return this._id; let q=null; try{ q=new URLSearchParams(location.search).get('agency'); }catch(e){}
    const ok=x=>this.IDS.includes(x); if(ok(q)) SellerDevice.set(this.KEY,q); const s=SellerDevice.get(this.KEY); return this._id=ok(q)?q:ok(s)?s:this.DEFAULT; },
  main(){ return this.id()===this.DEFAULT; },
  /* The file in the build, read once: everything worked out from a catalogue is kept by its identity. */
  _files:{},
  _file(id){ return this._files[id]||(this._files[id]=id==='charton'?_loadJSON('data/seller-charton.json'):id==='alliance'?_loadJSON('data/seller-alliance.json'):_loadJSON('data/seller-awsm.json')); },
  /* The catalogue open: the market's own from the server once `ensure` has it, else the one in the build. */
  file(id){ return (id===this._id&&this._cur)||this._file(id); },
  /* ---- one catalogue per market, from the server (docs/seller.md "The catalogue on the server") ----
     Signed in to the shared space, an agency loaded across several markets shows the market the prospect is in: the
     one the rep picked for this prospect, else the prospect's own province or state (SellerMarket.area), else the
     market in the build. `refresh` asks which markets are loaded (kept on the device, `vagency_markets_v1`, so the
     menu has them at once next time); `ensure` puts the wanted market's catalogue in place, fetching it once a
     visit, and says so on `vinterest:seller-brief`. Signed out, or before anything is loaded, it is the build's. */
  MKEY:'vagency_markets_v1', _cur:null, _docs:{}, _run:0, loading:null, error:null,
  ALL:'ALL',
  /* The markets loaded for an agency: each province or state, then every market together (ALL) last. */
  markets(id){ id=id||this.id(); try{ const j=JSON.parse(SellerDevice.get(this.MKEY)||'null'), ms=(j&&Array.isArray(j[id])&&j[id])||[]; return [...ms.filter(m=>m.market!==this.ALL),...ms.filter(m=>m.market===this.ALL)]; }catch(e){ return []; } },
  built(){ return (this._file(this.id()).agency||{}).marketCode||null; },
  market(){ return (this.file(this.id()).agency||{}).marketCode||null; },
  want(){ if(typeof SellerCloud==='undefined'||!SellerCloud.signedIn()) return null; const ms=this.markets(), has=c=>!!c&&ms.some(m=>m.market===c); if(!ms.length) return null;
    let pick=null, here=null; try{ pick=SellerProspect.noted('market'); here=SellerMarket.area(TeamData.get().venue,ms.map(m=>m.market)); }catch(e){}
    return has(pick)?pick:has(here)?here:has(this.built())?this.built():null; },
  _tell(){ try{ window.dispatchEvent(new CustomEvent('vinterest:seller-brief')); }catch(e){} },
  ensure(){ const id=this.id(), w=this.want(), run=++this._run, was=this._cur; this.error=null;
    if(!w){ this._cur=null; this.loading=null; if(was) this._tell(); return Promise.resolve(false); }
    const k=id+':'+w, have=this._docs[k]; if(have){ this._cur=this._led(k,have); this.loading=null; if(was!==this._cur) this._tell(); return Promise.resolve(true); }
    this._cur=null; this.loading=(this.markets().find(m=>m.market===w)||{}).name||w; this._tell();
    return SellerCloud.catalogue(id,w).then(d=>{ if(d&&d.agency&&Array.isArray(d.items)&&d.items.length) this._docs[k]={agency:d.agency,items:d.items}; else throw new Error('That catalogue came back empty.');
        if(run!==this._run) return false; const nm=this.loading; this._cur=this._led(k,this._docs[k]); this.loading=null; this._tell(); if(was) SellerNotice.catalogue(nm,this._docs[k].items.length); return true; })
      .catch(e=>{ if(run!==this._run) return false; const nm=this.loading; this.loading=null; this.error=(e&&e.message)||'The catalogue could not be loaded.'; this._tell(); SellerNotice.catalogueFailed(nm,e); return false; }); },
  /* Every market together leads with the prospect's own: where the province the prospect is in lists a bottle, that
     listing's price, code, status and stock are the bottle's, and `priced` says whose price each one is. Kept per
     province, so the catalogue keeps one identity while the prospect stays where it is. */
  _leds:{},
  _led(k,doc){ if((doc.agency||{}).marketCode!==this.ALL) return doc;
    let area=null; try{ area=SellerMarket.area(TeamData.get().venue,this.markets().map(m=>m.market).filter(c=>c!==this.ALL)); }catch(e){}
    const kk=k+':'+(area||''), have=this._leds[kk]; if(have&&have.from===doc) return have.doc;
    const items=doc.items.map(i=>{ const ws=i.where||[], w=(area&&ws.find(x=>x.market===area))||ws[0]; if(!w) return i;
      return {...i,price:w.price,net:w.net??null,reduced:w.reduced??null,status:w.status,cspc:w.cspc||i.cspc,stock:w.stock||i.stock,priced:w.name,where:[w,...ws.filter(x=>x!==w)]}; });
    const out={agency:doc.agency,items}; this._leds[kk]={from:doc,doc:out}; return out; },
  refresh(){ if(typeof SellerCloud==='undefined'||!SellerCloud.signedIn()) return this.ensure();
    return SellerCloud.markets().then(rows=>{ const by={}; rows.forEach(r=>{ (by[r.agency]=by[r.agency]||[]).push({market:r.market,name:r.name,items:r.items}); }); SellerDevice.set(this.MKEY,JSON.stringify(by)); }).catch(()=>{}).then(()=>this.ensure()); },
  /* The rep's own choice of market for this prospect (kept with it), or back to where the prospect is. */
  pick(code){ try{ SellerProspect.note('market',code||null); }catch(e){} return this.ensure(); },
  /* An agency as the switch names it. Signed in with several markets loaded, its count is every market's listings
     together (the national catalogue aside, which holds the same bottles once) and it says how many markets, since the file in the build is only one of them. */
  of(id){ const d=this._file(id)||{}, a=d.agency||{}, ms=(typeof SellerCloud!=='undefined'&&SellerCloud.signedIn()?this.markets(id):[]).filter(m=>m.market!==this.ALL), many=ms.length>1;
    return {id,name:a.name||id,market:many?`${ms.length} markets`:a.market||'',logo:a.logo||'/agency/brand/awsm.svg',count:many?ms.reduce((n,m)=>n+(m.items||0),0):(d.items||[]).length}; },
  logo(){ return this.of(this.id()).logo; },
  /* The agencies to switch between: one entry per name, so a build with one portfolio offers no switch. */
  choices(){ const seen=new Set(); return this.IDS.map(id=>this.of(id)).filter(a=>a.count&&!seen.has(a.name)&&seen.add(a.name)); },
  set(id){ if(!this.IDS.includes(id)||id===this.id()) return; SellerDevice.set(this.KEY,id);
    try{ const u=new URL(location.href); u.searchParams.delete('agency'); location.replace(u.pathname+u.search); }catch(e){ try{ location.reload(); }catch(e2){} } },
};
/* What the lab measured on the sheet (docs/seller.md "What the sheets hold"): a wine's style figures are our estimate,
   and where the sheet gives sugar or pH the figure follows the measure. Sugar in g/L sets sweetness outright. pH moves
   acidity one step at most towards what it implies: a lab figure isn't how a wine tastes, and total acidity is left
   out because producers report it in two units. The item says which figures were measured (`measured`). */
const SellerMeasure={
  _memo:new WeakMap(), _lists:new WeakMap(),
  sweet(g,type){ const sp=type==='sparkling'; return g<=(sp?12:5)?1:g<=(sp?17:12)?2:g<=45?3:g<=120?4:5; },
  acid(ph){ return ph<=3.1?5:ph<=3.3?4:ph<=3.55?3:ph<=3.75?2:1; },
  item(i){ if(!i||i.kind!=='wine'||!i.style) return i; const g=Number(i.sugar), ph=Number(i.ph), hasG=i.sugar!=null&&i.sugar!==''&&isFinite(g)&&g>=0, hasP=i.ph!=null&&i.ph!==''&&isFinite(ph)&&ph>=2.6&&ph<=4.3; if(!hasG&&!hasP) return i;
    const have=this._memo.get(i); if(have) return have; const st={...i.style}, measured={};
    if(hasG){ st.sweet=this.sweet(g,i.type); measured.sweet=`${g} g/L sugar`; }
    if(hasP){ const to=this.acid(ph), was=st.acid||3; st.acid=was+Math.sign(to-was); measured.acid=`pH ${ph}`; }
    const out={...i,style:st,measured,estimated:i.style}; this._memo.set(i,out); return out; },
  items(list){ const have=this._lists.get(list); if(have) return have; const out=list.map(i=>this.item(i)); this._lists.set(list,out); return out; },
};
const SellerCatalogue = {
  data(){ return SellerAgency.file(SellerAgency.id()); },
  agency(){ return this.data().agency; },
  // The measured figures move pairings and scores, so they apply where fit 2.0 does: a prospect a rep loaded. The sample
  // and the website's demo keep the estimates their written briefs were written against, until those are rewritten.
  items(){ const xs=SellerPrices.items(this.data().items); return SellerMatch.v2()?SellerMeasure.items(xs):xs; },
  item(id){ return this.items().find(i=>i.id===id)||null; },
  wines(){ return this.items().filter(i=>i.kind==='wine'); },
  spirits(){ return this.items().filter(i=>i.kind==='spirit'); },
  beers(){ return this.items().filter(i=>i.kind==='beer'); },
  /* The house then the wine, without saying the house twice ("Domaines Ott" + "Domaines Ott Rosé Coeur de Grain"). */
  short(i){ const n=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[\u2018\u2019`]/g,"'"), pw=String(i.producer||'').split(/\s+/).filter(Boolean), nw=String(i.name||'').split(/\s+/); let k=0;
    // A wine named for its house alone (an estate's grand vin, printed "Château X" under "Château X") is the house's name once.
    if(pw.length&&n(pw.join(' '))===n(nw.join(' '))) return i.producer;
    while(k<pw.length&&k<nw.length-1&&n(pw[k])===n(nw[k])) k++; const last=pw[pw.length-1]; if(!k&&last&&nw.length>1&&n(nw[0])===n(last)) k=1;
    return [i.producer,nw.slice(k).join(' ')].filter(Boolean).join(' '); },
  label(i){ return this.short(i)+(i.vintage?' '+i.vintage:''); },
  money(n,dp){ const v=Number(n)||0; return this.agency().currency.sym+v.toLocaleString(SellerMarket.get().locale,{minimumFractionDigits:dp==null?(v%1?2:0):dp,maximumFractionDigits:dp==null?2:dp}); },
  format(i){ return i.ml===750?'':i.ml>=1000?`${i.ml/1000}L`:`${i.ml}ml`; },
  caseCost(i){ return Math.round(i.price*i.ucs*100)/100; },
  /* What can be delivered: cases in the agency's warehouse, else what's on the way, else the LCBO's shelves. */
  /* A catalogue read from a price list (Alliance Wine's) has no stock figures: `unknown`, which counts for nothing
     either way, never as nothing in stock. */
  /* The liquor board whose shelves a wine is on (its general list or its releases), else null. Its price is then the
     board's shelf price and its warehouse the board's (Martin, 18 Dec 2026). */
  onShelf(i){ const R=typeof SellerMarket!=='undefined'?SellerMarket.retail():null; return R&&[...R.codes,...(R.limited||[])].includes(i.listing)?SellerMarket.get().board.name:null; },
  supply(i){ const s=i.stock||{}, t=(s.transit||[]).reduce((a,x)=>a+x.qty,0);
    if(s.unknown) return {k:'unknown',n:0,line:'Stock to confirm'};
    // A wine on the liquor board's shelves sits in the board's warehouse, not ours (Martin, 18 Dec 2026: "the warehouse
    // mentioned is the LCBO warehouse"). It can still be ordered, so it still counts as to hand; only the words change.
    const bd=this.onShelf(i), where=bd?`in ${bd}'s warehouse`:'in the warehouse';
    if(s.warehouse>0) return {k:'now',n:s.warehouse,board:bd,where,line:`${s.warehouse} case${s.warehouse===1?'':'s'} ${where}`};
    if(t>0) return {k:'transit',n:t,line:`${t} cases on the way`};
    if(i.status==='on-order') return {k:'order',n:0,line:'On order'};
    if(s.store>0) return {k:'store',n:s.store,line:'LCBO stores only'};
    return {k:'none',n:0,line:'Nothing in stock'}; },
};

const SellerMatch = {
  _m(x){ return TeamBuyer._m(x); },
  _norm(s){ s=String(s||''); const M=this._normMemo||(this._normMemo=new Map()); let v=M.get(s);
    if(v===undefined){ v=s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,' ').trim(); if(M.size>50000) M.clear(); M.set(s,v); } return v; },
  HOUSE_STOP:new Set(['tenuta','tenute','domaine','domaines','chateau','bodegas','bodega','cantine','cantina','casa','wines','wine','estates','estate','family','vineyards','the','di','de','del','des','les','la','le','et','and','vins','vini','porto','cognac','distilling','liquor','corp']),
  _tokens(s){ return this._norm(s).split(' ').filter(t=>t.length>3&&!this.HOUSE_STOP.has(t)); },
  venue(){ return TeamData.get().venue||{}; },
  VAGUE:/^(sud[- ]est|south[- ]eastern australia|vin de france|vino d'italia|vino de espa[nñ]a|various|multi[- ]region(al)?|other)$/i,
  vague(region,country){ const n=x=>String(x||'').trim().toLowerCase(), r=n(region); return !r||r===n(country)||this.VAGUE.test(r)||(this.OLD||[]).some(c=>n(c)===r)||this.wide(region); },
  /* The place table (data/wine-places.json, Agency's own): regions and appellations the consumer guide doesn't hold,
     with their spellings and whether each is a wide area (a state, a zone, a whole country). A wide area never makes a
     region opening: "no red from South Australia" says nothing a buyer can act on. */
  _places:null,
  /* Appellations the consumer guide folds into a neighbour for its map, which a buyer lists as their own. */
  /* Where the guide folds a separate place into a neighbour for its map (Montsant into Priorat, Prince Edward County into
     Niagara, Kamptal into Wachau), the table's place stands when the wine's region, sub-region or appellation names it. */
  OWN:['Montsant','Eden Valley','Prince Edward County','Kamptal','Kremstal','Terra Alta','Southern Oregon','Lake Erie North Shore','Similkameen Valley','Wagram','Traisental','Conca del Riu Anoia'],
  places(){ if(this._places) return this._places; let d={regions:{}}; try{ d=_loadJSON('data/wine-places.json'); }catch(e){}
    const ix=[]; Object.entries(d.regions||{}).forEach(([k,R])=>[k,...(R.aliases||[])].forEach(a=>{ const t=this._pnorm(a); if(t) ix.push({t,k,c:R.country}); }));
    ix.sort((a,b)=>b.t.length-a.t.length); return this._places={R:d.regions||{},ix}; },
  /* A place's name as the table compares it: a list's St. and Ste. are Saint and Sainte. */
  _pnorm(s){ return this._norm(s).replace(/\bst\b/g,'saint').replace(/\bste\b/g,'sainte'); },
  wide(region){ const R=this.places().R[region]; return !!(R&&R.wide); },
  /* The most specific place the table finds for a wine: the appellation first, then the sub-region, the region and the
     name, the longest spelling inside each, in the wine's own country. */
  /* Remembered by what it reads: every catalogue wine is shaped again and again as the brief is worked out, and the
     scan over the table's few hundred spellings was most of the time Agency took to open on a phone. */
  place(x,o){ const key=[x.appellation,x.sub,x.sub_region,x.region,x.name,x.country].join('\u0001'), M=this._placeMemo||(this._placeMemo=new Map());
    let hit=M.get(key); if(!hit){ const f={}; hit={k:this._place(x,f),field:f.field}; M.set(key,hit); }
    if(o&&hit.field) o.field=hit.field; return hit.k; },
  _place(x,o){ const P=this.places(), c=x.country; let wide=null;
    for(const [i,f] of [x.appellation,x.sub,x.sub_region,x.region,x.name].entries()){ if(!f) continue; const t=' '+this._pnorm(f)+' ';
      // A real place anywhere beats a wide one: "Nemea" in the name over "Peloponnese" in the region.
      for(const e of P.ix){ if(!t.includes(' '+e.t+' ')||!this._sameCountry(e.c,c)) continue; if(!P.R[e.k].wide){ if(o) o.field=i===4?'name':'place'; return e.k; } if(!wide) wide=e.k; } }
    return wide; },
  /* What counts as local wine here: the market's own (SellerMarket), and only where the prospect is in that market. */
  home(){ const m=SellerMarket.get(); return TeamData.currency().code===m.currency?SellerMarket.local(this.venue()):null; },
  /* Forget what was worked out (the tier changed, so every price did). */
  reset(){ this._pts=null; this._open=null; this._all=null; },
  list(){ return TeamBuyer.wines(); },
  /* One shape for a wine on their list and a wine in the catalogue, under one name per grape and region (CLAUDE.md:
     "One name per thing when grouping"): Garnacha and Grenache are one grape, Barolo is Piedmont. */
  /* The guide's region a wine's own name says (Chablis, Morgon, Priorat, Barolo), or null; only in the wine's country. */
  _UK:['united kingdom','uk','england','wales','scotland','great britain','northern ireland'],_US:['usa','us','united states','united states of america'],
  _sameCountry(a,b){ const n=x=>String(x||'').trim().toLowerCase(), A=n(a), B=n(b); if(!A||!B||A===B) return true; return (this._UK.includes(A)&&this._UK.includes(B))||(this._US.includes(A)&&this._US.includes(B)); },
  /* Houses that make one region's wine only, beyond the guide's own classic producers (Champagne's are many, and a
     list often prints them with no region). */
  HOUSES:{Champagne:['Moët','Moet','Veuve Clicquot','Bollinger','Krug','Taittinger','Laurent-Perrier','Pol Roger','Louis Roederer','Roederer','Ruinart','Billecart-Salmon','Charles Heidsieck','Piper-Heidsieck','Perrier-Jouët','Perrier Jouet','Lanson','Dom Pérignon','Dom Perignon','Gosset','Deutz','Philipponnat','Jacquesson','Salon','Drappier','Nicolas Feuillatte','Mumm','Pommery','Henriot','Bruno Paillard','Ayala','Duval-Leroy','Canard-Duchêne','Thiénot','Delamotte','Egly-Ouriet','Larmandier-Bernier','Jacques Selosse','Pierre Gimonnet','Agrapart','Bérêche','Vilmart','Pierre Péters','Laherte']},
  _houseRegion(x){ if(typeof KNOWLEDGE==='undefined') return null; const p=this._norm(x.producer||''); if(!p) return null;
    const hit=r=>n=>{ const k=this._norm(n); return k&&(p===k||(' '+p+' ').includes(' '+k+' ')); };
    const found=Object.entries(KNOWLEDGE.regions).filter(([r,R])=>this._sameCountry(R.country,x.country)&&((R.classicProducers||[]).some(hit(r))||(this.HOUSES[r]||[]).some(hit(r)))).map(([r])=>r);
    return found.length===1?found[0]:null; },
  _nameRegion(x){ if(typeof Regions==='undefined'||typeof KNOWLEDGE==='undefined') return null; let r=null; try{ r=Regions._match(x.name); }catch(e){}
    return r&&this._sameCountry((KNOWLEDGE.regions[r]||{}).country,x.country)?r:null; },
  GENERIC_BURG:/^(?:white )?(?:burgundy|bourgogne(?: blanc| cote d or| hautes cotes de (?:nuits|beaune))?|hautes cotes de (?:nuits|beaune)(?: blanc)?|coteaux bourguignons(?: blanc)?|blanc)?$/,
  _grapeIn(gs,x){ const t=this._norm([x.name,x.producer].join(' ')); return gs.some(g=>t.includes(this._norm(g))); },
  shape(x){ const ours=!!x.cspc, grapes=(x.grapes||[]).map(g=>WineDNA.grape(String(g).replace(/\s*\(.*\)/,''))).filter(Boolean);
    let kind=ours?x.type:TeamLearn.kindOf(x); const place=ours?{region:x.appellation||x.region,sub_region:x.sub,name:x.name,country:x.country}:x;
    let region=null; try{ region=WineDNA.region(place)||null; }catch(e){}
    // A protected name used abroad is not the place: Gallo's "Chablis" is Californian, Korbel's "Champagne" too.
    if(region&&x.country&&typeof KNOWLEDGE!=='undefined'&&KNOWLEDGE.regions[region]&&!this._sameCountry(KNOWLEDGE.regions[region].country,x.country)) region=null;
    // On their list the label beats the heading: the reader gives a wine the region it was printed under, or the broad
    // one its name makes certain, so a Chablis arrives as Burgundy and a Morgon as Burgundy, while ours is read from its
    // appellation. A name that is itself a region in the guide, in the wine's own country, is where the wine is from.
    if(!ours&&x.name){ const r=this._nameRegion(x); if(r) region=r; }
    // With no region printed, or only the country, a house that makes only one region's wine says where it's from:
    // "Bollinger Special Cuvée" is a Champagne.
    if(!ours&&(!region||this.vague(region,x.country))){ const r=this._houseRegion(x); if(r) region=r; }
    // Beyond the guide: the place table names what the guide can't (Madiran, Adelaide Hills, Bierzo), and an area too
    // wide to be a region (South Australia, Valle Central) is kept as one so it never makes an opening.
    { const guide=region&&typeof KNOWLEDGE!=='undefined'&&KNOWLEDGE.regions[region]&&!this.vague(region,x.country), p=this.place(x);
      const from={}; const q=p&&this.place(x,from);
      if(!guide&&p) region=p; else if(q&&q!==region&&this.OWN.includes(q)) region=q; }
    // The guide keeps Lombardy as an alias of Franciacorta for the consumer app's map; a still wine from Lombardy (a
    // Valtellina Nebbiolo, a Lugana) is not a Franciacorta, so it keeps the region its list printed.
    if(region==='Franciacorta'&&kind!=='sparkling'&&!/franciacorta/i.test([x.name,x.region,x.appellation,x.sub].join(' '))) region=this.place(x)||x.region||region;
    // A catalogue wine's appellation that is a known place (Jerez, Ribeira Sacra, Rioja) stays its region; only an
    // appellation nobody knows is lifted to the sheet's region.
    const known=r=>r&&((typeof KNOWLEDGE!=='undefined'&&KNOWLEDGE.regions[r])||this.places().R[r]);
    if(ours&&x.region&&(!region||(region===x.appellation&&!known(region)))){ try{ region=WineDNA.region({region:x.region,country:x.country})||region||x.region; }catch(e){ region=x.region; } }
    const style=ours?x.style:(TeamData.card(x.id)||{}).style||null;
    // A white Burgundy isn't necessarily a Chardonnay: Bourgogne Blanc may hold Pinot Blanc, and Aligoté, Sauvignon (Saint-Bris)
    // and Pinot Gris are Burgundy's too. On their list a grape the reader only guessed (grapes_basis 'typical') is dropped for a
    // generic white Burgundy; a village or a Chablis on the label fixes it, and a grape printed or documented is kept.
    if(!ours&&kind==='white'&&region==='Burgundy'&&x.grapes_basis==='typical'&&!this._grapeIn(grapes,x)&&this.GENERIC_BURG.test(this._norm(x.name||''))) grapes.length=0;
    // A rosé Champagne, Prosecco Rosé or rosé Cava is a sparkling wine first: the reader may file it under rosé.
    const fizz=!ours&&kind==='rosé'&&(region==='Champagne'||/\b(champagne|prosecco|cava|cremant|franciacorta|spumante|sekt|brut|extra dry|pet nat|petillant|methode|traditional method|sparkling)\b/.test(this._norm([x.name,x.region,x.section].join(' '))));
    if(fizz) kind='sparkling';
    const lead=grapes[0]||null, said=this.said(lead,x);
    return {ours,kind:kind==='dessert'?'sweet':kind,colour:this.colour(kind),grapes,lead,said,country:x.country||'',region:region||(ours?x.region:x.region)||'',style,text:this._norm([x.producer,x.name,x.region,x.appellation,x.sub].join(' ')),raw:this._norm((x.grapes||[]).join(' ')),label:this._norm([x.name,x.region,x.appellation,x.sub,x.sub_region].join(' '))}; },
  /* The lead grape as this bottle is sold. One grape, two wines: Pinot Grigio is the light Italian style a guest asks for
     by name, Pinot Gris the richer Alsace, Oregon or German one. Grouping keeps the one name (WineDNA.grape), but a line
     the rep reads never calls an Alsace bottle a Pinot Grigio, or "5 wines led by Pinot Grigio" sits beside "No Pinot
     Grigio on the list" (Carey, 10 Dec 2026). */
  said(lead,x){ if(lead!=='Pinot Grigio') return lead; const label=this._norm([x.name,x.appellation].join(' ')), grapes=this._norm((x.grapes||[]).join(' '));
    // The label's own word first, then the grape as printed, then the country's way of making it.
    for(const t of [label,grapes]){ if(/\bgrigio\b/.test(t)) return 'Pinot Grigio'; if(/\bgris\b|grauburgunder|rulander|szurkebarat/.test(t)) return 'Pinot Gris'; }
    return x.country==='Italy'?'Pinot Grigio':'Pinot Gris'; },
  colour(kind){ return {sparkling:'Sparkling',white:'White','rosé':'Rosé',rose:'Rosé',orange:'Orange',red:'Red',sweet:'Sweet',dessert:'Sweet',fortified:'Fortified'}[kind]||'Other'; },

  /* ---- what they charge ---- */
  /* The restaurant's multiple on a bottle that costs about this much, from its own list: the K_NEAR wines nearest in
     shop price whose shop price we know (Vinny's estimate from the buyer review, or exactly, where the bottle is one
     of ours). Lists mark up cheap bottles more than expensive ones, so one multiple for the whole list would put a $20
     wine too low and a $100 wine too high. */
  K_NEAR:7, X_DEFAULT:3, COLOUR_FAR:0.35,
  /* What a kept result was worked out from: the prospect's document and the catalogue open. Either changing (a new
     prospect, or another market's catalogue for the same one) makes it stale. */
  _stamp(){ return [TeamData.get(),SellerCatalogue.data(),this._retailKey(),this._fitKey()]; },
  /* What the next fit also turns on: the kind of restaurant (the rep's word or Vinny's; the figures' own follows the
     list) and the producers' positions as corrected. */
  _fitKey(){ if(!this.v2()) return ''; try{ const d=SellerProspect.noted('dna'); const rs=SellerProspect.noted('reserve'), am=SellerProspect.noted('aim'); return [am&&am.id==='rebuild'?'rebuild':'',SellerProspect.noted('kind')||'',SellerProspect.noted('kind2')||'',(d&&d.v&&d.v.second)||'',SellerProspect.noted('pour')||'',rs?JSON.stringify(rs):'',SellerProspect.noted('btg')||'',(d&&d.v&&d.v.kind)||'',typeof SellerPosition!=='undefined'?SellerPosition.rev:0,typeof SellerAcclaim!=='undefined'?SellerAcclaim.rev:0].join('|'); }catch(e){ return ''; } },
  /* Wines the market's retail shops carry on their general list (SellerMarket.retail: its codes and its name). A
     restaurant that wants what the shops don't have rules them out, so the rep can leave them out for a prospect:
     kept with the prospect, wines only (a spirit on the shelf at every shop still belongs on a back bar). */
  _retailKey(){ try{ return String(SellerProspect.noted('retail')||'')+'|'+String(SellerProspect.noted('nous')||''); }catch(e){ return ''; } },
  /* American wines left out for a prospect (Martin, 18 Dec 2026: many restaurants have stopped buying them). Offered
     wherever the market isn't the US, and only when the catalogue holds some. */
  US:['United States','USA','US'],
  usa(){ if(SellerMarket.key()==='us') return null; const n=SellerCatalogue.wines().filter(i=>this.US.includes(i.country)).length; if(!n) return null; let out=false; try{ out=SellerProspect.noted('nous')==='out'; }catch(e){} return {n,out}; },
  setUsa(keep){ SellerProspect.note('nous',keep?null:'out'); this._tell(); },
  /* Leave out takes every wine on the shops' shelves, the general list and its limited releases alike (`shelf`). */
  retail(){ const R=SellerMarket.retail(); if(!R) return null; const shelf=[...R.codes,...(R.limited||[])], n=SellerCatalogue.wines().filter(i=>shelf.includes(i.listing)).length;
    let out=false; try{ out=SellerProspect.noted('retail')==='out'; }catch(e){}
    return n?{...R,...(R.shelf||{}),general:R.label,shelf,n,out}:null; },
  setRetail(keep){ SellerProspect.note('retail',keep?null:'out'); this._tell(); },
  _same(s){ return !!s&&s[0]===TeamData.get()&&s[1]===SellerCatalogue.data()&&s[2]===this._retailKey()&&s[3]===this._fitKey(); },
  _points(){ if(this._pts&&this._same(this._ptsFor)) return this._pts; const own=Object.fromEntries(this.ours().map(o=>[o.wine.id,o.item.price]));
    const pts=this.list().map(w=>{ const b=this._m(w.bottle), colour=this.colour(TeamLearn.kindOf(w)); if(!b) return null; if(own[w.id]) return {w,colour,cost:own[w.id],x:b/own[w.id],exact:true}; const mk=TeamBuyer.markup(w); const k=SellerMarket.get().shopToTrade; return mk&&mk.source==='estimate'?(k===1?{w,colour,cost:mk.retail,x:mk.x}:{w,colour,cost:mk.retail*k,x:b/(mk.retail*k)}):null; }).filter(Boolean);
    this._pts=pts; this._ptsFor=this._stamp(); return pts; },
  multipleAt(cost,colour){ const pts=this._points(); if(pts.length<3) return {x:this.X_DEFAULT,n:0};
    // Nearest in cost, a bottle of another colour counting as a little further off (COLOUR_FAR): sparkling is marked up less than still wine on most lists.
    const d=p=>Math.abs(Math.log(p.cost/cost))+(colour&&p.colour!==colour?this.COLOUR_FAR:0), near=[...pts].sort((a,b)=>d(a)-d(b)).slice(0,this.K_NEAR).map(p=>p.x).sort((a,b)=>a-b);
    return {x:near[Math.floor(near.length/2)],n:near.length}; },
  /* The most they put on any bottle whose cost we know. A wine that would need more than that to reach their cheapest
     bottle is too cheap for the list; one that needs less can go on at their entry price, and earns them more. */
  maxMultiple(){ const xs=this._points().map(p=>p.x); return xs.length>=3?Math.max(...xs):this.X_DEFAULT*1.4; },
  glassRatio(){ const rs=this.list().filter(w=>this._m(w.glass)&&this._m(w.bottle)).map(w=>this._m(w.bottle)/this._m(w.glass)).sort((a,b)=>a-b); return rs.length?rs[Math.floor(rs.length/2)]:5; },
  _round(p){ return SellerMarket.round(p); },
  /* Where a catalogue bottle would land on their list: its price at their multiple, the glass that goes with it, and
     the bottles of its colour it would sit between. An estimate, and said to be one. */
  landing(i){ const sh=this.shape(i), per=750/i.ml, m=this.multipleAt(i.price*per,sh.colour), lane=this.list().filter(w=>this.shape(w).colour===sh.colour&&this._m(w.bottle)).map(w=>({w,p:this._m(w.bottle)})).sort((a,b)=>a.p-b.p);
    const all=this.list().map(w=>this._m(w.bottle)).filter(Boolean), entry=lane.length?lane[0].p:Math.min(...all), usual=this._round(i.price*m.x);
    // Under their cheapest bottle at their usual multiple, but within the most they put on anything: it goes on at their entry price.
    const lifted=i.ml===750&&usual<entry&&i.price*this.maxMultiple()>=entry, bottle=lifted?entry:usual, x=bottle/i.price;
    const below=[...lane].reverse().find(y=>y.p<=bottle&&!(lifted&&y.p===bottle))||null, above=lane.find(y=>y.p>bottle)||(lifted?lane[0]:null);
    const gl=this.list().filter(TeamData.byGlass).map(w=>this._m(w.glass)), glass=i.ml===750?Math.max(Math.round(bottle/this.glassRatio()),lifted&&gl.length?Math.min(...gl):0):null;
    return {bottle,per750:bottle*per,glass,x,usualX:m.x,lifted,entry,below:lifted?null:below,above:lifted?(lane[1]||null):above,beside:lifted?lane[0]:null,lane,min:entry,max:lane.length?lane[lane.length-1].p:null}; },

  /* ---- what's already ours ---- */
  /* Catalogue wines already on their list (the same house and the same wine's name), and houses of ours on it. */
  /* The same house: every telling word of the shorter name is in the longer, and a one-word name only when the other
     has no more than it (Domaines Perrin is not Domaine Roger Perrin: a shared surname is not a shared house). */
  COLOUR_WORDS:new Set(['rouge','blanc','blanche','rose','white','tinto','rosso','bianco','rosado','rosato']),
  _sameHouse(a,b){ const s=a.length<=b.length?a:b, l=s===a?b:a; return s.length>0&&s.every(t=>l.includes(t))&&(s.length>1||l.length===1); },
  ours(){ if(this._ours&&this._same(this._oursFor)) return this._ours; const out=[];
    this.list().forEach(w=>{ const wp=this._tokens(w.producer), wn=this._tokens(w.name.split(',')[0]);
      // A house's wines share words (its red and its old-vine white are both a Châteauneuf-du-Pape), so a bottle of
      // another colour is never the same wine, and of those left the nearest name wins: fewest words the other
      // lacks, then the same year, then the current release (no year on the sheet), then the nearest year.
      const wc=this.shape(w).colour, wy=Number(w.vintage)||0, cands=[];
      SellerCatalogue.wines().filter(i=>i.ml===750).forEach(i=>{ const ip=this._tokens(i.producer), inn=this._tokens(i.name); if(!this._sameHouse(ip,wp)) return;
        const ic=this.shape(i).colour; if(wc&&ic&&wc!==ic) return;
        const a=wn.length<=inn.length?wn:inn, b=a===wn?inn:wn; if(!(a.length>0&&a.every(t=>b.includes(t)))) return;
        const iy=Number(i.vintage)||0; cands.push({i,extra:b.filter(t=>!a.includes(t)&&!this.COLOUR_WORDS.has(t)).length,year:wy&&iy===wy?0:!iy?1:2,gap:wy&&iy?Math.abs(wy-iy):0}); });
      cands.sort((x,y)=>x.extra-y.extra||x.year-y.year||x.gap-y.gap);
      if(cands.length) out.push({wine:w,item:cands[0].i}); });
    this._ours=out; this._oursFor=this._stamp(); return out; },
  houseOn(i){ const ip=this._tokens(i.producer), is=this._tokens(i.supplier); return this.list().find(w=>{ const wp=this._tokens(w.producer); return this._sameHouse(ip,wp)||this._sameHouse(is,wp); })||null; },

  /* ---- what the list leaves room for ---- */
  /* Wines a guest asks for by name. An opening when the list has none, or only well above what most of that colour costs. */
  /* A protected name is only the real thing from its own country: "California Champagne", Gallo's "Chablis" and an
     Australian "Tawny" are not. A wine whose country the list doesn't give is taken at its word. */
  _from(s,c){ return !s.country||s.country===c; },
  CALLS:[
    // What a wine is goes by its region, grape or label words, never the producer's name: "Marchesi di Barolo Barbera
    // d'Alba" is not a Barolo, and a Prosecco with no grapes printed is still a Prosecco (Carey, 10 Dec 2026).
    {k:'champagne',label:'Champagne',t:s=>s.kind==='sparkling'&&SellerMatch._from(s,'France')&&(s.region==='Champagne'||/\bchampagne\b/.test(s.label))},
    {k:'prosecco',label:'Prosecco',t:s=>s.kind==='sparkling'&&(s.lead==='Glera'||/\bprosecco\b/.test(s.label))},
    {k:'nzsb',label:'New Zealand Sauvignon Blanc',t:s=>s.kind==='white'&&s.lead==='Sauvignon Blanc'&&s.country==='New Zealand'},
    // A guest asking for Pinot Grigio wants the light Italian style: an Alsace or Oregon Pinot Gris, the same grape made rich, isn't one.
    {k:'pg',label:'Pinot Grigio',t:s=>s.kind==='white'&&/^Pinot Gri/.test(s.lead||'')&&(s.country==='Italy'||/grigio/.test(s.label+' '+s.raw))},
    {k:'chard',label:'New World Chardonnay',t:s=>s.kind==='white'&&s.lead==='Chardonnay'&&!SellerMatch.OLD.includes(s.country)},
    {k:'provrose',label:'Provence rosé',t:s=>s.kind==='rosé'&&s.region==='Provence'},
    {k:'pinot',label:'New World Pinot Noir',t:s=>s.kind==='red'&&s.lead==='Pinot Noir'&&!SellerMatch.OLD.includes(s.country)},
    {k:'cab',label:'New World Cabernet Sauvignon',t:s=>s.kind==='red'&&s.lead==='Cabernet Sauvignon'&&!SellerMatch.OLD.includes(s.country)},
    {k:'malbec',label:'Malbec',t:s=>s.kind==='red'&&s.lead==='Malbec'},
    {k:'rioja',label:'Rioja',t:s=>s.kind==='red'&&SellerMatch._from(s,'Spain')&&(s.region==='Rioja'||/\brioja\b/.test(s.label))},
    {k:'amarone',label:'Amarone',t:s=>s.kind==='red'&&SellerMatch._from(s,'Italy')&&/amarone|amaron\b/.test(s.label)},
    {k:'barolo',label:'Barolo',t:s=>s.kind==='red'&&SellerMatch._from(s,'Italy')&&/\bbarolo\b/.test(s.label)},
    {k:'picpoul',label:'Picpoul',t:s=>s.kind==='white'&&SellerMatch._from(s,'France')&&/picpoul|piquepoul/.test(s.label)},
    {k:'chablis',label:'Chablis',t:s=>s.kind==='white'&&SellerMatch._from(s,'France')&&(s.region==='Chablis'||/chablis/.test(s.label))},
    {k:'sancerre',label:'Sancerre',t:s=>s.kind==='white'&&SellerMatch._from(s,'France')&&/sancerre/.test(s.label)},
    // A Sherry, Madeira or Marsala is not a Port: a list with only an Amontillado still has no Port.
    {k:'port',label:'Port',t:s=>s.kind==='fortified'&&SellerMatch._from(s,'Portugal')&&!/vermouth|vermut|sherry|jerez|madeira|marsala|amontillado|oloroso|fino|manzanilla|palo cortado|pedro xim|moscatel|muscat/.test(s.text)&&(s.region==='Douro'||/\b(port|porto|tawny|ruby|lbv|late bottled|colheita)\b/.test(s.label))},
    {k:'icewine',label:'Icewine',t:s=>s.kind==='sweet'&&/icewine|ice wine|eiswein/.test(s.label)},
  ],
  /* A region in the guide that sits inside another, legally: a Chablis is a white Burgundy. (Beaujolais is left apart,
     since the trade lists and buys it as its own region.) */
  PARENT:{Chablis:'Burgundy'},
  OLD:['France','Italy','Spain','Portugal','Germany','Austria','Greece','Hungary','Switzerland','Slovenia','Croatia','Georgia'],
  /* The ones asked for in this market (SellerMarket's `calls`): Icewine in Ontario, Picpoul and Chablis in the UK, Sancerre in the US. */
  calls(){ const ks=SellerMarket.get().calls; return this.CALLS.filter(c=>ks.includes(c.k)); },
  FAR_X:1.6, GLASS_ROOM:1.3, MIX_SHARE:0.2,
  /* What the list has where a wine guests ask for by name would be: the same colour from the same country, or the
     same grape from somewhere else. */
  CALL_HOME:{picpoul:['white',null],chablis:['white',null],sancerre:['white',null],rioja:['red','Spain'],amarone:['red','Italy'],port:['sweet',null],icewine:['sweet',null],provrose:['rosé',null],chard:['white',null],cab:['red',null],malbec:['red',null],nzsb:['white',null],pg:['white',null],pinot:['red',null],prosecco:['sparkling',null],champagne:['sparkling',null],barolo:['red','Italy']},
  CALL_GRAPE:{chard:'Chardonnay',cab:'Cabernet Sauvignon',malbec:'Malbec',nzsb:'Sauvignon Blanc',pg:'Pinot Grigio',pinot:'Pinot Noir'},
  CHABLIS_DEEP:3,
  _burgFact(burg){ const M=n=>TeamData.money(Math.round(n)), ps=burg.map(w=>this._m(w.bottle)).filter(Boolean), names=[...new Set(burg.map(w=>String(w.name||'').split(/[,"“]/)[0].trim()).filter(Boolean))];
    const say=names.slice(0,this.NAMES).join(', ')+(names.length>this.NAMES?` and ${names.length-this.NAMES} more`:''), span=ps.length?(Math.min(...ps)===Math.max(...ps)?` at ${M(ps[0])}`:`, ${M(Math.min(...ps))} to ${M(Math.max(...ps))}`):'';
    return `You list ${burg.length} white Burgundies (${say})${span}, and no Chablis, the white Burgundy guests ask for by name.`; },
  /* What a buyer might say back to "No X on the list", said before they do (Carey, 10 Dec 2026: considerations go in as a
     note beside the finding): the same grape in another style, the same name in another colour, a near miss. */
  _callNote(c,ws,S,colour){ const nick=w=>[w.producer,String(w.name||'').replace(/["“”]/g,'')].filter(Boolean).join(' ').replace(/\s+/g,' ').trim(), few=xs=>xs.slice(0,this.NAMES).map(nick).join(', ')+(xs.length>this.NAMES?` and ${xs.length-this.NAMES} more`:''), g=this.CALL_GRAPE[c.k], want=(this.CALL_HOME[c.k]||[])[0];
    if(colour){ const xs=ws.filter(w=>{ const x=S(w); return x.kind!==want&&c.t({...x,kind:want}); }); return `They do list ${few(xs)}, a ${S(xs[0]).kind} ${c.label}: not what a guest asking for ${c.label} means.`; }
    if(c.k==='pg'){ const xs=ws.filter(w=>S(w).lead==='Pinot Grigio'); if(xs.length) return `They list ${few(xs)}: the same grape, but ${xs.every(w=>S(w).said==='Pinot Gris')?'made as Pinot Gris, richer and rounder':'not as the light white a guest asking for Pinot Grigio expects'}.`; }
    if(c.k==='chablis'){ const xs=ws.filter(w=>S(w).kind==='white'&&S(w).region==='Burgundy'); if(xs.length) return `A white Burgundy is a Chablis only when its label says so, and theirs don't: Chablis is its own appellation, unoaked and steely.`; }
    if(g){ const xs=ws.filter(w=>S(w).lead===g&&S(w).kind===want); if(xs.length) return `They list ${xs.length} ${g}${xs.length===1?'':'s'} from ${[...new Set(xs.map(w=>w.country).filter(Boolean))].join(' and ')||'elsewhere'}: the same grape, not the ${c.label} a guest asks for by name.`; }
    return undefined; },
  _callFact(c,ws,S){ const M=n=>TeamData.money(Math.round(n)), h=this.CALL_HOME[c.k]||[], g=this.CALL_GRAPE[c.k], price=w=>this._m(w.bottle), span=xs=>{ const ps=xs.map(price).filter(Boolean); return ps.length?(Math.min(...ps)===Math.max(...ps)?M(ps[0]):`${M(Math.min(...ps))} to ${M(Math.max(...ps))}`):''; };
    if(c.k==='pg'){ const gris=ws.filter(w=>S(w).lead===g&&S(w).kind==='white'); if(gris.length) return `Your ${gris.length===1?'Pinot Gris is':`${gris.length} Pinot Gris are`} from ${[...new Set(gris.map(w=>w.country))].join(' and ')}, at ${span(gris)}: the same grape made richer. A guest asking for a Pinot Grigio has nothing to order.`; }
    if(g){ const same=ws.filter(w=>S(w).lead===g&&S(w).kind===h[0]); if(same.length) return `Your ${same.length} ${g}${same.length===1?' is':'s are'} from ${[...new Set(same.map(w=>w.country))].join(' and ')}, at ${span(same)}. A guest asking for ${this._a(c.label).toLowerCase()} ${c.label} has nothing to order.`; return `There is no ${g} of any kind on the list, and it's one guests ask for by name.`; }
    if(h[1]){ const same=ws.filter(w=>S(w).kind===h[0]&&w.country===h[1]); const regs=[...new Set(same.map(w=>S(w).region).filter(Boolean))]; if(same.length) return `You list ${same.length} ${h[1]==='Spain'?'Spanish':'Italian'} ${h[0]}s (${regs.slice(0,4).join(', ')}${regs.length>4?' and more':''}) at ${span(same)}, and no ${c.label}.`; }
    if(h[0]==='sweet'){ const sw=ws.filter(w=>['sweet','fortified'].includes(S(w).kind)); return sw.length?`Your only sweet wine is ${sw.map(w=>TeamData.nick(w)).join(', ')}${sw[0].glass?` at ${sw[0].glass} a glass`:''}. There is no ${c.label}.`:`There is nothing sweet or fortified on the list, and no ${c.label}.`; }
    if(h[0]){ const same=ws.filter(w=>S(w).kind===h[0]); if(same.length) return `Your ${same.length} ${h[0]==='rosé'?'rosés':h[0]+' wines'} are from ${[...new Set(same.map(w=>S(w).region||w.country))].slice(0,4).join(', ')}, at ${span(same)}. None is ${this._a(c.label).toLowerCase()} ${c.label}.`; }
    return `Guests ask for ${c.label} by name, and there isn't one on the list.`; },
  openings(){ if(this._open&&this._same(this._openFor)) return this._open;
    const out=[], M=n=>TeamData.money(Math.round(n)), ws=this.list(), sh=new Map(ws.map(w=>[w.id,this.shape(w)])), S=w=>sh.get(w.id), bottles=ws.filter(w=>this._m(w.bottle)), pours=ws.filter(TeamData.byGlass);
    const med=xs=>{ const s=[...xs].sort((a,b)=>a-b); return s.length?s[Math.floor(s.length/2)]:0; }, nick=w=>TeamData.nick(w), home=this.home();
    // 1. A gap in a colour's prices: the next bottle up costs half as much again or more.
    TeamBuyer.ladder().forEach(l=>l.gaps.forEach(g=>out.push({k:'ladder:'+l.colour+':'+g.from.p,kind:'ladder',pts:16,tag:'Price gap',colour:l.colour,lo:g.from.p,hi:g.to.p,
      title:`${l.colour}: nothing between ${M(g.from.p)} and ${M(g.to.p)}`,fact:`Your ${l.colour.toLowerCase()} list steps from ${nick(g.from.w)} at ${M(g.from.p)} straight to ${nick(g.to.w)} at ${M(g.to.p)}. A guest who won't go that far has nowhere to land.`,basis:'list'})));
    // 2. Wines guests ask for by name.
    this.calls().forEach(c=>{ const has=ws.filter(w=>c.t(S(w))), col=has[0]?S(has[0]).colour:null, ps=has.map(w=>this._m(w.bottle)).filter(Boolean), cheapest=ps.length?Math.min(...ps):null;
      const lane=col?med(bottles.filter(w=>S(w).colour===col).map(w=>this._m(w.bottle))):0;
      // A list deep in white Burgundy with no Chablis is a stronger opening: its buyer already sells the region.
      const burg=c.k==='chablis'?ws.filter(w=>S(w).kind==='white'&&S(w).region==='Burgundy'):[], deep=burg.length>=this.CHABLIS_DEEP;
      // A Rioja blanco or a red Sancerre on their list isn't the wine guests ask for, but "No Rioja on the list" beside
      // "3 wines from Rioja" reads as a mistake: the title names the colour the call is about (Carey, 10 Dec 2026).
      const want=(this.CALL_HOME[c.k]||[])[0], other=!has.length&&['red','white','rosé'].includes(want)&&!new RegExp(want,'i').test(c.label)&&ws.some(w=>{ const x=S(w); return x.kind!==want&&c.t({...x,kind:want}); });
      if(!has.length) out.push({k:'call:'+c.k,kind:'call',pts:deep?22:18,tag:'Missing',call:c,title:`No ${other?want+' ':''}${c.label} on the list`,note:this._callNote(c,ws,S,other&&want),fact:deep?this._burgFact(burg):`${this._callFact(c,ws,S)}`,basis:'list'});
      else if(cheapest&&lane&&cheapest>=lane*this.FAR_X&&!has.some(TeamData.byGlass)) out.push({k:'call:'+c.k,kind:'call',pts:14,tag:'Out of reach',call:c,under:cheapest,title:`${c.label} starts at ${M(cheapest)}`,fact:`The only ${c.label} is ${nick(has[0])}${has.length>1?` and ${has.length-1} more`:''}, from ${M(cheapest)}; most of your ${col.toLowerCase()} bottles are around ${M(lane)}.`,basis:'list'}); });
    // 3. By the glass: local wine, a proper sparkling, something sweet for the desserts.
    const gmax=Math.max(0,...pours.map(w=>this._m(w.glass))), gmin=pours.length?Math.min(...pours.map(w=>this._m(w.glass))):0, room=Math.round(gmax*this.GLASS_ROOM);
    if(pours.length){
      const local=home?ws.filter(w=>home.test(w)):[];
      if(home&&!pours.some(w=>home.test(w))) out.push({k:'glass:local',kind:'glass',pts:16,tag:'By the glass',say:`${home.a} wine by the glass`,t:s=>home.test(s)&&['white','red','rosé','sparkling'].includes(s.kind),room,floor:gmin,title:`No ${home.word} wine by the glass`,
        fact:`${local.length?`All ${local.length} ${home.adj} wines are bottle only`:`There is no ${home.adj} wine on the list`}, so a guest can't order a local glass. Your glasses run ${M(gmin)} to ${M(gmax)}.`,basis:'list'});
      const fizz=pours.filter(w=>S(w).kind==='sparkling'), prosecco=sh=>sh.lead==='Glera'||/\bprosecco\b/.test(sh.label);
      if(fizz.length&&fizz.every(w=>prosecco(S(w)))&&ws.some(w=>S(w).kind==='sparkling'&&!prosecco(S(w)))) out.push({k:'glass:fizz',kind:'glass',pts:16,tag:'By the glass',say:'A traditional-method sparkling by the glass',t:s=>s.kind==='sparkling'&&(['Champagne','Franciacorta','England','Penedès','Tasmania'].includes(s.region)||/traditionnelle|traditional|classico|franciacorta|cremant|\bcava\b|trento|cap classique|\bsekt\b/.test(s.text)),room,floor:gmin,title:'Prosecco is the only sparkling by the glass',
        fact:`You sell ${ws.filter(w=>S(w).kind==='sparkling'&&!prosecco(S(w))).length} Champagnes and traditional-method sparkling wines by the bottle, but the only bubbles by the glass is ${nick(fizz[0])} at ${fizz[0].glass}.`,basis:'list'});
      const desserts=TeamData.dishes().filter(d=>/dessert|pudding|sweet/i.test(d.section||'')), sweetPours=pours.filter(w=>['sweet','fortified'].includes(S(w).kind)&&!/vermouth|vermut|\bfino\b|manzanilla/.test(S(w).text)); // a Fino or a vermouth is no dessert pour
      if(desserts.length>=2&&sweetPours.length<2) out.push({k:'glass:sweet',kind:'glass',pts:16,tag:'By the glass',t:s=>['sweet','fortified'].includes(s.kind)&&!/vermouth|vermut|\bfino\b|manzanilla|amontillado|dry sherry/.test(s.text),room,sweet:true,title:`${desserts.length} desserts, ${sweetPours.length?'one sweet pour':'no sweet pour'}`,
        fact:`There are ${desserts.length} desserts and ${sweetPours.length?`one sweet wine by the glass (${nick(sweetPours[0])})`:'nothing sweet by the glass'}, so there's no second thing to offer after dinner.`,basis:'list'}); }
    // 4. Desserts the list can't pour for: chocolate, coffee and caramel want a fortified wine, and there is none.
    const dark=TeamData.dishes().filter(d=>/dessert|pudding|sweet/i.test(d.section||'')&&/chocolate|coffee|caramel|toffee|nut/i.test([d.name,d.desc,d.main,(d.flav||[]).join(' ')].join(' ')));
    const review=(TeamBuyer.reviewed()||{}).weak||[];
    if(dark.length&&!ws.some(w=>S(w).kind==='fortified')) out.push({k:'dish:dark',kind:'dish',pts:18,tag:'Menu',dishes:dark,t:s=>s.kind==='fortified'&&!/vermouth|vermut|\bfino\b|manzanilla|amontillado|dry sherry/.test(s.text),title:`Nothing to pour with ${dark.map(d=>d.name).join(' or ')}`,
      fact:`${dark.map(d=>d.name).join(' and ')} want a fortified wine, and the list has none: the nearest pours on your list for ${dark.length>1?'them':'it'} are a Sauternes and a dry wine.`,vinny:review.filter(r=>dark.some(d=>d.id===r.dish)).map(r=>r.why),basis:'list'});
    // (Bottles past their drinking window are not an opening: no buyer drops a wine to make room for ours. Martin, 4 Dec 2026.)
    // 6. A country they plainly buy from, with one of its regions missing in a colour the catalogue has.
    // A catalogue region that is only the country's name or a catch-all (France for a Vin de France, Sud-Est, South Eastern
    // Australia) is not a region a list can be missing: it once read "French list, no red from France" (Carey, 5 Dec 2026).
    // A list often prints a sub-region's wines under the bigger region's heading (The Barbary's Chablis, Defaix ours among
    // them, under Burgundy), so a wine counts for every region its name or section names, not only the one its region
    // field resolves to: it once read "French list, no white from Chablis" beside four Chablis (Carey, 10 Dec 2026).
    const named=w=>{ const rs=[S(w).region]; [w.name,w.region,w.sub_region,w.section,[w.producer,w.name].join(' ')].forEach(t=>{ if(!t) return; try{ const r=WineDNA.region({region:t,country:w.country}); if(r&&r!==w.country) rs.push(r); }catch(e){} }); const p=this.place(w); if(p&&!this.wide(p)) rs.push(p); return rs; };
    const byC={}; ws.forEach(w=>{ (byC[w.country]||(byC[w.country]=[])).push(w); });
    Object.entries(byC).filter(([c,xs])=>c&&xs.length/ws.length>=this.MIX_SHARE).forEach(([c,xs])=>{ const have=new Set(xs.flatMap(w=>named(w).map(r=>r+'|'+S(w).colour))), seen=new Set();
      this.ours().forEach(o=>{ if(o.item.country===c){ const s=this.shape(o.item); have.add(s.region+'|'+s.colour); } });
      // An appellation inside a bigger region counts for it too: four Chablis are white Burgundy.
      [...have].forEach(k=>{ const [r,col]=k.split('|'), up=this.PARENT[r]||(this.places().R[r]||{}).in; if(up) have.add(up+'|'+col); });
      // An appellation the guide doesn't hold (Madiran, Bierzo) is on their list when a wine of that colour names it.
      const named2=(r,col)=>{ const n=' '+this._norm(r)+' '; return n.trim()&&xs.some(w=>S(w).colour===col&&(' '+S(w).label+' '+this._norm(w.section||'')+' ').includes(n)); };
      SellerCatalogue.wines().filter(i=>i.country===c&&i.ml===750).forEach(i=>{ const s=this.shape(i), key=s.region+'|'+s.colour; if(!s.region||this.vague(s.region,c)||have.has(key)||seen.has(key)||!['Red','White'].includes(s.colour)||named2(s.region,s.colour)) return; seen.add(key);
        out.push({k:'mix:'+key,kind:'mix',pts:10,tag:'Region',country:c,region:s.region,colour:s.colour,title:`${c==='Italy'?'Italian':c==='France'?'French':c} list, no ${s.colour.toLowerCase()} from ${s.region}`,
          fact:`${xs.length} of your ${ws.length} wines are from ${c}, across ${new Set(xs.map(w=>S(w).region)).size} regions, and there is no ${s.colour.toLowerCase()} from ${s.region}.`,basis:'list'}); }); });
    // 7. Large formats: they sell them, so a magnum has a place.
    const large=ws.filter(w=>/large|magnum/i.test(w.section||''));
    if(large.length) out.push({k:'format',kind:'format',pts:8,tag:'Format',title:`A large-format section of ${large.length}`,fact:`You list ${large.length} large-format bottle${large.length===1?'':'s'} (${large.slice(0,this.NAMES).map(nick).join(', ')}${large.length>this.NAMES?` and ${large.length-this.NAMES} more`:''}), so a magnum has somewhere to go.`,basis:'list'});
    this._open=out; this._openFor=this._stamp(); return out; },

  /* ---- pairing ---- */
  /* The dishes a catalogue wine would suit, by the restaurant's own pairings: the dish already takes a wine of its
     kind, and this one is within PAIR_GAP of that wine in body, tannin and sweetness together (Teams' own measure,
     TeamLearn.tableFit). Desserts follow the kitchen rule instead: dark and nutty wants fortified, fruit wants a sweet
     white with acidity. */
  PAIR_GAP:1, ACID_GAP:1,
  /* Where a dish sits in the meal, for ranking (Carey, 8 Dec 2026: at BlueBlood ties fell to menu order, so a red's
     best five were the first appetizers and the steaks, at the foot of the menu, were never written for). A main
     comes first, since that is where a bottle is poured; then starters, the raw bar and sushi; then salads and soup;
     then sides. A sauce, an add-on or an extra is never a dish a wine is suggested for. */
  COURSE:[[/sauce|add[- ]?ons?|extras?$|condiment|toppings?|dips?$/i,null],[/turf|steak|entr[eé]e|main|surf|grill|from the (land|sea|fire)|chops?|roast|large|wagyu|prime|aaa|for (two|the table)|plat(e)?s?$/i,0],
    [/appet|starter|small|raw|sushi|maki|nigiri|sashimi|tower|crudo|oyster|first|antipast|tapas|share/i,1],[/salad|soup/i,2],[/vegetable|sides?$|starch|potato|accompan/i,3]],
  course(d){ const s=(d&&d.section)||''; for(const [re,w] of this.COURSE) if(re.test(s)) return w; return 1; },
  _dishPrice(d){ const m=String((d&&d.price)||'').replace(/,/g,'').match(/\d+(\.\d+)?/); return m?Number(m[0]):0; },
  /* The dishes Vinny writes a line for: the best DISH_MAX by rank, no more than WRITE_PER_COURSE from one section of
     the menu, so a steakhouse's pitch has a steak, a seafood main and a starter, never five cuts of beef. */
  WRITE_PER_COURSE:2,
  shown(i,suits){ return typeof SellerPairCheck==='undefined'?suits:suits.filter(s=>!SellerPairCheck.hidden(i.id,s.dish.id)); },
  toWrite(suits,max,i){ max=max||5; if(i) suits=this.shown(i,suits); const out=[], per={}; for(const s of suits){ const k=s.dish.section||''; if(out.length>=max) break; if((per[k]||0)>=this.WRITE_PER_COURSE) continue; per[k]=(per[k]||0)+1; out.push(s); }
    for(const s of suits){ if(out.length>=max) break; if(!out.includes(s)) out.push(s); } return out; },
  /* Fit 2.0 prospects pair from the dish (SellerPair, docs/seller.md "Pairing"): every dish the rules pass, best
     first by its pair score and then the course, with the wine the restaurant's own reading would pour beside it kept
     for the pitch's "beside" line. The sample and the website's demo keep the earlier pairing (suits1) until their
     written briefs are redone, as they keep the earlier fit. */
  suits(i){ return this.v2()&&typeof SellerPair!=='undefined'?this.suits2(i):this.suits1(i); },
  _suits2:new WeakMap(),
  suits2(i){ const st=this._stamp(); let m=this._suits2.get(i); if(m&&this._same(m.st)) return m.out; const sh=this.shape(i); if(!sh.style) return [];
    const ev=SellerPair.evidence(i,sh), out=TeamData.dishes().filter(d=>this.course(d)!==null).map(d=>{ const r=SellerPair.score(sh,d,ev); if(!r||!r.ok) return null; const pr=TeamData.pairing(d.id)||{};
      const picks=[...(pr.best||[]).map(b=>b.id),pr.glass&&pr.glass.id].filter(Boolean).map(id=>TeamData.wine(id)).filter(Boolean); let like=null, lg=99;
      picks.forEach(w=>{ const ps=this.shape(w); if(ps.kind!==sh.kind||!ps.style) return; const g=Math.abs(sh.style.body-ps.style.body)+Math.abs((sh.style.tannin||0)-(ps.style.tannin||0))+Math.abs((sh.style.sweet||0)-(ps.style.sweet||0)); if(g<lg){ lg=g; like=w; } });
      const dessert=r.dish.dessert; return {dish:d,gap:Math.max(0,(100-r.score)/40),pair:r.score,why:SellerPair.why(r),pairing:r,like,course:this.course(d),rule:dessert?(r.dish.dark?'dark':'fruit'):undefined}; }).filter(Boolean)
      .sort((a,b)=>(b.pair-b.course*6)-(a.pair-a.course*6)||this._dishPrice(b.dish)-this._dishPrice(a.dish));
    this._suits2.set(i,{st,out}); return out; },
  suits1(i){ const sh=this.shape(i), st=sh.style; if(!st) return [];
    return TeamData.dishes().filter(d=>this.course(d)!==null).map(d=>{ const pr=TeamData.pairing(d.id)||{}, dessert=/dessert|pudding|sweet/i.test(d.section||'');
      if(dessert){ const darkish=/chocolate|coffee|caramel|toffee|nut/i.test([d.name,d.desc,d.main,(d.flav||[]).join(' ')].join(' '));
        if(sh.kind==='fortified'&&darkish&&!/vermouth|vermut/.test(sh.text)) return {dish:d,gap:0,rule:'dark'}; if(sh.kind==='sweet'&&!darkish&&st.acid>=4) return {dish:d,gap:0,rule:'fruit'}; return null; }
      if(['sweet','fortified'].includes(sh.kind)) return null;
      const picks=[...(pr.best||[]).map(b=>b.id),pr.glass&&pr.glass.id].filter(Boolean).map(id=>TeamData.wine(id)).filter(Boolean); let best=null;
      picks.forEach(w=>{ const ps=this.shape(w); if(ps.kind!==sh.kind||!ps.style) return; const gap=Math.abs(st.body-ps.style.body)+Math.abs((st.tannin||0)-(ps.style.tannin||0))+Math.abs((st.sweet||0)-(ps.style.sweet||0)); if(Math.abs((st.acid||3)-(ps.style.acid||3))>this.ACID_GAP) return; if(!best||gap<best.gap) best={dish:d,gap,like:w}; });
      return best&&best.gap<=this.PAIR_GAP&&!(pr.avoid&&this.shape(TeamData.wine(pr.avoid.id)||{}).kind===sh.kind&&best.gap>0&&false)?best:null; }).filter(Boolean).map(s=>({...s,course:this.course(s.dish)}))
      .sort((a,b)=>(a.gap+a.course/2)-(b.gap+b.course/2)||this._dishPrice(b.dish)-this._dishPrice(a.dish)); },

  /* ---- fit ---- */
  FLOOR:0.9, CEIL:1.1, DUP_NEAR:0.25,
  /* Why a catalogue wine can't go on this list at all, or null. */
  ruledOut(i){ const sh=this.shape(i), L=this.landing(i), opens=this.openings();
    if(i.kind!=='wine') return 'A spirit: see the back bar';
    if(this.ours().some(o=>o.item.id===i.id)) return 'Already on their list';
    const R=this.retail(); if(R&&R.out&&R.shelf.includes(i.listing)) return `On ${R.label}, left out for this visit`;
    { const U=this.usa(); if(U&&U.out&&this.US.includes(i.country)) return 'An American wine, left out for this visit'; }
    // A bottle we can't deliver is never presented (Martin, 10 Dec 2026: a Barolo Riserva with nothing in stock was in an opening).
    { const sup=SellerCatalogue.supply(i); if(sup.k==='none') return 'Nothing in stock or on the way'; if(sup.k==='store') return 'Nothing in our warehouse or on the way: in the shops only'; }
    if(i.ml>=3000) return 'Too large a format for this list';
    if(i.ml>=1500&&!opens.some(o=>o.kind==='format')) return 'They list no large formats';
    if(i.ml<750&&!['sweet','fortified'].includes(sh.kind)) return 'They list no half bottles';
    const sweet=['sweet','fortified'].includes(sh.kind), gl=this.list().filter(TeamData.byGlass).map(w=>this._m(w.glass)), gmin=gl.length?Math.min(...gl):0;
    if(sweet) return null; // poured by the small glass: the bottle ladder doesn't apply
    const all=this.list().map(w=>this._m(w.bottle)).filter(Boolean), top=Math.max(...all)*this.CEIL;
    if(L.per750<L.entry*this.FLOOR) return `Too cheap for this list: about ${TeamData.money(L.bottle)}${i.ml!==750?` for a ${SellerCatalogue.format(i)}`:''} at their usual multiple, and their cheapest ${sh.colour.toLowerCase()} bottle is ${TeamData.money(L.entry)}`;
    if(L.bottle>top) return `Would land at about ${TeamData.money(L.bottle)}, above anything on their list`;
    return null; },
  /* Two scorings: the next fit (SellerFit, six weighed components) for a prospect a rep loaded, the earlier one for
     the sample and the website's demo until their written briefs are redone. */
  v2(){ return this.glassFirst(); },
  fit(i){ return this.v2()&&typeof SellerFit!=='undefined'?SellerFit.fit(i):this.fit1(i); },
  fit1(i){ const out=this.ruledOut(i), sh=this.shape(i), L=this.landing(i), M=n=>TeamData.money(Math.round(n)), nick=w=>TeamData.nick(w), reasons=[], fills=[];
    if(out) return {item:i,out,score:0,reasons:[],fills:[],landing:L,shape:sh,suits:[]};
    const add=(pts,text,basis,o)=>{ reasons.push({pts,text,basis,note:o&&o.note||undefined}); if(o&&o.kind) fills.push(o); }, sweet=['sweet','fortified'].includes(sh.kind), std=i.ml===750;
    const suits=this.suits(i), opens=this.openings(), G=this.glassFirst();
    opens.forEach(o=>{
      // A gap counts for what sells there: in full up to the middle of that colour's prices, less the further above it
      // (a gap at the very top of a list is a bottle or two a year), never under GAP_MIN of its points.
      if(o.kind==='ladder'&&std&&sh.colour===o.colour&&L.bottle>o.lo*1.08&&L.bottle<o.hi*0.92){ const mid=L.lane.length?L.lane[Math.floor(L.lane.length/2)].p:0; add(Math.round(o.pts*(G&&mid&&L.bottle>mid?Math.max(this.GAP_MIN,mid/L.bottle):1)),o.title,'estimate',o); }
      if(o.kind==='call'&&o.call.t(sh)&&(std||sweet)){ if(!o.under) add(o.pts,o.title,'sheet',o); else if(L.bottle<o.under*0.85) add(o.pts,o.title,'estimate',o); }
      if(o.kind==='glass'&&o.t(sh)&&(std||sweet)){ const g=sweet?null:L.glass, again=fills.some(x=>x.kind==='glass'); if(sweet||(g<=o.room&&g>=o.floor*0.9)) add(again?o.pts/2:o.pts,o.title,sweet?'sheet':'estimate',o); }
      if(o.kind==='dish'&&o.t(sh)) add(o.pts,o.title,'sheet',o);
      if(o.kind==='mix'&&std&&sh.country===o.country&&sh.region===o.region&&sh.colour===o.colour) add(o.pts,o.title,'sheet',o);
      if(o.kind==='format'&&i.ml>=1500) add(o.pts,o.title,'sheet',o);
    });
    // By the glass first (Martin, 4 Dec 2026: that is where the money is made, so it's where a visit should lead). A
    // bottle whose glass would sit inside the glasses they already pour is a pour to offer, one a colour, whether or
    // not their glass list has a named gap for it.
    const {gls,gmin,gmax,p90}=this._listStats();
    if(G&&std&&!sweet&&gls.length&&L.glass>=gmin*0.9&&L.glass<=gmax&&!fills.some(o=>o.kind==='glass')) add(this.POUR_PTS,`Could pour by the glass at about ${M(L.glass)}: their glasses run ${M(gmin)} to ${M(gmax)}`,'estimate',{k:'pour:'+sh.kind+':'+sh.colour,kind:'glass',pour:true,pts:this.POUR_PTS,tag:'By the glass',title:`${sh.colour||'A wine'} by the glass at about ${M(L.glass)}`});
    if(L.lifted) add(4,`Earns ${L.x.toFixed(1)}× at their entry price; their usual is ${L.usualX.toFixed(1)}×`,'estimate');
    // A house they already buy: the conversation is half had.
    const house=this.houseOn(i), mine=house&&this.ours().find(o=>o.wine.id===house.id);
    if(house) add(mine?16:12,`Same house as ${TeamData.short(house)}, already on their list`,'list',{k:'house:'+this._tokens(i.producer)[0],kind:'house',pts:mine?16:12,tag:'Relationship',wine:house,title:`${i.supplier||i.producer} is already on the list`});
    // The dishes it would be suggested with.
    const savoury=suits.filter(s=>!s.rule); if(savoury.length) add(Math.min(12,savoury.length*3),`${savoury.length} dish${savoury.length===1?'':'es'} on the menu`,'estimate');
    if(suits.some(s=>s.rule==='fruit')) add(4,`A sweet pour for ${suits.filter(s=>s.rule==='fruit').map(s=>s.dish.name).join(' and ')}`,'estimate');
    // What counts against it.
    const same=this.list().filter(w=>{ const s=this.shape(w); return s.kind===sh.kind&&sh.lead&&s.lead===sh.lead&&(s.region&&sh.region?s.region===sh.region:s.country===sh.country); }), near=same.filter(w=>{ const p=this._m(w.bottle); return p&&Math.abs(p-L.bottle)/L.bottle<=this.DUP_NEAR; });
    if(near.length) add(-18,`Doubles up on ${nick(near[0])} (${M(this._m(near[0].bottle))})`,'list');
    else if(same.length&&!fills.some(o=>['ladder','glass','call','mix'].includes(o.kind))) add(-6,`${sh.said} from ${sh.region||sh.country} is already listed`,'list');
    if(std&&!sweet&&!fills.some(o=>['call','glass','dish'].includes(o.kind))){ const pile=L.lane.filter(y=>Math.abs(y.p-L.bottle)/L.bottle<=0.08); if(pile.length>=3) add(-6,`Crowded price: ${pile.length} bottles near ${M(L.bottle)}`,'estimate'); }
    const sup=SellerCatalogue.supply(i); if(sup.k==='now') add(sup.n>=5?6:3,sup.line,'sheet'); else if(sup.k==='transit') add(1,sup.line,'sheet'); else if(sup.k==='store') add(-2,'LCBO stores only: nothing in the agency warehouse','sheet'); else add(-8,sup.line,'sheet');
    if(i.basis.grapes!=='sheet'&&!sh.lead) add(-4,'The sheet gives no grapes, so less of this could be checked','sheet');
    // A price few guests reach: above nine in ten of their bottles.
    if(G&&std&&!sweet&&p90&&L.bottle>p90&&!(SellerDNA.reserve().on&&L.bottle>=SellerDNA.reserve().from)) add(-this.TOP_PTS,`Lands above nine in ten of their bottles, a price few guests reach`,'list');
    // Only a wine that can be poured by the glass is one to lead with, where they pour by the glass at all.
    const raw=30+reasons.reduce((a,r)=>a+r.pts,0); if(G&&fills.length&&gls.length&&!sweet&&!fills.some(o=>o.kind==='glass')&&raw>=this.LEAD) add(this.LEAD-1-Math.min(99,raw),'Not a by-the-glass wine here, so not one to lead with','list');
    const openPts=reasons.filter(r=>r.pts>0).reduce((a,r)=>a+r.pts,0), score=fills.length?Math.max(0,Math.min(99,30+reasons.reduce((a,r)=>a+r.pts,0))):Math.max(0,Math.min(45,20+reasons.reduce((a,r)=>a+r.pts,0)));
    return {item:i,out:null,score,word:this.word(score),reasons:reasons.sort((a,b)=>b.pts-a.pts),fills,landing:L,shape:sh,suits,supply:sup,house}; },
  _a(word){ return /^[aeiou]/i.test(word)?'An':'A'; },
  /* Worth showing starts higher in the next fit, whose six components give most bottles that fit the prices a middling mark. */
  LEAD:70, SHOW1:55, SHOW2:62, get SHOW(){ return this.v2()?this.SHOW2:this.SHOW1; }, POUR_PTS:14, GAP_MIN:0.25, TOP_PTS:10,
  /* By the glass first is on for a prospect a rep loaded, whose words Vinny writes live. The built-in sample and the
     website's demo keep the earlier scoring until their written briefs are redone for the next fit (Martin's criteria
     are coming), since moving their scores now would leave shortlisted bottles with no words. GLASS_FIRST forces it. */
  /* Their glass prices and the price nine in ten of their bottles sit under, worked out once a prospect. */
  _listStats(){ if(this._ls&&this._same(this._lsFor)) return this._ls; const gls=this.list().filter(TeamData.byGlass).map(w=>this._m(w.glass)).filter(Boolean), every=this.list().map(w=>this._m(w.bottle)).filter(Boolean).sort((a,b)=>a-b);
    this._ls={gls,gmin:gls.length?Math.min(...gls):0,gmax:gls.length?Math.max(...gls):0,p90:every.length>=10?every[Math.floor(every.length*0.9)]:0}; this._lsFor=this._stamp(); return this._ls; },
  GLASS_FIRST:null,
  glassFirst(){ if(this.GLASS_FIRST!=null) return !!this.GLASS_FIRST; try{ return !!SellerProspect.uploaded(); }catch(e){ return false; } },
  word(score){ return score>=this.LEAD?'Lead with it':score>=this.SHOW?'Worth showing':'Back pocket'; },
  all(){ if(this._all&&this._same(this._allFor)) return this._all; this._all=SellerCatalogue.items().map(i=>this.fit(i)).sort((a,b)=>b.score-a.score||a.item.price-b.item.price); this._allFor=this._stamp(); return this._all; },
  /* The bottles to take to the meeting: best fit first, but no more than PER_HOUSE from one house or PER_OPEN for one
     opening, so the visit covers the list rather than making one point six times. */
  SHORT_MAX:7, SHORT_MIN:3, SHORT_CAP:20, MORE:8, NAMES:3, PER_HOUSE:2, PER_OPEN:1,
  /* The bottles that could be suggested, in the order they are offered: by fit alone for the earlier scoring, and for
     a prospect a rep loaded by fit and Agency Priority in their shares, then what the visit's aim adds (seller-priority.js). */
  _ranked(aim){ const xs=this.all().filter(f=>!f.out&&f.fills.length&&f.score>=this.SHOW-10); if(!this.v2()||typeof SellerAim==='undefined') return xs;
    const a=aim||SellerAim.get(), r=new Map(xs.map(f=>[f,SellerAim.rank(f,a).rank])); return xs.slice().sort((x,y)=>r.get(y)-r.get(x)||y.score-x.score); },
  _auto(n=this.SHORT_MAX){ const picked=[], house={}, open={}; if(this.v2()&&typeof SellerAim!=='undefined'&&SellerAim.get().id==='one') n=Math.min(n,SellerAim.ONE);
    this._ranked().forEach(f=>{ if(picked.length>=n||(f.score<this.SHOW&&picked.length>=this.SHORT_MIN)) return; const h=f.item.supplier||f.item.producer, first=f.fills.find(o=>o.kind!=='house')||f.fills[0];
      if((house[h]||0)>=this.PER_HOUSE||(open[first.k]||0)>=this.PER_OPEN) return; if(picked.some(p=>p.item.producer===f.item.producer&&p.item.name===f.item.name)) return; if(picked.some(p=>(p.item.supplier||p.item.producer)===h&&p.primary.k===first.k)) return; // one house answers an opening once
      house[h]=(house[h]||0)+1; open[first.k]=(open[first.k]||0)+1; picked.push({...f,primary:first}); });
    return picked; },
  /* The shortlist is the rep's to change: `_auto` is what the engine suggests, and the rep takes bottles off it and adds
     others (any catalogue wine that can go on this list), kept with the prospect as `short` {add, drop}, so it follows
     the prospect to another device. Still best fit first, SHORT_CAP at most since Vinny writes about each. */
  edits(){ const e=SellerProspect.noted('short'), a=x=>Array.isArray(x)?x.filter(s=>typeof s==='string'):[]; return {add:a(e&&e.add),drop:a(e&&e.drop)}; },
  shortlist(n=this.SHORT_MAX){ const e=this.edits(), drop=new Set(e.drop), out=this._auto(n).filter(f=>!drop.has(f.item.id)), has=new Set(out.map(f=>f.item.id));
    e.add.forEach(id=>{ if(has.has(id)||out.length>=this.SHORT_CAP) return; const f=this.all().find(x=>x.item.id===id); if(!f||f.out) return; has.add(id); out.push({...f,primary:f.fills.find(o=>o.kind!=='house')||f.fills[0]||null,added:true}); });
    if(this.v2()&&typeof SellerAim!=='undefined'){ const aim=SellerAim.get(), one=SellerAim.theOne();
      if(one&&!has.has(one)&&!drop.has(one)){ const f=this.all().find(x=>x.item.id===one); if(f&&!f.out) out.push({...f,primary:f.fills.find(o=>o.kind!=='house')||f.fills[0]||null}); }
      const r=new Map(out.map(f=>[f,SellerAim.rank(f,{...aim,wine:one}).rank])); return out.sort((x,y)=>r.get(y)-r.get(x)||y.score-x.score); }
    return out.sort((a,b)=>b.score-a.score); },
  _tell(){ try{ window.dispatchEvent(new CustomEvent('vinterest:seller-brief')); }catch(e){} },
  canShort(id){ const f=this.all().find(x=>x.item.id===id); return !!f&&!f.out; },
  shortFull(){ return this.shortlist().length>=this.SHORT_CAP; },
  setShort(id,on){ const e=this.edits(), auto=new Set(this._auto().map(f=>f.item.id)), add=e.add.filter(x=>x!==id), drop=e.drop.filter(x=>x!==id);
    if(on&&!this.canShort(id)) return; if(on&&!auto.has(id)) add.push(id); if(!on&&auto.has(id)) drop.push(id); SellerProspect.note('short',add.length||drop.length?{add,drop}:null); this._tell(); },
  resetShort(){ SellerProspect.note('short',null); this._tell(); },
  /* What the rep took off the suggested shortlist (to put back), and whether anything was changed at all. */
  dropped(){ const d=new Set(this.edits().drop); return this._auto().filter(f=>d.has(f.item.id)); },
  edited(){ const e=this.edits(); return e.add.length+e.drop.length>0; },
  /* Bottles to add: the best fits not in `has`, or with words typed, any wine that can go on the list whose name holds them. */
  pool(has,q,n=this.MORE){ const w=this._norm(q||'').split(' ').filter(Boolean), d=new Set(this.edits().drop);
    return this.all().filter(f=>!f.out&&!has.has(f.item.id)&&(w.length?w.every(t=>this._norm(SellerCatalogue.label(f.item)+' '+(f.item.vintage||'')).includes(t)):f.fills.length>0&&!d.has(f.item.id))).slice(0,n); },
  /* Each opening with the catalogue wines that fill it, best first: what the visit can answer, and what it can't. */
  answered(opt){ const all=this.all().filter(f=>!f.out), M=n=>TeamData.money(Math.round(n)), list=this.list();
    return this.openings().map(o=>{ const wines=all.filter(f=>f.fills.some(x=>x.k===o.k)), top=wines[0], facts=[];
      if(top){ const st=top.shape.style, sweet=['sweet','fortified'].includes(top.shape.kind);
        // What a guest is handed today instead: the wine on their list nearest the one we'd bring.
        if(['call','mix','dish'].includes(o.kind)&&st){ const near=list.filter(w=>{ const s=this.shape(w); return s.style&&(s.kind===top.shape.kind||(sweet&&['sweet','fortified'].includes(s.kind))); }).map(w=>{ const s=this.shape(w); return {w,s,gap:Math.abs(st.body-s.style.body)+Math.abs((st.tannin||0)-(s.style.tannin||0))+Math.abs((st.sweet||0)-(s.style.sweet||0))-(s.country===top.shape.country?1.5:0)-(top.shape.lead&&s.lead===top.shape.lead?6:0)}; }).filter(x=>x.w.bottle||x.w.glass).sort((a,b)=>a.gap-b.gap||this._m(a.w.bottle)-this._m(b.w.bottle))[0];
          if(near) facts.push({label:'Closest today',text:`${TeamData.short(near.w)} (${[near.s.lead,near.s.region].filter(Boolean).join(', ')})${near.w.bottle?` at ${near.w.bottle}`:near.w.glass?` at ${near.w.glass} a glass`:''}`}); }
        if(o.kind==='glass'){ const pours=list.filter(TeamData.byGlass).filter(w=>o.sweet?['sweet','fortified'].includes(this.shape(w).kind):o.k==='glass:fizz'?this.shape(w).kind==='sparkling':true); facts.push({label:o.k==='glass:local'?'Poured today':'Poured today',text:pours.slice(0,6).map(w=>`${TeamData.nick(w)} ${w.glass}`).join(', ')+(pours.length>6?` and ${pours.length-6} more`:'')}); }
        const ps=wines.filter(f=>!['sweet','fortified'].includes(f.shape.kind)).map(f=>f.landing.bottle); facts.push({label:'We have',text:`${wines.length} ${wines.length===1?'bottle':'bottles'}${ps.length?`, landing ${ps.length>1&&Math.min(...ps)!==Math.max(...ps)?`${M(Math.min(...ps))} to ${M(Math.max(...ps))}`:`at about ${M(ps[0])}`} on their list`:`, poured by the ${SellerMarket.get().pour.label} glass`}`});
        if(top.suits.length) facts.push({label:'Pours with',text:top.suits.slice(0,5).map(s=>s.dish.name).join(', ')+(top.suits.length>5?` and ${top.suits.length-5} more`:'')}); }
      const said=opt&&opt.plain?null:((this.written()||{}).openings||{})[o.k];
      return {...o,engineFact:o.fact,fact:said||o.fact,wines,facts}; }).filter(o=>o.wines.length||o.kind!=='mix').sort((a,b)=>(b.wines.length?1:0)-(a.wines.length?1:0)||b.pts-a.pts); },

  /* ---- how to talk about a wine ---- */
  WORDS:{body:['light','light','medium-bodied','full-bodied','very full'],acid:['soft','soft','balanced','fresh','crisp'],tannin:['no tannin','silky','soft tannin','medium tannin','firm tannin','grippy tannin']},
  styleWords(i){ const st=i.style; if(!st) return ''; const red=['red','fortified'].includes(i.type); return [this.WORDS.body[Math.max(0,st.body-1)],this.WORDS.acid[Math.max(0,st.acid-1)],red?this.WORDS.tannin[st.tannin]:null,st.sweet>=4?'sweet':st.sweet>=2?'off-dry':'dry'].filter(Boolean).join(', '); },
  grapeLine(i){ if(!i.grapes.length) return ''; return i.shares?i.grapes.map(g=>i.shares[g]?`${g} ${i.shares[g]}%`:g).join(', '):i.grapes.join(', '); },
  placeLine(i){ return [i.appellation||i.sub||i.region,i.appellation&&i.region&&i.appellation!==i.region?i.region:null,i.country].filter(Boolean).filter((x,k,a)=>a.indexOf(x)===k).join(', '); },
  sentences(text,n=1){ const out=String(text||'').split(/(?<=[.!?])\s+/).filter(s=>s.length>8).slice(0,n).join(' '); return out.length>320?out.slice(0,317).replace(/\s+\S*$/,'')+'…':out; },
  /* One line that says what the wine is, for anyone, whatever the restaurant. */
  /* A sentence someone could say out loud: what kind of wine, where from, what it tastes of. Never the blend's
     percentages or a row of style figures: those have their own lines (talk's The blend, the taste profile). */
  NAMED:[[/amarone|amaron\b/,'Amarone'],[/barolo/,'Barolo'],[/valpolicella/,'Valpolicella'],[/rioja/,'Rioja'],[/\bgavi\b/,'Gavi'],[/cotes? du rhone/,'Côtes du Rhône'],[/prosecco|valdobbia/,'Prosecco'],[/icewine|ice wine/,'icewine']],
  kindWord(i){ const sh=this.shape(i), t=sh.text, pink=/ros[eé]|pink/i.test(i.name), named=(this.NAMED.find(([re])=>re.test(t))||[])[1];
    if(i.kind!=='wine') return String(i.family||'spirit').toLowerCase();
    if(sh.kind==='fortified') return /port/.test(t)?(/tawny/i.test(i.notes.taste)||i.flavours.some(x=>/toffee|walnut|nut/.test(x))?'tawny port':'port'):'fortified wine';
    if(sh.kind==='sparkling') return sh.region==='Champagne'?(pink?'rosé Champagne':'Champagne'):named==='Prosecco'?'Prosecco':/traditionnelle|traditional|classico/.test(t)?'traditional-method sparkling wine':pink?'sparkling rosé':'sparkling wine';
    if(named) return sh.kind==='white'&&['Côtes du Rhône','Rioja'].includes(named)?`white ${named}`:named;
    if(sh.kind==='rosé') return 'rosé';
    if(sh.grapes.length===1||(i.shares&&i.shares[i.grapes[0]]>=85)) { const own=i.grapes[0]||sh.lead; return sh.kind==='red'||sh.kind==='white'?own:`${own} ${sh.kind}`; }
    return sh.lead?`${sh.said}-led ${sh.kind} blend`:`${sh.kind} wine`; },
  about(i){ const sh=this.shape(i), st=i.style||{}, what=this.kindWord(i), red=['red','fortified'].includes(sh.kind);
    const adj=[st.sweet>=4?'sweet':st.sweet>=2&&sh.kind!=='sparkling'?'off-dry':null, st.body>=5?'rich':st.body===4?'full-bodied':st.body<=2?(sh.kind==='sparkling'?'crisp':'light'):null, red&&sh.kind==='red'?(st.tannin>=4?'firm':st.tannin<=2?'soft':null):(!red&&st.acid>=4&&st.body>2?'fresh':!red&&st.acid>=4&&st.body<=2&&sh.kind!=='sparkling'?'crisp':null)].filter(Boolean).slice(0,2);
    const lead=(adj.length?adj.join(', ')+' ':'')+what;
    const where=(()=>{ const p=i.appellation||i.sub||i.region, n=this._norm(p); if(!p) return i.country; return this._norm(what).includes(n)||n.includes(this._norm(what))?[i.region&&this._norm(i.region)!==n?i.region:null,i.country].filter(Boolean).join(', '):[p,this._norm(p).includes(this._norm(i.country))?null:i.country].filter(Boolean).join(', '); })();
    const fl=i.flavours.slice(0,3), taste=fl.length?`, with ${fl.length>1?fl.slice(0,-1).join(', ')+' and '+fl[fl.length-1]:fl[0]}`:'';
    return `${this._a(lead)} ${lead} from ${/^(Douro|Rhône Valley|Niagara Peninsula|Valle Central|Peloponnese)$/.test(where.split(',')[0])?'the ':''}${where}${taste}.`; },
  /* What a seller can say about a wine before any restaurant comes into it: each line with where it comes from
     (the product sheet, Vinterest's checked grape and region notes, or an estimate). */
  /* Serving and keeping, from the sheet: the temperature to pour it at and how long it keeps, in a few words each. */
  keep(i){ const a=String((i&&i.ageing)||'').trim().replace(/\.$/,''); if(!a) return null;
    if(/^(ready to (drink|serve)|drink now)$/i.test(a)) return 'Drink now';
    const m=/^drink now or keep (\d+) years/i.exec(a); if(m) return `Drink now, or keep ${m[1]} years from the vintage`;
    if(/^\d[\d\s\-to]*years?$/i.test(a)) return `Keeps ${a.replace(/\s*-\s*/,' to ')}`;
    if(/^long age?ing/i.test(a)) return 'Long ageing potential';
    return a.charAt(0).toUpperCase()+a.slice(1); },
  serve(i){ return [i&&i.temp?`Serve at about ${i.temp}°C`:null,this.keep(i)].filter(Boolean); },
  /* What the producer pours it with, in the sheet's own words. */
  producerFood(i){ return this.sentences(((i&&i.notes)||{}).food,2)||null; },
  /* A classification worth saying: the appellation tiers a buyer knows by their letters. A table wine, a country wine
     or a regional indication is not one. */
  // What a designation means depends on the country: AOC is the top of France's ladder, DOC is the
  // second step of Italy's and the top of Portugal's. Each row is [what the sheet says, label, tier].
  // A tier of 'top' is the country's highest classification, 'second' a protected appellation with a
  // step above it. What isn't listed (IGP, IGT, Vin de France, an AVA, a Chilean DO, Table wine) only
  // says where the grapes grew, so it earns nothing; it is never counted against a wine.
  CLASS_BY:{
    'France':{of:'France',rows:[[/\bAOC\b|\bAOP\b/,'AOC','top']]},
    'Italy':{of:'Italy',rows:[[/\bDOCG\b/,'DOCG','top'],[/\bDOC\b|\bDOP\b/,'DOC','second','DOCG']]},
    'Spain':{of:'Spain',rows:[[/\bDOCa\b|\bDOQ\b/,'DOCa','top'],[/Denominaci[oó]n de origen|\bDO\b/,'DO','second','DOCa']]},
    'Portugal':{of:'Portugal',rows:[[/\bDOC\b|Denomina[cç][aã]o de origem/i,'DOC','top']]},
    'Greece':{of:'Greece',rows:[[/\bPDO\b/,'PDO','top']]},
    'United Kingdom':{of:'the UK',rows:[[/\bPDO\b/,'PDO','top']]},
    'Canada':{of:'Canada',rows:[[/\bVQA\b/,'VQA','top']]},
  },
  // The step a label claims above its appellation, where the country's law defines the word: a
  // classified vineyard or estate in France, Classico, Superiore, Riserva and Gran Selezione in Italy,
  // Reserva and Gran Reserva in Spain, Reserva and Grande Reserva in Portugal,
  // Reserve and Grande Reserve in Greece. Each row is [the word, label, what it means, high]. "Réserve" in
  // France, and "Reserva" in Chile or Argentina, are the producer's own word and earn nothing.
  STEP_BY:{
    'France':[[/grand cru class[ée]|cru class[ée]/i,'Cru Classé','a classified estate',true],[/\bgrand cru\b/i,'Grand Cru','the top-ranked vineyards of the appellation',true],[/\bpremier cru\b|\b1er cru\b/i,'Premier Cru','a named vineyard ranked above the village wine',false]],
    'Italy':[[/\bgran selezione\b/i,'Gran Selezione','the top step of the appellation, from the estate\'s own grapes',true],[/\bclassico\b/i,'Classico','from the historic heart of the zone',false],[/\bsuperiore\b/i,'Superiore','riper grapes and a higher minimum strength, by law',false],[/\briserva\b/i,'Riserva','aged longer than the appellation asks, by law',false]],
    'Portugal':[[/\bgrande reserva\b/i,'Grande Reserva','the region\'s top selection, passed by its tasting panel at a higher strength',true],[/\breserva\b/i,'Reserva','a higher minimum strength, passed by the region\'s tasting panel',false]],
    'Greece':[[/\bgrande r[ée]serve\b/i,'Grande Reserve','the longest ageing the law sets, in barrel and bottle',true],[/\br[ée]serve\b/i,'Reserve','aged longer in barrel and bottle before release, by law',false]],
    'Spain':[[/\bgran reserva\b/i,'Gran Reserva','the longest ageing the law sets, in barrel and bottle',true],[/\breserva\b|\briserva\b/i,'Reserva','aged longer in barrel and bottle before release, by law',false]],
  },
  step(i){
    const cl=this.classed(i), rows=cl&&this.STEP_BY[String(i.country||'').trim()]; if(!rows) return null;
    const t=[i.name,i.appellation,i.sub].filter(Boolean).join(' '); let hits=rows.filter(r=>r[0].test(t)); if(!hits.length) return null;
    if(hits.some(h=>h[3])) hits=hits.filter(h=>h[3]||!/^(Reserva|Reserve)$/.test(h[1])); if(hits.some(h=>h[1]==='Cru Classé')) hits=hits.filter(h=>h[1]!=='Grand Cru');
    hits=hits.slice(0,2);
    return {label:hits.map(h=>h[1]).join(' '),what:hits.map(h=>h[2]).join(', and '),high:hits.some(h=>h[3])};
  },
  // Spain's two DOCa/DOQ regions carry "DO" on most sheets.
  DOCA:/\b(rioja|priorat)\b/i,
  classed(i){
    const d=String((i&&i.designation)||''); if(!d) return null;
    const c=this.CLASS_BY[String(i.country||'').trim()]; if(!c) return null;
    let hit=c.rows.find(r=>r[0].test(d)); if(!hit) return null;
    const place=(i.appellation||i.sub||'').trim()||null;
    if(i.country==='Spain'&&hit[2]!=='top'&&this.DOCA.test([place,i.region,i.name].join(' '))) hit=c.rows[0];
    const top=hit[2]==='top';
    const what=hit[1]==='VQA'?`${c.of}'s appellation standard, grown and tested to its rules`:top?`${c.of}'s highest classification`:`a protected appellation of ${c.of}, one step under ${hit[3]}`;
    return {label:hit[1],top,place,what};
  },
  /* The story the agency's sheet tells about a bottle, in its own words and in full: the house, how the wine is made,
     the vineyard. Only what is long enough to be a story (a house field that is only a name is not one). */
  STORY_MIN:40,
  story(i){ const N=(i&&i.notes)||{}; return [['The house',i&&i.house],['How it is made',N.made],['In the vineyard',N.vines]].map(([h,t])=>({h,t:String(t||'').trim()})).filter(x=>x.t.length>=this.STORY_MIN); },
  talk(i){ const out=[], K=typeof KNOWLEDGE!=='undefined'?KNOWLEDGE:{grapes:{},regions:{}}, sh=this.shape(i), add=(label,text,basis)=>{ if(text) out.push({label,text,basis}); };
    if(i.kind==='wine') add('In a sentence',this.about(i),'estimate');
    add('How it tastes',this.sentences(i.notes.taste,3),'sheet');
    if(i.kind==='wine'&&i.grapes.length>1) add('The blend',this.grapeLine(i)+'.',i.basis.grapes==='sheet'?'sheet':'estimate');
    const G=sh.lead&&K.grapes[sh.lead]; if(G) add(`The grape: ${sh.said}`,`${G.profile}.${G.climate?' '+G.climate+'.':''}`,'guide');
    const R=sh.region&&K.regions[sh.region]; if(R) add(`The place: ${sh.region}`,[R.climate&&R.climate+'.',R.classification&&`Classification: ${R.classification}.`,R.agingRules&&/reserva|riserva|crianza|barolo|amarone/i.test(i.name+' '+i.appellation)?R.agingRules:null].filter(Boolean).join(' '),'guide');
    add('How it is made',this.sentences(i.notes.made,2),'sheet');
    add('In the vineyard',this.sentences(i.notes.vines,2),'sheet');
    add('The house',this.sentences(i.house,2),'sheet');
    const still=['red','white','rosé'].includes(i.type); // the grape's own notes are about still wine: not said of a sparkling, sweet or fortified one
    add('With food',this.sentences(i.notes.food,2)||(G&&G.food&&still?G.food+'.':''),i.notes.food?'sheet':'guide');
    if(i.certs.length) add('Worth mentioning',i.certs.join(', ')+'.','sheet');
    if(i.ageing) add('Keeping',/\d/.test(i.ageing)?`Ageing potential: ${i.ageing}.`:`${i.ageing}.`,'sheet'); else if(G&&G.ageing&&still) add('Keeping',G.ageing+'.','guide');
    if(i.temp) add('Serve',`At about ${i.temp}°C.`,'sheet');
    return out; },
  /* The other sizes and years of the same wine in the catalogue. */
  siblings(i){ return SellerCatalogue.items().filter(x=>x.id!==i.id&&x.producer===i.producer&&this._norm(x.name)===this._norm(i.name)); },

  /* ---- the written brief ---- */
  /* The words of a pitch are written, never assembled: a sentence built by filling a wine's name into a phrase reads
     the same for every bottle, and a rep can hear it. data/seller-brief-eloise.json is the brief written for this
     restaurant (for the prototype by hand, against the figures below; Vinny writes it per prospect once that call
     exists): what to say about each opening, and for each shortlisted bottle one thing to say, the pitch, a line
     for every dish it suits and what the buyer will say back. This module supplies only facts and figures. A written
     bottle carries the figures it was written `against`; if matching now lands it somewhere else, its words are
     held back rather than shown beside different numbers. A bottle nobody has written about shows its facts alone. */
  /* The words are Vinny's (seller-vinny.js): written this visit, or the brief the script saved for this prospect. */
  _pick:null,
  briefs(){ const v=this.venue().name, held=typeof SellerVinny!=='undefined'?SellerVinny.held():null, saved=SellerAgency.main()?_loadJSON('data/seller-brief-eloise-vinny.json'):null; return {vinny:held||(saved&&saved.venue===v?saved:null)}; },
  pick(k){ this._pick=k||null; try{ window.dispatchEvent(new CustomEvent('vinterest:seller-brief')); }catch(e){} },
  writer(){ const b=this.briefs(); return this._pick&&b[this._pick]?this._pick:b.vinny?'vinny':null; },
  written(){ const k=this.writer(); return k?this.briefs()[k]:null; },
  writtenFor(f){ const w=this.written(), b=w&&w.bottles[f.item.id]; if(!b) return null; const a=b.against||{}, L=f.landing, m=this.maths(f);
    if(a.bottle!=null&&a.bottle!==L.bottle) return null; if(a.glass!=null&&a.glass!==L.glass) return null; if(a.pourCost!=null&&Math.abs(a.pourCost-(m.pourCost||0))>0.005) return null; return b; },
  POURS:5,
  maths(f){ const i=f.item, L=f.landing, cost=SellerCatalogue.caseCost(i), sweet=['sweet','fortified'].includes(f.shape.kind), pours2=Math.floor(i.ml/SellerMarket.get().pour.ml);
    if(sweet) return {cost,units:i.ucs,sweet:true,pours:pours2,pourCost:i.price/pours2};
    const glass=f.fills.some(o=>o.kind==='glass'), pourCost=i.ml===750?i.price/this.POURS:null;
    return {cost,units:i.ucs,by:glass?'glass':'bottle',bottleTake:i.ucs*L.bottle,glassTake:L.glass?i.ucs*this.POURS*L.glass:null,take:glass?i.ucs*this.POURS*L.glass:i.ucs*L.bottle,pours:i.ucs*this.POURS,pourCost,perBottle:L.bottle-i.price}; },
  first(text){ return this.sentences(text,1); },
  /* One bottle at this restaurant: its figures always, and its words where they have been written. */
  pitch(f){ const W=this.writtenFor(f), p=f.primary||f.fills.find(o=>o.kind!=='house')||f.fills[0];
    const pairings=this.shown(f.item,f.suits).map(s=>({dish:s.dish,check:typeof SellerPairCheck!=='undefined'?SellerPairCheck.of(f.item.id,s.dish.id):null,pairWhy:s.why||null,pair:s.pair!=null?s.pair:null,pairFor:s.pairing?s.pairing.good.slice().sort((a,b)=>b.pts-a.pts).slice(0,2).map(g=>g.t):[],pairAgainst:s.pairing?s.pairing.bad.slice().sort((a,b)=>a.pts-b.pts).slice(0,1).map(g=>g.t):[],why:W&&W.dishes?W.dishes[s.dish.id]||null:null,like:s.like||null,likePrice:s.like?this._m(s.like.bottle):null}));
    return {written:!!W,say:W?W.say:null,story:W?W.story:[],pairings,objections:W?W.objections:[],maths:this.maths(f),primary:p}; },

  /* ---- the back bar ---- */
  /* Ours that one of their cocktails could be made with: the same base spirit (never a flavoured one for a plain one,
     never a bottle too expensive to mix), or for a liqueur the same kind of liqueur as the menu's ingredient names. */
  backBar(){ const cs=TeamData.cocktails?TeamData.cocktails():[]; return SellerBar.products().map(({main:i})=>{ const text=(i.family+' '+i.name).toLowerCase(), cat=SellerBar.CATS.find(([,re])=>re.test(text)), kind=SellerBar.kind(text); if(!cat&&!kind) return null;
      const loose=!kind&&cat&&/liqueur|amaro|vermouth|ouzo/.test(cat[0]), dear=i.price*750/i.ml>SellerBar.MIX_MAX, flavoured=/flavou?red|cream|cocktail/.test(text);
      const uses=loose||dear||(flavoured&&!kind)?[]:cs.map(c=>{ const ing=(c.ingredients||[]).find(x=>{ const t=String(x).toLowerCase(); return kind?SellerBar.kind(t)===kind:cat[1].test(t)&&!/non-?alcoholic|0%|zero/.test(t); }); return ing?{cocktail:c,ingredient:ing}:null; }).filter(Boolean);
      return {item:i,category:kind||cat[0],uses}; }).filter(Boolean); },
  /* The same, a line per kind of spirit: the cocktails that use it, the brands the menu names and ours, cheapest first. */
  backBarLines(){ const by=new Map(); this.backBar().filter(x=>x.uses.length).forEach(x=>{ const g=by.get(x.category)||by.set(x.category,{category:x.category,cocktails:new Map(),named:new Set(),items:[]}).get(x.category); x.uses.forEach(u=>{ g.cocktails.set(u.cocktail.id||u.cocktail.name,u.cocktail.name); g.named.add(String(u.ingredient)); }); g.items.push(x.item); });
    const nm=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
    return [...by.values()].map(g=>({category:g.category,cocktails:[...g.cocktails.values()],named:[...g.named],items:g.items.sort((a,b)=>a.price-b.price).slice(0,3),ours:g.items.filter(i=>[...g.named].some(n=>nm(n).includes(nm(SellerCatalogue.short(i))))).map(i=>i.id)})); },
  /* Wine in their cocktails: a French 75 made with prosecco is a pour of ours if the prosecco is. */
  cocktailWines(){ const cs=TeamData.cocktails?TeamData.cocktails():[], out=[]; cs.forEach(c=>(c.ingredients||[]).forEach(x=>{ const call=this.CALLS.find(k=>new RegExp('\\b'+k.label.toLowerCase()+'\\b').test(String(x).toLowerCase())); if(!call) return;
      const wines=SellerCatalogue.wines().filter(i=>i.ml===750&&call.t(this.shape(i))).sort((a,b)=>a.price-b.price); if(wines.length) out.push({cocktail:c,ingredient:x,call,wines}); })); return out; },

  /* ---- the brief ---- */
  brief(){ const v=this.venue(), ours=this.ours(), opens=this.answered(), short=this.shortlist(), all=this.all(), fit=all.filter(f=>!f.out&&f.fills.some(o=>o.kind!=='house'));
    const next=o=>all.filter(f=>!f.out&&f.house&&f.house.id===o.wine.id);
    return {venue:v,agency:SellerCatalogue.agency(),ours:ours.map(o=>({...o,bottle:this._m(o.wine.bottle),x:this._m(o.wine.bottle)/o.item.price,next:next(o)})),openings:opens,answered:opens.filter(o=>o.wines.length).length,shortlist:short.map(f=>({...f,pitch:this.pitch(f)})),fits:fit.length,ruled:all.filter(f=>f.out).length,catalogue:all.length,
      multiple:{low:this.multipleAt(20).x,high:this.multipleAt(100).x,points:this._points().length,exact:this._points().filter(p=>p.exact).length},glassRatio:this.glassRatio(),backBar:this.backBar(),cocktailWines:this.cocktailWines()}; },
  /* ---- what to bring ---- */
  /* The bottles to carry into the meeting for tasting: every wine with a place on their list whose fit is at least
     `min`, best first, one bottle per wine (a magnum or half is tasted from its 750ml where the catalogue has one).
     Each says what it is there to answer, whether it needs chilling, and whether the agency has it to hand. */
  BRING_STEPS:[70,60,50,40,0], BRING_DEFAULT:0,
  CHILL:{sparkling:'Chill well',white:'Chill',rosé:'Chill',sweet:'Chill',fortified:'Cool',red:'No chilling'},
  bring(min=this.BRING_DEFAULT){ const sl=this.shortlist(), short=new Set(sl.map(f=>f.item.id)), seen=new Set(), rows=[];
    // What to bring is the shortlist, as the rep left it (Martin, 18 Dec 2026: bottles he took off still showed here).
    sl.filter(f=>!f.out).forEach(f=>{ const i=f.item, key=this._norm(i.producer+' '+i.name); if(seen.has(key)) return; seen.add(key);
      const sample=i.ml===750?i:(this.siblings(i).find(x=>x.ml===750)||i), sup=SellerCatalogue.supply(sample);
      rows.push({f,item:i,sample,score:f.score,word:f.word,shortlisted:short.has(i.id),answers:f.fills.filter(o=>o.kind!=='house').map(o=>o.title),chill:this.CHILL[f.shape.kind]||'No chilling',cold:!['red'].includes(f.shape.kind),temp:sample.temp||null,supply:sup,toHand:sup.k==='now'}); });
    const list=rows.filter(r=>r.score>=min);
    return {min,rows:list,all:rows,counts:Object.fromEntries(this.BRING_STEPS.map(t=>[t,rows.filter(r=>r.score>=t).length])),cold:list.filter(r=>r.cold).length,cost:list.reduce((a,r)=>a+r.sample.price,0),missing:list.filter(r=>!r.toHand)}; },
  /* One bottle with its fit and pitch, for the wine card. */
  card(id){ const f=this.all().find(x=>x.item.id===id); if(!f) return null; const short=this.shortlist().find(x=>x.item.id===id); return f.out?{...f,pitch:null}:{...f,primary:short?short.primary:undefined,pitch:this.pitch(short||f)}; },
};
Object.assign(window,{SellerCatalogue,SellerMatch});
