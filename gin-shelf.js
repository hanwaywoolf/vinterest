/* Ginterest's catalogue and the drinker's own gins (docs/ginterest.md). Everything personal is kept on this device
   through GinDevice under one key, `gin_state_v1`.

   GinCatalogue is three lists in one: the shipped catalogue (data/gin-catalogue.json), the gins people's scans have
   added for everyone (GinCloud, from the database), and any gin this device kept that the server didn't share (a
   less certain reading). GinShelf holds the shelf (with how full each bottle is), ratings and tasting notes, the
   wishlist, barcodes learned from this device's confirmed scans, quiz progress, the free plan's counts and the
   one-time unlock. Screens never touch the device: they call these and subscribe for changes. */
const GinCatalogue = (() => {
  const SHIPPED = _loadJSON('data/gin-catalogue.json').gins, byId = new Map(SHIPPED.map((g) => [g.id, g]));
  let all = SHIPPED, sharedIds = new Set();
  return {
    all: () => all,
    get: (id) => all.find((g) => g.id === id) || null,
    shipped: (id) => byId.get(id) || null,
    size: () => all.length,
    counts: () => ({ shipped: SHIPPED.length, shared: sharedIds.size, mine: all.length - SHIPPED.length - sharedIds.size }),
    isShared: (id) => sharedIds.has(id),
    _rebuild(custom) {
      const shared = GinCloud.gins().filter((g) => !byId.has(g.id)); sharedIds = new Set(shared.map((g) => g.id));
      all = [...SHIPPED, ...shared.map((g) => ({ ...g, custom: false, shared: true })), ...custom.filter((g) => !sharedIds.has(g.id) && !byId.has(g.id))];
      GinMatch.setCatalogue(all);
    },
  };
})();

const GinShelf = (() => {
  const KEY = 'gin_state_v1', PLAN = GinGuide.plan;
  const blank = () => ({ shelf: {}, wish: {}, ratings: {}, custom: [], barcodes: {}, learn: { q: {}, xp: 0 }, menuScans: 0, unlocked: false });
  let s = { ...blank(), ...(GinDevice.json(KEY, {}) || {}) };
  if (!s.learn || !s.learn.q) s.learn = { q: {}, xp: 0 };
  const subs = new Set();
  const changed = () => { GinCatalogue._rebuild(s.custom); subs.forEach((f) => f()); };
  const save = () => { GinDevice.set(KEY, JSON.stringify(s)); changed(); };
  GinCatalogue._rebuild(s.custom);
  GinCloud.subscribe(changed);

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

    /* The free plan keeps PLAN.freeShelf bottles; the unlock lifts it. */
    canAdd: () => s.unlocked || Object.keys(s.shelf).length < PLAN.freeShelf,
    add(id, extra = {}) { s.shelf[id] = { addedAt: Date.now(), fill: 1, ...(s.shelf[id] || {}), ...extra }; delete s.wish[id]; save(); },
    remove(id) { delete s.shelf[id]; save(); },
    setFill(id, fill) { if (s.shelf[id]) { s.shelf[id].fill = Math.max(0, Math.min(1, fill)); save(); } },
    toggleWish(id) { if (s.wish[id]) delete s.wish[id]; else s.wish[id] = Date.now(); save(); },
    rate(id, stars) { s.ratings[id] = { ...(s.ratings[id] || {}), stars, at: Date.now() }; save(); },
    note(id, note) { s.ratings[id] = { ...(s.ratings[id] || {}), note: String(note).slice(0, 600), at: Date.now() }; save(); },

    /* A gin the server read but didn't share (less sure of it), kept on this device so it can go on the shelf. A gin
       already in the catalogue (shipped or shared) is returned as it is. */
    keep(g) {
      const have = GinCatalogue.get(g.id); if (have && !have.custom) return have;
      const i = s.custom.findIndex((c) => c.id === g.id); if (i >= 0) s.custom[i] = { ...s.custom[i], ...g }; else s.custom.push(g); save(); return GinCatalogue.get(g.id);
    },
    learnBarcode(code, id) { if (code && id) { s.barcodes[code] = id; save(); } },
    barcode: (code) => s.barcodes[code] || null,

    /* Quiz progress (GinLearn): per question, whether it was right first time, and the XP earned. */
    learn: () => s.learn,
    answered(qid, right, xp) { const had = s.learn.q[qid] || {}; s.learn.q[qid] = { first: had.first != null ? had.first : right, right: !!(had.right || right), at: Date.now() }; s.learn.xp += xp; save(); },

    canScanMenu: () => s.unlocked || s.menuScans < PLAN.freeMenuScans,
    countMenuScan() { s.menuScans++; save(); },
    unlocked: () => !!s.unlocked,
    /* Prototype: there is no payment yet, so this unlocks on the spot (docs/ginterest.md "Before launch"). */
    unlock() { s.unlocked = true; save(); },
    reset() { s = blank(); save(); },
  };
})();
