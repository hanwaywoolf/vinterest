// Ginterest (docs/ginterest.md): the gin companion at /gin/.
const { test, expect } = require('@playwright/test');
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');

// A small JPEG to upload as a photo (the camera isn't there in a test browser).
const PHOTO = path.join(ROOT, 'onboarding-home.jpg');

const HEDGEROW = { name: 'Hedgerow Dry', distillery: 'Local Distillery', country: 'England', style: 'Contemporary', abv: 42, botanicals: ['Juniper', 'Elderflower', 'Blackberry'],
  profile: { juniper: 5, citrus: 3, floral: 6, herbal: 5, spice: 2, earthy: 3, fruit: 6, savoury: 1 }, sweet: 3, note: 'Hedgerow fruit and flowers.', serve: { garnish: 'Blackberries', tonic: 'Light', glass: 'Copa', ratio: '1 : 3' } };

/* Opens /gin/ with /claude answered here: what each purpose returns is `answers[purpose]`. Every call is kept. */
async function open(page, { answers = {}, state = null, at = '' } = {}) {
  const errors = [], calls = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('**/claude', async (route) => { const b = JSON.parse(route.request().postData()); calls.push(b);
    const a = answers[b.purpose]; if (!a) return route.fulfill({ status: 500, json: { error: 'No answer in this test.' } });
    return route.fulfill({ json: { text: JSON.stringify(typeof a === 'function' ? a(b) : a) } }); });
  await page.route('**/world.openfoodfacts.org/**', (route) => route.fulfill({ json: { status: 0 } }));
  if (state) await page.addInitScript((s) => { try { localStorage.setItem('gin_state_v1', JSON.stringify(s)); } catch (e) {} }, state);
  await page.goto('http://localhost:4173/gin/' + (at ? '#/' + at : ''));
  await page.waitForSelector('[data-testid=gin-root]', { state: 'attached' });
  return { errors, calls };
}
const shelfOf = (ids, ratings = {}) => ({ shelf: Object.fromEntries(ids.map((id, i) => [id, { addedAt: 1000 + i, fill: 1 }])), ratings: Object.fromEntries(Object.entries(ratings).map(([id, stars]) => [id, { stars, at: 1 }])) });

test('it opens on Discover with the whole catalogue, titled Ginterest, with no errors', async ({ page }) => {
  const { errors } = await open(page);
  await expect(page).toHaveTitle('Ginterest');
  await expect(page.getByTestId('gin-logo')).toHaveAttribute('aria-label', 'Ginterest');
  const n = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/gin-catalogue.json'), 'utf8')).gins.length;
  await expect(page.getByTestId('gin-grid').getByTestId('gin-tile')).toHaveCount(n);
  // The bottles under the headline stand on one line (the shelf), none cut off by the card.
  const art = await page.evaluate(() => { const card = document.querySelector('.hero').getBoundingClientRect();
    return [...document.querySelectorAll('[data-testid=gin-hero-bottles] svg')].map((s) => { const r = s.getBoundingClientRect(); return { bottom: Math.round(r.bottom), inside: r.bottom <= card.bottom && r.left >= card.left && r.right <= card.right }; }); });
  expect(art.length).toBe(5); expect(new Set(art.map((b) => b.bottom)).size).toBe(1); expect(art.every((b) => b.inside)).toBe(true);
  // Search reaches botanicals as well as names.
  await page.getByTestId('gin-search').fill('cucumber');
  await expect(page.getByTestId('gin-grid').getByTestId('gin-tile')).toHaveCount(1);
  await expect(page.getByTestId('gin-grid')).toContainText("Hendrick's");
  expect(errors).toEqual([]);
});

test('a gin shows its perfect serve, and adding and rating it builds a palate that Discover and Match use', async ({ page }) => {
  await open(page, { at: 'gin/hendricks' });
  await expect(page.getByTestId('gin-name')).toHaveText("Hendrick's");
  await expect(page.getByTestId('gin-serve')).toContainText('Three thin cucumber slices');
  await expect(page.getByTestId('gin-serve')).toContainText('Indian tonic');
  await expect(page.getByTestId('gin-neighbours').getByTestId('gin-tile').first()).toBeVisible();
  await page.getByTestId('gin-add').click();
  await page.getByTestId('gin-stars').getByRole('radio', { name: '5 stars' }).click();
  await expect(page.getByTestId('gin-fit')).toContainText('palate match');
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('gin_state_v1')));
  expect(Object.keys(kept.shelf)).toEqual(['hendricks']); expect(kept.ratings.hendricks.stars).toBe(5);
  // Nothing outside Ginterest's own key is written.
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => !k.startsWith('gin_')))).toEqual([]);
  await page.getByTestId('gin-tab-discover').click();
  await expect(page.getByTestId('gin-palate')).toContainText('You lean');
  await page.getByTestId('gin-tab-match').click();
  await expect(page.getByTestId('gin-match').getByTestId('gin-row').first()).toBeVisible();
  // The neighbours never include a gin already owned.
  await expect(page.getByTestId('gin-match')).not.toContainText("Hendrick'sShares");
});

test('the shelf shows its gaps and suggests bottles that round it out and suit the palate', async ({ page }) => {
  await open(page, { at: 'shelf', state: shelfOf(['hendricks', 'tanqueray', 'malfy-limone', 'roku'], { hendricks: 5, tanqueray: 2, 'malfy-limone': 4, roku: 5 }) });
  await expect(page.getByTestId('gin-shelf-count')).toHaveText('4');
  const rows = page.getByTestId('gin-roundout').getByTestId('gin-row');
  await expect(rows.first()).toBeVisible();
  const text = await page.getByTestId('gin-roundout').innerText();
  expect(text).toMatch(/ADDS .* YOUR SHELF DOESN'T HAVE YET|Adds .* your shelf doesn't have yet/i);
  for (const owned of ['Tanqueray London Dry', 'Malfy Con Limone']) expect(text).not.toContain(owned);
  // Every suggestion suits the palate: 45% or more.
  const scores = await page.getByTestId('gin-roundout').locator('.score').allInnerTexts();
  scores.forEach((s) => expect(parseInt(s, 10)).toBeGreaterThanOrEqual(45));
});

test('a label photo is read by Claude (gin_label) and the gin goes on the shelf with its rating', async ({ page }) => {
  const { calls, errors } = await open(page, { at: 'scan/label', answers: { gin_label: { matchId: 'roku', confidence: 91, barcode: '5010327705217', gin: { name: 'Roku' } } } });
  await page.getByTestId('gin-file').setInputFiles(PHOTO);
  await expect(page.getByTestId('gin-found-name')).toHaveText('Roku');
  expect(calls[0].purpose).toBe('gin_label');
  expect(calls[0].messages[0].content[0].type).toBe('image');
  expect(calls[0].messages[0].content[1].text).toContain('roku=Roku');
  await page.getByTestId('gin-found').getByRole('radio', { name: '4 stars' }).click();
  await page.getByTestId('gin-keep').click();
  await expect(page.getByTestId('gin-name')).toHaveText('Roku');
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('gin_state_v1')));
  expect(kept.shelf.roku).toBeTruthy(); expect(kept.ratings.roku.stars).toBe(4);
  // The barcode it read is learned, so typing it later finds Roku with no call.
  expect(kept.barcodes['5010327705217']).toBe('roku');
  await page.goto('http://localhost:4173/gin/#/scan/barcode');
  await page.getByTestId('gin-digits').fill('5010327705217'); await page.getByTestId('gin-digits').press('Enter');
  await expect(page.getByTestId('gin-found-name')).toHaveText('Roku');
  expect(calls.length).toBe(1);
  expect(errors.filter((e) => !/camera|NotAllowed|getUserMedia/i.test(e))).toEqual([]);
});

test('a gin not in the catalogue is cleaned and kept as the drinker\'s own', async ({ page }) => {
  await open(page, { at: 'scan/label', answers: { gin_label: { matchId: null, confidence: 70, gin: { ...HEDGEROW, profile: { ...HEDGEROW.profile, juniper: 40 }, style: 'Space gin', name: '<b>Hedgerow Dry</b>' } } } });
  await page.getByTestId('gin-file').setInputFiles(PHOTO);
  await expect(page.getByTestId('gin-found')).toContainText('New to Ginterest');
  await page.getByTestId('gin-keep').click();
  const g = await page.evaluate(() => JSON.parse(localStorage.getItem('gin_state_v1')).custom[0]);
  expect(g.name).toBe('<b>Hedgerow Dry</b>'); // kept as text: React writes it as text, never markup
  expect(g.profile.juniper).toBe(10); expect(g.style).toBe('Contemporary');
  await expect(page.getByTestId('gin-name')).toHaveText('<b>Hedgerow Dry</b>');
});

test('a bar menu is ranked for the palate, and Order this skips a gin already on the shelf', async ({ page }) => {
  const menu = { items: [
    { raw: "Hendrick's", price: '$12', matchId: 'hendricks' }, { raw: 'Monkey 47', price: '$16', matchId: 'monkey-47' },
    { raw: 'Gin Mare', price: '$14', matchId: 'gin-mare' }, { raw: 'Local Hedgerow Gin', price: '$11', matchId: null, gin: HEDGEROW },
    { raw: 'Tanqueray', price: '$10', matchId: 'tanqueray' }] };
  const { calls } = await open(page, { at: 'scan/menu', answers: { gin_menu: menu }, state: shelfOf(['hendricks', 'roku'], { hendricks: 5, roku: 5, tanqueray: 1 }) });
  await page.getByTestId('gin-file').setInputFiles(PHOTO);
  await expect(page.getByTestId('gin-best')).toBeVisible();
  expect(calls[0].purpose).toBe('gin_menu');
  await expect(page.getByTestId('gin-menu-row')).toHaveCount(5);
  await expect(page.getByTestId('gin-best')).not.toContainText("Hendrick's is");
  await expect(page.getByTestId('gin-best')).toContainText("Your top match, Hendrick's, is already on your shelf");
  // A mood re-ranks for tonight.
  await page.getByRole('button', { name: 'Savoury' }).click();
  await expect(page.getByTestId('gin-best')).toContainText('Gin Mare');
  // The free plan reads two menus; the third asks for the unlock.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('gin_state_v1')).menuScans)).toBe(1);
});

test('searching for a gin that isn\'t listed asks Claude (gin_search)', async ({ page }) => {
  const { calls } = await open(page, { answers: { gin_search: { matchId: null, confidence: 80, gin: HEDGEROW } } });
  await page.getByTestId('gin-search').fill('hedgerow dry');
  await page.getByTestId('gin-ask').click();
  await expect(page.getByTestId('gin-found-name')).toHaveText('Hedgerow Dry');
  expect(calls[0].purpose).toBe('gin_search'); expect(calls[0].messages[0].content).toContain('"hedgerow dry"');
});

test('the free plan holds eight bottles, and the unlock lifts it', async ({ page }) => {
  const ids = ['hendricks', 'tanqueray', 'roku', 'gin-mare', 'monkey-47', 'plymouth', 'sipsmith', 'beefeater'];
  await open(page, { at: 'gin/opihr', state: shelfOf(ids) });
  await page.getByTestId('gin-add').click();
  await expect(page.getByTestId('gin-unlock')).toBeVisible();
  await page.getByTestId('gin-unlock-go').click();
  await page.goBack();
  await page.getByTestId('gin-add').click();
  expect(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('gin_state_v1')).shelf).length)).toBe(9);
});

test('Learn teaches the styles and botanicals, and a botanical lists the gins that show it', async ({ page }) => {
  await open(page, { at: 'learn' });
  await expect(page.getByTestId('gin-trainer').locator('.flight-item')).toHaveCount(3);
  await page.getByRole('button', { name: 'Cucumber' }).click();
  await expect(page.getByTestId('gin-botanical')).toContainText("Hendrick's");
  await page.goBack();
  await page.getByRole('button', { name: /Old Tom/ }).click();
  await expect(page.getByTestId('gin-style')).toContainText("Hayman's Old Tom");
});

test('every catalogue gin has a complete profile and serve, and links its botanicals where the guide covers them', async () => {
  const cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/gin-catalogue.json'), 'utf8')).gins;
  const guide = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/gin-guide.json'), 'utf8'));
  const axes = guide.axes.map((a) => a.id), ids = new Set();
  for (const g of cat) {
    expect(ids.has(g.id), g.id).toBe(false); ids.add(g.id);
    expect(Object.keys(guide.styles), g.id).toContain(g.style);
    expect(Object.keys(guide.tonics), g.id).toContain(g.serve.tonic);
    for (const a of axes) { expect(g.profile[a], `${g.id} ${a}`).toBeGreaterThanOrEqual(0); expect(g.profile[a], `${g.id} ${a}`).toBeLessThanOrEqual(10); }
    expect(g.serve.garnish && g.serve.glass && g.serve.ratio, g.id).toBeTruthy();
  }
});
