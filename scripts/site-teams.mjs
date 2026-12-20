// Builds site-teams-dist/: the Vinterest Teams website (vinterest.team), its own Cloudflare Pages
// project, separate from the consumer site (site/ -> site-dist/, vinterest.app) and the app (dist/).
// Run with `npm run site:teams:build`.
//
//   site/teams/*.html           the pages (templates: %%TOKENS%% are filled in below); each is served
//                               without its .html (/pricing), index.html at /
//   site/teams/_*.html          parts every page shares: %%NAV%%, %%PILOT%% (the pilot sign-up
//                               form), %%FOOTER%%; the nav marks the page it's on
//   site/teams/site.css, site.js  shared styles and the form's script
//   site/teams/img/             the product screens
//   site/teams/audio/           spoken clips for "Hear a table" (the guest's own voice, from the Worker's /tts)
//   site/teams/live/            the live phone: live.js is the Teams app's own sources (TEAM_ALL) with
//                               store.js after pwa-store.js and live.jsx in place of the app's boot line,
//                               so a phone on the site runs the real drill, never a picture of it
//   site/_headers               long cache on fonts
//   site/teams/_redirects       www.vinterest.team to vinterest.team
//
// Settings (Cloudflare Pages build variables, all optional):
//   The restaurant demo buttons open the team app's console for The Larkspur from the app project's
//   build of the same branch, so the demo always shows the app as this site describes it: on main its
//   own address, https://demo.vinterest.team (a custom domain on the app project, served by
//   serveTeamDemo in _worker.js); on any other branch that branch's preview,
//   https://<branch>.vinterest.pages.dev/team/ (CF_PAGES_BRANCH, which Cloudflare sets).
//   TEAM_DEMO_URL overrides it. (DEMO_ORIGIN, an old setting, is ignored.)
//   CF_ANALYTICS_TOKEN    Cloudflare Web Analytics token; without it no analytics script is added
//   SITE_ORIGIN           the site's public address, for the sitemap (default https://vinterest.team)
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { TEAM_ALL } from './app-sources.mjs';
import { appVersion, buildFonts, collectAssetPaths, inlineAssets, transformSource } from './build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// The internal page's restaurants (site/teams/_internal.html), in its order: the app's seed, the private page's name,
// the restaurant's own address when it has one, and its logo in img/for/. PREVIEW_BRANCH is the branch whose Cloudflare
// previews the page's Preview buttons open: the one Teams is being worked on.
const PREVIEW_BRANCH = 'claude/teams-site';
// Vinterest Agency (docs/seller.md) on the internal page: the branch its preview is on, until it is on main.
const SELLER_BRANCH = 'claude/wonderful-knuth-rwxzit';
// Its website (docs/agency-site-setup.md) is live at vinterest.agency; changes are previewed from this branch.
const SELLER_SITE_BRANCH = 'claude/seller-site';
// The branch Vinterest Store is built on, for the internal page's Preview links.
const STORE_BRANCH = 'claude/magical-goodall-af1kc5';
// A branch's Cloudflare Pages preview name: slashes become dashes, and Cloudflare cuts it at 28 characters.
const previewName = (branch) => branch.replace(/\//g, '-').slice(0, 28).replace(/-+$/, '');
const INTERNAL_VENUES = [
  { seed: 'demo', main: true, host: 'demo.vinterest.team', where: 'The example restaurant on vinterest.team', note: 'invented', logo: 'larkspur.png', tall: true }, // its logo is the lark over the name, twice the height of a wordmark
  { seed: 'social', slug: 'social-corner', host: 'socialcorner.vinterest.team', where: 'Vancouver', logo: 'social-corner.png' },
  { seed: 'eloise', slug: 'eloise', host: 'eloise.vinterest.team', where: 'Toronto', logo: 'eloise.svg' },
  { seed: 'princess-royal', slug: 'princess-royal', host: 'princessroyal.vinterest.team', where: 'Notting Hill, London', logo: 'princess-royal.svg' },
  { seed: 'barbary', slug: 'barbary', host: 'barbary.vinterest.team', where: 'London', logo: 'barbary.svg' },
];
const SRC = path.join(ROOT, 'site/teams');
const OUT = path.join(ROOT, 'site-teams-dist');

const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 10);

function fill(html, vars) {
  return html.replace(/%%([A-Z_]+)%%/g, (m, k) => {
    if (!(k in vars)) throw new Error(`site-teams: unknown token ${m}`);
    return vars[k];
  });
}

// Where the demo buttons go. Cloudflare's branch address is lower case, anything but letters and
// digits as '-', at most 28 characters.
export function demoUrl(branch) {
  const q = '?seed=demo&view=console';
  if (!branch || branch === 'main') return `https://demo.vinterest.team/${q}`;
  const alias = branch.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28).replace(/^-+|-+$/g, '');
  return `https://${alias}.vinterest.pages.dev/team/${q}`;
}

// The live phone's bundle (window.TeamsLive): React, the data the app reads, then the Teams app's sources in the
// app's own order. team-app.jsx is kept for TeamApp, without the line that boots it into #root. The whole of it
// sits in one function, so none of the app's top-level names can meet a name in a page's own script.
const BOOT = /^ReactDOM\.createRoot\(document\.getElementById\("root"\)\)\.render\([^\n]*TeamApp[^\n]*\);\s*$/m;
async function buildLive() {
  const version = appVersion();
  const sources = [...TEAM_ALL.flatMap((f) => (f === 'pwa-store.js' ? [f, 'site/teams/live/store.js'] : [f])), 'site/teams/live/live.jsx'];
  const vendor = await esbuild.build({
    stdin: { contents: ["import * as React from 'react';", "import * as ReactDOM from 'react-dom';", "import * as ReactDOMClient from 'react-dom/client';",
      'window.React = React;', 'window.ReactDOM = Object.assign({}, ReactDOM, ReactDOMClient);'].join('\n'), resolveDir: ROOT, sourcefile: 'vendor-react.js' },
    bundle: true, format: 'iife', minify: true, legalComments: 'none', define: { 'process.env.NODE_ENV': '"production"' }, write: false,
  });
  // The phone only ever opens the demo restaurant, so the other restaurants' files (half the bundle) go in empty.
  const assets = inlineAssets(collectAssetPaths(sources));
  for (const k of Object.keys(assets)) if (/^data\/team-(?!demo)/.test(k)) assets[k] = { venue: {}, wines: [], dishes: [], cocktails: [], staff: [], cards: {}, pairings: {} };
  const parts = [vendor.outputFiles[0].text, 'const React = window.React, ReactDOM = window.ReactDOM;',
    `const __VINTEREST_ASSETS__ = Object.freeze(${JSON.stringify(assets)});`];
  for (const file of sources) {
    let code = await transformSource(file, version);
    if (file === 'team-app.jsx') {
      if (!BOOT.test(code)) throw new Error('site-teams: team-app.jsx no longer ends by booting TeamApp into #root; update BOOT');
      code = code.replace(BOOT, '');
    }
    parts.push(`/* ---- ${file} ---- */\n${code}`);
  }
  const min = await esbuild.transform(`(function(){\n${parts.join('\n')}\n})();`, { minify: true, legalComments: 'none', charset: 'utf8' });
  return `/* Vinterest Teams website: the live phone, from app ${version}. Generated by scripts/site-teams.mjs, do not edit. */\n${min.code}`;
}

// A restaurant's list as the site's bottles draw it (data-cellar in site.js): rows of [name, bottle price, glass
// price or 0, kind, 1 for a magnum] from the least expensive to the most, and the cards its bottles open, in the
// same order. Made at build time from the demo restaurant's own files, so the site's list is the app's.
export function cellarOf(list, train) {
  const num = (s) => { const m = /[£$€]([\d,.]+)/.exec(s || ''); return m ? +m[1].replace(',', '') : 0; };
  const KIND = { sparkling: 's', white: 'w', orange: 'w', 'rosé': 'p', red: 'r', dessert: 'd', fortified: 'd' };
  // A bottle under an Alcohol Free heading isn't part of the argument (site-teams-for.mjs leaves it out of every figure).
  const all = list.wines.filter((w) => !/alcohol[- ]free/i.test(`${w.section} ${w.name}`)).map((w) => {
    const mag = /Magnum/.test(w.other || '') && !w.bottle, bottle = num(w.bottle) || (mag ? num(w.other) : 0), c = (train.cards || {})[w.id] || {};
    const row = [(w.name.includes(w.producer) ? w.name : `${w.producer}, ${w.name}`) + (w.vintage ? ` ${w.vintage}` : ''), bottle, num(w.glass), KIND[w.type] || 'r']; if (mag) row.push(1);
    const serve = c.serve || {};
    const card = { section: w.section, where: [w.region, w.country].filter(Boolean).join(', '), grapes: (w.grapes || []).join(', '), say: c.say || '', hook: c.hook || '', pitch: c.pitch || '', taste: c.taste || '', style: c.style || null,
      serve: [serve.temp, serve.glass, serve.decant && !/^(no|none)/i.test(serve.decant) && `decant ${serve.decant}`].filter(Boolean).join(' · '), dishes: (c.dishes || []).slice(0, 3) };
    if (/37\.5|50cl|half/i.test(w.bottle || '')) card.half = 1;
    return { row, card, key: bottle || num(w.glass) * 7.5 };
  }).sort((a, b) => a.key - b.key);
  return { rows: all.map((x) => x.row), cards: all.map((x) => x.card) };
}

export async function build() {
  const origin = (process.env.SITE_ORIGIN || 'https://vinterest.team').replace(/\/+$/, '');
  const demo = process.env.TEAM_DEMO_URL || demoUrl(process.env.CF_PAGES_BRANCH);
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  buildFonts(OUT);
  const token = process.env.CF_ANALYTICS_TOKEN;
  const vars = {
    DEMO_URL: demo.replace(/&/g, '&amp;'),
    FONTS_V: hash(fs.readFileSync(path.join(OUT, 'fonts/fonts.css'), 'utf8')),
    ANALYTICS: token
      ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${token}"}'></script>`
      : '',
  };
  vars.DEMO_PHONE_URL = demo.replace('view=console', 'view=phone').replace(/&/g, '&amp;'); // the same demo as the staff see it, to try by hand
  // The console scenes' sizes, as scripts/site-teams-shots.mjs measured them when it took the pictures.
  vars.SCENE_SIZES = JSON.stringify(JSON.parse(fs.readFileSync(path.join(ROOT, 'site/teams/img/scenes/sizes.json'), 'utf8')));
  const live = await buildLive();
  fs.writeFileSync(path.join(OUT, 'live.js'), live);
  vars.LIVE_V = hash(live);
  // What the app in the live phone asks for by address: the demo restaurant's logo and its team's faces.
  fs.cpSync(path.join(ROOT, 'team/brand/larkspur'), path.join(OUT, 'brand/larkspur'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'team/faces'), path.join(OUT, 'faces'), { recursive: true });
  const part = (n) => fs.readFileSync(path.join(SRC, `_${n}.html`), 'utf8').trimEnd();
  for (const f of ['site.css', 'site.js']) fs.copyFileSync(path.join(SRC, f), path.join(OUT, f));
  vars.CSS_V = hash(fs.readFileSync(path.join(SRC, 'site.css'), 'utf8'));
  vars.JS_V = hash(fs.readFileSync(path.join(SRC, 'site.js'), 'utf8'));
  // Images keep their names when retaken, so every reference carries a hash of the whole img folder:
  // a new screenshot can never be served from a phone's earlier copy.
  const imgs = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? imgs(path.join(d, e.name)) : [path.join(d, e.name)]);
  vars.IMG_V = hash(imgs(path.join(SRC, 'img')).sort().map((f) => f + hash(fs.readFileSync(f))).join());
  // The spoken clips (site/teams/audio/, made once from the Worker's own voice) keep their names too.
  vars.AUDIO_V = hash(imgs(path.join(SRC, 'audio')).sort().map((f) => f + hash(fs.readFileSync(f))).join());
  vars.PILOT = part('pilot');
  vars.FOOTER = fill(part('footer'), vars);
  const pages = fs.readdirSync(SRC).filter((f) => f.endsWith('.html') && !f.startsWith('_')).sort();
  if (!pages.includes('index.html')) throw new Error('site-teams: no index.html');
  for (const f of pages) {
    const slug = f === 'index.html' ? '' : f.replace(/\.html$/, '');
    const nav = fill(part('nav'), vars).replace(`href="/${slug}"`, (m) => slug ? `${m} aria-current="page"` : m);
    let html = fill(fs.readFileSync(path.join(SRC, f), 'utf8'), { ...vars, NAV: nav });
    // A picture with smaller copies beside it (made by scripts/site-teams-shots.mjs: x-1x.jpg, x-2x.jpg) is written as a
    // srcset, so a 1x monitor is sent the picture made for it instead of shrinking the 3x one into jagged text.
    html = html.replace(/src="(img\/[^"?]+)\.jpg"/g, (m, base) => { const has = (n) => fs.existsSync(path.join(SRC, `${base}-${n}x.jpg`)), u = (x) => `${x}?v=${vars.IMG_V}`;
      if (!has(1)) return m; const set = has(2) ? `${u(base + '-1x.jpg')} 1x, ${u(base + '-2x.jpg')} 2x, ${u(base + '.jpg')} 3x` : `${u(base + '-1x.jpg')} 1x, ${u(base + '.jpg')} 2x`;
      return `src="${base}${has(2) ? '-2x' : ''}.jpg" srcset="${set}"`; });
    html = html.replace(/(src="img\/[^"?]+)"/g, `$1?v=${vars.IMG_V}"`);
    if (!html.includes('</body>')) throw new Error(`site-teams: ${f} has no </body>`);
    fs.writeFileSync(path.join(OUT, f), html.replace('</body>', `${vars.ANALYTICS}</body>`));
  }
  // Private pages written for one prospect (site/teams/for/<name>.html, served at /for/<name>): built like the
  // others but with no nav, never in the sitemap, and kept out of search (their own noindex, robots.txt, and the
  // Worker's X-Robots-Tag). Nothing on the site links to them.
  const forDir = path.join(SRC, 'for'), priv = fs.existsSync(forDir) ? fs.readdirSync(forDir).filter((f) => f.endsWith('.html')).sort() : [];
  if (priv.length) fs.mkdirSync(path.join(OUT, 'for'), { recursive: true });
  for (const f of priv) {
    // A page for a restaurant whose demo is in the repo names its seed (<meta name="seed" content="social">) and takes
    // its list and cards from that seed's own files, data/team-<seed>-list.json and data/team-<seed>.json: %%LIST%% is
    // the bottles' rows, and <name>.cards.json is written beside the page (%%CARDS_V%%). scripts/site-teams-for.mjs
    // drafts such a page from the same two files.
    const src = fs.readFileSync(path.join(forDir, f), 'utf8');
    const name = f.replace(/\.html$/, ''), seed = (/<meta name="seed" content="([a-z0-9-]+)">/.exec(src) || [])[1], own = {};
    if (seed) {
      const made = cellarOf(JSON.parse(fs.readFileSync(path.join(ROOT, `data/team-${seed}-list.json`), 'utf8')), JSON.parse(fs.readFileSync(path.join(ROOT, `data/team-${seed}.json`), 'utf8')));
      own.LIST = JSON.stringify(made.rows).replace(/</g, '\\u003c'); own.CARDS_V = hash(JSON.stringify(made.cards));
      fs.writeFileSync(path.join(OUT, 'for', `${name}.cards.json`), JSON.stringify(made.cards));
    }
    const html = fill(src, { ...vars, ...own });
    if (!/<meta name="robots" content="noindex/.test(html)) throw new Error(`site-teams: for/${f} must carry <meta name="robots" content="noindex, nofollow">`);
    fs.writeFileSync(path.join(OUT, 'for', f), html);
  }
  // The internal page (/internal): every restaurant with its marketing page, demo and latest preview, and what its demo
  // holds (site/teams/internal.json, counted in the app by scripts/site-teams-stats.mjs). For Vinterest's own team:
  // behind a username and password (the site Worker's INTERNAL_USERS secret) at internal.vinterest.team, kept out of
  // search like the private pages, and linked from nowhere.
  const inFile = path.join(SRC, '_internal.html'), statFile = path.join(SRC, 'internal.json');
  if (fs.existsSync(inFile) && fs.existsSync(statFile)) {
    const stats = JSON.parse(fs.readFileSync(statFile, 'utf8')), esc = (x) => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const pv = previewName(PREVIEW_BRANCH), n = (x) => Number(x || 0).toLocaleString('en-GB');
    const rows = INTERNAL_VENUES.filter((v) => stats.venues[v.seed]).map((v) => ({ ...v, s: stats.venues[v.seed] }));
    const btn = (href, label, primary) => `<a class="btn small${primary ? ' primary' : ''}" href="${esc(href)}" target="_blank" rel="noopener">${label}</a>`;
    const venue = (v) => { const s = v.s, live = v.host ? `https://${v.host}` : null, app = (view) => `https://${pv}.vinterest.pages.dev/team/?seed=${v.seed}&view=${view}`;
      // Live: the restaurant's own address (its page at the root, its demo at /demo/); The Larkspur is the site's own demo.
      const page = v.main ? 'https://vinterest.team' : live ? live + '/' : `https://vinterest.team/for/${v.slug}`, pagePv = v.main ? `https://${pv}.vinterest-teams.pages.dev/` : `https://${pv}.vinterest-teams.pages.dev/for/${v.slug}`;
      const demo = (view) => v.main ? `https://${v.host}/?view=${view}` : live ? `${live}/demo/?view=${view}` : null;
      const live2 = (view) => demo(view) ? btn(demo(view), 'Live', true) : '<span class="none">No address yet</span>';
      const stat = (b, label, small) => `<div><b>${b}</b><span>${label}</span>${small ? `<small>${small}</small>` : ''}</div>`;
      return `<section class="in-v" id="${esc(v.seed)}" data-venue="${esc(v.seed)}">
    <div class="in-head"><div><h2>${esc(s.name)}</h2><p>${esc(v.where)} · ${esc(s.currency)}${v.note ? ' · ' + esc(v.note) : ''}</p></div>${v.logo ? `<img${v.tall ? ' class="tall"' : ''} src="/img/for/${esc(v.logo)}?v=${vars.IMG_V}" alt="">` : ''}</div>
    <div class="in-stats">${stat(n(s.wines), 'Wines', `${n(s.glass)} by the glass`)}${stat(n(s.dishes), 'Menu items', `${n(s.paired)} paired`)}${stat(n(s.cocktails), 'Cocktails', s.cocktails ? 'with cards' : 'none on the list')}${stat(n(s.questions), 'Quiz questions', s.held ? `${n(s.held)} held back by review` : 'none held back')}${stat(n(s.wineQuestions), 'On wines', `${n(s.dishQuestions)} on dishes${s.cocktailQuestions ? `, ${n(s.cocktailQuestions)} on cocktails` : ''}`)}${stat(n(s.team), 'Demo team', Object.entries(s.roles).map(([k, c]) => `${c} ${k.toLowerCase()}${c > 1 ? 's' : ''}`).slice(0, 2).join(', ') + '…')}</div>
    <div class="in-links">
      <div><h3>Marketing page</h3><p>${v.main ? 'The Teams site itself: The Larkspur is its example restaurant.' : 'The page written for them. Their address lands here.'}</p><div class="row">${btn(page, 'Live', true)}${btn(pagePv, 'Preview')}</div></div>
      <div><h3>Demo console</h3><p>What their managers would run it from, on their own list and menu.</p><div class="row">${live2('console')}${btn(app('console'), 'Preview')}</div></div>
      <div><h3>Staff app</h3><p>What their team would train on: the drill, the cards and Vinny.</p><div class="row">${live2('phone')}${btn(app('phone'), 'Preview')}</div></div>
    </div>
  </section>`; };
    // Vinterest Agency, the prototype for wine agencies: counted from its catalogue file at build time.
    const sellerFile = path.join(ROOT, 'data/seller-awsm.json'); let seller = '';
    if (fs.existsSync(sellerFile)) { const cat = JSON.parse(fs.readFileSync(sellerFile, 'utf8')), it = cat.items, wines = it.filter((i) => i.kind === 'wine'), eloise = stats.venues.eloise || {};
      const stat = (b, label, small) => `<div><b>${b}</b><span>${label}</span>${small ? `<small>${small}</small>` : ''}</div>`, spv = previewName(SELLER_BRANCH);
      const asOf = new Date(cat.agency.fetched + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      // Agencies and prospects: each agency's catalogue counted from its file, the prospects read live by the page
      // (the Worker's /api/internal-notes, op "prospects", behind the sign-in), with the built-in sample as its first row.
      const chFile = path.join(ROOT, 'data/seller-charton.json'), natFile = path.join(ROOT, 'intake/charton/catalogue-nat.json'), exFile = path.join(ROOT, 'data/seller-prospect-eloise.json');
      const day = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      const card = (name, sub, cells) => `<div data-agency><h3>${esc(name)}</h3><p>${esc(sub)}</p><dl>${cells.map(([b, l]) => `<div><dt>${b}</dt><dd>${l}</dd></div>`).join('')}</dl></div>`;
      let cards = card(cat.agency.name, `${cat.agency.market} · read ${day(cat.agency.fetched)} from its public site`, [[n(it.length), 'Listings'], [n(wines.length), 'Wines'], [n(it.length - wines.length), 'Spirits'], [n(it.filter((i) => i.stock.warehouse > 0).length), 'In the warehouse'], [n(wines.filter((i) => i.basis.grapes === 'estimate').length), 'Grapes estimated'], ['1', 'Market']]);
      if (fs.existsSync(chFile)) { const ch = JSON.parse(fs.readFileSync(chFile, 'utf8')), ci = ch.items, cw = ci.filter((i) => i.kind === 'wine'), nat = fs.existsSync(natFile) ? JSON.parse(fs.readFileSync(natFile, 'utf8')) : null;
        cards += card(ch.agency.name, `${nat ? new Set(nat.listings.map((l) => l.market)).size + ' markets across Canada' : ch.agency.market} · read ${day(ch.agency.fetched)} from its public site`, [[n(ci.length), 'Ontario listings'], [n(cw.length), 'Wines'], [n(ci.length - cw.length), 'Spirits']].concat(nat ? [[n(nat.listings.length), 'Listings, all markets'], [n(nat.products.length), 'Products'], [n(new Set(nat.listings.map((l) => l.market)).size), 'Markets']] : [])); }
      const ex = fs.existsSync(exFile) ? JSON.parse(fs.readFileSync(exFile, 'utf8')) : null;
      const exRow = ex ? `<tr data-sample><td>${esc(ex.venue.name)}<small>${esc(ex.venue.city)} · the built-in sample</small></td><td>${n(ex.wines.length)} wines<small>${n(ex.wines.filter((w) => w.glass).length)} by the glass</small></td><td>${n(ex.dishes.length)} dishes<small>${n((ex.cocktails || []).length)} cocktails</small></td><td>Written<small>for Authentic</small></td><td>Sample<small>in every build</small></td></tr>` : '';
      seller = `<section class="in-v" id="agency-book" data-product="seller">
    <div class="in-head"><div><h2>Agencies and prospects</h2><p>Vinterest Agency · the catalogues loaded and every restaurant a rep has read in</p></div><span class="in-tag">Live from the shared space</span></div>
    <div class="in-book">${cards}</div>
    <h3 class="in-sub">Prospects</h3>
    <div class="in-tbl"><table><thead><tr><th>Restaurant</th><th>Wine list</th><th>Menu</th><th>Brief</th><th>Loaded</th></tr></thead><tbody data-prospects>${exRow}</tbody></table></div>
    <div class="in-links">
      <div><h3>Website</h3><p>vinterest.agency, the page that sells it: the platform in a laptop on an invented restaurant and agency, the gaps, the fit list and the form.</p><div class="row">${btn('https://vinterest.agency/', 'Live', true)}${btn(`https://${previewName(SELLER_SITE_BRANCH)}.vinterest-agency.pages.dev/`, 'Preview')}</div></div>
      <div><h3>The app</h3><p>Sign in from the Prospects menu to see the restaurants above. Live is main; Preview is the branch in progress.</p><div class="row">${btn('https://vinterest.pages.dev/agency/', 'Live', true)}${btn(`https://${spv}.vinterest.pages.dev/agency/`, 'Preview')}</div></div>
      <div><h3>What to check</h3><p>Whether the shortlist is what a rep would take; listing types, licensee prices and the markup are guesses until the agency corrects them.</p></div>
    </div>
  </section>`; }
    // Vinterest Store, the app for retail wine buyers: counted at build time from its catalogue, its training and the
    // question bank it was given, so the page says what a store opens today without reading the database.
    const retFile = path.join(ROOT, 'data/retail-lcbo.json'); let store = '';
    if (fs.existsSync(retFile)) { const cat = JSON.parse(fs.readFileSync(retFile, 'utf8')), w = cat.wines, j = (f) => { const x = path.join(ROOT, f); return fs.existsSync(x) ? JSON.parse(fs.readFileSync(x, 'utf8')) : null; };
      const tr = j('data/retail-training.json'), ls = j('data/retail-lessons.json'), gl = j('data/retail-glossary.json'), bank = j('intake/store-training/questions.json');
      const stat = (b, label, small) => `<div><b>${b}</b><span>${label}</span>${small ? `<small>${small}</small>` : ''}</div>`, stp = previewName(STORE_BRANCH);
      const day = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      const kinds = {}; w.forEach((x) => { kinds[x.type || 'unread'] = (kinds[x.type || 'unread'] || 0) + 1; });
      const kindLine = ['red', 'white', 'sparkling', 'rosé'].filter((k) => kinds[k]).map((k) => `${n(kinds[k])} ${k}`).join(', ');
      const courses = tr ? tr.courses.length : 0, written = tr ? tr.courses.reduce((a, c) => a + c.qs.length, 0) : 0, lessons1 = tr ? tr.courses.reduce((a, c) => a + c.lessons.length, 0) : 0;
      let lessonsN = 0; if (ls) for (const c in ls) for (const d in ls[c]) lessonsN += ls[c][d].length;
      let bankN = 0; if (bank) for (const c in bank) bankN += (Array.isArray(bank[c]) ? bank[c] : Object.values(bank[c]).flat()).length;
      store = `<section class="in-v" id="store-book" data-product="store">
    <div class="in-head"><div><h2>Vinterest Store</h2><p>For the person who buys wine for a convenience store, a small wine shop or a grocery · Ontario first, never only Ontario</p></div><span class="in-tag">First cut</span></div>
    <div class="in-stats">${stat(n(w.length), 'Wines in the catalogue', `of ${n(cat.products)} products, from the LCBO's convenience catalogue of ${day(cat.effective)}`)}${stat(n(w.filter((x) => x.read).length), 'Read by Vinny', kindLine)}${stat(n(w.filter((x) => x.page).length), 'With a shelf-price page', 'one lookup a tap, ten a day a store')}${stat(n(courses), 'Training courses', `${n(lessons1 + lessonsN)} lessons over five steps`)}${stat(n(written + bankN), 'Training questions', `${n(written)} written by hand, ${n(bankN)} in the shared bank`)}${stat(n(gl ? gl.terms.length : 0), 'Wine words explained', 'beside a question on a laptop')}</div>
    <div class="in-links">
      <div><h3>The app</h3><p>Sign in with the same username and password as Agency. One demo store for now. Live is main; Preview is the branch in progress.</p><div class="row">${btn('https://vinterest.pages.dev/store/', 'Live', true)}${btn(`https://${stp}.vinterest.pages.dev/store/`, 'Preview')}</div></div>
      <div><h3>What's in it</h3><p>The catalogue with Vinny's reading of each wine, My range (what the store carries, its cost and shelf price), Your area (who lives within 500 m to 15 km, from the 2021 Census) and Training, which teaches the buyer to answer a customer.</p></div>
      <div><h3>What to check</h3><p>Whether a new-to-wine buyer can find their way through a round of Training on a phone, and whether Vinny's reading of a wine matches the bottle. vinterest.store isn't pointed at the app yet; use Live.</p></div>
    </div>
  </section>`; }
    // The release notes (site/teams/_internal-notes.html), with their pictures written into the page itself: they are
    // Agency's real screens on its sample prospect and the first agency's catalogue (scripts/internal-notes-shots.mjs),
    // so they are never files of their own, which anyone could open; the page is behind its sign-in.
    const notesFile = path.join(SRC, '_internal-notes.html'); let notes = '';
    if (fs.existsSync(notesFile)) {
      notes = fs.readFileSync(notesFile, 'utf8').replace(/src="shot:([a-z-]+)"/g, (m, name) => { const f = path.join(SRC, 'internal', name + '.jpg');
        if (!fs.existsSync(f)) throw new Error(`site-teams: the release notes show ${name}.jpg, which scripts/internal-notes-shots.mjs has not taken`);
        return `src="data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}" decoding="async"`; });
      // The latest post leads the page; every earlier one folds under it, opened by a link or a backlog row that lands inside.
      const dates = [...notes.matchAll(/<div class="in-date" id="rn-(\d{4}-\d\d-\d\d)"/g)], end = notes.lastIndexOf('</section>');
      if (dates.length > 1 && end > dates[1].index) { const day = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
        notes = notes.slice(0, dates[1].index) + `<details class="in-older" id="rn-older"><summary>Earlier release notes · ${dates.slice(1).map((m) => day(m[1])).join(', ')}</summary>\n    `
          + notes.slice(dates[1].index, end) + '</details>\n  ' + notes.slice(end); } }
    const part = (f) => fs.existsSync(path.join(SRC, f)) ? fs.readFileSync(path.join(SRC, f), 'utf8') : '';
    const sum = (k) => rows.reduce((a, v) => a + (v.s[k] || 0), 0), tot = (b, l) => `<div><b>${b}</b><span>${l}</span></div>`;
    const html = fill(fs.readFileSync(inFile, 'utf8'), { ...vars, PREVIEW_BRANCH, STATS_AT: new Date(stats.at + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
      TOTALS: tot(rows.length, 'Restaurants') + tot(n(sum('wines')), 'Wines') + tot(n(sum('dishes')), 'Menu items') + tot(n(sum('cocktails')), 'Cocktails') + tot(n(sum('questions')), 'Quiz questions'),
      JUMP: rows.map((v) => `<a class="btn small" href="#${esc(v.seed)}">${esc(v.s.name)}</a>`).join('') , NOTES: notes, BOOK: seller, STORE: store, VENUES: rows.map(venue).join('\n  '),
      DESK: part('_internal-desk.html'), BUYING: part('_internal-buying.html') });
    // Three pages from the one template, Agency (internal.html, where the address lands), Teams (internal-teams.html) and Store (internal-store.html):
    // each keeps its own view, and the header's navigation marks the page it is on.
    const only = (name, title) => html.replace(/<!--view:(\w+)-->([\s\S]*?)<!--\/view:\1-->/g, (m, v, body) => v === name ? body : '')
      .replace(`data-page="${name}"`, `data-page="${name}" aria-current="page"`).replace('<title>IN_TITLE', '<title>' + title)
      .replace('data-default="Restaurants and demos">Restaurants and demos<', name === 'agency' ? 'data-default="Vinterest Agency">Vinterest Agency<' : name === 'store' ? 'data-default="Vinterest Store">Vinterest Store<' : '$&');
    fs.writeFileSync(path.join(OUT, 'internal.html'), only('agency', 'Agency'));
    fs.writeFileSync(path.join(OUT, 'internal-teams.html'), only('teams', 'Restaurants and demos'));
    fs.writeFileSync(path.join(OUT, 'internal-store.html'), only('store', 'Store'));
  }
  // A private page's data (the cards its list opens), served beside it.
  if (fs.existsSync(path.join(SRC, 'for'))) for (const f of fs.readdirSync(path.join(SRC, 'for')).filter((x) => x.endsWith('.json'))) fs.copyFileSync(path.join(SRC, 'for', f), path.join(OUT, 'for', f));
  fs.cpSync(path.join(SRC, 'img'), path.join(OUT, 'img'), { recursive: true });
  fs.cpSync(path.join(SRC, 'audio'), path.join(OUT, 'audio'), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'logo.png'), path.join(OUT, 'logo.png'));
  fs.copyFileSync(path.join(ROOT, 'site/_headers'), path.join(OUT, '_headers'));
  fs.copyFileSync(path.join(SRC, '_redirects'), path.join(OUT, '_redirects')); // www to the apex
  fs.copyFileSync(path.join(SRC, '_worker.js'), path.join(OUT, '_worker.js')); // POST /api/pilot, then the static pages
  fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /for/\nDisallow: /internal\nSitemap: ${origin}/sitemap.xml\n`);
  fs.writeFileSync(path.join(OUT, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((f) => `  <url><loc>${origin}/${f === 'index.html' ? '' : f.replace(/\.html$/, '')}</loc></url>`).join('\n')}\n</urlset>\n`);
  console.log(`Built site-teams-dist/ (live.js ${(live.length / 1024).toFixed(0)} KB, ${pages.length} pages${priv.length ? `, ${priv.length} private` : ''}) — demo at ${demo}${token ? ', analytics on' : ', no analytics token'}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  build().catch((err) => { console.error(err.message || err); process.exit(1); });
}
