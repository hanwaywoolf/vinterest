/* The restaurant's DNA: what its list and menu say about how it buys, read before any bottle is scored (Martin,
   5 Dec 2026: the list drives the pitch, not its gaps). Everything in read() is counted from the list and menu as
   printed, with no call. What takes judgement (how its producers are positioned, what it is likely to buy and not) is
   Vinny's read, one call when the rep asks, kept with the prospect. The kind of restaurant sets the weights of the next fit (SellerFit); nothing else here moves a score. */
const SellerDNA = {
  PURPOSE:'seller_dna', AGED:8, DEEP:3, TOP:5,
  /* The bottle list's buying profile (Martin, 8 Dec 2026: how the program buys, not what kind of restaurant it is; a
     casual place can run an exceptional list). The ids are the earlier kinds', so a kept pick or read still stands. */
  KINDS:[['volume','Value & Volume Driven'],['casual','Consumer Led'],['modern','Balanced & Curated'],['premium','Quality & Discovery Driven'],['fine','Prestige & Exclusivity Driven']],
  CUTS:[15,30,50,70], CENTRES:[7.5,22.5,40,60,85],
  /* The by-the-glass program has its own five strategies, read from the pours alone, and a program can sit across several. */
  BTG:[['value','Value & Volume Driven'],['familiar','Familiarity & Accessibility Driven'],['balanced','Balanced & Versatility Driven'],['discovery','Discovery & Differentiation Driven'],['premium','Premium & Experience Driven']],
  /* What each pour is there to do (Martin's purposes), in words for a line. */
  PURPOSES:{house:'house pour',core:'core varietal',discovery:'discovery wine',premium:'premium pour',sparkling:'sparkling pour'},
  /* Grapes and names a guest orders without help. Hand-set. */
  FAMILIAR:/\b(chardonnay|sauvignon blanc|pinot gri[gs]i?o?|pinot noir|cabernet sauvignon|merlot|malbec|shiraz|syrah|riesling|zinfandel|tempranillo|sangiovese|prosecco|champagne|cava|chablis|sancerre|rioja|chianti|bordeaux|c[oô]tes du rh[oô]ne|ros[eé]|moscato|gamay|beaujolais|pinot blanc|chenin blanc)\b/i,
  PREMIUM_X:1.4, SECOND:0.7,
  MAINS:/\b(mains?|entr[eé]es?|plats?|secondi|grill|large|to share|steaks?|from the)\b/i,
  _q(xs,p){ return xs.length?xs[Math.min(xs.length-1,Math.floor(xs.length*p))]:0; },
  _c(x){ return Math.max(0,Math.min(1,x)); },
  _top(counts,total,n){ return Object.entries(counts).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,n||this.TOP).map(([name,k])=>({name,n:k,share:total?k/total:0})); },
  read(){ if(this._r&&SellerMatch._same(this._for)) return this._r;
    const M=SellerMatch, m=x=>M._m(x), ws=M.list(), n=ws.length, year=new Date().getFullYear(), inc=(o,k)=>{ if(k) o[k]=(o[k]||0)+1; };
    const bottles=ws.map(w=>m(w.bottle)).filter(Boolean).sort((a,b)=>a-b), gl=ws.filter(TeamData.byGlass), gls=gl.map(w=>m(w.glass)).filter(Boolean).sort((a,b)=>a-b);
    const colour={}, country={}, region={}, grape={}, house={}, names={}; let old=0, placed=0;
    ws.forEach(w=>{ const sh=M.shape(w); inc(colour,sh.colour); if(w.country){ inc(country,w.country); placed++; if(M.OLD.includes(w.country)) old++; } inc(region,sh.region); inc(grape,sh.lead);
      const h=M._norm(w.producer); if(h){ inc(house,h); names[h]=names[h]||w.producer; } });
    const dated=ws.map(w=>parseInt(w.vintage,10)).filter(v=>v>1900&&v<=year), aged=dated.filter(v=>year-v>=this.AGED).length, ages=dated.map(v=>year-v).sort((a,b)=>a-b);
    const deep=Object.entries(house).filter(([,k])=>k>=this.DEEP).sort((a,b)=>b[1]-a[1]).map(([h,k])=>({name:names[h],n:k}));
    const ds=TeamData.dishes(), priced=ds.map(d=>({d,p:m(d.price)})).filter(x=>x.p); let mains=priced.filter(x=>this.MAINS.test(x.d.section||''));
    if(mains.length<2){ const s=priced.slice().sort((a,b)=>b.p-a.p); mains=s.slice(0,Math.max(1,Math.ceil(s.length/2))); }
    const mp=mains.map(x=>x.p).sort((a,b)=>a-b), main=this._q(mp,0.5), xs=M._points().map(p=>p.x).sort((a,b)=>a-b);
    const price=bottles.length?{entry:bottles[0],q1:this._q(bottles,0.25),mid:this._q(bottles,0.5),q3:this._q(bottles,0.75),p90:this._q(bottles,0.9),top:bottles[bottles.length-1]}:null;
    // Where it sits between high-volume casual and fine dining: hand-set, from what a list shows of itself.
    const sig=[]; if(price&&main) sig.push([0.35,this._c((price.mid/main-1.5)/4.5)]); if(n) sig.push([0.2,this._c(Math.log(n/25)/Math.log(16))]);
    if(dated.length>=5) sig.push([0.2,this._c(aged/dated.length/0.35)]); if(n) sig.push([0.1,1-this._c(gl.length/n/0.4)]); if(price&&price.mid) sig.push([0.15,this._c((price.p90/price.mid-1.5)/2.5)]);
    const wt=sig.reduce((a,s)=>a+s[0],0), index=wt?Math.round(100*sig.reduce((a,s)=>a+s[0]*s[1],0)/wt):null, at=index==null?2:this.CUTS.filter(c=>index>=c).length;
    // How they buy, beyond the profile (Martin, 11 Dec 2026): price structure, who they buy from, how the list is made up.
    const how=this._how(ws,price,gl);
    this._r={n,price,how,glass:{n:gl.length,share:n?gl.length/n:0,lo:gls[0]||0,hi:gls[gls.length-1]||0},colour:this._top(colour,n,6),country:this._top(country,placed),countries:Object.keys(country).length,region:this._top(region,n),grape:this._top(grape,n),
      old:placed?old/placed:null,vintage:{dated:dated.length,aged,share:dated.length?aged/dated.length:0,mid:this._q(ages,0.5),oldest:dated.length?Math.min(...dated):null},houses:Object.keys(house).length,deep,
      menu:{n:ds.length,main,mains:mains.length},multiple:xs.length>=3?{x:this._q(xs,0.5),n:xs.length}:null,ours:M.ours().length,index,figured:this.KINDS[at][0]};
    this._for=M._stamp(); return this._r; },
  /* Hand-set word lists for the reading below. Names a label is known by as a grape; countries still finding their
     place on a North American or British list; styles a traditional list rarely carries. */
  GRAPE_WORD:/\b(chardonnay|sauvignon|pinot|cabernet|merlot|malbec|shiraz|syrah|riesling|zinfandel|tempranillo|sangiovese|grenache|garnacha|gamay|chenin|viognier|gew[uü]rztraminer|gr[uü]ner|albari[nñ]o|verdejo|carmen[eè]re|nebbiolo|barbera|primitivo|montepulciano|vermentino|torront[eé]s|tannat|mourv[eè]dre|cinsault|carignan|pinotage|muscat|moscato|semillon|s[eé]millon|marsanne|roussanne|godello|mencia|touriga|aglianico|nero d'avola|fiano|falanghina|assyrtiko|xinomavro|blaufr[aä]nkisch|zweigelt|furmint|petit verdot|cabernet franc)\b/i,
  EMERGING:['Greece','Georgia','Slovenia','Croatia','Hungary','Uruguay','Lebanon','England','United Kingdom','Israel','Turkey','Armenia','Moldova','Romania','Bulgaria','Brazil','Mexico','China','Japan','Czech Republic','Slovakia','Serbia','North Macedonia','Cyprus','Switzerland'],
  ALT:/\b(orange|skin[- ]contact|natural|p[eé]t[- ]nat|p[eé]tillant naturel|amphora|qvevri|unfiltered|low[- ]intervention|zero[- ]sulph?ur|sans soufre|ancestral|piquette|biodynamic)\b/i,
  _how(ws,price,gl){ const M=SellerMatch, m=x=>M._m(x), n=ws.length; if(!n) return null;
    const pairs=ws.map(w=>({b:m(w.bottle),g:m(w.glass)})).filter(x=>x.b&&x.g).map(x=>x.b/(x.g*SellerMarket.glasses())).sort((a,b)=>a-b);
    const shapes=ws.map(w=>({w,sh:M.shape(w)})), text=x=>[x.w.name,x.w.section,x.w.region,x.sh.region].filter(Boolean).join(' ');
    const byGrape=shapes.filter(x=>this.GRAPE_WORD.test(x.w.name||'')).length, alt=shapes.filter(x=>this.ALT.test(text(x))||x.sh.kind==='orange').length;
    const placed=ws.filter(w=>w.country), emerging=placed.filter(w=>this.EMERGING.includes(w.country)).length, L=SellerMarket.local(SellerMatch.venue()), here=L.word||L.adj||null, local=placed.filter(w=>{ try{ return L.test({...w,...M.shape(w),country:w.country}); }catch(e){ return false; } }).length;
    const reg={}; shapes.forEach(x=>{ const r=x.sh.region; if(!r) return; const h=M._norm(x.w.producer)||x.w.name; (reg[r]=reg[r]||new Set()).add(h); });
    const deepRegions=Object.entries(reg).map(([name,h])=>({name,n:h.size})).filter(x=>x.n>=this.DEEP).sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name)).slice(0,4);
    const famList=n?shapes.filter(x=>this.familiar(x.w)).length/n:0, gs=gl.map(w=>w), famGlass=gs.length?gs.filter(w=>this.familiar(w)).length/gs.length:null;
    return {glassLo:gl.length?Math.min(...gl.map(w=>m(w.glass)).filter(Boolean)):null, spread:price&&price.entry?price.top/price.entry:null,
      bottleVsGlass:pairs.length>=2?{x:this._q(pairs,0.5),n:pairs.length}:null, byGrape:byGrape/n, byPlace:1-byGrape/n, emerging:placed.length?emerging/placed.length:0, local:placed.length?local/placed.length:0, localName:here,
      deepRegions, alt:alt/n, famList, famGlass}; },
  /* What each category means and how it is worked out, in words a rep can say (Carey, 11 Dec 2026: a seller should
     understand every category, and Vinny should know the answer if asked). Fixed text, shown by the profiles' key
     (_SProfileKey) and handed to Ask Vinny as units (SellerAsk.units) with this restaurant's own reading (explain). */
  MEANS:{
    volume:'Built to sell a lot of wine at an easy price: a shorter list, most bottles near the entry price, few with age and plenty by the glass. The buyer wants dependable wines, a strong margin and steady supply.',
    casual:'Built around what guests already know: familiar grapes and regions at a comfortable price. The buyer adds a bottle a guest will order without help.',
    modern:'A considered list across prices and styles, known names beside a few finds. The buyer wants each wine to earn its place and fill a clear role.',
    premium:'A longer list that rewards a curious guest: smaller producers, less-known places, more bottles with age, prices running well above the food. The buyer wants a wine with a story.',
    fine:'A deep list priced far above the food, with older vintages, top houses in depth and large formats. The buyer wants reputation, allocation and rarity.'},
  BTG_MEANS:{
    value:'Glasses priced low beside the mains, in a narrow range: house pours that move quickly and keep the margin.',
    familiar:'Mostly names guests order without help, such as Pinot Grigio, Malbec and Prosecco: easy to sell with no explaining.',
    balanced:'Known names beside a few finds, across colours and grapes, so there is a glass for every part of the menu.',
    discovery:'Mostly wines that need a word from the server: lesser-known grapes and places, poured to set the place apart.',
    premium:'Glasses priced high beside the mains and premium pours well above the rest: wine by the glass as an occasion.'},
  PURPOSE_MEANS:{
    house:'the cheapest still pour of its colour',
    core:'a grape or name guests order without help',
    discovery:'a wine that needs a word from the server',
    premium:'a pour at 1.4 times their middle glass price or more',
    sparkling:'any sparkling wine by the glass'},
  HOW_LIST:'Worked out from the list and menu as printed, with no call: a figure from 0 to 100 that weighs the middle bottle price against the middle main course (35%), how long the list is (20%), the share of dated wines 8 or more years old (20%), how few wines are by the glass (10%) and how far the top of the list runs above its middle (15%). Under 15 is Value & Volume, 15 to 30 Consumer, 30 to 50 Balanced, 50 to 70 Quality & Discovery, 70 and over Prestige; a figure between two stops shows as both. Vinny’s read replaces the figure, and the rep’s own pick replaces both. It sets how the bottle list fit is weighed, nothing else.',
  HOW_GLASS:'Worked out from the pours alone (sweet and fortified wines left out). Each pour is given a purpose: sparkling; premium, at 1.4 times their middle glass or more; house, the cheapest of its colour; core, a name guests know; else discovery. Then each of the five strategies gets a share from what a glass costs beside a main, how many pours are familiar names and how many need a hand-sell, how many are premium, how wide the glass prices run and how many colours and grapes are poured. A program usually sits across two or three, so it shows as percentages. The rep’s own pick replaces it. It sets how the by-the-glass fit is weighed.',
  /* This restaurant's reading, in sentences, for Vinny. */
  explain(){ const r=this.read(), P=this.profile(), B=this.btg(), by={rep:'the rep’s own pick',vinny:'Vinny’s read',figures:'worked out from the list'}, M=n=>this._money(n), out=[];
    out.push(`Bottle list profile: ${P.words} (${by[P.by]}). ${this.MEANS[P.id]||''}${r.index!=null?` On the figures it scores ${r.index} of 100: ${r.n} wines${r.price&&r.menu.main?`, a middle bottle of ${M(r.price.mid)} against a middle main of ${M(r.menu.main)}`:''}, ${Math.round(r.vintage.share*100)}% of dated wines 8 or more years old, ${Math.round(r.glass.share*100)}% by the glass.`:''}`);
    if(B) out.push(`By the glass: ${B.words} (${by[B.by]}), from ${B.n} pours: ${this.BTG.map((x,j)=>`${this.short(x[1])} ${Math.round(B.mix[j]*100)}%`).join(', ')}. Their pours are ${B.purposes.map(p=>`${p.n} ${p.label}${p.n>1?'s':''}`).join(', ')}; middle glass ${M(B.mid)}.`);
    else out.push('By the glass: they print nothing by the glass.');
    return out.join('\n'); },
  label(id){ const k=this.KINDS.find(x=>x[0]===id); return k?k[1]:''; },
  short(label){ return String(label||'').replace(/ Driven$/,''); },
  /* Where the bottle list sits along the five profiles, 0 to 4: the rep's or Vinny's pick lands on its stop, the
     figures land wherever the list's own index puts it, between two where that's the truth. */
  profile(){ const k=this.kind(), i=this.KINDS.findIndex(x=>x[0]===k.id), r=this.read(); let at=i;
    if(k.by==='figures'&&r.index!=null){ const C=this.CENTRES, x=r.index; at=x<=C[0]?0:x>=C[4]?4:(()=>{ const j=C.findIndex(c=>x<c)-1; return j+(x-C[j])/(C[j+1]-C[j]); })(); }
    const lo=Math.floor(at), t=at-lo, hi=Math.min(4,lo+1); let mix=this.KINDS.map((_,j)=>j===lo?1-t:j===hi&&t>0?t:0);
    // A primary and a secondary profile (Martin, 11 Dec 2026: a steakhouse is prestige and still needs names guests
    // know; a wine bar leans to discovery and falls back on balance). The figures' own blend between two stops is a
    // secondary already; otherwise the rep's pick, Vinny's, or what the list shows of itself, weighed SECOND_W.
    let primary=k.id; const blendPair=mix.map((v,j)=>[v,j]).filter(x=>x[0]>0).sort((a,b)=>b[0]-a[0]);
    if(k.by==='figures'&&blendPair.length) primary=this.KINDS[blendPair[0][1]][0];
    const sec=this.second(primary, k.by==='figures'&&blendPair[1]&&blendPair[1][0]>=0.2?this.KINDS[blendPair[1][1]][0]:null);
    if(sec&&sec.by!=='blend'){ const a=this.KINDS.findIndex(x=>x[0]===primary), b=this.KINDS.findIndex(x=>x[0]===sec.id); mix=this.KINDS.map((_,j)=>j===a?1-this.SECOND_W:j===b?this.SECOND_W:0); at=a*(1-this.SECOND_W)+b*this.SECOND_W; }
    const words=sec?`${this.short(this.label(primary))}, with ${this.short(this.label(sec.id))}`:this.short(this.label(primary));
    return {at,mix,id:primary,label:this.label(primary),by:k.by,words,second:sec}; },
  SECOND_W:0.3,
  /* The secondary profile: the rep's pick first, then Vinny's read, then the figures' blend, then what the list's
     make-up says (names guests know, finds from places still making their name, age and a long top end, plenty by the
     glass at an easy price). A secondary is never the primary, and the figures name one only when it clearly shows. */
  second(primary,blend){ const ok=id=>id&&id!==primary&&this.label(id), rep=SellerProspect.noted('kind2');
    if(rep==='none') return null; if(ok(rep)) return {id:rep,by:'rep'};
    const v=this.vinny(); if(v&&ok(v.second)) return {id:v.second,by:'vinny'};
    if(ok(blend)) return {id:blend,by:'blend'};
    const r=this.read(), h=r.how; if(!h) return null; const mid=r.price&&r.price.mid, main=r.menu.main, ratio=mid&&main?mid/main:null;
    const lean={casual:h.famList>=0.65?h.famList:0, premium:(1-h.famList>=0.6||h.emerging>=0.15||h.alt>=0.12)?Math.max(1-h.famList,h.emerging*4,h.alt*5):0,
      fine:(r.vintage.share>=0.25||(r.price&&r.price.p90/r.price.mid>=3))?Math.max(r.vintage.share*2.5,r.price?r.price.p90/r.price.mid/4:0):0,
      volume:(r.glass.share>=0.25&&ratio!=null&&ratio<2)?r.glass.share*2:0, modern:0};
    const best=Object.entries(lean).filter(([id,v])=>ok(id)&&v>0).sort((a,b)=>b[1]-a[1])[0]; return best?{id:best[0],by:'figures'}:null; },
  /* A reserve list (Martin, 11 Dec 2026): only where the list reads as Prestige, or where the rep switches it on from
     what they know of the place. Reserve means different things on different lists, so no fixed price starts it: the
     rep sets where it starts, and until they do it starts where the most expensive tenth of their bottles does. A bottle that
     lands on the reserve is weighed against the reserve, not called a price few guests reach. */
  reserve(){ const x=SellerProspect.noted('reserve')||{}, P=this.profile(), auto=P.id==='fine', on=x.on!=null?!!x.on:auto, r=this.read();
    const p90=r.price?r.price.p90:0, from=x.from>0?x.from:p90; return {on:!!(on&&from),from,set:x.from>0,by:x.on!=null?'rep':'profile',auto}; },
  setReserve(o){ const x={...(SellerProspect.noted('reserve')||{}),...o}; if(x.on===(this.profile().id==='fine')) delete x.on; if(!(x.from>0)) delete x.from; SellerProspect.note('reserve',Object.keys(x).length?x:null); SellerMatch._tell(); },
  /* Cost % a buyer runs, wine only (Martin, 11 Dec 2026: wine, beer and spirits cost very differently, and a glass and
     a bottle are costed apart; the target is never shared, so a rep works from what is usual for the concept). By
     profile, a glass then a bottle, [low, high] as cost over the menu price before tax. Hand-set starting figures,
     said to be estimates, until Martin's figures from the trade replace them. A top-selling glass runs a higher cost
     and thinner margin; more expensive bottles carry a lower cost and a higher margin. */
  COST:{volume:{glass:[26,32],bottle:[28,34]},casual:{glass:[25,31],bottle:[27,33]},modern:{glass:[24,30],bottle:[25,31]},premium:{glass:[23,29],bottle:[24,30]},fine:{glass:[22,28],bottle:[22,28]}},
  cost(){ const P=this.profile(); return {...this.COST[P.id],id:P.id,label:this.short(P.label)}; },
  setSecond(id){ SellerProspect.note('kind2',id==='none'||this.label(id)?id:null); SellerMatch._tell(); },
  _between(set,mix){ const o=mix.map((v,j)=>[v,j]).sort((a,b)=>b[0]-a[0]), a=this.short(set[o[0][1]][1]); return o[1][0]>=o[0][0]*this.SECOND&&o[1][0]>0.2?`${a}, with ${this.short(set[o[1][1]][1])}`:a; },
  /* A set of weight rows blended by a mix, whole numbers that still add to 100. */
  blend(rows,ids,mix){ const n=rows[ids[0]].length, raw=Array.from({length:n},(_,c)=>ids.reduce((a,id,j)=>a+rows[id][c]*mix[j],0)), fl=raw.map(Math.floor); let left=100-fl.reduce((a,b)=>a+b,0);
    raw.map((v,c)=>[v-fl[c],c]).sort((a,b)=>b[0]-a[0]).forEach(([,c])=>{ if(left>0){ fl[c]++; left--; } }); return fl; },
  familiar(w){ const sh=SellerMatch.shape(w); return this.FAMILIAR.test([sh.lead,w.name,sh.region,w.region].filter(Boolean).join(' ')); },
  /* The pours and what each is there to do: sparkling, the premium pour (well above their middle glass), the house
     pour (the cheapest of its colour), a core varietal (a name guests know), else a discovery wine. */
  pours(){ if(this._p&&SellerMatch._same(this._pFor)) return this._p; const M=SellerMatch, ws=M.list().filter(TeamData.byGlass).map(w=>({w,g:M._m(w.glass),sh:M.shape(w)})).filter(x=>x.g&&!['sweet','fortified'].includes(x.sh.kind));
    const still=ws.filter(x=>x.sh.kind!=='sparkling').map(x=>x.g).sort((a,b)=>a-b), mid=this._q(still.length?still:ws.map(x=>x.g).sort((a,b)=>a-b),0.5), low={};
    ws.forEach(x=>{ const c=x.sh.colour||x.sh.kind; if(x.sh.kind!=='sparkling'&&(low[c]==null||x.g<low[c])) low[c]=x.g; });
    ws.forEach(x=>{ x.fam=this.familiar(x.w); x.purpose=x.sh.kind==='sparkling'?'sparkling':ws.length>2&&x.g>=mid*this.PREMIUM_X?'premium':x.g===low[x.sh.colour||x.sh.kind]?'house':x.fam?'core':'discovery'; });
    this._p={list:ws,mid}; this._pFor=M._stamp(); return this._p; },
  purposeOf(w){ const x=this.pours().list.find(p=>p.w.id===w.id); return x?x.purpose:null; },
  /* How the glass program buys: a share for each of the five strategies, from what the pours show of themselves
     (how many are names guests know, how many need a hand-sell, how many are premium pours, what a glass costs beside
     a main, how wide the styles run). Hand-set and said to be an estimate; the rep's own pick replaces it. */
  btg(){ const P=this.pours(), ws=P.list, n=ws.length, B=this.BTG; if(!n) return null;
    const rep=SellerProspect.noted('btg'), ri=B.findIndex(x=>x[0]===rep); let mix;
    if(ri>=0) mix=B.map((_,j)=>j===ri?1:0);
    else { const r=this.read(), c=this._c, f=ws.filter(x=>x.fam).length/n, d=ws.filter(x=>!x.fam).length/n, pr=ws.filter(x=>x.purpose==='premium').length/n, ratio=r.menu.main?P.mid/r.menu.main:null;
      const cheap=ratio==null?0.3:c((0.52-ratio)/0.2), dear=ratio==null?0.2:c((ratio-0.5)/0.25), kinds=new Set(ws.map(x=>x.sh.colour||x.sh.kind)).size, grapes=new Set(ws.map(x=>x.sh.lead).filter(Boolean)).size/n, gs=ws.map(x=>x.g), spread=c((Math.max(...gs)/Math.min(...gs)-1)/1.5);
      const raw=[0.7*cheap+0.3*(1-spread), f*(1-0.4*dear), 0.45*(1-Math.abs(f-d))+0.3*c(kinds/4)+0.25*c(grapes), d*(0.7+0.3*c(grapes)), 0.55*dear+0.45*c(pr/0.3)].map(v=>Math.pow(Math.max(0.02,v),1.6)), sum=raw.reduce((a,b)=>a+b,0);
      mix=raw.map(v=>v/sum); }
    const at=mix.reduce((a,v,j)=>a+v*j,0), top=mix.indexOf(Math.max(...mix)), count=k=>ws.filter(x=>x.purpose===k).length;
    return {mix,at,id:B[top][0],label:B[top][1],words:this._between(B,mix),by:ri>=0?'rep':'figures',n,mid:P.mid,purposes:Object.keys(this.PURPOSES).map(k=>({k,label:this.PURPOSES[k],n:count(k)})).filter(x=>x.n)}; },
  setBtg(id){ SellerProspect.note('btg',this.BTG.some(x=>x[0]===id)?id:null); SellerMatch._tell(); },
  /* What kind of restaurant this is for the scoring to come: the rep's own word first, then Vinny's read, then the figures. */
  kind(){ const rep=SellerProspect.noted('kind'), v=this.vinny(), id=this.label(rep)?rep:v&&this.label(v.kind)?v.kind:this.read().figured;
    return {id,label:this.label(id),by:this.label(rep)?'rep':v&&this.label(v.kind)?'vinny':'figures'}; },
  setKind(id){ SellerProspect.note('kind',this.label(id)?id:null); SellerMatch._tell(); },
  clearKind(){ SellerProspect.note('kind',null); SellerMatch._tell(); },
  vinny(){ const x=SellerProspect.noted('dna'); return x&&x.v&&x.n===SellerMatch.list().length?x.v:null; },
  _money(n){ return TeamData.money(Math.round(n)); },
  figures(){ const r=this.read(), pc=x=>Math.round(x*100)+'%', L=xs=>xs.map(x=>`${x.name} ${pc(x.share)}`).join(', ');
    return [`Wines: ${r.n}; by the glass: ${r.glass.n}`, r.price&&`Bottles: from ${this._money(r.price.entry)} to ${this._money(r.price.top)}, half of them between ${this._money(r.price.q1)} and ${this._money(r.price.q3)}`,
      `By colour: ${L(r.colour)}`, `By country: ${L(r.country)}`, `By region: ${L(r.region)}`, r.vintage.dated&&`Vintages: ${pc(r.vintage.share)} of dated wines are ${this.AGED} or more years old`,
      r.deep.length&&`Three or more wines from: ${r.deep.map(d=>d.name).join(', ')}`].filter(Boolean).join('\n'); },
  prompt(){ const v=SellerMatch.venue(), a=SellerCatalogue.agency()||{};
    return _loadTextSync('prompts/seller-dna.txt').replace(/\{\{venue\}\}/g,v.name||'the restaurant').replace('{{agency}}',a.name||'the agency').replace('{{market}}',SellerVinny.market()).replace('{{about}}',TeamData.about())
      .replace('{{kinds}}',this.KINDS.map(k=>`${k[0]} (${k[1]})`).join(', ')).replace('{{figures}}',this.figures()).replace('{{list}}',SellerVinny._list()).replace('{{menu}}',TeamData._menuFull()); },
  MONEY:/[$£€]\s?\d|\b\d+\s?(dollars|pounds|euros)\b/i,
  _ok(t,max){ return typeof t==='string'&&t.length>=20&&t.length<=max&&/[.!?]$/.test(t)&&!SellerStory.HEDGE.test(t)&&!this.MONEY.test(t)&&!SellerVinny.SALES.test(t)&&!SellerVinny.SOURCE.test(t); },
  clean(j){ if(!j||typeof j!=='object') return null; const s=x=>typeof x==='string'?x.replace(/\s+/g,' ').replace(/\s[—–]\s/g,', ').trim():'', out={};
    ['philosophy','producers'].forEach(k=>{ const t=s(j[k]); if(this._ok(t,600)) out[k]=t; });
    ['buys','avoids'].forEach(k=>{ const xs=(Array.isArray(j[k])?j[k]:[]).map(s).filter(t=>this._ok(t,240)).slice(0,3); if(xs.length) out[k]=xs; });
    // The quick look: one sentence and a few short tags, under the same rules as the long read.
    const l=s(j.line); if(this._ok(l,170)) out.line=l;
    // Each tag is a label and, where Vinny gave one that passes, a few words of why ({t, why}; a bare string from an earlier read is a label alone).
    ['yes','no'].forEach(k=>{ const xs=(Array.isArray(j[k])?j[k]:[]).map(x=>{ const o=x&&typeof x==='object'?x:{label:x}, t=s(o.label||o.t).replace(/[.!?]+$/,''), w=s(o.why).replace(/[.!?]+$/,'');
      return this._tag(t)?{t,why:w&&this._tag(w,90,16)?w:''}:null; }).filter(Boolean).slice(0,3); if(xs.length) out[k]=xs; });
    if(!out.philosophy&&!out.buys) return null; if(this.label(j.kind)) out.kind=j.kind; if(this.label(j.second)&&j.second!==out.kind) out.second=j.second;
    ['makers','shelf','labels','regions'].forEach(k=>{ const t=s(j[k]).replace(/[.!?]+$/,''); if(t&&this._tag(t,60,8)) out[k]=t; }); return out; },
  // A read written before the short labels has only sentences: its lead clause stands as the label and its "because" as the why.
  tags(v,k){ const xs=((v&&v[k])||[]).map(x=>typeof x==='string'?{t:x,why:''}:x).filter(x=>x&&x.t); return xs.length?xs:((v&&v[k==='yes'?'buys':'avoids'])||[]).map(t=>this.brief(t)).filter(x=>x.t); },
  brief(t){ t=String(t||'').trim(); const m=/^(.*?)(?:,\s*|\s+)(?:because|since)\s+(.*)$/i.exec(t); let head=(m?m[1]:t).replace(/\s+(?:are|is)\s+an?\s+\w+\s+yes$/i,'').replace(/\s+(?:are|is)\s+unlikely$/i,'').replace(/\s+(?:suits?|fits?)\s+(?:them|well|the list)(?:\s+well)?$/i,'').replace(/[.]$/,''), why=m?m[2].replace(/[.]$/,''):''; return {t:head,why:why?why[0].toUpperCase()+why.slice(1):''}; },
  _tag(t,max,words){ return t.length>=4&&t.length<=(max||44)&&t.split(' ').length<=(words||6)&&!/\d/.test(t)&&!SellerStory.HEDGE.test(t)&&!this.MONEY.test(t)&&!SellerVinny.SALES.test(t)&&!SellerVinny.SOURCE.test(t); },
  /* One sentence for the summary view: Vinny's own, else the first sentence of his longer read (a read kept before the summary existed). */
  line(v){ v=v||this.vinny(); if(!v) return ''; if(v.line) return v.line; const m=/^.*?[.!?](?=\s|$)/.exec(v.philosophy||''); return m?m[0]:''; },
  /* Summary or the full read, the rep's choice, kept on this device once they change it. */
  VIEW:'vagency_dna_view_v1', _view:null,
  view(){ if(!this._view) this._view=SellerDevice.get(this.VIEW)==='full'?'full':'summary'; return this._view; },
  setView(x){ this._view=x==='full'?'full':'summary'; SellerDevice.set(this.VIEW,this._view); SellerMatch._tell(); },
  _busy:null,
  reading(){ return !!this._busy; },
  write(){ if(this._busy) return this._busy; const n=SellerMatch.list().length;
    const p=window.claude.complete({purpose:this.PURPOSE,messages:[{role:'user',content:this.prompt()}]}).then(raw=>{ let j=null; try{ j=TeamData._json(raw); }catch(e){} const v=this.clean(j);
      if(!v) throw new Error('Vinny could not read this list just now.'); SellerProspect.note('dna',{at:Date.now(),n,v}); SellerMatch._tell(); return v; });
    this._busy=p; const done=()=>{ this._busy=null; }; p.then(done,done); p.then(()=>SellerNotice.dna(),e=>SellerNotice.dnaFailed(e)); return p; },
};
