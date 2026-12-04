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
  list(){ return this._call({op:'list'}).then(r=>r.prospects||[]); },
  save(row){ return this._call({op:'save',...row}); },
  remove(id){ return this._call({op:'remove',id}); },
  /* The agency's catalogues on the server: which markets are loaded, and one market's catalogue as the app reads it. */
  markets(){ return this._call({op:'markets'}).then(r=>r.markets||[]); },
  catalogue(agency,market){ return this._call({op:'catalogue',agency,market}); },
  /* The team's own feedback on the interface (seller-feedback.js): leave a note, list them, mark one done or open. */
  feedbackAdd(row){ return this._call({op:'feedback_add',...row}); },
  feedbackList(){ return this._call({op:'feedback_list'}).then(r=>r.feedback||[]); },
  feedbackSet(id,status){ return this._call({op:'feedback_set',id,status}); },
};
