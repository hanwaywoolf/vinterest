// Written for you headlines (Headlines, data/headlines.json): one per subject and kind of piece, never two alike.
const { test, expect } = require('@playwright/test');
const { stubNetwork, makeDeterministic, seedLocalStorage } = require('./helpers');
const BASE = 'http://localhost:4173';
test.beforeEach(async ({ context, page }) => { await makeDeterministic(page); await seedLocalStorage(page); await stubNetwork(context); await page.goto(`${BASE}/#home`); await page.waitForFunction(() => typeof Headlines !== 'undefined'); });

test('every region, grape, style and tasting word has its own headline and subhead, and no two are the same', async ({ page }) => {
  const r = await page.evaluate(() => {
    const out = [], bad = [];
    const add = (what, h) => { if (!h) return bad.push('missing: ' + what); out.push([what, h.title, h.subtitle]);
      if (/[{}]|undefined|null/.test(h.title + h.subtitle)) bad.push('hole: ' + what + ' ' + h.title + ' / ' + h.subtitle);
      if (h.title.length > 56) bad.push('long title: ' + h.title); if (h.subtitle.length > 125) bad.push('long subhead: ' + h.subtitle);
      if (/[—]|ageing|savour|flavour|colour|favourite/.test(h.title + h.subtitle)) bad.push('wording: ' + h.title + ' / ' + h.subtitle); };
    Object.keys(KNOWLEDGE.regions).forEach((region) => Object.keys(Headlines.REGION).forEach((k) => add(region + ' ' + k, Headlines.of(k, { region, regionB: 'Testland' }, { bottles: 3 }))));
    Object.keys(KNOWLEDGE.grapes).forEach((grape) => Object.keys(Headlines.GRAPE).forEach((k) => add(grape + ' ' + k, Headlines.of(k, { grape, count: 4 }, { bottles: 4 }))));
    EXPLORE_STYLES.forEach((s) => add(s.name, Headlines.of('explore_style_intro', { style: s.name })));
    Object.keys(KNOWLEDGE.descriptors).forEach((descriptor) => add(descriptor, Headlines.of('flavor_signature', { descriptor })));
    Object.keys(Headlines.TRAITS).forEach((trait) => add(trait, Headlines.of('trait_signature_piece', { trait })));
    ['Full-Bodied', 'Tannic'].forEach((trait) => add('rated ' + trait, Headlines.of('contradiction_piece', { trait, rating: 95, wineName: 'Alto' })));
    ['Red', 'White', 'Rosé', 'Sparkling', 'Orange', 'Dessert', 'Fortified'].forEach((type) => add(type, Headlines.of('new_type_entry', { type })));
    const twice = (i) => { const n = {}; out.forEach((o) => { (n[o[i]] = n[o[i]] || []).push(o[0]); }); return Object.entries(n).filter(([, v]) => v.length > 1); };
    // No shape used over and over either: the first two words of a title open at most four of them.
    const opens = {}; out.forEach((o) => { const k = o[1].split(' ').slice(0, 2).join(' '); opens[k] = (opens[k] || 0) + 1; });
    return { n: out.length, bad, titles: twice(1), subs: twice(2), opens: Object.entries(opens).filter(([k, v]) => v > 4 && !/^Your First/.test(k)) };
  });
  expect(r.bad).toEqual([]); expect(r.titles).toEqual([]); expect(r.subs).toEqual([]); expect(r.opens).toEqual([]);
  expect(r.n).toBeGreaterThan(450);
});

test('a subhead counts their bottles, one or many, and a subject outside the guide never repeats a shape on the shelf', async ({ page }) => {
  const r = await page.evaluate(() => {
    const one = Headlines.of('palate_vs_textbook', { region: 'Ribera del Duero' }, { bottles: 1 }).subtitle, many = Headlines.of('palate_vs_textbook', { region: 'Ribera del Duero' }, { bottles: 5 }).subtitle;
    const stubs = ['Nowhere Alto', 'Somewhere', 'Elsewhere'].map((region, i) => ({ id: 'x' + i, archetypeId: 'region_rules', title: 'The Rules Behind ' + region, subtitle: 'x', slots: { region } }));
    localStorage.setItem('vinterest_gen_article_x0_content', '1'); localStorage.setItem('vinterest_gen_article_x1_content', '1'); localStorage.setItem('vinterest_gen_article_x2_content', '1');
    ContentEngine._healStubs(stubs, []);
    const again = ContentEngine._healStubs(stubs, []);
    return { one, many, titles: stubs.map((s) => s.title), again };
  });
  expect(r.one).toContain('See where your bottle fits.'); expect(r.many).toContain('See where your 5 bottles fit.');
  expect(r.titles).toEqual(['Reading a Label from Nowhere Alto', 'What Somewhere Promises on the Bottle', 'The Small Print in Elsewhere']);
  expect(r.again).toBe(false); // settles: healing twice changes nothing
});
