// Vinterest Agency: an agency's catalogues into Supabase, one per market (docs/seller.md "The catalogue on the server").
//
//   node scripts/agency-catalogue-load.mjs --report     what would be loaded, nothing sent
//   node scripts/agency-catalogue-load.mjs --sync       replace each market's rows (SUPABASE_URL, SUPABASE_FEEDS_KEY)
//
// Every agency read across its markets (NATIONAL in scripts/seller-catalogue.mjs) is cut into one catalogue per market
// by the same cutMarket that writes the file in the build, so a row's `item` is exactly what the app reads. A market's
// rows are upserted, then the ones this load didn't have are removed, so the table is never empty part-way through.
// Run by .github/workflows/agency-catalogue.yml, which holds the key; the result is written to agency-catalogue-report.md.
import fs from 'node:fs';
import { NATIONAL, ALL, marketsOf, cutMarket } from './seller-catalogue.mjs';

const sync = process.argv.includes('--sync'), lines = [], say = (s) => { lines.push(s); console.log(s); };
const base = process.env.SUPABASE_URL, key = process.env.SUPABASE_FEEDS_KEY;
if (sync && (!base || !key)) { console.error('SUPABASE_URL and SUPABASE_FEEDS_KEY are needed to sync'); process.exit(2); }
const h = { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' };
const call = async (path, init) => { const r = await fetch(`${base}/rest/v1/${path}`, { ...init, headers: { ...h, ...(init && init.headers) } }); if (!r.ok) throw new Error(`${(init && init.method) || 'GET'} ${path.split('?')[0]}: ${r.status} ${(await r.text()).slice(0, 200)}`); return r; };

let failed = false;
for (const agency of Object.keys(NATIONAL)) {
  const markets = [...marketsOf(agency), ALL], stamp = new Date().toISOString();
  say(`${agency}: ${markets.length} markets`);
  for (const market of markets) {
    const doc = cutMarket(agency, market), items = doc.items, n = (k) => items.filter((i) => i.kind === k).length;
    const line = `  ${market} ${doc.agency.market}: ${items.length} listings (${n('wine')} wines, ${n('spirit')} spirits)`;
    if (!sync) { say(line); continue; }
    try {
      await call('agency_catalogues?on_conflict=agency,market', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify([{ agency, market, name: doc.agency.market, meta: doc.agency, items: items.length, wines: n('wine'), spirits: n('spirit'), updated_at: stamp }]) });
      const rows = items.map((i) => ({ agency, market, id: i.id, kind: i.kind, producer: i.producer, name: i.name, price: i.price, status: i.status || '', item: i, seen_at: stamp }));
      for (let k = 0; k < rows.length; k += 200) await call('agency_catalogue_items?on_conflict=agency,market,id', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows.slice(k, k + 200)) });
      await call(`agency_catalogue_items?agency=eq.${agency}&market=eq.${market}&seen_at=lt.${encodeURIComponent(stamp)}`, { method: 'DELETE', headers: { prefer: 'return=minimal' } });
      const back = await call(`agency_catalogue_items?agency=eq.${agency}&market=eq.${market}&select=id`, { method: 'HEAD', headers: { prefer: 'count=exact' } });
      const count = Number((back.headers.get('content-range') || '').split('/')[1]);
      say(`${line} · in the database: ${count}${count === items.length ? '' : ' (expected ' + items.length + ')'}`);
      if (count !== items.length) failed = true;
    } catch (e) { failed = true; say(`${line} · failed: ${e.message}`); }
  }
  // A market the agency no longer has goes, with its rows (the foreign key cascades).
  if (sync) try { await call(`agency_catalogues?agency=eq.${agency}&market=not.in.(${markets.join(',')})`, { method: 'DELETE', headers: { prefer: 'return=minimal' } }); } catch (e) { failed = true; say(`  removing old markets failed: ${e.message}`); }
}
fs.writeFileSync('agency-catalogue-report.md', `**Agency catalogues** (${sync ? 'loaded' : 'report only'})\n\n\`\`\`\n${lines.join('\n')}\n\`\`\`\n`);
if (failed) process.exit(1);
