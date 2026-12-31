// My Wines: compact rows, search, type and status filters, sort menu, month groups, a summary in
// the user's currency, swipe for Edit/Delete (with Undo), and "Score it" for unscored bottles.
const { test, expect } = require('@playwright/test');
const { stubNetwork, makeDeterministic, seedLocalStorage, collectErrors } = require('./helpers');

const BASE = 'http://localhost:4173';

async function setup(context, page, extra = []) {
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_wineDNA_unlock_seen: '1' });
  await stubNetwork(context);
  await page.goto(`${BASE}/?demo=1#home`);
  await page.evaluate((extra) => {
    const all = WineHistory.getAll();
    all.unshift({ name: 'Saved Test Chablis', producer: 'Test', type: 'white', region: 'Chablis', country: 'France', vintage: 2022, rating: 0, scan_intent: 'checking', times_consumed: 1, scanned_at: '2026-06-14T10:00:00Z', last_scanned: '2026-06-14T10:00:00Z' });
    all.unshift({ name: 'Unrated Test Rioja', producer: 'Test', type: 'red', region: 'Rioja', country: 'Spain', vintage: 0, rating: 0, scan_intent: 'tasted', times_consumed: 1, scanned_at: '2026-05-02T10:00:00Z', last_scanned: '2026-05-02T10:00:00Z' });
    extra.forEach((w) => all.unshift(w));
    WineHistory.save(all);
  }, extra);
  await page.goto(`${BASE}/?demo=1#mywines`);
}
const rowNames = (page) => page.locator('#root .mw-row').evaluateAll((els) => els.map((e) => e.querySelector('div[style*="font-weight: 500"]').textContent));

test('search, filters, sort and grouping', async ({ context, page }) => {
  const errors = collectErrors(page);
  await setup(context, page);
  const root = page.locator('#root');
  await expect(root.getByTestId('mw-glance')).toContainText(/21\s*bottles/);
  // The summary's price is in the user's currency (the demo is UK), not a bare dollar figure.
  await expect(root.getByTestId('mw-glance')).toContainText(/£\d+\s*a bottle/);
  await expect(root).toContainText('June 2026');
  await expect(root).toContainText('May 2026');
  await root.getByText(/^White \d+$/).click();
  expect(await rowNames(page)).toEqual(expect.arrayContaining(['Saved Test Chablis']));
  await root.getByText(/^White \d+$/).click();
  await root.getByText(/^Saved for later \d+$/).click();
  expect(await rowNames(page)).toEqual(['Saved Test Chablis']);
  await root.getByText(/^Saved for later \d+$/).click();
  await root.getByText(/^Unrated \d+$/).click();
  expect(await rowNames(page)).toEqual(['Unrated Test Rioja']);
  await expect(root.getByRole('button', { name: 'Rate it' })).toBeVisible();
  // NV shows as NV, not 0.
  await expect(root).toContainText('Rioja · NV');
  await root.getByText(/^Unrated \d+$/).click();
  await page.getByLabel('Search your wines').fill('rioja reserva');
  const names = await rowNames(page);
  expect(names.length).toBeGreaterThan(0);
  expect(names.every((n) => /reserva/i.test(n))).toBe(true);
  await page.getByLabel('Search your wines').fill('zzzz');
  await expect(root).toContainText('No wines match');
  await root.getByText('Clear filters').click();
  await page.getByLabel('Sort').click();
  await root.getByText('Top rated').click();
  const ratings = await page.locator('#root .mw-row').evaluateAll((els) => els.map((e) => { const d = e.querySelector('[data-testid=rating-dot]'); return d ? Number(d.textContent) : 0; }));
  expect(ratings.slice(0, -2)).toEqual([...ratings.slice(0, -2)].sort((a, b) => b - a));
  expect(errors).toEqual([]);
});

test('Rate it opens the rating; a row opens the wine', async ({ context, page }) => {
  await setup(context, page);
  const root = page.locator('#root');
  await root.getByRole('button', { name: 'Rate it' }).first().click();
  await expect(root).toContainText('How was it?');
  await page.goto(`${BASE}/?demo=1#mywines`);
  await root.getByText('Saved Test Chablis').click();
  await expect(root).toContainText('Taste Profile');
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 400, height: 860 } });
  test('swipe left to delete (with Undo) or edit', async ({ context, page }) => {
    await setup(context, page);
    const root = page.locator('#root');
    const cdp = await context.newCDPSession(page);
    const swipe = async (text) => {
      await root.getByText(text).scrollIntoViewIfNeeded();
      const b = await root.getByText(text).boundingBox();
      const y = b.y + b.height / 2;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y }] });
      for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 300 - 110 * i / 8, y }] }); await page.waitForTimeout(25); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(300);
    };
    await swipe('Saved Test Chablis');
    await root.locator('.mw-row', { hasText: 'Saved Test Chablis' }).getByRole('button', { name: 'Delete' }).click();
    await expect(root).toContainText('Deleted Saved Test Chablis');
    expect(await page.evaluate(() => WineHistory.getAll().some((w) => w.name === 'Saved Test Chablis'))).toBe(false);
    await root.getByText('Undo').click();
    await expect(root.getByText('Saved Test Chablis')).toBeVisible();
    await swipe('Saved Test Chablis');
    await root.locator('.mw-row', { hasText: 'Saved Test Chablis' }).getByRole('button', { name: 'Edit' }).click();
    await page.getByLabel('Wine name').fill('Renamed Test Chablis');
    // The sheet sits on the screen's own stage, shows which type is picked, and keeps Save in reach.
    const sheet = page.getByTestId('edit-wine');
    expect(await sheet.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(18, 12, 14)');
    await sheet.getByRole('button', { name: 'orange' }).click();
    await expect(sheet.getByRole('button', { name: 'orange' })).toHaveAttribute('aria-pressed', 'true');
    await sheet.getByRole('button', { name: 'white' }).click();
    await expect(sheet.locator('[aria-pressed="true"]')).toHaveCount(1);
    await expect(sheet.getByText('Save', { exact: true })).toBeInViewport();
    await page.getByText('Save', { exact: true }).click();
    await expect(root.getByText('Renamed Test Chablis')).toBeVisible();
  });
});

test('a favourite (the heart on the wine\'s screen) shows a red heart on its row and has its own filter; every row shows its country\'s flag', async ({ context, page }) => {
  const errors = collectErrors(page);
  await setup(context, page);
  const root = page.locator('#root');
  await expect(root.getByText(/^Favourites \d+$/)).toHaveCount(0); // no chip until there's one
  const row = root.locator('.mw-row', { hasText: 'Unrated Test Rioja' });
  await expect(row).toContainText('🇪🇸');
  await expect(row.getByRole('img', { name: 'Favourite' })).toHaveCount(0);
  await row.click();
  await root.getByRole('button', { name: 'Add to favourites' }).click();
  await expect(root.getByRole('button', { name: 'Remove from favourites' })).toBeVisible();
  await page.goto(`${BASE}/?demo=1#mywines`);
  await expect(root.locator('.mw-row', { hasText: 'Unrated Test Rioja' }).getByRole('img', { name: 'Favourite' })).toBeVisible();
  await root.getByText(/^Favourites 1$/).click();
  expect(await rowNames(page)).toEqual(['Unrated Test Rioja']);
  expect(errors).toEqual([]);
});

test('a row shows no price under the rating', async ({ context, page }) => {
  const errors = collectErrors(page);
  await setup(context, page, [{ name: 'Paid Test Rioja', producer: 'Test', type: 'red', region: 'Rioja', country: 'Spain', vintage: 2019, rating: 91, times_consumed: 1, scanned_at: '2026-06-20T10:00:00Z', price_paid: { amount: 22, code: 'GBP' } }]);
  const row = page.locator('#root .mw-row', { hasText: 'Paid Test Rioja' });
  await expect(row.getByTestId('rating-dot')).toHaveText('91');
  await expect(row).not.toContainText('£22');
  expect(errors).toEqual([]);
});

test('status counts follow the type picked: White with no buy-again whites reads Buy again 0', async ({ context, page }) => {
  const again = (name) => ({ name, producer: 'Test', type: 'red', region: 'Rioja', country: 'Spain', vintage: 2019, rating: 93, buy_again: true, times_consumed: 1, scanned_at: '2026-06-10T10:00:00Z' });
  await setup(context, page, [again('Again Red One'), again('Again Red Two')]);
  const root = page.locator('#root');
  const out = await page.evaluate(() => { const ws = WineHistory.getAll(); return { all: MyWines.counts(ws).status.again, white: MyWines.counts(ws, 'white').status.again, red: MyWines.counts(ws, 'red').status.again }; });
  expect(out.all).toBeGreaterThanOrEqual(2);
  expect(out.white).toBe(0);
  expect(out.red).toBe(out.all);
  await expect(root.getByText(new RegExp(`^Buy again ${out.all}$`))).toBeVisible();
  await root.getByText(/^White \d+$/).click();
  await expect(root.getByText(/^Buy again 0$/)).toBeVisible();
});

// The label reader sometimes put the vintage in the name ("Viña Ardanza Reserva 2016"); the row shows
// the name once, with the year only in its own place on the line under it.
test('a name saved with its year in it shows without the year; the year stays on the line under it', async ({ context, page }) => {
  await setup(context, page, [{ name: 'Yeartest Reserva 2016', producer: 'Yeartest', type: 'red', region: 'Rioja', country: 'Spain', vintage: 2016, rating: 92, times_consumed: 1, scanned_at: '2099-01-01T10:00:00Z', last_scanned: '2099-01-01T10:00:00Z' }]);
  const row = page.locator('#root .mw-row').filter({ hasText: 'Yeartest Reserva' });
  await expect(row.locator('div[style*="font-weight: 500"]')).toHaveText('Yeartest Reserva');
  await expect(row).toContainText('2016');
  const names = await page.evaluate(() => [
    WineDNA.shownName({ name: 'Miloš Plavac 2017', vintage: 2017 }),
    WineDNA.shownName({ name: 'Château Example 1855 Grand Cru', vintage: 2015 }),
    WineDNA.shownName({ name: 'Cuvée 2016 Réserve', vintage: 2016 }),
    WineDNA.shownName({ name: 'Mâcon-Lugny', vintage: 2025 }),
    WineDNA.shownName({ name: '2016', vintage: 2016 }),
  ]);
  expect(names).toEqual(['Miloš Plavac', 'Château Example 1855 Grand Cru', 'Cuvée Réserve', 'Mâcon-Lugny', '2016']);
});

test('a long history: the first rows are drawn at once, the rest as the list is scrolled, and none is lost', async ({ context, page }) => {
  await stubNetwork(context);
  await page.goto('http://localhost:4173/logo.png');
  await page.evaluate(() => { localStorage.setItem('vinterest_onboarded', '1'); localStorage.setItem('vinterest_wines', JSON.stringify(Array.from({ length: 95 }, (_, i) => ({ name: 'Bottle ' + String.fromCharCode(65 + (i % 26)) + 'qzx' + i, producer: 'House ' + i, vintage: 2018, type: 'red', region: 'Rioja', country: 'Spain', grapes: ['Tempranillo'], rating: 90, scanned_at: new Date(Date.now() - i * 864e5).toISOString() })))); });
  await page.goto('http://localhost:4173/#mywines');
  await expect(page.locator('.mw-row')).toHaveCount(30);
  await expect.poll(async () => { await page.getByTestId('mw-scroll').evaluate((e) => { e.scrollTop = e.scrollHeight; }); return page.locator('.mw-row').count(); }).toBe(95);
});

test('the history is read once until it changes, and what a caller does to its copy stays its own', async ({ context, page }) => {
  await stubNetwork(context);
  await page.goto('http://localhost:4173/?demo=1#home');
  await page.waitForFunction(() => typeof WineHistory !== 'undefined');
  const r = await page.evaluate(() => {
    WineHistory.save([{ name: 'Alto', vintage: 2018, type: 'red', rating: 90 }]);
    const a = WineHistory.getAll(); a[0].rating = 10; const kept = WineHistory.getAll()[0].rating;
    localStorage.setItem(WineHistory.KEY, JSON.stringify([{ name: 'Alto', vintage: 2018, type: 'red', rating: 77 }])); const changed = WineHistory.getAll()[0].rating;
    const p1 = WineDNA.profile('red', WineHistory.getAll(), 'Reds'), p2 = WineDNA.profile('red', WineHistory.getAll(), 'Reds');
    WineHistory.save([{ name: 'Alto', vintage: 2018, type: 'red', rating: 95 }]); const p3 = WineDNA.profile('red', WineHistory.getAll(), 'Reds');
    // A copy someone changed is worked out afresh, and so is everything once a heart is added (stored apart from the wines).
    const mine = WineHistory.getAll(); mine[0].rating = 60; const edited = WineDNA.profile('red', mine, 'Reds').scored[0].rating;
    const q1 = WineDNA.profile('red', WineHistory.getAll(), 'Reds'); Favorites.toggle(WineHistory.getAll()[0]); const q2 = WineDNA.profile('red', WineHistory.getAll(), 'Reds');
    return [kept, changed, p1 === p2, p3.scored[0].rating, WineDNA.profile('red', [], 'Reds').wines.length, edited, q1 === q2];
  });
  expect(r).toEqual([90, 77, true, 95, 0, 60, false]);
});

test("an unrated wine's Rate it brings the dial into view, and only a touch on the dial's arc sets a rating", async ({ context, page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await stubNetwork(context);
  await page.goto('http://localhost:4173/logo.png');
  await page.evaluate(() => { localStorage.setItem('vinterest_onboarded', '1'); localStorage.setItem('vinterest_wines', JSON.stringify([{ name: 'Hancock Rosé', producer: 'Hancock', type: 'rosé', region: 'McLaren Vale', country: 'Australia', grapes: ['Grenache'], body: 0.4, acidity: 0.6, rating: 0, scanned_at: new Date().toISOString() }])); });
  await page.goto('http://localhost:4173/#mywines');
  await page.locator('.mw-row').first().click();
  const dial = page.getByRole('slider', { name: 'Rating' });
  await expect(page.getByTestId('wine-hero-rating')).toContainText('Tap to rate');
  await expect(dial).not.toBeInViewport({ ratio: 0.9 });
  await page.getByTestId('wine-hero-rating').click();
  await expect(dial).toBeInViewport({ ratio: 0.9 });
  // The middle and the corners of the dial's box are the page's to scroll; the arc turns it.
  expect(await dial.evaluate((d) => getComputedStyle(d).touchAction)).toBe('pan-y');
  const b = await dial.boundingBox(), at = (x, y) => dial.evaluate((d, [x, y]) => { const o = { bubbles: true, cancelable: true, pointerId: 3, pointerType: 'touch', isPrimary: true, button: 0, clientX: x, clientY: y };
    d.dispatchEvent(new PointerEvent('pointerdown', o)); d.dispatchEvent(new PointerEvent('pointermove', { ...o, clientX: x + 30, clientY: y + 20 })); d.dispatchEvent(new PointerEvent('pointerup', o)); }, [x, y]);
  await at(b.x + b.width * 0.5, b.y + b.height * 0.58); await at(b.x + 4, b.y + 4); await at(b.x + b.width - 4, b.y + b.height - 4);
  await expect(dial).toHaveAttribute('aria-valuetext', 'Not rated yet');
  await page.mouse.click(b.x + b.width * 0.5, b.y + b.height * (104 - 76) / 180); // the top of the arc
  await expect(dial).toHaveAttribute('aria-valuenow', /^7[4-6]$/);
});
