// The label-scan flow: one match engine (TasteMatch) for scan, list and detail; no fake scans or
// scores; an "Is this it?" check on hard-to-read labels; the result screen; the rating step's
// tasting details; loose duplicate matching; shelf checks kept out of WineDNA; Home reminders.
const { test, expect } = require('@playwright/test');
const { stubNetwork, makeDeterministic, seedLocalStorage, collectErrors } = require('./helpers');

const BASE = 'http://localhost:4173';
// A 1x1 PNG: enough for the photo-library path to decode, resize and send.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

const PRIORAT = {
  name: 'Clos Test Priorat', confidence: 'high', alternative: '', producer: 'Clos Test', vintage: 2019, region: 'Priorat', sub_region: '',
  country: 'Spain', type: 'red', grapes: ['Garnacha'], body: 0.9, tannins: 0.75, acidity: 0.5, sweetness: 0.05, texture: null,
  effervescence: null, abv: 14.5, tasting_notes: ['Black cherry'], food_pairings: ['Lamb'], price_usd: 40, description: 'A test wine.',
};

// `deep` is the "Learn more about this wine" answer (purpose wine_deep), given after `deepMs`.
const DEEP = { house: { line: 'Clos Test is a small Priorat estate known for old-vine Garnacha.', more: 'Founded in 1990 on the slate slopes above Gratallops.' },
  year: { line: 'The 2019 was a warm, even year in Priorat.', more: 'Drinking well now and for a decade.', rating: 'Outstanding', drink_from: 2022, drink_to: 2035, peak_from: 2025, peak_to: 2031 },
  made: { line: 'Old-vine Garnacha, fermented in open vats and aged in older barrels.', more: 'Little new oak, so the fruit leads.' },
  region: { line: 'Priorat sits on llicorella, the black slate that gives its wines their mineral edge.', more: 'Gratallops and Porrera are its best-known villages.' },
  table: { serve: 'Serve just below room temperature and decant for an hour.', pairings: [{ food: 'Roast lamb', why: 'Tannin against fat.' }, { food: 'Grilled chorizo', why: 'Smoke meets smoke.' }, { food: 'Aged Manchego', why: 'Salt against fruit.' }] } };
async function setup(context, page, { label, list, shelf, seed = {}, deep, deepMs = 0 } = {}) {
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_wineDNA_unlock_seen: '1', ...seed });
  await stubNetwork(context, {
    claudeText: (body) => (body.purpose === 'label_scan' && label ? JSON.stringify(label)
      : body.purpose === 'list_scan' && list ? JSON.stringify(list)
      : body.purpose === 'shelf_scan' && shelf ? (typeof shelf === 'string' ? shelf : JSON.stringify(shelf))
      : body.purpose === 'wine_deep' && deep ? new Promise((ok) => setTimeout(() => ok(JSON.stringify(deep)), deepMs)) : ''),
  });
}
const history = (page) => page.evaluate(() => WineHistory.getAll());

test('TasteMatch: list wines are told apart, dislikes count, and thin history says "too early"', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const all = WineHistory.getAll();
    const list = (name, grape, region, style) => TasteMatch.assess(TasteMatch.fromListEntry({ name, type: 'red', grape, region, style }), all);
    const barolo = list('Barolo', 'Nebbiolo', 'Piedmont', '899');
    const rioja = list('Rioja Reserva', 'Tempranillo', 'Rioja', '766');
    const bare = TasteMatch.assess({ name: 'Mystery red', type: 'red' }, all);
    const white = TasteMatch.assess({ name: 'Chablis', type: 'white', grapes: ['Chardonnay'], body: 0.4, acidity: 0.85, texture: 0.2 }, all);
    return { barolo: [barolo.verdict, barolo.pct, barolo.reasons.map((r) => r.text)], rioja: [rioja.verdict, rioja.pct],
      bare: [bare.verdict, bare.pct], white: [white.verdict, white.pct, calcMatchScore({ type: 'white', body: 0.4 }, all)] };
  });
  // The demo history scored its Barolo 72: another Barolo is probably not for them.
  expect(out.barolo[0]).toBe('miss');
  expect(out.barolo[2].join(' ')).toContain('Closest in style to Barolo DOCG 2016, which you rated 72.');
  // The demo's Tempranillos average 84, about their usual: an even chance, so middling.
  expect(out.rioja[0]).toBe('mixed');
  expect(out.rioja[1]).toBeGreaterThan(out.barolo[1]);
  // Nothing to go on: no made-up number.
  expect(out.bare).toEqual(['unknown', null]);
  // One scored white: too early to call, everywhere.
  expect(out.white).toEqual(['early', null, null]);
});

test('WineHistory matches a rescan under a slightly different name, but not a different cuvée or producer', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const a = { name: 'Muga Reserva', producer: 'Bodegas Muga', vintage: 2019, region: 'Rioja', country: 'Spain', type: 'red' };
    return [
      WineHistory.same(a, { name: 'Muga Rioja Reserva', producer: 'Muga', vintage: 2019, region: 'Rioja', type: 'red' }),
      WineHistory.same(a, { name: 'Muga Gran Reserva', producer: 'Bodegas Muga', vintage: 2019, region: 'Rioja', type: 'red' }),
      WineHistory.same(a, { name: 'Muga Reserva', producer: 'Bodegas Muga', vintage: 2020, region: 'Rioja', type: 'red' }),
      WineHistory.same({ name: 'Barolo', producer: 'Giacomo Conterno', vintage: 2018 }, { name: 'Barolo', producer: 'Vietti', vintage: 2018 }),
    ];
  });
  expect(out).toEqual([true, false, false, false]);
});

test('WineDNA leaves out shelf checks, uses tasting taps and what the user paid', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const base = WineHistory.getAll();
    const before = WineDNA.profile('red', base, 'Reds').avg.body;
    const check = { name: 'Shelf check', type: 'red', body: 0.05, tannins: 0.05, acidity: 0.05, rating: 0, scan_intent: 'checking' };
    const withCheck = WineDNA.profile('red', [...base, check], 'Reds').avg.body;
    const bought = WineDNA.profile('red', [...base, { ...check, bought: true }], 'Reds').avg.body;
    const w = { body: 0.5, tasted: { body: 1 } };
    const rc = { code: 'GBP', base: '£' };
    return { same: before === withCheck, boughtCounts: bought < before, tasted: WineDNA.axisValue(w, 'body'),
      paid: WineDNA.priceOf({ price_usd: 100, price_paid: { amount: 12, code: 'GBP' } }, rc) };
  });
  expect(out.same).toBe(true);
  expect(out.boughtCounts).toBe(true);
  expect(out.tasted).toBeCloseTo(0.65);
  expect(out.paid).toBe(12);
});

test('no camera: the shutter never saves a sample wine, and a library photo scans for real', async ({ context, page }) => {
  const errors = collectErrors(page);
  await setup(context, page, { label: PRIORAT });
  await page.goto(`${BASE}/?demo=1#camera`);
  const before = (await history(page)).length;
  await expect(page.getByText('Camera unavailable')).toBeVisible();
  await page.getByLabel('Take photo').click();
  await page.waitForTimeout(300);
  expect((await history(page)).length).toBe(before);

  await page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
  const root = page.locator('#root');
  await expect(root).toContainText('Clos Test Priorat 2019');
  await expect(root).toContainText(/Likely about \d+ from you · (Outstanding|Very good|Average|Extraordinary)/);
  await expect(root).toContainText('Garnacha');
  await expect(root).toContainText('In shops');
  const saved = (await history(page)).find((w) => w.name === 'Clos Test Priorat');
  expect(saved).toBeTruthy();
  expect(saved.confidence).toBe('high');

  // Rate it: the score is saved at once, and the optional extras save as they're typed, so
  // leaving before "Finished: what's next?" (or before Keep learning) loses nothing.
  await root.getByText('Rate it', { exact: true }).click();
  await root.getByText('90', { exact: true }).click();
  await root.getByText('Save rating').click();
  await expect(page.getByTestId('rated-moment')).toContainText('Outstanding');
  await expect(page.getByTestId('rated-moment').getByTestId('rating-dot')).toHaveText('90');
  await expect(root).not.toContainText('What did you notice?');
  expect((await history(page)).find((w) => w.name === 'Clos Test Priorat').rating).toBe(90);
  await root.getByText('I\'d buy this again').click();
  await root.getByLabel('What you paid').fill('32');
  await page.locator('[data-kind="restaurant"]').click(); // a place's name is asked once there is one
  await root.getByLabel('Where did you have it').fill('Dishoom King\'s Cross');
  await page.evaluate(() => { location.hash = 'home'; }); // walk away without finishing
  const rated = (await history(page)).find((w) => w.name === 'Clos Test Priorat');
  expect(rated.rating).toBe(90);
  expect(rated.scan_intent).toBe('tasted');
  expect(rated.buy_again).toBe(true);
  expect(rated.price_paid.amount).toBe(32);
  expect(rated.where_had).toBe('Dishoom King\'s Cross');
  // Where they had it: searchable in My Wines, shown on the wine, and Vinny knows.
  expect(await page.evaluate(() => MyWines.query(WineHistory.getAll(), { q: 'dishoom' }).map((w) => w.name))).toEqual(['Clos Test Priorat']);
  expect(await page.evaluate(() => Vinny.profile(WineHistory.getAll()))).toContain("had at Dishoom King's Cross");
  // Vinny gets their recent scans with what someone would describe one by (type, place, grapes,
  // the label's style, when, the score), newest first, so "the Croatian red I just scanned" is named.
  const prof = await page.evaluate(() => Vinny.profile(WineHistory.getAll()));
  expect(prof).toContain('Their most recent scans, newest first');
  expect(prof.split('\n').find((l) => l.startsWith('- Clos Test Priorat'))).toMatch(/^- Clos Test Priorat 2019; scanned today; red from Priorat, Spain; Garnacha; label suggests full body, .*; they rated it 90; had at Dishoom King's Cross$/);
  expect(await page.evaluate(() => Vinny.bottleLine({ name: 'Saved One', type: 'white', country: 'France', scan_intent: 'checking', grapes: ['Chardonnay'], grapes_basis: 'typical' })))
    .toBe('Saved One; white from France; usually Chardonnay; saved for later, not tried');
  expect(await page.evaluate(() => Vinny.prompt('which wine?', [], WineHistory.getAll()))).toContain('match it against their most recent scans above and name it plainly');
  await page.evaluate((w) => sessionStorage.setItem('vinterest_scan_result', JSON.stringify({ wine: w })), rated);
  await page.goto(`${BASE}/?demo=1#detail`);
  await expect(page.locator('[data-where-had]')).toHaveText("Had at Dishoom King's Cross");
  expect(errors).toEqual([]);
});

test('a hard-to-read label asks "Is this it?" before anything is saved', async ({ context, page }) => {
  await setup(context, page, { label: { ...PRIORAT, name: 'Clos Tst Priorat', confidence: 'low', alternative: 'Clos Test Priorat' } });
  await page.goto(`${BASE}/?demo=1#camera`);
  await page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
  const root = page.locator('#root');
  await expect(root).toContainText('Is this the right wine?');
  expect((await history(page)).some((w) => /Clos T/.test(w.name))).toBe(false);
  await root.getByText('It\'s Clos Test Priorat').click();
  await expect(root).toContainText(/Likely about \d+ from you · (Outstanding|Very good|Average|Extraordinary)/);
  const names = (await history(page)).filter((w) => /Clos T/.test(w.name)).map((w) => w.name);
  expect(names).toEqual(['Clos Test Priorat']);
});

// A user's bottle was saved as "Tony Bish Fat & Sassy Chardonnay (different vintage)": the label reader's
// second guess is free text and a tap used it raw as the name (Carey, 26 Dec 2026).
test('"Is this it?": the second guess is never used raw: a note about the vintage offers the year, not a new name', async ({ context, page }) => {
  const FAT = { ...PRIORAT, name: 'Fat & Sassy Chardonnay', producer: 'Tony Bish', vintage: 2013, type: 'white', region: "Hawke's Bay", country: 'New Zealand', grapes: ['Chardonnay'], confidence: 'medium',
    alternative: 'Tony Bish Fat & Sassy Chardonnay (different vintage)' };
  await setup(context, page, { label: FAT });
  await page.goto(`${BASE}/?demo=1#camera`);
  const alt = await page.evaluate((w) => {
    const a = (x) => ScanFlow.alternative({ ...w, alternative: x });
    return { note: a('Tony Bish Fat & Sassy Chardonnay (different vintage)'), year: a('Fat & Sassy Chardonnay 2015'), same: a('Tony Bish Fat & Sassy Chardonnay'), none: a(''),
      other: a('possibly Tony Bish Golden Egg Chardonnay 2014 (similar label)'), elsewhere: a('Kumeu River Estate Chardonnay'),
      plain: [WineDNA.plainName('Fat & Sassy Chardonnay (different vintage)'), WineDNA.plainName('Dom Pérignon (Magnum)'), WineDNA.shownName({ name: 'Fat & Sassy Chardonnay (vintage unclear)', vintage: 2013 })],
      sameWine: WineHistory.same({ name: 'Fat & Sassy Chardonnay (different vintage)', producer: 'Tony Bish', vintage: 2013 }, { name: 'Fat & Sassy Chardonnay', producer: 'Tony Bish', vintage: 2013 }) };
  }, FAT);
  expect(alt.note).toEqual({ kind: 'year', label: "It's a different year" });
  expect(alt.year).toMatchObject({ kind: 'vintage', vintage: 2015, label: "It's the 2015", patch: { vintage: 2015 } });
  expect(alt.same).toBeNull(); expect(alt.none).toBeNull();
  expect(alt.other).toMatchObject({ kind: 'wine', name: 'Tony Bish Golden Egg Chardonnay', vintage: 2014, patch: { name: 'Tony Bish Golden Egg Chardonnay', producer: 'Tony Bish', vintage: 2014 } });
  expect(alt.elsewhere).toMatchObject({ kind: 'wine', name: 'Kumeu River Estate Chardonnay', patch: { producer: '' } });
  expect(alt.plain).toEqual(['Fat & Sassy Chardonnay', 'Dom Pérignon (Magnum)', 'Fat & Sassy Chardonnay']);
  expect(alt.sameWine).toBe(true);
  // On the screen: the button offers a different year, opens the sheet on the vintage, and the name is untouched.
  await page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
  const root = page.locator('#root');
  await expect(root).toContainText('Is this the right wine?');
  await expect(root).not.toContainText('(different vintage)');
  await page.getByTestId('confirm-alt').getByText("It's a different year").click();
  const year = page.getByLabel('Vintage');
  await expect(year).toBeFocused();
  await year.fill('2015');
  await page.getByText('Save', { exact: true }).click();
  const saved = (await history(page)).filter((w) => /Sassy/.test(w.name)).map((w) => [w.name, w.vintage]);
  expect(saved).toEqual([['Fat & Sassy Chardonnay', 2015]]);
});

test('a rescan under a new name lands on the saved entry, and Save for later is a shelf check', async ({ context, page }) => {
  await setup(context, page, { label: { ...PRIORAT, name: 'Clos Test Priorat Garnacha' } });
  await page.goto(`${BASE}/?demo=1#home`);
  await page.evaluate((w) => WineHistory.add(w, 92), PRIORAT);
  await page.goto(`${BASE}/?demo=1#camera`);
  await page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
  const root = page.locator('#root');
  await expect(root).toContainText('You rated it 92');
  const matches = (await history(page)).filter((w) => /Clos Test/.test(w.name));
  expect(matches.map((w) => [w.name, w.times_consumed])).toEqual([['Clos Test Priorat', 1]]);

  await page.evaluate(() => WineHistory.remove('Clos Test Priorat', 2019));
  await page.goto(`${BASE}/?demo=1#camera`);
  await page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
  await root.getByText('Save for later', { exact: true }).click();
  await expect(root).toContainText('won\'t count towards your WineDNA');
  const w = (await history(page)).find((x) => x.name === 'Clos Test Priorat Garnacha');
  expect(w.scan_intent).toBe('checking');
});

test('wine list: real match results per wine, and a tapped wine is saved as a shelf check', async ({ context, page }) => {
  const list = { wines: [
    { n: 'Barolo Test', t: 'red', r: 'Piedmont', c: 'Italy', v: 2018, p: '120', g: 'Nebbiolo', s: '899' },
    { n: 'Rioja Test Reserva', t: 'red', r: 'Rioja', c: 'Spain', v: 2019, p: 'GLASS:12 / BOTTLE:48', g: 'Tempranillo', s: '766' },
    { n: 'Loire Test', t: 'white', r: 'Loire', c: 'France', v: 2022, p: '40', g: 'Chenin Blanc', s: '508' },
  ] };
  await setup(context, page, { list, seed: { vinterest_pro: '1' } });
  await page.goto(`${BASE}/?demo=1#camera`);
  await page.getByTestId('scan-mode-list').click();
  await page.getByTestId('scan-file').setInputFiles({ name: 'list.png', mimeType: 'image/png', buffer: PNG });
  const root = page.locator('#root');
  await expect(root).toContainText('Wine List Results');
  await expect(root).toContainText('Probably not for you');
  await expect(root.getByText('Rioja Test Reserva')).toBeVisible();
  await expect(root).toContainText('Too early');
  // On the dark stage a red wine's grape is written in the lifted crimson, which reads on black.
  const pillCol = await page.getByTestId('list-row').filter({ hasText: 'Rioja Test Reserva' }).getByTestId('list-grape').evaluate((el) => getComputedStyle(el).color);
  expect(pillCol).toBe('rgb(224, 90, 116)');
  await root.getByText('Rioja Test Reserva').click();
  await expect(root).toContainText('On this list');
  const w = (await history(page)).find((x) => x.name === 'Rioja Test Reserva');
  expect(w.scan_intent).toBe('checking');
  expect(w.body).toBeCloseTo(0.75);
});

test('Home asks about old shelf checks and lists unrated bottles', async ({ context, page }) => {
  const old = new Date('2026-06-14T09:00:00Z').toISOString();
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#home`);
  await page.evaluate(([o, w]) => {
    const all = WineHistory.getAll();
    all.unshift({ ...w, rating: 0, scan_intent: 'checking', last_scanned: o, scanned_at: o });
    all.unshift({ ...w, name: 'Tasted Test', rating: 0, scan_intent: 'tasted', last_scanned: o, scanned_at: o });
    WineHistory.save(all);
  }, [old, PRIORAT]);
  await page.reload();
  const root = page.locator('#root');
  await expect(root).toContainText('Did you buy the Clos Test Priorat');
  await root.getByText('Yes, I bought it').click();
  await expect(root).not.toContainText('Did you buy the');
  expect((await history(page)).find((w) => w.name === 'Clos Test Priorat').bought).toBe(true);
  await root.getByTestId('path-step').filter({ hasText: 'Tasted Test' }).click();
  await expect(root).toContainText('How was it?');
});

test('every scan opens on the result, even for someone who usually opens the deck', async ({ context, page }) => {
  await setup(context, page, { label: PRIORAT, seed: { vinterest_scan_path: JSON.stringify({ deck: 5, quick: 0 }) } });
  await page.goto(`${BASE}/?demo=1#camera`);
  await page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
  const root = page.locator('#root');
  await expect(root).toContainText('Learn more about this wine');
  await expect(root).not.toContainText('How we got this');
  await root.getByText('Learn more about this wine', { exact: true }).click();
  await expect(root).toContainText('How we got this');
});

const LIST_ABROAD = { wines: [{ n: 'Pauillac Test', t: 'red', r: 'Bordeaux', c: 'France', v: 2016, p: 'BOTTLE:60', g: 'Cabernet Sauvignon', s: '885' }] };

test('Travel Mode: a list abroad is compared with the local shop price, in the local currency', async ({ context, page }) => {
  const travel = JSON.stringify({ active: true, country: 'France', sym: '€', code: 'EUR', until: '' });
  const requests = [];
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_wineDNA_unlock_seen: '1', vinterest_travel: travel, vinterest_pro: '1' });
  await stubNetwork(context, { claudeRequests: requests, claudeText: (b) => b.purpose === 'list_scan' ? JSON.stringify(LIST_ABROAD)
    : b.purpose === 'price' ? JSON.stringify({ low: 20, mid: 24, high: 30, currency: 'EUR', tier: 'premium', note: 'Test.' }) : '' });
  await page.goto(`${BASE}/?demo=1#camera`);
  await page.getByTestId('scan-mode-list').click();
  await expect(page.getByText('List prices in EUR')).toBeVisible();
  await page.getByTestId('scan-file').setInputFiles({ name: 'list.png', mimeType: 'image/png', buffer: PNG });
  const root = page.locator('#root');
  await root.getByText('Pauillac Test').click();
  // Local retail (asked for in EUR for France), list price unconverted: 60 / 24 = 2.5×.
  await expect(root).toContainText('In shops in France');
  await expect(root).toContainText('about €24');
  await expect(root).toContainText('€60');
  await expect(root).toContainText('2.5× shop');
  const price = requests.find((r) => r.purpose === 'price');
  expect(JSON.stringify(price)).toContain('(EUR)');
});

test('at home, a list priced in another currency is converted before comparing', async ({ context, page }) => {
  await setup(context, page, { list: LIST_ABROAD, seed: { vinterest_pro: '1' } });
  await page.goto(`${BASE}/?demo=1#home`);
  const fx = await page.evaluate(() => ({ eur: USD_FX.EUR, gbp: USD_FX.GBP }));
  await page.goto(`${BASE}/?demo=1#camera`);
  await page.getByTestId('scan-mode-list').click();
  await page.getByText('List prices in GBP').click();
  await page.getByText('EUR', { exact: true }).click();
  await page.getByTestId('scan-file').setInputFiles({ name: 'list.png', mimeType: 'image/png', buffer: PNG });
  const root = page.locator('#root');
  await root.getByText('Pauillac Test').click();
  await expect(root).toContainText(`£${Math.round(60 / fx.eur * fx.gbp)}`);
});

test('rating a scanned wine does not count as a second scan', async ({ context, page }) => {
  await setup(context, page, { label: PRIORAT });
  await page.goto(`${BASE}/?demo=1#camera`);
  await page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
  const root = page.locator('#root');
  await root.getByText('Rate it', { exact: true }).click();
  await root.getByText('90', { exact: true }).click();
  await root.getByText('Save rating').click();
  await expect(page.getByTestId('rated-moment')).toContainText('90Outstanding');
  // Rating again from the detail page isn't a scan either.
  await page.evaluate(() => WineHistory.add({ name: 'Clos Test Priorat', vintage: 2019, producer: 'Clos Test', type: 'red' }, 92));
  const w = (await history(page)).find((x) => x.name === 'Clos Test Priorat');
  expect([w.times_consumed, w.rating]).toEqual([1, 92]);
});

test('blends are not grapes: phrases split into varieties, guessed grapes are never "new"', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const c = WineDNA.cleanGrapes(['Blend - likely Grenache, Syrah, or Cinsault']);
    const all = WineHistory.getAll();
    all.unshift({ name: 'Le Petit Chat Malin Rosé', type: 'rosé', country: 'France', region: 'France', grapes: ['Blend - likely Grenache, Syrah, or Cinsault'], body: 0.3, acidity: 0.6, sweetness: 0.1, rating: 0 });
    WineHistory.save(all);
    const saved = WineHistory.getAll()[0];
    const m = TasteMatch.assess({ name: 'Other rosé', type: 'rosé', grapes: ['Xinomavro', 'Syrah'], grapes_basis: 'typical', blend: true }, WineHistory.getAll());
    return { c, saved: [saved.grapes, saved.blend, saved.grapes_basis, WineDNA.grapeLine(saved)], reasons: m.reasons.map((r) => r.text),
      mixed: WineDNA.cleanGrapes(['Cabernet Sauvignon 60%', 'Merlot (40%)']).grapes, single: WineDNA.cleanWine({ grapes: ['Pinot Noir'] }).grapes };
  });
  expect(out.c).toEqual({ grapes: ['Grenache', 'Syrah', 'Cinsault'], blend: true, typical: true });
  expect(out.saved).toEqual([['Grenache', 'Syrah', 'Cinsault'], true, 'typical', 'Usually Grenache, Syrah and Cinsault']);
  expect(out.reasons.join(' ')).not.toContain('new grape');
  expect(out.mixed).toEqual(['Cabernet Sauvignon', 'Merlot']);
  expect(out.single).toEqual(['Pinot Noir']);
});

test('the deck: sliders move sliders, a flick turns the card, and it ends on rating with clear end actions', async ({ context, page }) => {
  await setup(context, page, { label: PRIORAT, deep: DEEP, deepMs: 1500 });
  await page.setViewportSize({ width: 400, height: 860 });
  await page.goto(`${BASE}/?demo=1#camera`);
  await page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
  const root = page.locator('#root');
  await root.getByText('Learn more about this wine', { exact: true }).click();
  await expect(root).toContainText('1 / 9');
  const box = await root.getByText('How we got this').boundingBox();
  // A quick 90px flick is enough; no need to drag a third of the screen.
  await page.mouse.move(box.x + 200, box.y);
  await page.mouse.down();
  await page.mouse.move(box.x + 150, box.y, { steps: 2 });
  await page.mouse.move(box.x + 110, box.y, { steps: 2 });
  await page.mouse.up();
  await expect(root).toContainText('2 / 9');
  // The deep cards are written when the deck opens: while Claude writes, the house card says so
  // and gives something to read; then the line arrives, with the checked facts under it.
  await expect(root).toContainText('The house');
  await expect(page.getByTestId('writing-wait').first()).toBeVisible();
  await expect(root).toContainText('Writing something personalised for you');
  await expect(page.getByTestId('writing-tip').first()).toBeVisible();
  await expect(root).toContainText('Clos Test is a small Priorat estate', { timeout: 8000 });
  await expect(page.getByTestId('writing-wait')).toHaveCount(0);
  await page.locator('#root div[style*="scaleX(-1)"]').click();
  await expect(root).toContainText('The year');
  await expect(root).toContainText('The 2019 was a warm, even year');
  await page.locator('#root div[style*="scaleX(-1)"]').click();
  await page.locator('#root div[style*="scaleX(-1)"]').click();
  await expect(root).toContainText('The region');
  await expect(root).toContainText('black slate');
  await page.locator('#root div[style*="scaleX(-1)"]').click();
  await expect(root).toContainText('At the table');
  await expect(root).toContainText('Roast lamb');
  // The tasting card: play Blind Call; dragging a slider changes the slider, not the card.
  await page.locator('#root div[style*="scaleX(-1)"]').click();
  await expect(root).toContainText('7 / 9');
  // The Next button stays clear of the phone's gesture bar.
  { const cdp = await context.newCDPSession(page); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 30, bottomMax: 30 } });
    await expect.poll(async () => { const b = await page.getByLabel('Next card').boundingBox(); return page.viewportSize().height - (b.y + b.height); }).toBeGreaterThanOrEqual(30);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: {} }); }
  await root.getByText('Tasting it now? Play Blind Call').click();
  const slider = root.getByRole('slider').first();
  const s = await slider.boundingBox();
  await page.mouse.move(s.x + s.width * 0.5, s.y + s.height / 2);
  await page.mouse.down();
  await page.mouse.move(s.x + s.width * 0.9, s.y + s.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(root).toContainText('7 / 9');
  expect(Number(await slider.getAttribute('aria-valuenow'))).toBeGreaterThan(70);
  // Slider colour follows the wine type (red here).
  expect(await slider.evaluate((el) => getComputedStyle(el.children[1]).backgroundColor)).toBe('rgb(139, 26, 47)');
  // Last card is the rating; after saving, the end actions sit apart.
  for (let i = 0; i < 2; i++) await page.locator('#root div[style*="scaleX(-1)"]').click();
  await expect(root).toContainText('9 / 9');
  await expect(root.getByText('Rate it', { exact: true })).toBeVisible();
  await root.getByText('90', { exact: true }).click();
  await root.getByText('Save rating').click();
  // The card's label follows the step.
  await expect(root.getByText('Your rating', { exact: true })).toBeVisible();
  await root.getByText('Finished: what\'s next?').click();
  await expect(root).toContainText('Keep learning');
  await expect(root.getByText('Rate it', { exact: true })).toHaveCount(0);
  await expect(root.getByText('Finish', { exact: true })).toBeVisible();
  await expect(root.getByText('See full wine details')).toBeVisible();
});

test('WineDNA "See all" opens My Wines on that type, sorted by rating', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#profile`);
  const whiteName = await page.evaluate(() => WineHistory.getAll().find((w) => w.type === 'white').name);
  const root = page.locator('#root');
  await root.getByText('See all').first().click();
  await expect(root).toContainText('My Wines');
  await expect(root).not.toContainText(whiteName);
});

test('the Learn shelf repairs saved cards and gives region pieces their own subtitles', async ({ context, page }) => {
  const stubs = [
    { id: 'ev_a', archetypeId: 'new_region_intro', readTime: '3 min', title: 'First Taste of Burgundy', subtitle: 'What makes Burgundy its own thing, not just "{{country}} wine"', slots: { region: 'Burgundy' } },
    { id: 'ev_b', archetypeId: 'palate_vs_textbook', readTime: '3 min', title: 'Your Palate in Rioja vs. the Textbook', subtitle: 'How the wines you actually picked line up with the classic style', slots: { region: 'Rioja' } },
  ];
  await setup(context, page, { seed: { vinterest_gen_stubs: JSON.stringify(stubs), vinterest_onramp_1_done: '1' } });
  await page.goto(`${BASE}/?demo=1#learn`);
  const root = page.locator('#root');
  await expect(root).toContainText('Does Your Rioja Act Like Rioja?');
  await expect(root).toContainText('The classic is cherry, leather and oak.');
  await root.getByText(/^Show \d+ more to read$/).click(); // three rows show, the rest behind Show more
  await expect(root).toContainText('Two Grapes, a Thousand Vineyards');
  await expect(root).not.toContainText('{{');
});

test('wine detail: taste bars use WineDNA\'s scale, skip missing figures, and say what you tasted', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#home`);
  await page.evaluate(() => sessionStorage.setItem('vinterest_scan_result', JSON.stringify({ wine: {
    name: 'Detail Test', type: 'red', region: 'Rioja', country: 'Spain', grapes: ['Tempranillo'], body: 0.5, acidity: 0.8, tannins: null, sweetness: 0.05, tasted: { acidity: -1 } } })));
  await page.goto(`${BASE}/?demo=1#detail`);
  const root = page.locator('#root');
  // Each trait is WineDNA's segmented meter: its step said large, what that means, and a tick at their 90+ reds.
  const traits = root.getByTestId('wine-trait');
  await expect(traits.first()).toContainText('Body');
  await expect(traits.first()).toContainText('Present without being heavy');
  await expect(traits.first().locator('[data-seg="on"]')).toHaveCount(1);
  await expect(root).toContainText('You found it softer than the label suggested.');
  await expect(traits.filter({ hasText: 'Tannins' })).toHaveCount(0);
  await expect(root).toContainText('The tick is where your Outstanding (90+) reds sit');
  await expect(traits.first().getByTestId('dna-scale-tick')).toHaveCount(1);
});

// A page opened from the deck (the region card's link) comes back to that card, not the result.
test('back from a region page opened on the deck returns to the deck, on the same card', async ({ context, page }) => {
  await setup(context, page, { label: PRIORAT, deep: DEEP });
  await page.goto(`${BASE}/?demo=1#camera`);
  await page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
  const root = page.locator('#root');
  await root.getByText('Learn more about this wine', { exact: true }).click();
  for (let i = 0; i < 4; i++) await page.locator('#root div[style*="scaleX(-1)"]').click();
  await expect(root).toContainText('5 / 9');
  await root.getByText("Priorat's page").click();
  await expect(root).toContainText('Priorat');
  await expect(page).toHaveURL(/region-page/);
  await page.goBack();
  await expect(root).toContainText('5 / 9');
  await expect(root).toContainText('The region');
  // The phone's back gesture is the card before, not the camera; the header's arrow the same;
  // from the first card either leaves the deck for the result, and from the result the gesture
  // leaves the screen as before.
  await page.goBack();
  await expect(root).toContainText('4 / 9');
  await expect(page).toHaveURL(/#identified/);
  for (let i = 0; i < 3; i++) { await root.getByRole('button', { name: 'Back' }).click(); await expect(root).toContainText(`${3 - i} / 9`); }
  await root.getByRole('button', { name: 'Back' }).click();
  await expect(root).toContainText('Learn more about this wine');
  await root.getByText('Learn more about this wine', { exact: true }).click();
  await expect(root).toContainText('1 / 9');
  await page.goBack();
  await expect(root).toContainText('Learn more about this wine');
  await page.goBack();
  await expect(page).not.toHaveURL(/#identified/);
});

// Real touch input (through the browser's own gesture handling, unlike a mouse): a gentle swipe
// turns the card either way, from anywhere on it, including back from the last card, and a
// touch-drag on a Blind Call slider moves the slider, not the card.
test.describe('the deck on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 400, height: 860 } });
  test('gentle swipes both ways, sliders stay sliders', async ({ context, page }) => {
    await setup(context, page, { label: PRIORAT });
    await page.goto(`${BASE}/?demo=1#camera`);
    await page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
    const root = page.locator('#root');
    await root.getByText('Learn more about this wine', { exact: true }).click();
    await expect(root).toContainText('1 / 9');
    const cdp = await context.newCDPSession(page);
    const drag = async (x0, y, dx, ms) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] });
      for (let i = 1; i <= 8; i++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + dx * i / 8, y: y + i }] });
        await page.waitForTimeout(ms / 8);
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(400);
    };
    const y = (await root.getByText('How we got this').boundingBox()).y + 40;
    await drag(300, y, -100, 300);
    await expect(root).toContainText('2 / 9');
    await drag(100, y, 100, 300);
    await expect(root).toContainText('1 / 9');
    for (let i = 0; i < 6; i++) await drag(320, 400, -110, 250);
    await expect(root).toContainText('7 / 9');
    await root.getByText('Tasting it now? Play Blind Call').click();
    const slider = root.getByRole('slider').first();
    const s = await slider.boundingBox();
    await drag(s.x + s.width * 0.5, s.y + s.height / 2, s.width * 0.4, 300);
    await expect(root).toContainText('7 / 9');
    expect(Number(await slider.getAttribute('aria-valuenow'))).toBeGreaterThan(70);
    // From the Blind Call card on, swipe on the card heading (a swipe starting on a slider is the slider's).
    for (let i = 0; i < 2; i++) await drag(320, (await root.getByText(/^(While you taste|Next from here|Rate it)$/).first().boundingBox()).y + 5, -110, 250);
    await expect(root).toContainText('9 / 9');
    // The score slider takes a touch anywhere on it, before any score is picked (iPhone's own
    // slider only moved from its knob, parked at the far left, so the touch swiped the card).
    const score = root.getByRole('slider', { name: 'Rating' });
    expect(await score.getAttribute('aria-valuenow')).toBeNull();
    const b = await score.boundingBox();
    await drag(b.x + b.width * 0.75, b.y + b.height / 2, b.width * 0.1, 300);
    await expect(root).toContainText('9 / 9');
    expect(Number(await score.getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(88);
    await drag(60, (await root.getByText('How was it?').boundingBox()).y + 5, 110, 250);
    await expect(root).toContainText('8 / 9');
  });
});

// A long card (a producer story at Extra large on a small phone) scrolls inside the card, shows a
// fade while there's more, and a sideways swipe still turns it.
test.describe('a long deck card at Extra large', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 560 } });
  test('scrolls up and down, and still swipes', async ({ context, page }) => {
    await setup(context, page, { label: PRIORAT, seed: { vinterest_text_size: 'xl' } });
    await page.goto(`${BASE}/?demo=1#camera`);
    await page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
    const root = page.locator('#root');
    await root.getByText('Learn more about this wine', { exact: true }).click();
    for (let i = 1; i < 4; i++) { await root.getByText(`${i} / 9`).waitFor(); await page.locator('.sc-swipe > div').last().locator('> div').last().click(); }
    await expect(root).toContainText('4 / 9');
    const body = page.locator('.sc-swipe .sc-scroll').first();
    const m = await body.evaluate((el) => ({ over: el.scrollHeight > el.clientHeight + 6 }));
    expect(m.over).toBe(true);
    await expect(page.locator('.sc-swipe [aria-hidden="true"][style*="linear-gradient"]').first()).toBeVisible();
    const cdp = await context.newCDPSession(page);
    const drag = async (x0, y0, dx, dy) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
      for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + dx * i / 8, y: y0 + dy * i / 8 }] }); await page.waitForTimeout(30); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(400);
    };
    const box = await body.boundingBox();
    await drag(box.x + box.width / 2, box.y + box.height - 20, 0, -150);
    expect(await body.evaluate((el) => el.scrollTop)).toBeGreaterThan(20);
    await expect(root).toContainText('4 / 9');
    await drag(box.x + box.width - 30, box.y + 60, -120, 2);
    await expect(root).toContainText('5 / 9');
  });
});

test('a rescan within a few hours is the same occasion; a suggestion is not a scan', async ({ context, page }) => {
  await setup(context, page, { label: PRIORAT });
  const scan = async () => {
    await page.goto(`${BASE}/?demo=1#camera`);
    await page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.locator('#root')).toContainText('Clos Test Priorat 2019');
  };
  // Started, left half-way, scanned again to finish: one bottle.
  await scan();
  await page.evaluate(() => sessionStorage.clear());
  await scan();
  expect((await history(page)).find((w) => w.name === 'Clos Test Priorat').times_consumed).toBe(1);
  // A day later it's another bottle.
  await page.evaluate(() => { const all = WineHistory.getAll(); all.find((w) => w.name === 'Clos Test Priorat').last_scanned = new Date(Date.now() - 86400000).toISOString(); WineHistory.save(all); sessionStorage.clear(); });
  await scan();
  expect((await history(page)).find((w) => w.name === 'Clos Test Priorat').times_consumed).toBe(2);

  // Opening a suggested wine saves nothing until the user acts on it.
  await page.goto(`${BASE}/?demo=1#home`);
  await page.evaluate(() => sessionStorage.setItem('vinterest_scan_result', JSON.stringify({ source: 'suggestion',
    wine: { name: 'Suggested Test', type: 'red', region: 'Priorat', country: 'Spain', grapes: ['Garnacha'], confidence: 'high' } })));
  await page.goto(`${BASE}/?demo=1#identified`);
  await expect(page.locator('#root')).toContainText('Suggested Test');
  expect((await history(page)).some((w) => w.name === 'Suggested Test')).toBe(false);
  await page.locator('#root').getByText('Save for later', { exact: true }).click();
  const s = (await history(page)).find((w) => w.name === 'Suggested Test');
  expect([s.scan_intent, s.body]).toEqual(['checking', undefined]);
});

test('a non-vintage wine (vintage 0) shows no stray "0"', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#home`);
  await page.evaluate(() => { const all = WineHistory.getAll(); all.unshift({ name: 'NV Test Brut', type: 'sparkling', region: 'Champagne', country: 'France', grapes: ['Pinot Noir', 'Chardonnay'], vintage: 0, rating: 84, times_consumed: 1, scanned_at: new Date().toISOString() }); WineHistory.save(all);
    sessionStorage.setItem('vinterest_scan_result', JSON.stringify({ wine: WineHistory.getAll()[0] })); });
  await page.goto(`${BASE}/?demo=1#mywines`);
  const card = page.locator('#root .mw-row', { hasText: 'NV Test Brut' });
  expect((await card.innerText()).split('\n').map((l) => l.trim())).not.toContain('0');
  await page.goto(`${BASE}/?demo=1#detail`);
  expect((await page.locator('#root').innerText()).split('\n').map((l) => l.trim())).not.toContain('0');
});

test('duplicate entries for one bottle merge into one, and a stray "Save for later" gives way to tasting', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/#home`);
  const out = await page.evaluate(() => {
    const base = { name: 'Brunello di Montalcino', vintage: 2017, region: 'Brunello di Montalcino', country: 'Italy', type: 'red', grapes: ['Sangiovese'] };
    localStorage.setItem(WineHistory.KEY, JSON.stringify([
      { ...base, producer: 'BiondiSanti', scan_intent: 'checking', times_consumed: 1, scanned_at: '2026-09-24T21:00:00Z', last_scanned: '2026-09-24T22:00:00Z', price_usd: 300 },
      { ...base, producer: 'Biondi-Santi', scan_intent: 'tasting', times_consumed: 2, scanned_at: '2026-09-20T20:00:00Z', last_scanned: '2026-09-20T20:00:00Z', rating: 0 },
      { ...base, producer: 'Soldera', name: 'Brunello di Montalcino' },
    ]));
    const all = WineHistory.getAll();
    return { n: all.length, stored: JSON.parse(localStorage.getItem(WineHistory.KEY)).length, first: all[0], rescan: WineHistory.same({ ...base, producer: 'Biondi Santi' }, all[0]) };
  });
  expect(out.n).toBe(2); // Soldera's Brunello is a different wine
  expect(out.stored).toBe(2);
  expect(out.first).toMatchObject({ scan_intent: 'tasting', times_consumed: 2, scanned_at: '2026-09-20T20:00:00Z', last_scanned: '2026-09-24T22:00:00Z', price_usd: 300 });
  expect(out.rescan).toBe(true);
});

test('a scan that missed the vintage is the same bottle as the one saved with it', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/#home`);
  const out = await page.evaluate(() => {
    const base = { name: 'Brunello di Montalcino', producer: 'Biondi-Santi', region: 'Brunello di Montalcino', country: 'Italy', type: 'red', grapes: ['Sangiovese'] };
    localStorage.setItem(WineHistory.KEY, JSON.stringify([
      { ...base, vintage: 0, times_consumed: 1, scanned_at: '2026-09-24T22:00:00Z', last_scanned: '2026-09-24T22:00:00Z' },
      { ...base, vintage: 2017, times_consumed: 1, scanned_at: '2026-09-24T21:00:00Z', last_scanned: '2026-09-24T21:00:00Z', price_usd: 300 },
      { ...base, producer: 'Soldera', vintage: 2016, rating: 94 },
    ]));
    const healed = WineHistory.getAll().map((w) => w.vintage);
    // Two dated bottles: a vintage-less scan can't pick one, so it isn't merged.
    localStorage.setItem(WineHistory.KEY, JSON.stringify([{ ...base, vintage: 'NV' }, { ...base, vintage: 2017 }, { ...base, vintage: 2016 }]));
    const ambiguous = WineHistory.getAll().length;
    localStorage.setItem(WineHistory.KEY, JSON.stringify([{ ...base, vintage: 2017 }]));
    const rescan = ScanFlow.resolve({ ...base, vintage: null }).wine.vintage;
    return { healed, ambiguous, rescan, twoYears: WineHistory.same({ ...base, vintage: 2016 }, { ...base, vintage: 2017 }) };
  });
  expect(out.healed).toEqual([2017, 2016]);
  expect(out.ambiguous).toBe(3);
  expect(out.rescan).toBe(2017);
  expect(out.twoYears).toBe(false);
});

test('TasteMatch is relative to how they rate: a generous rater isn\'t told everything is a favourite', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const mk = (i, rating, body) => ({ name: `Red ${i}`, type: 'red', rating, body, tannins: body, acidity: 0.5, grapes: [], scan_date: Date.now() - i * 864e5 });
    // Scores everything 88–92, loves the full-bodied ones most.
    const all = [mk(1, 88, 0.2), mk(2, 89, 0.25), mk(3, 88, 0.3), mk(4, 90, 0.5), mk(5, 89, 0.45), mk(6, 92, 0.85), mk(7, 92, 0.9), mk(8, 91, 0.8)];
    const light = TasteMatch.assess({ name: 'Light', type: 'red', body: 0.25, tannins: 0.25, acidity: 0.5 }, all);
    const full = TasteMatch.assess({ name: 'Full', type: 'red', body: 0.85, tannins: 0.85, acidity: 0.5 }, all);
    return { light: [light.expected, light.verdict, light.pct], full: [full.expected, full.verdict, full.pct] };
  });
  // They'd still rate the light one well, but only the full one is up with their favourites
  // (a favourite needs the expected score FAV_ABOVE over their average, not just their bar).
  expect(out.light[0]).toBeGreaterThanOrEqual(80);
  expect(out.light[1]).not.toBe('hit');
  expect(out.full[1]).toBe('hit');
  expect(out.full[2]).toBeGreaterThan(out.light[2]);
});

test('TasteMatch counts the same region by the knowledge base: a Brunello draws on their Chianti and Bolgheri', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const mk = (name, rating, region, sub_region, grapes) => ({ name, type: 'red', rating, region, sub_region, grapes, body: 0.85, tannins: 0.8, acidity: 0.7 });
    const all = [mk('Chianti Classico Riserva', 96, 'Chianti Classico', '', ['Sangiovese']), mk('Sassicaia', 100, 'Tuscany', 'Bolgheri', ['Cabernet Sauvignon']),
      mk('Le Difese', 97, 'Toscana', '', ['Cabernet Sauvignon', 'Sangiovese']), mk('Barolo', 80, 'Piedmont', '', ['Nebbiolo']), mk('Rioja', 82, 'Rioja', '', ['Tempranillo']),
      mk('Côtes du Rhône', 80, 'Rhône Valley', '', ['Grenache'])];
    const m = TasteMatch.assess({ name: 'Brunello di Montalcino', type: 'red', region: 'Brunello di Montalcino', country: 'Italy', grapes: ['Sangiovese Grosso'], body: 0.85, tannins: 0.8, acidity: 0.72 }, all);
    return { verdict: m.verdict, reasons: m.reasons.map((r) => r.text).join(' ') };
  });
  expect(out.reasons).toContain('Tuscany: you\'ve rated 3, averaging 98.');
  expect(out.verdict).toBe('hit');
});

test('"Why N%?" says which of the wine\'s traits bring it up or hold it back, in their own ratings', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const mk = (name, rating, body, grapes) => ({ name, type: 'red', rating, region: 'Tuscany', grapes, body, tannins: body, acidity: 0.7 });
    const all = [mk('Close A', 95, 0.85, ['Sangiovese']), mk('Close B', 93, 0.86, ['Sangiovese']), mk('Close C', 99, 0.84, ['Sangiovese']),
      mk('Far 1', 80, 0.3, ['Merlot']), mk('Far 2', 80, 0.35, ['Gamay']), mk('Far 3', 100, 0.4, ['Pinot Noir']), mk('Far 4', 80, 0.3, ['Gamay'])];
    const m = TasteMatch.assess({ name: 'Brunello', type: 'red', region: 'Brunello di Montalcino', grapes: ['Sangiovese Grosso'], body: 0.85, tannins: 0.85, acidity: 0.72 }, all);
    const b = m.breakdown;
    return { pct: m.pct, verdict: m.verdict, up: b.up.map((x) => x.text), even: b.even.map((x) => x.text), closest: b.closest, why: b.pctWhy, loved: b.lovedWhy, like: b.like.map((w) => w.name), band: TasteMatch.band(m), expected: m.expected };
  });
  // Explained by the wine's traits against their average (90), with the closest wines as evidence.
  expect(out.up.join(' | ')).toContain('Sangiovese Grosso (Sangiovese): your 3 reds average 96');
  expect(out.up.join(' | ')).toContain('Its style (full body');
  // Every wine here is Tuscan, so the region tells us nothing.
  expect(out.even).toContain('Tuscany: your 7 from there average 90');
  // The reds most like it are counted out loud; every scored wine still counts, weighted.
  expect(out.closest).toBe('The 3 reds most like it: you loved all of them.');
  // The match % is the chance they'd score it at least their bar (just under their average, 90
  // here, so 88); the expected score and its spread are said first, the share loved alongside.
  expect(out.why).toMatch(/^You rate reds 90 on average, so 88 or better counts as one you enjoyed\. There's an? \d+% chance this one gets there\.$/);
  expect(out.loved).toMatch(/^You've loved about \d+% of reds like this one \(90\+\), against 57% of all 7 you've rated\.$/);
  expect(out.like.sort()).toEqual(['Close A', 'Close B', 'Close C']);
  // Seven rated reds is too few to check the range against, so it's the middle half of the spread.
  expect(out.band.checked).toBe(false);
  expect(out.band.lo).toBeLessThan(out.expected);
  expect(out.band.hi).toBeGreaterThan(out.expected);
  expect(out.verdict).toBe('hit');
  expect(out.pct).toBeGreaterThanOrEqual(80);
});

// One bad bottle of a grape is evidence, not a verdict: it lowers the next one's match, several lower it more,
// and a wine of another style barely moves (a tester's single bad Pinot Noir once took it from 62% to 29%).
test('one bad Pinot Noir lowers the next one without sinking it; three do', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const red = (name, grape, rating, body, tannins) => ({ name, type: 'red', vintage: 2020, region: name, country: 'X', grapes: [grape], body, tannins, acidity: 0.65, rating });
    const base = [red('A', 'Tempranillo', 92, 0.7, 0.6), red('B', 'Merlot', 88, 0.65, 0.55), red('C', 'Sangiovese', 94, 0.75, 0.7), red('D', 'Grenache', 90, 0.6, 0.4), red('E', 'Malbec', 91, 0.8, 0.6), red('F', 'Syrah', 87, 0.8, 0.7), red('G', 'Gamay', 92, 0.45, 0.35), red('H', 'Nebbiolo', 93, 0.7, 0.85)];
    const bad = (n) => red('Bad ' + n, 'Pinot Noir', 72, 0.5, 0.4), next = red('Next', 'Pinot Noir', 0, 0.5, 0.42), big = red('Big', 'Cabernet Sauvignon', 0, 0.9, 0.85);
    const pct = (w, all) => TasteMatch.assess(w, all).pct;
    const old = () => { const k = TasteMatch.GRAPE_K; TasteMatch.GRAPE_K = 0; const p = pct(next, [...base, bad(1)]); TasteMatch.GRAPE_K = k; return p; };
    return { before: pct(next, base), one: pct(next, [...base, bad(1)]), old: old(), three: pct(next, [...base, bad(1), bad(2), bad(3)]), big: pct(big, base), bigAfter: pct(big, [...base, bad(1)]) };
  });
  expect(out.one).toBeLessThan(out.before);
  expect(out.one).toBeGreaterThan(out.old);
  expect(out.three).toBeLessThan(out.one);
  expect(out.bigAfter).toBeGreaterThanOrEqual(out.big - 5);
});

// The range beside the expected rating: checked against their own rated wines, each predicted again from
// the others, so at least half of those ratings fall inside the range they'd have been shown.
test('the expected range is set by how close the match has come on their own wines', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const grapes = ['Chardonnay', 'Riesling', 'Sauvignon Blanc', 'Albariño'];
    const all = Array.from({ length: 24 }, (_, i) => ({ name: `White ${i}`, type: 'white', vintage: 2020, region: 'Burgundy', country: 'France', grapes: [grapes[i % 4]],
      body: 0.3 + (i % 4) * 0.15, acidity: 0.6, texture: 0.4, rating: [94, 88, 90, 86][i % 4] + (i % 3) - 1 }));
    all.push({ ...all[0], name: 'A dud', rating: 72 }, { ...all[1], name: 'Another dud', rating: 70 });
    const bands = all.map((w) => { const m = TasteMatch.assess(w, all.filter((x) => x !== w)); return { b: TasteMatch.band(m), sd: m.sd, r: w.rating }; });
    return { n: bands.length, inside: bands.filter((x) => x.r >= x.b.lo && x.r <= x.b.hi).length, half: bands[0].b.half, sd: bands[0].sd, checked: bands[0].b.checked, of: bands[0].b.n, close: bands[0].b.close };
  });
  expect(out.checked).toBe(true);
  expect(out.of).toBe(25);
  expect(out.close).toBeGreaterThan(12);
  expect(out.inside / out.n).toBeGreaterThanOrEqual(0.5);
  expect(out.half).toBeLessThan(out.sd); // two duds widen the spread, not the range
});

test('a wine far above their usual spend is called out, and the match doesn\'t change', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const us = { code: 'USD', base: '$' };
    const mk = (name, rating, price_usd) => ({ name, type: 'red', rating, price_usd, grapes: ['Merlot'], body: 0.7, tannins: 0.6, acidity: 0.6 });
    const all = [mk('A', 90, 18), mk('B', 88, 22), mk('C', 92, 25), mk('D', 85, 30), mk('E', 91, 20)];
    const cheap = { name: 'Cheap', type: 'red', grapes: ['Merlot'], body: 0.7, tannins: 0.6, acidity: 0.6, price_usd: 25 };
    const dear = { ...cheap, name: 'Dear', price_usd: 250 };
    return { cheapNote: TasteMatch.priceNote(cheap, 25, all, us), dearNote: TasteMatch.priceNote(dear, 250, all, us),
      samePct: TasteMatch.assess(cheap, all).pct === TasteMatch.assess(dear, all).pct };
  });
  expect(out.cheapNote).toBeNull();
  expect(out.dearNote.text).toContain('well above the $20–$25 you usually spend on reds');
  expect(out.dearNote.text).toContain('more than any of the reds you\'ve had (the most was $30)');
  expect(out.samePct).toBe(true);
});

test('a rescan keeps the saved reading of the label, so the same bottle gets the same match', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const saved = { name: 'Brunello Stable Test', producer: 'Biondi-Santi', type: 'red', region: 'Brunello di Montalcino', country: 'Italy', grapes: ['Sangiovese Grosso'], body: 0.9, tannins: 0.85, acidity: 0.8, scan_date: new Date().toISOString() };
    WineHistory.save([...WineHistory.getAll(), saved]);
    const rescan = { ...saved, body: 0.75, tannins: 0.7, acidity: 0.85, region: 'Tuscany', price_usd: 180 };
    const r = ScanFlow.resolve(rescan).wine;
    const all = WineHistory.getAll();
    return { body: r.body, region: r.region, price: r.price_usd, same: TasteMatch.assess(r, all).pct === TasteMatch.assess(saved, all).pct };
  });
  expect(out).toEqual({ body: 0.9, region: 'Brunello di Montalcino', price: 180, same: true });
});

test('equally similar wines count together, so a small change in the style estimate doesn\'t swing the match', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#home`);
  const pcts = await page.evaluate(() => {
    const mk = (name, rating, b) => ({ name, type: 'red', rating, region: 'Tuscany', grapes: ['Sangiovese'], body: b, tannins: b, acidity: 0.75 });
    const all = [mk('S1', 95, 0.86), mk('S2', 93, 0.9), mk('S3', 99, 0.88), mk('S4', 87, 0.8), mk('S5', 80, 0.79), mk('S6', 93, 0.82),
      { name: 'O1', type: 'red', rating: 80, grapes: ['Merlot'], body: 0.4, tannins: 0.4, acidity: 0.5 }, { name: 'O2', type: 'red', rating: 100, grapes: ['Gamay'], body: 0.3, tannins: 0.3, acidity: 0.6 }];
    return [0.9, 0.85, 0.8].map((b) => { const m = TasteMatch.assess({ name: 'Brunello', type: 'red', region: 'Brunello di Montalcino', grapes: ['Sangiovese Grosso'], body: b, tannins: b, acidity: 0.78 }, all); return [m.expected, m.pct]; });
  });
  // The expected score barely moves; the % (a probability, steeper near their bar) moves a little more.
  expect(Math.max(...pcts.map((p) => p[0])) - Math.min(...pcts.map((p) => p[0]))).toBeLessThanOrEqual(4);
  expect(Math.max(...pcts.map((p) => p[1])) - Math.min(...pcts.map((p) => p[1]))).toBeLessThanOrEqual(20);
});

test('the same producer counts: an Antinori Brunello draws on their Tignanello', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const all = WineHistory.getAll().concat([{ name: 'Tignanello', producer: 'Marchesi Antinori', type: 'red', region: 'Tuscany', grapes: ['Sangiovese'], body: 0.85, tannins: 0.8, acidity: 0.7, rating: 97, buy_again: true }]);
    const wine = (producer) => ({ name: 'Brunello', producer, type: 'red', region: 'Brunello di Montalcino', grapes: ['Sangiovese Grosso'], body: 0.85, tannins: 0.8, acidity: 0.72 });
    const a = TasteMatch.assess(wine('Antinori'), all), o = TasteMatch.assess(wine('Somebody Else'), all);
    return { a: a.pct, o: o.pct, up: a.breakdown.up.map((x) => x.text) };
  });
  expect(out.a).toBeGreaterThan(out.o);
  expect(out.up).toContain('Antinori: you rated Tignanello 97');
});

test('Keep learning opens at its top, not wherever the rating left the page scrolled', async ({ context, page }) => {
  await page.setViewportSize({ width: 375, height: 640 });
  await setup(context, page, { label: PRIORAT });
  await page.goto(`${BASE}/?demo=1#camera`);
  await page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
  const root = page.locator('#root');
  await root.getByText('Rate it', { exact: true }).click();
  await root.getByText('90', { exact: true }).click();
  await root.getByText('Save rating').click();
  const scroller = page.locator('.sc-scroll').first();
  await scroller.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await root.getByText('Finished: what\'s next?').click();
  const heading = root.getByText('Keep learning', { exact: true });
  await expect(heading).toBeVisible();
  const [h, s] = [await heading.boundingBox(), await scroller.boundingBox()];
  expect(h.y - s.y).toBeGreaterThanOrEqual(0);
  expect(h.y - s.y).toBeLessThan(60);
});

test('without a camera there is no gallery tip (the screen already says to choose a photo) and no showing is used up', async ({ context, page }) => {
  await stubNetwork(context);
  await seedLocalStorage(page, { vinterest_onboarded: '1', vinterest_region: 'uk' });
  await page.goto(`${BASE}/#camera`);
  await expect(page.locator('#root')).toContainText('Camera unavailable');
  await expect(page.locator('#root')).not.toContainText('Or pick a photo from your gallery');
  expect(await page.evaluate(() => Flags.galleryHintDue())).toBe(true);
});

test('a wine from a wine list gets its tasting notes, pairings and grapes once, in its type\'s colour', async ({ context, page }) => {
  const errors = collectErrors(page);
  const claudeRequests = [];
  await makeDeterministic(page);
  const veuve = { name: 'Champagne, Veuve Clicquot', producer: 'Veuve Clicquot', type: 'sparkling', region: 'Champagne', country: 'France', vintage: 0, body: 0.6, acidity: 0.7, sweetness: 0.1, rating: 90, scanned_at: '2026-09-01T12:00:00Z', source: 'list' };
  await seedLocalStorage(page, { vinterest_onboarded: '1', vinterest_age_ok: '1', vinterest_region: 'uk', vinterest_wines: JSON.stringify([veuve]) });
  await stubNetwork(context, { claudeRequests, claudeText: (b) => b.purpose === 'wine_details'
    ? JSON.stringify({ tasting_notes: ['toasted brioche and almond', 'Crisp green apple', 'Fine, lively bubbles'], food_pairings: ['Oysters', 'Fried chicken', 'Parmesan'], grapes: ['Pinot Noir', 'Chardonnay', 'Pinot Meunier'] }) : '' });
  await page.goto(`${BASE}/#home`);
  await page.evaluate((w) => sessionStorage.setItem('vinterest_scan_result', JSON.stringify({ wine: w, existingRating: 90 })), veuve);
  await page.goto(`${BASE}/#detail`);
  const root = page.locator('#root');
  await expect(root).toContainText('Toasted brioche and almond');
  await expect(root).toContainText('Oysters');
  // Sparkling's blue, not the brand crimson.
  await expect(root.locator('[data-note]').first()).toHaveCSS('border-color', 'rgba(94, 143, 168, 0.333)');
  const saved = await page.evaluate(() => WineHistory.getAll()[0]);
  expect(saved.tasting_notes).toHaveLength(3);
  expect(saved.tasting_notes[0]).toBe('Toasted brioche and almond'); // capitalised, as every note is shown
  expect(await page.evaluate(() => { const all = WineHistory.getAll(); all.push({ name: 'Lower Case Rioja', type: 'red', vintage: 2016, tasting_notes: ['dried cherry and plum'] }); WineHistory.save(all); return WineHistory.getAll().find((w) => w.name === 'Lower Case Rioja').tasting_notes; })).toEqual(['Dried cherry and plum']);
  expect(saved.grapes).toEqual(['Pinot Noir', 'Chardonnay', 'Pinot Meunier']);
  expect(saved.grapes_basis).toBe('typical');
  // Asked once: opening it again uses what was saved.
  await page.evaluate(() => sessionStorage.setItem('vinterest_scan_result', JSON.stringify({ wine: WineHistory.getAll()[0], existingRating: 90 })));
  await page.goto(`${BASE}/#detail`);
  await expect(root).toContainText('Toasted brioche and almond');
  expect(claudeRequests.filter((r) => r.purpose === 'wine_details')).toHaveLength(1);
  expect(errors).toEqual([]);
});

// The first wine list screen saved one set of style figures on every wine (Carey, 29 Dec 2026), and lists never asked for texture.
test('stand-in style figures are never read, a list gives texture and bubbles, and a wine\'s own screen fills what is missing once', async ({ context, page }) => {
  const claudeRequests = [];
  await makeDeterministic(page);
  const fake = { body: 0.75, tannins: 0.7, acidity: 0.6, sweetness: 0.1 };
  const at = '2026-07-17T12:00:00Z';
  const wines = [{ name: 'Tawse Riesling', type: 'white', region: 'Niagara', country: 'Canada', vintage: null, rating: 90, scanned_at: at, ...fake },
    { name: 'Real Red', type: 'red', region: 'Rioja', country: 'Spain', vintage: 2018, rating: 91, abv: 14, tasting_notes: ['Plum'], scanned_at: at, ...fake },
    { name: 'Old Chardonnay', type: 'white', region: 'Sicily', country: 'Italy', vintage: 2024, rating: 80, tasting_notes: ['Lemon'], body: 0.62, acidity: 0.68, sweetness: 0.08, scanned_at: at }];
  await seedLocalStorage(page, { vinterest_onboarded: '1', vinterest_age_ok: '1', vinterest_region: 'uk', vinterest_wines: JSON.stringify(wines) });
  await stubNetwork(context, { claudeRequests, claudeText: (b) => b.purpose === 'wine_details'
    ? JSON.stringify({ tasting_notes: ['Lime', 'Petrol', 'Green apple'], food_pairings: ['Crab'], grapes: ['Riesling'], style: { body: 0.25, tannins: null, acidity: 0.9, sweetness: 0.2, texture: 0.1, effervescence: null } }) : '' });
  await page.goto(`${BASE}/#home`);
  const r = await page.evaluate(() => { const by = (n) => WineHistory.getAll().find((w) => w.name === n), e = (o) => TasteMatch.fromListEntry(o);
    return { fake: [by('Tawse Riesling').body, by('Tawse Riesling').acidity], red: by('Real Red').body, avg: WineDNA.profile('white', WineHistory.getAll(), 'White').avg.body,
      merged: WineHistory._merge({ ...by('Tawse Riesling'), body: 0.75, tannins: 0.7, acidity: 0.6, sweetness: 0.1 }, { ...by('Tawse Riesling'), body: 0.25 }).body,
      white: e({ name: 'A', type: 'white', style: '4074' }).texture, bubbles: e({ name: 'B', type: 'sparkling', style: '4078' }).effervescence, redT: e({ name: 'C', type: 'red', style: '7380' }).texture, old: e({ name: 'D', type: 'white', style: '407' }) }; });
  expect(r.fake).toEqual([null, null]); expect(r.red).toBe(0.75); expect(r.avg).toBe(0.62); expect(r.merged).toBe(0.25);
  expect(r.white).toBe(0.375); expect(r.bubbles).toBe(0.875); expect(r.redT).toBeUndefined(); expect(r.old.texture).toBeUndefined(); expect(r.old.acidity).toBe(0.75);
  const open = async (n) => { await page.evaluate((n) => { const w = WineHistory.getAll().find((x) => x.name === n); sessionStorage.setItem('vinterest_scan_result', JSON.stringify({ wine: w, existingRating: w.rating })); }, n); await page.goto(`${BASE}/#home`); await page.goto(`${BASE}/#detail`); };
  await open('Tawse Riesling');
  await expect(page.getByTestId('wine-trait').filter({ hasText: 'Texture' })).toBeVisible();
  await open('Old Chardonnay');
  await expect(page.getByTestId('wine-trait').filter({ hasText: 'Texture' })).toBeVisible();
  const saved = await page.evaluate(() => WineHistory.getAll());
  expect(saved.find((w) => w.name === 'Tawse Riesling')).toMatchObject({ body: 0.25, acidity: 0.9, texture: 0.1, tasting_notes: ['Lime', 'Petrol', 'Green apple'] });
  expect(saved.find((w) => w.name === 'Old Chardonnay')).toMatchObject({ body: 0.62, acidity: 0.68, sweetness: 0.08, texture: 0.1, tasting_notes: ['Lemon'] }); // only the gap
  await open('Tawse Riesling'); await expect(page.getByTestId('wine-trait').first()).toBeVisible(); await page.waitForTimeout(300);
  expect(claudeRequests.filter((q) => q.purpose === 'wine_details')).toHaveLength(2);
});

test('a card always opens at its top, going back to one you had scrolled included', async ({ context, page }) => {
  await page.setViewportSize({ width: 375, height: 600 });
  await setup(context, page, { label: PRIORAT, seed: { vinterest_text_size: 'xl' } });
  await page.goto(`${BASE}/?demo=1#camera`);
  await page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
  const root = page.locator('#root');
  await root.getByText('Learn more about this wine', { exact: true }).click();
  await expect(root).toContainText('1 / 9');
  // The card at the top of the deck has the highest z-index.
  const topScroll = (set) => page.evaluate((set) => {
    const cards = [...document.querySelectorAll('#root .sc-swipe [style*="z-index"]')].filter((e) => e.querySelector('.sc-scroll'));
    const el = cards.sort((a, b) => Number(b.style.zIndex) - Number(a.style.zIndex))[0].querySelector('.sc-scroll');
    if (set != null) el.scrollTop = set;
    return el.scrollTop;
  }, set);
  expect(await topScroll(9999)).toBeGreaterThan(0);
  await page.locator('#root div[style*="scaleX(-1)"]').click();
  await expect(root).toContainText('2 / 9');
  expect(await topScroll()).toBe(0);
  await root.getByText('2 / 9', { exact: true }).locator('xpath=preceding-sibling::div[1]').click();
  await expect(root).toContainText('1 / 9');
  expect(await topScroll()).toBe(0);
});

// A shelf scan: one photo of a shop shelf, every readable bottle matched. Free twice a month.
const SHELF = { wines: [
  { n: 'Barolo', pr: 'Cantina Test', t: 'red', r: 'Barolo', c: 'Italy', v: 2018, p: '', g: 'Nebbiolo', s: '899' },
  { n: 'Reserva', pr: 'Bodegas Test', t: 'red', r: 'Rioja', c: 'Spain', v: 2019, p: '14.50', g: 'Tempranillo', s: '766' },
  { n: 'Reserva', pr: 'Bodegas Test', t: 'red', r: 'Rioja', c: 'Spain', v: 2019, p: '14.50', g: 'Tempranillo', s: '766' },
  { n: 'Sancerre', pr: 'Domaine Test', t: 'white', r: 'Sancerre', c: 'France', v: null, p: '', g: 'Sauvignon Blanc', s: '408' },
], u: 3 };
test('a shelf scan lists each wine it could read once, best match first, says what it could not read, and is free twice a month', async ({ context, page }) => {
  await setup(context, page, { shelf: SHELF });
  await page.goto(`${BASE}/?demo=1#camera`);
  const root = page.locator('#root');
  await page.getByTestId('scan-mode-shelf').click();
  await expect(root).toContainText('A shop shelf · frame the bottles up close');
  await expect(page.getByTestId('shelf-left')).toHaveText('2 free shelf scans left this month');
  await page.getByTestId('scan-file').setInputFiles({ name: 'shelf.png', mimeType: 'image/png', buffer: PNG });
  await expect(root).toContainText('On This Shelf');
  await expect(root).toContainText('3 wines read · matched to your taste');
  await expect(page.getByTestId('shelf-unread')).toContainText('3 other bottles were too small or turned away to read');
  // The same bottle read twice is one row, named producer first.
  await expect(root.getByText('Bodegas Test Reserva', { exact: true })).toHaveCount(1);
  await expect(root).toContainText('Rioja · Spain · 2019');
  await expect(root).toContainText('£14.50');
  // Best match first: the demo history's Tempranillos beat its Barolo (rated 72); the white is too early.
  const text = await root.innerText();
  expect(text.indexOf('Bodegas Test')).toBeLessThan(text.indexOf('Cantina Test'));
  await expect(root).toContainText('Too early');
  // No shop price lookups: a shelf scan is the one call.
  expect(await page.evaluate(() => Entitlement.shelfLeft())).toBe(1);
  // A tapped bottle opens as a look, not a purchase.
  await root.getByText('Bodegas Test Reserva', { exact: true }).click();
  await expect(page).toHaveURL(/#identified/);

  // The second is the last free one this month; then Shelf opens the Pro sheet and nothing is sent.
  await page.goto(`${BASE}/?demo=1#camera`);
  await page.getByTestId('scan-mode-shelf').click();
  await expect(page.getByTestId('shelf-left')).toHaveText('1 free shelf scan left this month');
  await page.getByTestId('scan-file').setInputFiles({ name: 'shelf.png', mimeType: 'image/png', buffer: PNG });
  await expect(root).toContainText('On This Shelf');
  await page.goto(`${BASE}/?demo=1#camera`);
  await page.getByTestId('scan-mode-shelf').click();
  await expect(page.locator('[data-sheet="pro"]')).toContainText('your 2 free shelf scans this month');
  await expect(page.getByTestId('shelf-left')).toHaveCount(0);
});

test('a shelf with nothing readable says to move closer, and a new user is told why there is no match yet', async ({ context, page }) => {
  await setup(context, page, { shelf: '{"error":"no_bottles"}' });
  await page.goto(`${BASE}/?demo=1#camera`);
  await page.getByTestId('scan-mode-shelf').click();
  await page.getByTestId('scan-file').setInputFiles({ name: 'shelf.png', mimeType: 'image/png', buffer: PNG });
  const root = page.locator('#root');
  await expect(root).toContainText('No labels could be read');
  await expect(root).toContainText('Move closer');
  // A read that found nothing doesn't use up a free shelf scan.
  expect(await page.evaluate(() => Entitlement.shelfLeft())).toBe(2);

  // Only types they haven't rated enough of (the demo history is nearly all red): no number is made up.
  expect(await page.evaluate((t) => { const r = ScanFlow.shelfWines(t); return [r.wines.length, r.unread]; }, JSON.stringify(SHELF))).toEqual([3, 3]);
  await page.evaluate(() => Handoff.wineList.set({ demo: false, shelf: true, unread: 0, currency: 'GBP', wines: [
    { name: 'Sancerre', producer: 'Domaine Test', type: 'white', region: 'Sancerre', country: 'France', grape: 'Sauvignon Blanc', style: '408' },
    { name: 'Brut Réserve', producer: 'Maison Test', type: 'sparkling', region: 'Champagne', country: 'France', grape: 'Chardonnay', style: '508' }] }));
  await page.goto(`${BASE}/?demo=1#home`);
  await page.evaluate(() => { window.location.hash = '#winelist'; });
  await expect(page.getByTestId('shelf-early')).toContainText("Once you've rated 3 wines of a type");
  await expect(page.getByTestId('shelf-best')).toHaveCount(0);
  await expect(page.getByTestId('shelf-unread')).toHaveCount(0);
});

// List scanning is Pro on the server (PRO_ONLY in _worker.js), which never trusts the phone's own
// Pro flag. The camera follows the same rule (Entitlement.listScanNeeds), and a refused scan says
// why instead of blaming the photo.
test('Wine List on the camera: the Pro sheet without Pro; sign-in first when accounts exist, even after "Start Pro"', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#camera`);
  const root = page.locator('#root');
  await page.getByTestId('scan-mode-list').click();
  await expect(page.getByText('List prices in GBP')).toHaveCount(0);
  await expect(root).toContainText('Pro');
  expect(await page.evaluate(() => Entitlement.listScanNeeds())).toBe('pro');

  const page2 = await context.newPage();
  await makeDeterministic(page2);
  await page2.addInitScript(() => { window.VINTEREST_SUPABASE = { url: 'https://sb.test', key: 'sb_publishable_test' }; localStorage.setItem('vinterest_pro', '1'); });
  await page2.goto(`${BASE}/?demo=1#camera`);
  expect(await page2.evaluate(() => Entitlement.listScanNeeds())).toBe('signin');
  await page2.getByTestId('scan-mode-list').click();
  // It asks over the camera first, and leaves for Profile only on Sign in.
  await expect(page2.getByTestId('list-signin')).toContainText('Sign in to scan wine lists');
  expect(await page2.evaluate(() => location.hash)).toBe('#camera');
  await page2.getByTestId('list-signin-go').click();
  await expect(page2.locator('#root input[type="email"]')).toBeVisible();
});

test('a list scan the server refuses says why: sign in, Pro, or (only for an unreadable list) reframe the page', async ({ context, page }) => {
  await setup(context, page, { seed: { vinterest_pro: '1' } });
  let answer = { status: 402, body: { error: 'Wine list scanning is part of Vinterest Pro. Sign in to use Pro.', code: 'pro_required', signIn: true } };
  await context.route('**/claude', (route) => route.fulfill({ status: answer.status, contentType: 'application/json', body: JSON.stringify(answer.body) }));
  const root = page.locator('#root');
  let n = 0;
  const scanList = async (stays) => {
    await page.goto(`${BASE}/?demo=1&n=${++n}#camera`);
    await page.getByTestId('scan-mode-list').click();
    await page.getByTestId('scan-file').setInputFiles({ name: 'list.png', mimeType: 'image/png', buffer: PNG });
    if (!stays) await expect(root).toContainText('Wine List Results');
  };
  await scanList();
  await expect(root).toContainText('Sign in to scan wine lists');
  await expect(root).not.toContainText('List not detected');
  // This build has no sign-in settings, so it says how to get them rather than offering a dead button.
  await expect(root).toContainText('Sign-in isn’t ready on this phone yet');

  answer = { status: 402, body: { error: 'Wine list scanning is part of Vinterest Pro.', code: 'pro_required' } };
  await scanList();
  await expect(root).toContainText('Wine list scanning is part of Pro');

  answer = { status: 200, body: { text: 'Sorry, I can\'t see a wine list here.' } };
  // A page that couldn't be read stays on the camera, with ways on and out that work (it once left
  // people on a screen they had to force quit).
  await scanList(true);
  await expect(page.getByTestId('scan-failed')).toContainText('List not detected');
  await page.getByTestId('scan-retry').click();
  await expect(page.getByTestId('scan-failed')).toHaveCount(0);
  await expect(page.getByTestId('scan-mode-list')).toBeVisible(); // the camera again, still on List
  await expect(page.getByTestId('scan-caption')).toContainText(/list|page/i);
  await page.getByTestId('scan-file').setInputFiles({ name: 'list.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.getByTestId('scan-failed')).toBeVisible();
  await root.getByText('Close', { exact: true }).click();
  await expect(page).toHaveURL(/#home$/);
});

// Carey, 29 Dec 2026: a label had been left on the old separate screen when lists and shelves were fixed.
test('a label that can\'t be read stays on the camera, says why, and every way on works', async ({ context, page }) => {
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_onboarded: '1', vinterest_wineDNA_unlock_seen: '1' });
  await stubNetwork(context);
  let answer = { status: 200, body: { text: '{"error":"no_wine_label"}' } };
  await context.route('**/claude', (route) => (JSON.parse(route.request().postData() || '{}').purpose === 'label_scan' ? route.fulfill({ status: answer.status, contentType: 'application/json', body: JSON.stringify(answer.body) }) : route.fallback()));
  const scan = () => page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
  const failed = page.getByTestId('scan-failed');
  await page.goto(`${BASE}/#home`); await page.goto(`${BASE}/#camera`);
  await scan();
  await expect(failed).toContainText('No label detected');
  await expect(page).toHaveURL(/#camera$/);
  await page.getByTestId('scan-retry').click();
  await expect(failed).toHaveCount(0); await expect(page.getByTestId('scan-mode-bottle')).toBeVisible();
  // An answer that isn't a label reading is the same thing; a limit says so in the Worker's words, never "check your connection".
  answer = { status: 200, body: { text: 'I cannot see a bottle.' } }; await scan(); await expect(failed).toContainText('No label detected'); await page.getByTestId('scan-retry').click();
  answer = { status: 429, body: { error: 'You have reached this week\'s limit.', code: 'fair_use' } }; await scan(); await expect(failed).toContainText('this week\'s limit'); await expect(page.getByTestId('scan-failed-search')).toHaveCount(0); await page.getByTestId('scan-retry').click();
  answer = { status: 200, body: { text: '{"error":"no_wine_label"}' } }; await scan();
  await page.getByTestId('scan-failed-search').click(); await expect(page).toHaveURL(/#search$/);
  await page.goBack(); await expect(page.getByTestId('scan-mode-bottle')).toBeVisible(); // Back is the camera again
});

const CHAMPAGNE = {
  name: 'Test Brut Champagne', confidence: 'high', alternative: '', producer: 'Test Maison', vintage: null, region: 'Champagne', sub_region: '',
  country: 'France', type: 'sparkling', grapes: ['Chardonnay', 'Pinot Noir'], body: 0.5, tannins: null, acidity: 0.85, sweetness: 0.1, texture: null,
  effervescence: 0.8, abv: 12, tasting_notes: ['Brioche'], food_pairings: ['Oysters'], price_usd: 45, description: 'A test Champagne.',
};

test('Blind Call asks about the traits the wine shows (bubbles, not texture, for sparkling), only those the label gave', async ({ context, page }) => {
  await setup(context, page, { label: CHAMPAGNE });
  await page.setViewportSize({ width: 400, height: 860 });
  await page.goto(`${BASE}/?demo=1#camera`);
  await page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
  const root = page.locator('#root');
  await root.getByText('Learn more about this wine', { exact: true }).click();
  await expect(root).toContainText('1 / 9');
  for (let i = 0; i < 6; i++) await page.locator('#root div[style*="scaleX(-1)"]').click();
  await expect(root).toContainText('7 / 9');
  await root.getByText('Tasting it now? Play Blind Call').click();
  // Body, acidity and bubbles: a sparkling wine has no texture figure, so it's never asked.
  const sliders = root.getByRole('slider');
  // (The rating card behind it is already drawn, so its slider is in the page too.)
  expect((await sliders.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))).filter((n) => n !== 'Rating')).toEqual(['Body', 'Acidity', 'Bubbles']);
  const out = await page.evaluate((w) => ({
    sparkling: ScanFlow.compareAxes(w),
    red: ScanFlow.compareAxes({ type: 'red', body: 0.8, tannins: 0.7, acidity: 0.6 }),
    whiteNoTexture: ScanFlow.compareAxes({ type: 'white', body: 0.4, acidity: 0.8, texture: null }),
  }), CHAMPAGNE);
  expect(out).toEqual({ sparkling: ['body', 'acidity', 'effervescence'], red: ['body', 'tannins', 'acidity'], whiteNoTexture: ['body', 'acidity'] });
  // The call pre-fills the wine's own tasting, including the bubbles, which its Taste Profile shows.
  const tasted = await page.evaluate((w) => {
    ScanFlow.saveBlindResult(w, { accuracy: 0.8, amount: 20, guess: { body: 0.5, acidity: 0.85, effervescence: 0.4 } });
    return ScanFlow.tastedFromBlindCall(w);
  }, CHAMPAGNE);
  expect(tasted).toEqual({ body: 0, acidity: 0, effervescence: -1 });
  // An older call that guessed a texture the label never had doesn't count towards the palate.
  const palate = await page.evaluate((w) => {
    const all = WineHistory.getAll(); all.unshift({ ...w, rating: 0 }); WineHistory.save(all);
    ScanFlow.saveBlindResult(w, { accuracy: 0.5, amount: 10, guess: { body: 0.5, acidity: 0.85, texture: 0.9 } });
    const c = Palate.calls().find((x) => x.wine.name === w.name);
    return c && Object.keys(c.miss).sort();
  }, CHAMPAGNE);
  expect(palate).toEqual(['acidity', 'body']);
});

test('TasteMatch is a distribution: a spread, a personal bar just under their average, and a % that is the chance of clearing it', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const mk = (name, rating, body, grapes, extra = {}) => ({ name, type: 'white', rating, body, acidity: 0.7, texture: 0.3, grapes, region: 'Loire', ...extra });
    // Three whites scored 85, 87 and 92: their bar is 86 (average 88, less BAR_BELOW).
    const all = [mk('Chenin', 85, 0.55, ['Chenin Blanc']), mk('Sauvignon', 87, 0.4, ['Sauvignon Blanc']), mk('Viura', 92, 0.5, ['Viura'], { region: 'Rioja', buy_again: true })];
    const like92 = TasteMatch.assess({ name: 'Another Viura', type: 'white', body: 0.5, acidity: 0.7, texture: 0.3, grapes: ['Viura'], region: 'Rioja' }, all);
    const like87 = TasteMatch.assess({ name: 'Another Sauvignon', type: 'white', body: 0.4, acidity: 0.7, texture: 0.3, grapes: ['Sauvignon Blanc'] }, all);
    const unlike = TasteMatch.assess({ name: 'Oaked Chardonnay', type: 'white', body: 0.85, acidity: 0.4, texture: 0.9, grapes: ['Chardonnay'], region: 'Burgundy' }, all);
    const strict = Array.from({ length: 6 }, (_, i) => mk(`Strict ${i}`, 76 + i, 0.5, ['Chenin Blanc']));
    const generous = Array.from({ length: 6 }, (_, i) => mk(`Generous ${i}`, 93 + i, 0.5, ['Chenin Blanc']));
    return { bar: like92.bar, pcts: [like92.pct, like87.pct, unlike.pct], sds: [like92.sd, like87.sd, unlike.sd], verdicts: [like92.verdict, like87.verdict, unlike.verdict],
      expected: [like92.expected, like87.expected, unlike.expected], summary: like92.summary,
      strictBar: TasteMatch.bar(strict), generousBar: TasteMatch.bar(generous), phi: [TasteMatch._phi(0), TasteMatch._phi(1.96), TasteMatch._phi(-1)].map((x) => Math.round(x * 1000) / 1000) };
  });
  expect(out.bar).toBe(86);
  expect(out.phi).toEqual([0.5, 0.975, 0.159]);
  // Like the 92 they'd buy again: near-certain and up with their best; like the 87: a good bet, not
  // a favourite; nothing like anything they've scored: the widest spread.
  expect(out.pcts[0]).toBeGreaterThanOrEqual(90);
  expect(out.verdicts[0]).toBe('hit');
  expect(out.pcts[0]).toBeGreaterThan(out.pcts[1]);
  expect(out.verdicts[1]).toBe('good');
  expect(out.sds[2]).toBeGreaterThan(out.sds[0]);
  expect(out.sds[2]).toBeGreaterThan(out.sds[1]);
  expect(out.pcts[2]).toBeLessThan(out.pcts[0]);
  expect(out.summary).toMatch(/^Based on the 3 whites you've rated, there's a \d+% chance you'd rate it 86 or better; most likely about \d+, (Outstanding|Very good)\.$/);
  // The bar follows how they score, within limits.
  expect(out.strictBar).toBe(82);
  expect(out.generousBar).toBe(90);
});

test('the Learn more cards never say what Claude does not know: a hedged card drops to its fallback and checked facts', async ({ context, page }) => {
  await stubNetwork(context);
  await page.goto(`${BASE}/?demo=1#home`);
  const d = await page.evaluate(() => WineDeep.clean({
    house: { line: "Château La Tessonnière is a Médoc estate, and I can't confirm details of its history, so I'll stick to what a Médoc château typically offers.",
      more: "I don't have verified details on this estate's founding, size or flagship bottling, so I won't invent a story." },
    made: { line: 'Aged in French oak for a year before bottling.', more: 'Merlot leads the blend, with Cabernet Sauvignon for structure.' },
    year: { line: "I'm not sure how the year went here.", more: 'Drinking well now, with a few years ahead.', rating: 'Good' },
    region: { line: 'Gravel soils near the estuary.', more: "Details on the exact commune can't be confirmed." },
  }));
  expect(d.house).toBeNull();
  expect(d.made.line).toMatch(/French oak/);
  expect(d.year.line).toBe('Drinking well now, with a few years ahead.');
  expect(d.region.line).toMatch(/Gravel/);
  expect(d.region.more).toBeUndefined();
  // Ordinary wine words that look like the hedges stay.
  expect(await page.evaluate(() => WineDeep.HEDGE.test('An inventive, unoaked style from the Médoc.'))).toBe(false);
  // A null house is a valid answer, and the prompt asks for one rather than a guess.
  expect(await page.evaluate(() => !!WineDeep.parse('{"house":null,"made":{"line":"x"}}'))).toBe(true);
  expect(await page.evaluate(() => WineDeep.prompt({ name: 'X', type: 'red', region: 'Médoc', country: 'France' }, null))).toMatch(/never in the first person/);
});

test('a scanned new grape says its quiz is open, and never sells Pro to someone who has it', async ({ context, page }) => {
  // The grape opens before the XP is awarded, since the "New grape" card is written with the award.
  const label = { ...PRIORAT, name: 'Papale Test', grapes: ['Primitivo'], region: 'Puglia', country: 'Italy', grapes_basis: 'label' };
  await setup(context, page, { label, seed: { vinterest_onboarded: '1' } });
  await page.goto(`${BASE}/?demo=1#camera`);
  await page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.locator('#root')).toContainText('Papale Test');
  expect(await page.evaluate(() => GrapeUnlocks.isUnlocked('Primitivo'))).toBe(true);
  await page.evaluate(() => { location.hash = '#home'; });
  const card = page.getByTestId('moment-card').filter({ hasText: 'Primitivo' });
  await expect(card).toContainText('Its quiz is open on Learn');
  await expect(card).not.toContainText('Pro');
  // A grape that stays closed for a Pro user (only guessed for the wine) is never a paywall.
  const out = await page.evaluate(() => { Entitlement.isPro = () => true; return XPSystem.present([{ grape: 'Nebbiolo', amount: 15, label: 'New grape: Nebbiolo', bonus: true }]).moments[0]; });
  expect(out.body).not.toMatch(/Pro/); expect(out.action).toBeNull();
});

// A bottle they've already rated is shown by that rating, not by the match: the match leaves the
// bottle itself out (what their other wines predict), which read "Could go either way" for a 100.
test('a bottle they rated shows their rating, on a list (sorted first) and on its result, with the prediction as a note', async ({ context, page }) => {
  await setup(context, page, { seed: { vinterest_pro: '1' } });
  await page.goto(`${BASE}/?demo=1#home`);
  const top = await page.evaluate(() => WineHistory.getAll().filter((w) => w.type === 'red' && w.rating >= 96)[0]);
  expect(top).toBeTruthy();
  const list = { wines: [
    { n: 'Rioja Test Reserva', t: 'red', r: 'Rioja', c: 'Spain', v: 2019, p: '48', g: 'Tempranillo', s: '766' },
    { n: top.name, pr: top.producer || '', t: 'red', r: top.region, c: top.country, v: top.vintage, p: '92', g: (top.grapes || [])[0] || '', s: '877' },
  ] };
  await context.unrouteAll({ behavior: 'ignoreErrors' });
  await setup(context, page, { list, seed: { vinterest_pro: '1' } });
  await page.goto(`${BASE}/?demo=1#camera`);
  await page.getByTestId('scan-mode-list').click();
  await page.getByTestId('scan-file').setInputFiles({ name: 'list.png', mimeType: 'image/png', buffer: PNG });
  const root = page.locator('#root');
  await expect(page.getByTestId('list-rated')).toHaveText(`You rated ${top.rating}`);
  // By match, their own 96+ comes first, whatever the leave-one-out % would say.
  await root.getByRole('tab', { name: 'Best match' }).click();
  const ratedBox = await page.getByTestId('list-rated').boundingBox();
  const otherBox = await root.getByText('Rioja Test Reserva').boundingBox();
  expect(ratedBox.y).toBeLessThan(otherBox.y);
  // Opened, the ring is their rating and the prediction is a note.
  await page.getByTestId('list-rated').click();
  await expect(page.getByTestId('rated-ring').first()).toContainText(String(top.rating));
  await expect(page.getByTestId('rated-line').first()).toContainText(`You rated it ${top.rating} · we'd have expected about`);
  await expect(root).not.toContainText('Could go either way');
});

// A bottle rated long ago can be marked to buy again from its own page, and taken off again.
test('a rated wine\'s own page has Buy again; an unrated one doesn\'t', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#home`);
  const open = async (rating) => { await page.evaluate((r) => { const w = { name: 'Old Friend ' + r, type: 'red', vintage: 2018, region: 'Rioja', country: 'Spain', grapes: ['Tempranillo'], rating: r, body: 0.7, tannins: 0.6, acidity: 0.6 };
    WineHistory.save([w, ...WineHistory.getAll()]); sessionStorage.setItem('vinterest_scan_result', JSON.stringify({ wine: w, existingRating: r })); }, rating); await page.goto(`${BASE}/?demo=1#home`); await page.goto(`${BASE}/?demo=1#detail`); };
  const marked = () => page.evaluate(() => WineHistory.getAll().find((w) => w.name === 'Old Friend 93').buy_again);
  await open(93);
  const b = page.getByTestId('buy-again');
  await b.click();
  await expect(b).toContainText('On your Buy again list');
  expect(await marked()).toBe(true);
  await b.click();
  await expect(b).toContainText("I'd buy this again");
  expect(await marked()).toBe(false);
  // Beside it, in the match's column, the cellar: a tap adds one, then it counts.
  const cellar = page.getByTestId('wine-cellar'), [bb, cb] = [await b.boundingBox(), await cellar.boundingBox()];
  expect(Math.abs(bb.y - cb.y)).toBeLessThan(2);
  expect(Math.abs(bb.width - cb.width)).toBeLessThan(2);
  await cellar.click();
  await expect(cellar.getByLabel('1 in your cellar')).toBeVisible();
  await open(0);
  await expect(page.locator('#root')).toContainText('Old Friend 0');
  await expect(b).toHaveCount(0);
});

test('one wine, one match: a list, a rescan of it and the bottle\'s own label agree, whatever each guessed', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const rose = (name, rating, body, acidity, grape = 'Grenache', region = 'Provence') => ({ name, producer: name.split(' ')[0], type: 'rosé', vintage: 2023, region, country: 'France', grapes: [grape], body, acidity, sweetness: 0.08, rating });
    WineHistory.save([rose('Alba Rosé', 94, 0.35, 0.5), rose('Bastide Rosé', 96, 0.35, 0.6), rose('Corail Rosé', 89, 0.35, 0.65), rose('Dune Rosé', 92, 0.25, 0.87), rose('Ember Rosé', 80, 0.45, 0.65, 'Sangiovese', 'Umbria')]);
    const all = () => WineHistory.getAll(), pct = (w) => TasteMatch.assess(w, all()).pct;
    const entry = { name: 'Hancock & Hancock Grenache Rosé', type: 'rosé', region: 'SA', country: 'Australia', grape: 'Grenache', style: '30401', vintage: null };
    const label = { name: 'Hancock Rosé', producer: 'Hancock & Hancock', type: 'rosé', region: 'McLaren Vale', country: 'Australia', grapes: ['Grenache'], grapes_basis: 'typical', body: 0.35, acidity: 0.6, sweetness: 0.1, vintage: null };
    const raw = [pct(TasteMatch.fromListEntry(entry)), pct(label)];
    const list = WineReadings.settle([TasteMatch.fromListEntry(entry)], 'list')[0].wine;
    const again = WineReadings.settle([TasteMatch.fromListEntry({ ...entry, style: '50701' })], 'list')[0].wine;
    const scan = ScanFlow.resolve(label, 'label');
    const got = [pct(list), pct(again), pct(scan.wine)];
    WineHistory.track(scan.wine);
    const later = WineReadings.settle([TasteMatch.fromListEntry({ ...entry, style: '60801' })], 'list')[0];
    const saved = pct(WineHistory.find(label));
    // The label first, then the list: the list takes the label's.
    const other = { ...label, name: 'Coral Bay', producer: 'Coral Bay' };
    const first = ScanFlow.resolve(other, 'label').wine;
    const then = WineReadings.settle([TasteMatch.fromListEntry({ ...entry, name: 'Coral Bay Rosé' })], 'list')[0].wine;
    // Two plain "Chardonnay" lines are never taken for one wine.
    const plain = WineReadings.settle([{ name: 'Chardonnay', type: 'white', region: 'Adelaide Hills', grapes: ['Chardonnay'], body: 0.3 }, { name: 'Chardonnay', type: 'white', region: 'Adelaide Hills', grapes: ['Chardonnay'], body: 0.8 }], 'list').map((x) => x.wine.body);
    return { raw, got, later: pct(later.wine), existing: !!later.existing, saved, region: scan.wine.region, was: TasteMatch.moved(TasteMatch.assess(scan.wine, all()), scan.wine, scan.was, all()), pair: [pct(first), pct(then)], plain };
  });
  expect(out.raw[0]).not.toBe(out.raw[1]);          // what each reading alone would have said
  expect(new Set([...out.got, out.later, out.saved]).size).toBe(1);
  expect(out.existing).toBe(true);
  expect(out.region).toBe('McLaren Vale');           // the label's fact is kept…
  expect(out.was).toBe(null);                        // …and nothing moved, so nothing is said
  expect(out.pair[0]).toBe(out.pair[1]);
  expect(out.plain).toEqual([0.3, 0.8]);
});

test('when the label corrects what a list said, the match may move, and the screen says why', async ({ context, page }) => {
  await setup(context, page);
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const red = (name, rating, grape) => ({ name, producer: name.split(' ')[0], type: 'red', vintage: 2020, region: 'Rioja', country: 'Spain', grapes: [grape], body: 0.7, tannins: 0.6, acidity: 0.6, sweetness: 0.05, rating });
    WineHistory.save([red('Alba One', 95, 'Tempranillo'), red('Bosque Two', 94, 'Tempranillo'), red('Cima Three', 96, 'Tempranillo'), red('Duna Four', 74, 'Syrah'), red('Eco Five', 72, 'Syrah')]);
    WineReadings.settle([TasteMatch.fromListEntry({ name: 'Pasaje Tinto', type: 'red', region: '', country: 'Spain', grape: 'Tempranillo', style: '76601' })], 'list');
    const r = ScanFlow.resolve({ name: 'Pasaje Tinto', producer: 'Pasaje', type: 'red', region: '', country: 'Spain', grapes: ['Syrah'], grapes_basis: 'label', body: 0.7, tannins: 0.6, acidity: 0.6, sweetness: 0.05 }, 'label');
    const all = WineHistory.getAll(), m = TasteMatch.assess(r.wine, all);
    return { grapes: r.wine.grapes, pct: m.pct, moved: TasteMatch.moved(m, r.wine, r.was, all) };
  });
  expect(out.grapes).toEqual(['Syrah']);
  expect(out.moved).toMatch(/^\d+% before we'd read the label\. Now we know it's Syrah/);
});

test('a wine list prices only its best five matches, the rest on a tap, up to a limit', async ({ context, page }) => {
  const claudeRequests = [];
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_wineDNA_unlock_seen: '1' });
  await stubNetwork(context, { claudeRequests, claudeText: (b) => b.purpose === 'price' ? JSON.stringify({ low: 10, mid: 20, high: 30, currency: 'GBP', tier: 'everyday', note: 'Test.' }) : '' });
  await page.goto(`${BASE}/?demo=1#home`);
  await page.evaluate(() => {
    Handoff.wineList.set({ demo: false, currency: 'GBP', wines: Array.from({ length: 20 }, (_, i) => ({ name: `Bodega Prueba${i} Tinto`, type: 'red', region: 'Rioja', country: 'Spain', vintage: 2019, price: '50', grape: 'Tempranillo', style: '76601' })) });
    location.hash = '#winelist';
  });
  const prices = () => claudeRequests.filter((r) => r.purpose === 'price').length;
  await expect(page.getByTestId('list-row')).toHaveCount(20);
  await expect(page.getByText('2.5× the shop price')).toHaveCount(5);
  await page.waitForTimeout(500);
  expect(prices()).toBe(5);
  const check = page.getByTestId('list-check-price');
  await expect(check).toHaveCount(15);
  await check.first().click();
  await expect(page.getByText('2.5× the shop price')).toHaveCount(6);
  await expect(page.getByTestId('list-row')).toHaveCount(20); // the tap checked the price, it didn't open the wine
  expect(prices()).toBe(6);
  for (let n = 7; n <= 15; n++) { await check.first().click(); await expect(page.getByText('2.5× the shop price')).toHaveCount(n); }
  await expect(check).toHaveCount(0); // ten taps used
  expect(prices()).toBe(15);
});

test('a place the label reader could not name is left blank, never "Unknown"', async ({ context, page }) => {
  await stubNetwork(context);
  await page.goto('http://localhost:4173/?demo=1#home');
  await page.waitForFunction(() => typeof WineDNA !== 'undefined');
  const r = await page.evaluate(() => ['Unknown', 'unknown region', 'Not stated on the label', 'N/A', 'Not Your Mother\'s Winery', 'None Such Cellars', 'Spain'].map((v) => WineDNA.cleanWine({ name: 'Fat & Sassy', country: v }).country));
  expect(r).toEqual(['', '', '', '', "Not Your Mother's Winery", 'None Such Cellars', 'Spain']);
});
