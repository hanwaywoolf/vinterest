// Takes the pictures for the release notes on the internal page (site/teams/_internal.html, "What's new in Agency").
// Run with `node scripts/internal-notes-shots.mjs [name …]` after `npm run build`, when the notes or the screens change.
//
// The pictures are Agency's real screens on its sample prospect and the first agency's catalogue, so they are never
// served as files: they are kept in site/teams/internal/ (source only) and the Teams site's build writes them into
// the internal page itself, which is behind its sign-in (scripts/site-teams.mjs). Nothing here makes a call: the fit
// 2.0 scoring is switched on for the sample (SellerMatch.GLASS_FIRST), and Vinny's notice is said by hand.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist'), OUT = path.join(ROOT, 'site/teams/internal');
const PORT = 4193, only = process.argv.slice(2);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json' };
const server = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(DIST, p); if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise((r) => server.listen(PORT, r));
if (!fs.existsSync(path.join(DIST, 'agency/index.html'))) throw new Error('internal-notes-shots: run npm run build first');
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch(process.env.PW_EXE ? { executablePath: process.env.PW_EXE } : {});
const t = (id) => `[data-testid="${id}"]`, want = (n) => !only.length || only.includes(n);
const save = async (name, target, opt = {}) => { if (!want(name)) return; const file = path.join(OUT, name + '.jpg');
  await target.screenshot({ path: file, type: 'jpeg', quality: 70, ...opt }); console.log(name, Math.round(fs.statSync(file).size / 1024) + 'KB'); };
// Everything between two elements, as one picture.
const span = async (page, a, b, pad = 12) => { await page.setViewportSize({ width: page.viewportSize().width, height: 6000 }); await a.scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
  const A = await a.boundingBox(), B = await b.boundingBox();
  const x = Math.min(A.x, B.x) - pad, y = A.y - pad, w = Math.max(A.x + A.width, B.x + B.width) - x + pad, h = B.y + B.height - y + pad; return { x, y, width: w, height: h }; };
const open = async (size, v2 = true) => { const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: size.width < 600 ? 2 : 1.5 }); const page = await ctx.newPage();
  await page.addInitScript(() => { window.VINTEREST_TOUR = 'off'; });
  await page.goto(`http://localhost:${PORT}/agency/`); await page.waitForSelector(t('seller-root'));
  if (v2) await page.evaluate(() => { SellerMatch.GLASS_FIRST = true; SellerMatch._tell(); });
  await page.addStyleTag({ content: '[data-testid="seller-ask-open"]{display:none!important}' }); await page.waitForTimeout(500); return page; };

{ // The Brief: what they already carry of ours, and the restaurant's DNA.
  const page = await open({ width: 1280, height: 900 });
  await save('carry', page.locator(t('seller-ours')));
  await save('dna', page.locator(t('seller-dna')));
  // What the profiles mean: the key under the two profiles, opened.
  if (want('key')) { await page.locator(t('seller-dna')).locator(t('seller-key-toggle')).click(); await page.waitForSelector(t('seller-key'));
    const a = page.locator(t('seller-profiles')), b = page.locator(t('seller-key')); await save('key', page, { clip: await span(page, a, b) }); await page.setViewportSize({ width: 1280, height: 900 });
    await page.locator(t('seller-dna')).locator(t('seller-key-toggle')).click(); }
  // Their lists: everything read from the prospect, as read.
  if (want('lists')) { await page.click(t('seller-tab-lists')); await page.waitForSelector(t('seller-lists')); await page.waitForTimeout(300);
    await save('lists', page, { clip: { x: 0, y: 0, width: 1280, height: 900 } }); await page.click(t('seller-tab-brief')); }
  // Vinny's notice, as it pops up when something the rep waited for is done.
  if (want('notice')) { await page.evaluate(() => SellerNotice.dna()); await page.waitForSelector(t('seller-notice')); await page.waitForTimeout(600); await save('notice', page.locator(t('seller-notices'))); }
  await page.context().close(); }

{ // The Shortlist: the aim of the visit and the general list switch, then a bottle's working.
  const page = await open({ width: 1280, height: 900 });
  await page.click(t('seller-aim-glass')); await page.click(t('seller-tab-shortlist')); await page.waitForSelector(t('seller-bottle'));
  const first = page.locator(t('seller-bottle')).first();
  if (want('aim')) { await page.setViewportSize({ width: 1280, height: 2400 }); await page.evaluate(() => { window.scrollTo(0, 0); document.querySelectorAll('*').forEach((el) => { if (el.scrollTop) el.scrollTop = 0; }); }); await page.waitForTimeout(300); const top = await page.locator(t('seller-shortlist')).boundingBox(), pr = await first.locator(t('seller-prices')).boundingBox();
    await save('aim', page, { clip: { x: top.x - 12, y: top.y, width: top.width + 24, height: pr.y + pr.height + 16 - top.y } }); await page.setViewportSize({ width: 1280, height: 900 }); }
  if (want('fit')) { await first.locator(t('seller-part')).first().click(); await page.waitForTimeout(300); const el = first.locator(t('seller-parts')); await el.scrollIntoViewIfNeeded(); await save('fit', el); }
  // The first bottle on the shortlist whose pitch has both the sheet's story and the producer's own pairings.
  if (want('pitch')) { const all = page.locator(t('seller-bottle')), n = await all.count(); let done = false;
    for (let k = 0; k < n && !done; k++) { const bt = all.nth(k), a = bt.locator(t('seller-sheet-story')), b = bt.locator(t('seller-producer-food'));
      if (!(await a.count()) || !(await b.count())) continue; const box = await span(page, a.first(), b.first()); if (box.height > 40) { await save('pitch', page, { clip: box }); done = true; } }
    if (!done) console.log('pitch: no bottle with both a story and the producer\'s pairings'); await page.setViewportSize({ width: 1280, height: 900 }); }
  // A wine card: Agency Priority's switches and the producer's positioning.
  if (want('priority')) { await first.locator(t('seller-bottle-name')).click(); await page.waitForSelector(t('seller-priority'));
    await page.click(t('seller-priority-brand')); await page.click(t('seller-priority-incentive')); await page.waitForTimeout(300);
    const el = page.locator(t('seller-card')).locator(t('seller-priority')); await el.scrollIntoViewIfNeeded(); await save('priority', el); await page.click(t('seller-card-close')); }
  // Scores and awards, on a wine whose product sheet quotes one.
  if (want('acclaim')) { const id = await page.evaluate(() => { const i = SellerCatalogue.items().find((x) => SellerAcclaim.fromSheet(x).length); return i ? i.id : null; });
    if (id) { await page.click(t('seller-tab-catalogue')); await page.waitForSelector(t('seller-catalogue')); await page.click(t('seller-filter-all'));
      const row = page.locator(`${t('seller-row')}[data-id="${id}"]`).first(); if (await row.count()) { await row.scrollIntoViewIfNeeded(); await row.click(); }
      const hit = await page.locator(t('seller-acclaim')).first().waitFor({ timeout: 2500 }).then(() => true, () => false);
      if (hit) { const el = page.locator(t('seller-acclaim')).first(); await el.scrollIntoViewIfNeeded(); await save('acclaim', el); } else console.log('acclaim: no card opened for', id); }
    else console.log('acclaim: no sheet in this catalogue quotes a score'); }
  await page.context().close(); }

{ // Reset the brief, on the sample as written (its brief is kept, so the button shows).
  const page = await open({ width: 1280, height: 900 }, false);
  await page.evaluate(() => { SellerVinny.set({ venue: SellerMatch.venue().name, agency: (SellerCatalogue.agency() || {}).name, openings: {}, bottles: {} }); SellerMatch._tell(); }); await page.waitForTimeout(400);
  if (want('reset') && await page.locator(t('seller-writer-reset')).count()) await save('reset', page.locator(t('seller-writer')));
  await page.context().close(); }

{ // On a phone: Meeting, with a fit score tapped open.
  const page = await open({ width: 390, height: 844 });
  if (want('phone')) { await page.waitForSelector(t('seller-meeting')); const s = page.locator(t('seller-meeting-bottle')).first().locator(t('seller-score')).first();
    await s.scrollIntoViewIfNeeded(); await s.click(); await page.waitForTimeout(400);
    await page.locator(t('seller-meeting-bottle')).first().evaluate((el) => el.scrollIntoView({ block: 'start' })); await page.waitForTimeout(200); await save('phone', page); }
  await page.context().close(); }

await browser.close(); server.close();
