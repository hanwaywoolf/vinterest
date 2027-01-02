/* Ginterest accounts and sync (docs/ginterest.md "Accounts and sync").

   GinAccount: optional sign-in, the same way Vinterest signs in (pwa-account.js): a 6-digit code emailed by Supabase and
   typed into the app. It is the same Supabase project, so one email is one account across Vinterest and Ginterest.
   Nothing needs an account; signed in, GinSync keeps the drinker's things in the database so they follow them between
   devices. The session is kept on this device only (`gin_session`). The project URL and publishable key are public: the
   build fills them in (__SUPABASE__), a test sets window.GIN_SUPABASE; without them sign-in isn't offered.

   GinSync: local-first, like Vinterest's Sync. The device stays the working copy (GinShelf). When someone is signed in
   it pulls the rows changed since it last looked (`gin_items`, migration 0032), applies the ones later than what is
   here (GinShelf.merge), and pushes every item whose content differs from what it last sent, removals as tombstones:
   about 2 seconds after a change, on sign-in, on opening and coming back on screen. Between two devices the later
   change to an item wins; the plan is combined. It talks to Supabase's REST API with the user's own token, and
   row-level security keeps every row to its owner. A failed sync keeps its changes and tries again. */
const GinAccount = (() => {
  const SESSION = 'gin_session', EARLY_S = 60, subs = new Set();
  // The settings a build wasn't given (the phone apps are built on GitHub, which may not hold them) are asked of the
  // server once and kept on the device (A.load, as Vinterest's Account.loadRemoteConfig does).
  const REMOTE = 'gin_supabase';
  const config = () => { const c = (typeof __SUPABASE__ !== 'undefined' && __SUPABASE__) || (typeof window !== 'undefined' && window.GIN_SUPABASE) || GinDevice.json(REMOTE, null) || null; return c && c.url && c.key ? c : null; };
  const session = () => GinDevice.json(SESSION, null);
  const emit = () => subs.forEach((f) => f());
  const clean = (e) => String(e || '').trim().toLowerCase();
  async function auth(path, body, token) {
    const c = config(); if (!c) return { ok: false, status: 0, body: null };
    let r; try { r = await fetch(c.url + '/auth/v1/' + path, { method: 'POST', headers: { apikey: c.key, 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body || {}) }); }
    catch (e) { return { ok: false, status: 0, body: null }; }
    let j = null; try { j = await r.json(); } catch (e) {}
    return { ok: r.ok, status: r.status, body: j };
  }
  async function reviewer(email, code) {
    try { const r = await fetch(GinPlatform.api('/reviewer/login'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, code }) });
      const j = r.ok ? await r.json() : null; return j && j.access_token ? { ok: true, status: 200, body: j } : null; } catch (e) { return null; }
  }
  const keep = (j) => { GinDevice.set(SESSION, JSON.stringify({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), user: { id: j.user && j.user.id, email: j.user && j.user.email } })); emit(); };

  const A = {
    config,
    available: () => !!config(),
    /* Asks the server for the sign-in settings when this build has none. Resolves to whether sign-in is offered. */
    async load() {
      if (config()) return true;
      try { const j = await GinCloud.config(), c = j && j.supabase; if (c && /^https:\/\//.test(c.url || '') && c.key) { GinDevice.set(REMOTE, JSON.stringify({ url: String(c.url).replace(/\/+$/, ''), key: String(c.key) })); emit(); } } catch (e) {}
      return !!config();
    },
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    signedIn: () => { const s = session(); return !!(s && s.refresh_token); },
    email: () => { const s = session(); return (s && s.user && s.user.email) || null; },
    userId: () => { const s = session(); return (s && s.refresh_token && s.user && s.user.id) || null; },
    /* Emails a sign-in code. {ok} or {ok:false, error} in words a person can act on. */
    async requestCode(email) {
      email = clean(email);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "That doesn't look like an email address." };
      const r = await auth('otp', { email, create_user: true });
      if (r.ok) return { ok: true };
      if (r.status === 429) return { ok: false, error: 'Too many codes asked for. Wait a minute, then try again.' };
      if (r.status === 0) return { ok: false, error: "We couldn't reach the sign-in service. Check your connection and try again." };
      return { ok: false, error: "We couldn't send a code to that address. Check it and try again." };
    },
    /* Checks the code from the email; signed in on success, and the first sync runs. */
    async verifyCode(email, code) {
      email = clean(email); code = String(code || '').replace(/\D/g, '');
      if (code.length < 6) return { ok: false, error: 'Enter the 6-digit code from the email.' };
      let r = await auth('verify', { type: 'email', email, token: code });
      // Not the emailed code: it may be the app-review account's fixed one (docs/app-review.md), which the server
      // takes only while that account is switched on. Any other answer leaves the failure as it was.
      if (r.status !== 0 && !(r.ok && r.body && r.body.access_token)) r = (await reviewer(email, code)) || r;
      if (!r.ok || !r.body || !r.body.access_token) return { ok: false, error: r.status === 0 ? "We couldn't reach the sign-in service. Check your connection and try again." : "That code didn't work. It may have expired: check it, or send a new one." };
      keep(r.body);
      GinSync.run();
      return { ok: true };
    },
    /* A current access token (refreshed when it's about to run out), or null. */
    async token() {
      const s = session(); if (!s || !s.refresh_token) return null;
      if (s.access_token && s.expires_at - EARLY_S > Date.now() / 1000) return s.access_token;
      const r = await auth('token?grant_type=refresh_token', { refresh_token: s.refresh_token });
      if (r.ok && r.body && r.body.access_token) { keep(r.body); return r.body.access_token; }
      if (r.status >= 400 && r.status < 500) { GinDevice.remove(SESSION); emit(); } // refused: signed out. Offline: try again later.
      return null;
    },
    /* Signs out. Everything of theirs is in their account, so it is cleared from this device (after a last sync), and
       the next person to use this phone doesn't find it or add theirs to it. If that last sync can't run, their
       unsent changes are kept here and said so: {ok:false, error}. */
    async signOut({ force = false } = {}) {
      const s = session(); if (!s) return { ok: true };
      const synced = await GinSync.run();
      if (!synced && !force && GinSync.pending()) return { ok: false, error: "Some changes haven't reached your account yet. Connect and try again, or sign out anyway and lose them." };
      if (s.access_token) await auth('logout', {}, s.access_token);
      GinDevice.remove(SESSION); GinSync.forget(); GinShelf.clearDevice(); GinStory.forget();
      emit();
      return { ok: true };
    },
    /* Deletes the account for good (the Worker's /account/delete, which Vinterest uses too: one email is one account
       across both), then everything of theirs on this device. Apple requires this inside the app. Nothing is removed
       here unless the server says the account is gone. {ok} or {ok:false, error}. */
    async deleteAccount() {
      const token = await A.token(); if (!token) return { ok: false, error: 'Your sign-in has expired. Sign in again, then delete your account.' };
      let r; try { r = await fetch(GinPlatform.api('/account/delete'), { method: 'POST', headers: { authorization: 'Bearer ' + token } }); }
      catch (e) { return { ok: false, error: "We couldn't reach your account. Nothing was deleted. Check your connection and try again." }; }
      let j = null; try { j = await r.json(); } catch (e) {}
      if (!r.ok || !j || !j.deleted) return { ok: false, error: (j && j.error) || "Your account couldn't be deleted just now. Nothing was removed. Try again in a minute." };
      GinDevice.remove(SESSION); GinSync.forget(); GinShelf.clearDevice(); GinStory.forget(); await GinCloud.forget();
      emit();
      return { ok: true };
    },
  };
  return A;
})();

const GinSync = (() => {
  const STATE = 'gin_sync_v1', DEBOUNCE = 2000, RETRY = 30000;
  // {user, since (the latest updated_at seen), sent: {key: hash of what the cloud has from here}}
  let st = GinDevice.json(STATE, null) || { user: null, since: null, sent: {} };
  let running = null, again = false, timer = null, status = { at: 0, error: null }, applying = false;
  const subs = new Set(), emit = () => subs.forEach((f) => f());
  const store = () => GinDevice.set(STATE, JSON.stringify(st));
  const hash = (x) => { const t = JSON.stringify(x); let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return h + ':' + t.length; };
  /* What this device would send: every item, and a tombstone for every removal. */
  function local() {
    const out = {}, items = GinShelf.items(), gone = GinShelf.gone();
    Object.entries(items).forEach(([k, it]) => { let data = it.data; if (it.kind === 'shelf' && data.photo && data.photo.length > 90000) { data = { ...data }; delete data.photo; } out[k] = { kind: it.kind, item: it.item, data, at: it.at, deleted: false }; });
    Object.entries(gone).forEach(([k, at]) => { if (out[k]) return; const i = k.indexOf(':'); out[k] = { kind: k.slice(0, i), item: k.slice(i + 1), data: {}, at, deleted: true }; });
    return out;
  }
  const unsent = () => Object.entries(local()).filter(([k, r]) => st.sent[k] !== hash([r.data, r.deleted]));

  async function rest(path, init, token) {
    const c = GinAccount.config();
    const r = await fetch(c.url + '/rest/v1/' + path, { ...init, headers: { apikey: c.key, authorization: 'Bearer ' + token, 'content-type': 'application/json', ...((init && init.headers) || {}) } });
    if (!r.ok) throw Object.assign(new Error('sync ' + r.status), { status: r.status });
    return r;
  }
  async function once() {
    const user = GinAccount.userId(), token = await GinAccount.token();
    if (!user || !token) return false;
    if (st.user !== user) st = { user, since: null, sent: {} }; // another account on this device starts clean
    // Pull what changed since we last looked, a page at a time.
    let since = st.since;
    for (let page = 0; page < 20; page++) {
      const q = `gin_items?select=kind,item,data,changed_at,deleted,updated_at&order=updated_at.asc&limit=1000${since ? '&updated_at=gt.' + encodeURIComponent(since) : ''}`;
      const rows = await (await rest(q, {}, token)).json();
      if (!rows.length) break;
      applying = true;
      try { GinShelf.merge(rows.map((r) => ({ kind: r.kind, item: r.item, data: r.data, at: Date.parse(r.changed_at) || 0, deleted: !!r.deleted }))); } finally { applying = false; }
      // What came from the cloud doesn't need sending back.
      const now = local(); rows.forEach((r) => { const k = r.kind + ':' + r.item; if (now[k] && now[k].at === (Date.parse(r.changed_at) || 0)) st.sent[k] = hash([now[k].data, now[k].deleted]); });
      since = rows[rows.length - 1].updated_at;
      if (rows.length < 1000) break;
    }
    st.since = since;
    // Push what differs from what the cloud has from here.
    const out = unsent();
    for (let i = 0; i < out.length; i += 200) {
      const batch = out.slice(i, i + 200);
      await rest('gin_items?on_conflict=user_id,kind,item', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(batch.map(([, r]) => ({ user_id: user, kind: r.kind, item: r.item, data: r.data, changed_at: new Date(r.at).toISOString(), deleted: r.deleted }))) }, token);
      batch.forEach(([k, r]) => { st.sent[k] = hash([r.data, r.deleted]); });
    }
    store();
    return true;
  }

  const S = {
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    /* {at: when it last ran to the end, error: why the last try didn't, pending: changes not yet sent}. */
    status: () => ({ ...status, pending: GinAccount.signedIn() ? unsent().length : 0 }),
    pending: () => unsent().length,
    /* Runs a sync now (one at a time; a change during one runs another after). Resolves true when it ran to the end. */
    run() {
      if (!GinAccount.signedIn() || !GinAccount.available()) return Promise.resolve(false);
      if (running) { again = true; return running; }
      running = (async () => {
        let ok = false;
        try { ok = await once(); if (ok) status = { at: Date.now(), error: null }; }
        catch (e) { status = { ...status, error: e && e.status === 401 ? 'Your sign-in has expired. Sign in again.' : "Couldn't reach your account. It will try again." }; clearTimeout(timer); timer = setTimeout(() => S.run(), RETRY); }
        running = null; emit();
        if (again) { again = false; return S.run(); }
        return ok;
      })();
      return running;
    },
    /* A change on this device: sync shortly after the last one. */
    changed() { if (applying || !GinAccount.signedIn()) return; clearTimeout(timer); timer = setTimeout(() => S.run(), DEBOUNCE); },
    forget() { st = { user: null, since: null, sent: {} }; GinDevice.remove(STATE); status = { at: 0, error: null }; clearTimeout(timer); },
    /* Removes everything of theirs from their account and this device (GinShelf.reset leaves tombstones, which sync sends). */
    async deleteMine() { GinShelf.reset(); return S.run(); },
    start() {
      GinShelf.subscribe(S.changed);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') S.run(); });
      window.addEventListener('online', () => S.run());
      S.run();
    },
  };
  return S;
})();
