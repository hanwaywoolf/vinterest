/* PodGlass: a short personal episode to listen to (Carey, 27 Dec 2026). Three to four minutes on
   their scans and ratings, their WineDNA, a few quick facts and one guide taught for the ear.

   Pro gets one a week, the free plan one a month. What an episode holds (`outline`) is worked out
   here with no call, from what the app already knows, and is fixed by its period: a week's is the
   seven days before its Monday, a month's the calendar month before its first. So the summary is
   "ready" from that Monday or that first without anything running on a server. The script and the
   voice are made only when they ask (`record`): one Claude call for the script (purpose
   podglass_script, prompts/podglass.txt), then the Worker's POST /podglass has ElevenLabs read it and
   keeps the episode on their account, so every one can be listened to again (`episodes`, `open`).
   It needs an account, since that is where episodes are kept. Nothing here says what one costs. */
let PODGLASS_PROMPT='';
try{ PODGLASS_PROMPT=_loadTextSync('prompts/podglass.txt')||''; }catch(e){ console.error('[Vinterest] podglass.txt failed to load',e); }

const PodGlass = {
  MIN_WINES: 3,        // bottles in My Wines before there is anything to say
  WORDS: '480 to 560', // three to four minutes aloud
  SCRIPT_SECS: 28, VOICE_SECS: 45, // what the progress bar expects of each step
  CACHE_KEY: 'vinterest_podglass_cache', // the list of episodes as last seen: device-only, safe to lose
  SEEN_KEY: 'vinterest_podglass_seen',

  _pad(n){ return String(n).padStart(2,'0'); },
  _ymd(d){ return `${d.getFullYear()}-${this._pad(d.getMonth()+1)}-${this._pad(d.getDate())}`; },
  plan(){ return Entitlement.isPro()?'week':'month'; },
  /* The episode that is current: its id, the days it covers and how to say them. */
  period(now=new Date(),plan=this.plan()){
    if(plan==='week'){
      const mon=new Date(now.getFullYear(),now.getMonth(),now.getDate()); mon.setDate(mon.getDate()-((mon.getDay()+6)%7));
      const from=new Date(mon); from.setDate(from.getDate()-7);
      const day=d=>d.toLocaleDateString('en-GB',{day:'numeric',month:'long'});
      const last=new Date(mon); last.setDate(last.getDate()-1);
      return {id:'w-'+this._ymd(mon),plan,from:from.getTime(),to:mon.getTime(),label:`Week of ${day(from)}`,span:`the week of ${day(from)} to ${day(last)}`,next:'next Monday'};
    }
    const first=new Date(now.getFullYear(),now.getMonth(),1), from=new Date(now.getFullYear(),now.getMonth()-1,1);
    const nextM=new Date(now.getFullYear(),now.getMonth()+1,1).toLocaleDateString('en-GB',{month:'long'});
    return {id:`m-${first.getFullYear()}-${this._pad(first.getMonth()+1)}`,plan,from:from.getTime(),to:first.getTime(),label:from.toLocaleDateString('en-GB',{month:'long',year:'numeric'}),span:`the month of ${from.toLocaleDateString('en-GB',{month:'long'})}`,next:`the first of ${nextM}`};
  },
  /* A past episode's label from its id alone ("Week of 14 December", "November 2026"). */
  labelOf(id){
    let m=/^w-(\d{4})-(\d{2})-(\d{2})$/.exec(id||'');
    if(m){ const d=new Date(+m[1],+m[2]-1,+m[3]); d.setDate(d.getDate()-7); return `Week of ${d.toLocaleDateString('en-GB',{day:'numeric',month:'long'})}`; }
    m=/^m-(\d{4})-(\d{2})$/.exec(id||'');
    if(m) return new Date(+m[1],+m[2]-2,1).toLocaleDateString('en-GB',{month:'long',year:'numeric'});
    return 'Your PodGlass';
  },
  _when(w){ return new Date(w.last_scanned||w.scanned_at||0).getTime()||0; },
  _hash(s){ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; },
  /* The guide the episode teaches: the next one they haven't finished, else one that turns with the
     period, so a year of episodes doesn't teach the same guide twice running. */
  guide(P){ const q=Guides.queue(), all=Guides.all(); if(!all.length) return null; return q.length?q[this._hash(P.id)%Math.min(3,q.length)]:all[this._hash(P.id)%all.length]; },

  /* What the episode holds, with no call. `lines` is the summary shown on the card. null until they
     have MIN_WINES bottles. */
  outline(wines,now=new Date(),plan=this.plan()){
    wines=wines||WineHistory.getAll();
    if(wines.length<this.MIN_WINES) return null;
    const P=this.period(now,plan);
    const inSpan=wines.filter(w=>{ const t=this._when(w); return t>=P.from&&t<P.to; }).sort((a,b)=>this._when(b)-this._when(a));
    const rated=inSpan.filter(w=>w.rating>0), best=rated.slice().sort((a,b)=>b.rating-a.rating)[0]||null;
    const type=UserPrefs.openingType(wines), TP=(typeof _TYPES!=='undefined'?_TYPES:[]).find(x=>x.key===type);
    let lv=null, rule=null;
    try{ const p=WineDNA.profile(type,wines,TP?TP.label:'wines'); lv=p&&p.loves&&p.loves.ready?p.loves:null; rule=(WineDNA.rules(p,null)||[])[0]||null; }catch(e){}
    const lead=best||inSpan[0]||wines.slice().sort((a,b)=>this._when(b)-this._when(a))[0];
    const facts=WineDeep.tidbits(lead).slice(0,4);
    const guide=this.guide(P);
    const n=inSpan.length, bottles=n===1?'1 bottle':`${n} bottles`;
    const lines=[];
    lines.push(n?`${plan==='week'?'Your week':'Your month'}: ${bottles}${rated.length?`, ${rated.length} rated`:''}${best?`, led by ${WineDNA.nameYear(best)} at ${best.rating}`:''}`:`A quiet ${plan==='week'?'week':'month'}, so a look at your taste so far`);
    if(lv&&lv.up&&lv.up[0]) lines.push(`Your WineDNA: why ${lv.up[0].name} keeps lifting your ratings`);
    else lines.push(`Your WineDNA: what your ${TP?TP.label:'wines'} say about your taste`);
    if(lead&&facts.length) lines.push(`Quick facts on ${(lead.grapes&&lead.grapes[0]&&WineDNA.grape(lead.grapes[0]))||WineDNA.region(lead)||'what you drank'}`);
    if(guide) lines.push(`To listen to: ${guide.title}`);
    return {period:P.id,plan,label:P.label,span:P.span,next:P.next,title:`Your PodGlass · ${P.label}`,lines,bottles:inSpan.slice(0,10),lead,facts,guide,rule,minutes:'3 to 4 min'};
  },
  prompt(o,wines){
    wines=wines||WineHistory.getAll();
    const clean=v=>String(v||'').replace(/[\u0000-\u001f]+/g,' ').replace(/\s+/g,' ').trim();
    const bottles=o.bottles.length?o.bottles.map(w=>'- '+clean(Vinny.bottleLine(w))).join('\n'):'(none scanned in that time)';
    const g=o.guide, guide=g?[`${g.title}. ${g.subtitle||''}`].concat((g.sections||[]).map(s=>`${s.term}: ${s.plain}. ${s.detail||''}`)).map(clean).join('\n'):'(none)';
    return PODGLASS_PROMPT.replace('{{span}}',o.span).replace('{{bottles}}',bottles).replace('{{taste}}',clean(Vinny.profile(wines))+(o.rule?`\nNext time they're buying: ${clean(o.rule.lead||o.rule.title||'')} ${clean(o.rule.why||'')}`:''))
      .replace('{{facts}}',o.facts.map(f=>'- '+clean(f)).join('\n')||'(none)').replace('{{guide}}',guide).replace('{{words}}',this.WORDS);
  },

  /* ---- the account's episodes ---- */
  needs(){ return !Account.available()?'off':!Account.signedIn()?'signin':null; },
  cached(){ const v=Cache.get(this.CACHE_KEY,null); return v&&Array.isArray(v.episodes)?v.episodes:[]; },
  has(id){ return this.cached().some(e=>e.period===id); },
  async _api(body){
    const t=await Account.token(); if(!t){ const e=new Error('Sign in to hear your PodGlass.'); e.code='signin'; throw e; }
    let r; try{ r=await fetch(Platform.api('/podglass'),{method:'POST',headers:{authorization:'Bearer '+t,'content-type':'application/json'},body:JSON.stringify(body)}); }
    catch(x){ const e=new Error('No connection. Check your signal and try again.'); e.code='offline'; throw e; }
    let j=null; try{ j=await r.json(); }catch(x){}
    if(!r.ok){ const e=new Error((j&&j.error)||'Something went wrong. Try again in a minute.'); e.code=(j&&j.code)||'failed'; e.status=r.status; throw e; }
    return j||{};
  },
  async episodes(){
    if(this.needs()) return [];
    const j=await this._api({op:'list'}); Cache.set(this.CACHE_KEY,{episodes:j.episodes||[],at:Date.now()}); this._fire(); return j.episodes||[];
  },
  async open(id){ return (await this._api({op:'get',period:id})).episode; },
  _fire(){ try{ window.dispatchEvent(new Event('vinterest:podglass')); }catch(e){} },

  /* Records the current episode: the script, then the voice. `onStep('script'|'voice')` drives the
     progress bar. Resolves with the episode ({title, summary, script, audio, seconds}). */
  _job:null,
  recording(){ return this._job; },
  record(o,onStep){
    if(this._job&&this._job.period===o.period) return this._job.promise;
    const job={period:o.period,step:'script',at:Date.now()};
    const step=s=>{ job.step=s; job.stepAt=Date.now(); this._fire(); if(onStep) onStep(s); };
    job.promise=(async()=>{
      if(!PODGLASS_PROMPT) throw new Error('PodGlass is unavailable in this build.');
      step('script');
      let script=await window.claude.complete({purpose:'podglass_script',max_tokens:4096,messages:[{role:'user',content:this.prompt(o)}]});
      script=this.clean(script);
      if(script.length<600) throw new Error('The episode came back too short. Try again.');
      step('voice');
      const j=await this._api({op:'record',period:o.period,title:o.title,summary:o.lines,script});
      try{ await this.episodes(); }catch(e){}
      return j.episode;
    })().finally(()=>{ this._job=null; this._fire(); });
    this._job=job; this._fire();
    return job.promise;
  },
  /* The script as it goes to the voice: no markdown, headings or cues, and inside the Worker's limit
     (cut at a sentence end). */
  clean(t){
    t=String(t||'').replace(/```[\s\S]*?```/g,' ').replace(/^\s*#+\s.*$/gm,'').replace(/[*_`>#]+/g,'').replace(/\[[^\]]*\]/g,' ').replace(/[ \t]+/g,' ').replace(/\n{3,}/g,'\n\n').trim();
    const MAX=4500; if(t.length>MAX){ const cut=t.slice(0,MAX), i=Math.max(cut.lastIndexOf('. '),cut.lastIndexOf('.\n')); t=cut.slice(0,i>MAX*0.6?i+1:MAX).trim(); }
    return t;
  },
  /* How far along a recording is, 0 to 1, by the clock (the two steps take about SCRIPT_SECS and
     VOICE_SECS); it never reaches the end until the episode is back. */
  progress(job=this._job,now=Date.now()){
    if(!job) return {frac:0,left:0,step:null};
    const total=this.SCRIPT_SECS+this.VOICE_SECS, voice=job.step==='voice';
    const el=(now-(voice?job.stepAt:job.at))/1000, len=voice?this.VOICE_SECS:this.SCRIPT_SECS, base=voice?this.SCRIPT_SECS:0;
    const within=len*(1-Math.exp(-el/len*1.6))*0.96; // eases toward the step's end, never past it
    const done=base+within;
    return {frac:Math.min(0.98,done/total),left:Math.max(5,Math.round(total-done)),step:job.step};
  },

  /* Home's and Learn's card: the current episode's summary and where it stands. */
  card(wines,now=new Date()){
    const o=this.outline(wines,now); if(!o) return null;
    const need=this.needs(); if(need==='off') return null;
    const recorded=this.has(o.period);
    // The free plan's one a month: an episode recorded this calendar month under any period (a week's, while they were Pro).
    const used=!recorded&&o.plan==='month'&&this.cached().some(e=>{ const d=new Date(e.at); return d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth(); });
    return {outline:o,need,recorded,used,count:this.cached().length};
  },
  /* The bell: told once an episode's summary is ready (Notices, type content). */
  notice(wines,now=new Date()){ const c=this.card(wines,now); if(!c||c.recorded||c.used) return null;
    return {id:'podglass:'+c.outline.period,type:'content',title:'Your PodGlass is ready to record',text:c.outline.lines[0],link:{screen:'podglass'}}; },
};
