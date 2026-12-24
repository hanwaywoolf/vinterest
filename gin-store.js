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

const GinDevice = (() => {
  let real = null; try { real = window.localStorage; real.getItem('gin_x'); } catch (e) { real = null; }
  const mem = new Map();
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
