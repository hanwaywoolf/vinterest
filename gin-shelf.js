/* Ginterest's catalogue and the drinker's own gins (docs/ginterest.md). Everything is kept on this device through
   GinDevice under one key, `gin_state_v1`; nothing goes to a server yet.

   GinCatalogue is the shipped catalogue (data/gin-catalogue.json) plus any gin Claude identified that isn't in it
   (`custom`, saved once the drinker keeps it). GinShelf holds the shelf (with how full each bottle is), ratings and
   tasting notes, the wishlist, barcodes learned from confirmed scans, the free plan's counts and the one-time unlock.
   Screens never touch the device: they call these and subscribe for changes. */
const GinCatalogue = (() => {
  const SHIPPED = _loadJSON('data/gin-catalogue.json').gins;
  let all = SHIPPED;
  const C = {
    all: () => all,
    get: (id) => all.find((g) => g.id === id) || null,
    _rebuild(custom) { all = [...SHIPPED, ...custom]; GinMatch.setCatalogue(all); },
  };
  return C;
})();

const GinShelf = (() => {
  const KEY = 'gin_state_v1', PLAN = GinGuide.plan;
  const blank = () => ({ shelf: {}, wish: {}, ratings: {}, custom: [], barcodes: {}, menuScans: 0, unlocked: false });
  let s = { ...blank(), ...(GinDevice.json(KEY, {}) || {}) };
  const subs = new Set();
  const save = () => { GinDevice.set(KEY, JSON.stringify(s)); GinCatalogue._rebuild(s.custom); subs.forEach((f) => f()); };
  GinCatalogue._rebuild(s.custom);

  return {
    PLAN,
    state: () => s,
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    gins: () => Object.keys(s.shelf).map(GinCatalogue.get).filter(Boolean).sort((a, b) => s.shelf[b.id].addedAt - s.shelf[a.id].addedAt),
    owned: (id) => !!s.shelf[id],
    bottle: (id) => s.shelf[id] || null,
    wished: (id) => !!s.wish[id],
    wishlist: () => Object.keys(s.wish).map(GinCatalogue.get).filter(Boolean),
    rating: (id) => s.ratings[id] || null,
    /* The palate from everything owned and rated (GinMatch.palate). */
    palate: () => GinMatch.palate(GinCatalogue.all(), s.ratings, Object.keys(s.shelf)),

    /* The free plan keeps PLAN.freeShelf bottles; the unlock lifts it. */
    canAdd: () => s.unlocked || Object.keys(s.shelf).length < PLAN.freeShelf,
    add(id, extra = {}) { s.shelf[id] = { addedAt: Date.now(), fill: 1, ...(s.shelf[id] || {}), ...extra }; delete s.wish[id]; save(); },
    remove(id) { delete s.shelf[id]; save(); },
    setFill(id, fill) { if (s.shelf[id]) { s.shelf[id].fill = Math.max(0, Math.min(1, fill)); save(); } },
    toggleWish(id) { if (s.wish[id]) delete s.wish[id]; else s.wish[id] = Date.now(); save(); },
    rate(id, stars) { s.ratings[id] = { ...(s.ratings[id] || {}), stars, at: Date.now() }; save(); },
    note(id, note) { s.ratings[id] = { ...(s.ratings[id] || {}), note: String(note).slice(0, 600), at: Date.now() }; save(); },

    /* A gin Claude identified that isn't in the catalogue, kept so it can go on the shelf and be matched. */
    keepCustom(g) { const i = s.custom.findIndex((c) => c.id === g.id); if (i >= 0) s.custom[i] = { ...s.custom[i], ...g }; else s.custom.push(g); save(); return GinCatalogue.get(g.id); },
    learnBarcode(code, id) { if (code && id) { s.barcodes[code] = id; save(); } },
    barcode: (code) => s.barcodes[code] || null,

    canScanMenu: () => s.unlocked || s.menuScans < PLAN.freeMenuScans,
    countMenuScan() { s.menuScans++; save(); },
    unlocked: () => !!s.unlocked,
    /* Prototype: there is no payment yet, so this unlocks on the spot (docs/ginterest.md "Before launch"). */
    unlock() { s.unlocked = true; save(); },
    reset() { s = blank(); save(); },
  };
})();
