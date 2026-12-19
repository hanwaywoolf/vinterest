// Their year in wine as a picture to share (Wrapped, pwa-wrapped.js; the screen in pwa-wrapped.jsx):
// the facts come from the wines on the phone, grouped under one name per grape and region, the card
// is drawn in code, and Share hands a PNG to the share sheet (a download in a desktop browser).
const { test, expect } = require('@playwright/test');
const { stubNetwork, makeDeterministic, seedLocalStorage, collectErrors } = require('./helpers');

const BASE = 'http://localhost:4173';
const root = (page) => page.locator('#root');
const at = (d) => new Date(`2026-${d}T12:00:00Z`).toISOString();
const red = (name, vintage, region, grapes, rating, d, more = {}) => ({ name, vintage, region, country: 'Spain', type: 'red', grapes, rating, body: 'Full', tannins: 'High', acidity: 'Medium',
  tasting_notes: ['Cherry', 'Vanilla', 'Leather'], scanned_at: at(d), last_scanned: at(d), ...more });

const WINES = [
  red('Viña Ardanza Reserva', 2016, 'Rioja', ['Tempranillo', 'Garnacha'], 96, '05-02'),
  red('Gran Reserva 904', 2011, 'Rioja Alta', ['Tempranillo'], 94, '05-10'),
  red('Muga Reserva', 2019, 'Rioja', ['Tinta del Pais'], 90, '05-20'),
  red('Gran Reserva 890', 2010, 'Rioja', ['Tempranillo'], 95, '05-28'),
  red('Tignanello', 2019, 'Toscana', ['Sangiovese'], 92, '06-01', { country: 'Italy' }),
  // Scanned and never rated: counted as a bottle, not as rated.
  red('Pesquera Crianza', 2020, 'Ribera del Duero', ['Tempranillo'], 0, '06-05'),
  // Only checked in a shop, never bought or rated: not one of theirs.
  red('Faustino I', 2012, 'Rioja', ['Tempranillo'], 0, '06-06', { scan_intent: 'checking' }),
  // Last year's bottle stays out of this year's card.
  { ...red('Marqués de Murrieta', 2015, 'Rioja', ['Tempranillo'], 99, '01-01'), scanned_at: '2025-03-01T12:00:00Z', last_scanned: '2025-03-01T12:00:00Z' },
];

async function user(context, page, wines = WINES) {
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_onboarded: '1', vinterest_age_ok: '1', vinterest_region: 'uk', vinterest_wineDNA_unlock_seen: '1', vinterest_dna_welcome_seen: '1',
    vinterest_prefs: JSON.stringify({ types: ['red'], budget: 'mid', experience: 'expert' }), vinterest_wines: JSON.stringify(wines) });
  await stubNetwork(context);
}

test('the facts come from this year\'s bottles, one name per grape and region', async ({ context, page }) => {
  await user(context, page);
  await page.goto(`${BASE}/#home`);
  await expect(root(page)).toContainText('Recently scanned');
  const f = await page.evaluate(() => Wrapped.facts());
  expect(f).toMatchObject({ year: 2026, bottles: 6, rated: 5, avg: 93, band: 'Outstanding', type: 'red', countries: 2 });
  // Tinta del Pais is Tempranillo and Rioja Alta is Rioja: one row each, never two.
  expect(f.grape).toMatchObject({ name: 'Tempranillo', count: 5 });
  expect(f.region).toMatchObject({ name: 'Rioja', count: 4 });
  // The card takes the colours of the wine its top grape makes: crimson here, gold for a white grape.
  expect(f.theme).toBe('red');
  expect(await page.evaluate(() => Wrapped.facts(WineHistory.getAll().map((w) => ({ ...w, type: 'white', grapes: ['Chardonnay'] }))).theme)).toBe('white');
  expect(f.best).toEqual({ name: 'Viña Ardanza Reserva', vintage: 2016, rating: 96 });
  expect(f.words.length).toBeGreaterThan(0);
  expect(f.words.length).toBeLessThanOrEqual(3);
  for (const w of f.words) expect(w).toMatch(/^[A-Z]/);

  // Home offers it in December and January only, until it's closed for that year; in January the card is last year's.
  const season = await page.evaluate(() => ({
    june: Wrapped.offer(null, new Date('2026-06-15T12:00:00Z')), dec: Wrapped.offer(null, new Date('2026-12-20T12:00:00Z')),
    janYear: Wrapped.year(new Date('2027-01-10T12:00:00Z')), febYear: Wrapped.year(new Date('2027-02-10T12:00:00Z')),
    closed: (Wrapped.dismiss(new Date('2026-12-20T12:00:00Z')), Wrapped.offer(null, new Date('2026-12-21T12:00:00Z'))),
  }));
  expect(season).toEqual({ june: false, dec: true, janYear: 2026, febYear: 2027, closed: false });
  // The tests' clock is in June, so Home shows no offer.
  await expect(page.getByTestId('wrapped-offer')).toHaveCount(0);
});

test('WineDNA opens the card; it is drawn at a Story\'s size and Share hands over a PNG', async ({ context, page }) => {
  await user(context, page);
  const errors = collectErrors(page);
  await page.goto(`${BASE}/#profile`);
  await page.getByTestId('dna-wrapped-link').click();
  await expect(page.getByTestId('screen-wrapped')).toBeVisible();
  const card = page.getByTestId('wrapped-card');
  await expect(card).toHaveAttribute('data-drawn', '1');
  await expect(card).toHaveAttribute('aria-label', /My 2026 in wine: 6 bottles scanned, 5 rated, average rating 93\. Top grape Tempranillo\. Top region Rioja\. Bottle of the year Viña Ardanza Reserva, rated 96\./);
  const drawn = await card.evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let lit = 0;
    for (let i = 0; i < d.length; i += 4 * 97) if (d[i] > 200 && d[i + 1] > 200 && d[i + 2] > 200) lit++; return { w: c.width, h: c.height, lit }; });
  expect(drawn.w).toBe(1080); expect(drawn.h).toBe(1920);
  expect(drawn.lit).toBeGreaterThan(200); // white type is on it, not just the background

  // A desktop browser has no share sheet for files, so the picture downloads.
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('wrapped-share').click()]);
  expect(dl.suggestedFilename()).toBe('vinterest-2026-in-wine.png');
  await expect(page.getByTestId('wrapped-said')).toHaveText('Saved to your downloads.');
  expect(errors).toEqual([]);
});

test('too few ratings: no link on WineDNA, and the screen says how many more', async ({ context, page }) => {
  await user(context, page, WINES.slice(0, 2));
  await page.goto(`${BASE}/#profile`);
  await expect(root(page)).toContainText('WineDNA');
  await expect(page.getByTestId('dna-wrapped-link')).toHaveCount(0);
  await page.goto(`${BASE}/#wrapped`);
  await expect(page.getByTestId('wrapped-short')).toHaveText('Rate 3 more wines and your card is ready');
  await expect(page.getByTestId('wrapped-card')).toHaveCount(0);
});
