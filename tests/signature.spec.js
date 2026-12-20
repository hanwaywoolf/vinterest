// Signature: the app's look on the dark stage (pwa-signature.js). Each drinker's colours come from
// the wines they choose; the hello plays on coming back after days away; WineDNA, Learn, My Wines,
// Home and a wine's result are laid out round the bottle and the figure, with nothing in a rounded box.
const { test, expect } = require('@playwright/test');
const { stubNetwork, makeDeterministic, seedLocalStorage, collectErrors } = require('./helpers');

const BASE = 'http://localhost:4173';
const root = (page) => page.locator('#root');
const wine = (name, rating, extra = {}) => ({ name, vintage: '2019', type: 'Red', region: 'Rioja', country: 'Spain', producer: 'Bodega ' + name, grapes: ['Tempranillo'],
  body: 0.7, tannins: 0.5, acidity: 0.6, rating, scanned_at: '2026-11-0' + ((rating % 9) + 1) + 'T12:00:00Z', ...extra });
const WINES = [wine('Alto', 96), wine('Brisa', 92), wine('Cumbre', 90), wine('Duna', 88), wine('Era', 0, { rating: 0, scanned_at: '2026-11-20T12:00:00Z' })];

async function user(context, page, { wines = WINES, extra = {} } = {}) {
  await stubNetwork(context);
  await context.addInitScript(() => { window.VINTEREST_WINES_VIEW = undefined; });
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_onboarded: '1', vinterest_region: 'UK', vinterest_currency: 'GBP',
    vinterest_prefs: JSON.stringify({ types: ['red'], budget: 'mid', experience: 'expert' }), vinterest_wines: JSON.stringify(wines), vinterest_dna_welcome_seen: '1', ...extra });
}

test('a signature is worked out from the wines they choose: the palette of their top type, a second type as the fourth note', async ({ context, page }) => {
  await user(context, page);
  await page.goto(`${BASE}/#home`);
  const got = await page.evaluate(() => {
    const red = Signature.colours(WineHistory.getAll());
    const white = (n) => ({ name: 'W' + n, vintage: '2022', type: 'White', country: 'France', body: 0.3, acidity: 0.9, rating: 90 });
    const mixed = Signature.colours([...WineHistory.getAll(), white(1), white(2), white(3), white(4), white(5), white(6)]);
    return { red, mixed, none: Signature.colours([]) };
  });
  expect(got.red.type).toBe('red');
  expect(got.red.a).toBe('#D11C40');
  expect(got.red.d).toBe('#FF7C9A');           // no second type: the palette's own fourth note
  expect(got.mixed.type).toBe('white');
  expect(got.mixed.a).toBe('#E2B93B');
  expect(got.mixed.d).toBe('#D11C40');         // reds are a fair share: their colour is the second note
  expect(got.none.type).toBe('red');
  expect(got.red.depth).toBeGreaterThan(0.6);
});

test('the look reaches every element: square corners, thin large type, white controls; Paper white keeps the old look', async ({ context, page }) => {
  await user(context, page);
  await page.goto(`${BASE}/#home`);
  await expect(page.getByTestId('signature-stage')).toBeVisible();
  const st = await page.evaluate(() => ({
    box: Signature.restyle({ borderRadius: 16, fontWeight: 800, fontSize: 28 }),
    small: Signature.restyle({ fontWeight: 700, fontSize: 14 }),
    round: Signature.restyle({ width: 34, height: 34, borderRadius: 17 }),
    cta: Signature.restyle({ background: C.cr, color: '#fff', boxShadow: '0 4px 16px red' }),
    same: (() => { const s = { fontSize: 15, color: '#fff' }; return Signature.restyle(s) === s; })(),
  }));
  expect(st.box).toMatchObject({ borderRadius: 0, fontWeight: 200, letterSpacing: '-0.03em' });
  expect(st.small.fontWeight).toBe(500);
  expect(st.round.borderRadius).toBe(17);
  expect(st.cta).toMatchObject({ background: '#FFFFFF', color: '#14080B', boxShadow: 'none' });
  expect(st.same).toBe(true);
  // Light: no stage, and the rules are off.
  await page.evaluate(() => Settings.setTheme('light'));
  await expect(page.getByTestId('signature-stage')).toHaveCount(0);
  expect(await page.evaluate(() => Signature.active)).toBe(false);
});

test('the hello plays on coming back after days away: their taste, a warm line, three figures, then Home', async ({ context, page }) => {
  await user(context, page);
  await context.addInitScript(() => { window.VINTEREST_HELLO = 'real'; });
  const errors = collectErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // Days away, by the page's own clock (the tests pin it).
  await page.goto(`${BASE}/#home`);
  await page.evaluate(() => Store.set(Signature.OPEN_KEY, String(Date.now() - 5 * 86400000)));
  await page.reload();
  const hello = page.getByTestId('hello');
  await expect(hello).toBeVisible();
  await expect(page.getByTestId('hello-title')).toContainText('Velvety');
  await expect(page.getByTestId('hello-line')).toContainText('5 bottles in, 3 of them rated Outstanding or better. Tempranillo still has your heart.');
  await expect(page.getByTestId('hello-figure')).toHaveCount(3);
  await expect(page.getByTestId('hello-figure').first()).toContainText('96');
  // Nothing owed is on it.
  await expect(hello).not.toContainText(/to rate|fading|waiting/i);
  await page.getByTestId('hello-go').click();
  await expect(hello).toHaveCount(0);
  await expect(page.getByTestId('home-hero')).toBeVisible();
  // Opening again straight away: no hello.
  await page.reload();
  await expect(page.getByTestId('home-hero')).toBeVisible();
  await expect(page.getByTestId('hello')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('no hello for someone with too few rated wines, or opening the next day', async ({ context, page }) => {
  await user(context, page, { wines: WINES.slice(0, 2) });
  await context.addInitScript(() => { window.VINTEREST_HELLO = 'real'; });
  await page.goto(`${BASE}/#home`);
  await page.evaluate(() => Store.set(Signature.OPEN_KEY, String(Date.now() - 9 * 86400000)));
  await page.reload();
  await expect(root(page).getByText('Recently scanned')).toBeVisible();
  await expect(page.getByTestId('hello')).toHaveCount(0);
  expect(await page.evaluate(() => [!!Signature.hello(), Signature.helloDue(Date.now() + 86400000)])).toEqual([false, false]);
});

test('Home leads with the bottle scanned last: its rating beside it, or the question when it has none', async ({ context, page }) => {
  await user(context, page);
  await page.goto(`${BASE}/#home`);
  const hero = page.getByTestId('home-hero');
  await expect(hero).toContainText('Waiting on you');
  await expect(hero).toContainText('Era');
  await expect(hero).toContainText('HOW WAS IT?');
  await hero.click();
  await expect(page).toHaveURL(/#identified/);
});

test('WineDNA is a portrait: their colour as a sphere with its traits called out, then the rules as large lines', async ({ context, page }) => {
  await user(context, page, { wines: [...WINES, wine('Faro', 91), wine('Gala', 93), wine('Hito', 89)] });
  await page.goto(`${BASE}/#profile`);
  const hero = page.getByTestId('dna-hero');
  await expect(hero).toBeVisible();
  await expect(page.getByTestId('dna-title')).toContainText('Velvety');
  await expect(page.getByTestId('dna-callout')).toHaveCount(3);
  await expect(page.getByTestId('dna-callout').first()).toContainText('Body');
  await expect(page.getByTestId('dna-rules')).toBeVisible();
  // A callout opens that trait's page.
  await page.getByTestId('dna-callout').first().click();
  await expect(page).toHaveURL(/#dna-trait/);
});

test('My Wines is a shelf: the best bottle at its head, every bottle standing with its rating; the list is one tap away', async ({ context, page }) => {
  await user(context, page);
  await page.goto(`${BASE}/#mywines`);
  await expect(page.getByTestId('shelf-hero')).toContainText('96');
  await expect(page.getByTestId('shelf-hero')).toContainText('Alto');
  await expect(page.getByTestId('shelf-bottle')).toHaveCount(5);
  await expect(page.getByTestId('shelf-bottle').filter({ hasText: 'Era' })).toContainText('RATE');
  // An unrated bottle opens its rating, a rated one its own screen.
  await page.getByTestId('shelf-bottle').filter({ hasText: 'Brisa' }).click();
  await expect(page).toHaveURL(/#detail/);
  await page.goBack();
  await page.getByTestId('wines-view-list').click();
  await expect(page.locator('#root .mw-row')).toHaveCount(5);
  await page.reload();
  await expect(page.locator('#root .mw-row')).toHaveCount(5);   // remembered on the phone
  await page.getByTestId('wines-view-shelf').click();
  await expect(page.getByTestId('wine-shelf')).toBeVisible();
});

test('a wine\'s result sets its match, or the rating they gave it, behind the bottle', async ({ context, page }) => {
  await user(context, page);
  await page.goto(`${BASE}/#home`);
  await page.evaluate(() => { const w = WineHistory.getAll().find((x) => x.name === 'Alto'); Handoff.openWine({ demo: false, source: 'history', wine: w, existingRating: w.rating }); location.hash = '#identified'; });
  await expect(page.getByTestId('rated-ring')).toContainText('96');
  await expect(page.getByTestId('rated-ring')).toContainText('Your rating');
});

test('the new screens fit a small phone at the largest text', async ({ context, page }) => {
  await user(context, page);
  await page.setViewportSize({ width: 375, height: 667 });
  await page.addInitScript(() => { try { localStorage.setItem('vinterest_text_size', 'xl'); } catch (e) {} });
  for (const s of ['home', 'profile', 'mywines', 'learn']) {
    await page.goto(`${BASE}/#` + s);
    await page.waitForTimeout(300);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over, s + ' runs past the right edge').toBeLessThanOrEqual(0);
  }
});
