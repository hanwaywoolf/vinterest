// WineDNA (pwa-winedna.js + the WineDNA tab): scores read on the Parker scale, one level scale
// everywhere, preference signals from what the user scores highest, and the rating controls.
const { test, expect } = require('@playwright/test');
const { stubNetwork, makeDeterministic, seedLocalStorage, collectErrors } = require('./helpers');

const BASE = 'http://localhost:4173';

test.beforeEach(async ({ context, page }) => {
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_wineDNA_unlock_seen: '1' });
  await stubNetwork(context);
});

test('Parker labels and quick-picks', async ({ page }) => {
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => ({
    labels: [100, 96, 95, 90, 89, 80, 79, 70, 65, 55, 0].map((s) => ParkerScale.label(s)),
    presets: ParkerScale.PRESETS,
  }));
  expect(out.labels).toEqual(['Extraordinary', 'Extraordinary', 'Outstanding', 'Outstanding', 'Very good', 'Very good', 'Average', 'Average', 'Below average', 'Poor', '']);
  expect(out.presets).toEqual([70, 80, 85, 90, 95]);
});

test('the demo reds profile: signal, grapes, dislikes and value all come from real ratings', async ({ page }) => {
  await page.goto(`${BASE}/?demo=1#home`);
  const p = await page.evaluate(() => {
    const x = WineDNA.profile('red', WineHistory.getAll(), 'Reds');
    return {
      personality: x.personality, basis: x.basis, loved: x.loved.length,
      signals: x.signals.map((s) => [s.axis, s.dir]),
      grapes: x.grapeStats.map((g) => g.name),
      disliked: x.favourites.disliked.map((w) => w.rating),
      rethink: x.favourites.rethink.map((r) => [r.name, r.also || null]),
      verdict: x.value && x.value.verdict,
      confidence: x.confidence.level,
    };
  });
  expect(p.basis).toBe('loved');
  expect(p.loved).toBe(6);
  expect(p.personality).toBe('Bold & Structured');
  // This drinker's 90+ reds are softer in acidity than the rest.
  expect(p.signals).toContainEqual(['acidity', 'low']);
  // Synonyms and scan typos merge: Garnacha → Grenache, Shiraz → Syrah, Mlavac → Plavac Mali.
  for (const g of ['Grenache', 'Syrah', 'Plavac Mali']) expect(p.grapes).toContain(g);
  for (const g of ['Garnacha', 'Shiraz', 'Mlavac']) expect(p.grapes).not.toContain(g);
  // Only genuinely low scores (under 80) count as "didn't work"; 80s are Very good.
  expect(p.disliked).toEqual([72]);
  // One disliked bottle (the Barolo) isn't a pattern to rethink.
  expect(p.rethink).toEqual([]);
  // £28 vs £22 is not "about the same".
  expect(p.verdict.kind).not.toBe('flat');
  expect(p.confidence).toBe('strong');
});

// What You Love works on their own scale: someone who scores nearly everything 90+ still learns
// what lifts and holds back their scores, a few great bottles don't outrank many good ones, and
// a grape and region that are the same bottles show as one line.
test('What You Love on a generous rater: lifts and drags against their own average', async ({ page }) => {
  await page.goto(`${BASE}/#home`);
  const L = await page.evaluate(() => {
    const w = (name, producer, region, grape, rating, price, vintage) => ({ name, producer, type: 'red', region, country: { Rioja: 'Spain', 'Napa Valley': 'USA' }[region] || 'Italy', grapes: [grape], rating, price_usd: price, vintage, body: 0.6, tannins: 0.6, acidity: 0.6 });
    const ws = [
      ...[96, 95, 97, 94, 95, 96, 95, 94, 96].map((r, i) => w('Chianti ' + i, 'Fattoria ' + i, 'Chianti Classico', 'Sangiovese', r, 30, 2018)),
      ...[90, 91, 90, 92, 90, 91, 90, 91, 92].map((r, i) => w('Rioja ' + i, 'Bodega ' + i, 'Rioja', 'Tempranillo', r, 25, 2020)),
      w('Lucky One', 'Solo', 'Napa Valley', 'Petit Verdot', 99, 60, 2015), w('Lucky Two', 'Solo', 'Napa Valley', 'Petit Verdot', 98, 60, 2016),
    ];
    return WineDNA.profile('red', ws, 'Reds').loves;
  });
  expect(L.ready).toBe(true);
  expect(L.avg).toBeGreaterThan(92);
  const up = L.up.map((x) => x.name), down = L.down.map((x) => x.name);
  // A grape and its region that are the same bottles show once, the other named on the line.
  expect(L.up.some((x) => [x.name, x.also].includes('Tuscany'))).toBe(true);
  expect(L.down.some((x) => [x.name, x.also].includes('Rioja'))).toBe(true);
  // Sangiovese is the same nine bottles as Tuscany: one line, the other named on it.
  expect(up.filter((n) => n === 'Sangiovese' || n === 'Tuscany').length).toBe(1);
  // Nine bottles at 95 come before two at 98.5: the list follows the evidence.
  const at = (f) => L.up.findIndex(f);
  expect(at((x) => [x.name, x.also].includes('Tuscany'))).toBe(0);
  expect(at((x) => x.name === 'Solo' || x.also === 'Solo')).toBeGreaterThan(0);
  // In words: a portrait naming the favourite, and each favourite described with its best bottles.
  expect(L.portrait).toMatch(/^You love .*reds.*(Tuscany|Sangiovese)/);
  expect(L.headline).toBe(L.portrait);
  const fav = L.favs[0];
  expect(fav.strength).toMatch(/favourite|lean/);
  expect(fav.evidence).toMatch(/^9 bottles, usually around 95: about \d points? above your usual \d+\.$/);
  expect(fav.examples.map((w) => w.rating)).toEqual([97, 96]);
  expect(L.nots[0].evidence).toMatch(/below your usual/);
});

// How Well We Know You: each scored wine matched again from the others, against the score given.
test('how well the match knows them: close calls, surprises either way, and the section', async ({ page }) => {
  await page.goto(`${BASE}/?demo=1#home`);
  const k = await page.evaluate(() => {
    const all = WineHistory.getAll();
    const c = TasteMatch.calibration('red', all);
    // Every expected score is the match of that wine from the others alone.
    const r0 = c.rows[0], again = TasteMatch.assess(r0.wine, all.filter((x) => x !== r0.wine));
    return { ready: c.ready, n: c.n, close: c.close, near: c.near, scored: all.filter((w) => w.type === 'red' && w.rating > 0).length,
      same: Math.round(again.expected) === r0.expected, above: c.above.map((r) => r.diff), below: c.below.map((r) => r.diff),
      early: TasteMatch.calibration('red', all.filter((w) => w.type === 'red').slice(0, 5)).ready };
  });
  expect(k.ready).toBe(true);
  expect(k.n).toBe(k.scored);
  expect(k.near).toBeGreaterThanOrEqual(k.close);
  expect(k.same).toBe(true);
  k.above.forEach((d) => expect(d).toBeGreaterThanOrEqual(5));
  k.below.forEach((d) => expect(d).toBeLessThanOrEqual(-5));
  expect(k.early).toBe(false);
  await page.evaluate(() => UserPrefs.openDNA('red', 'knows'));
  await page.goto(`${BASE}/?demo=1&k=1#profile`);
  await expect(page.getByTestId('knows')).toContainText(`times in ${k.n}`);
});

// House wines: what they come back to (had twice, buy again, hearted), not just top scores.
test('house wines: had more than once, buy again or hearted, most-returned first', async ({ page }) => {
  await page.goto(`${BASE}/?demo=1#home`);
  const h = await page.evaluate(() => {
    const all = WineHistory.getAll(), reds = all.filter((w) => w.type === 'red');
    reds.forEach((w) => { delete w.times_consumed; delete w.buy_again; });
    const liked = reds.filter((w) => w.rating >= 80), low = reds.find((w) => w.rating > 0 && w.rating < 80);
    reds.length = 0; reds.push(...liked);
    liked[0].times_consumed = 3; liked[1].buy_again = true; Favorites.toggle(liked[2]);
    if (low) low.times_consumed = 50; // opened often but scored under 80: never a house wine
    const out = WineDNA.houseWines(WineDNA.profile('red', all, 'Reds'));
    // and the vintage is never written twice
    const nameYear = [WineDNA.nameYear({ name: 'Mlavac 2016', vintage: 2016 }), WineDNA.nameYear({ name: 'Mlavac', vintage: 2016 })];
    return { names: out.map((x) => x.wine.name), first: reds[0].name, why: out[0].why, all: [reds[0].name, reds[1].name, reds[2].name], nameYear };
  });
  expect(h.names[0]).toBe(h.first);
  expect(h.why).toContain('had 3 times');
  expect(h.names.sort()).toEqual(h.all.sort());
  expect(h.nameYear).toEqual(['Mlavac 2016', 'Mlavac 2016']);
});

test('one level scale: bar labels, chips and Explore Next agree', async ({ page }) => {
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const x = WineDNA.profile('red', WineHistory.getAll(), 'Reds');
    const ex = ExploreNext.suggest('red', WineHistory.getAll(), 'Reds');
    return {
      acidityLevel: WineDNA.level(x.avg.acidity),
      // Explore reads the 90+ profile when there is one, so its "shares" must match that level.
      lovedLevels: Object.fromEntries(Object.entries(x.dnaAvg).map(([k, v]) => [k, WineDNA.level(v)])),
      shares: ex.picks.map((pk) => pk.shares),
    };
  });
  expect(out.acidityLevel).toBe('mid');
  const words = { body: { high: 'full body', low: 'light body', mid: 'medium body' }, tannins: { high: 'firm tannins', low: 'soft tannins', mid: 'medium tannins' }, acidity: { high: 'fresh, high acidity', low: 'softer acidity', mid: 'balanced acidity' } };
  const allowed = Object.entries(words).map(([k, w]) => w[out.lovedLevels[k]]);
  for (const s of out.shares.filter(Boolean)) expect(allowed).toContain(s);
});

test('re-rating a wine refreshes the profile (not just adding one)', async ({ page }) => {
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const before = WineDNA.signature(WineHistory.getAll());
    const w = WineHistory.getAll()[0];
    WineHistory.rate(w.name, w.vintage, w.rating === 95 ? 90 : 95);
    return { before, after: WineDNA.signature(WineHistory.getAll()) };
  });
  expect(out.after).not.toBe(out.before);
});

test('the WineDNA tab shows the new sections with no console errors', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${BASE}/?demo=1#profile`);
  const root = page.locator('#root');
  // The thin line, the palate link and the Scripts row sit above the portrait and the lifts.
  await expect(page.getByTestId('dna-palate-link')).toContainText('Your palate');
  // The sommelier script itself sits under the portrait, not a link down to it; every section folds.
  const scripts = page.locator('[data-section="scripts"]');
  await expect(scripts).toContainText('What to say to a sommelier');
  await page.locator('[data-section="portrait"]').getByText('Your portrait').click();
  await expect(page.getByTestId('dna-taste-tiles')).toHaveCount(0);
  await expect(page.locator('[data-section="portrait"]')).toContainText('·');
  await page.locator('[data-section="portrait"]').getByText('Your portrait').click();
  await expect(page.getByTestId('dna-taste-tiles')).toBeVisible();
  for (const t of ['Based on your 6 Outstanding (90+) reds', 'Why you rate what you rate', 'How Well We Know You', 'Your rating at each price', 'Your best ratings come from', 'How your choices are changing', 'Blind Call accuracy']) {
    await expect(root, t).toContainText(t);
  }
  // Removed: duplicate personality badge, XP bar, "1 of 4" arrows, generic grape claims.
  for (const t of ['swipe or tap', 'to Sommelier', 'grippy by nature', 'palate is getting sharper']) await expect(root).not.toContainText(t);
  expect(errors).toEqual([]);
});

test('rating controls use the Parker scale', async ({ page }) => {
  await page.goto(`${BASE}/?demo=1#profile`);
  await page.locator('#root').getByText('Top Reds').scrollIntoViewIfNeeded();
  await page.locator('#root').getByText(/^#1$/).click();
  const root = page.locator('#root');
  await page.getByTestId('wine-hero-rating').click(); // the hero's rating: a tap changes it
  await expect(root).toContainText('100-point scale: 96+ Extraordinary');
  for (const n of ['70', '85', '95']) await expect(root.getByText(n, { exact: true }).first()).toBeVisible();
});

test('one name per grape: WineDNA, Learn unlocks, articles and XP agree', async ({ page }) => {
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const self = GRAPE_ALLOWLIST.filter((g) => WineDNA.grape(g) !== g);
    const fold = (x) => WineDNA._fold(x);
    // A synonym may name a grape outside the 50 (it has no quiz yet), but never a second spelling of one of them.
    const syn = [...new Set(Object.values(WineDNA.GRAPE_SYNONYMS))].filter((t) => !GRAPE_ALLOWLIST.includes(t) && GRAPE_ALLOWLIST.some((g) => fold(g) === fold(t)));
    const labels = ['Pinot Gris', 'pinot grigio', 'Grauburgunder', 'Shiraz', 'Gewurztraminer', 'Albarino', 'Mourvedre', 'Primitivo', 'Zinfandel']
      .map((g) => [WineDNA.grape(g), GrapeUnlocks.key(g)]);
    return { self, syn, labels };
  });
  // Every Learn grape keeps its own name, and no synonym lands on another spelling of a Learn grape.
  expect(out.self).toEqual([]);
  expect(out.syn).toEqual([]);
  expect(out.labels).toEqual([
    ['Pinot Grigio', 'Pinot Grigio'], ['Pinot Grigio', 'Pinot Grigio'], ['Pinot Grigio', 'Pinot Grigio'], ['Syrah', 'Syrah'],
    ['Gewürztraminer', 'Gewürztraminer'], ['Albariño', 'Albariño'], ['Mourvèdre', 'Mourvèdre'], ['Primitivo', 'Primitivo'], ['Zinfandel', 'Zinfandel'],
  ]);
});

test('WineDNA opens on the type they drink most, not the first one ticked at onboarding', async ({ page }) => {
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    UserPrefs.save({ ...UserPrefs.get(), types: ['rose', 'red'] });
    sessionStorage.removeItem(UserPrefs.TYPE_TAB_KEY);
    const wines = WineHistory.getAll();
    const most = UserPrefs.openingType(wines);
    const none = UserPrefs.openingType([]);
    UserPrefs.rememberType('white');
    const picked = UserPrefs.openingType(wines);
    sessionStorage.removeItem(UserPrefs.TYPE_TAB_KEY);
    return { most, none, picked };
  });
  expect(out).toEqual({ most: 'red', none: 'rose', picked: 'white' });
  await page.goto(`${BASE}/?demo=1#profile`);
  const reds = page.locator('#root').getByText('Red', { exact: true }).first();
  await expect(reds).toHaveCSS('font-weight', '500');
});

test('wines named in WineDNA open their details', async ({ page }) => {
  await page.goto(`${BASE}/?demo=1#home`);
  await page.evaluate(() => { localStorage.setItem('vinterest_wineDNA_unlock_seen', '1');
    const all = WineHistory.getAll(); const w = all.find((x) => x.type === 'red' && x.rating >= 90); w.buy_again = true; WineHistory.save(all); });
  await page.goto(`${BASE}/?demo=1#profile`);
  const root = page.locator('#root');
  await expect(root.locator('[data-section="house"]')).toContainText('Buy again');
  // Restock opens the bottle on its Shop tab (every way to buy it is there), never a shop straight away.
  await page.getByTestId('house-wines').getByRole('button', { name: /^Restock/ }).first().click();
  await expect(page).toHaveURL(/#detail/);
  await expect(root.getByText(/Restock|Find it/).first()).toBeVisible();
  await page.goBack();
  await expect(root.locator('[data-section="house"]')).toBeVisible();
  const row = page.getByTestId('house-wines').getByRole('button').first();
  // The row says "Name 2018"; the wine's header sets the year on its own line, so match the name alone.
  const name = (await row.locator('div div').first().innerText()).trim().replace(/^♥/, '').replace(/\s+(19|20)\d\d$/, '').trim();
  await row.click();
  await expect(root.getByText('Details', { exact: true })).toBeVisible();
  await expect(root).toContainText(name);
});

test('local grape names and clones go by their variety: Sangiovese Grosso is Sangiovese', async ({ page }) => {
  await page.goto('http://localhost:4173/?demo=1#home');
  const out = await page.evaluate(() => [
    ['Sangiovese Grosso', 'Prugnolo Gentile', 'Spanna', 'Tinta del País', 'Weissburgunder', 'Steen'].map((g) => WineDNA.grape(g)),
    GrapeUnlocks.key('Sangiovese Grosso'),
    TasteMatch.assess({ name: 'Brunello di Montalcino', type: 'red', grapes: ['Sangiovese Grosso'], body: 0.8, tannins: 0.8, acidity: 0.75 },
      [...WineHistory.getAll(), ...[90, 92, 94].map((r, i) => ({ name: `Chianti ${i}`, type: 'red', grapes: ['Sangiovese'], rating: r, body: 0.6, tannins: 0.7, acidity: 0.8 }))])
      .reasons.map((r) => r.text).join(' '),
  ]);
  expect(out[0]).toEqual(['Sangiovese', 'Sangiovese', 'Nebbiolo', 'Tempranillo', 'Pinot Blanc', 'Chenin Blanc']);
  expect(out[1]).toBe('Sangiovese');
  expect(out[2]).toContain('Sangiovese Grosso (Sangiovese):');
  expect(out[2]).not.toContain('new grape');
});

test('tapping a type with no wines opens its tab (no pop-up), and tabs name each type in the singular', async ({ page }) => {
  const errors = collectErrors(page);
  // beforeEach has already seeded storage once, so this one sets its own after the first load.
  await page.goto(`${BASE}/#home`);
  await page.evaluate(() => {
    localStorage.clear();
    Object.entries({ vinterest_onboarded: '1', vinterest_age_ok: '1', vinterest_wineDNA_unlock_seen: '1', vinterest_region: 'uk',
      vinterest_wines: JSON.stringify([{ name: 'Prado Enea Gran Reserva', producer: 'Bodegas Muga', type: 'red', region: 'Rioja', country: 'Spain', grapes: ['Tempranillo'], rating: 96, scanned_at: '2026-09-01T12:00:00Z' }]) })
      .forEach(([k, v]) => localStorage.setItem(k, v));
  });
  await page.goto(`${BASE}/#profile`);
  const root = page.locator('#root');
  for (const t of ['Red', 'White', 'Rosé', 'Sparkling']) await expect(root.getByText(t, { exact: true }).first()).toBeVisible();
  await expect(root.getByText('Reds', { exact: true })).toHaveCount(0);
  await expect(root.getByText('Whites', { exact: true })).toHaveCount(0);
  await root.getByText('White', { exact: true }).first().click();
  await expect(root.getByText('White', { exact: true }).first()).toHaveCSS('font-weight', '500');
  await expect(root).not.toContainText("You haven't scanned a");
  expect(errors).toEqual([]);
});

// A bottle they've scored in another year leads the match: Cervaro della Sala 2019 scored 100,
// the 2022 scanned under a slightly different name. A different wine from the same producer
// and a different year of the same wine never merge in My Wines.
test('another vintage of the same wine anchors the match and says so', async ({ page }) => {
  await page.goto(`${BASE}/#home`);
  const out = await page.evaluate(() => {
    const white = (name, rating, extra = {}) => ({ name, type: 'white', producer: 'Antinori', region: 'Umbria', country: 'Italy', grapes: ['Chardonnay'], rating, body: 0.5, acidity: 0.6, sweetness: 0.05, vintage: 2021, ...extra });
    const wines = [
      white('Cervaro della Sala', 100, { vintage: 2019, body: 0.8 }),
      { ...white('Muscadet Sèvre et Maine', 84), producer: 'Domaine Luneau', region: 'Loire', grapes: ['Melon de Bourgogne'], body: 0.3 },
      { ...white('Sancerre', 86), producer: 'Henri Bourgeois', region: 'Loire', grapes: ['Sauvignon Blanc'], body: 0.35 },
      { ...white('Albariño', 85), producer: 'Pazo Señorans', region: 'Rías Baixas', grapes: ['Albariño'], body: 0.4 },
    ];
    const scan = { name: 'Cervaro Della Sala, Antinori', vintage: 2022, type: 'white', producer: 'Marchesi Antinori', region: 'Umbria', country: 'Italy', grapes: ['Chardonnay', 'Grechetto'], body: 0.75, acidity: 0.6, sweetness: 0.05 };
    const m = TasteMatch.assess(scan, wines);
    const other = TasteMatch.assess({ ...scan, name: 'Bramìto della Sala', vintage: 2022 }, wines);
    return {
      same: WineHistory.otherVintage(scan, wines[0]), sameYear: WineHistory.otherVintage({ ...scan, vintage: 2019 }, wines[0]),
      notOther: WineHistory.otherVintage({ ...scan, name: 'Bramìto della Sala' }, wines[0]), merged: WineHistory.same(scan, wines[0]),
      pct: m.pct, verdict: m.verdict, first: m.reasons[0].text, summary: m.summary, vintages: m.vintages,
      up: m.breakdown.up.map((x) => x.text), why: m.breakdown.pctWhy, otherPct: other.pct, otherFirst: other.reasons[0].kind,
    };
  });
  expect(out.same).toBe(true);
  expect(out.sameYear).toBe(false); // the same year is the same entry, not another vintage
  expect(out.notOther).toBe(false);
  expect(out.merged).toBe(false); // two years stay two wines
  expect(out.vintages).toEqual([{ vintage: 2019, rating: 100 }]);
  expect(out.first).toBe("You gave the 2019 a 100. Vintages vary, but it's the same wine.");
  expect(out.summary).toBe("You gave the 2019 a 100, so we think you'd rate this one Extraordinary.");
  expect(out.pct).toBeGreaterThanOrEqual(96);
  expect(out.verdict).toBe('hit');
  expect(out.up[0]).toBe('Other vintages of this wine: you rated the 2019 100');
  expect(out.why).toMatch(/^The same wine from another year is the best guide there is/);
  expect(out.otherFirst).not.toBe('vintage');
});

test('other vintages are found across loose label readings (a year in the name, a dropped Reserva), never across tiers', async ({ context, page }) => {
  await makeDeterministic(page);
  await stubNetwork(context);
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    const a = { name: 'Viña Ardanza Reserva', producer: 'La Rioja Alta', vintage: 2016, type: 'red', region: 'Rioja', grapes: ['Tempranillo'], body: 0.7, tannins: 0.6, acidity: 0.6 };
    const v = (name, vintage, rating) => ({ ...a, name, vintage, rating });
    const pairs = [v('Viña Ardanza Reserva 2020', 2020, 98), v('Viña Ardanza', 2015, 95), v('Vina Ardanza Reserva', 2019, 93), v('Viña Ardanza Gran Reserva', 2015, 90), v('Viña Arana Reserva', 2017, 85)];
    // Four Riojas scored low beside them: without the vintages the match would be middling.
    const others = ['CVNE Gran Reserva', 'MOOM Tempranillo', 'Banda Azul', 'Montaria Reserva'].map((n, i) => ({ ...a, name: n, producer: 'Someone', vintage: 2018 + i, rating: 80 + i * 2 }));
    const all = pairs.slice(0, 3).concat(others);
    const m = TasteMatch.assess(a, all);
    return { found: pairs.map((p) => WineHistory.otherVintage(a, p)), vintages: m.vintages.map((x) => x.vintage), pct: m.pct, expected: m.expected, first: m.reasons[0].kind, why: m.breakdown.pctWhy.slice(0, 60) };
  });
  expect(out.found).toEqual([true, true, true, false, false]);
  expect(out.vintages).toEqual([2020, 2019, 2015]);
  expect(out.first).toBe('vintage');
  expect(out.expected).toBeGreaterThanOrEqual(94);
  expect(out.pct).toBeGreaterThanOrEqual(90);
  expect(out.why).toMatch(/^The same wine from another year is the best guide/);
});

// Your rules (WineDNA.rules): three things to do next time they're buying, from what the profile
// already knows. Reach for what lifts their ratings (with the price band that does too), skip what
// holds them back (one finding, never fused with a price band), try Explore Next's pick; before
// enough rated wines, one rule: rate more.
test('Your rules: reach, skip and try from the profile, and "rate more" before it is ready', async ({ page }) => {
  await page.goto(`${BASE}/?demo=1#profile`);
  const rules = await page.evaluate(() => { const w = WineHistory.getAll(); const p = WineDNA.profile('red', w, 'Reds'); return WineDNA.rules(p, ExploreNext.suggest('red', w, 'Reds')); });
  expect(rules.map((r) => r.kind)).toEqual(['reach', 'skip', 'try']);
  expect(rules[0].lead).toMatch(/^Reach for \w+(, (over|under|between) £\d+( and £\d+)?)?$/);
  expect(rules[0].why).toMatch(/^\d+ bottles, average rating \d+: \d+ points? above your average \d+\.$/);
  expect(rules[1].lead).toMatch(/^Skip \w+$/);
  expect(rules[2].lead).toMatch(/^Try /);
  expect(rules[2].why).not.toMatch(/\(think/);
  expect(rules[2].link).toEqual({ explore: true });
  // The card on the tab, and its Try row opening Explore Next.
  const card = page.getByTestId('dna-rules');
  await expect(page.locator('[data-section="rules"]')).toContainText("Next time you're buying");
  await expect(card.locator('[data-rule="reach"]')).toContainText(rules[0].lead);
  await card.locator('[data-rule="try"]').click();
  await expect(page.locator('[data-section="explore"]')).toBeInViewport();
  // Too few rated: one rule, to rate more.
  const early = await page.evaluate(() => { const w = WineHistory.getAll().filter((x) => x.type === 'red').slice(0, 3); const p = WineDNA.profile('red', w, 'Reds'); return WineDNA.rules(p, null); });
  expect(early).toHaveLength(1); expect(early[0].kind).toBe('more'); expect(early[0].lead).toMatch(/^Rate \d+ more reds$/);
});

// A name is said once: the label reader sometimes runs a wine's name and its appellation together
// ("Sassicaia Bolgheri Sassicaia"). A place that is the wine's own name stays.
test('a doubled wine name is shown once, and a rescan under the short name is the same bottle', async ({ page, context }) => {
  await stubNetwork(context);
  await page.goto(`${BASE}/#home`);
  const out = await page.evaluate(() => {
    const t = (name, w = {}) => WineDNA.shownName({ name, ...w });
    const saved = { name: 'Sassicaia Bolgheri Sassicaia', producer: 'Tenuta San Guido', region: 'Bolgheri Sassicaia', vintage: 2016, type: 'Red' };
    return {
      sass: t('Sassicaia Bolgheri Sassicaia', { region: 'Bolgheri Sassicaia' }),
      year: WineDNA.nameYear(saved),
      chablis: t('Chablis Premier Cru', { region: 'Chablis' }),
      tig: t('Tignanello Toscana', { region: 'Toscana IGT' }),
      twice: t('Barolo Cannubi Barolo Cannubi', { region: 'Barolo' }),
      boga: t('Boga Boga'),
      fresh: WineDNA.cleanWine({ ...saved, confidence: 'high' }).name,
      same: WineHistory.same(saved, { ...saved, name: 'Sassicaia' }),
    };
  });
  expect(out).toEqual({ sass: 'Sassicaia', year: 'Sassicaia 2016', chablis: 'Chablis Premier Cru', tig: 'Tignanello Toscana', twice: 'Barolo Cannubi', boga: 'Boga Boga', fresh: 'Sassicaia', same: true });
});
