/* Ask Vinny in Seller (docs/seller.md "Ask Vinny"): a quick answer for a rep mid-visit, from what Vinterest holds and
   general wine knowledge. Nothing is searched for on the web.

   What it holds is every body of wine knowledge the three apps carry, gathered here as small units (`units()`), each
   with where it came from, a title and its text:
   - the consumer app's knowledge base (data/knowledge.json: 50 grapes and about 60 regions, checked), its Wine Skills
     guides, the facts behind its quiz questions, the Explore Next styles and the wine tidbits;
   - the prospect, as the seller gave it to us: its list and menu as printed, with Seller's own read of each wine's
     style and of the wines on the list we would pour with each dish (never a restaurant's Teams data);
   - Seller's catalogue for the agency: every listing with what is known about it.
   A question pulls the few units that bear on it (`retrieve`: the words it shares with a unit, its title counting
   most, plus the bottle whose card is open), and those go to the model after the part of the prompt that never
   changes within a visit (the list, menu, cocktails, catalogue and the visit so far, above `[[cache-above]]`), so a
   run of questions reads that part from the cache.

   The units are built from the files this build carries, so the knowledge grows when those files do. Nothing an
   answer says is written back yet: a shared, indexed store that learns from use belongs on a server, with accounts.

   An answer is checked like the brief's words: an amount of money the facts never gave, or a claim about what the
   restaurant sells, is not shown; Vinny says he doesn't have it instead. The last turns of the visit's questions are
   kept in memory only, for a follow-up. */
const SellerAsk={
  PURPOSE:'seller_ask', TOP:8, TURNS:2, MAX_Q:400,
  STOP:new Set('the a an and or of to in on at for with from by is are was were be been it its this that these those what which who how why when where does do did can could would should will i we you they them their our your my me us as than then so if not no yes about into over under more most less very much many any some have has had there here just also'.split(' ')),
  history:[], _units:null, _unitsFor:null, last:null,
  _norm(s){ return String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,' ').trim(); },
  _words(s){ return [...new Set(this._norm(s).split(' ').filter(w=>w.length>=3&&!this.STOP.has(w)))]; },
  _unit(src,title,text,extra){ const t=String(text||'').replace(/\s+/g,' ').trim(); if(!t) return null; return {src,title:String(title||'').trim(),text:t,tw:new Set(this._words(title+' '+(extra||''))),xw:new Set(this._words(t))}; },

  /* Every unit of knowledge the build holds, for the restaurant that's open. */
  units(){ const doc=TeamData.get(); if(this._units&&this._unitsFor===doc) return this._units;
    const out=[], add=u=>{ if(u) out.push(u); }, K=typeof KNOWLEDGE!=='undefined'?KNOWLEDGE:{grapes:{},regions:{}};
    // The consumer app.
    Object.keys(K.grapes||{}).forEach(g=>{ let t=''; try{ t=grapeFactsText(g); }catch(e){} const x=K.grapes[g]||{}; add(this._unit('Grape guide',g,t||[x.profile,x.climate,x.winemaking,x.food,x.ageing].filter(Boolean).join(' '),x.aka||'')); });
    Object.entries(K.regions||{}).forEach(([r,x])=>{ const terms=(x.terms||[]).map(t=>`${t.term}: ${t.meaning}`).join('; ');
      add(this._unit('Region guide',r,`${r} (${x.country}). Classification: ${x.classification}. Key grapes: ${(x.keyGrapes||[]).join(', ')}. Climate: ${x.climate}. Ageing rules: ${x.agingRules||'none specific'}. Classic producers: ${(x.classicProducers||[]).join(', ')}.${(x.wines||[]).length?` Wines: ${x.wines.join(', ')}.`:''}${terms?` Label terms: ${terms}.`:''}`,(x.aliases||[]).join(' ')+' '+(x.wines||[]).join(' ')+' '+(x.terms||[]).map(t=>t.term).join(' '))); });
    ((typeof GUIDE_DATA!=='undefined'&&GUIDE_DATA.guides)||[]).forEach(g=>(g.sections||[]).forEach(s=>add(this._unit('Wine Skills',`${g.title}: ${s.term}`,[s.plain,s.detail].filter(Boolean).join('. ')))));
    (typeof QUIZ_TOPICS!=='undefined'&&Array.isArray(QUIZ_TOPICS)?QUIZ_TOPICS:[]).forEach(t=>Object.values(t.questions||{}).forEach(qs=>(qs||[]).forEach(q=>{ if(q&&q.fact) add(this._unit('Wine Basics',t.label,`${q.q} ${(q.opts||[])[q.a]||''}. ${q.fact}`)); })));
    (typeof EXPLORE_STYLES!=='undefined'&&Array.isArray(EXPLORE_STYLES)?EXPLORE_STYLES:[]).forEach(s=>add(this._unit('Styles',s.name,`${s.name}, ${s.type} from ${[s.region,s.country].filter(Boolean).join(', ')}, made from ${(s.grapes||[]).join(', ')}. ${s.adds?'It adds '+s.adds+'. ':''}${typeof s.learn==='string'?s.learn:''}`,(s.grapes||[]).join(' ')+' '+(s.region||''))));
    ((typeof WineDeep!=='undefined'&&WineDeep.GENERAL)||[]).forEach(t=>add(this._unit('Wine facts','',t)));
    // The prospect: its list as printed with Seller's own read of each wine's style, and the wines on the list we would
    // pour with each dish (SellerProspect: ours, worked out from the upload alone; never a restaurant's Teams data).
    TeamBuyer.wines().forEach(w=>{ const st=(TeamData.card(w.id)||{}).style, sh=SellerMatch.shape(w);
      add(this._unit('Your list',TeamData.label(w),`${TeamData.label(w)}: ${[w.type,(w.grapes||[]).join(', '),[w.region,w.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}. ${[w.glass&&'Glass '+w.glass,w.bottle&&'bottle '+w.bottle].filter(Boolean).join(', ')||'No price printed'}.${st?` ${SellerMatch.styleWords({style:st,type:sh.kind==='fortified'?'fortified':w.type})}.`:''}`,[w.producer,(w.grapes||[]).join(' '),w.region].join(' '))); });
    TeamData.dishes().forEach(d=>{ const p=TeamData.pairing(d.id); if(!p||!(p.best||[]).length) return; const nm=id=>{ const w=TeamData.wine(id); return w?TeamData.short(w):''; };
      add(this._unit('Your menu',d.name,`${d.name}${d.desc?` (${d.desc})`:''}. On your list we would pour: ${p.best.map(b=>`${nm(b.id)}${b.why?' because '+String(b.why).replace(/\.$/,''):''}`).filter(Boolean).join('; ')}.${p.avoid&&nm(p.avoid.id)?` Steer away from ${nm(p.avoid.id)}.`:''}`,d.desc||'')); });
    // Agency's own categories: what each bottle-list profile, glass strategy and pour purpose means and how it is worked
    // out, then this restaurant's reading of them, so Vinny can answer "what does Balanced & Curated mean?".
    const D=SellerDNA, kw='profile category bottle list glass pour program strategy buyer buys driven means meaning calculated worked out';
    D.KINDS.forEach(([id,l])=>add(this._unit('Agency terms',`Bottle list profile: ${l}`,`${l}: ${D.MEANS[id]} ${D.HOW_LIST}`,kw)));
    D.BTG.forEach(([id,l])=>add(this._unit('Agency terms',`By the glass strategy: ${l}`,`${l}: ${D.BTG_MEANS[id]} ${D.HOW_GLASS}`,kw)));
    add(this._unit('Agency terms','Pour purposes',Object.entries(D.PURPOSE_MEANS).map(([k,t])=>`${D.PURPOSES[k]}: ${t}`).join('; ')+'.',kw+' house core discovery premium sparkling'));
    // Seller: the agency's catalogue.
    SellerCatalogue.items().forEach(i=>{ let talk=[]; try{ talk=SellerMatch.talk(i)||[]; }catch(e){} let about=''; try{ about=i.type==='spirit'?'':SellerMatch.about(i); }catch(e){}
      add(this._unit('Our catalogue',SellerCatalogue.label(i),`${SellerCatalogue.label(i)}${SellerCatalogue.format(i)?', '+SellerCatalogue.format(i):''}. ${about} Costs ${SellerCatalogue.money(i.price,2)} a bottle, case of ${i.ucs}. Supply: ${SellerCatalogue.supply(i).line}. ${talk.slice(0,5).map(t=>`${t.label}: ${t.text}`).join(' ')}`.trim(),[i.producer,(i.grapes||[]).join(' '),i.region,i.sub,i.appellation,i.country,i.family].filter(Boolean).join(' '))); });
    this._units=out; this._unitsFor=doc; return out; },
  /* The units a question is about, best first: a word of the question in a unit's title counts three, in its text one. */
  retrieve(q,focusId,n=this.TOP){ const ws=this._words(q), us=this.units(); if(!ws.length&&!focusId) return [];
    const focus=focusId?SellerCatalogue.item(focusId):null, fl=focus?SellerCatalogue.label(focus):null, fw=focus?this._words([(focus.grapes||[]).join(' '),focus.region,focus.appellation].join(' ')):[];
    return us.map(u=>{ let s=0; ws.forEach(w=>{ if(u.tw.has(w)) s+=3; else if(u.xw.has(w)) s+=1; });
        if(fl&&u.src==='Our catalogue'&&u.title===fl) s+=50; else if(fw.length&&(u.src==='Grape guide'||u.src==='Region guide')) fw.forEach(w=>{ if(u.tw.has(w)) s+=2; });
        return {u,s}; }).filter(x=>x.s>0).sort((a,b)=>b.s-a.s).slice(0,n).map(x=>{ x.u.hit=x.s; return x.u; }); },

  /* ---- the prompt ---- */
  _catalogue(){ return SellerCatalogue.items().map(i=>`${i.id} | ${SellerCatalogue.label(i)} | ${i.type} | ${(i.grapes||[]).join(', ')||'?'} | ${[i.appellation||i.sub||i.region,i.country].filter(Boolean).join(', ')} | ${SellerCatalogue.money(i.price,2)} | ${SellerCatalogue.format(i)||'750ml'} | ${SellerCatalogue.supply(i).line}`).join('\n'); },
  _visit(){ const M=n=>TeamData.money(Math.round(n)), opens=SellerMatch.answered({plain:true}).filter(o=>o.wines.length), short=SellerMatch.shortlist();
    let prof=''; try{ prof=SellerDNA.explain()+'\n'; }catch(e){}
    return prof+`Openings: ${opens.map(o=>o.title).join('; ')}.\n`+short.map(f=>`${SellerCatalogue.label(f.item)} | fit ${f.score} | ${SellerCatalogue.money(f.item.price,2)} | ${M(f.landing.bottle)} a bottle${f.landing.glass?', '+M(f.landing.glass)+' a glass':''}, ${f.landing.x.toFixed(1)} times cost | ${f.fills.filter(o=>o.kind!=='house').map(o=>o.title).join('; ')} | ${f.suits.map(s=>s.dish.name).join(', ')||'none'}`).join('\n'); },
  prompt(q,focusId){ const v=SellerMatch.venue(), a=SellerCatalogue.agency()||{}, got=this.retrieve(q,focusId), focus=focusId?SellerCatalogue.item(focusId):null;
    const hist=this.history.slice(-this.TURNS).map(h=>`Earlier the rep asked: ${h.q}\nYou answered: ${h.a}`).join('\n');
    const text=_loadTextSync('prompts/seller-ask.txt').replace(/\{\{venue\}\}/g,v.name||'the restaurant').replace('{{agency}}',a.name||'the agency').replace('{{market}}',SellerVinny.market()).replace('{{about}}',TeamData.about())
      .replace('{{list}}',SellerVinny._list()).replace('{{menu}}',TeamData._menuFull()).replace('{{cocktails}}',TeamData.cocktails&&TeamData.cocktails().length?TeamData._drinkLines():'(none uploaded)')
      .replace('{{bar}}',SellerBar.lines()).replace('{{catalogue}}',this._catalogue()).replace('{{visit}}',this._visit())
      .replace('{{knowledge}}',got.length?got.map(u=>`[${u.src}${u.title?': '+u.title:''}] ${u.text}`).join('\n'):'(nothing we hold matches; answer from general wine knowledge)')
      .replace('{{focus}}',focus?`The rep has this bottle open: ${SellerCatalogue.label(focus)}.\n\n`:'').replace('{{history}}',hist?hist+'\n\n':'').replace('{{question}}',String(q).slice(0,this.MAX_Q));
    // "From …" under an answer names only what the question really touched (a word of it in the unit's title), three at most.
    return {text,used:got.filter(u=>u.hit>=3).slice(0,3).map(u=>({src:u.src,title:u.title}))}; },

  /* ---- the answer ---- */
  NO_FIGURE:"I don't have that figure in your list or our catalogue, so I won't guess it.", NO_SALES:"I can't say what sells here: all I have is the list, the cocktails and the menu.",
  clean(j,raw,promptText){ const s=x=>typeof x==='string'?x.replace(/\s+/g,' ').trim():''; let answer=s(j&&j.answer)||TeamVinny.loose(raw,'answer')||'', note=s(j&&j.note);
    if(!answer) return null;
    const known=new Set(); SellerVinny._amounts(promptText).forEach(n=>{ known.add(n); known.add(Math.round(n)); });
    const bad=t=>SellerVinny._amounts(t).some(n=>!known.has(n));
    if(SellerVinny.SALES.test(answer)) return {answer:this.NO_SALES,note:'',wines:[],held:'sales'};
    if(bad(answer)) return {answer:this.NO_FIGURE,note:'',wines:[],held:'figure'};
    if(note&&(bad(note)||SellerVinny.SALES.test(note))) note='';
    return {answer,note,wines:this.wines(j,answer)}; },
  /* The catalogue bottles an answer is about, shown under it as pills that open each one's card: the ids Vinny gave, kept
     only where the catalogue has them; when he gave none, any bottle the answer names in full. WINES_MAX at most. */
  WINES_MAX:12,
  wines(j,answer){ const out=[], add=id=>{ if(typeof id==='string'&&!out.includes(id)&&SellerCatalogue.item(id)) out.push(id); };
    (Array.isArray(j&&j.wines)?j.wines:[]).forEach(add);
    if(out.length) return out.slice(0,this.WINES_MAX); // his own list stands: a name alone can't tell a magnum from its 750ml
    const a=' '+this._norm(answer)+' '; SellerCatalogue.items().forEach(i=>{ const n=this._norm(SellerCatalogue.short(i)); if(n.split(' ').length>=2&&a.includes(' '+n+' ')) add(i.id); });
    return out.slice(0,this.WINES_MAX); },
  ask(q,opt={}){ q=String(q||'').trim(); if(!q) return Promise.reject(new Error('Ask a question first.'));
    const p=this.prompt(q,opt.focus); let usage=null; const hear=e=>{ if(e.detail&&e.detail.purpose===this.PURPOSE) usage={model:e.detail.model,usage:e.detail.usage,ms:e.detail.ms}; };
    window.addEventListener('vinterest:claude-usage',hear);
    return window.claude.complete({purpose:this.PURPOSE,messages:[{role:'user',content:p.text}]}).then(raw=>{ let j=null; try{ j=TeamData._json(raw); }catch(e){}
      const r=this.clean(j,raw,p.text); if(!r) throw new Error("Vinny couldn't answer that just now. Try again.");
      const out={q,answer:r.answer,note:r.note,wines:r.wines||[],held:r.held||null,used:r.held?[]:p.used.slice(0,4),usage}; this.history.push({q,a:r.answer}); this.history=this.history.slice(-6); this.last=out; return out;
    }).finally(()=>window.removeEventListener('vinterest:claude-usage',hear)); },
  reset(){ this.history=[]; this.last=null; },
  /* Three questions worth asking from where the rep is: about the open bottle, else about the visit. */
  suggest(tab,focusId){ const i=focusId?SellerCatalogue.item(focusId):null, v=SellerMatch.venue().name;
    if(i){ const g=(i.grapes||[])[0], kind=SellerMatch.shape(i).kind, name=SellerCatalogue.short(i);
      return [kind==='fortified'||kind==='sweet'?'How long does it keep once opened?':kind==='sparkling'?'What does traditional method mean?':g?`What does ${g} taste like?`:`How would you describe ${name}?`, `Which dish on the menu suits ${name} best?`, 'What else do we have like this, for less?']; }
    if(tab==='bring') return ['What temperature should I serve the reds at?','Which order should we taste them in?','What should I open first if time is short?'];
    if(tab==='catalogue') return ['What do we have that suits the tuna carpaccio?','Which of ours is the easiest pour by the glass?','What is the difference between Amarone and Ripasso?'];
    return [`What is ${v} missing by the glass?`,'What is the difference between Reserva and Gran Reserva?','Which of our wines suits the steak frites?']; },
};
