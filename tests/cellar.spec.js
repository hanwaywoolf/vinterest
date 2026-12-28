// The cellar: bottles at home, how many of each and when to open them (pwa-cellar.js, pwa-cellar.jsx).
const { test, expect } = require('@playwright/test');
const { stubNetwork, makeDeterministic, seedLocalStorage, collectErrors } = require('./helpers');
const BASE = 'http://localhost:4173';

async function setup(context, page, { pro = true } = {}) {
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_wineDNA_unlock_seen: '1', ...(pro ? { vinterest_pro: '1' } : {}) });
  await stubNetwork(context);
  await page.goto(`${BASE}/?demo=1#home`);
  await page.waitForFunction(() => typeof Cellar !== 'undefined');
}

test('counting, the merge, and what the cellar changes about a wine', async ({ context, page }) => {
  await setup(context, page);
  const r = await page.evaluate(() => {
    const mk = (name, o) => ({ name, producer: 'Cellar Test', type: 'red', region: 'Rioja', country: 'Spain', vintage: 2019, rating: 0, times_consumed: 1, scanned_at: '2026-05-02T10:00:00Z', last_scanned: '2026-05-02T10:00:00Z', ...o });
    WineHistory.save([mk('Alpha Kept', { scan_intent: 'checking' }), mk('Beta Loved', { rating: 95 })]);
    const [a, b] = WineHistory.getAll(), out = {};
    Cellar.set(a, 2); Cellar.set(b, 1);
    const a1 = WineHistory.find(a);
    out.bought = a1.bought; out.unopened = Cellar.unopened(a1); out.bottles = Cellar.bottles();
    out.asked = WineHistory.pending().toScore.map((w) => w.name); // corked: not asked for a rating
    const o = Cellar.open(a), a2 = WineHistory.find(a);
    out.left = Cellar.n(a2); out.times = a2.times_consumed; out.askedAfter = WineHistory.pending().toScore.map((w) => w.name);
    Cellar.undo(a, o.undo); out.undone = [Cellar.n(WineHistory.find(a)), Cellar.unopened(WineHistory.find(a))];
    Cellar.open(b); out.loved = [Cellar.n(WineHistory.find(b)), WineHistory.find(b).times_consumed];
    // Two phones: the count changed last is kept, whichever is higher.
    out.merge = [WineHistory._merge({ name: 'x', cellar: { n: 3, at: 1 } }, { name: 'x', cellar: { n: 0, at: 2 } }).cellar.n, WineHistory._merge({ name: 'x', cellar: { n: 1, at: 5 } }, { name: 'x', cellar: { n: 6, at: 2 } }).cellar.n];
    return out;
  });
  expect(r).toEqual({ bought: true, unopened: true, bottles: 3, asked: [], left: 1, times: 1, askedAfter: ['Alpha Kept'], undone: [2, true], loved: [0, 2], merge: [0, 1] });
});

test('the free plan keeps three wines; what is in stays usable, and Pro holds them all', async ({ context, page }) => {
  await setup(context, page, { pro: false });
  await page.goto(`${BASE}/?demo=1#cellar`);
  await expect(page.getByTestId('cellar-empty')).toContainText('Free holds 3 wines');
  await page.getByText('Add bottles', { exact: true }).click();
  const picks = page.getByTestId('cellar-pick'), plus = (i) => picks.nth(i).getByLabel('One more in your cellar');
  for (const i of [0, 1, 2]) await plus(i).click();
  await plus(0).click(); // another of one that's in is always fine
  await plus(3).click();
  const sheet = page.locator('[data-sheet="pro"]');
  await expect(sheet).toContainText('Your whole cellar');
  await sheet.getByText('Maybe later').click();
  expect(await page.evaluate(() => [Cellar.list().length, Cellar.bottles()])).toEqual([3, 4]);
  await page.getByText('Done', { exact: true }).click();
  await expect(page.getByTestId('cellar-row')).toHaveCount(3);
  await expect(page.getByTestId('cellar-glance')).toContainText(/4\s*bottles/);
});

test('the screen: tonight, the groups by window, opening one and undo', async ({ context, page }) => {
  const errors = collectErrors(page);
  await setup(context, page);
  await page.evaluate((Y) => {
    const mk = (name, type, back, rating, extra) => ({ name, producer: name, type, region: 'Rioja', country: 'Spain', vintage: back == null ? 0 : Y - back, rating, times_consumed: 1, scanned_at: '2026-05-02T10:00:00Z', last_scanned: '2026-05-02T10:00:00Z', body: 0.8, tannins: 0.7, acidity: 0.6, ...extra });
    // A full red (body .8, tannins .7): best from 4 to 14 years old.
    const list = [mk('Young Oak', 'red', 1, 97), mk('Ready Stone', 'red', 7, 90), mk('Fading Elm', 'red', 13, 91), mk('Ancient Yew', 'red', 25, 96), mk('Plain Birch', 'sparkling', null, 85)];
    WineHistory.save(list); list.forEach((w) => Cellar.set(w, 2));
  }, await page.evaluate(() => new Date().getFullYear()));
  await page.goto(`${BASE}/?demo=1#mywines`);
  await expect(page.getByTestId('cellar-link')).toContainText('10 bottles · 2 to open soon');
  await page.getByTestId('cellar-link').click();
  expect(await page.getByTestId('cellar-group').evaluateAll((els) => els.map((e) => e.dataset.group))).toEqual(['soon', 'ready', 'any', 'keep', 'past']);
  const tonight = page.getByTestId('cellar-tonight');
  await expect(tonight).toContainText('Fading Elm'); // ahead of a similar one with time to spare; never the young 97
  await expect(tonight).toContainText('You rated it 91, and its best years run out next year.');
  await tonight.getByText('Open it').click();
  await expect(page.getByTestId('cellar-undo')).toContainText('1 left');
  await page.getByTestId('cellar-undo').getByText('Undo').click();
  await expect(page.locator('[data-group="soon"]').getByTestId('cellar-n')).toHaveText('2 bottles');
  // Vinny knows the rack, and the bell says what to open before its best years pass.
  expect(await page.evaluate(() => Vinny.profile())).toContain('Bottles they have at home now');
  expect(errors).toEqual([]);
});

test('a bottle opened for the first time goes to its rating; its count is on its own page', async ({ context, page }) => {
  await setup(context, page);
  await page.evaluate(() => { const w = { name: 'Never Tried', producer: 'Test', type: 'white', region: 'Chablis', country: 'France', vintage: new Date().getFullYear() - 2, rating: 0, times_consumed: 1, scanned_at: '2026-05-02T10:00:00Z', last_scanned: '2026-05-02T10:00:00Z' };
    WineHistory.save([w, ...WineHistory.getAll()]); Cellar.set(w, 1); Handoff.openWine({ demo: false, wine: w }); });
  await page.goto(`${BASE}/?demo=1#detail`);
  const card = page.getByTestId('wine-cellar');
  await expect(card.getByLabel('1 in your cellar')).toBeVisible();
  await card.getByLabel('One more in your cellar').click();
  await expect(card.getByLabel('2 in your cellar')).toBeVisible();
  await card.getByText('See your cellar').click();
  await page.getByLabel(/^Open one Never Tried/).click();
  await expect(page).toHaveURL(/#identified/);
  await expect(page.getByRole('slider', { name: 'Rating' }).first()).toBeVisible();
  expect(await page.evaluate(() => { const w = WineHistory.getAll().find((x) => x.name === 'Never Tried'); return [Cellar.n(w), Cellar.unopened(w)]; })).toEqual([1, false]);
});

test('the bell: a bottle that reached its best years since it went in, and what to open this year', async ({ context, page }) => {
  await setup(context, page);
  const n = await page.evaluate(() => {
    const now = Date.now(), y = new Date(now).getFullYear(), day = 864e5;
    const mk = (name, v, since) => ({ name, producer: name, type: 'red', vintage: v, rating: 0, body: 0.8, tannins: 0.7, scanned_at: '2024-05-02T10:00:00Z', cellar: { n: 1, at: since, since } });
    return Cellar.notices([mk('Reached', y - 4, now - 500 * day), mk('Already', y - 4, now), mk('Ending', y - 14, now - 60 * day), mk('Just In', y - 14, now)], now).map((x) => [x.title, x.link.screen]);
  });
  const y = await page.evaluate(() => new Date().getFullYear());
  expect(n).toEqual([[`Your Reached ${y - 4} is ready`, 'cellar'], [`Open your Ending ${y - 14} this year`, 'cellar']]);
});

test('with dinner: the bottle at home that goes, why, and what to look for when nothing does', async ({ context, page }) => {
  await setup(context, page);
  await page.evaluate(() => {
    const y = new Date().getFullYear(), mk = (name, type, grape, back, rating, o) => ({ name, producer: name, type, region: 'Test', country: 'France', grapes: [grape], vintage: y - back, rating, times_consumed: 1, scanned_at: '2026-05-02T10:00:00Z', last_scanned: '2026-05-02T10:00:00Z', sweetness: 0.05, ...o });
    const list = [mk('Big Cab', 'red', 'Cabernet Sauvignon', 7, 92, { body: 0.95, tannins: 0.9, acidity: 0.5 }), mk('Crisp Chablis', 'white', 'Chardonnay', 3, 90, { body: 0.3, acidity: 0.9, texture: 0.5 }), mk('Soft Gamay', 'red', 'Gamay', 3, 88, { body: 0.3, tannins: 0.1, acidity: 0.75 })];
    WineHistory.save(list); list.forEach((w) => Cellar.set(w, 1));
  });
  await page.goto(`${BASE}/?demo=1#cellar`);
  const box = page.getByTestId('cellar-dinner'), out = page.getByTestId('dinner-result');
  await box.getByText('Steak', { exact: true }).click();
  await expect(page.getByTestId('dinner-pick').first()).toContainText('Big Cab');
  await expect(page.getByTestId('dinner-pick').first()).toContainText('Tannin, the drying grip in it, softens against beef.');
  await box.getByLabel('What are you eating?').fill('grilled sea bass');
  await box.getByText('Find', { exact: true }).click();
  await expect(page.getByTestId('dinner-pick').first()).toContainText('Crisp Chablis');
  await expect(out).not.toContainText('Big Cab');
  // Only passable, and said to be; a second bottle for the same reason doesn't repeat it.
  const c = await page.evaluate(() => { const y = new Date().getFullYear(), mk = (name) => ({ name, producer: name, type: 'red', grapes: ['Tempranillo'], vintage: y - 7, rating: 90, body: 0.6, tannins: 0.5, acidity: 0.5, cellar: { n: 1, at: 1 } }); const l = [mk('Rio Uno'), mk('Rio Dos')], s = Cellar.pairWith('Salmon', l, l), b = Cellar.pairWith('Steak', l, l); return { close: s.close, buy: s.buy, same: s.picks[0].say === s.picks[1].say, steak: b.close }; });
  expect(c).toEqual({ close: true, buy: ['a Pinot Noir', 'a white Burgundy'], same: true, steak: false });
  await box.getByText('Chocolate dessert', { exact: true }).click();
  await expect(out).toContainText('Nothing in your cellar is a natural match. Look for a tawny port');
  await box.getByLabel('What are you eating?').fill('zzz'); await page.keyboard.press('Enter');
  await expect(out).toContainText("We don't know that dish");
  await box.getByText('Steak', { exact: true }).click();
  await out.getByText('Open it').click();
  await expect(page.getByTestId('cellar-undo')).toContainText('That was the last one');
});

test('dishes as people name them at home are read as the right food', async ({ context, page }) => {
  await setup(context, page);
  const lead = { steak: 'beef', 'spaghetti bolognese': 'pasta', chili: 'beef', 'chili con carne': 'beef', 'chicken stir fry': 'poultry', 'butter chicken': 'poultry', curry: 'poultry', 'fish and chips': 'fish', 'fish tacos': 'fish', tacos: 'pork', "shepherd's pie": 'lamb', ribs: 'pork', 'pot roast': 'beef', 'mac and cheese': 'cheese', 'cheese board': 'cheese', pizza: 'pasta', 'mushroom risotto': 'mushroom', 'apple pie': 'dessert', 'chocolate cake': 'dessert', sushi: 'raw', 'beef stew': 'beef', 'chicken pot pie': 'poultry', 'thanksgiving dinner': 'poultry', 'lentil soup': 'veg' };
  const r = await page.evaluate((names) => { const o = {}; names.forEach((n) => { const d = Cellar.dish(n); o[n] = d && FoodPair.dish(d).lead; }); return { o, fried: FoodPair.dish(Cellar.dish('chicken stir fry')).fried, every: Cellar.DISHES.map((d) => [d, !!Cellar.dish(d) && Cellar.look(Cellar.dish(d)).length > 0]).filter((x) => !x[1]) , looks: Object.fromEntries([...Cellar.DISHES, ...names].map((d) => [d, Cellar.look(Cellar.dish(d) || { name: d }).join(' / ')])) }; }, Object.keys(lead));
  if (process.env.SHOW) console.log(r.looks);
  expect(r.o).toEqual(lead);
  expect(r.looks).toMatchObject({ Curry: expect.stringMatching(/^an off-dry Riesling/), chili: expect.stringMatching(/Malbec|Chianti/), Salmon: expect.stringContaining('Pinot Noir'), Steak: expect.stringMatching(/^a Cabernet/) });
  expect(r.fried).toBe(false);
  expect(r.every).toEqual([]);
});
