/* Practice, before the meeting (docs/seller.md "Practice"): play the buyer, and know the wines.

   SellerPractice is the buyer role-play. The rep pitches one shortlisted bottle to the prospect's buyer, played by
   Vinny from the buyer's own list and menu as printed; the buyer pushes back with the objections the brief already
   wrote for that bottle, and the rep is marked against the brief (the opening it answers, where it lands, a dish, the
   objection answered). One call a reply (purpose `seller_buyer`, prompts/seller-buyer.txt, the list and menu above
   `[[cache-above]]`). The buyer's first line costs nothing: it is one of OPENERS. A line that states an amount the
   prompt never gave is never shown (`_moneyOk`). Only a bottle with a written pitch can be practised.

   SellerLearn is the course on any wine in the catalogue, new or old, with no call: a short lesson from what the
   sheet and the guide say (`SellerMatch.about`, `talk`), then questions built from the sheet's own fields, each
   wrong answer another wine's real answer of the same kind. A wine is learned once every question has been answered
   right. Both keep their results on this device (`vagency_practice_v1`, `vagency_learn_v1`). */
const _sSeed=(str)=>{ let h=2166136261; for(const c of String(str)){ h^=c.charCodeAt(0); h=Math.imul(h,16777619); } let a=h>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; };
const _sMix=(xs,seed)=>{ const r=_sSeed(seed), a=[...xs]; for(let i=a.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
const SellerPractice={
  PURPOSE:'seller_buyer', TURNS:3, KEY:'vagency_practice_v1', MAX:600,
  OPENERS:["I've got ten minutes before service. What have you brought me?","Go on then. What's this one, and why would I want it?","My list is pretty full. What makes this worth a place?","Right, I'm listening. What is it and where does it go?"],
  can(B){ return B.shortlist.filter(f=>f.pitch.written&&f.pitch.say); },
  opener(f,n){ return this.OPENERS[Math.floor(_sSeed(f.item.id+':'+(n||0))()*this.OPENERS.length)]; },
  /* What a strong pitch for this bottle uses: all of it the brief's own. */
  key(f,B){ const i=f.item, L=f.landing, P=f.pitch, M=n=>TeamData.money(Math.round(n)), o=P.primary&&B.openings.find(x=>x.k===P.primary.k), sweet=['sweet','fortified'].includes(f.shape.kind);
    return [`The wine: ${SellerMatch.about(i)}`, o?`The gap on the list it answers: ${o.title}. ${o.fact}`:null, `The one thing to say: ${P.say}`,
      sweet?`Poured by the ${SellerMarket.get().pour.label} glass: it costs the buyer ${SellerCatalogue.money(P.maths.pourCost,2)} a pour.`:`Where it would sit on the list: about ${M(L.bottle)} a bottle${L.glass?`, ${M(L.glass)} a glass`:''}${L.below?`, after ${TeamData.short(L.below.w)} at ${M(L.below.p)}`:''}${L.above?`, before ${TeamData.short(L.above.w)} at ${M(L.above.p)}`:''}.`,
      `It costs the buyer ${SellerCatalogue.money(i.price,2)} a bottle, in cases of ${i.ucs}.`,
      P.pairings.length?`Dishes on the menu it suits: ${P.pairings.slice(0,4).map(p=>p.dish.name+(p.why?' ('+p.why+')':'')).join('; ')}`:null].filter(Boolean).join('\n'); },
  prompt(f,B,log){ const v=SellerMatch.venue(), a=SellerCatalogue.agency()||{}, left=this.TURNS-log.filter(x=>x.who==='rep').length;
    return _loadTextSync('prompts/seller-buyer.txt').replace(/\{\{venue\}\}/g,v.name||'the restaurant').replace('{{agency}}',a.name||'the agency').replace('{{market}}',SellerVinny.market()).replace('{{about}}',TeamData.about())
      .replace('{{list}}',SellerVinny._list()).replace('{{menu}}',TeamData._menuFull()).replace('{{bottle}}',SellerCatalogue.label(f.item)).replace('{{key}}',this.key(f,B))
      .replace('{{objections}}',f.pitch.objections.length?f.pitch.objections.map(o=>`- ${String(o.q).replace(/"/g,'')}`).join('\n'):'- (none written; raise what follows from your own list)')
      .replace('{{transcript}}',log.map(x=>`${x.who==='rep'?'Rep':'Buyer'}: ${x.text}`).join('\n')).replace('{{last}}',left<=0?'That was the rep\'s last reply: end it now and mark them.':`The rep has ${left} ${left===1?'reply':'replies'} left after this one.`); },
  _money(t){ return (String(t).match(/[$£€]\s?\d[\d,]*(?:\.\d+)?/g)||[]).map(x=>x.replace(/[\s,]/g,'').replace(/\.00$/,'')); },
  _moneyOk(text,prompt){ const have=new Set(this._money(prompt)); return this._money(text).every(m=>have.has(m)); },
  clean(j,prompt,last){ const s=x=>String(x==null?'':x).replace(/\s+/g,' ').trim().slice(0,this.MAX); if(!j||typeof j!=='object') return null;
    let buyer=s(j.buyer); if(!buyer) return null; if(!this._moneyOk(buyer,prompt)) buyer='I hear you. Leave it with me and I\'ll taste it.';
    const done=!!j.done||last; if(!done) return {buyer,done:false};
    const m=j.mark&&typeof j.mark==='object'?j.mark:{}, score=Math.max(0,Math.min(1,Number(m.score)||0)), verdict=['strong','partly','weak'].includes(m.verdict)?m.verdict:score>=0.75?'strong':score>=0.4?'partly':'weak';
    let better=s(m.better); if(better&&!this._moneyOk(better,prompt)) better='';
    return {buyer,done:true,mark:{score,verdict,good:s(m.good),missing:s(m.missing),better}}; },
  /* The rep's reply goes in, the buyer's next line (or the close and the mark) comes back. */
  reply(f,B,log){ const said=log.filter(x=>x.who==='rep').length, last=said>=this.TURNS, p=this.prompt(f,B,log);
    return window.claude.complete({purpose:this.PURPOSE,messages:[{role:'user',content:p}]}).then(raw=>{ let j=null; try{ j=TeamData._json(raw); }catch(e){}
      const r=this.clean(j,p,last); if(!r) throw new Error('The buyer lost the thread. Try that again.'); if(r.done) this.record(f.item.id,r.mark); return r; }); },
  _all(){ try{ const j=JSON.parse(SellerDevice.get(this.KEY)||'{}'); return j&&typeof j==='object'?j:{}; }catch(e){ return {}; } },
  record(id,mark){ const a=this._all(), was=a[id]||{n:0,best:0}; a[id]={n:was.n+1,best:Math.max(was.best,mark.score),last:mark.verdict,at:Date.now()}; SellerDevice.set(this.KEY,JSON.stringify(a)); },
  result(id){ return this._all()[id]||null; },
  WORD:{strong:'Strong',partly:'Partly there',weak:'Not yet'},
};
/* The story behind a wine, for the rep to learn (docs/seller.md "The story"; Martin, 4 Dec 2026: for a restaurant
   like Canoe the harvest, the terroir and how it's made are selling points, and a good story sells a bottle). One
   call a wine, when the rep asks for it on the lesson (purpose `seller_story`, prompts/seller-story.txt, on the
   writing model): the house, the year, the place, how it's made, three selling points and a question a sommelier
   might ask. It comes from what the model knows of the house and the year, with the listing's fields and the
   knowledge base's checked lines beside it, and is told to give null for what it doesn't know; `clean` keeps only
   whole pieces that don't hedge, name a source, or state a score, an award or an amount. Kept on the device per wine
   and year (`vagency_story_v1`, the newest KEEP). These are not checked facts, and the lesson says so. */
const SellerStory={
  KEY:'vagency_story_v1', KEEP:600, PURPOSE:'seller_story', MAX:700,
  PARTS:[['story','The house'],['vintage','The year'],['place','The place'],['making','How it is made']],
  HEDGE:/\b(reportedly|allegedly|supposedly|presumably|probably|possibly|perhaps|i (think|believe|don't|do not|am not|cannot|can't)|(is|are|was|were) (said|thought|believed|rumou?red) to|it is (said|believed|thought)|may (have|be)|might (have|be)|not (sure|certain|known)|unknown|no (reliable |public )?information|as an ai)\b/i,
  CLAIM:/\b\d{2,3}\s?(\+\s?)?(points?|pts)\b|\b(gold|silver|bronze|double gold) medal\b|\baward[- ]winning\b|\bwon (a|an|the|best)\b|[$£€]\s?\d/i,
  _all(){ try{ const j=JSON.parse(SellerDevice.get(this.KEY)||'{}'); return j&&typeof j==='object'?j:{}; }catch(e){ return {}; } },
  key(i){ return i.id+'|'+(i.vintage||'nv'); },
  get(i){ const x=this._all()[this.key(i)]; return x&&x.v?x.v:null; },
  _write(a){ const ks=Object.keys(a).sort((x,y)=>(a[y].at||0)-(a[x].at||0)); ks.slice(this.KEEP).forEach(k=>delete a[k]); SellerDevice.set(this.KEY,JSON.stringify(a)); },
  // Each story says whose wine it is about (`a`), so it can be shared with that agency's people (SellerShared).
  _keep(i,v){ const a=this._all(), ag=SellerAgency.id(); a[this.key(i)]={at:Date.now(),v,a:ag}; this._write(a); try{ SellerShared.changed(ag,'story',this.key(i),v); }catch(e){} },
  // A story kept before they were shared has no agency: it is the open agency's when its wine is in that catalogue.
  adopt(){ const a=this._all(), ids=new Set(SellerCatalogue.data().items.map(x=>x.id)), ag=SellerAgency.id(); let n=0; Object.entries(a).forEach(([k,x])=>{ if(x&&x.v&&!x.a&&ids.has(k.split('|')[0])){ x.a=ag; n++; } }); if(n) this._write(a); },
  facts(i){ const n=i.notes||{}, line=(k,v)=>v?`${k}: ${String(v).replace(/\s+/g,' ').slice(0,420)}`:null;
    return [line('Producer',i.producer),line('Wine',SellerCatalogue.label(i)),line('Vintage',i.vintage),line('From',SellerMatch.placeLine(i)),line('Designation',i.designation),line('Grapes',(i.grapes||[]).join(', ')),line('Alcohol',i.abv?i.abv+'%':null),line('Ageing',i.ageing),line('Certified',(i.certs||[]).join(', ')),
      ...Object.entries(n).map(([k,v])=>typeof v==='string'?line(k[0].toUpperCase()+k.slice(1),v):null)].filter(Boolean).join('\n')||'(nothing beyond its name)'; },
  prompt(i){ const a=SellerCatalogue.agency()||{}, guide=SellerMatch.talk(i).filter(t=>t.basis==='guide').map(t=>`${t.label}: ${t.text}`).join('\n')||'(none)';
    return _loadTextSync('prompts/seller-story.txt').replace('{{agency}}',a.name||'the agency').replace('{{market}}',SellerVinny.market()).replace('{{wine}}',SellerCatalogue.label(i)+(i.vintage?' '+i.vintage:'')+', '+SellerMatch.placeLine(i)).replace('{{facts}}',this.facts(i)).replace('{{guide}}',guide); },
  /* What an answer is allowed to show: whole sentences that don't hedge, name a source or claim a score, an award or a price. */
  _ok(t){ return typeof t==='string'&&t.trim().length>=30&&t.length<=this.MAX&&/[.!?]$/.test(t.trim())&&!this.HEDGE.test(t)&&!this.CLAIM.test(t)&&!SellerVinny.SOURCE.test(t); },
  clean(j,i){ const s=x=>typeof x==='string'?x.replace(/\s+/g,' ').replace(/\s[—–]\s/g,', ').trim():'', out={}; if(!j||typeof j!=='object') return null;
    this.PARTS.forEach(([k])=>{ const t=s(j[k]); if(this._ok(t)&&(k!=='vintage'||i.vintage)) out[k]=t; });
    const sell=(Array.isArray(j.sell)?j.sell:[]).map(s).filter(t=>t.length>=15&&t.length<=260&&!this.HEDGE.test(t)&&!this.CLAIM.test(t)&&!SellerVinny.SOURCE.test(t)).slice(0,3); if(sell.length) out.sell=sell;
    const q=j.ask&&s(j.ask.q), a=j.ask&&s(j.ask.a); if(q&&q.length<=200&&this._ok(a)) out.ask={q,a};
    return Object.keys(out).length?out:null; },
  _busy:{},
  writing(i){ return !!this._busy[this.key(i)]; },
  write(i){ const k=this.key(i); if(this._busy[k]) return this._busy[k];
    const p=window.claude.complete({purpose:this.PURPOSE,messages:[{role:'user',content:this.prompt(i)}]}).then(raw=>{ let j=null; try{ j=TeamData._json(raw); }catch(e){} const v=this.clean(j,i);
      if(!v) throw new Error('Vinny has nothing he would stand behind on this one yet.'); this._keep(i,v); return v; });
    this._busy[k]=p; const done=()=>{ delete this._busy[k]; }; p.then(done,done); p.then(()=>SellerNotice.story(i),e=>SellerNotice.storyFailed(e)); return p; },
};
const SellerLearn={
  KEY:'vagency_learn_v1',
  _all(){ try{ const j=JSON.parse(SellerDevice.get(this.KEY)||'{}'); return j&&typeof j==='object'?j:{}; }catch(e){ return {}; } },
  _norm(s){ return String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,''); },
  /* Other wines of the same kind, nearest in price first: where the wrong answers come from. */
  pool(i){ const k=SellerMatch.shape(i).kind, me=this._norm(i.producer+i.name); return SellerCatalogue.wines().filter(o=>SellerMatch.shape(o).kind===k&&this._norm(o.producer+o.name)!==me).sort((a,b)=>Math.abs(a.price-i.price)-Math.abs(b.price-i.price)); },
  _pick(right,cands,n=3){ const seen=new Set([this._norm(right)]), out=[]; for(const c of cands){ const k=this._norm(c); if(!c||seen.has(k)) continue; seen.add(k); out.push(c); if(out.length>=n) break; } return out.length>=n?out:null; },
  /* The questions for one wine: only those with three honest wrong answers, and none the wine's own name answers. */
  questions(i){ const name=this._norm(SellerCatalogue.label(i)), pool=this.pool(i), all=SellerCatalogue.wines().filter(o=>o.id!==i.id), qs=[], add=(k,ask,right,cands,why)=>{ const wrong=right?this._pick(right,cands):null; if(wrong) qs.push({k,ask,right,wrong,why:why||null}); };
    const place=SellerMatch.placeLine(i), tells=[i.appellation,i.sub,i.region].filter(Boolean).some(x=>this._norm(x).split(/[\s,-]+/).some(w=>w.length>4&&name.includes(w)));
    if(place&&!tells) add('place','Where is it from?',place,[...pool,...all].map(o=>SellerMatch.placeLine(o)));
    const gs=(i.grapes||[]).slice(0,3), gline=gs.join(', '), named=gs.some(g=>this._norm(g).split(/\s+/).some(w=>w.length>3&&name.includes(w)));
    if(gs.length&&!named) add('grape','What is it made from?',gline,[...pool,...all].map(o=>(o.grapes||[]).slice(0,3).join(', ')));
    const fl=(i.flavours||[]).slice(0,3); if(fl.length>=2) add('taste','What would you say it tastes of?',fl.join(', '),pool.filter(o=>(o.flavours||[]).filter(x=>fl.includes(x)).length<=1).map(o=>(o.flavours||[]).slice(0,3).join(', ')));
    const lead=SellerMatch.shape(i).lead; add('what','Which is it?',SellerMatch.about(i),pool.filter(o=>SellerMatch.shape(o).lead!==lead&&o.region!==i.region).map(o=>SellerMatch.about(o)));
    const A=n=>SellerCatalogue.money(Math.round(n*20)/20,2); add('price','What does a bottle cost the buyer?',A(i.price),[A(i.price*0.78),A(i.price*1.24),A(i.price*1.55)],`A case of ${i.ucs} is ${SellerCatalogue.money(SellerCatalogue.caseCost(i),2)}.`);
    return qs; },
  /* A question as it is shown: the four answers in an order that changes with each go. */
  deal(i,q,go){ return _sMix([q.right,...q.wrong],i.id+q.k+(go||0)); },
  record(id,k,right){ const a=this._all(), x=a[id]||{right:{},goes:0}; if(right) x.right[k]=true; x.at=Date.now(); a[id]=x; SellerDevice.set(this.KEY,JSON.stringify(a)); },
  went(id){ const a=this._all(), x=a[id]||{right:{},goes:0}; x.goes=(x.goes||0)+1; a[id]=x; SellerDevice.set(this.KEY,JSON.stringify(a)); return x.goes; },
  state(i){ const qs=this.questions(i), x=this._all()[i.id]||{right:{}}, right=qs.filter(q=>x.right[q.k]).length; return {of:qs.length,right,done:qs.length>0&&right===qs.length,started:right>0||!!x.goes}; },
  /* The course: every wine in the catalogue with where the rep stands, this visit's bottles first. */
  rows(B){ const short=new Set(B.shortlist.map(f=>f.item.id)), fit=new Map(SellerMatch.all().map(f=>[f.item.id,f.score]));
    return SellerCatalogue.wines().map(i=>({item:i,id:i.id,name:SellerCatalogue.label(i)+(SellerCatalogue.format(i)?' · '+SellerCatalogue.format(i):''),visit:short.has(i.id),score:fit.get(i.id)||0,...this.state(i)})).filter(r=>r.of>0).sort((a,b)=>(b.visit?1:0)-(a.visit?1:0)||b.score-a.score); },
  FILTERS:[['visit','This visit',r=>r.visit],['todo','Not learned',r=>!r.done],['done','Learned',r=>r.done],['all','All',()=>true]],
};
