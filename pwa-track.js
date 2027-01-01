/* Track: how the app is used, so decisions rest on what people do (Carey, 1 Jan 2027: "today I'm blind").
   Ours alone, no third-party kit. What is sent: a random id made on this phone (never the account, the email
   or anything that names a person), a random id for the visit, the app's version and platform, and a short
   list of events: a screen opened and how long the one before it was up, and a few things done (a scan saved
   and how, a wine rated, a quiz answer, a piece read, the Pro sheet shown, onboarding finished, signed in).
   Never anything typed, a photo or where they are, and never a wine beside an id. Which wines are scanned and
   rated is counted apart (`tally`): each wine goes by itself with NO id of any kind, so the server can't tie it
   to a person, a phone or another wine from the same phone; the server keeps the day, not the time. Events wait in memory and go to
   the Worker's POST /e in batches (every FLUSH_MS, at MAX waiting, and as the app is put away), into the
   server-only table app_events. Profile's "Share anonymous usage" turns it off (vinterest_usage_off, this
   phone), and nothing is sent in tests or from the website's demos (Track.off). The id and the switch are
   device-only: never synced or backed up. */
const Track = {
  ID_KEY: 'vinterest_install_id', OFF_KEY: 'vinterest_usage_off', FLUSH_MS: 30000, MAX: 25, SCREEN_MIN_MS: 400,
  off: false, _q: [], _screen: null, _since: 0, _visit: null, _timer: null,
  _rand(){ try { const a = new Uint8Array(12); crypto.getRandomValues(a); return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join(''); } catch (e) { return String(Math.random()).slice(2) + Date.now().toString(16); } },
  id(){ let v = Store.get(this.ID_KEY); if (!v) { v = this._rand(); Store.set(this.ID_KEY, v); } return v; },
  allowed(){ return !this.off && Store.get(this.OFF_KEY) !== '1' && !window.VINTEREST_TRACK_OFF; },
  setAllowed(on){ if (on) Store.remove(this.OFF_KEY); else { Store.set(this.OFF_KEY, '1'); this._q = []; } },
  // Only short plain values go out: a word, a number or a yes/no.
  _props(p){ const out = {}; Object.entries(p || {}).slice(0, 8).forEach(([k, v]) => { if (typeof v === 'number' && isFinite(v)) out[k] = Math.round(v); else if (typeof v === 'boolean') out[k] = v; else if (typeof v === 'string' && /^[a-z0-9_:. -]{1,40}$/i.test(v)) out[k] = v; }); return out; },
  event(name, props){
    if (!this.allowed() || !/^[a-z_]{2,30}$/.test(name)) return;
    this._q.push({ n: name, p: this._props(props), t: Date.now() });
    if (this._q.length >= this.MAX) this.flush();
  },
  // A screen opened: the one before it is sent with how long it was up.
  screen(name){
    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(), was = this._screen; // a length of time, so the page's own clock
    if (was && was !== name && now - this._since >= this.SCREEN_MIN_MS) this.event('screen', { name: was, ms: Math.min(now - this._since, 3600000) });
    if (was !== name) { this._screen = name; this._since = now; }
  },
  _body(){ const q = this._q; this._q = [];
    return JSON.stringify({ id: this.id(), visit: this._visit, v: (typeof __LIVE__ !== 'undefined' && __LIVE__ && __LIVE__.id) || '', os: typeof Platform !== 'undefined' ? Platform.name() : 'web', events: q }); },
  flush(last){
    if (!this._q.length || !this.allowed()) { this._q = this.allowed() ? this._q : []; return; }
    const url = typeof Platform !== 'undefined' ? Platform.api('/e') : '/e', body = this._body();
    try { if (last && navigator.sendBeacon && navigator.sendBeacon(url, new Blob([body], { type: 'text/plain' }))) return; } catch (e) {}
    try { fetch(url, { method: 'POST', body, headers: { 'content-type': 'text/plain' }, keepalive: true }).catch(() => {}); } catch (e) {}
  },
  // One wine, counted with nothing that says whose: what it is, how it came in, and for a rating its band only.
  _wineFacts(w, kind){
    const s = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n || 80) || null, usd = Number(w.price_usd) || 0;
    let region = null, grape = null; try { region = WineDNA.region(w); } catch (e) {} try { grape = WineDNA.grape((w.grapes || [])[0]); } catch (e) {}
    const r = Number(w.rating) || 0;
    return { kind, name: s(typeof WineDNA !== 'undefined' ? WineDNA.shownName(w) : w.name), producer: s(w.producer), region: s(region || w.region, 60), country: s(w.country, 40), type: s(w.type, 20), grape: s(grape, 40),
      vintage: /^\d{4}$/.test(String(w.vintage)) ? Number(w.vintage) : null, price: usd ? (usd < 15 ? 'under 15' : usd < 30 ? '15 to 30' : usd < 60 ? '30 to 60' : '60 and over') : null,
      source: s(w.source || 'label', 20), band: kind === 'rated' && r ? (r >= 96 ? '96+' : r >= 90 ? '90-95' : r >= 80 ? '80-89' : 'under 80') : null };
  },
  tally(wine, kind){
    if (!this.allowed() || !wine || !wine.name) return;
    const url = typeof Platform !== 'undefined' ? Platform.api('/e') : '/e', body = JSON.stringify({ tally: [this._wineFacts(wine, kind)] });
    try { fetch(url, { method: 'POST', body, headers: { 'content-type': 'text/plain' }, keepalive: true }).catch(() => {}); } catch (e) {}
  },
  // Around a function of a logic module: the event is said after it has run, and never changes what it returns.
  _after(obj, fn, say){ if (!obj || typeof obj[fn] !== 'function' || obj[fn]._tracked) return; const real = obj[fn];
    obj[fn] = function () { const out = real.apply(this, arguments); try { say(out, arguments); } catch (e) {} return out; }; obj[fn]._tracked = true; },
  start(){
    if (this._visit) return; this._visit = this._rand().slice(0, 12);
    const signedIn = () => { try { return !!(typeof Account !== 'undefined' && Account.signedIn()); } catch (e) { return false; } };
    const pro = () => { try { return !!Entitlement.isPro(); } catch (e) { return false; } };
    let wines = 0, rated = 0; try { const all = WineHistory.getAll(); wines = all.length; rated = all.filter((w) => w.rating != null).length; } catch (e) {}
    this.event('open', { onboarded: !!Settings.onboarded(), signed_in: signedIn(), pro: pro(), look: Settings.look(), wines, rated,
      push: (() => { try { return typeof Push !== 'undefined' && Push.isOn(); } catch (e) { return false; } })() });
    if (typeof WineHistory !== 'undefined') {
      this._after(WineHistory, 'track', (out, a) => { this.event('scan_saved', { source: String((a[0] && a[0].source) || 'label') }); this.tally(a[0], 'scan'); });
      this._after(WineHistory, 'add', (out, a) => { if (a[1] > 0) { this.event('rated', { first: true }); this.tally({ ...a[0], rating: a[1] }, 'rated'); } });
      this._after(WineHistory, 'rate', (out, a) => { this.event('rated', {}); const w = WineHistory.getAll().find((x) => x.name === a[0] && String(x.vintage) === String(a[1])); if (w) this.tally({ ...w, rating: a[2] }, 'rated'); });
    }
    if (typeof QuizMastery !== 'undefined') this._after(QuizMastery, 'recordAnswer', (out, a) => this.event('quiz_answer', { set: String(a[0] || '').split(':')[0], right: !!a[2] }));
    if (typeof Settings !== 'undefined') this._after(Settings, 'setOnboarded', () => this.event('onboarded', {}));
    try { window.addEventListener('vinterest:account', () => this.event('account', { signed_in: signedIn() }));
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { this.screen('(away)'); this.flush(true); } else { this._screen = null; } });
      window.addEventListener('pagehide', () => this.flush(true)); } catch (e) {}
    this._timer = setInterval(() => this.flush(), this.FLUSH_MS);
  },
};
try { window.Track = Track; } catch (e) {}
