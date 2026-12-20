/* pwa-labelshot.js — the bottle's picture from the user's own label scan (Carey, 20 Dec 2026).

   A label scan's photo (only what was inside the camera's frame, ScanFlow.frameCrop) is looked at
   here before it is sent: the label is found in it (the paper is the brightest, least coloured
   surface), cropped, corrected (white balance from the paper's own colour, a lifted black point, a
   gentle contrast curve, a light sharpen) and kept small on this phone as the bottle's picture in
   the Signature heroes (SigBottle in pwa-signature.jsx). It is never synced, never in a backup and
   never sent anywhere beyond the scan itself, which is what the privacy notice says.

   The same look rates the shot as a side quest, as Blind Call does for the palate: "Label shot"
   out of 100 from six checks the phone can make with no call (found, fills the frame, straight,
   centred, sharp, lit), with one tip in words. It never blocks the scan or the match; a shot of
   GOOD (80) or more earns XP once per wine (`label_shot`), and "Retake the photo" replaces only the
   picture (no scan, no Claude call, nothing counted against free scans).

   A bottle with no photo of theirs (one found by name, from a list or a shelf, or scanned before
   this) can ask the Worker's /bottle-photo for a picture from the web (`web`): searched once per
   wine for every user and kept there, asked once per wine from this phone. */
const LabelShot = {
  KEY: 'vinterest_label_photos_v1',      // {key: {p: dataURL, r: rating, at}} on this phone only
  STATS_KEY: 'vinterest_label_shot_v1',  // {count, best, streak, xp: {key: 1}} on this phone only
  WEB_KEY: 'vinterest_bottle_web_v1',    // {key: url | 0} what /bottle-photo said, on this phone only
  KEEP: 150, PHOTO_W: 280, GOOD: 80, PENDING_MS: 15 * 60 * 1000, WORK_MAX: 520,
  pending: null,

  key(w) { return w ? String(w.name || '').toLowerCase().trim() + '|' + (w.vintage || 'nv') : ''; },
  _all() {
    const g = Store.gen(this.KEY);
    if (!this._cache || this._cacheGen !== g) { this._cache = Store.getJSON(this.KEY, {}) || {}; this._cacheGen = g; }
    return this._cache;
  },
  _entry(w) {
    const all = this._all();
    if (!w) return null;
    if (all[this.key(w)]) return all[this.key(w)];
    try { const e = WineHistory.find(w); if (e && all[this.key(e)]) return all[this.key(e)]; } catch (e) {}
    return null;
  },
  /* The picture to show for a wine: their own label, else one the web search found, else null.
     A scan still being confirmed shows the shot it was just taken from. */
  photoFor(w) {
    const e = this._entry(w); if (e && e.p) return e.p;
    if (this.pending && this._fresh() && this.pending.wine && this.key(this.pending.wine) === this.key(w)) return this.pending.p;
    const web = (Store.getJSON(this.WEB_KEY, {}) || {})[this.key(w)];
    return web || null;
  },
  own(w) { const e = this._entry(w); return !!(e && e.p); },
  ratingFor(w) {
    const e = this._entry(w); if (e && e.r) return e.r;
    if (this.pending && this._fresh() && this.pending.wine && this.key(this.pending.wine) === this.key(w)) return this.pending.r;
    return null;
  },
  _fresh() { return this.pending && Date.now() - this.pending.at < this.PENDING_MS; },
  stats() { return Store.getJSON(this.STATS_KEY, null) || { count: 0, best: 0, streak: 0, xp: {} }; },

  /* ── Looking at the photo ── */
  _small(src) {
    const s = Math.min(1, this.WORK_MAX / Math.max(src.width, src.height));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(src.width * s)); c.height = Math.max(1, Math.round(src.height * s));
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c;
  },
  _paper(c) {
    const { width: w, height: h } = c, d = c.getContext('2d').getImageData(0, 0, w, h).data;
    const L = new Float32Array(w * h), hist = new Array(256).fill(0);
    for (let i = 0; i < w * h; i++) {
      const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      const v = r * 0.3 + g * 0.59 + b * 0.11 - (mx - mn) * 0.5; L[i] = v; hist[Math.max(0, Math.min(255, v | 0))]++;
    }
    // Otsu: the lightness that best splits paper from glass, background and ink.
    let sum = 0, sumB = 0, wB = 0, best = 0, th = 128; for (let i = 0; i < 256; i++) sum += i * hist[i];
    for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = w * h - wB; if (!wF) break; sumB += t * hist[t];
      const between = wB * wF * (sumB / wB - (sum - sumB) / wF) ** 2; if (between > best) { best = between; th = t; } }
    return { L, th, w, h, d };
  },
  /* The longest run of lines that are mostly paper, a short gap (a row of big letters) bridged. */
  _run(n, frac, cut) {
    const on = []; for (let i = 0; i < n; i++) on.push(frac(i) > cut);
    const gap = Math.round(n * 0.06);
    for (let i = 0; i < n; i++) if (!on[i]) { let j = i; while (j < n && !on[j]) j++; if (i > 0 && j < n && j - i <= gap) for (let k = i; k < j; k++) on[k] = true; i = j; }
    let bs = 0, be = -1, s = -1;
    for (let i = 0; i <= n; i++) { const o = i < n && on[i]; if (o && s < 0) s = i; if (!o && s >= 0) { if (i - s > be - bs) { bs = s; be = i; } s = -1; } }
    return [bs, be];
  },
  find(c) {
    const P = this._paper(c), { L, th, w, h } = P;
    const [y0, y1] = this._run(h, (y) => { let k = 0; for (let x = 0; x < w; x++) if (L[y * w + x] > th) k++; return k / w; }, 0.4);
    const [x0, x1] = this._run(w, (x) => { let k = 0; for (let y = y0; y < y1; y++) if (L[y * w + x] > th) k++; return k / Math.max(1, y1 - y0); }, 0.4);
    const ins = 2, box = { x: x0 + ins, y: y0 + ins, w: x1 - x0 - ins * 2, h: y1 - y0 - ins * 2 };
    // How tilted the label is: where its top and bottom edges meet the paper at a quarter and three quarters across.
    // From inside the paper outwards, to where it stops (a gap of 3 lines ends it), so bright glass beyond isn't counted.
    const edge = (x, from, step) => { let last = null, miss = 0; for (let y = from; y >= 0 && y < h; y += step) { if (L[y * w + x] > th) { last = y; miss = 0; } else if (++miss > 3) break; } return last; };
    const xa = Math.round(box.x + box.w * 0.25), xb = Math.round(box.x + box.w * 0.75), m = Math.round(box.h * 0.12);
    const ang = [];
    const ta = edge(xa, box.y + m, -1), tb = edge(xb, box.y + m, -1);
    if (ta != null && tb != null) ang.push(Math.atan2(tb - ta, xb - xa));
    const by = box.y + box.h, ba = edge(xa, by - m, 1), bb = edge(xb, by - m, 1);
    if (ba != null && bb != null) ang.push(Math.atan2(bb - ba, xb - xa));
    const tilt = ang.length ? Math.abs(ang.reduce((a, b) => a + b, 0) / ang.length) * 180 / Math.PI : 0;
    return { box, tilt, P };
  },
  /* Six checks, each 0 to 1, and the shot's rating out of 100 with one tip. */
  rate(c, f) {
    const { box, tilt, P } = f, { L, th, w, h, d } = P;
    const area = Math.max(0, box.w) * Math.max(0, box.h) / (w * h), ar = box.h > 0 ? box.w / box.h : 0;
    const found = box.w > w * 0.15 && box.h > h * 0.15 && ar > 0.35 && ar < 2.8 ? 1 : 0;
    const clamp = (v) => Math.max(0, Math.min(1, v));
    const fill = clamp((area - 0.12) / 0.33);
    const cx = (box.x + box.w / 2) / w - 0.5, cy = (box.y + box.h / 2) / h - 0.5;
    const centre = clamp(1 - Math.hypot(cx, cy) / 0.3);
    const straight = clamp(1 - Math.max(0, tilt - 1.5) / 10);
    // Sharp: how much fine detail the label holds (the variance of a Laplacian of its lightness).
    let s1 = 0, s2 = 0, n = 0, bright = 0, clip = 0, lum = 0, cnt = 0;
    const X0 = Math.max(1, box.x), X1 = Math.min(w - 1, box.x + box.w), Y0 = Math.max(1, box.y), Y1 = Math.min(h - 1, box.y + box.h);
    for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) {
      const i = y * w + x, g = (k) => d[k * 4] * 0.3 + d[k * 4 + 1] * 0.59 + d[k * 4 + 2] * 0.11;
      const lap = 4 * g(i) - g(i - 1) - g(i + 1) - g(i - w) - g(i + w); s1 += lap; s2 += lap * lap; n++;
      const v = g(i); if (L[i] > th) { lum += v; cnt++; } if (v > 250) clip++; bright++;
    }
    const lapVar = n ? s2 / n - (s1 / n) ** 2 : 0;
    const sharp = clamp((Math.log10(Math.max(1, lapVar)) - 1.4) / 1.1);
    const paper = cnt ? lum / cnt : 0, glare = bright ? clip / bright : 0;
    const dark = clamp((paper - 95) / 85), lit = Math.min(dark, clamp(1 - (glare - 0.04) / 0.12));
    const parts = { found, fill, straight, centre, sharp, lit };
    const score = found ? Math.round(100 * (0.12 + 0.2 * fill + 0.2 * straight + 0.1 * centre + 0.23 * sharp + 0.15 * lit)) : Math.round(15 * sharp + 5);
    return { score, parts, tilt: Math.round(tilt), glare: glare > 0.04 && dark >= 0.6, tip: this.tip(parts, tilt, glare > 0.04 && dark >= 0.6) };
  },
  WORDS: { sharp: 'Sharp', straight: 'straight', fill: 'close up', centre: 'centred', lit: 'well lit' },
  tip(parts, tilt, glare) {
    if (!parts.found) return 'We couldn\'t find the label. Fill the frame with it, front on.';
    const order = ['sharp', 'straight', 'fill', 'lit', 'centre'];
    const good = order.filter((k) => parts[k] >= 0.85).slice(0, 2).map((k) => this.WORDS[k]);
    // The weakest check, light first on a tie: a dim shot also reads as soft.
    const pref = ['lit', 'straight', 'fill', 'sharp', 'centre'];
    const weak = order.filter((k) => parts[k] < 0.7).sort((a, b) => (parts[a] - parts[b]) || (pref.indexOf(a) - pref.indexOf(b)))[0];
    const fix = {
      sharp: 'a little soft: tap the label to focus and hold still',
      straight: `tilted about ${Math.round(tilt)}°: hold the phone level with the label`,
      fill: 'move closer so the label fills the frame',
      lit: glare ? 'a glare on the label: turn the bottle away from the light' : 'a touch dark: find more light, or tap the torch',
      centre: 'keep the label in the middle of the frame'
    }[weak];
    const cap = (t) => t.replace(/^./, (c) => c.toUpperCase());
    const lead = good.length ? cap(good.join(' and ')) + '.' : '';
    if (!fix) return (lead ? lead + ' ' : '') + 'A shot worth keeping.';
    return (lead ? lead + ' ' : '') + cap(fix) + '.';
  },
  /* The label cut out and made to look like the label: the paper a clean warm white, the ink near black. */
  correct(c, box) {
    const o = document.createElement('canvas'); o.width = Math.max(1, box.w); o.height = Math.max(1, box.h);
    const x = o.getContext('2d'); x.drawImage(c, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
    const id = x.getImageData(0, 0, o.width, o.height), d = id.data, n = d.length / 4;
    const lum = new Float32Array(n); for (let i = 0; i < n; i++) lum[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    const sorted = Array.from(lum).sort((a, b) => a - b), pct = (p) => sorted[Math.floor(p * (n - 1))];
    const paperCut = pct(0.6), lo = pct(0.02);
    let pr = 0, pg = 0, pb = 0, k = 0;
    for (let i = 0; i < n; i++) if (lum[i] >= paperCut) { pr += d[i * 4]; pg += d[i * 4 + 1]; pb += d[i * 4 + 2]; k++; }
    pr /= k || 1; pg /= k || 1; pb /= k || 1;
    const pl = (pr + pg + pb) / 3 || 1, lift = Math.min(1.35, 232 / pl), t = [pl * lift * 1.03, pl * lift, pl * lift * 0.95], sc = [t[0] / (pr || 1), t[1] / (pg || 1), t[2] / (pb || 1)];
    const black = lo * Math.min(...sc) * 0.85;
    const curve = (v) => { const u = Math.max(0, Math.min(1, (v - black) / (255 - black))); return 255 * (u < 0.5 ? u * u + u * 0.5 : 1 - ((1 - u) * (1 - u) + (1 - u) * 0.5)); };
    for (let i = 0; i < n; i++) for (let ch = 0; ch < 3; ch++) d[i * 4 + ch] = Math.min(255, curve(Math.min(255, d[i * 4 + ch] * sc[ch])));
    const src = new Uint8ClampedArray(d), W = o.width, H = o.height;
    for (let yy = 1; yy < H - 1; yy++) for (let xx = 1; xx < W - 1; xx++) for (let ch = 0; ch < 3; ch++) {
      let s = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += src[((yy + dy) * W + xx + dx) * 4 + ch];
      const i = (yy * W + xx) * 4 + ch; d[i] = src[i] + 0.5 * (src[i] - s / 9);
    }
    x.putImageData(id, 0, 0);
    return o;
  },
  /* Look at a shot: its rating and the corrected label as a small JPEG. Never throws. */
  look(src) {
    try {
      const c = this._small(src), f = this.find(c), r = this.rate(c, f);
      let p = null;
      if (r.parts.found) {
        const lab = this.correct(c, f.box), s = Math.min(1, this.PHOTO_W / lab.width);
        const o = document.createElement('canvas'); o.width = Math.round(lab.width * s); o.height = Math.round(lab.height * s);
        o.getContext('2d').drawImage(lab, 0, 0, o.width, o.height); p = o.toDataURL('image/jpeg', 0.8);
      }
      return { p, r };
    } catch (e) { return { p: null, r: null }; }
  },
  /* A label scan's photo, as it's taken: held until the scan is confirmed (keep). */
  take(src) { const l = this.look(src); this.pending = { p: l.p, r: l.r, at: Date.now(), wine: null }; return l.r; },
  /* The scan's wine is known (still to be confirmed): its heroes show the shot meanwhile. */
  hold(wine) { if (this._fresh()) this.pending.wine = wine; },
  /* The scan is confirmed and saved: the photo becomes the bottle's, unless the one kept already rates better. */
  keep(wine, opts) {
    if (!this._fresh() || !wine) return null;
    const { p, r } = this.pending; this.pending = null;
    return this._save(wine, p, r, false, opts && opts.defer);
  },
  /* "Retake the photo": only the picture changes, whatever the old one rated. */
  retake(wine, src) { const l = this.look(src); return this._save(wine, l.p, l.r, true); },
  _save(wine, p, r, replace, defer) {
    let saved = wine; try { saved = WineHistory.find(wine) || wine; } catch (e) {}
    const key = this.key(saved), all = { ...this._all() }, old = all[key];
    const st = this.stats(); st.xp = st.xp || {};
    if (r) { st.count = (st.count || 0) + 1; st.best = Math.max(st.best || 0, r.score); st.streak = r.score >= this.GOOD ? (st.streak || 0) + 1 : 0; }
    let xp = null;
    if (r && r.score >= this.GOOD && !st.xp[key]) {
      st.xp[key] = 1;
      try { const a = [{ type: 'label_shot', wineKey: key }]; xp = defer ? XPSystem.award(a) : XPSystem.awardAndToast(a); if (defer && xp) ScanFlow._deferred.push(...xp); } catch (e) {}
    }
    Store.setJSON(this.STATS_KEY, st);
    if (p && (replace || !old || !old.r || !r || r.score >= old.r.score)) {
      all[key] = { p, r, at: Date.now() };
      const keys = Object.keys(all).sort((a, b) => (all[b].at || 0) - (all[a].at || 0));
      for (const k of keys.slice(this.KEEP)) delete all[k];
      Store.setJSON(this.KEY, all);
    }
    return { r, xp, streak: st.streak };
  },

  /* ── A picture from the web, for a bottle with none of theirs ── */
  _asked: {},
  web(wine) {
    const key = this.key(wine);
    if (!wine || !wine.name || this.own(wine) || this._asked[key]) return Promise.resolve(null);
    try { if (typeof window !== 'undefined' && window.VINTEREST_BOTTLE_WEB === 'off') return Promise.resolve(null); } catch (e) {}
    const seen = Store.getJSON(this.WEB_KEY, {}) || {};
    if (key in seen) return Promise.resolve(seen[key] || null);
    this._asked[key] = true;
    const body = { wine: { producer: wine.producer || '', name: WineDNA.shownName(wine) || wine.name, vintage: wine.vintage || '', region: wine.region || '', country: wine.country || '', type: wine.type || '' } };
    return fetch(Platform.api('/bottle-photo'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j || j.pending) { delete this._asked[key]; return null; }
        const url = j.found && /^https:\/\//.test(j.image || '') ? j.image : 0;
        const next = { ...(Store.getJSON(this.WEB_KEY, {}) || {}), [key]: url };
        Store.setJSON(this.WEB_KEY, next);
        return url || null;
      })
      .catch(() => { delete this._asked[key]; return null; });
  }
};
