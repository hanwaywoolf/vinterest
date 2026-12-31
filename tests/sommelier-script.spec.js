// The sommelier script lives in WineDNA (Home links to it), generated once, with a budget computed from
// the scanned wines' prices rather than invented by the model.
const { test, expect } = require('@playwright/test');
const { stubNetwork, makeDeterministic, seedLocalStorage, collectErrors } = require('./helpers');

const BASE = 'http://localhost:4173';

test('Home links to the red script in WineDNA, with the budget from their own prices', async ({ context, page }) => {
  const claudeRequests = [];
  // The stub echoes whatever budget the prompt dictates, like a well-behaved model would.
  await stubNetwork(context, {
    claudeRequests,
    claudeText: (body) => {
      if (body.purpose !== 'sommelier_script') return '';
      const prompt = body.messages[0].content;
      // The script leaves a {{budget}} gap that the phone fills for a wine list or a shop.
      expect(prompt).not.toMatch(/£\d/);
      if (prompt.startsWith('Condense')) return '"Short: around {{budget}}."';
      return '"I love structured reds; I usually spend {{budget}}."';
    },
  });
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_wineDNA_unlock_seen: '1', vinterest_script_length: 'long' });
  const errors = collectErrors(page);

  await page.goto(`${BASE}/?demo=1#home`);
  const { list, shop } = await page.evaluate(() => {
    const reds = WineHistory.getAll().filter((w) => (w.type || '').toLowerCase() === 'red');
    return { list: SommelierScript.listBudget(reds, Regional.current()).text, shop: SommelierScript.budget(reds, Regional.current()) };
  });
  expect(shop).toMatch(/^£\d+–£\d+ GBP$/);
  expect(list).toMatch(/^£\d+–£\d+ GBP$/);
  await page.locator('#root').getByText('Your red sommelier script', { exact: true }).click();
  const dnaScript = page.locator('#root').getByText(/I love structured reds/);
  // A restaurant's wine list by default, the shop price a tap away, with the same words.
  await expect(dnaScript).toContainText(list);
  await expect(page.getByTestId('script-spend-note')).toContainText("at a restaurant's usual markup");
  await page.getByTestId('script-place').locator('[data-place="shop"]').click();
  await expect(page.locator('#root').getByText(/I love structured reds/)).toContainText(shop);
  await expect(page.getByTestId('script-spend-note')).toContainText('in shops');
  expect(await page.evaluate(() => Settings.scriptPlace())).toBe('shop');
  // Generated once and shared, not once per screen.
  expect(claudeRequests.filter((r) => r.purpose === 'sommelier_script' && !r.messages[0].content.startsWith('Condense') && /scanned these reds? wines/.test(r.messages[0].content))).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('the budget is the middle of the scanned prices, rounded outward', async ({ page }) => {
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const rc = { base: '$', code: 'USD' };
    const w = (p) => ({ price_usd: p });
    return {
      spread: SommelierScript.budget([w(12), w(22), w(28), w(35), w(90)], rc),
      one: SommelierScript.budget([w(30)], rc),
      none: SommelierScript.budget([{}, {}], rc),
      gbp: SommelierScript.budget([w(20), w(40)], { base: '£', code: 'GBP' }),
    };
  });
  expect(out.spread).toBe('$20–$35 USD');
  expect(out.one).toBe('around $30 USD');
  expect(out.none).toBeNull();
  expect(out.gbp).toBe('£15–£35 GBP');
});

// The bug: a first red scored 94 that cost £90 (label estimate £70), with "£12–£25" given at
// onboarding, produced a script saying £12–£25. Their own wine wins, at what they paid.
test('the budget comes from their own wines: price paid first, wines they disliked left out', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vinterest_prefs', JSON.stringify({ budget: 'mid' })));
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const rc = { base: '£', code: 'GBP' };
    const fx = USD_FX.GBP;
    const riojaAlta = { name: '904', rating: 94, price_usd: 70 / fx, price_paid: { amount: 90, code: 'GBP' } };
    return {
      first: SommelierScript.budget([riojaAlta], rc),
      disliked: SommelierScript.budget([riojaAlta, { rating: 66, price_usd: 10 / fx }], rc),
      shelfCheck: SommelierScript.budget([{ price_usd: 300 / fx, scan_intent: 'checking' }], rc),
      noPrices: SommelierScript.budget([{ rating: 90 }], rc),
    };
  });
  expect(out.first).toBe('around £90 GBP');
  expect(out.disliked).toBe('around £90 GBP');
  // A bottle only looked at on a shelf isn't their budget; with nothing priced, onboarding stands in.
  expect(out.shelfCheck).toBe('£12–£25 GBP');
  expect(out.noPrices).toBe('£12–£25 GBP');
});

test('once the Shop tab finds a shop price, WineDNA and the script budget use it, not the label guess', async ({ context, page }) => {
  await makeDeterministic(page);
  const posip = { name: 'Pošip Ograničeni Položaji', type: 'white', region: 'Srednja i Južna Dalmacija', country: 'Croatia', vintage: 0, rating: 95, price_usd: 18, scanned_at: '2026-09-01T12:00:00Z' };
  await seedLocalStorage(page, { vinterest_onboarded: '1', vinterest_age_ok: '1', vinterest_region: 'uk', vinterest_wines: JSON.stringify([posip]) });
  await stubNetwork(context, { claudeText: (b) => (b.purpose === 'price' ? JSON.stringify({ low: 18, mid: 22, high: 28, currency: 'GBP', tier: 'premium', note: 'n' }) : '') });
  await page.goto(`${BASE}/#home`);
  const out = await page.evaluate(async () => {
    const rc = Regional.current(), w = () => WineHistory.getAll()[0];
    const before = { price: Math.round(WineDNA.priceOf(w(), rc)), budget: SommelierScript.budget([w()], rc) };
    await fetchRetailEstimate(w(), rc);
    const after = { price: Math.round(WineDNA.priceOf(w(), rc)), budget: SommelierScript.budget([w()], rc), saved: w().shop_price };
    WineHistory.setTasting(w().name, w().vintage, { price_paid: { amount: 30, code: 'GBP' } });
    return { before, after, paid: WineDNA.priceOf(w(), rc) };
  });
  expect(out.before).toEqual({ price: 14, budget: 'around £15 GBP' });
  expect(out.after).toEqual({ price: 22, budget: 'around £20 GBP', saved: { amount: 22, code: 'GBP', source: 'estimate' } });
  expect(out.paid).toBe(30); // what they paid still comes first
});

// The bug: when Claude couldn't write the script, WineDNA sat on "Generating…" for good, with no
// reason and no way to try again. Now it says it couldn't and offers Try again.
test('a script that fails shows why and Try again writes it', async ({ context, page }) => {
  let working = false;
  await stubNetwork(context, { claudeText: (body) => (body.purpose === 'sommelier_script' && working ? '"I like structured reds."' : '') });
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_wineDNA_unlock_seen: '1', vinterest_script_length: 'long' });
  await page.goto(`${BASE}/?demo=1#home`);
  await page.locator('#root').getByText('Your red sommelier script', { exact: true }).click();
  const err = page.getByTestId('script-error');
  await expect(err).toContainText("We couldn't write your script just now.", { timeout: 15000 });
  await expect(err).toContainText('empty script');
  await expect(page.locator('#root')).not.toContainText('Generating…');
  working = true;
  await err.getByText('Try again').click();
  await expect(page.locator('#root').getByText('I like structured reds.')).toBeVisible();
  await expect(err).toHaveCount(0);
});

// A request that never comes back (red hung while white worked) ends in the same Try again card.
test('a script request that never answers times out into Try again', async ({ context, page }) => {
  await stubNetwork(context, { claudeText: (body) => (body.purpose === 'sommelier_script' ? new Promise(() => {}) : '') });
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_wineDNA_unlock_seen: '1', vinterest_script_length: 'long' });
  await page.goto(`${BASE}/?demo=1#home`);
  await page.evaluate(() => { SommelierScript.WAIT_MS = 300; });
  await page.locator('#root').getByText('Your red sommelier script', { exact: true }).click();
  await expect(page.getByTestId('script-error')).toContainText('took too long', { timeout: 15000 });
});

// The script is said at a restaurant, so its budget is a wine-list price: the shop price raised by the
// usual restaurant multiple, or what they've paid on wine lists once there are two such bottles.
test('the wine-list budget: shop prices marked up, then their own restaurant prices', async ({ page }) => {
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const rc = { base: '£', code: 'GBP' };
    const fx = USD_FX.GBP;
    const shop = (p) => ({ price_usd: p / fx, rating: 90 });
    const out = (p) => ({ price_usd: 25 / fx, rating: 90, had_at: 'restaurant', price_paid: { amount: p, code: 'GBP' } });
    return {
      markup: SommelierScript.listBudget([shop(20), shop(30)], rc),
      // A bottle bought on a wine list doesn't count at its list price in the shop budget.
      shopBudget: SommelierScript.budget([shop(20), out(70)], rc),
      oneOut: SommelierScript.listBudget([shop(20), out(70)], rc).from,
      ownList: SommelierScript.listBudget([shop(20), out(60), out(80)], rc),
      dearer: Math.round(SommelierScript.toList(200, rc) / 200 * 10) / 10,
      cheaper: Math.round(SommelierScript.toList(10, rc) / 10 * 10) / 10,
      canada: Math.round(SommelierScript.toList(30, { base: '$', code: 'CAD' }) / 30 * 10) / 10,
      filled: SommelierScript.fill('"Around {{budget}}."', [shop(20), shop(30)], rc, 'shop'),
    };
  });
  expect(out.markup.from).toBe('markup');
  expect(out.markup.shop).toBe('£20–£30 GBP');
  expect(out.markup.text).toMatch(/^£(5\d|6\d)–£(7\d|8\d|9\d) GBP$/);
  expect(out.shopBudget).toBe('£20–£25 GBP');
  expect(out.oneOut).toBe('markup');
  expect(out.ownList).toEqual({ text: '£60–£80 GBP', from: 'out', n: 2 });
  expect(out.cheaper).toBeGreaterThan(out.dearer);
  expect(out.canada).toBeLessThan(2.5);
  expect(out.filled).toBe('"Around £20–£30 GBP."');
});
