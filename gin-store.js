/* Ginterest: where it keeps its data (docs/ginterest.md).

   Ginterest is served from the same origin as the consumer app, /team/, /agency/ and /store/, but it carries none of their
   code: GIN_ALL in scripts/app-sources.mjs is pwa-platform.js and claude-bridge.js, then Ginterest's own files. So it
   has its own loaders for the build's inlined data, and its own way to the device, GinDevice, under Ginterest's own
   keys (`gin_*`), so a consumer's wines or a restaurant at /team/ are never read or touched. */

/* data/*.json and prompts/*.txt are inlined into the bundle as __VINTEREST_ASSETS__ (scripts/build.mjs), so these stay
   synchronous with no network request. The build fails on a path it can't resolve. */
function _loadTextSync(path){
  if(!Object.prototype.hasOwnProperty.call(__VINTEREST_ASSETS__,path)) throw new Error('[Ginterest] '+path+' was not inlined at build time');
  return __VINTEREST_ASSETS__[path];
}
function _loadJSON(path){ return JSON.parse(_loadTextSync(path)); }

/* The device. Never throws; `set` says whether the write was kept. A browser that blocks storage gets a memory copy
   for the visit, so the app still works and simply forgets on close. */
/* The web app or the phone app (docs/ginterest-store.md). The same gin.js runs in both. In the Capacitor app the page is
   bundled inside the app, so there is no server behind it: the Worker's /gin-api is called on the live site instead. */
const GinPlatform = {
  ORIGIN: 'https://gintrest.com',
  native() { try { const c = window.Capacitor; return !!(c && typeof c.isNativePlatform === 'function' && c.isNativePlatform()); } catch (e) { return false; } },
  name() { try { return this.native() ? window.Capacitor.getPlatform() : 'web'; } catch (e) { return 'web'; } },
  /* A test names its own origin (window.GIN_API_ORIGIN, '' for the page's). */
  api(path) { return this.native() ? (typeof window.GIN_API_ORIGIN === 'string' ? window.GIN_API_ORIGIN : this.ORIGIN) + path : path; },
  /* The phone's status bar matches the app's dark top (Android's default is a white strip). */
  statusBar() { if (!this.native()) return; const SB = (window.VinterestNative || {}).StatusBar; if (!SB) return; try { SB.setStyle({ style: 'DARK' }); } catch (e) {} try { SB.setBackgroundColor({ color: '#0a0f0e' }); } catch (e) {} },
};

/* The website's demo (docs/ginterest.md "The website"): the real app, opened with ?demo=… inside the phones on
   ginterest.app. It keeps everything in memory, never touching what is saved on the device (the site and the app share
   an address, so a demo that wrote to storage would write over a real shelf), and never calls the server. It starts
   as a sample drinker: eight bottles, seven rated. `new` is someone who has just opened it. */
const GIN_DEMO = (() => { try { return new URLSearchParams(window.location.search).get('demo') || null; } catch (e) { return null; } })();
const GIN_DEMO_STATE = (() => {
  const shelf = ['hendricks', 'roku', 'tanqueray', 'gin-mare', 'sipsmith-sloe', 'monkey-47', 'four-pillars-bloody-shiraz', 'the-botanist'];
  const stars = { hendricks: 5, roku: 4.7, tanqueray: 1.8, 'gin-mare': 2.6, 'sipsmith-sloe': 2.2, 'monkey-47': 3.0, 'the-botanist': 4.6 }; // floral and green, so a striking bottle is a high match
  return { shelf: Object.fromEntries(shelf.map((id, i) => [id, { addedAt: 1000 + i, fill: [1, 0.7, 0.4, 0.9, 0.6, 1, 0.8, 0.5][i] }])), ratings: Object.fromEntries(Object.entries(stars).map(([id, s]) => [id, { stars: s, at: 1 }])), unlocked: true };
})();
const GinDevice = (() => {
  let real = null; try { real = window.localStorage; real.getItem('gin_x'); } catch (e) { real = null; }
  const mem = new Map();
  if (GIN_DEMO) { real = null; mem.set('gin_age_ok', '1'); mem.set('gin_country', 'GB'); if (GIN_DEMO !== 'new') { mem.set('gin_state_v1', JSON.stringify(GIN_DEMO_STATE)); mem.set('gin_dna_seen', '1'); } }
  return {
    get(k) { try { return real ? real.getItem(k) : (mem.has(k) ? mem.get(k) : null); } catch (e) { return null; } },
    set(k, v) { try { if (!real) { mem.set(k, String(v)); return true; } real.setItem(k, v); return true; } catch (e) { mem.set(k, String(v)); return false; } },
    remove(k) { try { if (real) real.removeItem(k); mem.delete(k); } catch (e) {} },
    json(k, def) { try { const j = JSON.parse(this.get(k) || 'null'); return j == null ? def : j; } catch (e) { return def; } },
  };
})();

/* Fills {{name}} in a prompt. Values are plain text: braces in them are left alone. */
function _ginFill(tpl, vars){ return tpl.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vars ? String(vars[k]) : m)); }

/* The build compiles JSX to _h (scripts/build.mjs). The consumer app's _h scales inline font sizes by the reader's text
   size (pwa-textsize.js); Ginterest sizes its text in gin/gin.css, so here it is plain React.createElement. */
function _h(){ return React.createElement.apply(React, arguments); }

/* Where the drinker is (docs/ginterest.md "Country"): they say so at the age check, it is never looked up from their
   address. It sets the legal age asked about and the shops a gin's page offers. `guess` is only what the picker starts
   on, from the phone's own language and time zone. */
const GinCountry = (() => {
  const KEY = 'gin_country', subs = new Set();
  const markets = () => (typeof GinGuide !== 'undefined' && GinGuide.markets) || [];
  const C = {
    markets, subscribe(f) { subs.add(f); return () => subs.delete(f); },
    code: () => GinDevice.get(KEY) || null,
    market: () => markets().find((m) => m.code === C.code()) || null,
    set(code) { if (code) GinDevice.set(KEY, String(code).slice(0, 5)); else GinDevice.remove(KEY); subs.forEach((f) => f()); },
    guess() {
      let region = '', zone = '';
      try { region = (new Intl.Locale(navigator.language).region || '').toUpperCase(); } catch (e) {}
      try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
      const byZone = /^Australia\//.test(zone) ? 'AU' : /^Pacific\/(Auckland|Chatham)/.test(zone) ? 'NZ' : zone === 'Europe/London' ? 'GB' : zone === 'Europe/Dublin' ? 'IE' : /^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Montreal)/.test(zone) ? 'CA' : '';
      const hit = [byZone, region].find((c) => c && markets().some((m) => m.code === c));
      return hit || 'OTHER';
    },
    /* The age to ask about: the country's, or null for "legal drinking age where you live". */
    age: (code) => { const m = markets().find((x) => x.code === code); return m ? m.age : null; },
    /* The shops to offer for a gin: the country's, else a plain web search. */
    shops() { const m = C.market(); return m && m.shops.length ? m.shops : GinGuide.shops; },
  };
  return C;
})();
