/* LiveUpdate: fixes and refinements reach the phone apps without a store build (Carey, 1 Jan 2027).
   The app is web files in a native shell, and the shell can take a newer copy of those files from the live
   site (the Capgo updater plugin, run by us alone: it asks Capgo nothing and sends it nothing). Every web
   deploy publishes the consumer app as live/<id>.zip with live/manifest.json (buildLive in scripts/build.mjs).
   A phone takes it only when ALL of these hold:
   - the server says live updates are on (/config's `live`, the LIVE_UPDATES Cloudflare variable: unset it
     and no phone takes anything more);
   - the bundle is for this phone's store version (`native`): a change that needs new native code waits for
     the store, and a store update clears any bundle the phone had taken;
   - the bundle is newer than the files the phone is running (`at`, the commit's time), so a test build made
     from a branch ahead of the site is never replaced by an older one;
   - its sha256 is the manifest's.
   It is downloaded while they use the app and put in place the next time the app goes to the background, never
   under their fingers. Each start says it started (notifyAppReady): a bundle that doesn't say so in time is
   dropped by the plugin, which goes back to the files before it. A bundle that failed is not tried again.
   What it is for: fixes, wording, layout and tuning. A new feature still goes to the stores for review. */
const LiveUpdate = {
  TRIED_KEY: 'vinterest_live_tried', TRIES: 2,
  me(){ try { return __LIVE__; } catch (e) { return null; } },
  sdk(){ return typeof Platform !== 'undefined' && Platform.native() ? (window.VinterestNative || {}).CapacitorUpdater || null : null; },
  // Whether a bundle on the site should be taken by a phone running `me` on store version `native`.
  wants(live, me, native){
    if (!live || !me || !live.id || !live.file || !/^[0-9a-f]{64}$/.test(String(live.checksum || ''))) return false;
    if (live.native !== native || live.native !== me.native) return false;
    return live.id !== me.id && Number(live.at) > Number(me.at);
  },
  // Said on every start, so the plugin keeps the files now running.
  async ready(){ const U = this.sdk(); if (U) { try { await U.notifyAppReady(); } catch (e) {} } },
  async check(){
    const U = this.sdk(); if (!U || this._busy) return null;
    const cfg = typeof Billing !== 'undefined' ? Billing.config() : null; if (!cfg || !cfg.live) return null;
    this._busy = true;
    try {
      const r = await fetch(Platform.api('/live/manifest.json'), { cache: 'no-cache' }); if (!r.ok) return null;
      const live = await r.json(), cur = await U.current();
      if (!this.wants(live, this.me(), cur && cur.native)) return null;
      const tried = Store.getJSON(this.TRIED_KEY, {}) || {};
      if (tried.id === live.id && tried.n >= this.TRIES) return null;
      Store.setJSON(this.TRIED_KEY, { id: live.id, n: tried.id === live.id ? tried.n + 1 : 1 });
      const b = await U.download({ url: Platform.api('/' + live.file), version: live.id, checksum: live.checksum });
      await U.next({ id: b.id });
      return live.id;
    } catch (e) { return null; } finally { this._busy = false; }
  },
  start(){
    if (!this.sdk()) return;
    this.ready();
    try { window.addEventListener('vinterest:update', () => { this.check(); }); } catch (e) {}
  },
};
try { window.LiveUpdate = LiveUpdate; } catch (e) {}
