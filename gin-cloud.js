/* Ginterest's server side (docs/ginterest.md "The shared catalogue"): the Worker's POST /gin-api. Every Claude call
   goes through it, on prompts the server holds, and a gin one scan identifies with high confidence joins everyone's
   catalogue there. The shared gins and the barcodes tied to gins are fetched when the app opens and kept on the device
   (`gin_shared_v1`), so the catalogue works offline and opens at once. */
const GinCloud = (() => {
  const KEY = 'gin_shared_v1';
  let shared = GinDevice.json(KEY, null) || { gins: [], barcodes: {}, at: 0 };
  const USAGE = 'gin_usage_v1', DEVICE = 'gin_device_id', usage = GinDevice.json(USAGE, null) || {};
  const subs = new Set(), SKETCH = 'gin_bottles_v2', sketches = GinDevice.json(SKETCH, null) || {};

  async function call(body) {
    // The website's demo never calls the server: nothing shared, nothing sold, nothing counted.
    if (GIN_DEMO) return body.op === 'catalogue' ? { gins: [], barcodes: {} } : body.op === 'config' ? { billing: null, selling: false, stores: {} } : {};
    let r;
    try { r = await fetch(GinPlatform.api('/gin-api'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); }
    catch (e) { throw new Error("Couldn't reach Ginterest. Check your connection and try again."); }
    let j = null; try { j = await r.json(); } catch (e) {}
    if (!r.ok) throw Object.assign(new Error((j && j.error) || `Ginterest couldn't answer just now (${r.status}).`), { code: (j && j.code) || null, info: j || {} });
    if (j && j.usage && j.usage.group) { usage[j.usage.group] = j.usage; GinDevice.set(USAGE, JSON.stringify(usage)); subs.forEach((f) => f()); }
    return j || {};
  }
  /* Who is asking (docs/ginterest-store.md "Counting and caps"): the server counts a month's readings by account when
     signed in, else by this device's own id, and caps them by plan. The device id is made once and says nothing else. */
  const device = () => { let d = GinDevice.get(DEVICE); if (!/^[A-Za-z0-9-]{16,64}$/.test(d || '')) { d = (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join('')); GinDevice.set(DEVICE, d); } return d; };
  const me = async () => { const token = typeof GinAccount !== 'undefined' ? await GinAccount.token().catch(() => null) : null, rc = typeof GinBilling !== 'undefined' ? GinBilling.rcId() : null;
    return { device: device(), ...(token ? { token } : {}), ...(typeof GinShelf !== 'undefined' && GinShelf.unlocked() ? { unlocked: true } : {}), ...(rc ? { rc } : {}) }; };
  const read = async (body) => call({ ...body, ...(await me()) });
  /* A gin from the server, checked again before it is shown or kept (GinScan.clean is the same rule as the server's). */
  const fix = (g) => (g && g.id && !/^x-/.test(g.id) && GinCatalogue.shipped(g.id)) || GinScan.clean(g);

  return {
    /* What the server says about selling the unlock: the stores' public RevenueCat keys and the store links. */
    config: () => call({ op: 'config' }),
    /* Where the drinker stands this month, as the server last said: {light, heavy}, each {plan, used, cap, resets} or undefined. */
    usage: () => usage,
    /* "Delete everything": the server's reading counts stop being theirs. */
    async forget() { try { await read({ op: 'forget' }); } catch (e) {} Object.keys(usage).forEach((k) => delete usage[k]); GinDevice.remove(USAGE); },
    gins: () => shared.gins,
    /* The gin everyone's scans have tied to a barcode, or null. */
    knownBarcode: (code) => shared.barcodes[code] || null,
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    /* The shared catalogue: fetched at most every 10 minutes; a failure keeps what the device has. */
    async sync(force) {
      if (!force && Date.now() - shared.at < 10 * 60 * 1000) return;
      try {
        const j = await call({ op: 'catalogue' });
        shared = { gins: (Array.isArray(j.gins) ? j.gins : []).slice(0, 2000).map((g) => GinScan.clean(g)), barcodes: j.barcodes && typeof j.barcodes === 'object' ? j.barcodes : {}, at: Date.now() };
        GinDevice.set(KEY, JSON.stringify(shared));
        subs.forEach((f) => f());
      } catch (e) { /* offline or not deployed: the device's copy stands */ }
    },
    /* Bottle sketches (docs/ginterest.md "Bottle pictures"): gins kept or shared before their bottle was read are drawn
       plain. For each of `gins` not yet asked about, the server says how its bottle looks (from Claude's knowledge of it,
       null when it doesn't know), and the answer is kept on this device (`gin_bottles_v1`: id -> bottle or null), at
       most twelve a visit. A sketch from before bottles carried their own proportions and label (no `v: 2`) is asked for again. */
    sketched: (id) => sketches[id] || null,
    async sketch(gins, max = 12) {
      const seen = new Set();
      const todo = gins.filter((g) => g && /^x-/.test(g.id) && !seen.has(g.id) && seen.add(g.id) && !(g.bottle && g.bottle.v === 2) && !(g.id in sketches)).slice(0, max); let any = false;
      for (const g of todo) {
        try { const j = await call({ op: 'bottle', id: g.id, name: g.name, distillery: g.distillery || '' }); sketches[g.id] = GinScan.bottle(j.bottle); any = any || !!sketches[g.id]; }
        catch (e) { break; } // offline or busy: ask again another visit
        GinDevice.set(SKETCH, JSON.stringify(sketches));
        if (sketches[g.id]) subs.forEach((f) => f()); // each bottle is redrawn as its sketch arrives
      }
    },
    /* A reading of a new gin that wasn't shared by itself comes with a ticket; `read` is the gin exactly as the server
       read it, which is what `confirm` sends back with that ticket. */
    async label(image) { const j = await read({ op: 'label', image }); if (j.shared) this.sync(true); return { ...j, gin: fix(j.gin), read: j.gin, via: 'label' }; },
    /* "Yes, that's the right gin": the drinker kept or rated a new gin a scan read, so it joins everyone's catalogue
       (docs/ginterest.md "The shared catalogue"). Quiet: a failure changes nothing for them. */
    async confirm(r) {
      if (!r || r.known || r.shared || !r.ticket || !r.read) return false;
      try { const token = await GinAccount.token().catch(() => null);
        const j = await call({ op: 'confirm', source: r.via, confidence: r.confidence, barcode: r.barcode || '', gin: r.read, ticket: r.ticket, ...(token ? { token } : {}) });
        if (j.shared) this.sync(true); return !!j.shared; } catch (e) { return false; }
    },
    async shelf(image) { const j = await read({ op: 'shelf', image }); if ((j.items || []).some((it) => it.shared)) this.sync(true); return { items: (j.items || []).map((it) => ({ ...it, gin: fix(it.gin), read: it.gin, via: 'shelf' })), unread: j.unread || 0 }; },
    /* A bar's menu: {items: its gins, cocktails: its gin cocktails}. A cocktail is kept only with a name and a flavour to rank it by. */
    async menu(image) { const j = await read({ op: 'menu', image });
      return { items: (j.items || []).map((it) => ({ ...it, gin: fix(it.gin) })), cocktails: (Array.isArray(j.cocktails) ? j.cocktails : []).filter((c) => c && c.name && c.profile).slice(0, 20) }; },
    async search(query) { const j = await read({ op: 'search', query }); return { ...j, gin: fix(j.gin), read: j.gin, via: 'search' }; },
    async barcode(code) { const j = await read({ op: 'barcode', code }); if (!j.gin) return null; if (j.shared) this.sync(true); const gin = fix(j.gin); if (j.image && !gin.image) gin.image = j.image; return { ...j, gin, read: j.gin, via: 'barcode', barcode: code }; },
  };
})();

/* Reviewing what scans have shared (docs/ginterest.md "Reviewing shared gins"): for the team, behind the same username
   and password as Agency and Store, kept on this device (`gin_admin_v1`) and sent with each call. */
const GinReview = (() => {
  const KEY = 'gin_admin_v1';
  const cred = () => { const j = GinDevice.json(KEY, null); return j && j.user && j.pass ? j : null; };
  const basic = (c) => { const b = new TextEncoder().encode(c.user + ':' + c.pass); let s = ''; b.forEach((x) => { s += String.fromCharCode(x); }); return 'Basic ' + btoa(s); };
  async function call(body, c) {
    c = c || cred(); if (!c) throw Object.assign(new Error('Sign in first.'), { status: 401 });
    let r; try { r = await fetch(GinPlatform.api('/gin-api'), { method: 'POST', headers: { 'content-type': 'application/json', authorization: basic(c) }, body: JSON.stringify(body) }); }
    catch (e) { throw Object.assign(new Error("Ginterest can't be reached just now."), { status: 0 }); }
    let j = null; try { j = await r.json(); } catch (e) {}
    if (r.status === 404) throw Object.assign(new Error("Reviewing isn't set up here."), { status: 404 });
    if (!r.ok) throw Object.assign(new Error((j && j.error) || 'That didn\'t work.'), { status: r.status });
    return j || {};
  }
  return {
    signedIn: () => !!cred(),
    user: () => (cred() || {}).user || null,
    async signIn(user, pass) { const c = { user: String(user || '').trim().toLowerCase(), pass: String(pass || '') }; if (!c.user || !c.pass) throw new Error('A username and a password, please.'); const r = await call({ op: 'review' }, c); GinDevice.set(KEY, JSON.stringify(c)); return r; },
    signOut() { GinDevice.remove(KEY); },
    list: () => call({ op: 'review' }),
    /* Hides a gin from everyone's catalogue, or puts it back; this device's copy of the catalogue follows at once. */
    /* Corrects a shared gin for everyone, or sketches its bottle again. */
    async edit(id, gin) { const r = await call({ op: 'review_edit', id, gin }); GinCloud.sync(true); return r; },
    async redraw(id) { const r = await call({ op: 'review_redraw', id }); GinCloud.sync(true); return r; },
    async set(id, status) { const r = await call({ op: 'review_set', id, status }); GinCloud.sync(true); return r; },
  };
})();
