/* Feedback on the interface, for Vinterest's own team (docs/seller.md "Feedback"): signed in to the shared space, a
   right click on any part of Agency (a long hold on a phone) opens a box to say what's wrong or wanted there, and the
   note is kept on the server (agency_feedback, through the Worker's /agency-api) with where it was left, so it can be
   pulled up as a list and acted on. Signed out it does nothing, and the browser's own menu is left alone.

   `where(el)` is what a note is filed under: the test ids from the element outwards (the part of the page), the words
   under the pointer, and the wine a row or card is about. `context(extra)` adds what was open: the prospect, the
   agency and its market, the screen's size and the address. Nothing here draws anything: seller-feedback.jsx does. */
const SellerFeedback = {
  HOLD_MS:650, MOVE:10, NOTE_MAX:6000, SHORT:40, LINE:300,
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
  add(note,at,tab,extra){ const text=String(note||'').trim().slice(0,this.NOTE_MAX); if(!text) return Promise.reject(new Error('Write a note first.'));
    return SellerCloud.feedbackAdd({note:text,tab:tab||'',target:(at&&at.target)||'',snippet:(at&&at.snippet)||'',context:this.context({...(extra||{}),wine:(at&&at.wine)||undefined})}); },
  list(){ return SellerCloud.feedbackList(); },
  set(id,status){ return SellerCloud.feedbackSet(id,status); },
  /* Every open note as plain text, newest first, to paste somewhere it will be acted on. */
  text(rows){ return rows.filter(r=>r.status==='open').map((r,k)=>{ const c=r.context||{};
    return `${k+1}. ${r.note}\n   ${[r.added_by,String(r.created_at||'').slice(0,10),r.tab&&('on '+r.tab),c.prospect,c.agency&&(c.agency+(c.market?', '+c.market:'')),c.screen].filter(Boolean).join(' · ')}${r.target?'\n   at: '+r.target:''}${r.snippet?'\n   "'+r.snippet+'"':''}`; }).join('\n\n'); },
};
