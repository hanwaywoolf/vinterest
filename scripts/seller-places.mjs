// How Agency reads every wine's place and grape, for each agency's catalogue and each prospect's list in the build:
// what resolves to the consumer guide, to Agency's place table (data/wine-places.json), to a wide area only, and what
// nothing places; where the guide and the table disagree; and grape names no synonym or Learn grape covers.
// Run it whenever a new catalogue, market or prospect list comes in, and put what it finds into the table or into
// WineDNA.GRAPE_SYNONYMS (docs/seller.md "Reading a wine by its label"). No network, no cost.
// Usage: npm run seller:places   [awsm charton alliance]   [--no-build]
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import { chromium } from 'playwright';

const args = process.argv.slice(2), only = args.filter((a) => !a.startsWith('--'));
if (!args.includes('--no-build')) execSync('node scripts/build.mjs', { stdio: 'ignore' });
const agencies = only.length ? only : ['awsm', 'charton', 'alliance'];
const prospects = fs.readdirSync('data').map((f) => (f.match(/^seller-prospect-(.+)\.json$/) || [])[1]).filter(Boolean);
const port = 4198, server = spawn('node', ['scripts/serve.mjs', 'dist', String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const browser = await chromium.launch(process.env.PW_EXE ? { executablePath: process.env.PW_EXE } : {});
let loose = 0;
const look = (wines) => {
  const K = KNOWLEDGE.regions, P = SellerMatch.places().R, M = SellerMatch, out = { n: wines.length, guide: 0, table: 0, wide: 0, none: {}, clash: {}, grapes: {} };
  wines.forEach((i) => {
    const sh = M.shape(i), r = sh.region, where = [i.region, i.sub || i.sub_region, i.appellation].filter(Boolean).join(' / ') || i.name;
    if (K[r] && !M.wide(r)) out.guide++; else if (P[r] && !P[r].wide) out.table++; else if (P[r] || M.vague(r, i.country)) out.wide++;
    else { const k = `${i.country || '?'}: ${where} -> "${r}"`; out.none[k] = (out.none[k] || 0) + 1; }
    const t = M.place(i); if (t && t !== r && !M.wide(t)) { const k = `${r} vs table ${t} (${where})`; out.clash[k] = (out.clash[k] || 0) + 1; }
    (i.grapes || []).forEach((g) => { const raw = String(g).replace(/\s*\(.*\)/, ''), n = WineDNA.grape(raw);
      if (!GRAPE_ALLOWLIST.includes(n) && !Object.values(WineDNA.GRAPE_SYNONYMS).includes(n)) out.grapes[n] = (out.grapes[n] || 0) + 1; });
  });
  return out;
};
const show = (name, o) => {
  const none = Object.entries(o.none).sort((a, b) => b[1] - a[1]), clash = Object.entries(o.clash).sort((a, b) => b[1] - a[1]);
  const grapes = Object.entries(o.grapes).sort((a, b) => b[1] - a[1]);
  loose += none.reduce((s, [, v]) => s + v, 0);
  console.log(`\n${name}: ${o.n} wines · guide ${o.guide} · table ${o.table} · wide area only ${o.wide} · unplaced ${o.n - o.guide - o.table - o.wide}`);
  if (none.length) console.log('  Unplaced (add to data/wine-places.json):\n' + none.slice(0, 40).map(([k, v]) => `    ${v}× ${k}`).join('\n'));
  if (clash.length) console.log('  The guide and the table disagree (check which is right):\n' + clash.slice(0, 30).map(([k, v]) => `    ${v}× ${k}`).join('\n'));
  if (grapes.length) console.log('  Grape names outside the Learn list and the synonyms (a spelling to add, or a grape of its own):\n    ' + grapes.slice(0, 40).map(([k, v]) => `${k} ${v}`).join(' · '));
};
try {
  const page = await browser.newPage();
  await page.route('**chgwebmedia**', (r) => r.abort());
  for (const a of agencies) {
    await page.goto(`http://localhost:${port}/agency/?agency=${a}`); await page.waitForSelector('[data-testid=seller-root]');
    show(`Catalogue ${a}`, await page.evaluate(`(${look})(SellerCatalogue.wines())`));
  }
  for (const v of prospects) {
    await page.goto(`http://localhost:${port}/agency/?venue=${v}`); await page.waitForSelector('[data-testid=seller-root]');
    show(`Prospect ${v} (their list)`, await page.evaluate(`(${look})(SellerMatch.list())`));
  }
  console.log(loose ? `\n${loose} wines have no place yet.` : '\nEvery wine has a place.');
} finally { await browser.close(); server.kill(); }
