// Non-browser checks on the build script and its output.
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { test, expect } = require('@playwright/test');
const { ROOT } = require('./helpers');

const load = (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);

test('source order matches the precompiled markers in bundle.js', async () => {
  test.skip(!fs.existsSync(path.join(ROOT, 'bundle.js')), 'bundle.js has been removed');
  const { APP_SOURCES } = await load('scripts/app-sources.mjs');
  const bundle = fs.readFileSync(path.join(ROOT, 'bundle.js'), 'utf8');
  const markers = [...bundle.matchAll(/^\/\* ---- (\S+?)(?: \(precompiled\))? ---- \*\/$/gm)].map((m) => m[1]);
  // Modules added since bundle.js was last compiled aren't in it, and some it had are no longer
  // shipped (the old sign-up, paywall and onboarding screens); the files both have keep its order.
  const REMOVED = ['flow-auth.jsx', 'flow-paywall.jsx', 'pwa-onboarding.jsx'];
  expect(APP_SOURCES.filter((f) => markers.includes(f))).toEqual(markers.filter((m) => !REMOVED.includes(m)));
});

test('dist/app.js has no synchronous XHR and inlines every loader path', async () => {
  const app = fs.readFileSync(path.join(ROOT, 'dist/app.js'), 'utf8');
  expect(app).not.toContain('XMLHttpRequest');
  const assets = (js) => JSON.parse(/const __VINTEREST_ASSETS__ = Object\.freeze\((\{.*?\})\);\n/s.exec(js)[1]);
  // The team app (dist/team/team.js) carries everything the consumer app does plus its own sample.
  const team = fs.readFileSync(path.join(ROOT, 'dist/team/team.js'), 'utf8');
  expect(team).not.toContain('XMLHttpRequest');
  // Vinterest Agency (dist/agency/seller.js) carries the Teams files plus the agency's catalogue.
  const seller = fs.readFileSync(path.join(ROOT, 'dist/agency/seller.js'), 'utf8');
  expect(seller).not.toContain('XMLHttpRequest');
  // Vinterest Store (dist/store/retail.js) carries the consumer app's files plus its own catalogue.
  const retail = fs.readFileSync(path.join(ROOT, 'dist/store/retail.js'), 'utf8');
  expect(retail).not.toContain('XMLHttpRequest');
  // Ginterest (dist/gin/gin.js) carries only its own gin data and prompts, none of the wine app's.
  const gin = fs.readFileSync(path.join(ROOT, 'dist/gin/gin.js'), 'utf8');
  expect(gin).not.toContain('XMLHttpRequest');
  const inlined = assets(app), teamInlined = assets(team), sellerInlined = assets(seller), retailInlined = assets(retail), ginInlined = assets(gin);
  expect(Object.keys(ginInlined).every((p) => /^(data|prompts)\/gin-/.test(p))).toBe(true);
  for (const file of fs.readdirSync(path.join(ROOT, 'data'))) {
    if (file === 'tts-say.json') continue; // read by the Worker as deployed (ttsApply), never by the app
    if (file === 'region-deep.json') continue; // published under /content/ and fetched (RemoteContent), never in app.js
    const own = file.startsWith('seller-') || file === 'wine-places.json' ? sellerInlined : file.startsWith('team-') ? teamInlined : file.startsWith('retail-') ? retailInlined : file.startsWith('gin-') ? ginInlined : inlined;
    expect(own[`data/${file}`], `data/${file}`).toBe(fs.readFileSync(path.join(ROOT, 'data', file), 'utf8'));
  }
});

test('the version string comes from package.json', async () => {
  const { appVersion } = await load('scripts/build.mjs');
  const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  expect(appVersion()).toMatch(new RegExp(`^${version.replace(/\./g, '\\.')}( \\(.+\\))?$`));
  const app = fs.readFileSync(path.join(ROOT, 'dist/app.js'), 'utf8');
  expect(app).toContain(JSON.stringify(appVersion()));
  expect(app).not.toContain('__APP_VERSION__');
});
