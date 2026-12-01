/* Vinterest Teams — TeamSync: keeps a restaurant's team in step through the server
   (docs/business.md "Teams as its own app", supabase/migrations/0013_teams.sql).

   Local-first, as the consumer app's Sync is. Every screen keeps reading and writing the vbiz_* keys
   exactly as before; this module is the translation between those keys and the server's
   documents, and runs only once someone is signed in and on a restaurant (`live()`). Without that
   the app is the single-device demo it always was.

   What goes where:
   - The restaurant's documents (team_site_docs), written by whoever runs the wine programme and
     read by the team: venue (vbiz_venue_v1), team (vbiz_team_v1 without its people, plus every
     person's assignments from vbiz_learn_v1, since publishing a list assigns it), tonight, shift
     (without the acks, which are each person's), buyer and sales (managers only).
   - Bespoke plans are rows of their own (team_plans; Carey, 30 Nov 2026: a plan is read and used only
     by the person it's for): managers write and read them all, the person reads theirs once it's
     pushed to them, and nobody else on the team ever has it on their phone.
   - Sales are split so each person sees their own and nobody else's (Carey, 30 Nov 2026): a
     manager's sync pushes `sales` whole, `sells` (each wine's totals by night, no names) and each
     person's own rows (team_person_sales). Someone on the floor rebuilds vbiz_sales_v1 from `sells`
     less their own totals, as rows with no server, plus their own rows: the totals are exact, and
     only their own rows carry a name.
   - Each person's documents (team_person_docs), written by them and read by managers: progress
     (their slice of vbiz_learn_v1), acks (the briefing they accepted, from vbiz_shift_v1), vinny
     (their guest tables and recent questions) and voice.
   - The people come from team_members (name, role, console access), never from the device: a
     manager's change to someone's role or console access, or removing them, goes to the server.
   - Layout, folds, the tour, Needs you, the reporting window and the console's look stay on the
     device.

   Two changes to one document: the restaurant's documents take the later change (a manager's
   change time on this device against the server's stamp); a person's progress is merged answer
   by answer (the later answer to each question wins, assignments keep the earliest done), so one
   person on two devices loses nothing. */
const TeamSync = {
  STATE_KEY:'vbiz_sync_v1', SITE_KEY:'vbiz_site_v1',
  DEBOUNCE_MS:3000, INTERVAL_MS:2*60*1000, RETRY_MS:30*1000, FUTURE_MS:60*1000,
  CODE_CHARS:'0123456789', CODE_LEN:6, // six digits, like the sign-in code: only numbers to type (Carey, 1 Dec 2026)
  // Restaurant document → the device key it lives in.
  SITE_DOCS:{venue:'vbiz_venue_v1',team:'vbiz_team_v1',tonight:'vbiz_tonight_v1',shift:'vbiz_shift_v1',buyer:'vbiz_buyer_v1',sales:'vbiz_sales_v1'},
  MANAGER_ONLY:['sales','buyer'],
  PERSON_DOCS:['progress','acks','vinny','voice'],
  // What belongs to the restaurant on this device: cleared when the device moves to another one.
  SITE_KEYS:['vbiz_venue_v1','vbiz_team_v1','vbiz_learn_v1','vbiz_tonight_v1','vbiz_shift_v1','vbiz_plans_v1','vbiz_buyer_v1','vbiz_sales_v1','vbiz_vinny_v1','vbiz_voice_v1','vbiz_tonight_demo','vbiz_plans_demo','vbiz_sync_v1'],
  // A write to one of these may change what syncs.
  WATCH:['vbiz_venue_v1','vbiz_team_v1','vbiz_learn_v1','vbiz_tonight_v1','vbiz_shift_v1','vbiz_plans_v1','vbiz_buyer_v1','vbiz_sales_v1','vbiz_vinny_v1','vbiz_voice_v1'],

  /* ---- which restaurant this device is on (device-only) ---- */
  // {id, person, name, role, console, user}
  site(){ const s=Store.getJSON(this.SITE_KEY,null); return s&&s.id&&s.person?s:null; },
  _setSite(s){ this._writing=true; try{ if(s) Store.setJSON(this.SITE_KEY,s); else Store.remove(this.SITE_KEY); }finally{ this._writing=false; } this._emit(true); },
  signedIn(){ return typeof Account!=='undefined'&&Account.available()&&Account.signedIn()&&!!Account.userId(); },
  live(){ const s=this.site(); return !!(s&&this.signedIn()&&s.user===Account.userId()); },
  isManager(){ const s=this.site(); return !!(s&&(typeof s.console==='boolean'?s.console:TeamLearn.manages(s.role))); },

  /* ---- device-only state: each document as it last matched the server ---- */
  // {site, h:{doc:hash}, at:{doc:serverStampMs}, t:{storeKey:changedMs}, people:{pid:hash}, since, lastSynced, error}
  _state(){ const s=Store.getJSON(this.STATE_KEY,null), site=this.site(); return s&&site&&s.site===site.id?s:this._fresh(); },
  _fresh(){ const site=this.site(); return {site:site&&site.id,h:{},at:{},t:{},people:{},since:null,lastSynced:null,error:null}; },
  _save(s){ this._writing=true; try{ Store.setJSON(this.STATE_KEY,s); }finally{ this._writing=false; } },
  _hash(v){ return JSON.stringify(v==null?null:v); },
  _now(){ return Date.now(); },
  _ms(iso){ const t=new Date(iso||0).getTime()||0; return Math.min(t,this._now()+this.FUTURE_MS); },
  _iso(t){ return new Date(t).toISOString(); },
  _get(k,dflt){ const v=Store.getJSON(k,null); return v==null?dflt:v; },
  _put(k,v){ this._writing=true; try{ if(v==null) Store.remove(k); else Store.setJSON(k,v); }finally{ this._writing=false; } },

  // A write to a watched key (not ours) is a change on this device: its time decides a clash.
  _onWrite(key){
    if(this._writing||!this.WATCH.includes(key)||!this.live()) return;
    const s=this._state(); s.t[key]=this._now(); this._save(s); this.schedule();
  },

  /* ---- talking to the server ---- */
  async _rest(path,{method='GET',body,prefer}={}){
    const c=Account.config(), token=await Account.token();
    if(!c||!token) throw Object.assign(new Error('Not signed in.'),{code:'signin'});
    const r=await fetch(c.url+'/rest/v1/'+path,{method,headers:{apikey:c.key,authorization:'Bearer '+token,'content-type':'application/json',
      ...(prefer?{prefer}:{})},body:body==null?undefined:JSON.stringify(body)});
    if(r.status===401){ Account.expired&&Account.expired(); throw Object.assign(new Error('Signed out.'),{code:'signin'}); }
    if(!r.ok){ let msg=''; try{ msg=(await r.json()).message||''; }catch(e){} throw Object.assign(new Error(msg||`The server said ${r.status}.`),{status:r.status,code:/last_manager/.test(msg)?'last_manager':'server'}); }
    if(r.status===204) return null; const t=await r.text(); return t?JSON.parse(t):null;
  },
  _rpc(name,args){ return this._rest('rpc/'+name,{method:'POST',body:args}); },
  _q(v){ return encodeURIComponent(v); },

  /* ---- restaurants and people ---- */
  // Every restaurant this person is on: [{id, name, city, country, currency, person, role, console}]
  async sites(){
    const uid=Account.userId(); if(!uid) return [];
    const mine=await this._rest(`team_members?select=site_id,person_id,name,role,console&user_id=eq.${this._q(uid)}&status=eq.active`)||[];
    if(!mine.length) return [];
    const ids=mine.map(m=>m.site_id), sites=await this._rest(`team_sites?select=id,name,city,country,currency&id=in.(${ids.map(this._q).join(',')})`)||[];
    return mine.map(m=>{ const s=sites.find(x=>x.id===m.site_id)||{}; return {id:m.site_id,name:s.name||'',city:s.city||null,country:s.country||null,currency:s.currency||null,person:m.person_id,me:m.name,role:m.role,console:m.console}; }).filter(x=>x.name);
  },
  // Moves this device onto a restaurant. Another restaurant's data on the device is cleared first,
  // so a demo or an earlier restaurant never mixes into this one. `adopt` keeps what's here and
  // sends it up (someone who built their restaurant on this device before starting it).
  async choose(site,{adopt=false}={}){
    const cur=this.site();
    if(!cur||cur.id!==site.id){ if(!adopt) this.clearSite(); }
    this._setSite({id:site.id,person:site.person,name:site.name,role:site.role,console:typeof site.console==='boolean'?site.console:null,user:Account.userId(),currency:site.currency||null,country:site.country||null});
    this._save(this._fresh());
    if(adopt) this._adopt(site);
    const r=await this.syncNow();
    // A restaurant Vinterest has just provisioned has no list yet: its manager's device gives it the
    // name and currency it was set up with, and the upload comes next.
    if(r&&r.ok&&this.isManager()&&!(TeamData.get().venue||{}).name){
      const code=site.currency||null; TeamData.setVenue({name:site.name,created:Date.now(),...(code?{currency:{code,sym:this.SYM[code]||code+' '}}:{})});
      while(this._running) await this._running; // a run already going started before the name was set
      return this.syncNow(); }
    return r;
  },
  SYM:{GBP:'£',EUR:'€',CAD:'$',USD:'$',AUD:'$',NZD:'$'},
  // Joining with a code. Errors come back in words.
  JOIN_ERRORS:{invalid:"That code doesn't work. Check it with your manager.",expired:'That code has run out. Ask your manager for a new one.',used_up:'That code has been used as many times as it allows. Ask your manager for a new one.',
    other_email:'That code was made for another email address. Sign in with the address your manager invited.',name:'Say your name first.',sign_in:'Sign in first.',too_many:'Too many codes tried. Wait an hour and try again, or check the code with your manager.'},
  // `adopt` (a manager joining the restaurant Vinterest provisioned for them, from a device where its
  // list and training were already built, as the pilots' were) keeps what's here and sends it up.
  // Nobody starts a restaurant from the app: it's provisioned (team_provision).
  async join(code,name,{adopt=false}={}){
    const r=await this._rpc('team_join',{invite:code,my_name:name});
    if(!r||!r.ok) throw Object.assign(new Error(this.JOIN_ERRORS[(r&&r.error)]||this.JOIN_ERRORS.invalid),{code:r&&r.error});
    const site=(await this.sites()).find(x=>x.id===r.site); if(!site) throw new Error(this.JOIN_ERRORS.invalid);
    await this.choose(site,{adopt}); return site;
  },
  async leave(){ const s=this.site(); if(!s) return; await this._rpc('team_leave',{site:s.id}); this.detach(); },
  // Off the restaurant on this device (signed out, removed, or left): its data goes with it.
  detach(){ this.clearSite(); this._setSite(null); },
  clearSite(){ this._writing=true; try{ this.SITE_KEYS.forEach(k=>Store.remove(k)); }finally{ this._writing=false; } try{ window.dispatchEvent(new Event('vbiz:data')); }catch(e){} },

  // Invites (managers): a code for the floor, or for one person's email.
  _code(){ const a=new Uint32Array(this.CODE_LEN); (crypto.getRandomValues?crypto.getRandomValues(a):a.forEach((_,i)=>{ a[i]=Math.random()*1e9; }));
    return Array.from(a,x=>this.CODE_CHARS[x%this.CODE_CHARS.length]).join(''); },
  async invite({role='server',console=null,email=null,uses=1,days=14}={}){
    const s=this.site(); if(!s) throw new Error('Not on a restaurant.');
    const row={code:this._code(),site_id:s.id,role,console:typeof console==='boolean'?console:null,email:email?String(email).trim().toLowerCase():null,
      max_uses:Math.max(1,Math.min(200,uses|0||1)),expires_at:this._iso(this._now()+Math.max(1,days)*86400000),created_by:Account.userId()};
    // A million codes, so now and then one is taken: try another.
    for(let n=0;;n++){ try{ await this._rest('team_invites',{method:'POST',body:row,prefer:'return=minimal'}); return row; }
      catch(e){ if(e.status!==409||n>=4) throw e; row.code=this._code(); } }
  },
  async invites(){ const s=this.site(); if(!s) return [];
    return (await this._rest(`team_invites?select=code,role,console,email,max_uses,uses,expires_at,revoked_at,created_at&site_id=eq.${this._q(s.id)}&order=created_at.desc`))||[]; },
  async revoke(code){ const s=this.site(); await this._rest(`team_invites?code=eq.${this._q(code)}&site_id=eq.${this._q(s.id)}`,{method:'PATCH',body:{revoked_at:this._iso(this._now())},prefer:'return=minimal'}); },

  /* ---- the people, from team_members ---- */
  _person(m,old){ return {id:m.person_id,name:m.name,role:m.role,photo:(old&&old.photo)||null,created:this._ms(m.joined_at)||((old&&old.created)||0),...(typeof m.console==='boolean'?{console:m.console}:{})}; },
  _personHash(p){ return this._hash({name:p.name,role:p.role,console:typeof p.console==='boolean'?p.console:null}); },
  async _syncPeople(s,members){
    const site=this.site(), t=this._get('vbiz_team_v1',{people:{},me:null,targets:{}}), local=t.people||{}, mgr=this.isManager();
    const active=members.filter(m=>m.status==='active'), byPid=Object.fromEntries(members.map(m=>[m.person_id,m]));
    // A manager's change on this device (a role, console access, a name, someone removed) goes up
    // when the server still has what this device last saw.
    if(mgr){
      for(const [pid,was] of Object.entries(s.people)){
        const m=byPid[pid], lp=local[pid]; if(!m||m.status!=='active') continue;
        if(!lp){ if(pid!==site.person){ await this._rest(`team_members?site_id=eq.${this._q(site.id)}&person_id=eq.${this._q(pid)}`,{method:'PATCH',body:{status:'removed'},prefer:'return=minimal'}); m.status='removed'; } continue; }
        const lh=this._personHash(lp), sh=this._personHash({name:m.name,role:m.role,console:m.console});
        if(lh!==was&&sh===was){ const body={name:lp.name,role:lp.role,console:typeof lp.console==='boolean'?lp.console:null};
          await this._rest(`team_members?site_id=eq.${this._q(site.id)}&person_id=eq.${this._q(pid)}`,{method:'PATCH',body,prefer:'return=minimal'}); Object.assign(m,body); }
      }
    }
    const people={}; active.filter(m=>m.status==='active').forEach(m=>{ people[m.person_id]=this._person(m,local[m.person_id]); });
    s.people=Object.fromEntries(Object.values(people).map(p=>[p.id,this._personHash(p)]));
    this._put('vbiz_team_v1',{...t,people,me:site.person});
    // Their own role or console access may have changed; and someone removed is off the restaurant.
    const me=byPid[site.person];
    if(!me||me.status!=='active'){ this.detach(); return false; }
    if(me.role!==site.role||me.console!==site.console||me.name!==site.me) this._setSite({...site,role:me.role,console:typeof me.console==='boolean'?me.console:null,me:me.name});
    return true;
  },

  /* ---- documents: device keys ⇄ server documents ---- */
  // The restaurant's document as this device holds it.
  _siteOut(doc){
    if(doc==='team'){ const t=this._get('vbiz_team_v1',null); if(!t) return null; const {people,me,...rest}=t, p=this._get('vbiz_learn_v1',{});
      return {...rest,assigned:Object.fromEntries(Object.entries(p).map(([pid,m])=>[pid,(m&&m.assigned)||{}]))}; }
    if(doc==='shift'){ const d=this._get('vbiz_shift_v1',null); if(!d) return null; const {acks,...rest}=d; return rest; }
    return this._get(this.SITE_DOCS[doc],null);
  },
  _siteIn(doc,data){
    if(doc==='team'){ const t=this._get('vbiz_team_v1',{people:{},me:null}), {assigned,...rest}=data||{}, p=this._get('vbiz_learn_v1',{});
      Object.entries(assigned||{}).forEach(([pid,a])=>{ const m=p[pid]=p[pid]||{items:{},checks:[],assigned:{}}; m.assigned=this._mergeAssigned(a,m.assigned||{},true); });
      this._put('vbiz_team_v1',{...rest,people:t.people||{},me:t.me}); this._put('vbiz_learn_v1',p); return; }
    if(doc==='shift'){ const d=this._get('vbiz_shift_v1',{}); this._put('vbiz_shift_v1',{...data,acks:d.acks||{}}); return; }
    this._put(this.SITE_DOCS[doc],data);
  },
  _srcKeys(doc){ return doc==='team'?['vbiz_team_v1','vbiz_learn_v1']:[this.SITE_DOCS[doc]]; },
  _changedAt(s,doc){ return Math.max(0,...this._srcKeys(doc).map(k=>s.t[k]||0)); },
  // Assignments: the manager's set decides which there are; done is the earliest either side saw.
  _mergeAssigned(theirs,mine,authoritative){ const out={}; const keys=new Set([...Object.keys(theirs||{}),...(authoritative?[]:Object.keys(mine||{}))]);
    keys.forEach(k=>{ const a=(theirs||{})[k], b=(mine||{})[k]; const base={...(b||{}),...(a||{})}; const done=[a&&a.done,b&&b.done].filter(Boolean); if(done.length) base.done=Math.min(...done); else delete base.done; out[k]=base; }); return out; },
  // One person's progress from two devices: the later answer to each question, every check, every
  // day's drill, assignments with the earliest done.
  _mergeProgress(a,b){ if(!a) return b||null; if(!b) return a;
    const items={...a.items}; Object.entries(b.items||{}).forEach(([k,it])=>{ const x=items[k]; if(!x||(it.last||0)>(x.last||0)) items[k]=it; });
    const seen=new Set(), checks=[...(a.checks||[]),...(b.checks||[])].filter(c=>{ const k=c.id+'|'+c.at; if(seen.has(k)) return false; seen.add(k); return true; }).sort((x,y)=>x.at-y.at);
    const drills={...(a.drills||{})}; Object.entries(b.drills||{}).forEach(([d,v])=>{ const x=drills[d]; if(!x||(v&&(v.at||0)>(x.at||0))) drills[d]=v; });
    return {...a,...b,items,checks,drills,assigned:this._mergeAssigned(a.assigned,b.assigned,false)}; },
  _personOut(doc,pid){
    if(doc==='progress') return (this._get('vbiz_learn_v1',{})||{})[pid]||null;
    if(doc==='acks'){ const a=((this._get('vbiz_shift_v1',{})||{}).acks||{})[pid]; return a&&!a.demo?a:null; }
    if(doc==='vinny'){ const v=this._get('vbiz_vinny_v1',{})||{}; const table=(v.tables||{})[pid]; return table||(v.recent||[]).length?{table:table||null,recent:v.recent||[]}:null; }
    if(doc==='voice') return this._get('vbiz_voice_v1',null);
    return null;
  },
  _personIn(doc,pid,data,own){
    if(doc==='progress'){ const p=this._get('vbiz_learn_v1',{}); const merged=this._mergeProgress(p[pid],data); p[pid]=own?merged:{...merged,assigned:this._mergeAssigned((p[pid]||{}).assigned,(data||{}).assigned,true)}; this._put('vbiz_learn_v1',p); return; }
    if(doc==='acks'){ const d=this._get('vbiz_shift_v1',{specials:[],sent:null,acks:{},log:[]}); const cur=(d.acks||{})[pid]; if(!cur||(data&&(data.at||0)>(cur.at||0))) d.acks={...(d.acks||{}),[pid]:data}; this._put('vbiz_shift_v1',d); return; }
    if(!own) return;
    if(doc==='vinny'){ const v=this._get('vbiz_vinny_v1',{}); v.tables={...(v.tables||{})}; if(data&&data.table) v.tables[pid]=data.table; if(data&&Array.isArray(data.recent)&&!(v.recent||[]).length) v.recent=data.recent; this._put('vbiz_vinny_v1',v); return; }
    if(doc==='voice'){ if(data&&!this._get('vbiz_voice_v1',null)) this._put('vbiz_voice_v1',data); }
  },

  /* ---- sales, split so each person sees only their own ---- */
  _night(t){ return TeamSales.night(t); },
  _noon(night){ return new Date(night+'T12:00:00').getTime(); },
  // Each wine's totals by night and sale, no names, plus the nights' covers: what the drill reads.
  sells(sales){ const map=sales.map||{}, out={};
    (sales.rows||[]).forEach(r=>{ const w=r.w||map[r.n]||null; if(!w) return; const k=this._night(r.t)+'|'+w+'|'+r.s, o=out[k]=out[k]||{night:this._night(r.t),w,s:r.s,q:0,p:0}; o.q+=r.q||1; o.p+=r.p||0; });
    return {v:1,rows:Object.values(out),nights:sales.nights||{}}; },
  // One person's own rows, the wine resolved.
  mine(sales,pid){ const map=sales.map||{}; return {v:1,rows:(sales.rows||[]).filter(r=>r.v===pid).map(r=>({...r,w:r.w||map[r.n]||null}))}; },
  // What someone on the floor holds: the totals less their own, as rows with no server, and their own rows.
  compose(sells,mine){ const own={}; (mine&&mine.rows||[]).forEach(r=>{ if(!r.w) return; const k=this._night(r.t)+'|'+r.w+'|'+r.s, o=own[k]=own[k]||{q:0,p:0}; o.q+=r.q||1; o.p+=r.p||0; });
    const rows=[]; ((sells&&sells.rows)||[]).forEach(x=>{ const k=x.night+'|'+x.w+'|'+x.s, o=own[k]||{q:0,p:0}, q=x.q-o.q, p=x.p-o.p; if(q>0) rows.push({i:'s:'+k,t:this._noon(x.night),n:'',w:x.w,s:x.s,q,p:Math.max(0,Math.round(p*100)/100),v:null}); });
    (mine&&mine.rows||[]).forEach(r=>rows.push({...r}));
    return {v:1,source:{kind:'synced',at:this._now(),rows:rows.length},rows:rows.sort((a,b)=>a.t-b.t),nights:(sells&&sells.nights)||{},map:{}}; },

  /* ---- one sync ---- */
  enabled(){ return this.live()&&!(typeof Account!=='undefined'&&Account.deleting); },
  schedule(ms=this.DEBOUNCE_MS){ if(!this.enabled()) return; clearTimeout(this._timer); this._timer=setTimeout(()=>this.syncNow(),ms); },
  syncNow(){ if(!this.enabled()) return Promise.resolve({ok:false,reason:'off'});
    if(this._running){ this._again=true; return this._running; }
    this._running=this._run().finally(()=>{ this._running=null; if(this._again){ this._again=false; this.schedule(0); } });
    return this._running; },
  async _run(){
    const site=this.site(), uid=Account.userId(), s=this._state(); let changed=false;
    try{
      const members=await this._rest(`team_members?select=user_id,person_id,name,role,console,status,joined_at&site_id=eq.${this._q(site.id)}`)||[];
      if(!(await this._syncPeople(s,members))) return {ok:true,removed:true};
      const mgr=this.isManager(), pidOf=Object.fromEntries(members.map(m=>[m.user_id,m.person_id]));
      // The restaurant's documents.
      const rows=await this._rest(`team_site_docs?select=doc_key,data,updated_at&site_id=eq.${this._q(site.id)}${s.since?`&updated_at=gt.${this._q(s.since)}`:''}`)||[];
      let since=s.since; const remote={}; rows.forEach(r=>{ remote[r.doc_key]=r; if(!since||r.updated_at>since) since=r.updated_at; });
      const push=[];
      for(const doc of Object.keys(this.SITE_DOCS)){
        if(doc==='sales'&&!mgr) continue;
        const out=this._siteOut(doc), lh=this._hash(out), localChanged=out!=null&&lh!==s.h[doc], r=remote[doc];
        const remoteWins=r&&(!localChanged||!mgr||this._ms(r.updated_at)>=this._changedAt(s,doc));
        if(remoteWins){ this._siteIn(doc,r.data); s.h[doc]=this._hash(this._siteOut(doc)); s.at[doc]=r.updated_at; changed=true; }
        else if(localChanged&&mgr){ push.push({site_id:site.id,doc_key:doc,data:out,updated_by:uid}); s.h[doc]=lh;
          if(doc==='sales'){ push.push({site_id:site.id,doc_key:'sells',data:this.sells(out),updated_by:uid}); s.salesDirty=true; } }
      }
      if(push.length) await this._rest('team_site_docs?on_conflict=site_id,doc_key',{method:'POST',body:push,prefer:'resolution=merge-duplicates,return=minimal'});
      // Each person's own sales, from a manager's whole sales.
      if(mgr&&s.salesDirty){ const sales=this._get('vbiz_sales_v1',null);
        if(sales){ const pids=members.filter(m=>m.status==='active').map(m=>m.person_id);
          await this._rest('team_person_sales?on_conflict=site_id,person_id',{method:'POST',body:pids.map(pid=>({site_id:site.id,person_id:pid,data:this.mine(sales,pid),updated_by:uid})),prefer:'resolution=merge-duplicates,return=minimal'}); }
        s.salesDirty=false; }
      // Someone on the floor: the totals and their own rows, never anyone else's.
      if(!mgr){ if(remote.sells){ s.sells=remote.sells.data; s.sellsAt=remote.sells.updated_at; }
        const mineRow=(await this._rest(`team_person_sales?select=data,updated_at&site_id=eq.${this._q(site.id)}&person_id=eq.${this._q(site.person)}`)||[])[0], mineAt=(mineRow&&mineRow.updated_at)||null;
        if((remote.sells||mineAt!==(s.mineAt||null))&&(s.sells||mineRow)){ this._put('vbiz_sales_v1',this.compose(s.sells,mineRow&&mineRow.data)); s.mineAt=mineAt; changed=true; } }
      // Bespoke plans: a manager's device holds them all, anyone else's only their own, pushed to them.
      if(await this._syncPlans(s,site,uid,mgr)) changed=true;
      // Each person's documents: their own both ways, everyone's into a manager's device.
      const pdocs=await this._rest(`team_person_docs?select=user_id,doc_key,data,updated_at&site_id=eq.${this._q(site.id)}${s.pSince?`&updated_at=gt.${this._q(s.pSince)}`:''}`)||[];
      let pSince=s.pSince;
      pdocs.forEach(r=>{ const pid=pidOf[r.user_id]; if(!pid) return; const own=r.user_id===uid; this._personIn(r.doc_key,pid,r.data,own); if(!pSince||r.updated_at>pSince) pSince=r.updated_at; changed=true; });
      const mine=[]; s.ph=s.ph||{};
      this.PERSON_DOCS.forEach(doc=>{ const v=this._personOut(doc,site.person), h=this._hash(v); if(v!=null&&h!==s.ph[doc]){ mine.push({site_id:site.id,user_id:uid,doc_key:doc,data:v}); s.ph[doc]=h; } });
      if(mine.length) await this._rest('team_person_docs?on_conflict=site_id,user_id,doc_key',{method:'POST',body:mine,prefer:'resolution=merge-duplicates,return=minimal'});
      s.since=since; s.pSince=pSince; s.lastSynced=this._now(); s.error=null; this._save(s);
      if(changed) this._emit(true);
      return {ok:true,pushed:push.length+mine.length,changed};
    }catch(e){
      s.error={at:this._now(),code:e.code||'server',message:e.message}; this._save(s);
      if(e.code!=='signin'){ clearTimeout(this._timer); this._timer=setTimeout(()=>this.syncNow(),this.RETRY_MS); }
      return {ok:false,error:e.message,code:e.code};
    }
  },
  /* Plans, one row each. A manager's change goes up when the server still has what this device last
     saw, a change on the server comes down otherwise, and a plan gone from either side (discarded) goes
     from both. Anyone else's device simply holds what the server lets them read: their pushed plans. */
  async _syncPlans(s,site,uid,mgr){
    const rows=await this._rest(`team_plans?select=plan_id,person_id,status,data,updated_at&site_id=eq.${this._q(site.id)}`)||[];
    const remote=Object.fromEntries(rows.map(r=>[r.plan_id,r])), d=this._get('vbiz_plans_v1',{v:1,plans:[]}), local=Object.fromEntries((d.plans||[]).map(p=>[p.id,p]));
    const was=s.plans||{}, out=[], up=[], gone=[];
    if(!mgr){ rows.forEach(r=>out.push(r.data)); }
    else {
      for(const [id,p] of Object.entries(local)){ const r=remote[id], h=this._hash(p);
        if(!r){ if(was[id]&&h===was[id]) continue; up.push(p); out.push(p); continue; } // discarded elsewhere, or new here
        const rh=this._hash(r.data); if(h!==was[id]&&rh===was[id]){ up.push(p); out.push(p); } else out.push(r.data); }
      for(const [id,r] of Object.entries(remote)) if(!local[id]){ if(was[id]) gone.push(id); else out.push(r.data); }
      if(up.length) await this._rest('team_plans?on_conflict=site_id,plan_id',{method:'POST',body:up.map(p=>({site_id:site.id,plan_id:p.id,person_id:p.pid,status:p.status==='pushed'?'pushed':'draft',data:p,updated_by:uid})),prefer:'resolution=merge-duplicates,return=minimal'});
      for(const id of gone) await this._rest(`team_plans?site_id=eq.${this._q(site.id)}&plan_id=eq.${this._q(id)}`,{method:'DELETE',prefer:'return=minimal'});
    }
    const next={...d,plans:out}, changed=this._hash(next.plans)!==this._hash(d.plans);
    if(changed) this._put('vbiz_plans_v1',next);
    s.plans=Object.fromEntries(out.map(p=>[p.id,this._hash(p)]));
    return changed;
  },
  // A restaurant built on this device before it was started: everything here goes up as it is.
  _adopt(site){ const d=this._get('vbiz_venue_v1',null);
    // It's a real restaurant now: whatever demo it was built from, it stops being one (TeamSample and TeamDemo leave it alone).
    if(d&&d.venue){ const {sample,fresh,story,...venue}=d.venue; this._put('vbiz_venue_v1',{...d,venue:{...venue,name:site.name||venue.name}}); }
    ['vbiz_tonight_demo','vbiz_plans_demo'].forEach(k=>this._put(k,null));
    const t=this._get('vbiz_team_v1',null); if(t){ const p=this._get('vbiz_learn_v1',{}), me=t.me&&p[t.me];
      if(me&&t.me!==site.person){ p[site.person]=me; delete p[t.me]; this._put('vbiz_learn_v1',p); } } },
  _emit(changed){ try{ window.dispatchEvent(new CustomEvent('vbiz:sync',{detail:{changed}})); if(changed) window.dispatchEvent(new Event('vbiz:data')); }catch(e){} },

  status(){ const s=this._state(); return {live:this.live(),site:this.site(),lastSynced:s.lastSynced,error:s.error,running:!!this._running}; },
  start(){
    if(this._started) return; this._started=true;
    Store.subscribe(k=>this._onWrite(k));
    try{ window.addEventListener('online',()=>this.schedule(0)); document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') this.schedule(0); });
      window.addEventListener('vinterest:account',()=>{ const s=this.site(); if(s&&(!this.signedIn()||s.user!==Account.userId())) this.detach(); else this.schedule(0); }); }catch(e){}
    this._interval=setInterval(()=>this.schedule(0),this.INTERVAL_MS);
    this.schedule(0);
  },
};
// Teams is its own app: the consumer app's backup of wines and progress (pwa-sync.js, bundled with it) never runs here.
try{ Sync.off=true; }catch(e){}
