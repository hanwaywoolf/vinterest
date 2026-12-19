/* Vinny's walkthroughs (docs/seller.md "Vinny's walkthroughs"; Carey, 14 Dec 2026). Two of them, for the team signed
   in to the shared space:

   - What's new: when someone signs in and Agency has changed since they last looked, Vinny says so and offers a quick
     walkthrough. Each step opens the tab, lights up the part that changed, says what changed and what to look at.
     The steps are UPDATES below, newest release first; a new release adds its steps at the top with its own `rel`.
   - Notes left: when someone else has left feedback since this person last looked, Vinny says how many and where, and
     the walkthrough takes them to each note in turn: the prospect, agency and tab it was left on, the part it was left
     on lit up, and the note itself with who wrote it, with Done to clear it. A note left on the internal page is shown
     with where on that page it was left.

   What each person has seen is kept on this device (`vagency_seen_v1`) and on the server (the Worker's /agency-api ops
   `seen_get`, `seen_set`, agency_notes kind `seen`, keyed by the username), so a second device doesn't ask again. The
   walkthrough's place is kept on the device too (`vagency_tour_v1`), since switching agency reloads the page. */
const SellerTour = {
  KEY:'vagency_seen_v1', AT:'vagency_tour_v1', INTERNAL:'https://internal.vinterest.team/',
  /* Each step: the release it belongs to, the tab, the part to light up (a test id), what to do first, the words. */
  UPDATES:[
    {rel:'2026-12-19',tab:'shortlist',at:'seller-bottle',title:'Swaps keep the list as it was built',
      what:'A glass swap now only replaces a pour of the same grape, or the same named sparkling, from the same region or country first. Where they pour nothing of that grape, the bottle is a new pour, never a swap. A region they already have four or more wines from, at the side of the list, counts against another from there.',
      review:'Open Ki. Is every glass swap one you would put to the buyer?'},
    {rel:'2026-12-19',tab:'shortlist',at:'seller-retail',title:'Seven bottles, the LCBO and American wines',
      what:'The suggested shortlist stops at seven, and What to bring is the shortlist. Summary or Full pitch stays as you left it. A wine on the LCBO shelves now says its cases are in the LCBO’s warehouse and its price is the shelf price. There is a switch for American wines beside the LCBO’s.',
      review:'Try Leave out for American wines on a prospect, and take a bottle off the shortlist to see it leave What to bring.'},
    {rel:'2026-12-14',tab:'brief',at:'seller-dna-second-row',prep:'dna',title:'A primary and a secondary profile',
      what:'A list can lean two ways now, a steakhouse that is Prestige and still built on names guests know. The bottle list shows a primary and a secondary profile, weighed 70 and 30, and you can set the secondary yourself. Consumer is now called Consumer Led.',
      review:'Open a few prospects you know. Is the secondary the one you would pick? Set it where it isn’t.'},
    {rel:'2026-12-14',tab:'brief',at:'seller-dna-how',prep:'dna',title:'How they buy',
      what:'The three things you look at first on a list, as you described them: the price structure (entry bottle and glass, where most bottles sit, entry to top, a bottle against its glasses), who they buy from and where, and how the list is made up (Old World and New, local wine, depth by region, alternative styles, the glass list against the bottle list).',
      review:'Do these read the list the way you would? Anything missing from your three groups?'},
    {rel:'2026-12-14',tab:'brief',at:'seller-dna-settings',prep:'dna',title:'Their glass, and a reserve list',
      what:'Set the glass they pour, 4 to 9oz, and every glass sum follows. The reserve list is on by itself only for a Prestige list; switch it on for anywhere you know keeps one, and say where it starts.',
      review:'Try a large pour on a prospect and check the glass maths. Is the most expensive tenth a fair place for a reserve to start until you set it?'},
    {rel:'2026-12-14',tab:'brief',at:'seller-aim',title:'Rebuilding the list, and the glass first',
      what:'A new aim for the visit, Rebuilding the list: swaps come first, and a pour of the same grape or style can go beside theirs, the one time that rule is set aside. On every aim but One wine, a bottle that can be poured by the glass now moves up the shortlist a little.',
      review:'Pick Rebuilding the list on a prospect with a same-grape pour and see what the shortlist offers.'},
    {rel:'2026-12-14',tab:'shortlist',at:'seller-score',title:'Pour cost and bottle cost',
      what:'Tap Why under a bottle’s score. The glass maths now gives the pour cost as a share of the menu price before tax, the bottle has its own maths and cost, and each is set against the usual range for the kind of list.',
      review:'The usual ranges are our starting figures. Replace them with what you hear from the trade.'},
    {rel:'2026-12-14',tab:'visit',at:'seller-visit-notes',title:'Your notes',
      what:'A notes section of your own after the visit, up to 20,000 characters, kept with the prospect so the team sees it, and a list of what to send in the follow-up: add an item, then the next, and tap one to edit it.',
      review:'Write up a real visit here. Is anything missing?'},
    {rel:'2026-12-14',tab:'visit',at:'seller-followup',title:'The follow-up email',
      what:'The follow-up email, written from what you recorded: thanks for the tasting, what they are listing or pouring, what they are thinking over with when you’ll check back, and what you promised. Your notes go in only when you tick it. Copy it, or open it in your email.',
      review:'Would you send this as it is? Tell us what you would change.'},
    {rel:'2026-12-15',tab:'visit',at:'seller-visit-notes',title:'Wider notes, and longer',
      what:'On an iPad or a computer your notes now take most of the row and hold up to 20,000 characters.',
      review:'Write up a real visit. Is the box big enough to work in?'},
    {rel:'2026-12-15',tab:'visit',at:'seller-visit-send',title:'What to send, as a list',
      what:'Type one thing you said you’d send and press Add; the box clears for the next. Tap an item, or Edit beside it, to change it. The follow-up email lists them.',
      review:'Add three things, change one and remove one. Does the email list them the way you’d write it?'},
  ],
  latest(){ return this.UPDATES.reduce((a,s)=>s.rel>a?s.rel:a,''); },
  user(){ try{ return SellerCloud.signedIn()?SellerCloud.user():null; }catch(e){ return null; } },
  _all(){ try{ const j=JSON.parse(SellerDevice.get(this.KEY)||'{}'); return j&&typeof j==='object'?j:{}; }catch(e){ return {}; } },
  seen(u=this.user()){ return (u&&this._all()[u])||{}; },
  mark(o,u=this.user()){ if(!u) return; const all=this._all(), now={...(all[u]||{}),...o}; all[u]=now; SellerDevice.set(this.KEY,JSON.stringify(all));
    try{ SellerCloud.seenSet(now).catch(()=>{}); }catch(e){} },
  /* The steps newer than what this person has seen. */
  fresh(u=this.user()){ const s=this.seen(u).updates||''; return this.UPDATES.filter(x=>x.rel>s); },
  /* Notes someone else left, open, newest first: the ones in the app (it can take you there) before the internal page's. */
  notes(u=this.user()){ const rows=(typeof SellerFeedback!=='undefined'&&SellerFeedback.rows)||[];
    return rows.filter(r=>r.status==='open'&&r.added_by&&r.added_by!==u).sort((a,b)=>(a.tab==='release-notes')-(b.tab==='release-notes')||String(b.created_at).localeCompare(String(a.created_at))); },
  newNotes(u=this.user()){ const since=this.seen(u).feedback||''; return this.notes(u).filter(r=>String(r.created_at)>since); },
  who(rows){ const n=[...new Set(rows.map(r=>r.added_by))]; const cap=x=>x[0].toUpperCase()+x.slice(1); return n.length===1?cap(n[0]):n.length===2?`${cap(n[0])} and ${cap(n[1])}`:'The team'; },
  /* On opening and on sign-in: bring down what this person has seen, then have Vinny offer either walkthrough. Once a visit. */
  _asked:false,
  check(){ const u=this.user(); if(!u||this._asked) return Promise.resolve(); this._asked=true;
    const merge=s=>{ if(!s) return; const mine=this.seen(u), m={updates:[mine.updates||'',s.updates||''].sort().pop(),feedback:[mine.feedback||'',s.feedback||''].sort().pop()}; const all=this._all(); all[u]=m; SellerDevice.set(this.KEY,JSON.stringify(all)); };
    return SellerCloud.seenGet().then(merge,()=>{}).then(()=>SellerFeedback.load().catch(()=>{})).then(()=>{ if(this.state()) return; this.offer(u); }); },
  offer(u=this.user()){ const up=this.fresh(u), nn=this.newNotes(u);
    if(up.length) SellerNotice.say(`Agency has changed since you were last here: ${up.length} update${up.length===1?'':'s'}, with what to look at in each. Want a quick walkthrough?`,{go:'tour:updates',label:'Show me the updates',stay:true});
    if(nn.length){ const app=nn.filter(r=>r.tab!=='release-notes').length, page=nn.length-app, bits=[app&&`${app} in the app`,page&&`${page} on the internal page`].filter(Boolean).join(' and ');
      SellerNotice.say(`${this.who(nn)} left ${nn.length} new note${nn.length===1?'':'s'}: ${bits}. I can take you to each one and show you what was said.`,{go:'tour:notes',label:'Take me to them',stay:true}); } },
  /* ---- the walkthrough itself ---- */
  _tell(){ try{ window.dispatchEvent(new CustomEvent('vinterest:seller-tour')); }catch(e){} },
  state(){ try{ const j=JSON.parse(SellerDevice.get(this.AT)||'null'); return j&&j.kind?j:null; }catch(e){ return null; } },
  _put(s){ if(s) SellerDevice.set(this.AT,JSON.stringify(s)); else SellerDevice.remove(this.AT); this._tell(); },
  start(kind){ const u=this.user(); if(kind==='updates'){ const steps=this.fresh(u).length?this.fresh(u):this.UPDATES.filter(x=>x.rel===this.latest()); this._put({kind,i:0,n:steps.length,rel:this.latest()}); }
    else { const ids=this.notes(u).map(r=>r.id); if(!ids.length){ this._put(null); return; } this._put({kind:'notes',i:0,n:ids.length,ids,top:this.notes(u).map(r=>String(r.created_at||'')).sort().pop()||''}); } },
  steps(s=this.state()){ if(!s) return []; if(s.kind==='updates'){ const u=this.user(), f=this.fresh(u); return f.length?f:this.UPDATES.filter(x=>x.rel===s.rel); }
    const rows=(SellerFeedback.rows||[]); return (s.ids||[]).map(id=>rows.find(r=>r.id===id)).filter(Boolean); },
  step(){ const s=this.state(); return s?this.steps(s)[s.i]||null:null; },
  go(d){ const s=this.state(); if(!s) return; const n=this.steps(s).length, i=s.i+d; if(i<0) return; if(i>=n) return this.end(true); this._put({...s,i}); },
  /* Finished or closed: what was shown counts as seen, so Vinny doesn't offer it again. */
  end(){ const s=this.state(); if(s&&s.kind==='updates') this.mark({updates:s.rel||this.latest()}); if(s&&s.kind==='notes') this.mark({feedback:s.top||new Date().toISOString()}); this._put(null); },
  /* Where a note was left, in words, and whether the app can take you there. */
  where(r){ const p=SellerFeedback.place(r); if(r.tab==='release-notes') return {page:true,line:`On the internal page${r.snippet?`, at: “${r.snippet}”`:''}`};
    return {page:false,line:[p.tab&&`${p.tab} tab`,p.prospect,p.agency].filter(Boolean).join(' · ')}; },
  /* Put the app where a note was left: its agency (which reloads the page; the walkthrough carries on after), its prospect, its tab. */
  agencyFor(r){ const name=String(((r&&r.context)||{}).agency||'').toLowerCase(); if(!name) return null; try{ return SellerAgency.IDS.find(id=>String(SellerAgency.of(id).name||'').toLowerCase()===name)||null; }catch(e){ return null; } },
  prospectFor(name){ const n=String(name||'').trim().toLowerCase(); if(!n) return null; try{ if(String(SellerMatch.venue().name||'').toLowerCase()===n) return 'here'; const x=SellerProspect.saved().find(p=>String(p.name||'').toLowerCase()===n); return x?x.id:null; }catch(e){ return null; } },
  /* For the updates, a prospect a rep loaded shows the new parts (the sample shows the earlier scoring): the newest one kept. */
  loaded(){ try{ if(SellerMatch.v2()) return 'here'; const x=SellerProspect.saved().find(p=>p.id!=='eloise'); return x?x.id:null; }catch(e){ return null; } },
};
