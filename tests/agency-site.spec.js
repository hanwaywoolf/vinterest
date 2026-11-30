// The Vinterest Agency website (site/agency/, built by scripts/site-agency.mjs into site-agency-dist/, served on
// :4177): the page renders cleanly at phone, tablet and desktop widths; its pictures are the sizes the page says;
// the app it takes them from holds only the invented restaurant and portfolio; the copy keeps the product's rules
// (docs/seller-brief.md); and the form's Worker checks what it's sent.
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

const BASE = 'http://localhost:4177';
const ROOT = path.join(__dirname, '..');
const SHOTS = ['brief', 'shortlist', 'bring', 'catalogue', 'sheet', 'card', 'ask'];

for (const width of [390, 1024, 1440]) {
  test(`the page renders cleanly at ${width}px`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    const res = await page.goto(BASE + '/');
    expect(res.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('#talk-form')).toBeVisible();
    expect(await page.content()).not.toContain('%%');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    // Every picture loads, at the shape the page reserved for it.
    for (const n of SHOTS) {
      const img = page.locator(`[data-testid=shot-${n}] img`);
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((i) => i.complete && i.naturalWidth > 0), n).toBe(true);
    }
    expect(errors).toEqual([]);
    await page.close();
  });
}

// Read a JPEG's size from its header.
function dims(file) {
  const b = fs.readFileSync(file); let i = 2;
  while (i < b.length) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1]; if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + b.readUInt16BE(i + 2); }
  throw new Error('no size in ' + file);
}

test('the console turns by its tabs, scrolls its pages, and a section opens its page', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await page.goto(BASE + '/#console');
  const tabs = page.locator('.c-tabs button'), on = page.locator('.scene.on');
  await expect(tabs).toHaveCount(7);
  await expect(on).toHaveAttribute('data-testid', 'shot-brief');
  // The pages' names run down the left of the laptop, the one showing opened to its description, and the names, the
  // description and the whole laptop sit in the window together.
  await expect(tabs.nth(0).locator('span')).toBeVisible();
  await expect(tabs.nth(0)).toContainText('Their list in four figures');
  await expect(tabs.nth(1).locator('span')).toBeHidden();
  await page.locator('.console').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const lap = await page.evaluate(() => { const q = (x) => document.querySelector('.console ' + x).getBoundingClientRect(), t = q('.c-tabs'), n = q('.note'), r = q('.screen'), b = q('.base'); return { top: Math.min(t.top, r.top), bottom: Math.max(n.bottom, b.bottom), beside: r.left - t.right, tall: b.bottom - r.top, wide: r.width }; });
  expect(lap.top).toBeGreaterThan(60);
  expect(lap.bottom).toBeLessThan(900);
  expect(lap.beside).toBeGreaterThan(20);
  expect(lap.tall).toBeLessThan(900 - 100);
  expect(lap.wide).toBeGreaterThan(820);
  // The page is whole inside the screen, at the screen's width, and scrolls.
  await expect.poll(() => on.evaluate((f) => f.scrollHeight > f.clientHeight * 2)).toBe(true);
  await expect.poll(() => on.evaluate((f) => { const im = f.querySelector('img'), i = im.getBoundingClientRect(); return Math.abs(i.width - f.clientWidth) < 3 && Math.abs(i.width / i.height - im.getAttribute('width') / im.getAttribute('height')) < 0.01; })).toBe(true);
  await on.evaluate((f) => { f.scrollTop = 600; });
  expect(await on.evaluate((f) => f.scrollTop)).toBe(600);
  await tabs.nth(3).click();
  await expect(on).toHaveAttribute('data-testid', 'shot-catalogue');
  // Down the column of names by keyboard.
  await tabs.nth(3).press('ArrowDown');
  await expect(on).toHaveAttribute('data-testid', 'shot-sheet');
  // Closed, the laptop gives its space to what the page showing is for, and the tabs turn the text.
  const box = () => page.locator('.c-main').evaluate((el) => Math.round(el.getBoundingClientRect().height));
  const open = await box();
  await page.click('.c-lid');
  await expect(page.locator('.console')).toHaveClass(/closed/);
  const told = page.locator('.c-details .detail.on');
  await expect(told).toBeVisible();
  await expect(told).toContainText('What it shows');
  await expect(told).toContainText('fold it into the bag');
  expect(await box()).toBe(open);
  await tabs.nth(1).click();
  await expect(told).toContainText('best fit first');
  expect(await page.locator('.c-details').evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThan(4);
  await page.click('.c-lid');
  await expect(page.locator('.console')).not.toHaveClass(/closed/);
  await expect(on).toHaveAttribute('data-testid', 'shot-shortlist');
  await page.click('.c-lid');
  // "See them in the Brief" under the gaps opens the Brief at its openings.
  await page.click('[data-show=brief]');
  await expect(page.locator('.console')).not.toHaveClass(/closed/);
  await expect(on).toHaveAttribute('data-testid', 'shot-brief');
  await expect.poll(() => on.evaluate((f) => f.scrollTop)).toBeGreaterThan(300);
  await on.locator('.frame').click();
  await expect(page.locator('#zoom img')).toBeVisible();
  expect(await page.locator('#zoom img').getAttribute('src')).toBe('img/brief.jpg');
  await page.keyboard.press('Escape');
  await expect(page.locator('#zoom')).toBeHidden();
  await page.close();
});

test('each picture is the size the page gives it, with its half-size copy', () => {
  const dir = path.join(ROOT, 'site/agency/img'), sizes = JSON.parse(fs.readFileSync(path.join(dir, 'sizes.json'), 'utf8'));
  for (const n of SHOTS) {
    expect(sizes[n], `${n}: run npm run site:agency:shots`).toBeTruthy();
    expect(dims(path.join(dir, `${n}.jpg`)), n).toEqual([sizes[n].w, sizes[n].h]);
    expect(dims(path.join(dir, `${n}-1x.jpg`)), n + ' at 1x').toEqual([sizes[n].w / 2, sizes[n].h / 2]);
  }
});

test('the app the pictures come from holds only the invented restaurant and portfolio', async ({ browser }) => {
  const js = fs.readFileSync(path.join(ROOT, 'site-agency-dist/app/seller.js'), 'utf8');
  for (const real of [/authentic wines/i, /awsm/i, /eloise/i]) expect(js).not.toMatch(real);
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE + '/app/');
  await expect(page.getByTestId('seller-venue')).toContainText('Thistle & Rye');
  const B = await page.evaluate(() => { const b = SellerMatch.brief(); return { agency: b.agency.name, short: b.shortlist.map((f) => ({ id: f.item.id, written: f.pitch.written })), listings: b.catalogue }; });
  expect(B.agency).toBe('Copperline Wine Agency');
  // Every shortlisted bottle's words still sit beside the figures they were written against.
  expect(B.short.length).toBe(8);
  expect(B.short.filter((x) => !x.written), 'rewrite site/agency/demo/brief.json for these').toEqual([]);
  // What the page writes in its own type is what the engine says now (img/facts.json, read out by the shots script).
  const F = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/agency/img/facts.json'), 'utf8'));
  const now = await page.evaluate(() => { const b = SellerMatch.brief(); return { fits: b.shortlist.map((f) => [f.score, f.landing.bottle, f.landing.glass]), titles: b.openings.map((o) => o.title), openings: b.openings.length, listings: SellerMatch.all().length }; });
  expect(F.fits.map((f) => [f.score, f.bottle, f.glass]), 'run npm run site:agency:shots').toEqual(now.fits);
  for (const g of F.gaps) expect(now.titles, g.title).toContain(g.title);
  const says = await page.evaluate(() => SellerMatch.brief().shortlist.flatMap((f) => (f.pitch.pairings || []).map((x) => x.why)));
  for (const x of F.pours) expect(says, x.name).toContain(x.why);
  expect([F.counts.openings, F.counts.listings]).toEqual([now.openings, now.listings]);
  expect(errors).toEqual([]);
  await page.close();
});

test("the page keeps the product's rules", () => {
  const html = fs.readFileSync(path.join(ROOT, 'site-agency-dist/index.html'), 'utf8'), text = html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ');
  // The fit score is never a chance of a sale, and nothing claims results.
  for (const bad of [/propensity/i, /likel(y|ihood) to (buy|order|sell)/i, /chance of (a )?sale/i, /\d+\s?% (chance|more|higher|lift|increase)/i, /\d+x (more|the) /i, /(more|increase|boost|grow) (your )?sales/i, /close rate/i, /win rate/i]) expect(text).not.toMatch(bad);
  expect(text).toMatch(/not a forecast of a sale/);
  // No price for the product, no running costs, no model names.
  for (const bad of [/per seat (a|per) month/i, /[$£€]\s?\d+\s*(\/|per|a)\s*(seat|month|rep|user)/i, /\btokens?\b/i, /\b(opus|sonnet|haiku|gpt|claude|anthropic)\b/i]) expect(text).not.toMatch(bad);
  // The old name, the real prospect and the real agency are nowhere on it.
  for (const bad of [/vinterest seller/i, /eloise/i, /authentic wines/i, /awsm/i]) expect(html).not.toMatch(bad);
  // The logo is the app's own, from the files `npm run agency:logo` draws: one source.
  expect(html).toMatch(/brand\/vinterest-agency-on-dark@1x\.png/);
  for (const f of ['vinterest-agency-on-dark.png', 'vinterest-agency-on-dark@1x.png']) expect(fs.readFileSync(path.join(ROOT, 'site-agency-dist/brand', f)).equals(fs.readFileSync(path.join(ROOT, 'seller/brand', f)))).toBe(true);
  // The product is Vinterest or Vinterest Agency, never Agency alone (Carey, 29 Nov 2026).
  expect(text.replace(/&amp;/g, '&')).not.toMatch(/(?<!Vinterest |Wine )\bAgency\b/);
  // It says the example is invented.
  expect(text).toMatch(/Thistle &amp; Rye and Copperline Wine Agency are invented/);
});

test('the form refuses what is missing and sends what is right', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  let sent = null;
  await page.route('**/api/talk', (r) => { sent = JSON.parse(r.request().postData()); r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await page.goto(BASE + '/#talk');
  await page.click('#talk-form button');
  await expect(page.locator('#talk-status')).toHaveText('Please fill in the fields marked.');
  expect(sent).toBeNull();
  await page.fill('[name=first_name]', 'Ada'); await page.fill('[name=last_name]', 'Lovelace'); await page.fill('[name=email]', 'ada@example.com'); await page.fill('[name=company]', 'Copperline');
  await page.selectOption('[name=role]', 'manager'); await page.selectOption('[name=seats]', '4–10'); await page.fill('[name=market]', 'Ontario');
  await page.click('#talk-form button');
  await expect(page.locator('#talk-status')).toHaveText("Thanks. We'll reply within two working days.");
  expect(sent).toMatchObject({ first_name: 'Ada', email: 'ada@example.com', role: 'manager', seats: '4–10', market: 'Ontario' });
  await page.close();
});

test("the Worker checks a request, saves it and sends the two emails", async () => {
  // The Worker is an ES module; a copy under another name loads it here, as tests/teams-site.spec.js does.
  const copy = path.join(require('node:os').tmpdir(), `worker-agency-site-${process.pid}.mjs`);
  fs.copyFileSync(path.join(ROOT, 'site/agency/_worker.js'), copy);
  const { readTalk, handleTalk } = await import(require('node:url').pathToFileURL(copy).href + `?t=${Date.now()}`);
  const good = { first_name: 'Ada', last_name: 'Lovelace', email: 'Ada@Example.com', company: 'Copperline', role: 'manager', seats: '4–10', market: 'Ontario', message: 'Hello' };
  expect(readTalk(good).row).toMatchObject({ email: 'ada@example.com', role: 'manager' });
  expect(readTalk({ ...good, role: 'buyer' }).error).toBeTruthy();
  expect(readTalk({ ...good, seats: 'lots' }).error).toBeTruthy();
  expect(readTalk({ ...good, email: 'nope' }).error).toBeTruthy();
  const post = (body, headers = {}) => new Request('https://vinterest.agency/api/talk', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  expect((await handleTalk(post(good), {})).status).toBe(503); // no database set yet
  expect((await handleTalk(post(good, { origin: 'https://elsewhere.example' }), {})).status).toBe(403);
  expect(await (await handleTalk(post({ ...good, website: 'http://spam' }), {})).json()).toEqual({ ok: true }); // the hidden field: accepted, never saved
  const calls = [], real = globalThis.fetch;
  globalThis.fetch = async (url, init) => { calls.push({ url: String(url), body: JSON.parse(init.body) }); return new Response('{}', { status: 201 }); };
  try {
    const res = await handleTalk(post(good), { SUPABASE_URL: 'https://db.example', SUPABASE_SECRET_KEY: 'k', RESEND_API_KEY: 'r' });
    expect(res.status).toBe(200);
  } finally { globalThis.fetch = real; }
  expect(calls[0].url).toBe('https://db.example/rest/v1/agency_requests');
  expect(calls[0].body.email).toBe('ada@example.com');
  expect(calls.filter((c) => c.url.includes('resend.com')).map((c) => c.body.to[0]).sort()).toEqual(['ada@example.com', 'hello@vinterest.app']);
});
