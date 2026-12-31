/* Vinterest Store: who lives around the store and how far the wholesaler's own shops are (docs/store.md "Your area").

   The server adds up the census small areas whose point falls inside each ring round the store (RetailCloud.around,
   the Worker's op `around` over Supabase's retail_around) and finds the nearest shops. Held in memory for the visit,
   never on the device. A ring too small to hold any area's point (a short walk in the country) is estimated from the
   area the store is in, by how densely it is lived in, and marked `est` so the screen can say so. */
const RetailAround = {
  data: null, placed: null, loading: false, error: null,
  _tell() { try { window.dispatchEvent(new CustomEvent('vinterest:retail-range')); } catch (e) {} },
  async load(force) { if (this.loading || (this.placed !== null && !force)) return; this.loading = true; this.error = null; this._tell();
    try { const r = await RetailCloud.around(); this.placed = !!r.placed; this.data = r.around || null; } catch (e) { this.error = e.message || String(e); }
    this.loading = false; this._tell(); },
  clear() { this.data = null; this.placed = null; this.error = null; },
  ready() { return !!(this.data && this.data.rings && this.data.rings.length && this.data.province && this.data.province.pop > 0); },
  INCOME: [['h_u40', 'Under $40k'], ['h_40', '$40k to $70k'], ['h_70', '$70k to $100k'], ['h_100', '$100k to $150k'], ['h_150', '$150k to $200k'], ['h_200', '$200k and over']],
  AGES: [['a_20', '20 to 34'], ['a_35', '35 to 49'], ['a_50', '50 to 64'], ['a_65', '65 and over']],
  _keys() { return [...this.INCOME, ...this.AGES, ['a_u20']].map((x) => x[0]); },
  /* One ring's figures: {r, pop, households, income, adults, est, h_*, a_*}, or null with no data near. */
  ring(r) { if (!this.ready()) return null; const g = this.data.rings.find((x) => Number(x.r) === Number(r)); if (!g) return null;
    let o = { ...g, r: Number(g.r), est: false };
    if (!Number(g.areas)) { const n = this.data.nearest; if (!n || !n.pop) return { ...o, pop: 0, households: 0, income: null, adults: 0, est: true };
      // No area's point is inside: take the area the store is in, as densely lived in as it is, never more than all of it.
      const area = Math.PI * o.r * o.r, share = n.land_km2 > 0 ? Math.min(1, area / Number(n.land_km2)) : 1;
      o = { ...o, est: true, income: n.income, pop: Math.round(n.pop * share), households: Math.round((n.households || 0) * share) }; for (const k of this._keys()) o[k] = Math.round((n[k] || 0) * share); }
    o.adults = this.AGES.reduce((s, [k]) => s + (o[k] || 0), 0); return o; },
  province() { const p = this.data && this.data.province; return p ? { ...p, adults: this.AGES.reduce((s, [k]) => s + (p[k] || 0), 0) } : null; },
  /* Shares of a set of bands in a ring and across the whole market: [{k, label, n, share, all}], shares 0 to 1. */
  shares(o, bands) { const p = this.province() || {}, t = bands.reduce((s, [k]) => s + (o[k] || 0), 0), pt = bands.reduce((s, [k]) => s + (p[k] || 0), 0);
    return bands.map(([k, label]) => ({ k, label, n: o[k] || 0, share: t ? (o[k] || 0) / t : 0, all: pt ? (p[k] || 0) / pt : 0 })); },
  /* A ring's household income against the market's, as a whole percent: 24 is 24% above. */
  incomeVs(o) { const p = this.province(); return o && o.income && p && p.income ? Math.round((o.income / p.income - 1) * 100) : null; },
  /* The wholesaler's own shops: the nearest few with their distance, how many sit inside each ring, and the widest
     ring that holds none. */
  outlets() { const d = this.data || {}; return (d.outlets || []).map((o) => ({ ...o, km: Number(o.km) })); },
  /* Every shop near enough to be drawn on the map (the nearest three when the server sent no more). */
  outletsMap() { const d = this.data || {}; return (d.outlets_map && d.outlets_map.length ? d.outlets_map : d.outlets || []).map((o) => ({ ...o, lat: Number(o.lat), lng: Number(o.lng), km: Number(o.km) })); },
  /* The map (docs/store.md "Your area"): OpenStreetMap's own tiles, drawn dark by the screen. `view` works out, for a
     store, a ring and a box of W by H pixels, the zoom at which the ring fills most of the box, the tiles that cover
     the box and where each sits, and gives back `at(lat, lng)` and `px(km)` so pins and rings land on the same map.
     Web Mercator, the store at the centre. window.VINTEREST_TILES swaps the tile address (tests). */
  TILES: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', TILE: 256, FILL: 0.8, Z_MIN: 4, Z_MAX: 17,
  _world(lat, lng, z) { const n = this.TILE * Math.pow(2, z), s = Math.sin(lat * Math.PI / 180); return { x: (lng + 180) / 360 * n, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n }; },
  view(store, km, W, H) { if (!store || store.lat == null || !W || !H) return null;
    const lat = Number(store.lat), lng = Number(store.lng), mpp0 = 156543.03392 * Math.cos(lat * Math.PI / 180);
    const want = (2 * km * 1000) / (this.FILL * Math.min(W, H)), zf = Math.max(this.Z_MIN, Math.min(this.Z_MAX, Math.log2(mpp0 / want)));
    const z = Math.round(zf), s = Math.pow(2, zf - z), t = this.TILE * s, c = this._world(lat, lng, z), n = Math.pow(2, z), mpp = mpp0 / Math.pow(2, zf);
    const url = (typeof window !== 'undefined' && window.VINTEREST_TILES) || this.TILES, tiles = [];
    for (let ty = Math.floor((c.y - H / 2 / s) / this.TILE); ty <= Math.floor((c.y + H / 2 / s) / this.TILE); ty++) { if (ty < 0 || ty >= n) continue;
      for (let tx = Math.floor((c.x - W / 2 / s) / this.TILE); tx <= Math.floor((c.x + W / 2 / s) / this.TILE); tx++) {
        const x = ((tx % n) + n) % n; tiles.push({ k: z + '/' + x + '/' + ty, url: url.replace('{z}', z).replace('{x}', x).replace('{y}', ty), left: Math.round((tx * this.TILE - c.x) * s + W / 2), top: Math.round((ty * this.TILE - c.y) * s + H / 2), size: Math.ceil(t) + 1 }); } }
    const self = this;
    return { z, tiles, W, H, cx: W / 2, cy: H / 2, px: (k) => k * 1000 / mpp,
      at(la, ln) { const p = self._world(Number(la), Number(ln), z); return { x: (p.x - c.x) * s + W / 2, y: (p.y - c.y) * s + H / 2 }; } }; },
  outletsIn(r) { const c = ((this.data || {}).outlet_counts || []).find((x) => Number(x.r) === Number(r)); return c ? Number(c.n) : 0; },
  outletsKnown() { return Number((this.data || {}).outlets_known || 0) > 0; },
  emptyRing(rings) { let best = null; for (const g of rings) { if (this.outletsIn(g.r) === 0) best = g; else break; } return best; },
  km(x) { return x < 1 ? `${Math.round(x * 100) * 10} m` : x < 10 ? `${x.toFixed(1)} km` : `${Math.round(x)} km`; },
  /* Where an outlet sits from the store: the compass bearing in degrees, for drawing it on the rings. */
  bearing(store, o) { const r = Math.PI / 180, dy = (o.lat - store.lat), dx = (o.lng - store.lng) * Math.cos(store.lat * r); return (Math.atan2(dx, dy) / r + 360) % 360; },
  /* The store's own shelf prices in bands, for setting beside who lives nearby: [{label, n, share}] and how many are priced. */
  PRICES: [[0, 12, 'Under $12'], [12, 16, '$12 to $15.99'], [16, 20, '$16 to $19.99'], [20, Infinity, '$20 and over']],
  priced() { const rows = RetailRange.list().filter((x) => x.row.shelf != null), t = rows.length; return { total: t, bands: this.PRICES.map(([a, b, label]) => { const n = rows.filter((x) => x.row.shelf >= a && x.row.shelf < b).length; return { label, n, share: t ? n / t : 0 }; }) }; },
};
