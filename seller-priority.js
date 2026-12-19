/* Agency Priority and the visit's aim (fit 2.0 step 3; Martin, 5 Dec 2026; docs/seller.md "Agency Priority and the aim").
   The fit score says how well a bottle suits the restaurant and never moves here. Agency Priority is the agency's own
   side: what it wants sold. It is 15% of the order the shortlist is put in against 85% fit (SHARE), and only among
   bottles that already fit (the shortlist's own minimum), so a priority never puts a poor fit in front of a buyer.
   Four of its five parts are the agency's or the rep's to say, from a wine card: a brand priority (every wine from
   that producer), an incentive on a wine, a strong margin for the agency, and the rep's own pick. The fifth, stock to
   move, is counted from the warehouse. Brand priorities, incentives and margins are shared with the agency's
   colleagues when signed in (SellerShared, kind `priority`); a rep's picks stay on their own device. Nothing here is
   ever shown to a buyer: the leave-behind carries none of it. */
const SellerPriority = {
  KEY:'vagency_priority_v1', rev:0, _all:null, SHARE:0.15, PUSH_SHARE:0.4, DEEP:20,
  PARTS:[['brand','Brand priority',30,'Every wine from this producer'],['incentive','On incentive',25,'This wine'],['margin','Strong margin for us',15,'This wine'],['pick','My pick',15,'This wine, on this device'],['stock','Stock to move',15,'']],
  on(){ return SellerMatch.v2(); },
  all(){ if(!this._all){ let j=null; try{ j=JSON.parse(SellerDevice.get(this.KEY)||'null'); }catch(e){} this._all=(j&&typeof j==='object'&&j)||{}; } return this._all; },
  mine(){ const m=this.all()[SellerAgency.id()]||{}; return {brand:m.brand||{},wine:m.wine||{},pick:m.pick||{}}; },
  bkey(i){ return SellerMatch._norm(i.producer||i.supplier||''); },
  flags(i){ const m=this.mine(), w=m.wine[i.id]||{}; return {brand:!!m.brand[this.bkey(i)],incentive:!!w.incentive,margin:!!w.margin,pick:!!m.pick[i.id]}; },
  _write(all){ this._all=all; SellerDevice.set(this.KEY,JSON.stringify(all)); this.rev++; },
  set(i,flag,on){ const a=SellerAgency.id(), all={...this.all()}, m=this.mine(), brand={...m.brand}, wine={...m.wine}, pick={...m.pick};
    if(flag==='brand'){ const k=this.bkey(i); if(on) brand[k]=1; else delete brand[k]; try{ SellerShared.changed(a,'priority','b:'+k,on?true:null); }catch(e){} }
    else if(flag==='pick'){ if(on) pick[i.id]=1; else delete pick[i.id]; }
    else if(flag==='incentive'||flag==='margin'){ const w={...(wine[i.id]||{})}; if(on) w[flag]=1; else delete w[flag]; if(Object.keys(w).length) wine[i.id]=w; else delete wine[i.id]; try{ SellerShared.changed(a,'priority','w:'+i.id,Object.keys(w).length?w:null); }catch(e){} }
    else return;
    all[a]={brand,wine,pick}; this._write(all); SellerMatch._tell(); },
  /* A colleague's row from the shared space (SellerShared.sync). */
  take(agency,key,value){ const all={...this.all()}, m={brand:{},wine:{},pick:{},...(all[agency]||{})}, brand={...m.brand}, wine={...m.wine}, k=String(key).slice(2);
    if(String(key).startsWith('b:')){ if(value) brand[k]=1; else delete brand[k]; }
    else if(String(key).startsWith('w:')){ const w={}; if(value&&value.incentive) w.incentive=1; if(value&&value.margin) w.margin=1; if(Object.keys(w).length) wine[k]=w; else delete wine[k]; }
    else return;
    all[agency]={...m,brand,wine}; this._write(all); },
  local(){ const out=[]; Object.entries(this.all()).forEach(([a,m])=>{ Object.keys((m&&m.brand)||{}).forEach(k=>out.push({agency:a,kind:'priority',key:'b:'+k,value:true})); Object.entries((m&&m.wine)||{}).forEach(([id,w])=>out.push({agency:a,kind:'priority',key:'w:'+id,value:w})); }); return out; },
  /* A wine's priority out of 100, each part a line with what it earned. */
  of(i){ const F=this.flags(i), sup=SellerCatalogue.supply(i), n=sup.k==='now'?sup.n:0;
    const lines=this.PARTS.map(([id,label,max,scope])=>{ if(id==='stock') return {id,label,max,pts:Math.round(max*Math.min(1,n/this.DEEP)),text:n?`${n} case${n===1?'':'s'} in the warehouse`:'Nothing in the warehouse',auto:true}; return {id,label,max,pts:F[id]?max:0,on:F[id],scope}; });
    return {score:lines.reduce((a,l)=>a+l.pts,0),lines,tags:lines.filter(l=>l.on).map(l=>l.label),flags:F}; },
};

/* What the visit is for. The rep says, per prospect, and the shortlist is put in that order: nothing is rescored, and
   the fit score on every bottle stays what it was. Targeting a competitor's placement isn't here: nothing says who
   supplies each wine on a prospect's list. */
const SellerAim = {
  AIMS:[['fit','Best fit','The bottles that suit their list best, whatever they answer.'],
    ['glass','A glass pour','Bottles that could go on by the glass come first.'],
    ['grow','Grow what they buy','More from the houses already on their list comes first.'],
    ['push','Our priorities','Your brand priorities, incentives and picks count for more.'],
    ['one','One wine','One bottle to place, with two in reserve.'],
    ['rebuild','Rebuilding the list','They are rewriting the list, for a new season or menu: swaps come first, and a pour of the same style can go beside theirs.']],
  GLASS_SWAP:15, POUR:10, GROW_OURS:15, GROW:10, ONE:3, SWAP:12,
  /* By the glass is where an agency makes its money (Martin, 11 Dec 2026), so on every aim but One wine a bottle that
     can be poured by the glass counts for more in the order, up to GLASS_LEAN at a glass fit of 100. */
  GLASS_LEAN:8,
  on(){ return SellerMatch.v2(); },
  get(){ let a=null; try{ a=SellerProspect.noted('aim'); }catch(e){} const id=this.on()&&a&&this.AIMS.some(x=>x[0]===a.id)?a.id:'fit'; return {id,wine:id==='one'&&a.wine||null}; },
  info(id=this.get().id){ const x=this.AIMS.find(a=>a[0]===id)||this.AIMS[0]; return {id:x[0],label:x[1],line:x[2]}; },
  set(id,wine){ if(!this.AIMS.some(x=>x[0]===id)) return; SellerProspect.note('aim',id==='fit'?null:{id,...(id==='one'&&wine?{wine}:{})}); SellerMatch._tell(); },
  /* How the shortlist's order is said, in a few words. */
  order(){ const a=this.get(); return a.id==='fit'?'Best fit first, glass pours a little ahead.':a.id==='one'?'The one to place first, then two in reserve.':`In order for this visit: ${this.info().label.toLowerCase()}.`; },
  /* The one wine: the rep's choice, else whatever ranks first. */
  theOne(){ const a=this.get(); if(a.id!=='one') return null; if(a.wine&&SellerMatch.canShort(a.wine)) return a.wine; const f=SellerMatch._ranked({id:'fit'})[0]; return f?f.item.id:null; },
  /* What a bottle earns towards the order: fit and Agency Priority in their shares, then what the aim adds. */
  rank(f,aim=this.get()){ const pri=SellerPriority.of(f.item), share=aim.id==='push'?SellerPriority.PUSH_SHARE:SellerPriority.SHARE, fit=aim.id==='glass'&&f.btg?f.btg.score:f.score, base=fit*(1-share)+pri.score*share; let plus=0, why='';
    if(aim.id==='glass'){ const g=f.fills.find(o=>o.kind==='glass'); if(g){ plus=g.swap?this.GLASS_SWAP:this.POUR; why=g.swap?'A glass swap':'Could pour by the glass'; } }
    if(aim.id==='grow'&&f.house){ const ours=SellerMatch.ours().some(o=>o.wine.id===f.house.id); plus=ours?this.GROW_OURS:this.GROW; why=ours?'A house they buy from us':'A house already on their list'; }
    if(aim.id==='one'&&aim.wine&&f.item.id===aim.wine){ plus=1000; why='The one to place'; }
    if(aim.id==='rebuild'){ const sw=f.fills.find(o=>o.swap||o.kind==='swap'); if(sw){ plus=this.SWAP; why=sw.kind==='glass'?'A glass swap':'A swap on their list'; } }
    if(aim.id!=='one'&&aim.id!=='glass'&&f.btg&&f.btg.score){ plus+=this.GLASS_LEAN*f.btg.score/100; if(!why&&f.btg.score>=SellerMatch.SHOW) why='Could pour by the glass'; }
    return {rank:base+plus,base:Math.round(base),share,priority:pri,plus,why}; },
};
