/* Ginterest's scanning (docs/ginterest.md "Scanning"): a bottle's label, a barcode, a bar's gin list, or a name typed in
   search. The reading is done by the Worker (GinCloud, /gin-api); this file cleans what comes back, reads barcodes live
   where the browser can, and shrinks photos before they are sent. */
const GinScan = (() => {
  const STYLES = Object.keys(GinGuide.styles), TONICS = Object.keys(GinGuide.tonics);
  const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
  const num = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };

  const SHAPES = ['classic', 'tall', 'apothecary', 'squat', 'shaker', 'flask', 'hex', 'ripple', 'jug'], PLAIN = { shape: 'classic', glass: '#e6ecea', label: '#efe9dd', cap: '#2a2a2a', ink: '#2a2a2a' };
  /* A bottle's look made safe to draw: a shape GinBottle has and six-digit colours, or null. */
  function bottle(b) {
    if (!b || typeof b !== 'object' || !SHAPES.includes(b.shape)) return null;
    const hex = (v) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : null), one = (v, list) => (list.includes(v) ? v : null), n15 = (v) => (Number.isInteger(v) && v >= 1 && v <= 5 ? v : null);
    const glass = hex(b.glass), label = hex(b.label), cap = hex(b.cap), ink = hex(b.ink);
    if (!glass || !label || !cap || !ink) return null;
    const out = { v: 2, shape: b.shape, glass, label, cap, ink };
    // What makes it this bottle and not any bottle: all optional, each kept only if it is one of the values drawn.
    const extra = { liquid: hex(b.liquid), accent: hex(b.accent), finish: one(b.finish, ['clear', 'tinted', 'opaque']), shoulders: one(b.shoulders, ['sloped', 'round', 'square']),
      labelShape: one(b.labelShape, ['rect', 'wide', 'tall', 'oval', 'round', 'diamond', 'band', 'shield', 'none']), stopper: one(b.stopper, ['screw', 'cork', 'wax']), tall: n15(b.tall), wide: n15(b.wide), neck: n15(b.neck) };
    Object.keys(extra).forEach((k) => { if (extra[k] != null) out[k] = extra[k]; });
    return out;
  }

  /* A gin from the server made safe to keep: every field typed and bounded, its id from its name (x-<name>). The
     server applies the same rule (ginClean in _worker.js); this is the device's own check. */
  const place = (p) => { if (!p || typeof p !== 'object' || p.lat == null || p.lng == null) return null; const name = clip(p.name, 60), lat = Number(p.lat), lng = Number(p.lng);
    return name.length >= 2 && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0) ? { name, lat, lng, ...(p.line ? { line: clip(p.line, 160) } : {}) } : null; };
  /* A profile on the eight directions of before (no berry, no green), moved to the ten from what the gin is made of. The
     server has the same rule (ginTen in _worker.js); it is a stopgap until the gin is read again. */
  function ten(profile, g) {
    const p = { ...(profile || {}) };
    if (p.berry != null && p.green != null) return p;
    const text = [g && g.name, g && g.style, ...((g && g.botanicals) || [])].join(' ').toLowerCase(), has = (re) => re.test(text), n = (k) => Number(p[k]) || 0;
    const berryish = has(/berr|sloe|rhubarb|cherry|grape|shiraz|pinot|currant|bramble|pink|ros[eé] gin/), tree = has(/apple|pear|quince|peach|apricot|mango|pineapple|melon|plum|passion/);
    const fruit = n('fruit');
    p.berry = berryish ? (tree ? Math.max(0, fruit - 1) : fruit) : 0;
    p.fruit = berryish ? (tree ? Math.max(1, fruit - 1) : Math.min(2, fruit)) : fruit;
    const cool = has(/cucumber|mint|\btea\b|sencha|gyokuro|fennel|shiso|bamboo|lemon balm|meadowsweet|\bdill\b|celery/), woody = has(/rosemary|thyme|\bsage\b|\bbay\b|basil|oregano|heather|myrtle/);
    p.green = cool ? Math.max(4, Math.min(8, n('herbal'))) : 1;
    if (cool && !woody) p.herbal = Math.max(2, n('herbal') - 3);
    if (has(/cucumber/)) p.savoury = Math.max(1, n('savoury') - 3);
    if (has(/\bfir\b|spruce|\bpine\b|hinoki/)) p.juniper = Math.min(10, n('juniper') + 1);
    return p;
  }
  function clean(o, fallback) {
    o = o && typeof o === 'object' ? o : {};
    const name = clip(o.name || fallback || 'Unknown gin', 80), sv = o.serve && typeof o.serve === 'object' ? o.serve : {};
    return {
      // A shared gin keeps the id it was first given, so correcting its name (the review screen) moves no one's shelf.
      id: /^x-[a-z0-9-]{1,80}$/.test(o.id || '') ? o.id : 'x-' + (GinMatch.fold(name).replace(/ /g, '-').slice(0, 80) || 'gin'), name, short: name.toUpperCase().slice(0, 14), custom: true,
      distillery: clip(o.distillery, 80), country: clip(String(o.country == null ? '' : o.country).replace(/\s*\(.*$/, '').split(',')[0], 40).trim(),
      style: STYLES.includes(o.style) ? o.style : 'Contemporary', abv: num(o.abv, 0, 79, 0) || null,
      botanicals: Array.isArray(o.botanicals) ? o.botanicals.slice(0, 16).map((b) => clip(b, 40).trim()).filter(Boolean).map((b) => b.charAt(0).toUpperCase() + b.slice(1)) : [],
      profile: ((pp) => Object.fromEntries(GIN_AXES.map((a) => [a.id, num(pp[a.id], 0, 10, 0)])))(ten(o.profile, { name, style: o.style, botanicals: o.botanicals })), sweet: num(o.sweet, 0, 10, 1), note: clip(o.note, 200),
      serve: { garnish: clip(sv.garnish || 'Lemon peel', 80), tonic: TONICS.includes(sv.tonic) ? sv.tonic : 'Indian', glass: clip(sv.glass || 'Copa', 30), ratio: clip(sv.ratio || '1 : 3', 40) },
      // Its own bottle as the server read it (shape and colours), or the plain one; `drawn` says which.
      bottle: bottle(o.bottle) || PLAIN, drawn: !!bottle(o.bottle),
      image: /^https:\/\//.test(o.image || '') ? o.image : null,
      // Where it is distilled, as the server read it: a named town and a real position, or nothing.
      ...(place(o.place) ? { place: place(o.place) } : {}),
    };
  }

  const S = {
    clean, bottle, ten,
    label: (image) => GinCloud.label(image),
    menu: (image) => GinCloud.menu(image),
    /* Several bottles in one photo: {items: [{gin, known, confidence, shared}], unread}. */
    shelf: (image) => GinCloud.shelf(image),
    byName: (query) => GinCloud.search(String(query).slice(0, 120)),
    /* A barcode: one this device learned, then everyone's (the shared barcodes), then the server (Open Food Facts and
       Claude). Null when nothing knows it. */
    async barcode(code) {
      code = String(code).replace(/\D/g, ''); if (!code) return null;
      const id = GinShelf.barcode(code) || GinCloud.knownBarcode(code), gin = id && GinCatalogue.get(id);
      if (gin) return { gin, known: true, source: GinShelf.barcode(code) ? 'your scans' : 'Ginterest', confidence: 95 };
      return GinCloud.barcode(code);
    },
    /* Live barcode reading on a <video>: the browser's own BarcodeDetector where there is one (Chrome on Android).
       Returns a stop function, or null where the browser can't read barcodes (the digits can be typed instead). */
    watch(video, onCode) {
      if (!('BarcodeDetector' in window)) return null;
      let stopped = false; const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
      const tick = async () => { if (stopped) return; try { const r = await det.detect(video); if (r.length) { onCode(r[0].rawValue); return; } } catch (e) {} setTimeout(tick, 250); };
      tick();
      return () => { stopped = true; };
    },
    /* An image as a JPEG data URL no longer than `max` on its longest side. */
    shrink(src, max = 1400, q = 0.85) {
      return new Promise((res) => { const img = new Image();
        img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', q)); };
        img.onerror = () => res(src); img.src = src; });
    },
  };
  return S;
})();
