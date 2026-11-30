// A prospect for Seller, from what a seller gives us and nothing else (seller-prospect.js): the restaurant's wine list,
// cocktail list and menu as printed, then Seller's own reading of them (a style and a shop price for each wine, the
// wines on the list we'd pour with each dish). Never a restaurant's Teams training, team or sales.
//
//   npm run seller:prospect -- eloise --from data/team-eloise-list.json   first time: copies the PRINTED list, menu and
//                                                                        cocktails out of a reading already made
//   npm run seller:prospect -- eloise                                    Seller's analysis, written into the file
//
// The analysis is a few calls to the deployed Worker (billed); VINTEREST_API_ORIGIN picks which (default production),
// --draft uses the cheaper model. Prints what it used.
import fs from 'node:fs';
import { spawn, execSync } from 'node:child_process';
import { chromium } from 'playwright';

const args = process.argv.slice(2), seed = args.find((a) => !a.startsWith('--') && !a.endsWith('.json'));
if (!seed) { console.error('Name a prospect: npm run seller:prospect -- eloise'); process.exit(2); }
const file = `data/seller-prospect-${seed}.json`, fromAt = args.indexOf('--from');
const API = process.env.VINTEREST_API_ORIGIN || 'https://vinterest.pages.dev';
const PRICE = { 'claude-sonnet-4-6': [3, 15, 0.3], 'claude-sonnet-5-5': [2, 10, 0.1], 'claude-opus-5-5': [4, 20, 0.2] };

if (fromAt >= 0) {
  // Only what is printed: the wines, dishes and cocktails, and the restaurant's name, place and currency.
  const src = JSON.parse(fs.readFileSync(args[fromAt + 1], 'utf8')), v = src.venue || {};
  const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] != null && o[k] !== '').map((k) => [k, o[k]]));
  const doc = { venue: pick(v, ['name', 'city', 'country', 'style', 'currency', 'about']), source: "The restaurant's own wine list, cocktail list and menu, as printed.",
    wines: (src.wines || []).map((w) => pick(w, ['id', 'section', 'producer', 'name', 'vintage', 'type', 'region', 'country', 'grapes', 'grapes_basis', 'glass', 'bottle', 'other', 'bin'])),
    dishes: (src.dishes || []).map((d) => pick(d, ['id', 'section', 'name', 'desc', 'price', 'main', 'flav'])),
    cocktails: (src.cocktails || []).map((c) => pick(c, ['id', 'type', 'section', 'name', 'spirit', 'ingredients', 'price', 'by'])),
    analysis: fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).analysis || null : null };
  fs.writeFileSync(file, JSON.stringify(doc, null, 1) + '\n');
  console.log(`${file}: ${doc.wines.length} wines, ${doc.dishes.length} dishes, ${doc.cocktails.length} cocktails, as printed`);
  if (args.includes('--only-copy')) process.exit(0);
}
if (!fs.existsSync(file)) { console.error(`${file} doesn't exist yet: pass --from <a reading of the list and menu>`); process.exit(2); }

execSync('node scripts/build.mjs', { stdio: 'ignore' });
const port = 4191, server = spawn('node', ['scripts/serve.mjs', 'dist', String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const browser = await chromium.launch(process.env.PW_EXE ? { executablePath: process.env.PW_EXE } : {});
try {
  const page = await browser.newPage();
  await page.route('**chgwebmedia**', (r) => r.abort());
  // Sent with curl, which follows the machine's proxy settings (Node's own fetch doesn't).
  await page.route('**/claude', async (route) => {
    try {
      const body = args.includes('--draft') ? JSON.stringify({ ...JSON.parse(route.request().postData()), draft: true }) : route.request().postData();
      const res = await new Promise((ok, no) => { const c = spawn('curl', ['-sS', '-m', '420', '-X', 'POST', `${API}/claude`, '-H', 'Content-Type: application/json', '-H', `Origin: ${API}`, '--data-binary', '@-', '-w', '\n%{http_code}']);
        let o = ''; c.stdout.on('data', (d) => { o += d; }); c.on('close', (code) => code ? no(new Error('curl ' + code)) : ok(o)); c.stdin.end(body); });
      const i = res.lastIndexOf('\n'), status = Number(res.slice(i + 1)) || 502;
      if (status !== 200) console.log(`  /claude answered ${status}: ${res.slice(0, Math.min(i, 300))}`);
      await route.fulfill({ status, headers: { 'content-type': 'application/json' }, body: res.slice(0, i) });
    } catch (e) { await route.fulfill({ status: 502, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ error: e.message }) }); }
  });
  await page.goto(`http://localhost:${port}/agency/?venue=${seed}`);
  await page.waitForFunction(() => typeof SellerProspect !== 'undefined' && TeamData.wines().length > 0);
  const t0 = Date.now(), r = await page.evaluate(() => SellerProspect.analyse());
  const t = { in: 0, read: 0, write: 0, out: 0, cost: 0, model: null };
  for (const c of r.calls) { const u = c.usage || {}, p = PRICE[Object.keys(PRICE).find((k) => String(c.model || '').startsWith(k))] || [0, 0, 0]; t.model = c.model; t.in += u.input_tokens || 0; t.read += u.cache_read_input_tokens || 0; t.write += u.cache_creation_input_tokens || 0; t.out += u.output_tokens || 0;
    t.cost += ((u.input_tokens || 0) * p[0] + (u.cache_read_input_tokens || 0) * p[2] + (u.cache_creation_input_tokens || 0) * p[0] * 1.25 + (u.output_tokens || 0) * p[1]) / 1e6; }
  const R = r.report;
  console.log(`${seed}: a style for ${R.styled} of ${R.wines} wines, a shop price for ${R.priced}, pairings for ${R.paired} of ${R.dishes} dishes`);
  console.log(`  ${r.calls.length} calls · ${t.model || 'model unknown'} · in ${t.in} fresh, ${t.write} written to the cache, ${t.read} read from it · out ${t.out} · ${Math.round((Date.now() - t0) / 1000)}s · about $${t.cost.toFixed(2)}`);
  if (R.styled < R.wines * 0.8 || R.paired < R.dishes * 0.8) { console.error('  too much is missing: nothing written'); process.exitCode = 1; }
  else { const doc = JSON.parse(fs.readFileSync(file, 'utf8')); doc.analysis = r.analysis; fs.writeFileSync(file, JSON.stringify(doc, null, 1) + '\n'); console.log(`  written to ${file}`); }
} finally { await browser.close(); server.kill(); }
