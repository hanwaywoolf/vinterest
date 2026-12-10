// Search by name: a bottle known by its name, with no label to hand. One wine_search call, a
// pick, a year (or none), then the scan result as source 'search': nothing saved until rated or
// saved for later, no scan XP, and "We couldn't find that wine" when nothing matches.
const { test, expect } = require('@playwright/test');
const { stubNetwork, makeDeterministic, seedLocalStorage } = require('./helpers');

const BASE = 'http://localhost:4173';
const TIGNANELLO = { name: 'Tignanello', producer: 'Antinori', region: 'Toscana', sub_region: '', country: 'Italy', type: 'red',
  grapes: ['Sangiovese', 'Cabernet Sauvignon', 'Cabernet Franc'], blend: true, grapes_basis: 'known', grape_shares: null,
  body: 0.8, tannins: 0.75, acidity: 0.65, sweetness: 0.05, texture: null, effervescence: null, abv: 14,
  tasting_notes: ['Cherry', 'Cedar'], food_pairings: ['Steak'], price_usd: 140, description: 'A Super Tuscan.', vintage: 0, confidence: 'high' };

async function setup(context, page, results, requests = []) {
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_wineDNA_unlock_seen: '1' });
  await stubNetwork(context, { claudeRequests: requests,
    claudeText: (body) => (body.purpose === 'wine_search' ? JSON.stringify({ results }) : '') });
}

test('a name search opens the wine on its result, unsaved, with its story a tap away', async ({ context, page }) => {
  const requests = [];
  await setup(context, page, [TIGNANELLO], requests);
  await page.goto(`${BASE}/?demo=1#home`);
  const before = await page.evaluate(() => ({ n: WineHistory.getAll().length, xp: XPSystem.get().total }));
  await page.goto(`${BASE}/?demo=1#camera`);
  await page.getByTestId('search-by-name').click();
  await page.getByTestId('wine-search-input').fill('Tignanello 2019');
  await page.getByTestId('wine-search-go').click();
  await expect(page.getByTestId('wine-search-result')).toHaveCount(1);
  expect(requests.filter((r) => r.purpose === 'wine_search')).toHaveLength(1);
  await page.getByTestId('wine-search-result').click();
  // The typed year comes first.
  await expect(page.getByTestId('wine-search-yr').first()).toHaveText('2019');
  await page.getByTestId('wine-search-yr').first().click();
  await expect(page).toHaveURL(/#identified/);
  await expect(page.getByText('See its story')).toBeVisible();
  const after = await page.evaluate(() => ({ n: WineHistory.getAll().length, xp: XPSystem.get().total }));
  expect(after).toEqual(before);
});

test('nothing found says so and invents nothing', async ({ context, page }) => {
  await setup(context, page, []);
  await page.goto(`${BASE}/?demo=1#search`);
  await page.getByTestId('wine-search-input').fill('Chateau Nowhere');
  await page.getByTestId('wine-search-go').click();
  await expect(page.getByTestId('wine-search-none')).toContainText("We couldn't find that wine");
  await expect(page.getByTestId('wine-search-result')).toHaveCount(0);
});

test('skipping the year opens the wine without one', async ({ context, page }) => {
  await setup(context, page, [TIGNANELLO]);
  await page.goto(`${BASE}/?demo=1#search`);
  await page.getByTestId('wine-search-input').fill('Tignanello');
  await page.getByTestId('wine-search-go').click();
  await page.getByTestId('wine-search-result').click();
  await page.getByTestId('wine-search-noyear').click();
  await expect(page).toHaveURL(/#identified/);
  const v = await page.evaluate(() => Handoff.scanResult.get());
  expect(v.source).toBe('search');
  expect(v.wine.vintage).toBe(0);
});

test('"See its story" plays the scan story for a searched wine', async ({ context, page }) => {
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_wineDNA_unlock_seen: '1' });
  await stubNetwork(context, { reveal: 'real', claudeText: (b) => (b.purpose === 'wine_search' ? JSON.stringify({ results: [TIGNANELLO] }) : '') });
  await page.goto(`${BASE}/?demo=1#search`);
  await page.getByTestId('wine-search-input').fill('Tignanello');
  await page.getByTestId('wine-search-go').click();
  await page.getByTestId('wine-search-result').click();
  await page.getByTestId('wine-search-noyear').click();
  // A search never opens on the story by itself: the result comes first.
  await expect(page.getByText('See its story')).toBeVisible();
  await expect(page.getByTestId('reveal-scene')).toHaveCount(0);
  await page.getByText('See its story').click();
  await expect(page.getByTestId('reveal-scene').first()).toBeVisible();
});

// A yearless bottle saved earlier isn't every year of it: a searched year is only ever the saved
// bottle of that same year, and rating it keeps both ratings.
test('a searched year is not "already rated" because of a yearless bottle of the same wine', async ({ context, page }) => {
  const OLD = { ...TIGNANELLO, vintage: 0, rating: 94, scan_intent: 'tasted', times_consumed: 1, scanned_at: '2026-10-01T10:00:00.000Z' };
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_wineDNA_unlock_seen: '1', vinterest_onboarded: '1', vinterest_wines: JSON.stringify([OLD]) });
  await stubNetwork(context, { claudeText: (b) => (b.purpose === 'wine_search' ? JSON.stringify({ results: [TIGNANELLO] }) : '') });
  await page.goto(`${BASE}/#search`);
  await page.getByTestId('wine-search-input').fill('Tignanello 2019');
  await page.getByTestId('wine-search-go').click();
  await page.getByTestId('wine-search-result').click();
  await page.getByTestId('wine-search-yr').first().click();
  await expect(page).toHaveURL(/#identified/);
  const before = await page.evaluate(() => ({ rated: TasteMatch.ratedOf(Handoff.scanResult.get().wine), found: !!WineHistory.find(Handoff.scanResult.get().wine) }));
  expect(before).toEqual({ rated: 0, found: false });
  // Rated at 90, it's its own bottle; the yearless 94 stays as it was.
  await page.evaluate(() => WineHistory.add(Handoff.scanResult.get().wine, 90));
  const after = await page.evaluate(() => WineHistory.getAll().filter((w) => /Tignanello/.test(w.name)).map((w) => [String(w.vintage || 0), w.rating, 'exact_year' in w]).sort());
  expect(after).toEqual([['0', 94, false], ['2019', 90, false]]);
});

// Saved for later, a searched year stays its own bottle too: the yearless 94 isn't folded into it.
test('a searched year saved for later keeps the yearless bottle apart', async ({ context, page }) => {
  const OLD = { ...TIGNANELLO, vintage: 0, rating: 94, scan_intent: 'tasted', times_consumed: 1, scanned_at: '2026-10-01T10:00:00.000Z' };
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_wineDNA_unlock_seen: '1', vinterest_onboarded: '1', vinterest_wines: JSON.stringify([OLD]) });
  await stubNetwork(context, { claudeText: (b) => (b.purpose === 'wine_search' ? JSON.stringify({ results: [TIGNANELLO] }) : '') });
  await page.goto(`${BASE}/#search`);
  await page.getByTestId('wine-search-input').fill('Tignanello 2019');
  await page.getByTestId('wine-search-go').click();
  await page.getByTestId('wine-search-result').click();
  await page.getByTestId('wine-search-yr').first().click();
  await expect(page).toHaveURL(/#identified/);
  await page.evaluate(() => { const w = Handoff.scanResult.get().wine; WineHistory.track(w); const e = WineHistory.find(w); WineHistory.setScanIntent(e.name, e.vintage, 'checking'); });
  const after = await page.evaluate(() => WineHistory.getAll().filter((w) => /Tignanello/.test(w.name)).map((w) => [String(w.vintage || 0), w.rating, w.scan_intent]).sort());
  expect(after).toEqual([['0', 94, 'tasted'], ['2019', 0, 'checking']]);
});
