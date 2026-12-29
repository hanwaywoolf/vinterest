/* Vinterest — LearnNext: what to learn after a scan, from the wine in hand.

   Shown on the "Keep learning" step after rating or saving a wine. In order, and only what isn't
   finished: the Wine Basics topic for its type, its region, its grape, the next beginner article,
   then unread articles about this region or grape. A region or grape past the free allowance
   comes back as a Pro tile ("Unlock with Pro"). Each tile says why it's there. */
const LearnNext = {
  TYPE_TOPIC:{red:'red_grapes',white:'white_grapes',rose:'rose',sparkling:'sparkling',orange:'orange',dessert:'sweet_fortified',fortified:'sweet_fortified'},
  MAX:5,

  _topicTile(wine){
    const t=WineDNA._t(wine.type), id=this.TYPE_TOPIC[t];
    const topic=id&&QUIZ_TOPICS.find(x=>x.id===id);
    if(!topic) return null;
    const pool=QuizMastery.topicPool(id), p=QuizMastery.progress('topic:'+id,pool);
    // Core done: the deeper bank (BasicsBank) is what's next for the type, while any of it is left.
    if(p.total&&p.correct===p.total){
      const b=typeof BasicsBank!=='undefined'?BasicsBank.summary(id):null; if(!b||!b.has||!b.left) return null;
      return {kind:'topic',key:'topic:'+id,icon:topic.iconName||'wine',col:topic.color,title:`${topic.label}: go deeper`,
        why:`You've finished the basics. ${b.left} more questions are waiting${b.workingName?`, next at ${b.workingName}`:''}.`,
        progress:`Level ${b.level} of ${b.top}`,config:{mode:'practice',topicId:id}};
    }
    return {kind:'topic',key:'topic:'+id,icon:topic.iconName||'wine',col:topic.color,title:`${topic.label}: the basics`,
      why:`You're drinking ${t==='rose'?'a rosé':t==='sparkling'?'a sparkling wine':`a ${t==='dessert'||t==='fortified'?t+' wine':t}`}. ${topic.desc}.`,
      progress:p.correct?`${p.correct}/${p.total} answered`:`${p.total} questions`,config:{mode:'practice',topicId:id}};
  },

  _regionTile(wine){
    const r=Regions.resolve(wine); if(!r) return null;
    const K=KNOWLEDGE.regions[r]||{};
    if(!RegionUnlocks.isUnlocked(r)) return {kind:'region',key:'region:'+r,locked:'regions',icon:'map',title:r,why:`Where this wine is from. You've used your ${FREE_REGION_CAP} free regions.`};
    if(RegionQuizBank.isComplete(r)) return null;
    const p=RegionQuizBank.get(r)&&RegionQuizBank.progress(r);
    return {kind:'region',key:'region:'+r,region:r,icon:'map',title:`${r} quiz`,
      why:`Where this wine is from: ${[(K.keyGrapes||[]).slice(0,2).join(' and '),K.classification].filter(Boolean).join(', ')}.`,
      progress:p&&p.correct?`${p.correct}/${p.total} answered`:null};
  },

  _grapeTile(wine){
    const g=GrapeUnlocks.key((wine.grapes||[])[0]); if(!g) return null;
    const lead=wine.blend||(wine.grapes||[]).length>1?' leads this blend':' is the grape in this wine';
    if(!GrapeUnlocks.isUnlocked(g)){
      // A guessed grape isn't unlocked by the scan; only offer Pro when the free allowance is the reason.
      const capped=!Entitlement.isPro()&&GrapeUnlocks.count()>=FREE_GRAPE_CAP;
      return capped&&wine.grapes_basis!=='typical'?{kind:'grape',key:'grape:'+g,locked:'grape-library',icon:'grape',title:g,why:`${g}${lead}. You've used your ${FREE_GRAPE_CAP} free grapes.`}:null;
    }
    if(grapeQuizComplete(g)) return null;
    const bank=grapeQuizBank(g), p=bank&&QuizMastery.progress('grape:'+g,bank);
    return {kind:'grape',key:'grape:'+g,grape:g,icon:'grape',title:`${g} quiz`,why:`${g}${lead}: what it tastes like, and why.`,
      progress:p&&p.correct?`${p.correct}/${p.total} answered`:null};
  },

  _onRampTile(){
    const list=typeof ON_RAMP!=='undefined'?ON_RAMP:[];
    const i=list.findIndex(a=>!LearnProgress.onRampDone(a.id));
    if(i<0) return null;
    const a=list[i];
    return {kind:'onramp',key:'onramp:'+a.id,idx:i,icon:'book',title:a.title,why:a.subtitle,progress:a.readTime?`${a.readTime} read`:null};
  },

  _articleTiles(wine,wines){
    try{ ContentEngine.refreshShelf(wines,6); }catch(e){}
    const r=Regions.resolve(wine)||wine.region, g=GrapeUnlocks.key((wine.grapes||[])[0]);
    const shelf=ContentEngine.openShelf(wines);
    return shelf.filter(s=>!LearnProgress.articleDone(s.id)&&!ContentEngine.stubLocked(s)
        &&s.slots&&((r&&s.slots.region===r)||(g&&s.slots.grape===g)))
      .map(s=>({kind:'article',key:'article:'+s.id,stub:s,icon:s.iconName||'read',title:s.title,why:s.subtitle,progress:`Written for you${s.readTime?` · ${s.readTime} read`:''}`}));
  },

  /* Home's "Up next": one main thing to do and two more. A first scan for someone with no wines;
     then the next unread Written for you piece, the next beginner article (unless they skip the
     on-ramp), a refresher for the set whose answers have faded most (KnowledgeMap.refreshers), the step that closes their biggest Mastery gap (KnowledgeMap.focus: what they drink most and know least), and the next Wine Skills guide. */
  home(wines){
    wines=wines||WineHistory.getAll();
    const out=[];
    if(!wines.length) out.push({kind:'scan',key:'scan',icon:'camera',title:'Scan your first bottle',why:'Your match, your WineDNA and the pieces written for you all start from a label.'});
    // The match is the reason to scan, so until the type they drink most has TasteMatch.MIN_SCORED
    // rated wines the first thing on Home is that meter: rate what's waiting, or scan a bottle.
    const m=this._matchTile(wines); if(m) out.push(m);
    const unread=(()=>{ try{ return ContentEngine.openShelf(wines).filter(s=>!LearnProgress.articleDone(s.id)&&!ContentEngine.stubLocked(s)); }catch(e){ return []; } })();
    if(unread[0]) out.push({kind:'article',key:'article:'+unread[0].id,stub:unread[0],icon:unread[0].iconName||'read',title:unread[0].title,why:ContentEngine.because(unread[0],wines),progress:`Written for you${unread[0].readTime?` · ${unread[0].readTime}`:''}`});
    // The beginner series leads for a beginner; someone who has rated MIN_SCORED wines of a type
    // is past "what is acidity", so for them it waits behind the pieces written for them and their gap.
    const onRamp=UserPrefs.skipsOnRamp()?null:this._onRampTile();
    if(onRamp&&!this._seasoned(wines)) out.push(onRamp);
    // Answers fading (past their review date): the set that's faded most, as a quick refresher.
    const fade=(()=>{ try{ return KnowledgeMap.refreshers()[0]; }catch(e){ return null; } })();
    if(fade) out.push({...fade.learn,key:'refresh:'+fade.label,icon:'bolt',title:`Refresh ${fade.label}`,
      why:`${fade.fading} of its ${fade.total} answers are fading. A quick quiz brings them back.`});
    const gap=wines.length?KnowledgeMap.summary(wines).gap:null;
    if(gap&&gap.next) out.push({kind:'mastery',key:'gap:'+gap.label,icon:'trophy',title:gap.next.label,why:gap.why?`${gap.why} It counts towards your Mastery.`:`Your biggest gap: ${gap.label}. Closing it counts towards your Mastery.`,next:gap.next});
    const g=Guides.queue()[0];
    if(g) out.push({kind:'guide',key:'guide:'+g.id,guide:g.id,icon:g.iconName||'book',title:g.title,why:`Wine Skills · ${Guides.group(g.group).label}`,progress:`${g.readTime} read`});
    if(onRamp&&this._seasoned(wines)) out.push(onRamp);
    return {primary:out[0]||null,more:out.slice(1,3),unread,all:out};
  },
  /* Home as one path (Carey, 26 Dec 2026, direction C of three mockups: Up next, Written for you and
     progress were three sections saying one thing). Everything worth doing next, in order, as steps
     towards their next level: the bottles waiting for a rating (WineHistory.pending, two at most),
     then what home() already ranks (the refresher, the gap, the next piece, the guide), then more
     unread pieces, PATH_MAX (7) in all. `headline` says the first of it in a sentence. Each step:
     {kind: rate|quiz|read|scan, key, title, why, meta, item | wine}. No XP is promised per step:
     what a step earns depends on the answers given. */
  PATH_MAX:7, PATH_RATE:2,
  _num(n){ return ['No','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten'][n]||String(n); },
  path(wines){
    wines=wines||WineHistory.getAll();
    const h=this.home(wines), steps=[], seen={};
    const add=x=>{ if(x&&!seen[x.key]&&steps.length<this.PATH_MAX){ seen[x.key]=1; steps.push(x); } };
    let pend={toScore:[],toAsk:[]}; if(wines.length){ try{ pend=WineHistory.pending(); }catch(e){} }
    const waiting=pend.toScore.map(w=>[w,false]); // a shelf check not yet answered is Home's own question
    waiting.slice(0,this.PATH_RATE).forEach(([w,ask])=>{
      let why=ask?'Saved for later. Did you open it?':'Waiting for your rating.';
      try{ const m=TasteMatch.assess(w,wines); if(!ask&&m&&m.expected!=null) why=`Your other ${(WineDNA.NOUNS[TasteMatch._typeKey(w)]||['wine','wines'])[1]} say about ${Math.round(m.expected)}.`; }catch(e){}
      add({kind:'rate',key:'rate:'+w.name+'|'+w.vintage,title:WineDNA.nameYear(w),why,meta:WineDNA.ago(w.last_scanned||w.scanned_at),wine:w});
    });
    const KIND={article:'read',onramp:'read',guide:'read',scan:'scan',match:'rate'};
    const step=it=>({kind:KIND[it.kind]||'quiz',key:it.key,title:it.title,why:it.why,meta:it.kind==='article'&&it.stub?it.stub.readTime:(KIND[it.kind]==='read'?(it.progress||''):(KIND[it.kind]?'':'5 questions')),item:it});
    h.all.forEach(it=>add(step(it)));
    h.unread.slice(0,3).forEach(st=>add(step({kind:'article',key:'article:'+st.id,stub:st,title:st.title,why:ContentEngine.because(st,wines)})));
    const fade=steps.find(x=>/^refresh:/.test(x.key)), n=waiting.length;
    const rate=n?`${this._num(Math.min(n,10))} bottle${n===1?'':'s'} to rate`:'';
    const slip=fade?`${fade.key.slice(8)} is slipping`:'';
    const headline=rate&&slip?`${rate}, and ${slip}.`:rate?`${rate}.`:slip?`${slip}.`:steps[0]?({read:'Something to read, written for you.',quiz:'A quick quiz is next.',rate:'A few ratings unlock your match.',scan:'It starts with one bottle.'}[steps[0].kind]):'You\'re all caught up.';
    return {headline,steps,waiting:n};
  },
  /* Home's headline as a short turn of things to do (Carey, 28 Dec 2026): three to five lines, each a
     tap into the app: the bottles to rate, a set that's fading, the next quiz, the next read, their
     sommelier script once their wines have moved on from the one last written, and Explore Next's
     pick. `more` is what Home's own taste panel knows: {type:{key,noun}, script:true when the cached
     script is behind their wines, pick}. Each: {key, head, sub, step} or {key, head, sub, go}. */
  PROMPTS_MAX:5, SUB_MAX:78,
  // A payoff line that fits two lines on a phone: whole sentences only. One that still runs long
  // loses its last sentence, then its last clause, never a word mid-thought.
  _fitLine(t){ t=String(t||'').replace(/\s+/g,' ').trim(); if(t.length<=this.SUB_MAX) return t;
    const sents=t.match(/[^.!?]+[.!?]+/g)||[t]; let out='';
    for(const x of sents){ if((out+x).trim().length>this.SUB_MAX) break; out+=x; }
    if(out.trim()) return out.trim();
    const first=sents[0].trim(), cut=first.slice(0,this.SUB_MAX), at=Math.max(cut.lastIndexOf(': '),cut.lastIndexOf(', '));
    return (at>20?cut.slice(0,at):cut.slice(0,cut.lastIndexOf(' '))).replace(/[\s,;:·(]+$/,'')+'.'; },
  prompts(path,more){
    more=more||{}; const out=[], steps=(path&&path.steps)||[], n=(path&&path.waiting)||0;
    const rate=steps.find(x=>x.kind==='rate'&&x.wine), fade=steps.find(x=>/^refresh:/.test(x.key));
    const quiz=steps.find(x=>x.kind==='quiz'&&x!==fade), read=steps.find(x=>x.kind==='read'), first=steps.find(x=>x.kind==='scan'||(x.kind==='rate'&&!x.wine));
    /* Each turn is an invitation: a hook that names the thing (the bottle, the grape, the piece, the
       style), one payoff line written here to fit (what they get, or the number that makes it
       theirs), and the button's own words. Never a reason borrowed from another screen and cut to
       length: that read as a sentence that stopped halfway (Carey, 28 Dec 2026). */
    const wines=more.wines||[], bottles=k=>`${k} bottle${k===1?'':'s'}`;
    const subj=t=>String(t||'').replace(/^(take|start|finish|refresh)\s+(the\s+|your\s+)?/i,'').replace(/\s+quiz$/i,'').replace(/:\s*(the basics|go deeper)$/i,'').trim();
    const had=q=>{ const lc=String(q).toLowerCase(); return wines.filter(w=>(w.grapes||[]).some(g=>String(WineDNA.grape(g)||g).toLowerCase()===lc)||String(WineDNA.region(w)||'').toLowerCase()===lc).length; };
    if(rate){ let exp=null; try{ const m=TasteMatch.assess(rate.wine,wines.length?wines:undefined); if(m&&m.expected!=null) exp=Math.round(m.expected); }catch(e){}
      out.push(n===1?{key:'rate',head:`How was the ${rate.title}?`,sub:exp?`We'd have guessed ${exp}. Tell us how close that is.`:'One tap, and your matches get sharper.',cta:'Rate it',step:rate}
        :{key:'rate',head:`${this._num(Math.min(n,10))} bottles are waiting on you.`,sub:exp?`Start with the ${rate.title}: we'd have guessed ${exp}.`:`Start with the ${rate.title}.`,cta:'Rate the first',step:rate}); }
    if(fade){ const r=fade.key.slice(8), k=(String(fade.why||'').match(/(\d+)/)||[])[1];
      out.push({key:'refresh',head:`${r} is slipping.`,sub:k?`${k} answers are fading. Two minutes brings them back.`:'Two minutes brings it back.',cta:'Refresh it',step:fade}); }
    // The bottle at home to open (Cellar.tonight), once they keep a cellar.
    if(more.cellar){ const c=more.cellar; out.push({key:'cellar',head:`Open the ${WineDNA.nameYear(c.w)}.`,sub:c.why,cta:'See your cellar',go:{screen:'cellar'}}); }
    if(first) out.push({key:'start',head:first.kind==='scan'?'It starts with one bottle.':'A few ratings unlock your match.',sub:first.kind==='scan'?'Scan a label and see what it says about your taste.':'Rate the bottles you\'ve had and every scan comes with a match.',cta:first.kind==='scan'?'Scan a bottle':'Rate them',step:first});
    if(quiz){ const q=subj(quiz.title), k=q?had(q):0, pct=(String(quiz.why||'').match(/(\d+)%/)||[])[1];
      const basics=/\bbasics$/i.test(q);
      out.push({key:'quiz',head:!q?'Five quick questions.':basics?`Test your ${q.replace(/\s*basics$/i,'').toLowerCase()} basics.`:`How well do you know ${q}?`,
        sub:k>1&&pct?`${bottles(k)} in and ${pct}% mastered. Five questions to move it.`:k>1?`You've had ${bottles(k)} of it. Five questions, two minutes.`:'Five questions, about two minutes.',cta:'Take the quiz',step:quiz}); }
    if(read){ let w=null; try{ w=read.item&&read.item.stub?ContentEngine.becauseWine(read.item.stub,wines.length?wines:undefined):null; }catch(e){}
      const kind=read.item&&read.item.kind;
      const mins=String(read.meta||'').replace(/\s*read$/i,'').trim();
      out.push({key:'read',head:/[?!]$/.test(String(read.title).trim())?String(read.title).trim():`${String(read.title).replace(/[.\s]+$/,'')}.`,sub:w&&w.rating>0?(on=>on?`On ${on}, from the ${WineDNA.shownName(w)} you rated ${w.rating}.`:`Written from the ${WineDNA.shownName(w)} you rated ${w.rating}.`)(Headlines.subject(read.item.stub.slots)):kind==='guide'?'A Wine Skills guide, with three questions to check it stuck.':kind==='onramp'?'A short read that makes the rest of wine easier.':'Written for you, from the bottles you\'ve had.',cta:mins?`Read it · ${mins}`:'Read it',step:read}); }
    if(more.script&&more.type) out.push({key:'script',head:`Your ${more.type.one} script has new lines.`,sub:'What to say to a sommelier, rewritten from your latest ratings.',cta:'See what to say',go:{dna:more.type.key,section:'scripts'}});
    if(more.pick&&more.pick.style){ const st=more.pick.style, sh=more.pick.shares&&String(more.pick.shares).replace(/^(a |an )/,'');
      out.push({key:'try',head:`You'd like ${st.name}.`,sub:sh?`The ${sh} you go for, with something new.`:`A new corner of ${more.type?more.type.noun:'wine'}, close to what you rate best.`,cta:'See why',go:{style:more.pick}}); }
    if(!out.length) out.push({key:'done',head:(path&&path.headline)||'You\'re all caught up.',sub:''});
    return out.slice(0,this.PROMPTS_MAX).map(x=>({...x,sub:this._fitLine(x.sub)}));
  },
  /* Rated at least TasteMatch.MIN_SCORED wines of one type: their match is live, so they're not a beginner here. */
  _seasoned(wines){
    const n={}; (wines||[]).forEach(w=>{ if(w.rating>0){ const t=TasteMatch._typeKey(w); n[t]=(n[t]||0)+1; } });
    return Object.values(n).some(c=>c>=TasteMatch.MIN_SCORED);
  },
  /* "1 of 3 reds rated" for the type they have most of, until its match is live. Opens the unrated
     bottles of that type in My Wines when there are any, else the camera. */
  _matchTile(wines){
    const c={}; (wines||[]).forEach(w=>{ const t=TasteMatch._typeKey(w); if(t) c[t]=(c[t]||0)+1; });
    const type=Object.entries(c).sort((a,b)=>b[1]-a[1]).map(e=>e[0])[0];
    if(!type) return null;
    const p=FirstScan.progress({type},wines);
    if(p.ready) return null;
    const unrated=wines.filter(w=>TasteMatch._typeKey(w)===type&&!(w.rating>0)&&!Cellar.unopened(w)).length;
    const noun=p.left===1?p.one:p.many;
    return {kind:'match',key:'match:'+type,type,icon:'wine',n:p.n,need:p.need,unrated,
      progress:`${p.n} of ${p.need} ${p.many} rated`,
      title:`Rate ${p.left} more ${noun} and every ${p.one} comes with a match`,
      why:unrated?`${unrated} of your ${p.many} ${unrated===1?'is':'are'} waiting for a rating.`:`Worked out from your own ratings, not a critic's.`};
  },

  forWine(wine,wines){
    if(!wine) return [];
    wines=wines||WineHistory.getAll();
    const tiles=[this._topicTile(wine),this._regionTile(wine),this._grapeTile(wine),this._onRampTile(),...this._articleTiles(wine,wines)].filter(Boolean);
    const seen=new Set();
    const out=tiles.filter(t=>!seen.has(t.key)&&seen.add(t.key)).slice(0,this.MAX);
    if(!out.length) out.push({kind:'explore',key:'explore',icon:'compass',title:'Explore Next',why:'You\'ve covered everything about this wine. Find a new style that shares its DNA.'});
    return out;
  },
};
