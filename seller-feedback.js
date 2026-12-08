/* Feedback on the interface, for Vinterest's own team (docs/seller.md "Feedback"): signed in to the shared space, a
   right click on any part of Agency (a long hold on a phone) opens a box to say what's wrong or wanted there, and the
   note is kept on the server (agency_feedback, through the Worker's /agency-api) with where it was left, so it can be
   pulled up as a list and acted on. Signed out it does nothing, and the browser's own menu is left alone.

   `where(el)` is what a note is filed under: the test ids from the element outwards (the part of the page), the words
   under the pointer, and the wine a row or card is about. `context(extra)` adds what was open: the prospect, the
   agency and its market, the screen's size and the address. Nothing here draws anything: seller-feedback.jsx does. */
const SellerFeedback = {
  HOLD_MS:650, MOVE:10, NOTE_MAX:40000, SHORT:40, LINE:300,
  on(){ return typeof SellerCloud!=='undefined'&&SellerCloud.signedIn(); },
  /* Where a note was left: up to three test ids, nearest first, the words there, and a bottle's id when it has one. */
  where(el){ const ids=[]; let wine=null, n=el;
    while(n&&n.getAttribute&&ids.length<3){ const t=n.getAttribute('data-testid'); if(t&&t!=='seller-root'&&!ids.includes(t)) ids.push(t); if(!wine&&n.getAttribute('data-id')) wine=n.getAttribute('data-id'); n=n.parentElement; }
    while(n&&n.getAttribute&&!wine){ if(n.getAttribute('data-id')) wine=n.getAttribute('data-id'); n=n.parentElement; }
    // A click on a word or two takes the line it sits in, so the note says enough to find the place again.
    const say=x=>String((x&&(x.innerText||x.textContent))||'').replace(/\s+/g,' ').trim(); let from=el;
    while(from&&from.parentElement&&say(from).length<this.SHORT&&say(from.parentElement).length<=this.LINE) from=from.parentElement;
    const words=say(from);
    return {target:ids.join(' < ').slice(0,400), snippet:words.length>160?words.slice(0,157)+'…':words, wine}; },
  context(extra){ const c={...(extra||{})};
    try{ const v=TeamData.get().venue||{}; c.prospect=v.name||''; c.city=v.city||''; }catch(e){}
    try{ const a=SellerCatalogue.agency()||{}; c.agency=a.name||''; c.market=a.market||''; }catch(e){}
    try{ c.screen=window.innerWidth+'×'+window.innerHeight; c.address=location.pathname+location.search; }catch(e){}
    return c; },
  /* Whether a right click or hold here should open the box: never in a field someone is typing in (the browser's own
     menu has paste and spelling there), and never on the feedback box itself. */
  takes(el){ return !!el&&!(el.closest&&(el.closest('[data-feedback]')||el.closest('input, textarea, select, [contenteditable="true"]'))); },
  /* Every note, as last read from the server (null until it has been): the list and the marks on the page both draw
     from it, and `vinterest:seller-feedback` says when it has changed. */
  rows:null, _run:0,
  _tell(){ try{ window.dispatchEvent(new CustomEvent('vinterest:seller-feedback')); }catch(e){} },
  load(){ if(!this.on()){ this.rows=null; this._tell(); return Promise.resolve([]); } const run=++this._run;
    return SellerCloud.feedbackList().then(r=>{ if(run===this._run){ this.rows=r; this._tell(); } return r; }); },
  add(note,at,tab,extra){ const text=String(note||'').trim().slice(0,this.NOTE_MAX); if(!text) return Promise.reject(new Error('Write a note first.'));
    const spot=at&&at.fx!=null?{fx:String(at.fx),fy:String(at.fy)}:{};
    return SellerCloud.feedbackAdd({note:text,tab:tab||'',target:(at&&at.target)||'',snippet:(at&&at.snippet)||'',context:this.context({...(extra||{}),...spot,wine:(at&&at.wine)||undefined})}).then(r=>{ this.load().catch(()=>{}); return r; }); },
  list(){ return this.load(); },
  set(id,status){ if(this.rows){ this.rows=this.rows.map(r=>r.id===id?{...r,status}:r); this._tell(); }
    return SellerCloud.feedbackSet(id,status).catch(e=>{ this.load().catch(()=>{}); throw e; }); },
  /* Where a note says it was left, in three plain parts: the tab by its name on screen, the prospect, and the agency
     with its market. */
  place(r){ const c=(r&&r.context)||{}; return {tab:c.tabName||r.tab||'',prospect:c.prospect||'',agency:c.agency?c.agency+(c.market?' ('+c.market+')':''):''}; },
  /* ---- marks on the page ----
     An open note shows as a small mark where it was left, while the same tab, prospect and agency are open. `here`
     is those notes; `find` is the element one was left on: the nearest test id in its `target`, inside the ids that
     follow it, on the bottle it names, and of several the one holding its words. Marks can be switched off (kept on
     the device). */
  MARKS:'vagency_feedback_marks_v1',
  marks(){ return SellerDevice.get(this.MARKS)!=='off'; },
  setMarks(on){ if(on) SellerDevice.remove(this.MARKS); else SellerDevice.set(this.MARKS,'off'); this._tell(); },
  here(tab){ if(!this.on()||!this.rows||!this.marks()) return []; const now=this.context({});
    return this.rows.filter(r=>{ const c=r.context||{}; return r.status==='open'&&r.target&&r.tab===tab&&(c.prospect||'')===(now.prospect||'')&&(c.agency||'')===(now.agency||''); }); },
  find(r){ const ids=String(r.target||'').split(' < ').filter(Boolean), c=r.context||{}; if(!ids.length) return null;
    const q=t=>`[data-testid="${String(t).replace(/["\\]/g,'')}"]`; let els=[]; try{ els=[...document.querySelectorAll(q(ids[0]))]; }catch(e){ return null; }
    ids.slice(1).forEach(t=>{ const f=els.filter(el=>el.parentElement&&el.parentElement.closest(q(t))); if(f.length) els=f; });
    if(c.wine){ const w=`[data-id="${String(c.wine).replace(/["\\]/g,'')}"]`, f=els.filter(el=>el.closest(w)); if(f.length) els=f; }
    if(els.length>1&&r.snippet){ const say=x=>String(x.innerText||x.textContent||'').replace(/\s+/g,' ').trim(), s=r.snippet.replace(/…$/,'').slice(0,60), f=els.filter(el=>say(el).includes(s)||(say(el).length>8&&s.includes(say(el).slice(0,40)))); if(f.length) els=f; }
    return els[0]||null; },
  /* The spot inside the element where the pointer was (kept with the note), else its top right corner. */
  spot(r,rect){ const c=r.context||{}, fx=Number(c.fx), fy=Number(c.fy), ok=n=>isFinite(n)&&n>=0&&n<=1;
    return ok(fx)&&ok(fy)&&c.fx!=null?{x:rect.left+fx*rect.width,y:rect.top+fy*rect.height}:{x:rect.right-6,y:rect.top+6}; },
  /* Every open note as plain text, newest first, to paste somewhere it will be acted on. */
  text(rows){ return rows.filter(r=>r.status==='open').map((r,k)=>{ const c=r.context||{};
    const p=this.place(r);
    return `${k+1}. ${r.note}\n   Tab: ${p.tab||'?'} · Prospect: ${p.prospect||'?'} · Agency: ${p.agency||'?'}\n   ${[r.added_by,String(r.created_at||'').slice(0,10),c.screen].filter(Boolean).join(' · ')}${r.target?'\n   at: '+r.target:''}${r.snippet?'\n   "'+r.snippet+'"':''}`; }).join('\n\n'); },
};
