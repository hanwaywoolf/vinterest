// The post-scan reveal (ScanReveal, pwa-reveal.jsx): what a scan found, told in a few auto-playing
// scenes before the result. Every fact comes from ScanFlow.reveal.
const { test, expect } = require('@playwright/test');
const { stubNetwork, makeDeterministic, seedLocalStorage, collectErrors } = require('./helpers');

const BASE = 'http://localhost:4173';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const RIOJA = { name: 'Viña Real Gran Reserva', confidence: 'high', alternative: '', producer: 'CVNE', vintage: 2016, region: 'Rioja', sub_region: 'Rioja Alavesa',
  country: 'Spain', type: 'red', grapes: ['Tempranillo', 'Graciano'], blend: true, grapes_basis: 'label', body: 0.75, tannins: 0.6, acidity: 0.62, sweetness: 0.05, texture: null,
  effervescence: null, abv: 13.5, tasting_notes: ['dried cherry', 'leather', 'vanilla'], food_pairings: ['Lamb'], price_usd: 48, description: 'A test Rioja.', peak: { from: 2024, to: 2034, basis: 'style' } };
const FIZZ = { name: 'Test Pét-Nat', confidence: 'high', alternative: '', producer: '', vintage: null, region: 'Somewhere', sub_region: '', country: 'Narnia', type: 'sparkling',
  grapes: ['Mystery'], blend: false, grapes_basis: 'label', body: 0.4, tannins: null, acidity: 0.8, sweetness: 0.1, texture: null, effervescence: 0.6, abv: 11, tasting_notes: [], food_pairings: [], price_usd: 20, description: 'x' };
const GEN = { fact: 'CVNE was founded in 1879.', fit: 'x', caution: 'x', origin: 'x', region_style: 'x', estate: 'x', talk: ['Gran Reserva means it waited years in oak', 'x', 'x'], fact2: 'x' };

async function scan(context, page, label, { seed = {}, demo = true, gen = GEN } = {}) {
  await page.setViewportSize({ width: 390, height: 844 });
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_wineDNA_unlock_seen: '1', ...seed });
  await stubNetwork(context, { reveal: 'real', claudeText: (b) => b.purpose === 'label_scan' ? JSON.stringify(label) : b.purpose === 'scancard' && gen ? JSON.stringify(gen) : '' });
  await page.goto(`${BASE}/?demo=${demo ? 1 : 0}#camera`);
  await page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
  return page.getByTestId('reveal-scene');
}
// A swipe turns the page (left: on, right: back); a tap pauses.
async function swipe(page, dx) { await page.mouse.move(200, 500); await page.mouse.down(); await page.mouse.move(200 + dx / 2, 502, { steps: 3 }); await page.mouse.move(200 + dx, 504, { steps: 3 }); await page.mouse.up(); }
const next = (page) => swipe(page, -120);
const prev = (page) => swipe(page, 120);
const tap = (page) => page.mouse.click(300, 500);
async function playIt(page) { await page.getByTestId('reveal-tips').getByText('Play it').click(); }

test('the reveal tells the scan in order: label, match, taste, grape, place, a line to say, then what next', async ({ context, page }) => {
  const errors = collectErrors(page);
  const scene = await scan(context, page, RIOJA);
  const root = page.locator('#root');
  // The first couple of reveals open on how to drive it; the stage waits underneath.
  await expect(page.getByTestId('reveal-tips')).toContainText('Swipe left to move on, right to go back');
  await page.waitForTimeout(3000);
  await expect(scene).toHaveAttribute('data-scene', 'label');
  await playIt(page);
  await expect(scene).toContainText('Viña Real Gran Reserva 2016');
  await expect(scene).toContainText('CVNE');
  await expect(scene).toContainText('Tempranillo, Graciano · Rioja');
  // Where the vintage is in its life: the years the label reader settled (ScanFlow.peak), never a rough
  // estimate a later card would disagree with, as a line from young to old with the window lit.
  await expect(page.getByTestId('reveal-window')).toContainText('Drinking well now');
  await expect(page.getByTestId('reveal-window')).toContainText('At its best until about 2034');
  await expect(page.getByTestId('reveal-window')).not.toContainText('estimate');
  await expect(page.getByTestId('reveal-foot')).toContainText('Personalised scan story · powered by Vinny');
  // The match: the real TasteMatch number and verdict, one reason for and one against.
  await next(page);
  await expect(scene).toHaveAttribute('data-scene', 'match');
  const want = await page.evaluate((w) => { const m = TasteMatch.assess(w, WineHistory.getAll()); return { pct: m.pct, label: m.label }; }, RIOJA);
  expect(want.pct).toBeGreaterThan(0);
  await expect(page.getByTestId('reveal-pct')).toHaveText(`${want.pct}%`, { timeout: 4000 });
  await expect(scene).toContainText(want.label);
  await expect(scene).toContainText('Rioja: you');
  // The traits in everyday words, from the label's figures, then the notes.
  await next(page);
  await expect(scene).toHaveAttribute('data-scene', 'taste');
  for (const t of ['Rich', 'Body', 'Gentle grip', 'Tannins', 'Fresh', 'Acidity', 'Dried cherry', 'Vanilla']) await expect(scene).toContainText(t);
  await expect(scene).not.toContainText('Texture');
  // Each trait says what the word means (Palate.HOW), and each note carries its family's sketch.
  await expect(scene).toContainText('Body is weight in the mouth');
  await expect(scene).toContainText('Tannin dries your gums');
  expect(await page.getByTestId('reveal-notes').locator('svg').count()).toBe(3);
  // The grape: its page's sketch with two callouts (skin and bunch), the checked line, and no
  // "usually" for a grape the label states.
  await next(page);
  await expect(scene).toHaveAttribute('data-scene', 'grape');
  await expect(scene).toContainText('Led by the grape');
  await expect(scene).toContainText('Tempranillo');
  await expect(page.getByTestId('grape-sketch')).toHaveAttribute('aria-label', 'Sketch of Tempranillo: Red-skinned: Thick, dark skins; Medium berries in a medium bunch.');
  expect(await page.getByTestId('grape-sketch').locator('path.rv-draw').count()).toBe(2);
  await expect(scene).toContainText('Medium-high tannin, red cherry and plum');
  await expect(scene).not.toContainText(/usual|Famous in/);
  // The place: the map opens on the country, closes in on the pin, and names it.
  await next(page);
  await expect(scene).toHaveAttribute('data-scene', 'place');
  await expect(page.getByTestId('reveal-map')).toContainText('Spain');
  await expect(page.getByTestId('reveal-map').locator('.rv-zoom')).toHaveCount(1);
  // The zoom is a real CSS transform (an invalid one once left the map still for everyone): the
  // country frame is a scale-down of the region frame, and the tighter frame scales up about the pin.
  const zoomed = () => page.evaluate(() => {
    const el = document.querySelector('.rv-zoom');
    return { now: getComputedStyle(el).transform, to: el.style.getPropertyValue('--rv-to') };
  });
  await expect.poll(async () => (await zoomed()).now).toMatch(/^matrix\(0\.\d+, 0, 0, 0\.\d+/);
  expect((await zoomed()).to).toMatch(/^translate\([\d.]+px, [\d.]+px\) scale\(1\.\d+\) translate\(-[\d.]+px, -[\d.]+px\)$/);
  await expect.poll(async () => (await zoomed()).now, { timeout: 8000 }).toMatch(/^matrix\(1\.[1-9]\d*, 0, 0, 1\.[1-9]/);
  await expect(page.getByTestId('reveal-map').locator('text:not([data-near])')).toHaveText('Rioja');
  await expect(scene).toContainText('Continental, tempered by the Atlantic');
  await expect(scene.locator('svg path').first()).toBeVisible();
  await next(page);
  await expect(scene).toHaveAttribute('data-scene', 'say');
  await expect(page.getByTestId('reveal-say-sketch').locator('path.rv-draw').first()).toBeVisible();
  await expect(scene).toContainText('Gran Reserva means it waited years in oak');
  // Everything is Poppins, nothing italic.
  expect(await page.evaluate(() => [...document.querySelectorAll('.rv-stage *')].filter((e) => e.textContent.trim() && e.children.length === 0).map((e) => getComputedStyle(e)).filter((cs) => !/Poppins/.test(cs.fontFamily) || cs.fontStyle === 'italic').length)).toBe(0);
  // A swipe right goes back; the end sheet's rows lead to the rating, the deck and saving.
  await prev(page);
  await expect(scene).toHaveAttribute('data-scene', 'place');
  await root.getByText('Skip', { exact: true }).click();
  await expect(scene).toHaveAttribute('data-scene', 'end');
  // The rating comes first; skipping it (just checking the match) leads to the ways out.
  await expect(root).toContainText('How was it?');
  await root.getByText('Just checking the match? Skip the rating', { exact: true }).click();
  await expect(root).toContainText('Saved for later');
  // Two ways out: the result (the deck one tap from there) or Finish, to Home.
  await expect(page.getByTestId('reveal-ways')).toContainText('Finish');
  await expect(page.getByTestId('reveal-ways')).not.toContainText('Wine details');
  await root.getByText('See the result and learn more', { exact: true }).click();
  // The deck opens straight away, its first card the result in full.
  await expect(root).toContainText('1 / 9');
  await expect(root).toContainText('How we got this');
  await expect(page.getByTestId('scan-price')).toContainText(/In shops.*about .*est\./); // the price travels with the result
  // As does everything else the result screen led with: the label's reading with a way to correct it, and the style line.
  await expect(page.getByTestId('deck-identity')).toContainText('CVNE');
  await expect(page.getByTestId('deck-identity')).toContainText('Not right? Edit');
  await expect(root).toContainText('Estimated from the label');
  // Back is always one step: the card before, then out of the deck to the story's end sheet,
  // then the story's scene before it; never the camera.
  await page.locator('#root div[style*="scaleX(-1)"]').click();
  await expect(root).toContainText('2 / 9');
  await page.goBack();
  await expect(root).toContainText('1 / 9');
  await root.getByRole('button', { name: 'Back' }).click();
  await expect(root).toContainText('Saved for later');
  await expect(page.getByTestId('reveal-ways')).toContainText('Finish');
  await page.goBack();
  await expect(scene).toHaveAttribute('data-scene', 'say');
  await expect(page).toHaveURL(/#identified/);
  await root.getByText('Skip', { exact: true }).click();
  await root.getByText('See the result and learn more', { exact: true }).click();
  await expect(root).toContainText('1 / 9');
  // Coming back to the screen (the deck's back, or from Details) doesn't replay it: it opens
  // where they left, the deck.
  await page.reload();
  await expect(root).toContainText('1 / 9');
  await expect(page.getByTestId('reveal-scene')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('scenes move on by themselves, a held finger pauses, and the whole thing takes about fifteen seconds', async ({ context, page }) => {
  const scene = await scan(context, page, RIOJA, { seed: { vinterest_reveal_tips_v1: '2' } });
  await expect(page.getByTestId('reveal-tips')).toHaveCount(0); // the tip has had its two showings
  await expect(scene).toHaveAttribute('data-scene', 'label');
  const labelMs = await page.evaluate(() => [...document.querySelectorAll('[data-testid=reveal-progress] .rv-seg')].map((e) => parseInt(getComputedStyle(e).animationDuration) * 1000)[0]);
  await expect(scene).toHaveAttribute('data-scene', 'match', { timeout: labelMs + 1500 });
  const matchMs = await page.evaluate(() => [...document.querySelectorAll('[data-testid=reveal-progress] .rv-seg')].map((e) => parseInt(getComputedStyle(e).animationDuration) * 1000)[0]);
  // A tap pauses: the scene stays put well past its length; another tap carries on.
  await tap(page);
  await expect(page.getByTestId('reveal-paused')).toBeVisible();
  await page.waitForTimeout(matchMs + 1500);
  await expect(scene).toHaveAttribute('data-scene', 'match');
  await tap(page);
  await expect(page.getByTestId('reveal-paused')).toHaveCount(0);
  await expect(scene).toHaveAttribute('data-scene', 'taste', { timeout: matchMs + 2500 });
  // Each scene stays long enough to read its words (ScanFlow.revealLength), and the whole thing is
  // in the region of fifteen to twenty-five seconds for a wine with every scene.
  const lens = await page.evaluate((w) => {
    const d = ScanFlow.reveal(w, TasteMatch.assess(w, WineHistory.getAll()), { talk: ['Gran Reserva means it waited years in oak'] });
    return _revealScenes(d, 0).map((s) => [s.key, s.ms]);
  }, RIOJA);
  for (const [k, ms] of lens) if (k !== 'end') expect(ms, k).toBeGreaterThanOrEqual(2300);
  expect(await page.evaluate(() => ScanFlow.revealLength('one two three four five six seven eight nine ten') - ScanFlow.REVEAL_LEAD)).toBe(Math.round(10 * 60000 / 260));
  const total = lens.reduce((a, [, ms]) => a + ms, 0);
  expect(total).toBeGreaterThanOrEqual(15000);
  expect(total).toBeLessThanOrEqual(50000);
  // The words of the region land behind its map, and get their reading time after that; what body and
  // tannin mean is skimmed, so the taste scene doesn't outstay the rest (Carey, 28 Dec 2026).
  const ms = Object.fromEntries(lens);
  expect(ms.place).toBeGreaterThanOrEqual(7000);
  expect(ms.taste).toBeLessThanOrEqual(8000);
});

test('too early for a match it shows the meter; a wine the knowledge base lacks skips the grape and place', async ({ context, page }) => {
  const scene = await scan(context, page, FIZZ, { demo: false, gen: null, seed: { vinterest_onboarded: '1', vinterest_region: 'uk' } });
  await playIt(page);
  await expect(scene).toHaveAttribute('data-scene', 'label');
  await next(page);
  await expect(scene).toHaveAttribute('data-scene', 'match');
  await expect(scene).toContainText('It starts with your first rating');
  await expect(scene).toContainText('Rate 3 sparkling wines');
  await next(page);
  await expect(scene).toHaveAttribute('data-scene', 'taste');
  await expect(scene).toContainText('Lively'); // bubbles, not texture, for sparkling
  await next(page);
  // No knowledge-base grape or region, no Claude lines: straight to the end.
  await expect(scene).toHaveAttribute('data-scene', 'end');
  expect(await page.getByTestId('reveal-progress').locator('> div').count()).toBe(3);
});

// A region the guide doesn't cover, from a country on the map: the place scene still opens on the
// country, named, with the label's own region and no pin; a country off every map skips it.
test('a region the guide lacks still shows its country on the map, with no pin', async ({ context, page }) => {
  const scene = await scan(context, page, { ...FIZZ, name: 'Test Fizz', region: 'Somewhere Alta', country: 'Spain' }, { demo: false, gen: null, seed: { vinterest_onboarded: '1', vinterest_region: 'uk' } });
  await playIt(page);
  await next(page); await next(page); await next(page);
  await expect(scene).toHaveAttribute('data-scene', 'place');
  await expect(scene).toContainText('Somewhere Alta');
  await expect(scene).toContainText('Not in our region guide yet');
  const map = page.getByTestId('reveal-map');
  await expect(map).toContainText('Spain');
  await expect(map.locator('circle')).toHaveCount(0);
  // The sparkling regions the guide now covers resolve by their own names.
  expect(await page.evaluate(() => ['Franciacorta', 'Sussex', 'Tasmania', 'Trentodoc', 'Crémant de Bourgogne', 'Cava'].map((r) => Regions.resolve({ region: r })))).toEqual(['Franciacorta', 'England', 'Tasmania', 'Trentino-Alto Adige', 'Burgundy', 'Penedès']);
});

test('the first bottle ends on its rating and carries on with onboarding', async ({ context, page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await makeDeterministic(page);
  await stubNetwork(context, { reveal: 'real', claudeText: (b) => b.purpose === 'label_scan' ? JSON.stringify(RIOJA) : '' });
  await page.goto(`${BASE}/`);
  const root = page.locator('#root');
  await root.getByText('Skip', { exact: true }).click();
  await root.getByText('Scan your first bottle').click();
  await root.getByText(/I'm over|I am over|over 18|legal drinking age/i).first().click().catch(() => {});
  await root.getByText(/^(Continue|Next)$/).first().click().catch(() => {});
  await page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
  const scene = page.getByTestId('reveal-scene');
  await playIt(page);
  await expect(scene).toHaveAttribute('data-scene', 'label');
  await expect(root).toContainText('Your first bottle');
  await root.getByText('Skip', { exact: true }).click();
  await expect(scene).toHaveAttribute('data-scene', 'end');
  await expect(root).toContainText('Your WineDNA starts here');
  await root.getByText('90', { exact: true }).click();
  await root.getByText('Save rating').click();
  await root.getByText('Continue', { exact: true }).click();
  await expect(root).toContainText(/What do you|How much|Which wines|experience/i);
  expect(await page.evaluate(() => WineHistory.getAll().map((w) => [w.name, w.rating]))).toEqual([['Viña Real Gran Reserva', 90]]);
});

test('with reduced motion nothing moves on by itself, and at Extra large text nothing runs off the side', async ({ context, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const scene = await scan(context, page, RIOJA, { seed: { vinterest_text_size: 'xl', vinterest_reveal_tips_v1: '2' } });
  await expect(scene).toHaveAttribute('data-scene', 'label');
  await page.waitForTimeout(3200);
  await expect(scene).toHaveAttribute('data-scene', 'label');
  for (let i = 0; i < 6; i++) {
    // The map's land is clipped by its box on purpose, so what's inside an overflow:hidden box is skipped.
    const bad = await page.evaluate(() => { const W = document.documentElement.clientWidth;
      const clipped = (e) => { for (let p = e.parentElement; p; p = p.parentElement) if (getComputedStyle(p).overflow === 'hidden' && p.className !== 'rv-stage') return true; return false; };
      return [...document.querySelectorAll('.rv-stage *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > W + 1 || r.left < -1) && !clipped(e); }).length; });
    expect(bad, `scene ${await scene.getAttribute('data-scene')}`).toBe(0);
    await next(page);
  }
  await expect(scene).toHaveAttribute('data-scene', 'end');
});

test('the drinking window and how sure the grape is: estimates from style, Claude\'s window once fetched, "usually" only for a guess', async ({ context, page }) => {
  await makeDeterministic(page);
  await stubNetwork(context);
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate((w) => {
    delete w.peak; // what the app does before anything has settled its years
    const now = new Date(2026, 9, 10);
    const young = ScanFlow.drinkWindow({ ...w, vintage: 2025 }, now), ready = ScanFlow.drinkWindow(w, now), old = ScanFlow.drinkWindow({ ...w, vintage: 1990 }, now);
    const rose = ScanFlow.drinkWindow({ type: 'rosé', vintage: 2024, body: 0.3 }, now);
    const nv = ScanFlow.drinkWindow({ ...w, vintage: null }, now);
    Cache.set(ScanFlow.vintageKey(w), { peak_from: 2030, peak_to: 2040 });
    const claude = ScanFlow.drinkWindow(w, now);
    const line = (basis, shares) => WineDNA.grapeLine({ grapes: ['Tempranillo', 'Garnacha'], blend: true, grapes_basis: basis, grape_shares: shares }, { shares: true });
    return { young: [young.stage, young.word, young.source], ready: [ready.stage, ready.from <= 2026 && ready.to >= 2026], old: old.stage, rose: [rose.from, rose.to], nv,
      claude: [claude.stage, claude.from, claude.to, claude.source, claude.line],
      lines: [line('label'), line('known'), line('typical'), line('known', { Tempranillo: 80, Garnacha: 20 }), line('typical', { Tempranillo: 80, Garnacha: 20 })],
      words: GrapeInfo.lookWords(GrapeInfo.get('Tempranillo')) };
  }, RIOJA);
  expect(out.young).toEqual(['young', 'Still young', 'estimate']);
  expect(out.ready).toEqual(['ready', true]);
  expect(out.old).toBe('old');
  expect(out.rose).toEqual([2024, 2026]);
  expect(out.nv).toBeNull();
  expect(out.claude).toEqual(['young', 2030, 2040, 'claude', 'Best from 2030 to 2040']);
  expect(out.lines).toEqual(['Tempranillo, Garnacha', 'Tempranillo, Garnacha', 'Usually Tempranillo and Garnacha', 'Tempranillo 80%, Garnacha 20%', 'Usually Tempranillo and Garnacha']);
  expect(out.words).toEqual(['Red-skinned: Thick, dark skins', 'Medium berries in a medium bunch']);
});

// Finish goes Home from every place it appears (the end sheet, and the deck's last card once rated
// or saved). It once rewound one history entry too far, onto the camera, because the story's
// history entry was still on top when the app navigated.
async function toDeck(context, page, { seed = {}, before } = {}) {
  // The way someone really gets here: Home, then the Scan button (so the app rewinds by history
  // entries, rather than replacing the entry as it does for a page opened on #camera).
  await page.setViewportSize({ width: 390, height: 844 });
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_wineDNA_unlock_seen: '1', ...seed });
  await stubNetwork(context, { reveal: 'real', claudeText: (b) => b.purpose === 'label_scan' ? JSON.stringify(RIOJA) : b.purpose === 'scancard' ? JSON.stringify(GEN) : '' });
  if (before) await before();
  await page.goto(`${BASE}/?demo=1#home`);
  await page.getByText('Scan', { exact: true }).last().click();
  await page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
  const root = page.locator('#root');
  await playIt(page).catch(() => {});
  await root.getByText('Skip', { exact: true }).click();
  return root;
}
test('Finish on the end sheet goes Home', async ({ context, page }) => {
  const root = await toDeck(context, page);
  await root.getByText('Just checking the match? Skip the rating', { exact: true }).click();
  await root.getByText('Finish', { exact: true }).click();
  await expect(page).toHaveURL(/#home/);
  await expect(root).toContainText('Up next');
});
// The bottle at the partner shop, on the end sheet's ways out: only when the shop's feed lists it,
// and the same for free and Pro.
const ARDANZA_AT = { shop: { id: 'winebuyers', name: 'Winebuyers' }, vintage: 2016, exact: { id: '1', name: '2016 CVNE, Viña Real Gran Reserva, Rioja', vintage: 2016, price: 42, pack: 1, sizeMl: 750, perBottle: 42, currency: 'GBP', url: 'https://winebuyers.com/en_GB/products/vr', image: null, seller: null }, others: [] };
ARDANZA_AT.items = [ARDANZA_AT.exact];
for (const [what, body] of [['lists it', ARDANZA_AT], ["doesn't list it", { items: [] }]]) {
  test(`the end sheet shows the partner's bottle only when the shop ${what}`, async ({ context, page }) => {
    const asked = [];
    const root = await toDeck(context, page, { seed: { vinterest_region: 'uk' }, before: () => context.route('**/shop-match', (r) => { asked.push(1); return r.fulfill({ contentType: 'application/json', body: JSON.stringify(body) }); }) });
    await root.getByText('90', { exact: true }).click();
    await root.getByText('Save rating').click();
    await expect(page.getByTestId('reveal-ways')).toContainText('Finish');
    const card = page.getByTestId('reveal-shop');
    if (body.items.length) {
      await expect(card).toBeVisible();
      await expect(card).toContainText('At Winebuyers');
      await expect(card).toContainText('£42');
      await expect(card.getByText('Partner', { exact: true })).toBeVisible();
      await expect(card.getByTestId('shop-disclosure')).toBeVisible();
      await expect(card.getByText('Buy at Winebuyers', { exact: true })).toBeVisible(); // the link itself: shop-feed.spec.js
    } else {
      await expect.poll(() => asked.length).toBeGreaterThan(0);
      await expect(card).toBeHidden();
      await expect(page.getByTestId('reveal-ways')).not.toContainText('Winebuyers');
    }
    // One lookup, shared by the early look-up and the card.
    expect(asked.length).toBe(1);
  });
}
async function ratedOnDeck(context, page) {
  const root = await toDeck(context, page);
  await root.getByText('Just checking the match? Skip the rating', { exact: true }).click();
  await root.getByText('See the result and learn more', { exact: true }).click();
  for (let i = 0; i < 8; i++) await page.locator('#root div[style*="scaleX(-1)"]').click();
  await expect(root).toContainText('9 / 9');
  await root.getByText('90', { exact: true }).click();
  await root.getByText('Save rating').click();
  await root.getByText('Finished: what\'s next?').click();
  return root;
}
test('Finish on the deck\'s last card goes Home', async ({ context, page }) => {
  const root = await ratedOnDeck(context, page);
  await root.getByText('Finish', { exact: true }).click();
  await expect(page).toHaveURL(/#home/);
  await expect(root).toContainText('Up next');
});
test('See full wine details on the deck\'s last card opens the wine', async ({ context, page }) => {
  const root = await ratedOnDeck(context, page);
  await root.getByText('See full wine details').click();
  await expect(page).toHaveURL(/#detail/);
});

// A bottle rated in the story isn't asked for its rating again on the deck's last card, and the
// price is on screen on the first card without scrolling.
test('rated in the story: the deck shows the price up front and the last card shows the rating', async ({ context, page }) => {
  const root = await toDeck(context, page);
  await root.getByText('90', { exact: true }).click();
  await root.getByText('Save rating').click();
  await root.getByText('See the result and learn more', { exact: true }).click();
  await expect(root).toContainText('1 / 9');
  await expect(page.getByTestId('scan-price')).toBeInViewport({ ratio: 1 });
  for (let i = 0; i < 8; i++) await page.locator('#root div[style*="scaleX(-1)"]').click();
  await expect(root).toContainText('9 / 9');
  await expect(page.getByTestId('rating-settled')).toContainText('Outstanding');
  await expect(page.getByTestId('rating-settled').getByTestId('rating-dot')).toHaveText('90');
  await expect(root).not.toContainText('Save rating');
  await expect(root).not.toContainText('How was it?');
  // "Change it" brings the dial back.
  await root.getByText('Change it', { exact: true }).click();
  await expect(root).toContainText('Save rating');
});

// The screen straight after a rating says what it told us, then asks its quick questions.
test('after rating: what it told us, held to the match, then the quick questions', async ({ context, page }) => {
  const root = await toDeck(context, page);
  const said = await page.evaluate((w) => TasteMatch.assess(w, WineHistory.getAll().filter((x) => x.name !== w.name)).expected, RIOJA);
  await root.getByText('90', { exact: true }).click();
  await root.getByText('Save rating').click();
  const found = page.getByTestId('rated-finding');
  await expect(found).toHaveCount(3);
  await expect(found.first()).toContainText(new RegExp(`(We said|we said|pointed to) ${said}`));
  await expect(found.nth(1)).toContainText(/of your \d+ reds|best reds|favourite/);
  await expect(found.nth(2)).toContainText(/Your average for (Rioja|Tempranillo)/);
  // Buy again is the one clear action, on screen straight under the rating.
  await expect(page.getByTestId('buy-again')).toBeInViewport({ ratio: 1 });
  await expect(page.getByTestId('buy-again')).toContainText('count for more in your matches');
  // The name of a place is asked only once there is one.
  await expect(root.getByLabel('Where did you have it')).toHaveCount(0);
  await page.locator('[data-kind="home"]').click();
  await expect(root.getByLabel('Where did you have it')).toHaveCount(0);
  await page.locator('[data-kind="bar"]').click();
  await expect(root.getByLabel('Where did you have it')).toBeVisible();
  expect(await page.evaluate(() => { const w = WineHistory.getAll().find((x) => x.name === 'Viña Real Gran Reserva'); return [w.rating, w.had_at]; })).toEqual([90, 'bar']);
  // Change it brings the dial back on the rating given.
  await root.getByText('Change it', { exact: true }).click();
  await expect(root.getByRole('slider', { name: 'Rating' })).toHaveAttribute('aria-valuenow', '90');
});
test('what a rating told us: first ones, firsts from a place, ties, and never a claim without the wines for it', async ({ page, context }) => {
  await stubNetwork(context); await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const mk = (name, rating, extra = {}) => ({ name, rating, type: 'white', vintage: 2020, region: 'Burgundy', country: 'France', grapes: ['Chardonnay'], body: 0.5, acidity: 0.6, ...extra });
    const titles = (w, r, all) => Rated.findings(w, r, all).map((f) => f.title);
    const four = [mk('A', 90), mk('B', 88), mk('C', 90), mk('D', 90)], far = mk('N', 95, { region: 'Margaret River', country: 'Australia', grapes: ['Sémillon'] });
    return { one: titles(mk('N', 90), 90, []), three: titles(mk('N', 90), 90, [mk('A', 90), mk('B', 91)]), top: titles(mk('N', 95), 95, four), tie: titles(mk('N', 90), 90, four),
      same: Rated.findings(mk('N', 90), 90, [mk('A', 90), mk('B', 90), mk('C', 90)]).find((f) => f.key === 'place').body, far: titles(far, 95, four), none: Rated.findings(far, 0, four) };
  });
  expect(out.one).toEqual(['2 more whites and matches start']);
  expect(out.three[0]).toBe('Matches are on for whites');
  expect(out.top).toContain('Your new favourite of 5 whites');
  expect(out.tie).toContain('Level with your best whites');
  expect(out.same).toBe("You've given all 4 the same rating.");
  expect(out.far).toContain('Your first white from Margaret River');
  expect(out.none).toEqual([]);
});

// Someone with too few ratings for a match (every new tester) gets the meter on card 1, and still
// gets everything the result screen had: the label's reading with Edit, the price and the Style.
test('too few ratings: card 1 still has the label, Edit, price and style', async ({ context, page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_wineDNA_unlock_seen: '1', vinterest_onboarded: '1', vinterest_age_ok: '1', vinterest_region: 'uk', vinterest_wines: '[]' });
  await stubNetwork(context, { reveal: 'real', claudeText: (b) => b.purpose === 'label_scan' ? JSON.stringify(RIOJA) : b.purpose === 'scancard' ? JSON.stringify(GEN) : '' });
  await page.goto(`${BASE}/#home`);
  await page.getByText('Scan', { exact: true }).last().click();
  await page.getByTestId('scan-file').setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });
  const root = page.locator('#root');
  await playIt(page).catch(() => {});
  await root.getByText('Skip', { exact: true }).click();
  await root.getByText('Just checking the match? Skip the rating', { exact: true }).click();
  await root.getByText('See the result and learn more', { exact: true }).click();
  await expect(root).toContainText('Your match, from your own taste');
  await expect(page.getByTestId('deck-identity')).toContainText('CVNE');
  await expect(page.getByTestId('deck-identity')).toContainText('Not right? Edit');
  await expect(page.getByTestId('scan-price')).toContainText(/about/);
  await expect(page.getByTestId('scan-price')).toBeInViewport({ ratio: 1 });
  await expect(root).toContainText('Estimated from the label');
});

// An inland region closes in on land with no coast in sight, so its neighbouring wine regions show as
// faint named dots and the close-up keeps its bearings (Chablis once ended on an empty patch of France).
test('the close-up of an inland region names its neighbours', async ({ context, page }) => {
  const CHABLIS = { ...RIOJA, name: 'Chablis', producer: 'William Fèvre', vintage: 2023, region: 'Chablis', sub_region: '', country: 'France', type: 'white',
    grapes: ['Chardonnay'], blend: false, tannins: null, body: 0.5, acidity: 0.78, texture: 0.42, tasting_notes: ['Lemon', 'Flint'] };
  const scene = await scan(context, page, CHABLIS);
  await playIt(page);
  for (let i = 0; i < 6; i++) { if ((await scene.getAttribute('data-scene')) === 'place') break; await next(page); }
  await expect(scene).toHaveAttribute('data-scene', 'place');
  const near = page.getByTestId('reveal-map').locator('text[data-near]');
  expect(await near.count()).toBeGreaterThan(0);
  expect(await near.allTextContents()).toContain('Burgundy');
  await expect(page.getByTestId('reveal-map').locator('text:not([data-near])')).toHaveText('Chablis');
  await page.waitForTimeout(4000);
  await page.getByTestId('reveal-map').screenshot({ path: test.info().outputPath('chablis-map.png') });
});

// Carey, 29 Dec 2026: a 1978 fortified was past its best in the story, at its best until 2030 on the cards and at its
// peak to 2035 on its own screen, though its label prints when to drink it; and Learn knew none of what the cards had said.
const PORT = { name: "America's Cup Classics Gretel", confidence: 'high', alternative: '', producer: 'Thomas Hardy & Sons', vintage: 1978, region: 'McLaren Vale', sub_region: '', country: 'Australia', type: 'fortified',
  grapes: ['Shiraz'], blend: false, grapes_basis: 'label', body: 0.85, tannins: 0.6, acidity: 0.5, sweetness: 0.7, texture: 0.8, effervescence: null, abv: 18, tasting_notes: ['Fig'], food_pairings: ['Blue cheese'], price_usd: 80, description: '',
  peak: { from: 1988, to: 1990, basis: 'label' }, label_says: 'Shiraz from the McLaren Vale estate, oak matured for 12 months. It should reach its peak in 10-12 years.' };
test('a bottle has one set of best years, the label\'s own first: the story, the cards, its screen and the cellar agree, and Learn has the cards\' writing', async ({ context, page }) => {
  const claudeRequests = [];
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_onboarded: '1', vinterest_wineDNA_unlock_seen: '1', vinterest_wines: JSON.stringify([{ ...PORT, rating: 0, scanned_at: '2026-10-01T12:00:00Z', last_scanned: '2026-10-01T12:00:00Z' }]) });
  const year = { line: 'A warm 1978.', more: 'At its peak for years yet.', rating: 'Unknown', drink_from: 2005, drink_to: 2045, peak_from: 2015, peak_to: 2035 };
  await stubNetwork(context, { claudeRequests, claudeText: (b) => b.purpose === 'vintage_info' ? JSON.stringify({ vintage_rating: 'Unknown', drink_from: 2005, drink_to: 2045, peak_from: 2015, peak_to: 2035, note: 'Mellow and nutty now.' })
    : b.purpose === 'wine_deep' ? JSON.stringify({ house: { line: 'Hardys goes back to 1853.', more: 'A McLaren Vale family.' }, year, made: { line: 'Twelve months in oak.', more: 'Spirit stops it early.' }, region: { line: 'Sea breezes cool the Vale.', more: 'South of Adelaide.' }, table: { serve: 'Decant it.', pairings: [] } }) : '' });
  await page.goto(`${BASE}/#home`);
  const out = await page.evaluate(async () => {
    const w = WineHistory.getAll()[0], win = ScanFlow.drinkWindow(w), info = await ScanFlow.vintageInfo(w), deep = await new Promise((ok) => WineDeep.load(w, null, ok));
    const plain = { ...w, name: 'Another Port', peak: null, label_says: '' }; WineHistory.track(plain);
    await ScanFlow.vintageInfo(plain); const kept = WineHistory.getAll().find((x) => x.name === 'Another Port');
    const shelf = ScanFlow.shelfWines(JSON.stringify({ wines: [{ n: 'Gretel', pr: 'Hardys', t: 'fortified', v: 1978, s: '8538', k: '1988-1990L', l: 'Oak matured for 12 months.' }, { n: 'Plain', pr: 'X', t: 'red', v: 2020, s: '7660', k: '2024-2030', l: '' }] })).wines.map((x) => TasteMatch.fromListEntry(x));
    return { win: [win.from, win.to, win.source, win.stage, win.word, win.line], info: [info.peak_from, info.peak_to], deep: [deep.year.peak_from, deep.year.peak_to], cellar: Cellar.when(w).key,
      edited: ScanFlow.peak({ ...w, vintage: 1980 }), kept: kept.peak, again: ScanFlow.drinkWindow(kept).to, shelf: shelf.map((x) => [x.peak, x.label_says]) };
  });
  expect(out.win).toEqual([1988, 1990, 'label', 'old', 'Past the years on its label', 'The label gives its best years as 1988 to 1990']);
  expect(out.info).toEqual([1988, 1990]); expect(out.deep).toEqual([1988, 1990]); expect(out.cellar).toBe('past'); expect(out.edited).toBeNull();
  expect(out.kept).toEqual({ from: 2015, to: 2035, basis: 'claude', year: 1978 }); expect(out.again).toBe(2035); // nothing printed: the first answer settles it
  expect(out.shelf).toEqual([[{ from: 1988, to: 1990, basis: 'label', year: 1978 }, 'Oak matured for 12 months.'], [{ from: 2024, to: 2030, basis: 'style', year: 2020 }, undefined]]);
  // Both prompts were told the years and what the bottle prints.
  for (const p of ['vintage_info', 'wine_deep']) { const q = JSON.stringify(claudeRequests.find((r) => r.purpose === p)); expect(q).toContain('at its best from 1988 to 1990'); expect(q).toContain('oak matured for 12 months'); }
  const open = async () => { await page.evaluate(() => { const w = WineHistory.getAll().find((x) => /Gretel/.test(x.name)); sessionStorage.setItem('vinterest_scan_result', JSON.stringify({ wine: w, existingRating: 0 })); }); await page.goto(`${BASE}/#home`); await page.goto(`${BASE}/#detail`); };
  await open();
  const el = page.locator('#root');
  await expect(page.getByTestId('drink-line')).toContainText('The label gives its best years as 1988 to 1990');
  await expect(el).not.toContainText('2035'); await expect(el).not.toContainText('Unknown');
  await el.getByText('Learn', { exact: true }).first().click();
  const more = page.getByTestId('wine-more');
  for (const t of ['The house', 'Hardys goes back to 1853.', 'How it\'s made', 'Twelve months in oak.', 'Sea breezes cool the Vale.']) await expect(more).toContainText(t);
  await expect(page.getByTestId('label-says')).toContainText('oak matured for 12 months');
  // Not written yet: one tap writes it, and it's kept.
  await page.evaluate(() => { const w = WineHistory.getAll().find((x) => /Gretel/.test(x.name)); localStorage.removeItem(WineDeep.key(w)); sessionStorage.removeItem(WineDeep.key(w)); });
  await open(); await el.getByText('Learn', { exact: true }).first().click();
  const n = claudeRequests.filter((r) => r.purpose === 'wine_deep').length;
  await page.getByTestId('wine-more-ask').click(); await expect(more).toContainText('Twelve months in oak.');
  expect(claudeRequests.filter((r) => r.purpose === 'wine_deep').length).toBe(n + 1);
});
