/* Vinterest — ScanFlow: the non-UI parts of the scan result screen.

   How a scanned wine maps onto one already saved, price context in their currency, and turning a Blind Call
   guess into the "compared with the label" taps the rating step offers. */
const ScanFlow = {
  /* A shelf scan's answer (prompts/shelf-scan.txt) as list entries: {wines, unread}. One entry per
     wine (the same bottle read twice is one), each named producer first;
     `unread` is how many other bottles Claude says it couldn't read. Throws on an answer that isn't JSON
     or says there were no bottles. */
  /* A list's or shelf's grapes ("Grenache, Cinsault"): the lead one for the row, all of them for the match. */
  listGrapes(g){ const all=WineDNA.cleanGrapes(String(g||'')).grapes.slice(0,3); return all.length?{grape:all[0],grapes:all}:{grape:''}; },
  shelfWines(text){
    let t=String(text||'').replace(/```json|```/g,'').trim();
    const a=t.indexOf('{'), b=t.lastIndexOf('}');
    if(a>=0&&b>a) t=t.slice(a,b+1);
    const data=JSON.parse(t);
    if(data.error) throw new Error(data.error);
    const seen=[], wines=[];
    (data.wines||data.results||[]).forEach(w=>{
      const year=Number(w.vintage||w.v), producer=String(w.producer||w.pr||'').trim();
      // The name as a label reads it, producer first ("Viña Ardanza Reserva"), which is also how a
      // scanned bottle of it is saved, so a shelf bottle finds the one already in My Wines.
      const bare=String(w.name||w.n||'').trim();
      const full=!bare?producer:producer&&bare.toLowerCase().indexOf(producer.toLowerCase())<0?producer+' '+bare:bare;
      const e={name:full,producer,type:w.type||w.t||'red',region:w.region||w.r||'',country:w.country||w.c||'',
        vintage:year>=1900&&year<=2100?year:null,price:String(w.price||w.p||'').trim(),...this.listGrapes(w.grape||w.g),style:w.style||w.s||'',peak_years:w.k||'',...(w.l?{label_says:String(w.l).trim()}:{})};
      if(!e.name) return;
      if(seen.some(x=>WineHistory.same(x,e))) return;
      seen.push(e); wines.push(e);
    });
    return {wines,unread:Math.max(0,Math.round(Number(data.unread!=null?data.unread:data.u)||0))};
  },

  /* The camera's starting zoom: the main (1x) lens, as on Android. A WebKit camera on an iPhone with
     an ultra-wide lens ("Back Triple Camera", "Back Dual Wide Camera") reports the ultra-wide as its
     widest zoom, so taking the minimum opened on 0.5x and the label sat small in the frame. Zoom 1
     where the camera counts the main lens as 1 (min under 1), the main lens's 2 where it counts the
     ultra-wide as 1, else the widest (some Android phones open on a 2x telephoto). */
  /* `mode` shelf pulls back to WIDE_ZOOM (0.7) of the main lens where the camera can go wider
     (Carey, 28 Dec 2026: a whole page needed the phone held well back from the table, which looks odd
     in a restaurant): at 0.7 a page fills the frame from about a forearm away, and the main lens's
     detail is mostly kept, where the full ultra-wide bends and softens small print. */
  WIDE_ZOOM:0.7,
  /* What the camera is asked for. Left to itself Android Chrome gives a page 640 by 480, too little for a
     wine list's small print. 4:3 is the sensor's own shape, so nothing is cut from the view; `ideal`,
     so a camera without it still opens. */
  CAMERA:{facingMode:'environment',width:{ideal:1920},height:{ideal:1440}},
  /* The largest box of the picture's shape (width over height) that fits a space. */
  pageFit(W,H,shape){ if(!(W>0&&H>0&&shape>0)) return {w:0,h:0}; const w=Math.min(W*0.96,H*shape); return {w:Math.floor(w),h:Math.floor(w/shape)}; },
  cameraZoom(caps,label,mode){
    const z=caps&&caps.zoom;
    if(!z||typeof z.min!=='number') return null;
    const max=typeof z.max==='number'?z.max:z.min;
    const clamp=(v)=>Math.min(max,Math.max(z.min,v));
    const main=z.min<1?clamp(1):/triple|dual wide/i.test(String(label||''))?clamp(2):z.min;
    return mode==='shelf'?clamp(main*this.WIDE_ZOOM):main; // a list has the whole picture at the camera app's own 1x (CAMERA, pageFit)
  },
  /* The part of the camera's picture inside the red frame, in the picture's own pixels. The preview
     fills the screen with object-fit: cover, so it's scaled up and cut at two edges; the frame is a
     box on the screen. Only what's inside it is sent and shown, so the scan reads what was framed. */
  frameCrop(vw,vh,view,frame){
    if(!vw||!vh||!view||!frame||!view.width||!view.height) return {sx:0,sy:0,sw:vw,sh:vh};
    const s=Math.max(view.width/vw,view.height/vh);
    const ox=view.left+(view.width-vw*s)/2, oy=view.top+(view.height-vh*s)/2;
    const x0=Math.max(0,(frame.left-ox)/s), y0=Math.max(0,(frame.top-oy)/s);
    const x1=Math.min(vw,(frame.left+frame.width-ox)/s), y1=Math.min(vh,(frame.top+frame.height-oy)/s);
    if(x1-x0<16||y1-y0<16) return {sx:0,sy:0,sw:vw,sh:vh};
    return {sx:Math.round(x0),sy:Math.round(y0),sw:Math.round(x1-x0),sh:Math.round(y1-y0)};
  },
  /* A tap on the preview as a point of the camera's picture, 0 to 1 each way: what a camera that
     takes pointsOfInterest focuses on. */
  focusPoint(vw,vh,view,x,y){
    if(!vw||!vh||!view||!view.width) return null;
    const s=Math.max(view.width/vw,view.height/vh);
    const ox=view.left+(view.width-vw*s)/2, oy=view.top+(view.height-vh*s)/2;
    const c=(v)=>Math.min(1,Math.max(0,v));
    return {x:c((x-ox)/s/vw),y:c((y-oy)/s/vh)};
  },
  /* What a tap asks the camera for, from what it says it can do: focus on that point (Android
     Chrome), else a fresh single focus, else continuous focus started again. Null when the camera
     offers no focus control (an iPhone's web camera focuses by itself and takes none). */
  focusConstraints(caps,pt){
    if(!caps) return null;
    const modes=Array.isArray(caps.focusMode)?caps.focusMode:[];
    const c={};
    if(caps.pointsOfInterest!==undefined&&pt) c.pointsOfInterest=[pt];
    if(modes.includes('single-shot')) c.focusMode='single-shot';
    else if(modes.includes('continuous')) c.focusMode='continuous';
    return Object.keys(c).length?c:null;
  },

  /* The label-reading prompt with this year filled in: a vintage on the neck or a seal is read even
     when it's last year's or this year's, which the model otherwise took for too new and dropped. */
  labelPrompt(){ return ContentEngine.fillTpl(_loadTextSync('prompts/label-scan.txt'),{year:new Date().getFullYear()}); },

  /* A wine saved from a wine list has no tasting notes or food pairings (the list prompt only reads
     name, type, region, grape and style), and often no grapes. Its screen fills them in once
     (purpose wine_details, prompts/wine-details.txt) and they're saved onto the wine, so it never
     asks again. Grapes it adds are the ones the wine is usually made from: grapes_basis 'typical'.
     The same call gives the style figures its type should have and hasn't (texture on a white from an early
     scan or a list, bubbles on a sparkling wine): only the gaps are filled, never a figure it has, and a
     wine is asked about its style once (style_asked). */
  styleGaps(w){ return (WineDNA.AXES_FOR[WineDNA._t(w&&w.type)]||[]).filter(k=>typeof w[k]!=='number'); },
  needsNotes(w){ return !!(w&&w.name)&&!((w.tasting_notes||[]).length); },
  needsDetails(w){ return this.needsNotes(w)||(!!(w&&w.name)&&!w.style_asked&&this.styleGaps(w).length>0); },
  _detailsAsked:{},
  async fillDetails(w){
    w=WineDNA.cleanWine(w); if(!this.needsDetails(w)) return w;
    const key=(w.name+'|'+(w.vintage||'')).toLowerCase();
    if(this._detailsAsked[key]) return this._detailsAsked[key];
    const run=(async()=>{
      const about=[w.name,w.producer&&`by ${w.producer}`,w.vintage>0?String(w.vintage):'NV',w.type&&`(${w.type})`,
        [w.region,w.country].filter(Boolean).join(', '),(w.grapes||[]).length?`grapes: ${w.grapes.join(', ')}`:''].filter(Boolean).join(' ');
      const prompt=ContentEngine.fillTpl(_loadTextSync('prompts/wine-details.txt'),{wine:about});
      const text=await window.claude.complete({purpose:'wine_details',messages:[{role:'user',content:prompt}]});
      let c=String(text||'').replace(/```json|```/g,'').trim(); const a=c.indexOf('{'), b=c.lastIndexOf('}');
      const d=JSON.parse(a>=0&&b>a?c.slice(a,b+1):c);
      const list=(x)=>(Array.isArray(x)?x:[]).map(v=>String(v||'').trim()).filter(Boolean).slice(0,3);
      const patch={style_asked:true};
      if(this.needsNotes(w)){ patch.tasting_notes=WineDNA.capNotes(list(d.tasting_notes)); if(!patch.tasting_notes.length) throw new Error('no tasting notes'); }
      if(!String(w.description||'').trim()&&typeof d.description==='string'&&d.description.trim()&&!WineDeep.HEDGE.test(d.description)) patch.description=d.description.trim();
      const st=d.style&&typeof d.style==='object'?d.style:{};
      this.styleGaps(w).forEach(k=>{ if(typeof st[k]==='number'&&st[k]>=0&&st[k]<=1) patch[k]=st[k]; });
      if(!(w.food_pairings||[]).length) patch.food_pairings=list(d.food_pairings);
      if(!(w.grapes||[]).length){ const g=WineDNA.cleanGrapes(Array.isArray(d.grapes)?d.grapes:[]); if(g.grapes.length) Object.assign(patch,{grapes:g.grapes,blend:g.grapes.length>1,grapes_basis:'typical'}); }
      const saved=WineHistory.find(w);
      if(saved) WineHistory.update(saved.name,saved.vintage,patch);
      return {...w,...patch};
    })();
    this._detailsAsked[key]=run;
    run.catch(()=>{ delete this._detailsAsked[key]; });
    return run;
  },

  /* A fresh scan of a wine already saved under a slightly different name takes the saved
     identity, so scores and history stay on one entry. It also keeps the saved reading of the
     label (style, grapes, region): Claude's estimates vary a little from scan to scan, and the
     same bottle shouldn't get a different match each time it's scanned. Corrections go through Edit. */
  STABLE_FIELDS:['type','body','tannins','acidity','sweetness','texture','effervescence','grapes','blend','grapes_basis','grape_shares','region','sub_region','country'],
  /* `source` 'label' when the reading is off the bottle itself. A wine not saved yet is settled against
     the reading kept from a list, a shelf or a search (WineReadings), so its match doesn't depend on
     how it was scanned; `was` is what it was matched on before when the label has corrected that. */
  resolve(wine,source){
    if(!wine||!wine.name) return {wine,existing:null,was:null};
    const {wine:settled,existing,was}=WineReadings.one(wine,source);
    if(!existing) return {wine:settled,existing:null,was};
    const kept={};
    // Its best years stay as they were settled, unless this reading found them printed on the label; what the label says is kept once read.
    const had=this.peak(existing), now=this.peak(wine), add={};
    if(had&&!(now&&now.basis==='label'&&had.basis!=='label')) kept.peak=existing.peak||{...had,year:parseInt(existing.vintage,10)}; else if(now) add.peak=wine.peak;
    if(existing.label_says) kept.label_says=existing.label_says; else if(wine.label_says) add.label_says=wine.label_says;
    if(!existing.description&&wine.description) add.description=wine.description;
    // A style figure the saved bottle never had is saved with it, so its own screen matches on what this one did.
    this.styleGaps(existing).forEach(k=>{ if(typeof settled[k]==='number') add[k]=settled[k]; });
    if(Object.keys(add).length) WineHistory.update(existing.name,existing.vintage,add);
    return {wine:{...settled,...kept},existing,was:null};
  },
  /* The second guess on "Is this it?" (the label reader's `alternative`), made safe to act on. It is
     free text, and once came back as "Tony Bish Fat & Sassy Chardonnay (different vintage)", which a
     tap then saved as the wine's name. So it is read here, never used raw:
     - a note in brackets, a lead-in ("possibly", "or") and a year are taken out of the name;
     - if what's left is the same wine as the reading, it isn't another wine: with a year of its own
       it offers that year ({kind:'vintage'}), with a note about the vintage it offers to change the
       year ({kind:'year'}, which opens the edit sheet), otherwise nothing;
     - only a different wine is {kind:'wine'}, with its name, its year when it gave one, and the
       producer kept when the name still holds it. */
  alternative(wine){
    const raw=String(wine&&wine.alternative||'').trim(); if(!raw) return null;
    const noted=/\b(vintage|year)\b/i.test(raw);
    let name=raw.replace(/\([^)]*\)/g,' ').replace(/^\s*(?:or|possibly|perhaps|maybe|likely|could be|it could be)\b[\s:,]*/i,'');
    const ym=name.match(/\b(19[5-9]\d|20[0-4]\d)\b/), year=ym?Number(ym[1]):null;
    if(ym) name=name.replace(ym[0],' ');
    name=name.replace(/\b(?:different|another|other|older|newer|earlier|later|unknown)\s+(?:vintage|year)\b/gi,' ').replace(/\s{2,}/g,' ').replace(/^[\s,;:–—-]+|[\s,;:–—-]+$/g,'').trim();
    const sq=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'');
    const n=sq(name), w=sq(WineDNA.plainName(wine.name)), p=sq(wine.producer);
    const same=!n||n===w||n===p+w||n===w+p||(w.length>=6&&(n===w||(p&&n.replace(p,'')===w.replace(p,''))));
    if(same){
      if(year&&String(year)!==String(wine.vintage||'')) return {kind:'vintage',vintage:year,label:`It's the ${year}`,patch:{vintage:year}};
      return noted?{kind:'year',label:"It's a different year"}:null;
    }
    const keeps=p&&n.includes(p);
    return {kind:'wine',name,vintage:year,label:`It's ${name}${year?' '+year:''}`,patch:{name,producer:keeps?wine.producer:'',...(year?{vintage:year}:{})}};
  },
  /* Only a label Claude couldn't read clearly is worth a "Is this it?" check. */
  needsConfirm(wine,source){
    return source!=='list'&&!!wine&&(wine.confidence==='low'||wine.confidence==='medium');
  },

  /* XP for a scan: the scan itself, weekly streak, and firsts (type, country, grape). With
     {defer:true} (onboarding) the toasts wait for flushToasts(), so they don't cover the
     questions and instead greet the user on Home. */
  _deferred:[],
  flushToasts(){ const a=this._deferred; this._deferred=[]; if(a.length) setTimeout(()=>XPSystem.toast(a),600); },
  awardScanXP(wine,opts){
    const defer=opts&&opts.defer;
    try{ const a=XPSystem[defer?'award':'awardAndToast']([
      {type:'scan'},{type:'weekly_scans'},
      {type:'first_type',value:wine.type},
      {type:'first_country',value:wine.country},
      // A grape that was only guessed for the wine isn't a grape they've met.
      ...(wine.grapes_basis==='typical'?[]:[{type:'new_grape',value:(wine.grapes||[])[0]}]),
      ...((wine.price_usd||0)>=100?[{type:'expensive_wine',wineKey:(wine.name||'')+'_'+(wine.vintage||'')}]:[])
    ]); if(defer&&a) this._deferred.push(...a); }catch(e){}
  },

  /* A confirmed scan opens the learning around the wine: its grape and region, within the free
     allowance (5 each, then Pro). */
  unlockLearning(wine){
    try{ GrapeUnlocks.unlockViaScan(wine); }catch(e){}
    try{ RegionUnlocks.unlock(Regions.resolve(wine)); }catch(e){}
  },

  /* Claude's shop-price estimate from the label scan, converted to the user's currency, or null. */
  shopPrice(wine,curr){
    curr=curr||Regional.current();
    return wine&&wine.price_usd>0?Math.round(wine.price_usd*(USD_FX[curr.code]||1)):null;
  },
  /* The shop price to compare against: {mid, tier?, note?}. The label scan's price is one rough
     field among twenty, so the dedicated price lookup (fetchRetailEstimate: this producer and
     cuvée, in the user's market and currency, cached per wine) is used whenever it answers; the
     label figure is the instant placeholder and the fallback. In Travel Mode that lookup is what
     gives local prices (Bordeaux costs less in France than a converted US price suggests). */
  shopEstimate(wine,curr){
    curr=curr||Regional.current();
    const label=this.shopPrice(wine,curr);
    return fetchRetailEstimate(wine,curr).then(d=>d&&d.mid!=null?d:(label!=null?{mid:label}:null)).catch(()=>label!=null?{mid:label}:null);
  },
  money(v,curr){ curr=curr||Regional.current(); return v!=null?`${curr.base}${Math.round(v).toLocaleString()}`:null; },
  /* A restaurant list price against the shop estimate. */
  markup(listPrice,shop){
    if(!(listPrice>0)||!(shop>0)) return null;
    const ratio=listPrice/shop;
    return {ratio,text:ratio>=3?'A steep markup on the shop price.':ratio>=2?'A typical restaurant markup.':'A gentle markup: good value on a list.'};
  },

  /* The words for "lighter / as expected / fuller than the label" on each axis. */
  COMPARE:{body:['Lighter','Fuller'],tannins:['Softer','Grippier'],acidity:['Softer','Zingier'],texture:['Crisper','Richer'],sweetness:['Drier','Sweeter'],effervescence:['Softer','Livelier']},
  /* What a Blind Call asks about, and what it pre-fills on the wine: the traits that matter for the
     type (tannins for reds, bubbles for sparkling, texture for whites), and only those the label
     scan gave a figure for. A trait with no figure is never asked: there'd be nothing to score the
     call against, and the wine's own screen couldn't show it (a sparkling wine has no texture). */
  compareAxes(wine){
    const t=WineDNA._t(wine&&wine.type);
    const axes=['red','orange','fortified'].includes(t)?['body','tannins','acidity']
      :t==='sparkling'?['body','acidity','effervescence']:['body','acidity','texture'];
    return axes.filter(k=>typeof (wine&&wine[k])==='number');
  },
  /* The reveal (ScanReveal, pwa-reveal.jsx): the few things worth knowing about a scan, as scenes
     that play for about fifteen seconds before the result. Everything here is already computed or
     checked: the match from TasteMatch, the traits from the label estimate, the grape and the
     place from knowledge.json, one line to say from the scan cards (Claude) once it has arrived.
     Nothing is invented for the sake of a scene: a scene without its facts is left out. */
  REVEAL_TRAITS:3,
  /* How long a scene stays: time to read its words at an unhurried READ_WPM, plus REVEAL_LEAD for
     the picture to arrive (the dial sweeping up, the pin dropping), never under REVEAL_MIN_MS.
     `aside` is the small print someone skims rather than reads (what body and tannin mean, a
     grape's callouts): it counts for REVEAL_ASIDE of its words. */
  READ_WPM:260, REVEAL_LEAD:1100, REVEAL_MIN_MS:2300,
  // Scenes whose words land late, behind their picture (the map closes in for over two seconds
  // before the region is described), get that wait back, so reading time starts when there's
  // something to read. Carey, 28 Dec 2026: the region went by too fast and the taste too slowly.
  REVEAL_EXTRA:{match:400,grape:1300,place:3100,say:600}, REVEAL_ASIDE:0.4,
  revealLength(text,key,aside){
    const count=t=>String(t||'').trim().split(/\s+/).filter(Boolean).length, words=count(text)+this.REVEAL_ASIDE*count(aside);
    return Math.max(this.REVEAL_MIN_MS,Math.round(this.REVEAL_LEAD+(this.REVEAL_EXTRA[key]||0)+words*60000/this.READ_WPM));
  },
  /* The vintage card's cache (the Details tab asks Claude for the drinking window once per wine). */
  vintageKey(wine){ return `vinterest_vintage_${(wine.name||'').replace(/\s/g,'_')}_${wine.vintage}`; },
  /* A bottle's best years are settled once and kept on the wine (`peak`: {from, to, basis, year}), so the story,
     its cards, its own screen and the cellar can never say different things (Carey, 29 Dec 2026: one 1978 was past
     its best, at its best until 2030 and at its peak to 2035). The label's own words win (basis 'label'), then the
     reader's judgement at the scan ('style'), then the first answer Claude gave about the wine ('claude'); every
     later prompt is told them (peakLine) and its answer is held to them (keepPeak). They belong to one vintage:
     a year corrected in Edit leaves them behind. */
  peak(w){
    const v=parseInt(w&&w.vintage,10); if(!v||v<1900) return null;
    const ok=(p,basis)=>p&&+p.from>=v&&+p.to>=+p.from&&+p.to<=v+150&&(!p.year||+p.year===v)?{from:+p.from,to:+p.to,basis:p.basis||basis}:null;
    const own=ok(w.peak,'style'); if(own) return own;
    const c=Cache.getText(this.vintageKey(w)); let ci=null; try{ ci=c&&JSON.parse(c); }catch(e){}
    return ci?ok({from:ci.peak_from,to:ci.peak_to},'claude'):null;
  },
  peakLine(w){ const p=this.peak(w); if(!p) return '';
    return p.basis==='label'?`The label itself says this wine is at its best from ${p.from} to ${p.to}: peak_from and peak_to are exactly those years. Say the maker expected it to be at its best then, and be honest about what opening it outside those years is like; never say it is at its best now unless the current year is inside them. `
      :`This app has already told the reader its best years are ${p.from} to ${p.to}: peak_from and peak_to are exactly those years, and nothing you write may disagree with them. `; },
  labelLine(w){ return w&&w.label_says?`Printed on the bottle (true of this wine, and more exact than any general rule; use it and never contradict it): ${String(w.label_says).replace(/[{}"]/g,'')} `:''; },
  /* An answer with a drinking window, held to the bottle's settled years; when none were settled, its years become them and are saved on the wine. */
  keepPeak(w,d){
    if(!d) return d;
    const p=this.peak(w), v=parseInt(w&&w.vintage,10);
    if(p) return {...d,peak_from:p.from,peak_to:p.to,drink_from:Math.min(+d.drink_from||p.from,p.from),drink_to:Math.max(+d.drink_to||p.to,p.to)};
    if(+d.peak_from>=v&&+d.peak_to>=+d.peak_from){ const saved=WineHistory.find(w); if(saved&&!saved.peak) WineHistory.update(saved.name,saved.vintage,{peak:{from:+d.peak_from,to:+d.peak_to,basis:'claude',year:v}}); }
    return d;
  },
  /* The Details tab's vintage card: asked once per wine, kept on the phone; an answer kept from before the
     bottle's years were settled, and saying others, is asked again. Resolves null when there's no answer. */
  async vintageInfo(w){
    const key=this.vintageKey(w), p=this.peak(w); let have=null; try{ const c=Cache.getText(key); have=c?JSON.parse(c):null; }catch(e){}
    if(have&&(!p||(+have.peak_from===p.from&&+have.peak_to===p.to))) return this.keepPeak(w,have);
    const yr=new Date().getFullYear(), n=(v,d)=>(typeof v==='number'?v:d).toFixed(1);
    const prompt=`You are a sommelier. Assess the vintage quality and realistic drinking window for this specific wine. The current year is ${yr}. Wine: ${w.name} ${w.vintage}. Type: ${w.type||'red'}, Region: ${w.region||''}, Country: ${w.country||''}. Grapes: ${(w.grapes||[]).join(', ')||'unknown'}. Body: ${n(w.body,0.65)}, Tannins: ${n(w.tannins,0.55)}, Acidity: ${n(w.acidity,0.6)}${w.abv?`, ABV: ${w.abv}%`:''}. ${this.labelLine(w)}${this.peakLine(w)}Return ONLY valid JSON (no markdown): {"vintage_rating":"Exceptional|Outstanding|Very Good|Good|Average|Unknown","drink_from":${yr},"drink_to":${yr+6},"peak_from":${yr},"peak_to":${yr+3},"note":"one concrete sentence on how this wine is developing right now and why. IMPORTANT: Do NOT include ANY numbers, decimals, percentages, or specific attribute values (like '0.82 tannins' or '82%') anywhere in the sentence. Use only descriptive words like high, low, medium, bold, structured, etc."}`;
    let c=String(await window.claude.complete({purpose:'vintage_info',messages:[{role:'user',content:prompt}]})||'').replace(/```json|```/g,'').trim(); const s=c.indexOf('{'), e=c.lastIndexOf('}');
    const d=this.keepPeak(w,JSON.parse(s>=0&&e>s?c.slice(s,e+1):c)); Cache.set(key,d); return d;
  },
  /* Where a dated bottle is in its life: the years it should drink best, and whether it's young,
     ready or past it today, from its settled years (`peak`; source label, style or claude);
     otherwise a rough estimate from the type and the label's style, said as
     such: reds keep longer the fuller and grippier they are, fortified and sweet wines longest,
     rosé and light whites least. Sparkling: vintage ones keep, NV is for now. */
  drinkWindow(wine,now){
    const v=parseInt(wine&&wine.vintage,10); if(!v||v<1900) return null;
    const year=(now?new Date(now):new Date()).getFullYear();
    let from,to,source='estimate';
    const p=this.peak(wine);
    if(p){ from=p.from; to=p.to; source=p.basis; }
    else {
      const t=WineDNA._t(wine.type), b=typeof wine.body==='number'?wine.body:0.6, tn=typeof wine.tannins==='number'?wine.tannins:0.5, tx=typeof wine.texture==='number'?wine.texture:0.4;
      const S={red:[2+Math.round(tn*3),5+Math.round((b+tn)*6)],white:[1+Math.round(tx*2),3+Math.round(tx*5)],rose:[0,2],sparkling:[2,8],orange:[1,6],dessert:[3,20],fortified:[3,30]}[t]||[1,4];
      from=v+S[0]; to=v+S[1];
    }
    const age=year-v, stage=year<from?'young':year<=to?'ready':'old';
    // Where today sits on a line from release to well past its best, 0 to 1 (the chart's marker).
    const span=Math.max(2,(to-v)*1.4), at=Math.max(0.02,Math.min(0.98,age/span));
    return {vintage:v,age,from,to,stage,source,at,fromAt:Math.min(0.96,(from-v)/span),toAt:Math.min(0.98,(to-v)/span),
      word:stage==='young'?'Still young':stage==='ready'?'Drinking well now':source==='label'?'Past the years on its label':'Past its best',
      line:source==='label'?`The label gives its best years as ${from} to ${to}`:stage==='young'?`Best from ${from}${to>from?` to ${to}`:''}`:stage==='ready'?`At its best until about ${to}`:`Was at its best up to ${to}`};
  },
  reveal(wine,match,gen,wines){
    wines=wines||WineHistory.getAll();
    const t=WineDNA._t(wine.type), col=(typeof _TYPE_COLORS!=='undefined'&&_TYPE_COLORS[t])||'#8B1A2F';
    const identity={type:wine.type||'wine',country:wine.country||'',title:WineDNA.nameYear(wine),producer:wine.producer||'',
      grapes:WineDNA.grapeLine(wine,{shares:true})||'',region:wine.region&&wine.region!==wine.country?wine.region:'',flag:Regions.wineFlag(wine)||'',
      window:(w=>w&&w.source!=='estimate'?w:null)(this.drinkWindow(wine))}; // never our rough estimate: a card written later would tell them otherwise
    // The match: the number and verdict, one reason for and one against. Too early: how close.
    let m=null;
    if(match){
      const pro=match.reasons.find(r=>r.tone==='good'), con=match.reasons.find(r=>r.tone==='bad')||match.reasons.find(r=>r.tone==='neutral');
      m={pct:match.pct,tone:match.tone,label:match.label,expected:match.expected!=null?match.expected:null,expectedLabel:match.expectedLabel||null,bar:match.bar!=null?match.bar:null,moved:match.moved||null,breakdownLabel:match.breakdownLabel||null,
        early:match.verdict==='early'?FirstScan.progress(wine,wines):null,vintage:!!match.vintage,
        pro:pro?pro.text:null,con:con?con.text:null};
    }
    // The traits the wine's own screen shows for its type, only those the label gave a figure for.
    const traits=(WineDNA.AXES_FOR[t]||['body','acidity','sweetness']).filter(k=>typeof wine[k]==='number')
      .slice(0,this.REVEAL_TRAITS).map(k=>({axis:k,name:WineDNA.AXES[k].name,word:WineDNA.everyday(k,wine[k]),v:wine[k],low:WineDNA.AXES[k].low,high:WineDNA.AXES[k].high}));
    const notes=WineDNA.capNotes(wine.tasting_notes).slice(0,3);
    // The lead grape, from the knowledge base's checked line, drawn as its page's sketch with two
    // callouts (its skin and its bunch); never a guess about the bottle. `basis` is how we know
    // it's the grape: printed on the label ('label'), the house's known blend ('known'), or only
    // what wines like this usually hold ('typical', the one case for "usually").
    const lead=(wine.grapes||[])[0], gk=lead?GrapeUnlocks.key(lead):null, G=gk&&KNOWLEDGE.grapes[gk];
    const info=G?GrapeInfo.get(gk,wines):null;
    const grape=G?{name:gk,blend:!!(wine.blend||(wine.grapes||[]).length>1),basis:wine.grapes_basis==='typical'?'typical':wine.grapes_basis==='known'?'known':'label',
      typical:wine.grapes_basis==='typical',line:G.profile,famousIn:(G.famousIn||[]).slice(0,2),info,callouts:info?GrapeInfo.lookWords(info):[]}:null;
    // The place: the knowledge-base region with its climate and a spot on the wine map.
    const rk=Regions.resolve(wine), R=rk&&KNOWLEDGE.regions[rk];
    let place=null;
    if(R){
      const v=Array.isArray(R.at)?KnowledgeMap.views().find(x=>KnowledgeMap._inside(x,R.at)):null;
      const [x,y]=v?KnowledgeMap.project(v,R.at):[0,0];
      // The wide shot the map starts on: the whole country (its centre and size from the view's
      // country list), then it closes in on the pin. A country the view doesn't list starts wide
      // on the pin itself.
      const iso=n=>Regions.ISO[n]||n, cn=R.country||wine.country||'';
      const C=v&&(v.countries||[]).find(c=>c.name===cn||iso(c.name)===iso(cn));
      const wide=C?{x:C.x,y:C.y,z:Math.max(2.2,Math.min(6,Math.sqrt(C.a)/60)),name:C.name===cn?cn:cn}:{x,y,z:3,name:cn};
      // The neighbouring wine regions, so the close-up isn't an empty patch of land (an inland region
      // like Chablis has no coast in sight): the reveal keeps those that land inside its close shot.
      const near=v?Object.entries(KNOWLEDGE.regions).filter(([n,r])=>n!==rk&&Array.isArray(r.at)&&KnowledgeMap._inside(v,r.at))
        .map(([n,r])=>{ const [nx,ny]=KnowledgeMap.project(v,r.at); return {name:n,x:nx,y:ny,d:Math.hypot(nx-x,ny-y)}; })
        .sort((a,b)=>a.d-b.d).slice(0,12):[];
      place={name:rk,country:cn,flag:Regions.countryFlag(R.country)||identity.flag,line:R.climate||R.classification||'',
        grapes:(R.keyGrapes||[]).slice(0,3),map:v?{view:v,x,y,wide,near}:null};
    }else if(wine.country){
      // A region the guide doesn't cover yet (a sparkling from a lesser-known corner, say): the map
      // still opens on its country, named, with the label's own region and no pin to close in on.
      const iso=n=>Regions.ISO[n]||n, cn=String(wine.country).trim();
      const v=KnowledgeMap.views().find(x=>(x.countries||[]).some(c=>c.name===cn||iso(c.name)===iso(cn)));
      const C=v&&(v.countries||[]).find(c=>c.name===cn||iso(c.name)===iso(cn));
      if(C){
        const wide={x:C.x,y:C.y,z:Math.max(2.2,Math.min(6,Math.sqrt(C.a)/60)),name:cn};
        const region=(wine.sub_region||wine.region||'').trim();
        place={name:region&&region!==cn?region:cn,country:region&&region!==cn?cn:'',flag:Regions.countryFlag(cn)||identity.flag,
          line:region?'Not in our region guide yet, so there\'s no quiz for it':'',grapes:[],map:{view:v,x:C.x,y:C.y,wide,noPin:true}};
      }
    }
    // One thing to say out loud, from the scan cards once Claude has written them.
    const talk=gen&&Array.isArray(gen.talk)&&gen.talk.find(x=>typeof x==='string'&&x.trim());
    const say=talk?{text:talk.trim().replace(/^["“]|["”]$/g,''),kind:'talk'}:gen&&gen.fact?{text:String(gen.fact),kind:'fact'}:null;
    return {col,identity,match:m,traits,notes,grape,place,say};
  },
  blindKey(wine){ return 'vinterest_blindcall_result_'+((wine.name||'')+'_'+(wine.vintage||'nv')).replace(/\s/g,'_'); },
  /* Blind Call: played once per wine; the result keeps their guess for the rating step. */
  _blindDoneKey(wine){ return 'vinterest_blindcall_'+((wine.name||'')+'_'+(wine.vintage||'nv')).replace(/\s/g,'_'); },
  blindPlayed(wine){ return !!Store.get(this._blindDoneKey(wine)); },
  markBlindPlayed(wine){ Store.set(this._blindDoneKey(wine),'1'); },
  blindResult(wine){ return Store.getJSON(this.blindKey(wine),null); },
  saveBlindResult(wine,result){ Store.setJSON(this.blindKey(wine),{...result,at:Date.now()}); }, // `at`: Palate's trend
  /* A Blind Call is the user's own read of the wine as they taste it, so it pre-fills the
     comparison: more than 0.2 either side of the label estimate counts as lighter/fuller. */
  tastedFromBlindCall(wine){
    let r=null; try{ r=JSON.parse(Store.get(this.blindKey(wine))||'null'); }catch(e){}
    if(!r||!r.guess) return null;
    const out={};
    this.compareAxes(wine).forEach(k=>{ const g=r.guess[k]; if(typeof g!=='number') return; const d=g-wine[k]; out[k]=d>0.2?1:d<-0.2?-1:0; });
    return Object.keys(out).length?out:null;
  },
};

/* The first scan is the end of onboarding: its story shows what Vinterest will do with this
   bottle and the ones after it, on the cards where each feature belongs. This is what those
   cards say, worked out from the user's own data (no Claude call). */
const FirstScan = {
  /* Where their WineDNA stands for this wine's type: scored so far and how many a match needs. */
  progress(wine,allWines){
    const t=TasteMatch._typeKey(wine), nouns=WineDNA.NOUNS[t]||['wine','wines'];
    const n=(allWines||[]).filter(w=>TasteMatch._typeKey(w)===t&&w.rating>0).length;
    const need=TasteMatch.MIN_SCORED;
    return {n:Math.min(n,need),need,left:Math.max(0,need-n),one:nouns[0],many:nouns[1],ready:n>=need};
  },
  /* A labelled example of a personal match, so the promise is concrete. Never shown as theirs. */
  example(wine){
    const p=this.progress(wine,[]);
    return {pct:92,label:'Likely a favourite',line:`You loved 5 of the 6 ${p.many} most like it`};
  },
  /* The quizzes this scan just opened in Learn (grape and region), for the "Where it's from" card. */
  unlocked(wine){
    const g=GrapeUnlocks.key((wine.grapes||[])[0]), r=Regions.resolve(wine);
    return {grape:g&&wine.grapes_basis!=='typical'&&GrapeUnlocks.isUnlocked(g)?g:null, region:r&&RegionUnlocks.isUnlocked(r)?r:null};
  },
};
