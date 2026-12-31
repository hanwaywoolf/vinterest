/* Vinterest — Store: the one place the app reads and writes the browser's storage.

   Every logic module keeps its data through Store rather than touching localStorage or
   sessionStorage itself, and no screen touches either. That gives cloud sync one seam: a write to
   device storage (Store.set / setJSON / remove, never session writes) calls every subscriber with
   the key that changed, and the sync engine decides which keys it cares about.

   Reads and writes never throw: a private window, a full quota or blocked storage behaves like an
   empty store, the way each screen already treated it with its own try/catch. */
/* A function of one string that remembers its answers (names folded, cleaned, split into words): a screen asks
   for the same few hundred thousands of times. Emptied when it holds `max`. */
const memoStr=(fn,max=6000)=>{ const m=new Map(); return function(x){ const k=typeof x==='string'?x:String(x||''); let v=m.get(k); if(v===undefined){ v=fn.call(this,k); if(m.size>=max) m.clear(); m.set(k,v); } return v; }; };

const Store = {
  _subs:new Set(),
  _area(session){ try{ return session?window.sessionStorage:window.localStorage; }catch(e){ return null; } },

  /* What the device had no space left for, kept for this visit: a value that wouldn't fit is read back from here, so
     the screen that wrote it still works, and it's gone on the next load (when its owner writes it again or does
     without). The Princess Royal's demo once opened with no sales in a browser already holding the consumer app's
     data: its venue and team fitted, the sales, written last, didn't, and the failure was silent. */
  _held:new Map(),
  get(key,{session=false}={}){ if(!session&&this._held.has(key)) return this._held.get(key); try{ const s=this._area(session); return s?s.getItem(key):null; }catch(e){ return null; } },
  set(key,value,{session=false}={}){
    if(value==null) return this.remove(key,{session});
    const s=this._area(session); if(!s) return false; value=String(value);
    try{ s.setItem(key,value); if(!session) this._held.delete(key); }
    catch(e){
      if(session) return false;
      // Full: the old value goes first (it's stale now, and its space may be all the new one needs), then memory.
      try{ s.removeItem(key); s.setItem(key,value); this._held.delete(key); }catch(e2){ this._held.set(key,value); }
    }
    if(!session) this._emit(key);
    return true;
  },
  /* True while a value is only in memory because the device is full. */
  full(){ return this._held.size>0; },
  remove(key,{session=false}={}){
    if(!session) this._held.delete(key);
    try{ const s=this._area(session); if(s) s.removeItem(key); }catch(e){ return false; }
    if(!session) this._emit(key);
    return true;
  },
  getJSON(key,fallback=null,opts){
    const raw=this.get(key,opts); if(raw==null) return fallback;
    try{ const v=JSON.parse(raw); return v==null?fallback:v; }catch(e){ return fallback; }
  },
  setJSON(key,value,opts){ return this.set(key,JSON.stringify(value),opts); },
  /* Every device-storage key starting with `prefix`. */
  keys(prefix='',{session=false}={}){
    const out=[]; try{ const s=this._area(session); if(!s) return out; for(let i=0;i<s.length;i++){ const k=s.key(i); if(k&&k.startsWith(prefix)) out.push(k); } }catch(e){}
    if(!session) this._held.forEach((v,k)=>{ if(k.startsWith(prefix)&&!out.includes(k)) out.push(k); });
    return out;
  },

  /* Called with the key after every device-storage write made through Store. Returns an unsubscribe. */
  subscribe(cb){ this._subs.add(cb); return ()=>this._subs.delete(cb); },
  _emit(key){ this._bump(key); this._subs.forEach(cb=>{ try{ cb(key); }catch(e){} }); },
  /* A number that changes whenever a key is written, here or from another tab (the storage event), so a module can
     keep a parsed copy of a large value and know when it's stale without reading the text back on every call. */
  _gens:new Map(), _gAll:0,
  _bump(key){ if(key==null) this._gAll++; else{ this._gens.set(key,(this._gens.get(key)||0)+1); if(!this.QUIET.test(key)) this._gens.set('*',(this._gens.get('*')||0)+1); } },
  /* gen('*') changes with any write but these: the bell's records, sync's own notes, what a phone last showed, and
     generated text kept to save a call. Nothing worked out from their wines reads them. */
  QUIET:/^vinterest_(mywines_visits|mywines_view|notices|sync_v1|last_open|me|whatsnew_seen|welcome_seen|explore_seen|review_asked|update_dismissed|billing_config|remote_config|podglass_cache|readings|list_prices|article_secs|mastery_history|dna_v\d|scancards|deep_|vintage_|price_|shop_|quiz_variants|device_|dna_collapsed|dna_view|learn_|mastery_view|mastery_collapsed|grapes_seen|intro_)/,
  gen(key){ return this._gAll*1e9+(this._gens.get(key)||0); },
};

/* Local caches of generated content (scan cards, articles, prices, Explore results): safe to lose,
   never synced. JSON in, JSON out. */
const Cache = {
  get(key,fallback=null,{session=false}={}){ return Store.getJSON(key,fallback,{session}); },
  set(key,value,{session=false}={}){ return Store.setJSON(key,value,{session}); },
  getText(key,{session=false}={}){ return Store.get(key,{session}); },
  setText(key,value,{session=false}={}){ return Store.set(key,value,{session}); },
  remove(key,{session=false}={}){ return Store.remove(key,{session}); },
};

/* Errors the page caught (written by the error handler in index.html), shown on Profile (View error log). */
const ErrorLog = {
  KEY:'vinterest_errors',
  list(){ const v=Store.getJSON(this.KEY,[]); return Array.isArray(v)?v:[]; },
};
try{ window.addEventListener('storage',e=>Store._bump(e.key)); }catch(e){}
