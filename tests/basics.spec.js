// Wine Basics beyond the core (BasicsBank, pwa-basics.js): a deeper bank in depths behind each topic's
// 16 core questions. A round never repeats an answer they hold, a depth is passed with ten right first
// time, deeper answers pay a little XP and a bonus per depth, and none of it moves Mastery.
const { test, expect } = require('@playwright/test');
const { stubNetwork, makeDeterministic, seedLocalStorage, collectErrors } = require('./helpers');

const BASE = 'http://localhost:4173';
const root = (page) => page.locator('#root');
const TOPIC = 'rose';
const deepQ = (depth, i) => ({ id: `${depth}-t${String(i).padStart(2, '0')}`, q: `Depth ${depth} rosé question ${i}?`, opts: [`Right ${depth}.${i}`, `Wrong a ${depth}.${i}`, `Wrong b ${depth}.${i}`, `Wrong c ${depth}.${i}`], a: 0, fact: `Fact ${depth}.${i}.` });
// Twelve at depth 2 (ten right first time passes it), three at depth 3, none deeper.
const BANK = { [TOPIC]: [...Array.from({ length: 12 }, (_, i) => deepQ(2, i + 1)), ...Array.from({ length: 3 }, (_, i) => deepQ(3, i + 1))] };

async function user(context, page, basics = BANK) {
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_wineDNA_unlock_seen: '1' });
  page.on('dialog', (d) => d.accept());
  await stubNetwork(context, { basics });
}
// Every core question of the topic but `leave` answered right, without playing them.
const learnCore = (page, leave = 0) => page.evaluate(({ t, leave }) => { const pool = QuizMastery.topicPool(t); pool.slice(0, pool.length - leave).forEach((q) => QuizMastery.recordAnswer('topic:' + t, q.q, true)); return pool.length; }, { t: TOPIC, leave });

test('a round takes what is waiting in the core, then the deeper bank, and never an answer they hold', async ({ context, page }) => {
  await user(context, page);
  await page.goto(`${BASE}/?demo=1#learn`);
  await expect(root(page)).toContainText('Wine Basics');
  // A new topic: five core questions, nothing deeper yet.
  let round = await page.evaluate((t) => _drawBasics(t).map((q) => ({ q: q.q, deep: !!q.deep })), TOPIC);
  expect(round).toHaveLength(5); expect(round.every((q) => !q.deep)).toBe(true);
  // One core question left: it comes with four deeper ones, where it used to come with four repeats.
  await learnCore(page, 1);
  round = await page.evaluate((t) => _drawBasics(t).map((q) => ({ q: q.q, deep: !!q.deep, depth: q.depth })), TOPIC);
  expect(round.filter((q) => !q.deep)).toHaveLength(1);
  expect(round.filter((q) => q.deep)).toHaveLength(4);
  expect(round.filter((q) => q.deep).every((q) => q.depth === 2)).toBe(true); // the depth being worked on
  expect(new Set(round.map((q) => q.q)).size).toBe(5);
});

test('depths, levels, misses coming back, XP and Mastery', async ({ context, page }) => {
  await user(context, page);
  await page.goto(`${BASE}/?demo=1#learn`);
  await expect(root(page)).toContainText('Wine Basics');
  const out = await page.evaluate(({ t }) => {
    const B = BasicsBank, r = {};
    r.level0 = B.level(t);
    QuizMastery.topicPool(t).forEach((q) => QuizMastery.recordAnswer('topic:' + t, q.q, true));
    r.level1 = B.level(t); r.working1 = B.working(t);
    const mastery = () => JSON.stringify(KnowledgeMap.compute().areas.map((a) => [a.id, a.score]));
    const before = mastery(), xp0 = XPSystem.get().total;
    const d2 = B.pool(t, 2).map((q) => q.id);
    // A miss is remembered, comes back in the next round, and no longer counts as right first time.
    B.record(t, d2[0], false);
    r.missedBack = B.draw(t, 5).some((q) => q.id === d2[0]);
    r.learnedAfterMiss = B.record(t, d2[0], true).learned;
    r.firstAfterMiss = B.at(t, 2).first;
    // Nine more right first time: not passed. A tenth passes depth 2, once.
    const res = d2.slice(1, 11).map((id) => B.record(t, id, true));
    r.passedAt = res.map((x) => x.passed);
    r.again = B.record(t, d2[1], true);
    r.level2 = B.level(t); r.working2 = B.working(t);
    // The next round is the depth now being worked on first, then what's left behind it; never one already right.
    const next = B.draw(t, 5); r.next = next.map((q) => q.depth).sort(); r.nextKnown = next.some((q) => B._read(t).r[q.id]);
    // XP: 2 for a deeper answer the first time, the depth's bonus once.
    const a = XPSystem.award([{ type: 'deep_correct' }, { type: 'depth_passed', topic: t, depth: 2 }, { type: 'depth_passed', topic: t, depth: 2 }]);
    r.xp = XPSystem.get().total - xp0; r.awards = a.filter((x) => !x.levelUp).map((x) => x.amount);
    // Mastery reads the core only.
    r.masterySame = mastery() === before;
    // Everything answered: the topic is finished, and the last depth passes by having every question right.
    B.pool(t).forEach((q) => B.record(t, q.id, true));
    r.finished = B.finished(t); r.level3 = B.level(t); r.left = B.left(t); r.empty = B.draw(t, 5).length;
    r.backedUp = Backup.PROGRESS_KEYS.includes(B.KEY);
    // Two phones combine by union: right on either is right.
    r.combined = Object.keys(Backup._combine({ t: { [t]: { r: { a: 1 }, m: {}, p: {} } } }, { t: { [t]: { r: { b: 1 }, m: { c: 1 }, p: { 2: 1 } } } }).t[t].r).sort().join('');
    return r;
  }, { t: TOPIC });
  expect(out.level0).toBe(0);
  expect(out.level1).toBe(1); expect(out.working1).toBe(2);
  expect(out.missedBack).toBe(true); expect(out.learnedAfterMiss).toBe(true); expect(out.firstAfterMiss).toBe(0);
  expect(out.passedAt).toEqual([null, null, null, null, null, null, null, null, null, 2]);
  expect(out.again).toEqual({ learned: false, passed: null });
  expect(out.level2).toBe(2); expect(out.working2).toBe(3);
  expect(out.next).toEqual([2, 3, 3, 3]); expect(out.nextKnown).toBe(false); // three at depth 3, then the one left at depth 2: a short round
  expect(out.awards).toEqual([2, 50]); expect(out.xp).toBe(52);
  expect(out.masterySame).toBe(true);
  expect(out).toMatchObject({ finished: true, level3: 3, left: 0, empty: 0, backedUp: true, combined: 'ab' });
});

test('Learn keeps a finished topic in the list with its level, and a round plays deeper questions to a result', async ({ context, page }) => {
  await user(context, page);
  const errors = collectErrors(page);
  await page.goto(`${BASE}/?demo=1#learn`);
  await expect(root(page)).toContainText('Wine Basics');
  await learnCore(page);
  await page.goto(`${BASE}/?demo=1#home`);
  await page.goto(`${BASE}/?demo=1#learn`);
  const label = await page.evaluate((t) => QUIZ_TOPICS.find((x) => x.id === t).label, TOPIC);
  // Core finished, fifteen deeper to go: the topic is not filed under completed.
  await expect(page.getByTestId('basics-level-' + TOPIC)).toHaveText('Level 1 of 5 · 15 more questions');
  await root(page).getByText(label, { exact: true }).first().click();
  // Five deeper questions, each answered right.
  for (let i = 0; i < 5; i++) {
    const q = (await root(page).locator('div', { hasText: /\?$/ }).last().innerText()).trim();
    expect(q).toMatch(/^Depth 2 rosé question \d+\?$/);
    const right = BANK[TOPIC].find((x) => x.q === q).opts[0];
    await root(page).getByText(right, { exact: true }).first().click();
    await root(page).getByText(/^(Next Question|See Results) →$/).click();
  }
  const card = page.getByTestId('basics-deep');
  await expect(card).toContainText('Level 1 of 5 · Basics');
  await expect(card).toContainText('5 of 10 right first time to pass Beyond the basics');
  await expect(root(page).getByText('Keep going · 10 more questions', { exact: true })).toBeVisible();
  // 2 XP each, nothing else: no set bonus is paid again and nothing faded.
  expect(await page.evaluate((t) => BasicsBank.summary(t), TOPIC)).toMatchObject({ level: 1, first: 5, left: 10, working: 2 });
  // The next round passes the depth: its bonus, and the level, are marked on the result.
  await root(page).getByText('Keep going · 10 more questions', { exact: true }).click();
  for (let i = 0; i < 5; i++) {
    const q = (await root(page).locator('div', { hasText: /\?$/ }).last().innerText()).trim();
    const right = BANK[TOPIC].find((x) => x.q === q).opts[0];
    await root(page).getByText(right, { exact: true }).first().click();
    await root(page).getByText(/^(Next Question|See Results) →$/).click();
  }
  await expect(page.getByTestId('milestone-moment')).toContainText('Beyond the basics passed');
  await expect(page.getByTestId('basics-deep')).toContainText('Level 2 of 5 · Beyond the basics');
  expect(errors).toEqual([]);
});

test('with no bank a topic behaves as it always did', async ({ context, page }) => {
  await user(context, page, {});
  await page.goto(`${BASE}/?demo=1#learn`);
  await expect(root(page)).toContainText('Wine Basics');
  await learnCore(page);
  const out = await page.evaluate((t) => ({ has: BasicsBank.has(t), round: _drawBasics(t).length, deep: _drawBasics(t).some((q) => q.deep) }), TOPIC);
  expect(out).toEqual({ has: false, round: 5, deep: false }); // a review round of the core
});
