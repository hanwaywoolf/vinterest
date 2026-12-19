/* What each prospect has cost Vinterest to run (docs/seller.md "Costs per prospect"): Vinterest's own business, for its
   own team while Agency is tested, and never for a customer. Every Claude call Agency makes (the bridge's
   vinterest:claude-usage event), each line Podglass has the cloud voice say, each web search for scores and each page
   fetched from a restaurant's site is added to the prospect it was for, by what it was for and the model that answered.

   The ledger is on this device (`vagency_costs_v1`, through SellerDevice) and, signed in, goes to the shared space as
   one row per prospect and device (agency_notes kind `cost`, key `<prospect>@<device>`), so no two devices write one
   row and a prospect's cost is the sum of its rows: `remote` holds the other devices', brought down by SellerShared's
   sync. A list read before its prospect exists waits under NEW and is claimed when the prospect is kept.

   `on()` is who sees it: signed in to the shared space, unless the Worker says no (its AGENCY_COSTS variable set to 0,
   for when agencies have accounts of their own). Recording never depends on it. Dollars are TeamCosts' prices per
   model; the voice and a web search are priced at set rates (the voice at what Carey pays, 8 Dec 2026; a search assumed). */
const SellerCosts={
  KEY:'vagency_costs_v1', DEV:'vagency_device_v1', FLAG:'vagency_costs_on', NEW:'~new', AGENCY:'all',
  TTS_PER_1K:0.04, SEARCH_EACH:0.01, UP_MS:4000,
  LABELS:{seller_read:'Reading their lists',seller_prospect:'Styles and pours',seller_brief:"Vinny's brief: the list",seller_wine:"Vinny's brief: the wine",seller_dna:"The restaurant's DNA",seller_ask:'Ask Vinny',seller_buyer:'Play the buyer',seller_story:"Vinny's background",acclaim_search:'Scores and awards search',voice:'Podglass voice',fetch:'Website pages fetched'},
  remote:{}, _said:{}, _t:{},
  on(){ if(typeof window!=='undefined'&&window.VINTEREST_COSTS!=null) return !!window.VINTEREST_COSTS; return typeof SellerCloud!=='undefined'&&SellerCloud.signedIn()&&SellerDevice.get(this.FLAG)!=='0'; },
  allow(v){ if(typeof v==='boolean') SellerDevice.set(this.FLAG,v?'1':'0'); },
  device(){ let d=SellerDevice.get(this.DEV); if(!d){ d=Date.now().toString(36)+Math.random().toString(36).slice(2,8); SellerDevice.set(this.DEV,d); } return d; },
  _all(){ try{ const j=JSON.parse(SellerDevice.get(this.KEY)||'null'); if(j&&typeof j==='object') return j; }catch(e){} return {}; },
  _write(a){ SellerDevice.set(this.KEY,JSON.stringify(a)); },
  _name(id){ try{ if(id===this.NEW) return ''; if(SellerProspect.openId()===id){ const p=SellerProspect.file(SellerProspect.seed); return (p&&p.venue&&p.venue.name)||''; } }catch(e){} return ''; },
  /* Whose cost a call is: a list read for a prospect that doesn't exist yet waits under NEW. */
  subject(purpose){ try{ if((purpose==='seller_read'||purpose==='fetch')&&!SellerIntake._adding) return this.NEW; if(purpose==='seller_prospect'&&SellerIntake._building) return this.NEW; /* a prospect being built, not the one on screen */ return SellerProspect.openId()||this.NEW; }catch(e){ return this.NEW; } },
  _add(purpose,model,fn){ const a=this._all(), id=this.subject(purpose), e=a[id]=a[id]||{name:'',by:{},first:Date.now()}, k=model?purpose+'|'+model:purpose, b=e.by[k]=e.by[k]||{n:0};
    fn(b); e.last=Date.now(); e.name=this._name(id)||e.name||''; this._write(a); this._up(id); this._tell(); },
  note(u){ if(!u||!/^seller_/.test(u.purpose||'')||!u.usage) return; const x=u.usage;
    this._add(u.purpose,u.model||'',b=>{ b.n++; b.in=(b.in||0)+(x.input_tokens||0); b.out=(b.out||0)+(x.output_tokens||0); b.cr=(b.cr||0)+(x.cache_read_input_tokens||0); b.cw=(b.cw||0)+(x.cache_creation_input_tokens||0); }); },
  /* A line the cloud voice was asked to say, once a visit: a clip the server already had cost nothing, so this is the most it can be. */
  voice(text){ text=String(text||''); if(!text||this._said[text]) return; this._said[text]=1; this._add('voice','',b=>{ b.n++; b.chars=(b.chars||0)+text.length; }); },
  fetched(){ this._add('fetch','',b=>{ b.n++; }); },
  search(u){ if(!u) return; this._add('acclaim_search',u.model||'',b=>{ b.n++; b.in=(b.in||0)+(u.input||0); b.out=(b.out||0)+(u.output||0); b.s=(b.s||0)+(u.searches||0); }); },
  /* The lists read for a prospect that has just been kept become that prospect's. */
  claim(id,name){ const a=this._all(), w=a[this.NEW]; if(!w||!id) return; const e=a[id]=a[id]||{name:name||'',by:{},first:w.first};
    Object.entries(w.by||{}).forEach(([k,b])=>{ const o=e.by[k]=e.by[k]||{n:0}; Object.keys(b).forEach(f=>{ o[f]=(o[f]||0)+b[f]; }); }); e.name=name||e.name; e.first=Math.min(e.first||w.first,w.first); e.last=Date.now(); delete a[this.NEW]; this._write(a); this._up(id); this._tell(); },
  usd(k,b){ const [purpose,model]=k.split('|'); if(purpose==='voice') return (b.chars||0)/1000*this.TTS_PER_1K; if(purpose==='fetch') return 0;
    const p=TeamCosts.price(model); return ((b.in||0)*p.in+(b.cr||0)*p.in*0.1+(b.cw||0)*p.in*1.25+(b.out||0)*p.out)/1e6+(b.s||0)*this.SEARCH_EACH; },
  /* This device's row for one prospect, as it goes to the shared space. */
  row(id){ const e=this._all()[id]; return e?{agency:this.AGENCY,kind:'cost',key:id+'@'+this.device(),value:{name:e.name||'',user:(typeof SellerCloud!=='undefined'&&SellerCloud.user())||'',by:e.by,first:e.first,last:e.last}}:null; },
  local(){ return Object.keys(this._all()).map(id=>this.row(id)).filter(Boolean); },
  _up(id){ clearTimeout(this._t[id]); this._t[id]=setTimeout(()=>{ try{ const r=this.row(id); if(r) SellerShared.changed(r.agency,r.kind,r.key,r.value); }catch(e){} },this.UP_MS); },
  /* Another device's row, from the shared space. */
  take(r){ if(!r||!r.key||!r.value||typeof r.value!=='object') return; const at=r.key.lastIndexOf('@'); if(at<1||r.key.slice(at+1)===this.device()) return; this.remote[r.key]={id:r.key.slice(0,at),...r.value,user:r.value.user||r.updated_by||''}; },
  /* Every prospect with what it cost, this device's ledger and the others' together, most expensive first. */
  rows(){ const out={}, put=(id,e,user)=>{ const o=out[id]=out[id]||{id,name:'',by:{},people:[],first:e.first||0,last:0}; o.name=o.name||e.name||''; o.first=Math.min(o.first||e.first||0,e.first||o.first||0); o.last=Math.max(o.last,e.last||0); if(user&&!o.people.includes(user)) o.people.push(user);
      Object.entries(e.by||{}).forEach(([k,b])=>{ const t=o.by[k]=o.by[k]||{n:0}; Object.keys(b||{}).forEach(f=>{ if(typeof b[f]==='number') t[f]=(t[f]||0)+b[f]; }); }); };
    const me=(typeof SellerCloud!=='undefined'&&SellerCloud.user())||'';
    Object.entries(this._all()).forEach(([id,e])=>put(id,e,me)); Object.values(this.remote).forEach(e=>put(e.id,e,e.user));
    return Object.values(out).map(o=>{ const lines=Object.entries(o.by).map(([k,b])=>{ const [purpose,model]=k.split('|'); return {k,purpose,label:this.LABELS[purpose]||purpose,model:model||'',...b,usd:this.usd(k,b)}; }).sort((a,b)=>b.usd-a.usd||b.n-a.n);
      return {...o,lines,usd:lines.reduce((t,l)=>t+l.usd,0),calls:lines.reduce((t,l)=>t+(l.n||0),0)}; }).sort((a,b)=>b.usd-a.usd); },
  of(id){ return this.rows().find(r=>r.id===id)||null; },
  money(n){ return '$'+(n<1?n.toFixed(3):n.toFixed(2)); },
  _tell(){ try{ window.dispatchEvent(new CustomEvent('vinterest:seller-costs')); }catch(e){} },
};
try{ window.addEventListener('vinterest:claude-usage',e=>{ try{ SellerCosts.note(e.detail); }catch(x){} }); }catch(e){}
Object.assign(window,{SellerCosts});
