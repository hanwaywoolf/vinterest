// Vinterest Agency (docs/seller.md): the visit brief for Eloise against Authentic Wines & Spirits' Ontario catalogue.
const { test, expect } = require('@playwright/test');

async function open(page, vp) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  if (vp) await page.setViewportSize(vp);
  await page.goto('http://localhost:4173/agency/');
  await page.waitForSelector('[data-testid=seller-brief],[data-testid=seller-meeting]');
  return errors;
}

test('the brief opens on Eloise with openings, a shortlist and no errors', async ({ page }) => {
  const errors = await open(page, { width: 1440, height: 900 });
  // Seller's own logo top left (the Vinterest mark with AGENCY under it), then whose visit this is.
  await expect(page.getByTestId('seller-logo')).toHaveAttribute('aria-label', 'Vinterest Agency'); await expect(page.getByTestId('seller-logo')).toContainText('AGENCY');
  const box = (id) => page.getByTestId(id).boundingBox(), logo = await box('seller-logo'), agency = await box('seller-agency');
  expect(logo.x).toBeLessThan(60); expect(agency.x).toBeGreaterThan(1000);
  await expect(page.getByTestId('seller-venue')).toContainText('Visit brief'); await expect(page.getByTestId('seller-venue')).toContainText('Eloise');
  // The agency's own logo sits top right.
  await expect(page.getByTestId('seller-agency')).toHaveAttribute('aria-label', /Authentic Wines & Spirits/);
  expect(await page.getByTestId('seller-agency').locator('img').evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true);
  await expect(page.getByTestId('seller-fact')).toContainText("Eloise's list leaves");
  expect(await page.getByTestId('seller-opening').count()).toBeGreaterThan(5);
  // The wine of ours that Eloise already lists is found, with the one multiple that isn't an estimate.
  await expect(page.getByTestId('seller-ours')).toContainText('Rosso di Orma');
  await expect(page.getByTestId('seller-ours')).toContainText('$87');
  expect(errors).toEqual([]);
});

test('the matching holds its rules', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const M = SellerMatch, all = M.all(), by = (cspc) => all.find((f) => f.item.cspc === cspc), short = M.shortlist();
    const houses = {}; short.forEach((f) => { const h = f.item.supplier || f.item.producer; houses[h] = (houses[h] || 0) + 1; });
    return {
      n: all.length, short: short.map((f) => ({ cspc: f.item.cspc, score: f.score, fills: f.fills.length, reasons: f.reasons.map((x) => x.basis) })),
      maxHouse: Math.max(...Object.values(houses)),
      cheap: by('321448').out, // Cono Sur Bicicleta Chardonnay, $9.65: far under their cheapest white
      ours: by('113778').out, // Rosso di Orma: already on the list
      spirit: by('21976').out, // Benromach 10
      cristal3L: by('93062').out,
      port: by('157586'), brut: by('224766'),
      sorted: all.every((f, i) => !i || all[i - 1].score >= f.score),
      touched: Object.keys(localStorage).filter((k) => k.startsWith('vbiz_')).length,
    };
  });
  expect(r.n).toBe(110);
  expect(r.short.length).toBeGreaterThanOrEqual(5);
  // Every shortlisted bottle fills an opening, and every reason says what it rests on.
  for (const f of r.short) { expect(f.fills).toBeGreaterThan(0); expect(f.reasons.every((b) => ['list', 'sheet', 'estimate'].includes(b))).toBe(true); }
  expect(r.maxHouse).toBeLessThanOrEqual(2);
  expect(r.cheap).toContain('Too cheap');
  expect(r.ours).toBe('Already on their list');
  expect(r.spirit).toContain('spirit');
  expect(r.cristal3L).toBeTruthy();
  // The list has no fortified wine and two desserts that want one; the Niagara traditional-method sparkling fits the
  // gap in their sparkling prices.
  expect(r.port.out).toBeNull(); expect(r.port.fills.some((o) => o.kind === 'dish')).toBe(true);
  expect(r.brut.fills.some((o) => o.k === 'glass:fizz')).toBe(true); // a traditional-method glass beside the Prosecco
  expect(r.sorted).toBe(true);
  // Seller keeps the prospect in memory: nothing of Teams' on this device is written.
  expect(r.touched).toBe(0);
});

test('every tab draws on a computer', async ({ page }) => {
  const errors = await open(page, { width: 1280, height: 900 });
  for (const [tab, id] of [['shortlist', 'seller-shortlist'], ['catalogue', 'seller-catalogue'], ['sheet', 'seller-sheet'], ['brief', 'seller-brief']]) {
    await page.getByTestId('seller-tab-' + tab).click();
    await expect(page.getByTestId(id)).toBeVisible();
  }
  await page.getByTestId('seller-tab-shortlist').click();
  expect(await page.getByTestId('seller-bottle').count()).toBeGreaterThanOrEqual(5);
  expect(await page.getByTestId('seller-reason').count()).toBeGreaterThan(2); // the first bottle opens on its full pitch
  expect(await page.getByTestId('seller-sheet-fit').count()).toBe(0);
  await page.getByTestId('seller-tab-catalogue').click();
  await page.getByTestId('seller-filter-out').click();
  await expect(page.getByTestId('seller-row').first()).toBeVisible();
  await page.getByTestId('seller-tab-sheet').click();
  expect(await page.getByTestId('seller-sheet-row').count()).toBeGreaterThanOrEqual(5);
  expect(await page.getByTestId('seller-sheet-fit').count()).toBeGreaterThanOrEqual(5); // each fit colour-coded
  expect(errors).toEqual([]);
});

test('on a phone the app is four screens: the meeting, the shortlist, practice and what happened', async ({ page }) => {
  const errors = await open(page, { width: 390, height: 844 });
  // It opens on the meeting, not the Brief: their list, the openings, each bottle with its price and the thing to say.
  await expect(page.getByTestId('seller-meeting')).toBeVisible();
  await expect(page.getByRole('tab')).toHaveCount(4);
  for (const t of ['brief', 'bring', 'catalogue', 'leave']) await expect(page.getByTestId('seller-tab-' + t)).toHaveCount(0);
  const n = await page.evaluate(() => SellerMatch.shortlist().length);
  await expect(page.getByTestId('seller-meeting-bottle')).toHaveCount(n);
  await expect(page.getByTestId('seller-meeting-say')).toHaveCount(n);
  await expect(page.getByTestId('seller-meeting-price').first()).toContainText('to them');
  await expect(page.getByTestId('seller-phone-more')).toContainText('larger screen');
  // Nothing runs off the side, the header is short, and what a thumb presses is a thumb high, on every screen.
  const fits = (name) => page.evaluate((name) => { const sc = document.querySelector('[data-scroll]'), vw = innerWidth, out = [];
    document.querySelectorAll('[data-testid="seller-root"] *').forEach((e) => { const r = e.getBoundingClientRect(); if (r.width && r.right > vw + 1) out.push(e.dataset.testid || e.tagName); });
    const low = [...document.querySelectorAll('[data-team-btn],[data-pill][role="button"],[role="tab"]')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height < 36; }).map((e) => e.dataset.testid || e.textContent.slice(0, 20));
    return { name, over: [...new Set(out)], low: [...new Set(low)], head: sc.getBoundingClientRect().top <= 110, wide: sc.scrollWidth - sc.clientWidth <= 1 }; }, name);
  expect(await fits('meeting')).toEqual({ name: 'meeting', over: [], low: [], head: true, wide: true });
  // A bottle's full pitch is one tap from the meeting: the shortlist opens on that bottle, the others as summaries.
  const id = await page.getByTestId('seller-meeting-bottle').first().getAttribute('data-id');
  await page.getByTestId('seller-meeting-pitch').first().click();
  await expect(page.locator(`[data-testid="seller-bottle"][data-id="${id}"]`)).toHaveAttribute('data-view', 'full');
  expect(await page.locator('[data-testid="seller-bottle"][data-view="full"]').count()).toBe(1);
  // The pitch's label sits over its paragraph, so the words have the screen's width.
  const story = await page.getByTestId('seller-story').first().evaluate((e) => [...e.children].map((c) => Math.round(c.getBoundingClientRect().left)));
  expect(story[0]).toBe(story[1]);
  expect(await fits('shortlist')).toEqual({ name: 'shortlist', over: [], low: [], head: true, wide: true });
  // Opened from its tab, every bottle is a summary.
  await page.getByTestId('seller-tab-visit').click();
  await expect(page.getByTestId('seller-visit-row').first()).toBeVisible();
  expect(await fits('visit')).toEqual({ name: 'visit', over: [], low: [], head: true, wide: true });
  await page.getByTestId('seller-tab-shortlist').click();
  expect(await page.locator('[data-testid="seller-bottle"][data-view="full"]').count()).toBe(0);
  await page.getByTestId('seller-tab-practise').click();
  await expect(page.getByTestId('seller-buyer-list')).toBeVisible();
  expect(await fits('practise')).toEqual({ name: 'practise', over: [], low: [], head: true, wide: true });
  // Ask Vinny is in the header, never over the page; the prospects menu stays on the screen.
  expect(await page.getByTestId('seller-ask-open').evaluate((e) => !!e.closest('[data-testid="seller-phone-head"]'))).toBe(true);
  await page.getByTestId('seller-ask-open').click();
  await expect(page.getByTestId('seller-ask')).toBeVisible();
  await page.getByTestId('seller-ask-close').click();
  await page.getByTestId('seller-prospects').click();
  const menu = await page.getByTestId('seller-prospects-menu').boundingBox();
  expect(menu.x).toBeGreaterThanOrEqual(0); expect(menu.x + menu.width).toBeLessThanOrEqual(390);
  expect(errors).toEqual([]);
});

test('on a phone a tap on a fit score opens how it scored, on the meeting and the shortlist', async ({ page }) => {
  await open(page, { width: 390, height: 844 });
  const card = page.getByTestId('seller-meeting-bottle').first(), score = card.getByTestId('seller-score');
  await expect(score.getByTestId('seller-score-why')).toHaveText(/why/i);
  await expect(card.getByTestId('seller-why')).toHaveCount(0);
  await score.click();
  await expect(card.getByTestId('seller-why')).toContainText('How it scores');
  expect(await card.getByTestId('seller-reason').count()).toBeGreaterThan(1);
  await score.click();
  await expect(card.getByTestId('seller-why')).toHaveCount(0);
  // The next fit's six parts show the same way on a prospect a rep loaded.
  await page.evaluate(() => { SellerMatch.GLASS_FIRST = true; SellerMatch._tell(); });
  await page.getByTestId('seller-tab-shortlist').click();
  const b = page.getByTestId('seller-bottle').first();
  await b.getByTestId('seller-score').click();
  await expect(b.getByTestId('seller-why').getByTestId('seller-parts').getByTestId('seller-part')).toHaveCount(6);   // the bottle list's six; the glass fit's eight are under them
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('thin stock counts against a fit, cocktails are never dishes, and a long dish list folds', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    SellerMatch.GLASS_FIRST = true; SellerMatch._tell();
    const f0 = SellerMatch.shortlist()[0], i = f0.item, was = i.stock;
    i.stock = { warehouse: 40 }; SellerMatch._tell(); const deep = SellerMatch.fit(i);
    i.stock = { warehouse: 1 }; SellerMatch._tell(); const last = SellerMatch.fit(i);
    i.stock = { warehouse: 3 }; SellerMatch._tell(); const thin = SellerMatch.fit(i);
    i.stock = was; SellerMatch.GLASS_FIRST = false; SellerMatch._tell();
    const food = SellerProspect.food({ cocktails: [{ name: 'Risky Business' }], dishes: [
      { id: 'a', name: 'risky business', price: '$24.' },
      { id: 'b', name: 'yellow dogwood', desc: 'tromba blanco tequila, cinnamon, sage, lime, chilies; amaro', price: '$24.' },
      { id: 'c', name: 'grandma\'s hands', section: 'Cocktails', price: '$24.' },
      { id: 'd', name: 'roasted tomato soup', desc: 'sun-dried tomato, basil oil, crouton', price: '115. per person (three courses)' },
      { id: 'e', name: 'short rib', desc: 'bourbon glaze, mash', price: '$48.' },
      { id: 'f', name: 'flora', desc: 'tromba blanco tequila, cinnamon, sage', price: '$24.' },
      { id: 'g', name: 'shrimp cocktail', section: 'bar bites', desc: 'poached shrimp, cocktail sauce', price: '$21.' },
      { id: 'h', name: 'halibut', section: 'nye 2027', desc: 'artichoke, caviar' },
      { id: 'i', name: 'lemon ginger', section: 'spirit free', desc: 'ginger beer, maple lemonade', price: '$13.' }] });
    return { deep: deep.score, last: last.score, thin: thin.score, lastLine: last.minus.map((m) => m.text).join(' | '), lead: SellerMatch.LEAD,
      food: food.map((x) => x.id + ':' + x.price) };
  });
  expect(r.last).toBeLessThan(r.thin); expect(r.thin).toBeLessThan(r.deep);
  expect(r.last).toBeLessThan(r.lead); expect(r.lastLine).toMatch(/Only 1 case in the warehouse/);
  expect(r.food).toEqual(['d:', 'e:$48', 'g:$21']);
  // A long list of dishes opens on the best few.
  await page.getByTestId('seller-tab-shortlist').click();
  const n = await page.evaluate(() => SellerMatch.brief().shortlist[0].pitch.pairings.length);
  const b = page.getByTestId('seller-bottle').first();
  // Written dishes lead, grouped by the menu's sections, mains first; the rest are names until Show all.
  const lead = await page.evaluate(() => { const P = SellerMatch.brief().shortlist[0].pitch; return P.pairings.some(x => x.why) ? P.pairings.filter(x => x.why).length : Math.min(3, P.pairings.length); });
  if (n > lead) { await expect(b.getByTestId('seller-pairing')).toHaveCount(lead); await b.getByTestId('seller-pairing-all').click(); await expect(b.getByTestId('seller-pairing')).toHaveCount(n); }
  // Ranking: a main before a starter, never a sauce or an add-on; Vinny writes for no more than two of one section.
  const rank = await page.evaluate(() => ({ main: SellerMatch.course({ section: 'TURF – CANADIAN PRIME' }), starter: SellerMatch.course({ section: 'APPETIZERS' }), side: SellerMatch.course({ section: 'STARCHES' }), sauce: SellerMatch.course({ section: 'SAUCES' }), addon: SellerMatch.course({ section: 'STEAK ADD ONS' }),
    spread: SellerMatch.toWrite(['a', 'a', 'a', 'b', 'c', 'a'].map((k, j) => ({ dish: { id: j, section: k } })), 5).map(s => s.dish.section).join('') }));
  expect(rank).toEqual({ main: 0, starter: 1, side: 3, sauce: null, addon: null, spread: 'aabca' });
});

test('on a phone an opening opens its part of the brief, best fit first', async ({ page }) => {
  await open(page, { width: 390, height: 844 });
  const rows = page.getByTestId('seller-meeting-opening');
  await expect(rows).toHaveCount(5);
  const fits = await rows.evaluateAll((els) => els.map((e) => +e.dataset.fit));
  expect(fits).toEqual([...fits].sort((x, y) => y - x));
  // Tapping one shows what to say about it, what the list has there today and the bottles we'd bring.
  const k = await rows.first().getAttribute('data-k');
  const want = await page.evaluate((k) => { const o = SellerMatch.brief().openings.find((x) => x.k === k); return { fact: o.fact, top: o.wines[0].item.id, short: SellerMatch.shortlist().some((f) => f.item.id === o.wines[0].item.id) }; }, k);
  await rows.first().getByTestId('seller-meeting-opening-head').click();
  await expect(page.getByTestId('seller-meeting-opening-brief')).toContainText(want.fact);
  await expect(page.getByTestId('seller-meeting-answer').first()).toHaveAttribute('data-id', want.top);
  // A bottle on the shortlist opens on its full pitch; the rest of the openings are one tap away.
  expect(want.short).toBe(true);
  await page.getByTestId('seller-meeting-answer').first().click();
  await expect(page.locator(`[data-testid="seller-bottle"][data-id="${want.top}"]`)).toHaveAttribute('data-view', 'full');
  await page.getByTestId('seller-tab-sheet').click();
  await page.getByTestId('seller-meeting-open-all').click();
  expect(await rows.count()).toBe(await page.evaluate(() => SellerMatch.brief().openings.filter((o) => o.wines.length).length));
});

test('Podglass reads a bottle\'s pitch aloud from the brief\'s own words, and plays the shortlist through', async ({ page }) => {
  await open(page, { width: 390, height: 844 });
  // The voice is stood in for: each line is noted and "said" in a moment.
  await page.evaluate(() => { window.__said = []; TeamVoice.unlock = () => {}; TeamVoice.stop = () => {}; TeamVoice.speak = (t) => { window.__said.push(t); return new Promise((r) => setTimeout(r, 30)); }; });
  const r = await page.evaluate(() => { const B = SellerMatch.brief(), f = SellerPod.can(B)[0], s = SellerPod.script(f, B), P = f.pitch;
    const own = [P.say, ...P.story.map((x) => x.t), ...P.pairings.map((x) => x.why).filter(Boolean), ...P.objections.map((x) => x.a), SellerMatch.about(f.item), ...B.openings.map((o) => o.fact)];
    return { id: f.item.id, n: s.length, keys: s.map((x) => x.k.split(':')[0]), long: s.filter((x) => x.text.length > 600).length, say: P.say, twice: s.filter((x) => x.text.includes(P.say)).length,
      // every sentence is the brief's or the engine's own, bar the spoken labels and the figures
      own: s.filter((x) => !['price'].includes(x.k)).every((x) => own.some((t) => x.text.includes(t.slice(0, 60)))), all: SellerPod.can(B).length, len: SellerPod.lengthOf(f, B), unwritten: SellerPod.script({ ...f, pitch: { ...P, written: false, say: null, story: [], objections: [] } }, B).length < s.length };
  });
  expect(r.keys.slice(0, 3)).toEqual(['name', 'open', 'say']); expect(r.keys[r.keys.length - 1]).toBe('again');
  expect(r.long).toBe(0); expect(r.twice).toBe(2); expect(r.own).toBe(true); expect(r.len).toMatch(/minute/);
  // One bottle: the bar says what is playing, steps a part at a time and stops at the end.
  await page.locator(`[data-testid="seller-meeting-bottle"][data-id="${r.id}"]`).getByTestId('seller-pod-play').click();
  await expect(page.getByTestId('seller-pod-bar')).toBeVisible();
  await expect(page.getByTestId('seller-pod-bar')).toHaveAttribute('data-playing', '0', { timeout: 5000 });
  expect(await page.evaluate(() => window.__said.length)).toBe(r.n);
  expect(await page.evaluate((say) => window.__said.filter((t) => t.includes(say)).length, r.say)).toBe(2);
  // Paused, Back and Next move a part and the words can be read.
  await page.getByTestId('seller-pod-back').click();
  await page.getByTestId('seller-pod-now').click();
  await expect(page.getByTestId('seller-pod-words')).toContainText(await page.evaluate(() => SellerPod.state().text.slice(0, 30)));
  // The player stays through the other screens and closes.
  await page.getByTestId('seller-tab-practise').click();
  await expect(page.getByTestId('seller-pod-bar')).toBeVisible();
  await page.getByTestId('seller-pod-close').click();
  await expect(page.getByTestId('seller-pod-bar')).toHaveCount(0);
  // Play all runs every written bottle in the shortlist's order.
  await page.getByTestId('seller-tab-sheet').click();
  await page.evaluate(() => { window.__said = []; });
  await page.getByTestId('seller-pod-all').click();
  await expect(page.getByTestId('seller-pod-bar')).toHaveAttribute('data-playing', '0', { timeout: 15000 });
  const all = await page.evaluate(() => { const B = SellerMatch.brief(); return { want: SellerPod.can(B).reduce((a, f) => a + SellerPod.script(f, B).length, 0), got: window.__said.length, st: SellerPod.state() }; });
  expect(all.got).toBe(all.want); expect(all.st.bottles).toBe(r.all); expect(all.st.bottle).toBe(r.all - 1);
  // A computer has no player.
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.getByTestId('seller-pod-bar')).toHaveCount(0);
});

test('the openings filter by kind and fold away, and each says what the list has today', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const all = await page.getByTestId('seller-opening').count();
  await page.getByTestId('seller-open-glass').click();
  const glass = page.getByTestId('seller-opening');
  expect(await glass.count()).toBeLessThan(all);
  expect(await glass.evaluateAll((els) => els.every((e) => e.dataset.kind === 'glass'))).toBe(true);
  await expect(glass.first()).toContainText('Poured today');
  await page.getByTestId('seller-open-call').click();
  // A missing wine is described from their own list, not with one line repeated on every card.
  const facts = await page.getByTestId('seller-opening-fact').evaluateAll((els) => els.map((e) => e.textContent));
  expect(new Set(facts).size).toBeGreaterThan(facts.length / 2);
  await expect(page.getByTestId('seller-opening').first()).toContainText('Closest today');
  await page.getByTestId('seller-openings').getByTestId('seller-fold').click();
  await expect(page.getByTestId('seller-opening')).toHaveCount(0);
});

test('a bottle anywhere opens its wine card: the sheet, a taste profile, how to talk about it and its pitch here', async ({ page }) => {
  const errors = await open(page, { width: 1440, height: 900 });
  await page.route('**chgwebmedia**', (r) => r.abort()); // the catalogue's pictures are the agency's own host
  await page.getByTestId('seller-tab-catalogue').click();
  await page.getByTestId('seller-row').and(page.locator('[data-id="a-81653"]')).click(); // Château des Charmes Barrel Fermented Chardonnay
  const card = page.getByTestId('seller-card');
  await expect(card).toContainText('Barrel Fermented Chardonnay');
  await expect(card).toContainText('Taste profile'); await expect(card).toContainText('How to talk about it'); await expect(card).toContainText('From the product sheet');
  await expect(card).toContainText('CSPC'); await expect(card).toContainText('81653');
  expect(await card.getByTestId('seller-talk').count()).toBeGreaterThanOrEqual(3);
  // Here: what it sells for by the bottle and the glass, each dish with why, and what they'll say back.
  await expect(card.getByTestId('seller-price-bottle')).toContainText('× cost'); await expect(card.getByTestId('seller-price-glass')).toContainText('a pour costs them');
  expect(await card.getByTestId('seller-pairing').count()).toBeGreaterThanOrEqual(1);
  expect(await card.getByTestId('seller-objection').count()).toBeGreaterThanOrEqual(2);
  // A bottle nobody has written about shows its figures and dishes, and says no pitch is written: no filled-in phrases.
  await page.getByTestId('seller-card-close').click();
  await page.getByTestId('seller-row').and(page.locator('[data-id="a-419770"]')).click(); // Wines of Substance Cabernet
  await expect(page.getByTestId('seller-card').getByTestId('seller-unwritten')).toBeVisible();
  await expect(page.getByTestId('seller-card').getByTestId('seller-story')).toHaveCount(0);
  expect(await page.getByTestId('seller-card').getByTestId('seller-pairing').count()).toBeGreaterThan(0);
  // A wine that can't go on the list still has its card, saying why.
  await page.getByTestId('seller-card-close').click();
  await page.getByTestId('seller-filter-out').click(); await page.getByTestId('seller-row').first().click();
  await expect(page.getByTestId('seller-card-fit')).toBeVisible();
  await page.keyboard.press('Escape'); await expect(page.getByTestId('seller-card')).toHaveCount(0);
  expect(errors.filter((e) => !/chgwebmedia|ERR_FAILED|Failed to load resource/.test(e))).toEqual([]);
});

test('the shortlist says one thing per bottle, prices the bottle and the glass, and folds', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const r = await page.evaluate(() => { const B = SellerMatch.brief(); return {
    says: B.shortlist.map((f) => f.pitch.say), opens: B.shortlist.map((f) => f.pitch.primary.k), written: B.shortlist.map((f) => f.pitch.written),
    pairs: B.shortlist.map((f) => f.pitch.pairings.map((x) => x.why)), story: B.shortlist.every((f) => f.pitch.story.length >= 3 && f.pitch.story.every((s) => s.t.length > 30)),
    // every piece of writing a rep is shown: the openings, and each bottle's line, pitch, dishes and objections
    texts: [...B.openings.filter((o) => o.wines.length).map((o) => o.fact), ...B.shortlist.flatMap((f) => [f.pitch.say, ...f.pitch.story.map((s) => s.t), ...f.pitch.pairings.map((x) => x.why), ...f.pitch.objections.flatMap((o) => [o.q, o.a])])],
    abouts: SellerCatalogue.wines().map((i) => SellerMatch.about(i)),
    green: _sFit(100), red: _sFit(0), mid: _sFit(50) }; });
  // Every shortlisted bottle has its pitch written, against the figures the engine gives today.
  expect(r.written.every(Boolean)).toBe(true);
  expect(new Set(r.says).size).toBe(r.says.length);
  expect(new Set(r.opens).size).toBe(r.opens.length); // one bottle for each opening
  for (const ws of r.pairs) expect(ws.every((w) => w && w.length > 15)).toBe(true);
  expect(r.story).toBe(true);
  // Nothing is said twice. The words are written, never a phrase with another wine's name dropped in: no run of
  // six words (figures aside) appears in two places anywhere in the brief.
  // The saved brief passes the product's own checks whole: put through them again, nothing is left out.
  const dropped = await page.evaluate(() => { const b = SellerMatch.briefs().vinny; return SellerVinny.clean({ openings: b.openings, bottles: b.bottles }).report.dropped; });
  expect(dropped).toEqual([]);
  // "In a sentence" is something to say out loud: no percentages, no doubled commas, one sentence.
  for (const a of r.abouts) { expect(a, a).not.toMatch(/%|,,|\d{2}/); expect(a.split('. ').length, a).toBe(1); expect(a.length, a).toBeLessThan(190); }
  // Fit runs from bright red at 0 through yellow to brilliant green at 100.
  expect(r.red).toContain('hsl(0,'); expect(r.mid).toContain('hsl(63,'); expect(r.green).toContain('hsl(125,');
  await page.getByTestId('seller-tab-shortlist').click();
  const first = page.getByTestId('seller-bottle').first();
  await expect(first.getByTestId('seller-say')).toBeVisible(); await expect(first.getByTestId('seller-prices')).toBeVisible();
  expect(await first.getByTestId('seller-story').count()).toBeGreaterThan(0);
  // The first bottle opens on its full pitch, the rest as summaries; the switch says which, and what the other holds.
  await expect(first).toHaveAttribute('data-view', 'full');
  const second = page.getByTestId('seller-bottle').nth(1);
  await expect(second).toHaveAttribute('data-view', 'summary'); await expect(second.getByTestId('seller-story')).toHaveCount(0);
  await expect(second.getByTestId('seller-bottle-fold')).toContainText('Show the full pitch'); await expect(second.getByTestId('seller-bottle-fold')).toContainText('dish');
  await second.getByTestId('seller-view-full').click(); expect(await second.getByTestId('seller-story').count()).toBeGreaterThan(0);
  await first.getByTestId('seller-bottle-fold').click();
  await expect(first.getByTestId('seller-story')).toHaveCount(0); await expect(first.getByTestId('seller-say')).toBeVisible(); await expect(first.getByTestId('seller-prices')).toBeVisible();
  await page.getByTestId('seller-all-summary').click(); await expect(page.getByTestId('seller-story')).toHaveCount(0);
  await page.getByTestId('seller-all-full').click(); expect(await page.getByTestId('seller-story').count()).toBeGreaterThan(8);
  // The tab says how many bottles are on it.
  await expect(page.getByTestId('seller-tab-shortlist')).toContainText(`(${r.says.length})`);
  await first.getByTestId('seller-bottle-name').click(); await expect(page.getByTestId('seller-card')).toBeVisible();
});

test('What to bring is the shortlist, marked by fit, and the fit filter shrinks it', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  await page.getByTestId('seller-tab-bring').click();
  const rows = page.getByTestId('seller-bring-row'), scores = () => rows.evaluateAll((els) => els.map((e) => +e.dataset.score));
  const base = await scores();
  expect(base.length).toBeGreaterThan(3); expect(base.every((s, i) => !i || base[i - 1] >= s)).toBe(true); // best fit first
  // Every bottle on the shortlist and nothing else (Martin, 18 Dec 2026: bottles taken off still showed here).
  const ids = await page.evaluate(() => [SellerMatch.bring().rows.map((r) => r.f.item.id).sort().join(), SellerMatch.shortlist().map((f) => f.item.id).sort().join()]);
  expect(ids[0]).toBe(ids[1]);
  const off = await page.evaluate(() => { const id = SellerMatch.shortlist()[0].item.id; SellerMatch.setShort(id, false); const gone = !SellerMatch.bring().rows.some((r) => r.f.item.id === id); SellerMatch.setShort(id, true); return gone; });
  expect(off).toBe(true);
  await page.getByTestId('seller-bring-70').click();
  const fewer = await scores(); expect(fewer.length).toBeLessThan(base.length); expect(fewer.every((s) => s >= 70)).toBe(true);
  await page.getByTestId('seller-bring-0').click();
  const more = await scores(); expect(more.length).toBe(base.length);
  await expect(page.getByTestId('seller-bring-count')).toContainText(String(more.length));
  // One bottle of each wine: no wine is carried twice in two sizes.
  const names = await page.evaluate(() => SellerMatch.bring(0).rows.map((r) => r.item.producer + '|' + r.item.name));
  expect(new Set(names).size).toBe(names.length);
  // A bottle can be ticked off as packed, and opens its wine card.
  await rows.first().getByTestId('seller-bring-pack').click(); await expect(rows.first().getByTestId('seller-bring-pack')).toHaveAttribute('aria-checked', 'true');
});

test('Vinny writes the brief: a few calls, checked before it is shown', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  // The saved brief is Vinny's, written for every bottle on the shortlist against today's figures.
  await expect(page.getByTestId('seller-writer-who')).toContainText('Vinny');
  const saved = await page.evaluate(() => SellerMatch.brief().shortlist.map((f) => ({ say: f.pitch.say, written: f.pitch.written, story: f.pitch.story.length, dishes: f.pitch.pairings.every((p) => p.why) })));
  expect(saved.every((b) => b.written && b.story === 4 && b.dishes)).toBe(true);
  // Writing it again: the model is stubbed to answer each call with its own bottles, one of them carrying a price
  // the facts never gave, one a sentence lifted from another bottle, and figures of its own for `against`.
  const r = await page.evaluate(async () => {
    // Every other word a number, so no two fixture lines share a run of six words unless the test means them to.
    let calls = 0; const prompts = [], asked = [], w = (words, n) => words.split(' ').map((x) => `${x} ${n}`).join(' ') + '.';
    window.claude = { complete: async ({ purpose, messages }) => { calls++; const text = messages[0].content; prompts.push(text); asked.push([purpose, (/Pieces to write for each bottle in this call: (ONLY "\w+|ONLY the two story parts "The wine|every)/.exec(text) || [])[1] || '']);
      const ids = [...text.split('[[cache-above]]').pop().matchAll(/^BOTTLE (a-\d+):/gm)].map((m) => m[1]), out = { openings: {}, bottles: {} };
      if (/Openings to write: yes/.test(text)) SellerVinny.ctx().opens.forEach((o, n) => { out.openings[o.k] = w('opening on their list said plainly', 9000 + n); });
      ids.forEach((id) => { const f = SellerMatch.shortlist().find((x) => x.item.id === id), n = id.slice(2);
        out.bottles[id] = { against: { bottle: 1 }, say: id === 'a-353184' ? 'This one lands at $4321 on your list.' : w('answers a gap only this code names', n),
          story: [{ h: 'Why it sells', t: w('reason a guest orders this one', n), basis: 'guide' }, { h: 'The wine', t: id === 'a-317057' ? 'Shared words that every single bottle would say again.' : id === 'a-616276' ? 'Shared words that every single bottle would say again.' : w('story told once for this wine alone', n), basis: 'sheet' }],
          dishes: Object.fromEntries(f.suits.map((s) => [s.dish.id, w('reason given for this dish only', n + s.dish.id.length)]).concat([['d-not-a-dish', 'Never kept.']])),
          objections: [{ q: `Why ${n}?`, a: w('because it is what you asked for', n) }] }; });
      return JSON.stringify(out); } };
    const res = await SellerVinny.write(), d = res.doc;
    return { calls, asked, cached: prompts.every((p) => p.split('[[cache-above]]')[0] === prompts[0].split('[[cache-above]]')[0]), report: res.report, rioja: !!d.bottles['a-353184'],
      against: d.bottles['a-157586'].against.bottle === SellerMatch.shortlist().find((f) => f.item.id === 'a-157586').landing.bottle,
      stories: [d.bottles['a-317057'], d.bottles['a-616276']].map((b) => b.story.length), heads: d.bottles['a-157586'].story.map((p) => p.h), stray: Object.values(d.bottles).some((b) => 'd-not-a-dish' in b.dishes), quoted: d.bottles['a-157586'].objections[0].q, stored: Object.keys(localStorage).filter((k) => /seller/i.test(k)) }; });
  expect(r.calls).toBe(8); expect(r.cached).toBe(true); // the openings, then two bottles a call from each writer (six bottles: the Ott rosé, in the shops only, isn't presented), the same cached head on each, and one more for the line to say the checks left out
  // Two writers: what is about the buyer's list on the brief's own purpose, the wine and the food on the quick one.
  expect(r.asked[0][0]).toBe('seller_brief'); expect(r.asked.filter((a) => a[0] === 'seller_wine').length).toBe(3); expect(r.asked.filter((a) => a[0] === 'seller_wine').every((a) => /The wine/.test(a[1]))).toBe(true);
  expect(r.asked.slice(1).filter((a) => a[0] === 'seller_brief').every((a) => /say/.test(a[1]))).toBe(true);
  expect(r.rioja).toBe(false); expect(r.report.missing).toEqual(['a-353184']); // a made-up price leaves the bottle unwritten
  expect(r.against).toBe(true); // the figures are the engine's, never the answer's
  // The openings asked about are capped, and the parts of a brief: openings alone, then the bottles; the rest alone when only some are missing.
  const parts = await page.evaluate(() => { const c = SellerVinny.ctx(); return { opens: c.opens.length <= SellerVinny.OPENS_MAX, all: SellerVinny.parts(c).map((p) => [p.openings, p.bottles.length]), rest: SellerVinny.parts(c, { openings: false, bottles: c.short.slice(0, 3) }).map((p) => [p.openings, p.bottles.length]) }; });
  expect(parts.opens).toBe(true); expect(parts.all[0]).toEqual([true, 0]); expect(parts.all.slice(1).every((x) => x[0] === false && x[1] >= 1 && x[1] <= 2)).toBe(true); expect(parts.rest).toEqual([[false, 2], [false, 2], [false, 1], [false, 1]]);
  expect(r.stories.sort()).toEqual([1, 2]); // the second use of a sentence is left out; each half keeps only its own parts, so Why it sells is there once
  expect(r.heads).toEqual(['The wine', 'Why it sells']);
  expect(r.stray).toBe(false); expect(r.quoted).toBe('"Why 157586?"'); expect(r.stored).toEqual([]);
  // The page now shows Vinny's, and says what the checks left out. The unwritten bottle shows its figures alone.
  await page.getByTestId('seller-tab-shortlist').click();
  await expect(page.getByTestId('seller-shortlist')).toContainText('answers 157586 a 157586 gap');
  expect(await page.evaluate(() => SellerMatch.brief().shortlist.find((f) => f.item.id === 'a-353184').pitch.written)).toBe(false);
});

test('the brief is written from the list, cocktail list and menu alone: no sales, and a line that claims them is dropped', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const r = await page.evaluate(() => { const c = SellerVinny.ctx(), prompt = SellerVinny.prompt(c), id = c.short[0].item.id;
    const j = { openings: {}, bottles: { [id]: { say: 'One plain thing to say about this bottle here.', story: [
      { h: 'Why it sells', t: 'You sold 60 glasses of the Sauternes, so the demand is plain.', basis: 'list' },
      { h: 'At the table', t: 'The Chablis is sold by the bottle and by the glass at your entry point.', basis: 'list' }], dishes: {}, objections: [] } } };
    const out = SellerVinny.clean(j, c, prompt);
    return { sold: /\bsold (lately|in the last)|\d+ glasses, \d+ bottles/i.test(prompt), cocktails: /The cocktail list/.test(prompt) && prompt.includes(TeamData.cocktails()[0].name), kept: out.doc.bottles[id].story.map((p) => p.h), why: out.report.dropped.map((d) => d.why).join('|') }; });
  expect(r.sold).toBe(false); expect(r.cocktails).toBe(true);
  expect(r.kept).toEqual(['At the table']); expect(r.why).toContain('sell or pour');
  // Neither saved brief says what Eloise sells.
  const texts = await page.evaluate(() => ['vinny'].flatMap((k) => { const b = SellerMatch.briefs()[k]; return [...Object.values(b.openings), ...Object.values(b.bottles).flatMap((x) => [x.say, ...x.story.map((p) => p.t), ...Object.values(x.dishes), ...x.objections.map((o) => o.q + ' ' + o.a)])]; }).filter((t) => SellerVinny.SALES.test(t)));
  expect(texts).toEqual([]);
});

test('a pitch never says where a fact came from: no sheet, no missing notes', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const r = await page.evaluate(() => { const c = SellerVinny.ctx(), prompt = SellerVinny.prompt(c), id = c.short[0].item.id, facts = prompt.split('[[cache-above]]').pop().split('Return ONLY valid JSON')[0];
    const j = { openings: {}, bottles: { [id]: { say: 'One plain thing to say about this bottle here.', story: [
      { h: 'The wine', t: 'The sheet gives no tasting note, so this is a guess at cherry and spice.', basis: 'estimate' },
      { h: 'At the table', t: 'Tempranillo with red cherry, vanilla and leather, at medium weight.', basis: 'estimate' }], dishes: {}, objections: [] } } };
    const out = SellerVinny.clean(j, c, prompt), hand = SellerMatch.briefs().vinny;
    return { facts: /\bsheet\b|nothing given|our estimate/i.test(facts), kept: out.doc.bottles[id].story.map((p) => p.h), why: out.report.dropped.map((d) => d.why).join('|'),
      hand: [...Object.values(hand.openings), ...Object.values(hand.bottles).flatMap((x) => [x.say, ...x.story.map((p) => p.t), ...Object.values(x.dishes), ...x.objections.map((o) => o.q + ' ' + o.a)])].filter((t) => SellerVinny.SOURCE.test(t)) }; });
  expect(r.facts).toBe(false); expect(r.kept).toEqual(['At the table']); expect(r.why).toContain('where a fact came from'); expect(r.hand).toEqual([]);
});

test('what a rep says is said to the buyer: your list, you pay, never their list or they pay', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const r = await page.evaluate(() => { const lines = (b) => [...Object.values(b.openings), ...Object.values(b.bottles).flatMap((x) => [x.say, ...x.story.map((p) => p.t), ...Object.values(x.dishes), ...x.objections.map((o) => o.a)])];
    const B = SellerMatch.briefs(), c = SellerVinny.ctx(), prompt = SellerVinny.prompt(c), id = c.short[0].item.id;
    const out = SellerVinny.clean({ openings: {}, bottles: { [id]: { say: 'Your list has a plain gap right here today.', story: [{ h: 'The price', t: 'They pay $21.10 a bottle and their usual multiple applies.', basis: 'list' }, { h: 'At the table', t: 'Softer than the Chablis you pour by the glass.', basis: 'list' }], dishes: {}, objections: [] } } }, c, prompt);
    return { vinny: lines(B.vinny).filter((t) => SellerVinny.voice(t)), engine: SellerMatch.answered({ plain: true }).map((o) => o.engineFact).filter((t) => SellerVinny.voice(t)),
      kept: out.doc.bottles[id].story.map((p) => p.h), why: out.report.dropped.map((d) => d.why).join('|'), guests: SellerVinny.voice('Guests know the name, and they order it without opening the list.') }; });
  expect(r.vinny).toEqual([]); expect(r.engine).toEqual([]);
  expect(r.kept).toEqual(['At the table']); expect(r.why).toContain('talks about the buyer'); expect(r.guests).toBe(false);
});

test('Ask Vinny answers from what we hold: the consumer guides, the restaurant\'s Teams training and the catalogue', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const r = await page.evaluate(() => { const src = (q, f) => SellerAsk.retrieve(q, f).map((u) => u.src + ': ' + u.title), all = SellerAsk.units(), by = {};
    all.forEach((u) => { by[u.src] = (by[u.src] || 0) + 1; });
    const p = SellerAsk.prompt('What is the difference between Reserva and Gran Reserva in Rioja?');
    return { by, rioja: src('What is the difference between Reserva and Gran Reserva in Rioja?'), dish: src('What suits the tuna carpaccio?'), focus: src('How long does it keep once opened?', 'a-157586')[0],
      cached: p.text.split('[[cache-above]]')[0] === SellerAsk.prompt('Something else entirely?').text.split('[[cache-above]]')[0], sold: /sold lately|\d+ glasses, \d+ bottles/.test(p.text), list: p.text.includes('Domaine des H') && p.text.includes('a-157586') }; });
  for (const k of ['Grape guide', 'Region guide', 'Wine Skills', 'Wine Basics', 'Styles', 'Wine facts', 'Your list', 'Your menu', 'Our catalogue']) expect(r.by[k], k).toBeGreaterThan(0);
  expect(r.by['Grape guide']).toBe(50); expect(r.by['Our catalogue']).toBe(110);
  expect(r.rioja.some((x) => x === 'Region guide: Rioja')).toBe(true); expect(r.rioja.some((x) => /^Our catalogue: .*Rioja/.test(x))).toBe(true);
  expect(r.dish.some((x) => /^Your menu: Tuna Carpaccio/.test(x))).toBe(true);
  expect(r.focus).toMatch(/^Our catalogue: Ferreira/); // the open bottle always comes first
  expect(r.cached).toBe(true); expect(r.sold).toBe(false); expect(r.list).toBe(true);
  // On the page: bottom right, a suggestion sends, the answer shows with where it came from.
  await page.evaluate(() => { window.__asked = []; window.claude = { complete: async ({ purpose, messages }) => { window.__asked.push({ purpose, text: messages[0].content });
    const n = window.__asked.length; return JSON.stringify(n === 1 ? { answer: 'Reserva is aged at least three years with one in oak. Gran Reserva is five with two in oak.', note: 'Check the vintage on the bottle.', wines: ['a-93062', 'not-ours', 'a-93062'] }
      : n === 2 ? { answer: 'It would sell at $4321 on your list.', note: '' } : { answer: 'You sold 60 glasses of it last month.', note: '' }); } }; });
  const btn = page.getByTestId('seller-ask-open'); await expect(btn).toBeVisible();
  const box = await btn.boundingBox(); expect(box.x).toBeGreaterThan(1100); expect(box.y).toBeGreaterThan(780);
  await btn.click(); await expect(page.getByTestId('seller-ask-suggest')).toHaveCount(3);
  await page.getByTestId('seller-ask-suggest').nth(1).click();
  await expect(page.getByTestId('seller-ask-a')).toContainText('Gran Reserva is five');
  await expect(page.getByTestId('seller-ask-note')).toContainText('Check the vintage'); await expect(page.getByTestId('seller-ask-used')).toContainText('Region guide: Rioja');
  // The bottles of ours an answer is about are pills under it (only ids the catalogue has, once each); one opens its card.
  await expect(page.getByTestId('seller-ask-wine')).toHaveCount(1); await expect(page.getByTestId('seller-ask-wine')).toContainText('3L');
  await page.getByTestId('seller-ask-wine').click(); await expect(page.getByTestId('seller-card')).toContainText('Cristal');
  await page.getByTestId('seller-card-close').click();
  expect(await page.evaluate(() => SellerAsk.wines({}, 'The ' + SellerCatalogue.short(SellerCatalogue.item('a-157586')) + ' would do it.'))).toEqual(expect.arrayContaining(['a-157586']));
  // A made-up price and a sales claim are never shown, and a follow-up carries the turn before.
  await page.getByTestId('seller-ask-box').fill('What would it sell for?'); await page.getByTestId('seller-ask-send').click();
  await expect(page.getByTestId('seller-ask-a').nth(1)).toContainText("don't have that figure");
  await page.getByTestId('seller-ask-box').fill('Does it sell well?'); await page.keyboard.press('Enter');
  await expect(page.getByTestId('seller-ask-a').nth(2)).toContainText("can't say what sells");
  const sent = await page.evaluate(() => ({ purposes: [...new Set(window.__asked.map((a) => a.purpose))], follow: window.__asked[1].text.includes('Earlier the rep asked'), stored: Object.keys(localStorage).filter((k) => /seller|ask/i.test(k)) }));
  expect(sent.purposes).toEqual(['seller_ask']); expect(sent.follow).toBe(true); expect(sent.stored).toEqual([]);
  // It stays available over a wine card, and knows which bottle is open.
  await page.getByTestId('seller-ask-close').click(); await page.getByTestId('seller-tab-catalogue').click();
  await page.getByTestId('seller-row').and(page.locator('[data-id="a-157586"]')).click();
  await page.getByTestId('seller-ask-open').click(); await expect(page.getByTestId('seller-ask')).toContainText('About');
  await page.getByTestId('seller-ask-clear').click(); await expect(page.getByTestId('seller-ask-suggest').first()).toContainText('keep once opened');
});

test('a prospect is the seller\'s own: nothing from a restaurant\'s Teams data reaches Seller', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const r = await page.evaluate(() => { const d = TeamData.get(); return { venue: Object.keys(d.venue).sort(), cards: Object.values(d.cards).map((c) => Object.keys(c).filter((k) => !['id', 'style', 'at'].includes(k))).flat(),
    styled: Object.keys(d.cards).length, wines: Object.keys(d.wines).length, paired: Object.keys(d.pairings).length, dishes: Object.keys(d.dishes).length, people: TeamLearn.people().length, sales: (TeamSales.get().rows || []).length,
    extra: ['dishCards', 'cocktailCards'].map((k) => Object.keys(d[k] || {}).length), buyer: Object.keys(TeamBuyer.get()).sort(), reviewed: !!d.venue.reviewed, brand: !!d.venue.brand }; });
  expect(r.venue).toEqual(['about', 'city', 'country', 'created', 'currency', 'name', 'region', 'sample', 'style']); expect(r.brand).toBe(false); expect(r.reviewed).toBe(false);
  expect(r.cards).toEqual([]); expect(r.styled).toBe(r.wines); expect(r.paired).toBe(r.dishes); // Seller's own reading: a style per wine, a pairing per dish
  expect(r.people).toBe(0); expect(r.sales).toBe(0); expect(r.extra).toEqual([0, 0]); expect(r.buyer).toEqual(['at', 'retail']);
  // Nothing in Seller's sources loads a restaurant's Teams files.
  const fs = require('fs'), src = ['seller-app.jsx', 'seller-prospect.js', 'seller-match.js', 'seller-vinny.js', 'seller-ask.js', 'seller-screens.jsx'].map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  expect(src).not.toMatch(/TeamSample\.load|data\/team-/);
});

test('a new prospect is built from the files a rep uploads, and nothing else', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  // The readings, the analysis and the brief are stubbed: what's under test is the flow and what it builds.
  await page.evaluate(() => { window.__calls = []; window.claude = { complete: async ({ purpose, messages }) => { const c = messages[0].content, text = typeof c === 'string' ? c : c.find((b) => b.type === 'text').text, doc = typeof c === 'string' ? null : c.find((b) => b.type !== 'text');
    window.__calls.push({ purpose, doc: doc && doc.type, text });
    if (purpose === 'seller_read') {
      if (/"wines":\[/.test(text)) return JSON.stringify({ wines: [
        { sec: 'By the Glass', p: 'Tawse', n: 'Riesling', v: '2022', t: 'white', r: 'Niagara', c: 'Canada', g: ['Riesling'], gb: 'label', gl: '14' },
        { sec: 'White', p: 'Tawse', n: 'Riesling', v: '2022', t: 'white', r: 'Niagara', c: 'Canada', g: ['Riesling'], gb: 'label', bt: '62' },
        { sec: 'White', p: 'Domaine Laroche', n: 'Chablis', v: '2022', t: 'white', r: 'Chablis', c: 'France', g: ['Chardonnay'], gb: 'label', bt: '95' },
        { sec: 'Red', p: 'Marchesi di Barolo', n: 'Barolo', v: '2019', t: 'red', r: 'Piedmont', c: 'Italy', g: ['Nebbiolo'], gb: 'label', bt: '160' },
        { sec: 'Red', p: 'Catena', n: 'Malbec', v: '2021', t: 'red', r: 'Mendoza', c: 'Argentina', g: ['Malbec'], gb: 'label', gl: '16', bt: '70' },
        { sec: 'Red', p: 'Louis Jadot', n: 'Bourgogne Pinot Noir', v: '2021', t: 'red', r: 'Burgundy', c: 'France', g: ['Pinot Noir'], gb: 'label', bt: '88' },
        { sec: 'Sparkling', p: 'Mionetto', n: 'Prosecco', v: '', t: 'sparkling', r: 'Veneto', c: 'Italy', g: ['Glera'], gb: 'label', gl: '13', bt: '58' },
        { sec: 'Red', p: 'Mystery', n: 'House Red', v: '', t: 'red', r: '', c: '', g: [] }] });
      if (/"dishes":\[/.test(text)) return JSON.stringify({ dishes: [{ sec: 'Mains', n: 'Steak Frites', d: 'striploin, fries', pr: '48', main: 'beef', cook: 'grilled', flav: ['rich'] }, { sec: 'Mains', n: 'Roast Trout', d: 'brown butter', pr: '36', main: 'trout', flav: ['delicate'] }, { sec: 'Dessert', n: 'Chocolate Tart', d: 'dark chocolate', pr: '15', main: 'chocolate', flav: ['sweet'] }] });
      if (/"items":\[/.test(text)) return JSON.stringify({ items: [{ k: 'spirit', sec: 'Gin', n: "Hendrick's", cat: 'gin', size: '1oz', pr: '14' }, { k: 'spirit', sec: 'Gin', n: 'Tanqueray', cat: 'gin', size: '1oz', pr: '11' }, { k: 'spirit', sec: 'Whisky', n: 'Lagavulin 16', cat: 'scotch', size: '1oz', pr: '24' }, { k: 'beer', sec: 'On Tap', n: 'Steam Whistle Pilsner', cat: 'pilsner', by: 'Steam Whistle', fmt: 'draft', size: '16oz', pr: '10' }, { k: 'beer', sec: 'Cans', n: 'Guinness', cat: 'stout', by: 'Guinness', fmt: 'can', pr: '11' }, { k: 'spirit', sec: 'Gin', n: 'Tanqueray', cat: 'gin', pr: '11' }] });
      return JSON.stringify({ cocktails: [{ sec: 'Classics', n: 'Negroni', base: 'gin', ing: ['gin', 'Campari', 'vermouth'], pr: '19' }] });
    }
    if (purpose === 'seller_prospect') { const ws = [...text.matchAll(/^(w-[a-z0-9-]+) \|/gm)].map((m) => m[1]), ds = [...text.matchAll(/^(d-[a-z0-9-]+) \|/gm)].map((m) => m[1]);
      return ds.length ? JSON.stringify({ dishes: ds.map((id) => ({ id, best: [{ id: ws[0], why: 'It suits.' }, { id: 'w-not-on-the-list', why: 'x' }] })) })
        : JSON.stringify({ wines: [...new Set(ws)].map((id) => ({ id, body: /barolo|malbec/.test(id) ? 4 : 2, acid: 4, tannin: /barolo|malbec|pinot|red/.test(id) ? 3 : 0, sweet: 1, retail: 30 })) }); }
    return '{}'; } }; });
  await page.getByTestId('seller-prospects').click(); await expect(page.getByTestId('seller-prospect-row')).toHaveCount(1); // only the sample so far
  await page.getByTestId('seller-new-prospect').click();
  await expect(page.getByTestId('seller-intake')).toBeVisible(); await expect(page.getByTestId('seller-ask-open')).toHaveCount(0);
  await expect(page.getByTestId('seller-intake-read')).toHaveCSS('opacity', '0.35'); // a name and the list first
  await page.getByTestId('seller-intake-name').fill('Chez Test'); await page.getByTestId('seller-intake-city').fill('Ottawa');
  const pdf = (n) => Buffer.from('%PDF-1.4\n' + Array.from({ length: n }, () => '<< /Type /Page >>').join('\n') + '\n%%EOF');
  await page.getByTestId('seller-intake-list-input').setInputFiles({ name: 'wine-list.pdf', mimeType: 'application/pdf', buffer: pdf(1) });
  await page.getByTestId('seller-intake-menu-input').setInputFiles({ name: 'menu.pdf', mimeType: 'application/pdf', buffer: pdf(1) });
  await page.getByTestId('seller-intake-drinks-input').setInputFiles({ name: 'cocktails.pdf', mimeType: 'application/pdf', buffer: pdf(1) });
  await expect(page.getByTestId('seller-intake-file')).toHaveCount(3);
  await page.getByTestId('seller-intake-read').click();
  // What was read, to check: the glass page's Riesling joined its bottle, the wine with no price flagged.
  await expect(page.getByTestId('seller-intake-review')).toContainText('Chez Test: 7 wines, 3 dishes, 1 cocktails');
  await expect(page.getByTestId('seller-intake-n-wines')).toContainText('1 with no price read');
  await expect(page.getByTestId('seller-intake-wines').locator('tbody tr')).toHaveCount(7);
  await expect(page.getByTestId('seller-intake-wines').locator('tbody tr').first()).toContainText('$14'); await expect(page.getByTestId('seller-intake-wines').locator('tbody tr').first()).toContainText('$62');
  await page.getByTestId('seller-intake-build').click();
  // The brief opens on the new prospect, with the figures from its own files and Vinny set to writing.
  await expect(page.getByTestId('seller-intake')).toHaveCount(0);
  await expect(page.getByTestId('seller-venue')).toContainText('Chez Test'); await expect(page.getByTestId('seller-venue')).toContainText('Ottawa');
  const r = await page.evaluate(() => { const d = TeamData.get(); return { venue: d.venue.name, wines: Object.keys(d.wines).sort(), styled: Object.keys(d.cards).length, cards: Object.values(d.cards).flatMap((c) => Object.keys(c).filter((k) => !['id', 'style', 'at'].includes(k))),
    best: Object.values(d.pairings).flatMap((p) => p.best.map((b) => b.id)), cocktails: Object.values(d.cocktails).map((c) => c.name), about: d.venue.about, people: TeamLearn.people().length, sales: (TeamSales.get().rows || []).length,
    uploaded: SellerProspect.uploaded(), shortlist: SellerMatch.shortlist().length, saved: SellerMatch.briefs().vinny, purposes: [...new Set(window.__calls.map((c) => c.purpose))], docs: window.__calls.filter((c) => c.purpose === 'seller_read').map((c) => c.doc),
    eloise: window.__calls.some((c) => /Eloise|Tarlant/.test(c.text)), stored: Object.keys(localStorage).filter((k) => /seller|vbiz/i.test(k)) }; });
  expect(r.venue).toBe('Chez Test'); expect(r.wines).toHaveLength(7); expect(r.wines).toContain('w-tawse-riesling'); expect(r.styled).toBe(7); expect(r.cards).toEqual([]);
  expect(r.best).toHaveLength(3); expect(r.best).not.toContain('w-not-on-the-list'); expect(r.cocktails).toEqual(['Negroni']);
  expect(r.about).toContain('7 wines'); expect(r.about).toContain('3 are poured by the glass'); expect(r.people).toBe(0); expect(r.sales).toBe(0);
  expect(r.uploaded).toBe(true); expect(r.shortlist).toBeGreaterThan(0); expect(r.saved).toBeNull(); // Eloise's written brief never shows for another restaurant
  expect(r.purposes).toEqual(['seller_read', 'seller_prospect', 'seller_pairing', 'seller_brief', 'seller_wine']); // Vinny's second opinion on the pairs goes while the openings are written expect(r.docs).toEqual(['document', 'document', 'document', 'document']); // the drinks list is read twice: cocktails, then spirits and beer
  expect(r.eloise).toBe(false); expect(r.stored).toEqual([]);
  // It is kept in this browser under Agency's own keys (an index, and the prospect under its own key): there after a
  // reload, with the sample a click away, until removed.
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /^vagency_/.test(k)).map((k) => k.replace(/^vagency_p_p-.+$/, 'vagency_p_<id>')).sort())).toEqual(['vagency_p_<id>', 'vagency_prospects_v2']);
  await page.evaluate(() => SellerVinny.set({ venue: 'Chez Test', written: '2026-11-29', openings: {}, bottles: {} }));
  await page.reload(); await page.waitForSelector('[data-testid=seller-root]');
  await expect(page.getByTestId('seller-venue')).toContainText('Chez Test');
  expect(await page.evaluate(() => ({ wines: Object.keys(TeamData.get().wines).length, brief: (SellerVinny.held() || {}).written, teams: Object.keys(localStorage).filter((k) => /vbiz|seller/.test(k)) }))).toEqual({ wines: 7, brief: '2026-11-29', teams: [] });
  await page.getByTestId('seller-prospects').click(); await expect(page.getByTestId('seller-prospect-row')).toHaveCount(2);
  await expect(page.getByTestId('seller-prospect-row').first()).toContainText('7 wines, 3 dishes'); await expect(page.getByTestId('seller-prospect-row').first()).toContainText('brief written');
  await page.getByTestId('seller-prospect-row').nth(1).getByRole('button').first().click(); await expect(page.getByTestId('seller-venue')).toContainText('Eloise');
  await page.getByTestId('seller-prospects').click(); await page.getByTestId('seller-prospect-row').first().getByRole('button').first().click(); await expect(page.getByTestId('seller-venue')).toContainText('Chez Test');
  await page.getByTestId('seller-prospects').click(); await page.getByTestId('seller-prospect-remove').click(); await page.getByTestId('seller-prospect-remove-yes').click();
  await expect(page.getByTestId('seller-venue')).toContainText('Eloise'); await expect(page.getByTestId('seller-prospect-row')).toHaveCount(1);
  expect(await page.evaluate(() => SellerProspect.saved().length)).toBe(0);
  // A long PDF is read two pages a call, and a file over the limit is refused before any call.
  const jobs = await page.evaluate(() => ({ parts: SellerIntake.jobs([{ kind: 'pdf', name: 'long.pdf', data: btoa(Array.from({ length: 5 }, () => '<< /Type /Page >>').join('')) }]).map((j) => j.label), big: SellerIntake.tooBig({ data: 'x'.repeat(6 * 1024 * 1024) }), ok: SellerIntake.tooBig({ data: 'x'.repeat(1024) }) }));
  expect(jobs.parts).toEqual(['long.pdf, pages 1 to 2', 'long.pdf, pages 3 to 4', 'long.pdf, page 5']); expect(jobs.big).toBe(true); expect(jobs.ok).toBe(false);
  // A real PDF is cut into two-page files as it's picked, so each call carries only its own pages.
  const cut = await page.evaluate(async () => { const D = VinterestPDF.PDFDocument, d = await D.create(); for (let i = 0; i < 5; i++) d.addPage([300, 400]);
    const f = await SellerIntake.prepare({ kind: 'pdf', name: 'real.pdf', data: await d.saveAsBase64() }), pages = []; for (const p of f.parts) pages.push((await D.load(p.data)).getPageCount());
    return { pages, big: f.big, jobs: SellerIntake.jobs([f]).map((j) => j.label + ' | ' + j.scope), short: (await SellerIntake.prepare({ kind: 'pdf', name: 'two.pdf', data: await (await (async () => { const x = await D.create(); x.addPage(); x.addPage(); return x; })()).saveAsBase64() })).parts || null }; });
  expect(cut.pages).toEqual([2, 2, 1]); expect(cut.big).toBe(false); expect(cut.short).toBeNull();
  expect(cut.jobs).toEqual(['real.pdf, pages 1 to 2 | Read the whole document.', 'real.pdf, pages 3 to 4 | Read the whole document.', 'real.pdf, page 5 | Read the whole document.']);
});

// ---- prospects on the server: the Worker's /agency-api and two devices sharing one ----
const PROSPECT = () => ({ rev: 1, venue: { name: 'Shared Bistro', city: 'Guelph', country: 'CA', style: '', currency: { sym: '$', code: 'CAD' }, about: 'Shared Bistro is a restaurant in Guelph.' },
  wines: [{ id: 'w-tawse-riesling', producer: 'Tawse', name: 'Riesling', vintage: 2022, type: 'white', region: 'Niagara', country: 'Canada', grapes: ['Riesling'], section: 'White', glass: '$14', bottle: '$62' },
    { id: 'w-catena-malbec', producer: 'Catena', name: 'Malbec', vintage: 2021, type: 'red', region: 'Mendoza', country: 'Argentina', grapes: ['Malbec'], section: 'Red', glass: '$16', bottle: '$70' },
    { id: 'w-marchesi-di-barolo-barolo', producer: 'Marchesi di Barolo', name: 'Barolo', vintage: 2019, type: 'red', region: 'Piedmont', country: 'Italy', grapes: ['Nebbiolo'], section: 'Red', bottle: '$160' }],
  dishes: [{ id: 'd-steak-frites', name: 'Steak Frites', section: 'Mains', desc: 'striploin, fries', price: '$48', main: 'beef' }], cocktails: [],
  analysis: { at: 1, styles: { 'w-tawse-riesling': { body: 2, acid: 4, tannin: 0, sweet: 2 }, 'w-catena-malbec': { body: 4, acid: 3, tannin: 3, sweet: 1 }, 'w-marchesi-di-barolo-barolo': { body: 4, acid: 4, tannin: 5, sweet: 1 } }, retail: { 'w-catena-malbec': 24 }, pairings: { 'd-steak-frites': { best: [{ id: 'w-catena-malbec', why: 'It suits.' }] } } } });

test('the Worker keeps prospects behind a sign-in: a 404 until it is set up, then list, save, brief and remove', async () => {
  const path = require('path'), fs = require('fs');
  const worker = (await import(require('url').pathToFileURL((() => { const c = path.join(require('os').tmpdir(), `worker-agency-${process.pid}.mjs`); fs.copyFileSync(path.join(__dirname, '..', '_worker.js'), c); return c; })()).href + `?t=${Date.now()}`)).default;
  const rows = new Map(), realFetch = global.fetch, seen = [], urls = [];
  global.fetch = async (url, init = {}) => { const u = new URL(url), id = (/id=eq\.([^&]+)/.exec(u.search) || [])[1], m = init.method || 'GET'; seen.push(m + ' ' + u.pathname + ' ' + (init.headers.apikey || '')); urls.push(decodeURIComponent(u.search));
    if (m === 'GET' && id && /select=id,name/.test(decodeURIComponent(u.search))) return new Response(JSON.stringify(rows.has(id) ? [rows.get(id)] : []), { status: 200, headers: { 'content-type': 'application/json' } });
    const ok = (x) => new Response(JSON.stringify(x), { status: 200, headers: { 'content-type': 'application/json' } });
    if (m === 'GET') return ok(id ? (rows.has(id) ? [{ id }] : []) : [...rows.values()]);
    if (m === 'POST') { const r = { created_at: 't0', ...JSON.parse(init.body) }; rows.set(r.id, r); return ok([r]); }
    if (m === 'PATCH') { const r = { ...rows.get(id), ...JSON.parse(init.body) }; rows.set(id, r); return ok([r]); }
    if (m === 'DELETE') { rows.delete(id); return ok([]); } return new Response('no', { status: 500 }); };
  const env = { AGENCY_USERS: JSON.stringify({ Carey: 'grape-press-1', martin: 'cellar-door-2' }), SUPABASE_URL: 'https://db.example', SUPABASE_SECRET_KEY: 'server-key' };
  const call = async (body, auth, e = env, origin = 'https://vinterest.pages.dev') => { const r = await worker.fetch(new Request('https://vinterest.pages.dev/agency-api', { method: 'POST', headers: { 'content-type': 'application/json', origin, ...(auth ? { authorization: 'Basic ' + Buffer.from(auth).toString('base64') } : {}) }, body: JSON.stringify(body) }), e, { waitUntil() {} }); return { status: r.status, j: await r.json().catch(() => null) }; };
  try {
    expect((await call({ op: 'list' }, 'carey:grape-press-1', { ...env, AGENCY_USERS: '' })).status).toBe(404); // not set up: not there at all
    const bad = await call({ op: 'list' }, 'carey:grape-press-1', { ...env, AGENCY_USERS: '{“carey”: “x”}' }); expect(bad.status).toBe(503); expect(bad.j.code).toBe('agency_users_invalid'); // pasted with curly quotes
    expect((await call({ op: 'list' })).status).toBe(401); expect((await call({ op: 'list' }, 'carey:wrong')).status).toBe(401); expect((await call({ op: 'list' }, 'nobody:grape-press-1')).status).toBe(401);
    expect((await call({ op: 'list' }, 'carey:grape-press-1', env, 'https://evil.example')).status).toBe(403);
    expect(seen).toEqual([]); // nothing reached the database without a sign-in
    expect((await call({ op: 'login' }, 'CAREY:grape-press-1')).j).toEqual({ user: 'carey' });
    expect((await call({ op: 'save', id: 'p-../x', prospect: PROSPECT() }, 'carey:grape-press-1')).status).toBe(400);
    expect((await call({ op: 'save', id: 'p-shared-bistro-1', prospect: { venue: {} } }, 'carey:grape-press-1')).status).toBe(400);
    const s = await call({ op: 'save', id: 'p-shared-bistro-1', prospect: PROSPECT() }, 'carey:grape-press-1'); expect(s.status).toBe(200); expect(s.j.added_by).toBe('carey');
    // Martin sees it, adds the brief; the prospect's first author stays, a later save without a brief keeps the brief.
    let l = await call({ op: 'list' }, 'martin:cellar-door-2'); expect(l.j.prospects.map((r) => [r.id, r.name, r.city, r.added_by, r.brief || null])).toEqual([['p-shared-bistro-1', 'Shared Bistro', 'Guelph', 'carey', null]]);
    await call({ op: 'save', id: 'p-shared-bistro-1', prospect: PROSPECT(), brief: { venue: 'Shared Bistro', bottles: {} } }, 'martin:cellar-door-2');
    await call({ op: 'save', id: 'p-shared-bistro-1', prospect: PROSPECT() }, 'carey:grape-press-1');
    // The index the Prospects menu reads asks the database for names and counts, never the lists; each save keeps the counts.
    seen.length = 0; await call({ op: 'index' }, 'carey:grape-press-1'); expect(seen).toHaveLength(1); expect(urls.at(-1)).toContain('select=id,name,city,wines,dishes,briefs,'); expect(urls.at(-1)).not.toContain('prospect');
    expect([rows.get('p-shared-bistro-1').wines, rows.get('p-shared-bistro-1').dishes, rows.get('p-shared-bistro-1').briefs]).toEqual([3, 1, ['']]);
    expect((await call({ op: 'get', id: 'p-../x' }, 'carey:grape-press-1')).status).toBe(400);
    await call({ op: 'get', id: 'p-shared-bistro-1' }, 'carey:grape-press-1'); expect(urls.at(-1)).toContain('id=eq.p-shared-bistro-1'); expect(urls.at(-1)).toContain('prospect,brief');
    l = await call({ op: 'list' }, 'carey:grape-press-1'); expect(l.j.prospects[0].brief).toEqual({ venue: 'Shared Bistro', bottles: {} }); expect(l.j.prospects[0].added_by).toBe('carey'); expect(l.j.prospects[0].updated_by).toBe('carey');
    expect((await call({ op: 'remove', id: 'p-shared-bistro-1' }, 'martin:cellar-door-2')).status).toBe(200); expect((await call({ op: 'list' }, 'carey:grape-press-1')).j.prospects).toEqual([]);
    expect(seen.every((x) => x.endsWith(' server-key'))).toBe(true); expect(JSON.stringify(l.j)).not.toContain('grape-press');
  } finally { global.fetch = realFetch; }
});

test('a prospect loaded on one device is there on another, and for a colleague, once they sign in', async ({ browser }) => {
  // One fake shared space for both browsers; what's under test is the app's side of it.
  const rows = new Map(), users = { carey: 'grape-press-1', martin: 'cellar-door-2' }, gets = []; let stamp = 0;
  const serve = async (route) => { const req = route.request(), who = (() => { const [u, p] = Buffer.from((req.headers().authorization || '').replace(/^Basic /, ''), 'base64').toString().split(':'); return users[u] === p ? u : null; })(), b = JSON.parse(req.postData() || '{}');
    const out = (status, j) => route.fulfill({ status, headers: { 'content-type': 'application/json' }, body: JSON.stringify(j) });
    if (!who) return out(401, { error: 'That username and password were not recognised.' });
    if (b.op === 'login') return out(200, { user: who });
    if (b.op === 'index') return out(200, { prospects: [...rows.values()].map(({ prospect, brief, ...r }) => ({ ...r, wines: prospect.wines.length, dishes: prospect.dishes.length, briefs: brief ? [''] : [] })) });
    if (b.op === 'get') { gets.push(b.id); return rows.has(b.id) ? out(200, { prospect: rows.get(b.id) }) : out(404, { error: 'That prospect has been removed.', code: 'gone' }); }
    if (b.op === 'save') { const was = rows.get(b.id), r = { id: b.id, name: b.prospect.venue.name, city: b.prospect.venue.city, prospect: b.prospect, brief: 'brief' in b ? b.brief : was ? was.brief : null, added_by: was ? was.added_by : who, updated_by: who, created_at: was ? was.created_at : '2026-11-29T10:00:00Z', updated_at: 'stamp-' + (++stamp) }; rows.set(b.id, r); return out(200, { ok: true, id: b.id, updated_at: r.updated_at, added_by: r.added_by }); }
    if (b.op === 'remove') { rows.delete(b.id); return out(200, { ok: true }); } return out(400, {}); };
  const device = async () => { const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await ctx.newPage(); await page.route('**/agency-api', serve); await page.route('**chgwebmedia**', (r) => r.abort());
    await page.goto('http://localhost:4173/agency/'); await page.waitForSelector('[data-testid=seller-root]'); return page; };
  const signIn = async (page, u, p) => { await page.getByTestId('seller-prospects').click(); await page.getByTestId('seller-shared-in').click(); await page.getByTestId('seller-shared-user').fill(u); await page.getByTestId('seller-shared-pass').fill(p); await page.getByTestId('seller-shared-go').click(); };
  const a = await device();
  // Carey's laptop: a prospect kept only in this browser so far.
  await a.evaluate((p) => { SellerProspect.put(p); SellerProspect.keep(p); }, PROSPECT());
  await a.getByTestId('seller-prospects').click(); await expect(a.getByTestId('seller-shared')).toContainText('Kept in this browser only'); await a.getByTestId('seller-prospects').click();
  await signIn(a, 'carey', 'wrong'); await expect(a.getByTestId('seller-shared-error')).toContainText('not recognised'); expect(rows.size).toBe(0);
  await a.getByTestId('seller-shared-pass').fill('grape-press-1'); await a.getByTestId('seller-shared-go').click();
  await expect(a.getByTestId('seller-shared')).toContainText('signed in as carey'); await expect.poll(() => rows.size).toBe(1); // signing in sent it up
  await a.evaluate(() => SellerVinny.set({ venue: 'Shared Bistro', written: '2026-11-29', openings: {}, bottles: {} }));
  await expect.poll(() => [...rows.values()][0].brief && [...rows.values()][0].brief.written).toBe('2026-11-29');
  // Martin's computer: nothing here until he signs in, then the prospect and its brief, said to be Carey's.
  const b = await device(); await expect(b.getByTestId('seller-venue')).toContainText('Eloise');
  await signIn(b, 'martin', 'cellar-door-2');
  await expect(b.getByTestId('seller-prospect-row')).toHaveCount(2); await expect(b.getByTestId('seller-prospect-row').first()).toContainText('Shared Bistro · Guelph'); await expect(b.getByTestId('seller-prospect-row').first()).toContainText('by carey'); await expect(b.getByTestId('seller-prospect-row').first()).toContainText('brief written');
  await b.getByTestId('seller-prospect-row').first().getByRole('button').first().click(); await expect(b.getByTestId('seller-venue')).toContainText('Shared Bistro');
  expect(await b.evaluate(() => ({ wines: Object.keys(TeamData.get().wines).length, brief: (SellerVinny.held() || {}).written, short: SellerMatch.shortlist().length > 0 }))).toEqual({ wines: 3, brief: '2026-11-29', short: true });
  // A reload on Martin's stays signed in and on the prospect; he removes it, and it goes from Carey's too.
  await b.reload(); await b.waitForSelector('[data-testid=seller-root]'); await expect(b.getByTestId('seller-venue')).toContainText('Shared Bistro');
  await b.getByTestId('seller-prospects').click(); await expect(b.getByTestId('seller-shared')).toContainText('signed in as martin');
  await b.getByTestId('seller-prospect-remove').click(); await b.getByTestId('seller-prospect-remove-yes').click(); await expect.poll(() => rows.size).toBe(0); await expect(b.getByTestId('seller-venue')).toContainText('Eloise');
  await a.getByTestId('seller-prospects').click(); await a.getByTestId('seller-prospects').click(); // opening the menu looks again
  await expect(a.getByTestId('seller-venue')).toContainText('Eloise'); expect(await a.evaluate(() => SellerProspect.saved().length)).toBe(0);
  // Signed out, what's kept here stays here and nothing more is sent.
  await a.getByTestId('seller-shared-out').click(); await expect(a.getByTestId('seller-shared-in')).toBeVisible();
  expect(await a.evaluate(() => ({ in: SellerCloud.signedIn(), keys: Object.keys(localStorage).filter((k) => /^vagency_/.test(k)).sort() }))).toEqual({ in: false, keys: ['vagency_prospects_v2'] });
});

test('dozens of prospects: the server holds them, the device keeps an index and a cache, and a full browser never leaves the server behind', async ({ browser }) => {
  const rows = new Map(), gets = [], saves = []; let stamp = 0;
  const big = (name, n) => ({ ...PROSPECT(), venue: { ...PROSPECT().venue, name }, wines: Array.from({ length: n }, (_, i) => ({ ...PROSPECT().wines[i % 3], id: 'w-' + i, name: 'Wine ' + i + ' ' + 'x'.repeat(300) })) });
  const serve = async (route) => { const b = JSON.parse(route.request().postData() || '{}'), out = (status, j) => route.fulfill({ status, headers: { 'content-type': 'application/json' }, body: JSON.stringify(j) });
    if (b.op === 'login') return out(200, { user: 'carey' });
    if (b.op === 'index') return out(200, { prospects: [...rows.values()].map(({ prospect, brief, ...r }) => ({ ...r, wines: prospect.wines.length, dishes: prospect.dishes.length, briefs: brief ? [''] : [] })) });
    if (b.op === 'get') { gets.push(b.id); return out(200, { prospect: rows.get(b.id) }); }
    if (b.op === 'save') { saves.push({ id: b.id, at: b.prospect.at || null }); const was = rows.get(b.id), r = { id: b.id, name: b.prospect.venue.name, city: b.prospect.venue.city, prospect: b.prospect, brief: 'brief' in b ? b.brief : was ? was.brief : null, added_by: 'carey', created_at: '2026-12-01T10:00:00Z', updated_at: 's' + (++stamp) }; rows.set(b.id, r); return out(200, { ok: true, updated_at: r.updated_at, added_by: 'carey' }); }
    return out(200, { prospects: [], markets: [], notes: [] }); };
  rows.set('p-old-two-1', { id: 'p-old-two-1', name: 'Old Two', city: 'Guelph', prospect: { ...PROSPECT(), venue: { ...PROSPECT().venue, name: 'Old Two' } }, brief: null, added_by: 'martin', created_at: '2026-11-30T10:00:00Z', updated_at: 's0' });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await ctx.newPage(); await page.route('**/agency-api', serve); await page.route('**chgwebmedia**', (r) => r.abort());
  // A device from before the index: two prospects in the one old entry, one of them never sent.
  await page.addInitScript((old) => { if (!localStorage.getItem('vagency_seen_once')) { localStorage.setItem('vagency_seen_once', '1'); localStorage.setItem('vagency_prospects_v1', JSON.stringify(old)); } }, { open: 'p-old-one-1', items: { 'p-old-one-1': { p: { ...PROSPECT(), id: 'p-old-one-1', venue: { ...PROSPECT().venue, name: 'Old One' } }, brief: null, at: 1, cloud: null }, 'p-old-two-1': { p: { ...PROSPECT(), id: 'p-old-two-1', venue: { ...PROSPECT().venue, name: 'Old Two' } }, brief: null, at: 2, cloud: 's0' } } });
  await page.goto('http://localhost:4173/agency/'); await page.waitForSelector('[data-testid=seller-root]');
  await expect(page.getByTestId('seller-venue')).toContainText('Old One');
  expect(await page.evaluate(() => ({ old: localStorage.getItem('vagency_prospects_v1'), keys: Object.keys(localStorage).filter((k) => /^vagency_p/.test(k)).sort(), saved: SellerProspect.saved().map((x) => x.name) }))).toEqual({ old: null, keys: ['vagency_p_p-old-one-1', 'vagency_p_p-old-two-1', 'vagency_prospects_v2'], saved: ['Old Two', 'Old One'] });
  // Signing in sends the one the server never had.
  await page.evaluate(() => SellerCloud.signIn('carey', 'x').then(() => SellerProspect.sync()));
  await expect.poll(() => rows.has('p-old-one-1')).toBe(true);
  // Two long lists, then a browser with no room left: the open prospect's change still reaches the server, from memory,
  // and the cached copy of a prospect the server holds is dropped to make room for it.
  await page.evaluate((ps) => { ps.forEach((p, i) => { p.id = 'p-long-' + i; SellerProspect.put(p); SellerProspect.keep(p); }); }, [big('Long Zero', 600), big('Long One', 600)]);
  await expect.poll(() => rows.has('p-long-1')).toBe(true);
  const fillUp = () => page.evaluate(() => { let n = 0; for (const size of [256 * 1024, 16 * 1024, 1024]) { const fill = 'x'.repeat(size); for (;;) { try { localStorage.setItem('zz_fill_' + (n++), fill); } catch (e) { break; } } } window.__fills = n; });
  await fillUp();
  await page.evaluate(() => { const p = SellerProspect.file('upload'); p.at = 'after-full'; p.wines = p.wines.concat(p.wines.slice(0, 200).map((w, i) => ({ ...w, id: 'w-more-' + i }))); SellerProspect.keep(p); });
  await expect.poll(() => saves.filter((x) => x.id === 'p-long-1' && x.at === 'after-full').length).toBe(1);
  expect(rows.get('p-long-1').prospect.wines).toHaveLength(800);
  const st = await page.evaluate(() => ({ cached: Object.keys(localStorage).filter((k) => /^vagency_p_p-/.test(k)).sort(), unsaved: SellerProspect.unsaved, index: Object.values(JSON.parse(localStorage.getItem('vagency_prospects_v2')).items).map((x) => x.name).sort() }));
  expect(st.unsaved).toBeNull(); expect(st.index).toEqual(['Long One', 'Long Zero', 'Old One', 'Old Two']);
  expect(st.cached).not.toContain('vagency_p_p-long-0'); // the least recently opened copy the server holds made room
  // A prospect with no copy here comes down from the server when it's opened, and opens when it lands.
  await page.evaluate(() => { for (let i = 0; i < window.__fills; i++) localStorage.removeItem('zz_fill_' + i); });
  await page.evaluate(() => SellerProspect.open('p-long-0'));
  await expect(page.getByTestId('seller-venue')).toContainText('Long Zero'); expect(gets).toEqual(['p-long-0']);
  expect(await page.evaluate(() => Object.keys(TeamData.get().wines).length)).toBe(600);
  // Signed out with a browser that takes nothing, the header says the prospect isn't kept anywhere.
  await page.evaluate(() => { SellerCloud.signOut(); SellerProspect.shared = 'off'; SellerDevice.set = () => false; const p = SellerProspect.file('upload'); p.wines = p.wines.concat(p.wines.map((w, i) => ({ ...w, id: 'w-again-' + i }))); SellerProspect.keep(p); SellerProspect._tell(); });
  await expect(page.getByTestId('seller-unsaved')).toContainText('Sign in to keep it on the server');
  await ctx.close();
});

// ---- the catalogue on the server: one per market, and the prospect's own market is the one shown ----
test('the Worker serves an agency\'s markets and one market\'s catalogue, behind the same sign-in', async () => {
  const path = require('path'), fs = require('fs');
  const worker = (await import(require('url').pathToFileURL((() => { const c = path.join(require('os').tmpdir(), `worker-catalogue-${process.pid}.mjs`); fs.copyFileSync(path.join(__dirname, '..', '_worker.js'), c); return c; })()).href + `?t=${Date.now()}`)).default;
  const realFetch = global.fetch, seen = [], rows = Array.from({ length: 1203 }, (_, i) => ({ item: { id: 'c-' + i, price: 10 + i } }));
  global.fetch = async (url, init = {}) => { const u = new URL(url), q = u.searchParams; seen.push(u.pathname.split('/').pop() + '?' + u.search.slice(1));
    const ok = (x) => new Response(JSON.stringify(x), { status: 200, headers: { 'content-type': 'application/json' } });
    if (u.pathname.endsWith('/agency_catalogues')) return ok(q.get('market') ? (q.get('market') === 'eq.BC' && q.get('agency') === 'eq.charton' ? [{ meta: { name: 'Charton Hobbs', market: 'British Columbia', marketCode: 'BC' }, updated_at: 't1' }] : []) : [{ agency: 'charton', market: 'BC', name: 'British Columbia', items: 1203, wines: 900, spirits: 303, updated_at: 't1' }]);
    if (u.pathname.endsWith('/agency_catalogue_items')) { const from = Number(q.get('offset')); return ok(rows.slice(from, from + Number(q.get('limit')))); }
    return new Response('no', { status: 500 }); };
  const env = { AGENCY_USERS: JSON.stringify({ carey: 'grape-press-1' }), SUPABASE_URL: 'https://db.example', SUPABASE_SECRET_KEY: 'server-key' };
  const call = async (body, auth) => { const r = await worker.fetch(new Request('https://vinterest.pages.dev/agency-api', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://vinterest.pages.dev', ...(auth ? { authorization: 'Basic ' + Buffer.from(auth).toString('base64') } : {}) }, body: JSON.stringify(body) }), env); return { status: r.status, j: await r.json() }; };
  try {
    expect((await call({ op: 'markets' })).status).toBe(401); expect((await call({ op: 'catalogue', agency: 'charton', market: 'BC' })).status).toBe(401); expect(seen).toEqual([]);
    const m = await call({ op: 'markets' }, 'carey:grape-press-1'); expect(m.j.markets.map((x) => [x.agency, x.market, x.name, x.items])).toEqual([['charton', 'BC', 'British Columbia', 1203]]);
    for (const bad of [{ agency: 'charton', market: 'bc' }, { agency: 'Charton', market: 'BC' }, { agency: 'charton&select=*', market: 'BC' }, { agency: 'charton' }]) expect((await call({ op: 'catalogue', ...bad }, 'carey:grape-press-1')).status).toBe(400);
    expect((await call({ op: 'catalogue', agency: 'charton', market: 'YT' }, 'carey:grape-press-1')).status).toBe(404);
    // A market over a thousand listings is read in pages and comes back whole, as the app's own document.
    const c = await call({ op: 'catalogue', agency: 'charton', market: 'BC' }, 'carey:grape-press-1');
    expect(c.status).toBe(200); expect(c.j.agency.marketCode).toBe('BC'); expect(c.j.items.length).toBe(1203); expect(c.j.items[1202]).toEqual({ id: 'c-1202', price: 1212 });
    expect(seen.filter((s) => s.startsWith('agency_catalogue_items')).map((s) => /offset=(\d+)/.exec(s)[1])).toEqual(['0', '1000']);
  } finally { global.fetch = realFetch; }
});

test('signed in, the catalogue is the prospect\'s own market: its prices, its listings, and the rep can show another', async ({ browser }) => {
  test.setTimeout(60000);
  const { cutMarket, marketsOf } = await import(require('url').pathToFileURL(require('path').join(__dirname, '..', 'scripts', 'seller-catalogue.mjs')).href);
  // The server lists the national catalogue first (it is the largest); the menu puts it after the provinces.
  const provinces = marketsOf('charton'), docs = Object.fromEntries(['ALL', ...provinces].map((m) => [m, cutMarket('charton', m)])), asked = [];
  // Every market together: each bottle once, with every province that lists it and its price there.
  const N = docs.ALL.items, sold = new Set(provinces.flatMap((m) => docs[m].items.map((i) => i.id)));
  expect(docs.ALL.agency.marketCode).toBe('ALL'); expect(new Set(N.map((i) => i.id)).size).toBe(N.length); expect(N.length).toBeGreaterThan(docs.QC.items.length); expect(N.every((i) => sold.has(i.id) && i.where.length && i.where.every((w) => w.price > 0 && w.name))).toBe(true);
  expect(N.filter((i) => i.where.some((w) => w.market === 'ON')).every((i) => i.where[0].market === 'ON' && i.price === i.where[0].price)).toBe(true); expect(N.some((i) => i.where.length > 2)).toBe(true);
  // The file in the build is the home market's cut of the same source, so signed out and signed in agree there.
  expect(JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'data', 'seller-charton.json'), 'utf8'))).toEqual(JSON.parse(JSON.stringify(docs.ON)));
  expect(provinces.length).toBeGreaterThanOrEqual(6); expect(docs.BC.agency.market).toBe('British Columbia'); expect(docs.BC.items.every((i) => i.price > 0 && !i.lcbo && /^c-/.test(i.id))).toBe(true);
  const serve = async (route) => { const b = JSON.parse(route.request().postData() || '{}'), out = (status, j) => route.fulfill({ status, headers: { 'content-type': 'application/json' }, body: JSON.stringify(j) });
    if (!/^Basic /.test(route.request().headers().authorization || '')) return out(401, { error: 'no' });
    if (b.op === 'login') return out(200, { user: 'carey' }); if (b.op === 'list' || b.op === 'index') return out(200, { prospects: [] }); if (b.op === 'save') return out(200, { ok: true, updated_at: 't', added_by: 'carey' });
    if (b.op === 'markets') return out(200, { markets: Object.keys(docs).filter((m) => docs[m]).map((m) => ({ agency: 'charton', market: m, name: docs[m].agency.market, items: (docs[m].items || []).length })) });
    if (b.op === 'catalogue') { asked.push(b.agency + ':' + b.market); return docs[b.market] && b.agency === 'charton' ? out(200, docs[b.market]) : out(404, { error: 'That catalogue isn\'t loaded.', code: 'no_catalogue' }); } return out(400, {}); };
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await ctx.newPage(); await page.route('**/agency-api', serve); await page.route('**chgwebmedia**', (r) => r.abort());
  await page.goto('http://localhost:4173/agency/?agency=charton'); await page.waitForSelector('[data-testid=seller-root]');
  const state = () => page.evaluate(() => ({ market: SellerCatalogue.agency().market, code: SellerAgency.market(), n: SellerCatalogue.items().length, said: SellerMarket.get().name, board: SellerMarket.get().board.name, short: SellerMatch.shortlist().length, ids: SellerCatalogue.items().slice(0, 3).map((i) => i.id) }));
  // Signed out: the build's catalogue, nothing asked of the server.
  let s = await state(); expect([s.market, s.n]).toEqual(['Ontario', docs.ON.items.length]); expect(asked).toEqual([]);
  await page.getByTestId('seller-prospects').click(); await page.getByTestId('seller-shared-in').click(); await page.getByTestId('seller-shared-user').fill('carey'); await page.getByTestId('seller-shared-pass').fill('x'); await page.getByTestId('seller-shared-go').click();
  // Eloise is in Toronto: the home market's catalogue, now the server's copy.
  await expect.poll(() => asked).toEqual(['charton:ON']); s = await state(); expect([s.market, s.code, s.n]).toEqual(['Ontario', 'ON', docs.ON.items.length]);
  // A prospect in Vancouver brings British Columbia's catalogue: its listings, its prices, its board, no LCBO link.
  await page.evaluate((p) => { SellerProspect.put(p); SellerProspect.keep(p); }, { ...PROSPECT(), id: 'p-west-1', venue: { ...PROSPECT().venue, name: 'West Coast Bistro', city: 'Vancouver' } });
  await expect.poll(async () => (await state()).code).toBe('BC'); s = await state();
  expect([s.market, s.n, s.said, s.board]).toEqual(['British Columbia', docs.BC.items.length, 'British Columbia', 'the BC Liquor Distribution Branch']); expect(s.short).toBeGreaterThan(0);
  await expect(page.getByTestId('seller-venue')).toContainText('West Coast Bistro'); await expect(page.getByTestId('seller-catalogue-loading')).toHaveCount(0);
  await expect(page.getByTestId('seller-agency-switch')).toContainText('British Columbia');
  // The rep shows Alberta's for this prospect, then goes back to where the prospect is; each market is fetched once.
  await page.getByTestId('seller-agency-switch').click(); await expect(page.getByTestId('seller-market-pick')).toHaveCount(Object.keys(docs).length);
  // The agency's own line counts every market's listings, not only the one in the build.
  const all = provinces.reduce((n, m) => n + docs[m].items.length, 0); await expect(page.locator('[data-testid=seller-agency-pick][data-id=charton]')).toContainText(`${all.toLocaleString('en-CA')} listings · ${provinces.length} markets`);
  // The national catalogue is the last choice, after the provinces; picked, it is every market's bottles and a wine's card says where it's listed.
  expect(await page.getByTestId('seller-market-pick').last().getAttribute('data-market')).toBe('ALL'); await page.getByTestId('seller-market-pick').last().click();
  await expect.poll(async () => (await state()).code).toBe('ALL'); expect((await state()).n).toBe(N.length); await expect(page.getByTestId('seller-agency-switch')).toContainText('National');
  // Its Catalogue opens on every wine, not only the ones that fit this prospect.
  // The Prospects menu has been open since sign-in and can sit over the tabs: close it first.
  await page.getByTestId('seller-prospects').click(); await expect(page.getByTestId('seller-prospects-menu')).toHaveCount(0);
  await page.getByTestId('seller-tab-catalogue').click(); await expect(page.getByTestId('seller-filter-all')).toHaveAttribute('aria-pressed', 'true'); await expect(page.getByTestId('seller-row')).toHaveCount(N.length);
  // The prospect is in Vancouver: a bottle British Columbia lists is priced as it is there, whatever the home market asks.
  const bc = N.find((i) => i.where[0].market === 'ON' && i.where.some((w) => w.market === 'BC' && w.price !== i.price)), bcw = bc.where.find((w) => w.market === 'BC');
  expect(await page.evaluate((id) => { const i = SellerCatalogue.items().find((x) => x.id === id); return [i.price, i.priced, i.where[0].market, i.cspc]; }, bc.id)).toEqual([bcw.price, 'British Columbia', 'BC', bcw.cspc]);
  const wide = N.find((i) => i.where.length > 2); expect(await page.evaluate((id) => SellerCatalogue.items().find((i) => i.id === id).where.map((w) => w.market).sort(), wide.id)).toEqual(wide.where.map((w) => w.market).sort());
  await page.getByTestId('seller-agency-switch').click();
  await page.locator('[data-testid=seller-market-pick][data-market=AB]').click(); await expect.poll(async () => (await state()).code).toBe('AB'); expect((await state()).n).toBe(docs.AB.items.length);
  await page.getByTestId('seller-agency-switch').click(); await page.getByTestId('seller-market-auto').click(); await expect.poll(async () => (await state()).code).toBe('BC');
  expect(asked).toEqual(['charton:ON', 'charton:BC', 'charton:ALL', 'charton:AB']);
  // Back on Eloise it is Ontario's again; the other agency has no markets on the server and keeps its own file.
  await page.evaluate(() => SellerProspect.open('eloise')); expect((await state()).code).toBe('ON');
  // A market that can't be loaded says so and shows the build's catalogue.
  delete docs.BC.items; docs.QC = null; await page.evaluate(() => SellerAgency.pick('QC')); await expect(page.getByTestId('seller-catalogue-error')).toContainText('Ontario'); expect((await state()).n).toBe(docs.ON.items.length);
  // Signed out, it is the build's and nothing more is asked.
  await page.evaluate(() => SellerAgency.pick(null)); const before = asked.length; if (!(await page.getByTestId('seller-shared-out').isVisible())) await page.getByTestId('seller-prospects').click(); await page.getByTestId('seller-shared-out').click();
  s = await state(); expect([s.market, s.n]).toEqual(['Ontario', docs.ON.items.length]); expect(asked.length).toBe(before);
  await ctx.close();
});

test('the leave-behind is the buyer\'s page: the whole shortlist, where each lands, the menu grid, and nothing meant for the rep', async ({ page }) => {
  await open(page, { width: 1280, height: 900 });
  // The Brief says what to do next, and its last step opens the leave-behind.
  await expect(page.getByTestId('seller-next')).toBeVisible();
  await page.getByTestId('seller-next-leave').click();
  const paper = page.getByTestId('seller-leave-paper');
  await expect(paper).toBeVisible();
  const r = await page.evaluate(() => { const B = SellerMatch.brief(), D = SellerLeave.doc(B);
    return { n: D.count, max: B.shortlist.length, written: D.bottles.every((b) => b.say && b.about), rows: D.grid.rows.length, covered: D.grid.covered, dots: D.grid.rows.reduce((a, x) => a + x.cells.filter(Boolean).length, 0) }; });
  expect(r.n).toBeGreaterThanOrEqual(3); expect(r.n).toBe(r.max); expect(r.written).toBe(true); expect(r.rows).toBeGreaterThan(3);
  expect(await page.getByTestId('seller-leave-bottle').count()).toBe(r.n);
  expect(await page.getByTestId('seller-leave-dot').count()).toBe(r.dots);
  await expect(page.getByTestId('seller-leave-title')).toContainText('for your list');
  // Said to the buyer: no fit score, no "their list", no objection, nothing about the rep's side.
  const text = await paper.innerText();
  expect(text).not.toMatch(/\btheir (list|menu)\b|\bfit\b|objection|shortlist/i);
  expect(text).toMatch(/On your list/i);
  // Who it is from is the rep's own, kept on this device; a bottle taken off leaves the page.
  await page.getByTestId('seller-leave-name').fill('Sam Rep');
  await expect(page.getByTestId('seller-leave-rep')).toHaveText('Sam Rep');
  expect(await page.evaluate(() => SellerLeave.rep().name)).toBe('Sam Rep');
  await page.getByTestId('seller-leave-pick').first().click();
  expect(await page.getByTestId('seller-leave-bottle').count()).toBe(r.n - 1);
  // It comes back from the same row, and a bottle that isn't on the shortlist can be added to this page alone:
  // with no pitch written it shows its facts and prices and no line to say, and the shortlist is unchanged.
  await page.getByTestId('seller-leave-off').first().click();
  expect(await page.getByTestId('seller-leave-bottle').count()).toBe(r.n);
  await page.getByTestId('seller-leave-add').first().click();
  expect(await page.getByTestId('seller-leave-bottle').count()).toBe(r.n + 1);
  expect(await page.getByTestId('seller-leave-say').count()).toBe(r.n);
  await expect(page.getByTestId('seller-leave-unwritten')).toContainText('no pitch yet');
  expect(await page.evaluate(() => ({ short: SellerMatch.shortlist().length, page: SellerLeave.ids(SellerMatch.brief()).length }))).toEqual({ short: r.n, page: r.n + 1 });
  expect(await paper.innerText()).not.toMatch(/\btheir (list|menu)\b|\bfit\b|objection|shortlist|no pitch/i);
  await page.getByTestId('seller-leave-reset').click();
  expect(await page.getByTestId('seller-leave-bottle').count()).toBe(r.n);
  // Landscape: each bottle reads across (what it is, what to say, the price), so it is wider and shorter;
  // the choice stays with the prospect, and portrait is the default.
  await expect(paper).toHaveAttribute('data-page', 'portrait');
  const box = () => page.getByTestId('seller-leave-bottle').first().evaluate((e) => { const r = e.getBoundingClientRect(); return [r.width, r.height]; });
  const tall = await box();
  await page.getByTestId('seller-leave-landscape').click();
  await expect(paper).toHaveAttribute('data-page', 'landscape');
  const flat = await box();
  expect(flat[0]).toBeGreaterThan(tall[0]); expect(flat[1]).toBeLessThan(tall[1]);
  expect(await page.evaluate(() => [SellerLeave.wide(), SellerLeave.doc(SellerMatch.brief()).turn])).toEqual([true, false]);
  await page.getByTestId('seller-leave-portrait').click();
  await expect(paper).toHaveAttribute('data-page', 'portrait');
  // What they pay can be left off.
  await page.getByTestId('seller-leave-cost').click();
  expect(await paper.innerText()).not.toMatch(/Case of/);
});

test('the shortlist is the rep\'s to change: bottles come off and go on, and the leave-behind follows it', async ({ page }) => {
  await open(page, { width: 1280, height: 900 });
  const was = await page.evaluate(() => SellerMatch.shortlist().map((f) => f.item.id));
  await page.getByTestId('seller-tab-shortlist').click();
  await expect(page.getByTestId('seller-bottle')).toHaveCount(was.length);
  // Taking one off: it leaves the list, the tab's count and the leave-behind, and waits under Taken off.
  await page.getByTestId('seller-bottle-remove').first().click();
  await expect(page.getByTestId('seller-bottle')).toHaveCount(was.length - 1);
  await expect(page.getByTestId('seller-tab-count')).toHaveText(`(${was.length - 1})`);
  await expect(page.getByTestId('seller-short-off').getByTestId('seller-short-row')).toHaveAttribute('data-id', was[0]);
  expect(await page.evaluate(() => SellerLeave.ids(SellerMatch.brief()))).toEqual(was.slice(1));
  // Adding one: any wine that can go on their list, found by name; it has no pitch until Vinny writes it.
  const add = await page.evaluate(() => { const has = new Set(SellerMatch.shortlist().map((f) => f.item.id)); return SellerMatch.pool(has, '')[0].item.id; });
  await page.getByTestId('seller-short-add').getByTestId('seller-short-add-go').first().click();
  await expect(page.getByTestId('seller-bottle')).toHaveCount(was.length);
  await expect(page.locator(`[data-testid="seller-bottle"][data-id="${add}"]`).getByTestId('seller-bottle-added')).toBeVisible();
  await expect(page.getByTestId('seller-short-unwritten')).toContainText('1 bottle has no pitch yet');
  const r = await page.evaluate((add) => { const B = SellerMatch.brief(), D = SellerLeave.doc(B), miss = SellerVinny.missing();
    return { order: B.shortlist.map((f) => f.score), on: D.bottles.some((b) => b.id === add && !b.say), miss: miss.bottles.map((f) => f.item.id), ruled: SellerMatch.all().find((f) => f.out).item.id, edits: SellerMatch.edits() }; }, add);
  expect(r.order).toEqual([...r.order].sort((a, b) => b - a)); expect(r.on).toBe(true); expect(r.miss).toEqual([add]);
  expect(r.edits).toEqual({ add: [add], drop: [was[0]] });
  // A bottle that can't go on their list can't be added, and the search finds wines by name.
  expect(await page.evaluate((id) => { SellerMatch.setShort(id, true); return SellerMatch.shortlist().some((f) => f.item.id === id); }, r.ruled)).toBe(false);
  const name = await page.evaluate(() => { const has = new Set(SellerMatch.shortlist().map((f) => f.item.id)); const f = SellerMatch.all().find((x) => !x.out && !has.has(x.item.id) && !x.fills.length); return f ? f.item.name : SellerMatch.all().find((x) => !x.out && !has.has(x.item.id)).item.name; });
  await page.getByTestId('seller-short-search').fill(name);
  await expect(page.getByTestId('seller-short-add').getByTestId('seller-short-row').first()).toContainText(name.split(' ')[0]);
  // The wine card says whether a bottle is on the shortlist and changes it from there.
  await page.locator(`[data-testid="seller-bottle"][data-id="${add}"]`).getByTestId('seller-bottle-name').click();
  await expect(page.getByTestId('seller-card-short')).toHaveText(/Take off the shortlist/i);
  await page.getByTestId('seller-card-short').click();
  await expect(page.getByTestId('seller-card-short')).toHaveText(/Add to the shortlist/i);
  await page.getByTestId('seller-card-close').click();
  await expect(page.getByTestId('seller-bottle')).toHaveCount(was.length - 1);
  // Put back, and back to the suggested shortlist.
  await page.getByTestId('seller-short-back').click();
  await expect(page.getByTestId('seller-bottle')).toHaveCount(was.length);
  expect(await page.evaluate(() => SellerMatch.shortlist().map((f) => f.item.id))).toEqual(was);
  await page.evaluate((id) => SellerMatch.setShort(id, false), was[1]);
  await page.getByTestId('seller-short-reset').click();
  expect(await page.evaluate(() => ({ ids: SellerMatch.shortlist().map((f) => f.item.id), edited: SellerMatch.edited() }))).toEqual({ ids: was, edited: false });
});

test('the account and the catalogue sync are previews that say so, and change nothing', async ({ page }) => {
  await open(page, { width: 1280, height: 900 });
  const before = await page.evaluate(() => JSON.stringify(SellerCatalogue.items().map((i) => [i.id, i.price, i.vintage])));
  await page.getByTestId('seller-agency').click();
  await expect(page.getByTestId('seller-team')).toBeVisible();
  await expect(page.getByTestId('seller-preview-note')).toContainText('Preview');
  const rows = await page.getByTestId('seller-team-row').count();
  await page.getByTestId('seller-invite-go').click();
  await expect(page.getByTestId('seller-invite-error')).toBeVisible();
  await page.getByTestId('seller-invite-email').fill('new@agency.example'); await page.getByTestId('seller-invite-go').click();
  expect(await page.getByTestId('seller-team-row').count()).toBe(rows + 1);
  // The catalogue: three ways in, and a sync's changes say what each does to the prospect that's open.
  await page.getByTestId('seller-account-cat').click();
  await expect(page.getByTestId('seller-preview-note')).toContainText('Preview');
  await page.getByTestId('seller-source-file').click(); await expect(page.getByTestId('seller-columns')).toBeVisible();
  await page.getByTestId('seller-sync-check').click();
  await expect(page.getByTestId('seller-changes')).toBeVisible();
  expect(await page.getByTestId('seller-change').count()).toBeGreaterThanOrEqual(4);
  await expect(page.getByTestId('seller-change-effect').first()).toContainText('Eloise');
  // A price change's effect is the engine's own landing at the new price.
  const ok = await page.evaluate(() => { const B = SellerMatch.brief(), c = SellerAdmin.changes(B).find((x) => x.kind === 'price' && x.touches), to = Number(c.to.replace(/[^0-9.]/g, '')), now = SellerMatch.landing({ ...c.item, price: to }).bottle; return c.effect.includes(TeamData.money(Math.round(now))); });
  expect(ok).toBe(true);
  await page.getByTestId('seller-change-all').click();
  expect(await page.evaluate(() => JSON.stringify(SellerCatalogue.items().map((i) => [i.id, i.price, i.vintage])))).toBe(before);
  await page.getByTestId('seller-account-close').click();
  await expect(page.getByTestId('seller-account')).toHaveCount(0);
});

test('a market sets what differs (money, dates, local wine, the pour, tax) and Ontario is only the first', async ({ page }) => {
  await open(page, { width: 1280, height: 900 });
  // As shipped: the first agency's market, and Eloise reads as it always has.
  const on = await page.evaluate(() => ({ key: SellerMarket.key(), local: SellerMatch.openings().find((o) => o.k === 'glass:local'), pour: SellerMarket.get().pour.label, x: SellerMatch.multipleAt(20).x, tax: SellerMarket.taxNote() }));
  expect(on.key).toBe('ca-on'); expect(on.local.title).toBe('No Ontario wine by the glass'); expect(on.pour).toBe('2oz'); expect(on.tax).toBeNull();
  // No source but the market's own names a market, a liquor board or an ounce.
  const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
  for (const f of ['seller-match.js', 'seller-vinny.js', 'seller-leave.js', 'seller-screens.jsx', 'seller-extra.jsx']) {
    const code = fs.readFileSync(path.join(root, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    expect(code.match(/Ontario|en-CA|2oz|'CSPC'|the LCBO/g) || [], f).toEqual([]);
  }
  // The same product as the UK would see it: its own words, pour, tax note and a lower trade price behind the multiple.
  await page.evaluate(() => { window.VINTEREST_MARKET = 'uk'; SellerMatch._pts = null; });
  const uk = await page.evaluate(() => ({ key: SellerMarket.key(), pour: SellerMarket.get().pour.label, tax: SellerMarket.taxNote(), date: SellerMarket.date(new Date(2026, 10, 29)), round: SellerMarket.round(43.4), home: SellerMatch.home(), x: SellerMatch.multipleAt(20).x, pours: SellerMatch.maths(SellerMatch.all().find((f) => f.shape.kind === 'fortified')).pours }));
  expect(uk.key).toBe('uk'); expect(uk.pour).toBe('50ml'); expect(uk.tax).toContain('20% VAT'); expect(uk.date).toBe('29 Nov 2026'); expect(uk.round).toBe(43);
  expect(uk.home).toBeNull(); // Eloise prices in dollars, so the UK's "local" isn't asked of it
  expect(uk.x).toBeGreaterThan(on.x); expect(uk.pours).toBe(15);
  await page.evaluate(() => { window.VINTEREST_MARKET = 'us'; });
  expect(await page.evaluate(() => [SellerMarket.get().local.word, SellerMarket.get().sku, SellerMarket.date(new Date(2026, 10, 29))])).toEqual(['domestic', 'SKU', 'Nov 29, 2026']);
  // The account says which market is set and what changes between the three.
  await page.evaluate(() => { window.VINTEREST_MARKET = null; });
  await page.getByTestId('seller-agency').click(); await page.getByTestId('seller-account-market').click();
  await expect(page.getByTestId('seller-market-now')).toContainText('Ontario');
  expect(await page.getByTestId('seller-market-row').count()).toBeGreaterThanOrEqual(8);
});

test('the wines guests ask for by name follow the market, and New World means outside Europe', async ({ page }) => {
  await open(page, { width: 1280, height: 900 });
  const r = await page.evaluate(() => { const ks = () => SellerMatch.calls().map((c) => c.k), on = ks();
    window.VINTEREST_MARKET = 'uk'; const uk = ks(); window.VINTEREST_MARKET = 'us'; const us = ks(); window.VINTEREST_MARKET = null;
    const chard = SellerMatch.CALLS.find((c) => c.k === 'chard').t;
    return { on, uk, us, spain: chard({ kind: 'white', lead: 'Chardonnay', country: 'Spain' }), chile: chard({ kind: 'white', lead: 'Chardonnay', country: 'Chile' }), known: SellerMarket.all().every((m) => m.calls.every((k) => SellerMatch.CALLS.some((c) => c.k === k) && SellerMatch.CALL_HOME[k])) }; });
  expect(r.on).toContain('icewine'); expect(r.uk).not.toContain('icewine'); expect(r.uk).toEqual(expect.arrayContaining(['picpoul', 'chablis'])); expect(r.us).toContain('sancerre'); expect(r.us).not.toContain('picpoul');
  expect(r.spain).toBe(false); expect(r.chile).toBe(true); expect(r.known).toBe(true);
});

test('connections are a preview: what comes in, what goes back, and a customer starts a new prospect', async ({ page }) => {
  await open(page, { width: 1280, height: 900 });
  await page.getByTestId('seller-agency').click(); await page.getByTestId('seller-account-links').click();
  await expect(page.getByTestId('seller-preview-note')).toContainText('Preview');
  expect(await page.getByTestId('seller-connector').count()).toBeGreaterThanOrEqual(6);
  await expect(page.getByTestId('seller-accounts')).toHaveCount(0);
  // What would be written back is the open prospect's own visit.
  await expect(page.getByTestId('seller-visit-back')).toContainText('Eloise');
  await page.getByTestId('seller-connect-qbo').click();
  await expect(page.getByTestId('seller-connected')).toHaveCount(1);
  await page.getByTestId('seller-connect-sf').click();
  await expect(page.getByTestId('seller-visit-back')).toContainText('To Salesforce');
  // A customer from the connection opens New prospect with its name and city filled in.
  await page.getByTestId('seller-account-start').first().click();
  await expect(page.getByTestId('seller-account')).toHaveCount(0);
  await expect(page.getByTestId('seller-intake-name')).toHaveValue('The Marlowe');
  await expect(page.getByTestId('seller-intake-city')).toHaveValue('Downtown');
});

test('local wine is the state\'s or the province\'s, never the whole country\'s', async ({ page }) => {
  await open(page, { width: 1280, height: 900 });
  const r = await page.evaluate(() => { window.VINTEREST_MARKET = 'us'; const L = (v) => SellerMarket.local(v), or = L({ city: 'Portland', region: 'Oregon' }), abbr = L({ city: 'Portland, OR' }), none = L({ city: 'Springfield' });
    const out = { word: or.word, a: or.a, abbr: abbr.state, fallback: none.word, state: none.state || null,
      willamette: or.test({ country: 'United States', region: 'Willamette Valley', name: 'Pinot Noir' }), napa: or.test({ country: 'United States', region: 'Napa Valley' }), burgundy: or.test({ country: 'France', region: 'Oregon Road' }), anyUS: none.test({ country: 'United States', region: 'Napa Valley' }) };
    window.VINTEREST_MARKET = null; const on = SellerMarket.local({ city: 'Toronto' }), bc = SellerMarket.local({ city: 'Vancouver', region: 'BC' }), ok = { country: 'Canada', region: 'Okanagan Valley' }, ni = { country: 'Canada', region: 'Niagara Peninsula' };
    out.on = on.word; out.canada = [on.test(ni), on.test(ok), bc.word, bc.a, bc.test(ok), bc.test(ni)]; return out; });
  expect(r).toEqual({ word: 'Oregon', a: 'An Oregon', abbr: 'Oregon', fallback: 'domestic', state: null, willamette: true, napa: false, burgundy: false, anyUS: true, on: 'Ontario', canada: [true, false, 'BC', 'A BC', true, false] }); // local is the province's: Okanagan in Vancouver, Niagara in Toronto
});

test('a price tier is the price everywhere, and Ontario has one price', async ({ page }) => {
  await open(page, { width: 1280, height: 900 });
  // Ontario: the liquor board's one price, so no tiers.
  await page.getByTestId('seller-agency').click(); await page.getByTestId('seller-account-prices').click();
  await expect(page.getByTestId('seller-pricing-off')).toContainText('one price');
  await page.getByTestId('seller-account-close').click();
  // A market with tiers: putting the prospect on one moves the cost, the landing price and the leave-behind.
  const r = await page.evaluate(() => { window.VINTEREST_MARKET = 'uk'; SellerMatch.reset(); const id = SellerMatch.shortlist()[0].item.id, at = () => { const f = SellerMatch.all().find((x) => x.item.id === id); return { price: f.item.price, list: f.item.list || null, land: f.landing.bottle, x: f.landing.x }; };
    const a = at(); SellerPrices.setTier('group'); const b = at(), breaks = SellerPrices.breaks(SellerCatalogue.item(id)); SellerPrices.setTier('list'); const c = at();
    return { a, b, c, breaks, raw: SellerCatalogue.data().items.find((i) => i.id === id).price }; });
  expect(r.a.list).toBeNull(); expect(r.b.list).toBe(r.a.price); expect(r.b.price).toBeCloseTo(r.a.price * 0.92, 2); expect(r.b.land).toBeLessThanOrEqual(r.a.land);
  expect(r.c).toEqual(r.a); expect(r.raw).toBe(r.a.price); // the catalogue itself is never changed
  expect(r.breaks.map((b) => b.cases)).toEqual([3, 5]); expect(r.breaks[1].price).toBeLessThan(r.breaks[0].price);
  await page.getByTestId('seller-agency').click(); await page.getByTestId('seller-account-prices').click();
  await page.getByTestId('seller-tier-key').click();
  await expect(page.getByTestId('seller-tier-eg')).toContainText('at list');
  // Words written against the list price are held on another tier, so the page for the buyer carries each bottle's facts and prices with no line to say until they're rewritten.
  expect(await page.evaluate(() => { const D = SellerLeave.doc(SellerMatch.brief()); return [D.count > 0, D.unwritten === D.count, D.bottles.some((x) => x.say)]; })).toEqual([true, true, false]);
  await page.getByTestId('seller-tier-list').click();
  await page.getByTestId('seller-account-close').click();
});

test('after the visit: a tap a bottle, a reason for a no, and it becomes what goes on the account', async ({ page }) => {
  await open(page, { width: 1280, height: 900 });
  await page.getByTestId('seller-next-visit').click();
  const rows = page.getByTestId('seller-visit-row'), n = await rows.count();
  expect(n).toBeGreaterThanOrEqual(3);
  await rows.nth(0).getByTestId('seller-visit-listed').click();
  await rows.nth(1).getByTestId('seller-visit-no').click();
  await expect(rows.nth(1).getByTestId('seller-visit-why')).toBeVisible();
  await rows.nth(1).getByTestId('seller-why-price').click();
  await rows.nth(2).getByTestId('seller-visit-thinking').click();
  await expect(page.getByTestId('seller-visit-won')).toContainText('1');
  await expect(page.getByTestId('seller-visit-recorded')).toContainText(`3 of ${n}`);
  const out = await page.getByTestId('seller-visit-out').innerText();
  expect(out).toMatch(/Listing: /); expect(out).toMatch(/No: .*\(the price\)/); expect(out).toMatch(/Thinking it over: /);
  // The same lines are what the CRM would be sent, and they survive a reload.
  expect(await page.evaluate(() => SellerAdmin.visit(SellerMatch.brief()).lines.some((l) => /^Listing: /.test(l)))).toBe(true);
  await page.reload(); await page.getByTestId('seller-tab-visit').click();
  await expect(page.getByTestId('seller-visit-won')).toContainText('1');
  expect(await page.evaluate(() => SellerOutcome.tally())).toEqual({ shown: 3, won: 1 });
  // Tapping a result again clears it.
  await page.getByTestId('seller-visit-row').nth(0).getByTestId('seller-visit-listed').click();
  await expect(page.getByTestId('seller-visit-won')).toContainText('0');
});

test('practise: the buyer pushes back from the brief, the rep is marked, and a made-up price is never shown', async ({ page }) => {
  await open(page, { width: 1280, height: 900 });
  await page.evaluate(() => { window.__sent = []; const answers = ['{"buyer":"I already have three Chardonnays. Why a fourth?","done":false}', '{"buyer":"And it would cost my guests $999, I suppose?","done":false}',
      '{"buyer":"Fine. Bring a bottle Tuesday.","done":true,"mark":{"score":0.8,"verdict":"strong","good":"You named the gap on the list.","missing":"You never mentioned a dish.","better":"It sits at $3 on your list."}}'];
    window.claude = { complete: (o) => { window.__sent.push({ purpose: o.purpose, text: o.messages[0].content }); return Promise.resolve(answers[window.__sent.length - 1]); } }; });
  await page.getByTestId('seller-next-practise').click();
  expect(await page.getByTestId('seller-buyer-row').count()).toBeGreaterThanOrEqual(3);
  await page.getByTestId('seller-buyer-start').first().click();
  await expect(page.getByTestId('seller-buyer-buyer')).toHaveCount(1); // the opener costs no call
  expect(await page.evaluate(() => window.__sent.length)).toBe(0);
  const say = async (t) => { await page.getByTestId('seller-buyer-box').fill(t); await page.getByTestId('seller-buyer-send').click(); };
  await say('It fills a gap on your list.'); await expect(page.getByTestId('seller-buyer-buyer')).toHaveCount(2);
  await say('It is from Niagara.'); await expect(page.getByTestId('seller-buyer-buyer')).toHaveCount(3);
  await expect(page.getByTestId('seller-buyer-buyer').nth(2)).not.toContainText('$999'); // an amount the facts never gave
  await say('It goes with the scallop.');
  await expect(page.getByTestId('seller-buyer-verdict')).toHaveText('Strong');
  await expect(page.getByTestId('seller-buyer-mark')).toContainText('80%');
  await expect(page.getByTestId('seller-buyer-better')).toHaveCount(0); // its made-up price was dropped
  const sent = await page.evaluate(() => window.__sent);
  expect(sent.map((s) => s.purpose)).toEqual(['seller_buyer', 'seller_buyer', 'seller_buyer']);
  // The buyer has the list and menu as printed and the brief's own facts for the bottle; never sales.
  expect(sent[0].text.indexOf('[[cache-above]]')).toBeGreaterThan(sent[0].text.indexOf('Your menu'));
  expect(sent[0].text).toMatch(/The one thing to say: /); expect(sent[2].text).toMatch(/last reply/); expect(sent[0].text).not.toMatch(/\d+ (glasses|bottles|cases) (a|per) (night|week|month)/i);
  await page.getByTestId('seller-practise-back').click();
  await expect(page.getByTestId('seller-buyer-best').first()).toContainText('80%');
});

test('practise: any wine in the catalogue has a lesson and questions with honest wrong answers, and is learned once all are right', async ({ page }) => {
  await open(page, { width: 1280, height: 900 });
  const r = await page.evaluate(() => { const B = SellerMatch.brief(), rows = SellerLearn.rows(B), bad = [];
    SellerCatalogue.wines().forEach((i) => SellerLearn.questions(i).forEach((q) => { const all = [q.right, ...q.wrong]; if (q.wrong.length !== 3 || new Set(all.map((x) => x.toLowerCase())).size !== 4 || all.some((x) => !x)) bad.push(i.id + ':' + q.k); }));
    return { wines: SellerCatalogue.wines().length, rows: rows.length, min: Math.min(...rows.map((x) => x.of)), bad, first: rows[0].visit }; });
  expect(r.bad).toEqual([]); expect(r.rows).toBeGreaterThan(r.wines * 0.9); expect(r.min).toBeGreaterThanOrEqual(2); expect(r.first).toBe(true);
  await page.getByTestId('seller-tab-practise').click();
  await page.getByTestId('seller-learn-start').first().click();
  await expect(page.getByTestId('seller-lesson-know')).toBeVisible();
  await page.getByTestId('seller-lesson-begin').click();
  // One wrong, then the rest right: not learned yet.
  await page.locator('[data-testid=seller-lesson-opt][data-right="0"]').first().click();
  await expect(page.getByTestId('seller-lesson-verdict')).toHaveText('Not quite.');
  for (;;) { await page.getByTestId('seller-lesson-next').click(); if (await page.getByTestId('seller-lesson-done').count()) break; await page.locator('[data-testid=seller-lesson-opt][data-right="1"]').click(); }
  await expect(page.getByTestId('seller-lesson-state')).toContainText('1 still to get right');
  // A second go, all right: learned, and it says so on the list.
  await page.getByTestId('seller-lesson-retry').click(); await page.getByTestId('seller-lesson-begin').click();
  for (;;) { await page.locator('[data-testid=seller-lesson-opt][data-right="1"]').click(); await page.getByTestId('seller-lesson-next').click(); if (await page.getByTestId('seller-lesson-done').count()) break; }
  await expect(page.getByTestId('seller-lesson-state')).toContainText('Learned');
  await expect(page.getByTestId('seller-lesson-pitch')).toBeVisible(); // it's on this visit's shortlist
  await page.getByTestId('seller-practise-back').click();
  await page.getByTestId('seller-learn-f-done').click();
  await expect(page.getByTestId('seller-learn-row')).toHaveCount(1);
});

test('the Worker reads one public page or file for Agency, and nothing it shouldn\'t', async () => {
  const path = require('path'), fs = require('fs');
  const worker = (await import(require('url').pathToFileURL((() => { const c = path.join(require('os').tmpdir(), `worker-fetch-${process.pid}.mjs`); fs.copyFileSync(path.join(__dirname, '..', '_worker.js'), c); return c; })()).href + `?t=${Date.now()}`)).default;
  const realFetch = global.fetch, asked = [];
  const html = '<html><head><title>Chez Test | Toronto</title><style>.x{}</style></head><body><script>var a="<a href=/nope>x</a>"</script><nav><a href="/menus">Menus</a><a href="/files/wine-list.pdf">Wine List</a><a href="https://cdn.other.example.org/x.pdf">Cocktails</a><a href="http://10.0.0.5/admin">Admin</a><a href="mailto:a@b.co">Mail</a></nav><h1>Dinner</h1><p>Steak frites &amp; b&eacute;arnaise $42</p><div>Tart<br>$14</div><iframe src="/embed/menu"></iframe></body></html>';
  global.fetch = async (u, init = {}) => { asked.push(String(u) + ' ' + ((init.headers || {})['user-agent'] || '').slice(0, 15));
    const p = new URL(u);
    if (p.pathname === '/robots.txt') return new Response(p.hostname === 'closed.example.org' ? 'User-agent: *\nDisallow: /' : 'User-agent: *\nDisallow: /private\nAllow: /', { status: 200, headers: { 'content-type': 'text/plain' } });
    if (p.pathname === '/old') return new Response('', { status: 302, headers: { location: 'https://www.cheztest.example.org/' } });
    if (p.pathname === '/inside') return new Response('', { status: 302, headers: { location: 'http://192.168.1.1/' } });
    if (p.pathname.endsWith('.pdf')) return new Response(new Uint8Array([37, 80, 68, 70, 45]), { status: 200, headers: { 'content-type': 'application/pdf' } });
    if (p.pathname === '/gone') return new Response('no', { status: 404, headers: { 'content-type': 'text/html' } });
    return new Response(html, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } }); };
  const call = async (body, origin = 'https://vinterest.pages.dev') => { const r = await worker.fetch(new Request('https://vinterest.pages.dev/agency-fetch', { method: 'POST', headers: { origin, 'content-type': 'application/json', 'cf-connecting-ip': '9.9.9.' + Math.floor(Math.random() * 250) }, body: JSON.stringify(body) }), {}, { waitUntil() {} }); return { status: r.status, j: await r.json() }; };
  try {
    // Only a named public host on the default port: never an IP, localhost, an internal name, a port or a file scheme.
    for (const bad of ['http://127.0.0.1/', 'localhost', 'http://10.0.0.5/x', 'https://intranet/', 'https://site.internal/', 'https://ok.example.org:8443/', 'file:///etc/passwd', 'https://user:pw@ok.example.org/', '']) expect((await call({ url: bad })).status, bad).toBe(400);
    expect(asked).toEqual([]);
    expect((await call({ url: 'cheztest.example.org' }, 'https://evil.example.com')).status).toBe(403);
    // A page: its title, its visible text line by line, and where its links go (public ones only).
    const page = await call({ url: 'cheztest.example.org/old' });
    expect(page.status).toBe(200); expect(page.j.kind).toBe('page'); expect(page.j.host).toBe('cheztest.example.org'); expect(page.j.title).toBe('Chez Test | Toronto');
    expect(page.j.text).toContain('Steak frites & béarnaise $42'); expect(page.j.text).toContain('Tart\n$14'); expect(page.j.text).not.toMatch(/var a|\.x\{/);
    const hrefs = page.j.links.map((l) => l.href);
    expect(hrefs).toEqual(expect.arrayContaining(['https://www.cheztest.example.org/menus', 'https://www.cheztest.example.org/files/wine-list.pdf', 'https://cdn.other.example.org/x.pdf', 'https://www.cheztest.example.org/embed/menu']));
    expect(hrefs.some((h) => /10\.0\.0\.5|mailto|nope/.test(h))).toBe(false);
    expect(asked.every((a) => a.endsWith('VinterestAgency'))).toBe(true); // it says who it is
    // A file comes back as the file.
    const pdf = await call({ url: 'https://www.cheztest.example.org/files/wine-list.pdf', file: true });
    expect(pdf.j.kind).toBe('pdf'); expect(pdf.j.name).toBe('wine-list.pdf'); expect(Buffer.from(pdf.j.data, 'base64').toString()).toBe('%PDF-');
    // A redirect to somewhere private is not followed, a site that says no is left alone, and a missing page says so.
    expect((await call({ url: 'https://www.cheztest.example.org/inside' })).j.code).toBe('redirect');
    expect((await call({ url: 'https://closed.example.org/menu' })).j.code).toBe('robots');
    expect((await call({ url: 'https://www.cheztest.example.org/private/x' })).j.code).toBe('robots');
    expect((await call({ url: 'https://www.cheztest.example.org/gone' })).j.code).toBe('status_404');
    // A page the site draws in the browser comes back empty: said to be scripted, and with the Cloudflare pair set it is opened in a browser and read as drawn.
    const shell = '<html><head><title>Drawn</title></head><body><div id="app"></div><script src="/a.js"></script></body></html>', drawnHtml = '<html><head><title>Drawn</title></head><body><h1>A la carte</h1>' + Array.from({ length: 12 }, (_, i) => `<p>Dry aged ribeye number ${i} $${80 + i}</p>`).join('') + '<a href="/menus/wine">Wine list</a></body></html>';
    const base = global.fetch, sent = [];
    global.fetch = async (u, init = {}) => { const p = new URL(u);
      if (p.hostname === 'api.cloudflare.com') { sent.push({ path: p.pathname, auth: init.headers.authorization, body: JSON.parse(init.body) }); return new Response(JSON.stringify({ success: true, result: drawnHtml }), { status: 200, headers: { 'content-type': 'application/json', 'x-browser-ms-used': '2100' } }); }
      if (p.pathname === '/plain') return new Response(drawnHtml.replace('</body>', '<script>1</script></body>'), { status: 200, headers: { 'content-type': 'text/html' } });
      if (p.pathname === '/drawn') return new Response(shell, { status: 200, headers: { 'content-type': 'text/html' } });
      return base(u, init); };
    const callEnv = async (body, env) => { const r = await worker.fetch(new Request('https://vinterest.pages.dev/agency-fetch', { method: 'POST', headers: { origin: 'https://vinterest.pages.dev', 'content-type': 'application/json', 'cf-connecting-ip': '9.8.8.' + Math.floor(Math.random() * 250) }, body: JSON.stringify(body) }), env, { waitUntil() {} }); return r.json(); };
    const bare = await callEnv({ url: 'https://www.cheztest.example.org/drawn' }, {});
    expect(bare.scripted).toBe(true); expect(bare.text).toBe(''); expect(sent).toEqual([]);
    const drawn = await callEnv({ url: 'https://www.cheztest.example.org/drawn' }, { CF_ACCOUNT_ID: 'acc1', CF_BROWSER_TOKEN: 'tok1' });
    expect(drawn.rendered).toBe(true); expect(drawn.text).toContain('Dry aged ribeye number 3 $83'); expect(drawn.links.map((l) => l.href)).toContain('https://www.cheztest.example.org/menus/wine');
    expect(sent).toHaveLength(1); expect(sent[0].path).toBe('/client/v4/accounts/acc1/browser-rendering/content'); expect(sent[0].auth).toBe('Bearer tok1'); expect(sent[0].body.url).toBe('https://www.cheztest.example.org/drawn');
    // An ordinary page never goes near the browser, and a site that says no isn't rendered either.
    expect((await callEnv({ url: 'cheztest.example.org/plain' }, { CF_ACCOUNT_ID: 'acc1', CF_BROWSER_TOKEN: 'tok1' })).rendered).toBeUndefined();
    expect((await callEnv({ url: 'https://closed.example.org/drawn' }, { CF_ACCOUNT_ID: 'acc1', CF_BROWSER_TOKEN: 'tok1' })).code).toBe('robots');
    expect(sent).toHaveLength(1);
  } finally { global.fetch = realFetch; }
});

test('a prospect is loaded from its website: the lists are found and read straight away, and a holiday menu starts left out', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const menuText = ['Dinner', 'Seared scallop $24', 'Steak frites $42', 'Roast chicken $34', 'Burrata $19', 'Tart $14', 'Linguine $28', 'Caesar $17'].join('\n');
  const pages = {
    'https://cheztest.example.org/': { kind: 'page', url: 'https://www.cheztest.example.org/', host: 'cheztest.example.org', title: 'Chez Test | Modern bistro', text: 'Welcome to Chez Test. Open Tuesday to Sunday. 12 Main St, Ottawa, ON K1A 0B1', links: [
      { href: 'https://www.cheztest.example.org/menus', text: 'Menus' }, { href: 'https://www.cheztest.example.org/reservations', text: 'Reservations' }, { href: 'https://www.cheztest.example.org/private-dining', text: 'Private dining menu' }, { href: 'https://www.instagram.com/cheztest', text: 'Instagram' }] },
    'https://www.cheztest.example.org/menus': { kind: 'page', url: 'https://www.cheztest.example.org/menus', host: 'cheztest.example.org', title: 'Menus', text: 'Our menus', links: [
      { href: 'https://www.cheztest.example.org/menus/dinner', text: 'Dinner' }, { href: 'https://www.cheztest.example.org/menus/brunch', text: 'Brunch' }, { href: 'https://cdn.files.example.net/a/wine-list-nov.pdf', text: 'Wine List' }, { href: 'https://www.cheztest.example.org/menus/cocktails', text: 'Cocktails' }] },
    'https://www.cheztest.example.org/menus/dinner': { kind: 'page', url: 'https://www.cheztest.example.org/menus/dinner', host: 'cheztest.example.org', title: 'Dinner', text: menuText, links: [] },
    'https://www.cheztest.example.org/menus/cocktails': { kind: 'page', url: 'https://www.cheztest.example.org/menus/cocktails', host: 'cheztest.example.org', title: 'Cocktails', text: ['Cocktails', 'Negroni $17', 'Martini $19', 'Paloma $16', 'Spritz $15', 'Old Fashioned $18', 'Sour $17'].join('\n'), links: [] },
    'https://cdn.files.example.net/a/wine-list-nov.pdf': { kind: 'pdf', url: 'https://cdn.files.example.net/a/wine-list-nov.pdf', name: 'wine-list-nov.pdf', type: 'application/pdf', data: Buffer.from('%PDF-1.4 not a real pdf').toString('base64'), size: 22 },
  };
  const asked = [];
  await page.route('**/agency-fetch', async (route) => { const b = route.request().postDataJSON(), u = /^https?:/.test(b.url) ? b.url : 'https://' + b.url + '/', hit = pages[u]; asked.push(u);
    await route.fulfill(hit ? { status: 200, contentType: 'application/json', body: JSON.stringify(hit) } : { status: 502, contentType: 'application/json', body: JSON.stringify({ error: "There's no page at that address.", code: 'status_404' }) }); });
  await page.evaluate(() => { window.__calls = []; window.claude = { complete: async ({ purpose, messages }) => { const c = messages[0].content, text = c.filter((b) => b.type === 'text').map((b) => b.text).join('\n'), doc = c.find((b) => b.type !== 'text');
      window.__calls.push({ purpose, doc: doc ? doc.type : 'text', food: /Read FOOD only/.test(text), page: /as the restaurant's website shows it/.test(text), scallop: /Seared scallop \$24/.test(text), negroni: /Negroni \$17/.test(text) });
      if (/"wines":\[/.test(text)) return JSON.stringify({ wines: [{ sec: 'White', p: 'Domaine Test', n: 'Chablis', v: '2023', t: 'white', r: 'Chablis', c: 'France', g: ['Chardonnay'], gb: 'label', bt: '110', gl: '23' }, { sec: 'Red', p: 'Bodega Test', n: 'Rioja Reserva', v: '2019', t: 'red', r: 'Rioja', c: 'Spain', g: ['Tempranillo'], gb: 'label', bt: '84' }] });
      if (/"dishes":\[/.test(text)) return JSON.stringify({ dishes: [{ n: 'Seared scallop', sec: 'Starters', pr: '24', menu: 'Dinner' }, { n: 'Steak frites', sec: 'Mains', pr: '42', menu: 'Dinner' }, { n: 'Roast turkey', sec: '', pr: '', menu: 'Christmas Eve' }] });
      if (/"items":\[/.test(text)) return JSON.stringify({ items: [{ k: 'spirit', sec: 'Gin', n: "Hendrick's", cat: 'gin', size: '1oz', pr: '14' }, { k: 'spirit', sec: 'Gin', n: 'Tanqueray', cat: 'gin', size: '1oz', pr: '11' }, { k: 'spirit', sec: 'Whisky', n: 'Lagavulin 16', cat: 'scotch', size: '1oz', pr: '24' }, { k: 'beer', sec: 'On Tap', n: 'Steam Whistle Pilsner', cat: 'pilsner', by: 'Steam Whistle', fmt: 'draft', size: '16oz', pr: '10' }, { k: 'beer', sec: 'Cans', n: 'Guinness', cat: 'stout', by: 'Guinness', fmt: 'can', pr: '11' }, { k: 'spirit', sec: 'Gin', n: 'Tanqueray', cat: 'gin', pr: '11' }] });
      return JSON.stringify({ cocktails: [{ name: 'Negroni', price: '17', ingredients: ['gin', 'Campari', 'vermouth'] }] }); } }; });
  await page.getByTestId('seller-prospects').click(); await page.getByTestId('seller-new-prospect').click();
  await page.getByTestId('seller-intake-site').fill('cheztest.example.org');
  await page.getByTestId('seller-intake-find').click();
  // With the wine list found and a name from the site, it goes straight on to reading: nothing to press.
  await expect(page.getByTestId('seller-intake-review')).toBeVisible();
  await expect(page.getByTestId('seller-intake-review')).toContainText('Chez Test: 2 wines, 3 dishes'); // the name from the site's title
  // It looked where a person would: the Menus page, then dinner (never brunch, reservations, private dining or Instagram).
  expect(asked.some((u) => /brunch|reserv|private|instagram/.test(u))).toBe(false);
  await expect(page.getByTestId('seller-intake-n-wines')).toContainText('2');
  // Their page held two menus: the holiday one starts left out, and the rep can put it back.
  await expect(page.getByTestId('seller-intake-menu-pick')).toHaveCount(2);
  await expect(page.getByTestId('seller-intake-menus-kept')).toHaveText('2 of 3 dishes kept');
  await expect(page.getByTestId('seller-intake-menu-pick').filter({ hasText: 'Christmas Eve' })).toHaveAttribute('aria-pressed', 'false');
  await page.getByTestId('seller-intake-menu-pick').filter({ hasText: 'Christmas Eve' }).click();
  await expect(page.getByTestId('seller-intake-menus-kept')).toHaveText('3 of 3 dishes kept');
  const h = await page.evaluate(() => { const I = SellerIntake, p = { venue: { name: 'X', city: '', currency: { code: 'CAD', sym: '$' } }, wines: [], cocktails: [], dishes: [{ name: 'a', menu: 'Dinner' }, { name: 'b', menu: 'Christmas Eve' }] };
    return { cut: I.without(p, ['Christmas Eve']).dishes.map((d) => d.name), same: I.without(p, []) === p, one: I.menus({ dishes: [{ menu: '' }, { menu: '' }] }).length,
      names: [['Menus — Contemporary Canadian | Canoe Restaurant | Toronto', 'canoerestaurant.com'], ['Home - The Barbary', 'thebarbary.co.uk'], ['Menus | Noble Rot', 'noblerot.co.uk']].map(([t, host]) => I.siteName(t, host)),
      places: ['66 Wellington St W, Toronto, ON M5K 1H6', '12 King St, Chicago, IL 60601', "51 Lamb's Conduit St, London WC1N 3NB", 'no address'].map((t) => { const x = I.place(t); return x ? x.city + '|' + x.region : null; }) }; });
  expect(h).toEqual({ cut: ['a'], same: true, one: 0, names: ['Canoe Restaurant', 'The Barbary', 'Noble Rot'], places: ['Toronto|ON', 'Chicago|IL', 'London|', null] });
  // Back on the files, each one found links to where it came from, and the city came from the site's address.
  await page.getByTestId('seller-intake-again').click();
  await expect(page.getByTestId('seller-intake-city')).toHaveValue('Ottawa');
  await expect(page.getByTestId('seller-intake-list').getByTestId('seller-intake-source')).toHaveAttribute('href', 'https://cdn.files.example.net/a/wine-list-nov.pdf');
  await expect(page.getByTestId('seller-intake-menu').getByTestId('seller-intake-file')).toContainText('(web page)');
  const calls = await page.evaluate(() => window.__calls);
  expect(calls.filter((c) => c.purpose === 'seller_read').map((c) => c.doc).sort()).toEqual(['document', 'text', 'text', 'text']);
  expect(calls.some((c) => c.page && c.scallop && c.food)).toBe(true); expect(calls.some((c) => c.page && c.negroni)).toBe(true);
  expect(calls.filter((c) => c.food).length).toBe(1); // only the menu is told to leave drinks out
});

test('a website with nothing readable says so and leaves the upload as it was', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  await page.route('**/agency-fetch', async (route) => { const b = route.request().postDataJSON();
    if (/blocked/.test(b.url)) return route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ error: 'This site asks not to be read by a program. Upload the file instead.', code: 'robots' }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ kind: 'page', url: 'https://www.empty.example.org/', host: 'empty.example.org', title: 'Empty', text: 'A restaurant. Book a table.', links: [{ href: 'https://www.empty.example.org/about', text: 'About' }] }) }); });
  await page.getByTestId('seller-prospects').click(); await page.getByTestId('seller-new-prospect').click();
  await page.getByTestId('seller-intake-site').fill('blocked.example.org'); await page.getByTestId('seller-intake-find').click();
  await expect(page.getByTestId('seller-intake-web-error')).toContainText('asks not to be read');
  await page.getByTestId('seller-intake-site').fill('empty.example.org'); await page.getByTestId('seller-intake-find').click();
  await expect(page.getByTestId('seller-intake-web-found')).toContainText('Nothing we could read');
  await expect(page.getByTestId('seller-intake-web-missing')).toContainText('wine list');
  expect(await page.getByTestId('seller-intake-file').count()).toBe(0);
  await expect(page.getByTestId('seller-intake-list-pick')).toBeVisible();
});

test('a site drawn in the browser: its sitemap finds the menu, a slideshow is never a menu, and a busy browser is tried again', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const menu = ['APPETIZERS', 'HAMACHI USUZUKURI YELLOW TAIL, SERRANO 35', 'LOBSTER BISQUE COGNAC CREAM 24', 'PRIME STEAK TARTARE 36', 'SHORT RIB RAVIOLI 29', 'GRILLED OCTOPUS 31', 'BONE IN RIBEYE 95', 'DRY AGED STRIPLOIN 88'].join('\n');
  const asked = []; let carte = 0;
  await page.route('**/agency-fetch', async (route) => { const b = route.request().postDataJSON(), u = b.url; asked.push(u);
    const page_ = (url, text, more = {}) => ({ kind: 'page', url, host: 'bloodtest.example.org', title: 'Blood Test | Home', text, links: [], ...more });
    let hit;
    if (/sitemap\.xml$/.test(u)) hit = page_(u, ['http://www.bloodtest.example.org/', 'http://www.bloodtest.example.org/menus', 'http://www.bloodtest.example.org/menus/a-la-carte', 'http://www.bloodtest.example.org/shop/cart', 'http://www.bloodtest.example.org/private-dining/menus', 'http://www.bloodtest.example.org/team'].join('\n2026-11-02\nweekly\n'));
    else if (/a-la-carte$/.test(u)) hit = ++carte === 1 ? page_(u, '', { scripted: true }) : page_(u, menu, { rendered: true });
    else if (/\/menus$/.test(u)) hit = page_(u, 'Menus\nA la Carte Wine List', { rendered: true });
    else hit = page_('https://www.bloodtest.example.org/', ['Concept', 'Menus', 'RESERVE', '1', '2', '3', '4', '5', '6', 'Casa Test | Other Test'].join('\n'), { rendered: true });
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(hit) }); });
  const r = await page.evaluate(async () => { window.VINTEREST_SCRIPTED_WAIT = 0; const f = await SellerIntake.web('bloodtest.example.org');
    return { menu: f.found.menu.map((x) => x.web), list: f.found.list.map((x) => x.web), notes: f.notes, dots: SellerIntake.prices('1\n2\n3\n4\n5\n6'), dishes: SellerIntake.prices('LOBSTER BISQUE 24\nTART $14') }; });
  expect(r.dots).toBe(0); expect(r.dishes).toBe(2);
  expect(r.menu).toEqual(['https://www.bloodtest.example.org/menus/a-la-carte']); // "carte" is never a shop's cart
  expect(carte).toBe(2); // came back empty once, asked again
  expect(asked.some((u) => /shop\/cart|private-dining|\/team$/.test(u))).toBe(false);
  expect(r.list).toEqual(['https://www.bloodtest.example.org/menus/a-la-carte']); expect(r.notes.join(' ')).toContain('No separate wine list');
  // The Worker waits out a busy browser once and tries again.
  const path = require('path'), fs = require('fs'), worker = (await import(require('url').pathToFileURL((() => { const c = path.join(require('os').tmpdir(), `worker-render-${process.pid}.mjs`); fs.copyFileSync(path.join(__dirname, '..', '_worker.js'), c); return c; })()).href + `?t=${Date.now()}`)).default, realFetch = global.fetch; let tries = 0;
  global.fetch = async (u, init = {}) => { const p = new URL(u);
    if (p.hostname === 'api.cloudflare.com') { tries++; return tries === 1 ? new Response('busy', { status: 429, headers: { 'retry-after': '1' } }) : new Response(JSON.stringify({ success: true, result: '<html><body>' + menu.split('\n').map((l) => `<p>${l}</p>`).join('') + '</body></html>' }), { status: 200, headers: { 'content-type': 'application/json' } }); }
    if (p.pathname === '/robots.txt') return new Response('', { status: 404 });
    return new Response('<html><body><div id="app"></div><script src="/a.js"></script></body></html>', { status: 200, headers: { 'content-type': 'text/html' } }); };
  try { const res = await worker.fetch(new Request('https://vinterest.pages.dev/agency-fetch', { method: 'POST', headers: { origin: 'https://vinterest.pages.dev', 'content-type': 'application/json', 'cf-connecting-ip': '9.7.7.7' }, body: JSON.stringify({ url: 'https://www.cheztest.example.org/menus/a-la-carte', file: true }) }), { CF_ACCOUNT_ID: 'a', CF_BROWSER_TOKEN: 't' }, { waitUntil() {} });
    const j = await res.json(); expect(tries).toBe(2); expect(j.rendered).toBe(true); expect(j.text).toContain('LOBSTER BISQUE');
  } finally { global.fetch = realFetch; }
});

test('beyond the wine: their spirits and beer are read, and each spirit of ours has a plain place or none', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  // The sample's bar hasn't been read into the test fixture's view of it unless its file carries one: both cases are honest.
  const base = await page.evaluate(() => ({ read: SellerBar.summary().read, rows: SellerBar.rows().map((r) => [r.cat, r.kind]), spirits: SellerCatalogue.spirits().length }));
  expect(base.rows.length).toBe(base.spirits); expect(base.rows.every(([c, k]) => c && ['ours', 'missing', 'swap', 'cocktail', 'unread'].includes(k))).toBe(true);
  if (!base.read) expect(base.rows.every(([, k]) => k === 'cocktail' || k === 'unread')).toBe(true);
  await expect(page.getByTestId('seller-beyond')).toBeVisible();
  // A bar as read: gin and Scotch on it, no bourbon, rum or Cognac; a beer list with no IPA.
  const r = await page.evaluate(() => { const p = JSON.parse(JSON.stringify(SellerProspect.file(SellerProspect.seed)));
    p.bar = SellerIntake.bar([{ k: 'spirit', n: "Hendrick's", cat: 'gin', size: '1oz', pr: '14' }, { k: 'spirit', n: 'Lagavulin 16', cat: 'scotch', pr: '24' }, { k: 'spirit', n: 'Oban 14', sec: 'Single Malt', cat: '', pr: '22' }, { k: 'spirit', n: 'Lagavulin 16', cat: 'scotch', pr: '24' },
      { k: 'beer', n: 'House Lager', cat: 'lager', by: 'One Brewing', fmt: 'draft', pr: '9' }, { k: 'beer', n: 'House Pils', cat: 'pilsner', by: 'One Brewing', fmt: 'draft', pr: '9' }, { k: 'beer', n: 'House Stout', cat: 'stout', by: 'One Brewing', fmt: 'draft', pr: '10' }], '$');
    SellerProspect.put(p); SellerBar._rows = null; const rows = SellerBar.rows(), by = (c) => rows.find((x) => x.cat === c), pour = by('bourbon').pour;
    return { bar: [p.bar.spirits.length, p.bar.beers.length], kinds: Object.fromEntries(rows.map((x) => [x.cat, x.kind])), bourbon: by('bourbon').fact, scotch: by('Scotch').fact, first: rows[0].kind, last: rows[rows.length - 1].kind,
      pour: [pour.label, pour.n, Math.round(pour.cost * 100) / 100, by('bourbon').item.price], beer: SellerBar.beer(), leave: SellerBar.leave(), lines: SellerBar.lines(), askHas: SellerAsk.prompt('do they have a bourbon?').text.includes("spirit | Hendrick's | gin") }; });
  expect(r.bar).toEqual([3, 3]); // the same bottle read twice is one
  expect(r.kinds.bourbon).toBe('missing'); expect(r.kinds.Scotch).toBe('swap'); expect(r.kinds.Cognac).toBe('missing');
  expect(r.bourbon).toBe('You list no bourbon among your 3 spirits.'); expect(r.scotch).toBe('You pour 2 Scotches: Oban 14 ($22), Lagavulin 16 ($24).');
  expect(r.first).toBe('missing'); expect(r.last).toBe('swap');
  expect(r.pour[0]).toBe('1oz'); expect(r.pour[1]).toBe(25); expect(r.pour[2]).toBeCloseTo(r.pour[3] / 25, 2);
  expect(r.beer).toMatchObject({ n: 3, draft: 3, breweries: 1, ours: 0 }); expect(r.beer.notes).toEqual(expect.arrayContaining(['All 3 taps are from one brewery.', 'You list no IPA or pale ale.']));
  // A bottle of ours already on their bar is said to be, by its telling words: Hine Rare is theirs, H by Hine is not.
  const mine = await page.evaluate(() => { const hine = SellerCatalogue.spirits().filter((i) => /hine/i.test(i.producer)), their = { name: 'Hine Rare VSOP Cognac' }; return hine.map((i) => [i.name, SellerBar.sameBottle(i, their)]); });
  expect(Object.fromEntries(mine)).toEqual({ 'H by Hine VSOP': false, 'Rare VSOP': true });
  expect(r.beer.breweries).toBe(1); expect(await page.evaluate(() => { const p = JSON.parse(JSON.stringify(SellerProspect.file(SellerProspect.seed))); p.bar.beers[0].brewery = ''; SellerProspect.put(p); return SellerBar.beer().breweries; })).toBe(0); // not counted unless every beer names one
  expect(r.leave.length).toBeGreaterThan(0); expect(r.leave.every((x) => x.tag && x.cost)).toBe(true); expect(r.askHas).toBe(true);
});

test('Vinny writes one thing to say for each spirit, and a line that breaks the rules is never shown', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const ids = await page.evaluate(() => SellerBar.rows().filter((r) => r.kind !== 'unread').map((r) => [r.id, r.kind]));
  expect(ids.length).toBeGreaterThanOrEqual(4);
  await page.evaluate((ids) => { window.__bar = []; const lines = {
      [ids[0][0]]: 'You already pour this one, and the next bottle from the same house is a step lighter.',
      [ids[1][0]]: 'Your back bar runs to plenty of whisky and nothing from Greece, which is what this adds.',
      [ids[2][0]]: 'They pour a lot of rum already, so this would be one more.', // talks about the buyer
      [ids[3][0]]: 'You would put it on at $777 a pour beside the others.', // an amount the facts never gave
    }; if (ids[4]) lines[ids[4][0]] = 'Your back bar runs to plenty of whisky and nothing from Kentucky either.'; // repeats another line's phrasing
    window.claude = { complete: async (o) => { window.__bar.push({ purpose: o.purpose, text: o.messages[0].content }); return JSON.stringify({ spirits: lines }); } }; }, ids);
  const before = await page.evaluate(() => SellerBar.rows().map((r) => SellerBar.lineFor(r)));
  expect(before.every((x) => typeof x === 'string' && x.length > 20)).toBe(true); // every spirit has its saved line, said to the buyer
  expect(before.join(' ')).not.toMatch(/\b[Tt]heir (back )?bar\b|\b[Tt]hey pour\b/);
  const r = await page.evaluate(async () => { const d = SellerMatch.written(), had = d && d.spirits ? Object.keys(d.spirits).length : 0; const out = await SellerBar.write(); return { out, had, doc: SellerVinny.held(), bottles: Object.keys(SellerVinny.held().bottles).length }; });
  expect(r.out.asked).toBe(ids.length); expect(r.out.written).toBe(2);
  expect(r.out.dropped.map((d) => d.why)).toEqual(expect.arrayContaining(['talks about the buyer', 'an amount the facts never gave']));
  if (ids[4]) expect(r.out.dropped.some((d) => d.why === 'repeats another line')).toBe(true);
  expect(r.doc.spirits[ids[0][0]].against.kind).toBe(ids[0][1]);
  expect(r.bottles).toBeGreaterThan(0); // the wine brief it joined is still there
  const sent = await page.evaluate(() => window.__bar);
  expect(sent.length).toBe(1); expect(sent[0].purpose).toBe('seller_brief');
  expect(sent[0].text).toMatch(/Its place: (already on your bar|nothing like it on your bar|like for like)/); expect(sent[0].text.indexOf('[[cache-above]]')).toBeGreaterThan(sent[0].text.indexOf('Their spirits as printed'));
  expect(sent[0].text).not.toMatch(/\d+ (glasses|bottles|cases) (a|per) (night|week|month)/i);
  // On the card: the line under the bottle it was written for, and a button for the rest.
  await expect(page.getByTestId('seller-beyond-say').first()).toContainText('next bottle from the same house');
  // The sample's lines are Vinny's own, saved with its brief, so nothing is left to write.
  expect(await page.evaluate(() => SellerBar.unwritten().length)).toBe(0); await expect(page.getByTestId('seller-beyond-write')).toHaveCount(0);
  // A line written for one place is held back when the bottle's place or price changes.
  const held = await page.evaluate((id) => { const r = SellerBar.rows().find((x) => x.id === id); return [SellerBar.lineFor(r) != null, SellerBar.lineFor({ ...r, kind: 'swap' === r.kind ? 'missing' : 'swap' }), SellerBar.lineFor({ ...r, cost: '$1.00' })]; }, ids[0][0]);
  expect(held).toEqual([true, null, null]);
});

test('feedback: signed in, a right click or a long hold opens a box, the note is saved with where it was left, and the list marks it done', async ({ browser }) => {
  const rows = [], sent = [];
  const serve = async (route) => { const b = JSON.parse(route.request().postData() || '{}'), out = (status, j) => route.fulfill({ status, headers: { 'content-type': 'application/json' }, body: JSON.stringify(j) });
    if (!/^Basic /.test(route.request().headers().authorization || '')) return out(401, { error: 'no' });
    if (b.op === 'login') return out(200, { user: 'martin' }); if (b.op === 'list' || b.op === 'index') return out(200, { prospects: [] }); if (b.op === 'markets') return out(200, { markets: [] });
    if (b.op === 'feedback_add') { sent.push(b); rows.unshift({ id: '00000000-0000-4000-8000-00000000000' + rows.length, note: b.note, status: 'open', tab: b.tab, target: b.target, snippet: b.snippet, context: b.context, added_by: 'martin', created_at: '2026-12-04T10:00:00Z' }); return out(200, { ok: true }); }
    if (b.op === 'feedback_list') return out(200, { feedback: rows });
    if (b.op === 'feedback_set') { const r = rows.find((x) => x.id === b.id); r.status = b.status; return out(200, { ok: true }); } return out(200, { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, hasTouch: true }), page = await ctx.newPage(); await page.route('**/agency-api', serve);
  await page.goto('http://localhost:4173/agency/'); await page.waitForSelector('[data-testid=seller-root]');
  // Signed out, a right click is the browser's own and nothing opens.
  await page.getByTestId('seller-venue').click({ button: 'right' }); await expect(page.getByTestId('seller-feedback-box')).toHaveCount(0);
  await page.getByTestId('seller-prospects').click(); await page.getByTestId('seller-shared-in').click(); await page.getByTestId('seller-shared-user').fill('martin'); await page.getByTestId('seller-shared-pass').fill('x'); await page.getByTestId('seller-shared-go').click();
  await expect(page.getByTestId('seller-feedback-menu')).toBeVisible(); await page.getByTestId('seller-prospects').click(); await expect(page.getByTestId('seller-feedback-menu')).toHaveCount(0);
  // Signed in: a right click on the venue's name opens the box, which says where it is; Save sends the note with its place.
  await page.getByTestId('seller-venue').click({ button: 'right' }); await expect(page.getByTestId('seller-feedback-box')).toBeVisible(); await expect(page.getByTestId('seller-feedback-where')).toContainText('seller-venue');
  const box = await page.getByTestId('seller-feedback-note').boundingBox(); expect(box.height).toBeGreaterThanOrEqual(300);
  await page.getByTestId('seller-feedback-note').fill('The city should be on its own line.'); await page.getByTestId('seller-feedback-save').click();
  await expect(page.getByTestId('seller-feedback-box')).toHaveCount(0); expect(sent).toHaveLength(1);
  expect(sent[0].note).toBe('The city should be on its own line.'); expect(sent[0].tab).toBe('brief'); expect(sent[0].target).toContain('seller-venue'); expect(sent[0].snippet).toContain('Eloise'); expect(sent[0].context.prospect).toBe('Eloise'); expect(sent[0].context.screen).toBe('1440×900'); expect(sent[0].context.tabName).toBe('Brief'); expect(Number(sent[0].context.fx)).toBeGreaterThan(0);
  // The note shows as a mark on the venue's name, on this tab only; a tap on it shows the note.
  await expect(page.getByTestId('seller-feedback-mark')).toHaveCount(1); const mk = await page.getByTestId('seller-feedback-mark').boundingBox(), vn = await page.getByTestId('seller-venue').boundingBox();
  expect(mk.x + 9).toBeGreaterThanOrEqual(vn.x - 1); expect(mk.x + 9).toBeLessThanOrEqual(vn.x + vn.width + 1); expect(mk.y + 9).toBeGreaterThanOrEqual(vn.y - 1); expect(mk.y + 9).toBeLessThanOrEqual(vn.y + vn.height + 1);
  await page.getByTestId('seller-feedback-mark').click(); await expect(page.getByTestId('seller-feedback-pop')).toContainText('The city should be on its own line.'); await page.getByTestId('seller-feedback-pop-close').click();
  await page.getByTestId('seller-venue').click({ button: 'right' }); await expect(page.getByTestId('seller-feedback-place')).toContainText('Brief'); await expect(page.getByTestId('seller-feedback-place')).toContainText('Eloise'); await expect(page.getByTestId('seller-feedback-place')).toContainText('Authentic'); await page.getByTestId('seller-feedback-cancel').click();
  // A field being typed in keeps the browser's menu, and Shift with a right click does too.
  await page.getByTestId('seller-tab-catalogue').click(); await page.getByTestId('seller-search').click({ button: 'right' }); await expect(page.getByTestId('seller-feedback-box')).toHaveCount(0);
  await page.getByTestId('seller-row').first().click({ button: 'right', modifiers: ['Shift'] }); await expect(page.getByTestId('seller-feedback-box')).toHaveCount(0);
  // A long hold on a row opens it too, filed under the row's bottle; a short touch or a drag doesn't.
  const hold = (ms, dx) => page.evaluate(async ([ms, dx]) => { const el = document.querySelector('[data-testid=seller-row]'), r = el.getBoundingClientRect(), T = (x) => new Touch({ identifier: 1, target: el, clientX: x, clientY: r.top + 10 });
    el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [T(r.left + 60)] })); if (dx) el.dispatchEvent(new TouchEvent('touchmove', { bubbles: true, touches: [T(r.left + 60 + dx)] }));
    await new Promise((res) => setTimeout(res, ms)); el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [] })); }, [ms, dx]);
  await hold(200); await expect(page.getByTestId('seller-feedback-box')).toHaveCount(0); await hold(800, 40); await expect(page.getByTestId('seller-feedback-box')).toHaveCount(0);
  await hold(800); await expect(page.getByTestId('seller-feedback-box')).toBeVisible(); await page.getByTestId('seller-feedback-note').fill('Show the vintage here.'); await page.keyboard.press('Control+Enter');
  await expect(page.getByTestId('seller-feedback-box')).toHaveCount(0); expect(sent).toHaveLength(2); expect(sent[1].tab).toBe('catalogue'); expect(sent[1].target).toContain('seller-row'); expect(sent[1].context.wine).toMatch(/\S/);
  // The list: both notes open, newest first; Done moves one across, and the open ones copy as text.
  await page.getByTestId('seller-prospects').click(); await page.getByTestId('seller-feedback-menu').click();
  await expect(page.getByTestId('seller-feedback-row')).toHaveCount(2); await expect(page.getByTestId('seller-feedback-row').first()).toContainText('Show the vintage here.'); await expect(page.getByTestId('seller-feedback-row').first()).toContainText('martin');
  await expect(page.getByTestId('seller-feedback-row-place').first()).toContainText('Catalogue'); await expect(page.getByTestId('seller-feedback-row-place').first()).toContainText('Eloise'); await expect(page.getByTestId('seller-feedback-row-place').first()).toContainText('Authentic');
  await page.getByTestId('seller-feedback-flip').first().click(); await expect(page.getByTestId('seller-feedback-row')).toHaveCount(1); expect(rows.find((r) => r.note === 'Show the vintage here.').status).toBe('done');
  await page.getByTestId('seller-feedback-done').click(); await expect(page.getByTestId('seller-feedback-row')).toHaveCount(1); await expect(page.getByTestId('seller-feedback-row')).toContainText('Show the vintage here.');
  expect(await page.evaluate(() => SellerFeedback.list().then((r) => SellerFeedback.text(r)))).toMatch(/^1\. The city should be on its own line\.\n   Tab: Brief · Prospect: Eloise · Agency: Authentic[^\n]*\n   martin · 2026-12-04/);
  // Marks: the venue's note is still marked on the Brief (the header shows on every tab, but the note belongs to one); hidden when switched off, gone once done.
  await page.getByTestId('seller-feedback-close').click(); await expect(page.getByTestId('seller-feedback-mark')).toHaveCount(0);
  await page.getByTestId('seller-tab-brief').click(); await expect(page.getByTestId('seller-feedback-mark')).toHaveCount(1);
  await page.evaluate(() => SellerFeedback.setMarks(false)); await expect(page.getByTestId('seller-feedback-mark')).toHaveCount(0); await page.evaluate(() => SellerFeedback.setMarks(true)); await expect(page.getByTestId('seller-feedback-mark')).toHaveCount(1);
  await page.getByTestId('seller-feedback-mark').click(); await page.getByTestId('seller-feedback-pop-done').click(); await expect(page.getByTestId('seller-feedback-mark')).toHaveCount(0); expect(rows.every((r) => r.status === 'done')).toBe(true);
  await ctx.close();
});

test('the Worker keeps feedback behind the shared sign-in and checks what it is sent', async () => {
  const path = require('path'), fs = require('fs');
  const worker = (await import(require('url').pathToFileURL((() => { const c = path.join(require('os').tmpdir(), `worker-feedback-${process.pid}.mjs`); fs.copyFileSync(path.join(__dirname, '..', '_worker.js'), c); return c; })()).href + `?t=${Date.now()}`)).default;
  const seen = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => { seen.push({ path: String(u).split('/rest/v1/')[1], method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null });
    return new Response(JSON.stringify(init.method === 'POST' ? [{ id: '11111111-2222-4333-8444-555555555555', created_at: 't' }] : []), { status: 200, headers: { 'content-type': 'application/json' } }); };
  const env = { AGENCY_USERS: '{"carey":"grape-press-1"}', SUPABASE_URL: 'https://db.example', SUPABASE_SECRET_KEY: 'k', ASSETS: { fetch: async () => new Response('', { status: 404 }) } };
  const call = async (b, auth) => { const r = await worker.fetch(new Request('https://vinterest.pages.dev/agency-api', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://vinterest.pages.dev', ...(auth ? { authorization: 'Basic ' + Buffer.from(auth).toString('base64') } : {}) }, body: JSON.stringify(b) }), env, { waitUntil() {} }); return { status: r.status, j: await r.json() }; };
  try {
    expect((await call({ op: 'feedback_add', note: 'x' })).status).toBe(401); expect((await call({ op: 'feedback_list' })).status).toBe(401); expect(seen).toEqual([]);
    expect((await call({ op: 'feedback_add', note: '   ' }, 'carey:grape-press-1')).status).toBe(400);
    const a = await call({ op: 'feedback_add', note: ' Two lines\nkept. ', tab: 'brief', target: 'seller-venue', snippet: 'Eloise  ·  Toronto', context: { prospect: 'Eloise', nested: { a: 1 }, empty: '' }, added_by: 'someone-else' }, 'carey:grape-press-1');
    expect(a.status).toBe(200); const row = seen[seen.length - 1];
    expect(row.path).toBe('agency_feedback'); expect(row.body).toEqual({ note: 'Two lines\nkept.', tab: 'brief', target: 'seller-venue', snippet: 'Eloise · Toronto', context: { prospect: 'Eloise', nested: '[object Object]' }, added_by: 'carey' });
    for (const bad of [{ id: 'nope', status: 'done' }, { id: '11111111-2222-4333-8444-555555555555', status: 'gone' }, { id: "11111111-2222-4333-8444-555555555555&x=1", status: 'done' }]) expect((await call({ op: 'feedback_set', ...bad }, 'carey:grape-press-1')).status).toBe(400);
    expect((await call({ op: 'feedback_set', id: '11111111-2222-4333-8444-555555555555', status: 'done' }, 'carey:grape-press-1')).status).toBe(200);
    const set = seen[seen.length - 1]; expect(set.method).toBe('PATCH'); expect(set.path).toBe('agency_feedback?id=eq.11111111-2222-4333-8444-555555555555'); expect(set.body.status).toBe('done'); expect(set.body.done_by).toBe('carey');
    expect((await call({ op: 'feedback_list' }, 'carey:grape-press-1')).j.feedback).toEqual([]);
  } finally { globalThis.fetch = real; }
});

test('a region their list prints under a bigger heading is not missing: Chablis under Burgundy is still Chablis', async ({ page }) => {
  await page.goto('http://localhost:4173/agency/?agency=alliance'); await page.waitForSelector('[data-testid=seller-root]');
  const fr = (id, producer, name, type, region, grapes) => ({ id, producer, name, vintage: 2021, type, region, country: 'France', grapes, section: type === 'red' ? 'Red' : 'White', bottle: '£90' });
  const base = () => { const p = PROSPECT(); p.id = 'p-chablis-1'; p.venue = { ...p.venue, name: 'Heading Bistro', city: 'London', country: 'GB', currency: { sym: '£', code: 'GBP' } };
    p.wines = [fr('w-a', 'Château Lagrange', 'Saint-Julien', 'red', 'Bordeaux', ['Cabernet Sauvignon']), fr('w-b', 'Domaine Faiveley', 'Mercurey', 'red', 'Burgundy', ['Pinot Noir']),
      fr('w-c', 'Domaine Vacheron', 'Sancerre', 'white', 'Loire', ['Sauvignon Blanc']), fr('w-d', 'Château Margaux', 'Pavillon Rouge', 'red', 'Bordeaux', ['Cabernet Sauvignon'])];
    p.analysis.styles = Object.fromEntries(p.wines.map((w) => [w.id, w.type === 'red' ? { body: 4, acid: 3, tannin: 4, sweet: 1 } : { body: 2, acid: 4, tannin: 0, sweet: 1 }])); return p; };
  const gap = (p) => page.evaluate((p) => { SellerProspect.put(p); return SellerMatch.openings().filter((o) => o.kind === 'mix' && o.region === 'Chablis' && o.colour === 'White').length; }, p);
  // With no Chablis on the list, Chablis is an opening; with Raveneau's printed under the Burgundy heading, it isn't.
  expect(await gap(base())).toBe(1);
  const p = base(); p.wines.push(fr('w-e', 'Domaine Raveneau', 'Chablis 1er Cru Montée de Tonnerre', 'white', 'Burgundy', ['Chardonnay'])); p.analysis.styles['w-e'] = { body: 3, acid: 5, tannin: 0, sweet: 1 };
  expect(await gap(p)).toBe(0);
});

test('a wine on their list is read by its label: the appellation, the house and the wine guests ask for by name', async ({ page }) => {
  await page.goto('http://localhost:4173/agency/?agency=alliance'); await page.waitForSelector('[data-testid=seller-root]');
  const read = (rows) => page.evaluate((rows) => rows.map(([producer, name, type, region, country, grapes]) => {
    const s = SellerMatch.shape({ producer, name, type, region, country, grapes: grapes || [] });
    return { region: s.region, calls: SellerMatch.CALLS.filter((c) => c.t(s)).map((c) => c.k) }; }), rows);
  const r = await read([
    ['Domaine Raveneau', 'Chablis 1er Cru', 'white', 'Burgundy', 'France', ['Chardonnay']],      // the label beats the heading
    ['Jean Foillard', 'Morgon Côte du Py', 'red', 'Burgundy', 'France', ['Gamay']],
    ['Bollinger', 'Special Cuvée', 'sparkling', '', 'France'],                                     // a house that makes one region's wine
    ['Krug', 'Grande Cuvée', 'sparkling', 'France', 'France'],
    ['Mumm Napa', 'Brut Prestige', 'sparkling', 'Napa Valley', 'USA'],                            // not Champagne
    ['Guigal', 'St. Joseph', 'red', 'St. Joseph', 'France', ['Syrah']],                           // St. is Saint
    ['Château Léoville Las Cases', 'Grand Vin', 'red', 'St. Julien', 'France'],
    ['Rainoldi', 'Valtellina Superiore Grumello', 'red', 'Lombardy', 'Italy', ['Nebbiolo']],     // still Lombardy is not Franciacorta
    ['António Maçaneta', 'Caracol dos Profetas', 'white', 'Porto Santo', 'Portugal'],            // Madeira's island, not the Douro
    ['Marchesi di Barolo', "Barbera d'Alba", 'red', 'Piedmont', 'Italy', ['Barbera']],           // a house name isn't the wine
    ['Lustau', 'Amontillado Los Arcos', 'fortified', 'Jerez', 'Spain'],                           // sherry is not port
    ['Taylor\'s', '10 Year Old Tawny', 'fortified', 'Douro', 'Portugal'],
    ['Sorelle Bronca', 'Prosecco Superiore Brut', 'sparkling', 'Veneto', 'Italy'],
    ['Gallo', 'Chablis Blanc', 'white', 'California', 'USA'],                                     // 13: a protected name abroad
    ['Korbel', 'California Champagne Brut', 'sparkling', 'California', 'USA'],
    ['Seppelt', 'Para Tawny', 'fortified', 'Barossa Valley', 'Australia'],
    ['Billecart-Salmon', 'Brut Rosé', 'rosé', 'Champagne', 'France', ['Pinot Noir']],             // 16: rosé Champagne is Champagne
    ['Bisol', 'Prosecco Rosé Brut', 'rosé', 'Veneto', 'Italy', ['Glera']],
    ['Trimbach', 'Pinot Gris Réserve', 'white', 'Alsace', 'France', ['Pinot Gris']],              // 18: not the Pinot Grigio guests ask for
    ['Livio Felluga', 'Pinot Grigio', 'white', 'Friuli', 'Italy', ['Pinot Grigio']],
    ['Quinta X', 'Moscatel do Douro', 'fortified', 'Douro', 'Portugal', ['Moscatel']],            // 20: not port
    ['Cloudy Bay', 'Marlborough Sauvignon', 'white', '', 'New Zealand', ['Sauvignon']],           // 21: "Sauvignon" is Sauvignon Blanc
  ]);
  expect(r[0]).toEqual({ region: 'Chablis', calls: ['chablis'] });
  expect(r[1].region).toBe('Beaujolais');
  expect(r[2].region).toBe('Champagne'); expect(r[2].calls).toContain('champagne');
  expect(r[3].region).toBe('Champagne');
  expect(r[4].calls).not.toContain('champagne');
  expect(r[5].region).toBe('Rhône Valley'); expect(r[6].region).toBe('Bordeaux');
  expect(r[7].region).not.toBe('Franciacorta');
  expect(r[8].region).not.toBe('Douro'); expect(r[8].calls).not.toContain('port');
  expect(r[9].calls).not.toContain('barolo');
  expect(r[10].calls).not.toContain('port'); expect(r[11].calls).toContain('port');
  expect(r[12].calls).toContain('prosecco');
  for (const k of [13, 14, 15]) expect(r[k].calls).toEqual([]);
  expect(r[13].region).not.toBe('Chablis'); expect(r[14].region).not.toBe('Champagne');
  expect(r[16].calls).toContain('champagne'); expect(r[17].calls).toContain('prosecco');
  expect(r[18].calls).not.toContain('pg'); expect(r[19].calls).toContain('pg');
  expect(r[20].calls).not.toContain('port');
  expect(r[21].calls).toContain('nzsb');
  // The short and local names a list prints are one variety.
  expect(await page.evaluate(() => ['Ruländer', 'Samsó', 'Rolle', 'Kékfrankos', 'Jaen', 'Meunier', 'Chenin', 'Sauvignon', 'Garnacha Blanca'].map((g) => WineDNA.grape(g))))
    .toEqual(['Pinot Grigio', 'Carignan', 'Vermentino', 'Blaufränkisch', 'Mencía', 'Pinot Meunier', 'Chenin Blanc', 'Sauvignon Blanc', 'Grenache Blanc']);
});

test('white Burgundy is not taken for Chablis or Chardonnay, and a list deep in it with no Chablis is a stronger opening', async ({ page }) => {
  await page.goto('http://localhost:4173/agency/?agency=alliance'); await page.waitForSelector('[data-testid=seller-root]');
  const lead = (name, grapes, basis) => page.evaluate(([name, grapes, basis]) => SellerMatch.shape({ producer: 'Domaine X', name, type: 'white', region: 'Burgundy', country: 'France', grapes, grapes_basis: basis }).lead, [name, grapes, basis]);
  // A plain Bourgogne Blanc may be Pinot Blanc: a guessed grape is dropped. A village, or a grape printed, is kept.
  expect(await lead('Bourgogne Blanc', ['Chardonnay'], 'typical')).toBeNull();
  expect(await lead('Meursault', ['Chardonnay'], 'typical')).toBe('Chardonnay');
  expect(await lead('Bourgogne Chardonnay', ['Chardonnay'], 'typical')).toBe('Chardonnay');
  expect(await lead('Bourgogne Aligoté', ['Aligoté'], 'label')).toBe('Aligoté');
  const fr = (id, name, type, region, grapes, bottle) => ({ id, producer: 'Domaine ' + id, name, vintage: 2021, type, region, country: 'France', grapes, section: type === 'red' ? 'Red' : 'White', bottle });
  const chablis = (whites) => { const p = PROSPECT(); p.id = 'p-burg-' + whites.length;
    p.venue = { ...p.venue, name: 'Burgundy Bistro', city: 'London', country: 'GB', currency: { sym: '£', code: 'GBP' } };
    p.wines = whites; p.analysis.styles = Object.fromEntries(whites.map((w) => [w.id, { body: 3, acid: 4, tannin: 0, sweet: 1 }]));
    return page.evaluate((p) => { SellerProspect.put(p); return SellerMatch.openings().find((o) => o.k === 'call:chablis'); }, p); };
  const one = await chablis([fr('a', 'Meursault', 'white', 'Burgundy', ['Chardonnay'], '£95'), fr('b', 'Sancerre', 'white', 'Loire', ['Sauvignon Blanc'], '£55')]);
  const four = await chablis(['Meursault', 'Puligny-Montrachet', 'Saint-Aubin', 'Bourgogne Blanc'].map((n, k) => fr('w' + k, n, 'white', 'Burgundy', ['Chardonnay'], '£' + (60 + k * 20))));
  expect(one.pts).toBe(18);
  expect(four.pts).toBeGreaterThan(one.pts);
  expect(four.fact).toMatch(/4 white Burgundies \(Meursault, Puligny-Montrachet, Saint-Aubin and 1 more\)/);
  expect(four.fact).not.toMatch(/Chardonnay/);
});

test('the place table: every catalogue wine has a place, a separate appellation keeps its name, and a wide area is never an opening', async ({ page }) => {
  test.setTimeout(120000); // reads all three catalogues, about 1,600 wines
  for (const a of ['awsm', 'charton', 'alliance']) {
    await page.goto(`http://localhost:4173/agency/?agency=${a}`); await page.waitForSelector('[data-testid=seller-root]');
    // Every wine resolves to a guide region, a region in the table, or an area the table knows is wide.
    const loose = await page.evaluate(() => SellerCatalogue.wines().filter((i) => { const r = SellerMatch.shape(i).region; return !(KNOWLEDGE.regions[r] || SellerMatch.places().R[r] || SellerMatch.vague(r, i.country)); }).map((i) => i.name));
    expect(loose, a).toEqual([]);
  }
  const read = (rows) => page.evaluate((rows) => rows.map(([name, region, country, appellation, sub, cspc]) => SellerMatch.shape({ name, type: 'red', region, country, appellation, sub, cspc, grapes: [] }).region), rows);
  const r = await read([
    ['Montsant Negre', 'Catalunya', 'Spain'],                       // a DO of its own, not Priorat
    ['Nemea Grande Reserve', 'Peloponnese', 'Greece'],               // the appellation in the name beats the wide area
    ['Fino', 'Andalucía', 'Spain', 'Jerez', 'Jerez', 'x1'],          // a catalogue appellation that is a known place stays
    ['Reserva', 'Navarra', 'Spain', 'Rioja', '', 'x2'],
    ['Malbec', 'South West France', 'France', 'Cahors', '', 'x3'],
    ['Shiraz', 'South Australia', 'Australia', '', 'Adelaide Hills'],
    ['Mencía', 'Castilla y León', 'Spain', '', 'Bierzo'],
    ['Tinto', 'Dâo E Lafôes', 'Portugal'],
    ['Pinot Noir', 'Valle Central', 'Chile'],
  ]);
  expect(r).toEqual(['Montsant', 'Nemea', 'Jerez', 'Rioja', 'South West France', 'Adelaide Hills', 'Bierzo', 'Dão', 'Central Valley']);
  // Places real lists printed (Dec 2026): a separate place the guide folds into a neighbour keeps its name, typos and
  // abbreviations land, and a Chablis under its Burgundy heading is still Chablis.
  const r2 = await read([
    ['Pinot Noir', 'Prince Edward County, Ontario', 'Canada'], ['Riesling', 'Kamptal', 'Austria'], ['Garnatxa', 'Terra Alta, Catalunya', 'Spain'],
    ['Shiraz', 'Borossa Valley', 'Australia'], ['Mencía', 'Riberia Sacra', 'Spain'], ['Grand Cru', 'Bonnes Mares', 'France'], ['Gamay', 'VdF', 'France'],
    ['Chablis 1er Cru', 'Chablis, Burgundy', 'France'], ['Cabernet', 'Mount Veeder', 'United States'], ['Pinot Noir', 'Applegate Valley Oregon', 'USA'],
  ]);
  expect(r2).toEqual(['Prince Edward County', 'Kamptal', 'Terra Alta', 'Barossa Valley', 'Ribeira Sacra', 'Burgundy', 'France', 'Chablis', 'Napa Valley', 'Southern Oregon']);
  // A sake (its "grapes" are rice) or a cider the reader filed among the wines is not a wine.
  const kept = await page.evaluate(() => SellerProspect.grapeWines({ wines: [
    { id: 'a', name: 'Junmai Daiginjo', type: 'white', grapes: ['Yamada Nishiki'] }, { id: 'b', name: 'Dry Cider', type: 'sparkling', grapes: ['Apple'] },
    { id: 'c', name: 'Koshu', type: 'white', country: 'Japan', grapes: ['Koshu'] }, { id: 'd', name: 'Chablis', type: 'white', grapes: ['Chardonnay'] },
    { id: 'e', name: 'Cava NV', type: 'sparkling', section: 'SPARKLING / CIDER', grapes: ['Xarel-lo'] }] }).map((w) => w.id));
  expect(kept).toEqual(['c', 'd', 'e']); // the section never decides: Fat Rabbit's Cava sits under "SPARKLING / CIDER"
  expect(await page.evaluate(() => ['Central Valley', 'South Australia', 'Castilla-La Mancha', 'Delle Venezie'].every((w) => SellerMatch.vague(w, '')))).toBe(true);
  expect(await page.evaluate(() => ['Viura', 'Macabeu', 'Xarel-lo', 'Gouveio', 'Zibibbo', 'Silvaner', 'Cinsaut', 'Durif'].map((g) => WineDNA.grape(g))))
    .toEqual(['Macabeo', 'Macabeo', 'Xarel·lo', 'Godello', 'Muscat', 'Sylvaner', 'Cinsault', 'Petite Sirah']);
});

test('a bottle on their list is matched to ours of the same colour and the nearest name, never the first that shares its words', async ({ page }) => {
  await page.goto('http://localhost:4173/agency/?agency=charton'); await page.waitForSelector('[data-testid=seller-root]');
  const p = PROSPECT(); p.id = 'p-rhone-1';
  p.wines.push({ id: 'w-beaucastel-cdp', producer: 'Château de Beaucastel', name: 'Châteauneuf-du-Pape', vintage: 2022, type: 'red', region: 'Rhône', country: 'France', grapes: ['Grenache'], section: 'Red', bottle: '$250' });
  p.analysis.styles['w-beaucastel-cdp'] = { body: 4, acid: 3, tannin: 4, sweet: 1 };
  const hit = await page.evaluate((p) => { SellerProspect.put(p); const o = SellerMatch.ours().find((x) => x.wine.id === 'w-beaucastel-cdp'), whites = SellerCatalogue.wines().filter((i) => /Beaucastel/.test(i.producer) && /Roussanne/.test(i.name)).length; return o && { type: o.item.type, name: o.item.name, vintage: o.item.vintage, whites }; }, p);
  // The house's old-vine white is also a Châteauneuf-du-Pape, and is in this catalogue: the red on their list is our red, the current release.
  expect(hit.whites).toBeGreaterThan(0); expect(hit.type).toBe('red'); expect(hit.name).toMatch(/Rouge/); expect(hit.vintage).toBeNull();
});

test('one workspace, two agencies: the switch changes the logo and the catalogue, and each keeps its own brief', async ({ page }) => {
  const errors = await open(page, { width: 1280, height: 900 });
  const state = () => page.evaluate(() => ({ agency: SellerMatch.brief().agency.name, n: SellerCatalogue.items().length, ids: SellerCatalogue.items().slice(0, 3).map((i) => i.id),
    logo: document.querySelector('[data-testid=seller-agency] img').getAttribute('src'), written: SellerMatch.brief().shortlist.filter((f) => SellerMatch.writtenFor(f)).length }));
  const a = await state();
  expect(a.agency).toBe('Authentic Wines & Spirits'); expect(a.n).toBe(110); expect(a.written).toBeGreaterThan(0);
  await page.click('[data-testid=seller-agency-switch]');
  await expect(page.locator('[data-testid=seller-agency-pick]')).toHaveCount(3);
  await Promise.all([page.waitForNavigation(), page.click('[data-testid=seller-agency-pick][data-id=charton]')]);
  await page.waitForSelector('[data-testid=seller-brief]');
  const c = await state();
  expect(c.agency).toBe('Charton Hobbs'); expect(c.n).toBe(271); expect(c.logo).toContain('charton-hobbs.svg');
  expect(c.ids.every((id) => id.startsWith('c-'))).toBe(true);
  // Nothing from one agency's catalogue is in the other's, and Authentic's written brief never shows beside these bottles.
  expect(c.written).toBe(0);
  const mixed = await page.evaluate(() => { const a = SellerAgency.file('awsm').items.map((i) => i.cspc), c = new Set(SellerAgency.file('charton').items.map((i) => i.cspc)); return a.filter((x) => c.has(x)).length; });
  expect(mixed).toBe(0);
  // A shared surname is not a shared house: Domaines Perrin is not the Domaine Roger Perrin on this list.
  expect(await page.evaluate(() => SellerMatch.brief().ours.length)).toBe(0);
  // A shortlist change and a brief made here are this agency's: the other's are as they were.
  await page.evaluate(() => { const f = SellerMatch.shortlist()[0]; SellerMatch.setShort(f.item.id, false); });
  expect(await page.evaluate(() => SellerMatch.dropped().length)).toBe(1);
  await page.reload(); await page.waitForSelector('[data-testid=seller-brief]');
  expect((await state()).agency).toBe('Charton Hobbs'); // the choice is kept on the device
  await page.goto('http://localhost:4173/agency/?agency=awsm'); await page.waitForSelector('[data-testid=seller-brief]');
  const back = await state();
  expect(back.agency).toBe('Authentic Wines & Spirits'); expect(back.written).toBe(a.written);
  expect(await page.evaluate(() => SellerMatch.dropped().length)).toBe(0);
  expect(errors).toEqual([]);
});

test('a third agency from a UK price list: its own market and prices, its case rates as the breaks, and stock nobody has given counts for nothing', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('http://localhost:4173/agency/?agency=alliance'); await page.waitForSelector('[data-testid=seller-brief]');
  const r = await page.evaluate(() => { const items = SellerCatalogue.items(), i = items.find((x) => x.breaks && x.breaks.length), f = SellerMatch.brief().shortlist;
    return { name: SellerMatch.brief().agency.name, n: items.length, market: SellerMarket.key(), sample: SellerPrices.sample(), tiers: SellerPrices.on(),
      price: i.price, breaks: SellerPrices.breaks(i), supply: SellerCatalogue.supply(i), unknown: items.every((x) => x.stock && x.stock.unknown),
      logo: document.querySelector('[data-testid=seller-agency] img').getAttribute('src'), minus: f.flatMap((x) => (x.minus || []).map((m) => m.t || m.label || m.line || JSON.stringify(m))) }; });
  expect(r.name).toBe('Alliance Wine'); expect(r.n).toBeGreaterThan(1000); expect(r.market).toBe('uk'); expect(r.logo).toContain('alliance.svg');
  // The price list's own tier, never the sample tiers, and its two case rates are the volume breaks, cheaper as the order grows.
  expect(r.tiers).toBe(true); expect(r.sample).toBe(false);
  expect(r.breaks.map((b) => b.label)).toEqual(['30 to 55 cases on an order', '56 cases or more on an order']);
  expect(r.breaks[0].price).toBeLessThanOrEqual(r.price); expect(r.breaks[1].price).toBeLessThanOrEqual(r.breaks[0].price);
  // A price list gives no stock: every bottle says so, and nothing is held against a fit for it.
  expect(r.unknown).toBe(true); expect(r.supply.k).toBe('unknown'); expect(r.supply.line).toBe('Stock to confirm');
  expect(r.minus.join(' | ')).not.toMatch(/stock|case left|cases left/i);
});

test('spirits show once each and go in a cocktail only as the same kind of thing', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('http://localhost:4173/agency/?agency=charton'); await page.waitForSelector('[data-testid=seller-brief]');
  const r = await page.evaluate(() => ({ rows: SellerBar.rows().map((x) => ({ name: x.name, kind: x.kind, fact: x.fact, price: x.item.price })), lines: SellerMatch.backBarLines(), items: SellerCatalogue.items() }));
  // One row per spirit however many sizes it comes in, and nothing with no price or sold duty free only.
  expect(new Set(r.rows.map((x) => x.name)).size).toBe(r.rows.length);
  expect(r.items.every((i) => i.price > 0 && i.listing !== 'Dfree')).toBe(true);
  // A passion-fruit liqueur or a maple cream is never offered for a Margarita's orange liqueur, nor an expensive bottle to mix.
  const flat = r.lines.flatMap((g) => g.items.map((i) => g.category + ' ' + i.producer + ' ' + i.name));
  expect(flat.join(' | ')).not.toMatch(/Aliz|Maple|Limoncello|Maraschino|Amaretto|Volcan/);
  expect(r.lines.every((g) => g.category !== 'liqueur' && g.items.length <= 3 && g.items.every((i) => i.price * 750 / i.ml <= 80))).toBe(true);
  // A bottle of ours the menu already names in a cocktail is said to be theirs already, and no row claims a place it can't name.
  const bitter = r.rows.find((x) => /Bitter Bianco/.test(x.name)); expect(bitter.kind).toBe('ours'); expect(bitter.fact).toContain('made with it');
  expect(r.rows.filter((x) => x.kind === 'other').every((x) => !x.fact)).toBe(true);
  await expect(page.getByTestId('seller-bar-line').first()).toBeVisible();
});

test('on a phone the agency switch is in the Prospects menu', async ({ page }) => {
  await open(page, { width: 390, height: 844 });
  await page.click('[data-testid=seller-prospects]');
  // Folded to one line, so the prospects under it are on the screen; it opens to the choices.
  await expect(page.getByTestId('seller-agency-fold')).toContainText('Authentic'); await expect(page.locator('[data-testid=seller-agency-pick]')).toHaveCount(0);
  await expect(page.locator('[data-testid=seller-prospect-row]').first()).toBeInViewport();
  await page.getByTestId('seller-agency-fold').click();
  await expect(page.locator('[data-testid=seller-agency-rows] [data-testid=seller-agency-pick]')).toHaveCount(3);
  // The menu scrolls inside the screen however long it gets.
  expect(await page.getByTestId('seller-prospects-menu').evaluate((e) => getComputedStyle(e).overflowY === 'auto' && e.getBoundingClientRect().bottom <= innerHeight)).toBe(true);
});

test("Martin's first notes: no past-their-best opening, the general list can be left out, and what they carry of ours is its own section", async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('http://localhost:4173/agency/'); await page.waitForSelector('[data-testid=seller-brief]');
  // A bottle past its window is never an opening or a reason for a fit.
  const r = await page.evaluate(() => ({ kinds: [...new Set(SellerMatch.openings().map((o) => o.kind))], reasons: SellerMatch.all().flatMap((f) => f.reasons.map((x) => x.text)).filter((t) => /past (its|their) (best|peak)/i.test(t)).length }));
  expect(r.kinds).not.toContain('window'); expect(r.reasons).toBe(0);
  // Already carrying: its own section at the head of the Brief, a card a bottle with their price, ours and the multiple.
  const ours = page.getByTestId('seller-ours'); await expect(ours).toContainText('already carries'); await expect(ours.getByTestId('seller-carry-item').first()).toContainText('Their multiple');
  const n = await page.evaluate(() => SellerMatch.brief().ours.length + SellerBar.carried().length); await expect(ours.getByTestId('seller-carry-item')).toHaveCount(n);
  const top = await ours.boundingBox(), lead = await page.getByTestId('seller-lead').boundingBox(); expect(top.y).toBeLessThan(lead.y);
  // The general list: in by default; left out, none of its wines is on the shortlist or answers an opening, spirits stay, and it comes back.
  const before = await page.evaluate(() => { const R = SellerMatch.retail(); return { n: R.n, out: R.out, codes: R.shelf, ruled: SellerMatch.all().filter((f) => f.out).length, spirits: SellerBar.rows().length }; });
  expect(before.n).toBeGreaterThan(0); expect(before.out).toBe(false); await expect(page.getByTestId('seller-retail-in')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('seller-retail-out').click(); await expect(page.getByTestId('seller-retail-out')).toHaveAttribute('aria-pressed', 'true');
  const after = await page.evaluate((codes) => ({ short: SellerMatch.shortlist().filter((f) => codes.includes(f.item.listing)).length, answers: SellerMatch.answered().flatMap((o) => o.wines).filter((f) => codes.includes(f.item.listing)).length,
    why: (SellerMatch.all().find((f) => f.item.kind === 'wine' && codes.includes(f.item.listing) && /left out/.test(f.out || '')) || {}).out, ruled: SellerMatch.all().filter((f) => f.out).length, spirits: SellerBar.rows().length }), before.codes);
  expect(after.short).toBe(0); expect(after.answers).toBe(0); expect(after.why).toMatch(/LCBO shelves, left out for this visit/); expect(after.ruled).toBeGreaterThan(before.ruled); expect(after.spirits).toBe(before.spirits);
  await page.getByTestId('seller-tab-shortlist').click(); await expect(page.getByTestId('seller-retail-out')).toHaveAttribute('aria-pressed', 'true'); await page.getByTestId('seller-retail-in').click();
  expect(await page.evaluate(() => SellerMatch.all().filter((f) => f.out).length)).toBe(before.ruled);
  // Another market has no such list, so no switch.
  expect(await page.evaluate(() => { window.VINTEREST_MARKET = 'uk'; return SellerMarket.retail(); })).toBeNull();
  expect(errors).toEqual([]);
});

test('fit 2.0: six weighed components, swaps instead of penalties, and a producer the agency can reposition', async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**chgwebmedia**', (r) => r.abort()); await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:4173/agency/'); await page.waitForSelector('[data-testid=seller-brief]');
  const r = await page.evaluate(() => { const keys = () => Object.keys(localStorage).filter((k) => k.startsWith('vagency_')).sort().join(), before = keys(), was = JSON.stringify(SellerMatch.all().map((f) => [f.item.id, f.score]));
    const v1 = SellerMatch.all().some((f) => f.v2);
    SellerMatch.GLASS_FIRST = true; SellerMatch._tell(); const all = SellerMatch.all().filter((f) => !f.out), again = JSON.stringify(SellerMatch.all().map((f) => [f.item.id, f.score]));
    SellerMatch._all = null; const twice = JSON.stringify(SellerMatch.all().map((f) => [f.item.id, f.score])) === again;
    const W = SellerFit.WEIGHTS, swap = all.find((f) => f.fills.some((o) => o.swap && o.kind === 'swap')), f0 = SellerMatch.shortlist()[0], p0 = SellerPosition.of(f0.item);
    const out = { v1, before, twice, weights: Object.values(W).every((w) => w.length === 6 && w.reduce((a, b) => a + b, 0) === 100), modern: W.modern.join(),
      parts: all.every((f) => f.v2 && f.parts.length === 6 && f.parts.every((p) => p.pts >= 0 && p.pts <= p.max) && f.parts.reduce((a, p) => a + p.max, 0) === 100),
      sums: all.every((f) => f.list === Math.max(0, Math.min(99, f.parts.reduce((a, p) => a + p.pts, 0) + f.minus.reduce((a, l) => a + l.pts, 0))) && f.score === Math.max(f.list, f.btg ? f.btg.score : 0)),
      noPenalty: all.every((f) => !f.reasons.some((x) => /Doubles up|Crowded price|already listed/.test(x.text))), swap: swap ? swap.reasons.find((x) => /^A swap for/.test(x.text)).pts : 0,
      chance: all.every((f) => !f.reasons.some((x) => /chance|likel|probab/i.test(x.text))), leads: all.filter((f) => f.score >= SellerMatch.LEAD).length, shows: all.filter((f) => f.score >= SellerMatch.SHOW).length, n: all.length,
      short: SellerMatch.shortlist().length, id: f0.item.id, producer: f0.item.producer, score: f0.score, by: p0.by, label: p0.label, to: p0.at >= 2 ? 'volume' : 'icon', same: keys() === before };
    // The kind of restaurant moves the weights, and so the score.
    SellerDNA.setKind('fine'); const fine = SellerMatch.all().find((f) => f.item.id === f0.item.id); out.fine = [fine.kind.id, fine.parts.map((p) => p.max).join()]; SellerDNA.clearKind();
    out.back = SellerMatch.all().find((f) => f.item.id === f0.item.id).score === f0.score; return { ...out, was }; });
  expect(r.v1).toBe(false); expect(r.twice).toBe(true); expect(r.weights).toBe(true); expect(r.modern).toBe('30,25,20,10,10,5'); expect(r.parts).toBe(true); expect(r.sums).toBe(true);
  expect(r.noPenalty).toBe(true); expect(r.swap).toBeGreaterThan(8); expect(r.chance).toBe(true); expect(r.leads).toBeGreaterThan(0); expect(r.leads).toBeLessThan(r.n / 4); expect(r.shows).toBeLessThan(r.n * 0.7);
  expect(r.short).toBeGreaterThanOrEqual(3); expect(r.by).not.toBe('agency'); expect(r.same).toBe(true); expect(r.fine).toEqual(['fine', '33,15,20,10,17,5']); expect(r.back).toBe(true);
  // The ledger on the wine card: six rows at a glance, a row's lines one tap away, and the producer's position to correct.
  await page.locator('[data-testid=seller-tab-shortlist]').click(); await page.locator('[data-testid=seller-bottle-name]').first().click();
  const card = page.locator(`[data-testid=seller-card][data-id="${r.id}"]`); await expect(card.locator('[data-testid=seller-parts] [data-testid=seller-part]')).toHaveCount(6); await expect(card.locator('[data-testid=seller-reason]')).toHaveCount(0);
  await card.locator('[data-testid=seller-part][data-part=align] button').click(); expect(await card.locator('[data-testid=seller-reason]').count()).toBeGreaterThan(1);
  await expect(card.locator('[data-testid=seller-position-now]')).toHaveText(r.label); await card.locator('[data-testid=seller-position-change]').click(); await card.locator('[data-testid=seller-position-' + r.to + ']').click();
  await expect(card.locator('[data-testid=seller-position-now]')).toHaveText(r.to === 'volume' ? 'Big brand' : 'Icon');
  const after = await page.evaluate((id) => { const f = SellerMatch.all().find((x) => x.item.id === id); return { score: f.score, by: f.position.by, key: !!localStorage.getItem('vagency_positions_v1'), others: SellerMatch.all().filter((x) => !x.out && x.item.producer === f.item.producer).every((x) => x.position.by === 'agency') }; }, r.id);
  expect(after.score).not.toBe(r.score); expect(after.by).toBe('agency'); expect(after.key).toBe(true); expect(after.others).toBe(true);
  await card.locator('[data-testid=seller-position-undo]').click(); await expect(card.locator('[data-testid=seller-position-now]')).toHaveText(r.label);
  expect(await page.evaluate((id) => SellerMatch.all().find((x) => x.item.id === id).score, r.id)).toBe(r.score);
  // The sample keeps the earlier scoring once the switch is off.
  expect(await page.evaluate(() => { SellerMatch.GLASS_FIRST = null; SellerMatch._tell(); return JSON.stringify(SellerMatch.all().map((f) => [f.item.id, f.score])); })).toBe(r.was);
  expect(errors).toEqual([]);
});

test('by the glass first: a bottle that can be poured by the glass leads, and a gap at the top of the list counts for little', async ({ page }) => {
  await page.route('**chgwebmedia**', (r) => r.abort()); await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:4173/agency/?agency=charton'); await page.waitForSelector('[data-testid=seller-brief]');
  const r = await page.evaluate(() => { const was = SellerMatch.all().map((f) => [f.item.id, f.score]);
    SellerMatch.GLASS_FIRST = true; SellerMatch._all = null; const all = SellerMatch.all().filter((f) => !f.out), gl = SellerMatch.list().filter(TeamData.byGlass).map((w) => SellerMatch._m(w.glass)), gmax = Math.max(...gl);
    const sweet = (f) => ['sweet', 'fortified'].includes(f.shape.kind), glassy = (f) => f.fills.some((o) => o.kind === 'glass');
    const out = { on: SellerMatch.glassFirst(), leads: all.filter((f) => f.score >= SellerMatch.LEAD).map((f) => glassy(f) || sweet(f)), pours: all.filter((f) => f.fills.some((o) => o.pour)).map((f) => f.landing.glass <= gmax),
      top: all.filter((f) => f.reasons.some((x) => /nine in ten/.test(x.text))).length, sums: all.every((f) => f.list === Math.max(0, Math.min(99, f.parts.reduce((a, x) => a + x.pts, 0) + f.minus.reduce((a, x) => a + x.pts, 0)))),
      // By the glass is its own score: eight parts that add to 100, weighed by the glass program's own strategy; a sweet pour or a size other than a bottle has none, and what the shortlist goes by is the better of the two.
      B: SellerDNA.btg(), bw: Object.values(SellerFit.BTG_WEIGHTS).every((w) => w.length === 8 && w.reduce((a, b) => a + b, 0) === 100), bal: SellerFit.BTG_WEIGHTS.balanced.join(),
      eight: all.filter((f) => f.btg).every((f) => f.btg.parts.length === 8 && f.btg.parts.reduce((a, p) => a + p.max, 0) === 100 && f.btg.parts.every((p) => p.pts >= 0 && p.pts <= p.max) && f.btg.score === Math.max(0, Math.min(99, f.btg.parts.reduce((a, p) => a + p.pts, 0) + f.btg.minus.reduce((a, p) => a + p.pts, 0)))),
      some: all.filter((f) => f.btg).length, none: all.filter((f) => sweet(f) || f.item.ml !== 750).every((f) => !f.btg), best: all.every((f) => f.score === Math.max(f.list, f.btg ? f.btg.score : 0)),
      noGlassInList: all.every((f) => !f.parts.some((p) => p.lines.some((l) => /a glass|by the glass/i.test(l.text))) || sweet(f)), swapUp: all.filter((f) => f.btg && f.btg.replaces).every((f) => f.btg.parts.find((p) => p.id === 'place').pts >= f.btg.parts.find((p) => p.id === 'place').max * 0.5),
      sumsOk: all.filter((f) => f.btg).every((f) => { const x = f.btg.sums; return Math.abs(x.profit - (x.glass - x.cost / x.glasses)) < 0.01 && Math.abs(x.bottle - x.profit * x.glasses) < 0.01; }) };
    // The rep's own word on the glass program replaces the blend, and moves the glass weights alone.
    { const f = all.find((x) => x.btg), was8 = f.btg.parts.map((p) => p.max).join(), was6 = f.parts.map((p) => p.max).join(); SellerDNA.setBtg('premium'); const g = SellerMatch.all().find((x) => x.item.id === f.item.id);
      out.picked = [SellerDNA.btg().by, SellerDNA.btg().mix.join(), g.btg.parts.map((p) => p.max).join(), g.parts.map((p) => p.max).join() === was6]; SellerDNA.setBtg(null); out.unpicked = SellerMatch.all().find((x) => x.item.id === f.item.id).btg.parts.map((p) => p.max).join() === was8; }
    SellerMatch.GLASS_FIRST = null; SellerMatch._all = null; out.off = SellerMatch.glassFirst(); out.back = JSON.stringify(SellerMatch.all().map((f) => [f.item.id, f.score])) === JSON.stringify(was); return out; });
  expect(r.on).toBe(true); expect(r.leads.length).toBeGreaterThan(0); expect(r.pours.length).toBeGreaterThan(0); expect(r.pours.every(Boolean)).toBe(true);
  expect(r.top).toBeGreaterThan(0); expect(r.sums).toBe(true);
  expect(r.bw).toBe(true); expect(r.bal).toBe('25,20,15,15,10,5,5,5'); expect(r.some).toBeGreaterThan(0); expect(r.eight).toBe(true); expect(r.none).toBe(true); expect(r.best).toBe(true); expect(r.noGlassInList).toBe(true); expect(r.swapUp).toBe(true); expect(r.sumsOk).toBe(true);
  expect(Math.abs(r.B.mix.reduce((a, b) => a + b, 0) - 1)).toBeLessThan(1e-9); expect(r.B.by).toBe('figures'); expect(r.B.purposes.reduce((a, p) => a + p.n, 0)).toBe(r.B.n);
  expect(r.picked).toEqual(['rep', '0,0,0,0,1', '15,30,15,10,5,2,13,10', true]); expect(r.unpicked).toBe(true);
  // The sample keeps the earlier scoring until its written brief is redone.
  expect(r.off).toBe(false); expect(r.back).toBe(true);
});

test("the story: Vinny writes a wine's house, year, place and selling points once, and a piece that hedges or claims a score is never shown", async ({ page }) => {
  await open(page, { width: 1280, height: 900 });
  await page.evaluate(() => { window.__sent = []; window.claude = { complete: (o) => { window.__sent.push({ purpose: o.purpose, text: o.messages[0].content });
    return Promise.resolve(JSON.stringify({ story: 'The family has farmed these slopes for five generations, and the youngest now makes the wine.', vintage: 'A warm, dry season gave small berries and ripe tannins across the region.',
      place: 'The vineyard reportedly sits on old river gravel, which is said to drain fast.', making: 'It scored 95 points after eighteen months in French oak.',
      sell: ['It comes from a single hillside farmed by one family.', 'It won a gold medal last year.', 'The oak is old, so the fruit leads.'], ask: { q: 'Is it filtered?', a: 'It is bottled without filtration, so a little sediment is normal.' } })); } }; });
  await page.getByTestId('seller-next-practise').click(); await page.getByTestId('seller-learn-start').first().click();
  await expect(page.getByTestId('seller-story')).toBeVisible(); await expect(page.getByTestId('seller-story-text')).toHaveCount(0);
  await page.getByTestId('seller-story-write').click(); await expect(page.getByTestId('seller-story-text')).toBeVisible();
  await expect(page.getByTestId('seller-story-story')).toContainText('five generations'); await expect(page.getByTestId('seller-story-ask')).toContainText('Is it filtered?');
  // A hedged piece, a score and an award are dropped whole.
  await expect(page.getByTestId('seller-story-place')).toHaveCount(0); await expect(page.getByTestId('seller-story-making')).toHaveCount(0); await expect(page.getByTestId('seller-story-sell')).toHaveCount(2);
  await expect(page.getByTestId('seller-story-text')).not.toContainText(/points|medal|reportedly/);
  const sent = await page.evaluate(() => window.__sent); expect(sent.map((s) => s.purpose)).toEqual(['seller_story']); expect(sent[0].text).toContain('Never state a critic'); expect(sent[0].text).not.toMatch(/\{\{/);
  // A wine with no year gets no season; kept on the device, so going back in asks nothing more.
  expect(await page.evaluate(() => { const i = SellerCatalogue.wines().find((w) => !w.vintage) || { id: 'x', vintage: null }; return !!(SellerStory.clean({ vintage: 'A warm, dry season gave small berries and ripe tannins.' }, i) || {}).vintage; })).toBe(false);
  await page.reload(); await page.waitForSelector('[data-testid=seller-brief]'); await page.evaluate(() => { window.__sent = []; window.claude = { complete: () => { window.__sent.push(1); return Promise.reject(new Error('no')); } }; });
  await page.getByTestId('seller-next-practise').click(); await page.getByTestId('seller-learn-start').first().click(); await expect(page.getByTestId('seller-story-story')).toContainText('five generations');
  expect(await page.evaluate(() => window.__sent.length)).toBe(0);
});

test("the restaurant's DNA: the Brief reads how the buyer buys from the list and menu, the rep can say what kind of place it is, and Vinny's read never states money, sales or a hedge", async ({ page }) => {
  await open(page, { width: 1280, height: 900 });
  const r = await page.evaluate(() => ({ r: SellerDNA.read(), n: SellerMatch.list().length, k: SellerDNA.kind(), scores: SellerMatch.shortlist().map((f) => f.item.id + ':' + f.score).join() }));
  // Counted from the list as printed: nothing invented, and the shares add up.
  expect(r.r.n).toBe(r.n); expect(r.r.price.entry).toBeLessThanOrEqual(r.r.price.q1); expect(r.r.price.q1).toBeLessThanOrEqual(r.r.price.q3); expect(r.r.price.q3).toBeLessThanOrEqual(r.r.price.top);
  expect(r.r.colour.reduce((a, c) => a + c.n, 0)).toBe(r.n); expect(r.r.country[0].name).toBe('Italy'); expect(r.r.glass.n).toBeGreaterThan(0); expect(r.r.menu.main).toBeGreaterThan(0);
  expect(r.k.by).toBe('figures');
  await expect(page.getByTestId('seller-dna')).toContainText(`${r.n} wines`); await expect(page.getByTestId('seller-dna-kind')).toHaveAttribute('data-kind', r.k.id);
  // It opens as a summary for a quick look: four figures and where the list leans, with every count one tap away.
  await expect(page.getByTestId('seller-dna')).toHaveAttribute('data-view', 'summary'); await expect(page.getByTestId('seller-dna-lean')).toContainText('Italy');
  await expect(page.getByTestId('seller-dna-country')).toHaveCount(0); await expect(page.getByTestId('seller-dna-pick')).toHaveCount(0); await expect(page.getByTestId('seller-dna-read')).toBeVisible();
  expect(await page.evaluate(() => document.querySelector('[data-testid=seller-dna]').getBoundingClientRect().height)).toBeLessThan(470);
  await expect(page.getByTestId('seller-dna-glass')).toContainText('a glass'); await expect(page.getByTestId('seller-dna-mix')).toContainText('Red'); await expect(page.getByTestId('seller-dna-lean-region')).toBeVisible();
  await page.getByTestId('seller-dna-fold').click(); await expect(page.getByTestId('seller-dna')).toHaveAttribute('data-view', 'full');
  await expect(page.locator('[data-testid=seller-dna-pick][aria-pressed=true]')).toHaveCount(1); await expect(page.getByTestId('seller-dna-country')).toContainText('Italy');
  // The rep's own word for the place wins, and can be undone.
  await page.locator('[data-testid=seller-dna-pick][data-kind=fine]').click(); await expect(page.getByTestId('seller-dna-kind')).toHaveText('Prestige & Exclusivity'); await expect(page.getByTestId('seller-dna-by')).toContainText('Your pick');
  await page.getByTestId('seller-dna-clear').click(); await expect(page.getByTestId('seller-dna-kind')).toHaveAttribute('data-kind', r.k.id);
  // Vinny's read: one call from the list and menu; a line with an amount, a sales claim or a hedge is dropped.
  await page.evaluate(() => { window.__sent = []; window.claude = { complete: (o) => { window.__sent.push({ purpose: o.purpose, text: o.messages[0].content });
    return Promise.resolve(JSON.stringify({ kind: 'premium', philosophy: 'The list is built around Italy and France, with benchmark names beside a few smaller growers. It reads as a buyer who wants bottles guests recognise.', producers: 'They probably choose established houses first.',
      buys: ['A classic appellation from a house guests know, because most of the list is exactly that.', 'A white under $90, since that is where it is thin.', 'They sold 40 bottles of Barolo last month, so another Nebbiolo.'], avoids: ['A supermarket brand, because nothing on the list is one.'],
      line: 'A classic buyer who lists names guests already know.', yes: [{ label: 'Benchmark Italian houses.', why: 'Most of the list is exactly that' }, 'Whites under $90', { label: 'Probably more Nebbiolo', why: 'x' }, { label: 'Small French growers', why: 'They sold 40 bottles of it last month' }], no: ['Supermarket brands'] })); } }; });
  await page.getByTestId('seller-dna-read').click();
  // The full read leads with what can be taken in at a glance; his paragraphs are the longer read, one tap away.
  await expect(page.getByTestId('seller-dna-full-line')).toContainText('names guests already know'); await expect(page.getByTestId('seller-dna-full-yes')).toContainText('Benchmark Italian houses');
  await expect(page.getByTestId('seller-dna-philosophy')).toHaveCount(0); await page.getByTestId('seller-dna-long').click(); await expect(page.getByTestId('seller-dna-philosophy')).toContainText('benchmark names');
  // A read kept from before the short labels still shows as labels: the lead clause, and its because as the why.
  expect(await page.evaluate(() => SellerDNA.tags({ buys: ['Grower Champagne fits well, because Tarlant is on the list.'] }, 'yes'))).toEqual([{ t: 'Grower Champagne', why: 'Tarlant is on the list' }]);
  await expect(page.getByTestId('seller-dna-buys')).toContainText('classic appellation'); await expect(page.getByTestId('seller-dna-buys')).not.toContainText('$90'); await expect(page.getByTestId('seller-dna-buys')).not.toContainText('40 bottles');
  await expect(page.getByTestId('seller-dna-producers')).toHaveCount(0); await expect(page.getByTestId('seller-dna-avoids')).toContainText('supermarket');
  // His word for the place is taken over the figures', and the rep's over his.
  await expect(page.getByTestId('seller-dna-kind')).toHaveAttribute('data-kind', 'premium'); await expect(page.getByTestId('seller-dna-by')).toContainText('Vinny');
  const sent = await page.evaluate(() => window.__sent); expect(sent.map((s) => s.purpose)).toEqual(['seller_dna']); expect(sent[0].text).toContain('Never state a price'); expect(sent[0].text).not.toMatch(/\{\{/);
  // Nothing here moves a fit score yet.
  expect(await page.evaluate(() => SellerMatch.shortlist().map((f) => f.item.id + ':' + f.score).join())).toBe(r.scores);
  // Back in the summary, his read is one sentence and short tags; a tag with a figure or a hedge is dropped.
  await page.getByTestId('seller-dna-fold').click(); await expect(page.getByTestId('seller-dna-line')).toHaveText('A classic buyer who lists names guests already know.');
  await expect(page.getByTestId('seller-dna-yes')).toContainText('Benchmark Italian houses'); await expect(page.getByTestId('seller-dna-yes')).toContainText('Small French growers');
  await expect(page.getByTestId('seller-dna-yes')).toContainText('Most of the list is exactly that'); await expect(page.getByTestId('seller-dna-yes')).not.toContainText('40 bottles');
  await expect(page.getByTestId('seller-dna-yes')).not.toContainText('$90'); await expect(page.getByTestId('seller-dna-yes')).not.toContainText('Probably'); await expect(page.getByTestId('seller-dna-no')).toContainText('Supermarket brands');
  await expect(page.getByTestId('seller-dna-philosophy')).toHaveCount(0); await expect(page.getByTestId('seller-dna-read')).toHaveCount(0);
  // A read kept before the summary existed shows its first sentence.
  expect(await page.evaluate(() => SellerDNA.line({ philosophy: 'They buy the classics. Nothing else gets in.' }))).toBe('They buy the classics.');
  // On a phone it is on the Meeting screen as the same summary, the full read one tap away, with nothing wider than the screen.
  // A phone opens on its own short summary even when a larger screen was left on the full read: a line a fact, the tags without their reasons.
  await page.evaluate(() => SellerDNA.setView('full'));
  await page.setViewportSize({ width: 390, height: 844 }); await page.reload(); await page.waitForSelector('[data-testid=seller-meeting]');
  await expect(page.getByTestId('seller-dna')).toHaveAttribute('data-view', 'summary');
  expect((await page.getByTestId('seller-dna').boundingBox()).height).toBeLessThan(660);
  await expect(page.getByTestId('seller-dna-glass')).toContainText('pours'); await expect(page.getByTestId('seller-dna-lean-country')).toContainText('Italy');
  await expect(page.getByTestId('seller-dna-yes')).not.toContainText('Most of the list'); await expect(page.getByTestId('seller-dna-philosophy')).toHaveCount(0);
  await expect(page.getByTestId('seller-dna-size')).toContainText(`${r.n} wines`); await expect(page.getByTestId('seller-dna-yes')).toContainText('Benchmark'); await expect(page.getByTestId('seller-dna-country')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('[data-testid=seller-dna] *')].every((e) => e.getBoundingClientRect().right <= innerWidth + 1))).toBe(true);
  await page.getByTestId('seller-dna-more').click(); await expect(page.getByTestId('seller-dna-country')).toContainText('Italy'); await expect(page.getByTestId('seller-dna-philosophy')).toHaveCount(0); await page.getByTestId('seller-dna-long').click(); await expect(page.getByTestId('seller-dna-philosophy')).toContainText('benchmark names');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('[data-testid=seller-dna] *')].every((e) => e.getBoundingClientRect().right <= innerWidth + 1))).toBe(true);
});

test("Vinny says when something the rep waited for is done: a notice pops up, goes by itself or is dismissed, and stays in the chat", async ({ page }) => {
  const errors = await open(page, { width: 1440, height: 900 });
  await expect(page.getByTestId('seller-notice')).toHaveCount(0);
  // A process that finishes says so itself: Vinny's read of the list, here answered at once.
  await page.evaluate(() => { SellerNotice.MS = 1500;
    window.claude = { complete: async () => JSON.stringify({ line: 'A list built on growers.', philosophy: 'They buy from growers.', producers: 'Small estates.', yes: [{ t: 'Grower Champagne', why: 'fits the list' }], no: [{ t: 'Big brands', why: 'none on the list' }] }) };
    return SellerDNA.write().catch(() => null); });
  const first = page.getByTestId('seller-notice').first();
  await expect(first).toBeVisible(); await expect(first).toContainText('Vinny');
  const text = await first.getByTestId('seller-notice-text').innerText(); expect(text.length).toBeGreaterThan(10);
  // It sits clear of the Ask Vinny button, bottom right.
  const nb = await first.boundingBox(), ab = await page.getByTestId('seller-ask-open').boundingBox();
  expect(nb.y + nb.height).toBeLessThanOrEqual(ab.y); expect(nb.x + nb.width).toBeGreaterThan(1300);
  // It goes by itself.
  await expect(page.getByTestId('seller-notice')).toHaveCount(0, { timeout: 5000 });
  // One that failed says why and stays until dismissed; a finished one can link to where the result is.
  await page.evaluate(() => { SellerNotice.MS = 60000; SellerNotice.WARN_MS = 60000; SellerNotice.briefFailed(new Error("Vinny couldn't write the brief just now. Try again in a minute."));
    SellerNotice.brief({ report: { bottles: 6, asked: 6, calls: 4 } }); });
  await expect(page.getByTestId('seller-notice')).toHaveCount(2);
  await expect(page.locator('[data-testid=seller-notice][data-warn="1"]')).toContainText("couldn't write the brief");
  await page.locator('[data-testid=seller-notice][data-warn="1"]').getByTestId('seller-notice-close').click();
  await expect(page.getByTestId('seller-notice')).toHaveCount(1);
  const done = page.getByTestId('seller-notice'); await expect(done).toContainText('The pitches for Eloise are written');
  // Nothing a notice says is a cost, a token count or a model.
  for (const n of await page.evaluate(() => SellerNotice.list().map((x) => x.text))) expect(n).not.toMatch(/\$\d|token|model|opus|sonnet|cents?\b/i);
  await done.getByTestId('seller-notice-go').click();
  await expect(page.getByTestId('seller-tab-shortlist')).toHaveAttribute('aria-selected', 'true'); await expect(page.getByTestId('seller-notice')).toHaveCount(0);
  // The chat keeps what Vinny said this visit; Clear takes it away. Nothing is written to the device for it.
  await page.getByTestId('seller-ask-open').click();
  expect(await page.getByTestId('seller-ask-said').count()).toBeGreaterThanOrEqual(2);
  await expect(page.getByTestId('seller-ask-said').last()).toContainText('The pitches for Eloise are written');
  await page.getByTestId('seller-ask-clear').click(); await expect(page.getByTestId('seller-ask-said')).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /notice/i.test(k)))).toEqual([]);
  expect(errors).toEqual([]);
  // On a phone it comes down from the top, and a link to a page the phone doesn't have isn't offered.
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForSelector('[data-testid=seller-phone-head]');
  await page.evaluate(() => { SellerNotice.catalogue('Ontario', 271); });
  const pn = page.getByTestId('seller-notice'); await expect(pn).toBeVisible(); const pb = await pn.boundingBox();
  expect(pb.y).toBeLessThan(120); expect(pb.x).toBeGreaterThanOrEqual(0); expect(pb.x + pb.width).toBeLessThanOrEqual(390);
  await expect(pn.getByTestId('seller-notice-go')).toHaveCount(0);
});

test("a catalogue region that is only the country's name is never an opening: no 'French list, no red from France'", async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const r = await page.evaluate(() => ({ a: SellerMatch.vague('France', 'France'), b: SellerMatch.vague('Sud-Est', 'France'), c: SellerMatch.vague('South Eastern Australia', 'Australia'), d: SellerMatch.vague('Italy', 'Italy'),
    e: SellerMatch.vague('Rhône Valley', 'France'), f: SellerMatch.vague('California', 'United States'),
    titles: SellerMatch.openings().filter((o) => o.kind === 'mix').map((o) => o.title) }));
  expect([r.a, r.b, r.c, r.d]).toEqual([true, true, true, true]); expect([r.e, r.f]).toEqual([false, false]);
  for (const t of r.titles) expect(t).not.toMatch(/from (France|Italy|Spain|Portugal|Sud-Est)$/);
});

test("a fit's story line carries the story itself, and a house that is only a name is not a story", async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const r = await page.evaluate(() => { SellerMatch.GLASS_FIRST = true; SellerMatch._tell();
    const fits = SellerCatalogue.wines().map((i) => SellerMatch.fit(i)).filter((f) => f && f.parts);
    const lines = fits.flatMap((f) => f.parts.flatMap((p) => p.lines).filter((l) => /^A story to tell/.test(l.text)));
    return { n: lines.length, bad: lines.filter((l) => !l.more || !l.more.length || l.more.some((x) => x.t.length < SellerMatch.STORY_MIN)).length, old: fits.flatMap((f) => f.parts.flatMap((p) => p.lines)).filter((l) => /on the sheet/.test(l.text)).length }; });
  expect(r.n).toBeGreaterThan(5); expect(r.bad).toBe(0); expect(r.old).toBe(0);
  // On the shortlist the words are simply there: under the line in How it scores, and as the pitch's own section.
  await page.getByTestId('seller-tab-shortlist').click();
  const sec = page.getByTestId('seller-sheet-story').first(); await expect(sec).toBeVisible(); expect((await sec.innerText()).length).toBeGreaterThan(60);
  await expect(page.getByTestId('seller-reason-more')).toHaveCount(0);
  // A closed part shows only its first line, so open Selling points on the first bottle whose sheet has a story.
  const part = page.getByTestId('seller-parts').first().locator('[data-part=sell]'); await expect(part).toBeVisible();
  await part.locator('button').first().click();
  const story = part.getByTestId('seller-reason-story'); await expect(story).toBeVisible(); expect((await story.innerText()).length).toBeGreaterThan(60);
  // A bottle whose sheet has no story has no such section.
  expect(await page.evaluate(() => SellerMatch.story({ house: 'Grattamacco', notes: {} }).length)).toBe(0);
});

test("what the product sheet holds reaches the rep: measured figures, serving and keeping, the producer's pairing, the classification and the logo", async ({ page }) => {
  const errors = await open(page, { width: 1440, height: 900 });
  // The sample keeps its estimates (its brief was written against them); a prospect a rep loaded gets the measures.
  const r = await page.evaluate(() => { const before = SellerCatalogue.wines().filter((i) => i.measured).length;
    SellerMatch.GLASS_FIRST = true; SellerMatch._tell();
    const ws = SellerCatalogue.wines(), m = ws.filter((i) => i.measured), sweet = m.find((i) => i.measured.sweet), acid = m.find((i) => i.measured.acid);
    const fits = ws.map((i) => SellerMatch.fit(i)).filter((f) => f && f.parts), cls = fits.flatMap((f) => f.parts.flatMap((p) => p.lines)).filter((l) => /^(DOCG|DOCa|AOC|DOC|DO|PDO|VQA)\b/.test(l.text));
    return { before, measured: m.length, sweetOk: sweet && sweet.style.sweet === SellerMeasure.sweet(Number(sweet.sugar), sweet.type), acidStep: m.filter((i) => i.measured.acid).every((i) => Math.abs(i.style.acid - (i.estimated.acid || 3)) <= 1),
      stable: SellerCatalogue.wines()[0] === SellerCatalogue.wines()[0], cls: cls.length, table: SellerMatch.classed({ designation: 'Table wine' }), docg: SellerMatch.classed({ country: 'Italy', designation: 'Denominazione di origine controllata e garantita (DOCG)' }),
      aoc: SellerMatch.classed({ country: 'France', designation: '(AOC/AOP) Appellation origine controlée/protégée', appellation: 'Champagne' }),
      itDoc: SellerMatch.classed({ country: 'Italy', designation: 'DOP/DOC Denominazione di orgine controllata / protetta' }),
      ptDoc: SellerMatch.classed({ country: 'Portugal', designation: 'Denominação de origem controlada (DOC)' }),
      rioja: SellerMatch.classed({ country: 'Spain', designation: 'Denominación de origen (DO)', appellation: 'Rioja' }),
      esDo: SellerMatch.classed({ country: 'Spain', designation: 'Denominación de origen (DO)', appellation: 'Rueda' }),
      none: [{ country: 'France', designation: '(VDP/IGP) Vin de pays/Indication géographique protégée' }, { country: 'France', designation: 'Wine of France' }, { country: 'Italy', designation: 'IGP/IGT Indicazione Geografica protetta / tipica' },
        { country: 'Chile', designation: 'Denominación de origen (DO)' }, { country: 'United States', designation: 'American Viticultural Areas (AVA)' }, { country: 'United Kingdom', designation: 'Protected geographical indication (PGI)' }].map((x) => SellerMatch.classed(x)),
      steps: [{ country: 'Italy', designation: 'DOCG', name: 'Chianti Classico Riserva' }, { country: 'France', designation: 'AOC', name: 'Chablis Premier Cru Vaillons' }, { country: 'France', designation: 'AOC', name: 'Château X Grand Cru Classé' },
        { country: 'Spain', designation: 'Denominación de origen (DO)', appellation: 'Rioja', name: '7 Years Gran Reserva' }, { country: 'France', designation: 'AOC', name: 'Réserve Côtes du Rhône' }, { country: 'Chile', designation: 'Denominación de origen (DO)', name: 'Gran Reserva Cab Sauv' },
        { country: 'Italy', designation: 'IGP/IGT', name: 'Rosso Riserva' }].map((x) => SellerMatch.step(x)),
      more: [{ country: 'Portugal', designation: 'Denominação de origem controlada (DOC)', name: 'Planalto White Reserva' }, { country: 'Greece', designation: 'Protected designation of origin (PDO)', name: 'Nemea Grande Reserve' }, { country: 'Portugal', designation: 'Vinho de mesa', name: 'Tinto Reserva' }].map((x) => SellerMatch.step(x)),
      stepLines: fits.flatMap((f) => f.parts.flatMap((p) => p.lines)).filter((l) => /^(Classico|Riserva|Superiore|Gran Reserva|Reserva|Classico Riserva)\b.*:/.test(l.text)).length,
      faint: cls.filter((l) => /not a table wine/i.test(l.text)).length,
      keep: [SellerMatch.keep({ ageing: 'Drink now or keep 6 years following the vintage.' }), SellerMatch.keep({ ageing: '2 to 3 years' }), SellerMatch.keep({ ageing: 'Ready to drink' }), SellerMatch.keep({})],
      served: SellerMatch.shortlist().filter((f) => SellerMatch.serve(f.item).length).length, food: SellerMatch.shortlist().filter((f) => SellerMatch.producerFood(f.item)).length,
      logo: (SellerMatch.shortlist().find((f) => f.item.houseLogo && f.item.houseLogo !== f.item.img) || { item: {} }).item.id || null }; });
  expect(r.before).toBe(0); expect(r.measured).toBeGreaterThan(10); expect(r.sweetOk).toBe(true); expect(r.acidStep).toBe(true); expect(r.stable).toBe(true);
  expect(r.cls).toBeGreaterThan(5); expect(r.table).toBe(null); expect(r.docg).toMatchObject({ label: 'DOCG', top: true });
  // A designation is read by its country: AOC is France's top step, DOC Italy's second and Portugal's first.
  expect(r.aoc).toMatchObject({ label: 'AOC', top: true, place: 'Champagne' }); expect(r.aoc.what).toMatch(/France's highest classification/);
  expect(r.itDoc).toMatchObject({ label: 'DOC', top: false }); expect(r.itDoc.what).toMatch(/one step under DOCG/); expect(r.ptDoc).toMatchObject({ label: 'DOC', top: true });
  expect(r.rioja).toMatchObject({ label: 'DOCa', top: true }); expect(r.esDo).toMatchObject({ label: 'DO', top: false });
  expect(r.none.every((x) => x === null)).toBe(true); expect(r.faint).toBe(0);
  // The step a label claims above its appellation counts only where the country's law defines the word.
  expect(r.steps[0]).toMatchObject({ label: 'Classico Riserva', high: false }); expect(r.steps[1]).toMatchObject({ label: 'Premier Cru', high: false });
  expect(r.steps[2]).toMatchObject({ label: 'Cru Classé', high: true }); expect(r.steps[3]).toMatchObject({ label: 'Gran Reserva', high: true });
  expect(r.steps.slice(4)).toEqual([null, null, null]); expect(r.more[0]).toMatchObject({ label: 'Reserva', high: false }); expect(r.more[1]).toMatchObject({ label: 'Grande Reserve', high: true }); expect(r.more[2]).toBe(null); expect(r.stepLines).toBeGreaterThan(0);
  expect(r.keep).toEqual(['Drink now, or keep 6 years from the vintage', 'Keeps 2 to 3 years', 'Drink now', null]);
  await page.getByTestId('seller-tab-shortlist').click();
  if (r.served) { await expect(page.getByTestId('seller-serve').first()).toBeVisible(); await expect(page.getByTestId('seller-serve').first()).toContainText(/Serve at about \d+°C|Keeps|Drink now|ageing/i); }
  if (r.food) await expect(page.getByTestId('seller-producer-food').first()).toBeVisible();
  // The cheat sheet says how to serve it.
  if (r.served) { await page.getByTestId('seller-tab-sheet').click(); await expect(page.getByTestId('seller-sheet-serve').first()).toBeVisible(); }
  expect(errors).toEqual([]);
});

// ---- stories and positioning, shared: what a rep adds about the agency's own wines reaches a colleague ----
test("a wine's story and a producer's positioning written on one device reach a colleague's, and a correction taken back is taken back for both", async ({ browser }) => {
  const rows = new Map(), users = { carey: 'grape-press-1', martin: 'cellar-door-2' }; let stamp = 0;
  const serve = async (route) => { const req = route.request(), who = (() => { const [u, p] = Buffer.from((req.headers().authorization || '').replace(/^Basic /, ''), 'base64').toString().split(':'); return users[u] === p ? u : null; })(), b = JSON.parse(req.postData() || '{}');
    const out = (status, j) => route.fulfill({ status, headers: { 'content-type': 'application/json' }, body: JSON.stringify(j) });
    if (!who) return out(401, { error: 'no' });
    if (b.op === 'login') return out(200, { user: who });
    if (b.op === 'list' || b.op === 'index') return out(200, { prospects: [] });
    if (b.op === 'notes_list') return out(200, { notes: [...rows.values()] });
    if (b.op === 'notes_save') { const r = { agency: b.agency, kind: b.kind, key: b.key, value: b.value, updated_by: who, updated_at: 'stamp-' + (++stamp) }; rows.set([b.agency, b.kind, b.key].join('|'), r); return out(200, { ok: true, updated_at: r.updated_at }); }
    return out(400, {}); };
  const device = async () => { const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await ctx.newPage(); await page.route('**/agency-api', serve); await page.route('**chgwebmedia**', (r) => r.abort());
    await page.goto('http://localhost:4173/agency/'); await page.waitForSelector('[data-testid=seller-root]'); return page; };
  const a = await device(), b = await device();
  // Carey writes a story signed out (kept on the device only), then signs in: it goes up with the correction made after.
  const id = await a.evaluate(() => { const i = SellerCatalogue.wines()[0]; SellerStory._keep(i, { sell: ['Old vines'], story: 'A family house.' }); return i.id; });
  expect(rows.size).toBe(0);
  await a.evaluate(async () => { await SellerCloud.signIn('carey', 'grape-press-1'); await SellerShared.sync(); SellerPosition.set(SellerCatalogue.wines()[0], 'icon'); });
  await expect.poll(() => rows.size).toBe(2);
  expect([...rows.values()].map((r) => r.kind).sort()).toEqual(['position', 'story']); expect([...rows.values()].every((r) => r.agency === 'awsm' && r.updated_by === 'carey')).toBe(true);
  // Martin: nothing until he signs in, then both.
  const before = await b.evaluate((id) => { const i = SellerCatalogue.wines().find((x) => x.id === id); return { story: SellerStory.get(i), by: SellerPosition.of(i).by }; }, id);
  expect(before.story).toBe(null); expect(before.by).not.toBe('agency');
  const got = await b.evaluate(async (id) => { await SellerCloud.signIn('martin', 'cellar-door-2'); await SellerShared.sync(); const i = SellerCatalogue.wines().find((x) => x.id === id); return { story: SellerStory.get(i), pos: SellerPosition.of(i) }; }, id);
  expect(got.story).toEqual({ sell: ['Old vines'], story: 'A family house.' }); expect(got.pos).toMatchObject({ id: 'icon', by: 'agency' });
  // Bringing them down sent nothing back up; Martin takes the correction back and it goes for Carey too.
  expect(stamp).toBe(2);
  await b.evaluate((id) => SellerPosition.set(SellerCatalogue.wines().find((x) => x.id === id), null), id);
  await expect.poll(() => [...rows.values()].find((r) => r.kind === 'position').value).toBe(null);
  const back = await a.evaluate(async (id) => { await SellerShared.sync(); const i = SellerCatalogue.wines().find((x) => x.id === id); return { by: SellerPosition.of(i).by, story: !!SellerStory.get(i) }; }, id);
  expect(back.by).not.toBe('agency'); expect(back.story).toBe(true);
  await a.context().close(); await b.context().close();
});

test('the Worker keeps shared stories and positioning behind the sign-in and checks what it is sent', async () => {
  const path = require('path'), fs = require('fs');
  const worker = (await import(require('url').pathToFileURL((() => { const c = path.join(require('os').tmpdir(), `worker-notes-${process.pid}.mjs`); fs.copyFileSync(path.join(__dirname, '..', '_worker.js'), c); return c; })()).href + `?t=${Date.now()}`)).default;
  const seen = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => { seen.push({ path: String(u).split('/rest/v1/')[1], method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null });
    return new Response(JSON.stringify(init.method === 'POST' ? [{ updated_at: 't1' }] : []), { status: 200, headers: { 'content-type': 'application/json' } }); };
  const env = { AGENCY_USERS: '{"carey":"grape-press-1"}', SUPABASE_URL: 'https://db.example', SUPABASE_SECRET_KEY: 'k', ASSETS: { fetch: async () => new Response('', { status: 404 }) } };
  const call = async (b, auth) => { const r = await worker.fetch(new Request('https://vinterest.pages.dev/agency-api', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://vinterest.pages.dev', ...(auth ? { authorization: 'Basic ' + Buffer.from(auth).toString('base64') } : {}) }, body: JSON.stringify(b) }), env, { waitUntil() {} }); return { status: r.status, j: await r.json() }; };
  const me = 'carey:grape-press-1';
  try {
    expect((await call({ op: 'notes_list' })).status).toBe(401); expect((await call({ op: 'notes_save', agency: 'awsm', kind: 'position', key: 'x', value: 'icon' })).status).toBe(401); expect(seen).toEqual([]);
    for (const bad of [{ agency: 'AWSM', kind: 'position', key: 'x', value: 'icon' }, { agency: 'awsm', kind: 'other', key: 'x', value: 'icon' }, { agency: 'awsm', kind: 'position', key: '', value: 'icon' }, { agency: 'awsm', kind: 'position', key: 'x', value: 'grand' }, { agency: 'awsm', kind: 'story', key: 'x', value: 'text' }, { agency: 'awsm', kind: 'story', key: 'x', value: { story: 'y'.repeat(13000) } }])
      expect((await call({ op: 'notes_save', ...bad }, me)).status).toBe(400);
    for (const bad of [{ key: 'b:casa', value: { incentive: 1 } }, { key: 'w:a-1', value: true }, { key: 'w:a-1', value: { incentive: 1, other: 1 } }, { key: 'x:a-1', value: true }]) expect((await call({ op: 'notes_save', agency: 'awsm', kind: 'priority', ...bad }, me)).status).toBe(400);
    for (const ok of [{ key: 'b:casa', value: true }, { key: 'w:a-1', value: { incentive: 1, margin: 1 } }, { key: 'w:a-1', value: null }]) expect((await call({ op: 'notes_save', agency: 'awsm', kind: 'priority', ...ok }, me)).status).toBe(200);
    seen.length = 0;
    expect(seen).toEqual([]);
    const ok = await call({ op: 'notes_save', agency: 'awsm', kind: 'position', key: 'house', value: 'icon', updated_by: 'someone-else' }, me); expect(ok.status).toBe(200); expect(ok.j.updated_at).toBe('t1');
    expect(seen[0].path).toBe('agency_notes?on_conflict=agency,kind,key'); expect(seen[0].body).toMatchObject({ agency: 'awsm', kind: 'position', key: 'house', value: 'icon', updated_by: 'carey' });
    expect((await call({ op: 'notes_save', agency: 'awsm', kind: 'position', key: 'house', value: null }, me)).status).toBe(200); expect(seen[1].body.value).toBe(null);
    expect((await call({ op: 'notes_save', agency: 'charton', kind: 'story', key: 'c-1|2020', value: { story: 'A house.' } }, me)).status).toBe(200);
    expect((await call({ op: 'notes_list' }, me)).j.notes).toEqual([]);
  } finally { globalThis.fetch = real; }
});

// ---- scores and awards: the sheet's own, and one web search a wine, shared ----
test("a score quoted on the sheet is read with its critic, and a shop's own never counts", async ({ page }) => {
  const errors = await open(page, { width: 1440, height: 900 });
  const r = await page.evaluate(() => ({
    a: SellerAcclaim.fromSheet({ notes: { taste: 'Persistent finish. 90 Points Decanter - This pretty pink sparkling is good.' } }),
    b: SellerAcclaim.fromSheet({ notes: { taste: 'Yellow fruits. 92 Points, Vinous Magazine “An average of five years' } }),
    c: SellerAcclaim.fromSheet({ notes: { taste: 'Sea spray. 94 Points Wine Enthusiast & Top 100 Wines of 2020' } }),
    d: SellerAcclaim.fromSheet({ notes: { taste: 'Honey. 90 Points, IWSC 2019 "Aromatic"' } }),
    none: [SellerAcclaim.fromSheet({ notes: { taste: 'Rated 95 Points by Our Shop staff.' } }), SellerAcclaim.fromSheet({ notes: { taste: '90-95 Points Whisky Advocate - dry' } }), SellerAcclaim.fromSheet({ notes: { taste: 'Aged 18 months.' } })],
    real: SellerCatalogue.data().items.filter((i) => SellerAcclaim.fromSheet(i).length).length,
    line: SellerAcclaim.line({ by: 'Decanter', points: '90' }), award: SellerAcclaim.line({ by: 'Decanter World Wine Awards', award: 'Gold medal', year: '2023' }),
    best: [SellerAcclaim.best({ id: 'x', notes: { taste: 'Fine. 88 Points Decanter - ok' } }), SellerAcclaim.best({ id: 'y', notes: { taste: 'Fine. 93 Points Decanter - ok' } })] }));
  expect(r.a).toEqual([{ by: 'Decanter', points: '90', basis: 'sheet' }]); expect(r.b).toEqual([{ by: 'Vinous', points: '92', basis: 'sheet' }]);
  expect(r.c).toEqual([{ by: 'Wine Enthusiast', points: '94', basis: 'sheet' }]); expect(r.d).toEqual([{ by: 'IWSC', points: '90', year: '2019', basis: 'sheet' }]);
  expect(r.none).toEqual([[], [], []]); expect(r.real).toBeGreaterThan(2);
  expect(r.line).toBe('90 points, Decanter'); expect(r.award).toBe('Gold medal, Decanter World Wine Awards');
  expect(r.best[0]).toBe(null); expect(r.best[1]).toMatchObject({ points: '93' });
  // On a wine card, as its own line saying where it is from.
  const id = await page.evaluate(() => SellerCatalogue.wines().find((i) => SellerAcclaim.fromSheet(i).length).id);
  await page.evaluate((id) => window.dispatchEvent(new CustomEvent('vinterest:seller-open', { detail: id })), id).catch(() => {});
  expect(errors).toEqual([]);
});

test('scores found on the web for one rep are there for a colleague with no second search, and count in the fit', async ({ browser }) => {
  const rows = new Map(), users = { carey: 'grape-press-1', martin: 'cellar-door-2' }; let searches = 0;
  const serve = async (route) => { const req = route.request(), who = (() => { const [u, p] = Buffer.from((req.headers().authorization || '').replace(/^Basic /, ''), 'base64').toString().split(':'); return users[u] === p ? u : null; })(), b = JSON.parse(req.postData() || '{}');
    const out = (status, j) => route.fulfill({ status, headers: { 'content-type': 'application/json' }, body: JSON.stringify(j) });
    if (!who) return out(401, { error: 'no' });
    if (b.op === 'login') return out(200, { user: who });
    if (b.op === 'list' || b.op === 'index') return out(200, { prospects: [] });
    if (b.op === 'notes_list') return out(200, { notes: [...rows.values()] });
    if (b.op === 'acclaim_find') { const id = [b.agency, 'acclaim', b.key].join('|'); if (!rows.has(id)) { searches++; rows.set(id, { agency: b.agency, kind: 'acclaim', key: b.key, updated_by: who, updated_at: 's' + searches,
        value: { at: 1, items: searches === 1 ? [{ by: 'James Suckling', points: '94', url: 'https://example.com/review' }, { by: 'Corner Shop', points: '99', url: 'https://example.com/shop' }] : [] } }); }
      return out(200, { value: rows.get(id).value, cached: false }); }
    return out(400, {}); };
  const device = async () => { const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await ctx.newPage(); await page.route('**/agency-api', serve); await page.route('**chgwebmedia**', (r) => r.abort());
    await page.goto('http://localhost:4173/agency/'); await page.waitForSelector('[data-testid=seller-root]'); return page; };
  const a = await device(), b = await device();
  // Signed out, nothing is searched.
  expect(await a.evaluate(() => SellerAcclaim.findFor(SellerCatalogue.wines().slice(0, 2)))).toBe(0); expect(searches).toBe(0);
  const got = await a.evaluate(async () => { await SellerCloud.signIn('carey', 'grape-press-1'); SellerMatch.GLASS_FIRST = true; SellerMatch._tell();
    const ws = SellerMatch.all().filter((f) => f.parts && !SellerAcclaim.fromSheet(f.item).length).map((f) => f.item).slice(0, 2), n = await SellerAcclaim.findFor(ws), again = await SellerAcclaim.findFor(ws);
    const f = SellerMatch.fit(ws[0]), lines = f.parts.flatMap((p) => p.lines);
    return { n, again, of: SellerAcclaim.of(ws[0]), none: SellerAcclaim.of(ws[1]), searched: SellerAcclaim.searched(ws[1]), line: lines.find((l) => /94 points, James Suckling/.test(l.text)), id: ws[0].id, key: !!localStorage.getItem('vagency_acclaim_v1') }; });
  expect(got.n).toBe(2); expect(got.again).toBe(0); expect(searches).toBe(2);
  expect(got.of).toEqual([{ by: 'James Suckling', points: '94', url: 'https://example.com/review', basis: 'web' }]); expect(got.none).toEqual([]); expect(got.searched).toBe(true);
  expect(got.line).toMatchObject({ basis: 'web' }); expect(got.key).toBe(true);
  // Martin signs in: the record comes down with the sync, and his brief asks for no search.
  const m = await b.evaluate(async (id) => { await SellerCloud.signIn('martin', 'cellar-door-2'); await SellerShared.sync(); const i = SellerCatalogue.wines().find((x) => x.id === id); return { of: SellerAcclaim.of(i), n: await SellerAcclaim.findFor([i]) }; }, got.id);
  expect(m.of).toEqual(got.of); expect(m.n).toBe(0); expect(searches).toBe(2);
  await a.context().close(); await b.context().close();
});

test("the Worker's score search keeps only a known critic, this year's wine and a page the search returned, and never searches twice", async () => {
  const path = require('path'), fs = require('fs');
  const worker = (await import(require('url').pathToFileURL((() => { const c = path.join(require('os').tmpdir(), `worker-acclaim-${process.pid}.mjs`); fs.copyFileSync(path.join(__dirname, '..', '_worker.js'), c); return c; })()).href + `?t=${Date.now()}`)).default;
  const seen = [], real = globalThis.fetch; let stored = null, asked = 0;
  const answer = { found: true, items: [
    { by: 'James Suckling', points: 94, vintage: '2021', url: 'https://www.jamessuckling.com/x' },
    { by: 'Wine Spectator', points: 92, vintage: '2020', url: 'https://www.jamessuckling.com/y' },      // another year
    { by: 'Corner Shop', points: 99, vintage: '2021', url: 'https://www.jamessuckling.com/z' },           // not a critic
    { by: 'Decanter', points: 95, vintage: '2021', url: 'https://made-up.example/d' },                    // a page the search never returned
    { by: 'Decanter World Wine Awards', award: 'Gold medal', vintage: '2021', year: '2023', url: 'https://decanter.com/a' }] };
  globalThis.fetch = async (u, init = {}) => { u = String(u);
    if (u.includes('api.anthropic.com')) { asked++; const body = JSON.parse(init.body); seen.push({ anthropic: body });
      return new Response(JSON.stringify({ stop_reason: 'end_turn', usage: { input_tokens: 9000, output_tokens: 300, server_tool_use: { web_search_requests: 1 } }, content: [
        { type: 'web_search_tool_result', content: [{ url: 'https://www.jamessuckling.com/x' }, { url: 'https://decanter.com/a' }] }, { type: 'text', text: JSON.stringify(answer) }] }), { status: 200 }); }
    const p = u.split('/rest/v1/')[1]; seen.push({ path: p, method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null });
    if (init.method === 'POST') { stored = JSON.parse(init.body); return new Response('', { status: 201 }); }
    return new Response(JSON.stringify(stored && p.includes('kind=eq.acclaim') ? [{ value: stored.value, updated_at: 't' }] : stored ? [stored] : []), { status: 200, headers: { 'content-type': 'application/json' } }); };
  const env = { AGENCY_USERS: '{"carey":"grape-press-1"}', SUPABASE_URL: 'https://db.example', SUPABASE_SECRET_KEY: 'k', ANTHROPIC_API_KEY: 'sk', ACCLAIM_SEARCH: '1', ASSETS: { fetch: async () => new Response('', { status: 404 }) } };
  const call = async (b, auth) => { const r = await worker.fetch(new Request('https://vinterest.pages.dev/agency-api', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://vinterest.pages.dev', ...(auth ? { authorization: 'Basic ' + Buffer.from(auth).toString('base64') } : {}) }, body: JSON.stringify(b) }), env, { waitUntil() {} }); return { status: r.status, j: await r.json() }; };
  const me = 'carey:grape-press-1', wine = { producer: 'Casa Example', name: 'Rosso', vintage: '2021', country: 'Italy', type: 'red' };
  try {
    expect((await call({ op: 'acclaim_find', agency: 'awsm', key: 'a-1|2021', wine })).status).toBe(401); expect(asked).toBe(0);
    expect((await call({ op: 'acclaim_find', agency: 'awsm', key: '', wine }, me)).status).toBe(400);
    expect((await call({ op: 'notes_save', agency: 'awsm', kind: 'acclaim', key: 'a-1|2021', value: { items: [] } }, me)).status).toBe(400); // only the server writes these
    env.ACCLAIM_SEARCH = ''; const held = await call({ op: 'acclaim_find', agency: 'awsm', key: 'a-1|2021', wine }, me); expect(held.j.off).toBe(true); expect(asked).toBe(0); expect(stored).toBeFalsy(); env.ACCLAIM_SEARCH = '1'; // held: no search, nothing stored
    const first = await call({ op: 'acclaim_find', agency: 'awsm', key: 'a-1|2021', wine }, me);
    expect(first.status).toBe(200); expect(first.j.cached).toBe(false); expect(asked).toBe(1);
    expect(first.j.value.items).toEqual([{ by: 'James Suckling', points: '94', url: 'https://www.jamessuckling.com/x' }, { by: 'Decanter World Wine Awards', award: 'Gold medal', year: '2023', url: 'https://decanter.com/a' }]);
    expect(first.j.value.usage).toBeUndefined(); expect(stored.value.usage).toMatchObject({ input: 9000, output: 300, searches: 1 }); expect(stored.updated_by).toBe('carey');
    const prompt = seen.find((x) => x.anthropic).anthropic; expect(prompt.messages[0].content).toContain('Casa Example Rosso 2021'); expect(prompt.tools[0]).toMatchObject({ type: 'web_search_20250305', max_uses: 2 });
    const second = await call({ op: 'acclaim_find', agency: 'awsm', key: 'a-1|2021', wine }, me); expect(second.j.cached).toBe(true); expect(asked).toBe(1); expect(second.j.value.items).toEqual(first.j.value.items);
    const list = await call({ op: 'notes_list' }, me); expect(JSON.stringify(list.j)).not.toContain('usage');
  } finally { globalThis.fetch = real; }
});

test('Agency Priority and the aim of the visit put the shortlist in order and never move a fit score', async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**chgwebmedia**', (r) => r.abort()); await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:4173/agency/'); await page.waitForSelector('[data-testid=seller-brief]');
  // The sample keeps the earlier scoring: no aim to choose, the shortlist by fit alone.
  expect(await page.locator('[data-testid=seller-aim]').count()).toBe(0);
  expect(await page.evaluate(() => { const s = SellerMatch.shortlist().map((f) => f.score); return SellerAim.on() === false && s.every((x, k) => !k || s[k - 1] >= x); })).toBe(true);
  const r = await page.evaluate(() => { SellerMatch.GLASS_FIRST = true; SellerMatch._tell();
    const scores = () => JSON.stringify(SellerMatch.all().map((f) => [f.item.id, f.score])), ids = () => SellerMatch.shortlist().map((f) => f.item.id), was = scores(), base = ids();
    const last = SellerMatch.shortlist().slice(-1)[0], i = last.item, p0 = SellerPriority.of(i);
    ['brand', 'incentive', 'margin', 'pick'].forEach((k) => SellerPriority.set(i, k, true)); const p1 = SellerPriority.of(i), sib = SellerCatalogue.wines().find((x) => x.id !== i.id && SellerPriority.bkey(x) === SellerPriority.bkey(i)); const sibF = sib ? SellerPriority.flags(sib) : { brand: true, incentive: false };
    SellerAim.set('push'); const pushed = ids(), same1 = scores() === was;
    SellerAim.set('glass'); const g = SellerMatch.shortlist(), glassAny = g.some((f) => f.fills.some((o) => o.kind === 'glass')), glassFirst = g[0].fills.some((o) => o.kind === 'glass');
    SellerAim.set('grow'); const gr = SellerMatch.shortlist(), growAny = gr.some((f) => f.house), growFirst = !!gr[0].house;
    const pickId = SellerMatch.all().filter((f) => !f.out && !base.includes(f.item.id))[0].item.id; SellerAim.set('one', pickId); const one = ids(), theOne = SellerAim.theOne();
    const local = SellerPriority.local(); SellerPriority.take(SellerAgency.id(), 'w:' + i.id, null); SellerPriority.take(SellerAgency.id(), 'b:' + SellerPriority.bkey(i), null); const after = SellerPriority.flags(i);
    SellerAim.set('fit'); SellerPriority.set(i, 'pick', false);
    return { same1, same2: scores() === was, base, id: i.id, p0: p0.score, p1: p1.score, stock: p0.lines.find((l) => l.id === 'stock').pts, sibBrand: sibF.brand, sibInc: sibF.incentive,
      pushed, glassAny, glassFirst, growAny, growFirst, one, pickId, theOne, local, after, back: ids().join() === base.join(), line: SellerAim.order() }; });
  expect(r.same1).toBe(true); expect(r.same2).toBe(true);                                 // no flag and no aim rescored anything
  expect(r.p0).toBe(r.stock); expect(r.p1).toBe(r.stock + 85);                            // unset, a wine earns only its stock; the four switches add 30, 25, 15 and 15
  expect(r.sibBrand).toBe(true); expect(r.sibInc).toBe(false);                            // a brand priority is the producer's, an incentive the wine's
  expect(r.pushed.indexOf(r.id)).toBeGreaterThanOrEqual(0); expect(r.pushed.indexOf(r.id)).toBeLessThan(r.base.indexOf(r.id)); // the last bottle moves up when our priorities lead
  if (r.glassAny) expect(r.glassFirst).toBe(true); if (r.growAny) expect(r.growFirst).toBe(true);
  expect(r.one[0]).toBe(r.pickId); expect(r.theOne).toBe(r.pickId); expect(r.one.length).toBeLessThanOrEqual(4); // the one to place, the reserve, and it
  expect(r.local.some((x) => x.kind === 'priority' && x.key === 'w:' + r.id && x.value.incentive === 1 && x.value.margin === 1)).toBe(true); expect(r.local.some((x) => x.key.startsWith('b:') && x.value === true)).toBe(true);
  expect(r.local.some((x) => /pick/.test(JSON.stringify(x)))).toBe(false);                 // a rep's own picks stay on their device
  expect(r.after).toMatchObject({ brand: false, incentive: false, margin: false });       // a colleague taking one back takes it back here
  expect(r.back).toBe(true); expect(r.line).toBe('Best fit first, glass pours a little ahead.');
  // On screen: the aim on the Brief, the switches on a wine card, the tags on the shortlist.
  await expect(page.locator('[data-testid=seller-aim]').first()).toBeVisible();
  await page.click('[data-testid=seller-aim-glass]'); await expect(page.locator('[data-testid=seller-aim]').first()).toHaveAttribute('data-aim', 'glass');
  await page.click('[data-testid=seller-aim-fit]');
  await page.click('[data-testid=seller-tab-shortlist]'); await page.locator('[data-testid=seller-bottle-name]').first().click();
  const card = page.locator('[data-testid=seller-card]'); await expect(card.locator('[data-testid=seller-priority]')).toBeVisible();
  await card.locator('[data-testid=seller-priority-incentive]').click(); await expect(card.locator('[data-testid=seller-priority-incentive]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('[data-testid=seller-card-close]');
  await expect(page.locator('[data-testid=seller-bottle]').first().locator('[data-testid=seller-priority-tags]')).toContainText('On incentive');
  expect(errors).toEqual([]);
});

test("a bottle whose one thing to say fails the checks is asked for that line again, once", async ({ page }) => {
  await page.route('**chgwebmedia**', (r) => r.abort()); await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('http://localhost:4173/agency/'); await page.waitForSelector('[data-testid=seller-brief]');
  const r = await page.evaluate(async () => { const asked = [], real = window.claude.complete, short = SellerMatch.shortlist(), two = short.slice(0, 2).map((f) => f.item.id);
    window.claude.complete = async (o) => { const p = o.messages[0].content, tail = p.split('In this call, write only')[1], ids = [...tail.matchAll(/^BOTTLE (\S+): .*, \d/gm)].map((m) => m[1]), say = /ONLY "say" for each bottle/.test(tail); asked.push({ ids, say, avoid: (tail.match(/could not be used[^\n]*/) || [''])[0] });
      const b = {}; ids.forEach((id) => { b[id] = say ? { say: 'Your list has room here for something quite different, numbered ' + id + '.' } : { say: two.includes(id) ? 'Your list leaves a guest who asks for something bright with nowhere to go.' : ['Reds stop short early.', 'Whites lack a middle rung.', 'Sparkling starts too expensive.', 'Dessert pours number one.', 'Rosé choices look alike.', 'Nothing local is poured.', 'Magnums are absent entirely.', 'Italy has no north.', 'Spain is thin overall.', 'Burgundy climbs too fast.', 'Rhône has one bottle.', 'Loire is missing altogether.'][short.findIndex((f) => f.item.id === id) % 12] + ' Your pick ' + id + '.', story: [], dishes: {}, objections: [] }; });
      return JSON.stringify({ openings: {}, bottles: b }); };
    const w = await SellerVinny.write(); window.claude.complete = real; const d = SellerVinny.held(); SellerVinny.reset();
    return { asked: asked.filter((a) => a.say), written: Object.keys(d.bottles).length, of: short.length, second: two[1], say: (d.bottles[two[1]] || {}).say, retried: w.report.retried }; });
  expect(r.asked.length).toBe(1); expect(r.asked[0].ids).toEqual([r.second]); expect(r.asked[0].avoid).toContain('repeats'); // only the bottle that lost its line, told why
  expect(r.written).toBe(r.of); expect(r.say).toContain('something quite different'); expect(r.retried).toBe(1);
});

test("Vinny's pitches follow the aim of the visit, and a brief written for another aim says so", async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**chgwebmedia**', (r) => r.abort()); await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:4173/agency/'); await page.waitForSelector('[data-testid=seller-brief]');
  const r = await page.evaluate(() => { SellerMatch.GLASS_FIRST = true; SellerMatch._tell();
    const raw = _loadTextSync('prompts/seller-brief.txt'), c = SellerVinny.ctx(), part = { openings: false, bottles: c.short, pieces: 'list' }, tail = () => SellerVinny.prompt(SellerVinny.ctx(), { ...part, bottles: SellerVinny.ctx().short }).split('In this call, write only')[1];
    const head = () => SellerVinny.prompt(SellerVinny.ctx(), part).split('In this call, write only')[0];
    const fit = tail(), h0 = head(), k0 = SellerVinny.aimKey();
    SellerAim.set('push'); const push = tail(), kPush = SellerVinny.aimKey();
    SellerAim.set('glass'); const sg = SellerMatch.shortlist(), glassIds = sg.filter((f) => f.fills.some((o) => o.kind === 'glass') && f.landing.glass).map((f) => f.item.id), glass = tail(), h1 = head();
    SellerAim.set('grow'); const growIds = SellerMatch.shortlist().filter((f) => f.house).map((f) => f.item.id), grow = tail();
    SellerAim.set('one'); const one = tail(), theOne = SellerAim.theOne(), kOne = SellerVinny.aimKey(), stamped = SellerVinny.clean({ openings: {}, bottles: {} }).doc.aim;
    SellerAim.set('fit');
    // A brief written for best fit, then the aim changes.
    SellerVinny.set({ venue: SellerMatch.venue().name, agency: (SellerCatalogue.agency() || {}).name, by: 'Vinny', aim: 'fit', openings: {}, bottles: {} }); SellerMatch.pick('vinny');
    const s0 = SellerVinny.stale(); SellerAim.set('push'); const sPush = SellerVinny.stale(); SellerAim.set('glass'); const sGlass = SellerVinny.stale(); SellerAim.set('fit');
    return { above: raw.indexOf('{{aim}}') > raw.indexOf('[[cache-above]]'), left: /\{\{aim\}\}/.test(fit), fit, push, glass, grow, one, glassIds, growIds, theOne, k0, kPush, kOne, stamped, sameHead: !/Best fit\.|A glass pour\./.test(h0 + h1), s0, sPush, sGlass }; });
  expect(r.above).toBe(true); expect(r.left).toBe(false); expect(r.sameHead).toBe(true);   // the aim is with the call's own bottles, never in the cached part
  expect(r.fit).toContain('Best fit.'); expect(r.push).toContain('Best fit.');             // our priorities reorder the shortlist and change nothing a buyer hears
  expect(r.push).not.toContain('Marked in this call');
  expect(r.glass).toContain('A glass pour.'); r.glassIds.forEach((id) => expect(r.glass).toMatch(new RegExp('BOTTLE ' + id + ': (a glass swap for|could go on by the glass)')));
  if (!r.glassIds.length) expect(r.glass).toContain('No bottle in this call is marked.');
  expect(r.grow).toContain('Grow what they buy.'); r.growIds.forEach((id) => expect(r.grow).toContain('BOTTLE ' + id + ': the same house as'));
  expect(r.one).toContain('BOTTLE ' + r.theOne + ': the one to place'); expect((r.one.match(/: the one to place/g) || []).length).toBe(1);
  expect(r.k0).toBe('fit'); expect(r.kPush).toBe('fit'); expect(r.kOne).toBe('one:' + r.theOne); expect(r.stamped).toBe(r.kOne);
  expect(r.s0).toBe(null); expect(r.sPush).toBe(null); expect(r.sGlass).toEqual({ was: 'Best fit', now: 'A glass pour' });
  // On screen: the note sits with the aim, and goes when the aim is back to what the brief was written for.
  expect(await page.locator('[data-testid=seller-aim-stale]').count()).toBe(0);
  await page.click('[data-testid=seller-aim-glass]'); await expect(page.locator('[data-testid=seller-aim-stale]').first()).toContainText('written for Best fit, not A glass pour');
  await expect(page.locator('[data-testid=seller-aim-rewrite]').first()).toBeVisible();
  await page.click('[data-testid=seller-aim-fit]'); await expect(page.locator('[data-testid=seller-aim-stale]')).toHaveCount(0);
  // A rewrite for the aim writes only the list pieces of the bottles the old or new aim marks; everything else is kept.
  const w = await page.evaluate(async () => { const short = SellerMatch.shortlist(), asked = [], story = (t) => SellerVinny.STORY.map((h) => ({ h, t: h + ' ' + t, basis: 'list' }));
    const doc = { venue: SellerMatch.venue().name, agency: (SellerCatalogue.agency() || {}).name, by: 'Vinny', aim: 'fit', openings: { old: 'An old opening line.' }, bottles: {} };
    short.forEach((f) => { doc.bottles[f.item.id] = { against: {}, say: 'Old say.', story: story('old.'), dishes: { d: 'Old dish line.' }, objections: [{ q: '"Old?"', a: 'Old answer.' }] }; });
    SellerVinny.set(doc); SellerMatch.pick('vinny'); SellerAim.set('one'); const one = SellerAim.theOne(), t = SellerVinny.touched();
    const real = window.claude.complete; window.claude.complete = async (o) => { const p = o.messages[0].content, ids = [...p.split('In this call, write only')[1].matchAll(/^BOTTLE (\S+): .*, \d/gm)].map((m) => m[1]); asked.push({ purpose: o.purpose, ids, openings: /Openings to write: yes/.test(p) });
      const b = {}; ids.forEach((id, k) => { b[id] = { say: 'Your list has a place for bottle number ' + (asked.length * 10 + k) + ' here.', story: [{ h: 'Why it sells', t: 'A fresh reason numbered ' + (asked.length * 10 + k) + ' stands alone.', basis: 'guide' }], dishes: {}, objections: [] }; }); return JSON.stringify({ openings: {}, bottles: b }); };
    const r = await SellerVinny.write({ aim: true }); window.claude.complete = real; const d = SellerVinny.held(), x = d.bottles[one], other = short.find((f) => f.item.id !== one && d.bottles[f.item.id]);
    const cap = SellerVinny.prompt(SellerVinny.ctx(), { openings: false, bottles: SellerMatch.shortlist(), pieces: 'wine' }).split('In this call, write only')[1], most = Math.max(...[...cap.matchAll(/Dishes it suits \(dish id[^\n]*\n((?:  \S[^\n]*\n?)*)/g)].map((m) => m[1].trim().split('\n').length), 0);
    SellerAim.set('fit'); return { one, list: t.list.map((f) => f.item.id), asked, aim: d.aim, say: x.say, heads: x.story.map((p) => p.h + '|' + (/old\.$/.test(p.t) ? 'old' : 'new')), dish: x.dishes.d, obj: x.objections.length, opening: d.openings.old, otherSay: other ? d.bottles[other.item.id].say : 'Old say.', calls: r.report.calls, most, max: SellerVinny.DISH_MAX }; });
  expect(w.list).toEqual([w.one]); expect(w.asked.length).toBe(w.calls); expect(w.asked.every((a) => a.purpose === 'seller_brief' && !a.openings)).toBe(true); // one bottle, its list half only, no openings
  expect(w.asked.flatMap((a) => a.ids).includes(w.one)).toBe(true);
  expect(w.aim).toBe('one:' + w.one); expect(w.say).toMatch(/^Your list has a place/); expect(w.heads).toEqual(['The wine|old', 'Why it sells|new', 'At the table|old', 'The price|old']);
  expect(w.dish).toBe('Old dish line.'); expect(w.obj).toBe(1); expect(w.opening).toBe('An old opening line.'); expect(w.otherSay).toBe('Old say.');
  expect(w.most).toBeLessThanOrEqual(w.max);                                                // a line for a bottle's best few dishes, never every dish it suits
  // Reset the brief: two taps, and what Vinny wrote in the app is gone while the figures stay.
  const n0 = await page.evaluate(() => SellerMatch.shortlist().length);
  await page.click('[data-testid=seller-writer-reset]'); expect(await page.evaluate(() => !!SellerVinny.held())).toBe(true);
  await page.click('[data-testid=seller-writer-reset]'); await expect(page.locator('[data-testid=seller-writer-note]')).toContainText('The brief is cleared');
  expect(await page.evaluate(() => ({ held: !!SellerVinny.held(), n: SellerMatch.shortlist().length }))).toEqual({ held: false, n: n0 });
  await expect(page.locator('[data-testid=seller-writer-reset]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the Brief's sections fold to a line of what's in them, and stay folded", async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  await page.evaluate(() => { SellerMatch.GLASS_FIRST = true; SellerMatch._tell(); });
  const carry = page.getByTestId('seller-ours'), dna = page.getByTestId('seller-dna');
  await expect(carry.getByTestId('seller-carry-item').first()).toBeVisible();
  await carry.getByTestId('seller-section-fold').click();
  await expect(carry.getByTestId('seller-carry-item')).toHaveCount(0);
  // Folded, it says what it holds: the bottles by name with their price and multiple, never a description of the card.
  await expect(carry.getByTestId('seller-section-summary')).toContainText(/\$\d+, \d\.\d×/);
  await dna.getByTestId('seller-section-fold').click();
  await expect(dna.getByTestId('seller-profiles')).toHaveCount(0); await expect(dna.getByTestId('seller-section-summary')).toContainText(/bottle list · .* by the glass · \d+ wines/);
  await page.getByTestId('seller-section-fold').nth(2).click(); await expect(page.getByTestId('seller-next')).toHaveCount(0);
  await page.getByTestId('seller-lead').getByTestId('seller-fold').click();
  // Kept on the device: the page opens as it was left, and a tap on the line opens the section again.
  await page.reload(); await page.waitForSelector('[data-testid=seller-brief]');
  await expect(page.getByTestId('seller-ours').getByTestId('seller-carry-item')).toHaveCount(0); await expect(page.getByTestId('seller-next')).toHaveCount(0);
  await expect(page.getByTestId('seller-lead').getByTestId('seller-fold')).toHaveAttribute('aria-expanded', 'false');
  await page.getByTestId('seller-ours').getByTestId('seller-section-summary').click();
  await expect(page.getByTestId('seller-ours').getByTestId('seller-carry-item').first()).toBeVisible();
});

test('the profiles say what each category means and how it is worked out, and Vinny knows it', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  await page.evaluate(() => { SellerMatch.GLASS_FIRST = true; SellerMatch._tell(); });
  const dna = page.getByTestId('seller-dna'); await expect(dna.getByTestId('seller-profiles')).toBeVisible();
  await expect(dna.getByTestId('seller-key')).toHaveCount(0);                            // closed until asked
  await dna.getByTestId('seller-key-toggle').click();
  const key = dna.getByTestId('seller-key'); await expect(key).toContainText('How it’s worked out'); await expect(key).toContainText('Each pour’s purpose');
  const r = await page.evaluate(() => ({ kinds: SellerDNA.KINDS.map((k) => !!SellerDNA.MEANS[k[0]]), btg: SellerDNA.BTG.map((k) => !!SellerDNA.BTG_MEANS[k[0]]), list: SellerDNA.profile().id, glass: (SellerDNA.btg() || {}).id,
    prompt: SellerAsk.prompt('What does Balanced & Curated mean, and why is this list that profile?').text }));
  expect(r.kinds.every(Boolean)).toBe(true); expect(r.btg.every(Boolean)).toBe(true);
  await expect(key.locator('[data-testid=seller-key-row][data-on="1"]')).toHaveCount(r.glass ? 2 : 1);   // this restaurant's stop marked in each
  expect(r.prompt).toContain('[Agency terms: Bottle list profile: Balanced & Curated]');           // the definition reaches Vinny
  expect(r.prompt).toContain('Bottle list profile: ');                                             // and this restaurant's own reading
  expect(r.prompt).toMatch(/scores \d+ of 100/);
});

test('a reading that stopped short says so on the Brief, and Finish the reading reads only what was left', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const p = PROSPECT(); p.id = 'p-short-1';
  const r = await page.evaluate(async (p) => { window.VINTEREST_SELLER_WAIT = 0; window.__n = { wines: 0, dishes: 0, fail: true };
    const dish = p.dishes[0].id;
    window.claude = { complete: async ({ purpose, messages }) => { if (purpose !== 'seller_prospect') return '{}'; const t = messages[0].content, isDish = /dishes/i.test(t.split('\n')[0]) || t.includes(dish + ' | ');
      // The dishes' calls hit the Worker's limit the first time round, as a long list read straight after its files does.
      if (t.includes(dish + ' | ')) { window.__n.dishes++; if (window.__n.fail) { const e = new Error('Too many requests. Please slow down and try again shortly.'); e.status = 429; e.code = 'rate_limited'; throw e; }
        return JSON.stringify({ dishes: p.dishes.map((d) => ({ id: d.id, best: [{ id: p.wines[1].id, why: 'It suits it.' }] })) }); }
      window.__n.wines++; return JSON.stringify({ wines: p.wines.map((w) => ({ id: w.id, body: 3, acid: 3, tannin: w.type === 'red' ? 3 : 0, sweet: 1 })) }); } };
    delete p.analysis; const rep = await SellerIntake.build(p); const g = SellerProspect.gaps();
    return { rep, g, tries: window.__n.dishes, said: SellerNotice.said ? SellerNotice.said().map((x) => x.text) : null };
  }, p);
  expect(r.rep.styled).toBe(p.wines.length); expect(r.rep.paired).toBe(0); expect(r.rep.unreadDishes).toBe(p.dishes.length);
  expect(r.tries).toBe(3);                                  // tried again before giving up
  expect(r.g.dishes.length).toBe(p.dishes.length); expect(r.g.wines.length).toBe(0);
  await page.getByTestId('seller-tab-brief').click().catch(() => {});
  const card = page.getByTestId('seller-unread'); await expect(card).toBeVisible(); await expect(card).toContainText(`${p.dishes.length} of ${p.dishes.length} dishes have no pour worked out`);
  await page.evaluate(() => { window.__n.fail = false; window.__n.wines = 0; });
  await page.getByTestId('seller-unread-finish').click();
  await expect(card).toHaveCount(0);
  const after = await page.evaluate(() => ({ g: SellerProspect.gaps().n, wines: window.__n.wines, paired: Object.keys(SellerProspect.file('upload').analysis.pairings).length, kept: JSON.parse(SellerDevice.get('vagency_p_p-short-1')).p.analysis.unread }));
  expect(after.g).toBe(0); expect(after.wines).toBe(0);     // the wines it had were not read again
  expect(after.paired).toBe(p.dishes.length); expect(after.kept).toEqual({ wines: [], dishes: [] });
  // An older reading noted nothing: there a dish with no pairing is unread.
  expect(await page.evaluate(() => { const q = JSON.parse(JSON.stringify(SellerProspect.file('upload'))); delete q.analysis.unread; q.analysis.pairings = {}; SellerProspect.put(q); return SellerProspect.gaps().dishes.length; })).toBe(p.dishes.length);
});

test('Their lists shows what was read, and a menu that never came in can be added', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  // The sample: every list as printed, nothing to add.
  await page.getByTestId('seller-tab-lists').click();
  await expect(page.getByTestId('seller-lists-wine')).toHaveCount(await page.evaluate(() => SellerProspect.lists().wines.length));
  expect(await page.getByTestId('seller-lists-dish').count()).toBeGreaterThan(5);
  await expect(page.getByTestId('seller-lists-add-menu')).toHaveCount(0);
  await page.getByTestId('seller-lists-search').fill('zzzz'); await expect(page.getByTestId('seller-lists-wine')).toHaveCount(0); await page.getByTestId('seller-lists-search').fill('');
  // A prospect whose menu was refused by the limit on calls: the reader waits and tries again rather than giving up.
  const p = PROSPECT(); p.id = 'p-nomenu-1'; p.dishes = []; p.analysis.pairings = {}; p.analysis.unread = { wines: [], dishes: [] };
  p.source = { at: 1, note: 'x', read: { list: { parts: 3, rows: 3, failed: [], empty: 0 }, menu: { parts: 2, rows: 0, failed: [{ label: 'menu.pdf, pages 1 to 2', why: 'Too many requests. Please slow down and try again shortly.' }, { label: 'menu.pdf, page 3', why: 'Too many requests.' }], empty: 0 } } };
  await page.evaluate((p) => { window.VINTEREST_SELLER_WAIT = 0; window.__n = { read: 0, pair: 0 };
    window.claude = { complete: async ({ purpose }) => {
      if (purpose === 'seller_read') { window.__n.read++; if (window.__n.read === 1) { const e = new Error('Too many requests. Please slow down and try again shortly.'); e.status = 429; e.code = 'rate_limited'; throw e; }
        return JSON.stringify({ dishes: [{ sec: 'Mains', n: 'Steak Frites', d: 'striploin, fries', pr: '48', main: 'beef' }, { sec: 'Mains', n: 'Roast Trout', d: 'brown butter', pr: '36', main: 'trout' }] }); }
      if (purpose === 'seller_prospect') { window.__n.pair++; return JSON.stringify({ dishes: [{ id: 'd-steak-frites', best: [{ id: 'w-catena-malbec', why: 'It suits.' }] }, { id: 'd-roast-trout', best: [{ id: 'w-tawse-riesling', why: 'It suits.' }] }] }); }
      return '{}'; } };
    SellerProspect.put(p); SellerProspect.keep(p); SellerMatch._tell(); }, p);
  await expect(page.getByTestId('seller-lists-n-dishes')).toContainText('No menu came in');
  await expect(page.getByTestId('seller-lists-lost-menu')).toContainText("2 of 2 parts of this file couldn't be read");
  await expect(page.getByTestId('seller-lists-none-menu')).toBeVisible();
  // The yellow tile goes to where the menu is added, with the cursor in the address box.
  await expect(page.getByTestId('seller-lists-n-dishes')).toContainText('Add their menu');
  await page.getByTestId('seller-lists-n-dishes').click();
  await expect(page.getByTestId('seller-lists-add-menu')).toBeInViewport(); await expect(page.getByTestId('seller-lists-url-menu')).toBeFocused();
  // The cocktails card starts folded: its tile opens it and lands on the same box.
  await page.getByTestId('seller-lists-n-cocktails').click();
  await expect(page.getByTestId('seller-lists-url-drinks')).toBeFocused();
  await page.getByTestId('seller-lists-input-menu').setInputFiles({ name: 'menu.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=', 'base64') });
  await page.getByTestId('seller-lists-read-menu').click();
  await expect(page.getByTestId('seller-lists-done')).toContainText('2 added');
  await expect(page.getByTestId('seller-lists-dish')).toHaveCount(2);
  const after = await page.evaluate(() => ({ n: window.__n, gaps: SellerProspect.gaps().n, paired: Object.keys(SellerProspect.file('upload').analysis.pairings), kept: JSON.parse(SellerDevice.get('vagency_p_p-nomenu-1')).p.dishes.length, wines: SellerProspect.lists().wines.length }));
  expect(after.n.read).toBe(2);                              // refused once, waited, read
  expect(after.n.pair).toBe(1); expect(after.gaps).toBe(0);  // only the new dishes were paired
  expect(after.paired.sort()).toEqual(['d-roast-trout', 'd-steak-frites']); expect(after.kept).toBe(2); expect(after.wines).toBe(3);
});

// ---- costs per prospect: Vinterest's own ledger, for its team only ----
test('what a prospect cost to run is counted per prospect, shared between devices, and shown only to the signed-in team', async ({ browser }) => {
  const rows = new Map(), users = { carey: 'grape-press-1', martin: 'cellar-door-2' }; let stamp = 0, costs = true;
  const serve = async (route) => { const req = route.request(), who = (() => { const [u, p] = Buffer.from((req.headers().authorization || '').replace(/^Basic /, ''), 'base64').toString().split(':'); return users[u] === p ? u : null; })(), b = JSON.parse(req.postData() || '{}');
    const out = (status, j) => route.fulfill({ status, headers: { 'content-type': 'application/json' }, body: JSON.stringify(j) });
    if (!who) return out(401, { error: 'no' });
    if (b.op === 'login') return out(200, { user: who });
    if (b.op === 'list' || b.op === 'index') return out(200, { prospects: [] });
    if (b.op === 'notes_list') return out(200, { costs, notes: costs ? [...rows.values()] : [] });
    if (b.op === 'notes_save') { const r = { agency: b.agency, kind: b.kind, key: b.key, value: b.value, updated_by: who, updated_at: 'stamp-' + (++stamp) }; rows.set([b.agency, b.kind, b.key].join('|'), r); return out(200, { ok: true, updated_at: r.updated_at }); }
    return out(400, {}); };
  const device = async () => { const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await ctx.newPage(); await page.route('**/agency-api', serve); await page.route('**chgwebmedia**', (r) => r.abort());
    await page.goto('http://localhost:4173/agency/'); await page.waitForSelector('[data-testid=seller-root]'); await page.evaluate(() => { SellerCosts.UP_MS = 10; }); return page; };
  const use = (page, purpose, model, usage) => page.evaluate(([purpose, model, usage]) => window.dispatchEvent(new CustomEvent('vinterest:claude-usage', { detail: { purpose, model, usage } })), [purpose, model, usage]);
  const a = await device(), b = await device();
  // Signed out: counted on the device, and no tab.
  await use(a, 'seller_brief', 'claude-opus-5-5', { input_tokens: 1000, output_tokens: 2000, cache_read_input_tokens: 10000 });
  await use(a, 'seller_ask', 'claude-sonnet-5-5', { input_tokens: 500, output_tokens: 100 });
  await use(a, 'team_vinny', 'claude-opus-5-5', { input_tokens: 9, output_tokens: 9 }); // not Agency's
  await use(a, 'seller_read', 'claude-sonnet-5-5', { input_tokens: 4000, output_tokens: 1000 }); // a list read for a prospect not built yet
  const first = await a.evaluate(() => ({ on: SellerCosts.on(), rows: SellerCosts.rows().map((r) => ({ id: r.id, calls: r.calls, usd: +r.usd.toFixed(4) })) }));
  expect(first.on).toBe(false); await expect(a.getByTestId('seller-tab-costs')).toHaveCount(0);
  // Opus at $4/$20: 1000 in, 10000 cached at a tenth, 2000 out = 0.004 + 0.004 + 0.04; Sonnet 5 at $2/$10: 0.001 + 0.001.
  expect(first.rows.find((r) => r.id === 'eloise')).toEqual({ id: 'eloise', calls: 2, usd: 0.05 });
  expect(first.rows.find((r) => r.id === '~new')).toEqual({ id: '~new', calls: 1, usd: 0.018 });
  // A prospect kept takes the lists read for it.
  await a.evaluate(() => SellerCosts.claim('p-test-1', 'Test Kitchen'));
  expect(await a.evaluate(() => SellerCosts.rows().map((r) => r.id).sort())).toEqual(['eloise', 'p-test-1']);
  // Signed in: the ledger goes up, a row per prospect for this device, and the tab is there.
  await a.evaluate(async () => { await SellerCloud.signIn('carey', 'grape-press-1'); await SellerShared.sync(); });
  await expect.poll(() => [...rows.values()].filter((r) => r.kind === 'cost').length).toBe(2);
  expect([...rows.values()].every((r) => r.agency === 'all' && /@[a-z0-9]{6,40}$/.test(r.key))).toBe(true);
  await a.getByTestId('seller-tab-costs').click();
  await expect(a.getByTestId('seller-costs-total')).toHaveText('$0.050'); await expect(a.getByTestId('seller-costs-line')).toHaveCount(2); await expect(a.getByTestId('seller-costs-prospect')).toHaveCount(2);
  // Martin's device adds to the same prospect: each sees the sum, and who spent it.
  await b.evaluate(async () => { await SellerCloud.signIn('martin', 'cellar-door-2'); await SellerShared.sync(); });
  await use(b, 'seller_ask', 'claude-sonnet-5-5', { input_tokens: 500, output_tokens: 100 });
  await expect.poll(() => [...rows.values()].filter((r) => r.kind === 'cost').length).toBe(3);
  const both = await b.evaluate(async () => { await SellerShared.sync(); const r = SellerCosts.of('eloise'); return { calls: r.calls, usd: +r.usd.toFixed(4), people: r.people.slice().sort() }; });
  expect(both).toEqual({ calls: 3, usd: 0.052, people: ['carey', 'martin'] });
  // Once the server says costs are not for this sign-in, the tab goes.
  costs = false; await b.evaluate(() => SellerShared.sync()); await b.reload(); await b.waitForSelector('[data-testid=seller-root]');
  expect(await b.evaluate(() => SellerCosts.on())).toBe(false); await expect(b.getByTestId('seller-tab-costs')).toHaveCount(0);
});

test('the Worker takes a cost row only in its own shape, and stops serving them when AGENCY_COSTS is 0', async () => {
  const path = require('path'), fs = require('fs');
  const worker = (await import(require('url').pathToFileURL((() => { const c = path.join(require('os').tmpdir(), `worker-costs-${process.pid}.mjs`); fs.copyFileSync(path.join(__dirname, '..', '_worker.js'), c); return c; })()).href + `?t=${Date.now()}`)).default;
  const real = globalThis.fetch, stored = [{ agency: 'all', kind: 'cost', key: 'p-a@abc12345', value: { by: {} } }, { agency: 'awsm', kind: 'position', key: 'house', value: 'icon' }];
  globalThis.fetch = async (u, init = {}) => new Response(JSON.stringify(init.method === 'POST' ? [{ updated_at: 't1' }] : stored), { status: 200, headers: { 'content-type': 'application/json' } });
  const env = { AGENCY_USERS: '{"carey":"grape-press-1"}', SUPABASE_URL: 'https://db.example', SUPABASE_SECRET_KEY: 'k', ASSETS: { fetch: async () => new Response('', { status: 404 }) } };
  const call = async (b, e = env) => { const r = await worker.fetch(new Request('https://vinterest.pages.dev/agency-api', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://vinterest.pages.dev', authorization: 'Basic ' + Buffer.from('carey:grape-press-1').toString('base64') }, body: JSON.stringify(b) }), e, { waitUntil() {} }); return { status: r.status, j: await r.json() }; };
  try {
    expect((await call({ op: 'notes_save', agency: 'all', kind: 'cost', key: 'p-a@abc12345', value: { name: 'A', by: {} } })).status).toBe(200);
    for (const bad of [{ agency: 'awsm', key: 'p-a@abc12345', value: {} }, { agency: 'all', key: 'p-a', value: {} }, { agency: 'all', key: 'p-a@abc12345', value: 'x' }, { agency: 'all', key: 'p-a@abc12345', value: { x: 'y'.repeat(20001) } }])
      expect((await call({ op: 'notes_save', kind: 'cost', ...bad })).status).toBe(400);
    const on = await call({ op: 'notes_list' }); expect(on.j.costs).toBe(true); expect(on.j.notes.map((n) => n.kind)).toEqual(['cost', 'position']);
    const off = await call({ op: 'notes_list' }, { ...env, AGENCY_COSTS: '0' }); expect(off.j.costs).toBe(false); expect(off.j.notes.map((n) => n.kind)).toEqual(['position']);
  } finally { globalThis.fetch = real; }
});

test('a site whose menus sit on a page called Dine has that page read as its menu', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const r = await page.evaluate(() => { const s = SellerIntake.sort({ url: 'https://inn.example/', links: [{ href: 'https://inn.example/dine', text: 'DINE' }, { href: 'https://inn.example/wine-cellar', text: 'WINE CELLAR' }, { href: 'https://inn.example/spa', text: 'SPA' }, { href: 'https://inn.example/restaurant', text: 'Our restaurant' }] });
    return { menu: s.menu.map((l) => l.href), list: s.list.map((l) => l.href), prices: SellerIntake.prices('SEA SCALLOPS\n39\ncauliflower\nTURBOT\n62\nBEEF\n85\nLAMB\n69\nPORK\n62\nRISOTTO\n60') }; });
  expect(r.menu.sort()).toEqual(['https://inn.example/dine', 'https://inn.example/restaurant']); expect(r.list).toEqual(['https://inn.example/wine-cellar']); expect(r.prices).toBeGreaterThanOrEqual(6);
});

test("a menu that is a web page is added on Their lists from its address", async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const asked = []; let text = 'DINNER\nSEA SCALLOPS\n39\ncauliflower, winter truffle\nTURBOT\n62\nvanilla parsnip\n'.repeat(6);
  await page.route('**/agency-fetch', (r) => { const b = JSON.parse(r.request().postData() || '{}'); asked.push(b);
    return r.fulfill({ status: 200, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'page', url: b.url, host: 'inn.example', title: 'Dine', text, links: [] }) }); });
  const p = PROSPECT(); p.id = 'p-webmenu-1'; p.dishes = []; p.analysis.pairings = {}; p.analysis.unread = { wines: [], dishes: [] };
  await page.evaluate((p) => { window.VINTEREST_SELLER_WAIT = 0; window.__sent = [];
    window.claude = { complete: async ({ purpose, messages }) => {
      if (purpose === 'seller_read') { window.__sent.push(messages[0].content[0].text || ''); return JSON.stringify({ dishes: [{ sec: 'Dinner', n: 'Sea Scallops', d: 'cauliflower', pr: '39', main: 'scallop' }, { sec: 'Dinner', n: 'Turbot', d: 'parsnip', pr: '62', main: 'turbot' }] }); }
      if (purpose === 'seller_prospect') return JSON.stringify({ dishes: [{ id: 'd-sea-scallops', best: [{ id: 'w-tawse-riesling', why: 'It suits.' }] }, { id: 'd-turbot', best: [{ id: 'w-tawse-riesling', why: 'It suits.' }] }] });
      return '{}'; } };
    SellerProspect.put(p); SellerProspect.keep(p); SellerMatch._tell(); }, p);
  await page.getByTestId('seller-tab-lists').click();
  // A page with nothing on it is said to be empty, and nothing is added.
  const full = text; text = 'Loading';
  await page.getByTestId('seller-lists-url-menu').fill('inn.example/dine'); await page.getByTestId('seller-lists-fetch-menu').click();
  await expect(page.getByTestId('seller-lists-error')).toContainText('nothing on it to read'); await expect(page.getByTestId('seller-lists-read-menu')).toHaveCount(0);
  text = full;
  await page.getByTestId('seller-lists-fetch-menu').click();
  await page.getByTestId('seller-lists-read-menu').click();
  await expect(page.getByTestId('seller-lists-done')).toContainText('2 added'); await expect(page.getByTestId('seller-lists-dish')).toHaveCount(2);
  expect(asked[0]).toEqual({ url: 'https://inn.example/dine', file: true });
  expect(await page.evaluate(() => window.__sent[0])).toContain('SEA SCALLOPS');
});

test("on the check screen, a menu that didn't come in is added from the address of its page, and the wine list isn't read again", async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  await page.route('**/agency-fetch', (r) => { const b = JSON.parse(r.request().postData() || '{}');
    return r.fulfill({ status: 200, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'page', url: b.url, host: 'inn.example', title: 'Dine', text: 'DINNER\nSEA SCALLOPS\n39\ncauliflower, winter truffle\nTURBOT\n62\nvanilla parsnip\n'.repeat(6), links: [] }) }); });
  await page.evaluate(() => { window.__n = { list: 0, menu: 0 };
    window.claude = { complete: async ({ purpose, messages }) => { const c = messages[0].content, text = Array.isArray(c) ? c.map((x) => x.text || '').join('\n') : c;
      if (purpose === 'seller_read') { if (/SEA SCALLOPS/.test(text)) { window.__n.menu++; return JSON.stringify({ dishes: [{ sec: 'Dinner', n: 'Sea Scallops', d: 'cauliflower', pr: '39', main: 'scallop' }, { sec: 'Dinner', n: 'Turbot', d: 'parsnip', pr: '62', main: 'turbot' }] }); }
        window.__n.list++; return JSON.stringify({ wines: [{ sec: 'White', p: 'Tawse', n: 'Riesling', v: '2022', t: 'white', r: 'Niagara', c: 'Canada', g: ['Riesling'], gb: 'label', bt: '62' }, { sec: 'Red', p: 'Catena', n: 'Malbec', v: '2021', t: 'red', r: 'Mendoza', c: 'Argentina', g: ['Malbec'], gb: 'label', gl: '16', bt: '70' }] }); }
      return '{}'; } }; });
  await page.getByTestId('seller-prospects').click(); await page.getByTestId('seller-new-prospect').click();
  await page.getByTestId('seller-intake-name').fill('The Inn');
  await page.getByTestId('seller-intake-list-input').setInputFiles({ name: 'wine-list.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n<< /Type /Page >>\n%%EOF') });
  // The form takes an address for any list, beside a file.
  await expect(page.getByTestId('seller-intake-menu-url')).toBeVisible();
  await page.getByTestId('seller-intake-read').click();
  await expect(page.getByTestId('seller-intake-review')).toContainText('The Inn: 2 wines');
  await expect(page.getByTestId('seller-intake-more')).toContainText('No menu came in');
  await page.getByTestId('seller-intake-more-menu-url').fill('inn.example/dine'); await page.getByTestId('seller-intake-more-menu-fetch').click();
  await page.getByTestId('seller-intake-more-read-menu').click();
  await expect(page.getByTestId('seller-intake-review')).toContainText('The Inn: 2 wines, 2 dishes');
  await expect(page.getByTestId('seller-intake-n-dishes')).toContainText('2');
  expect(await page.evaluate(() => window.__n)).toEqual({ list: 1, menu: 1 });
});

// ---- by the glass follows their own pours (Martin, 8 Dec 2026) ----
test("a glass of ours lands inside what they pour: best at the low end, and never over their most expensive glass", async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const p = PROSPECT(); p.id = 'p-glass-1';
  // Their pours run $12 to $30: three reds and two whites by the glass.
  p.wines = [['Red', 'Catena', 'Malbec', 'red', 'Mendoza', 'Argentina', 'Malbec', '12', '48'], ['Red', 'Tawse', 'Gamay', 'red', 'Niagara', 'Canada', 'Gamay', '18', '72'], ['Red', 'Louis Jadot', 'Bourgogne Pinot Noir', 'red', 'Burgundy', 'France', 'Pinot Noir', '30', '120'],
    ['White', 'Tawse', 'Riesling', 'white', 'Niagara', 'Canada', 'Riesling', '13', '52'], ['White', 'Domaine Laroche', 'Chablis', 'white', 'Chablis', 'France', 'Chardonnay', '24', '96'], ['Red', 'Marchesi di Barolo', 'Barolo', 'red', 'Piedmont', 'Italy', 'Nebbiolo', '', '260'], ['Red', 'Antinori', 'Tignanello', 'red', 'Tuscany', 'Italy', 'Sangiovese', '', '420']]
    .map(([section, producer, name, type, region, country, g, glass, bottle], k) => ({ id: 'w-g' + k, section, producer, name, vintage: '2021', type, region, country, grapes: [g], grapes_basis: 'label', glass: glass ? '$' + glass : '', bottle: '$' + bottle }));
  p.analysis = { at: 1, styles: Object.fromEntries(p.wines.map((w) => [w.id, { body: w.type === 'red' ? 3 : 2, acid: 3, tannin: w.type === 'red' ? 3 : 0, sweet: 1 }])), retail: {}, pairings: {}, unread: { wines: [], dishes: [] } };
  const r = await page.evaluate((p) => { SellerProspect.put(p); const fits = SellerCatalogue.wines().map((i) => SellerMatch.fit(i)).filter((f) => f && !f.out && f.v2);
    const line = (f) => f.btg.parts.find((x) => x.id === 'price').lines.find((l) => /^About /.test(l.text));
    return { n: fits.length, glass: fits.filter((f) => f.btg).map((f) => ({ kind: f.shape.kind, colour: String(f.shape.colour || '').toLowerCase(), g: f.landing.glass, score: f.btg.score, pts: line(f) ? line(f).pts : null, max: f.btg.parts.find((x) => x.id === 'price').max, text: line(f) ? line(f).text : '', lead: f.btg.score >= SellerMatch.LEAD })),
      no: fits.filter((f) => f.noGlass).map((f) => ({ g: f.noGlass.glass, top: f.noGlass.top, btg: !!f.btg, score: f.score, list: f.list })) }; }, p);
  expect(r.glass.length).toBeGreaterThan(5); expect(r.no.length).toBeGreaterThan(0);
  // Nothing is scored as a pour above their most expensive pour of its kind (Martin, 18 Dec 2026: no stretch past it), and those bottles stand on their list fit alone.
  const still = r.glass.filter((x) => ['red', 'white'].includes(x.colour) && x.kind !== 'sparkling' && !['sweet', 'fortified'].includes(x.kind));
  for (const x of still) expect(x.g).toBeLessThanOrEqual((x.colour === 'red' ? 30 : 24) + 0.01);
  for (const x of r.no.filter((x) => x.g != null)) { expect(x.g).toBeGreaterThan(x.top); expect(x.btg).toBe(false); expect(x.score).toBe(x.list); }
  // The lower the glass, the more the price line earns (as a share of what it can), and the top of their range never leads.
  const reds = still.filter((x) => x.colour === 'red' && x.pts != null).sort((a, b) => a.g - b.g);
  expect(reds.length).toBeGreaterThan(3);
  for (let k = 1; k < reds.length; k++) if (reds[k].g > reds[k - 1].g + 0.5) expect(reds[k].pts / reds[k].max).toBeLessThanOrEqual(reds[k - 1].pts / reds[k - 1].max + 0.011);
  expect(reds[0].text).toMatch(/low end|under their cheapest/);
  for (const x of reds.filter((x) => x.g > 12 + 0.75 * 18)) expect(x.lead).toBe(false);
});

// ---- a long list: the wait follows its size, and the rep can leave while Vinny builds ----
test("building a long list says how long it will take, lets the rep carry on, and Vinny's notice opens the prospect when it's ready", async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const eta = await page.evaluate(() => ({ small: SellerIntake.eta({ wines: new Array(60), dishes: new Array(9) }).words, big: SellerIntake.eta({ wines: new Array(1898), dishes: [] }) }));
  expect(eta.small).toBe('under a minute'); expect(eta.big.calls).toBe(48); expect(eta.big.words).toBe('about 11 minutes');
  await page.evaluate(() => { window.VINTEREST_SELLER_WAIT = 0; window.__go = null; window.__open = []; SellerIntake.SECS_A_CALL = 400; // so two calls count as a long wait
    window.claude = { complete: async ({ purpose, messages }) => { const c = messages[0].content, text = Array.isArray(c) ? c.map((x) => x.text || '').join('\n') : c;
      if (purpose === 'seller_read') return JSON.stringify({ wines: [{ sec: 'White', p: 'Tawse', n: 'Riesling', v: '2022', t: 'white', r: 'Niagara', c: 'Canada', g: ['Riesling'], gb: 'label', bt: '62' }, { sec: 'Red', p: 'Catena', n: 'Malbec', v: '2021', t: 'red', r: 'Mendoza', c: 'Argentina', g: ['Malbec'], gb: 'label', gl: '16', bt: '70' }] });
      if (purpose === 'seller_prospect') { window.__open.push(SellerProspect.openId()); await new Promise((ok) => { window.__go = ok; }); const ws = [...text.matchAll(/^(w-[a-z0-9-]+) \|/gm)].map((m) => m[1]); return JSON.stringify({ wines: ws.map((id) => ({ id, body: 3, acid: 3, tannin: 2, sweet: 1, retail: 30 })) }); }
      return '{}'; } }; });
  await page.getByTestId('seller-prospects').click(); await page.getByTestId('seller-new-prospect').click();
  await page.getByTestId('seller-intake-name').fill('Long Hall');
  await page.getByTestId('seller-intake-list-input').setInputFiles({ name: 'wine-list.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n<< /Type /Page >>\n%%EOF') });
  await page.getByTestId('seller-intake-read').click(); await page.getByTestId('seller-intake-build').click();
  await expect(page.getByTestId('seller-intake-eta')).toHaveText('about two minutes'); await expect(page.getByTestId('seller-intake-progress')).toContainText('0 of 1 parts');
  // Leave: the screen closes on the prospect that was open before, and Vinny says he's still at it.
  await page.getByTestId('seller-intake-leave').click();
  await expect(page.getByTestId('seller-intake')).toHaveCount(0);
  expect(await page.evaluate(() => ({ open: SellerProspect.openId(), during: window.__open, kept: Object.keys(JSON.parse(SellerDevice.get('vagency_prospects_v2') || '{"items":{}}').items).length }))).toMatchObject({ open: 'eloise', kept: 0 });
  await expect(page.getByTestId('seller-notice').filter({ hasText: "I'll tell you when it's ready" })).toBeVisible();
  // The bar at the top says what is running and how far it is.
  await expect(page.getByTestId('seller-progress-build')).toContainText('Building Long Hall'); await expect(page.getByTestId('seller-progress-build')).toContainText('0 of 1 parts');
  expect(Number(await page.getByTestId('seller-progress-build').getByRole('progressbar').getAttribute('aria-valuenow'))).toBeLessThan(90);
  // It finishes: kept, not opened under the rep, and the notice opens it.
  await page.evaluate(() => window.__go());
  await expect(page.getByTestId('seller-notice').filter({ hasText: 'Long Hall is ready' })).toBeVisible();
  await expect(page.getByTestId('seller-progress-build')).toHaveCount(0);
  expect(await page.evaluate(() => SellerProspect.openId())).toBe('eloise');
  await page.getByTestId('seller-notice').filter({ hasText: 'Long Hall is ready' }).getByTestId('seller-notice-go').click();
  await expect.poll(() => page.evaluate(() => (SellerProspect.openId() || '').startsWith('p-long-hall'))).toBe(true);
  expect(await page.evaluate(() => Object.keys(SellerProspect.file('upload').analysis.styles).length)).toBe(2);
});

test('the bar at the top says how long is left from how fast the parts have come back', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  await expect(page.getByTestId('seller-progress')).toHaveCount(0);
  const r = await page.evaluate(() => { const at = 1000000, b = { name: 'X', did: 12, total: 48, eta: { secs: 660 }, at };
    return { part: SellerWork.left(b, at + 120000), none: SellerWork.left({ ...b, did: 0 }, at + 60000), words: [SellerWork.words(30), SellerWork.words(80), SellerWork.words(360)] }; });
  expect(r.part).toBe(360); expect(r.none).toBe(600);
  // The bar moves with the clock between parts, never past the next part, never full: a quarter done and two minutes in reads 25%.
  const f = await page.evaluate(() => { const at = 1000000, b = { did: 12, total: 48, eta: { secs: 660 }, at }, z = { did: 0, total: 4, eta: { secs: 400 }, at };
    return { part: SellerWork.frac(b, at + 120000), start: SellerWork.frac(z, at), mid: SellerWork.frac(z, at + 50000), late: SellerWork.frac(z, at + 900000) }; });
  expect(f.part).toBeCloseTo(0.25, 2); expect(f.start).toBe(0); expect(f.mid).toBeCloseTo(0.125, 2); expect(f.late).toBeCloseTo(0.225, 3);
  // Finishing a reading and Vinny's writing fill the same way, from their own parts.
  const jobs = await page.evaluate(() => { SellerProspect.finishing = true; SellerProspect.progress = { did: 1, total: 4, at: Date.now(), eta: { secs: 160 } };
    const g = SellerWork.jobs(); SellerProspect.finishing = false; SellerProspect.progress = null; return g; });
  expect(jobs[0].k).toBe('finish'); expect(jobs[0].total).toBe(4); expect(jobs[0].frac).toBeGreaterThanOrEqual(0.25); expect(r.words).toEqual(['under a minute left', 'about a minute left', 'about 6 minutes left']);
});

test('pairing from the dish agrees with the textbook: every classic pair passes, every clash fails, and the better wine scores higher', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const G = require('./fixtures/pairing-gold.json');
  const r = await page.evaluate((G) => {
    const sh = (k) => ({ ...G.wines[k], text: G.wines[k].text || '', grapes: [G.wines[k].lead] });
    const run = (w, d) => { const s = sh(w); return SellerPair.score(s, G.dishes[d], SellerPair.evidence(null, s)); };
    return {
      good: G.good.filter(([w, d]) => !run(w, d).ok).map((x) => x.join(' + ')),
      clash: G.clash.filter(([w, d]) => run(w, d).ok).map((x) => x.join(' + ')),
      order: G.order.filter(([d, a, b]) => !(run(a, d).score > run(b, d).score)).map((x) => x.join(': ')),
      why: SellerPair.why(run('napaCab', 'oysters')),
    };
  }, G);
  expect(r.good).toEqual([]); expect(r.clash).toEqual([]); expect(r.order).toEqual([]);
  expect(r.why).toMatch(/tannin|red/i);
  // A mustard crust isn't chilli: the reading's own "spicy" never makes a red clash with lamb or beef.
  const lamb = await page.evaluate(() => SellerPair.score({ kind: 'red', lead: 'Cabernet Sauvignon', text: '', grapes: [], style: { body: 5, acid: 3, tannin: 5, sweet: 1 } },
    { name: 'Lamb rack', desc: 'pistachio, maple, pommery mustard', section: 'Entrees', main: 'lamb', flav: ['rich', 'spicy'] }, []));
  expect(lamb.ok).toBe(true);
});

test("Vinny's second opinion on a pairing: a pair he calls poor or a clash is neither shown nor written for", async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const r = await page.evaluate(() => {
    const f = SellerMatch.shortlist()[0], s = f.suits, a = s[0], b = s[1];
    const pairs = [{ f, s: a }, { f, s: b }];
    const prompt = SellerPairCheck.prompt(pairs);
    const got = SellerPairCheck.clean({ pairs: [{ n: 1, v: 'clash', why: 'Tannin with raw fish' }, { n: 2, v: 'good', why: 'Fine' }, { n: 9, v: 'good' }, { n: 2, v: 'maybe' }] }, pairs);
    SellerProspect.note('pairs', got);
    const shown = SellerMatch.shown(f.item, s).map((x) => x.dish.id), written = SellerMatch.toWrite(s, 5, f.item).map((x) => x.dish.id);
    const pend = SellerPairCheck.pending([f]).map((p) => p.s.dish.id);
    SellerProspect.note('pairs', null);
    return { prompt, keys: Object.keys(got).length, hidA: !shown.includes(a.dish.id) && !written.includes(a.dish.id), keptB: shown.includes(b.dish.id), pendA: pend.includes(a.dish.id), pendB: pend.includes(b.dish.id) };
  });
  expect(r.prompt).toContain('1 | '); expect(r.prompt).not.toContain('{{pairs}}');
  expect(r.keys).toBe(2); expect(r.hidA).toBe(true); expect(r.keptB).toBe(true);
  // Once read, a pair isn't asked about again.
  expect(r.pendA).toBe(false); expect(r.pendB).toBe(false);
});

test('each dish in a pitch shows how sure we are of the pairing: its score, its band and Vinny\'s check', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const r = await page.evaluate(() => {
    SellerMatch.GLASS_FIRST = true; SellerMatch._tell();
    const f = SellerMatch.shortlist().find((x) => x.suits.length) , d = f.suits[0];
    SellerProspect.note('pairs', { [`${f.item.id}|${d.dish.id}`]: { v: 'good', why: 'Bright acidity cuts the butter' } });
    const P = SellerMatch.pitch(f), x = P.pairings.find((p) => p.dish.id === d.dish.id);
    return { id: f.item.id, pair: x.pair, check: x.check && x.check.v, scored: P.pairings.every((p) => typeof p.pair === 'number' && p.pair >= SellerPair.PASS && p.pair <= 100), why: x.pairFor.length };
  });
  expect(r.scored).toBe(true); expect(r.check).toBe('good'); expect(r.why).toBeGreaterThan(0);
  // On screen: the figure, its band and Vinny's verdict beside the dish, with a key that says what the number is.
  await page.getByTestId('seller-tab-shortlist').click();
  const b = page.getByTestId('seller-bottle').filter({ has: page.getByTestId('seller-pair-score') }).first();
  await expect(b.getByTestId('seller-pair-key')).toContainText('out of 100');
  await expect(b.getByTestId('seller-pair-figure').first()).toHaveText(/^\d+$/);
  await expect(b.getByTestId('seller-pair-score').first()).toContainText(/Pairing · (Classic|Strong|Works)/);
  // The sample (the earlier scoring) has no pairing score, and shows none.
  await page.evaluate(() => { SellerProspect.note('pairs', null); SellerMatch.GLASS_FIRST = false; SellerMatch._tell(); });
  await expect(page.getByTestId('seller-pair-score')).toHaveCount(0);
});

// On a phone's home screen (docs/seller.md "On the home screen"): installable, and it reloads onto a newer deploy when
// it comes back to the screen, never while Vinny is still at work in the tab.
test('Agency installs to a home screen and reloads onto a newer deploy', async ({ context, page }) => {
  const fs = require('fs'), path = require('path'), dist = path.join(__dirname, '..', 'dist');
  await open(page, { width: 390, height: 844 });
  const cdp = await context.newCDPSession(page);
  const man = await cdp.send('Page.getAppManifest');
  expect(man.errors).toEqual([]); expect(man.url).toContain('/agency/manifest.webmanifest');
  expect((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors).toEqual([]);
  const m = JSON.parse(fs.readFileSync(path.join(dist, 'agency/manifest.webmanifest'), 'utf8'));
  expect(m.start_url).toBe('/agency/'); expect(m.display).toBe('standalone');
  for (const icon of m.icons) expect(fs.existsSync(path.join(dist, icon.src))).toBe(true);
  await expect(page.locator('link[rel=apple-touch-icon]')).toHaveAttribute('href', '/agency/icons/apple-touch-icon.png');
  // The version the page loaded is the one the build wrote.
  const v = JSON.parse(fs.readFileSync(path.join(dist, 'agency/version.json'), 'utf8')).v;
  expect(await page.evaluate(() => document.querySelector('script[src*="seller.js?v="]').src.split('v=')[1])).toBe(v);
  const back = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  // The same version: nothing happens.
  await page.evaluate(() => { window.__still = 1; }); await back(); await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.__still)).toBe(1);
  // A newer one while Vinny is writing: it waits.
  await page.route('**/agency/version.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ v: 'newer' }) }));
  await page.evaluate(() => { window.__jobs = SellerWork.jobs; SellerWork.jobs = () => [{ k: 'brief' }]; }); await back(); await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.__still)).toBe(1);
  // Once it's done, coming back to the screen loads the new one.
  await page.evaluate(() => { SellerWork.jobs = window.__jobs; });
  await Promise.all([page.waitForEvent('load'), back()]);
  expect(await page.evaluate(() => window.__still)).toBeUndefined();
});

// One grape, two wines (Carey, 10 Dec 2026, on The Barbary): an Alsace Pinot Gris is not the Pinot Grigio a guest asks
// for, so the fit never says "5 wines led by Pinot Grigio" beside "No Pinot Grigio on the list"; and a list with only a
// white Rioja says "No red Rioja", never "No Rioja" beside "1 wine from Rioja".
test('a wine is named as it is sold: Pinot Gris is not counted as Pinot Grigio, a white Rioja is not a red one', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  const out = await page.evaluate((p) => {
    p.id = 'p-gris'; p.venue = { ...p.venue, name: 'Gris Bistro', country: 'GB', currency: { sym: '£', code: 'GBP' } };
    const W = (id, o) => ({ id, vintage: 2021, type: 'white', section: 'White', bottle: '£48', ...o });
    p.wines.push(W('w-trimbach-pg', { producer: 'Trimbach', name: 'Pinot Gris Réserve', region: 'Alsace', country: 'France', grapes: ['Pinot Gris'] }),
      W('w-zind-pg', { producer: 'Zind-Humbrecht', name: 'Pinot Gris Roche Calcaire', region: 'Alsace', country: 'France', grapes: ['Pinot Gris'] }),
      W('w-lopez-blanco', { producer: 'López de Heredia', name: 'Viña Gravonia Blanco', region: 'Rioja', country: 'Spain', grapes: ['Viura'] }));
    p.wines.forEach((w) => { p.analysis.styles[w.id] = p.analysis.styles[w.id] || { body: 3, acid: 3, tannin: 0, sweet: 1 }; });
    SellerProspect.put(p);
    const M = SellerMatch, said = (x) => M.shape(x).said;
    const titles = M.openings().map((o) => o.title), notes = Object.fromEntries(M.openings().filter((o) => o.note).map((o) => [o.title, o.note]));
    const grigio = { producer: 'Alois Lageder', name: 'Pinot Grigio', region: 'Alto Adige', country: 'Italy', grapes: ['Pinot Grigio'], type: 'white' };
    return { gris: said({ name: 'Pinot Gris', country: 'France', grapes: ['Pinot Gris'] }), oregon: said({ name: 'Pinot Gris', country: 'USA', grapes: ['Pinot Grigio'] }), italy: said(grigio),
      friuli: said({ name: 'Pinot Grigio', country: 'Slovenia', grapes: ['Pinot Gris'] }), lead: M.shape({ grapes: ['Pinot Gris'], country: 'France' }).lead, titles, notes, gs: SellerFit.stats().gs };
  }, PROSPECT());
  expect(out).toMatchObject({ gris: 'Pinot Gris', oregon: 'Pinot Gris', italy: 'Pinot Grigio', friuli: 'Pinot Grigio', lead: 'Pinot Grigio' });
  // Their two Alsace bottles are counted as white Pinot Gris, never as Pinot Grigio.
  expect(out.gs['Pinot Gris|white']).toBe(2); expect(out.gs['Pinot Grigio|white']).toBeUndefined();
  expect(out.titles).toContain('No red Rioja on the list');
  // What the buyer would say back is there as a note beside the finding.
  expect(out.notes['No red Rioja on the list']).toMatch(/Gravonia.*white Rioja/);
  expect(out.notes['No Pinot Grigio on the list']).toMatch(/Trimbach|Zind.*same grape.*Pinot Gris/); expect(out.titles).not.toContain('No Rioja on the list');
});

test("Martin's notes of 10 December: one file for every list, 30 cases to pour by the glass, nothing presented that we can't deliver or that's on the LCBO's shelves when left out, and never a second pour of one style", async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**chgwebmedia**', (r) => r.abort());
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('http://localhost:4173/agency/?agency=charton'); await page.waitForSelector('[data-testid=seller-root]');
  // A restaurant like Fat Rabbit: a Cava and a Niagara pét-nat by the glass, reds and whites by the glass and the bottle.
  const p = PROSPECT(); p.id = 'p-martin-10';
  p.venue = { ...p.venue, name: 'Rabbit Test', city: 'Toronto', region: 'Ontario' };
  p.wines = [['Sparkling', 'Pares Balta', 'Cava NV', 'sparkling', 'Penedès', 'Spain', 'Xarel-lo', '15', '75'], ['Sparkling', 'Mason', "Farmer's Wine Pét-Nat", 'sparkling', 'Niagara', 'Canada', 'Cabernet Sauvignon', '16', '76'],
    ['White', 'Vietti', 'Arneis Roero', 'white', 'Piedmont', 'Italy', 'Arneis', '17', '80'], ['White', 'Celler Frisach', "L'Abrunet Blanc", 'white', 'Terra Alta', 'Spain', 'Garnacha Blanca', '15', '70'],
    ['Red', 'Le Pur Fruit de Causse', 'Malbec', 'red', 'Cahors', 'France', 'Malbec', '16', '76'], ['Red', 'D. Ferrand', 'Mistral', 'red', 'Rhône', 'France', 'Grenache', '17', '80'], ['Red', 'Tawse', 'Gamay', 'red', 'Niagara', 'Canada', 'Gamay', '', '90'], ['Red', 'Produttori', 'Barbaresco', 'red', 'Piedmont', 'Italy', 'Nebbiolo', '', '160']]
    .map(([section, producer, name, type, region, country, g, glass, bottle], k) => ({ id: 'w-m' + k, section, producer, name, vintage: type === 'sparkling' ? null : '2021', type, region, country, grapes: [g], grapes_basis: 'label', glass: glass ? '$' + glass : '', bottle: '$' + bottle }));
  p.analysis = { at: 1, styles: Object.fromEntries(p.wines.map((w) => [w.id, { body: w.type === 'red' ? 3 : 2, acid: 3, tannin: w.type === 'red' ? 3 : 0, sweet: 1 }])), retail: {}, pairings: {}, unread: { wines: [], dishes: [] } };
  const r = await page.evaluate((p) => { SellerProspect.put(p); SellerMatch.setRetail(true);
    const all = SellerMatch.all(), sup = (f) => SellerCatalogue.supply(f.item), shown = () => [...SellerMatch.shortlist(), ...SellerMatch.answered().flatMap((o) => o.wines)];
    const nothing = all.filter((f) => f.item.kind === 'wine' && ['none', 'store'].includes(sup(f).k));
    const avail = (f) => SellerFit.available(f.item);
    const glass = all.filter((f) => !f.out && f.btg), few = all.filter((f) => !f.out && f.item.kind === 'wine' && avail(f) != null && avail(f) < SellerFit.POUR_MIN);
    const cavas = all.filter((f) => !f.out && f.btg && /cava/i.test(SellerCatalogue.short(f.item)));
    const twins = glass.filter((f) => SellerFit.alike(f.shape).length);
    const out = { nothing: nothing.length, nothingOut: nothing.every((f) => /Nothing in/.test(f.out || '')), nothingShown: shown().filter((f) => ['none', 'store'].includes(sup(f).k)).length,
      glassMin: glass.every((f) => avail(f) == null || avail(f) >= 30), few: few.length, fewNoGlass: few.every((f) => !f.btg) && few.some((f) => f.noGlass && f.noGlass.min === 30),
      cava: cavas.map((f) => f.btg.replaces ? f.btg.replaces.producer : f.btg.parts.find((x) => x.id === 'place').lines.some((l) => /Pares Balta.*same style \(Cava\)/.test(l.text)) ? 'said' : 'neither'),
      twins: twins.length, twinsOk: twins.every((f) => !f.btg.replaces || SellerFit.alike(f.shape).some((x) => x.w.id === f.btg.replaces.id)), twinsNoNew: twins.every((f) => !f.fills.some((o) => o.kind === 'glass' && !o.swap)) };
    // Leave out: nothing a guest can buy at the LCBO, the general list or its Vintages, seasonal and specialty releases.
    SellerMatch.setRetail(false); const R = SellerMatch.retail();
    out.shelf = R.shelf; out.short = R.short; out.leftShown = shown().filter((f) => R.shelf.includes(f.item.listing)).length; out.why = (SellerMatch.all().find((f) => f.item.listing === 'Vint' && f.item.kind === 'wine') || {}).out;
    out.kept = SellerMatch.all().filter((f) => !f.out && ['CONS', 'HVC', 'MISC'].includes(f.item.listing)).length;
    SellerMatch.setRetail(true); return out; }, p);
  expect(r.nothing).toBeGreaterThan(0); expect(r.nothingOut).toBe(true); expect(r.nothingShown).toBe(0);
  expect(r.glassMin).toBe(true); expect(r.few).toBeGreaterThan(0); expect(r.fewNoGlass).toBe(true);
  expect(r.cava.length).toBeGreaterThan(0); expect(r.cava.every((x) => x === 'Pares Balta' || x === 'said')).toBe(true); // in place of their Cava, never beside it or the pét-nat
  expect(r.twins).toBeGreaterThan(0); expect(r.twinsOk).toBe(true); expect(r.twinsNoNew).toBe(true);
  expect(r.shelf).toEqual(expect.arrayContaining(['Core', 'VE', 'Vint', 'SEAS', 'XMAS', 'SPCHS'])); expect(r.short).toBe('LCBO shelf');
  expect(r.leftShown).toBe(0); expect(r.why).toMatch(/LCBO shelves, left out for this visit/); expect(r.kept).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('one file holds everything: a single PDF is read for the wines, the dishes, the cocktails and the spirits and beer, and its pages aren\'t each called empty', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  await page.evaluate(() => { window.__calls = []; window.claude = { complete: async ({ purpose, messages }) => { const c = messages[0].content, text = typeof c === 'string' ? c : c.find((b) => b.type === 'text').text;
    window.__calls.push({ purpose, text, page: (/pages? (\d)/.exec(text) || [])[1] });
    if (purpose !== 'seller_read') return '{}';
    const first = /pages? 1\b/.test(text); // the wines are on pages 1 to 2, the food and the bar on pages 3 to 4
    if (/"wines":\[/.test(text)) return JSON.stringify({ wines: first ? [{ sec: 'Red', p: 'Catena', n: 'Malbec', v: '2021', t: 'red', r: 'Mendoza', c: 'Argentina', g: ['Malbec'], gb: 'label', gl: '16', bt: '70' }, { sec: 'White', p: 'Domaine Laroche', n: 'Chablis', v: '2022', t: 'white', r: 'Chablis', c: 'France', g: ['Chardonnay'], gb: 'label', bt: '95' }] : [] });
    if (/"dishes":\[/.test(text)) return JSON.stringify({ dishes: first ? [] : [{ sec: 'Mains', n: 'Steak Frites', d: 'striploin', pr: '48', main: 'beef', cook: 'grilled', flav: ['rich'] }] });
    if (/"items":\[/.test(text)) return JSON.stringify({ items: first ? [] : [{ k: 'beer', sec: 'On Tap', n: 'Steam Whistle Pilsner', cat: 'pilsner', by: 'Steam Whistle', fmt: 'draft', size: '16oz', pr: '10' }, { k: 'spirit', sec: 'Gin', n: "Hendrick's", cat: 'gin', size: '1oz', pr: '14' }] });
    return JSON.stringify({ cocktails: first ? [] : [{ sec: 'Classics', n: 'Negroni', base: 'gin', ing: ['gin', 'Campari', 'vermouth'], pr: '19' }] }); } }; });
  await page.getByTestId('seller-prospects').click(); await page.getByTestId('seller-new-prospect').click();
  await page.getByTestId('seller-intake-name').fill('One File');
  await page.getByTestId('seller-intake-one').click(); await expect(page.getByTestId('seller-intake-one')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('seller-intake-menu')).toHaveCount(0); await expect(page.getByTestId('seller-intake-drinks')).toHaveCount(0);
  await expect(page.getByTestId('seller-intake-list')).toContainText('Everything in one file');
  const pdf = Buffer.from('%PDF-1.4\n' + Array.from({ length: 4 }, () => '<< /Type /Page >>').join('\n') + '\n%%EOF');
  await page.getByTestId('seller-intake-list-input').setInputFiles({ name: 'MENU - Dec 2.pdf', mimeType: 'application/pdf', buffer: pdf });
  await page.getByTestId('seller-intake-read').click();
  await expect(page.getByTestId('seller-intake-review')).toContainText('One File: 2 wines, 1 dishes, 1 cocktails, 1 spirits, 1 beers');
  // A page with no cocktails on it is no failure when the file holds the wine list too.
  await expect(page.getByTestId('seller-intake-warn')).toHaveCount(0);
  const kinds = await page.evaluate(() => { const k = (t) => /"wines":\[/.test(t) ? 'list' : /"dishes":\[/.test(t) ? 'menu' : /"items":\[/.test(t) ? 'bar' : 'drinks'; return [...new Set(window.__calls.filter((c) => c.purpose === 'seller_read').map((c) => k(c.text)))].sort(); });
  expect(kinds).toEqual(['bar', 'drinks', 'list', 'menu']);
  // The same file put in two boxes reads the same way.
  expect(await page.evaluate(() => SellerIntake.shared({ list: [{ name: 'a.pdf', data: 'xx' }], menu: [{ name: 'a.pdf', data: 'xx' }], drinks: [{ name: 'b.pdf', data: 'y' }] }).sort())).toEqual(['list', 'menu']);
});

test("Martin's answers of 11 December: a primary and a secondary profile, how they buy, their glass, a reserve list, rebuilding the list, pour and bottle cost, and the follow-up email", async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**chgwebmedia**', (r) => r.abort());
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('http://localhost:4173/agency/?agency=charton'); await page.waitForSelector('[data-testid=seller-root]');
  const p = PROSPECT(); p.id = 'p-martin-11';
  p.venue = { ...p.venue, name: 'Rabbit Test', city: 'Toronto', region: 'Ontario' };
  p.wines = [['Sparkling', 'Pares Balta', 'Cava NV', 'sparkling', 'Penedès', 'Spain', 'Xarel-lo', '15', '75'], ['White', 'Vietti', 'Arneis Roero', 'white', 'Piedmont', 'Italy', 'Arneis', '17', '80'],
    ['Red', 'Le Pur Fruit de Causse', 'Malbec', 'red', 'Cahors', 'France', 'Malbec', '16', '76'], ['Red', 'D. Ferrand', 'Mistral', 'red', 'Rhône', 'France', 'Grenache', '17', '80'], ['Red', 'Tawse', 'Gamay', 'red', 'Niagara', 'Canada', 'Gamay', '', '90'], ['Red', 'Produttori', 'Barbaresco', 'red', 'Piedmont', 'Italy', 'Nebbiolo', '', '160']]
    .map(([section, producer, name, type, region, country, g, glass, bottle], k) => ({ id: 'w-n' + k, section, producer, name, vintage: type === 'sparkling' ? null : '2021', type, region, country, grapes: [g], grapes_basis: 'label', glass: glass ? '$' + glass : '', bottle: '$' + bottle }));
  p.analysis = { at: 1, styles: Object.fromEntries(p.wines.map((w) => [w.id, { body: w.type === 'red' ? 3 : 2, acid: 3, tannin: w.type === 'red' ? 3 : 0, sweet: 1 }])), retail: {}, pairings: {}, unread: { wines: [], dishes: [] } };
  const r = await page.evaluate((p) => { SellerProspect.put(p); const out = {};
    out.consumer = SellerDNA.label('casual'); const h = SellerDNA.read().how; out.how = h && ['glassLo', 'spread', 'byGrape', 'emerging', 'local', 'deepRegions', 'alt', 'famList'].every((k) => k in h);
    const w0 = SellerFit.weights().join(); SellerDNA.setSecond('fine'); const P = SellerDNA.profile();
    out.second = P.second; out.words = P.words; out.mix = Math.round(P.mix.reduce((a, b) => a + b, 0) * 100); out.fine = P.mix[4]; out.moved = SellerFit.weights().join() !== w0;
    SellerDNA.setSecond('none'); out.none = SellerDNA.profile().second; SellerDNA.setSecond(null);
    // Their glass: 8oz is about 3.2 glasses a bottle, and the glass maths follows.
    SellerMarket.setPour(8); out.glasses = SellerMarket.glasses(); const g = SellerMatch.all().find((f) => !f.out && f.btg); out.sums = g ? g.btg.sums.glasses : null; out.label = SellerMarket.glass().label; SellerMarket.setPour(null); out.back = SellerMarket.glasses();
    // A reserve list from $100: a bottle landing there is weighed against the reserve, never called a price few guests reach.
    SellerDNA.setReserve({ on: true, from: 100 }); const lines = SellerMatch.all().filter((f) => !f.out && f.landing && f.landing.bottle >= 100).flatMap((f) => f.parts.find((x) => x.id === 'price').lines.map((l) => l.text));
    out.reserve = lines.some((t) => /reserve list/.test(t)); out.few = lines.some((t) => /few guests reach/.test(t)); SellerDNA.setReserve({ on: false, from: null });
    // Rebuilding the list: the same-style rule is set aside.
    SellerAim.set('rebuild'); out.rebuild = SellerFit.rebuild(); out.twinLines = SellerMatch.all().filter((f) => f.btg).flatMap((f) => f.btg.parts.flatMap((x) => x.lines)).filter((l) => /never beside it|could only take its place/.test(l.text)).length; SellerAim.set('fit');
    const f = SellerMatch.all().find((x) => !x.out && x.btg); out.cost = f ? SellerFit.cost(f) : null;
    // The follow-up email from what was recorded.
    const B = SellerMatch.brief(), rows = SellerOutcome.rows(B); if (rows[0]) SellerOutcome.set(rows[0].id, 'listed'); if (rows[1]) SellerOutcome.set(rows[1].id, 'thinking');
    SellerOutcome.set2('buyer', 'Sam Rivers'); SellerOutcome.set2('promised', 'prices for the magnums'); SellerOutcome.note('Private: the GM decides.'); out.email = SellerOutcome.email(B);
    SellerOutcome.setInclude(true); out.withNotes = SellerOutcome.email(B).body; out.names = rows.slice(0, 2).map((x) => x.name); return out; }, p);
  expect(r.consumer).toBe('Consumer Led'); expect(r.how).toBe(true);
  expect(r.second).toEqual({ id: 'fine', by: 'rep' }); expect(r.words).toMatch(/, with Prestige & Exclusivity$/); expect(r.mix).toBe(100); expect(r.fine).toBeCloseTo(0.3); expect(r.moved).toBe(true); expect(r.none).toBe(null);
  expect(r.glasses).toBeCloseTo(3.2, 1); expect(r.label).toBe('8oz'); if (r.sums != null) expect(r.sums).toBeCloseTo(3.2, 1); expect(r.back).toBe(5);
  expect(r.reserve).toBe(true); expect(r.few).toBe(false);
  expect(r.rebuild).toBe(true); expect(r.twinLines).toBe(0);
  if (r.cost) { expect(r.cost.ranges.glass.length).toBe(2); expect(typeof r.cost.glass).toBe('number'); }
  expect(r.email.subject).toBe('Following up on our tasting at Rabbit Test'); expect(r.email.body).toMatch(/^Hi Sam,/);
  if (r.names[0]) expect(r.email.body).toContain(r.names[0]); expect(r.email.body).toContain("I'll send prices for the magnums.");
  expect(r.email.body).not.toContain('Private'); expect(r.withNotes).toContain('Private: the GM decides.'); expect(r.email.mailto).toMatch(/^mailto:/);
  // On screen: the secondary row, how they buy, their glass and the reserve, on the DNA card's full read.
  await page.evaluate(() => { SellerDNA.setView('full'); SellerMatch._tell(); });
  await expect(page.getByTestId('seller-dna-second-row')).toBeVisible(); await expect(page.getByTestId('seller-dna-how')).toContainText('Price structure');
  await page.locator('[data-testid=seller-pour-pick][data-size="6"]').click(); await expect(page.getByTestId('seller-pour-line')).toContainText('6oz pours');
  await page.getByTestId('seller-reserve-on').click(); await expect(page.getByTestId('seller-reserve-line')).toContainText('weighed against the reserve');
  await page.getByTestId('seller-tab-visit').click(); await expect(page.getByTestId('seller-followup-body')).toContainText('Hi Sam');
  expect(errors).toEqual([]);
});

test("Vinny's walkthroughs: a signed-in person is offered what's new and the notes others left, taken to each, and not asked again", async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const rows = [{ id: '11111111-1111-1111-1111-111111111111', note: 'The score here should say why.', status: 'open', tab: 'shortlist', target: 'seller-score', snippet: '', context: { prospect: 'Eloise', agency: 'Authentic Wines & Spirits' }, added_by: 'martin', created_at: '2026-12-11T10:00:00Z' },
    { id: '22222222-2222-2222-2222-222222222222', note: 'On the internal page.', status: 'open', tab: 'release-notes', target: 'n-martin li 7', snippet: 'Question 16', context: {}, added_by: 'martin', created_at: '2026-12-11T11:00:00Z' },
    { id: '33333333-3333-3333-3333-333333333333', note: 'My own note.', status: 'open', tab: 'brief', target: 'seller-dna', snippet: '', context: {}, added_by: 'carey', created_at: '2026-12-12T11:00:00Z' }];
  let seen = null; const sets = [];
  await page.route('**/agency-api', async (route) => { const b = JSON.parse(route.request().postData()); let j = { ok: true };
    if (b.op === 'login') j = { user: 'carey' }; else if (b.op === 'feedback_list') j = { feedback: rows }; else if (b.op === 'seen_get') j = { seen }; else if (b.op === 'seen_set') { seen = b.value; sets.push(b.value); }
    else if (b.op === 'feedback_set') { const x = rows.find((r) => r.id === b.id); x.status = b.status; } else if (b.op === 'index') j = { prospects: [] }; else if (b.op === 'notes_list') j = { notes: [] };
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j) }); });
  await page.addInitScript(() => { localStorage.setItem('vagency_login_v1', JSON.stringify({ user: 'carey', pass: 'x' })); });
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('http://localhost:4173/agency/'); await page.waitForSelector('[data-testid=seller-root]');
  const texts = page.locator('[data-testid=seller-notice-text]');
  await expect(texts).toHaveCount(2); await expect(texts.nth(0)).toContainText('Agency has changed'); await expect(texts.nth(1)).toContainText('Martin left 2 new notes: 1 in the app and 1 on the internal page');
  // The notes: taken to the shortlist, the part lit up, the note shown; Done clears it; the internal page's note links there.
  await page.locator('[data-testid=seller-notice-go]').nth(1).click();
  await expect(page.getByTestId('seller-tour')).toHaveAttribute('data-kind', 'notes'); await expect(page.getByTestId('seller-tour-note')).toHaveText('The score here should say why.');
  await expect(page.getByTestId('seller-tab-shortlist')).toHaveAttribute('aria-selected', 'true'); await expect(page.getByTestId('seller-tour-light')).toBeVisible();
  await page.getByTestId('seller-tour-done').click(); await expect(page.getByTestId('seller-tour-note')).toHaveText('On the internal page.'); expect(rows[0].status).toBe('done');
  await expect(page.getByTestId('seller-tour-page')).toHaveAttribute('href', /internal\.vinterest\.team/);
  await page.getByTestId('seller-tour-next').click(); await expect(page.getByTestId('seller-tour')).toHaveCount(0);
  // What's new: a step a tab at a time, each with what to look at, and the last one ends it.
  await page.locator('[data-testid=seller-notice-go]').first().click();
  const n = await page.evaluate(() => SellerTour.fresh().length); expect(n).toBeGreaterThan(3);
  await expect(page.getByTestId('seller-tour-title')).toHaveText('Swaps keep the list as it was built'); await expect(page.getByTestId('seller-tour-review')).not.toBeEmpty();
  for (let k = 1; k < n; k++) await page.getByTestId('seller-tour-next').click();
  await expect(page.getByTestId('seller-tab-visit')).toHaveAttribute('aria-selected', 'true'); await page.getByTestId('seller-tour-next').click(); await expect(page.getByTestId('seller-tour')).toHaveCount(0);
  expect(seen).toMatchObject({ updates: await page.evaluate(() => SellerTour.latest()), feedback: '2026-12-11T11:00:00Z' });
  // Not asked again, on this device or another.
  await page.evaluate(() => localStorage.removeItem('vagency_seen_v1')); await page.reload(); await page.waitForSelector('[data-testid=seller-root]'); await page.waitForTimeout(2500);
  await expect(page.locator('[data-testid=seller-notice-text]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the Worker keeps what each person has seen of the walkthroughs as theirs alone, in its own shape', async () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', '_worker.js'), 'utf8');
  expect(src).toMatch(/op === "seen_get"[\s\S]{0,200}key=eq\.\$\{encodeURIComponent\(who\)\}/); expect(src).toMatch(/kind: "seen", key: who/);
  const sql = require('fs').readFileSync(require('path').join(__dirname, '..', 'supabase', 'migrations', '0023_agency_seen.sql'), 'utf8'); expect(sql).toContain("'seen'");
});

test("what to send in the follow-up is a list: an item is added and the box is ready for the next, a tap edits one, and the email lists them", async ({ page }) => {
  await page.route('**chgwebmedia**', (r) => r.abort()); await page.setViewportSize({ width: 1366, height: 1024 }); await page.goto('http://localhost:4173/agency/'); await page.waitForSelector('[data-testid=seller-brief]');
  await page.getByTestId('seller-tab-visit').click(); const box = page.getByTestId('seller-visit-item-new');
  await box.fill('Prices for the magnums'); await box.press('Enter'); await expect(box).toHaveValue(''); await expect(box).toBeFocused();   // ready for another
  await box.fill('A sample of the Riesling'); await page.getByTestId('seller-visit-item-add').click();
  await expect(page.getByTestId('seller-visit-item')).toHaveCount(2);
  await expect(page.getByTestId('seller-followup-body')).toContainText("As promised, I'll send:"); await expect(page.getByTestId('seller-followup-body')).toContainText('- A sample of the Riesling');
  await page.getByTestId('seller-visit-item-text').first().click();                                    // a tap on an item edits it
  await page.getByTestId('seller-visit-item-box').fill('Case prices for the magnums'); await page.getByTestId('seller-visit-item-box').press('Enter');
  await expect(page.getByTestId('seller-visit-item-text').first()).toHaveText('Case prices for the magnums');
  await page.getByTestId('seller-visit-item-edit').nth(1).click(); await page.getByTestId('seller-visit-item-box').fill(''); await page.getByTestId('seller-visit-item-box').press('Enter'); // edited to nothing, it comes off
  await expect(page.getByTestId('seller-visit-item')).toHaveCount(1);
  await expect(page.getByTestId('seller-followup-body')).toContainText("As promised, I'll send Case prices for the magnums.");
  const r = await page.evaluate(() => { const O = SellerOutcome, v = O.get(); delete v.items; v.promised = 'the old single line'; O._save(v); const old = O.items(); O.addItem('x'.repeat(999)); return { old, kept: O.items(), max: O.NOTE_MAX, gone: !('promised' in O.get()) }; });
  expect(r.old).toEqual(['the old single line']); expect(r.kept.length).toBe(2); expect(r.kept[1].length).toBe(240); expect(r.gone).toBe(true); expect(r.max).toBe(20000);
  const w = await page.evaluate(() => { const n = document.querySelector('[data-testid=seller-visit-notes]').getBoundingClientRect(), s = document.querySelector('[data-testid=seller-visit-send]').getBoundingClientRect(); return { notes: n.width, send: s.width, page: innerWidth }; });
  expect(w.notes).toBeGreaterThan(w.page * 0.5); expect(w.notes).toBeGreaterThan(w.send * 1.5);        // the notes take the width on an iPad
});

test("Martin's notes of 18 December: a swap is the same grape from a place like it, a crowded region takes no more, no glass over their most expensive, American wines can be left out, and the board's warehouse is called the board's", async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**chgwebmedia**', (r) => r.abort());
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('http://localhost:4173/agency/?agency=awsm'); await page.waitForSelector('[data-testid=seller-root]');
  const p = PROSPECT(); p.id = 'p-martin-18';
  p.venue = { ...p.venue, name: 'Ki Test', city: 'Toronto', region: 'Ontario' };
  p.wines = [['Sparkling', 'Serenissima', 'Prosecco', 'sparkling', 'Veneto', 'Italy', 'Glera', '19', '60'], ['White', 'Merlin', 'La Roche Vineuse Chardonnay', 'white', 'Burgundy', 'France', 'Chardonnay', '25', '110'],
    ['White', 'Domaine Servin', 'Les Pargues Chablis', 'white', 'Chablis', 'France', 'Chardonnay', '', '56'], ['White', 'Cave Spring', 'Riesling', 'white', 'Niagara', 'Canada', 'Riesling', '16', '70'],
    ['White', 'Malivoire', 'Chardonnay', 'white', 'Niagara', 'Canada', 'Chardonnay', '', '75'],
    ['Red', 'Château de Chamirey', 'Mercurey', 'red', 'Burgundy', 'France', 'Pinot Noir', '36', '140'], ['Red', 'Hidden Bench', 'Pinot Noir', 'red', 'Niagara', 'Canada', 'Pinot Noir', '17', '80'],
    ['Red', 'Domaine', 'Juliénas', 'red', 'Beaujolais', 'France', 'Gamay', '20', '85'], ['Red', 'Canale', 'Malbec', 'red', 'Patagonia', 'Argentina', 'Malbec', '16', '70'],
    ['Red', 'Produttori', 'Barbaresco', 'red', 'Piedmont', 'Italy', 'Nebbiolo', '', '160'], ['Red', 'Ridge', 'Zinfandel', 'red', 'California', 'USA', 'Zinfandel', '', '120'],
    ['Red', 'Ravine', 'Cabernet Franc', 'red', 'Niagara', 'Canada', 'Cabernet Franc', '', '90'], ['Red', 'Felsina', 'Chianti Classico', 'red', 'Tuscany', 'Italy', 'Sangiovese', '', '75'], ['Red', 'Rioja Alta', 'Viña Ardanza', 'red', 'Rioja', 'Spain', 'Tempranillo', '', '120'], ['White', 'Trimbach', 'Riesling', 'white', 'Alsace', 'France', 'Riesling', '', '90']]
    .map(([section, producer, name, type, region, country, g, glass, bottle], k) => ({ id: 'w-k' + k, section, producer, name, vintage: type === 'sparkling' ? null : '2021', type, region, country, grapes: [g], grapes_basis: 'label', glass: glass ? '$' + glass : '', bottle: '$' + bottle }));
  p.analysis = { at: 1, styles: Object.fromEntries(p.wines.map((w) => [w.id, { body: w.type === 'red' ? 3 : 2, acid: 3, tannin: w.type === 'red' ? 3 : 0, sweet: 1 }])), retail: {}, pairings: {}, unread: { wines: [], dishes: [] } };
  const r = await page.evaluate((p) => { SellerProspect.put(p); SellerMatch.setRetail(true);
    const M = SellerMatch, all = M.all().filter((f) => !f.out), sh = (w) => M.shape(w);
    // Every glass swap replaces a pour of the same grape (or the same named sparkling) from the same side of the world.
    const swaps = all.filter((f) => f.btg && f.btg.replaces).map((f) => ({ a: SellerFit.styleOf(f.shape).key, b: SellerFit.styleOf(sh(f.btg.replaces)).key, near: SellerFit.placeNear(f.shape, sh(f.btg.replaces)) }));
    // A region they carry four of, at the side of the list, counts against an addition and never against a swap.
    const niagara = all.filter((f) => f.shape.region === M.shape(p.wines[3]).region);
    const crowd = niagara.filter((f) => f.minus.some((m) => /may want no more/.test(m.text)));
    const glassOver = all.filter((f) => f.btg && !['sweet', 'fortified'].includes(f.shape.kind) && f.landing.glass > 36 + 0.01).length;
    const us = M.usa(); M.setUsa(false); const usOut = M.all().filter((f) => M.US.includes(f.item.country)).every((f) => !!f.out) && M.all().some((f) => /American wine/.test(f.out || '')), usShown = M.shortlist().filter((f) => M.US.includes(f.item.country)).length; M.setUsa(true);
    const lcbo = SellerCatalogue.wines().find((i) => i.listing === 'SPCHS' && (i.stock || {}).warehouse > 0), cons = SellerCatalogue.wines().find((i) => i.listing === 'CONS' && (i.stock || {}).warehouse > 0);
    return { swaps, niagara: niagara.length, crowd: crowd.length, crowdSwap: crowd.filter((f) => f.fills.some((o) => o.swap)).length, glassOver, us, usOut, usShown,
      board: SellerCatalogue.supply(lcbo).line, ours: SellerCatalogue.supply(cons).line, short: M.shortlist().length, max: M.SHORT_MAX }; }, p);
  expect(r.swaps.length).toBeGreaterThan(0);
  for (const s of r.swaps) { expect(s.a).toBe(s.b); expect(s.near).not.toBeNull(); }
  expect(r.niagara).toBeGreaterThan(0); expect(r.crowd).toBeGreaterThan(0); expect(r.crowdSwap).toBe(0);
  expect(r.glassOver).toBe(0);
  expect(r.us.n).toBeGreaterThan(0); expect(r.usOut).toBe(true); expect(r.usShown).toBe(0);
  expect(r.board).toMatch(/in the LCBO's warehouse/); expect(r.ours).toMatch(/cases? in the warehouse$/);
  expect(r.max).toBe(7); expect(r.short).toBeLessThanOrEqual(7);
  // Summary or Full pitch stays as the rep left it when they come back to the tab.
  await page.getByTestId('seller-tab-shortlist').click();
  const first = page.getByTestId('seller-bottle').first(); await first.getByTestId('seller-view-summary').click();
  await expect(first).toHaveAttribute('data-view', 'summary');
  await page.getByTestId('seller-tab-brief').click(); await page.getByTestId('seller-tab-shortlist').click();
  await expect(page.getByTestId('seller-bottle').first()).toHaveAttribute('data-view', 'summary');
  // The switch for American wines sits beside the LCBO's.
  await expect(page.getByTestId('seller-usa-out')).toBeVisible();
  expect(errors).toEqual([]);
});
