// Builds site-agency-dist/: the Vinterest Agency website (vinterest.agency), its own Cloudflare Pages project,
// separate from the consumer site (site/ -> site-dist/), the Teams site (site/teams/ -> site-teams-dist/) and the
// app (dist/). Run with `npm run site:agency:build`. Setup: docs/agency-site-setup.md.
//
//   site/agency/index.html      the page (a template: %%TOKENS%% are filled in below)
//   site/agency/site.css, site.js
//   site/agency/img/            the product's screens, retaken from the built app by `npm run site:agency:shots`
//                               (scripts/site-agency-shots.mjs), with their sizes in img/sizes.json
//   site/agency/demo/           the invented restaurant and portfolio the pictures are taken on, and its brief
//   site/agency/_worker.js      the form's route
//
// The product is the app at /agency/ (docs/seller.md; SELLER_ALL in scripts/app-sources.mjs). The site never shows
// that app's own prospect or portfolio, which are a real restaurant and a real agency's prices (Carey, 28 Nov
// 2026). Instead `buildApp` bundles the app's sources unchanged and puts three invented files where its three data
// files go: the portfolio (site/agency/demo/portfolio.json for data/seller-awsm.json), the prospect
// (demo/prospect.json for data/seller-prospect-eloise.json) and the brief (demo/brief.json for
// data/seller-brief-eloise-vinny.json). The result is written to site-agency-dist/app/, where the shots script
// opens it. So the pictures are the app's real screens, and a change to the app reaches them at the next
// `npm run site:agency:shots`. The build fails if a real name survives in that bundle.
//
// Settings (Cloudflare Pages build variables, all optional):
//   CF_ANALYTICS_TOKEN    Cloudflare Web Analytics token; without it no analytics script is added
//   SITE_ORIGIN           the site's public address (default https://vinterest.agency)
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { SELLER_ALL } from './app-sources.mjs';
import { appVersion, buildFonts, collectAssetPaths, inlineAssets, transformSource } from './build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'site/agency');
export const OUT = path.join(ROOT, 'site-agency-dist');
const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 10);
const readJSON = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

// The app's data files and what the site puts in their place.
const SWAP = {
  'data/seller-awsm.json': 'site/agency/demo/portfolio.json',
  'data/seller-charton.json': 'site/agency/demo/portfolio.json', // the second agency: the same invented portfolio, so the app offers no switch
  'data/seller-alliance.json': 'site/agency/demo/portfolio.json', // and the third
  'data/seller-prospect-eloise.json': 'site/agency/demo/prospect.json',
  'data/seller-brief-eloise-vinny.json': 'site/agency/demo/brief.json',
  'data/seller-positions.json': 'site/agency/demo/positions.json', // the real agencies' producers, classified: never in the public bundle
};
// Names that must not reach the public bundle: the prototype's real prospect and agency.
const REAL = /authentic wines|awsm|charton|alliance wine|eloise/i;
const EMPTY_VENUE = { venue: {}, wines: [], dishes: [], cocktails: [], staff: [], cards: {}, pairings: {} };

// The app, bundled for the site on the invented prospect and portfolio. Returns the script.
export async function buildApp() {
  const version = appVersion();
  const vendor = await esbuild.build({
    stdin: { contents: ["import * as React from 'react';", "import * as ReactDOM from 'react-dom';", "import * as ReactDOMClient from 'react-dom/client';",
      'window.React = React;', 'window.ReactDOM = Object.assign({}, ReactDOM, ReactDOMClient);'].join('\n'), resolveDir: ROOT, sourcefile: 'vendor-react.js' },
    bundle: true, format: 'iife', minify: true, legalComments: 'none', define: { 'process.env.NODE_ENV': '"production"' }, write: false,
  });
  const assets = inlineAssets(collectAssetPaths(SELLER_ALL));
  for (const [from, to] of Object.entries(SWAP)) {
    if (!(from in assets)) throw new Error(`site-agency: the app no longer reads ${from}; update SWAP in scripts/site-agency.mjs`);
    assets[from] = JSON.stringify(fs.existsSync(path.join(ROOT, to)) ? readJSON(to) : { venue: '', openings: {}, bottles: {} }); // the app parses each file's text
  }
  // The app shares the Teams modules' code, whose restaurants' files it never opens: they go in empty.
  for (const k of Object.keys(assets)) if (/^data\/team-/.test(k)) assets[k] = JSON.stringify(EMPTY_VENUE);
  const parts = [vendor.outputFiles[0].text, 'const React = window.React, ReactDOM = window.ReactDOM;', `const __VINTEREST_ASSETS__ = Object.freeze(${JSON.stringify(assets)});`];
  for (const file of SELLER_ALL) parts.push(`/* ---- ${file} ---- */\n${await transformSource(file, version)}`);
  let js = parts.join('\n');
  // The agency's logo is at an address the app writes itself; the site's is beside the page.
  if (!js.includes('/agency/brand/awsm.svg')) throw new Error('site-agency: the app no longer draws the agency logo from /agency/brand/awsm.svg; update scripts/site-agency.mjs');
  js = js.replaceAll('/agency/brand/awsm.svg', 'brand/copperline.svg').replaceAll('"/logo.png"', '"logo.png"');
  // What is left of the real names is keys and seed ids (the files above are already swapped): renamed throughout,
  // keys and the code that reads them alike, so nothing real is in what the site serves.
  js = js.replace(/eloise/g, 'thistle').replace(/Eloise/g, 'Thistle').replace(/seller-awsm/g, 'seller-portfolio').replace(/seller-charton/g, 'seller-portfolio-b').replace(/(['"])awsm\1/g, '$1portfolio$1').replace(/(['"])charton\1/g, '$1portfolio-b$1').replace(/seller-alliance/g, 'seller-portfolio-c').replace(/(['"])alliance\1/g, '$1portfolio-c$1').replace(/alliance\.svg/g, 'copperline.svg').replace(/charton-hobbs\.svg/g, 'copperline.svg');
  // The site's pictures and its written brief (demo/brief.json) are of eight bottles. The app's own shortlist takes
  // whatever fits, up to twelve, so here it stops at the eight the brief was written for.
  if (!/SHORT_MAX:\s*12,/.test(js)) throw new Error('site-agency: the app no longer sets SHORT_MAX to 12; update scripts/site-agency.mjs');
  js = js.replace(/SHORT_MAX:\s*12,/, 'SHORT_MAX: 8,');
  const min = await esbuild.transform(js, { minify: true, legalComments: 'none', charset: 'utf8' });
  const hit = REAL.exec(min.code);
  if (hit) throw new Error(`site-agency: "${hit[0]}" is in the site's bundle of the app (…${min.code.slice(Math.max(0, hit.index - 60), hit.index + 60)}…)`);
  return `/* Vinterest Agency website: the app on an invented restaurant and portfolio, from app ${version}. Generated by scripts/site-agency.mjs, do not edit. */\n${min.code}`;
}

function fill(html, vars) {
  return html.replace(/%%([A-Z_]+)%%/g, (m, k) => {
    if (!(k in vars)) throw new Error(`site-agency: unknown token ${m}`);
    return vars[k];
  });
}

export async function build(opt = {}) {
  const origin = (process.env.SITE_ORIGIN || 'https://vinterest.agency').replace(/\/+$/, '');
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'app'), { recursive: true });
  buildFonts(OUT);

  // The app on the invented data, for the shots script. Kept out of search; the page links to nothing in it.
  const app = await buildApp();
  fs.writeFileSync(path.join(OUT, 'app/seller.js'), app);
  fs.writeFileSync(path.join(OUT, 'app/index.html'), fs.readFileSync(path.join(SRC, 'demo/app.html'), 'utf8').replace('seller.js', `seller.js?v=${hash(app)}`));
  fs.cpSync(path.join(SRC, 'demo/brand'), path.join(OUT, 'app/brand'), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'logo.png'), path.join(OUT, 'app/logo.png'));

  const token = process.env.CF_ANALYTICS_TOKEN;
  const sizes = fs.existsSync(path.join(SRC, 'img/sizes.json')) ? JSON.parse(fs.readFileSync(path.join(SRC, 'img/sizes.json'), 'utf8')) : {};
  const css = fs.readFileSync(path.join(SRC, 'site.css'), 'utf8'), js = fs.readFileSync(path.join(SRC, 'site.js'), 'utf8');
  // opt.lenient: the shots script builds before the pictures exist.
  // A picture as the page writes it: its measured size (so nothing moves as it loads) and its half-size copy.
  const shot = (name) => { const s = sizes[name]; if (!s) { if (opt.lenient) return `src="img/${name}.jpg"`; throw new Error(`site-agency: no picture "${name}" (run npm run site:agency:shots)`); } return `src="img/${name}.jpg" srcset="img/${name}-1x.jpg ${Math.round(s.w / 2)}w, img/${name}.jpg ${s.w}w" width="${s.w}" height="${s.h}"${s.marks ? ` data-marks='${JSON.stringify(s.marks)}'` : ''}`; };
  // What the page writes large in its own type comes from the engine, read out by the shots script (img/facts.json).
  const F = fs.existsSync(path.join(SRC, 'img/facts.json')) ? JSON.parse(fs.readFileSync(path.join(SRC, 'img/facts.json'), 'utf8')) : null;
  if (!F && !opt.lenient) throw new Error('site-agency: no img/facts.json (run npm run site:agency:shots)');
  const esc = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const f = F || { counts: {}, gaps: [], fits: [], pours: [], kpis: [], bring: [], say: '', sayOf: '' };
  const gaps = f.gaps.map((g) => `<article class="gap spot k-${esc(g.kind)}"><p class="tag">${esc(g.tag)}</p><h3>${esc(g.title)}</h3><p class="fact">${esc(g.fact)}</p><p class="bring"><span>You'd bring</span><b class="fit" style="--fit:${g.bring.score}">${g.bring.score}</b><em>${esc(g.bring.name)}</em></p></article>`).join('\n      ');
  const fits = f.fits.map((x) => `<li style="--fit:${x.score}"><b class="fit" data-count="${x.score}">${x.score}</b><div class="what"><h3>${esc(x.name)}${x.vintage ? ' ' + x.vintage : ''}</h3><p>${esc(x.answers)}</p></div><p class="land"><span>$${x.bottle}<i>on their list</i></span>${x.glass ? `<span>$${x.glass}<i>by the glass</i></span>` : ''}</p><i class="bar"></i></li>`).join('\n      ');
  const pours = (f.pours || []).map((x, i) => `<li class="pour spot" style="--fit:${x.score}"><p class="cap gold">Pour ${i + 1}</p><h3>${esc(x.name)}${x.vintage ? ' ' + x.vintage : ''}</h3><p class="beside">Beside their <b>${esc(x.dish)}</b></p><blockquote>&ldquo;${esc(x.why)}&rdquo;</blockquote><p class="land"><b class="fit">${x.score}</b><span>$${x.bottle} on their list${x.glass ? ` &middot; $${x.glass} a glass` : ''}</span></p></li>`).join('\n      ');
  const kpi = (label) => ((f.kpis.find((k) => k[0] === label) || [])[1] || '');
  const c = f.counts;
  const vars = {
    GAPS: gaps, FITS: fits, POURS: pours, N_OPENINGS: String(c.openings || ''), N_ANSWERED: String(c.answered || ''), N_LISTINGS: String(c.listings || ''), N_FITS: String(c.fits || ''), N_RULED: String(c.ruled || ''),
    N_SHORT: String(c.short || ''), N_NOOPEN: String((c.listings || 0) - (c.fits || 0) - (c.ruled || 0)), MULTIPLE: esc(kpi('Their multiple')), GLASS: esc(kpi('Their glass')),
    CARRY: esc((f.bring[0] || [])[0] || ''), SAY: esc(f.say), SAY_OF: esc(f.sayOf),
    ORIGIN: origin, FONTS_V: hash(fs.readFileSync(path.join(OUT, 'fonts/fonts.css'), 'utf8')), CSS_V: hash(css), JS_V: hash(js), YEAR: String(new Date().getFullYear()),
    ANALYTICS: token ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${token}"}'></script>` : '',
  };
  for (const f of fs.readdirSync(SRC).filter((x) => x.endsWith('.html'))) {
    let html = fs.readFileSync(path.join(SRC, f), 'utf8').replace(/%%SHOT:([a-z0-9-]+)%%/g, (m, name) => shot(name));
    fs.writeFileSync(path.join(OUT, f), fill(html, vars));
  }
  fs.writeFileSync(path.join(OUT, 'site.css'), css);
  fs.writeFileSync(path.join(OUT, 'site.js'), js);
  // The page's logo is the app's own, as the files `npm run agency:logo` draws from it: one source.
  fs.mkdirSync(path.join(OUT, 'brand'), { recursive: true });
  for (const f of ['vinterest-agency-on-dark.png', 'vinterest-agency-on-dark@1x.png']) fs.copyFileSync(path.join(ROOT, 'seller/brand', f), path.join(OUT, 'brand', f));
  for (const f of ['img', 'og.png', 'favicon.svg', '_worker.js']) if (fs.existsSync(path.join(SRC, f))) fs.cpSync(path.join(SRC, f), path.join(OUT, f), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nDisallow: /app/\nSitemap: ${origin}/sitemap.xml\n`);
  fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${origin}/</loc></url>\n</urlset>\n`);
  console.log(`Built site-agency-dist/ (app/seller.js ${(app.length / 1024).toFixed(0)} KB)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  build().catch((err) => { console.error(err.message || err); process.exit(1); });
}
