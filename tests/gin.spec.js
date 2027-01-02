// Ginterest (docs/ginterest.md): the gin companion at /gin/. The Worker's /gin-api is answered here (tests/gin-api.spec.js
// tests the Worker itself).
const { test, expect } = require('@playwright/test');
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');

// A small JPEG to upload as a photo (the camera isn't there in a test browser).
const PHOTO = path.join(ROOT, 'onboarding-home.jpg');
const CATALOGUE = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/gin-catalogue.json'), 'utf8')).gins;
const GIN = (id) => CATALOGUE.find((g) => g.id === id);

const HEDGEROW = { id: 'x-hedgerow-dry', name: 'Hedgerow Dry', distillery: 'Local Distillery', country: 'England', style: 'Contemporary', abv: 42, botanicals: ['Juniper', 'Elderflower', 'Blackberry'],
  profile: { juniper: 5, citrus: 3, floral: 6, herbal: 5, spice: 2, earthy: 3, fruit: 6, savoury: 1 }, sweet: 3, note: 'Hedgerow fruit and flowers.', serve: { garnish: 'Blackberries', tonic: 'Light', glass: 'Copa', ratio: '1 : 3' } };

/* Opens /gin/ with /gin-api answered by `api[op]` (an object, or a function of the request). Every call is kept. */
async function open(page, { api = {}, state = null, at = '', shared = { gins: [], barcodes: {} }, story = false, age = false } = {}) {
  // The story that plays on a scan, an add or a first rating is off unless a test is about it.
  // The age check comes before everything: off unless a test is about it.
  if (!age) await page.addInitScript(() => { window.GIN_AGE = 'off'; });
  if (!story) await page.addInitScript(() => { window.GIN_STORY = 'off'; });
  const errors = [], calls = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('**/gin-api', async (route) => { const b = JSON.parse(route.request().postData()); calls.push(b);
    if (b.op === 'catalogue') return route.fulfill({ json: shared });
    if (b.op === 'config' && !api.config) return route.fulfill({ json: { billing: null, selling: false, stores: {} } });
    const a = api[b.op]; if (!a) return route.fulfill({ status: 500, json: { error: 'No answer in this test.' } });
    return route.fulfill({ json: typeof a === 'function' ? a(b) : a }); });
  if (state) await page.addInitScript((s) => { try { localStorage.setItem('gin_state_v1', JSON.stringify(s)); } catch (e) {} }, state);
  await page.goto('http://localhost:4173/gin/' + (at ? '#/' + at : ''));
  await page.waitForSelector(age ? '[data-testid=gin-age]' : '[data-testid=gin-root]', { state: 'attached' });
  return { errors, calls };
}
const stateOf = (ids, ratings = {}, extra = {}) => ({ shelf: Object.fromEntries(ids.map((id, i) => [id, { addedAt: 1000 + i, fill: 1 }])), ratings: Object.fromEntries(Object.entries(ratings).map(([id, stars]) => [id, { stars, at: 1 }])), ...extra });
const real = (errors) => errors.filter((e) => !/camera|NotAllowed|getUserMedia|NotFound/i.test(e));

test('Home opens with the logo, the shelf of five, and a card for each tab, with no errors', async ({ page }) => {
  const { errors, calls } = await open(page);
  await expect(page).toHaveTitle('Ginterest');
  await expect(page.getByTestId('gin-logo').first()).toHaveAttribute('aria-label', 'Ginterest');
  // Five bottles stand level on the shelf, inside the card.
  const art = await page.evaluate(() => { const card = document.querySelector('.hero').getBoundingClientRect();
    return [...document.querySelectorAll('[data-testid=gin-hero-bottles] .show-bottle svg')].map((s) => { const r = s.getBoundingClientRect(); return { bottom: Math.round(r.bottom), inside: r.left >= card.left && r.right <= card.right }; }); });
  expect(art.length).toBe(5); expect(new Set(art.map((b) => b.bottom)).size).toBe(1); expect(art.every((b) => b.inside)).toBe(true);
  // Under five on the shelf, the well-known placeholders swap.
  await expect(page.getByTestId('gin-hero-bottles')).toHaveAttribute('data-moves', 'yes');
  await expect(page.getByTestId('gin-home-dna')).toContainText('Rate 3 more gins');
  await expect(page.getByTestId('gin-home-level')).toContainText('Curious');
  await page.evaluate(() => { location.hash = '#/discover'; }); await page.waitForSelector('[data-testid=gin-row]');
  // A row's thumbnail shows the whole bottle inside its box, never a cropped piece, and centred (a short bottle has no empty space above it).
  const thumbs = await page.evaluate(() => [...document.querySelectorAll('[data-testid=gin-row] .row-art')].map((box) => { const b = box.getBoundingClientRect(), s = box.querySelector('svg').getBoundingClientRect(); return s.top >= b.top - 0.5 && s.bottom <= b.bottom + 0.5 && s.left >= b.left - 0.5 && s.right <= b.right + 0.5 && s.height > 55 && Math.abs((s.top + s.bottom) / 2 - (b.top + b.bottom) / 2) < 1.5; }));
  expect(thumbs.length).toBeGreaterThan(0); expect(thumbs.every(Boolean)).toBe(true);
  // Everyone's shared gins are fetched on opening.
  expect(calls.some((c) => c.op === 'catalogue')).toBe(true);
  // Every button is square.
  const round = await page.evaluate(() => [...document.querySelectorAll('.btn, .chip, .icon-btn, .tab-scan, .card, .tile-art')].filter((e) => getComputedStyle(e).borderRadius !== '0px').length);
  expect(round).toBe(0);
  expect(real(errors)).toEqual([]);
});

test('with exactly five on the shelf Home shows those five, still; with more it swaps among them', async ({ page }) => {
  const five = ['tanqueray', 'roku', 'opihr', 'gin-mare', 'plymouth'];
  await open(page, { state: stateOf(five) });
  await expect(page.getByTestId('gin-hero-bottles')).toHaveAttribute('data-moves', 'no');
  const shown = await page.getByTestId('gin-hero-bottles').locator('.show-slot').evaluateAll((b) => b.map((x) => x.getAttribute('aria-label')));
  expect(shown.sort()).toEqual(five.map((id) => GIN(id).name).sort());
  await open(page, { state: stateOf([...five, 'beefeater', 'fords']) });
  await expect(page.getByTestId('gin-hero-bottles')).toHaveAttribute('data-moves', 'yes');
});

test('a gin shows its perfect serve; the palate waits for three ratings, then Discover ranks for it with pictures', async ({ page }) => {
  await open(page, { at: 'gin/hendricks' });
  await expect(page.getByTestId('gin-name')).toHaveText("Hendrick's");
  await expect(page.getByTestId('gin-serve')).toContainText('Three thin cucumber slices');
  await page.getByTestId('gin-add').click();
  // On the shelf with no stars, nothing is known about their taste yet.
  await page.getByTestId('gin-tab-discover').click();
  await expect(page.getByTestId('gin-foryou-locked')).toContainText('Rate 3 more gins');
  // Three ratings unlock it.
  for (const [id, n] of [['hendricks', 5], ['roku', 5], ['tanqueray', 2]]) { await page.goto('http://localhost:4173/gin/#/gin/' + id); await page.getByTestId('gin-stars').getByRole('radio', { name: `${n} star` + (n > 1 ? 's' : '') }).click(); }
  await page.goto('http://localhost:4173/gin/#/discover');
  await expect(page.getByTestId('gin-foryou').getByTestId('gin-lean')).toBeVisible();
  await expect(page.getByTestId('gin-foryou').getByTestId('gin-lean').locator('svg')).toHaveCount(2);
  await expect(page.getByTestId('gin-foryou').getByTestId('gin-row').first()).toBeVisible();
  // A gin on the shelf carries a small Shelf label, not a dot.
  await page.getByTestId('gin-search').fill('cucumber');
  await expect(page.getByTestId('gin-grid').getByTestId('gin-on-shelf')).toHaveText('Shelf');
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => !k.startsWith('gin_')))).toEqual([]);
});

test('Discover finds by flavour, picks neighbours from the shelf, and rounds the shelf out', async ({ page }) => {
  await open(page, { at: 'discover', state: stateOf(['hendricks', 'tanqueray', 'malfy-limone', 'roku'], { hendricks: 5, tanqueray: 2, 'malfy-limone': 4, roku: 5 }) });
  await page.getByTestId('gin-seeds').getByRole('button', { name: 'Roku' }).click();
  await expect(page.getByTestId('gin-seed-name')).toContainText('Roku');
  const round = await page.getByTestId('gin-roundout').innerText();
  expect(round).toMatch(/Adds .* your shelf doesn't have yet/i);
  const scores = await page.getByTestId('gin-roundout').locator('.score').allInnerTexts();
  scores.forEach((s) => expect(parseInt(s, 10)).toBeGreaterThanOrEqual(45));
  await expect(page.getByTestId('gin-different').getByTestId('gin-tile').first()).toBeVisible();
  await page.locator('.chips').first().getByRole('button', { name: 'Savoury' }).click();
  await expect(page.getByTestId('gin-grid')).toContainText('Gin Mare');
});

test('GinDNA rates unrated bottles in place, then shows the Ginsights and the portrait; the shelf has its own tab', async ({ page }) => {
  await open(page, { at: 'dna', state: stateOf(['hendricks', 'roku', 'tanqueray', 'gin-mare']) });
  await expect(page.getByTestId('gin-dna-scan')).toHaveText(/Scan a gin/i);
  await page.getByTestId('gin-dna-scan').click(); await expect(page.getByTestId('gin-camera')).toBeVisible(); await page.goBack();
  const locked = page.getByTestId('gin-dna-locked');
  await locked.getByRole('radiogroup', { name: "Rate Hendrick's" }).getByRole('radio', { name: '5 stars' }).click();
  await locked.getByRole('radiogroup', { name: 'Rate Roku' }).getByRole('radio', { name: '4 stars' }).click();
  await locked.getByRole('radiogroup', { name: 'Rate Tanqueray London Dry' }).getByRole('radio', { name: '1 star' }).click();
  await expect(page.getByTestId('gin-portrait')).toBeVisible();
  await expect(page.getByTestId('gin-rules').locator('li').first()).toBeVisible();
  // Each Ginsight is a card: what to do, what about, and why, not a sentence in a numbered list.
  const first = page.getByTestId('gin-insight').first();
  await expect(first.locator('.insight-label')).toHaveText(/\S/); await expect(first.locator('.insight-what')).toHaveText(/\S/); await expect(first.locator('.insight-why')).toHaveText(/\S/);
  expect(await page.getByTestId('gin-rules').locator('ol').evaluate((el) => getComputedStyle(el).listStyleType)).toBe('none');
  await page.getByTestId('gin-portrait').getByRole('button', { name: /Floral/ }).click();
  await expect(page.getByTestId('gin-portrait').getByTestId('gin-row').first()).toBeVisible();
  await expect(page.getByTestId('gin-order')).toContainText('Ask for');
  // GinDNA is about taste only: the bottles, their count and the flavours they cover are on the Shelf tab.
  await expect(page.getByTestId('gin-shelf-count')).toHaveCount(0); await expect(page.getByTestId('gin-coverage')).toHaveCount(0);
  await page.getByTestId('gin-tab-shelf').click();
  await expect(page.getByTestId('gin-shelf-count')).toHaveText('4'); await expect(page.getByTestId('gin-coverage')).toBeVisible();
  await page.getByTestId('gin-shelf-dna').click(); await expect(page.getByTestId('gin-rules')).toBeVisible();
});

test('a label photo is read by the server (op label); a gin it shared is said so and its barcode is learned', async ({ page }) => {
  const { calls, errors } = await open(page, { at: 'scan/label', api: { label: { gin: HEDGEROW, known: false, confidence: 92, barcode: '5012345678900', shared: true } } });
  await page.getByTestId('gin-file').setInputFiles(PHOTO);
  await expect(page.getByTestId('gin-found-name')).toHaveText('Hedgerow Dry');
  const label = calls.find((c) => c.op === 'label');
  expect(label.image).toMatch(/^data:image\/jpeg;base64,/);
  expect(label.prompt).toBeUndefined(); // the prompt is the server's, never sent from here
  await expect(page.getByTestId('gin-shared')).toContainText('for everyone');
  await page.getByTestId('gin-found').getByRole('radio', { name: '4 stars' }).click();
  await page.getByTestId('gin-keep').click();
  await expect(page.getByTestId('gin-name')).toHaveText('Hedgerow Dry');
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('gin_state_v1')));
  expect(kept.shelf['x-hedgerow-dry']).toBeTruthy(); expect(kept.ratings['x-hedgerow-dry'].stars).toBe(4);
  expect(kept.barcodes['5012345678900']).toBe('x-hedgerow-dry');
  expect(real(errors)).toEqual([]);
});

test('a gin someone else shared is in everyone\'s catalogue, and a shared barcode finds it with no reading', async ({ page }) => {
  const { calls } = await open(page, { at: 'scan/barcode', shared: { gins: [HEDGEROW], barcodes: { '5012345678900': 'x-hedgerow-dry' } } });
  await page.getByTestId('gin-digits').fill('5012345678900'); await page.getByTestId('gin-digits').press('Enter');
  await expect(page.getByTestId('gin-found-name')).toHaveText('Hedgerow Dry');
  expect(calls.filter((c) => c.op !== 'catalogue' && c.op !== 'config')).toEqual([]);
  await page.goto('http://localhost:4173/gin/#/discover');
  await page.getByTestId('gin-search').fill('hedgerow');
  await expect(page.getByTestId('gin-grid')).toContainText('Hedgerow Dry');
});

test('a reading the server wasn\'t sure enough to share stays on this device, cleaned', async ({ page }) => {
  await open(page, { at: 'scan/label', api: { label: { gin: { ...HEDGEROW, name: '<b>Odd Gin</b>', style: 'Space gin', profile: { ...HEDGEROW.profile, juniper: 40 } }, known: false, confidence: 55, shared: false } } });
  await page.getByTestId('gin-file').setInputFiles(PHOTO);
  await expect(page.getByTestId('gin-found')).toContainText('stays on your device');
  await page.getByTestId('gin-keep').click();
  const g = await page.evaluate(() => JSON.parse(localStorage.getItem('gin_state_v1')).custom[0]);
  expect(g.name).toBe('<b>Odd Gin</b>'); expect(g.profile.juniper).toBe(10); expect(g.style).toBe('Contemporary');
  await expect(page.getByTestId('gin-name')).toHaveText('<b>Odd Gin</b>'); // as text, never markup
});

test('a bar menu is ranked for the palate, and Order this skips a gin already on the shelf', async ({ page }) => {
  const items = [["Hendrick's", '$12', 'hendricks'], ['Monkey 47', '$16', 'monkey-47'], ['Gin Mare', '$14', 'gin-mare'], ['Tanqueray', '$10', 'tanqueray']].map(([raw, price, id]) => ({ raw, price, gin: GIN(id), known: true }));
  items.push({ raw: 'Local Hedgerow Gin', price: '$11', gin: HEDGEROW, known: false });
  const { calls } = await open(page, { at: 'scan/menu', api: { menu: { items } }, state: stateOf(['hendricks', 'roku'], { hendricks: 5, roku: 5, 'malfy-limone': 4, tanqueray: 1 }) });
  await page.getByTestId('gin-file').setInputFiles(PHOTO);
  await expect(page.getByTestId('gin-best')).toBeVisible();
  expect(calls.find((c) => c.op === 'menu')).toBeTruthy();
  await expect(page.getByTestId('gin-menu-row')).toHaveCount(5);
  await expect(page.getByTestId('gin-best')).toContainText("Your top match, Hendrick's, is already on your shelf");
  await page.getByRole('button', { name: 'Savoury' }).click();
  await expect(page.getByTestId('gin-best')).toContainText('Gin Mare');
});

test('searching for a gin that isn\'t listed asks the server (op search)', async ({ page }) => {
  const { calls } = await open(page, { at: 'discover', api: { search: { gin: HEDGEROW, known: false, confidence: 80 } } });
  await page.getByTestId('gin-search').fill('hedgerow dry');
  await page.getByTestId('gin-ask').click();
  await expect(page.getByTestId('gin-found-name')).toHaveText('Hedgerow Dry');
  expect(calls.find((c) => c.op === 'search').query).toBe('hedgerow dry');
});

test('the free plan holds eight bottles, and the unlock lifts it', async ({ page }) => {
  await open(page, { at: 'gin/opihr', state: stateOf(['hendricks', 'tanqueray', 'roku', 'gin-mare', 'monkey-47', 'plymouth', 'sipsmith', 'beefeater']) });
  await page.getByTestId('gin-add').click();
  await expect(page.getByTestId('gin-unlock')).toBeVisible();
  await page.getByTestId('gin-unlock-go').click();
  await page.goBack();
  await page.getByTestId('gin-add').click();
  expect(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('gin_state_v1')).shelf).length)).toBe(9);
});

test('Learn: a quiz earns XP and a level, and studying shows the course\'s cards', async ({ page }) => {
  await open(page, { at: 'learn' });
  await expect(page.getByTestId('gin-level')).toContainText('Curious');
  await expect(page.getByTestId('gin-course')).toHaveCount(7);
  await page.goto('http://localhost:4173/gin/#/learn/q/basics');
  for (let i = 0; i < 5; i++) {
    const q = await page.getByTestId('gin-quiz-q').innerText();
    const right = await page.evaluate((text) => GinLearn.course('basics').questions.find((x) => x.q === text).options[0], q);
    await page.getByTestId('gin-option').filter({ hasText: right }).first().click();
    await expect(page.getByTestId('gin-feedback')).toContainText('Right');
    await page.getByTestId('gin-quiz-next').click();
  }
  await expect(page.getByTestId('gin-quiz-done')).toContainText('5 of 5 right');
  await expect(page.getByTestId('gin-quiz-done')).toContainText('+50 XP');
  // Each answer keeps what it earned (so it syncs); the total is their sum.
  expect(await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('gin_state_v1')).learn.q).reduce((n, r) => n + r.xp, 0))).toBe(50);
  await page.goto('http://localhost:4173/gin/#/learn/c/botanicals');
  await expect(page.getByTestId('gin-course-page').locator('.lesson')).toHaveCount(5);
  // A lesson names its gins, to tap. The flavours course has one lesson for each of the ten, in its colour.
  await expect(page.getByTestId('gin-course-page').locator('.lesson-gin').first()).toBeVisible();
  await page.goto('http://localhost:4173/gin/#/learn/c/flavours');
  await expect(page.locator('.lesson')).toHaveCount(11); await expect(page.locator('.lesson.flavoured')).toHaveCount(10);
  for (const f of ['Juniper', 'Citrus', 'Fruit', 'Berry', 'Floral', 'Green', 'Herbal', 'Savoury', 'Earthy', 'Spice']) await expect(page.locator('.lesson.flavoured b', { hasText: new RegExp('^' + f + '$') })).toHaveCount(1);
  await page.locator('.lesson.flavoured', { has: page.locator('b', { hasText: /^Berry$/ }) }).locator('.lesson-gin').first().click(); await expect(page).toHaveURL(/#\/gin\/sipsmith-sloe/);
});

test('Learn\'s guide: the flavour wheel lists gins and opens a botanical, styles pick, a tonic opens its brands', async ({ page }) => {
  await open(page, { at: 'learn/guide' });
  await page.getByTestId('gin-wheel-savoury').click();
  await expect(page.getByTestId('gin-wheel-gins')).toContainText('Gin Mare');
  await page.getByTestId('gin-styles-picker').getByRole('tab', { name: /Old Tom/ }).click();
  await expect(page.getByTestId('gin-styles-picker')).toContainText("Hayman's Old Tom");
  // The wheel: ten flavours, every botanical beside its own; one tapped opens its card, a part of the plant picks some out.
  await expect(page.locator('[data-testid^=gin-wheel-bot-]')).toHaveCount(34);
  expect(await page.locator('.wedge').count()).toBe(10);
  await page.getByTestId('gin-wheel-berry').click(); await expect(page.getByTestId('gin-wheel-panel')).toContainText('Tangy and jammy'); await expect(page.getByTestId('gin-wheel-gins')).toContainText('Sloe');
  await page.getByTestId('gin-wheel-green').click(); await expect(page.getByTestId('gin-wheel-gins')).toContainText("Hendrick's");
  await page.getByTestId('gin-part-root').click();
  expect(await page.getByTestId('gin-wheel-bot-orris').getAttribute('opacity')).toBe('1'); expect(await page.getByTestId('gin-wheel-bot-rose').getAttribute('opacity')).toBe('0.22');
  await page.getByTestId('gin-wheel-bot-orris').click({ force: true });
  await expect(page.getByTestId('gin-botanical-card')).toContainText('Underground'); await expect(page.getByTestId('gin-wheel-earthy')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('gin-garden')).toHaveCount(0);
  await page.getByTestId('gin-tonics').getByRole('button', { name: /^Mediterranean/ }).click();
  await expect(page.getByTestId('gin-tonic-body')).toContainText('Fever-Tree Mediterranean');
  await expect(page.getByTestId('gin-tonic-body')).toContainText('Gin Mare');
});

test('every catalogue gin has a complete profile and serve; every quiz question is well formed', async () => {
  const guide = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/gin-guide.json'), 'utf8'));
  const learn = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/gin-learn.json'), 'utf8'));
  const axes = guide.axes.map((a) => a.id), ids = new Set();
  for (const g of CATALOGUE) {
    expect(ids.has(g.id), g.id).toBe(false); ids.add(g.id);
    expect(Object.keys(guide.styles), g.id).toContain(g.style);
    expect(Object.keys(guide.tonics), g.id).toContain(g.serve.tonic);
    for (const a of axes) { expect(g.profile[a], `${g.id} ${a}`).toBeGreaterThanOrEqual(0); expect(g.profile[a], `${g.id} ${a}`).toBeLessThanOrEqual(10); }
  }
  for (const b of guide.botanicals) { expect(Object.keys(guide.grows), b.id).toContain(b.grows); expect(b.how, b.id).toBeTruthy(); }
  for (const [k, t] of Object.entries(guide.tonics)) expect(t.brands.length, k).toBeGreaterThan(0);
  const qids = new Set();
  for (const c of learn.courses) for (const q of c.questions) {
    expect(qids.has(q.id), q.id).toBe(false); qids.add(q.id);
    expect(q.options.length, q.id).toBe(4); expect(new Set(q.options).size, q.id).toBe(4); expect(q.why, q.id).toBeTruthy();
  }
});

test('it installs to a home screen: a manifest with icons, an Install offer, and a reload onto a newer version', async ({ page }) => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'dist/gin/manifest.webmanifest'), 'utf8'));
  expect(manifest).toMatchObject({ name: 'Ginterest', start_url: '/gin/', scope: '/gin/', display: 'standalone' });
  for (const icon of manifest.icons) expect(fs.existsSync(path.join(ROOT, 'dist', icon.src)), icon.src).toBe(true);
  expect(manifest.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable')).toBe(true);
  await open(page);
  await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href', '/gin/manifest.webmanifest');
  // It never offers to install itself: it is a phone app from the stores, and the web page is for looking at changes.
  await expect(page.getByTestId('gin-install')).toHaveCount(0);
  const turnedAway = await page.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
  expect(turnedAway).toBe(true); await expect(page.getByTestId('gin-install')).toHaveCount(0);
  // Nor inside the iPhone app, where Safari's engine once made it say "tap Share, then Add to Home Screen".
  await page.addInitScript(() => { Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148' }); });
  await page.reload(); await page.waitForSelector('[data-testid=gin-root]', { state: 'attached' });
  await expect(page.getByTestId('gin-install')).toHaveCount(0); await expect(page.getByText('Add to Home Screen')).toHaveCount(0); await expect(page.getByText('home screen')).toHaveCount(0);
  // Back on screen with a newer build out, the page reloads onto it.
  let served = 0;
  await page.route('**/gin/version.json', (route) => { served++; return route.fulfill({ json: { v: 'newer-build' } }); });
  const reloaded = page.waitForEvent('load');
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await reloaded; expect(served).toBeGreaterThan(0);
});

/* Accounts and sync (gin-account.js): Supabase's sign-in and the gin_items table, stood in for here. `cloud` is the
   database (shared by every page given it); each page is a separate device. */
async function device(browser, cloud, state) {
  const ctx = await browser.newContext(), page = await ctx.newPage();
  await page.addInitScript(() => { window.GIN_SUPABASE = { url: 'https://db.test', key: 'pk' }; });
  await page.route('https://db.test/auth/v1/**', (route) => { const u = route.request().url(), b = JSON.parse(route.request().postData() || '{}');
    if (u.includes('/otp')) { cloud.codes.push(b.email); return route.fulfill({ json: {} }); }
    if (u.includes('/verify')) return b.token === '123456' ? route.fulfill({ json: { access_token: 'tok-' + b.email, refresh_token: 'r', expires_in: 3600, user: { id: 'user-' + b.email, email: b.email } } }) : route.fulfill({ status: 400, json: { error: 'bad code' } });
    return route.fulfill({ json: {} }); });
  await page.route('https://db.test/rest/v1/gin_items**', (route) => { const req = route.request(), user = (req.headers().authorization || '').replace('Bearer tok-', 'user-');
    if (req.method() === 'POST') { for (const r of JSON.parse(req.postData())) { if (r.user_id !== user) return route.fulfill({ status: 403, json: {} }); cloud.rows.set(`${user}|${r.kind}|${r.item}`, { ...r, updated_at: new Date(++cloud.clock).toISOString() }); } return route.fulfill({ status: 201, body: '' }); }
    const since = new URL(req.url()).searchParams.get('updated_at');
    const rows = [...cloud.rows.values()].filter((r) => r.user_id === user && (!since || r.updated_at > since.replace('gt.', ''))).sort((a, b) => (a.updated_at < b.updated_at ? -1 : 1));
    return route.fulfill({ json: rows }); });
  await open(page, { state, at: 'account' });
  const signIn = async (email) => { await page.getByTestId('gin-email').fill(email); await page.getByTestId('gin-send-code').click(); await page.getByTestId('gin-code').fill('123456'); await page.getByTestId('gin-verify').click(); await expect(page.getByTestId('gin-account-in')).toContainText(email); await expect(page.getByTestId('gin-sync-status')).toContainText('Everything is saved'); };
  const sync = () => page.evaluate(() => GinSync.run());
  const shelf = () => page.evaluate(() => Object.keys(GinShelf.state().shelf).sort());
  return { page, signIn, sync, shelf, close: () => ctx.close() };
}

test('signing in saves the shelf to the account, and a second device signed in gets it; changes and removals travel both ways', async ({ browser }) => {
  const cloud = { rows: new Map(), codes: [], clock: Date.parse('2026-12-22T00:00:00Z') };
  const a = await device(browser, cloud, stateOf(['hendricks', 'roku'], { hendricks: 5 }));
  // A wrong code is refused in words.
  await a.page.getByTestId('gin-email').fill('carey@example.com'); await a.page.getByTestId('gin-send-code').click();
  await a.page.getByTestId('gin-code').fill('000000'); await a.page.getByTestId('gin-verify').click();
  await expect(a.page.getByTestId('gin-account-error')).toContainText("didn't work");
  await a.page.getByRole('button', { name: 'Use a different email' }).click();
  await a.signIn('carey@example.com');
  expect(cloud.codes).toContain('carey@example.com');
  const kinds = [...cloud.rows.values()].map((r) => `${r.kind}:${r.item}`).sort();
  expect(kinds).toEqual(['rating:hendricks', 'shelf:hendricks', 'shelf:roku']);
  // A second device, empty, signs in and has it all.
  const b = await device(browser, cloud, null);
  await b.signIn('carey@example.com');
  expect(await b.shelf()).toEqual(['hendricks', 'roku']);
  expect(await b.page.evaluate(() => GinShelf.rating('hendricks').stars)).toBe(5);
  // B adds a gin, rates one and removes one; A gets all three after its next sync.
  await b.page.evaluate(() => { GinShelf.add('gin-mare'); GinShelf.rate('roku', 4); GinShelf.remove('hendricks'); GinLearn.answer({ id: 'b1', answer: 0 }, 0); });
  await b.sync(); await a.sync();
  expect(await a.shelf()).toEqual(['gin-mare', 'roku']);
  expect(await a.page.evaluate(() => [GinShelf.rating('roku').stars, GinLearn.xp()])).toEqual([4, 10]);
  // Another person's account never sees it.
  const c = await device(browser, cloud, null);
  await c.signIn('someone@example.com');
  expect(await c.shelf()).toEqual([]);
  // Signing out clears the device; signing back in brings it back.
  await a.page.evaluate(() => GinStory.markSeen('hendricks')); await a.page.getByTestId('gin-signout').click();
  await expect(a.page.getByTestId('gin-account-out')).toBeVisible();
  expect(await a.shelf()).toEqual([]); expect(await a.page.evaluate(() => GinStory.seen('hendricks'))).toBe(false); // the next person here gets the stories
  await a.signIn('carey@example.com');
  expect(await a.shelf()).toEqual(['gin-mare', 'roku']);
  await a.close(); await b.close(); await c.close();
});

test('signed out, nothing leaves the device, and GinDNA nudges to sign in once there is something to keep', async ({ page }) => {
  const sent = [];
  await page.addInitScript(() => { window.GIN_SUPABASE = { url: 'https://db.test', key: 'pk' }; });
  await page.route('https://db.test/**', (route) => { sent.push(route.request().url()); return route.fulfill({ json: [] }); });
  await open(page, { at: 'dna', state: stateOf(['hendricks']) });
  await expect(page.getByTestId('gin-save-nudge')).toBeVisible();
  await page.evaluate(() => GinShelf.add('roku')); await page.waitForTimeout(2500);
  expect(sent).toEqual([]);
  await page.getByTestId('gin-save-nudge').click();
  await expect(page.getByTestId('gin-account-out')).toContainText('already on this device will be added');
});

test('a shelf scan reads several bottles from one photo; ticked ones go on the shelf, owned ones are left out', async ({ page }) => {
  const items = [{ gin: GIN('hendricks'), known: true, confidence: 94 }, { gin: GIN('roku'), known: true, confidence: 90 }, { gin: GIN('tanqueray'), known: true, confidence: 88 }, { gin: HEDGEROW, known: false, confidence: 91, shared: true }];
  const { calls } = await open(page, { at: 'dna', api: { shelf: { items, unread: 2 } }, state: stateOf(['roku']) });
  await page.goto('http://localhost:4173/gin/#/scan/shelf');
  await expect(page.getByTestId('gin-mode-shelf')).toHaveAttribute('aria-selected', 'true');
  await page.getByTestId('gin-file').setInputFiles(PHOTO);
  await expect(page.getByTestId('gin-shelfscan-row')).toHaveCount(3); // Roku is already owned
  await expect(page.getByTestId('gin-shelfscan')).toContainText('Already on your shelf');
  await expect(page.getByTestId('gin-shelfscan')).toContainText("2 more bottles couldn't be read");
  expect(calls.find((c) => c.op === 'shelf').image).toMatch(/^data:image\/jpeg;base64,/);
  // Untick one, add the rest.
  await page.getByTestId('gin-shelfscan-row').filter({ hasText: 'Tanqueray' }).click();
  await expect(page.getByTestId('gin-shelfscan-add')).toHaveText(/Add 2 to my shelf/i);
  await page.getByTestId('gin-shelfscan-add').click();
  await expect(page.getByTestId('gin-shelf-count')).toHaveText('3');
  expect(await page.evaluate(() => Object.keys(GinShelf.state().shelf).sort())).toEqual(['hendricks', 'roku', 'x-hedgerow-dry']);
});

test('the team\'s review screen: sign in, see what scans shared, hide one and put it back', async ({ page }) => {
  const rows = [{ ...HEDGEROW, confidence: 92, scans: 3, status: 'live', first_seen: '2026-12-22T10:00:00Z', barcodes: ['5012345678900'] }, { ...HEDGEROW, id: 'x-joke-gin', name: 'Joke Gin', confidence: 86, scans: 1, status: 'hidden', first_seen: '2026-12-21T10:00:00Z', barcodes: [] }];
  const sets = [], ok = (b, auth) => Buffer.from((auth || '').replace(/^Basic /, ''), 'base64').toString() === 'carey:grape-press-1';
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/gin-api', (route) => { const b = JSON.parse(route.request().postData()), auth = route.request().headers().authorization;
    if (b.op === 'catalogue') return route.fulfill({ json: { gins: rows.filter((r) => r.status === 'live'), barcodes: {} } });
    if (!ok(b, auth)) return route.fulfill({ status: 401, json: { error: 'That username and password were not recognised.' } });
    if (b.op === 'review') return route.fulfill({ json: { user: 'carey', gins: rows } });
    if (b.op === 'review_set') { sets.push([b.id, b.status]); rows.find((r) => r.id === b.id).status = b.status; return route.fulfill({ json: { ok: true } }); }
    return route.fulfill({ status: 400, json: {} }); });
  await page.addInitScript(() => { window.GIN_AGE = 'off'; });
  await page.goto('http://localhost:4173/gin/#/review');
  await page.getByTestId('gin-review-user').fill('carey'); await page.getByTestId('gin-review-pass').fill('nope'); await page.getByTestId('gin-review-signin').click();
  await expect(page.getByTestId('gin-review-error')).toContainText('not recognised');
  await page.getByTestId('gin-review-pass').fill('grape-press-1'); await page.getByTestId('gin-review-signin').click();
  await expect(page.getByTestId('gin-review-row')).toHaveCount(1);
  await expect(page.getByTestId('gin-review-row')).toContainText('92% sure · 3 scans');
  await expect(page.getByTestId('gin-review-row')).toContainText('5012345678900');
  await page.getByTestId('gin-review-hide').click();
  await expect(page.getByRole('tab', { name: /Hidden \(2\)/ })).toBeVisible();
  await page.getByRole('tab', { name: /Hidden/ }).click();
  await page.getByTestId('gin-review-row').filter({ hasText: 'Joke Gin' }).getByTestId('gin-review-restore').click();
  expect(sets).toEqual([['x-hedgerow-dry', 'hidden'], ['x-joke-gin', 'live']]);
  // The Account screen links to it once signed in to review.
  await page.goto('http://localhost:4173/gin/#/account');
  await expect(page.getByRole('button', { name: /Review shared gins/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a gin\'s story plays once: on a scan before the result, and on adding, never on rating; it tells taste, origin and serve', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // each scene is shown finished and waits for a tap
  const { errors } = await open(page, { story: true, at: 'scan/label', api: { label: { gin: GIN('hendricks'), known: true, confidence: 94 } }, state: stateOf(['roku', 'silent-pool', 'tanqueray'], { roku: 5, 'silent-pool': 5, tanqueray: 2 }) });
  await page.getByTestId('gin-file').setInputFiles(PHOTO);
  const st = page.getByTestId('gin-story');
  await expect(st).toHaveAttribute('data-scene', 'bottle');
  await expect(page.getByTestId('gin-story-bottle')).toContainText("Hendrick's");
  const next = () => st.click({ position: { x: 300, y: 500 } });
  // With a GinDNA, the match is the second scene.
  await next(); await expect(st).toHaveAttribute('data-scene', 'you'); await expect(page.getByTestId('gin-story-score')).toContainText('%');
  await next(); await expect(page.getByTestId('gin-story-flavour')).toContainText('Leads with');
  await expect(page.getByTestId('gin-story-flavour')).toContainText('Floral');
  await next(); await expect(page.getByTestId('gin-story-botanicals')).toContainText('Cucumber');
  await next(); await expect(page.getByTestId('gin-story-place')).toContainText('Girvan, Ayrshire');
  // The pin sits on the map, where Girvan is.
  const pin = await page.getByTestId('gin-story-pin').evaluate((c) => [Number(c.getAttribute('cx')), Number(c.getAttribute('cy'))]);
  const want = await page.evaluate(() => GinStory.project(55.24, -4.86));
  expect(Math.abs(pin[0] - want[0]) + Math.abs(pin[1] - want[1])).toBeLessThan(0.01);
  await next(); await expect(page.getByTestId('gin-story-serve')).toContainText('Three thin cucumber slices');
  await expect(page.getByTestId('gin-story-serve')).toContainText('Indian tonic');
  // A tap on the left goes back; the end leads on to what the scan found.
  await st.click({ position: { x: 30, y: 500 } }); await expect(st).toHaveAttribute('data-scene', 'place');
  // After the serve, the story asks for a rating; given there, it is carried to the result.
  await next(); await next(); await expect(st).toHaveAttribute('data-scene', 'rate');
  await expect(page.getByTestId('gin-story-done')).toHaveText("I haven't tasted it yet");
  await page.getByTestId('gin-story-stars').getByRole('radio', { name: '4 stars' }).click();
  await expect(st).toHaveAttribute('data-scene', 'rate'); // a tap on a star doesn't move the story on
  await expect(page.getByTestId('gin-story-done')).toHaveText('Save my rating · 4.0 ★');
  await page.getByTestId('gin-story-done').click();
  await expect(page.getByTestId('gin-found-name')).toHaveText("Hendrick's");
  await expect(page.getByTestId('gin-save-rating')).toHaveText('Save my rating · 4.0 ★');
  // The serve line reads as one sentence, its label above it, nothing overlapping.
  const serve = await page.getByTestId('gin-found-serve').evaluate((c) => { const h = c.querySelector('.card-h').getBoundingClientRect(), p = c.querySelector('.serve-line').getBoundingClientRect(); return { below: p.top >= h.bottom - 1, wide: p.width > c.getBoundingClientRect().width * 0.7 }; });
  expect(serve).toEqual({ below: true, wide: true });
  // Seen once: adding it now goes straight to the gin, with the story there to play again.
  await page.getByTestId('gin-keep').click();
  await expect(page.getByTestId('gin-name')).toHaveText("Hendrick's");
  await page.getByTestId('gin-play-story').click(); await expect(st).toHaveAttribute('data-scene', 'bottle');
  await page.getByTestId('gin-story-skip').click(); await expect(page.getByTestId('gin-name')).toHaveText("Hendrick's");
  // Another gin, added from its own screen: its story plays. Rating one never starts a story: the drinker stays to set the tenth.
  await page.goto('http://localhost:4173/gin/#/gin/gin-mare'); await page.getByTestId('gin-add').click();
  await expect(page.getByTestId('gin-story-bottle')).toContainText('Gin Mare'); await page.getByTestId('gin-story-skip').click();
  await page.goto('http://localhost:4173/gin/#/gin/opihr'); await page.getByTestId('gin-stars').getByRole('radio', { name: '3 stars' }).click();
  await page.getByRole('button', { name: 'A tenth higher' }).click();
  await expect(page.getByTestId('gin-stars-value')).toHaveText('3.1'); await expect(page.getByTestId('gin-name')).toHaveText(/Opihr/); await expect(page.getByTestId('gin-story')).toHaveCount(0);
  expect(real(errors)).toEqual([]);
});

test('the story fits what it knows: no palate yet says how many to rate, and a gin with no known home has no map', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, { story: true, at: 'scan/label', api: { label: { gin: { ...HEDGEROW, country: 'Atlantis' }, known: false, confidence: 60, shared: false } } });
  await page.getByTestId('gin-file').setInputFiles(PHOTO);
  const scenes = await page.evaluate(() => GinStory.scenes({ ...GinCatalogue.get('hendricks'), place: null, country: 'Atlantis' }).map((s) => s.k));
  expect(scenes).toEqual(['bottle', 'you', 'flavour', 'botanicals', 'serve', 'rate']);
  expect(await page.evaluate(() => GinStory.scenes(GinCatalogue.get('hendricks')).every((s) => s.k === 'rate' || (s.ms >= 3800 && s.ms < 15000)))).toBe(true);
  const st = page.getByTestId('gin-story');
  // The match is always the second scene; with no GinDNA yet it shows where the match will be, never a made-up score.
  await st.click({ position: { x: 300, y: 500 } });
  await expect(st).toHaveAttribute('data-scene', 'you');
  await expect(page.getByTestId('gin-story-you')).toContainText('Rate 3 more gins');
  await expect(page.getByTestId('gin-story-nomatch')).toContainText('?');
  await expect(page.getByTestId('gin-story-score')).toHaveCount(0);
});

test('every catalogue gin has a home the story can pin', async () => {
  for (const g of CATALOGUE) { expect(g.place && g.place.name, g.id).toBeTruthy(); expect(Math.abs(g.place.lat) <= 72 && Math.abs(g.place.lng) <= 180, g.id).toBe(true); expect(g.place.line, g.id).toMatch(/\.$/); }
});

test('a scanned gin is drawn as its own bottle, and one added before bottles were read gets its sketch', async ({ page }) => {
  const bottle = { shape: 'squat', glass: '#8c2222', label: '#e2c48a', cap: '#c9a24a', ink: '#5a1414' };
  const old = { ...HEDGEROW, id: 'x-old-gin', name: 'Old Gin', bottle: undefined };
  const { calls } = await open(page, { at: 'scan/label', api: { label: { gin: { ...HEDGEROW, bottle }, known: false, confidence: 92, shared: true }, bottle: (b) => ({ bottle: b.name === 'Old Gin' ? { shape: 'tall', glass: '#2a63c4', label: '#dfe9fb', cap: '#9fb6d9', ink: '#123a7a' } : null }) },
    state: { shelf: { 'x-old-gin': { addedAt: 1, fill: 1 } }, custom: [old] } });
  await page.getByTestId('gin-file').setInputFiles(PHOTO);
  await expect(page.getByTestId('gin-found-name')).toHaveText('Hedgerow Dry');
  // The drawing uses the bottle that was read: its glass colour is in the picture.
  expect(await page.getByTestId('gin-found').locator('.found-art svg').innerHTML()).toContain('#8c2222');
  // The older gin on the shelf is asked about once, and redrawn.
  await expect.poll(() => calls.filter((c) => c.op === 'bottle').map((c) => c.name)).toEqual(['Old Gin']);
  await expect.poll(() => page.evaluate(() => GinCatalogue.get('x-old-gin').bottle.glass)).toBe('#2a63c4');
  await page.reload(); await page.waitForTimeout(2200);
  expect(calls.filter((c) => c.op === 'bottle').length).toBe(1); // kept on the device, not asked again
  expect(await page.evaluate(() => GinCatalogue.get('x-old-gin').bottle.shape)).toBe('tall');
});

test('two gins are only close when style, telling botanicals and strength agree, not just a shared flavour', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => { const g = (id) => GinCatalogue.get(id), sim = (a, b) => GinMatch.similarity(g(a), g(b));
    const sloe = g('sipsmith-sloe'), near = GinMatch.neighbours(sloe, GinCatalogue.all(), new Set(), 3);
    return { pink: sim('sipsmith-sloe', 'gordons-pink'), self: sim('sipsmith-sloe', 'sipsmith-sloe'), dry: sim('tanqueray', 'beefeater'), far: sim('tanqueray', 'sipsmith-sloe'), line: near[0].line }; });
  expect(r.self).toBe(100);
  expect(r.pink).toBeLessThan(80);       // both fruity, but a pink gin is not a sloe gin
  expect(r.dry).toBeGreaterThan(r.pink); // two London Drys are closer than that
  expect(r.far).toBeLessThan(r.pink);
  expect(r.line).toBeTruthy();
});

test('the review screen edits a shared gin and redraws its bottle', async ({ page }) => {
  const row = { ...HEDGEROW, id: 'x-hedgerow-dry', confidence: 92, scans: 2, status: 'live', first_seen: '2026-12-01T10:00:00Z', barcodes: [] };
  const { calls } = await open(page, { at: 'review', api: { review: { user: 'carey', gins: [row] }, review_edit: (b) => ({ ok: true, id: b.id, ...b.gin }), review_redraw: { ok: true, bottle: { v: 2, shape: 'squat', glass: '#8c2222', label: '#e2c48a', cap: '#c9a24a', ink: '#5a1414', finish: 'opaque' } } } });
  await page.evaluate(() => { localStorage.setItem('gin_admin_v1', JSON.stringify({ user: 'carey', pass: 'pw' })); }); await page.reload();
  await page.getByTestId('gin-review-edit').click();
  await page.getByTestId('gin-edit-name').fill('Hedgerow Dry Gin'); await page.getByTestId('gin-edit-fruit').fill('7'); await page.getByTestId('gin-edit-botanicals').fill('juniper, bramble, nettle');
  await page.getByTestId('gin-edit-save').click();
  await expect(page.locator('.review-name')).toHaveText('Hedgerow Dry Gin');
  const sent = calls.find((c) => c.op === 'review_edit');
  expect(sent).toMatchObject({ id: 'x-hedgerow-dry', gin: { name: 'Hedgerow Dry Gin', botanicals: ['juniper', 'bramble', 'nettle'], profile: { fruit: 7 } } });
  await page.getByTestId('gin-review-redraw').click();
  await expect.poll(() => page.getByTestId('gin-review-row').locator('svg.gin-bottle').innerHTML()).toContain('#8c2222');
});

test('keeping a new gin from a scan confirms it for everyone, sending back the reading and its ticket', async ({ page }) => {
  const { calls } = await open(page, { at: 'scan/label', api: { label: { gin: HEDGEROW, known: false, confidence: 55, shared: false, ticket: 'T1' }, confirm: { shared: true }, bottle: { bottle: null } } });
  await page.getByTestId('gin-file').setInputFiles(PHOTO);
  await expect(page.getByTestId('gin-found-name')).toHaveText('Hedgerow Dry');
  expect(calls.some((c) => c.op === 'confirm')).toBe(false); // looking isn't confirming
  await page.getByTestId('gin-keep').click();
  await expect.poll(() => calls.filter((c) => c.op === 'confirm').length).toBe(1);
  expect(calls.find((c) => c.op === 'confirm')).toMatchObject({ source: 'label', confidence: 55, ticket: 'T1', gin: { name: 'Hedgerow Dry' } });
});

test('the personal match counts strength, style and botanicals, not just which way the flavour leans', async ({ page }) => {
  await open(page, { state: stateOf(['sipsmith-sloe'], { 'sipsmith-sloe': 5, 'four-pillars-bloody-shiraz': 4, tanqueray: 1 }) });
  const r = await page.evaluate(() => { const pal = GinDNA.palate(), f = (id) => GinMatch.fit(pal, GinCatalogue.get(id)); return { pink: f('gordons-pink'), sloe: f('sipsmith-sloe'), dry: f('tanqueray') }; });
  expect(r.pink).toBeLessThan(90);          // fruity like the palate, but not a style or botanicals they've liked
  expect(r.sloe).toBeGreaterThan(r.pink);
  expect(r.dry).toBeLessThan(45);
});

test('a dark bottle is drawn with a pale rim so it shows on the dark ground; a pale one is not', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => { const svg = (glass) => GinBottle.svg({ name: 'A', bottle: { shape: 'classic', glass, label: '#eeeeee', cap: '#111111', ink: '#111111' } }); return { dark: /<path[^>]*stroke="rgba\(255,255,255,/.test(svg('#15131f')), pale: /<path d="M[^>]*fill="url\(#gb\d+g\)" stroke=/.test(svg('#e6ecea')) }; });
  expect(r).toEqual({ dark: true, pale: false });
});

/* The phone app (docs/ginterest-store.md): a fake Capacitor and a fake RevenueCat plugin stand in for the store. */
const fakeStore = (opts) => { const o = Object.assign({ owned: false, cancel: false }, opts); window.__rc = { calls: [] }; window.GIN_API_ORIGIN = '';
  const info = (on) => ({ customerInfo: { entitlements: { active: on ? { unlock: { identifier: 'unlock' } } : {} } } });
  // Capacitor's own script (in the vendor bundle) fills in window.Capacitor as it loads, as a browser: the fake keeps
  // its two answers whatever is written over them.
  const fake = { isNativePlatform: () => true, getPlatform: () => 'ios' }, cap = new Proxy({}, { get: (t, k) => (k in fake ? fake[k] : t[k]), set: (t, k, v) => { t[k] = v; return true; } });
  Object.defineProperty(window, 'Capacitor', { get: () => cap, set: () => {}, configurable: true });
  const P = { configure: async (c) => { window.__rc.calls.push(['configure', c.apiKey]); }, getCustomerInfo: async () => info(o.owned), logIn: async () => info(o.owned), logOut: async () => ({}),
    getOfferings: async () => ({ current: { lifetime: { identifier: '$rc_lifetime', product: { identifier: 'ginterest_lifetime', priceString: 'CA$12.99' } }, availablePackages: [] } }),
    purchasePackage: async (a) => { window.__rc.calls.push(['buy', a.aPackage.identifier]); if (o.cancel) { const e = new Error('cancelled'); e.userCancelled = true; throw e; } return info(true); },
    restorePurchases: async () => { window.__rc.calls.push(['restore']); return info(o.restore); } };
  // The vendor bundle sets window.VinterestNative when gin.js loads: the fake plugin is put in its place whenever it is read.
  let real; Object.defineProperty(window, 'VinterestNative', { get: () => Object.assign({}, real, { Purchases: P, StatusBar: null }), set: (v) => { real = v; }, configurable: true }); };
const SELLING = { config: { billing: { ios: 'appl_test', android: 'goog_test' }, selling: true, stores: { ios: 'https://apps.apple.com/app/id1', android: 'https://play.google.com/store/apps/details?id=app.ginterest' } } };

test('in the phone app the unlock is bought through the store: its price, a cancel, a purchase', async ({ page }) => {
  await page.addInitScript(fakeStore, { cancel: true });
  const { errors, calls } = await open(page, { api: SELLING, at: 'unlock' });
  await expect(page.getByTestId('gin-unlock-price')).toHaveText('CA$12.99');
  await expect(page.getByTestId('gin-unlock-go')).toHaveText('Unlock for CA$12.99');
  await expect(page.getByTestId('gin-unlock')).not.toContainText('Prototype');
  // Backing out of the store's sheet changes nothing and shows no error.
  await page.getByTestId('gin-unlock-go').click();
  await expect.poll(() => page.evaluate(() => window.__rc.calls.filter((c) => c[0] === 'buy').length)).toBe(1);
  await expect(page.getByTestId('gin-unlock-error')).toHaveCount(0);
  await expect(page.getByTestId('gin-unlock-go')).toBeVisible();
  // Restore with nothing bought says so.
  await page.getByTestId('gin-unlock-restore').click();
  await expect(page.getByTestId('gin-unlock-error')).toContainText('No earlier purchase');
  expect(await page.evaluate(() => window.__rc.calls[0])).toEqual(['configure', 'appl_test']);
  expect(calls.some((c) => c.op === 'config')).toBe(true);
  expect(real(errors)).toEqual([]);
});

test('a purchase unlocks, and one made before comes back when the app opens', async ({ page }) => {
  await page.addInitScript(fakeStore, {});
  await open(page, { api: SELLING, at: 'unlock' });
  await page.getByTestId('gin-unlock-go').click();
  await expect(page.getByTestId('gin-unlock')).toContainText("You're all set.");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('gin_state_v1')).unlocked)).toBe(true);
  // A fresh install on the same store account: the store already has it.
  await page.evaluate(() => localStorage.clear());
  await page.addInitScript(fakeStore, { owned: true });
  await page.reload();
  await expect(page.getByTestId('gin-unlock')).toContainText("You're all set.");
});

test('on the web, once the apps are selling, the unlock points at the stores and gives nothing away', async ({ page }) => {
  await open(page, { api: SELLING, at: 'unlock' });
  await expect(page.getByTestId('gin-unlock-stores')).toBeVisible();
  await expect(page.getByTestId('gin-unlock-go')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'App Store' })).toHaveAttribute('href', 'https://apps.apple.com/app/id1');
  await expect(page.getByRole('link', { name: 'Google Play' })).toHaveAttribute('href', /play\.google\.com/);
});

test('readings say who is asking, and a used-up month sends the free plan to the unlock', async ({ page }) => {
  const cap = (b) => ({ __status: 429, error: "You've used this month's 10 free scans. Lifetime access gives you 150 a month, or they come back on 1 January.", code: 'cap_reached', plan: 'free', group: 'light', cap: 10 });
  const errors = [], calls = [];
  await page.addInitScript(() => { window.GIN_STORY = 'off'; window.GIN_AGE = 'off'; });
  await page.route('**/gin-api', async (route) => { const b = JSON.parse(route.request().postData()); calls.push(b);
    if (b.op === 'catalogue') return route.fulfill({ json: { gins: [], barcodes: {} } });
    if (b.op === 'config') return route.fulfill({ json: { billing: null, selling: false, stores: {}, caps: { free: { light: 10, heavy: 3 }, unlocked: { light: 150, heavy: 20 } } } });
    return route.fulfill({ status: 429, json: cap(b) }); });
  await page.goto('http://localhost:4173/gin/#/discover');
  await page.getByTestId('gin-search').fill('some obscure gin'); await page.getByTestId('gin-search').press('Enter');
  await page.getByTestId('gin-ask').click();
  await expect(page.getByTestId('gin-unlock')).toBeVisible();
  // The unlock screen says what a month holds on each plan, from the server's numbers.
  await expect(page.getByTestId('gin-unlock-light')).toHaveText(/150 label scans and searches a month.*free: 10/);
  await expect(page.getByTestId('gin-unlock-heavy')).toHaveText(/20 shelf and bar-menu scans a month.*free: 3/);
  const sent = calls.find((c) => c.op === 'search');
  expect(sent.device).toMatch(/^[A-Za-z0-9-]{16,64}$/); expect(sent.unlocked).toBeUndefined(); expect(sent.token).toBeUndefined();
  // The same device id next time, and "unlocked" once it is.
  await page.getByTestId('gin-unlock-go').click();
  await page.goto('http://localhost:4173/gin/#/discover'); await page.reload();
  await page.getByTestId('gin-search').fill('another gin'); await page.getByTestId('gin-search').press('Enter');
  await page.getByTestId('gin-ask').click();
  await expect.poll(() => calls.filter((c) => c.op === 'search').length).toBe(2);
  const again = calls.filter((c) => c.op === 'search')[1];
  expect(again.device).toBe(sent.device); expect(again.unlocked).toBe(true);
});

test('Home says "Powered by" with Vinterest\'s logo under its own, and the profile points wine drinkers to it with the promo code', async ({ page }) => {
  const { errors } = await open(page);
  const powered = page.getByTestId('gin-powered');
  // "Powered by", then Vinterest's own logo; once it has gone, Ginterest's logo grows into its room.
  await expect(powered).toContainText('Powered by'); await expect(powered.locator('img')).toHaveAttribute('alt', 'Vinterest');
  expect(await powered.locator('img').evaluate((img) => img.decode().then(() => img.naturalWidth > 100))).toBe(true);
  const grow = await page.getByTestId('gin-logo').first().evaluate((el) => { const s = getComputedStyle(el); return { name: s.animationName, delay: parseFloat(s.animationDelay), fill: s.animationFillMode }; });
  expect(grow.name).toBe('logo-grow'); expect(grow.fill).toBe('both'); expect(grow.delay).toBeGreaterThan(4.5);
  // It comes in, stays and goes: an animation that ends, with its room kept so nothing moves.
  const anim = await powered.evaluate((el) => { const s = getComputedStyle(el); return { name: s.animationName, count: s.animationIterationCount, fill: s.animationFillMode, h: el.getBoundingClientRect().height }; });
  expect(anim.name).toBe('powered'); expect(anim.count).toBe('1'); expect(anim.fill).toBe('both'); expect(anim.h).toBeGreaterThan(5);
  await page.getByTestId('gin-account-open').click();
  const card = page.getByTestId('gin-vinterest');
  await expect(card).toContainText('Enjoy wine too?'); await expect(card).toContainText('Check out Vinterest'); await expect(card).toContainText('a month of Pro, free');
  await expect(page.getByTestId('gin-vinterest-code')).toHaveText('GINTREST');
  await expect(page.getByTestId('gin-vinterest-get')).toHaveAttribute('href', 'https://vinterest.app/get');
  expect(real(errors)).toEqual([]);
});

test('a rating goes to a tenth: a star for the whole number, then − and + a tenth at a time', async ({ page }) => {
  const { errors } = await open(page, { state: stateOf(['hendricks']), at: 'gin/hendricks' });
  const stars = page.getByTestId('gin-stars');
  await expect(page.getByTestId('gin-stars-fine')).toHaveCount(0);
  await stars.getByRole('radio', { name: '4 stars' }).click();
  await expect(page.getByTestId('gin-stars-value')).toHaveText('4.0');
  await page.getByRole('button', { name: 'A tenth higher' }).click(); await page.getByRole('button', { name: 'A tenth higher' }).click();
  await expect(page.getByTestId('gin-stars-value')).toHaveText('4.2');
  expect(await page.evaluate(() => GinShelf.rating('hendricks').stars)).toBe(4.2);
  // Four full stars and a fifth filled by the part.
  await expect(stars.locator('button.on')).toHaveCount(4); await expect(stars.locator('button.part')).toHaveCount(1);
  expect(await stars.locator('button.part').evaluate((el) => el.style.getPropertyValue('--f'))).toBe('20%');
  // It stops at 5.0 and 1.0, and is shown as a number wherever the rating is.
  await stars.getByRole('radio', { name: '5 stars' }).click(); await expect(page.getByRole('button', { name: 'A tenth higher' })).toBeDisabled();
  await page.getByRole('button', { name: 'A tenth lower' }).click(); await expect(page.getByTestId('gin-stars-value')).toHaveText('4.9');
  await stars.getByRole('radio', { name: '1 star' }).click(); await expect(page.getByRole('button', { name: 'A tenth lower' })).toBeDisabled();
  await page.evaluate(() => { GinShelf.rate('hendricks', 4.26); });
  expect(await page.evaluate(() => GinShelf.rating('hendricks').stars)).toBe(4.3);
  await page.goto('http://localhost:4173/gin/#/shelf'); await expect(page.getByTestId('gin-shelf-screen')).toBeVisible();
  expect(real(errors)).toEqual([]);
});

test('Your shelf has its own tab: from Home too, as shelves or a list, in three orders, with GinDNA a tap away', async ({ page }) => {
  const { errors } = await open(page, { state: stateOf(['hendricks', 'roku', 'tanqueray', 'gin-mare', 'plymouth'], { hendricks: 4.2, roku: 4.7, tanqueray: 2 }) });
  await page.getByTestId('gin-home-open-shelf').click();
  await expect(page.getByTestId('gin-shelf-screen')).toBeVisible(); await expect(page).toHaveURL(/#\/shelf$/);
  await expect(page.getByTestId('gin-shelf-total')).toHaveText('5 bottles · 3 of them rated');
  // Shelves of four: five bottles stand on two.
  await expect(page.getByTestId('gin-shelf-row')).toHaveCount(2);
  await expect(page.getByTestId('gin-shelf-boards')).toContainText('4.7 ★');
  // The list, top rated first, then by name; the choice is kept.
  // The bottles come first: no scan buttons here (scanning has its tab), and how they are shown is behind one button.
  await expect(page.getByTestId('gin-shelf-screen').getByRole('button', { name: /scan/i })).toHaveCount(0);
  await expect(page.getByTestId('gin-shelf-tools-panel')).toHaveCount(0);
  await page.getByTestId('gin-shelf-tools').click(); await expect(page.getByTestId('gin-shelf-tools')).toHaveText('Done');
  await page.getByTestId('gin-shelf-list').click(); await page.getByTestId('gin-shelf-rated').click();
  const names = () => page.getByTestId('gin-shelf-list').last().locator('.row-name').allTextContents().then((a) => a.map((t) => t.replace(/Shelf$/, '').trim()));
  expect((await names()).slice(0, 3)).toEqual(['Roku', "Hendrick's", 'Tanqueray London Dry'].map((n) => expect.stringContaining(n.split(' ')[0])));
  await expect(page.locator('[data-testid=gin-row]').first()).toContainText('4.7 ★'); await expect(page.locator('[data-testid=gin-row]').last()).toContainText('Not rated');
  await page.getByTestId('gin-shelf-name').click();
  const az = await names(); expect([...az].sort((a, b) => a.localeCompare(b))).toEqual(az);
  await page.reload();
  await expect(page.locator('[data-testid=gin-row]')).toHaveCount(5); await page.getByTestId('gin-shelf-tools').click(); await expect(page.getByTestId('gin-shelf-name')).toHaveClass(/on/); await page.getByTestId('gin-shelf-tools').click();
  // A bottle opens its gin; GinDNA has the same door at the top, and its three things to do are "Your Ginsights".
  await page.locator('[data-testid=gin-row]').first().click(); await expect(page).toHaveURL(/#\/gin\//);
  // The Shelf tab is always a tap away, and GinDNA (with "Your Ginsights") opens from it.
  await page.getByTestId('gin-tab-shelf').click(); await expect(page.getByTestId('gin-shelf-screen')).toBeVisible();
  await expect(page.getByTestId('gin-tab-shelf')).toHaveAttribute('aria-current', 'page');
  // Shelf and GinDNA are the tab's two halves, switched at the top of both.
  await expect(page.getByTestId('gin-shelf-tabs').getByRole('tab', { selected: true })).toHaveText('Shelf');
  await page.getByTestId('gin-shelf-dna').click();
  await expect(page.getByTestId('gin-shelf-tabs').getByRole('tab', { selected: true })).toHaveText('GinDNA');
  await expect(page.getByTestId('gin-rules')).toContainText('Your Ginsights'); await expect(page.getByTestId('gin-tab-shelf')).toHaveAttribute('aria-current', 'page');
  expect(real(errors)).toEqual([]);
});

test('one gin, one entry: a scan kept under another spelling joins the catalogue\'s gin, and is never its own neighbour', async ({ page }) => {
  const twin = { ...HEDGEROW, id: 'x-whitley-neill-rhubarb-and-ginger-gin', name: 'Whitley Neill Rhubarb & Ginger Gin', custom: true, profile: { ...HEDGEROW.profile, fruit: 8 } };
  const state = { ...stateOf([twin.id, 'hendricks'], { [twin.id]: 4.4, hendricks: 4, tanqueray: 2 }), custom: [twin], barcodes: { '5011166057000': twin.id } };
  const { errors } = await open(page, { state, at: 'discover' });
  // What they had under the scan's id is the catalogue gin's now: the bottle, the rating, the barcode. The copy is gone.
  const now = await page.evaluate(() => { const s = GinShelf.state(); return { shelf: Object.keys(s.shelf).sort(), stars: (s.ratings['whitley-neill-rhubarb'] || {}).stars, old: s.ratings['x-whitley-neill-rhubarb-and-ginger-gin'] || null, custom: s.custom.length, code: s.barcodes['5011166057000'], listed: GinCatalogue.all().filter((g) => /whitley neill rhubarb/i.test(g.name)).map((g) => g.id) }; });
  expect(now).toEqual({ shelf: ['hendricks', 'whitley-neill-rhubarb'], stars: 4.4, old: null, custom: 0, code: 'whitley-neill-rhubarb', listed: ['whitley-neill-rhubarb'] });
  // "For you" doesn't offer them the gin they own (it had, at 89%, as the catalogue's copy of their scan).
  await expect(page.getByTestId('gin-foryou').getByTestId('gin-row').first()).toBeVisible();
  await expect(page.getByTestId('gin-foryou')).not.toContainText(/Whitley Neill Rhubarb/i);
  // Its neighbours never include itself, under any id or spelling.
  const near = await page.evaluate(() => { const seed = GinCatalogue.get('whitley-neill-rhubarb'), twin = { ...seed, id: 'x-other', name: 'The Whitley Neill Rhubarb and Ginger Gin' };
    return GinMatch.neighbours(seed, [...GinCatalogue.all(), twin], new Set(), 50).map((n) => n.gin.id); });
  expect(near).not.toContain('whitley-neill-rhubarb'); expect(near).not.toContain('x-other'); expect(near.length).toBeGreaterThan(10);
  // A shared gin that is a shipped one under another spelling isn't listed twice either.
  expect(await page.evaluate(() => GinMatch.sameKey('The Botanist Gin') === GinMatch.sameKey('The Botanist'))).toBe(true);
  expect(real(errors)).toEqual([]);
});

test('picking another gin on Discover starts its neighbours from the closest, not where the last row was scrolled to', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, { state: stateOf(['hendricks', 'tanqueray', 'gin-mare']), at: 'discover' });
  const row = page.getByTestId('gin-like').locator('.scroller');
  await row.evaluate((el) => { el.scrollLeft = 600; });
  await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(200);
  const other = page.getByTestId('gin-seeds').locator('.board-slot:not(.on)').first();
  await other.click();
  await expect.poll(() => page.getByTestId('gin-like').locator('.scroller').evaluate((el) => el.scrollLeft)).toBe(0);
  // The first tile is the best match: the scores run downward.
  const scores = (await page.getByTestId('gin-like').locator('.score').allTextContents()).map((t) => parseInt(t, 10));
  expect(scores).toEqual([...scores].sort((a, b) => b - a));
});

test('botanicals start with a capital however a scan wrote them, for gins kept before and after', async ({ page }) => {
  const old = { ...HEDGEROW, id: 'x-lower-case', name: 'Lower Case', custom: true, botanicals: ['juniper', 'gunpowder tea', 'Sardinian citrus'] };
  await open(page, { state: { ...stateOf([old.id]), custom: [old] }, shared: { gins: [{ ...HEDGEROW, id: 'x-shared-lower', name: 'Shared Lower', botanicals: ['coriander seed', 'Lemon'] }], barcodes: {} } });
  await expect.poll(() => page.evaluate(() => (GinCatalogue.get('x-shared-lower') || {}).botanicals)).toEqual(['Coriander seed', 'Lemon']);
  expect(await page.evaluate(() => GinCatalogue.get('x-lower-case').botanicals)).toEqual(['Juniper', 'Gunpowder tea', 'Sardinian citrus']);
  expect(await page.evaluate(() => GinScan.clean({ name: 'New One', botanicals: ['  angelica root', 'ORRIS', ''] }).botanicals)).toEqual(['Angelica root', 'ORRIS']);
});

test('the story\'s map closes in on the town a scan read, and its land has no bands across it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const gin = { ...HEDGEROW, country: 'Ireland', distillery: 'The Shed Distillery', place: { name: 'Drumshanbo, County Leitrim', lat: 54.05, lng: -8.04 } };
  await open(page, { story: true, at: 'scan/label', api: { label: { gin, known: false, confidence: 60, shared: false } } });
  await page.getByTestId('gin-file').setInputFiles(PHOTO);
  const st = page.getByTestId('gin-story');
  for (let i = 0; i < 8 && (await st.getAttribute('data-scene')) !== 'place'; i++) await st.click({ position: { x: 300, y: 500 } });
  await expect(st).toHaveAttribute('data-scene', 'place');
  await expect(st).toContainText('Drumshanbo, County Leitrim'); await expect(st).toContainText('Ireland'); await expect(st).toContainText('Made by The Shed Distillery.');
  // The pin is on the town, in the west of Ireland, and the picture is closed in further than for a country alone.
  const pin = await page.getByTestId('gin-story-pin').evaluate((el) => ({ x: Number(el.getAttribute('cx')), y: Number(el.getAttribute('cy')) }));
  const want = await page.evaluate(() => GinStory.project(54.05, -8.04));
  expect(pin.x).toBeCloseTo(want[0], 1); expect(pin.y).toBeCloseTo(want[1], 1);
  expect(await page.locator('.st-zoom').evaluate((el) => el.style.getPropertyValue('--to'))).toContain('scale(9)');
  // No ring of land runs the width of the map (a coast flattened or wrapped across the date line drew a bar).
  const widest = await page.evaluate(() => Math.max(...GinStory.MAP.land.split('Z').filter(Boolean).map((ring) => { const pts = ring.replace(/^M/, '').split('L').map((p) => p.split(',').map(Number));
    let flat = 0, run = 0; for (let i = 1; i < pts.length; i++) { if (pts[i][1] === pts[i - 1][1]) { run += Math.abs(pts[i][0] - pts[i - 1][0]); flat = Math.max(flat, run); } else run = 0; } return flat; })));
  expect(widest).toBeLessThan(GIN_MAP_W / 6);
});
const GIN_MAP_W = 720;
test('a scan\'s result: a rating can be saved without adding the gin to the shelf, and the buttons are one size', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { errors } = await open(page, { at: 'scan/label', api: { label: { gin: GIN('hendricks'), known: true, confidence: 95, shared: false } } });
  await page.getByTestId('gin-file').setInputFiles(PHOTO);
  const found = page.getByTestId('gin-found');
  await expect(page.getByTestId('gin-found-name')).toHaveText("Hendrick's");
  // Before a rating: add it, or just look. Both the same height.
  await expect(page.getByTestId('gin-save-rating')).toHaveCount(0);
  const heights = () => found.locator('.actions.col .btn').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height)));
  expect(await heights()).toEqual([50, 50]);
  // Rated: saving the rating is the first button, and says the number.
  await found.getByRole('radio', { name: '4 stars' }).click(); await page.getByRole('button', { name: 'A tenth lower' }).click();
  await expect(page.getByTestId('gin-save-rating')).toHaveText('Save my rating · 3.9 ★');
  await expect(page.getByTestId('gin-keep')).toHaveText('Save it and add to my shelf'); await expect(page.getByTestId('gin-look')).toHaveCount(0);
  expect(await heights()).toEqual([50, 50]);
  await page.getByTestId('gin-save-rating').click();
  // Kept as a rating only: on the gin's page, not on the shelf, no story in between.
  await expect(page.getByTestId('gin-name')).toHaveText("Hendrick's"); await expect(page.getByTestId('gin-stars-value')).toHaveText('3.9');
  expect(await page.evaluate(() => ({ stars: GinShelf.rating('hendricks').stars, owned: GinShelf.owned('hendricks') }))).toEqual({ stars: 3.9, owned: false });
  expect(real(errors)).toEqual([]);
});

test('before anything else, the drinker says they are of legal drinking age, once', async ({ page }) => {
  const { errors } = await open(page, { age: true });
  await expect(page.getByTestId('gin-age')).toBeVisible(); await expect(page.getByTestId('gin-home')).toHaveCount(0); await expect(page.locator('#tabs')).toHaveCount(0);
  await page.getByTestId('gin-age-no').click(); await expect(page.getByTestId('gin-age')).toContainText('only for people of legal drinking age');
  await expect(page.getByTestId('gin-age-yes')).toHaveCount(0);
  // The policy can be read without answering.
  await page.getByRole('button', { name: 'Privacy' }).click(); await expect(page.getByTestId('gin-privacy')).toContainText('What Ginterest keeps');
  await page.goBack(); await expect(page.getByTestId('gin-age')).toBeVisible();
  if (await page.getByRole('button', { name: 'I tapped the wrong one' }).count()) await page.getByRole('button', { name: 'I tapped the wrong one' }).click();
  // They say where they are: it sets the age asked about and, later, the shops. Nothing is looked up.
  await page.getByTestId('gin-country').selectOption('US'); await expect(page.getByTestId('gin-age-q')).toHaveText('Are you 21 or over?');
  await page.getByTestId('gin-country').selectOption('OTHER'); await expect(page.getByTestId('gin-age-q')).toHaveText('Are you of legal drinking age where you live?');
  await page.getByTestId('gin-country').selectOption('AU'); await expect(page.getByTestId('gin-age-q')).toHaveText('Are you 18 or over?');
  await page.getByTestId('gin-age-yes').click();
  await expect(page.getByTestId('gin-home')).toBeVisible();
  await page.reload(); await expect(page.getByTestId('gin-home')).toBeVisible(); await expect(page.getByTestId('gin-age')).toHaveCount(0);
  // A gin's page offers that country's shops, each a search for the gin; changing country changes them.
  await page.goto('http://localhost:4173/gin/#/gin/hendricks');
  expect(await page.getByTestId('gin-shop').allInnerTexts()).toEqual([expect.stringMatching(/dan murphy/i), expect.stringMatching(/bws/i)]);
  expect(await page.getByTestId('gin-shop').first().getAttribute('href')).toBe('https://www.danmurphys.com.au/search?searchTerm=Hendrick\'s%20gin');
  await page.goto('http://localhost:4173/gin/#/account'); await page.getByTestId('gin-country-change').selectOption('GB');
  await page.goto('http://localhost:4173/gin/#/gin/hendricks');
  expect((await page.getByTestId('gin-shop').allInnerTexts()).join(' ')).toMatch(/Master of Malt.*Whisky Exchange/si);
  await page.goto('http://localhost:4173/gin/#/account'); await page.getByTestId('gin-country-change').selectOption('OTHER');
  await page.goto('http://localhost:4173/gin/#/gin/hendricks');
  await expect(page.getByTestId('gin-shop')).toHaveCount(1); await expect(page.getByTestId('gin-buy')).not.toContainText('commission');
  expect(real(errors)).toEqual([]);
});

test('Home is the next best thing to do, for where the drinker is, and never a gin they have already rated', async ({ page }) => {
  const at = async (state, seen) => { await page.evaluate(([s, d]) => { localStorage.clear(); if (s) localStorage.setItem('gin_state_v1', JSON.stringify(s)); if (d) localStorage.setItem('gin_dna_seen', '1'); }, [state, seen]); await page.goto('http://localhost:4173/gin/'); await page.reload(); await page.waitForSelector('[data-testid=gin-home]'); return page.getByTestId('gin-home').getAttribute('data-next'); };
  let { errors } = await open(page);
  // Someone new: three steps and one thing to do, said once (the tab bar's own scan button aside).
  expect(await page.getByTestId('gin-home').getAttribute('data-next')).toBe('first');
  await expect(page.getByTestId('gin-steps').locator('li')).toHaveCount(3);
  await expect(page.getByTestId('gin-free-line')).toHaveText(/Free to start: 10 scans a month and 8 bottles/);
  await expect(page.getByTestId('gin-home').getByRole('button', { name: 'Scan a gin' })).toHaveCount(1);
  // Bottles but too few stars: rate them, right there, and each star counts down.
  expect(await at(stateOf(['hendricks', 'tanqueray', 'roku']))).toBe('rate');
  await expect(page.getByTestId('gin-hero')).toContainText('Rate 3 more gins');
  await expect(page.getByTestId('gin-hero').getByRole('button', { name: /scan/i })).toHaveCount(0); // the tab bar has it
  // One bottle at a time, large enough to recognise, with the whole rating control: a star, then tenths. Nothing is
  // saved until Save.
  const rater = page.getByTestId('gin-home-rate'), first = await rater.getAttribute('data-gin');
  expect((await rater.locator('.rater-art svg').boundingBox()).height).toBeGreaterThan(140);
  await expect(page.getByTestId('gin-home-rate-save')).toBeDisabled();
  await rater.getByRole('radio', { name: '4 stars' }).click(); await rater.getByRole('button', { name: 'A tenth higher' }).click(); await rater.getByRole('button', { name: 'A tenth higher' }).click();
  await expect(rater.getByTestId('gin-stars-value')).toHaveText('4.2'); await expect(page.getByTestId('gin-home-rate-save')).toHaveText('Save 4.2 ★');
  expect(await page.evaluate((id) => GinShelf.rating(id), first)).toBeFalsy();
  await page.getByTestId('gin-home-rate-save').click();
  expect(await page.evaluate((id) => GinShelf.rating(id).stars, first)).toBe(4.2);
  await expect(page.getByTestId('gin-hero')).toContainText('Rate 2 more gins'); expect(await rater.getAttribute('data-gin')).not.toBe(first);
  await expect(rater.getByTestId('gin-stars-value')).toHaveCount(0); // the next bottle starts unrated
  // One they haven't tasted is passed over, not rated; with none left there is somewhere else to go.
  const second = await rater.getAttribute('data-gin');
  await page.getByTestId('gin-home-rate-skip').click(); expect(await rater.getAttribute('data-gin')).not.toBe(second);
  expect(await page.evaluate((id) => GinShelf.rating(id), second)).toBeFalsy();
  await page.getByTestId('gin-home-rate-skip').click(); await expect(rater).toContainText("Nothing left here that you've tasted"); await expect(rater.getByRole('button', { name: "Scan one you've tried" })).toBeVisible();
  // Enough stars and the GinDNA not yet opened: meet it. Opening it is what moves Home on.
  const rated = { hendricks: 5, tanqueray: 2, 'malfy-limone': 4, roku: 5 };
  expect(await at(stateOf(['hendricks', 'tanqueray', 'malfy-limone', 'roku'], rated))).toBe('dna');
  await expect(page.getByTestId('gin-hero')).toContainText('your GinDNA is ready'); await expect(page.getByTestId('gin-home-dna')).toHaveCount(0); // not twice
  await page.getByTestId('gin-hero-dna').click(); await expect(page.getByTestId('gin-rules')).toBeVisible();
  await page.goto('http://localhost:4173/gin/'); await page.reload();
  expect(await page.getByTestId('gin-home').getAttribute('data-next')).toBe('learn');
  // A GinDNA and no bottles: one photo of the shelf. Bottles without stars: rate those.
  expect(await at(stateOf([], rated), true)).toBe('shelf'); await page.getByTestId('gin-hero-shelf').click(); await expect(page.getByTestId('gin-mode-shelf')).toHaveAttribute('aria-selected', 'true');
  expect(await at(stateOf(['hendricks', 'tanqueray', 'malfy-limone', 'roku', 'plymouth'], rated), true)).toBe('unrated');
  await expect(page.getByTestId('gin-home-rate-name')).toContainText('Plymouth'); await expect(page.getByTestId('gin-home-rate')).toContainText('One to rate');
  // Everything done: learn. GinDNA is right under the hero, since it has no tab of its own.
  expect(await at(stateOf(['hendricks', 'tanqueray', 'malfy-limone', 'roku'], rated), true)).toBe('learn');
  await expect(page.getByTestId('gin-hero')).toContainText('Up next'); await expect(page.getByTestId('gin-home-level')).toHaveCount(0); // Learn isn't said twice
  const order = await page.evaluate(() => [...document.querySelectorAll('[data-testid=gin-hero], [data-testid=gin-home-dna], [data-testid=gin-home-bar], [data-testid=gin-home-foryou]')].map((e) => e.dataset.testid));
  expect(order.slice(0, 2)).toEqual(['gin-hero', 'gin-home-dna']); await expect(page.getByTestId('gin-home-dna')).toContainText('Open');
  // Gins to try are never ones already rated or kept, here or in Discover's "For you".
  const tried = ['HENDRICK\'S', 'TANQUERAY LONDON DRY', 'MALFY CON LIMONE', 'ROKU'];
  const listed = (await page.getByTestId('gin-home-foryou').locator('.row-name').allInnerTexts()).map((n) => n.toUpperCase());
  expect(listed.length).toBe(3); expect(new Set(listed).size).toBe(3); for (const t of tried) expect(listed).not.toContain(t);
  // A gin rated but not kept on the shelf is still not offered again.
  expect(await at(stateOf(['hendricks', 'tanqueray'], { ...rated, caorunn: 4.5, brockmans: 4 }), true)).toBe('learn');
  const again = (await page.getByTestId('gin-home-foryou').locator('.row-name').allInnerTexts()).map((n) => n.toUpperCase());
  expect(again).not.toContain('CAORUNN'); expect(again).not.toContain('BROCKMANS');
  await page.evaluate(() => { location.hash = '#/discover'; }); await page.waitForSelector('[data-testid=gin-foryou]');
  const fy = (await page.getByTestId('gin-foryou').locator('.row-name').allInnerTexts()).map((n) => n.toUpperCase());
  expect(fy.length).toBeGreaterThan(3); expect(fy).not.toContain('CAORUNN'); expect(fy).not.toContain('BROCKMANS'); expect(fy).not.toContain('ROKU');
  // Every course mastered: then, and only then, a gin to try leads, and it is one they haven't rated.
  expect(await page.evaluate(() => GinNext.pick({ rated: 5, needed: 0, shelf: 4, unrated: 0, dnaSeen: true, coursesLeft: 0, hasNext: true }))).toBe('next');
  // The tabs: the shelf has one, GinDNA doesn't.
  expect(await page.locator('#tabs .tab').allInnerTexts()).toEqual(['HOME', 'DISCOVER', 'SHELF', 'LEARN'].map((t) => expect.stringMatching(new RegExp(t, 'i'))));
  expect(real(errors)).toEqual([]);
});

test('"At a bar?" can be put away, and comes back only after 14 days without a menu scanned', async ({ page }) => {
  await open(page);
  await expect(page.getByTestId('gin-home-bar')).toContainText('Scan the gin list');
  await page.getByTestId('gin-home-bar').locator('.bar-go').click(); await expect(page.getByTestId('gin-mode-menu')).toHaveAttribute('aria-selected', 'true');
  await page.goBack(); await page.getByTestId('gin-home-bar-off').click(); await expect(page.getByTestId('gin-home-bar')).toHaveCount(0);
  await page.reload(); await expect(page.getByTestId('gin-home')).toBeVisible(); await expect(page.getByTestId('gin-home-bar')).toHaveCount(0);
  const day = 864e5, shown = (off, menu) => page.evaluate(([o, m]) => { const now = Date.now(); localStorage.setItem('gin_bar_dismissed', String(now - o)); if (m == null) localStorage.removeItem('gin_menu_at'); else localStorage.setItem('gin_menu_at', String(now - m)); return GinNext.barShown(now); }, [off, menu]);
  expect(await shown(13 * day, null)).toBe(false);          // still put away
  expect(await shown(15 * day, null)).toBe(true);           // back after 14 days with no menu scanned
  expect(await shown(15 * day, 2 * day)).toBe(false);       // a menu two days ago: they know it's there
  expect(await shown(40 * day, 15 * day)).toBe(true);
});

test('buttons that stand side by side are the same size, whatever they say', async ({ page }) => {
  await open(page);
  const same = async (sel) => { const w = await page.locator(sel).evaluateAll((els) => els.map((e) => [Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)])); expect(w.length).toBeGreaterThan(1); expect(new Set(w.map(String)).size, sel + ' ' + JSON.stringify(w)).toBe(1); };
  await same('[data-testid=gin-hero] .hero-ctas .btn');                                   // "Scan a gin" and "Browse gins"
  await page.evaluate(() => { location.hash = '#/learn'; }); await page.waitForSelector('.course-btns');
  await same('.course-btns >> nth=0 >> .btn');                                            // "Study" and "Quiz"
  await page.evaluate(() => { location.hash = '#/gin/roku'; }); await page.waitForSelector('[data-testid=gin-detail] .actions');
  await same('[data-testid=gin-detail] .actions .btn');
});

test('Discover says which percentage is which, lists a gin once, and keeps the whole catalogue short until asked', async ({ page }) => {
  await open(page, { at: 'discover', state: stateOf(['hendricks', 'tanqueray', 'malfy-limone', 'roku'], { hendricks: 5, tanqueray: 2, 'malfy-limone': 4, roku: 5 }) });
  await expect(page.getByTestId('gin-like').locator('.score i').first()).toHaveText('similar');
  await expect(page.getByTestId('gin-foryou').locator('.score i').first()).toHaveText('match');
  const names = (id) => page.getByTestId(id).locator('.row-name').allInnerTexts();
  const forYou = await names('gin-foryou'), round = await page.getByTestId('gin-roundout').count() ? await names('gin-roundout') : [];
  round.forEach((n) => expect(forYou).not.toContain(n));
  if (round.length) expect(await page.getByTestId('gin-roundout').innerText()).not.toMatch(/different take on flavours you already like/i);
  // All gins: eight rows, then the rest on request.
  await expect(page.getByTestId('gin-grid').getByTestId('gin-row')).toHaveCount(8);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThan(6500); // it was over 11,000
  await page.getByTestId('gin-all').click();
  expect(await page.getByTestId('gin-grid').getByTestId('gin-row').count()).toBeGreaterThan(40);
});

test('a gin\'s page leads with the match and why, keeps the bottle\'s controls by the shelf button, and calls its neighbours "Similar gins"', async ({ page }) => {
  await open(page, { at: 'gin/hendricks', state: stateOf(['hendricks', 'tanqueray', 'malfy-limone', 'roku'], { hendricks: 5, tanqueray: 2, 'malfy-limone': 4, roku: 5 }) });
  await expect(page.getByTestId('gin-fit')).toHaveText(/\d+%\s*match for your taste/i); await expect(page.getByTestId('gin-fit')).toContainText('It leads with');
  const y = (id) => page.getByTestId(id).evaluate((el) => el.getBoundingClientRect().top + scrollY);
  const order = [await y('gin-fit'), await y('gin-mine'), await y('gin-stars'), await y('gin-serve'), await y('gin-neighbours'), await y('gin-buy')]; // the rating before the reading matter
  expect(order).toEqual([...order].sort((a, b) => a - b));
  await expect(page.getByTestId('gin-neighbours')).toContainText('Similar gins'); await expect(page.getByTestId('gin-neighbours').locator('.score i').first()).toHaveText('similar');
  await page.getByRole('button', { name: /On your shelf/ }).click(); await expect(page.getByTestId('gin-shelf-screen')).toBeVisible();
});

test('the account screen has what a store asks for, and Learn is two views', async ({ page }) => {
  await open(page, { at: 'account' });
  await expect(page.getByTestId('gin-usage')).toContainText('0 of 10'); await expect(page.getByTestId('gin-usage')).toContainText('0 of 3');
  await expect(page.getByTestId('gin-version')).toHaveText(/Ginterest \d+\.\d+\.\d+.*drink responsibly/i);
  await page.getByTestId('gin-open-privacy').click(); await expect(page.getByTestId('gin-privacy')).toContainText('Deleting it');
  await page.goBack(); await page.getByTestId('gin-open-terms').click(); await expect(page.getByTestId('gin-terms')).toContainText('legal drinking age');
  await page.goto('http://localhost:4173/gin/#/learn');
  await expect(page.getByTestId('gin-courses')).toBeVisible(); await expect(page.getByTestId('gin-wheel')).toHaveCount(0);
  await page.getByTestId('gin-learn-guide').click();
  await expect(page.getByTestId('gin-wheel')).toBeVisible(); await expect(page.getByTestId('gin-courses')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThan(5200); // it was over 6,000 as one page
});

test('an insight needs two rated gins of a style, and a country is written plainly', async ({ page }) => {
  await open(page, { state: stateOf(['sipsmith-sloe', 'hendricks', 'roku', 'gin-mare'], { 'sipsmith-sloe': 5, hendricks: 5, roku: 4.5, 'gin-mare': 4 }) });
  const rules = await page.evaluate(() => GinDNA.rules(GinShelf.palate()).map((r) => r.what));
  expect(rules).not.toContain('Sloe'); expect(rules).toContain('Contemporary');
  expect(await page.evaluate(() => ['Australia (Tasmania)', 'England, Great Britain', 'Japan'].map((c) => GinScan.clean({ name: 'X', country: c }).country))).toEqual(['Australia', 'England', 'Japan']);
});

test('the story lays the drinker\'s chart over the gin\'s and says the match, and draws the glass it recommends', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, { story: true, at: 'story/hendricks', state: stateOf(['roku', 'silent-pool', 'tanqueray'], { roku: 5, 'silent-pool': 4.5, tanqueray: 2 }) });
  const st = page.getByTestId('gin-story');
  for (let i = 0; i < 6 && (await st.getAttribute('data-scene')) !== 'flavour'; i++) await st.click({ position: { x: 300, y: 500 } });
  await expect(page.getByTestId('gin-story-mine').locator('polygon.cmp')).toHaveCount(1);
  await expect(page.getByTestId('gin-story-match')).toHaveText(/\d+% match\./); await expect(page.getByTestId('gin-story-match')).toContainText('your GinDNA');
  // With no GinDNA there is nothing to lay over it.
  expect(await page.evaluate(() => { const s = GinShelf.state(); const saved = JSON.stringify(s.ratings); s.ratings = {}; const f = GinStory.scenes(GinCatalogue.get('hendricks')).find((x) => x.k === 'flavour'); s.ratings = JSON.parse(saved); return [f.you, f.pal]; })).toEqual([null, null]);
  // The glass: a wine glass, copa or coupe is the bowl on a stem; a highball is tall; a tumbler is short.
  expect(await page.evaluate(() => ['Large wine glass', 'Copa', 'Coupe', 'Highball', 'Collins glass', 'Rocks glass', 'Tumbler'].map((glass) => GinStory.glass({ serve: { glass } })))).toEqual(['copa', 'copa', 'copa', 'tall', 'tall', 'short', 'short']);
  // A gin already rated isn't asked about again.
  expect(await page.evaluate(() => [GinStory.scenes(GinCatalogue.get('roku')).some((x) => x.k === 'rate'), GinStory.scenes(GinCatalogue.get('hendricks')).some((x) => x.k === 'rate')])).toEqual([false, true]);
});

test('botanicals are named for what they are: the Gin Foundry wheel\'s are covered, and look-alike words don\'t cross', async ({ page }) => {
  await open(page);
  const of = (names) => page.evaluate((ns) => ns.map((n) => (GinBotanicals.of(n) || {}).id || null), names);
  // "Rose" is not in "rosemary", "fir" not in "kaffir", "grape" not "grapefruit", "pine" and "apple" not "pineapple".
  expect(await of(['Rosemary', 'Rose petal', 'Kaffir lime leaves', 'Douglas fir', 'Grapefruit peel', 'Grape', 'Pineapple', 'Pine needles', 'Peppermint', 'Pink peppercorn', 'Lemon verbena', 'Lemon peel', 'Green tea', 'Steamed rice']))
    .toEqual(['herbs', 'rose', 'lemon-herbs', 'conifer', 'citrus-peel', 'grape', 'stone-fruit', 'conifer', 'mint', 'cubeb', 'lemon-herbs', 'citrus-peel', 'tea', null]);
  // The wheel's families each have a home.
  expect(await of(['Ginger', 'Star anise', 'Clove', 'Fennel', 'Caraway seeds', 'Bergamot', 'Peach', 'Apple', 'Rhubarb', 'Cherry', 'Hibiscus', 'Violet', 'Sage', 'Vanilla', 'Tonka beans', 'Almond', 'Nutmeg']))
    .toEqual(['ginger', 'warm-spice', 'warm-spice', 'fennel', 'fennel', 'citrus-peel', 'stone-fruit', 'orchard', 'rhubarb', 'stone-fruit', 'blossom', 'blossom', 'herbs', 'vanilla', 'vanilla', 'nuts', 'warm-spice']);
  // Every botanical in the guide has the facts a screen shows, on a flavour and a place the app knows.
  expect(await page.evaluate(() => GinGuide.botanicals.every((b) => b.name && b.taste && b.why && b.how && b.part && GinGuide.grows[b.grows] && GIN_AXES.some((a) => a.id === b.axis)))).toBe(true);
  expect(await page.evaluate(() => GinGuide.botanicals.length)).toBe(34);
});

test('ten flavours: the chart has ten, a sloe gin and a cucumber gin stop looking alike, and a gin kept on the old eight is moved over', async ({ page }) => {
  const old = { ...HEDGEROW, id: 'x-old-pink', name: 'Old Pink Gin', custom: true, botanicals: ['Juniper', 'Raspberry', 'Strawberry'], profile: { juniper: 3, citrus: 2, floral: 1, herbal: 1, spice: 1, earthy: 1, fruit: 9, savoury: 0 } };
  await open(page, { state: { ...stateOf([old.id, 'hendricks']), custom: [old] }, at: 'gin/hendricks' });
  expect(await page.evaluate(() => GIN_AXES.map((a) => a.id))).toEqual(['juniper', 'citrus', 'fruit', 'berry', 'floral', 'green', 'herbal', 'savoury', 'earthy', 'spice']);
  // Every gin in the catalogue is on all ten, the kept one included (its raspberries are berry now).
  expect(await page.evaluate(() => GinCatalogue.all().every((g) => GIN_AXES.every((a) => typeof g.profile[a.id] === 'number')))).toBe(true);
  expect(await page.evaluate(() => { const p = GinCatalogue.get('x-old-pink').profile; return [p.berry, p.fruit, p.green]; })).toEqual([9, 2, 1]);
  // Berry and fruit, green and herbal, are different things now.
  const sim = (a, b) => page.evaluate(([x, y]) => GinMatch.similarity(GinCatalogue.get(x), GinCatalogue.get(y)), [a, b]);
  expect(await sim('sipsmith-sloe', 'gordons-pink')).toBeGreaterThan(60);   // two berry gins (a sloe is half the strength, so not higher)
  expect(await sim('sipsmith-sloe', 'silent-pool')).toBeLessThan(55);       // berry against pear and flowers
  expect(await sim('hendricks', 'gin-mare')).toBeLessThan(60);              // cool cucumber against olive and rosemary
  expect(await sim('gin-mare', 'st-george-terroir')).toBeGreaterThan(await sim('gin-mare', 'hendricks')); // warm herbs keep company
  // The chart on a gin's page is ten-sided.
  expect(await page.locator('.radar text').count()).toBeGreaterThanOrEqual(10);
});

test('iPad: upright keeps the tabs along the bottom; on its side they are a rail down the left and a screen has two columns', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  const { errors } = await open(page, { state: stateOf(['hendricks', 'roku', 'tanqueray', 'gin-mare'], { hendricks: 4.5, roku: 4, tanqueray: 2 }) });
  let box = await page.locator('#tabs').boundingBox();
  expect(box.width).toBeGreaterThan(box.height); expect(box.y).toBeGreaterThan(1000);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.col')).display)).toBe('contents'); // one column: the wrappers vanish
  await page.setViewportSize({ width: 1180, height: 820 });
  box = await page.locator('#tabs').boundingBox();
  expect(box.height).toBeGreaterThan(box.width); expect(box.x).toBeLessThan(40); expect(box.x + box.width).toBeLessThan(110);
  expect(await page.locator('.cols > .col').count()).toBe(2); expect(await page.evaluate(() => getComputedStyle(document.querySelector('.cols')).display)).toBe('grid');
  // Nothing on the screen sits under the rail, and nothing spills past the right edge.
  expect(await page.evaluate(() => document.querySelector('#view').getBoundingClientRect().left)).toBeGreaterThanOrEqual(await page.locator('#tabs').evaluate((e) => e.getBoundingClientRect().right));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1180);
  // A gin's page: the bottle on the left, what there is to know on the right.
  await page.evaluate(() => { location.hash = '#/gin/hendricks'; }); await expect(page.getByTestId('gin-detail')).toBeVisible();
  const art = await page.locator('.d-hero').boundingBox(), body = await page.locator('.d-body').boundingBox();
  expect(art.x + art.width).toBeLessThanOrEqual(body.x + 1); expect(body.x + body.width).toBeLessThanOrEqual(1180);
  expect(real(errors)).toEqual([]);
});

test('the website: the store\'s headline, the real app live in its phones, pricing, questions, and iPhone first', async ({ page }) => {
  // A phone that scrolls out of range is unloaded, which cuts short whatever its app was still fetching: that is not a failure.
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('requestfailed', (r) => { if (!/ERR_ABORTED|NS_BINDING_ABORTED|cancel/i.test((r.failure() || {}).errorText || '')) errors.push(r.url()); });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:4173/ginterest/');
  await expect(page.locator('h1')).toContainText('Your next favourite gin is one scan away');
  // The big number is one the app can stand behind: styles x ordered pairs of leading flavours x three sweetness levels.
  const guide = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/gin-guide.json'), 'utf8')), n = guide.axes.length;
  expect(Object.keys(guide.styles).length * n * (n - 1) * 3).toBe(2160); expect(guide.botanicals.length).toBe(34);
  // The hero's four numbers count up to the real figures, and "free to start" sits under the one payment.
  await expect(page.locator('.proof b')).toHaveText(['2,160', '34', '4', '1'], { timeout: 8000 });
  await expect(page.locator('.proof li').last()).toContainText('Free to start');
  await page.reload(); expect(Number((await page.locator('.proof b').first().innerText()).replace(/,/g, ''))).toBeLessThan(2160); // counting, just after it opens
  await expect(page.locator('.proof b').first()).toHaveText('2,160', { timeout: 8000 });
  await expect(page.locator('#learn h2')).toContainText('34 botanicals');
  expect(await page.content()).not.toContain('{{logo}}'); await expect(page.locator('.logo svg')).toHaveCount(2);
  // Six phones, each the app's demo at one screen; the one on screen is running, the ones far below are not yet.
  await expect(page.locator('.phone.live')).toHaveCount(6);
  expect(await page.locator('.phone.live').evaluateAll((ps) => ps.map((p) => p.dataset.src))).toEqual(['/gin/?demo=1#/scan/label', '/gin/?demo=1#/gin/roku', '/gin/?demo=1#/demo/menu', '/gin/?demo=1#/shelf', '/gin/?demo=1#/dna', '/gin/?demo=1#/learn/guide']);
  const hero = page.locator('.hero .phone.live'); await expect(hero.locator('iframe')).toHaveCount(1); await expect(hero).toHaveClass(/on/);
  await expect(page.frameLocator('.hero .phone.live iframe').getByTestId('gin-story')).toBeVisible(); // "Scan" plays what a scan gives
  await expect(page.locator('#learn .phone.live iframe')).toHaveCount(0);
  await page.locator('#shelf').scrollIntoViewIfNeeded();
  await expect(page.frameLocator('#shelf .phone.live iframe').getByTestId('gin-shelf-screen')).toBeVisible();
  await expect(page.frameLocator('#shelf .phone.live iframe').getByTestId('gin-shelf-total')).toHaveText('8 bottles · 7 of them rated');
  await page.locator('#bar').scrollIntoViewIfNeeded();
  await expect(page.frameLocator('#bar .phone.live iframe').getByTestId('gin-best')).toBeVisible();
  // Every picture is there (it shows until the app has drawn, and for a browser that won't run it).
  for (const img of await page.locator('img').all()) { await img.scrollIntoViewIfNeeded(); await expect.poll(() => img.evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true); }
  await expect(page.locator('#price')).toContainText('$6.99'); await expect(page.locator('#faq details')).toHaveCount(8); await expect(page.locator('#faq')).toContainText("Can I use a photo I've already taken?");
  await page.locator('#faq summary').first().click(); await expect(page.locator('#faq details').first()).toContainText('No. It tells you about gins');
  await expect(page.locator('#get')).toContainText('Coming soon to iPhone'); expect((await page.content()).toLowerCase()).not.toContain('ipad');
  await expect(page.locator('footer')).toContainText('Vinterest.app Limited'); await expect(page.locator('footer a[href="/gin/#/privacy"]')).toHaveCount(1);
  // On a phone the page is one column and nothing spills sideways.
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(errors).toEqual([]);
});

test('the website\'s phones show themselves off: one reads down its screen, the wheel turns, and a touch hands it over', async ({ page }) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:4173/ginterest/');
  // The phones show themselves off while on screen: one reads down its screen, the wheel turns and opens a botanical.
  // (Jumping there at once: the page's own smooth scrolling can be cut short by the next step of a test.)
  await page.evaluate(() => document.querySelector('#match').scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect.poll(() => page.locator('#match iframe').evaluate((f) => f.contentWindow.scrollY), { timeout: 15000 }).toBeGreaterThan(120);
  await page.evaluate(() => document.querySelector('#learn').scrollIntoView({ block: 'center', behavior: 'instant' }));
  const turned = () => page.locator('#learn iframe').evaluate((f) => { const w = f.contentDocument.querySelector('.wedge[aria-pressed=true]'); return w ? w.getAttribute('aria-label') : null; });
  await expect.poll(turned, { timeout: 15000 }).toBe('Floral'); await expect.poll(turned, { timeout: 15000 }).toBe('Berry');
  await expect(page.frameLocator('#learn .phone.live iframe').getByTestId('gin-botanical-card')).toBeVisible({ timeout: 20000 });
  // A touch inside a phone hands it over: it stops moving by itself.
  await page.evaluate(() => document.querySelector('#shelf').scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect.poll(() => page.locator('#shelf iframe').evaluate((f) => f.contentWindow.scrollY), { timeout: 15000 }).toBeGreaterThan(40);
  await page.frameLocator('#shelf .phone.live iframe').getByTestId('gin-shelf-tools').dispatchEvent('pointerdown');
  const held = await page.locator('#shelf iframe').evaluate((f) => f.contentWindow.scrollY); await page.waitForTimeout(1200);
  expect(await page.locator('#shelf iframe').evaluate((f) => f.contentWindow.scrollY)).toBe(held);
});

test('the demo the website shows keeps to memory: it never touches a real shelf on the device, and never calls the server', async ({ page }) => {
  const mine = stateOf(['plymouth'], { plymouth: 4.1 });
  const { calls } = await open(page, { state: mine, at: 'shelf' });
  await expect(page.getByTestId('gin-shelf-total')).toHaveText('1 bottle · 1 of them rated');
  const before = calls.length, kept = await page.evaluate(() => localStorage.getItem('gin_state_v1'));
  await page.goto('http://localhost:4173/gin/?demo=1#/shelf'); await page.waitForSelector('[data-testid=gin-shelf-screen]');
  await expect(page.getByTestId('gin-shelf-total')).toHaveText('8 bottles · 7 of them rated');   // the sample drinker, not this device's
  await expect(page.getByTestId('gin-age')).toHaveCount(0);
  // Changing things in the demo changes nothing kept on the device.
  await page.evaluate(() => { GinShelf.rate('monkey-47', 5); GinShelf.add('opihr'); GinDevice.set('gin_bar_dismissed', '1'); });
  expect(await page.evaluate(() => localStorage.getItem('gin_state_v1'))).toBe(kept); expect(await page.evaluate(() => localStorage.getItem('gin_bar_dismissed'))).toBeNull();
  // Scan plays a gin's story; a bar's list opens ranked; none of it asks the server anything.
  await page.evaluate(() => { location.hash = '#/scan/label'; }); await expect(page.getByTestId('gin-story')).toBeVisible();
  await page.evaluate(() => { location.hash = '#/demo/menu'; }); await expect(page.getByTestId('gin-best')).toBeVisible(); await expect(page.getByTestId('gin-menu-row')).toHaveCount(7);
  expect(calls.length).toBe(before);
  // Someone new, for the site to show a first visit.
  await page.goto('http://localhost:4173/gin/?demo=new'); await page.waitForSelector('[data-testid=gin-home]'); expect(await page.getByTestId('gin-home').getAttribute('data-next')).toBe('first');
  // And the app itself is as it was.
  await page.goto('http://localhost:4173/gin/#/shelf'); await page.reload(); await expect(page.getByTestId('gin-shelf-total')).toHaveText('1 bottle · 1 of them rated');
});

test('the age check on an iPad is a panel with the countries as tiles, beside a shelf of bottles when on its side', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await open(page, { age: true });
  const gate = page.getByTestId('gin-age'); await expect(gate).toBeVisible();
  // Tiles, not a menu as wide as the screen; the panel is a sensible width and the art stands beside it.
  await expect(page.getByTestId('gin-country')).toBeHidden(); await expect(page.locator('.age-place')).toHaveCount(7);
  const panel = await page.locator('.age-panel').boundingBox(), art = await page.locator('.age-art').boundingBox();
  expect(panel.width).toBeLessThanOrEqual(600); expect(art.x + art.width).toBeLessThanOrEqual(panel.x);
  const yes = await page.getByTestId('gin-age-yes').boundingBox(), no = await page.getByTestId('gin-age-no').boundingBox();
  expect(Math.abs(yes.y - no.y)).toBeLessThan(2); expect(Math.abs(yes.width - no.width)).toBeLessThan(2);
  // A tile sets the country, the legal age asked and what is kept.
  await page.getByTestId('gin-country-US').click(); await expect(page.getByTestId('gin-age-q')).toHaveText('Are you 21 or over?');
  await expect(page.getByTestId('gin-country-US')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('gin-age-yes').click(); await expect(gate).toHaveCount(0);
  expect(await page.evaluate(() => GinCountry.code())).toBe('US');
  // Upright: the same panel in the middle, without the art. On a phone: the menu, and no tiles.
  await page.evaluate(() => { localStorage.removeItem('gin_age_ok'); }); await page.setViewportSize({ width: 820, height: 1180 }); await page.reload();
  await expect(page.locator('.age-panel')).toBeVisible(); await expect(page.locator('.age-art')).toBeHidden(); await expect(page.locator('.age-place').first()).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId('gin-country')).toBeVisible(); await expect(page.locator('.age-place').first()).toBeHidden();
});

test('the story\'s match line agrees with its number: a high match is never called off your taste', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, { story: true, at: 'story/caorunn', state: stateOf(['hendricks', 'roku', 'sipsmith-sloe', 'the-botanist', 'tanqueray'], { hendricks: 4.5, roku: 4.2, 'sipsmith-sloe': 4.8, 'the-botanist': 4.4, tanqueray: 2.5 }) });
  const st = page.getByTestId('gin-story');
  for (let i = 0; i < 6 && (await st.getAttribute('data-scene')) !== 'flavour'; i++) await st.click({ position: { x: 300, y: 500 } });
  const line = await page.getByTestId('gin-story-match').innerText(), score = Number(line.match(/(\d+)% match/)[1]);
  expect(score).toBeGreaterThanOrEqual(65);
  expect(line).not.toContain("isn't where your ratings point");
});

/* The tablet on its side, measured (Carey's iPad, 26 Dec 2026: boxes of different widths, headings drawn twice, the right
   side jumping when the left changed). Every box a person sees sits on its column's edges, to the pixel. */
const TABLET_BLOCKS = '.card, .hero, .seg, .search, .stats, .gin-row, .row, .course, .read, .lesson, .insight, .trait, .scroller, .sec-h, .tonic';
async function tabletFaults(page) {
  return page.evaluate((SEL) => {
    const out = [], view = document.getElementById('view'), vr = view.getBoundingClientRect(), cs = getComputedStyle(view), L0 = vr.left + parseFloat(cs.paddingLeft), R0 = vr.right - parseFloat(cs.paddingRight);
    const name = (e) => (e.dataset.testid || e.className) + ' "' + e.textContent.trim().slice(0, 20) + '"';
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push('the page spills sideways');
    const tabs = document.getElementById('tabs').getBoundingClientRect(); if (L0 < tabs.right + 8) out.push('content under the rail');
    [...view.querySelectorAll(SEL)].filter((e) => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; for (let a = e.parentElement; a && a !== view; a = a.parentElement) if (a.matches('.card, .hero, .scroller, .course, .read, .lesson, .insight, .seg, .tonic, .split, .picker')) return false; return true; })
      .forEach((e) => { const r = e.getBoundingClientRect(), box = e.closest('.d-body') || e.closest('.col'), one = e.closest('[data-testid=gin-course-page], .unlock'); let L = L0, R = R0;
        if (box) { const b = box.getBoundingClientRect(); L = b.left; R = b.right; } if (one) { const b = one.getBoundingClientRect(), c = getComputedStyle(one); L = b.left + parseFloat(c.paddingLeft); R = b.right - parseFloat(c.paddingRight); }
        if (Math.abs(r.left - L) > 1) out.push(name(e) + ' starts ' + Math.round(r.left - L) + 'px off its column');
        if (Math.abs(R - r.right) > 1) out.push(name(e) + ' ends ' + Math.round(R - r.right) + 'px off its column'); });
    const seen = {}; view.querySelectorAll('h1, h2').forEach((e) => { if (e.getBoundingClientRect().width > 1) { const t = e.textContent.trim(); seen[t] = (seen[t] || 0) + 1; } });
    Object.entries(seen).forEach(([t, n]) => { if (n > 1) out.push('the heading "' + t + '" is there ' + n + ' times'); });
    return out;
  }, TABLET_BLOCKS);
}
for (const [w, h] of [[1180, 820], [1024, 768], [1366, 1024]]) test(`iPad on its side (${w} x ${h}): every screen's boxes sit on their column's edges, no heading twice, nothing under the rail`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h });
  const { errors } = await open(page, { state: stateOf(['hendricks', 'roku', 'tanqueray', 'gin-mare', 'sipsmith-sloe', 'the-botanist'], { hendricks: 4.5, roku: 4.2, tanqueray: 2.5, 'gin-mare': 3.8, 'sipsmith-sloe': 4.8, 'the-botanist': 4.4 }) });
  for (const at of ['', 'discover', 'gin/hendricks', 'shelf', 'dna', 'learn', 'learn/guide', 'learn/c/flavours', 'account', 'unlock']) {
    await page.evaluate((x) => { location.hash = '#/' + x; }, at); await page.waitForTimeout(250);
    expect(await tabletFaults(page), 'on /' + at).toEqual([]);
  }
  // The rail is clear of the status bar's height and its buttons are grouped, not spread from top to bottom.
  const tabs = await page.locator('#tabs .tab').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
  expect(tabs[tabs.length - 1] - tabs[0]).toBeLessThan(320);
  expect(real(errors)).toEqual([]);
});

test('iPad on its side: the right column stays where it is when the left one changes height', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await open(page, { at: 'learn/guide' });
  const top = () => page.getByTestId('gin-styles-picker').evaluate((e) => e.getBoundingClientRect().top + scrollY);
  await page.waitForTimeout(600); // the screen's own arrival (a short rise) is over
  const before = await top();
  // Spice has six botanicals to Juniper's two, so its panel is taller; a botanical's card is taller again.
  await page.getByTestId('gin-wheel-spice').click(); expect(await top()).toBe(before);
  await page.getByTestId('gin-wheel-bot-ginger').click({ force: true }); await expect(page.getByTestId('gin-botanical-card')).toBeVisible(); expect(await top()).toBe(before);
  // The flavour's panel is as wide as its column whatever it says.
  await page.getByTestId('gin-wheel-juniper').click(); const a = await page.getByTestId('gin-wheel-panel').boundingBox();
  await page.getByTestId('gin-wheel-spice').click(); const b = await page.getByTestId('gin-wheel-panel').boundingBox();
  expect(Math.abs(a.width - b.width)).toBeLessThan(1); expect(Math.abs(a.x - b.x)).toBeLessThan(1);
});

test('an app built without the sign-in settings asks the server for them, so the phone apps can sign in', async ({ page }) => {
  // No window.GIN_SUPABASE and nothing built in: the config answer carries them.
  const { calls } = await open(page, { at: 'account', api: { config: { billing: null, selling: false, stores: {}, supabase: { url: 'https://db.test/', key: 'pk' } } } });
  await expect(page.getByTestId('gin-account-out')).toBeVisible(); await expect(page.getByTestId('gin-email')).toBeVisible();
  expect(calls.some((c) => c.op === 'config')).toBe(true);
  expect(await page.evaluate(() => GinAccount.config())).toEqual({ url: 'https://db.test', key: 'pk' });
  // Kept on the device: there at once the next time, before the server answers.
  await page.reload(); await expect(page.getByTestId('gin-email')).toBeVisible();
  // A server with none to give leaves sign-in off, and says so.
  await page.evaluate(() => localStorage.clear());
  await page.unroute('**/gin-api'); await page.route('**/gin-api', (r) => r.fulfill({ json: { billing: null, selling: false, stores: {}, gins: [], barcodes: {} } }));
  await page.reload(); await expect(page.getByTestId('gin-account')).toContainText("Sign-in isn't set up");
});

test('Another round gives new questions on the same screen, until the course is mastered', async ({ page }) => {
  await open(page, { at: 'learn/q/flavours' });
  const play = async () => { const asked = []; for (let i = 0; i < 5; i++) { asked.push(await page.getByTestId('gin-quiz-q').innerText());
      const right = await page.evaluate((q) => GinLearn.course('flavours').questions.find((x) => x.q === q).options[0], asked[i]);
      await page.getByTestId('gin-option').filter({ hasText: right }).first().click(); await page.getByTestId('gin-quiz-next').click(); } return asked; };
  const first = await play();
  await expect(page.getByTestId('gin-quiz-done')).toContainText('5 of 5 right');
  await page.getByTestId('gin-quiz-again').click();
  await expect(page.getByTestId('gin-quiz')).toBeVisible(); await expect(page.getByTestId('gin-quiz')).toContainText('1 of 5');
  const second = await play();
  for (const q of second) expect(first).not.toContain(q); // not the ones just answered right
  // Ten questions, all right: nothing left to ask, so no Another round.
  await expect(page.getByTestId('gin-quiz-done')).toContainText('5 of 5 right'); await expect(page.getByTestId('gin-quiz-again')).toHaveCount(0);
  await expect(page.getByTestId('gin-quiz-mastered')).toBeVisible();
});

test('a bar menu\'s gin cocktails are ranked on the drink in the glass, beside its gins', async ({ page }) => {
  const items = [["Hendrick's", '$12', 'hendricks'], ['Tanqueray', '$10', 'tanqueray']].map(([raw, price, id]) => ({ raw, price, gin: GIN(id), known: true }));
  const drink = (name, price, ingredients, profile, sweet, strength, note, extra = {}) => ({ name, price, ingredients, gin: null, ginId: null, profile: { juniper: 0, citrus: 0, fruit: 0, berry: 0, floral: 0, green: 0, herbal: 0, savoury: 0, earthy: 0, spice: 0, ...profile }, sweet, strength, note, ...extra });
  const cocktails = [drink('Negroni', '$18', ['Gin', 'Campari', 'Sweet vermouth'], { juniper: 4, citrus: 4, herbal: 7, earthy: 7 }, 4, 'strong', 'Bitter orange and herbs.'),
    drink('Garden Cooler', '$16', ["Hendrick's", 'Cucumber', 'Elderflower', 'Soda'], { green: 8, floral: 8, citrus: 4, juniper: 3 }, 3, 'light', 'Cool cucumber and elderflower.', { gin: "Hendrick's", ginId: 'hendricks' }),
    drink('Bramble', '$17', ['Gin', 'Lemon', 'Crème de mûre'], { citrus: 6, berry: 8, juniper: 3 }, 6, 'medium', 'Lemon under blackberry.')];
  // Someone who rates floral, green gins highest.
  const { calls, errors } = await open(page, { at: 'scan/menu', api: { menu: { items, cocktails } }, state: stateOf(['hendricks', 'roku'], { hendricks: 5, roku: 4.8, 'the-botanist': 4.6, tanqueray: 1.5 }) });
  await page.getByTestId('gin-file').setInputFiles(PHOTO);
  await expect(page.getByTestId('gin-menu-count')).toHaveText('2 gins · 3 cocktails');
  // Gins first, as before; cocktails are a tap away.
  await expect(page.getByTestId('gin-best')).toBeVisible(); await expect(page.getByTestId('gin-menu-row')).toHaveCount(2);
  await page.getByTestId('gin-menu-tab-cocktails').click();
  await expect(page.getByTestId('gin-cocktail-row')).toHaveCount(3);
  // The floral, green one leads for this drinker, though the Negroni was printed first; each says what it leans to.
  const names = await page.getByTestId('gin-cocktail-row').locator('.row-name').allInnerTexts();
  expect(names[0].toUpperCase()).toBe('GARDEN COOLER'); expect(names.map((n) => n.toUpperCase()).sort()).toEqual(['BRAMBLE', 'GARDEN COOLER', 'NEGRONI']);
  const scores = (await page.getByTestId('gin-cocktail-row').locator('.score').allTextContents()).map((t) => parseInt(t, 10));
  expect(scores[0]).toBeGreaterThan(scores[2] + 15); expect([...scores].sort((a, b) => b - a)).toEqual(scores);
  await expect(page.getByTestId('gin-best-cocktail')).toContainText('Garden Cooler'); await expect(page.getByTestId('gin-best-cocktail')).toContainText("Made with Hendrick's");
  await expect(page.getByTestId('gin-cocktail-row').first()).toContainText('Cucumber'); await expect(page.getByTestId('gin-cocktail-row').first()).toContainText('You rated its gin 5.0');
  await expect(page.getByTestId('gin-cocktail-row').filter({ hasText: 'Negroni' })).toContainText('Strong');
  // In the mood for berry tonight: the Bramble comes first.
  await page.getByRole('button', { name: 'Berry' }).click();
  expect((await page.getByTestId('gin-cocktail-row').locator('.row-name').first().innerText()).toUpperCase()).toBe('BRAMBLE');
  // A cocktail's named gin opens that gin.
  await page.getByRole('button', { name: 'Berry' }).click();
  await page.getByTestId('gin-cocktail-row').first().getByRole('button', { name: "Open Hendrick's" }).click(); await expect(page.getByTestId('gin-name')).toHaveText("Hendrick's");
  expect(real(errors)).toEqual([]);
});

test('a cocktail list with no gins on it opens on its cocktails, and a menu with neither says so', async ({ page }) => {
  const c = { name: 'Gimlet', price: '$15', ingredients: ['Gin', 'Lime cordial'], gin: null, ginId: null, profile: { juniper: 5, citrus: 8 }, sweet: 4, strength: 'strong', note: 'Sharp lime.' };
  await open(page, { at: 'scan/menu', api: { menu: { items: [], cocktails: [c] } } });
  await page.getByTestId('gin-file').setInputFiles(PHOTO);
  await expect(page.getByTestId('gin-best-cocktail')).toContainText('Gimlet'); await expect(page.getByTestId('gin-menu-count')).toHaveText('1 cocktail');
  await expect(page.getByTestId('gin-menu-tab-gins')).toHaveCount(0); // nothing to switch to
  await expect(page.getByTestId('gin-cocktail-row').locator('.score')).toHaveCount(0); // no ratings yet: listed, not scored
  await open(page, { at: 'scan/menu', api: { menu: { items: [], cocktails: [] } } });
  await page.getByTestId('gin-file').setInputFiles(PHOTO);
  await expect(page.getByTestId('gin-menu')).toContainText('No gins or gin cocktails found');
});

test('Delete my account removes the account and everything here; a refusal removes nothing', async ({ browser }) => {
  const cloud = { rows: new Map(), codes: [], clock: Date.parse('2026-12-27T00:00:00Z') }, asked = []; let up = false;
  const a = await device(browser, cloud, stateOf(['hendricks', 'roku'], { hendricks: 5 }));
  await a.page.route('**/account/delete', (route) => { asked.push(route.request().headers().authorization); return up ? route.fulfill({ json: { deleted: true } }) : route.fulfill({ status: 502, json: { error: "Your account couldn't be deleted just now. Nothing was removed." } }); });
  await expect(a.page.getByTestId('gin-delete-account')).toHaveCount(0); // no account, nothing to delete
  await a.signIn('carey@example.com');
  await a.page.getByTestId('gin-delete-account').click();
  // It says what goes, and that Vinterest shares the account.
  await expect(a.page.getByTestId('gin-delete-panel')).toContainText('carey@example.com'); await expect(a.page.getByTestId('gin-delete-panel')).toContainText('Vinterest uses the same account');
  await a.page.getByTestId('gin-delete-cancel').click(); await expect(a.page.getByTestId('gin-delete-panel')).toHaveCount(0); expect(asked).toEqual([]);
  await a.page.getByTestId('gin-delete-account').click(); await a.page.getByTestId('gin-delete-confirm').click();
  await expect(a.page.getByTestId('gin-delete-error')).toContainText('Nothing was removed'); expect(await a.shelf()).toEqual(['hendricks', 'roku']);
  await expect(a.page.getByTestId('gin-account-in')).toBeVisible();
  up = true; await a.page.getByTestId('gin-delete-confirm').click();
  await expect(a.page.getByTestId('gin-account-out')).toBeVisible(); expect(await a.shelf()).toEqual([]);
  expect(asked).toEqual(['Bearer tok-carey@example.com', 'Bearer tok-carey@example.com']);
  await a.close();
});

test("the app reviewer's fixed code signs in when the emailed one isn't known, and no other wrong code does", async ({ browser }) => {
  const cloud = { rows: new Map(), codes: [], clock: Date.parse('2026-12-27T00:00:00Z') }, a = await device(browser, cloud, null);
  await a.page.route('**/reviewer/login', (route) => { const b = JSON.parse(route.request().postData()); const ok = b.email === 'review@example.com' && b.code === '654321';
    return ok ? route.fulfill({ json: { access_token: 'tok-review@example.com', refresh_token: 'r', expires_in: 3600, user: { id: 'user-review@example.com', email: b.email } } }) : route.fulfill({ status: 401, json: { error: 'no' } }); });
  await a.page.getByTestId('gin-email').fill('review@example.com'); await a.page.getByTestId('gin-send-code').click();
  await a.page.getByTestId('gin-code').fill('111111'); await a.page.getByTestId('gin-verify').click(); await expect(a.page.getByTestId('gin-account-error')).toContainText("didn't work");
  await a.page.getByTestId('gin-code').fill('654321'); await a.page.getByTestId('gin-verify').click(); await expect(a.page.getByTestId('gin-account-in')).toContainText('review@example.com');
  await a.close();
});

test('scanning a gin already rated shows the rating, the match and the note, not the photo beside a drawing', async ({ page }) => {
  const label = { matchId: 'hendricks', gin: GIN('hendricks'), known: true, confidence: 96 };
  const { errors } = await open(page, { at: 'scan/label', api: { label }, state: stateOf(['hendricks'], { hendricks: 4.6, roku: 4.8, 'the-botanist': 4.5, tanqueray: 1.5 }) });
  await page.evaluate(() => GinShelf.note('hendricks', 'Rose first, then cucumber.'));
  await page.getByTestId('gin-file').setInputFiles(PHOTO);
  await expect(page.getByTestId('gin-found-name')).toHaveText("Hendrick's");
  await expect(page.getByTestId('gin-found-mine')).toContainText('You rated it 4.6'); await expect(page.getByTestId('gin-found-mine')).toContainText('On your shelf');
  await expect(page.getByTestId('gin-fit')).toContainText('match for your taste'); await expect(page.getByTestId('gin-found-note')).toContainText('Rose first');
  await expect(page.getByAltText('Your photo')).toHaveCount(0);
  // Nothing to save until the rating is changed; then it is offered as a change, and kept.
  await expect(page.getByTestId('gin-save-rating')).toHaveCount(0); await expect(page.getByTestId('gin-open-mine')).toBeVisible();
  await page.getByTestId('gin-found').getByRole('radio', { name: '3 stars' }).click();
  await expect(page.getByTestId('gin-save-rating')).toContainText('Change my rating'); await page.getByTestId('gin-save-rating').click();
  await expect(page.getByTestId('gin-name')).toHaveText("Hendrick's"); expect(await page.evaluate(() => GinShelf.rating('hendricks').stars)).toBe(3);
  expect(real(errors)).toEqual([]);
});
