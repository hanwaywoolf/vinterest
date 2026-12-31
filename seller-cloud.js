/* The shared space for Agency's prospects (docs/seller.md "Prospects on the server"): the Worker's /agency-api, which
   keeps each prospect and its brief in Supabase (agency_prospects) so they are there on any device and for a colleague.
   One workspace behind a username and password (the AGENCY_USERS Cloudflare secret), until agencies have accounts of
   their own: everyone who can sign in sees every prospect.

   The sign-in is kept on this device (SellerDevice, `vagency_login_v1`) and sent with each call. `off` is true once the
   server has said the shared space isn't set up (a 404), and nothing more is asked of it. Every call resolves to the
   server's answer or rejects with its words and `status`; none of them touches what's on screen: SellerProspect
   decides what to do with the answers. */
const SellerCloud={
  KEY:'vagency_login_v1', off:false,
  _cred(){ try{ const j=JSON.parse(SellerDevice.get(this.KEY)||'null'); return j&&j.user&&j.pass?j:null; }catch(e){ return null; } },
  signedIn(){ return !this.off&&!!this._cred(); },
  user(){ const c=this._cred(); return c?c.user:null; },
  _basic(user,pass){ const b=new TextEncoder().encode(user+':'+pass); let s=''; b.forEach(x=>{ s+=String.fromCharCode(x); }); return 'Basic '+btoa(s); },
  async _call(body,cred){ cred=cred||this._cred(); if(!cred) throw Object.assign(new Error('Sign in first.'),{status:401});
    let res; try{ res=await fetch(Platform.api('/agency-api'),{method:'POST',headers:{'content-type':'application/json',authorization:this._basic(cred.user,cred.pass)},body:JSON.stringify(body)}); }
    catch(e){ throw Object.assign(new Error("The shared space can't be reached just now."),{status:0}); }
    let j=null; try{ j=await res.json(); }catch(e){}
    // A 404 with a code is an answer (a catalogue that isn't loaded); a bare one means the shared space isn't there.
    if(res.status===404&&j&&j.code) throw Object.assign(new Error(j.error||'Not found.'),{status:404,code:j.code});
    if(res.status===404){ this.off=true; throw Object.assign(new Error("The shared space isn't set up yet."),{status:404}); }
    if(res.status===401){ throw Object.assign(new Error((j&&j.error)||'That username and password were not recognised.'),{status:401}); }
    if(!res.ok) throw Object.assign(new Error((j&&j.error)||'The shared space answered with an error.'),{status:res.status});
    return j||{}; },
  async signIn(user,pass){ const cred={user:String(user||'').trim().toLowerCase(),pass:String(pass||'')}; if(!cred.user||!cred.pass) throw new Error('A username and a password, please.');
    const r=await this._call({op:'login'},cred); SellerDevice.set(this.KEY,JSON.stringify({user:r.user||cred.user,pass:cred.pass})); return r.user||cred.user; },
  signOut(){ SellerDevice.remove(this.KEY); },
  /* The prospects as an index (names and counts, never the lists), and one prospect in full when it's opened. */
  index(){ return this._call({op:'index'}).then(r=>r.prospects||[]); },
  get(id){ return this._call({op:'get',id}).then(r=>{ if(!r.prospect||!r.prospect.prospect) throw Object.assign(new Error('That prospect could not be read.'),{status:502}); return r.prospect; }); },
  save(row){ return this._call({op:'save',...row}); },
  remove(id){ return this._call({op:'remove',id}); },
  /* The agency's catalogues on the server: which markets are loaded, and one market's catalogue as the app reads it. */
  markets(){ return this._call({op:'markets'}).then(r=>r.markets||[]); },
  catalogue(agency,market){ return this._call({op:'catalogue',agency,market}); },
  /* The team's own feedback on the interface (seller-feedback.js): leave a note, list them, mark one done or open. */
  feedbackAdd(row){ return this._call({op:'feedback_add',...row}); },
  feedbackList(){ return this._call({op:'feedback_list'}).then(r=>r.feedback||[]); },
  feedbackSet(id,status){ return this._call({op:'feedback_set',id,status}); },
  /* What this person has seen of Vinny's walkthroughs (seller-tour.js): the last release and the newest note looked at. */
  seenGet(){ return this._call({op:'seen_get'}).then(r=>r.seen||null); },
  seenSet(v){ return this._call({op:'seen_set',value:v}); },
  /* What the team adds about an agency's wines and houses (SellerShared below). */
  notes(){ return this._call({op:'notes_list'}).then(r=>{ try{ SellerCosts.allow(r.costs); }catch(e){} return r.notes||[]; }); },
  noteSave(row){ return this._call({op:'notes_save',...row}); },
  /* A wine's critics' scores and awards: the shared record, or one web search that makes it (seller-acclaim.js). */
  acclaim(agency,key,wine){ return this._call({op:'acclaim_find',agency,key,wine}); },
};

/* What a rep adds about the agency's own wines, shared with everyone signed in (docs/seller.md "Stories and
   positioning, shared"): a wine's story from its lesson (SellerStory) and a producer's positioning corrected on a wine
   card (SellerPosition). Both stay on the device as before and work signed out; signed in, a change goes up as it is
   made and `sync` (with the prospects' own: when the page opens, on sign-in, each time the Prospects menu opens)
   brings down what a colleague added or changed and sends up what was made here before sharing or while offline.

   The later save wins. `vagency_shared_v1` is this device's ledger: `seen` is the server's stamp of each row as last
   in step here, `dirty` what changed here and hasn't gone up, so a change made offline is never overwritten by the
   older row it replaces. A correction taken back travels as a null, so it is taken back for everyone. */
const SellerShared={
  KEY:'vagency_shared_v1', _busy:null,
  _st(){ try{ const j=JSON.parse(SellerDevice.get(this.KEY)||'null'); if(j&&typeof j==='object') return {seen:j.seen||{},dirty:j.dirty||{}}; }catch(e){} return {seen:{},dirty:{}}; },
  _put(st){ SellerDevice.set(this.KEY,JSON.stringify(st)); },
  id(agency,kind,key){ return agency+'|'+kind+'|'+key; },
  on(){ return typeof SellerCloud!=='undefined'&&SellerCloud.signedIn(); },
  /* Something changed here: note it, and send it now when signed in. */
  changed(agency,kind,key,value){ if(!this.on()) return; const st=this._st(); st.dirty[this.id(agency,kind,key)]=1; this._put(st); this._send(agency,kind,key,value); },
  async _send(agency,kind,key,value){ try{ const r=await SellerCloud.noteSave({agency,kind,key,value}); const st=this._st(), id=this.id(agency,kind,key); delete st.dirty[id]; st.seen[id]=r.updated_at||'sent'; this._put(st); return true; }catch(e){ return false; } },
  _local(){ const out={};
    Object.entries(SellerStory._all()).forEach(([k,x])=>{ if(x&&x.v&&x.a) out[this.id(x.a,'story',k)]={agency:x.a,kind:'story',key:k,value:x.v}; });
    SellerPosition.own(); Object.entries(SellerPosition._own||{}).forEach(([a,m])=>Object.entries(m||{}).forEach(([k,t])=>{ out[this.id(a,'position',k)]={agency:a,kind:'position',key:k,value:t}; }));
    try{ SellerPriority.local().forEach(r=>{ out[this.id(r.agency,'priority',r.key)]=r; }); }catch(e){}
    try{ SellerCosts.local().forEach(r=>{ out[this.id(r.agency,'cost',r.key)]=r; }); }catch(e){}
    return out; },
  sync(){ if(!this.on()) return Promise.resolve(false); if(this._busy) return this._busy;
    this._busy=(async()=>{ let rows; try{ rows=await SellerCloud.notes(); }catch(e){ return false; }
      SellerStory.adopt(); const st=this._st(), stories=SellerStory._all(); SellerPosition.own(); const pos=JSON.parse(JSON.stringify(SellerPosition._own||{})); let got=false, posGot=false; const there={};
      rows.forEach(r=>{ const id=this.id(r.agency,r.kind,r.key); there[id]=1;
        // What a prospect cost on another device is read afresh each time: it is held in memory only.
        if(r.kind==='cost'){ try{ SellerCosts.take(r); }catch(e){} st.seen[id]=r.updated_at; return; }
        if(st.dirty[id]||st.seen[id]===r.updated_at) return;
        if(r.kind==='acclaim'){ try{ SellerAcclaim.take(r.agency,r.key,r.value,true); }catch(e){} got=true; }
        if(r.kind==='story'&&r.value){ stories[r.key]={at:Date.parse(r.updated_at)||Date.now(),v:r.value,a:r.agency}; got=true; }
        if(r.kind==='priority'){ try{ SellerPriority.take(r.agency,r.key,r.value); }catch(e){} got=true; }
        if(r.kind==='position'){ const m=pos[r.agency]=pos[r.agency]||{}; if(r.value) m[r.key]=r.value; else delete m[r.key]; posGot=true; }
        st.seen[id]=r.updated_at; });
      if(got) SellerStory._write(stories);
      if(posGot){ SellerPosition._own=pos; SellerDevice.set(SellerPosition.KEY,JSON.stringify(pos)); SellerPosition.rev++; }
      this._put(st);
      // What was made here and the server doesn't have: changed since, or from before sharing.
      const mine=this._local(), up=Object.keys(mine).filter(id=>st.dirty[id]||(!there[id]&&!st.seen[id]));
      Object.keys(st.dirty).filter(id=>!mine[id]&&['position','priority'].includes(id.split('|')[1])).forEach(id=>{ const [agency,kind,...k]=id.split('|'); mine[id]={agency,kind,key:k.join('|'),value:null}; up.push(id); });
      // (A wine's scores and awards are only ever written by the server, after its own search: never sent from here.)
      for(const id of up){ const m=mine[id]; await this._send(m.agency,m.kind,m.key,m.value); }
      if(got||posGot){ try{ SellerMatch._tell(); }catch(e){} }
      try{ SellerCosts._tell(); }catch(e){}
      return true; })().finally(()=>{ this._busy=null; });
    return this._busy; },
};
