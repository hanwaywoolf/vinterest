/* Vinterest Store: the store's own range, the wines it carries (docs/store.md "My range").

   A wine is carried once the buyer ticks it in the catalogue; each can hold how many are in stock, what the store
   pays and what it charges, all typed by the buyer and all optional. It lives on the server (RetailCloud) and is held
   here in memory for the visit, never on the device. A change shows at once and is sent; one the server refuses is
   put back and said (`error`). Everything worked out from it is here, so the screens only draw:
   `margin` (what a bottle makes, and as a share of its shelf price), `under` (a shelf price below the market's legal
   minimum), `summary` (the range in figures) and `against` (the range beside the catalogue, by kind, country or
   grape). Nothing here is a price of ours: money is what the buyer typed, or the market's published floors. */
const RetailRange = {
  store: null, shop: new Map(), lookups: null, looking: null, rows: new Map(), loaded: false, loading: false, error: null, saving: 0,
  _tell() { try { window.dispatchEvent(new CustomEvent('vinterest:retail-range')); } catch (e) {} },
  async load() { if (this.loading) return; this.loading = true; this.error = null; this._tell();
    try { const r = await RetailCloud.range(); this.store = r.store || null; this.rows = new Map((r.range || []).map((x) => [String(x.sku), { count: x.count, cost: x.cost == null ? null : Number(x.cost), shelf: x.shelf == null ? null : Number(x.shelf), by: x.updated_by, at: x.updated_at }])); this.shop = new Map((r.shelf || []).map((x) => [String(x.sku), { price: Number(x.price), at: x.fetched_at, url: x.url }])); this.lookups = r.lookups || null; this.loaded = true; }
    catch (e) { this.error = e.message || String(e); if (e.status === 401) RetailCloud.signOut(); }
    this.loading = false; this._tell(); },
  /* What a wine sells for at the wholesaler's own shops, once someone has looked it up: {price, at}. */
  shopPrice(sku) { return this.shop.get(String(sku)) || null; },
  lookupsLeft() { return this.lookups ? Math.max(0, this.lookups.cap - this.lookups.used) : null; },
  /* Look one wine's shop price up: one page read on the server, kept a week, a set number a day for the store. */
  async lookup(wine) { if (!wine || !wine.page || this.looking) return { ok: false }; this.looking = String(wine.sku); this._tell();
    try { const r = await RetailCloud.shelf(String(wine.sku), wine.page); if (r.row) this.shop.set(String(wine.sku), { price: Number(r.row.price), at: r.row.fetched_at, url: r.row.url }); if (r.lookups) this.lookups = r.lookups; this.looking = null; this._tell(); return { ok: true }; }
    catch (e) { this.looking = null; if (e.lookups) this.lookups = e.lookups; this._tell(); return { ok: false, error: e.message || String(e) }; } },
  /* A carried wine's shelf price against the shop's: positive when the store charges more. */
  vsShop(sku) { const r = this.rows.get(String(sku)), s = this.shop.get(String(sku)); return r && r.shelf != null && s ? Math.round((r.shelf - s.price) * 100) / 100 : null; },
  /* The store's own details (name, street address, city, postal code, delivery region), kept on the server. */
  async saveStore(row) { this.saving++; this._tell(); try { const r = await RetailCloud.store(row); if (r.store) this.store = r.store; this.saving--; this._tell(); return { ok: true }; } catch (e) { this.saving--; this._tell(); return { ok: false, error: e.message || String(e) }; } },
  clear() { this.shop = new Map(); this.lookups = null; this.store = null; this.rows = new Map(); this.loaded = false; this.error = null; this._tell(); },
  has(sku) { return this.rows.has(String(sku)); },
  get(sku) { return this.rows.get(String(sku)) || null; },
  /* Every carried wine with its catalogue record; one the catalogue no longer lists is kept and marked `gone`. */
  list() { return [...this.rows.entries()].map(([sku, row]) => { const wine = RetailCatalogue.get(sku); return { sku, row, wine, gone: !wine }; }); },
  _num(x, whole) { if (x === '' || x == null) return null; const t = String(x).trim().replace(/^\$/, '').replace(/,/g, ''); if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return undefined; const n = Number(t); return whole ? Math.round(n) : Math.round(n * 100) / 100; },
  /* Carry a wine, or change what is kept about it: {count, cost, shelf}, each a number, '' to clear, or left out. */
  async set(sku, patch) { sku = String(sku); const before = this.rows.get(sku) || null, next = { count: null, cost: null, shelf: null, ...(before || {}) };
    for (const k of ['count', 'cost', 'shelf']) if (patch && k in patch) { const v = this._num(patch[k], k === 'count'); if (v === undefined) { this.error = "That isn't a number we can keep."; this._tell(); return false; } next[k] = v; }
    this.rows.set(sku, next); this.error = null; this.saving++; this._tell();
    try { const r = await RetailCloud.set({ sku, carried: true, count: next.count, cost: next.cost, shelf: next.shelf }); if (r.row) { next.by = r.row.updated_by; next.at = r.row.updated_at; } this.saving--; this._tell(); return true; }
    catch (e) { if (before) this.rows.set(sku, before); else this.rows.delete(sku); this.saving--; this.error = `That change wasn't saved: ${e.message || e}`; this._tell(); return false; } },
  async drop(sku) { sku = String(sku); const before = this.rows.get(sku); if (!before) return true; this.rows.delete(sku); this.error = null; this.saving++; this._tell();
    try { await RetailCloud.set({ sku, carried: false }); this.saving--; this._tell(); return true; }
    catch (e) { this.rows.set(sku, before); this.saving--; this.error = `That change wasn't saved: ${e.message || e}`; this._tell(); return false; } },
  toggle(sku) { return this.has(sku) ? this.drop(sku) : this.set(sku, {}); },
  /* What one unit makes: the shelf price less what the store pays, and that as a share of the shelf price. Both prices
     are as the buyer typed them, so they should be typed on the same footing (both with tax, or both without). */
  margin(row) { if (!row || row.cost == null || row.shelf == null || !(row.shelf > 0)) return null; const each = Math.round((row.shelf - row.cost) * 100) / 100; return { each, share: Math.round(each / row.shelf * 100) }; },
  /* A shelf price under the market's legal minimum for the wine's size. */
  under(wine, row) { if (!wine || !row || row.shelf == null) return null; const floor = RetailMarket.floorSell(wine); return floor != null && row.shelf < floor ? floor : null; },
  summary() { const list = this.list(), on = list.filter((x) => x.wine); let units = 0, counted = 0, priced = 0, under = 0, margins = [];
    list.forEach((x) => { if (x.row.count != null) { units += x.row.count; counted++; } if (x.row.shelf != null) priced++; if (this.under(x.wine, x.row) != null) under++; const m = this.margin(x.row); if (m) margins.push(m.share); });
    return { wines: list.length, gone: list.length - on.length, units, counted, priced, under, out: list.filter((x) => x.row.count === 0).length,
      margin: margins.length ? Math.round(margins.reduce((a, b) => a + b, 0) / margins.length) : null, margins: margins.length,
      kinds: RetailCatalogue.counts('kind', on.map((x) => x.wine)), countries: RetailCatalogue.counts('country', on.map((x) => x.wine)) }; },
  /* The range beside the catalogue: for each kind, country or lead grape, how many the store carries of how many the
     catalogue offers, the store's own first, then what it carries none of, most offered first. */
  against(dim) { const mine = new Map(RetailCatalogue.counts(dim, this.list().filter((x) => x.wine).map((x) => x.wine)).map((x) => [x.k, x.n]));
    return RetailCatalogue.counts(dim).map((x) => ({ k: x.k, offered: x.n, carried: mine.get(x.k) || 0 })).sort((a, b) => (b.carried > 0) - (a.carried > 0) || b.carried - a.carried || b.offered - a.offered); },
};
Object.assign(window, { RetailRange });
