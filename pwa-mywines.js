/* Vinterest — MyWines: what the My Wines list shows, and in what order.

   Filtering (wine type, status, search), sorting, month groups and the summary line are here so
   the screen only renders them. Statuses come from the scan flow: a "Save for later" scan is a
   shelf check (scan_intent 'checking') until they buy or score it, and buy_again comes from the
   optional tasting details after a score. Favourites are the heart on the wine's own screen
   (Favorites), shown as a red heart on its row. */
const MyWines = {
  STATUSES:[
    {id:'favourite',label:'Favourites',test:w=>Favorites.has(w)},
    {id:'unrated',label:'Unrated',test:w=>!(w.rating>0)&&!MyWines.isSaved(w)&&!Cellar.unopened(w)},
    {id:'saved',label:'Saved for later',test:w=>MyWines.isSaved(w)},
    {id:'again',label:'Buy again',test:w=>w.buy_again===true},
    {id:'cellar',label:'In your cellar',test:w=>Cellar.n(w)>0},
  ],
  SORTS:[{id:'recent',label:'Recent'},{id:'rating',label:'Top rated'},{id:'name',label:'A–Z'},{id:'price',label:'Price'}],

  isSaved(w){ return w.scan_intent==='checking'&&!(w.rating>0)&&w.bought!==true; },
  type(w){ return WineDNA._t(w.type)||'red'; },
  _norm(s){ return String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase(); },

  /* Chip counts. Type counts are over every wine; status counts are within the type picked (so
     Sparkling + Buy again reads 0 when no sparkling is marked buy again), and a status chip stays
     on screen (shown) whenever any wine has that status, so picking a type never makes it vanish. */
  counts(wines,type='all'){
    const types={}, status={}, shown={};
    wines.forEach(w=>{ const t=this.type(w); types[t]=(types[t]||0)+1; });
    const ofType=type==='all'?wines:wines.filter(w=>this.type(w)===type);
    this.STATUSES.forEach(s=>{ status[s.id]=ofType.filter(s.test).length; shown[s.id]=wines.some(s.test); });
    return {types,status,shown};
  },

  /* Every word typed must appear in the wine's name, producer, grapes, region, country, vintage or
     where they had it. */
  matches(w,q){
    const words=this._norm(q).split(/\s+/).filter(Boolean);
    if(!words.length) return true;
    const hay=this._norm([w.name,w.producer,(w.grapes||[]).join(' '),w.region,w.sub_region,w.country,w.vintage>0?w.vintage:'',w.type,w.where_had].join(' '));
    return words.every(x=>hay.includes(x));
  },

  _when(w){ return new Date(w.last_scanned||w.scanned_at||0).getTime()||0; },
  query(wines,{type='all',status=null,q='',sort='recent'}={}){
    const st=this.STATUSES.find(s=>s.id===status);
    const list=wines.filter(w=>(type==='all'||this.type(w)===type)&&(!st||st.test(w))&&this.matches(w,q));
    const rc=Regional.current();
    const cmp={
      recent:(a,b)=>this._when(b)-this._when(a),
      rating:(a,b)=>(b.rating||0)-(a.rating||0)||this._when(b)-this._when(a),
      name:(a,b)=>String(a.name||'').localeCompare(String(b.name||'')),
      price:(a,b)=>(WineDNA.priceOf(b,rc)||-1)-(WineDNA.priceOf(a,rc)||-1),
    }[sort]||((a,b)=>0);
    return list.sort(cmp);
  },

  /* Recent is grouped by month ("September 2026"); the other sorts are one list. */
  groups(list,sort){
    if(sort!=='recent') return [{label:null,wines:list}];
    const out=[];
    list.forEach(w=>{
      const t=this._when(w), label=t?new Date(t).toLocaleDateString('en',{month:'long',year:'numeric'}):'Earlier';
      const g=out[out.length-1];
      if(g&&g.label===label) g.wines.push(w); else out.push({label,wines:[w]});
    });
    return out;
  },

  /* "68 bottles · 12 countries · average 90 · about £32 a bottle", for what's on screen. */
  summary(list){
    const rc=Regional.current();
    const n=list.length, countries=new Set(list.map(w=>w.country).filter(Boolean)).size;
    const scored=list.filter(w=>w.rating>0), prices=list.map(w=>WineDNA.priceOf(w,rc)).filter(p=>p>0);
    const parts=[`${n} ${n===1?'bottle':'bottles'}`];
    if(countries) parts.push(`${countries} ${countries===1?'country':'countries'}`);
    if(scored.length) parts.push(`average ${Math.round(WineDNA._mean(scored.map(w=>w.rating)))}`);
    if(prices.length) parts.push(`about ${rc.base}${Math.round(WineDNA._mean(prices))} a bottle`);
    return parts.join(' · ');
  },

  /* The line under a wine's name: producer · region · vintage (no repeats, NV for non-vintage). */
  /* The list at a glance, as figures (the header's strip): what the summary sentence says, each as a number with
     its caption. Follows the filters, like the sentence. */
  glance(list){
    const rc=Regional.current();
    const n=list.length, countries=new Set(list.map(w=>w.country).filter(Boolean)).size;
    const rated=list.filter(w=>w.rating>0), prices=list.map(w=>WineDNA.priceOf(w,rc)).filter(p=>p>0);
    const out=[{v:String(n),l:n===1?'bottle':'bottles'}];
    if(rated.length) out.push({v:String(Math.round(WineDNA._mean(rated.map(w=>w.rating)))),l:'average'});
    if(countries) out.push({v:String(countries),l:countries===1?'country':'countries'});
    if(prices.length) out.push({v:`${rc.base}${Math.round(WineDNA._mean(prices))}`,l:'a bottle'});
    return out;
  },
  /* A month's line beside its heading: "5 bottles · average 91". */
  groupLine(wines){ const r=wines.filter(w=>w.rating>0), n=wines.length;
    return `${n} ${n===1?'bottle':'bottles'}${r.length?` · average ${Math.round(WineDNA._mean(r.map(w=>w.rating)))}`:''}`; },
  /* The capitals label over a row's name: its lead grape under its one name, else its type. */
  lead(w){ const g=(w.grapes||[])[0]; return g?WineDNA.grape(g):({red:'Red',white:'White',rose:'Rosé',sparkling:'Sparkling',orange:'Orange',dessert:'Dessert',fortified:'Fortified'}[this.type(w)]||'Wine'); },

  subline(w){
    const region=w.region&&w.region!==w.country?w.region:w.country;
    const producer=w.producer&&!this._norm(w.name).includes(this._norm(w.producer))?w.producer:null;
    return [producer,region,w.vintage>0?String(w.vintage):'NV'].filter(Boolean).join(' · ');
  },

  /* The price under a row's score: what they paid if they said so after scoring it ("paid £22"),
     otherwise the average shop price the scan found ("avg £18"), both through WineDNA.priceOf so
     the row agrees with the summary line and the Price sort. Null when there's no price at all. */
  price(w,rc){
    rc=rc||Regional.current();
    const p=WineDNA.priceOf(w,rc); if(!(p>0)) return null;
    const paid=!!(w.price_paid&&w.price_paid.amount>0), amt=`${rc.base}${Math.round(p)}`;
    return {paid,text:paid?`paid ${amt}`:`avg ${amt}`,label:paid?`You paid ${amt}`:`Average shop price ${amt}`};
  },

  /* The score colour by Parker band, as WineDNA and the scan screens use. */
  scoreTone(r){ return ParkerScale.tone(r); },
};
