// Vinterest Agency (docs/seller.md): the visit brief for Eloise against Authentic Wines & Spirits' Ontario catalogue.
const { test, expect } = require('@playwright/test');

async function open(page, vp) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  if (vp) await page.setViewportSize(vp);
  await page.goto('http://localhost:4173/agency/');
  await page.waitForSelector('[data-testid=seller-brief]');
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

test('every tab draws, and a phone has no sideways scroll', async ({ page }) => {
  const errors = await open(page, { width: 390, height: 844 });
  for (const [tab, id] of [['shortlist', 'seller-shortlist'], ['catalogue', 'seller-catalogue'], ['sheet', 'seller-sheet'], ['brief', 'seller-brief']]) {
    await page.getByTestId('seller-tab-' + tab).click();
    await expect(page.getByTestId(id)).toBeVisible();
    const over = await page.evaluate(() => { const s = document.querySelector('[data-scroll]'); return s.scrollWidth - s.clientWidth; });
    expect(over, tab).toBeLessThanOrEqual(1);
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
  expect(await card.getByTestId('seller-pairing').count()).toBeGreaterThanOrEqual(3);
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

test('What to bring lists the bottles to taste, marked by fit, and the fit filter shrinks or grows it', async ({ page }) => {
  await open(page, { width: 1440, height: 900 });
  await page.getByTestId('seller-tab-bring').click();
  const rows = page.getByTestId('seller-bring-row'), scores = () => rows.evaluateAll((els) => els.map((e) => +e.dataset.score));
  const base = await scores();
  expect(base.length).toBeGreaterThan(3); expect(base.every((s) => s >= 55)).toBe(true);
  expect(base.every((s, i) => !i || base[i - 1] >= s)).toBe(true); // best fit first
  await page.getByTestId('seller-bring-70').click();
  const fewer = await scores(); expect(fewer.length).toBeLessThan(base.length); expect(fewer.every((s) => s >= 70)).toBe(true);
  await page.getByTestId('seller-bring-0').click();
  const more = await scores(); expect(more.length).toBeGreaterThan(base.length);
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
    let calls = 0; const prompts = [], w = (words, n) => words.split(' ').map((x) => `${x} ${n}`).join(' ') + '.';
    window.claude = { complete: async ({ purpose, messages }) => { calls++; const text = messages[0].content; prompts.push(text);
      const ids = [...text.split('[[cache-above]]').pop().matchAll(/^BOTTLE (a-\d+):/gm)].map((m) => m[1]), out = { openings: {}, bottles: {} };
      if (/Openings to write: yes/.test(text)) SellerVinny.ctx().opens.forEach((o, n) => { out.openings[o.k] = w('opening on their list said plainly', 9000 + n); });
      ids.forEach((id) => { const f = SellerMatch.shortlist().find((x) => x.item.id === id), n = id.slice(2);
        out.bottles[id] = { against: { bottle: 1 }, say: id === 'a-353184' ? 'This one lands at $4321 on your list.' : w('answers a gap only this code names', n),
          story: [{ h: 'The wine', t: id === 'a-317057' ? 'Shared words that every single bottle would say again.' : id === 'a-616276' ? 'Shared words that every single bottle would say again.' : w('story told once for this wine alone', n), basis: 'sheet' }],
          dishes: Object.fromEntries(f.suits.map((s) => [s.dish.id, w('reason given for this dish only', n + s.dish.id.length)]).concat([['d-not-a-dish', 'Never kept.']])),
          objections: [{ q: `Why ${n}?`, a: w('because it is what you asked for', n) }] }; });
      return JSON.stringify(out); } };
    const res = await SellerVinny.write(), d = res.doc;
    return { calls, cached: prompts.every((p) => p.split('[[cache-above]]')[0] === prompts[0].split('[[cache-above]]')[0]), report: res.report, rioja: !!d.bottles['a-353184'],
      against: d.bottles['a-157586'].against.bottle === SellerMatch.shortlist().find((f) => f.item.id === 'a-157586').landing.bottle,
      stories: [d.bottles['a-317057'], d.bottles['a-616276']].map((b) => b.story.length), stray: Object.values(d.bottles).some((b) => 'd-not-a-dish' in b.dishes), quoted: d.bottles['a-157586'].objections[0].q, stored: Object.keys(localStorage).filter((k) => /seller/i.test(k)) }; });
  expect(r.calls).toBe(4); expect(r.cached).toBe(true); // two bottles a call, the same cached head on each
  expect(r.rioja).toBe(false); expect(r.report.missing).toEqual(['a-353184']); // a made-up price leaves the bottle unwritten
  expect(r.against).toBe(true); // the figures are the engine's, never the answer's
  expect(r.stories.sort()).toEqual([0, 1]); // the second use of a sentence is left out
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
  expect(r.venue).toEqual(['about', 'city', 'country', 'created', 'currency', 'name', 'sample', 'style']); expect(r.brand).toBe(false); expect(r.reviewed).toBe(false);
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
  expect(r.purposes).toEqual(['seller_read', 'seller_prospect', 'seller_brief']); expect(r.docs).toEqual(['document', 'document', 'document']);
  expect(r.eloise).toBe(false); expect(r.stored).toEqual([]);
  // It is kept in this browser under Agency's own key: there after a reload, with the sample a click away, until removed.
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /^vagency_/.test(k)))).toEqual(['vagency_prospects_v1']);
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
