/* Ginterest's catalogue and the drinker's own gins (docs/ginterest.md). Everything personal is kept on this device
   through GinDevice under one key, `gin_state_v1`.

   GinCatalogue is three lists in one: the shipped catalogue (data/gin-catalogue.json), the gins people's scans have
   added for everyone (GinCloud, from the database), and any gin this device kept that the server didn't share (a
   less certain reading). GinShelf holds the shelf (with how full each bottle is), ratings and tasting notes, the
   wishlist, barcodes learned from this device's confirmed scans, quiz progress, the free plan's counts and the
   one-time unlock. Screens never touch the device: they call these and subscribe for changes.

   Every one of those is an item with a kind and an id ("shelf:hendricks", "rating:roku", "learn:b1", "plan:plan"), and
   each change stamps its item with the time (`stamps`), a removal leaving a tombstone (`gone`), so GinSync (gin-sync.js)
   can keep a signed-in drinker's devices in step: between two devices, the later change to an item wins. */
const GinCatalogue = (() => {
  const SHIPPED = _loadJSON('data/gin-catalogue.json').gins, byId = new Map(SHIPPED.map((g) => [g.id, g]));
  let all = SHIPPED, sharedIds = new Set(), alias = {};
  return {
    all: () => all,
    get: (id) => all.find((g) => g.id === id) || (alias[id] && all.find((g) => g.id === alias[id])) || null,
    /* Ids that are another spelling of a gin already here ({from: to}): GinShelf moves what the drinker has to the one kept. */
    aliases: () => alias,
    shipped: (id) => byId.get(id) || null,
    size: () => all.length,
    counts: () => ({ shipped: SHIPPED.length, shared: sharedIds.size, mine: all.length - SHIPPED.length - sharedIds.size }),
    isShared: (id) => sharedIds.has(id),
    _rebuild(custom) {
      // One gin, one entry: a shared or scanned gin that is a shipped (or shared) one under another spelling, "… Ginger Gin"
      // for "… Ginger", isn't listed twice. Its id points at the one kept.
      const keys = new Map(SHIPPED.map((g) => [GinMatch.sameKey(g.name), g.id])); alias = {};
      const fresh = (g) => { const k = GinMatch.sameKey(g.name), to = keys.get(k); if (to && to !== g.id) { alias[g.id] = to; return false; } keys.set(k, g.id); return true; };
      const shared = GinCloud.gins().filter((g) => !byId.has(g.id)).filter(fresh); sharedIds = new Set(shared.map((g) => g.id));
      // A gin whose bottle wasn't read when it was added takes the sketch fetched for it since (GinCloud.sketch).
      // Botanicals start with a capital everywhere, as the shipped catalogue writes them: a scan kept before this was the
      // rule (on the device or shared) may have "juniper" (Carey, 25 Dec 2026).
      const cased = (g) => (Array.isArray(g.botanicals) && g.botanicals.some((b) => b && b.charAt(0) !== b.charAt(0).toUpperCase()) ? { ...g, botanicals: g.botanicals.map((b) => String(b).charAt(0).toUpperCase() + String(b).slice(1)) } : g);
      // A gin kept before the ten flavours (no berry, no green in its profile) is moved to them by rule (GinScan.ten).
      const tenned = (g) => (g.profile && g.profile.berry != null && g.profile.green != null ? g : { ...g, profile: Object.fromEntries(GIN_AXES.map((a) => [a.id, Number(GinScan.ten(g.profile, g)[a.id]) || 0])) });
      const drawn = (g0) => { const g = tenned(cased(g0)), b = !(g.bottle && g.bottle.v === 2) && GinCloud.sketched(g.id); return b ? { ...g, bottle: b, drawn: true } : g; };
      all = [...SHIPPED, ...shared.map((g) => drawn({ ...g, custom: false, shared: true })), ...custom.filter((g) => !sharedIds.has(g.id) && !byId.has(g.id)).filter(fresh).map(drawn)];
      GinMatch.setCatalogue(all);
    },
  };
})();

const GinShelf = (() => {
  const KEY = 'gin_state_v1', PLAN = GinGuide.plan;
  const blank = () => ({ shelf: {}, wish: {}, ratings: {}, custom: [], barcodes: {}, learn: { q: {} }, menuScans: 0, unlocked: false, stamps: {}, gone: {} });
  const load = () => {
    const x = { ...blank(), ...(GinDevice.json(KEY, {}) || {}) };
    if (!x.learn || !x.learn.q) x.learn = { q: {} };
    // Before sync, XP was one running total: each answer now carries what it earned, and the total is their sum.
    Object.values(x.learn.q).forEach((r) => { if (r.xp == null) r.xp = r.right ? (r.first ? 10 : 4) : 0; }); delete x.learn.xp;
    x.stamps = x.stamps || {}; x.gone = x.gone || {};
    return x;
  };
  let s = load();
  const subs = new Set();
  /* What the drinker has under an id that turned out to be another spelling of a gin already in the catalogue moves to
     that gin: the bottle (the earlier date), the rating (the later one), the wish and the barcodes. True if anything moved. */
  const adopt = () => {
    let any = false;
    Object.entries(GinCatalogue.aliases()).forEach(([from, to]) => {
      if (s.shelf[from]) { const a = s.shelf[from], b = s.shelf[to]; s.shelf[to] = b ? { ...a, ...b, addedAt: Math.min(a.addedAt || Date.now(), b.addedAt || Date.now()) } : a; delete s.shelf[from]; drop('shelf', from); touch('shelf', to); any = true; }
      if (s.ratings[from]) { const a = s.ratings[from], b = s.ratings[to]; if (!b || (a.at || 0) > (b.at || 0)) { s.ratings[to] = { ...(b || {}), ...a }; touch('rating', to); } delete s.ratings[from]; drop('rating', from); any = true; }
      if (s.wish[from]) { if (!s.wish[to] && !s.shelf[to]) { s.wish[to] = s.wish[from]; touch('wish', to); } delete s.wish[from]; drop('wish', from); any = true; }
      Object.entries(s.barcodes).forEach(([code, id]) => { if (id === from) { s.barcodes[code] = to; touch('barcode', code); any = true; } });
      if (s.custom.some((g) => g.id === from)) { s.custom = s.custom.filter((g) => g.id !== from); drop('custom', from); any = true; }
    });
    return any;
  };
  const rebuild = () => { GinCatalogue._rebuild(s.custom); if (adopt()) { GinDevice.set(KEY, JSON.stringify(s)); GinCatalogue._rebuild(s.custom); } };
  const changed = () => { rebuild(); subs.forEach((f) => f()); };
  const save = () => { GinDevice.set(KEY, JSON.stringify(s)); changed(); };
  /* An item changed now, or was removed now. */
  const touch = (kind, id) => { s.stamps[kind + ':' + id] = Date.now(); delete s.gone[kind + ':' + id]; };
  const drop = (kind, id) => { delete s.stamps[kind + ':' + id]; s.gone[kind + ':' + id] = Date.now(); };
  rebuild();
  GinCloud.subscribe(changed);

  /* Every item as sync sees it: key -> {kind, item, data, at}. An item from before stamps existed takes its own date. */
  function items() {
    const out = {}, put = (kind, id, data, at) => { out[kind + ':' + id] = { kind, item: id, data, at: s.stamps[kind + ':' + id] || at || 1 }; };
    Object.entries(s.shelf).forEach(([id, v]) => put('shelf', id, v, v.addedAt));
    Object.entries(s.ratings).forEach(([id, v]) => put('rating', id, v, v.at));
    Object.entries(s.wish).forEach(([id, at]) => put('wish', id, { at }, at));
    s.custom.forEach((g) => put('custom', g.id, g, 1));
    Object.entries(s.barcodes).forEach(([code, id]) => put('barcode', code, { id }, 1));
    Object.entries(s.learn.q).forEach(([id, v]) => put('learn', id, v, v.at));
    if (s.unlocked || s.menuScans) put('plan', 'plan', { unlocked: !!s.unlocked, menuScans: s.menuScans }, 1);
    return out;
  }
  /* Changes from the cloud, each {kind, item, data, at, deleted}: applied only where it is later than what is here.
     The plan is combined, never lowered (unlocked stays unlocked, the count of menus read is the larger). */
  function merge(rows) {
    let any = false;
    rows.forEach((r) => {
      const k = r.kind + ':' + r.item, here = s.stamps[k] || s.gone[k] || 0, id = r.item, d = r.data && typeof r.data === 'object' ? r.data : {};
      if (r.kind === 'plan') { if (r.deleted) return; const u = s.unlocked || !!d.unlocked, n = Math.max(s.menuScans, Number(d.menuScans) || 0); if (u !== s.unlocked || n !== s.menuScans) { s.unlocked = u; s.menuScans = n; any = true; } return; }
      if (r.at <= here) return;
      any = true;
      if (r.deleted) {
        if (r.kind === 'shelf') delete s.shelf[id]; else if (r.kind === 'rating') delete s.ratings[id]; else if (r.kind === 'wish') delete s.wish[id];
        else if (r.kind === 'custom') s.custom = s.custom.filter((g) => g.id !== id); else if (r.kind === 'barcode') delete s.barcodes[id]; else if (r.kind === 'learn') delete s.learn.q[id];
        delete s.stamps[k]; s.gone[k] = r.at; return;
      }
      if (r.kind === 'shelf') s.shelf[id] = { addedAt: Number(d.addedAt) || r.at, fill: Math.max(0, Math.min(1, Number(d.fill != null ? d.fill : 1))), ...(typeof d.photo === 'string' && /^(data:image\/|https:)/.test(d.photo) ? { photo: d.photo } : {}) };
      else if (r.kind === 'rating') s.ratings[id] = { ...(d.stars >= 1 && d.stars <= 5 ? { stars: Math.round(d.stars * 10) / 10 } : {}), ...(d.note ? { note: String(d.note).slice(0, 600) } : {}), at: Number(d.at) || r.at };
      else if (r.kind === 'wish') s.wish[id] = Number(d.at) || r.at;
      else if (r.kind === 'custom') { const g = { ...GinScan.clean(d), id }; const i = s.custom.findIndex((c) => c.id === id); if (i >= 0) s.custom[i] = g; else s.custom.push(g); }
      else if (r.kind === 'barcode') { if (typeof d.id === 'string') s.barcodes[id] = d.id.slice(0, 90); }
      else if (r.kind === 'learn') s.learn.q[id] = { first: !!d.first, right: !!d.right, at: Number(d.at) || r.at, xp: Math.max(0, Math.min(10, Number(d.xp) || 0)) };
      s.stamps[k] = r.at; delete s.gone[k];
    });
    if (any) save();
    return any;
  }

  return {
    PLAN,
    state: () => s,
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    /* Newest first. */
    gins: () => Object.keys(s.shelf).map(GinCatalogue.get).filter(Boolean).sort((a, b) => s.shelf[b.id].addedAt - s.shelf[a.id].addedAt),
    owned: (id) => !!s.shelf[id],
    bottle: (id) => s.shelf[id] || null,
    wished: (id) => !!s.wish[id],
    wishlist: () => Object.keys(s.wish).map(GinCatalogue.get).filter(Boolean),
    rating: (id) => s.ratings[id] || null,
    /* Gins with stars, best first. */
    rated: () => Object.entries(s.ratings).filter(([id, r]) => r && r.stars && GinCatalogue.get(id)).map(([id, r]) => ({ gin: GinCatalogue.get(id), stars: r.stars })).sort((a, b) => b.stars - a.stars),
    palate: () => GinDNA.palate(),
    /* True when there is anything of theirs here. */
    any: () => Object.keys(items()).length > 0,

    /* The free plan keeps PLAN.freeShelf bottles; the unlock lifts it. */
    canAdd: () => s.unlocked || Object.keys(s.shelf).length < PLAN.freeShelf,
    add(id, extra = {}) { s.shelf[id] = { addedAt: Date.now(), fill: 1, ...(s.shelf[id] || {}), ...extra }; touch('shelf', id); if (s.wish[id]) { delete s.wish[id]; drop('wish', id); } save(); },
    remove(id) { delete s.shelf[id]; drop('shelf', id); save(); },
    setFill(id, fill) { if (s.shelf[id]) { s.shelf[id].fill = Math.max(0, Math.min(1, fill)); touch('shelf', id); save(); } },
    toggleWish(id) { if (s.wish[id]) { delete s.wish[id]; drop('wish', id); } else { s.wish[id] = Date.now(); touch('wish', id); } save(); },
    /* A rating from 1.0 to 5.0, kept to a tenth. */
    rate(id, stars) { stars = Math.max(1, Math.min(5, Math.round(Number(stars) * 10) / 10)) || 1; s.ratings[id] = { ...(s.ratings[id] || {}), stars, at: Date.now() }; touch('rating', id); save(); },
    note(id, note) { s.ratings[id] = { ...(s.ratings[id] || {}), note: String(note).slice(0, 600), at: Date.now() }; touch('rating', id); save(); },

    /* A gin the server read but didn't share (less sure of it), kept on this device so it can go on the shelf. A gin
       already in the catalogue (shipped or shared) is returned as it is. */
    keep(g) {
      const have = GinCatalogue.get(g.id); if (have && !have.custom) return have;
      const i = s.custom.findIndex((c) => c.id === g.id); if (i >= 0) s.custom[i] = { ...s.custom[i], ...g }; else s.custom.push(g); touch('custom', g.id); save(); return GinCatalogue.get(g.id);
    },
    learnBarcode(code, id) { if (code && id && s.barcodes[code] !== id) { s.barcodes[code] = id; touch('barcode', code); save(); } },
    barcode: (code) => s.barcodes[code] || null,

    /* Quiz progress (GinLearn): per question, whether it was right first time, and the XP it earned. XP is their sum. */
    learn: () => ({ q: s.learn.q, xp: Object.values(s.learn.q).reduce((n, r) => n + (r.xp || 0), 0) }),
    answered(qid, right, xp) { const had = s.learn.q[qid] || {}; s.learn.q[qid] = { first: had.first != null ? had.first : right, right: !!(had.right || right), at: Date.now(), xp: (had.xp || 0) + xp }; touch('learn', qid); save(); },

    unlocked: () => !!s.unlocked,
    /* Prototype: there is no payment yet, so this unlocks on the spot (docs/ginterest.md "Before launch"). */
    unlock() { s.unlocked = true; touch('plan', 'plan'); save(); },
    /* Removes everything of theirs, each removal a tombstone so a signed-in drinker's other devices lose it too. */
    reset() { const was = items(); s = blank(); Object.values(was).forEach((it) => { s.gone[it.kind + ':' + it.item] = Date.now(); }); save(); },
    /* Clears this device only (signing out): nothing is marked removed, so the account keeps it all. */
    clearDevice() { s = blank(); save(); },

    /* For GinSync. */
    items, merge, gone: () => s.gone,
  };
})();
