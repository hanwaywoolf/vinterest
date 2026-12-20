// Vinterest Store (docs/store.md): a store's buyer against the wholesale catalogue, at /store/.
const { test, expect } = require('@playwright/test');
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');

// The Worker's /store-api, faked: one demo store whose range is kept for the test.
// A small town's figures, as the Worker's `around` gives them: nobody's point inside 500 m, one LCBO 1.6 km away.
const RING = (r, areas, pop, hh, income, h, a) => ({ r, areas, pop, households: hh, income, h_u40: h[0], h_40: h[1], h_70: h[2], h_100: h[3], h_150: h[4], h_200: h[5], a_u20: a[0], a_20: a[1], a_35: a[2], a_50: a[3], a_65: a[4] });
const AROUND = { rings: [RING(0.5, 0, 0, 0, null, [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0]), RING(2, 6, 3100, 1500, 68000, [420, 430, 260, 250, 90, 50], [520, 430, 480, 760, 910]), RING(5, 9, 4300, 2050, 71000, [540, 600, 360, 360, 120, 70], [700, 600, 680, 1050, 1270]), RING(15, 22, 9800, 4500, 74000, [1100, 1300, 800, 850, 280, 170], [1700, 1400, 1600, 2400, 2700])],
  nearest: { id: 'x', km: 0.3, pop: 520, households: 240, land_km2: 4.2, income: 66000, h_u40: 70, h_40: 70, h_70: 40, h_100: 40, h_150: 12, h_200: 8, a_u20: 90, a_20: 70, a_35: 80, a_50: 130, a_65: 150 },
  province: { pop: 14200000, households: 5490000, income: 91000, h_u40: 1000000, h_40: 1100000, h_70: 950000, h_100: 1200000, h_150: 650000, h_200: 590000, a_u20: 3100000, a_20: 2900000, a_35: 2800000, a_50: 2900000, a_65: 2600000 },
  outlets: [{ id: 'n1', name: 'LCBO', kind: 'store', city: 'Bancroft', address: '315 Hastings St N', lat: 45.07, lng: -77.855, km: 1.6 }, { id: 'n2', name: 'LCBO', city: 'Maynooth', address: '', lat: 45.23, lng: -77.94, km: 20.4 }],
  outlet_counts: [{ r: 0.5, n: 0 }, { r: 2, n: 1 }, { r: 5, n: 1 }, { r: 15, n: 1 }], outlets_known: 680 };
async function open(page, { vp, signedIn = true, range = [], shelf = [], used = 0, placed = false, around = AROUND, learn = {}, bank = {} } = {}) {
  const learned = { ...learn }, errors = [], kept = new Map(range.map((r) => [r.sku, r])), calls = [], tiles = [], look = { used, cap: 10 };
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const store = { id: 'demo', name: 'Demo Store', city: 'Toronto', zone: 'Z1', ...(placed ? { address: '1 Hastings St N', city: 'Bancroft', postal: 'K0L 1C0', lat: 45.056, lng: -77.853 } : {}) };
  await page.route('**/store-api', async (route) => { const b = JSON.parse(route.request().postData()), auth = route.request().headers().authorization || ''; calls.push(b);
    if (Buffer.from(auth.replace(/^Basic /, ''), 'base64').toString() !== 'carey:grape-press-1') return route.fulfill({ status: 401, json: { error: 'That username and password were not recognised.' } });
    if (b.op === 'login') return route.fulfill({ json: { user: 'carey', store } });
    if (b.op === 'range') return route.fulfill({ json: { user: 'carey', store, range: [...kept.values()], shelf, lookups: { ...look } } });
    if (b.op === 'shelf') { if (look.used >= look.cap) return route.fulfill({ status: 429, json: { error: "That's today's 10 price lookups used. More open up tomorrow.", code: 'lookup_limit', lookups: { ...look } } }); look.used++; return route.fulfill({ json: { ok: true, row: { sku: b.sku, price: 12, url: 'https://www.lcbo.com/en/' + b.page, fetched_at: '2026-12-18T15:00:00Z' }, lookups: { ...look } } }); }
    if (b.op === 'set') { if (b.carried === false) kept.delete(b.sku); else kept.set(b.sku, { sku: b.sku, count: b.count, cost: b.cost, shelf: b.shelf, updated_by: 'carey', updated_at: '2026-12-18T12:00:00Z' }); return route.fulfill({ json: { ok: true, row: kept.get(b.sku) } }); }
    if (b.op === 'learn') { const counts = {}; for (const c in bank) { counts[c] = {}; bank[c].forEach((q) => { counts[c][q.depth] = (counts[c][q.depth] || 0) + 1; }); } return route.fulfill({ json: { user: 'carey', rows: Object.keys(learned).map((key) => ({ key, state: learned[key] })), bank: counts } }); }
    if (b.op === 'questions') return route.fulfill({ json: { course: b.course, questions: bank[b.course] || [] } });
    if (b.op === 'learn_save') { learned[b.key] = b.state; return route.fulfill({ json: { ok: true } }); }
    if (b.op === 'around') return route.fulfill({ json: store.lat == null ? { placed: false, store } : { placed: true, store, around } });
    if (b.op === 'store') { Object.assign(store, { name: b.name, address: b.address, city: b.city, postal: b.postal, zone: b.zone, updated_at: 't' + calls.length }); if (b.postal) Object.assign(store, { lat: 45.056, lng: -77.853 }); return route.fulfill({ json: { ok: true, store: { ...store } } }); }
    return route.fulfill({ status: 400, json: { error: 'Bad request.' } }); });
  // The map's tiles are OpenStreetMap's: a blank one here, so no test reaches the network.
  await page.route('**/tile.openstreetmap.org/**', (route) => { tiles.push(route.request().url()); return route.fulfill({ contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64') }); });
  if (vp) await page.setViewportSize(vp);
  await page.addInitScript(() => { window.VINTEREST_QUIZ_SPEED = 8; });
  if (signedIn) await page.addInitScript(() => { try { localStorage.setItem('vstore_login_v1', JSON.stringify({ user: 'carey', pass: 'grape-press-1' })); } catch (e) {} });
  await page.goto('http://localhost:4173/store/');
  await page.waitForSelector(signedIn ? '[data-testid=retail-catalogue]' : '[data-testid=retail-signin]');
  return { errors, kept, calls, tiles, learned };
}
const MATEUS = '166'; // Sogrape Mateus Rosé, 750 mL, 11%

test('it opens on the sign-in, and signing in opens the catalogue with no errors', async ({ page }) => {
  const { errors } = await open(page, { vp: { width: 1440, height: 900 }, signedIn: false });
  await expect(page.getByTestId('retail-logo')).toHaveAttribute('aria-label', 'Vinterest Store'); await expect(page.getByTestId('retail-logo')).toContainText('STORE');
  await expect(page).toHaveTitle('Vinterest Store');
  // A wrong password is said in the server's words and nothing opens.
  await page.getByTestId('retail-signin-user').fill('carey'); await page.getByTestId('retail-signin-pass').fill('nope'); await page.getByTestId('retail-signin-go').click();
  await expect(page.getByTestId('retail-signin-error')).toContainText('not recognised');
  await page.getByTestId('retail-signin-pass').fill('grape-press-1'); await page.getByTestId('retail-signin-go').click();
  await expect(page.getByTestId('retail-catalogue')).toContainText('1,507 wines');
  await expect(page.getByTestId('retail-store')).toContainText('Demo Store'); await expect(page.getByTestId('retail-store')).toContainText('Central delivery');
  await expect(page.getByTestId('retail-count')).toHaveText('1,507 wines');
  expect(await page.getByTestId('retail-wine').count()).toBe(60); // a page at a time, never 1,507 rows at once
  // Signing out returns to the sign-in.
  await page.getByTestId('retail-user').click(); await page.getByTestId('retail-p-signout').click(); await expect(page.getByTestId('retail-signin')).toBeVisible();
  expect(errors.filter((e) => !/401/.test(e))).toEqual([]);
});

test('the catalogue is the wholesaler\'s sheet, wine only, with Vinny\'s reading on every wine and no price', async ({ page }) => {
  await open(page);
  const d = await page.evaluate(() => { const C = RetailCatalogue, w = C.wines();
    return { n: w.length, products: C.data().products, effective: C.data().effective, skus: new Set(w.map((x) => x.sku)).size, read: w.filter((x) => x.read).length,
      kinds: C.counts('kind').map((x) => x.k), badKind: w.filter((x) => x.read && !C.KINDS.some((k) => k.k === x.type)).length,
      noBest: w.filter((x) => x.read && !x.best).length, keys: [...new Set(w.flatMap((x) => Object.keys(x)))].sort(),
      mateus: C.get('166'), size: [C.size(C.get('166')), C.size(w.find((x) => x.pack > 1))], zones: w.filter((x) => !x.zones.length).length,
      money: w.filter((x) => x.read && /[$£€]\s?\d/.test(x.best || '')).length }; });
  expect(d.n).toBe(1507); expect(d.products).toBe(4205); expect(d.skus).toBe(1507); expect(d.effective).toBe('2026-12-14'); expect(d.zones).toBe(0);
  // Every wine has been read, into a kind the app knows, with a line that says the best of it and never an amount.
  expect(d.read).toBe(d.n); expect(d.badKind).toBe(0); expect(d.noBest).toBeLessThan(d.n * 0.02); expect(d.money).toBe(0);
  for (const k of ['red', 'white', 'rosé', 'sparkling']) expect(d.kinds).toContain(k);
  // No price of any sort is in the catalogue: the sheet has none, and we don't invent one.
  expect(d.keys.filter((k) => /price|cost|retail|wholesale/i.test(k))).toEqual([]);
  expect(d.mateus.name).toMatch(/Mateus/); expect(d.mateus.type).toBe('rosé'); expect(d.mateus.country).toBe('Portugal'); expect(d.mateus.producer).toBe('Sogrape Vinhos de Portugal, SA');
  expect(d.size[0]).toBe('750 mL'); expect(d.size[1]).toMatch(/^\d+ x \d/);
});

test('search and filters narrow the catalogue, and the kind pills count what is left', async ({ page }) => {
  await open(page, { vp: { width: 1440, height: 900 } });
  await page.getByTestId('retail-search').fill('pinot grigio');
  const n = Number((await page.getByTestId('retail-count').textContent()).replace(/\D/g, '')); expect(n).toBeGreaterThan(50); expect(n).toBeLessThan(250);
  await expect(page.getByTestId('retail-wine').first()).toContainText(/Pinot Grigio/i);
  // An accent typed or not finds the same wines, and a producer or a place is searched too.
  await page.getByTestId('retail-search').fill('rose mateus'); await expect(page.getByTestId('retail-wine').first()).toContainText('Mateus');
  await page.getByTestId('retail-search').fill('');
  await page.getByTestId('retail-kind-sparkling').click(); await expect(page.getByTestId('retail-kind-sparkling')).toHaveAttribute('aria-pressed', 'true');
  const sparkling = Number((await page.getByTestId('retail-count').textContent()).replace(/\D/g, '')); expect(sparkling).toBeGreaterThan(40); expect(sparkling).toBeLessThan(400);
  await page.getByTestId('retail-country').selectOption('Italy');
  const italian = Number((await page.getByTestId('retail-count').textContent()).replace(/\D/g, '')); expect(italian).toBeLessThan(sparkling); expect(italian).toBeGreaterThan(5);
  await page.getByTestId('retail-clear').click(); await expect(page.getByTestId('retail-count')).toHaveText('1,507 wines');
  // The local flag is the sheet's own.
  await page.getByTestId('retail-f-local').click();
  expect(await page.evaluate(() => RetailCatalogue.wines().filter((w) => w.vqa).length)).toBe(Number((await page.getByTestId('retail-count').textContent()).replace(/\D/g, '')));
  await page.getByTestId('retail-search').fill('zzzz no such wine'); await expect(page.getByTestId('retail-none')).toBeVisible();
});

test('a wine card shows the reading as ours, the sheet\'s facts and the two legal price floors', async ({ page }) => {
  await open(page, { vp: { width: 1440, height: 900 } });
  await page.getByTestId('retail-search').fill('mateus rose'); await page.locator(`[data-sku="${MATEUS}"]`).click();
  const card = page.getByTestId('retail-card'); await expect(card).toContainText('Mateus');
  await expect(card).toContainText('Rosé'); await expect(page.getByTestId('retail-card-best')).not.toBeEmpty();
  await expect(page.getByTestId('retail-card-basis')).toContainText("Vinny's reading"); await expect(page.getByTestId('retail-card-basis')).toContainText('Our estimate');
  await expect(page.getByTestId('retail-floor-buy')).toContainText('$9.55'); await expect(page.getByTestId('retail-floor-sell')).toContainText('$10.95');
  await expect(card).toContainText('not what it costs'); await expect(card).toContainText('LCBO SKU'); await expect(card).toContainText('166'); await expect(card).toContainText('Charton Hobbs');
  await expect(card).toContainText('All 5'); await expect(card).toContainText('June 1, 1962');
  // A style word explains itself from a blue ? on white, set clear of the word.
  const why = card.getByTestId('retail-style-why').first(); expect(await why.evaluate((el) => { const q = el.querySelector('span'), c = getComputedStyle(q), r = document.createRange(); r.selectNodeContents(el.firstChild); return { bg: c.backgroundColor, gap: q.getBoundingClientRect().left - r.getBoundingClientRect().right, blue: (() => { const [a, b, d] = c.color.match(/\d+/g).map(Number); return d > a + 80 && d > b; })() }; })).toMatchObject({ bg: 'rgb(255, 255, 255)', blue: true });
  expect(await why.evaluate((el) => { const q = el.querySelector('span'), r = document.createRange(); r.selectNodeContents(el.firstChild); return q.getBoundingClientRect().left - r.getBoundingClientRect().right; })).toBeGreaterThanOrEqual(8);
  await why.click(); await expect(card).toContainText('How heavy it feels');
  // Nothing on the card says what the wine costs.
  expect((await card.textContent()).match(/\$\d/g).length).toBe(3); // the two floors and the deposit
  await page.keyboard.press('Escape'); await expect(card).toHaveCount(0);
});

test('the price floors follow the published tables, and a size the tables lack is worked out by their rule', async ({ page }) => {
  await open(page);
  const f = await page.evaluate(() => { const M = RetailMarket, w = (ml, abv, type) => ({ ml, abv, type });
    return { b750: M.floorBuy(w(750, 12.5)), s750: M.floorSell(w(750, 12.5)), bLow: M.floorBuy(w(250, 5.5)), bHigh: M.floorBuy(w(250, 12)), bFort: M.floorBuy(w(750, 19.5)), bFortType: M.floorBuy(w(750, 17, 'fortified')),
      s1500: M.floorSell(w(1500, 12)), s4000: M.floorSell(w(4000, 12)), s187: M.floorSell(w(187, 12)), s700: M.floorSell(w(700, 12)), s735: M.floorSell(w(735, 12)), s6000: M.floorSell(w(6000, 12)), none: M.floorSell(w(null, 12)), money: M.money(1234.5) }; });
  expect(f.b750).toBe(9.55); expect(f.s750).toBe(10.95); expect(f.bLow).toBe(3.6); expect(f.bHigh).toBe(4.1); expect(f.bFort).toBe(10.45); expect(f.bFortType).toBe(10.45);
  expect(f.s1500).toBe(20.15); expect(f.s4000).toBe(49.35);
  // From the next smaller size by volume ($0.85 for 50 mL would be $3.18 at 187 mL)...
  expect(f.s187).toBe(3.18); expect(f.s700).toBe(10.5);
  // ...and never above the next larger size's price.
  expect(f.s735).toBe(10.87); expect(f.s6000).toBe(73.5); expect(f.none).toBeNull(); expect(f.money).toBe('$1,234.50');
});

test('ticking a wine carries it; its count and prices are kept on the server and give a margin or a warning', async ({ page }) => {
  const { kept, calls, errors } = await open(page, { vp: { width: 1440, height: 900 } });
  await page.getByTestId('retail-search').fill('mateus rose');
  await page.locator(`[data-sku="${MATEUS}"]`).getByTestId('retail-tick').click();
  await expect(page.getByTestId('retail-tab-count')).toHaveText(' (1)'); await expect.poll(() => kept.has(MATEUS)).toBe(true);
  await page.locator(`[data-sku="${MATEUS}"]`).click();
  await page.getByTestId('retail-card-count').fill('12'); await page.getByTestId('retail-card-cost').fill('10.40'); await page.getByTestId('retail-card-shelf').fill('13.95'); await page.getByTestId('retail-card-shelf').press('Enter');
  await expect(page.getByTestId('retail-margin').first()).toHaveText('$3.55 · 25%');
  await expect.poll(() => kept.get(MATEUS) && kept.get(MATEUS).shelf).toBe(13.95); expect(kept.get(MATEUS).count).toBe(12); expect(kept.get(MATEUS).cost).toBe(10.4);
  // A shelf price under the legal minimum is said, with the minimum.
  await page.getByTestId('retail-card-shelf').fill('10.50'); await page.getByTestId('retail-card-shelf').press('Enter');
  await expect(page.getByTestId('retail-under').first()).toContainText('Under the minimum of $10.95');
  // Nothing that isn't a number is kept.
  await page.getByTestId('retail-card-count').fill('lots'); await page.getByTestId('retail-card-count').press('Enter');
  await expect(page.getByTestId('retail-error')).toContainText("isn't a number"); expect(kept.get(MATEUS).count).toBe(12);
  await page.getByTestId('retail-card-close').click();
  // The range lives on the server and in memory, never on the device: only the sign-in and folded cards are there.
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k !== 'vstore_login_v1' && k !== 'vstore_fold_v1'))).toEqual([]);
  expect(calls.every((c) => ['login', 'range', 'set', 'learn'].includes(c.op))).toBe(true); expect(errors).toEqual([]);
});

test('a change the server refuses is put back and said', async ({ page }) => {
  await open(page, { vp: { width: 1440, height: 900 } });
  await page.route('**/store-api', (route) => route.fulfill({ status: 502, json: { error: "The store couldn't be reached just now." } }));
  await page.getByTestId('retail-wine').first().getByTestId('retail-tick').click();
  await expect(page.getByTestId('retail-error')).toContainText("wasn't saved"); await expect(page.getByTestId('retail-tab-count')).toHaveText(' (0)');
  await expect(page.getByTestId('retail-wine').first().getByTestId('retail-tick')).toHaveAttribute('aria-checked', 'false');
});

test('My range shows the store in figures, each wine with its prices, and the range beside the catalogue', async ({ page }) => {
  const mine = await (async () => { await open(page); return page.evaluate(() => { const C = RetailCatalogue, pick = (kind, n) => C.wines().filter((w) => w.type === kind && w.ml === 750).slice(0, n).map((w) => w.sku); return [...pick('red', 3), ...pick('white', 2), ...pick('sparkling', 1)]; }); })();
  const range = mine.map((sku, i) => ({ sku, count: i === 0 ? 0 : 6, cost: 10, shelf: i === 1 ? 9.95 : 12.5, updated_by: 'carey', updated_at: '2026-12-18T12:00:00Z' }));
  range.push({ sku: '99999999', count: 1, cost: null, shelf: null, updated_by: 'carey', updated_at: '2026-12-18T12:00:00Z' }); // a wine since dropped from the catalogue
  const { errors } = await open(page, { vp: { width: 1440, height: 900 }, range });
  await page.getByTestId('retail-tab-range').click();
  const R = page.getByTestId('retail-range'); await expect(R).toContainText('7 wines'); await expect(R).toContainText('most of them red');
  await expect(page.getByTestId('retail-tile-wines')).toContainText('7'); await expect(page.getByTestId('retail-tile-under')).toContainText('1');
  await expect(page.getByTestId('retail-tile-margin')).toContainText('%'); await expect(page.getByTestId('retail-gone')).toContainText('no longer in the catalogue');
  expect(await page.getByTestId('retail-carried').getByTestId('retail-wine').count()).toBe(6);
  // Beside the catalogue: what they carry first, then what they carry none of; a row opens the ones they don't carry.
  const rows = page.getByTestId('retail-against-row'); await expect(rows.first()).toContainText('Red'); await expect(rows.first()).toContainText('3 of');
  await expect(page.getByTestId('retail-against')).toContainText('None of');
  await page.getByTestId('retail-dim-country').click(); await expect(rows.first()).toContainText(' of ');
  await page.getByTestId('retail-dim-kind').click(); await rows.first().click();
  await expect(page.getByTestId('retail-kind-red')).toHaveAttribute('aria-pressed', 'true'); await expect(page.getByTestId('retail-f-notmine')).toHaveAttribute('aria-pressed', 'true');
  const reds = await page.evaluate(() => RetailCatalogue.wines().filter((w) => w.type === 'red').length);
  await expect(page.getByTestId('retail-count')).toHaveText(`${(reds - 3).toLocaleString('en')} wines`);
  // A card folds to a line of what's in it and stays folded.
  await page.getByTestId('retail-tab-range').click(); await page.getByTestId('retail-carried').getByTestId('retail-fold').click();
  await expect(page.getByTestId('retail-carried').getByTestId('retail-fold-summary')).toContainText('7 wines');
  await page.reload(); await page.getByTestId('retail-tab-range').click(); await expect(page.getByTestId('retail-carried').getByTestId('retail-fold-summary')).toBeVisible();
  expect(errors).toEqual([]);
});

test('with nothing carried, My range says how to start', async ({ page }) => {
  await open(page); await page.getByTestId('retail-tab-range').click();
  await expect(page.getByTestId('retail-range-empty')).toContainText('Tick the wines you carry'); await page.getByTestId('retail-range-start').click(); await expect(page.getByTestId('retail-catalogue')).toBeVisible();
});

test('the accent is blue: no crimson or gold anywhere, and a filled pill or button has text that reads on it', async ({ page }) => {
  await open(page, { vp: { width: 1440, height: 900 }, range: [{ sku: MATEUS, count: 3, cost: 10, shelf: 12, updated_by: 'carey', updated_at: 't' }] });
  const scan = () => page.evaluate(() => { const rgb = (s) => (String(s).match(/[\d.]+/g) || []).slice(0, 4).map(Number), lum = (c) => { const L = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * L[0] + 0.7152 * L[1] + 0.0722 * L[2]; };
    const bad = [], low = []; const near = (c, t) => Math.abs(c[0] - t[0]) + Math.abs(c[1] - t[1]) + Math.abs(c[2] - t[2]) < 40;
    // A wine's kind keeps the consumer app's wine colours (a red's is the lifted crimson), so those exact colours are allowed.
    const probe = document.createElement('i'); document.body.appendChild(probe); const wine = Object.values(_TYPE_COLORS).map((h) => { probe.style.color = _DECK_DARK.lift(h); return rgb(getComputedStyle(probe).color).slice(0, 3).join(); }); probe.remove();
    for (const el of document.querySelectorAll('[data-testid=retail-root] *')) { const cs = getComputedStyle(el);
      for (const p of ['color', 'backgroundColor', 'borderTopColor']) { const c = rgb(cs[p]); if (c.length < 3 || c[3] === 0 || wine.includes(c.slice(0, 3).join())) continue; if (near(c, [139, 26, 47]) || near(c, [224, 90, 116]) || near(c, [212, 168, 75])) bad.push(el.tagName + ' ' + p + ' ' + cs[p]); }
      const bg = rgb(cs.backgroundColor); if ((el.hasAttribute('data-pill') || el.hasAttribute('data-retail-btn') || el.getAttribute('role') === 'checkbox') && bg.length >= 3 && (bg[3] === undefined || bg[3] === 1)) { const a = lum(bg), b = lum(rgb(cs.color)), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (ratio < 4.5) low.push((el.textContent || '').trim().slice(0, 30) + ' ' + ratio.toFixed(1)); } }
    return { bad: [...new Set(bad)], low }; });
  await page.getByTestId('retail-kind-red').click(); await page.getByTestId('retail-f-local').click();
  let r = await scan(); expect(r.bad).toEqual([]); expect(r.low).toEqual([]);
  await page.getByTestId('retail-clear').click(); await page.getByTestId('retail-search').fill('mateus rose'); await page.locator(`[data-sku="${MATEUS}"]`).click(); await page.waitForSelector('[data-testid=retail-card]');
  r = await scan(); expect(r.bad).toEqual([]); expect(r.low).toEqual([]);
  await page.getByTestId('retail-card-close').click(); await page.getByTestId('retail-tab-range').click(); await page.waitForSelector('[data-testid=retail-against]');
  r = await scan(); expect(r.bad).toEqual([]); expect(r.low).toEqual([]);
  expect(await page.evaluate(() => [RetailBrand.BLUE, inkOn(RetailBrand.BLUE), C.cr])).toEqual(['#4DA3FF', '#151515', '#4DA3FF']);
});

test('Profile: the signed-in name top right opens it, and the store keeps its address and an Ontario postal code on the server', async ({ page }) => {
  const { errors, calls } = await open(page, { vp: { width: 1280, height: 860 } });
  await expect(page.getByTestId('retail-user')).toContainText('carey'); await page.getByTestId('retail-user').click();
  await expect(page.getByTestId('retail-p-user')).toHaveText('carey'); await expect(page.getByTestId('retail-p-name')).toHaveValue('Demo Store'); await expect(page.getByTestId('retail-p-save')).toHaveAttribute('aria-disabled', 'true');
  await page.getByTestId('retail-p-address').fill('1 Main Street West'); await page.getByTestId('retail-p-city').fill('Bancroft'); await page.getByTestId('retail-p-zone').selectOption('Z2');
  // A code from another province isn't taken, and nothing is sent.
  await page.getByTestId('retail-p-postal').fill('V6B 1A1'); await expect(page.getByTestId('retail-p-postal-wrong')).toContainText('K, L, M, N or P'); await page.getByTestId('retail-p-save').click(); expect(calls.filter((c) => c.op === 'store')).toEqual([]);
  await page.getByTestId('retail-p-postal').fill('k0l1c0'); await page.getByTestId('retail-p-save').click(); await expect(page.getByTestId('retail-p-msg')).toHaveText('Saved.');
  expect(calls.filter((c) => c.op === 'store')).toEqual([{ op: 'store', name: 'Demo Store', address: '1 Main Street West', city: 'Bancroft', postal: 'K0L 1C0', zone: 'Z2', region: 'ON', country: 'ca' }]);
  await expect(page.getByTestId('retail-p-postal')).toHaveValue('K0L 1C0'); await expect(page.getByTestId('retail-store')).toContainText('Bancroft');
  expect(errors).toEqual([]);
});

test("the LCBO's shelf price is looked up one wine at a time, against a daily cap, and set beside the store's own", async ({ page }) => {
  const { errors, calls } = await open(page, { vp: { width: 1280, height: 860 }, range: [{ sku: MATEUS, count: 3, cost: 10, shelf: 12.95, updated_by: 'carey', updated_at: 't' }], used: 8 });
  await page.getByTestId('retail-search').fill('mateus rose'); await page.locator(`[data-sku="${MATEUS}"]`).click();
  const shop = page.getByTestId('retail-shop'); await expect(shop.getByTestId('retail-shop-left')).toHaveText('2 of 10 lookups left today');
  await expect(shop.getByTestId('retail-shop-link')).toHaveAttribute('href', 'https://www.lcbo.com/en/sogrape-mateus-ros-c-166');
  await shop.getByTestId('retail-shop-look').click();
  await expect(shop.getByTestId('retail-shop-price')).toContainText('$12.00'); await expect(shop.getByTestId('retail-shop-gap')).toContainText('$0.95'); await expect(shop.getByTestId('retail-shop-gap')).toContainText('You charge more');
  expect(calls.filter((c) => c.op === 'shelf')).toEqual([{ op: 'shelf', sku: MATEUS, page: 'sogrape-mateus-ros-c-166' }]);
  // Once read, the price shows wherever the wine is listed: its catalogue row and its row in My range, beside the store's own.
  await page.getByTestId('retail-card-close').click(); await expect(page.locator(`[data-sku="${MATEUS}"]`).getByTestId('retail-row-shop')).toContainText('$12.00');
  await page.getByTestId('retail-tab-range').click(); const cell = page.getByTestId('retail-range-shop');
  await expect(cell.getByTestId('retail-range-shop-price')).toHaveText('$12.00'); await expect(cell.getByTestId('retail-range-shop-gap')).toHaveText('You: +$0.95');
  await page.getByTestId('retail-tab-catalogue').click(); await page.getByTestId('retail-search').fill('mateus rose'); await page.locator(`[data-sku="${MATEUS}"]`).click();
  // At the cap the button is off and the server's own words show if it is asked anyway.
  await page.getByTestId('retail-card-close').click(); await page.getByTestId('retail-search').fill('yellow tail shiraz'); await page.locator('[data-testid=retail-wine]').first().click();
  await page.getByTestId('retail-shop-look').click(); await expect(page.getByTestId('retail-shop-price')).toBeVisible();
  await page.getByTestId('retail-card-close').click(); await page.getByTestId('retail-search').fill('santa margherita pinot grigio'); await page.locator('[data-testid=retail-wine]').first().click();
  await expect(page.getByTestId('retail-shop-left')).toHaveText('No lookups left today'); await expect(page.getByTestId('retail-shop-look')).toHaveAttribute('aria-disabled', 'true');
  // A wine the shop site has no page for says so, with a search link and no button.
  const none = await page.evaluate(() => RetailCatalogue.wines().find((w) => !w.page).sku); await page.getByTestId('retail-card-close').click(); await page.evaluate((sku) => window.__open && window.__open(sku), none);
  expect(await page.evaluate(() => { const w = RetailCatalogue.wines().find((x) => !x.page); return RetailMarket.shopUrl(w) === 'https://www.lcbo.com/en/catalogsearch/result/?q=' + w.sku; })).toBe(true);
  expect(await page.evaluate(() => RetailCatalogue.wines().filter((w) => w.page).length)).toBeGreaterThan(1200);
  expect(errors).toEqual([]);
});

test('Your area: with no address it asks for one; with one it shows who lives in each ring, their income against the province and the nearest LCBO', async ({ page }) => {
  let { errors } = await open(page, { vp: { width: 1280, height: 900 } });
  await page.getByTestId('retail-tab-area').click(); await expect(page.getByTestId('retail-area-unplaced')).toContainText('Add your street address'); await page.getByTestId('retail-area-profile').click(); await expect(page.getByTestId('retail-profile')).toBeVisible();
  // Saving an address places the store, and the page then has its figures.
  await page.getByTestId('retail-p-address').fill('1 Hastings St N'); await page.getByTestId('retail-p-postal').fill('K0L 1C0'); await page.getByTestId('retail-p-save').click(); await expect(page.getByTestId('retail-p-msg')).toHaveText('Saved.');
  await page.getByTestId('retail-tab-area').click(); await expect(page.getByTestId('retail-area')).toBeVisible();
  await expect(page.getByTestId('retail-area-head')).toContainText('1 LCBO store within 2 km'); await expect(page.getByTestId('retail-area-head')).toContainText('1.6 km');
  await expect(page.getByTestId('retail-area-pop')).toContainText('3,100'); await expect(page.getByTestId('retail-area-income')).toContainText('$68,000'); await expect(page.getByTestId('retail-area-income')).toContainText("25% below Ontario's $91,000");
  await expect(page.getByTestId('retail-area-adults')).toContainText('2,580'); await expect(page.getByTestId('retail-income-bars')).toContainText('Under $40k'); await expect(page.getByTestId('retail-income-bars')).toContainText('28%');
  await expect(page.getByTestId('retail-outlet')).toHaveCount(2); await expect(page.getByTestId('retail-area-source')).toContainText('OpenStreetMap');
  // A ring with no census area's centre in it is estimated from the area the store is in, and says so.
  await page.getByTestId('retail-ring-0_5').click(); await expect(page.getByTestId('retail-area-est')).toContainText('estimate'); await expect(page.getByTestId('retail-area-pop')).toContainText('97');
  expect(await page.evaluate(() => { const o = RetailAround.ring(0.5), n = RetailAround.data.nearest; return o.est && o.pop === Math.round(n.pop * Math.PI * 0.25 / n.land_km2) && o.income === n.income; })).toBe(true);
  await page.getByTestId('retail-ring-15').click(); await expect(page.getByTestId('retail-area-pop')).toContainText('9,800'); await expect(page.getByTestId('retail-area-est')).toHaveCount(0);
  await expect(page.getByTestId('retail-area-prices')).toContainText('Type a shelf price');
  expect(errors).toEqual([]);
});

test('Your area has a real map: the store pinned at its centre, the ring to scale, a pin on each LCBO in view, zooming with the ring', async ({ page }) => {
  const shops = [{ id: 'a', name: 'LCBO', city: 'Bancroft', address: '315 Hastings St N', lat: 45.0655, lng: -77.8611, km: 1.24 }, { id: 'b', name: 'LCBO', city: 'Bird\'s Creek', address: '', lat: 45.056, lng: -77.70, km: 12 }];
  const { errors, tiles } = await open(page, { vp: { width: 1280, height: 900 }, placed: true, around: { ...AROUND, outlets_map: shops } });
  await page.getByTestId('retail-tab-area').click(); const map = page.getByTestId('retail-map'); await expect(map).toBeVisible();
  await expect(map.getByTestId('retail-map-store')).toHaveCount(1); await expect(map.getByTestId('retail-map-credit')).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright');
  // At 2 km only the shop 1.2 km away is in view, inside the ring; the ring's label says who lives in it.
  await expect(map.getByTestId('retail-map-shop')).toHaveCount(1); await expect(map.getByTestId('retail-map-ring-2')).toContainText('2 km · 3,100 people');
  const geo = await page.evaluate((sh) => { const el = document.querySelector('[data-testid=retail-map]'), W = el.clientWidth, H = el.clientHeight, st = RetailRange.store, V = RetailAround.view(st, 2, W, H), c = V.at(st.lat, st.lng), p = V.at(sh.lat, sh.lng);
    const box = (q) => q.getBoundingClientRect(), m = box(el), pin = box(el.querySelector('[data-testid=retail-map-store]')), imgs = [...el.querySelectorAll('img')].map(box);
    return { centre: Math.abs(c.x - W / 2) < 0.01 && Math.abs(c.y - H / 2) < 0.01, ring: V.px(2) / (Math.min(W, H) / 2), d: Math.hypot(p.x - c.x, p.y - c.y) / V.px(sh.km), north: p.y < c.y, pinAt: Math.abs((pin.left + pin.right) / 2 - (m.left + m.right) / 2) < 1.5 && Math.abs(pin.bottom - (m.top + m.bottom) / 2) < 2.5,
      covered: imgs.length > 0 && Math.min(...imgs.map((b) => b.left)) <= m.left + 1 && Math.max(...imgs.map((b) => b.right)) >= m.right - 1 && Math.min(...imgs.map((b) => b.top)) <= m.top + 1 && Math.max(...imgs.map((b) => b.bottom)) >= m.bottom - 1, z: V.z }; }, shops[0]);
  expect(geo.centre).toBe(true); expect(geo.pinAt).toBe(true); expect(geo.covered).toBe(true); expect(geo.north).toBe(true);
  expect(geo.ring).toBeCloseTo(0.8, 2); expect(geo.d).toBeGreaterThan(0.97); expect(geo.d).toBeLessThan(1.03);
  expect(tiles.length).toBeGreaterThan(0); expect(tiles.every((u) => new RegExp(`/${geo.z}/\\d+/\\d+\\.png$`).test(u))).toBe(true);
  // A wider ring zooms out and brings the far shop in; a closer one zooms in.
  const z2 = Number(await map.getAttribute('data-zoom')); await page.getByTestId('retail-ring-15').click(); await expect(map.getByTestId('retail-map-shop')).toHaveCount(2);
  expect(Number(await map.getAttribute('data-zoom'))).toBeLessThan(z2); await expect(map.getByTestId('retail-map-ring-2')).toHaveCount(1);
  await page.getByTestId('retail-ring-0_5').click(); expect(Number(await map.getAttribute('data-zoom'))).toBeGreaterThan(z2);
  expect(errors).toEqual([]);
});

test('Your area: with no LCBO within 5 km it says so and how many people that leaves, and sets the range\'s prices beside the area', async ({ page }) => {
  const far = { ...AROUND, outlets: [{ id: 'n2', name: 'LCBO', city: 'Maynooth', address: '', lat: 45.23, lng: -77.94, km: 20.4 }], outlet_counts: [0.5, 2, 5, 15].map((r) => ({ r, n: 0 })) };
  const { errors } = await open(page, { vp: { width: 390, height: 844 }, placed: true, around: far, range: [['166', 12.95], ['620', 10.95], ['44194', 24.95]].map(([sku, shelf]) => ({ sku, count: 1, cost: 9, shelf, updated_by: 'carey', updated_at: 't' })) });
  await page.getByTestId('retail-tab-area').click();
  await expect(page.getByTestId('retail-area-head')).toContainText('The nearest LCBO is 20 km away'); await expect(page.getByTestId('retail-area-head')).toContainText('9,800 people live within 15 km of you, with none closer');
  await expect(page.getByTestId('retail-area-read')).toContainText('1 of your 3 priced wines is $20 or more'); await expect(page.getByTestId('retail-price-bars')).toContainText('33%');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

// ── Training (docs/store.md "Training"): the basics by kind of wine, then how to sell each wine carried; one person's own progress.
const answer = async (page, right = true) => { const q = page.getByTestId('retail-quiz'), a = Number(await q.getAttribute('data-answer')); await page.getByTestId('retail-quiz-opt').nth(right ? a : (a + 1) % 4).click(); await expect(page.getByTestId('retail-quiz-why')).toBeVisible(); await page.getByTestId('retail-quiz-next').click(); };

test('the basics are checked text: eight courses, every question a fair choice of four with its reason', async () => {
  const T = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/retail-training.json'), 'utf8')), ids = T.courses.map((c) => c.id);
  expect(ids).toEqual(['red', 'white', 'sparkling', 'rose', 'fortified', 'dessert', 'orange', 'counter']);
  expect(T.courses.filter((c) => c.tier === 'first').map((c) => c.id)).toEqual(['red', 'white', 'sparkling', 'rose']); expect(T.courses.filter((c) => c.tier === 'second').map((c) => c.id)).toEqual(['fortified', 'dessert', 'orange']);
  const seen = new Set(); let longest = 0, all = 0;
  for (const c of T.courses) { expect(c.lessons.length, c.id).toBeGreaterThanOrEqual(2); expect(c.qs.length, c.id).toBeGreaterThanOrEqual(4);
    for (const l of c.lessons) { expect(l.id).toMatch(/^[a-z0-9-]{1,24}$/); expect(l.points.length, c.id + ' ' + l.id).toBeGreaterThanOrEqual(3); }
    for (const q of c.qs) { expect(q.id, c.id).toMatch(/^[a-z0-9-]{1,24}$/); expect(seen.has(c.id + q.id)).toBe(false); seen.add(c.id + q.id);
      expect(q.options.length, c.id + ' ' + q.id).toBe(4); expect(new Set(q.options.map((o) => o.toLowerCase())).size, c.id + ' ' + q.id).toBe(4); expect(q.why.length, c.id + ' ' + q.id).toBeGreaterThan(20);
      // The right answer is never the only long one, and nothing here is a market's own word or a price.
      const len = q.options.map((o) => o.length); expect(len[0], c.id + ' ' + q.id + ' gives itself away by length').toBeLessThanOrEqual(Math.max(...len.slice(1)) * 1.3); all++; if (len[0] > Math.max(...len.slice(1))) longest++; } }
  expect(longest / all, 'picking the longest answer must not pass the course').toBeLessThan(0.4);
  expect(JSON.stringify(T)).not.toMatch(/LCBO|Ontario|VQA|\$\d|dearest|dearer/);
});

test('Training: lessons, then rounds of what was missed and what is new, never a repeat, and progress is saved for the person', async ({ page }) => {
  const { errors, calls, learned } = await open(page, { vp: { width: 1440, height: 900 } });
  await page.getByTestId('retail-tab-train').click();
  await expect(page.getByTestId('retail-train-head')).toContainText("You're a Newcomer. Learner is next."); await expect(page.getByTestId('retail-train')).toContainText('your own progress, carey');
  await expect(page.getByTestId('retail-train-meter')).toContainText('0 of 4 courses at Learner'); await expect(page.getByTestId('retail-hold')).toHaveCount(1);
  await expect(page.getByTestId('retail-train-nowines')).toBeVisible();
  for (const id of ['red', 'white', 'sparkling', 'rose', 'fortified', 'dessert', 'orange', 'counter']) await expect(page.getByTestId('retail-course-row-' + id)).toBeVisible();
  await expect(page.getByTestId('retail-train-next')).toContainText('Start Red'); await page.getByTestId('retail-train-next').click();
  await expect(page.getByTestId('retail-course-red')).toBeVisible(); await expect(page.getByTestId('retail-course-progress')).toContainText('The basics: 0 of 3 lessons');
  // The questions come first; the step's lessons sit under them.
  const [ask, les] = await Promise.all([page.getByTestId('retail-course-ask').boundingBox(), page.getByTestId('retail-lessons-step').boundingBox()]); expect(ask.y).toBeLessThan(les.y);
  for (let i = 0; i < 3; i++) await page.locator('[data-testid^=retail-lesson-got-]').first().click();
  // Once each is marked Got it, the course shows only its questions.
  await expect(page.getByTestId('retail-lessons-step')).toHaveCount(0); await expect(page.locator('[data-testid^=retail-lesson-]')).toHaveCount(0);
  await expect(page.getByTestId('retail-course-progress')).toHaveText('The basics · 0 questions right'); await expect(page.getByTestId('retail-course-quiz')).toBeVisible();
  expect(Object.keys(learned['course:red'].read).length).toBe(3);
  // With no bank to hand the course asks the six written with it. A round of five, one missed: the miss is kept.
  await expect(page.getByTestId('retail-course-next')).toContainText('Learner: 6 right first time at The basics (0 so far)');
  await page.getByTestId('retail-course-quiz').click();
  // A round has the question at the top: the course's header steps aside while it runs.
  await expect(page.getByTestId('retail-course-levels')).toHaveCount(0); await expect(page.getByTestId('retail-course-progress')).toHaveCount(0);
  const missed = await page.getByTestId('retail-quiz').getAttribute('data-qid'); await answer(page, false); for (let i = 0; i < 4; i++) await answer(page);
  await expect(page.getByTestId('retail-quiz-end')).toContainText('4 of 5'); await expect(page.getByTestId('retail-quiz-left')).toContainText('The one you missed comes back');
  expect(Object.keys(learned['course:red'].right).length).toBe(4); expect(learned['course:red'].miss).toEqual({ [missed]: 1 }); expect(Object.keys(learned['course:red'].first).length).toBe(4);
  // The next round is only what is left: the one missed and the one not yet asked. It is never padded with known ones.
  await page.getByTestId('retail-quiz-again').click(); const ids = [];
  for (let i = 0; i < 2; i++) { ids.push(await page.getByTestId('retail-quiz').getAttribute('data-qid')); await expect(page.getByTestId('retail-quiz')).toContainText('of 2'); await answer(page); }
  expect(ids).toContain(missed); expect(ids.every((id) => id === missed || !learned['course:red'].first[id] || ids.includes(id))).toBe(true);
  await expect(page.getByTestId('retail-quiz-end')).toContainText('2 for 2'); await expect(page.getByTestId('retail-quiz-up')).toContainText('Red has reached Learner'); // every question at the step right
  await expect(page.getByTestId('retail-quiz-levels')).toHaveAttribute('data-level', '1'); await expect(page.getByTestId('retail-quiz-again')).toHaveCount(0); await page.getByTestId('retail-quiz-done').click();
  await expect(page.getByTestId('retail-course-all')).toContainText('answered every question here'); await expect(page.getByTestId('retail-course-quiz')).toHaveCount(0);
  // At Learner the next step's lessons come up.
  await expect(page.getByTestId('retail-lessons-step')).toHaveAttribute('data-step', '2'); await expect(page.getByTestId('retail-lessons-step')).toContainText('Lessons for Grapes and styles');
  expect(Object.keys(learned['course:red'].right).length).toBe(6); expect(learned['course:red'].first[missed]).toBeFalsy();
  expect(calls.filter((c) => c.op === 'learn_save').every((c) => c.key === 'course:red')).toBe(true); expect(calls.some((c) => c.op === 'questions' && c.course === 'red')).toBe(true);
  // It is the server's copy: a fresh page shows red a step up, the person still a Newcomer overall, and what's next.
  await page.reload(); await page.waitForSelector('[data-testid=retail-catalogue]'); await page.getByTestId('retail-tab-train').click();
  await expect(page.getByTestId('retail-course-level-red')).toHaveText('Learner'); await expect(page.getByTestId('retail-course-level-white')).toHaveText('Newcomer');
  await expect(page.getByTestId('retail-train-level')).toHaveText('Newcomer'); await expect(page.getByTestId('retail-next-card')).toContainText('White wine'); await expect(page.getByTestId('retail-train-meter')).toContainText('1 of 4 courses at Learner');
  expect(errors).toEqual([]);
});

const BANK = (course, per = 12) => [1, 2, 3, 4, 5].flatMap((d) => Array.from({ length: per }, (_, i) => ({ id: `${d}-q${i}`, depth: d, q: `A customer asks about ${course}, step ${d}, number ${i}?`, options: [`Right ${d} ${i}`, 'Wrong one', 'Wrong two', 'Wrong three'], why: 'Because that is the answer a customer needs.' })));
const firsts = (d, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${d}-q${i}`, 1]));

test('Training: the shared bank keeps new questions coming, harder as the level rises, and a level is ten right first time', async ({ page }) => {
  const had = firsts(1, 9);
  const { errors, learned } = await open(page, { vp: { width: 1440, height: 900 }, bank: { red: BANK('red') }, learn: { 'course:red': { read: {}, right: { ...had }, first: { ...had }, miss: { '1-q9': 1 } } } });
  await page.getByTestId('retail-tab-train').click(); await expect(page.getByTestId('retail-course-level-red')).toHaveText('Newcomer'); await page.getByTestId('retail-course-row-red').click();
  await expect(page.getByTestId('retail-course-next')).toContainText('Learner: 10 right first time at The basics (9 so far)');
  // The round: the one missed before among new ones at the step being worked on, none of them already right.
  await page.getByTestId('retail-course-quiz').click(); const one = [];
  for (let i = 0; i < 5; i++) { const id = await page.getByTestId('retail-quiz').getAttribute('data-qid'); one.push(id); expect(had[id]).toBeFalsy(); expect(id).not.toMatch(/^[2-5]-/); await answer(page); }
  expect(one).toContain('1-q9'); expect(new Set(one).size).toBe(5);
  await expect(page.getByTestId('retail-quiz-up')).toContainText('Red has reached Learner'); await expect(page.getByTestId('retail-quiz-next-level')).toHaveText('10 more right first time at grapes and styles and Red reaches Confident.');
  expect(Object.keys(learned['course:red'].first).length).toBe(13); expect(learned['course:red'].first['1-q9']).toBeFalsy(); // right, but not first time
  await expect(page.getByTestId('retail-quiz-left')).toContainText('All new next round');
  // Now a Learner, so the next round is from the second step.
  await page.getByTestId('retail-quiz-again').click();
  for (let i = 0; i < 5; i++) { const id = await page.getByTestId('retail-quiz').getAttribute('data-qid'); expect(id).toMatch(/^2-/); expect(one).not.toContain(id); await answer(page, i > 0); }
  await expect(page.getByTestId('retail-quiz-end')).toContainText('4 of 5'); await expect(page.getByTestId('retail-quiz-up')).toHaveCount(0); await expect(page.getByTestId('retail-quiz-next-level')).toContainText('6 more right first time');
  // Levels as figures: each step passed in turn, and overall the lowest of the four first courses.
  const L = await page.evaluate(() => { const R = RetailLearn, f = (n) => { const o = {}; for (let d = 1; d <= n; d++) for (let i = 0; i < 10; i++) o[`${d}-q${i}`] = 1; return o; }, set = (id, n) => { R.state['course:' + id] = { read: Object.fromEntries(R.course(id).lessons.map((l) => [l.id, 1])), right: f(n), first: f(n), miss: {} }; };
    R.counts = {}; ['red', 'white', 'sparkling', 'rose', 'counter'].forEach((c) => { R.counts[c] = { 1: 20, 2: 20, 3: 20, 4: 20, 5: 20 }; }); R._bankAt = {};
    set('red', 5); set('white', 5); set('sparkling', 5); set('rose', 3); const a = { red: R.level('red'), rose: R.level('rose'), overall: R.summary().name, next: R.summary().next.id };
    set('rose', 5); const b = R.summary().name; R.state['course:white'].first = { ...f(1), ...Object.fromEntries(Object.keys(f(5)).filter((k) => /^[3-5]-/.test(k)).map((k) => [k, 1])) }; R.state['course:white'].right = R.state['course:white'].first;
    return { a, b, gap: R.level('white'), steps: [R.stepName('red', 2), R.stepName('counter', 2)], miss: R.depthOf('steak') }; });
  expect(L.a).toEqual({ red: 5, rose: 3, overall: 'Advisor', next: 'rose' }); expect(L.b).toBe('Wine Master'); expect(L.gap).toBe(1); // a step skipped holds the level where it is
  expect(L.steps).toEqual(['Grapes and styles', 'Serving and keeping']); expect(L.miss).toBe(1);
  expect(errors).toEqual([]);
});

test('the question bank is written fairly: an id says its depth, and a question that gives itself away is left out', async () => {
  const Q = await import('../scripts/retail-questions.mjs'), T = Q.training(), red = T.courses.find((c) => c.id === 'red');
  expect(Q.ident(3, 'What goes with steak?')).toMatch(/^3-[a-z0-9]+$/); expect(Q.ident(3, 'What goes with STEAK')).toBe(Q.ident(3, 'what goes with steak?'));
  expect(Q.seeds(red).every((q) => q.d === 1 && q.o.length === 4)).toBe(true); expect(Q.brief(red, 2)).toContain('grapes'); expect(Q.brief(T.courses.find((c) => c.id === 'counter'), 2)).toContain('Serving');
  const ok = { q: "A customer says: 'I need a red for a barbecue.' What do you offer?", o: ['A fruity Zinfandel', 'A delicate Pinot Noir', 'A chilled Beaujolais', 'An aged Rioja Reserva'], w: 'Zinfandel has the ripe fruit to stand up to smoke and sauce.' };
  expect(Q.fair(ok, 2, []).q).toMatchObject({ id: Q.ident(2, ok.q), d: 2 });
  expect(Q.fair({ ...ok, o: ['A fruity Zinfandel with ripe jammy fruit that stands up to smoke', 'Pinot Noir', 'Beaujolais', 'Rioja'] }, 2, []).no).toBe('length');
  expect(Q.fair({ ...ok, o: ['Zinfandel', 'Zinfandel', 'Beaujolais', 'Rioja'] }, 2, []).no).toBe('options'); expect(Q.fair({ ...ok, q: 'What red would you offer a customer for $20?' }, 2, []).no).toBe('market');
  expect(Q.fair(ok, 2, [{ id: Q.ident(2, ok.q), q: ok.q }]).no).toBe('repeat');
  // What has been written so far is in the same shape the loader sends, every id carrying its depth.
  if (fs.existsSync(Q.FILE)) { const F = JSON.parse(fs.readFileSync(Q.FILE, 'utf8')); let n = 0, longest = 0;
    for (const c of Object.keys(F)) { expect(T.courses.some((x) => x.id === c), c).toBe(true); const seen = new Set();
      for (const q of F[c]) { n++; expect(q.id, c).toMatch(new RegExp(`^${q.d}-[a-z0-9]{1,20}$`)); expect(seen.has(q.id), c + ' ' + q.id).toBe(false); seen.add(q.id); expect(q.o.length).toBe(4); expect(new Set(q.o.map((o) => o.toLowerCase())).size).toBe(4); expect(q.w.length).toBeGreaterThan(10);
        expect(q.q + q.o.join(' ') + q.w, c + ' ' + q.id).not.toMatch(/LCBO|Ontario|VQA|\$\d|dearest|dearer/); const len = q.o.map((o) => o.length); if (len[0] > Math.max(...len.slice(1))) longest++; } }
    if (n) expect(longest / n, 'picking the longest answer must not pass').toBeLessThan(0.5); }
});

test('an answer plays out in place: the options slide away and the verdict, what was said, the answer and why take their place', async ({ page }) => {
  const { errors } = await open(page, { vp: { width: 390, height: 844 }, bank: { red: BANK('red') }, learn: { 'course:red': { read: { what: 1, ask: 1, sell: 1 }, right: {}, first: {}, miss: {} } } });
  await page.getByTestId('retail-tab-train').click(); await page.getByTestId('retail-course-row-red').click(); await page.getByTestId('retail-course-quiz').click();
  const q = page.getByTestId('retail-quiz'), a = Number(await q.getAttribute('data-answer'));
  const right = (await page.getByTestId('retail-quiz-opt').nth(a).innerText()).trim();
  await page.getByTestId('retail-quiz-opt').nth((a + 1) % 4).click();
  await expect(q).toHaveAttribute('data-phase', 'done'); await expect(page.getByTestId('retail-quiz-opt')).toHaveCount(0);
  const why = page.getByTestId('retail-quiz-why'); await expect(why).toContainText('Not quite.'); await expect(why).toContainText('You said'); await expect(why).toContainText('The answer: ' + right);
  // The verdict and its Next fit on a phone without scrolling.
  const nb = await page.getByTestId('retail-quiz-next').boundingBox(); expect(nb.y + nb.height).toBeLessThan(844);
  await page.getByTestId('retail-quiz-next').click(); await expect(q).toHaveAttribute('data-phase', 'q'); await expect(page.getByTestId('retail-quiz-opt')).toHaveCount(4);
  expect(errors).toEqual([]);
});

test('a perfect round ends on its step ring, all four courses and the course to practice next for the level', async ({ page }) => {
  const f = (d, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${d}-q${i}`, 1]));
  const bank = Object.fromEntries(['red', 'white', 'sparkling', 'rose'].map((c) => [c, BANK(c)]));
  const read = { what: 1, ask: 1, sell: 1 }, st = (r) => ({ read, right: r, first: r, miss: {} });
  const learn = { 'course:red': st(f(1, 5)), 'course:white': st(f(1, 5)), 'course:sparkling': st(f(1, 10)), 'course:rose': st(f(1, 2)) };
  const { errors } = await open(page, { vp: { width: 390, height: 844 }, bank, learn });
  await page.getByTestId('retail-tab-train').click(); await page.getByTestId('retail-course-row-rose').click(); await page.getByTestId('retail-course-quiz').click();
  for (let i = 0; i < 5; i++) await answer(page);
  await expect(page.getByTestId('retail-quiz-perfect')).toHaveText('Perfect round'); await expect(page.getByTestId('retail-quiz-end')).toContainText('5 for 5');
  // The step's ring: the 2 held before and the 5 this round of the 10 needed.
  const ring = page.getByTestId('retail-quiz-ring'); await expect(ring).toHaveAttribute('data-had', '2'); await expect(ring).toHaveAttribute('data-now', '7'); await expect(page.getByTestId('retail-quiz-gain')).toHaveText('+5');
  await expect(page.getByTestId('retail-quiz-next-level')).toHaveText('3 more right first time at the basics and Rosé reaches Learner.');
  await expect(page.getByTestId('retail-quiz-course-rose')).toContainText('7/10'); await expect(page.getByTestId('retail-quiz-course-red')).toContainText('5/10'); await expect(page.getByTestId('retail-quiz-course-sparkling')).toContainText('✓');
  // Rosé is no longer furthest to go, so the next step is another course.
  await expect(page.getByTestId('retail-quiz-plan')).toContainText('Next: Learner');
  await expect(page.getByTestId('retail-quiz-plan')).toContainText('Rosé is 3 away. Red and White are now furthest to go (5 of 10), so Red next.');
  await expect(page.getByTestId('retail-quiz-again')).toHaveText('Another Rosé round');
  const go = await page.getByTestId('retail-quiz-go').boundingBox(); expect(go.y + go.height).toBeLessThan(844 + 200);
  await page.getByTestId('retail-quiz-go').click();
  await expect(page.getByTestId('retail-course-red')).toBeVisible(); await expect(page.getByTestId('retail-quiz')).toBeVisible();
  expect(errors).toEqual([]);
});

test('on a laptop a round sits beside a panel: progress live, the words in the question, then the answer on the store\'s shelf', async ({ page }) => {
  const f = (d, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${d}-q${i}`, 1]));
  const words = [1, 2, 3, 4, 5].flatMap((d) => Array.from({ length: 12 }, (_, i) => ({ id: `${d}-q${i}`, depth: d, q: `A customer wants something with soft tannin for pizza, ${d}.${i}?`, options: [`Right ${d} ${i}`, 'Wrong one', 'Wrong two', 'Wrong three'], why: 'Because.' })));
  const read = { what: 1, ask: 1, sell: 1 }, st = (r) => ({ read, right: r, first: r, miss: {} });
  const { errors } = await open(page, { vp: { width: 1440, height: 900 }, bank: { rose: words }, learn: { 'course:rose': st({ ...f(1, 2), made: 1, dry: 1, dark: 1, old: 1, picnic: 1, sweetpink: 1 }) }, range: [{ sku: MATEUS, count: 3, cost: 10, shelf: 12, updated_by: 'carey', updated_at: 't' }] });
  await page.getByTestId('retail-tab-train').click(); await page.getByTestId('retail-course-row-rose').click(); await page.getByTestId('retail-course-quiz').click();
  await expect(page.getByTestId('retail-quiz-wide')).toBeVisible(); await expect(page.getByTestId('retail-side-step')).toContainText('8 of 10 right first time');
  // Before answering: the question's own wine words, never anything from its answers.
  await expect(page.getByTestId('retail-side-words')).toContainText('Tannin'); await expect(page.getByTestId('retail-side-range')).toHaveCount(0);
  const a = Number(await page.getByTestId('retail-quiz').getAttribute('data-answer')); await page.getByTestId('retail-quiz-opt').nth(a).click(); await expect(page.getByTestId('retail-quiz-why')).toBeVisible();
  await expect(page.getByTestId('retail-side-words')).toHaveCount(0); await expect(page.getByTestId('retail-side-step')).toContainText('9 of 10');
  // After: the store's own rosé, with the customer it answers.
  await expect(page.getByTestId('retail-side-range')).toContainText('Mateus'); await expect(page.getByTestId('retail-side-wine').first()).toContainText('for the customer after');
  await expect(page.getByTestId('retail-side-lessons')).toBeVisible();
  await page.getByTestId('retail-quiz-next').click(); for (let i = 0; i < 4; i++) await answer(page);
  await expect(page.getByTestId('retail-quiz-end')).toHaveAttribute('data-wide', '1');
  // A phone keeps one column and no panel.
  await page.setViewportSize({ width: 390, height: 844 }); await page.getByTestId('retail-quiz-again').click();
  await expect(page.getByTestId('retail-quiz')).toBeVisible(); await expect(page.getByTestId('retail-quiz-side')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the Training dashboard: a ring per course, the one to start on marked, a tap on a step says where it stands, and it fits a phone', async ({ page }) => {
  const f = (d, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${d}-q${i}`, 1]));
  const bank = Object.fromEntries(['red', 'white', 'sparkling', 'rose', 'fortified', 'dessert', 'orange', 'counter'].map((c) => [c, BANK(c)]));
  const read = { what: 1, ask: 1, sell: 1 }, st = (r) => ({ read, right: r, first: r, miss: {} });
  const red = { ...f(1, 10), ...f(2, 10), ...f(3, 4) };
  const learn = { 'course:red': { read, right: red, first: red, miss: { '3-q9': 1 } }, 'course:white': st({ ...f(1, 10), ...f(2, 3) }), 'course:sparkling': st({ ...f(1, 10), ...f(2, 8) }), 'course:rose': st({ ...f(1, 10), ...f(2, 6) }) };
  for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const { errors } = await open(page, { vp, bank, learn });
    await page.getByTestId('retail-tab-train').click();
    await expect(page.getByTestId('retail-train-head')).toContainText("You're a Learner. Confident is next.");
    await expect(page.getByTestId('retail-train-meter')).toHaveAttribute('data-count', '1'); await expect(page.getByTestId('retail-train-meter')).toContainText('1 of 4 courses at Confident');
    await expect(page.getByTestId('retail-course-level-red')).toHaveText('Confident'); await expect(page.getByTestId('retail-course-level-white')).toHaveText('Learner');
    // White is the furthest from Confident among the four at Learner, so it is marked and it is what's next.
    await expect(page.getByTestId('retail-hold')).toHaveCount(1); await expect(page.getByTestId('retail-course-row-white')).toHaveAttribute('data-hold', '1');
    await expect(page.getByTestId('retail-hold')).toHaveText('Start here'); await expect(page.getByTestId('retail-next-card')).toContainText('White wine');
    await expect(page.getByTestId('retail-next-what')).toHaveText('Pass grapes and styles in White, Sparkling and Rosé to reach Confident.');
    await expect(page.getByTestId('retail-next-how')).toHaveText('White is furthest to go (3 of 10 right first time), so start there.'); await expect(page.getByTestId('retail-train-next')).toContainText('Practice White');
    await expect(page.getByTestId('retail-step-line-red')).toHaveText('Places and labels4 of 10');
    await page.getByTestId('retail-ring-red-seg').first().dispatchEvent('click'); await expect(page.getByTestId('retail-step-line-red')).toHaveText('The basicspassed');
    await expect(page.getByTestId('retail-course-red')).toHaveCount(0); // a tap on a step doesn't open the course
    await expect(page.getByTestId('retail-stat-right')).toContainText('71'); await expect(page.getByTestId('retail-stat-fix')).toContainText('1');
    for (const id of ['red', 'white', 'sparkling', 'rose', 'fortified', 'dessert', 'orange', 'counter']) await expect(page.getByTestId('retail-course-row-' + id)).toHaveCount(1);
    if (vp.width < 500) { // two by two, with the next step on the first screen
      const [a, b] = await Promise.all(['red', 'white'].map((id) => page.getByTestId('retail-course-row-' + id).boundingBox())); expect(Math.abs(a.y - b.y)).toBeLessThan(2);
      const n = await page.getByTestId('retail-next-card').boundingBox(); expect(n.y).toBeLessThan(844);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `fits ${vp.width}`).toBe(true);
    await page.getByTestId('retail-course-row-red').click(); await expect(page.getByTestId('retail-course-red')).toBeVisible();
    expect(errors).toEqual([]);
  }
});

test('each wine carried has how to sell it, on its card and in Training, with its own questions', async ({ page }) => {
  const { errors, learned } = await open(page, { vp: { width: 1440, height: 900 }, range: [{ sku: '461525' }, { sku: '369777' }, { sku: MATEUS }] });
  await page.getByTestId('retail-tab-train').click(); await expect(page.getByTestId('retail-stat-wines')).toContainText('0/3');
  await expect(page.getByTestId('retail-train-wine')).toHaveCount(3);
  await page.getByTestId('retail-train-wine').filter({ hasText: '19 Crimes Cabernet Sauvignon' }).click();
  const sell = page.getByTestId('retail-sell'); await expect(sell).toContainText('full-bodied'); await expect(sell).toContainText('They might say'); await expect(sell).toContainText('big, bold red for steak'); await expect(sell).toContainText('Steak, ribs or aged cheddar');
  await expect(page.getByTestId('retail-sell-also')).toContainText('19 Crimes Shiraz Durif'); // the same style on their own shelf, to offer beside it
  await expect(page.getByTestId('retail-wine-learn')).toContainText('our estimate');
  await page.getByTestId('retail-wine-quiz').click(); for (let i = 0; i < 4; i++) await answer(page);
  await expect(page.getByTestId('retail-quiz-left')).toContainText('Every question here answered right');
  await expect(page.getByTestId('retail-quiz-perfect')).toBeVisible(); await expect(page.getByTestId('retail-quiz-ring')).toHaveAttribute('data-perfect', '1'); await expect(page.getByTestId('retail-quiz-end')).toContainText('4 for 4. Every one right.'); await page.getByTestId('retail-quiz-done').click();
  expect(Object.keys(learned['wine:461525'].right).sort()).toEqual(['ask', 'food', 'from', 'is']);
  await page.getByTestId('retail-train-back').first().click(); await expect(page.getByTestId('retail-stat-wines')).toContainText('1/3');
  // Its card in the catalogue says they know it now.
  await page.getByTestId('retail-tab-catalogue').click(); await page.getByTestId('retail-search').fill('19 crimes cabernet'); await page.locator('[data-sku="461525"]').click();
  await expect(page.getByTestId('retail-card-learned')).toHaveAttribute('data-done', '1'); await expect(page.getByTestId('retail-card-learned')).toContainText('You know this wine · 4 of 4 right');
  await expect(page.getByTestId('retail-card-learn')).toHaveText('Practice again'); await page.keyboard.press('Escape');
  // The wine card carries the same card, for a wine they're only considering too; Practice shows once it is carried.
  await page.getByTestId('retail-tab-catalogue').click(); await page.getByTestId('retail-search').fill('mateus rose'); await page.locator(`[data-sku="${MATEUS}"]`).click();
  await expect(page.getByTestId('retail-card-sell')).toContainText('Who it is for'); await page.getByTestId('retail-card-learn').click();
  await expect(page.getByTestId('retail-wine-learn')).toContainText('Mateus');
  expect(errors).toEqual([]);
});

test('every wine in the catalogue can be asked about fairly: four different answers, and never one its own name gives away', async ({ page }) => {
  await open(page, { vp: { width: 1440, height: 900 } });
  const r = await page.evaluate(() => { const bad = [], n = {}; let none = 0; const fold = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    RetailCatalogue.wines().forEach((w) => { const qs = RetailLearn.wineQs(w), c = RetailLearn.card(w); if (!qs.length) { none++; if (c) bad.push([w.sku, 'card with no questions']); return; }
      if (!c || !c.say || !c.food || !c.ask || c.when.length !== 3) bad.push([w.sku, 'card']); n[qs.length] = (n[qs.length] || 0) + 1;
      qs.forEach((q) => { if (q.options.length !== 4 || new Set(q.options.map(fold)).size !== 4) bad.push([w.sku, q.id, 'options']); if (!q.why) bad.push([w.sku, q.id, 'why']);
        if (q.options.some((o) => fold(o).includes(fold(w.name)))) bad.push([w.sku, q.id, 'its own name is an option']);
        if (q.id === 'from' && fold(w.name).split(/[^a-z]+/).some((x) => fold(q.options[0]).split(/\s+/).includes(x))) bad.push([w.sku, 'from', 'name says it']);
        const d = RetailLearn.deal(q, 7); if (d.options[d.a] !== q.options[0]) bad.push([w.sku, q.id, 'deal']); }); });
    return { bad: bad.slice(0, 10), badN: bad.length, n, none, buckets: Object.keys(RetailLearn.BUCKETS).length }; });
  expect(r.bad).toEqual([]); expect(r.buckets).toBe(16); expect(r.none).toBeLessThan(80); expect(r.n[4]).toBeGreaterThan(1300);
});

test('on a phone the catalogue, a card and the range fit the screen', async ({ page }) => {
  const { errors } = await open(page, { vp: { width: 375, height: 667 }, range: [{ sku: MATEUS, count: 3, cost: 10, shelf: 12, updated_by: 'carey', updated_at: 't' }] });
  const wide = () => page.evaluate(() => document.querySelector('[data-scroll]').scrollWidth - document.querySelector('[data-scroll]').clientWidth);
  expect(await wide()).toBeLessThanOrEqual(1);
  await page.getByTestId('retail-wine').first().click(); const box = await page.getByTestId('retail-card').boundingBox(); expect(box.width).toBe(375);
  await page.getByTestId('retail-card-close').click(); await page.getByTestId('retail-tab-range').click(); await expect(page.getByTestId('retail-carried')).toBeVisible(); expect(await wide()).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('Store is compartmentalised: no Teams or Agency file in its bundle, and only the market module names a market', async () => {
  const { RETAIL_ALL, RETAIL_SOURCES } = await import(require('url').pathToFileURL(path.join(ROOT, 'scripts/app-sources.mjs')).href);
  expect(RETAIL_ALL.filter((f) => /^(team|seller)-/.test(f))).toEqual([]); expect(RETAIL_ALL).not.toContain('pwa-app.jsx');
  expect(RETAIL_ALL.indexOf('retail-store.js')).toBe(RETAIL_ALL.indexOf('pwa-store.js') + 1);
  const code = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  for (const f of ['retail-store.js', ...RETAIL_SOURCES]) {
    const c = code(f);
    // Nothing of Teams', Agency's or the consumer's data is read, and the device is reached only through RetailDevice.
    expect(c.match(/\b(Team[A-Z]\w*|Seller[A-Z]\w*|WineHistory|vbiz_|vinterest_)\b/g) || [], f).toEqual([]);
    if (f !== 'retail-store.js') expect(c.match(/localStorage|sessionStorage/g) || [], f).toEqual([]);
    if (f !== 'retail-market.js') expect(c.match(/Ontario|LCBO|VQA|HST|en-CA|Toronto/g) || [], f).toEqual([]);
  }
  // The only data files Store's own code reads are its own.
  expect([...new Set(RETAIL_SOURCES.flatMap((f) => [...code(f).matchAll(/_loadJSON\('([^']+)'\)/g)].map((m) => m[1])))]).toEqual(['data/retail-lcbo.json', 'data/retail-training.json', 'data/retail-lessons.json', 'data/retail-glossary.json']);
  // Nothing a customer can open says what a call costs or which model wrote it.
  for (const f of RETAIL_SOURCES.filter((x) => /\.jsx$/.test(x))) expect(code(f).match(/token|claude|sonnet|opus|\bmodel\b/gi) || [], f).toEqual([]);
});

test('the catalogue script reads the spreadsheet itself: one product a SKU, with its delivery regions', async () => {
  const { products, sheetRows, nameCase } = await import(require('url').pathToFileURL(path.join(ROOT, 'scripts/retail-catalogue.mjs')).href);
  const source = JSON.parse(fs.readFileSync(path.join(ROOT, 'intake/lcbo/source.json'), 'utf8')), rows = sheetRows(fs.readFileSync(path.join(ROOT, 'intake/lcbo', source.file)));
  expect(rows.length).toBe(21009); expect(rows[0][3]).toBe('SKU#');
  const all = products(rows), by = (sku) => all.find((p) => p.sku === sku);
  expect(all.length).toBe(4205); expect(all.filter((p) => p.category === 'WINES').length).toBe(1507);
  expect(by('166')).toMatchObject({ name: 'Sogrape Mateus Rosé', ml: 750, abv: 11, perCase: 12, country: 'Portugal', agent: 'Charton Hobbs Inc', vqa: false, direct: false, listed: '1962-06-01', zones: ['Z1', 'Z2', 'Z3', 'Z4', 'Z5'] });
  expect(by('18')).toMatchObject({ name: 'Heineken', category: 'BEER', pack: 6, ml: 1980 });
  expect(all.filter((p) => p.zones.length < 5).length).toBe(8);
  expect(nameCase('SOGRAPE VINHOS DE PORTUGAL, SA')).toBe('Sogrape Vinhos de Portugal, SA'); expect(nameCase('Tawse Winery Inc')).toBe('Tawse Winery Inc');
  // The readings are kept only for wines in the sheet, each in the shape the app reads.
  const written = JSON.parse(fs.readFileSync(path.join(ROOT, 'intake/lcbo/written.json'), 'utf8')), wines = new Set(all.filter((p) => p.category === 'WINES').map((p) => p.sku));
  expect(Object.keys(written).filter((k) => !wines.has(k))).toEqual([]);
  const { clean } = await import(require('url').pathToFileURL(path.join(ROOT, 'scripts/retail-read.mjs')).href);
  expect(clean({ sku: '1', t: 'Red', g: ['Malbec'], r: 'Mendoza', b: 4, a: 3, n: 9, s: 1, f: ['Plum', 'violet'], k: 'Ripe and "smooth" with dark fruit.', c: 2 })).toEqual({ type: 'red', grapes: ['Malbec'], region: 'Mendoza', style: { body: 4, acidity: 3, tannin: 5, sweetness: 1 }, flavours: ['plum', 'violet'], best: 'Ripe and smooth with dark fruit.', sure: 2 });
  expect(clean({ t: 'beer' })).toBeNull(); expect(clean({ t: 'white', k: 'A steal at $12.' }).best).toBeNull();
});

test('the Worker keeps a store behind the sign-in: a 404 until it is set up, then the range, a wine set and taken off', async () => {
  const copy = path.join(require('os').tmpdir(), `worker-store-${process.pid}.mjs`); fs.copyFileSync(path.join(ROOT, '_worker.js'), copy);
  const worker = (await import(require('url').pathToFileURL(copy).href + `?t=${Date.now()}`)).default;
  const range = new Map(), shelf = new Map(), train = new Map(), trainQ = [], bankQ = [], pages = [], asked = []; let extra = 0; const seen = [], realFetch = global.fetch, ok = (x) => new Response(JSON.stringify(x), { status: 200, headers: { 'content-type': 'application/json' } });
  let store = { id: 'demo', name: 'Demo Store', city: 'Toronto', zone: 'Z1' };
  global.fetch = async (url, init = {}) => { const u = new URL(url), m = init.method || 'GET', sku = (/sku=eq\.([^&]+)/.exec(u.search) || [])[1]; seen.push(`${u.hostname} ${m} ${u.pathname} ${init.headers.apikey}`);
    if (u.hostname === 'nominatim.openstreetmap.org') { asked.push(u.search); return ok(u.searchParams.get('q') && !/nowhere/.test(u.search) ? [{ lat: '45.056', lon: '-77.853' }] : u.searchParams.get('postalcode') === 'K0L 1C0' ? [{ lat: '45.05', lon: '-77.86' }] : []); }
    if (/rpc\/retail_around/.test(u.pathname)) { return ok({ rings: [], got: JSON.parse(init.body) }); }
    if (u.hostname === 'www.lcbo.com') { pages.push(u.pathname); return /nopage/.test(u.pathname) ? new Response('gone', { status: 404 }) : new Response('<html><meta property="product:price:amount" content="12.5"/></html>', { status: 200 }); }
    if (/retail_shelf_prices/.test(u.pathname)) { if (m === 'POST') { const r = JSON.parse(init.body); shelf.set(r.sku, r); return ok([]); } const q = sku ? [...shelf.values()].filter((r) => r.sku === sku) : /store_id=eq/.test(u.search) ? [...shelf.values(), ...Array(extra).fill({ sku: 'x' })] : [...shelf.values()]; return ok(q); }
    if (/retail_questions/.test(u.pathname)) { bankQ.push(u.search); return ok(/select=course,depth/.test(u.search) ? [{ course: 'red', depth: 1 }, { course: 'red', depth: 1 }, { course: 'red', depth: 2 }] : [{ id: '1-abc', depth: 1, q: 'Q?', options: ['a', 'b', 'c', 'd'], why: 'w' }]); }
    if (/retail_training/.test(u.pathname)) { trainQ.push(u.search); if (m === 'POST') { const r = JSON.parse(init.body); train.set(r.key, r); return ok([]); } return ok([...train.values()]); }
    if (/retail_stores/.test(u.pathname)) { if (m === 'PATCH') store = { ...store, ...JSON.parse(init.body) }; return ok([store]); }
    if (m === 'GET') return ok([...range.values()]);
    if (m === 'POST') { const r = JSON.parse(init.body); range.set(r.sku, r); return ok([r]); }
    if (m === 'DELETE') { range.delete(sku); return ok([]); } return new Response('no', { status: 500 }); };
  const env = { AGENCY_USERS: JSON.stringify({ Carey: 'grape-press-1' }), SUPABASE_URL: 'https://db.example', SUPABASE_SECRET_KEY: 'server-key' };
  const call = async (body, auth = 'carey:grape-press-1', e = env, origin = 'https://vinterest.store') => { const r = await worker.fetch(new Request('https://vinterest.pages.dev/store-api', { method: 'POST', headers: { 'content-type': 'application/json', origin, ...(auth ? { authorization: 'Basic ' + Buffer.from(auth).toString('base64') } : {}) }, body: JSON.stringify(body) }), e, { waitUntil() {} }); return { status: r.status, j: await r.json().catch(() => null) }; };
  try {
    expect((await call({ op: 'range' }, undefined, { ...env, AGENCY_USERS: '' })).status).toBe(404);
    expect((await call({ op: 'range' }, 'carey:wrong')).status).toBe(401); expect((await call({ op: 'range' }, null)).status).toBe(401);
    expect((await call({ op: 'range' }, undefined, env, 'https://elsewhere.example')).status).toBe(403);
    const login = await call({ op: 'login' }); expect(login.j).toMatchObject({ user: 'carey', store: { name: 'Demo Store' } });
    const set = await call({ op: 'set', sku: '166', carried: true, count: '12', cost: '10.404', shelf: 13.95 }); expect(set.status).toBe(200);
    expect(range.get('166')).toMatchObject({ store_id: 'demo', sku: '166', count: 12, cost: 10.4, shelf: 13.95, updated_by: 'carey' });
    expect((await call({ op: 'range' })).j.range.length).toBe(1);
    expect((await call({ op: 'set', sku: '166', carried: true, shelf: -1 })).status).toBe(400); expect((await call({ op: 'set', sku: "1'; drop", carried: true })).status).toBe(400);
    expect((await call({ op: 'set', sku: '166', carried: false })).j).toMatchObject({ ok: true, carried: false }); expect(range.size).toBe(0);
    // The shop price: one page a wine, named by the sitemap and ending in its SKU; kept a week; capped a day.
    expect((await call({ op: 'shelf', sku: '166', page: 'catalogsearch/result' })).status).toBe(400); expect((await call({ op: 'shelf', sku: '166', page: 'some-other-wine-167' })).status).toBe(400);
    const look = await call({ op: 'shelf', sku: '166', page: 'sogrape-mateus-ros-c-166' }); expect(look.j).toMatchObject({ ok: true, row: { sku: '166', price: 12.5 }, lookups: { used: 1, cap: 10 } }); expect(pages).toEqual(['/en/sogrape-mateus-ros-c-166']);
    expect(shelf.get('166')).toMatchObject({ store_id: 'demo', fetched_by: 'carey', price: 12.5 });
    expect((await call({ op: 'shelf', sku: '166', page: 'sogrape-mateus-ros-c-166' })).j.kept).toBe(true); expect(pages.length).toBe(1);
    expect((await call({ op: 'shelf', sku: '9', page: 'nopage-9' })).j.code).toBe('no_page');
    extra = 10; const capped = await call({ op: 'shelf', sku: '77', page: 'another-wine-77' }); expect(capped.status).toBe(429); expect(capped.j.code).toBe('lookup_limit'); expect(pages.length).toBe(2); extra = 0;
    expect((await call({ op: 'range' })).j).toMatchObject({ shelf: [{ sku: '166' }], lookups: { cap: 10 } });
    expect((await call({ op: 'store', name: 'Corner Market', city: 'Guelph', zone: 'Z4' })).j.store).toMatchObject({ name: 'Corner Market', zone: 'Z4' });
    // An address is placed on the map as it is saved: the whole address first, the postal code alone if that fails.
    expect((await call({ op: 'around' })).j.placed).toBe(false);
    const placed = await call({ op: 'store', name: 'Corner Market', address: '1 Hastings St N', city: 'Bancroft', postal: 'k0l 1c0', region: 'ON', country: 'ca' }); expect(placed.j.store).toMatchObject({ postal: 'K0L 1C0', lat: 45.056, lng: -77.853 });
    expect(decodeURIComponent(asked[0])).toContain('q=1 Hastings St N, Bancroft, ON, K0L 1C0'); expect(asked[0]).toContain('countrycodes=ca');
    expect((await call({ op: 'store', name: 'Corner Market', address: 'nowhere road', city: 'Bancroft', postal: 'K0L 1C0' })).j.store).toMatchObject({ lat: 45.05, lng: -77.86 });
    expect((await call({ op: 'around' })).j).toMatchObject({ placed: true, around: { got: { p_lat: 45.05, p_lng: -77.86 } } });
    expect((await call({ op: 'store', name: 'Corner Market', address: 'nowhere road', city: '', postal: 'K0L 9Z9' })).j.store).toMatchObject({ lat: null, lng: null });
    // Training is one person's: a key a row under their username, only known ids kept.
    const ls = await call({ op: 'learn_save', key: 'course:red', state: { read: { what: 1, 'BAD ID': 1 }, right: { steak: true, no: 0, '2-1x9k2f': 1 }, first: { steak: 1 }, miss: { '2-1x9k2f': 1, 'UP': 1 }, extra: 'x' } }); expect(ls.j).toEqual({ ok: true });
    expect(train.get('course:red')).toMatchObject({ store_id: 'demo', username: 'carey', key: 'course:red', state: { read: { what: 1 }, right: { steak: 1, '2-1x9k2f': 1 }, first: { steak: 1 }, miss: { '2-1x9k2f': 1 } } });
    expect((await call({ op: 'learn_save', key: 'store:all', state: {} })).status).toBe(400); expect((await call({ op: 'learn_save', key: 'wine:166' })).status).toBe(400);
    const lr = await call({ op: 'learn' }); expect(lr.j).toMatchObject({ user: 'carey', rows: [{ key: 'course:red' }] }); expect(trainQ.join(' ')).toContain('username=eq.carey'); expect(lr.j.bank).toEqual({ red: { 1: 2, 2: 1 } });
    // The bank is one for everyone: a course's questions by name, active ones only.
    const qs = await call({ op: 'questions', course: 'red' }); expect(qs.j).toMatchObject({ course: 'red', questions: [{ id: '1-abc', depth: 1 }] }); expect(bankQ.join(' ')).toContain('course=eq.red'); expect(bankQ.join(' ')).toContain('active=is.true');
    expect((await call({ op: 'questions', course: 'red;drop' })).status).toBe(400);
    expect((await call({ op: 'nope' })).status).toBe(400);
    expect(seen.every((s) => /^db\.example /.test(s) ? / server-key$/.test(s) : / undefined$/.test(s))).toBe(true); // the database only ever with the server's key, and the key never sent anywhere else
    // vinterest.store opens the app, and its page is never served from a cache.
    const root = await worker.fetch(new Request('https://vinterest.store/'), { ...env, ASSETS: { fetch: async () => new Response('x') } }, { waitUntil() {} });
    expect(root.status).toBe(302); expect(root.headers.get('location')).toBe('https://vinterest.store/store/');
    const www = await worker.fetch(new Request('https://www.vinterest.store/store/'), env, { waitUntil() {} }); expect(www.status).toBe(301); expect(www.headers.get('location')).toBe('https://vinterest.store/store/');
  } finally { global.fetch = realFetch; fs.rmSync(copy, { force: true }); }
});
