// Country courses (pwa-courses.js), exams (pwa-exams.js) and the monthly taste report (pwa-month.js): none makes a Claude call.
const { test, expect } = require('@playwright/test');
const { stubNetwork, makeDeterministic, seedLocalStorage, collectErrors } = require('./helpers');
const BASE = 'http://localhost:4173';
async function setup(context, page, { pro = true, hash = 'home', real = false } = {}) {
  if (!real) await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_wineDNA_unlock_seen: '1', ...(pro ? { vinterest_pro: '1' } : {}) });
  await stubNetwork(context, { basics: 'real' });
  const calls = []; await context.route('**/claude', (r) => { calls.push(JSON.parse(r.request().postData() || '{}').purpose); return r.fulfill({ status: 500, json: { error: 'no' } }); });
  await page.goto(`${BASE}/?demo=1#${hash}`);
  await page.waitForFunction(() => typeof TasteMonth !== 'undefined');
  return calls;
}

test('every course question has one right answer, three believable wrong ones, and the same text each time', async ({ context, page }) => {
  await setup(context, page);
  const r = await page.evaluate(() => {
    const bad = [], per = [];
    Courses.countries().forEach((c) => { const all = Courses.allQs(c), seen = new Set(); per.push([c, all.length]);
      [Courses.GLANCE, ...Courses.regions(c)].forEach((ch) => { const p = Courses.pool(c, ch); if (p.length < 3) bad.push(`${c} ${ch}: ${p.length} questions`);
        if (!Courses.lesson(c, ch).length) bad.push(`${c} ${ch}: no lesson`);
        p.forEach((q) => { if (q.opts.length !== 4 || new Set(q.opts.map((o) => o.toLowerCase())).size !== 4 || q.a !== 0) bad.push(q.q); if (seen.has(q.q)) bad.push('twice: ' + q.q); seen.add(q.q); if (/undefined|null/.test(q.q + q.opts.join() + (q.fact || ''))) bad.push('hole: ' + q.q); }); }); });
    const a = JSON.stringify(Courses.pool('Italy', 'Tuscany')); Courses._pools = {}; const b = JSON.stringify(Courses.pool('Italy', 'Tuscany'));
    // A grape question never offers another grape the region is also known for.
    const g = Courses.pool('France', 'Bordeaux').find((q) => /Which grape/.test(q.q));
    return { bad, same: a === b, grape: g.opts, countries: per.length, least: Math.min(...per.map((x) => x[1])) };
  });
  expect(r.bad).toEqual([]); expect(r.same).toBe(true); expect(r.countries).toBe(12); expect(r.least).toBeGreaterThanOrEqual(15);
  expect(r.grape.filter((x) => /Merlot|Cabernet Franc|Petit Verdot/.test(x))).toEqual([]);
});

test('a course: the free first chapter read and passed, the next one Pro, nothing billed', async ({ context, page }) => {
  test.setTimeout(60000);
  const errors = collectErrors(page), calls = await setup(context, page, { pro: false, hash: 'learn' });
  await page.waitForTimeout(500); // Learn's own preload of region quizzes
  const before = calls.length;
  await page.getByTestId('course-row').first().click();
  await expect(page.getByTestId('screen-course')).toBeVisible();
  await page.getByTestId('course-step').first().click();
  await expect(page.getByTestId('course-part').first()).toBeVisible();
  const country = await page.evaluate(() => Handoff.course.get().country);
  await page.getByTestId('course-quiz').click();
  await expect(page.getByTestId('quiz-options')).toBeVisible();
  expect(calls.slice(before).filter((p) => /quiz|article|course/.test(p || ''))).toEqual([]);
  // The rest answered in the store, so the result closes the chapter.
  await page.evaluate((c) => { const id = Courses.setId(c, Courses.GLANCE); Courses.pool(c, Courses.GLANCE).forEach((q) => QuizMastery.recordAnswer(id, q.q, true)); }, country);
  await page.goto(`${BASE}/?demo=1#course`);
  await expect(page.getByTestId('course-step').first()).toContainText('Done');
  await page.getByTestId('course-step').nth(1).click();
  await expect(page.locator('[data-sheet="pro"]')).toContainText('Country courses');
  expect(await page.evaluate((c) => QuizMastery.prepareRefresher(Courses.setId(c, Courses.GLANCE), Courses.pool(c, Courses.GLANCE), Date.now() + 60 * 864e5), country)).toBeUndefined();
  expect(errors.filter((e) => !/500/.test(e))).toEqual([]);
});

test('an exam: nothing marked on the way, one try a day, a pass gives the certificate', async ({ context, page }) => {
  await setup(context, page);
  const r = await page.evaluate(() => {
    const now = Date.now(), p = Exams.start('topic:red_grapes', now), n = p.questions.length;
    const again = Exams.start('topic:red_grapes', now + 3600e3);
    const fail = Exams.finish(p, p.questions.map((q, i) => (i < 5 ? q.a : null)), now), cert = Exams.certificate('topic:red_grapes');
    const p2 = Exams.start('topic:red_grapes', now + 25 * 3600e3), xp = XPSystem.get().total;
    const pass = Exams.finish(p2, p2.questions.map((q, i) => (i < 17 ? q.a : (q.a + 1) % 4)), now + 25 * 3600e3);
    return { n, need: p.need, distinct: new Set(p.questions.map((q) => q.q)).size, again, fail: [fail.score, fail.pass, fail.missed.length], cert, pass: [pass.score, pass.pass, pass.first], xp: XPSystem.get().total - xp,
      got: Exams.certificate('topic:red_grapes').score, mile: Milestones.list().some((m) => m.id === 'exam:topic:red_grapes'), shut: Exams.start('country:Italy') };
  });
  expect(r).toEqual({ n: 20, need: 16, distinct: 20, again: null, fail: [5, false, 15], cert: null, pass: [17, true, true], xp: 200, got: 17, mile: true, shut: null });
});

test('the exam on screen: the clock, handing in early, the result', async ({ context, page }) => {
  const errors = collectErrors(page);
  await setup(context, page, { hash: 'learn' });
  await page.getByTestId('exam-row').first().click();
  await page.getByTestId('exam-start').click();
  await expect(page.getByTestId('exam-clock')).toHaveText(/^(10:00|9:5\d)$/);
  await page.getByTestId('exam-option').first().click();
  await expect(page.getByTestId('exam-option').first()).toHaveAttribute('aria-checked', 'true');
  await page.getByText('Next', { exact: true }).click();
  await expect(page.getByTestId('screen-exam')).toContainText('Question 2 of 20');
  await page.getByRole('button', { name: 'Back' }).first().click();
  await expect(page.getByTestId('exam-leave')).toContainText('19 questions are unanswered');
  await page.getByText('Hand it in', { exact: true }).click();
  await expect(page.getByTestId('exam-result')).toContainText('of 20');
  await expect(page.getByTestId('exam-missed').first()).toBeVisible();
  // Passed another day: the certificate, with the name typed on it.
  await page.evaluate(() => { const d = Exams.get(); d.e['topic:red_grapes'] = { best: 18, tries: 1, at: 1, passed: Date.now() }; Exams.save(d); Handoff.exam.set('topic:red_grapes'); });
  await page.goto(`${BASE}/?demo=1#home`); await page.goto(`${BASE}/?demo=1#exam`);
  await page.getByLabel('Name on the certificate').fill('Alex Morgan');
  await expect(page.getByRole('img', { name: 'Certificate: Alex Morgan passed the exam in Red Grapes, 18 of 20' })).toBeVisible();
  expect(errors.filter((e) => !/500/.test(e))).toEqual([]);
});

test('the monthly report: what moved, what was new, the surprise; free sees the figures', async ({ context, page }) => {
  await setup(context, page, { pro: false });
  const seed = () => page.evaluate(() => {
    const now = new Date(), day = (back, d) => new Date(now.getFullYear(), now.getMonth() - back, d, 12).toISOString();
    const mk = (name, at, rating, o) => ({ name, producer: name, type: 'red', region: 'Rioja', country: 'Spain', grapes: ['Tempranillo'], vintage: 2019, rating, body: 0.8, tannins: 0.7, acidity: 0.5, times_consumed: 1, scanned_at: at, last_scanned: at, ...o });
    WineHistory.save([...[1, 2, 3, 4, 5, 6].map((i) => mk('Old ' + 'ABCDEF'[i - 1] + 'xx', day(3, i), 88 + (i % 2))),
      mk('Light One', day(1, 3), 95, { region: 'Beaujolais', country: 'France', grapes: ['Gamay'], body: 0.2, tannins: 0.15 }), mk('Light Two', day(1, 9), 93, { region: 'Beaujolais', country: 'France', grapes: ['Gamay'], body: 0.2, tannins: 0.15 }), mk('Third Red', day(1, 20), 80)]);
    const r = TasteMonth.report(TasteMonth.latest());
    return { n: r.bottles, avg: r.avg, usual: r.usual, best: r.best.name, news: r.news.map((x) => x.name), moves: r.moves.length > 0, surprise: !!r.surprise, liked: r.liked && r.liked.n, months: TasteMonth.months().length, notice: TasteMonth.notice().link };
  });
  const r = await seed();
  expect(r).toMatchObject({ n: 3, avg: 89, usual: 89, best: 'Light One', news: ['France', 'Gamay'], moves: true, surprise: true, liked: 2, months: 2, notice: { screen: 'month' } });
  await page.goto(`${BASE}/?demo=1#month`);
  await expect(page.getByTestId('month-facts')).toContainText(/3\s*bottles/);
  await expect(page.getByTestId('month-pro')).toContainText('changed in your taste');
  await expect(page.getByTestId('month-changes')).toHaveCount(0);
  await page.evaluate(() => { Entitlement.startPro(); });
  await page.goto(`${BASE}/?demo=1#home`); await page.goto(`${BASE}/?demo=1#month`);
  await expect(page.getByTestId('month-changes')).toContainText('surprised us');
  await expect(page.getByTestId('month-new')).toContainText('Beaujolais');
  await page.getByLabel('Earlier month').click();
  await expect(page.getByTestId('month-facts')).toContainText(/6\s*bottles/);
});

test('what was new in a month: no place called Unknown, a bottle told once, and nothing counted without being shown', async ({ context, page }) => {
  await setup(context, page);
  await page.evaluate(() => {
    const now = new Date(), day = (back, d) => new Date(now.getFullYear(), now.getMonth() - back, d, 12).toISOString();
    const mk = (name, at, o) => ({ name, producer: name, type: 'red', region: 'Rioja', country: 'Spain', grapes: ['Tempranillo'], vintage: 2019, rating: 90, times_consumed: 1, scanned_at: at, last_scanned: at, ...o });
    WineHistory.save([1, 2, 3, 4].map((i) => mk('Old ' + 'ABCD'[i - 1] + 'xx', day(3, i))).concat([
      mk('Lovely Malbec', day(1, 3), { region: 'Mendoza', country: 'Argentina', grapes: ['Malbec'] }), mk('Closer Villages', day(1, 4), { region: '', country: 'Unknown', producer: 'Unknown', grapes: ['Chardonnay'], type: 'white' }),
      mk('Asti Red', day(1, 5), { region: 'Piedmont', country: 'Italy', grapes: ['Barbera'] })]));
  });
  await page.goto(`${BASE}/?demo=1#home`); await page.goto(`${BASE}/?demo=1#month`);
  const box = page.getByTestId('month-new');
  for (const t of ['Mendoza, Argentina', 'Your first wine from Argentina', 'Piedmont, Italy', 'Malbec', 'Barbera', 'Chardonnay']) await expect(box).toContainText(t);
  await expect(box).not.toContainText(/unknown|more/i);
  await expect(page.getByTestId('month-facts')).toContainText(/5\s*new to you/);
});
