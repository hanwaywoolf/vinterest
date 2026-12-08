/* Search by name: a bottle someone knows by name and hasn't had, found without a label or a photo
   (the camera screen's "Search by name", WineSearchScreen in pwa-screens-search.jsx).

   One Claude call (purpose wine_search, prompts/wine-search.txt) returns up to MAX real wines the
   words may mean, each read the way a label scan reads one (style figures, grapes and how sure we
   are of them, tasting notes, a shop price), so the match, the price and the story work on it
   unchanged. Nothing is invented to fill the list: an empty answer says the wine couldn't be found.
   Answers are kept for the visit (session cache), so going back to the list costs nothing.

   A bottle picked from the list opens on the scan screen's result as source 'search' (like an
   Explore suggestion): it isn't saved until they rate it or save it for later, and a search earns
   no scan XP, opens no grape or region and uses none of the free label scans. Those come from a
   scan or a rating. */
const WineSearch = {
  MAX: 5,
  MIN_CHARS: 3,
  YEARS_BACK: 15,           // the years offered when the query gave none: this year's back to this many
  KEY: 'vinterest_search_',  // + the query, folded; session cache

  // The query as the cache keys it: case, accents and spacing folded.
  _fold(q) { return String(q || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); },
  ready(q) { return this._fold(q).replace(/[^a-z0-9]/g, '').length >= this.MIN_CHARS; },
  // A year typed in the query ("Tignanello 2019"), else 0.
  yearOf(q) { const m = String(q || '').match(/\b(19[5-9]\d|20\d\d)\b/); const y = m ? +m[1] : 0; return y && y <= new Date().getFullYear() ? y : 0; },

  /* The years to pick from once a wine is chosen: the one typed or read first, then recent years.
     Sparkling and fortified wines are often non-vintage, so they also offer "NV" (0). */
  years(w, typed) {
    const now = new Date().getFullYear(), out = [];
    const add = (y) => { if (y && !out.includes(y)) out.push(y); };
    add(typed || (w && w.vintage) || 0);
    for (let y = now - 1; y >= now - this.YEARS_BACK; y--) add(y);
    return { years: out, nv: !!(w && /sparkling|fortified/.test(String(w.type || '').toLowerCase())) };
  },

  _clean(list) {
    const seen = new Set();
    return (Array.isArray(list) ? list : []).map((r) => {
      if (!r || !r.name) return null;
      const w = WineDNA.cleanWine({ ...r, alternative: '' });
      if (w.name && w.vintage) w.name = WineDNA.shownName(w);
      w.vintage = this.yearOf(String(r.vintage || '')) || 0;
      w.confidence = r.confidence === 'medium' ? 'medium' : 'high';
      if (!['known', 'typical'].includes(w.grapes_basis)) w.grapes_basis = 'typical';
      const k = this._fold([w.producer, w.name].join(' '));
      if (seen.has(k)) return null;
      seen.add(k);
      return w;
    }).filter(Boolean).slice(0, this.MAX);
  },

  /* The wines the words may mean, most likely first: [] when nothing real matches. Throws on a
     failed call (no connection, a refusal), with the Worker's words where it gave any. */
  async find(q) {
    const query = String(q || '').trim().slice(0, 120);
    if (!this.ready(query)) return [];
    const key = this.KEY + this._fold(query);
    const hit = Cache.get(key, null, { session: true });
    if (Array.isArray(hit)) return hit;
    const prompt = ContentEngine.fillTpl(_loadTextSync('prompts/wine-search.txt'), { query: query.replace(/["\u0000-\u001f]+/g, ' ') });
    const text = await window.claude.complete({ purpose: 'wine_search', messages: [{ role: 'user', content: prompt }] });
    let c = String(text || '').replace(/```json|```/g, '').trim();
    const a = c.indexOf('{'), b = c.lastIndexOf('}');
    let d;
    try { d = JSON.parse(a >= 0 && b > a ? c.slice(a, b + 1) : c); } catch (e) { throw new Error("We couldn't read the answer. Try again."); }
    const typed = this.yearOf(query);
    const out = this._clean(d && d.results).map((w) => ({ ...w, vintage: w.vintage || typed || 0 }));
    Cache.set(key, out, { session: true });
    return out;
  },

  // The last search, so Back from a bottle returns to its list (for the visit only).
  LAST: 'vinterest_search_last',
  last() { return Cache.get(this.LAST, null, { session: true }); },
  setLast(v) { Cache.set(this.LAST, v, { session: true }); },

  // Opens a picked wine on the scan screen's result, as a look rather than a scan (source 'search').
  open(w, vintage, nav) {
    // exact_year: the year picked (or none) is the bottle; a saved yearless entry doesn't stand in for it.
    const wine = { ...w, vintage: vintage || 0, confidence: 'high', exact_year: true };
    Handoff.openWine({ demo: false, source: 'search', wine });
    nav('identified');
  },
};
