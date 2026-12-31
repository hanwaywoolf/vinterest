/* Vinterest Store: the wholesale catalogue a store buys from (docs/store.md "The catalogue").

   data/retail-lcbo.json is cut from the wholesaler's spreadsheet by `npm run store:catalogue`: one record a wine with
   the sheet's own fields (SKU, UPC, name, size, alcohol, case, producer, agent, country, the local flag, kosher, when
   it was listed, the delivery regions it is offered in) and, where Vinny has read it (`read`), our own reading from
   its name: kind, grapes, region, style, flavours and the best of it. The reading is an estimate and the screens say
   so; the sheet's fields are the wholesaler's. No call is made here and nothing is kept on the device. */
const RetailCatalogue = {
  _d: null, _by: null,
  data() { if (!this._d) { this._d = _loadJSON('data/retail-lcbo.json'); this._by = new Map(this._d.wines.map((w) => [w.sku, w])); } return this._d; },
  wines() { return this.data().wines; },
  get(sku) { this.data(); return this._by.get(String(sku)) || null; },
  KINDS: [{ k: 'red', label: 'Red' }, { k: 'white', label: 'White' }, { k: 'rosé', label: 'Rosé' }, { k: 'sparkling', label: 'Sparkling' }, { k: 'dessert', label: 'Dessert' }, { k: 'fortified', label: 'Fortified' }, { k: 'orange', label: 'Orange' }, { k: 'other', label: 'Other' }],
  kind(w) { return w.read ? w.type : null; },
  kindLabel(k) { const x = this.KINDS.find((y) => y.k === k); return x ? x.label : 'Not read yet'; },
  /* A wine's size as a shopper says it: 750 mL, 1.5 L, 4 x 250 mL. */
  size(w) { if (!w.ml) return ''; const one = w.pack > 1 ? w.ml / w.pack : w.ml, s = one >= 1000 ? (one / 1000).toLocaleString('en', { maximumFractionDigits: 2 }) + ' L' : Math.round(one) + ' mL'; return w.pack > 1 ? `${w.pack} x ${s}` : s; },
  /* Listed in the 180 days before the catalogue took effect. */
  NEW_DAYS: 180,
  isNew(w) { const d = this.data(); if (!w.listed || !d.effective) return false; const days = (Date.parse(d.effective) - Date.parse(w.listed)) / 86400000; return days >= 0 && days <= this.NEW_DAYS; },
  _fold(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); },
  _text(w) { if (!w._t) Object.defineProperty(w, '_t', { value: this._fold([w.name, w.producer, w.agent, w.country, w.region, (w.grapes || []).join(' '), w.type, w.sku, w.upc].join(' ')), enumerable: false }); return w._t; },
  /* The wines that match what was typed (every word, in any field) and the filters picked:
     {kind, country, grape, local, fresh, zone, carried: true|false, has(sku)}. */
  search(q, f) { f = f || {}; const words = this._fold(q).split(/\s+/).filter(Boolean);
    return this.wines().filter((w) => (!f.kind || (f.kind === 'unread' ? !w.read : this.kind(w) === f.kind)) && (!f.country || w.country === f.country) && (!f.grape || (w.grapes || [])[0] === f.grape)
      && (!f.local || w.vqa) && (!f.fresh || this.isNew(w)) && (!f.zone || w.zones.includes(f.zone)) && (f.carried == null || !f.has || f.has(w.sku) === f.carried)
      && words.every((x) => this._text(w).includes(x))); },
  /* How many wines of each value there are, most first: 'kind', 'country' or 'grape' (a wine's lead grape). */
  counts(dim, list) { const m = new Map(); (list || this.wines()).forEach((w) => { const k = dim === 'kind' ? this.kind(w) : dim === 'grape' ? (w.grapes || [])[0] : w[dim]; if (k) m.set(k, (m.get(k) || 0) + 1); });
    return [...m.entries()].map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n || String(a.k).localeCompare(String(b.k))); },
};
Object.assign(window, { RetailCatalogue });
