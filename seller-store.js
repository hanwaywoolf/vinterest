/* Vinterest Agency: where the prototype keeps its data.

   Seller runs the Teams code over a prospect restaurant (its list, menu, cards and pairings, read through TeamData),
   and Teams keeps one restaurant per device in localStorage (`vbiz_*`). Seller is served from the same origin as
   /team/, so loading a prospect there would overwrite whatever restaurant that browser is training on. So Store is
   pointed at a memory-only area instead, as the website's demos are (site/demo/store.js): nothing is read from or
   written to the device. An agency's price file, stock and customers belong on the server behind a sign-in anyway
   (docs/seller.md), so this never becomes device storage. This file sits straight after pwa-store.js in SELLER_ALL. */
(() => {
  const area = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, key: (i) => Array.from(m.keys())[i] || null, get length() { return m.size; } }; };
  const local = area(), session = area();
  Store._area = (isSession) => (isSession ? session : local);
})();

/* The one thing Agency does keep on the device: the prospects a rep uploaded (seller-prospect.js), so a prospect loaded
   in is there the next time the page opens (Carey, 29 Nov 2026). Its own keys (`vagency_*`), reached only through
   this object, never through Store: Store stays in memory above, so the Teams restaurant on this browser is untouched.
   This is a stand-in for the agency's account on a server: it is this browser only, not shared with a colleague, and
   gone if the browser's site data is cleared. Never throws; `set` says whether the write was kept. */
const SellerDevice = (() => {
  let real = null; try { real = window.localStorage; real.getItem('vagency_x'); } catch (e) { real = null; }
  return {
    get(k) { try { return real ? real.getItem(k) : null; } catch (e) { return null; } },
    set(k, v) { try { if (!real) return false; real.setItem(k, v); return true; } catch (e) { return false; } },
    remove(k) { try { if (real) real.removeItem(k); } catch (e) {} },
  };
})();

/* Which sections of a page the rep has folded away, kept on this device so the Brief opens as they left it. */
const SellerFold = {
  KEY: 'vagency_fold_v1', _m: null,
  _all() { if (!this._m) { try { this._m = JSON.parse(SellerDevice.get(this.KEY) || '{}') || {}; } catch (e) { this._m = {}; } } return this._m; },
  shut(k, def) { const m = this._all(); return k in m ? !!m[k] : !!def; },
  set(k, shut) { const m = this._all(); m[k] = !!shut; SellerDevice.set(this.KEY, JSON.stringify(m)); },
};
