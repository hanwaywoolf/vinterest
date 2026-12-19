/* Vinterest Store: where it keeps its data (docs/store.md).

   Store is served from the same origin as the consumer app, /team/ and /agency/, and it is built on the same shared
   code, whose modules keep their state through `Store`. So `Store` is pointed at a memory-only area here, as Agency
   does (seller-store.js): nothing those modules do is read from or written to this browser, and a restaurant being
   trained on at /team/ or a consumer's wines are never touched. This file sits straight after pwa-store.js in
   RETAIL_ALL. A store's own range lives on the server (retail-cloud.js); the device keeps only the sign-in and how
   the screens were left, under Store's own keys (`vstore_*`), reached only through RetailDevice. */
(() => {
  const area = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, key: (i) => Array.from(m.keys())[i] || null, get length() { return m.size; } }; };
  const local = area(), session = area();
  Store._area = (isSession) => (isSession ? session : local);
})();

/* The device, for the few things Vinterest Store keeps on it. Never throws; `set` says whether the write was kept. */
const RetailDevice = (() => {
  let real = null; try { real = window.localStorage; real.getItem('vstore_x'); } catch (e) { real = null; }
  return {
    get(k) { try { return real ? real.getItem(k) : null; } catch (e) { return null; } },
    set(k, v) { try { if (!real) return false; real.setItem(k, v); return true; } catch (e) { return false; } },
    remove(k) { try { if (real) real.removeItem(k); } catch (e) {} },
    json(k, def) { try { const j = JSON.parse(this.get(k) || 'null'); return j == null ? def : j; } catch (e) { return def; } },
  };
})();

/* Which cards the buyer has folded away, kept on this device so a page opens as they left it. */
const RetailFold = {
  KEY: 'vstore_fold_v1', _m: null,
  _all() { if (!this._m) this._m = RetailDevice.json(this.KEY, {}) || {}; return this._m; },
  shut(k, def) { const m = this._all(); return k in m ? !!m[k] : !!def; },
  set(k, shut) { const m = this._all(); m[k] = !!shut; RetailDevice.set(this.KEY, JSON.stringify(m)); },
};
