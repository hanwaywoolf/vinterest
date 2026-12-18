/* Vinterest Store: everything that differs by market, and nowhere else (docs/store.md "Markets").

   Ontario is the first market, never the only one. A market names its wholesaler and its catalogue, its delivery
   regions, what a local wine is, its currency and dates, and the two price floors its rules set: the lowest price the
   wholesaler may charge a store for a wine, and the lowest a store may charge a shopper. tests/retail.spec.js fails if
   any other retail-* file names Ontario, the LCBO, VQA or HST, so a new line takes its wording from here.

   The floors are the regulator's published tables (Ontario: the LCBO's Minimum Wholesale Price Guide for wine,
   Table B for grocery and convenience, updated 29 May 2026, and its Minimum Retail Pricing Guide 2026, Table C,
   effective January 2026). They are floors, never prices: what a store actually pays is not published, so the app
   shows the floors and whatever the buyer types. */
const RetailMarket = {
  MARKETS: {
    'ca-on': {
      name: 'Ontario', country: 'Canada', locale: 'en-CA', currency: { sym: '$', code: 'CAD' },
      wholesaler: 'LCBO', catalogue: 'Convenience Product Catalogue', sku: 'LCBO SKU',
      zones: { Z1: 'Central', Z2: 'East', Z3: 'Northeast', Z4: 'Southwest', Z5: 'Northwest' },
      // What a local wine is here, and the flag on the catalogue that says so.
      local: { word: 'Ontario VQA', short: 'VQA', means: 'Made from Ontario grapes to the Vintners Quality Alliance standard.' },
      // A store's postal code: what it is called, how it is written, and which ones are in this market.
      postal: { word: 'Postal code', hint: 'M5V 2T6', re: /^[KLMNP]\d[A-Z]\s?\d[A-Z]\d$/, wrong: 'An Ontario postal code starts with K, L, M, N or P and looks like M5V 2T6.' },
      province: 'ON', countryCode: 'ca',
      // The rings round a store, in km, and what each is in words.
      rings: [{ r: 0.5, label: '500 m', means: 'a short walk' }, { r: 2, label: '2 km', means: 'a long walk or a short drive' }, { r: 5, label: '5 km', means: 'a short drive' }, { r: 15, label: '15 km', means: 'a drive' }],
      census: { name: '2021 Census', by: 'Statistics Canada', incomeYear: 2020, all: 'Ontario', drinkingAge: 19 },
      // The wholesaler's own shops: what their price is called, and where a wine's page is.
      shop: { price: 'LCBO price', at: 'at the LCBO', site: 'lcbo.com', base: 'https://www.lcbo.com/en/', find: 'https://www.lcbo.com/en/catalogsearch/result/?q=', note: 'The shelf price at the LCBO, tax and deposit included, read from its website when you ask.' },
      fromWholesaler: 'Ships from the LCBO', direct: 'Ships direct from the supplier',
      floors: {
        includes: 'Includes HST and the container deposit.',
        // The store sets its own shelf price only for wine at or under this strength.
        ownPriceMaxAbv: 18,
        // The lowest wholesale price, by container size: [mL, at 7.1% and under, over 7.1%, fortified].
        buy: { source: "the LCBO's Minimum Wholesale Price Guide for wine, grocery and convenience, updated May 29, 2026",
          rows: [[50, 0.75, 0.80, 0.85], [200, 2.95, 3.30, 3.50], [250, 3.60, 4.10, 4.35], [300, 4.20, 4.85, 5.20], [375, 5.15, 5.15, 5.45], [400, 5.45, 5.45, 5.85], [500, 6.65, 6.65, 7.25], [600, 7.85, 7.85, 8.70], [720, 9.30, 9.30, 10.45], [750, 9.55, 9.55, 10.45], [1000, 12.25, 12.25, 13.20], [1500, 17.55, 17.55, 19.10], [2000, 22.55, 22.55, 24.70], [2250, 25.05, 25.05, 27.80], [3000, 33.00, 33.00, 36.20], [4000, 42.95, 42.95, 47.30], [5000, 53.30, 53.30, 59.10]] },
        // The lowest shelf price, by container size: [mL, price].
        sell: { source: "Ontario's Minimum Retail Pricing Guide 2026, wine sold by grocery and convenience stores, effective January 2026",
          rows: [[50, 0.85], [200, 3.35], [250, 4.10], [300, 4.80], [375, 5.90], [400, 6.20], [500, 7.60], [600, 9.00], [720, 10.65], [750, 10.95], [1000, 14.05], [1500, 20.15], [2000, 25.90], [2250, 28.75], [3000, 37.90], [4000, 49.35], [5000, 61.25]] },
      },
    },
  },
  _id: null,
  id() { if (this._id) return this._id; let q = null; try { q = new URLSearchParams(location.search).get('market') || window.VINTEREST_STORE_MARKET; } catch (e) {} return this.MARKETS[q] ? q : 'ca-on'; },
  get() { return this.MARKETS[this.id()]; },
  money(n, dp) { const m = this.get(); if (n == null || !Number.isFinite(Number(n))) return ''; return m.currency.sym + Number(n).toLocaleString(m.locale, { minimumFractionDigits: dp == null ? 2 : dp, maximumFractionDigits: dp == null ? 2 : dp }); },
  date(iso) { if (!iso) return ''; const d = new Date(iso + (String(iso).length === 10 ? 'T12:00:00Z' : '')); return isNaN(d) ? '' : d.toLocaleDateString(this.get().locale, { day: 'numeric', month: 'long', year: 'numeric' }); },
  /* A postal code as this market writes it ("m5v2t6" → "M5V 2T6"), or null when it isn't one of this market's. */
  postal(x) { const t = String(x || '').toUpperCase().replace(/\s+/g, ''), P = this.get().postal; if (!P.re.test(t)) return null; return t.length === 6 ? t.slice(0, 3) + ' ' + t.slice(3) : t; },
  /* A wine's page on the wholesaler's shop site, or a search of that site for it. */
  shopUrl(w) { const S = this.get().shop; return w && w.page ? S.base + w.page : S.find + encodeURIComponent(w ? w.sku : ''); },
  zone(z) { return this.get().zones[z] || z; },
  /* A size's floor from a table. A size the table lacks is priced from the next smaller size, by volume, and never
     above the next larger size's price: the guides' own rule. Smaller than the smallest listed takes the smallest. */
  _floor(rows, ml, col) { if (!ml) return null; let lo = null, hi = null;
    for (const r of rows) { if (r[0] === ml) return r[col]; if (r[0] < ml) lo = r; else if (!hi) hi = r; }
    if (!lo) return rows[0][col]; const v = Math.round(lo[col] / lo[0] * ml * 100) / 100; return hi ? Math.min(v, hi[col]) : v; },
  /* The lowest a store can be charged for this wine, and the lowest it can charge. */
  floorBuy(w) { const f = this.get().floors; return this._floor(f.buy.rows, w.ml, w.type === 'fortified' || w.abv > f.ownPriceMaxAbv ? 3 : w.abv <= 7.1 ? 1 : 2); },
  floorSell(w) { return this._floor(this.get().floors.sell.rows, w.ml, 1); },
};
Object.assign(window, { RetailMarket });
