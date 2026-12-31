// Home is "what next" (LearnNext.home), and Vinny answers from the user's own WineDNA, keeps a
// follow-up in context, and links each answer to the app's own learning.
const { test, expect } = require('@playwright/test');
const { stubNetwork, makeDeterministic, seedLocalStorage, collectErrors } = require('./helpers');

const BASE = 'http://localhost:4173';
const root = (page) => page.locator('#root');

async function demo(context, page, claudeRequests, seed = {}) {
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_wineDNA_unlock_seen: '1', ...seed });
  await stubNetwork(context, { claudeRequests, claudeText: (b) => (b.purpose === 'wine_qa' ? 'Because you love savoury, structured reds like your Muga.' : '') });
}

test('Vinny knows their wines, takes a follow-up, and links to learning', async ({ context, page }) => {
  const errors = collectErrors(page);
  const reqs = [];
  await demo(context, page, reqs);
  await page.goto(`${BASE}/?demo=1#home`);
  await page.evaluate(() => GrapeUnlocks.unlockViaRating('Tempranillo'));
  // Tapping the animated suggestion fills the box; nothing is sent.
  await root(page).locator('form div[style*="cursor: text"]').click();
  expect(reqs.filter((r) => r.purpose === 'wine_qa')).toHaveLength(0);
  expect(await page.getByLabel('Ask Vinny').inputValue()).not.toBe('');
  // One backspace on the untouched suggestion empties the box (filling over it straight away raced
  // the clear and once sent the suggestion and the new question run together).
  await page.getByLabel('Ask Vinny').press('Backspace');
  await expect(page.getByLabel('Ask Vinny')).toHaveValue('');

  await page.getByLabel('Ask Vinny').fill('Why do I keep picking Tempranillo?');
  await page.getByLabel('Ask', { exact: true }).click();
  await expect(root(page)).toContainText('Learn more: Tempranillo quiz');
  const first = reqs.filter((r) => r.purpose === 'wine_qa')[0].messages[0].content;
  expect(first).toContain('Reds: 17 reds scanned');
  expect(first).toContain('Muga Selección Especial Rioja (100)');
  expect(first).toContain('usual spend');
  expect(first).not.toContain('Conversation so far');

  await page.getByLabel('Ask Vinny').fill('And what should I eat with it?');
  await page.getByLabel('Ask', { exact: true }).click();
  await expect(root(page)).toContainText('Learn more: Four pairing rules that actually work');
  const second = reqs.filter((r) => r.purpose === 'wine_qa')[1].messages[0].content;
  expect(second).toContain('They asked: "Why do I keep picking Tempranillo?"');
  // Remembered for next time.
  expect(await page.evaluate(() => Vinny.recent())).toEqual(['And what should I eat with it?', 'Why do I keep picking Tempranillo?']);

  // The link opens the grape quiz's learning, a guide here.
  await root(page).getByText('Learn more: Four pairing rules that actually work').click();
  await expect(root(page)).toContainText('Wine Skills · Food pairing');
  expect(errors).toEqual([]);
});

test('Vinny\'s links: a region, a Pro grape past the free five, a guide by topic', async ({ context, page }) => {
  await demo(context, page, []);
  await page.goto(`${BASE}/?demo=1#home`);
  const out = await page.evaluate(() => {
    RegionUnlocks.unlock('Rioja');
    ['Merlot', 'Syrah', 'Gamay', 'Malbec', 'Barbera'].forEach((g) => GrapeUnlocks.unlockViaRating(g));
    return {
      region: Vinny.learnLink('Is Rioja Alta any good?', ''),
      pro: Vinny.learnLink('Tell me about Nebbiolo', ''),
      guide: Vinny.learnLink('How do I order at a restaurant?', ''),
      none: Vinny.learnLink('Hello', 'Hi there'),
    };
  });
  expect(out.region).toEqual({ kind: 'region', region: 'Rioja', label: 'Rioja quiz' });
  expect(out.pro).toEqual({ kind: 'pro', feature: 'grape-library', label: 'Nebbiolo quiz' });
  expect(out.guide.kind).toBe('guide');
  expect(out.none).toBeNull();
});

test('Home is what next: Up next, Written for you, recent scans, WineDNA, knowledge', async ({ context, page }) => {
  const errors = collectErrors(page);
  await demo(context, page, [], { vinterest_onramp_1_done: '1' });
  await page.goto(`${BASE}/?demo=1#home`);
  for (const t of ['Up next', 'Recently scanned', 'Your WineDNA', 'Try next:', 'Your red sommelier script', 'Wine knowledge']) await expect(root(page)).toContainText(t);
  for (const t of ['Top Reds', 'Take a Quiz', 'Your Reds Script']) await expect(root(page)).not.toContainText(t);
  const next = await page.evaluate(() => { const n = LearnNext.home(); return { primary: n.primary && n.primary.kind, more: n.more.map((m) => m.kind) }; });
  expect(next.primary).toBeTruthy();
  expect(next.more.length).toBeGreaterThan(0);
  // A brand-new user is told to scan first.
  const fresh = await page.evaluate(() => LearnNext.home([]).primary);
  expect(fresh.kind).toBe('scan');
  // With bottles but under MIN_SCORED rated of their type, the match meter leads: it opens the
  // unrated ones in My Wines when there are any, else the camera.
  const early = await page.evaluate(() => {
    const w = (t, r) => ({ name: 'x' + Math.random(), type: t, rating: r });
    const a = LearnNext.home([w('red', 90), w('red', 0)]).primary, b = LearnNext.home([w('red', 90)]).primary;
    return { a: { kind: a.kind, title: a.title, progress: a.progress, unrated: a.unrated, why: a.why }, b: { kind: b.kind, unrated: b.unrated } };
  });
  expect(early.a).toEqual({ kind: 'match', title: 'Rate 2 more reds and every red comes with a match', progress: '1 of 3 reds rated', unrated: 1, why: '1 of your reds is waiting for a rating.' });
  expect(early.b).toEqual({ kind: 'match', unrated: 0 });
  // Someone with the match live for a type is past the beginner series: it waits behind the rest.
  const seasoned = await page.evaluate(() => { const w = (r) => ({ name: 'y' + Math.random(), type: 'red', rating: r }); const n = LearnNext.home([w(90), w(88), w(92)]); return [n.primary.kind, ...n.more.map((m) => m.kind)]; });
  expect(seasoned[0]).not.toBe('onramp');
  // The hero's match meter opens My Wines on the unrated reds.
  await page.evaluate(() => { Store.setJSON('vinterest_wines', [{ name: 'Rated Rioja', type: 'red', rating: 90, scanned_at: new Date().toISOString() }, { name: 'Waiting Rioja', type: 'red', scanned_at: new Date().toISOString() }]); Store.set('vinterest_onboarded', '1'); });
  await page.goto(`${BASE}/#home`); // ?demo=1 would seed its nineteen wines over these
  await page.getByTestId('home-path').getByText('Rate 2 more reds and every red comes with a match').click();
  await expect(root(page)).toContainText('Waiting Rioja');
  await expect(root(page)).not.toContainText('Rated Rioja');
  // Ratings on Home take the score's own colour band (90+ green), and Mastery is its own labelled Pro row.
  await page.goto(`${BASE}/?demo=1#home`);
  await expect(root(page).getByText('Your Mastery map')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Home takes you straight there: a type picked on the WineDNA panel opens that tab, the script row opens Scripts', async ({ context, page }) => {
  await demo(context, page, [], { vinterest_dna_collapsed_v1: JSON.stringify({ scripts: true }) });
  await page.goto(`${BASE}/?demo=1#home`);
  await page.getByLabel('Your Rosé WineDNA').click();
  await page.getByTestId('home-taste').click({ position: { x: 60, y: 60 } });
  await expect(root(page).getByText('Rosé', { exact: true }).first()).toHaveCSS('font-weight', '500');

  await page.goto(`${BASE}/?demo=1#home`);
  await root(page).getByText('Your red sommelier script', { exact: true }).click();
  await expect(root(page).getByText('Red', { exact: true }).first()).toHaveCSS('font-weight', '500');
  const scripts = page.locator('[data-section="scripts"]');
  await expect(scripts).toBeInViewport();
  // Opened, even though it was collapsed: no "Expand for full details" under it.
  await expect(scripts).not.toContainText('Expand for full details');
});

test('a filled-in suggestion clears with one backspace; your own words don\'t', async ({ context, page }) => {
  await demo(context, page, []);
  await page.goto(`${BASE}/?demo=1#home`);
  const box = page.getByLabel('Ask Vinny');
  await root(page).locator('form div[style*="cursor: text"]').click();
  expect((await box.inputValue()).length).toBeGreaterThan(5);
  await box.press('Backspace');
  await expect(box).toHaveValue('');

  // Their own text deletes one letter at a time, as usual.
  await box.type('Is Rioja oaky');
  await box.press('Backspace');
  await expect(box).toHaveValue('Is Rioja oak');

  // A suggestion they've added to is theirs too.
  await page.evaluate(() => Vinny.remember('What goes with lamb?'));
  await box.fill('');
  await box.blur(); await box.focus();
  await root(page).getByText('What goes with lamb?', { exact: true }).click();
  await expect(box).toHaveValue('What goes with lamb?');
  await box.press('End'); await box.type(' tonight');
  await box.press('Backspace');
  await expect(box).toHaveValue('What goes with lamb? tonigh');

  // And × clears anything.
  await page.getByLabel('Clear', { exact: true }).click();
  await expect(box).toHaveValue('');
});

test('typing straight after tapping a suggestion never gets the cursor moved mid-word (slow phone)', async ({ context, page }) => {
  await demo(context, page, []);
  await page.goto(`${BASE}/?demo=1#home`);
  const box = page.getByLabel('Ask Vinny');
  await page.evaluate(() => Vinny.remember('What goes with lamb?'));
  await root(page).locator('form div[style*="cursor: text"]').click();
  await box.press('Backspace'); await box.blur(); await box.focus();
  // Hold back timers so the "cursor to the end" step runs only after typing, as on a slow phone.
  await page.evaluate(() => { const st = window.setTimeout; window.__held = []; window.setTimeout = (fn, ms, ...a) => (ms === 0 ? (window.__held.push(() => fn(...a)), 0) : st(fn, ms, ...a)); });
  await root(page).getByText('What goes with lamb?', { exact: true }).click();
  await box.press('End'); await box.type(' tonight');
  await page.evaluate(() => window.__held.forEach((f) => f()));
  await box.type('!');
  await expect(box).toHaveValue('What goes with lamb? tonight!');
});

// What's new (WhatsNew): once, on the first calm screen after an update; never for someone new.
test('What\'s new shows once after an update, opens what it\'s about, and never shows to someone new', async ({ context, page }) => {
  await makeDeterministic(page);
  await seedLocalStorage(page, { vinterest_onboarded: '1', vinterest_wineDNA_unlock_seen: '1' });
  await stubNetwork(context, { whatsNew: 'real' });
  await page.goto(`${BASE}/#home`);
  // 2.0.0 is a big release, so it's the tour: one feature a slide, Skip always there, and a slide's own button.
  const sheet = page.getByTestId('whats-new');
  await expect(sheet).toContainText('New in Vinterest 2.0');
  await expect(page.getByTestId('tour-slide')).toContainText('Introducing');
  await expect(page.getByTestId('tour-slide')).toContainText('Vinterest 2.0');
  const n = await page.getByTestId('tour-dots').locator('[role=button]').count();
  expect(n).toBe(6);
  await expect(page.getByTestId('tour-skip')).toBeVisible();
  await page.getByTestId('tour-next').click();
  // The look: Home before and after, both pictures in the build.
  await expect(page.getByTestId('tour-slide')).toContainText('A whole new look.');
  await expect(page.getByTestId('tour-phone')).toBeVisible();
  await expect(page.getByTestId('tour-pick-1')).toHaveAttribute('aria-selected', 'true');
  await page.getByTestId('tour-pick-0').click();
  await expect(page.getByTestId('tour-pick-0')).toHaveAttribute('aria-selected', 'true');
  expect(await page.getByTestId('tour-shot-home-after').evaluate((e) => e.style.clipPath)).toContain('100%');
  expect(await page.locator('.tour-phone').evaluate((e) => parseFloat(getComputedStyle(e).borderRadius))).toBeGreaterThan(20);
  // Every feature slide shows the app's own screen, and every picture is in the build.
  const shots = await page.evaluate(() => WhatsNew.replay().slides.map((s) => s.shots || []));
  expect(shots.filter((s) => s.length).length).toBe(5);
  for (const f of shots.flat()) expect((await page.request.get(`${BASE}/whatsnew/${f}.jpg`)).status(), f).toBe(200);
  // A swipe moves on and back; the last slide ends on Start exploring.
  const box = await sheet.boundingBox(), swipe = async (from, to) => { await page.mouse.move(box.x + from, box.y + 300); await page.mouse.down(); await page.mouse.move(box.x + to, box.y + 300, { steps: 4 }); await page.mouse.up(); };
  await swipe(300, 80); await expect(page.getByTestId('tour-slide')).toContainText('PodGlass.');
  await swipe(80, 300); await swipe(80, 300); await expect(page.getByTestId('tour-slide')).toContainText('Vinterest 2.0');
  for (const name of ['PodGlass.', 'Your cellar.', 'Country courses.', 'Better matching.']) { await page.getByTestId('tour-next').click(); if (name === 'PodGlass.') await page.getByTestId('tour-next').click(); await expect(page.getByTestId('tour-slide')).toContainText(name); }
  await page.getByTestId('tour-dots').locator('[role=button]').last().click();
  await expect(page.getByTestId('whats-new-done')).toContainText('Start exploring');
  await page.getByTestId('tour-dots').locator('[role=button]').nth(1).click();
  // Show me opens what it's about (Profile, for the look), and the version counts as seen.
  await page.getByTestId('whats-new-open').first().click();
  await expect(sheet).toHaveCount(0);
  await expect(page).toHaveURL(/#account/);
  await page.goto(`${BASE}/#home`);
  await page.reload();
  await page.waitForTimeout(800);
  await expect(sheet).toHaveCount(0);
  // An older version seen: shown again for this one. Nothing newer than the build is ever listed.
  const out = await page.evaluate(() => {
    Store.set(WhatsNew.KEY, '1.0.0'); const again = WhatsNew.items().length;
    const future = WhatsNew._data().some((e) => AppUpdate.older(WhatsNew.installed(), e.v));
    // Someone finishing onboarding is marked as having seen this version.
    Store.remove(WhatsNew.KEY); Settings.setOnboarded(); const fresh = WhatsNew.items().length;
    const synced = Backup.SETTINGS_KEYS.includes(WhatsNew.KEY) || Backup.PROGRESS_KEYS.includes(WhatsNew.KEY);
    return { again: again > 0, future, fresh, synced };
  });
  expect(out).toEqual({ again: true, future: false, fresh: 0, synced: false });
  // Skip closes it for good; Profile plays it again on request.
  await page.evaluate(() => Store.set(WhatsNew.KEY, '1.0.0'));
  await page.goto(`${BASE}/#home`); await page.reload();
  await page.getByTestId('tour-skip').click();
  await expect(sheet).toHaveCount(0);
  await page.reload(); await page.waitForTimeout(800);
  await expect(sheet).toHaveCount(0);
  await page.goto(`${BASE}/#account`);
  await page.getByTestId('tour-replay').click();
  await expect(page.getByTestId('tour-slide')).toContainText('Vinterest 2.0');
  await page.setViewportSize({ width: 375, height: 667 });
  for (let k = 0; k < 6; k++) { const d = page.getByTestId('tour-dots').locator('[role=button]').nth(k); if (!(await d.count())) break; await d.click();
    expect(await page.evaluate(() => { const r = document.querySelector('[data-testid="whats-new"]'), b = r.getBoundingClientRect(); return [...r.querySelectorAll('h1,p,[role=button]')].every((x) => { const q = x.getBoundingClientRect(); return q.left >= b.left - 1 && q.right <= b.right + 1 && q.bottom <= b.bottom + 1; }); }), 'slide ' + k).toBe(true); }
});

// The redesign (Carey, 26 Dec 2026, direction C): Home is one path to their next level.
test('Home is a path: a sentence, where they stand, numbered steps to the next level, then their bottles', async ({ context, page }) => {
  await makeDeterministic(page);
  await stubNetwork(context);
  const now = Date.parse('2026-06-15T12:00:00Z');
  const w = (name, rating, daysAgo, extra = {}) => ({ name, vintage: 2018, type: 'Red', region: 'Rioja', country: 'Spain', producer: 'Bodega ' + name, grapes: ['Tempranillo'], body: 0.6, tannins: 0.55, acidity: 0.55,
    sweetness: 0.05, rating, scan_intent: 'tasted', scanned_at: new Date(now - daysAgo * 86400000).toISOString(), last_scanned: new Date(now - daysAgo * 86400000).toISOString(), ...extra });
  const wines = [w('Nueva', 0, 1, { scan_intent: 'tasting' }), w('Alto', 95, 2), w('Brisa', 91, 3), w('Cumbre', 88, 5), w('Duna', 84, 8)];
  await seedLocalStorage(page, { vinterest_onboarded: '1', vinterest_region: 'UK', vinterest_currency: 'GBP', vinterest_prefs: JSON.stringify({ types: ['red'], budget: 'mid', experience: 'expert' }), vinterest_wines: JSON.stringify(wines), vinterest_dna_welcome_seen: '1' });
  await page.goto(`${BASE}/#home`);
  // The sentence says what's waiting; the card says where they stand.
  await expect(page.getByTestId('home-headline')).toContainText('How was the Nueva 2018?');
  await expect(page.getByTestId('home-level')).toContainText('XP');
  await expect(page.getByTestId('home-level')).toContainText('Wine knowledge');
  // The path: the bottle to rate first, numbered, then quizzes and reads, ending on the next level.
  const steps = page.getByTestId('home-path').getByTestId('path-step');
  expect(await steps.count()).toBeGreaterThan(1);
  expect(await steps.count()).toBeLessThanOrEqual(7);
  await expect(steps.first()).toHaveAttribute('data-kind', 'rate');
  await expect(steps.first()).toContainText('Nueva 2018');
  await expect(steps.first()).toContainText('Rate now');
  await expect(steps.nth(1)).not.toContainText('now'); // only the first step carries the button
  await expect(page.getByTestId('path-goal')).toContainText('XP to go');
  const out = await page.evaluate(() => { const p = LearnNext.path(); return { keys: p.steps.map((x) => x.key), kinds: [...new Set(p.steps.map((x) => x.kind))], waiting: p.waiting, none: LearnNext.path([]).headline }; });
  expect(new Set(out.keys).size).toBe(out.keys.length); // nothing twice
  expect(out.waiting).toBe(1);
  expect(out.none).toBe('It starts with one bottle.');
  // Their bottles, a card each; the taste panel under them.
  await expect(page.getByTestId('home-recent').getByTestId('home-bottle')).toHaveCount(5);
  await expect(page.getByTestId('home-taste')).toContainText('Your WineDNA');
  // The first step opens the bottle on its rating.
  await steps.first().click();
  await expect(root(page)).toContainText('Nueva');
  await expect(root(page)).toContainText(/How was it|Rate/);
});

test('Home\'s WineDNA turns through every type they have, a tick holds one, and last month\'s report is there until opened', async ({ page, context }) => {
  await makeDeterministic(page);
  await stubNetwork(context, { motion: 'real' });
  await page.goto(`${BASE}/logo.png`); // the page's own clock, which the test pins
  const at = await page.evaluate(() => { const d = new Date(Date.now()); return new Date(d.getFullYear(), d.getMonth() - 1, 12, 12).toISOString(); });
  const w = (name, type, rating) => ({ name, vintage: 2020, type, region: 'Rioja', country: 'Spain', producer: 'Bodega ' + name, grapes: ['Tempranillo'], body: 0.6, tannins: 0.5, acidity: 0.55, sweetness: 0.05, rating, scan_intent: 'tasted', scanned_at: at, last_scanned: at });
  const wines = [...['Alto', 'Brisa', 'Cumbre', 'Duna'].map((n) => w(n, 'red', 92)), ...['Eco', 'Faro', 'Gala'].map((n) => ({ ...w(n, 'white', 90), texture: 0.4 })), w('Hilo', 'sparkling', 88)];
  await seedLocalStorage(page, { vinterest_onboarded: '1', vinterest_wines: JSON.stringify(wines), vinterest_dna_welcome_seen: '1' });
  await page.goto(`${BASE}/#home`);
  const on = page.locator('[data-testid="home-taste-type"][data-on]');
  await expect(on).toHaveAttribute('data-type', 'red');
  await expect(page.getByTestId('home-taste-type')).toHaveCount(3); // the one sparkling too: every type with a tab on WineDNA
  const h = (await page.getByTestId('home-taste').boundingBox()).height;
  await expect(on).toHaveAttribute('data-type', 'white', { timeout: 9000 }); // turns by itself
  await expect(root(page)).toContainText('Your white sommelier script');
  await expect(on).toContainText('Texture'); // a white's own trait, where labels gave a figure
  expect((await page.getByTestId('home-taste').boundingBox()).height).toBe(h);
  await page.getByLabel('Your Red WineDNA').click();
  await expect(on).toHaveAttribute('data-type', 'red');
  await page.waitForTimeout(5600);
  await expect(on).toHaveAttribute('data-type', 'red'); // held
  // Last month's report, offered whatever the day; opened once, it stays as a row.
  const month = await page.evaluate(() => TasteMonth.name(TasteMonth.latest(), false));
  await page.getByTestId('month-offer').click();
  await expect(page.getByTestId('month-facts')).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId('month-offer')).toHaveCount(0);
  await page.getByText(`Your ${month} in wine`, { exact: true }).click();
  await expect(page.getByTestId('month-facts')).toBeVisible();
});

test('Home\'s headline turns through things to do, typed out, each a tap into the app', async ({ page, context }) => {
  await makeDeterministic(page);
  await stubNetwork(context, { motion: 'real' });
  const now = Date.now();
  const w = (name, rating, daysAgo, extra = {}) => ({ name, vintage: 2018, type: 'Red', region: 'Rioja', country: 'Spain', producer: 'Bodega ' + name, grapes: ['Tempranillo'], body: 0.6, tannins: 0.55, acidity: 0.55,
    sweetness: 0.05, rating, scan_intent: 'tasted', scanned_at: new Date(now - daysAgo * 86400000).toISOString(), last_scanned: new Date(now - daysAgo * 86400000).toISOString(), ...extra });
  const wines = [w('Nueva', 0, 1, { scan_intent: 'tasting' }), w('Alto', 95, 2), w('Brisa', 91, 3), w('Cumbre', 88, 5), w('Duna', 84, 8)];
  await seedLocalStorage(page, { vinterest_onboarded: '1', vinterest_region: 'UK', vinterest_currency: 'GBP', vinterest_prefs: JSON.stringify({ types: ['red'], budget: 'mid', experience: 'expert' }), vinterest_wines: JSON.stringify(wines), vinterest_dna_welcome_seen: '1' });
  await page.goto(`${BASE}/#home`);
  const head = page.getByTestId('home-headline');
  // The first line types itself out, then its detail shows.
  await expect(head.locator('h2')).toHaveText('How was the Nueva 2018?');
  await expect(page.getByTestId('home-prompt-sub')).not.toBeEmpty();
  // Every line names its own subject: never "a quick quiz" or "something to read".
  const heads = await page.getByTestId('home-prompt-ticks').locator('[role=button]').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  expect(heads.join(' ')).not.toMatch(/A quick quiz|Something to read|Recommended next for you/);
  expect(await page.getByTestId('home-prompt-cta').locator('svg[data-arrow]').count()).toBe(1); // the app's own arrow, not a typed one
  await expect(page.getByTestId('home-prompt-cta')).toContainText(/rate it/i);
  // Three to five of them, and it moves on by itself.
  const ticks = page.getByTestId('home-prompt-ticks').locator('[role=button]');
  const n = await ticks.count();
  expect(n).toBeGreaterThanOrEqual(3); expect(n).toBeLessThanOrEqual(5);
  await expect(head).not.toHaveAttribute('data-prompt', 'rate', { timeout: 8000 });
  // Every line's reason fits in its two lines whole: nothing is cut off behind an ellipsis.
  const lines = await page.evaluate(() => LearnNext.prompts(LearnNext.path(WineHistory.getAll()), { wines: WineHistory.getAll() }).map((x) => x.sub));
  for (const l of lines) { expect(l.length).toBeLessThanOrEqual(78); expect(l).toMatch(/[.!?]$/); }
  for (let k = 0; k < n; k++) {
    await ticks.nth(k).click();
    await expect(head.locator('h2')).toHaveText(await head.locator('h2').getAttribute('aria-label'));
    const sub = await page.getByTestId('home-prompt-sub').innerText();
    expect(sub).toMatch(/[.!?]$/); // a whole sentence, never one that stops halfway
    expect(await page.getByTestId('home-prompt-sub').evaluate((e) => e.getBoundingClientRect().height <= parseFloat(getComputedStyle(e).lineHeight) * 2 + 2)).toBe(true);
  }
  // Ask Vinny's suggestion is the only text in the bar while it types: nothing shows behind it.
  expect(await page.evaluate(() => !document.querySelector('[data-testid="vinny-suggestion"]') || document.querySelector('input[aria-label="Ask Vinny"]').placeholder === '')).toBe(true);
  // A tick picks one; a tap on the headline opens what it says.
  await ticks.last().click();
  const key = await head.getAttribute('data-prompt');
  await expect(head.locator('h2')).toHaveText(await head.locator('h2').getAttribute('aria-label'));
  await head.locator('h2').click();
  await expect(page).not.toHaveURL(/#home$/);
  expect(['script', 'try', 'read', 'quiz']).toContain(key);
});

// Nothing Home says sits in a box (Carey, 29 Dec 2026): only controls and pictures keep an edge.
test('Home has no boxes, and its XP opens the levels on the look picked', async ({ context, page }) => {
  await makeDeterministic(page);
  await stubNetwork(context);
  await page.goto(`${BASE}/?demo=1#home`);
  await expect(page.getByTestId('home-level')).toBeVisible();
  const boxed = await page.evaluate(() => ['home-level', 'home-taste', 'home-recent', 'home-path', 'home-bottle'].filter((id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return false;
    for (let p = el, i = 0; p && i < 2; p = p.parentElement, i++) { const s = getComputedStyle(p); if (parseFloat(s.borderLeftWidth) > 0 && parseFloat(s.borderRightWidth) > 0) return true; } return false; }));
  expect(boxed).toEqual([]);
  await page.getByTestId('home-xp').click();
  const sheet = page.getByTestId('level-sheet');
  await expect(sheet).toContainText('Achievements');
  await expect(sheet.locator('[data-testid="level-row"][aria-current="true"]')).toHaveCount(1);
  expect(await sheet.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(18, 12, 14)');
  await sheet.getByText('Take a quiz', { exact: true }).click();
  await expect(page).toHaveURL(/#learn/);
});
