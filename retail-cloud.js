/* Vinterest Store's own space on the server (docs/store.md "The store on the server"): the Worker's /store-api, which
   keeps the store and the wines it carries in Supabase (retail_stores, retail_range). One demo store behind a username
   and password, the same sign-ins as Agency's shared space, until retailers have accounts of their own.

   The sign-in is kept on this device (`vstore_login_v1`) and sent with each call; someone already signed in to Agency
   in this browser is signed in here too, since the sign-ins are the same. Every call resolves to the server's answer
   or rejects with its words and `status`. */
const RetailCloud = {
  KEY: 'vstore_login_v1', OTHER: 'vagency_login_v1', off: false, _out: false,
  _cred() { for (const k of this._out ? [this.KEY] : [this.KEY, this.OTHER]) { const j = RetailDevice.json(k, null); if (j && j.user && j.pass) return j; } return null; },
  signedIn() { return !this.off && !!this._cred(); },
  user() { const c = this._cred(); return c ? c.user : null; },
  _basic(user, pass) { const b = new TextEncoder().encode(user + ':' + pass); let s = ''; b.forEach((x) => { s += String.fromCharCode(x); }); return 'Basic ' + btoa(s); },
  async _call(body, cred) { cred = cred || this._cred(); if (!cred) throw Object.assign(new Error('Sign in first.'), { status: 401 });
    let res; try { res = await fetch(Platform.api('/store-api'), { method: 'POST', headers: { 'content-type': 'application/json', authorization: this._basic(cred.user, cred.pass) }, body: JSON.stringify(body) }); }
    catch (e) { throw Object.assign(new Error("The store can't be reached just now."), { status: 0 }); }
    let j = null; try { j = await res.json(); } catch (e) {}
    if (res.status === 404 && !(j && j.code)) { this.off = true; throw Object.assign(new Error("Signing in isn't set up here yet."), { status: 404 }); }
    if (res.status === 401) throw Object.assign(new Error((j && j.error) || 'That username and password were not recognised.'), { status: 401 });
    if (!res.ok) throw Object.assign(new Error((j && j.error) || 'The store answered with an error.'), { status: res.status, code: j && j.code, lookups: j && j.lookups });
    return j || {}; },
  async signIn(user, pass) { const cred = { user: String(user || '').trim().toLowerCase(), pass: String(pass || '') }; if (!cred.user || !cred.pass) throw new Error('A username and a password, please.');
    const r = await this._call({ op: 'login' }, cred); RetailDevice.set(this.KEY, JSON.stringify({ user: r.user || cred.user, pass: cred.pass })); this._out = false; return r; },
  /* Signing out here leaves Agency's own sign-in alone, so it is only forgotten for Store on this visit. */
  signOut() { RetailDevice.remove(this.KEY); this._out = true; },
  range() { return this._call({ op: 'range' }); },
  set(row) { return this._call({ op: 'set', ...row }); },
  store(row) { return this._call({ op: 'store', ...row }); },
  around() { return this._call({ op: 'around' }); },
  shelf(sku, page) { return this._call({ op: 'shelf', sku, page }); },
  /* One person's training: every key they have progress under, and one key saved (docs/store.md "Training"). */
  learn() { return this._call({ op: 'learn' }); },
  learnSave(key, state) { return this._call({ op: 'learn_save', key, state }); },
  /* One course's questions from the bank shared by every store and person. */
  questions(course) { return this._call({ op: 'questions', course }); },
};
Object.assign(window, { RetailCloud });
