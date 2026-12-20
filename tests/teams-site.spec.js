// The Vinterest Teams website (site/teams/, built by scripts/site-teams.mjs into site-teams-dist/,
// served on :4176): every page renders without errors or sideways scroll at phone, tablet and desktop
// widths, the nav links to real pages and marks the one it's on, and the calculator answers.
const { test, expect } = require('@playwright/test');

const BASE = 'http://localhost:4176';
const PAGES = ['/', '/restaurants', '/groups', '/wineries', '/pricing', '/privacy', '/mise-en-place'];

for (const width of [390, 1024, 1440]) {
  test(`every page renders cleanly at ${width}px`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.route('**/api/country', (r) => r.fulfill({ contentType: 'application/json', body: '{"country":""}' })); // the site's Worker answers this
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    for (const p of PAGES) {
      const res = await page.goto(BASE + p);
      expect(res.status(), p).toBe(200);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('footer')).toBeVisible();
      await expect(page.locator('#pilotForm')).toHaveCount(1);
      // No template token left unfilled, no sideways scroll.
      expect(await page.content(), p).not.toContain('%%');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), p).toBeLessThanOrEqual(0);
    }
    expect(errors).toEqual([]);
    await page.close();
  });
}

test('the nav goes to each page and marks the one it is on', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.route('**/api/country', (r) => r.fulfill({ contentType: 'application/json', body: '{"country":""}' }));
  await page.goto(BASE + '/');
  // Grouped links open from their group's name; the rest sit in the nav itself.
  for (const [group, name, path] of [['Who it\'s for', 'Restaurants and wine bars', '/restaurants'], ['Who it\'s for', 'Restaurant groups', '/groups'], ['Who it\'s for', 'Wineries and tasting rooms', '/wineries'], [null, 'Mise en place', '/mise-en-place'], [null, 'Pricing', '/pricing']]) {
    if (group) { await page.locator('header nav .ddb', { hasText: group }).click(); await expect(page.locator('header nav .dd.on .ddm')).toBeVisible(); }
    await page.locator('header nav a', { hasText: name }).first().click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.locator('header nav a[aria-current="page"]')).toContainText(name);
  }
  // Every in-site link leads somewhere that exists.
  const hrefs = await page.evaluate(() => [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href').split('#')[0]));
  for (const h of new Set(hrefs)) expect((await page.request.get(BASE + h)).status(), h).toBe(200);
  await page.close();
});

// On a phone the nav is behind a menu button, with every group shown.
test('on a phone the menu button opens the whole nav', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.route('**/api/country', (r) => r.fulfill({ contentType: 'application/json', body: '{"country":""}' }));
  await page.goto(BASE + '/');
  await expect(page.locator('header nav')).toBeHidden();
  await page.locator('header .menub').click();
  await expect(page.locator('header nav a', { hasText: 'Restaurant groups' })).toBeVisible();
  await expect(page.locator('header nav a', { hasText: 'Mise en place' })).toBeVisible();
  await page.locator('header nav a', { hasText: 'Mise en place' }).click();
  await expect(page).toHaveURL(/\/mise-en-place$/);
  await expect(page.locator('h1')).toContainText('Mise en place');
  await page.close();
});

test('the calculator follows the inputs', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + '/');
  const five = page.locator('[data-sc="5"]');
  const before = await five.textContent();
  await page.locator('[data-in="covers"]').fill('300');
  await expect(five).not.toHaveText(before);
  // 300 covers × (0.5 × £9 + 0.1 × £42) × 6 nights × 52 weeks × 5%
  await expect(five).toHaveText('£40,716');
  // The bottle list is for a prospect's own page only (/for/…), never the public site.
  await expect(page.locator('.cellar')).toHaveCount(0);
  await page.close();
});

// The console's pictures and the sizes the page plays them at are taken together (npm run site:teams:shots): a
// picture retaken by hand, or a size edited without its picture, would scroll the laptop to the wrong place.
test('the console scenes play at the size their pictures are', async ({ page }) => {
  const fs = require('node:fs'), path = require('node:path'), dir = path.join(__dirname, '..', 'site', 'teams', 'img', 'scenes');
  const sizes = JSON.parse(fs.readFileSync(path.join(dir, 'sizes.json'), 'utf8'));
  const dims = (f) => { const d = fs.readFileSync(path.join(dir, f)); for (let i = 2; i < d.length;) { if (d[i] !== 0xff) { i++; continue; } const m = d[i + 1]; if (m >= 0xc0 && m <= 0xc2) return [d.readUInt16BE(i + 7), d.readUInt16BE(i + 5)]; i += 2 + d.readUInt16BE(i + 2); } };
  expect(sizes.look, 'taken from the console the demo restaurant opens on').toBe('preview');
  for (const [k, w] of [['dash', 1440], ['sales', 1440], ['team', 1440], ['training', 1440], ['wines', 1440], ['menu', 1440], ['card', sizes.cardW], ['dish', sizes.dishW], ['mgr', sizes.mgrW]]) expect(dims(k + '.jpg'), k).toEqual([w, sizes[k]]);
  for (const k of ['dash', 'sales', 'team', 'training', 'wines', 'menu']) { expect(dims('nav-' + k + '.jpg'), k).toEqual([sizes.navW, 900]); expect(sizes.navTap[k].x, 'the tap is on the navigation').toBeLessThan(sizes.navW); }
  for (const k of ['card', 'dish']) { expect(dims(k + '-bg.jpg'), k).toEqual([1440, 900]); expect(sizes[k + 'X'] + sizes[k + 'W']).toBe(1440);
    expect(sizes[k + 'Tap'].y, 'the row is on screen').toBeGreaterThan(0); expect(sizes[k + 'Tap'].y).toBeLessThan(840); expect(sizes[k + 'At']).toBeLessThanOrEqual(1); }
  await page.goto(BASE + '/');
  expect(await page.content()).toContain(`const SZ = ${JSON.stringify(sizes)};`);
});

test('the sitemap lists every page', async ({ request }) => {
  const xml = await (await request.get(BASE + '/sitemap.xml')).text();
  for (const p of PAGES) expect(xml).toContain(`https://vinterest.team${p === '/' ? '/' : p}<`);
});

// demo.vinterest.team: the app's Worker serves the team app at the root of its own address, so the
// demo never opens on the consumer app; the script and photos come from /team/, fonts from the root.
test('the demo address serves the team app at its root', async () => {
  const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
  const copy = path.join(os.tmpdir(), `worker-demo-${process.pid}.mjs`);
  fs.copyFileSync(path.join(__dirname, '..', '_worker.js'), copy);
  const worker = (await import(require('node:url').pathToFileURL(copy).href + `?t=${Date.now()}`)).default;
  const asked = [];
  const env = { ASSETS: { fetch: async (req) => { const p = new URL(req.url).pathname; asked.push(p); return new Response(p, { status: 200, headers: { 'content-type': 'text/plain' } }); } } };
  const get = (u) => worker.fetch(new Request(u, { redirect: 'manual' }), env);
  let r = await get('https://demo.vinterest.team/');
  expect(r.status).toBe(302); expect(r.headers.get('location')).toBe('https://demo.vinterest.team/?seed=demo');
  r = await get('https://demo.vinterest.team/?seed=demo&view=console');
  expect(await r.text()).toBe('/team/'); expect(r.headers.get('cache-control')).toContain('no-cache');
  expect(await (await get('https://demo.vinterest.team/team.js?v=1')).text()).toBe('/team/team.js');
  expect(await (await get('https://demo.vinterest.team/faces/1.png')).text()).toBe('/team/faces/1.png');
  expect(await (await get('https://demo.vinterest.team/fonts/fonts.css')).text()).toBe('/fonts/fonts.css');
  r = await get('https://demo.vinterest.team/team/?seed=demo');
  expect(r.status).toBe(301); expect(r.headers.get('location')).toBe('https://demo.vinterest.team/?seed=demo');
  r = await get('https://demo.vinterest.team/wines');
  expect(r.status).toBe(302);
  // The app's own address is untouched.
  expect(await (await get('https://vinterest.pages.dev/')).text()).toBe('/');
});

test('the demo buttons follow the branch', async () => {
  const { demoUrl } = await import(require('node:url').pathToFileURL(require('node:path').join(__dirname, '..', 'scripts', 'site-teams.mjs')).href);
  expect(demoUrl('main')).toBe('https://demo.vinterest.team/?seed=demo&view=console');
  expect(demoUrl(undefined)).toBe('https://demo.vinterest.team/?seed=demo&view=console');
  expect(demoUrl('claude/teams-site')).toBe('https://claude-teams-site.vinterest.pages.dev/team/?seed=demo&view=console');
});

// The demo restaurant opens full screen over the page, from the laptop and from every link to it, and
// loads the console only when first opened; Esc and × close it.
test('the demo opens full screen over the page and closes again', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.route('https://demo.vinterest.team/**', (r) => r.fulfill({ contentType: 'text/html', body: '<title>demo</title><p>The Larkspur</p>' }));
  await page.goto(BASE + '/');
  const box = page.locator('#demoBox');
  await expect(box).toBeHidden();
  expect(await box.locator('iframe').getAttribute('src')).toBeNull();
  await page.locator('.lid').click();
  await expect(box).toBeVisible();
  expect(await box.locator('iframe').getAttribute('src')).toBe('https://demo.vinterest.team/?seed=demo&view=console');
  await page.keyboard.press('Escape');
  await expect(box).toBeHidden();
  await page.locator('header nav ~ .doors a', { hasText: 'Try Restaurant Demo' }).click();
  await expect(box).toBeVisible();
  await page.locator('[data-demo-close]').click();
  await expect(box).toBeHidden();
  // Every page carries it, so the nav's link works everywhere.
  await page.goto(BASE + '/pricing');
  await page.locator('header .doors a', { hasText: 'Try Restaurant Demo' }).click();
  await expect(page.locator('#demoBox')).toBeVisible();
  await page.close();
});

// The pilot form: every page carries it, "Other" asks what, and it posts the answers to /api/pilot and
// thanks them in place.
test('the pilot form asks what it needs and sends it', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
  let sent = null;
  await page.route('**/api/pilot', (r) => { sent = JSON.parse(r.request().postData()); r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await page.route('**/api/country', (r) => r.fulfill({ contentType: 'application/json', body: '{"country":"CA"}' }));
  await page.goto(BASE + '/restaurants');
  await expect(page.locator('header .doors a', { hasText: 'Sign up for a pilot' })).toHaveAttribute('href', '#pilot');
  await expect(page.locator('#p-country')).toHaveValue('CA');
  const f = page.locator('#pilotForm');
  await f.locator('button[type=submit]').click();
  await expect(page.locator('#pilotNote')).toContainText('First name');
  expect(sent).toBeNull();
  await f.locator('#p-first').fill('Martin'); await f.locator('#p-last').fill('Lee'); await f.locator('#p-email').fill('martin@example.com');
  await f.locator('#p-company').fill('The Larkspur'); await f.locator('#p-city').fill('Toronto');
  await f.locator('#p-type').selectOption('wine_bar'); await f.locator('#p-sites').selectOption('1'); await f.locator('#p-team').selectOption('10–25');
  await expect(f.locator('#p-pos-other')).toBeHidden();
  await f.locator('#p-pos').selectOption('other');
  await expect(f.locator('#p-pos-other')).toBeVisible();
  await f.locator('#p-wines').selectOption('50–150');
  await f.locator('button[type=submit]').click();
  await expect(page.locator('#pilotNote')).toContainText('Which POS');
  await f.locator('#p-pos-other').fill('TouchBistro');
  await f.locator('button[type=submit]').click();
  await expect(page.getByTestId('pilot-done')).toContainText('The Larkspur');
  expect(sent).toMatchObject({ first_name: 'Martin', company: 'The Larkspur', city: 'Toronto', country: 'CA', venue_type: 'wine_bar', pos: 'other', pos_other: 'TouchBistro', list_size: '50–150' });
  await page.close();
});

// The site's Worker: a request is checked, saved with the server key, and two emails go out (the
// confirmation to them, the request to us); bots, other sites and a missing setup are refused.
test('the site Worker saves a pilot request and emails both sides', async () => {
  const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
  const copy = path.join(os.tmpdir(), `worker-teams-site-${process.pid}.mjs`);
  fs.copyFileSync(path.join(__dirname, '..', 'site', 'teams', '_worker.js'), copy);
  const mod = await import(require('node:url').pathToFileURL(copy).href + `?t=${Date.now()}`);
  const good = { first_name: 'Ada', last_name: 'L', email: 'Ada@Example.com', company: 'The Larkspur', city: 'Bristol', country: 'GB', venue_type: 'restaurant', sites: '1', team_size: '10–25', pos: 'square', list_size: '50–150', notes: 'Soon,\nplease' };
  expect(mod.readPilot({ ...good, venue_type: 'pub' }).error).toMatch(/type of business/);
  expect(mod.readPilot({ ...good, pos: 'other' }).error).toMatch(/which POS/);
  expect(mod.readPilot({ ...good, venue_type: 'other', venue_type_other: 'Hotel bar' }).row.venue_type_other).toBe('Hotel bar');
  expect(mod.readPilot({ ...good, pos_other: 'ignored' }).row.pos_other).toBeNull();
  const calls = [], real = global.fetch;
  global.fetch = async (url, init) => { calls.push({ url: String(url), init }); return new Response('[]', { status: 201 }); };
  try {
    const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SECRET_KEY: 'sk', RESEND_API_KEY: 're', PILOT_NOTIFY: 'carey@example.com' };
    const post = (body, h = {}) => new Request('https://vinterest.team/api/pilot', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://vinterest.team', 'cf-connecting-ip': String(Math.random()), ...h }, body: JSON.stringify(body) });
    let res = await mod.handlePilot(post(good), env);
    expect(res.status).toBe(200);
    const db = calls.find((c) => c.url.includes('/rest/v1/pilot_requests'));
    expect(db.init.headers.apikey).toBe('sk');
    expect(JSON.parse(db.init.body)).toMatchObject({ email: 'ada@example.com', company: 'The Larkspur', pos: 'square', notes: 'Soon,\nplease' });
    const mails = calls.filter((c) => c.url.includes('resend')).map((c) => JSON.parse(c.init.body));
    expect(mails.map((m) => m.to[0]).sort()).toEqual(['ada@example.com', 'carey@example.com']);
    expect(mails.find((m) => m.to[0] === 'carey@example.com')).toMatchObject({ reply_to: 'ada@example.com', subject: 'Pilot request: The Larkspur, Bristol' });
    calls.length = 0;
    expect((await (await mod.handlePilot(post({ ...good, website: 'x' }), env)).json()).ok).toBe(true); // the honeypot
    expect((await mod.handlePilot(post(good, { origin: 'https://evil.example' }), env)).status).toBe(403);
    expect((await mod.handlePilot(post({ ...good, email: 'nope' }), env)).status).toBe(400);
    expect((await mod.handlePilot(post(good), {})).status).toBe(503);
    expect(calls).toEqual([]);
    const r = await mod.default.fetch(new Request('https://www.vinterest.team/pricing'), {});
    expect(r.status).toBe(301); expect(r.headers.get('location')).toBe('https://vinterest.team/pricing');
  } finally { global.fetch = real; }
});

// The laptop's console demo: whichever section is picked opens at the top of its page and rests there
// before it scrolls, and so does a wine's card when it opens.
test('each console scene, and the wine card, opens at the top of its page', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.route('**/api/country', (r) => r.fulfill({ contentType: 'application/json', body: '{"country":""}' }));
  await page.goto(BASE + '/');
  // Until the laptop is on screen nothing counts down: it rests on the first section however long the headline is read.
  await page.waitForTimeout(1500);
  expect(await page.getAttribute('[data-scene=dash]', 'aria-selected')).toBe('true');
  expect(await page.evaluate(() => document.getElementById('tabs').classList.contains('wait'))).toBe(true);
  await page.locator('#stage').scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(() => document.getElementById('tabs').classList.contains('wait'))).toBe(false);
  expect(await page.getAttribute('[data-scene=dash]', 'aria-selected')).toBe('true');
  const pan = () => page.evaluate(() => { const e = document.querySelector('#stage .ly[data-pan]'); return e && { img: e.src.split('/').pop().split('?')[0], y: e.style.transform || 'none' }; });
  for (const k of ['sales', 'team', 'training', 'cards', 'dash', 'menu']) {
    await page.click(`[data-scene=${k}]`);
    await page.waitForTimeout(1200);
    expect((await pan()).y, k).toMatch(/^(none|translateY\(0px\))$/);
  }
  await page.click('[data-scene=cards]');
  await expect.poll(async () => (await pan()).img, { timeout: 12000 }).toBe('card.jpg');
  await page.waitForTimeout(800);
  expect((await pan()).y).toMatch(/^(none|translateY\(0px\))$/);
  await page.close();
});

// A page written for one restaurant: reachable by its address, never listed, and its sums are its own prices.
test('a private page is hidden from search and adds up', async ({ page, request }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BASE + '/for/princess-royal');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('h1')).toContainText('132 wines');
  expect(await (await request.get(BASE + '/sitemap.xml')).text()).not.toContain('/for/');
  expect(await (await request.get(BASE + '/robots.txt')).text()).toContain('Disallow: /for/');
  const box = page.locator('#prCalc');
  await expect(box.locator('[data-t="day"]')).toHaveText('£191');       // 3 × £23 + 5 × £14 + 4 × £13
  await expect(box.locator('[data-t="week"]')).toHaveText('£1,337');
  await expect(box.locator('[data-t="year"]')).toHaveText('£69,524');
  await box.locator('[data-in="up"]').fill('0');
  await expect(box.locator('[data-t="day"]')).toHaveText('£122');
  // the list as bottles: one per wine, and the filters count what the page says
  await expect(page.locator('.cellar-grid i')).toHaveCount(132);
  await page.locator('.cellar-tabs [data-mode="bottle"]').click();
  await expect(page.locator('.cellar-tabs [data-mode="bottle"] b')).toHaveText('94');
  await expect(page.locator('.cellar-grid i.off')).toHaveCount(38);
  await expect(page.locator('.cellar-tabs [data-mode="top"] b')).toHaveText('33');
  await expect(page.locator('.cellar-cap')).toContainText('94 are bottle only');
  // naming a bottle moves nothing; clicking it opens that wine's card
  const tops = () => page.evaluate(() => ['.cellar-cap', 'h1', '.cellar-key', '.pr-facts'].map((q) => Math.round(document.querySelector(q).getBoundingClientRect().top + scrollY)));
  const before = await tops();
  const last = page.locator('.cellar-grid i').last();
  await last.hover();
  await expect(page.locator('.cellar-pick')).toContainText('Blanc des Millénaires');
  expect(await tops()).toEqual(before);
  await last.click();
  const card = page.locator('dialog.wcard');
  await expect(card.locator('h3')).toContainText('Blanc des Millénaires');
  await expect(card.locator('.price')).toHaveText('£310 a bottle · bottle only');
  await expect(card.getByText('What to say at the table')).toBeVisible();
  await card.locator('.wcard-x').click();
  await expect(card).toBeHidden();
  for (const a of await page.locator('a[data-demo]').all()) await expect(a).toHaveAttribute('href', 'https://princessroyal.vinterest.team/demo/?view=console'); // their own address: the page at its root, the demo beside it
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

// Eloise's page (Toronto): the same private page on its own list, in Canadian dollars, built from the seed's two files.
test("Eloise's private page is hidden from search and adds up in dollars", async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BASE + '/for/eloise');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('h1')).toContainText('76 wines');
  await expect(page.locator('.pr-pair .them')).toHaveAttribute('src', /\/img\/for\/eloise\.svg/);
  expect(await page.locator('.pr-pair .them').evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
  const box = page.locator('#prCalc');
  await expect(box.locator('[data-t="day"]')).toHaveText('$339');       // 3 × $65 + 5 × $16 + 4 × $16
  await expect(box.locator('[data-t="week"]')).toHaveText('$2,034');    // six days
  await expect(box.locator('[data-t="year"]')).toHaveText('$105,768');
  await box.locator('[data-in="up"]').fill('0');
  await expect(box.locator('[data-t="day"]')).toHaveText('$144');
  await expect(page.locator('.cellar-grid i')).toHaveCount(76);
  await page.locator('.cellar-tabs [data-mode="bottle"]').click();
  await expect(page.locator('.cellar-tabs [data-mode="bottle"] b')).toHaveText('64');
  await expect(page.locator('.cellar-grid i.off')).toHaveCount(12);
  await expect(page.locator('.cellar-tabs [data-mode="top"]')).toContainText('$150 and over');
  await expect(page.locator('.cellar-tabs [data-mode="top"] b')).toHaveText('31');
  // the most expensive bottle on the list (the magnum-only wines come after it) opens its card
  const staglin = page.locator('.cellar-grid i').nth(74);
  await staglin.click();
  const card = page.locator('dialog.wcard');
  await expect(card.locator('h3')).toContainText('Staglin Family');
  await expect(card.locator('.price')).toHaveText('$930 a bottle · bottle only');
  await expect(card.getByText('What to say at the table')).toBeVisible();
  await card.locator('.wcard-x').click();
  await expect(card).toBeHidden();
  await expect(page.locator('.pr-foot')).toContainText('Vinterest is independent of Eloise');
  await expect(page.locator('body')).not.toContainText('£');
  for (const a of await page.locator('a[data-demo]').all()) await expect(a).toHaveAttribute('href', 'https://eloise.vinterest.team/demo/?view=console'); // their own address: the page at its root, the demo beside it
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

// A prospect page plays its own list: the headline's first line, the bottles arriving one at a time and faster as they
// go, then the second line, then the bottle-only wines lit. The facts count up and each dish's line types itself.
for (const [slug, total, only] of [['eloise', 76, 64], ['princess-royal', 132, 94]]) {
  test(`${slug}: the bottles pour in, then the headline's second line`, async ({ page }) => {
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${BASE}/for/${slug}`);
    const hero = page.locator('.pr-hero'), em = page.locator('.pr-hero h1 em');
    await expect(hero).toHaveClass(/pour-wait/);
    expect(+(await em.evaluate((e) => getComputedStyle(e).opacity))).toBeLessThan(0.5);
    await expect(page.locator('.cellar.pouring')).toHaveCount(1);
    const gaps = await page.evaluate(() => [...document.querySelectorAll('.cellar-grid i')].map((b) => parseFloat(b.style.getPropertyValue('--d'))));
    expect(gaps.length).toBe(total);
    expect(gaps[1] - gaps[0]).toBeGreaterThan(200);                                   // slow to start
    expect(gaps[total - 1] - gaps[total - 2]).toBeLessThan(30);                       // a patter by the end
    await expect(page.locator('.cellar-cap')).toHaveText(/^\d+ wines?$/);             // counted in
    await expect(hero).not.toHaveClass(/pour-wait/, { timeout: 12000 });
    await expect(em).toHaveCSS('opacity', '1');
    await expect(page.locator('.cellar')).toHaveAttribute('data-mode', 'bottle', { timeout: 8000 });
    await expect(page.locator('.cellar-cap')).toContainText(`${only} are bottle only`);
    await expect(page.locator('.cellar-grid i.pick')).toHaveCount(1, { timeout: 8000 });   // the most expensive bottle-only wine names itself
    await expect(page.locator('.cellar-pick')).toContainText('bottle only');
    const fact = page.locator('.pr-fact b').first(), want = await page.evaluate(() => document.querySelector('.pr-fact b').textContent);
    await page.locator('.pr-facts').scrollIntoViewIfNeeded();
    await page.locator('.pr-fact').last().scrollIntoViewIfNeeded();
    await expect(page.locator('.pr-fact.on')).toHaveCount(6);
    await expect(fact).toHaveText(want);
    const quote = page.locator('.pr-dish blockquote').first();
    await quote.scrollIntoViewIfNeeded();
    await expect.poll(() => quote.evaluate((q) => q.textContent === q.dataset.full && q.getAttribute('aria-label') === q.dataset.full), { timeout: 15000 }).toBe(true);
    expect(errors).toEqual([]);
  });
}

test('on a phone the headline does not wait for a scroll to the bottles', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto(BASE + '/for/eloise');
  await expect(page.locator('.pr-hero')).not.toHaveClass(/pour-wait/);
  await expect(page.locator('.pr-hero h1 em')).toHaveCSS('opacity', '1');
  // One column: headline, lead, the bottles, then the buttons; the headline a touch larger than the desktop minimum.
  const ys = await page.evaluate(() => ['.pr-hero .lead', '.pr-hero .cellar', '.pr-hero .cta'].map((q) => document.querySelector(q).getBoundingClientRect().top));
  expect(ys[0]).toBeLessThan(ys[1]); expect(ys[1]).toBeLessThan(ys[2]);
  expect(parseFloat(await page.locator('.pr-hero h1').evaluate((h) => getComputedStyle(h).fontSize))).toBeGreaterThan(35);
  expect(await page.locator('.pr-hero h1 em').evaluate((e) => e.getBoundingClientRect().right <= innerWidth - 16)).toBe(true);
  await page.locator('.cellar-grid').scrollIntoViewIfNeeded();
  await expect(page.locator('.cellar')).toHaveAttribute('data-mode', 'bottle', { timeout: 15000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('a prospect page with reduced motion shows everything at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(BASE + '/for/eloise');
  await expect(page.locator('.pr-hero')).not.toHaveClass(/pour-wait/);
  await expect(page.locator('.pr-hero h1 em')).toHaveCSS('opacity', '1');
  await expect(page.locator('.cellar')).toHaveAttribute('data-mode', 'bottle');
  await expect(page.locator('.rv')).toHaveCount(0);
  await expect(page.locator('.pr-dish blockquote').first()).toContainText('special-occasion bottle');
});

// The hero's phone is the Teams app itself (live.js, the app's sources): it opens on Today, starts the day's
// drill and answers it, so the site can't show a drill the app no longer has.
test('the hero phone runs the real drill', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => { window.TEAMS_LIVE_SPEED = 6; });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(BASE + '/');
  const app = page.locator('#pstage .live-app');
  await expect(app.locator('[data-scroll]')).toBeAttached({ timeout: 20000 });
  await expect(page.locator('#pstage > img.ly').first()).toBeHidden();          // the pictures have handed over
  await expect(app.locator('[data-testid=team-drill]')).toBeVisible({ timeout: 15000 });
  await expect(app.locator('[data-testid=drill-result]')).toBeVisible({ timeout: 15000 }); // an answer marked by the app
  await expect(app.locator('[data-testid=drill-done]')).toBeVisible({ timeout: 40000 });
  await expect(app.locator('[data-testid=drill-done]')).toContainText(/of 5 right/);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /^(vbiz|vinterest)_/.test(k)))).toEqual([]); // nothing left on the visitor's device
  expect(errors).toEqual([]);
});

// On a phone the hero has no phone, so the drill in "On the floor" is the live one, loaded as the section nears.
test('on a phone the floor carousel runs the real drill', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => { window.TEAMS_LIVE_SPEED = 6; });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE + '/');
  await expect(page.locator('#pstage .live-app')).toHaveCount(0);
  await page.locator('#orbit').scrollIntoViewIfNeeded();
  await expect(page.locator('#ftitle')).toHaveText('The drill');
  await expect(page.locator('#ftry a')).toHaveAttribute('href', /view=phone/); // the phone plays by itself; this opens the app to try by hand
  const app = page.locator('#fstage .live-app');
  await expect(app.locator('[data-testid=drill-result]')).toBeVisible({ timeout: 30000 });
  await expect(app.locator('[data-testid=drill-done]')).toBeVisible({ timeout: 40000 });
  await expect(page.locator('#ftitle')).toHaveText('The card', { timeout: 15000 }); // one run, then the carousel turns
  // Tapped, the phone opens full screen as the app itself, theirs to use: a drill started and answered by hand.
  await page.locator('#fdots button').first().click();
  await page.locator('#orbit .slot').first().locator('.phone').click();
  const full = page.locator('.live-full');
  await expect(full.getByText('Hi Dani')).toBeVisible();
  await expect(page.locator('#fstage .live-app')).toHaveCount(0);                   // the playing phone has stopped
  // It opens on what to try (a sheet on a phone), which names only what runs here and sends the rest to the full demo.
  const guide = full.locator('.live-guide');
  await expect(guide).toBeVisible(); await expect(guide.locator('li')).toHaveCount(5);
  await expect(guide.locator('.lg-more a')).toHaveAttribute('href', /demo\.vinterest\.team/);
  await guide.locator('[data-live-guide-close]').click(); await expect(guide).toBeHidden();
  await full.locator('[data-live-guide]').click(); await expect(guide).toBeVisible();   // and comes back from the bar
  await guide.locator('[data-live-guide-close]').click();
  await full.getByText(/Start today's drill|Practise · 5/).first().click();
  await full.locator('[data-testid=drill-opt]').first().click();
  await full.getByText('Check', { exact: true }).click();
  await expect(full.locator('[data-testid=drill-result]')).toBeVisible();
  await full.locator('[data-live-close]').click();
  await expect(full).toHaveCount(0);
  await expect(page.locator('#fstage .live-app')).toHaveCount(1);                   // and plays again once closed
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

// The launch timeline draws itself with the scroll: nothing lit above it, every step lit once it has passed.
test('the Mise en place timeline lights its steps as the page scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const [url, line, step, n] of [['/?live=off', '.tl', '.s', 5], ['/mise-en-place', '.stepsfull', '.sf', 5]]) {
    await page.goto(BASE + url);
    if (url !== '/mise-en-place') await expect(page.locator(`${line} ${step}.on`)).toHaveCount(0);
    await page.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); scrollTo(0, r.bottom + scrollY - 200); }, line);
    await expect(page.locator(`${line} ${step}.on`)).toHaveCount(n);
  }
  // Reduced motion: no drawing, every step as written.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(BASE + '/mise-en-place');
  await expect(page.locator('.stepsfull.tl-js')).toHaveCount(0);
});

// Hear a table: nothing sounds until Play; then each line is said in turn and Vinny's mark arrives.
test('the table plays its lines and ends on the mark', async ({ page, request }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => { window.TEAMS_TABLE_SPEED = 8; });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(BASE + '/?live=off');
  const table = page.locator('[data-table]');
  await expect(table.locator('.t-line')).toHaveCount(4);
  for (const src of await table.locator('.t-line').evaluateAll((ls) => ls.map((l) => l.dataset.src))) {
    const r = await request.get(BASE + src); expect(r.status()).toBe(200); expect(r.headers()['content-type']).toContain('audio');
  }
  await expect(table).not.toHaveClass(/playing/);
  await table.locator('[data-table-play]').click();
  await expect(table.locator('.t-line.on').first()).toBeVisible();
  await expect(table.locator('.t-mark.on')).toBeVisible({ timeout: 20000 });
  await expect(table.locator('.t-line.on')).toHaveCount(4);
  await expect(table.locator('[data-table-play] .lbl')).toHaveText('Play it again');
  await expect(table.locator('.t-mark')).toContainText('That landed');
  expect(errors).toEqual([]);
});

// The Social Corner's page takes its list and cards from the seed's own files at build time, in Canadian dollars.
test("The Social Corner's private page is built from its seed and adds up", async ({ page, request }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(BASE + '/for/social-corner');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('h1')).toContainText('41 wines');
  expect(await (await request.get(BASE + '/sitemap.xml')).text()).not.toContain('/for/');
  const list = page.locator('.cellar');
  await expect(list.locator('.cellar-grid i')).toHaveCount(41);
  await list.locator('.cellar-tabs [data-mode="bottle"]').click();
  await expect(list.locator('.cellar-tabs [data-mode="bottle"] b')).toHaveText('18');
  await expect(list.locator('.cellar-tabs [data-mode="top"] b')).toHaveText('13');
  await list.locator('.cellar-grid i').last().click();
  const card = page.locator('dialog.wcard');
  await expect(card.locator('h3')).toContainText('Tignanello');
  await expect(card.locator('.price')).toHaveText('$350 a bottle · bottle only');
  await card.locator('.wcard-x').click();
  const box = page.locator('#scCalc');
  await expect(box.locator('[data-t="day"]')).toHaveText('$359');        // 3 × $42 + 10 × $11 + 5 × $15 + 4 × $12
  await expect(box.locator('[data-t="year"]')).toHaveText('$130,676');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

// A prospect's page is drafted from its seed's two files (scripts/site-teams-for.mjs); the analysis holds to them.
test('the page generator reads a seed and drafts a page the build accepts', async () => {
  const fs = require('node:fs'), path = require('node:path'), root = path.join(__dirname, '..');
  const { analyse, render } = await import(require('node:url').pathToFileURL(path.join(root, 'scripts', 'site-teams-for.mjs')).href);
  const read = (f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
  const a = analyse(read('data/team-social-list.json'), read('data/team-social.json'));
  expect([a.figures.wines, a.figures.bottleOnly, a.figures.byGlass]).toEqual([41, 18, 23]);
  expect(a.moves.map((m) => [m.k, m.price])).toEqual([['up', 42], ['pour', 11], ['fizz', 15], ['sweet', 12]]);
  expect(a.facts.length).toBeGreaterThanOrEqual(6);
  expect(a.picks).toHaveLength(4);
  for (const p of a.picks) expect(p.line.length).toBeGreaterThan(20);                       // each dish has the line from its wine's card
  const html = render(a, { seed: 'social', slug: 'x', demo: 'https://example.com/', source: '', logo: '', aspect: 0 });
  expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
  expect(html).toContain('<meta name="seed" content="social">');
  expect(html).toContain('41 wines. <em>18 need a recommendation.</em>');
  expect(html).not.toMatch(/undefined|NaN/);
  // A list of non-alcoholic bottles and magnums doesn't bend the figures (The Princess Royal's has both).
  const b = analyse(read('data/team-princess-royal-list.json'), read('data/team-princess-royal.json'));
  expect(b.moves.find((m) => m.k === 'fizz').why).not.toMatch(/non-alc/i);
  // The stories are chosen per restaurant. The Barbary's glass list is already expensive bottles, so trading up tells nothing;
  // its own stories are its mains cut for the table, a bottle priced at 5.4 glasses, and its bottles with age (by the week).
  const c = analyse(read('data/team-barbary-list.json'), read('data/team-barbary.json'));
  expect(c.moves.map((m) => [m.k, m.price, m.per || 'day'])).toEqual([['share', 65, 'day'], ['size', 20, 'day'], ['aged', 200, 'week'], ['fizz', 17, 'day']]);
  expect(c.facts.slice(0, 4).map((x) => x.title)).toEqual(['Bottle only', 'Wines from where your food is from', 'Mains cut for the table', 'From two glasses each to the bottle']);
  expect(c.dailyMenu).toBe(true);
  expect(c.picks[0]).toMatchObject({ dish: 'Hereford Côte De Boeuf' });
  const page = render(c, { seed: 'barbary', slug: 'x', demo: 'https://example.com/', source: '', logo: '', aspect: 0 });
  expect(page).toContain('48 questions (about 1,880 across all 313 in a full install)');       // eight wines trained in full, six questions each
  // Over 80 wines the bottles go under the copy, across the page, with the buttons after them: 313 in six rows of 53, 30 across on a phone.
  expect(page).toContain('<section class="pr-hero pour-wait stack">'); expect(page).toContain('--cols: 53; --cols-m: 30');
  expect(render(a, { seed: 'social', slug: 'x', demo: 'https://example.com/', source: '', logo: '', aspect: 0 })).toContain('<section class="pr-hero pour-wait">');
  expect(page).toContain('data-per="week"'); expect(page).toContain("Today's menu, paired before service."); expect(page).not.toMatch(/undefined|NaN/);
  expect(render(a, { seed: 'social', slug: 'x', demo: 'https://example.com/', source: '', logo: '', aspect: 0 })).not.toContain('paired before service');
});

// The pricing cards share their rows: a name that wraps in one card never drops its price line below its neighbours'.
test('the pricing cards line up: price, list and button level across the row', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.goto(BASE + '/pricing');
  const tops = await page.evaluate(() => ['.price', 'ul', '.btn'].map((s) => Array.from(document.querySelectorAll('.tier ' + s)).map((e) => Math.round(e.getBoundingClientRect().top))));
  for (const row of tops) { expect(row.length).toBe(4); expect(new Set(row).size, row.join(' ')).toBe(1); }
  await page.close();
});

// Day to day: three parts, each with a scene of the staff app's own screens (taken by npm run site:teams:shots);
// choosing a part shows its scene and holds it, and every picture is a phone's shape.
test('Day to day turns through its three parts and shows the app as it is', async ({ browser }) => {
  for (const width of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.goto(BASE + '/?live=off');
    await page.locator('#day').scrollIntoViewIfNeeded();
    const tabs = page.locator('#day .dtabs button'), scenes = page.locator('#day .dscene');
    await expect(tabs).toHaveCount(3); await expect(scenes).toHaveCount(3);
    await expect(page.locator('#day')).toHaveClass(/seen/);
    for (let i = 0; i < 3; i++) {
      await tabs.nth(i).click();
      await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true');
      await expect(scenes.nth(i)).toHaveClass(/on/);
      await expect(page.locator('#day .dscene.on')).toHaveCount(1);
      // On a phone the part's words sit in the caption under the tabs.
      if (width < 1024) await expect(page.locator('#dcap')).toHaveText(await tabs.nth(i).locator('.t').textContent());
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const shapes = await page.evaluate(() => Promise.all(Array.from(document.querySelectorAll('#day .phone img')).map((im) => new Promise((done) => { const i = new Image(); i.onload = () => done([im.getAttribute('src'), i.naturalWidth / i.naturalHeight]); i.onerror = () => done([im.getAttribute('src'), 0]); i.src = im.src; }))));
    expect(shapes.length).toBe(7);
    for (const [src, ratio] of shapes) expect(Math.abs(ratio - 390 / 844), src).toBeLessThan(0.01);
    await page.close();
  }
});

// Pricing: the page is written in pounds; a visitor picks one of six currencies and every price on the page follows,
// from each market's own set prices; the choice is kept, and a first visit opens on their country's.
test('the pricing page shows each plan in the currency picked', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.route('**/api/country', (r) => r.fulfill({ contentType: 'application/json', body: '{"country":"CA"}' }));
  await page.goto(BASE + '/pricing');
  await expect(page.locator('#cur button')).toHaveText(['GBP', 'USD', 'CAD', 'EUR', 'AUD', 'NZD']);
  await expect(page.locator('#cur [aria-pressed="true"]')).toHaveText('CAD'); // from the visitor's country
  await expect(page.locator('.tier').first().locator('.price')).toContainText('CA$169');
  await page.locator('#cur [data-cur="GBP"]').click();
  await expect(page.locator('.tier').first().locator('.price')).toContainText('£99');
  await expect(page.locator('.tier').first().locator('.price')).toContainText('£129 month to month');
  await expect(page.locator('.fee')).toContainText('£450 once, per site');
  for (const [code, first] of [['USD', 'US$129'], ['EUR', '€119'], ['AUD', 'A$189'], ['NZD', 'NZ$209']]) {
    await page.locator(`#cur [data-cur="${code}"]`).click();
    await expect(page.locator('.tier').first().locator('.price')).toContainText(first);
    expect(await page.locator('[data-p]').evaluateAll((els) => els.every((e) => /^\D+[\d,]+$/.test(e.textContent)))).toBe(true);
  }
  await page.reload(); // the choice is kept over the country
  await expect(page.locator('#cur [aria-pressed="true"]')).toHaveText('NZD');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.close();
});

// The internal page's Store page: Vinterest Store's figures from its own files, its links, and nothing of the others.
test('the internal page has a Store page with the app\'s figures and its links', async ({ page }) => {
  await page.goto(`${BASE}/internal-store`);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('.in-nav a[aria-current="page"]')).toHaveText('Store'); await expect(page.locator('[data-venue], [data-product="seller"], [data-notes]')).toHaveCount(0);
  const block = page.locator('[data-product="store"]'); await expect(block).toContainText('Vinterest Store');
  const wines = require('../data/retail-lcbo.json').wines.length; await expect(block).toContainText(wines.toLocaleString('en-GB')); await expect(block).toContainText('Training questions');
  const hrefs = await block.locator('a.btn').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(hrefs[0]).toBe('https://vinterest.pages.dev/store/'); expect(hrefs[1]).toMatch(/^https:\/\/claude-[a-z0-9-]{1,21}\.vinterest\.pages\.dev\/store\/$/);
  // Every page's navigation offers all three.
  await expect(page.locator('.in-nav a')).toHaveText(['Agency', 'Teams', 'Store']);
});

// The internal page: every restaurant with its marketing page, demo and latest preview, and what its demo holds.
test('the internal page lists every restaurant with its links and counts, and stays out of search', async ({ page }) => {
  // Two pages: Teams holds the restaurants, Agency (where the address lands) everything about Agency.
  await page.goto(`${BASE}/internal-teams`);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('.in-nav a[aria-current="page"]')).toHaveText('Teams'); await expect(page.locator('[data-view="agency"], [data-product], [data-notes]')).toHaveCount(0);
  const venues = page.locator('[data-venue]');
  await expect(venues).toHaveCount(5);
  const social = page.locator('[data-venue="social"]');
  await expect(social).toContainText('The Social Corner'); await expect(social).toContainText('Quiz questions'); await expect(social).toContainText('by the glass');
  const hrefs = await social.locator('a.btn').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  // Their address lands on the page written for them; the demo is at /demo/; each has its preview beside it.
  expect(hrefs).toEqual(['https://socialcorner.vinterest.team/', 'https://claude-teams-site.vinterest-teams.pages.dev/for/social-corner',
    'https://socialcorner.vinterest.team/demo/?view=console', 'https://claude-teams-site.vinterest.pages.dev/team/?seed=social&view=console',
    'https://socialcorner.vinterest.team/demo/?view=phone', 'https://claude-teams-site.vinterest.pages.dev/team/?seed=social&view=phone']);
  const stats = require('../site/teams/internal.json').venues, total = Object.values(stats).reduce((a, v) => a + v.wines, 0);
  await expect(page.locator('.in-sum')).toContainText(total.toLocaleString('en-GB'));
  await expect(page.locator('[data-venue="eloise"]')).toContainText(String(stats.eloise.questions));
  // The Barbary has its own address too.
  expect(await page.locator('[data-venue="barbary"] a.btn').first().getAttribute('href')).toBe('https://barbary.vinterest.team/');
  // The header's navigation goes to Agency, the page the address lands on.
  await page.locator('.in-nav a', { hasText: 'Agency' }).click(); await expect(page).toHaveURL(/\/internal$/);
  await expect(page.locator('.in-nav a[aria-current="page"]')).toHaveText('Agency'); await expect(page.locator('[data-venue], .in-sum')).toHaveCount(0);
  // Vinterest Agency, the prototype for agencies, has its own block: its catalogue's size and where to open it.
  const seller = page.locator('[data-product="seller"]');
  await expect(seller).toContainText('Vinterest Agency'); await expect(seller).toContainText('Authentic Wines & Spirits');
  await expect(seller).toContainText(String(require('../data/seller-awsm.json').items.length));
  expect(await seller.locator('a.btn').evaluateAll((as) => as.map((a) => a.getAttribute('href')))).toEqual(['https://vinterest.agency/', 'https://claude-seller-site.vinterest-agency.pages.dev/', 'https://vinterest.pages.dev/agency/', 'https://claude-wonderful-knuth-rwxzi.vinterest.pages.dev/agency/']);
  // The release notes for Agency, with what Martin is asked to check: their pictures are Agency's real screens, so
  // they are written into the page (which is behind the sign-in) and never served as files of their own.
  const notes = page.locator('[data-notes="agency"]');
  await expect(notes).toContainText("What's new in Vinterest Agency"); await expect(notes.locator('#n-martin ol li')).toHaveCount(19);
  const shots = await notes.locator('img').evaluateAll((is) => is.map((i) => [i.getAttribute('src').slice(0, 23), i.alt.length > 20]));
  expect(shots.length).toBe(12); for (const [src, alt] of shots) { expect(src).toBe('data:image/jpeg;base64,'); expect(alt).toBe(true); }
  expect(await notes.evaluate((el) => /\$0\.\d|tokens?\b|Opus|Sonnet/i.test(el.textContent))).toBe(false);   // never a running cost or a model
  { const fs = require('node:fs'), path = require('node:path'), dist = path.join(__dirname, '..', 'site-teams-dist');
    expect(fs.existsSync(path.join(dist, 'internal'))).toBe(false); expect(fs.existsSync(path.join(dist, '_internal-notes.html'))).toBe(false); }
  // Agency opens on the latest release notes (earlier posts folded under them), then Martin's list, the agencies and prospects and the buying proposal.
  await expect(page.locator('[data-view="agency"] > section')).toHaveCount(4);
  expect(await page.locator('[data-view="agency"] > section').evaluateAll((ss) => ss.map((x) => x.id))).toEqual(['agency-notes', 'martin', 'agency-book', 'buying']);
  await expect(page.locator('#m-tasks ol > li')).toHaveCount(5); await expect(page.locator('#b-ask ol > li')).toHaveCount(6);
  await expect(page.locator('[data-backlog] a')).toHaveCount(24); await expect(page.locator('[data-waiting]')).toHaveText('24');   // 66 less the 42 the page itself says are settled; nothing answered where the notes can't be reached
  await expect(page.locator('#agency-notes > .in-date')).toHaveCount(1); await expect(page.locator('#rn-older')).not.toHaveAttribute('open', ''); await expect(page.locator('#rn-older .in-date').first()).toBeHidden();
  await page.locator('[data-filter] [data-f="closed"]').click(); await expect(page.locator('[data-backlog] a')).toHaveCount(42); await expect(page.locator('[data-backlog] a').first()).toContainText('Read and answered, 11 December');
  // The list is three kinds of group, tasks first; a row opens in place on the whole item, and from there shows where it is in the notes.
  expect(await page.locator('[data-backlog] [data-group]').evaluateAll((gs) => gs.map((g) => g.getAttribute('data-group')))).toEqual(['do', 'test-2026-12-15', 'test-2026-12-14', 'test-2026-12-11', 'decide']);
  await page.locator('[data-group="decide"] > summary').click(); await page.locator('[data-backlog] a', { hasText: 'Thin stock' }).click();
  const det = page.locator('[data-detail="n-martin li 6"]'); await expect(det).toContainText('One case left loses 12 points'); await expect(det).toContainText('From For Martin to check or decide');
  await det.locator('.acts a').click(); await expect(page.locator('#rn-older')).toHaveAttribute('open', ''); await page.locator('[data-filter] [data-f="open"]').click();
  expect(await page.locator('[data-backlog] [data-group]').evaluateAll((gs) => gs.map((g) => g.getAttribute('data-group') + (g.open ? ' open' : '')))).toEqual(['do open', 'test-2026-12-19 open', 'decide']);
  await expect(page.locator('#m-tasks')).toBeHidden(); await expect(page.locator('#b-ask ol')).toBeHidden(); await page.locator('#b-ask .in-showall').click(); await expect(page.locator('#b-ask ol')).toBeVisible();
  await expect(page.locator('#agency-notes > nav.in-jump a')).toHaveCount(2);   // the latest post and its list for Martin
  expect(await page.evaluate(() => [...document.querySelectorAll('[data-view="agency"] *')].filter((e) => { const c = getComputedStyle(e); return [c.color, c.borderTopColor, c.backgroundColor].some((v) => /rgb\((232, 83, 107|139, 26, 47|176, 36, 64)\)/.test(v)); }).length)).toBe(0);   // gold, never crimson
  await expect(seller.locator('[data-agency]')).toHaveCount(2); await expect(seller).toContainText('Charton Hobbs'); await expect(seller.locator('tr[data-sample]')).toContainText('Eloise');
  await expect(page.locator('#buying .in-bar .stops span')).toHaveText(['Value & Volume Driven', 'Consumer Led', 'Balanced & Curated', 'Quality & Discovery Driven', 'Prestige & Exclusivity Driven']);
  expect(await page.locator('[data-view="agency"]').evaluate((el) => /\$0\.\d|tokens?\b|Opus|Sonnet/i.test(el.textContent))).toBe(false);
  // A greeting by where the visitor is: Martin from Canada by Toronto's clock, Carey from the UK by London's, else none.
  const hi = async (country, at) => { const p = await page.context().newPage(); await p.clock.install({ time: new Date(at) });
    await p.route('**/api/country', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ country }) })); await p.goto(`${BASE}/internal-teams`);
    await p.waitForTimeout(400); const t = await p.locator('#in-hi').innerText(); await p.close(); return t.toLowerCase(); };
  expect(await hi('CA', '2026-07-01T13:30:00Z')).toBe('good morning, martin');   // 09:30 in Toronto
  expect(await hi('CA', '2026-07-01T23:30:00Z')).toBe('good evening, martin');   // 19:30 in Toronto
  expect(await hi('GB', '2026-07-01T13:30:00Z')).toBe('good afternoon, carey');  // 14:30 in London, summer time
  expect(await hi('GB', '2026-12-01T11:30:00Z')).toBe('good morning, carey');    // 11:30 in London, winter
  expect(await hi('FR', '2026-07-01T13:30:00Z')).toBe('restaurants and demos');
  // Nothing on the public pages links to it, and the sitemap leaves it out.
  const fs = require('node:fs'), path = require('node:path'), dist = path.join(__dirname, '..', 'site-teams-dist');
  expect(fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8')).not.toContain('internal');
  expect(fs.readFileSync(path.join(dist, 'robots.txt'), 'utf8')).toContain('Disallow: /internal');
  expect(fs.readFileSync(path.join(dist, 'index.html'), 'utf8')).not.toContain('/internal');
});

// Whoever is signed in comments on the release notes as in Agency: a right click on a line or a question opens a box,
// the note is saved with where it was left, and open notes show on the page where they were left.
test('a right click on the release notes leaves a note where it was made', async ({ page }) => {
  const sent = [], kept = [{ id: '11111111-1111-4111-8111-111111111111', note: 'Fine dining should weigh exclusivity at 20.', status: 'open', target: 'n-martin li 1', added_by: 'martin', created_at: '2026-12-07T15:00:00Z' }];
  await page.route('**/api/country', (r) => r.fulfill({ contentType: 'application/json', body: '{}' }));
  await page.route('**/api/internal-notes', async (r) => { const b = r.request().postDataJSON(); sent.push(b);
    if (b.op === 'list') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ notes: kept, user: 'martin' }) });
    if (b.op === 'prospects') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ prospects: [{ id: 'p-fat-rabbit', name: 'Fat Rabbit', city: '', wines: 92, glass: 14, dishes: 31, cocktails: 9, spirits: 40, bottles: 0, visit: false, added_by: 'martin', updated_by: 'martin', created_at: '2026-12-08T10:00:00Z', updated_at: '2026-12-08T10:00:00Z' }] }) });
    if (b.op === 'add') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, id: '22222222-2222-4222-8222-222222222222', created_at: '2026-12-07T16:00:00Z', added_by: 'martin' }) });
    return r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await page.goto(`${BASE}/internal`);
  const notes = page.locator('[data-notes="agency"]');
  await page.locator('#rn-older > summary').click();   // the earlier posts, where these questions are
  // A note already left shows on its question, with who wrote it, and the bar counts it.
  const q1 = notes.locator('#n-martin ol > li').first();
  await expect(q1.locator('.in-said')).toContainText('Fine dining should weigh exclusivity at 20.'); await expect(q1.locator('.in-said')).toContainText('martin');
  await expect(page.locator('#in-notebar')).toContainText('1 open note'); await expect(page.locator('#in-notebar')).toContainText('Right-click');
  // Martin's list counts what is waiting, and the backlog shows each item with where it stands and the latest answer.
  await expect(page.locator('[data-waiting]')).toHaveText('23'); await expect(q1).toHaveAttribute('data-state', 'answered'); await expect(q1.locator('.in-reply')).toHaveText('Add to it');
  await expect(page.locator('[data-backlog] a')).toHaveCount(23);
  await page.locator('[data-filter] [data-f="answered"]').click(); await expect(page.locator('[data-backlog] a')).toHaveCount(1);
  await expect(page.locator('[data-backlog] a')).toContainText('The weights by kind of restaurant'); await expect(page.locator('[data-backlog] a')).toContainText('Fine dining should weigh exclusivity at 20.');
  // The prospects in the shared space, a row each under the sample.
  await expect(page.locator('tr[data-prospect]')).toContainText('Fat Rabbit'); await expect(page.locator('tr[data-prospect]')).toContainText('92 wines');
  // A task takes an answer from its button, filed as a task.
  const t2 = page.locator('#m-tasks ol > li').nth(1); await page.locator('[data-filter] [data-f="open"]').click(); await page.locator('[data-backlog] a', { hasText: 'Check Fat Rabbit' }).click();
  const d2 = page.locator('[data-detail="m-tasks li 2"]'); await expect(d2).toContainText('Is the shortlist what you'); await d2.locator('[data-answer]').click();
  await expect(page.locator('[data-notebox]')).toContainText('Task 2: Check Fat Rabbit.'); await page.locator('[data-notebox] [data-cancel]').click();
  // A right click on the seventh question opens the box, naming it; an empty note isn't sent.
  const q7 = notes.locator('#n-martin ol > li').nth(6);
  await q7.click({ button: 'right', position: { x: 80, y: 20 } });
  const box = page.locator('[data-notebox]'); await expect(box).toContainText("Question 7: Agency Priority's weights.");
  await box.locator('button[type=submit]').click(); await expect(box.locator('.err')).toHaveText('Write a note first.');
  await box.locator('textarea').fill('Incentive should outweigh brand priority: 30 and 25 the other way round.'); await box.locator('button[type=submit]').click();
  await expect(box).toHaveCount(0);
  const add = sent.find((b) => b.op === 'add');
  expect(add.target).toBe('n-martin li 7'); expect(add.snippet).toContain('Question 7'); expect(add.section).toBe('For Martin to check or decide'); expect(add.note).toContain('Incentive should outweigh');
  await expect(q7.locator('.in-said')).toContainText('Incentive should outweigh'); await expect(q7.locator('.in-mark')).toHaveText('1'); await expect(page.locator('#in-notebar')).toContainText('2 open notes');
  // A picture takes a note too, filed under its caption; Shift keeps the browser's own menu.
  await notes.locator('#n-fit figure').first().click({ button: 'right', position: { x: 30, y: 30 } });
  await expect(box).toContainText("Step 1: the restaurant's DNA"); await box.locator('[data-cancel]').click(); await expect(box).toHaveCount(0);
  await q7.click({ button: 'right', modifiers: ['Shift'], position: { x: 80, y: 20 } }); await expect(box).toHaveCount(0);
  // Done clears a note from the page and tells the server.
  // On a question, closing keeps the answer under it, marked closed; on any other line Done clears the note.
  await q1.locator('[data-done]').click(); await expect(q1).toHaveAttribute('data-state', 'closed'); await expect(q1.locator('.in-said .was')).toContainText('Fine dining should weigh'); await expect(q1.locator('[data-done]')).toHaveCount(0);
  expect(sent.find((b) => b.op === 'set')).toEqual({ op: 'set', id: kept[0].id, status: 'done' });
  await expect(notes.locator('#n-martin ol > li')).toHaveCount(19);   // the notes are never counted as questions
  // A task with nothing more to say is closed with a reason, kept under it; one the page itself says is settled has no buttons.
  await d2.locator('[data-shut]').click(); await expect(box).toContainText('Closing: Task 2'); await box.locator('textarea').fill('Checked on a call.'); await box.locator('button[type=submit]').click();
  await expect(t2).toHaveAttribute('data-state', 'closed'); await expect(t2.locator('.in-said .was')).toContainText('Checked on a call.'); await expect(page.locator('[data-backlog] a', { hasText: 'Check Fat Rabbit' })).toHaveCount(0);
  const t1 = page.locator('#m-tasks ol > li').first(); await expect(t1).toHaveAttribute('data-state', 'closed'); await expect(t1.locator('.in-st')).toContainText('Read and answered'); await expect(t1.locator('.in-reply')).toHaveCount(0);
});

// The internal page sits behind a username and password (the INTERNAL_USERS secret), at internal.vinterest.team.
test('the internal page asks for a username and password, and is closed until they are set', async () => {
  const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
  const copy = path.join(os.tmpdir(), `worker-teams-internal-${process.pid}.mjs`);
  fs.copyFileSync(path.join(__dirname, '..', 'site', 'teams', '_worker.js'), copy);
  const worker = (await import(require('node:url').pathToFileURL(copy).href + `?t=${Date.now()}`)).default;
  const asked = [], ASSETS = { fetch: async (r) => { asked.push(new URL(r.url).pathname); return new Response('<html><body class="in dark"><h1>Every restaurant</h1></body></html>', { headers: { 'content-type': 'text/html' } }); } };
  const users = JSON.stringify({ ada: 'correct horse', Grace: 'p:w,d"1' }), env = { ASSETS, INTERNAL_USERS: users };
  const basic = (u, p) => ({ authorization: 'Basic ' + Buffer.from(`${u}:${p}`).toString('base64') });
  const get = (url, headers = {}, e = env) => worker.fetch(new Request(url, { headers }), e, { waitUntil() {} });
  // No secret: there is no page at all.
  expect((await get('https://internal.vinterest.team/', basic('ada', 'correct horse'), { ASSETS })).status).toBe(404);
  // No sign-in, a wrong password, a wrong name: asked to sign in, and the page is never fetched.
  for (const h of [{}, basic('ada', 'wrong'), basic('nobody', 'correct horse'), basic('ada', ''), { authorization: 'Bearer x' }]) {
    const r = await get('https://internal.vinterest.team/', h); expect(r.status).toBe(401); expect(r.headers.get('www-authenticate')).toContain('Basic'); expect(await r.text()).not.toContain('Every restaurant'); }
  expect(asked).toEqual([]);
  // The right ones: the page, told who it is (names don't mind capitals; a password may hold a colon).
  const ok = await get('https://internal.vinterest.team/', basic('Ada', 'correct horse')); expect(ok.status).toBe(200);
  expect(await ok.text()).toContain('data-user="ada"'); expect(ok.headers.get('cache-control')).toContain('no-store'); expect(ok.headers.get('x-robots-tag')).toContain('noindex');
  expect(await (await get('https://internal.vinterest.team/', basic('grace', 'p:w,d"1'))).text()).toContain('data-user="grace"');
  expect(asked).toEqual(['/internal', '/internal']);
  // Teams is its own page behind the same sign-in: /teams on the internal address, and the navigation's own links land there.
  expect((await get('https://internal.vinterest.team/teams')).status).toBe(401);
  expect((await get('https://internal.vinterest.team/teams', basic('ada', 'correct horse'))).status).toBe(200); expect(asked.pop()).toBe('/internal-teams');
  { const r = await get('https://internal.vinterest.team/internal-teams'); expect(r.status).toBe(302); expect(r.headers.get('location')).toBe('https://internal.vinterest.team/teams'); }
  expect((await get('https://x.vinterest-teams.pages.dev/internal-teams')).status).toBe(401);
  expect((await get('https://x.vinterest-teams.pages.dev/internal-teams.html', basic('ada', 'correct horse'))).status).toBe(200); expect(asked.pop()).toBe('/internal-teams');
  // Store is the third, the same way: /store on the internal address, /internal-store anywhere else.
  expect((await get('https://internal.vinterest.team/store')).status).toBe(401);
  expect((await get('https://internal.vinterest.team/store', basic('ada', 'correct horse'))).status).toBe(200); expect(asked.pop()).toBe('/internal-store');
  { const r = await get('https://internal.vinterest.team/internal-store'); expect(r.status).toBe(302); expect(r.headers.get('location')).toBe('https://internal.vinterest.team/store'); }
  { const r = await get('https://vinterest.team/internal-store'); expect(r.status).toBe(302); expect(r.headers.get('location')).toBe('https://internal.vinterest.team/store'); }
  expect((await get('https://x.vinterest-teams.pages.dev/internal-store', basic('ada', 'correct horse'))).status).toBe(200); expect(asked.pop()).toBe('/internal-store');
  // Notes on the release notes are behind the same sign-in and go into Agency's feedback table under their own tab.
  { const calls = [], real = globalThis.fetch; globalThis.fetch = async (u, init) => { calls.push({ u: String(u), method: (init && init.method) || 'GET', body: init && init.body ? JSON.parse(init.body) : null });
      return new Response(JSON.stringify(/tab=eq/.test(String(u)) && !(init && init.method) ? [{ id: 'x', note: 'n', status: 'open', target: 'n-fit li 2' }] : [{ id: 'abc', created_at: '2026-12-07T16:00:00Z' }]), { status: 200, headers: { 'content-type': 'application/json' } }); };
    try { const db = { ...env, SUPABASE_URL: 'https://db.example', SUPABASE_SECRET_KEY: 'k' }, url = 'https://internal.vinterest.team/api/internal-notes';
      const post = (body, headers, e = db) => worker.fetch(new Request(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }), e, { waitUntil() {} });
      expect((await post({ op: 'list' }, basic('ada', 'correct horse'), { ASSETS })).status).toBe(404);
      expect((await post({ op: 'add', note: 'hello' }, {})).status).toBe(401); expect((await post({ op: 'add', note: 'hello' }, basic('ada', 'wrong'))).status).toBe(401);
      expect((await post({ op: 'add', note: 'hello' }, { ...basic('ada', 'correct horse'), origin: 'https://elsewhere.example' })).status).toBe(403);
      expect((await post({ op: 'add', note: '  ' }, basic('ada', 'correct horse'))).status).toBe(400); expect(calls).toEqual([]);
      const ok = await post({ op: 'add', note: ' Make it 20. ', target: 'n-martin li 1', snippet: 'Question 1: The weights', section: 'For Martin to check or decide', screen: '390×844' }, { ...basic('Ada', 'correct horse'), origin: 'https://internal.vinterest.team' });
      expect(ok.status).toBe(200); expect((await ok.json()).added_by).toBe('ada');
      expect(calls[0].u).toBe('https://db.example/rest/v1/agency_feedback'); expect(calls[0].method).toBe('POST');
      expect(calls[0].body).toEqual({ note: 'Make it 20.', tab: 'release-notes', target: 'n-martin li 1', snippet: 'Question 1: The weights', context: { page: 'internal', section: 'For Martin to check or decide', screen: '390×844' }, added_by: 'ada' });
      const list = await (await post({ op: 'list' }, basic('ada', 'correct horse'))).json(); expect(list.user).toBe('ada'); expect(list.notes[0].target).toBe('n-fit li 2'); expect(calls[1].u).toContain('tab=eq.release-notes');
      expect((await post({ op: 'set', id: 'nope', status: 'done' }, basic('ada', 'correct horse'))).status).toBe(400);
      expect((await post({ op: 'set', id: '11111111-1111-4111-8111-111111111111', status: 'done' }, basic('ada', 'correct horse'))).status).toBe(200);
      expect(calls[2].u).toContain('id=eq.11111111-1111-4111-8111-111111111111&tab=eq.release-notes'); expect(calls[2].body.status).toBe('done'); expect(calls[2].body.done_by).toBe('ada');
      // The prospects in Agency's shared space come back as counts, never the lists themselves; signed out, nothing.
      globalThis.fetch = async (u) => { calls.push({ u: String(u) }); return new Response(JSON.stringify([{ id: 'p-x', name: 'Fat Rabbit', city: '', prospect: { wines: [{ glass: '$14' }, {}], dishes: [{}], cocktails: [], bar: { spirits: [{}, {}, {}] }, visit: { at: 1 } }, brief: { bottles: { a: {}, b: {} } }, added_by: 'martin', updated_by: 'martin' }]), { status: 200 }); };
      expect((await post({ op: 'prospects' }, {})).status).toBe(401);
      const pros = await (await post({ op: 'prospects' }, basic('ada', 'correct horse'))).json(); expect(calls[3].u).toContain('/rest/v1/agency_prospects?');
      expect(pros.prospects).toEqual([{ id: 'p-x', name: 'Fat Rabbit', city: '', wines: 2, glass: 1, dishes: 1, cocktails: 0, spirits: 3, bottles: 2, written: '', visit: true, added_by: 'martin', updated_by: 'martin' }]);
    } finally { globalThis.fetch = real; } }
  // vinterest.team/internal sends people to its own address; a preview serves it in place, behind the same sign-in.
  const moved = await get('https://vinterest.team/internal'); expect(moved.status).toBe(302); expect(moved.headers.get('location')).toBe('https://internal.vinterest.team/');
  expect((await get('https://x.vinterest-teams.pages.dev/internal')).status).toBe(401);
  expect((await get('https://x.vinterest-teams.pages.dev/internal', basic('ada', 'correct horse'))).status).toBe(200);
  // Its address serves only the page and its files; the rest of the site stays on vinterest.team.
  const other = await get('https://internal.vinterest.team/pricing'); expect(other.status).toBe(302); expect(other.headers.get('location')).toBe('https://vinterest.team/pricing');
  expect((await get('https://internal.vinterest.team/site.css?v=1')).status).toBe(200);
  // No password is written anywhere in the repository's site files.
  expect(fs.readFileSync(path.join(__dirname, '..', 'site', 'teams', '_worker.js'), 'utf8')).not.toMatch(/INTERNAL_USERS\s*=\s*["'{]/);
});
