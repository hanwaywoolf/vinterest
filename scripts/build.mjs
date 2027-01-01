// Builds dist/ — the deployable site. Run with `npm run build`.
//
// dist/app.js is, in order:
//   1. React 18 + ReactDOM (from node_modules, production build), exposed as window.React /
//      window.ReactDOM exactly like the old CDN <script> tags did.
//   2. __VINTEREST_ASSETS__: every data/*.json and prompts/*.txt file the app reads through
//      _loadJSON/_loadTextSync/_loadText, inlined as text so those loaders never touch the network.
//   3. The app sources from scripts/app-sources.mjs, JSX-transformed one by one and concatenated
//      into a single classic script, same as the hand-compiled bundle.js.
import * as esbuild from 'esbuild';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_SOURCES, STATIC_FILES, TEAM_ALL, SELLER_ALL, RETAIL_ALL, GIN_ALL } from './app-sources.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'dist');

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function git(...args) {
  try {
    return execFileSync('git', args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
}

// "1.3.0 (214 · 2ba108e)": package.json version, build number, commit. The build number is
// BUILD_NUMBER if set, otherwise the commit count on HEAD, which only goes up on main. A shallow
// clone can't count commits, so it falls back to the commit hash alone.
export function appVersion() {
  const { version } = JSON.parse(read('package.json'));
  const sha = (process.env.CF_PAGES_COMMIT_SHA || git('rev-parse', 'HEAD')).slice(0, 7);
  const shallow = git('rev-parse', '--is-shallow-repository') === 'true';
  const build = process.env.BUILD_NUMBER || (shallow ? '' : git('rev-list', '--count', 'HEAD'));
  const parts = [build, sha].filter(Boolean);
  return parts.length ? `${version} (${parts.join(' · ')})` : version;
}

// What a build is, for live updates (LiveUpdate in pwa-liveupdate.js): the store version it belongs to, its
// commit, and when that commit was made, which is how a phone knows a bundle on the site is newer than its own.
export function liveStamp() {
  const { version } = JSON.parse(read('package.json'));
  const sha = (process.env.CF_PAGES_COMMIT_SHA || git('rev-parse', 'HEAD')).slice(0, 10);
  return { id: `${version}-${sha}`, native: version, at: Number(git('log', '-1', '--format=%ct')) || 0 };
}

const LOADER_CALL = /\b_load(?:JSON|TextSync|Text)\(\s*([^)]*?)\s*\)/g;

// Every loader call must pass a string literal so the file can be inlined here. The loaders'
// own bodies pass their `path` parameter through, which is the one allowed exception.
export function collectAssetPaths(files) {
  const paths = new Set();
  for (const file of files) {
    const src = read(file);
    for (const m of src.matchAll(LOADER_CALL)) {
      const arg = m[1];
      if (arg === 'path') continue;
      const lit = /^(['"])([^'"]+)\1$/.exec(arg);
      if (!lit) throw new Error(`${file}: ${m[0]} — loader paths must be string literals so they can be inlined`);
      paths.add(lit[2]);
    }
  }
  return [...paths].sort();
}

export function inlineAssets(paths) {
  const assets = {};
  for (const p of paths) {
    if (!fs.existsSync(path.join(ROOT, p))) throw new Error(`Loader references ${p}, which does not exist`);
    const text = read(p);
    if (p.endsWith('.json')) JSON.parse(text); // fail the build, not the app, on malformed data
    assets[p] = text;
  }
  return assets;
}

async function buildVendor() {
  const result = await esbuild.build({
    stdin: {
      contents: [
        "import * as React from 'react';",
        "import * as ReactDOM from 'react-dom';",
        "import * as ReactDOMClient from 'react-dom/client';",
        'window.React = React;',
        // The old UMD build put createRoot on ReactDOM itself; the app calls ReactDOM.createRoot.
        'window.ReactDOM = Object.assign({}, ReactDOM, ReactDOMClient);',
        // The Capacitor bridge and the plugins the app uses (Platform, pwa-platform.js). On the web
        // they sit unused: Capacitor.isNativePlatform() is false.
        "import { Capacitor } from '@capacitor/core';",
        "import { Share } from '@capacitor/share';",
        "import { Filesystem } from '@capacitor/filesystem';",
        "import { TextZoom } from '@capacitor/text-zoom';",
        "import { StatusBar } from '@capacitor/status-bar';",
        "import { Purchases } from '@revenuecat/purchases-capacitor';",
        "import { PushNotifications } from '@capacitor/push-notifications';",
        "import { AppReview } from '@capawesome/capacitor-app-review';",
        "import { Haptics } from '@capacitor/haptics';",
        "import { CapacitorUpdater } from '@capgo/capacitor-updater';",
        'window.VinterestNative = { Capacitor, Share, Filesystem, TextZoom, StatusBar, Purchases, PushNotifications, AppReview, Haptics, CapacitorUpdater };',
      ].join('\n'),
      resolveDir: ROOT,
      sourcefile: 'vendor-react.js',
    },
    bundle: true,
    format: 'iife',
    minify: true,
    legalComments: 'none',
    define: { 'process.env.NODE_ENV': '"production"' },
    write: false,
  });
  return result.outputFiles[0].text;
}

// The Capacitor app has no server behind it: it calls the Worker on the live site (Platform.api).
// Push is built in only when the release build has what it needs (docs/push.md): VINTEREST_PUSH=1.
const PUSH_BUILT = JSON.stringify(process.env.VINTEREST_PUSH === '1');
const API_ORIGIN = JSON.stringify((process.env.VINTEREST_API_ORIGIN || 'https://vinterest.pages.dev').replace(/\/+$/, ''));

// Sign-in (pwa-account.js): the project URL and publishable key are public, and come from
// Cloudflare's build variables. Without both, the app is built without sign-in.
const SUPABASE_CONFIG = JSON.stringify(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY
  ? { url: process.env.SUPABASE_URL.replace(/\/+$/, ''), key: process.env.SUPABASE_PUBLISHABLE_KEY } : null);

export async function transformSource(file, version) {
  const { code } = await esbuild.transform(read(file), {
    loader: file.endsWith('.jsx') ? 'jsx' : 'js',
    jsx: 'transform', // classic JSX, against the global React
    jsxFactory: '_h', // React.createElement with the reader's text size (pwa-textsize.js)
    define: { __APP_VERSION__: JSON.stringify(version), __LIVE__: JSON.stringify(liveStamp()), __SUPABASE__: SUPABASE_CONFIG, __API_ORIGIN__: API_ORIGIN, __PUSH__: PUSH_BUILT },
    sourcefile: file,
    charset: 'utf8',
  });
  return code;
}

// Fonts ship with the app (dist/fonts/) instead of coming from Google Fonts: they work offline and
// inside a native wrapper, the tests see the real typeface, and no request goes to Google.
// Latin and latin-ext subsets of the weights the app uses, taken from @fontsource.
const FONTS = [
  ['poppins', ['200', '300', '400', '500', '600', '700', '800', '400-italic']],
  ['instrument-serif', ['400', '400-italic']],
];
const FONT_SUBSETS = /\/\* [a-z-]+-(latin|latin-ext)-\d+-(normal|italic) \*\/\n@font-face \{[\s\S]*?\n\}/g;
export function buildFonts(outDir = OUT) {
  const dir = path.join(outDir, 'fonts');
  fs.mkdirSync(dir, { recursive: true });
  const css = [];
  for (const [family, styles] of FONTS) {
    const pkg = path.join(ROOT, 'node_modules/@fontsource', family);
    for (const style of styles) {
      const blocks = fs.readFileSync(path.join(pkg, `${style}.css`), 'utf8').match(FONT_SUBSETS) || [];
      if (!blocks.length) throw new Error(`fonts: no latin faces in @fontsource/${family}/${style}.css`);
      for (const block of blocks) {
        const file = block.match(/url\(\.\/files\/([^)]+\.woff2)\)/)[1];
        fs.copyFileSync(path.join(pkg, 'files', file), path.join(dir, file));
        css.push(block.replace(/src: [^;]+;/, `src: url(${file}) format('woff2');`));
      }
    }
  }
  fs.writeFileSync(path.join(dir, 'fonts.css'), css.join('\n\n') + '\n');
}

function copyStatic(rel) {
  fs.cpSync(path.join(ROOT, rel), path.join(OUT, rel), { recursive: true });
}

// index.html is the source template. Strip the React CDN tags (React is in app.js now) and point
// the bundle script at app.js. Fails if the template has no bundle tag or still references the
// CDN or bundle.js afterwards, rather than shipping a page that loads the wrong thing.
function buildIndexHtml(appHash) {
  const BUNDLE_TAG = /<script src="(?:bundle|app)\.js(?:\?v=[^"]*)?"><\/script>/;
  let html = read('index.html');
  if (!BUNDLE_TAG.test(html)) throw new Error('index.html: no <script src="bundle.js"> tag to point at app.js');
  html = html
    .replace(/<!-- React \+ Babel -->\n/, '')
    .replace(/<script src="https:\/\/unpkg\.com\/react(?:-dom)?@[^"]+"[^>]*><\/script>\n/g, '')
    .replace(/<!-- Precompiled bundle[^\n]*-->\n/, '')
    .replace(BUNDLE_TAG, `<script src="app.js?v=${appHash}"></script>`)
    // Fonts from dist/fonts (buildFonts), not Google.
    .replace(/<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com"\/>\n/, '')
    .replace(/<link href="https:\/\/fonts\.googleapis\.com\/css2[^"]*" rel="stylesheet"\/>/,
      '<link rel="preload" href="fonts/poppins-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin/>\n' +
      '<link rel="preload" href="fonts/poppins-latin-600-normal.woff2" as="font" type="font/woff2" crossorigin/>\n' +
      '<link rel="stylesheet" href="fonts/fonts.css"/>');
  if (/unpkg\.com|bundle\.js/.test(html)) throw new Error('index.html: leftover CDN React or bundle.js reference');
  if (/fonts\.googleapis/.test(html)) throw new Error('index.html: fonts still load from Google');
  return html;
}

// dist/team/: the restaurant staff-training app (docs/business.md), from team/index.html, sharing the
// consumer app's sources (TEAM_ALL) and its fonts (../fonts).
async function buildTeam(version, vendor) {
  const dir = path.join(OUT, 'team');
  fs.mkdirSync(dir, { recursive: true });
  const assets = inlineAssets(collectAssetPaths(TEAM_ALL));
  const parts = [`/* Vinterest for teams ${version}. Generated by scripts/build.mjs, do not edit. */`, vendor,
    `const __VINTEREST_ASSETS__ = Object.freeze(${JSON.stringify(assets)});`];
  for (const file of TEAM_ALL) parts.push(`/* ---- ${file} ---- */\n${await transformSource(file, version)}`);
  const js = parts.join('\n');
  const hash = createHash('sha256').update(js).digest('hex').slice(0, 10);
  fs.writeFileSync(path.join(dir, 'team.js'), js);
  const html = read('team/index.html');
  if (!html.includes('team.js')) throw new Error('team/index.html: no team.js script tag');
  fs.writeFileSync(path.join(dir, 'index.html'), html.replace(/team\.js(\?v=[^"]*)?/, `team.js?v=${hash}`));
  return js;
}

// Vinterest Agency (dist/agency/, docs/seller.md): built the way Teams is, from SELLER_ALL, sharing the vendor bundle and fonts.
async function buildSeller(version, vendor) {
  const dir = path.join(OUT, 'agency'); // the product's name; the files inside keep the code's (seller.js)
  fs.mkdirSync(dir, { recursive: true });
  const assets = inlineAssets(collectAssetPaths(SELLER_ALL));
  // pdf-lib, for cutting an uploaded PDF into two-page files before it is read (seller-intake.js). Agency's bundle only.
  const pdf = (await esbuild.build({ stdin: { contents: "import { PDFDocument } from 'pdf-lib'; window.VinterestPDF = { PDFDocument };", resolveDir: ROOT, sourcefile: 'vendor-pdf.js' },
    bundle: true, format: 'iife', minify: true, legalComments: 'none', write: false })).outputFiles[0].text;
  const parts = [`/* Vinterest Agency ${version}. Generated by scripts/build.mjs, do not edit. */`, vendor, pdf,
    `const __VINTEREST_ASSETS__ = Object.freeze(${JSON.stringify(assets)});`];
  for (const file of SELLER_ALL) parts.push(`/* ---- ${file} ---- */\n${await transformSource(file, version)}`);
  const js = parts.join('\n');
  const hash = createHash('sha256').update(js).digest('hex').slice(0, 10);
  fs.writeFileSync(path.join(dir, 'seller.js'), js);
  const html = read('seller/index.html');
  if (!html.includes('seller.js')) throw new Error('seller/index.html: no seller.js script tag');
  fs.writeFileSync(path.join(dir, 'index.html'), html.replace(/seller\.js(\?v=[^"]*)?/, `seller.js?v=${hash}`));
  // The agency's logo (seller/brand/), beside the page.
  if (fs.existsSync(path.join(ROOT, 'seller/brand'))) fs.cpSync(path.join(ROOT, 'seller/brand'), path.join(dir, 'brand'), { recursive: true });
  // On a phone's home screen (docs/seller.md "On the home screen"): the manifest, its icons (npm run agency:icons), and
  // the build's version, which the page checks each time it comes back to the screen so it reloads onto a newer deploy.
  fs.copyFileSync(path.join(ROOT, 'seller/manifest.webmanifest'), path.join(dir, 'manifest.webmanifest'));
  fs.cpSync(path.join(ROOT, 'seller/icons'), path.join(dir, 'icons'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'version.json'), JSON.stringify({ v: hash, version }));
  return js;
}

// Vinterest Store (dist/store/, docs/store.md): built the way Agency is, from RETAIL_ALL, sharing the vendor bundle and fonts.
async function buildRetail(version, vendor) {
  const dir = path.join(OUT, 'store'); // the product's name; the files inside keep the code's (retail.js)
  fs.mkdirSync(dir, { recursive: true });
  const assets = inlineAssets(collectAssetPaths(RETAIL_ALL));
  const parts = [`/* Vinterest Store ${version}. Generated by scripts/build.mjs, do not edit. */`, vendor,
    `const __VINTEREST_ASSETS__ = Object.freeze(${JSON.stringify(assets)});`];
  for (const file of RETAIL_ALL) parts.push(`/* ---- ${file} ---- */\n${await transformSource(file, version)}`);
  const js = parts.join('\n');
  const hash = createHash('sha256').update(js).digest('hex').slice(0, 10);
  fs.writeFileSync(path.join(dir, 'retail.js'), js);
  const html = read('retail/index.html');
  if (!html.includes('retail.js')) throw new Error('retail/index.html: no retail.js script tag');
  fs.writeFileSync(path.join(dir, 'index.html'), html.replace(/retail\.js(\?v=[^"]*)?/, `retail.js?v=${hash}`));
  fs.writeFileSync(path.join(dir, 'version.json'), JSON.stringify({ v: hash, version }));
  return js;
}

// Ginterest's website (dist/ginterest/, docs/ginterest.md "The website"): one static page, served at the root of
// ginterest.app by the Worker. The wordmark is drawn from gin-logo.js, the same outlines the app uses.
function buildGinSite() {
  const src = path.join(ROOT, 'gin/site'), dir = path.join(OUT, 'ginterest');
  fs.cpSync(src, dir, { recursive: true });
  const L = JSON.parse(read('gin-logo.js').match(/const GIN_LOGO = (\{[\s\S]*?\});/)[1]);
  const logo = `<svg role="img" aria-label="Ginterest" viewBox="${L.viewBox}"><path fill="currentColor" fill-rule="evenodd" d="${L.letters}"/>${L.bubbles.map((b) => `<circle cx="${b.cx}" cy="${b.cy}" r="${b.r}" fill="${L.juniper}" opacity="${b.o}"/>`).join('')}</svg>`;
  const html = read('gin/site/index.html');
  if (!html.includes('{{logo}}')) throw new Error('gin/site/index.html: no {{logo}}');
  fs.writeFileSync(path.join(dir, 'index.html'), html.split('{{logo}}').join(logo));
}

// Ginterest (dist/gin/, docs/ginterest.md): from GIN_ALL, sharing the vendor bundle and fonts, with its own stylesheet and icon.
async function buildGin(version, vendor) {
  const dir = path.join(OUT, 'gin');
  fs.mkdirSync(dir, { recursive: true });
  const assets = inlineAssets(collectAssetPaths(GIN_ALL));
  const parts = [`/* Ginterest ${version}. Generated by scripts/build.mjs, do not edit. */`, vendor,
    `const __VINTEREST_ASSETS__ = Object.freeze(${JSON.stringify(assets)});`];
  for (const file of GIN_ALL) parts.push(`/* ---- ${file} ---- */\n${await transformSource(file, version)}`);
  const js = parts.join('\n');
  const hash = createHash('sha256').update(js).digest('hex').slice(0, 10);
  const css = read('gin/gin.css'), cssHash = createHash('sha256').update(css).digest('hex').slice(0, 10);
  fs.writeFileSync(path.join(dir, 'gin.js'), js);
  fs.writeFileSync(path.join(dir, 'gin.css'), css);
  fs.copyFileSync(path.join(ROOT, 'gin/icon.svg'), path.join(dir, 'icon.svg'));
  // On a phone's home screen (docs/ginterest.md "On the home screen"): the manifest and its icons (npm run gin:icons).
  fs.copyFileSync(path.join(ROOT, 'gin/manifest.webmanifest'), path.join(dir, 'manifest.webmanifest'));
  fs.cpSync(path.join(ROOT, 'gin/icons'), path.join(dir, 'icons'), { recursive: true });
  const html = read('gin/index.html');
  if (!html.includes('gin.js') || !html.includes('gin.css')) throw new Error('gin/index.html: no gin.js or gin.css tag');
  fs.writeFileSync(path.join(dir, 'index.html'), html.replace(/gin\.js(\?v=[^"]*)?/, `gin.js?v=${hash}`).replace(/gin\.css(\?v=[^"]*)?/, `gin.css?v=${cssHash}`));
  fs.writeFileSync(path.join(dir, 'version.json'), JSON.stringify({ v: hash, version }));
  return js;
}

// Content the apps fetch from the live site instead of carrying in app.js, so it changes with a web deploy and
// never a store build (RemoteContent in pwa-remote.js): each region's question bank as its own file, and an
// index saying what there is and each file's hash, which is how a phone knows its copy is out of date.
export function buildContent(outDir = OUT) {
  const slug = (n) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const dir = path.join(outDir, 'content', 'regions'); fs.mkdirSync(dir, { recursive: true });
  const file = path.join(ROOT, 'data/region-deep.json'), bank = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}, regions = {};
  Object.entries(bank).forEach(([name, qs]) => { if (!qs.length) return; const text = JSON.stringify(qs), id = slug(name);
    fs.writeFileSync(path.join(dir, id + '.json'), text);
    regions[name] = { file: `regions/${id}.json`, hash: createHash('sha256').update(text).digest('hex').slice(0, 12), count: qs.length, depths: [1, 2, 3, 4, 5].map((d) => qs.filter((q) => q.id[0] === String(d)).length) }; });
  fs.writeFileSync(path.join(outDir, 'content', 'index.json'), JSON.stringify({ regions }));
  return regions;
}

// The consumer app's web files as one zip, for phones to take without a store build (LiveUpdate): what the
// phone apps carry, so none of the other apps, the Worker or the site's own files. live/manifest.json says which
// build it is, the store version it is for, and the zip's sha256, which the phone checks before using it.
const LIVE_SKIP = new Set(['team', 'agency', 'agency-site', 'store', 'gin', 'content', 'live', '_worker.js', '_headers', '_redirects', 'sw.js', 'insights.html']);
export async function buildLive(outDir = OUT) {
  const { zipSync } = await import('fflate');
  const files = {}; const walk = (dir, rel) => fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => { if (!rel && LIVE_SKIP.has(e.name)) return;
    const full = path.join(dir, e.name), r = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) walk(full, r); else files[r] = [new Uint8Array(fs.readFileSync(full)), { mtime: new Date('2027-01-01T00:00:00Z') }]; });
  walk(outDir, '');
  const zip = Buffer.from(zipSync(files, { level: 9 })), stamp = liveStamp(), dir = path.join(outDir, 'live');
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, stamp.id + '.zip'), zip);
  const manifest = { ...stamp, file: `live/${stamp.id}.zip`, checksum: createHash('sha256').update(zip).digest('hex'), size: zip.length };
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest));
  return manifest;
}

async function build() {
  const version = appVersion();
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  const vendor = await buildVendor();
  const assets = inlineAssets(collectAssetPaths(APP_SOURCES));
  const parts = [
    `/* Vinterest ${version}. Generated by scripts/build.mjs, do not edit. */`,
    vendor,
    `const __VINTEREST_ASSETS__ = Object.freeze(${JSON.stringify(assets)});`,
  ];
  for (const file of APP_SOURCES) {
    parts.push(`/* ---- ${file} ---- */\n${await transformSource(file, version)}`);
  }
  const app = parts.join('\n');
  const appHash = createHash('sha256').update(app).digest('hex').slice(0, 10);
  fs.writeFileSync(path.join(OUT, 'app.js'), app);
  fs.writeFileSync(path.join(OUT, 'index.html'), buildIndexHtml(appHash));
  STATIC_FILES.forEach(copyStatic);
  buildFonts();
  buildContent();

  const team = await buildTeam(version, vendor);
  const seller = await buildSeller(version, vendor);
  const retail = await buildRetail(version, vendor);
  const gin = await buildGin(version, vendor);
  buildGinSite();

  // A branch's Cloudflare preview also carries the Vinterest Agency website at /agency-site/, so it can be looked at
  // before (or without) its own Pages project's preview: never on main, where the site has its own address.
  const branch = process.env.CF_PAGES_BRANCH;
  if (branch && branch !== 'main' && fs.existsSync(path.join(ROOT, 'site/agency/index.html'))) {
    try { const agency = await import('./site-agency.mjs'); await agency.build(); fs.cpSync(agency.OUT, path.join(OUT, 'agency-site'), { recursive: true }); fs.rmSync(path.join(OUT, 'agency-site/_worker.js'), { force: true }); }
    catch (err) { console.warn(`The Agency website's preview wasn't built: ${err.message || err}`); }
  }

  console.log(`Built dist/ — Vinterest ${version}`);
  console.log(`  app.js ${(app.length / 1024).toFixed(0)} KB, ${APP_SOURCES.length} sources, inlined: ${Object.keys(assets).join(', ')}`);
  console.log(`  team/team.js ${(team.length / 1024).toFixed(0)} KB, ${TEAM_ALL.length} sources`);
  console.log(`  agency/seller.js ${(seller.length / 1024).toFixed(0)} KB, ${SELLER_ALL.length} sources`);
  console.log(`  store/retail.js ${(retail.length / 1024).toFixed(0)} KB, ${RETAIL_ALL.length} sources`);
  console.log(`  gin/gin.js ${(gin.length / 1024).toFixed(0)} KB, ${GIN_ALL.length} sources`);
  const live = await buildLive();
  console.log(`  live/${live.id}.zip ${(live.size / 1024).toFixed(0)} KB`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  build().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  });
}
