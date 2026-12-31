/* Vinterest — Signature: the app's look once "Dark" is chosen (Carey, 20 Dec 2026: "the wine app
   built just for you", made visible). Each drinker's taste has a colour: a field of colour worked
   out from the wines they choose, drawn behind every screen (SignatureStage in pwa-signature.jsx),
   and the first thing they see on coming back (HelloScreen). No Claude call, nothing fetched.

   It also owns the three rules that carry the look to every screen at once, applied by `_h`
   (pwa-textsize.js) to each element as it is made, while `active` is on (set by pwa-app.jsx, and by the
   website's demos in site/demo/demos.jsx; Teams, Agency and Store never take it):
   - heavy type becomes thin: a weight of 600 or more is 200 from 22px, 500 under it;
   - boxes are square: every corner radius goes, except on something round (as wide as tall);
   - a filled crimson control with white text becomes white with dark text.
   The light stage (Paper white) keeps the look it had. */
const Signature = {
  active: false, light: false,
  INK: '#14080B',   // text on a white control
  BG: '#070405',    // the stage's black

  /* The four colours of a signature by the wine type they choose most: the field, its edge, the
     flare and a second note. */
  PALETTE: {
    red:       { a: '#D11C40', b: '#6A2382', c: '#F7AE3F', d: '#FF7C9A' },
    white:     { a: '#E2B93B', b: '#3FA37A', c: '#FFF0A8', d: '#F28B4A' },
    rose:      { a: '#FF7C9A', b: '#C2183A', c: '#FFD0A8', d: '#B06AD9' },
    sparkling: { a: '#3E7BE0', b: '#6A2382', c: '#9FE3F5', d: '#E2B93B' },
    orange:    { a: '#E8854A', b: '#A3312C', c: '#F7D06A', d: '#C2183A' },
    dessert:   { a: '#D9A441', b: '#A8521E', c: '#FFE7A0', d: '#C2183A' },
    fortified: { a: '#8A3A2B', b: '#4A1A5C', c: '#E0924A', d: '#C2183A' },
  },
  SECOND_FROM: 0.2,   // a second wine type colours the fourth note from this share of their bottles
  HELLO_MIN: 3,       // rated wines before there is a taste to say hello with
  HELLO_GAP_DAYS: 3,  // days away before the hello plays again
  OPEN_KEY: 'vinterest_last_open',   // when the app was last opened on this phone (never synced or backed up)

  _mean(xs){ xs = xs.filter(x => typeof x === 'number'); return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null; },
  _types(ws){ const c = {}; ws.forEach(w => { const t = WineDNA._t(w.type); if (this.PALETTE[t]) c[t] = (c[t] || 0) + 1; });
    return Object.entries(c).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])); },

  /* Their signature: the palette of the type they choose most, the fourth note taken from a second
     type they drink a fair share of, and how strongly each colour shows from the style of those
     wines (body deepens the field, tannins the edge, acidity the flare). Someone with no wines
     gets the red palette at its middle. */
  colours(wines){
    const all = (wines || (typeof WineHistory !== 'undefined' ? WineHistory.getAll() : [])).filter(w => WineDNA.chosen(w));
    const types = this._types(all), top = types[0] ? types[0][0] : 'red', P = this.PALETTE[top];
    const second = types[1] && types[1][1] / all.length >= this.SECOND_FROM ? types[1][0] : null;
    const mine = all.filter(w => WineDNA._t(w.type) === top), ax = k => this._mean(mine.map(w => WineDNA.axisValue(w, k)));
    const body = ax('body'), tan = ax('tannins'), acid = ax('acidity');
    const lvl = (v, lo, hi) => Math.round((lo + (hi - lo) * (v == null ? 0.55 : v)) * 100) / 100;
    return { type: top, a: P.a, b: P.b, c: P.c, d: second ? this.PALETTE[second].a : P.d,
      depth: lvl(body, 0.62, 0.95), edge: lvl(tan, 0.45, 0.9), flare: lvl(acid, 0.3, 0.85) };
  },
  /* One wine type's signature, for WineDNA's portrait of that type: its palette, shown as strongly
     as that type's own style (`avg`: body, tannins, acidity from 0 to 1). */
  ofType(type, avg){
    const P = this.PALETTE[type] || this.PALETTE.red, a = avg || {};
    const lvl = (v, lo, hi) => Math.round((lo + (hi - lo) * (typeof v === 'number' ? v : 0.55)) * 100) / 100;
    return { type, a: P.a, b: P.b, c: P.c, d: P.d, depth: lvl(a.body, 0.7, 1), edge: lvl(a.tannins != null ? a.tannins : a.texture, 0.5, 0.95), flare: lvl(a.acidity, 0.35, 0.95) };
  },
  _cache: null,
  /* The same, kept until their wines change (the stage is drawn on every screen). */
  mine(){
    const all = typeof WineHistory !== 'undefined' ? WineHistory.getAll() : [], key = WineDNA.signature(all);
    if (!this._cache || this._cache.key !== key) this._cache = { key, v: this.colours(all) };
    return this._cache.v;
  },
  rgba(hex, a){ const n = parseInt(String(hex).slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; },
  /* The stage as one CSS background: four soft fields, laid where they sit on every screen. */
  css(s){
    return [`radial-gradient(62% 46% at 18% 14%, ${this.rgba(s.a, s.depth)} 0%, ${this.rgba(s.a, 0)} 100%)`,
      `radial-gradient(52% 40% at 92% 52%, ${this.rgba(s.b, s.edge)} 0%, ${this.rgba(s.b, 0)} 100%)`,
      `radial-gradient(36% 26% at 90% 4%, ${this.rgba(s.c, s.flare)} 0%, ${this.rgba(s.c, 0)} 100%)`,
      `radial-gradient(30% 24% at 2% 62%, ${this.rgba(s.d, 0.4)} 0%, ${this.rgba(s.d, 0)} 100%)`].join(',');
  },

  /* The four fields of css(s) drawn on a canvas, with the grain laid into them and the whole fading out from 46% down. */
  paint(x, w, h, s){
    x.clearRect(0, 0, w, h);
    [[30, 24, 2, 62, s.d, 0.4], [36, 26, 90, 4, s.c, s.flare], [52, 40, 92, 52, s.b, s.edge], [62, 46, 18, 14, s.a, s.depth]].forEach(([rx, ry, cx, cy, hex, a]) => {
      const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, this.rgba(hex, a)); g.addColorStop(1, this.rgba(hex, 0));
      x.save(); x.translate(w * cx / 100, h * cy / 100); x.scale(w * rx / 100, h * ry / 100); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore();
    });
    const im = x.getImageData(0, 0, w, h), d = im.data; let r = 1;
    for (let y = 0, i = 0; y < h; y++) { const t = y / h, fade = t < 0.46 ? 1 : (1 - t) / 0.54;
      for (let k = 0; k < w; k++, i += 4) { r = (r * 16807) % 2147483647; const g = 0.018 + 0.022 * ((r & 255) + ((r >> 8) & 255)) / 255, /* a fine grain, only enough to keep the colours from banding */ a = d[i + 3] / 255, A = a + g * (1 - a);
        for (let q = 0; q < 3; q++) d[i + q] = Math.min(255, (d[i + q] * a * (1 + g) + 255 * g * (1 - a)) / A); // white grain, thinnest over the colour
        d[i + 3] = 255 * A * fade; } }
    x.putImageData(im, 0, 0);
  },

  /* The look's three rules for one element's style (see the head of this file). Returns the same
     object when nothing changes. */
  restyle(st){
    let o = null; const set = (k, v) => { (o || (o = { ...st }))[k] = v; };
    const w = typeof st.fontWeight === 'number' ? st.fontWeight : parseInt(st.fontWeight, 10);
    if (w >= 600){
      const fs = typeof st.fontSize === 'number' ? st.fontSize : parseFloat(st.fontSize) || 0;
      set('fontWeight', fs >= 22 ? 200 : 500);
      if (fs >= 26 && st.letterSpacing == null) set('letterSpacing', '-0.03em');
    }
    const r = st.borderRadius;
    if (typeof r === 'number' ? r > 0 && !(typeof st.width === 'number' && st.width === st.height && r >= st.width / 2 - 1) : (typeof r === 'string' && /\d/.test(r) && !/%/.test(r))) set('borderRadius', 0);
    // A filled control becomes a hairline: no solid blocks on the stage (Carey, 20 Dec 2026).
    // On Paper white the hairline is crimson, its text crimson, and a white fill is just paper.
    if (this.light){
      if (st.background === C.cr && /^(#fff|#ffffff|white)$/i.test(String(st.color || ''))){ set('background', 'transparent'); set('color', C.cr); if (!st.border || st.border === 'none') set('border', `1px solid ${C.cr}`); if (st.boxShadow) set('boxShadow', 'none'); }
    }
    else if (st.background === C.cr && /^(#fff|#ffffff|white)$/i.test(String(st.color || ''))){ set('background', 'transparent'); if (!st.border) set('border', '1px solid rgba(255,255,255,0.85)'); if (st.boxShadow) set('boxShadow', 'none'); }
    // A white fill (a chosen chip, a white button) is a hairline too, its text white.
    // A white shape with no text or padding of its own (a progress bar's fill) is a drawing, not a control: it stays filled.
    else if (!this.light && (st.color || st.padding != null) && /^(#fff|#ffffff|white)$/i.test(String(st.background || ''))){ set('background', 'transparent'); set('color', '#fff'); if (!st.border || /solid\s+(#fff|#ffffff|white)/i.test(String(st.border))) set('border', '1px solid rgba(255,255,255,0.85)'); if (st.boxShadow) set('boxShadow', 'none'); }
    return o || st;
  },

  /* What the hello says: their taste in the type they choose most, one warm line, and three
     figures to be glad of. Only praise and progress: nothing owed, nothing low. Null until they
     have HELLO_MIN rated wines. */
  hello(wines){
    const all = (wines || WineHistory.getAll()).filter(w => WineDNA.chosen(w)), rated = all.filter(w => w.rating > 0);
    if (rated.length < this.HELLO_MIN) return null;
    const types = this._types(all), top = types[0] ? types[0][0] : 'red';
    const label = typeof ContentEngine !== 'undefined' && ContentEngine._typeLabel ? ContentEngine._typeLabel(top) : top;
    let title = null; try { title = WineDNA.profile(top, all, label).personality; } catch (e) {}
    const best = [...rated].sort((x, y) => y.rating - x.rating)[0];
    const avg = Math.round(rated.reduce((s, w) => s + w.rating, 0) / rated.length);
    const loved = rated.filter(w => w.rating >= 90).length;
    const g = {}; rated.filter(w => w.rating >= avg).forEach(w => { const n = (w.grapes || [])[0] && WineDNA.grape(w.grapes[0]); if (n) g[n] = (g[n] || 0) + 1; });
    const grape = Object.entries(g).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))[0];
    const countries = new Set(all.map(w => String(w.country || '').trim()).filter(Boolean)).size;
    const line = [`${all.length} bottle${all.length === 1 ? '' : 's'} in${loved ? `, ${loved} of them rated Outstanding or better` : ''}.`,
      grape && grape[1] >= 2 ? `${grape[0]} still has your heart.` : null].filter(Boolean).join(' ');
    const figures = [{ n: best.rating, label: 'Your best bottle yet' }, { n: avg, label: 'Your usual rating' },
      countries >= 2 ? { n: countries, label: 'Countries so far' } : { n: all.length, label: all.length === 1 ? 'Bottle so far' : 'Bottles so far' }];
    return { type: top, label, title: title || 'Your taste', line, figures };
  },
  /* Whether the hello plays now: on opening the app, or coming back to it still open in the background
     (`resumed`: a phone keeps an app for days without restarting it), after HELLO_GAP_DAYS away (or when the link asks
     for it with ?hello=1, to look at it), once there's a taste to show. Tests turn it off
     (window.VINTEREST_HELLO = 'off', helpers.stubNetwork) unless they pass { hello: 'real' }. */
  /* The first open of a release that redraws the app (WELCOME) plays it for everyone who already had the app, whatever
     they've rated and however lately they were here (Carey, 30 Dec 2026), then never again for that release. Someone new
     has onboarding instead (Settings.setOnboarded marks it seen). With too few ratings to have a taste to show, the same
     screen says what's new about the look (`welcome`). Which release was seen is this phone's own. */
  WELCOME: '2.0.0', WELCOME_KEY: 'vinterest_welcome_seen',
  welcomeDue(){ return !(typeof window !== 'undefined' && window.VINTEREST_HELLO === 'off') && Settings.onboarded() && Store.get(this.WELCOME_KEY) !== this.WELCOME; },
  markWelcomed(){ Store.set(this.WELCOME_KEY, this.WELCOME); },
  welcome(wines){
    const all = (wines || WineHistory.getAll()).filter(w => WineDNA.chosen(w)), rated = all.filter(w => w.rating > 0), need = this.HELLO_MIN - rated.length;
    const countries = new Set(all.map(w => String(w.country || '').trim()).filter(Boolean)).size, one = (n, a, b) => ({ n, label: n === 1 ? a : b });
    return { cap: 'A new look', title: 'All new & all yours',
      line: 'Every screen redrawn, in colours taken from the wines you choose.' + (all.length ? ` Rate ${need} more and yours take over.` : ''),
      figures: [...(all.length ? [one(all.length, 'Bottle so far', 'Bottles so far')] : []), ...(rated.length ? [one(rated.length, 'Rating so far', 'Ratings so far')] : []), ...(countries ? [one(countries, 'Country so far', 'Countries so far')] : [])] };
  },
  /* What the hello shows: their taste, or on a new release's first open the welcome when there isn't one yet. */
  helloFacts(){ return this.hello() || (this.welcomeDue() ? this.welcome() : null); },
  helloDue(now = Date.now(), resumed = false){
    if (typeof window !== 'undefined' && window.VINTEREST_HELLO === 'off') return false;
    let asked = false; if (!resumed) try { asked = /[?&]hello=1\b/.test(window.location.search); } catch (e) {}
    const last = Number(Store.get(this.OPEN_KEY)) || 0;
    if (this.welcomeDue()) return true;
    return (asked || (last > 0 && now - last >= this.HELLO_GAP_DAYS * 86400000)) && !!this.hello();
  },
  noteOpen(now = Date.now()){ Store.set(this.OPEN_KEY, String(now)); },
};
