/* Fit 2.0 (Martin, 5 Dec 2026; docs/seller.md "Fit 2.0"): the restaurant's own list drives the score, not its gaps.
   A bottle is weighed in six components, each out of its weight, and the weights follow the kind of restaurant
   (SellerDNA.kind). Everything here is arithmetic over what the list, the menu and the catalogue say: the same
   bottle at the same restaurant scores the same every time, and every point is a line in the ledger under the
   component it belongs to. Judgement comes in once, from outside: the kind of restaurant (Vinny's read or the rep's
   word) and how each producer is positioned (SellerPosition). The weights are hand-set until results can fit them,
   and the score is never a chance of a sale. */

/* How a producer is positioned, on five steps that run beside the five kinds of restaurant. Three sources, the first
   that has one: the agency's own correction (kept on this device per agency until agencies have accounts), the
   classification written once for the catalogue (data/seller-positions.json, an estimate), then the figures: the
   middle price of the producer's wines in the catalogue open, against the market's cuts. */
const SellerPosition = {
  TIERS:[['volume','Big brand'],['value','Everyday'],['estate','Estate'],['premium','Premium'],['icon','Icon']],
  KEY:'vagency_positions_v1', rev:0, _own:null, _mid:null, _midFor:null, _wr:null,
  label(id){ const t=this.TIERS.find(x=>x[0]===id); return t?t[1]:''; },
  at(id){ return this.TIERS.findIndex(x=>x[0]===id); },
  key(i){ return SellerMatch._norm(i.producer||i.supplier||''); },
  written(){ if(!this._wr){ const src=_loadJSON('data/seller-positions.json')||{}, out={}; Object.entries(src.producers||{}).forEach(([name,t])=>{ if(this.label(t)) out[SellerMatch._norm(name)]=t; }); this._wr=out; } return this._wr; },
  own(){ if(!this._own){ let j=null; try{ j=JSON.parse(SellerDevice.get(this.KEY)||'null'); }catch(e){} this._own=(j&&typeof j==='object'&&j)||{}; } return this._own[SellerAgency.id()]||{}; },
  figured(i){ const data=SellerCatalogue.data(); if(this._midFor!==data){ const by={}; SellerCatalogue.wines().forEach(x=>{ const k=this.key(x); if(x.price) (by[k]=by[k]||[]).push(x.price*750/x.ml); });
      this._mid=Object.fromEntries(Object.entries(by).map(([k,ps])=>{ ps.sort((a,b)=>a-b); return [k,ps[Math.floor(ps.length/2)]]; })); this._midFor=data; }
    const p=this._mid[this.key(i)]||(i.price?i.price*750/i.ml:0), cuts=SellerMarket.get().position||[14,22,45,110]; return this.TIERS[cuts.filter(c=>p>=c).length][0]; },
  of(i){ const k=this.key(i), mine=this.own()[k], wr=this.written()[k], id=this.label(mine)?mine:wr||this.figured(i);
    return {id,at:this.at(id),label:this.label(id),by:this.label(mine)?'agency':wr?'vinny':'figures'}; },
  set(i,id){ this.own(); const a=SellerAgency.id(), all={...this._own}, mine={...(all[a]||{})}; if(this.label(id)) mine[this.key(i)]=id; else delete mine[this.key(i)];
    all[a]=mine; this._own=all; SellerDevice.set(this.KEY,JSON.stringify(all)); this.rev++; try{ SellerShared.changed(a,'position',this.key(i),this.label(id)?id:null); }catch(e){} SellerMatch._tell(); },
};

const SellerFit = {
  PARTS:[['align','List alignment'],['price','Price and profit'],['place','Placement'],['food','Style and food'],['excl','Exclusivity'],['sell','Selling points']],
  /* The weights for each kind of restaurant, in PARTS' order, each row adding to 100. Contemporary is Martin's own. */
  WEIGHTS:{volume:[25,35,20,5,5,10],casual:[28,30,20,8,7,7],modern:[30,25,20,10,10,5],premium:[32,20,20,10,13,5],fine:[33,15,20,10,17,5]},
  ALIGN:{country:0.25,region:0.2,grape:0.2,house:0.15,position:0.2},
  ABOVE:[1,0.85,0.55,0.3,0.3], BELOW:[1,0.6,0.2,0,0],
  SWAP:0.7, GLASS_SWAP:0.65, POUR:0.5, STEP_UP:0.6, GROW:0.6, GROW_OURS:0.75, ADDITION:0.15, ALSO:0.1, DISHES:8, PAIR_FROM:70, PAIR_FULL:95, STEP_X:1.25, OPEN_FULL:18, LAST:1, LAST_PTS:12, THIN:4, THIN_POUR:6, THIN_PTS:6, POUR_MIN:30,
  /* The by-the-glass fit is its own score (Martin, 8 Dec 2026: a prestige cellar can pour a commercial glass list):
     eight parts, weighed by the glass program's own buying strategy, each row adding to 100 and Martin's own figures. */
  BTG_PARTS:[['price','Price and profit'],['strategy','Buying strategy'],['place','Placement'],['food','Food and versatility'],['supply','Supply'],['access','Accessibility'],['excl','Exclusivity'],['sell','Selling points']],
  BTG_WEIGHTS:{value:[35,15,15,10,15,7,0,3],familiar:[30,20,15,10,10,10,2,3],balanced:[25,20,15,15,10,5,5,5],discovery:[20,25,15,15,10,2,8,5],premium:[15,30,15,10,5,2,13,10]},
  /* How a producer's positioning sits with each glass strategy, by SellerPosition's five steps. */
  AFF_VALUE:[1,0.9,0.5,0.15,0], AFF_PREMIUM:[0,0.15,0.5,0.9,1], REPLACE:0.55, REPLACE_LESS:0.15, REPLACE_ALIKE:0.15, POUR_NEW:0.35, STOCK_FULL:12, VERSATILE:12, MARGIN_FROM:0.6, MARGIN_SPAN:0.25,
  /* Their own pours set where a glass of ours can land (Martin, 8 Dec 2026): the volume is at the low end, so a glass
     scores best there and less the higher it sits; it may push a little past their most expensive pour (GLASS_STRETCH) and
     no further, and one in the top of their range (GLASS_TOP) or the stretch is never the pour to lead with. */
  GLASS_STRETCH:1, GLASS_TOP:0.75,
  /* Martin, 18 Dec 2026: a glass never goes past their most expensive glass on the list, so the stretch is gone (it was
     1.15) and a bottle that would pour higher is offered by the bottle only. */
  REGION_FULL:4, REGION_CORE:0.34, REGION_PTS:8,
  /* A pour runs every night, so a wine is a glass pour only with POUR_MIN cases behind it, in the warehouse and on the
     way together (Martin, 10 Dec 2026: "a minimum availability of 30 cases should be set to start"). A price list
     with no stock figures (`unknown`) is neither held back nor counted for. */
  /* Two pours of one style side by side is not a glass list (Martin, 10 Dec 2026, on a Cava set beside their Cava):
     where they already pour the same style, ours can only go in its place. The style is the grape for a still wine,
     and for a sparkling wine its named kind (Cava, Prosecco, Champagne…) or else its region. */
  FIZZ:[[/\bcava\b/,'Cava'],[/prosecco|valdobbiadene|\bglera\b/,'Prosecco'],[/champagne/,'Champagne'],[/cr[eé]mant/,'Crémant'],[/franciacorta/,'Franciacorta'],[/p[eé]t[- ]?nat|ancestral/,'pét-nat'],[/\bcap classique\b/,'Cap Classique'],[/\bsekt\b/,'Sekt']],
  styleOf(sh){ if(sh.kind==='sparkling'){ const t=String(sh.text||'')+' '+String(sh.label||''), n=(this.FIZZ.find(([re])=>re.test(t.toLowerCase()))||[])[1]; if(n) return {key:'fizz:'+n,word:n}; if(sh.region==='Penedès') return {key:'fizz:Cava',word:'Cava'}; if(sh.region==='Champagne') return {key:'fizz:Champagne',word:'Champagne'}; return sh.region?{key:'fizz@'+sh.region,word:`sparkling from ${sh.region}`}:null; }
    return sh.said?{key:sh.kind+':'+sh.said,word:sh.said}:null; },
  /* Their pours of the same kind and style as this bottle. */
  /* A visit to a list being rebuilt (Martin, 11 Dec 2026: rewriting for spring, say) is the one time a same-style pour
     may go beside theirs: the rep is there to swap as much as they can, so the same-style rule is set aside. */
  /* The cost sums for one bottle: what a glass and a bottle cost them as a share of the menu price before tax, against
     the usual range for this kind of list (SellerDNA.COST), and a bottle against the glasses it pours. */
  cost(f){ const L=f.landing||{}, i=f.item, t=(SellerMarket.get().menuTax||{}).rate||0, net=x=>x/(1+t), n=SellerMarket.glasses(), C=SellerDNA.cost(), std=i.ml===750||!i.ml;
    const bottle=L.bottle&&i.price?Math.round(100*i.price/net(L.bottle)):null, glass=L.glass&&i.price&&std?Math.round(100*(i.price/n)/net(L.glass)):null;
    const tone=(v,r)=>v==null?null:v<r[0]?'under':v>r[1]?'over':'in';
    const vs=L.glass&&L.bottle&&std?L.bottle/(L.glass*n):null;
    return {bottle,glass,ranges:C,bottleTone:tone(bottle,C.bottle),glassTone:tone(glass,C.glass),vs,vsWord:vs==null?null:vs<0.85?'a bottle well under the glasses it pours: more than a slim margin':vs<0.98?'a bottle a little under the glasses it pours, as it should be':vs<=1.02?'a bottle the same as the glasses it pours, so a guest gains nothing by ordering the bottle':'priced as they price the rest, a bottle comes to more than the glasses it pours; a bottle a little under them gives a guest a reason to order it'}; },
  rebuild(){ return typeof SellerAim!=='undefined'&&SellerAim.get().id==='rebuild'; },
  alike(sh){ const me=this.styleOf(sh); if(!me) return []; return SellerDNA.pours().list.filter(x=>x.sh.kind===sh.kind&&(this.styleOf(x.sh)||{}).key===me.key); },
  /* How near two wines' places are, for a swap: 1 the same region, 0.7 the same country, 0.4 the same side of the Old
     and New World, null too far to keep the list as it was built (Martin, 18 Dec 2026). */
  placeNear(a,b){ if(a.region&&b.region&&a.region===b.region) return 1; if(a.country&&b.country&&a.country===b.country) return 0.7;
    const old=c=>SellerMatch.OLD.includes(c); return a.country&&b.country&&old(a.country)===old(b.country)?0.4:null; },
  available(i){ const sup=SellerCatalogue.supply(i), s=i.stock||{}, way=(s.transit||[]).reduce((a,x)=>a+x.qty,0); return sup.k==='unknown'?null:(s.warehouse>0?s.warehouse:0)+way; },
  kind(){ return SellerDNA.kind(); },
  /* The bottle list's weights: the profile's own row, or two rows blended where the list sits between two profiles. */
  weights(){ const ids=SellerDNA.KINDS.map(k=>k[0]); return SellerDNA.blend(this.WEIGHTS,ids,SellerDNA.profile().mix); },
  btgWeights(B){ return SellerDNA.blend(this.BTG_WEIGHTS,SellerDNA.BTG.map(k=>k[0]),B.mix); },
  /* What their list is made of, counted once a prospect: wines by country, region and lead grape, and what a bottle earns them. */
  stats(){ const M=SellerMatch; if(this._s&&this._sFor===TeamData.get()&&this._sCat===SellerCatalogue.data()) return this._s; const c={}, r={}, g={}, inc=(o,k)=>{ if(k) o[k]=(o[k]||0)+1; };
    const gs={}; M.list().forEach(w=>{ const s=M.shape(w); inc(c,s.country); inc(r,s.region); inc(g,s.lead); inc(gs,s.said+'|'+s.kind); });
    const top=o=>Math.max(1,...Object.values(o)), ms=M._points().map(p=>M._m(p.w.bottle)-p.cost).filter(x=>x>0).sort((a,b)=>a-b);
    this._s={n:M.list().length,c,r,g,gs,topC:top(c),topR:top(r),topG:top(g),margin:ms.length>=3?ms[Math.floor(ms.length/2)]:0}; this._sFor=TeamData.get(); this._sCat=SellerCatalogue.data(); return this._s; },
  _q(xs,p){ return xs.length?xs[Math.min(xs.length-1,Math.floor(xs.length*p))]:0; },
  fit(i){ const M=SellerMatch, out=M.ruledOut(i), sh=M.shape(i), L=M.landing(i), $=n=>TeamData.money(Math.round(n)), nick=w=>TeamData.nick(w);
    if(out) return {item:i,out,score:0,reasons:[],fills:[],landing:L,shape:sh,suits:[]};
    const W=this.weights(), parts=this.PARTS.map(([id,label],k)=>({id,label,max:W[k],pts:0,lines:[]})), P=Object.fromEntries(parts.map(p=>[p.id,p])), fills=[], S=this.stats();
    const shared=[], add=(part,share,v,text,basis,o)=>{ const p=P[part]; p.lines.push({pts:Math.round(p.max*share*Math.max(0,Math.min(1,v))),text,basis,part:p.label,note:o&&o.note||undefined}); if(o&&o.kind) fills.push(o); if(part==='excl'||part==='sell') shared.push({part,share,v,text,basis}); };
    const sweet=['sweet','fortified'].includes(sh.kind), std=i.ml===750, low=s=>String(s||'').toLowerCase(), plural=(n,w)=>`${n} ${w}${n===1?'':'s'}`;

    // 1. List alignment: how much this bottle looks like what the buyer already buys.
    const A=this.ALIGN, rel=(n,top)=>n?0.25+0.75*Math.sqrt(n/top):0, nc=S.c[sh.country]||0, nr=S.r[sh.region]||0, ng=S.g[sh.lead]||0;
    if(sh.country) add('align',A.country,rel(nc,S.topC),nc?`${plural(nc,'wine')} on their list ${nc===1?'is':'are'} from ${sh.country}`:`Nothing on their list is from ${sh.country}`,'list');
    if(sh.region) add('align',A.region,rel(nr,S.topR),nr?`${plural(nr,'wine')} from ${sh.region}`:`No ${sh.region} on their list`,'list');
    // Points follow the grape; the words follow how the bottle is sold, so an Alsace-style Pinot Gris on their list is
    // never counted to the buyer as a Pinot Grigio (the placement line beside it says there is none).
    if(sh.lead){ const alt=sh.said==='Pinot Grigio'?'Pinot Gris':sh.said==='Pinot Gris'?'Pinot Grigio':null, same=S.gs[sh.said+'|'+sh.kind]||0, other=alt?S.gs[alt+'|'+sh.kind]||0:0;
      add('align',A.grape,rel(ng,S.topG),same?`${plural(same,sh.kind==='white'||sh.kind==='red'||sh.kind==='rosé'?sh.kind+' wine':'wine')} led by ${sh.said}`:other?`${other} ${alt} on their list`:ng?`${plural(ng,'wine')} of the same grape`:`No ${sh.said} on their list`,'list',
        // A consideration the rep should have before the buyer raises it (Carey, 10 Dec 2026): shown as "Note:" under the line.
        !same&&other?{note:`${alt} is the same grape as ${sh.said}, made ${sh.said==='Pinot Grigio'?'richer and rounder':'lighter and crisper'}: not what a guest asking for ${sh.said} expects.`}:!same&&ng?{note:`Their ${sh.said} is made in another style (${[...new Set(M.list().map(w=>M.shape(w)).filter(x=>x.lead===sh.lead&&x.kind!==sh.kind).map(x=>x.kind))].join(', ')||'another colour'}), so it isn't the same wine on the list.`}:undefined); }
    const house=M.houseOn(i), mine=house&&M.ours().find(o=>o.wine.id===house.id);
    if(house) add('align',A.house,1,`Same house as ${TeamData.short(house)}, already on their list`,'list',{k:'house:'+M._tokens(i.producer)[0],kind:'house',pts:mine?16:12,tag:'Relationship',wine:house,title:`${i.supplier||i.producer} is already on the list`});
    const pos=SellerPosition.of(i), K=this.kind(), ka=SellerDNA.KINDS.findIndex(k=>k[0]===K.id), d=pos.at-ka, pv=d>=0?this.ABOVE[d]:this.BELOW[-d];
    add('align',A.position,pv,`${M._a(pos.label)} ${low(pos.label)} producer${Math.abs(d)<=1?', in step with':' on'} a ${low(K.label)} list`,'estimate');

    // 2. Price and profit: where it lands among their bottles, the glass that goes with it, and what a bottle earns them.
    const {gls,gmin,gmax,p90}=M._listStats(), lane=(L.lane.length>=6?L.lane.map(y=>y.p):M.list().map(w=>M._m(w.bottle)).filter(Boolean).sort((a,b)=>a-b)), q1=this._q(lane,0.25), q3=this._q(lane,0.75), col=L.lane.length>=6?low(sh.colour)+' bottles':'bottles';
    const RS=SellerDNA.reserve(), pours=gls.length>0&&std&&!sweet, sh1=sweet?0.75:0.65, sh3=sweet?0.25:0.35, at=L.per750;
    if(sweet) add('price',sh1,0.8,'Sold by the small pour, so the bottle ladder does not apply','list');
    else if(RS.on&&at>=RS.from) add('price',sh1,0.8,`Lands at ${$(L.bottle)}, on their reserve list (from ${$(RS.from)}), with the bottles kept for the guests who want them`,'estimate');
    else if(p90&&at>p90) add('price',sh1,0.15,`Lands at ${$(L.bottle)}, above nine in ten of their bottles, a price few guests reach`,'estimate');
    else if(at>=q1&&at<=q3) add('price',sh1,1,`Lands at ${$(L.bottle)}, where half their ${col} sit (${$(q1)} to ${$(q3)})`,'estimate');
    else add('price',sh1,at<q1?0.55:0.4,`Lands at ${$(L.bottle)}, in the ${at<q1?'lower':'upper'} quarter of their ${col}`,'estimate');
    const earn=(L.bottle-i.price)*(std?1:750/i.ml);
    if(L.lifted) add('price',sh3,1,`Earns ${L.x.toFixed(1)}× at their entry price; their usual is ${L.usualX.toFixed(1)}×`,'estimate');
    else if(S.margin) add('price',sh3,Math.max(0.3,Math.min(1,0.6*earn/S.margin)),`Earns them about ${$(earn)} a bottle; their middle bottle earns ${$(S.margin)}`,'estimate');
    else add('price',sh3,0.7,`Earns them about ${$(earn)} a bottle at ${L.x.toFixed(1)}×`,'estimate');

    // 3. Placement or replacement: a gap, a swap, a glass substitution, a step up, or more of a house they buy.
    // Carrying the style already never counts against a bottle here: it makes it a swap.
    const cands=[], gcands=[], opens=M.openings(), cand=(v,text,basis,o)=>cands.push({v,text,basis,o}), gcand=(v,text,basis,o)=>(pours?gcands:cands).push({v,text,basis,o});
    opens.forEach(o=>{ const full=Math.min(1,o.pts/this.OPEN_FULL);
      if(o.kind==='ladder'&&std&&sh.colour===o.colour&&L.bottle>o.lo*1.08&&L.bottle<o.hi*0.92){ const mid=L.lane.length?L.lane[Math.floor(L.lane.length/2)].p:0; cand(full*(mid&&L.bottle>mid?Math.max(M.GAP_MIN,mid/L.bottle):1),o.title,'estimate',o); }
      if(o.kind==='call'&&o.call.t(sh)&&(std||sweet)){ if(!o.under) cand(full,o.title,'sheet',o); else if(L.bottle<o.under*0.85) cand(full,o.title,'estimate',o); }
      if(o.kind==='glass'&&o.t(sh)&&(std||sweet)&&!(pours&&!this.rebuild()&&this.alike(sh).length)){ const g=sweet?null:L.glass; if(sweet||(g<=o.room&&g>=o.floor*0.9)) gcand(full,o.title,sweet?'sheet':'estimate',o); }
      if(o.kind==='dish'&&o.t(sh)) cand(full,o.title,'sheet',o);
      if(o.kind==='mix'&&std&&sh.country===o.country&&sh.region===o.region&&sh.colour===o.colour) cand(full,o.title,'sheet',o);
      if(o.kind==='format'&&i.ml>=1500) cand(full,o.title,'sheet',o); });
    const glassy=()=>gcands.some(c=>c.o&&c.o.kind==='glass'); let near=null;
    const twins=pours&&!this.rebuild()?this.alike(sh):[], tw=twins.length?new Set(twins.map(x=>x.w.id)):null, me=twins.length?this.styleOf(sh):null; let twinLine=null;
    if(pours&&!glassy()){ // a glass substitution: one of their pours of the same grape (or named sparkling) from a place like it
      // A swap keeps the list as whoever built it meant it (Martin, 18 Dec 2026): the same varietal, ideally from the same
      // place, perhaps better known and of higher quality, never a Pinot Grigio for their Chardonnay. Where they pour
      // nothing of this grape it is an addition, never a swap. Closest place first, then the better-placed producer.
      const like=this.rebuild()?this.alike(sh):twins;
      near=like.map(x=>{ const s=x.sh, g=x.g, pl=this.placeNear(sh,s); if(!g||pl==null||L.glass>g*1.05||L.glass<gmin*0.9) return null; return {w:x.w,g,gap:0,place:pl}; }).filter(Boolean)
        .sort((a,b)=>b.place-a.place||b.g-a.g)[0]||null;
      if(near&&tw) twinLine=`They already pour ${nick(near.w)}, the same style (${me.word})${near.place<1?` from ${near.place>=0.7?'elsewhere in '+(M.shape(near.w).country||'the same country'):'another country'}`:''}: ours goes in its place, never beside it`;
      else if(tw){ const t=[...twins].sort((a,b)=>a.g-b.g)[0], dear=L.glass>t.g*1.05, far=this.placeNear(sh,t.sh)==null; twinLine=`They already pour ${nick(t.w)} (${$(t.g)} a glass), the same style (${me.word}): ours could only take its place, ${dear?`and at about ${$(L.glass)} a glass it costs more`:far?'and it comes from too far from theirs to keep the list as it is':'and the two are too far apart'}`; }
      if(near) gcand(this.REPLACE+(L.glass<near.g?this.REPLACE_LESS:0)+this.REPLACE_ALIKE*near.place,`A replacement for ${nick(near.w)} (${$(near.g)} a glass)${SellerDNA.purposeOf(near.w)?', their '+SellerDNA.PURPOSES[SellerDNA.purposeOf(near.w)]:''}`,'estimate',{k:'swap:glass:'+near.w.id,kind:'glass',swap:true,pour:true,pts:16,tag:'Glass swap',wine:near.w,title:`A glass swap for ${nick(near.w)}`});
      else if(!tw&&L.glass>=gmin*0.9&&L.glass<=gmax) gcand(this.POUR_NEW,`Could pour by the glass at about ${$(L.glass)}`,'estimate',{k:'pour:'+sh.kind+':'+sh.colour,kind:'glass',pour:true,pts:M.POUR_PTS,tag:'By the glass',title:`${sh.colour||'A wine'} by the glass at about ${$(L.glass)}`}); }
    const same=M.list().filter(w=>{ const s=M.shape(w); return s.kind===sh.kind&&sh.lead&&s.lead===sh.lead&&(s.region&&sh.region?s.region===sh.region:s.country===sh.country); }).map(w=>({w,p:M._m(w.bottle)})).filter(x=>x.p&&(!house||x.w.id!==house.id));
    const swap=std?same.filter(x=>Math.abs(x.p-L.bottle)/L.bottle<=M.DUP_NEAR).sort((a,b)=>Math.abs(a.p-L.bottle)-Math.abs(b.p-L.bottle))[0]:null;
    if(swap) cand(this.SWAP+(L.bottle<=swap.p?0.05:0),`A swap for ${nick(swap.w)} (${$(swap.p)}): the same grape and place at about ${$(L.bottle)}`,'list',{k:'swap:'+swap.w.id,kind:'swap',swap:true,pts:14,tag:'Swap',wine:swap.w,title:`A swap for ${nick(swap.w)}`});
    if(house){ const hp=M._m(house.bottle), up=std&&hp&&M.shape(house).colour===sh.colour&&L.bottle>=hp*this.STEP_X;
      if(up) cand(this.STEP_UP,`A step up from ${nick(house)} (${$(hp)}), the same house`,'list'); cand(mine?this.GROW_OURS:this.GROW,mine?'They already buy this house from us: room to grow':'A house they already list: more of what works','list'); }
    cands.sort((a,b)=>b.v-a.v);
    if(!cands.length) add('place',1,this.ADDITION,'No gap or swap: it would go on as an addition','list');
    else { let left=1; cands.forEach((c,k)=>{ const v=Math.min(left,k?this.ALSO:c.v); left-=v; add('place',1,v,c.text,c.basis,c.o); }); }
    const order=o=>o.kind==='house'?2:o.swap?1:0; fills.sort((a,b)=>order(a)-order(b));

    // 4. Style and food: the dishes it would be poured with.
    const suits=M.suits(i), savoury=suits.filter(s=>!s.rule), ruled=suits.filter(s=>s.rule);
    // How many dishes it is a good pour for, a dish counted by how good the pair is (SellerPair's score): nothing at PAIR_FROM,
    // in full at PAIR_FULL. The rules pass many dishes, and counting each in full lifted most of a list to Worth showing.
    const dishes=savoury.reduce((a,s)=>a+(s.pair==null?1:Math.max(0,Math.min(1,(s.pair-this.PAIR_FROM)/(this.PAIR_FULL-this.PAIR_FROM)))),0);
    if(ruled.length) add('food',1,1,`A ${sh.kind==='fortified'?'fortified':'sweet'} pour for ${ruled.slice(0,2).map(s=>s.dish.name).join(' and ')}`,'estimate');
    else if(savoury.length) add('food',1,Math.min(1,dishes/this.DISHES),`${savoury.length} dish${savoury.length===1?'':'es'} on the menu`,'estimate');
    else add('food',1,0,sh.style?'No dish on the menu it is the natural pour for':'No style figures to set beside the menu','estimate');

    // 5. Exclusivity: whether a guest can buy it at the shops. Where the market has no retail list to check, a middling mark.
    const R=SellerMarket.retail();
    if(!R) add('excl',1,0.7,'Sold through the trade','sheet');
    else if(R.codes.includes(i.listing)) add('excl',1,0.1,`On ${R.label}: on the shelf at the shops`,'sheet');
    else if((R.limited||[]).includes(i.listing)) add('excl',1,0.5,`In the shops in limited releases (${i.listingLabel||i.listing})`,'sheet');
    else add('excl',1,1,`Not on the shop shelves${i.listingLabel?` (${i.listingLabel})`:''}`,'sheet');

    // 6. Selling points: what the rep has to tell from the sheet.
    const N=i.notes||{};
    if((i.certs||[]).length) add('sell',0.4,1,`Certified ${i.certs.join(', ').toLowerCase()}`,'sheet');
    { const cl=M.classed(i); if(cl) add('sell',cl.top?0.3:0.2,1,`${cl.label}${cl.place&&cl.place.toLowerCase()!==cl.label.toLowerCase()?' '+cl.place:''}: ${cl.what}`,'sheet'); const st=M.step(i); if(st) add('sell',st.high?0.3:0.2,1,`${st.label}: ${st.what}`,'sheet'); }
    // A story is words the rep can tell, and the line carries them (`more`), so the score never points at a story
    // that isn't shown (Carey, 5 Dec 2026). A house field that is only the producer's name is not one.
    { const story=M.story(i);
      { const ac=typeof SellerAcclaim!=='undefined'?SellerAcclaim.best(i):null; if(ac) add('sell',0.3,1,SellerAcclaim.line(ac),ac.basis==='sheet'?'sheet':'web'); }
      if(story.length){ const names=story.map(x=>x.h.toLowerCase()); add('sell',0.3,1,`A story to tell: ${names.length>1?names.slice(0,-1).join(', ')+' and '+names[names.length-1]:names[0]}`,'sheet'); P.sell.lines[P.sell.lines.length-1].more=story; shared[shared.length-1].more=story; } }
    if(N.taste) add('sell',0.3,1,"The producer's own tasting note",'sheet');
    if(!P.sell.lines.length) add('sell',1,0,'The sheet gives little to tell beyond the label','sheet');

    parts.forEach(p=>{ p.pts=Math.min(p.max,p.lines.reduce((a,l)=>a+l.pts,0)); p.lines.sort((a,b)=>b.pts-a.pts); });
    // Supply stays outside the six until Agency Priority takes it: it only ever counts against.
    const sup=SellerCatalogue.supply(i), minus=[], way=((i.stock||{}).transit||[]).reduce((a,x)=>a+x.qty,0), more=way>0?`, ${way} more on the way`:'';
    // A listing needs cases behind it (Martin): a last case can't carry a placement.
    if(sup.k==='now'&&sup.n<=this.LAST) minus.push({pts:way>0?-this.THIN_PTS:-this.LAST_PTS,text:`Only ${sup.n} case${sup.n===1?'':'s'} ${sup.where}${more}: not enough to list on`,basis:'sheet',part:'Supply'});
    else if(sup.k==='now'&&sup.n<this.THIN) minus.push({pts:-this.THIN_PTS,text:`Only ${sup.n} cases ${sup.where}${more}`,basis:'sheet',part:'Supply'});
    else if(sup.k==='store') minus.push({pts:-2,text:'In the shops only: nothing in the warehouse',basis:'sheet',part:'Supply'}); else if(sup.k!=='now'&&sup.k!=='transit'&&sup.k!=='unknown') minus.push({pts:-8,text:sup.line,basis:'sheet',part:'Supply'});
    // A region they already carry several of, at the side of their list, likely has all it needs (Martin, 18 Dec 2026: "if a
    // list has 4 wines from Niagara, it is likely that they will not want any more"). A swap within it is still welcome,
    // and a region that is the heart of the list (REGION_CORE of its wines or more) is depth they buy for, not a limit.
    const full=sh.region&&nr>=this.REGION_FULL&&nr/Math.max(1,M.list().length)<this.REGION_CORE?`Their list already has ${nr} wines from ${sh.region}: they may want no more from there`:null;
    if(full&&!fills.some(o=>o.swap)) minus.push({pts:-this.REGION_PTS,text:full,basis:'list',part:'Placement'});
    const clamp=x=>Math.max(0,Math.min(99,x)), last=sup.k==='now'&&sup.n<=this.LAST&&!way;
    let list=clamp(parts.reduce((a,p)=>a+p.pts,0)+minus.reduce((a,l)=>a+l.pts,0));
    if(last&&list>=M.LEAD){ minus.push({pts:M.LEAD-1-list,text:'Too little stock to lead with',basis:'sheet',part:'Supply'}); list=M.LEAD-1; }

    // By the glass, scored on its own: what a pour earns them, whether it is the kind of wine this glass program buys,
    // the pour of theirs it would replace, the menu, the stock behind it, and whether a guest orders it without help.
    // Carrying a wine like it is never held against it: a competitive replacement is the opening.
    let btg=null, noGlass=null; const B=pours?SellerDNA.btg():null, PL0=B?SellerDNA.pours():null, same0=PL0?PL0.list.filter(x=>x.sh.colour===sh.colour&&x.sh.kind===sh.kind).map(x=>x.g).sort((a,b)=>a-b):[];
    // The ceiling is their most expensive pour of this kind (of any kind, where they pour fewer than two of it), and a little over.
    const gtop=same0.length>=2?same0[same0.length-1]:gmax, gceil=gtop*this.GLASS_STRETCH;
    const avail=this.available(i);
    if(B&&avail!=null&&avail<this.POUR_MIN) noGlass={stock:avail,min:this.POUR_MIN};
    else if(B&&!sweet&&L.glass>gceil) noGlass={glass:L.glass,top:gtop,kind:same0.length>=2?low(sh.kind==='sparkling'?'sparkling':sh.colour||''):''};
    if(B&&!noGlass){ const GW=this.btgWeights(B), gp=this.BTG_PARTS.map(([id,label],k)=>({id,label,max:GW[k],pts:0,lines:[]})), G=Object.fromEntries(gp.map(p=>[p.id,p])), gfills=[], PL=SellerDNA.pours();
      const gadd=(part,share,v,text,basis,o)=>{ const p=G[part]; p.lines.push({pts:Math.round(p.max*share*Math.max(0,Math.min(1,v))),text,basis,part:p.label,note:o&&o.note||undefined}); if(o&&o.kind) gfills.push(o); };
      const g=L.glass, n=SellerMarket.glasses(), per=i.price/n, gpg=g-per, margin=g?gpg/g:0, same=PL.list.filter(x=>x.sh.colour===sh.colour&&x.sh.kind===sh.kind).map(x=>x.g).sort((a,b)=>a-b);
      const lo=same.length?same[0]:gmin, hi=same.length?same[same.length-1]:gmax, mid=same.length?this._q(same,0.5):PL.mid, whose=same.length?`their ${low(sh.kind==='sparkling'?'sparkling':sh.colour||'')} pours`.replace('  ',' '):'their pours';
      // Where the glass sits in their own range: 0 at their cheapest pour, 1 at their most expensive. The low end is where the volume is.
      const gt=sweet?0:gtop>lo?(g-lo)/(gtop-lo):g>gtop?1.01:0, where=gt<=0.34?'at the low end of':gt<=0.67?'in the middle of':'at the top end of';
      if(sweet) gadd('price',0.45,0.7,`Pours at about ${$(g)} a glass`,'estimate');
      else if(g<lo) gadd('price',0.45,0.9,`About ${$(g)} a glass, under their cheapest ${same.length?whose.replace(/^their /,'').replace(/s$/,''):'pour'} (${$(lo)}): priced for volume`,'estimate');
      else if(gtop<=lo&&g<=gtop) gadd('price',0.45,1,`About ${$(g)} a glass, the price of ${same.length===1?'the one '+whose.replace(/^their /,'').replace(/s$/,'')+' they have':whose}`,'estimate');
      else if(g<=gtop) gadd('price',0.45,1-0.7*gt,`About ${$(g)} a glass, ${where} ${whose} (${$(lo)} to ${$(gtop)})${gt<=0.34?', where the volume is':''}`,'estimate');
      else gadd('price',0.45,0.15,`About ${$(g)} a glass, a little above their most expensive ${same.length>=2?whose.replace(/^their /,'').replace(/s$/,''):'pour'} (${$(gtop)}): a stretch for them`,'estimate');
      gadd('price',0.3,(margin-this.MARGIN_FROM)/this.MARGIN_SPAN,`About ${$(gpg)} gross profit a glass (${Math.round(margin*100)}%), ${$(gpg*n)} a bottle`,'estimate');
      if(near&&g<near.g) gadd('price',0.25,1,`Poured at their ${$(near.g)} it earns ${$(near.g-g)} more a glass with no change to the menu`,'estimate');
      else if(near) gadd('price',0.25,0.7,'Sits at the price of the pour it would replace','estimate');
      else gadd('price',0.25,0.5,'No like-for-like pour of theirs to set its profit beside','estimate');
      const fam=SellerDNA.familiar(i), pa=Math.max(0,Math.min(4,pos.at)), aff=[this.AFF_VALUE[pa],fam?1:0.25,0.3+0.7*Math.min(1,dishes/this.VERSATILE),(fam?0.2:1)*(pa>=2?1:0.6),this.AFF_PREMIUM[pa]], al=B.mix.reduce((a,v,j)=>a+v*aff[j],0);
      gadd('strategy',0.5,al,`${fam?'A name guests know':'One to hand-sell'} from ${low(M._a(pos.label))} ${low(pos.label)} producer: ${al>=0.65?'in step with':al>=0.4?'partly in step with':'out of step with'} a ${low(SellerDNA.short(B.label))} glass program`,'estimate');
      const ng2=sh.lead?PL.list.filter(x=>x.sh.said===sh.said).length:0, nc2=sh.country?PL.list.filter(x=>x.sh.country===sh.country).length:0;
      gadd('strategy',0.25,ng2?1:nc2?0.6:0.2,ng2?`${plural(ng2,'pour')} of theirs ${ng2===1?'is':'are'} led by ${sh.said}`:nc2?`${plural(nc2,'pour')} of theirs ${nc2===1?'is':'are'} from ${sh.country}`:'Nothing like it among their pours','list');
      if(mine) gadd('strategy',0.25,1,'They already buy this house from us: one order, one rep','list'); else if(house) gadd('strategy',0.25,0.7,'A house already on their list','list');
      gcands.sort((a,b)=>b.v-a.v);
      if(!gcands.length) gadd('place',1,twinLine?0:0.1,twinLine||'No pour of theirs it would replace or sit beside at this price','list');
      else { let left=1; gcands.forEach((c,k)=>{ const v=Math.min(left,k?this.ALSO:c.v); left-=v; gadd('place',1,v,c.text,c.basis,k||!twinLine?c.o:{...c.o,note:twinLine}); }); }
      gadd('food',1,Math.min(1,dishes/this.VERSATILE),savoury.length?`Pours with ${savoury.length} dish${savoury.length===1?'':'es'} on the menu`:'No dish on the menu it is the natural pour for','estimate');
      const thin=sup.k==='now'&&sup.n<this.THIN_POUR, sv=sup.k==='now'?(sup.n>=this.STOCK_FULL?1:!thin?0.7:sup.n>this.LAST?0.3:0):sup.k==='transit'?0.5:sup.k==='unknown'?0.7:0.1;
      gadd('supply',1,sv,`${sup.line}${more}${thin?': thin for a pour that runs every night':''}`,'sheet');
      gadd('access',1,fam?1:0.2,fam?`${sh.said||i.name}: a name guests order without help`:`${sh.said||'This wine'} needs a hand-sell`,'estimate');
      shared.forEach(x=>{ gadd(x.part,x.share,x.v,x.text,x.basis); if(x.more){ const L=G[x.part].lines; L[L.length-1].more=x.more; } });
      gp.forEach(p=>{ p.pts=Math.min(p.max,p.lines.reduce((a,l)=>a+l.pts,0)); p.lines.sort((a,b)=>b.pts-a.pts); });
      const gminus=[]; if(full&&!near) gminus.push({pts:-this.REGION_PTS,text:full,basis:'list',part:'Placement'}); let gs=clamp(gp.reduce((a,p)=>a+p.pts,0)+gminus.reduce((a,l)=>a+l.pts,0));
      if(last&&gs>=M.LEAD){ gminus.push({pts:M.LEAD-1-gs,text:'Too little stock to lead with',basis:'sheet',part:'Supply'}); gs=M.LEAD-1; }
      if(!sweet&&gt>this.GLASS_TOP&&gs>=M.LEAD){ gminus.push({pts:M.LEAD-1-gs,text:`Not the pour to lead with: at ${$(g)} it sits at the top of what they pour, and the volume is lower down`,basis:'estimate',part:'Price and profit'}); gs=M.LEAD-1; }
      btg={score:gs,word:M.word(gs),parts:gp,minus:gminus,strategy:B,thin,replaces:near?near.w:null,sums:{cost:i.price,glass:g,glasses:n,size:SellerMarket.glass().label,per,profit:gpg,bottle:gpg*n,margin,first:i.price?g/i.price:0,theirs:near?near.g:null}};
      gfills.forEach(o=>fills.push(o)); fills.sort((a,b)=>order(a)-order(b)); }
    // What the shortlist goes by is the better of the two: a bottle earns its place on the list or in the glass.
    const score=Math.max(list,btg?btg.score:0), lead=btg&&btg.score>list?btg:null;
    const reasons=[...(lead?lead.parts:parts).flatMap(p=>p.lines),...(lead?lead.minus:minus)].filter(r=>r.pts!==0).sort((a,b)=>b.pts-a.pts);
    return {item:i,out:null,score,list,btg,by:lead?'glass':'list',word:M.word(score),reasons,fills,landing:L,shape:sh,suits,supply:sup,house,v2:true,noGlass,parts,minus,position:pos,kind:K,profile:SellerDNA.profile()}; },
};
