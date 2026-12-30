// Signature: the app's look on the dark stage (pwa-signature.js). Each drinker's colours come from
// the wines they choose and sit behind every screen; thin type and square corners reach every element;
// the hello plays on coming back after days away. The screens keep their own layouts.
const { test, expect } = require('@playwright/test');
const { stubNetwork, makeDeterministic, seedLocalStorage, collectErrors } = require('./helpers');

const BASE = 'http://localhost:4173';
const root = (page) => page.locator('#root');
const wine = (name, rating, extra = {}) => ({ name, vintage: '2019', type: 'Red', region: 'Rioja', country: 'Spain', producer: 'Bodega ' + name, grapes: ['Tempranillo'],
  body: 0.7, tannins: 0.5, acidity: 0.6, rating, scanned_at: '2026-11-0' + ((rating % 9) + 1) + 'T12:00:00Z', ...extra });
const WINES = [wine('Alto', 96), wine('Brisa', 92), wine('Cumbre', 90), wine('Duna', 88), wine('Era', 0, { rating: 0, scanned_at: '2026-11-20T12:00:00Z' })];

async function user(context, page, { wines = WINES, extra = {} } = {}) {
  await stubNetwork(context);
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_onboarded: '1', vinterest_region: 'UK', vinterest_currency: 'GBP',
    vinterest_prefs: JSON.stringify({ types: ['red'], budget: 'mid', experience: 'expert' }), vinterest_wines: JSON.stringify(wines), vinterest_dna_welcome_seen: '1', vinterest_welcome_seen: '2.0.0', ...extra });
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

test('the look reaches every element: square corners, thin large type, hairline controls with no filled blocks; Paper white keeps the old look', async ({ context, page }) => {
  await user(context, page);
  await page.goto(`${BASE}/#home`);
  await expect(page.getByTestId('signature-stage')).toBeVisible();
  const st = await page.evaluate(() => ({
    box: Signature.restyle({ borderRadius: 16, fontWeight: 800, fontSize: 28 }),
    small: Signature.restyle({ fontWeight: 700, fontSize: 14 }),
    round: Signature.restyle({ width: 34, height: 34, borderRadius: 17 }),
    cta: Signature.restyle({ background: C.cr, color: '#fff', boxShadow: '0 4px 16px red' }),
    chip: Signature.restyle({ background: '#fff', color: '#0F0F0F', border: '1.5px solid #fff' }),
    same: (() => { const s = { fontSize: 15, color: '#fff' }; return Signature.restyle(s) === s; })(),
  }));
  expect(st.box).toMatchObject({ borderRadius: 0, fontWeight: 200, letterSpacing: '-0.03em' });
  expect(st.small.fontWeight).toBe(500);
  expect(st.round.borderRadius).toBe(17);
  expect(st.cta).toMatchObject({ background: 'transparent', color: '#fff', border: '1px solid rgba(255,255,255,0.85)', boxShadow: 'none' });
  expect(st.chip).toMatchObject({ background: 'transparent', color: '#fff', border: '1px solid rgba(255,255,255,0.85)' });
  expect(st.same).toBe(true);
  // Scan is a tab like the rest, and no button is a solid block.
  for (const s of ['home', 'mywines', 'learn']) {
  await page.goto(`${BASE}/#` + s); await page.waitForTimeout(400);
  const nav = await page.evaluate(() => [...document.querySelectorAll('#root *')].filter((e) => { const c = getComputedStyle(e); return c.backgroundColor === 'rgb(255, 255, 255)' && e.offsetWidth > 30 && e.offsetHeight > 30; }).length);
  expect(nav, s + ' has a white block').toBe(0);
  }
  // Dark & neon: the same rules, no colours over the top.
  await page.evaluate(() => Settings.setTheme('dark'));
  await expect(page.getByTestId('signature-stage')).toHaveCount(0);
  expect(await page.evaluate(() => Signature.active)).toBe(true);
  // Paper white: no stage, thin type and square edges still, and a crimson fill is a crimson hairline.
  await page.evaluate(() => Settings.setTheme('light'));
  await expect(page.getByTestId('signature-stage')).toHaveCount(0);
  const light = await page.evaluate(() => ({ on: Signature.active && Signature.light, cta: Signature.restyle({ background: C.cr, color: '#fff', borderRadius: 12 }), white: Signature.restyle({ background: '#fff', color: C.ink }) }));
  expect(light.on).toBe(true);
  expect(light.cta).toMatchObject({ background: 'transparent', color: '#8B1A2F', borderRadius: 0 });
  expect(light.white.background).toBe('#fff');
});

test('the hello plays on coming back after days away: their taste, a warm line, three figures, then Home', async ({ context, page }) => {
  await user(context, page);
  await context.addInitScript(() => { window.VINTEREST_HELLO = 'real'; });
  const errors = collectErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // Days away, by the page's own clock (the tests pin it).
  await page.goto(`${BASE}/#home`);
  // Set as the page opens again, since leaving it (the reload) is itself noted as the last time seen.
  await page.addInitScript(() => { if (!sessionStorage.getItem('t_away')) { sessionStorage.setItem('t_away', '1'); localStorage.setItem('vinterest_last_open', String(Date.now() - 5 * 86400000)); } });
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
  await expect(root(page)).toContainText('Recently scanned');
  // Opening again straight away: no hello.
  await page.reload();
  await expect(root(page)).toContainText('Recently scanned');
  await expect(page.getByTestId('hello')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the hello plays on coming back to an app left open in the background, on any calm screen', async ({ context, page }) => {
  await user(context, page);
  await context.addInitScript(() => { window.VINTEREST_HELLO = 'real'; });
  await page.goto(`${BASE}/#mywines`);
  await expect(root(page)).toContainText('Alto');
  const resume = (days) => page.evaluate((d) => { if (d) Store.set(Signature.OPEN_KEY, String(Date.now() - d * 86400000)); document.dispatchEvent(new Event('visibilitychange')); }, days);
  await resume(1);
  await expect(page.getByTestId('hello')).toHaveCount(0);
  await resume(4);
  await expect(page.getByTestId('hello')).toBeVisible();
  await page.getByTestId('hello-go').click();
  await resume(0);
  await expect(page.getByTestId('hello')).toHaveCount(0);
  // Leaving is what the time away is counted from.
  expect(await page.evaluate(() => Date.now() - Number(Store.get(Signature.OPEN_KEY)))).toBeLessThan(5000);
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

test('the screens fit a small phone at the largest text', async ({ context, page }) => {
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

// Carey, 25 Dec 2026: the full restyle in every look. Profile's on/off settings are two square cells,
// the hello wears the look picked, and the Pro sheet is a solid sheet on the dark looks.
test('on/off settings are two square cells that still work as switches, in every look', async ({ context, page }) => {
  await user(context, page);
  for (const look of ['signature', 'dark', 'light']) {
    await page.goto(`${BASE}/#account`);
    await page.evaluate((l) => Settings.setTheme(l), look);
    const sw = page.getByRole('switch', { name: 'Show all details' });
    await expect(sw).toContainText('OFF');
    await expect(sw).toContainText('ON');
    const before = await sw.getAttribute('aria-checked');
    await sw.click();
    await expect(sw).toHaveAttribute('aria-checked', before === 'true' ? 'false' : 'true');
    await sw.focus(); await page.keyboard.press('Enter');
    await expect(sw).toHaveAttribute('aria-checked', before);
    // Square, and never a knob sliding in a filled track.
    const shape = await sw.evaluate((e) => ({ r: getComputedStyle(e).borderRadius, kids: e.children.length, bg: getComputedStyle(e).backgroundColor }));
    expect(shape, look).toMatchObject({ r: '0px', kids: 2, bg: 'rgba(0, 0, 0, 0)' });
    await expect(page.getByRole('switch', { name: 'Travel Mode' })).toHaveAttribute('aria-checked', 'false');
  }
});

test('the hello wears the look picked: their colours, plain black, or paper with ink', async ({ context, page }) => {
  for (const [look, ink] of [['dark', 'rgb(255, 255, 255)'], ['light', 'rgb(15, 15, 15)']]) {
    const p = await context.newPage();
    await user(context, p, { extra: { vinterest_theme: look === 'dark' ? 'neon' : look } });
    await context.addInitScript(() => { window.VINTEREST_HELLO = 'real'; });
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.goto(`${BASE}/?hello=1#home`);
    const hello = p.getByTestId('hello');
    await expect(hello).toHaveAttribute('data-look', look);
    await expect(hello.getByTestId('signature-stage')).toHaveCount(0);
    expect(await p.getByTestId('hello-title').evaluate((e) => getComputedStyle(e).color), look).toBe(ink);
    await p.getByTestId('hello-go').click();
    await expect(hello).toHaveCount(0);
    await p.close();
  }
});

test('the Pro sheet is a solid sheet in every look, never see-through over the page', async ({ context, page }) => {
  await user(context, page);
  for (const look of ['signature', 'dark', 'light']) {
    await page.goto(`${BASE}/#learn`);
    await page.evaluate((l) => Settings.setTheme(l), look);
    await page.getByTestId('learn-mastery-link').click();
    const sheet = page.locator('[data-sheet="pro"]');
    await expect(sheet).toContainText('Your Mastery');
    const c = await sheet.evaluate((e) => ({ bg: getComputedStyle(e).backgroundColor }));
    expect(c.bg, look).toBe(look === 'light' ? 'rgb(255, 255, 255)' : 'rgb(21, 16, 18)');
    await page.getByText('Maybe later').click();
    await expect(sheet).toHaveCount(0);
  }
});

// Carey, 26 Dec 2026: the daily screens move, and WineDNA is three views on a phone.
test('WineDNA is three views on a phone, each holding its own sections; a link to a section opens its view', async ({ context, page }) => {
  await stubNetwork(context, { dnaView: 'real' });
  await makeDeterministic(page);
  const many = Array.from({ length: 9 }, (_, i) => wine('W' + i, 96 - i * 3, { price_paid: 15 + i * 4, buy_again: i < 2 }));
  await seedLocalStorage(page, { vinterest_onboarded: '1', vinterest_region: 'UK', vinterest_currency: 'GBP', vinterest_prefs: JSON.stringify({ types: ['red'], budget: 'mid', experience: 'expert' }), vinterest_wines: JSON.stringify(many), vinterest_dna_welcome_seen: '1' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/#profile`);
  const tabs = page.getByTestId('dna-views');
  await expect(tabs.getByRole('tab')).toHaveText(['Your taste', 'What to buy', 'How we know']);
  await expect(page.getByTestId('dna-view-taste')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-section="portrait"]')).toBeVisible();
  await expect(page.locator('[data-section="scripts"]')).toBeVisible(); // the script sits under the portrait it's written from
  await expect(page.locator('[data-section="rules"]')).toHaveCount(0);
  // The tabs are a bordered control that stays at the top as the page scrolls.
  expect(await page.getByTestId('dna-views').evaluate((el) => getComputedStyle(el).position)).toBe('sticky');
  await page.getByTestId('dna-view-buy').click();
  await expect(page.locator('[data-section="rules"]')).toBeVisible();
  await expect(page.locator('[data-section="scripts"]')).toHaveCount(0);
  await expect(page.locator('[data-section="portrait"]')).toHaveCount(0);
  await page.getByTestId('dna-view-know').click();
  await expect(page.locator('[data-section="history"]')).toBeVisible();
  await expect(page.locator('[data-section="rules"]')).toHaveCount(0);
  // The view is remembered, and Home's link to the script lands on Your taste.
  await page.reload();
  await expect(page.getByTestId('dna-view-know')).toHaveAttribute('aria-selected', 'true');
  await page.evaluate(() => { UserPrefs.openDNA('red', 'scripts'); });
  await page.goto(`${BASE}/#home`); await page.evaluate(() => { UserPrefs.openDNA('red', 'scripts'); location.hash = '#profile'; });
  await expect(page.getByTestId('dna-view-taste')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-section="scripts"]')).toBeVisible();
});

test('motion: tappable things give under the finger, lists rise in, and it is all off for reduced motion', async ({ context, page }) => {
  await stubNetwork(context, { motion: 'real' });
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_onboarded: '1', vinterest_region: 'UK', vinterest_currency: 'GBP', vinterest_prefs: JSON.stringify({ types: ['red'], budget: 'mid', experience: 'expert' }), vinterest_wines: JSON.stringify(WINES), vinterest_dna_welcome_seen: '1' });
  await page.goto(`${BASE}/#home`);
  await expect(page.locator('#root')).toContainText('Recently scanned');
  const m = await page.evaluate(() => ({ on: Motion.on(), css: Motion.css().length > 100, taps: document.querySelectorAll('[data-tap="1"]').length, rise: document.querySelectorAll('[data-rise]').length,
    sheet: Motion.taps({ onClick() {}, 'data-sheet': 'pro' }), layer: Motion.taps({ onClick() {}, style: { position: 'absolute', inset: 0 } }), row: Motion.taps({ onClick() {}, style: { padding: 4 } }) }));
  expect(m).toMatchObject({ on: true, css: true, sheet: false, layer: false, row: true });
  expect(m.taps).toBeGreaterThan(5); expect(m.rise).toBeGreaterThan(0);
  // Nothing is left transformed or faded once it has played.
  await page.waitForTimeout(1200);
  expect(await page.evaluate(() => [...document.querySelectorAll('[data-rise] > *')].filter((e) => { const c = getComputedStyle(e); return c.opacity !== '1' || (c.transform !== 'none' && c.transform !== 'matrix(1, 0, 0, 1, 0, 0)'); }).length)).toBe(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await page.evaluate(() => ({ on: Motion.on(), css: Motion.css() }))).toEqual({ on: false, css: '' });
});

// The "no white blocks" rule is for controls: a progress bar's white fill was once drawn as a hollow outline.
test('a white control goes hollow, a white shape stays filled', async ({ context, page }) => {
  await stubNetwork(context);
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => { Signature.light = false; const r = (s) => Signature.restyle(s).background; return [r({ background: '#fff', color: '#000', padding: 8 }), r({ background: '#fff', padding: 8 }), r({ background: '#FFFFFF', height: 4, width: '40%' })]; });
  expect(out).toEqual(['transparent', 'transparent', '#FFFFFF']);
});

test('the first open of 2.0.0 opens on the tour of what is new, not the hello, and never again', async ({ context, page }) => {
  await user(context, page, { extra: { vinterest_welcome_seen: '1.11.8', vinterest_last_open: String(Date.parse('2026-06-15T11:59:00Z')) } });
  await context.addInitScript(() => { window.VINTEREST_HELLO = 'real'; delete window.VINTEREST_WHATSNEW; });
  await page.goto(`${BASE}/#home`);
  await expect(page.getByTestId('tour-slide')).toContainText('Vinterest 2.0');
  await expect(page.getByTestId('hello')).toHaveCount(0);
  await page.getByTestId('tour-skip').click();
  await expect(page.getByTestId('whats-new')).toHaveCount(0);
  await expect(page.getByTestId('hello')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('home-headline')).toBeVisible();
  await page.waitForTimeout(700);
  await expect(page.getByTestId('hello')).toHaveCount(0);
  await expect(page.getByTestId('whats-new')).toHaveCount(0);
});

for (const [who, wines, says, figures] of [['two rated wines', WINES.slice(0, 2), 'Rate 1 more and yours take over.', 3], ['no wines at all', [], 'in colours taken from the wines you choose.', 0]]) {
  test(`the 2.0.0 splash with ${who}: what is new about the look, never their taste`, async ({ context, page }) => {
    await user(context, page, { wines, extra: { vinterest_welcome_seen: '1.11.8' } });
    await context.addInitScript(() => { window.VINTEREST_HELLO = 'real'; });
    await page.goto(`${BASE}/#home`);
    await expect(page.getByTestId('hello-title')).toContainText(/All new &\s*all yours\./);
    await expect(page.getByTestId('hello-line')).toContainText(says);
    await expect(page.getByTestId('hello-figure')).toHaveCount(figures);
    await expect(page.getByTestId('hello')).not.toContainText('undefined');
  });
}

test('someone new has onboarding, not the splash', async ({ context, page }) => {
  await user(context, page, { wines: [], extra: { vinterest_welcome_seen: '1.11.8' } });
  await page.goto(`${BASE}/#home`);
  expect(await page.evaluate(() => { delete window.VINTEREST_HELLO; Store.remove(Settings.ONBOARDED_KEY); const before = Signature.welcomeDue(); Settings.setOnboarded(); return [before, Signature.welcomeDue()]; })).toEqual([false, false]);
});

test("the old app's saved dark opens on Signature; a pick made here holds, and Paper white stays", async ({ context, page }) => {
  await user(context, page);
  await page.goto(`${BASE}/#home`);
  expect(await page.evaluate(() => { const at = (v) => { Store.set(Settings.THEME_KEY, v); return Settings.look(); }; const old = [at('dark'), at('light')];
    return [...old, ...['dark', 'light', 'signature'].map((l) => { Settings.setTheme(l); return Settings.look(); })]; })).toEqual(['signature', 'light', 'dark', 'light', 'signature']);
});

test('Travel Mode: a form on hairlines, and one thin line at the very top of Home with the bell under it', async ({ context, page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await user(context, page);
  await page.goto(`${BASE}/#account`);
  await page.getByTestId('travel-switch').click();
  const form = page.getByTestId('travel-form');
  await form.getByLabel('Where are you going?').fill('Australia');
  await expect(form.getByLabel('Currency')).toHaveValue('AUD');
  await form.getByLabel('Return date (optional)').fill('2027-01-01');
  await form.getByText('Turn on Travel Mode').click();
  await expect(page.getByTestId('travel-line')).toContainText("while you're in Australia. Turns off after 1 January 2027.");
  await page.goto(`${BASE}/#home`);
  const bar = page.getByTestId('home-travel');
  await expect(bar).toContainText('Travel Mode · Australia · prices in A$');
  const b = await bar.boundingBox(), bell = await page.getByTestId('notice-bell').boundingBox();
  expect(b.y).toBe(0); expect(b.height).toBeLessThanOrEqual(30); expect(bell.y).toBeGreaterThan(b.y + b.height);
});
