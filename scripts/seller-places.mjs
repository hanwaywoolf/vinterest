// How Agency reads every wine's place and grape, for each agency's catalogue and each prospect's list in the build:
// what resolves to the consumer guide, to Agency's place table (data/wine-places.json), to a wide area only, and what
// nothing places; where the guide and the table disagree; and grape names no synonym or Learn grape covers.
// Run it whenever a new catalogue, market or prospect list comes in, and put what it finds into the table or into
// WineDNA.GRAPE_SYNONYMS (docs/seller.md "Reading a wine by its label"). No network, no cost.
// Prospects a rep loaded live in Supabase (agency_prospects): with SUPABASE_URL and SUPABASE_FEEDS_KEY (or
// SUPABASE_SECRET_KEY) set, every one is read from there too, as the Agency places workflow does; --file takes a JSON
// array of rows ({id, prospect}) instead. --md writes the report to seller-places.md (git-ignored) as well.
// Usage: npm run seller:places   [awsm charton alliance]   [--no-build] [--file rows.json] [--md]
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import { chromium } from 'playwright';

const args = process.argv.slice(2), only = args.filter((a) => !a.startsWith('--'));
if (!args.includes('--no-build')) execSync('node scripts/build.mjs', { stdio: 'ignore' });
const prospects = fs.readdirSync('data').map((f) => (f.match(/^seller-prospect-(.+)\.json$/) || [])[1]).filter(Boolean);
const at = args.indexOf('--file'), file = at >= 0 ? args[at + 1] : null;
const only2 = only.filter((a) => a !== file), agencies = only2.length ? only2 : ['awsm', 'charton', 'alliance'];
const URL = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_FEEDS_KEY || process.env.SUPABASE_SECRET_KEY;
let rows = [];
if (file) rows = JSON.parse(fs.readFileSync(file, 'utf8'));
else if (URL && KEY) {
  const res = await fetch(`${URL.replace(/\/$/, '')}/rest/v1/agency_prospects?select=id,prospect&order=updated_at.desc`, { headers: { apikey: KEY, authorization: `Bearer ${KEY}` } });
  if (!res.ok) throw new Error(`Supabase answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  rows = await res.json();
}
const port = 4198, server = spawn('node', ['scripts/serve.mjs', 'dist', String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const browser = await chromium.launch(process.env.PW_EXE ? { executablePath: process.env.PW_EXE } : {});
let loose = 0; const lines = []; const say = (t) => { console.log(t); lines.push(t); };
const look = (wines) => {
  const K = KNOWLEDGE.regions, P = SellerMatch.places().R, M = SellerMatch, out = { n: wines.length, guide: 0, table: 0, wide: 0, none: {}, clash: {}, grapes: {} };
  wines.forEach((i) => {
    const sh = M.shape(i), r = sh.region, where = [i.region, i.sub || i.sub_region, i.appellation].filter(Boolean).join(' / ') || i.name;
    if (K[r] && !M.wide(r)) out.guide++; else if (P[r] && !P[r].wide) out.table++; else if (P[r] || M.vague(r, i.country)) out.wide++;
    else { const k = `${i.country || '?'}: ${where} -> "${r}"`; out.none[k] = (out.none[k] || 0) + 1; }
    const t = M.place(i); if (t && t !== r && !M.wide(t) && (P[r] || {}).in !== t && (P[t] || {}).in !== r) { const k = `${r} vs table ${t} (${where})`; out.clash[k] = (out.clash[k] || 0) + 1; }
    (i.grapes || []).forEach((g) => { const raw = String(g).replace(/\s*\(.*\)/, ''), n = WineDNA.grape(raw);
      if (!GRAPE_ALLOWLIST.includes(n) && !Object.values(WineDNA.GRAPE_SYNONYMS).includes(n)) out.grapes[n] = (out.grapes[n] || 0) + 1; });
  });
  return out;
};
const show = (name, o) => {
  const none = Object.entries(o.none).sort((a, b) => b[1] - a[1]), clash = Object.entries(o.clash).sort((a, b) => b[1] - a[1]);
  const grapes = Object.entries(o.grapes).sort((a, b) => b[1] - a[1]);
  loose += none.reduce((s, [, v]) => s + v, 0);
  say(`\n${name}: ${o.n} wines · guide ${o.guide} · table ${o.table} · wide area only ${o.wide} · unplaced ${o.n - o.guide - o.table - o.wide}`);
  if (none.length) say('  Unplaced (add to data/wine-places.json):\n' + none.slice(0, 40).map(([k, v]) => `    ${v}× ${k}`).join('\n'));
  if (clash.length) say('  The guide and the table disagree (check which is right):\n' + clash.slice(0, 30).map(([k, v]) => `    ${v}× ${k}`).join('\n'));
  if (grapes.length) say('  Grape names outside the Learn list and the synonyms (a spelling to add, or a grape of its own):\n    ' + grapes.slice(0, 40).map(([k, v]) => `${k} ${v}`).join(' · '));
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
  for (const r of rows) {
    const p = r.prospect; if (!p || !Array.isArray(p.wines)) continue;
    await page.goto(`http://localhost:${port}/agency/`); await page.waitForSelector('[data-testid=seller-root]');
    show(`Prospect ${(p.venue || {}).name || r.id} (their list, from the shared space)`, await page.evaluate(`((p) => { SellerProspect.put(p); return (${look})(SellerMatch.list()); })(${JSON.stringify(p)})`));
  }
  if (!rows.length && !(URL && KEY)) say('\n(Prospects in the shared space not read: set SUPABASE_URL and SUPABASE_FEEDS_KEY, or pass --file.)');
  say(loose ? `\n${loose} wines have no place yet.` : '\nEvery wine has a place.');
  if (args.includes('--md')) fs.writeFileSync('seller-places.md', '## How Agency reads every wine\n\n```\n' + lines.join('\n') + '\n```\n');
} finally { await browser.close(); server.kill(); }
