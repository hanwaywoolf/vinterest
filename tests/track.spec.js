// How the app is used (Track, pwa-track.js): a random id made on the phone, screens with how long each was up and
// a few things done, in batches to /e. Never a wine's name, a rating or anything typed; off from Profile.
const { test, expect } = require('@playwright/test');
const { stubNetwork, makeDeterministic, seedLocalStorage } = require('./helpers');
const BASE = 'http://localhost:4173';

test('screens and a rating are sent as plain events from a random id, with nothing that names a wine; the switch stops it', async ({ context, page }) => {
  await makeDeterministic(page); await seedLocalStorage(page, {}); await stubNetwork(context);
  await context.addInitScript(() => { window.VINTEREST_TRACK_OFF = false; });
  const sent = [], tally = []; await context.route('**/e', async (r) => { const b = JSON.parse(r.request().postData()); (b.tally ? tally : sent).push(b); await r.fulfill({ status: 204, body: '' }); });
  await page.goto(`${BASE}/?demo=1#home`);
  await expect(page.locator('#root')).toContainText('Home', { ignoreCase: true });
  await page.waitForTimeout(700); await page.evaluate(() => { location.hash = '#learn'; }); await page.waitForTimeout(700);
  await page.evaluate(() => { location.hash = '#mywines'; }); await page.waitForTimeout(700);
  await page.evaluate(() => { const w = WineHistory.getAll()[0]; WineHistory.rate(w.name, w.vintage, 91); Track.event('bad name!', {}); Track.event('typed', { text: 'a long sentence someone typed into a box, which must never leave the phone' }); Track.flush(); });
  await expect.poll(() => sent.length).toBeGreaterThan(0);
  const body = sent[0], names = sent.flatMap((b) => b.events.map((e) => e.n));
  expect(body.id).toMatch(/^[a-f0-9]{24}$/); expect(body.visit).toMatch(/^[a-f0-9]{12}$/);
  expect(names).toEqual(expect.arrayContaining(['open', 'screen', 'rated']));
  expect(names).not.toContain('bad name!');
  const screens = sent.flatMap((b) => b.events).filter((e) => e.n === 'screen');
  expect(screens.map((e) => e.p.name)).toEqual(expect.arrayContaining(['home', 'learn'])); expect(screens.every((e) => e.p.ms >= 400)).toBe(true);
  const all = JSON.stringify(sent), first = await page.evaluate(() => WineHistory.getAll()[0].name);
  expect(all).not.toContain(first); expect(all).not.toContain('sentence');
  expect(JSON.stringify(sent.flatMap((b) => b.events.map((e) => e.p)))).not.toContain('91'); // the rating's value (the ids are random, so they aren't searched)
  // The wine itself is counted apart, with no id of any kind beside it, and its rating only as a band.
  await expect.poll(() => tally.length).toBeGreaterThan(0);
  const t = tally[0]; expect(Object.keys(t)).toEqual(['tally']); expect(t.tally[0]).toMatchObject({ kind: 'rated', band: '90-95' }); expect(t.tally[0].name).toBeTruthy();
  expect(JSON.stringify(tally)).not.toContain(body.id); expect(JSON.stringify(tally)).not.toContain(body.visit); expect(JSON.stringify(tally)).not.toContain('"91"');
  // Off from Profile: nothing more goes.
  const before = sent.length;
  await page.evaluate(() => { location.hash = '#settings'; });
  await page.getByTestId('usage-switch').getByRole('switch').click();
  await page.evaluate(() => { location.hash = '#home'; Track.event('rated', {}); Track.flush(); }); await page.waitForTimeout(500);
  const tallied = tally.length; await page.evaluate(() => { const w = WineHistory.getAll()[1]; WineHistory.rate(w.name, w.vintage, 88); }); await page.waitForTimeout(400);
  expect(sent.length).toBe(before); expect(tally.length).toBe(tallied);
  expect(await page.evaluate(() => Track.allowed())).toBe(false);
});
