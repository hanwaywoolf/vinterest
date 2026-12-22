/* Ginterest's server side (docs/ginterest.md "The shared catalogue"): the Worker's POST /gin-api. Every Claude call
   goes through it, on prompts the server holds, and a gin one scan identifies with high confidence joins everyone's
   catalogue there. The shared gins and the barcodes tied to gins are fetched when the app opens and kept on the device
   (`gin_shared_v1`), so the catalogue works offline and opens at once. */
const GinCloud = (() => {
  const KEY = 'gin_shared_v1';
  let shared = GinDevice.json(KEY, null) || { gins: [], barcodes: {}, at: 0 };
  const subs = new Set();

  async function call(body) {
    let r;
    try { r = await fetch('/gin-api', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); }
    catch (e) { throw new Error("Couldn't reach Ginterest. Check your connection and try again."); }
    let j = null; try { j = await r.json(); } catch (e) {}
    if (!r.ok) throw new Error((j && j.error) || `Ginterest couldn't answer just now (${r.status}).`);
    return j || {};
  }
  /* A gin from the server, checked again before it is shown or kept (GinScan.clean is the same rule as the server's). */
  const fix = (g) => (g && g.id && !/^x-/.test(g.id) && GinCatalogue.shipped(g.id)) || GinScan.clean(g);

  return {
    gins: () => shared.gins,
    /* The gin everyone's scans have tied to a barcode, or null. */
    knownBarcode: (code) => shared.barcodes[code] || null,
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    /* The shared catalogue: fetched at most every 10 minutes; a failure keeps what the device has. */
    async sync(force) {
      if (!force && Date.now() - shared.at < 10 * 60 * 1000) return;
      try {
        const j = await call({ op: 'catalogue' });
        shared = { gins: (Array.isArray(j.gins) ? j.gins : []).slice(0, 2000).map((g) => GinScan.clean(g)), barcodes: j.barcodes && typeof j.barcodes === 'object' ? j.barcodes : {}, at: Date.now() };
        GinDevice.set(KEY, JSON.stringify(shared));
        subs.forEach((f) => f());
      } catch (e) { /* offline or not deployed: the device's copy stands */ }
    },
    async label(image) { const j = await call({ op: 'label', image }); if (j.shared) this.sync(true); return { ...j, gin: fix(j.gin) }; },
    async shelf(image) { const j = await call({ op: 'shelf', image }); if ((j.items || []).some((it) => it.shared)) this.sync(true); return { items: (j.items || []).map((it) => ({ ...it, gin: fix(it.gin) })), unread: j.unread || 0 }; },
    async menu(image) { const j = await call({ op: 'menu', image }); return (j.items || []).map((it) => ({ ...it, gin: fix(it.gin) })); },
    async search(query) { const j = await call({ op: 'search', query }); return { ...j, gin: fix(j.gin) }; },
    async barcode(code) { const j = await call({ op: 'barcode', code }); if (!j.gin) return null; if (j.shared) this.sync(true); const gin = fix(j.gin); if (j.image && !gin.image) gin.image = j.image; return { ...j, gin }; },
  };
})();
