/* Ginterest's scanning (docs/ginterest.md "Scanning"): a bottle's label, a barcode, a bar's gin list, or a name typed in
   search. Claude is called through /claude with purposes gin_label, gin_menu and gin_search (prompts/gin-*.txt). Every
   answer is parsed defensively and cleaned before a screen shows it or the shelf keeps it. */
const GinScan = (() => {
  const SCHEMA = `{"name":string,"distillery":string,"country":string,"style":"London Dry"|"Contemporary"|"Plymouth"|"Old Tom"|"Navy Strength"|"Genever"|"Flavoured"|"Sloe","abv":number,"botanicals":string[],"profile":{${GIN_AXES.map((a) => `"${a.id}":0-10`).join(',')}},"sweet":0-10,"note":string,"serve":{"garnish":string,"tonic":"Indian"|"Light"|"Mediterranean"|"Elderflower"|"Aromatic"|"Half & half"|"Soda"|"Ginger ale"|"None","glass":string,"ratio":string}}`;
  const STYLES = Object.keys(GinGuide.styles), TONICS = Object.keys(GinGuide.tonics);
  const catalogue = () => GinCatalogue.all().map((g) => `${g.id}=${g.name}`).join('; ');

  const json = (raw) => { const m = String(raw).match(/\{[\s\S]*\}/); try { return JSON.parse(m ? m[0] : raw); } catch (e) { throw new Error("Couldn't read the answer. Try again, or search by name."); } };
  const split = (dataUrl) => { const m = /^data:(image\/[a-z0-9.+-]+);base64,(.*)$/i.exec(dataUrl) || []; return { media_type: m[1] || 'image/jpeg', data: m[2] || dataUrl.split(',')[1] || '' }; };
  const ask = (purpose, text, image) => window.claude.complete({ purpose, messages: [{ role: 'user', content: image ? [{ type: 'image', source: { type: 'base64', ...split(image) } }, { type: 'text', text }] : text }] });
  const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
  const num = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };

  /* A gin from Claude made safe to keep: every field typed and bounded, its id from its name (x-<name>). */
  function clean(o, fallback) {
    o = o || {};
    const name = clip(o.name || fallback || 'Unknown gin', 80);
    const profile = Object.fromEntries(GIN_AXES.map((a) => [a.id, num(o.profile && o.profile[a.id], 0, 10, 0)]));
    const sv = o.serve || {};
    return {
      id: 'x-' + GinMatch.fold(name).replace(/ /g, '-'), name, short: name.toUpperCase().slice(0, 14), custom: true,
      distillery: clip(o.distillery, 80), country: clip(o.country, 40),
      style: STYLES.includes(o.style) ? o.style : 'Contemporary', abv: num(o.abv, 0, 80, null) || null,
      botanicals: Array.isArray(o.botanicals) ? o.botanicals.slice(0, 16).map((b) => clip(b, 40)) : [],
      profile, sweet: num(o.sweet, 0, 10, 1), note: clip(o.note, 200),
      serve: { garnish: clip(sv.garnish || 'Lemon peel', 80), tonic: TONICS.includes(sv.tonic) ? sv.tonic : 'Indian', glass: clip(sv.glass || 'Copa', 30), ratio: clip(sv.ratio || '1 : 3', 40) },
      bottle: { shape: 'classic', glass: '#e6ecea', label: '#efe9dd', cap: '#2a2a2a', ink: '#2a2a2a' },
    };
  }

  /* {gin, known, confidence, barcode}: the catalogue's own gin when Claude named one, or found by its name. */
  function resolve(o) {
    const c = Number(o.confidence), confidence = Math.round(c <= 1 ? c * 100 : c || 0);
    const barcode = o.barcode ? String(o.barcode).replace(/\D/g, '') || null : null;
    let gin = o.matchId ? GinCatalogue.get(o.matchId) : null;
    if (!gin && o.gin && o.gin.name) { const m = GinMatch.findByName(`${o.gin.name} ${o.gin.distillery || ''}`, GinCatalogue.all()); if (m && m.score > 0.8) gin = m.gin; }
    return { gin: gin || clean(o.gin), known: !!gin, confidence, barcode };
  }

  const S = {
    clean,
    async label(image) { return resolve(json(await ask('gin_label', _ginFill(_loadTextSync('prompts/gin-label.txt'), { catalogue: catalogue(), schema: SCHEMA }), image))); },
    async byName(query) { return resolve(json(await ask('gin_search', _ginFill(_loadTextSync('prompts/gin-search.txt'), { catalogue: catalogue(), schema: SCHEMA, query: clip(query, 120).replace(/["\u0000-\u001f]+/g, ' ') })))); },
    /* A bar's gin list, in menu order: [{raw, price, gin, known}]. */
    async menu(image) {
      const o = json(await ask('gin_menu', _ginFill(_loadTextSync('prompts/gin-menu.txt'), { catalogue: catalogue(), schema: SCHEMA }), image));
      return (Array.isArray(o.items) ? o.items : []).slice(0, 40).map((it) => {
        let gin = it.matchId ? GinCatalogue.get(it.matchId) : null;
        if (!gin) { const m = GinMatch.findByName(it.raw || (it.gin && it.gin.name), GinCatalogue.all()); if (m && m.score > 0.75) gin = m.gin; }
        return { raw: clip(it.raw || (it.gin && it.gin.name), 120), price: it.price ? clip(it.price, 20) : null, gin: gin || clean(it.gin, it.raw), known: !!gin };
      });
    },

    /* A barcode: one learned from a confirmed scan, then Open Food Facts (a free, open product database), whose name
       is matched to the catalogue or else identified by name. Null when nothing knows it. */
    async barcode(code) {
      code = String(code).replace(/\D/g, ''); if (!code) return null;
      const learned = GinShelf.barcode(code);
      if (learned && GinCatalogue.get(learned)) return { gin: GinCatalogue.get(learned), known: true, source: 'your scans', confidence: 95 };
      let off = null;
      try { const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,brands,image_front_url`); if (r.ok) { const j = await r.json(); if (j.status === 1) off = j.product; } } catch (e) {}
      if (!off) return null;
      const name = [off.brands, off.product_name].filter(Boolean).join(' ');
      const image = /^https:\/\//.test(off.image_front_url || '') ? off.image_front_url : null;
      const m = GinMatch.findByName(name, GinCatalogue.all());
      if (m) return { gin: m.gin, known: true, source: 'Open Food Facts', confidence: 90, image };
      try { const r = await S.byName(name); if (image) r.gin.image = image; return { ...r, source: 'Open Food Facts', image }; } catch (e) { return null; }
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
