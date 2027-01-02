/* RemoteContent: content the app fetches from the live site instead of carrying in app.js, so it changes
   with a web deploy and never a store build (Carey, 1 Jan 2027). The build writes it to /content/ (buildContent
   in scripts/build.mjs): an index of what there is with each file's hash, and a file a region's question bank.
   The phone keeps what it has fetched (a cache: safe to lose, never synced or backed up) and asks again only
   when the index's hash for it has changed, so a region studied once works with no connection.
   Nothing here is personal: progress on a question is kept by its id, by whoever asks it. */
const RemoteContent = {
  INDEX_KEY: 'vinterest_content_index', FILE_PREFIX: 'vinterest_content_', INDEX_MS: 6 * 3600 * 1000,
  _url(p){ return (typeof Platform !== 'undefined' ? Platform.api('/content/' + p) : '/content/' + p); },
  async _get(p){ const r = await fetch(this._url(p), { cache: 'no-cache' }); if (!r.ok) throw new Error('content ' + r.status); return r.json(); },
  // What the site has, asked at most every INDEX_MS; the copy kept when there is no connection.
  async index(force){
    const kept = Cache.get(this.INDEX_KEY), now = Date.now();
    if (kept && !force && now - (kept.at || 0) < this.INDEX_MS) return kept.v;
    try { const v = await this._get('index.json'); Cache.set(this.INDEX_KEY, { at: now, v }); return v; }
    catch (e) { return kept ? kept.v : { regions: {} }; }
  },
  // The regions with a written bank: { name: { count, depths: [n at depth 1..5] } }.
  async regions(){ return (await this.index()).regions || {}; },
  // One region's questions, from the phone when its copy is the site's, else fetched and kept. Null when there is none to be had.
  async region(name){
    const meta = (await this.regions())[name]; const key = this.FILE_PREFIX + 'region_' + name, kept = Cache.get(key);
    if (!meta) return kept ? kept.qs : null;
    if (kept && kept.hash === meta.hash) return kept.qs;
    try { const qs = await this._get(meta.file); if (!Array.isArray(qs)) throw new Error('shape'); Cache.set(key, { hash: meta.hash, qs }); return qs; }
    catch (e) { return kept ? kept.qs : null; }
  },
};
try { window.RemoteContent = RemoteContent; } catch (e) {}
