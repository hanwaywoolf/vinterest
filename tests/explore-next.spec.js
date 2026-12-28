// Explore Next on WineDNA: suggestions ranked from the user's DNA, a detail screen that teaches
// the style and prices bottles around their usual spend, scanned styles moving to "explored",
// and "Add to Learn" putting a real article on the Learn shelf.
const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('@playwright/test');
const { stubNetwork, makeDeterministic, seedLocalStorage, collectErrors, ROOT } = require('./helpers');

const BASE = 'http://localhost:4173';

test('every catalogue style is complete and valid', () => {
  const styles = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/explore-styles.json'), 'utf8'));
  const types = ['red', 'white', 'rose', 'sparkling', 'orange', 'dessert', 'fortified'];
  expect(new Set(styles.map((s) => s.id)).size).toBe(styles.length);
  for (const s of styles) {
    expect(types, s.id).toContain(s.type);
    for (const k of ['name', 'region', 'country', 'adds']) expect(s[k], `${s.id}.${k}`).toBeTruthy();
    for (const k of ['taste', 'why', 'label', 'ask']) expect(s.learn[k], `${s.id}.learn.${k}`).toBeTruthy();
    expect(Object.keys(s.profile).length, s.id).toBeGreaterThan(0);
    for (const v of Object.values(s.profile)) expect(v >= 0 && v <= 1, s.id).toBe(true);
    expect(s.match.length, s.id).toBeGreaterThan(0);
  }
  for (const t of types) expect(styles.filter((s) => s.type === t).length, t).toBeGreaterThanOrEqual(3);
});

test('suggestions come from the DNA, span countries, and a scanned style becomes explored', async ({ page }) => {
  await page.goto(`${BASE}/?demo=1#learn`);
  const out = await page.evaluate(() => {
    const before = ExploreNext.suggest('red', WineHistory.getAll(), 'Reds');
    const top = before.picks[0].style;
    // Scan a bottle of the top pick.
    const wines = [...WineHistory.getAll(), { name: `Test ${top.name}`, type: 'red', region: top.match[0], rating: 91, grapes: [] }];
    const after = ExploreNext.suggest('red', wines, 'Reds');
    return {
      picks: before.picks.map((p) => ({ id: p.style.id, country: p.style.country, why: p.why })),
      topId: top.id,
      afterPicks: after.picks.map((p) => p.style.id),
      explored: after.explored.map((e) => [e.style.id, e.wine.rating]),
      // A Veneto Cabernet mustn't count as having explored Loire Cabernet Franc.
      looseMatch: ExploreNext.matches(ExploreNext.style('loire_cab_franc'), { name: 'Le Argille Cabernet di Cabernet', region: 'Veneto', grapes: ['Cabernet Franc'] }),
    };
  });
  expect(out.picks).toHaveLength(3);
  expect(new Set(out.picks.map((p) => p.country)).size).toBe(3);
  for (const p of out.picks) expect(p.why.length).toBeGreaterThan(40);
  expect(out.afterPicks).not.toContain(out.topId);
  expect(out.explored).toContainEqual([out.topId, 91]);
  expect(out.looseMatch).toBe(false);
});

test('opening a suggestion teaches the style, prices bottles around the usual spend, and adds a Learn article', async ({ context, page }) => {
  const errors = collectErrors(page);
  const requests = [];
  await stubNetwork(context, {
    claudeRequests: requests,
    claudeText: (b) => (b.purpose === 'explore'
      ? JSON.stringify({ wines: [
        { tier: 'value', name: 'Bottle One', producer: 'P1', vintage: '2021', price_local: 14, why: 'An easy first look.' },
        { tier: 'mid-range', name: 'Bottle Two', producer: 'P2', vintage: '2020', price_local: 25, why: 'The classic style.' },
      ] })
      : ''),
  });
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_wineDNA_unlock_seen: '1' });
  await page.goto(`${BASE}/?demo=1#profile`);
  const root = page.locator('#root');
  await expect(root).toContainText('Explore Next');
  const first = await page.evaluate(() => ExploreNext.suggest('red', WineHistory.getAll(), 'Reds').picks[0].style);
  await page.getByTestId('explore-pick').first().click(); // a row a style: the top pick first

  for (const heading of ["Why it's next for you", 'What it tastes like', 'Why it tastes that way', 'How to spot it', 'What to ask for']) {
    await expect(root).toContainText(heading);
  }
  await expect(root).toContainText(first.learn.taste);
  // The case for it is drawn out: their bottle, the style it leads to, what carries over and what's new, and the two side by side.
  await expect(page.getByTestId('explore-bridge')).toContainText(first.name);
  await expect(page.getByTestId('explore-same-new')).toContainText('What carries over');
  expect(await page.getByTestId('explore-trait').count()).toBeGreaterThan(0);
  await expect(root).toContainText('Bottle Two');
  await expect(root).toContainText('Your usual');
  const prompt = requests.find((r) => r.purpose === 'explore').messages[0].content;
  expect(prompt).toContain(first.name);
  expect(prompt).toMatch(/usual spend on red wine is £\d+–£\d+ GBP/);

  await root.getByText('Add to Learn', { exact: true }).click();
  await expect(root).toContainText('On your Learn shelf');
  const stub = await page.evaluate(() => JSON.parse(localStorage.getItem('vinterest_gen_stubs')).find((s) => s.archetypeId === 'explore_style_intro'));
  expect(stub.title).toBe(`Explore Next: ${first.name}`);
  expect(stub.facts).toContain(first.learn.why);
  expect(errors).toEqual([]);
});

// Picks rotate: one shown on five different days and never opened rests, so the next style comes
// through; opening it keeps it; after its rest it's back.
test('Explore Next rotates picks they keep passing over', async ({ page }) => {
  await page.goto(`${BASE}/?demo=1#home`);
  const r = await page.evaluate(() => {
    const all = WineHistory.getAll(), day = 864e5, t0 = Date.now() - 5 * day; // the last showing was yesterday, so it's resting now
    Store.remove(ExploreNext.SEEN_KEY);
    const before = ExploreNext.suggest('red', all, 'Reds').picks.map((a) => a.style.id);
    for (let i = 0; i < 5; i++) ExploreNext.noteShown(ExploreNext.suggest('red', all, 'Reds').picks.slice(0, 1), t0 + i * day);
    const rested = ExploreNext.resting(before[0], t0 + 5 * day);
    const after = ExploreNext.suggest('red', all, 'Reds').picks.map((a) => a.style.id);
    const back = ExploreNext.resting(before[0], t0 + 40 * day);
    ExploreNext.markOpened(before[0]);
    const opened = ExploreNext.resting(before[0], t0 + 5 * day);
    return { before, after, rested, back, opened };
  });
  expect(r.rested).toBe(true);
  expect(r.after[0]).not.toBe(r.before[0]);
  expect(r.back).toBe(false);
  expect(r.opened).toBe(false);
});

// Your rules and Explore Next read the same ratings: a grape Your rules says to skip (it holds their
// ratings back) is never Explore Next's suggestion, which once said "Skip Syrah" above a Northern
// Rhône Syrah pick.
test('Explore Next never suggests the grape Your rules says to skip', async ({ page }) => {
  await page.goto(`${BASE}/?demo=1#learn`);
  const out = await page.evaluate(() => {
    const firm = (i, rating) => ({ name: `Firm Red ${i}`, producer: `House ${i}`, vintage: 2015 + (i % 6), type: 'red', region: ['Priorat', 'Rioja', 'Navarra', 'Barolo'][i % 4], country: ['Spain', 'Spain', 'Spain', 'Italy'][i % 4],
      grapes: [['Grenache', 'Tempranillo', 'Grenache', 'Nebbiolo'][i % 4]], body: 0.65, tannins: 0.65, acidity: 0.65, sweetness: 0.05, rating, scanned_at: Date.now() - i * 864e5 });
    const wines = [...Array(16)].map((_, i) => firm(i, 91 + (i % 4)));
    for (let i = 0; i < 4; i++) wines.push({ name: `Syrah Bottle ${i}`, producer: ['Torbreck', 'Craggy Range', 'Cayuse', 'Falernia'][i], vintage: 2018, type: 'red', region: ['Barossa Valley', 'Hawke\'s Bay', 'Walla Walla', 'Elqui'][i], country: ['Australia', 'New Zealand', 'USA', 'Chile'][i], grapes: ['Syrah'], body: 0.85, tannins: 0.8, acidity: 0.5, sweetness: 0.05, rating: 84 + i % 2, scanned_at: Date.now() - (20 + i) * 864e5 });
    const p = WineDNA.profile('red', wines, 'red');
    const down = (p.loves.down || []).filter((x) => x.kind === 'Grape').map((x) => x.name);
    const picks = ExploreNext.suggest('red', wines, 'Reds').picks;
    return { down, all: (p.loves.down || []).map((x) => x.kind + ':' + x.name), picks: picks.map((a) => ({ id: a.style.id, grapes: a.style.grapes.map((g) => WineDNA.grape(g) || g) })) };
  });
  expect(out.down, out.all.join(', ')).toContain('Syrah');
  expect(out.picks.length).toBeGreaterThan(0);
  for (const p of out.picks) expect(p.grapes, p.id).not.toContain('Syrah');
});
