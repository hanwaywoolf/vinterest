// Vinterest Store (docs/store.md "Your area"): loads who lives where, and where the wholesaler's shops are, into
// Supabase for the Ontario market.
//
//   node scripts/retail-areas-load.mjs --report     download and read everything, write store-areas-report.md, load nothing
//   node scripts/retail-areas-load.mjs --sync       the same, then replace the rows (SUPABASE_URL, SUPABASE_FEEDS_KEY)
//   --only areas|outlets                            one of the two
//
// Areas: Statistics Canada's 2021 Census Profile at dissemination-area level for Ontario (catalogue 98-401-X2021006)
// and the 2021 Geographic Attribute File (92-151-X) for each area's representative point, both under the Statistics
// Canada Open Licence. Outlets: LCBO stores in OpenStreetMap (ODbL), asked of the Overpass API once.
// Run from the Store areas workflow: Statistics Canada's site turns this repo's cloud sessions away, and the files
// are a few gigabytes unzipped, read here as a stream and never kept in the repo.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import readline from 'node:readline';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), sync = args.includes('--sync'), only = (args[args.indexOf('--only') + 1] || '');
const base = process.env.SUPABASE_URL, key = process.env.SUPABASE_FEEDS_KEY;
const MARKET = 'ca-on', PRUID = '35';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const PROFILE = 'https://www12.statcan.gc.ca/census-recensement/2021/dp-pd/prof/details/download-telecharger/comp/GetFile.cfm?Lang=E&FILETYPE=CSV&GEONO=006_Ontario';
const ATTRS = 'https://www12.statcan.gc.ca/census-recensement/2021/geo/aip-pia/attribute-attribs/files-fichiers/2021_92-151_X.zip';
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const report = [], say = (s) => { console.log(s); report.push(s); };

/* One CSV line into its fields (quotes doubled inside quoted fields; no line breaks inside a field in these files). */
export function csvLine(line) { const out = []; let i = 0, n = line.length;
  while (i <= n) { if (line[i] === '"') { let s = ''; i++; for (;;) { const j = line.indexOf('"', i); if (j < 0) { s += line.slice(i); i = n + 1; break; } if (line[j + 1] === '"') { s += line.slice(i, j + 1); i = j + 2; } else { s += line.slice(i, j); i = j + 2; break; } } out.push(s); }
    else { const j = line.indexOf(',', i); if (j < 0) { out.push(line.slice(i)); break; } out.push(line.slice(i, j)); i = j + 1; } }
  return out; }
const num = (x) => { const n = Number(String(x == null ? '' : x).replace(/,/g, '').trim()); return String(x).trim() !== '' && Number.isFinite(n) ? n : null; };

/* What we keep from the profile: which characteristic, under which heading, goes to which column. The same wording
   ("Under $5,000", "20 to 24 years") comes up under more than one heading, so the heading is part of the match. */
const INCOME_BANDS = [[/^Under \$5,000$/, 'h_u40'], [/^\$5,000 to \$9,999$/, 'h_u40'], [/^\$10,000 to \$14,999$/, 'h_u40'], [/^\$15,000 to \$19,999$/, 'h_u40'], [/^\$20,000 to \$24,999$/, 'h_u40'], [/^\$25,000 to \$29,999$/, 'h_u40'], [/^\$30,000 to \$34,999$/, 'h_u40'], [/^\$35,000 to \$39,999$/, 'h_u40'],
  [/^\$40,000 to \$44,999$/, 'h_40'], [/^\$45,000 to \$49,999$/, 'h_40'], [/^\$50,000 to \$59,999$/, 'h_40'], [/^\$60,000 to \$69,999$/, 'h_40'],
  [/^\$70,000 to \$79,999$/, 'h_70'], [/^\$80,000 to \$89,999$/, 'h_70'], [/^\$90,000 to \$99,999$/, 'h_70'],
  [/^\$100,000 to \$124,999$/, 'h_100'], [/^\$125,000 to \$149,999$/, 'h_100'], [/^\$150,000 to \$199,999$/, 'h_150'], [/^\$200,000 and over$/, 'h_200']];
const AGES = [[/^0 to 14 years$/, 'a_u20'], [/^15 to 19 years$/, 'a_u20'], [/^20 to 24 years$/, 'a_20'], [/^25 to 29 years$/, 'a_20'], [/^30 to 34 years$/, 'a_20'], [/^35 to 39 years$/, 'a_35'], [/^40 to 44 years$/, 'a_35'], [/^45 to 49 years$/, 'a_35'],
  [/^50 to 54 years$/, 'a_50'], [/^55 to 59 years$/, 'a_50'], [/^60 to 64 years$/, 'a_50'], [/^65 years and over$/, 'a_65']];
export function wanted(name, heading) { const n = name.trim();
  if (/^Population, 2021$/.test(n)) return { col: 'pop' };
  if (/^Private dwellings occupied by usual residents$/.test(n)) return { col: 'households' };
  if (/^Land area in square kilometres$/.test(n)) return { col: 'land_km2' };
  if (/^Median total income of household in 2020 \(\$\)$/.test(n)) return { col: 'income_median' };
  if (/^Average total income of household in 2020 \(\$\)$/.test(n)) return { col: 'income_avg' };
  if (/Household total income groups in 2020/.test(heading)) for (const [re, col] of INCOME_BANDS) if (re.test(n)) return { col, add: true };
  if (/Age groups of the population/.test(heading)) for (const [re, col] of AGES) if (re.test(n)) return { col, add: true };
  return null; }

const download = (url, to) => { const code = execFileSync('curl', ['-sSL', '-m', '1500', '--retry', '2', '-A', UA, '-H', 'accept: text/html,application/zip,*/*', '-H', 'accept-language: en-CA,en;q=0.8', '-o', to, '-w', '%{http_code} %{content_type}', url]).toString().trim(), size = fs.existsSync(to) ? fs.statSync(to).size : 0;
  const head = size ? fs.readFileSync(to).subarray(0, 4) : Buffer.alloc(0);
  if (!code.startsWith('200') || head[0] !== 0x50 || head[1] !== 0x4b) throw new Error(`${url} answered ${code}, ${size} bytes, not a zip: ${size ? fs.readFileSync(to).subarray(0, 300).toString('latin1').replace(/\s+/g, ' ') : ''}`);
  return size; };
const zipList = (zip) => execFileSync('unzip', ['-Z1', zip]).toString().split('\n').filter(Boolean);
const lines = (zip, member) => { const p = spawn('unzip', ['-p', zip, member], { stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout.setEncoding('latin1'); return readline.createInterface({ input: p.stdout, crlfDelay: Infinity }); };

/* Statistics Canada's site turns automated downloads away (a "Security Check" page, 403), from GitHub's runners too.
   So the two zips can be handed in: downloaded by a person in a browser and attached to this repo's `store-data`
   release, which the workflow fetches into STORE_DATA_DIR. A zip is told by what is inside it, not by its name. */
const HANDED = process.env.STORE_DATA_DIR && fs.existsSync(process.env.STORE_DATA_DIR) ? fs.readdirSync(process.env.STORE_DATA_DIR).filter((f) => /\.zip$/i.test(f)).map((f) => path.join(process.env.STORE_DATA_DIR, f)) : [];
const handed = (re) => HANDED.find((z) => { try { return zipList(z).some((m) => re.test(m)); } catch (e) { return false; } });
const fetchZip = (label, url, to, re) => { const h = handed(re); if (h) { say(`${label}: from the store-data release, ${(fs.statSync(h).size / 1e6).toFixed(0)} MB`); return h; } say(`${label}: ${(download(url, to) / 1e6).toFixed(0)} MB`); return to; };

/* The representative point of every Ontario dissemination area, from the Geographic Attribute File. */
async function points(tmp) { const zip = fetchZip('Geographic Attribute File', ATTRS, path.join(tmp, 'attrs.zip'), /92-151/);
  const member = zipList(zip).find((f) => /\.csv$/i.test(f)); if (!member) throw new Error('No CSV in the attribute file: ' + zipList(zip).join(', '));
  let head = null, c = {}; const out = new Map(), sums = new Map();
  for await (const line of lines(zip, member)) { const f = csvLine(line);
    if (!head) { head = f.map((h) => h.replace(/^\uFEFF|^ï»¿/, '').trim()); const at = (re) => head.findIndex((h) => re.test(h));
      c = { pr: at(/^PRUID/), da: at(/^DAUID/), lat: at(/^DARPLAT/), lng: at(/^DARPLONG/), blat: at(/^DBRPLAT/), blng: at(/^DBRPLONG/), bpop: at(/^DBPOP/) };
      say(`  columns: ${JSON.stringify(c)} of ${head.length}`); if (c.pr < 0 || c.da < 0 || (c.lat < 0 && c.blat < 0)) throw new Error('The attribute file has no province, area or point columns: ' + head.slice(0, 40).join(',')); continue; }
    if (f[c.pr] !== PRUID) continue; const id = f[c.da];
    if (c.lat >= 0) { if (!out.has(id)) { const lat = num(f[c.lat]), lng = num(f[c.lng]); if (lat != null && lng != null) out.set(id, { lat, lng }); } }
    else { const lat = num(f[c.blat]), lng = num(f[c.blng]), w = Math.max(1, num(f[c.bpop]) || 0); if (lat == null || lng == null) continue; const s = sums.get(id) || { lat: 0, lng: 0, w: 0 }; s.lat += lat * w; s.lng += lng * w; s.w += w; sums.set(id, s); } }
  for (const [id, s] of sums) out.set(id, { lat: s.lat / s.w, lng: s.lng / s.w });
  say(`  ${out.size} Ontario areas with a point`); return out; }

/* Each Ontario dissemination area's figures, from the Census Profile. */
async function profile(tmp) { const zip = fetchZip('Census Profile, Ontario', PROFILE, path.join(tmp, 'profile.zip'), /98-401/);
  const members = zipList(zip).filter((f) => /\.csv$/i.test(f) && !/geo_starting|starting_row|metadata/i.test(f)); say(`  files: ${members.join(', ')}`);
  const out = new Map(), ids = new Map(), matched = []; let rows = 0;
  for (const member of members) { let head = null, c = {}, heading = '', cur = null, learned = ids.size > 0;
    for await (const line of lines(zip, member)) { const f = csvLine(line);
      if (!head) { head = f.map((h) => h.replace(/^\uFEFF|^ï»¿/, '').trim()); const at = (re) => head.findIndex((h) => re.test(h));
        c = { level: at(/^GEO_LEVEL/), code: at(/^ALT_GEO_CODE/), dguid: at(/^DGUID/), id: at(/^CHARACTERISTIC_ID/), name: at(/^CHARACTERISTIC_NAME/), v: at(/^C1_COUNT_TOTAL/) };
        if (Object.values(c).some((x) => x < 0)) throw new Error(`${member} lacks a column: ${JSON.stringify(c)} in ${head.join(',')}`); continue; }
      rows++; if (f[c.level] !== 'Dissemination area') continue;
      const area = f[c.code] || String(f[c.dguid]).slice(-8), cid = f[c.id];
      // The first area teaches which characteristic numbers we want; after that only those lines are read in full.
      if (!learned) { if (cur === null) cur = area; if (area !== cur) { learned = true; say(`  kept ${ids.size} characteristics: ${matched.join('; ')}`); }
        else { const name = f[c.name]; if (/^\s*Total - /.test(name)) heading = name.trim(); const w = wanted(name, heading); if (w) { ids.set(cid, w); matched.push(`${cid} ${name.trim()} → ${w.col}`); } } }
      const w = ids.get(cid); if (!w) continue; const v = num(f[c.v]); let a = out.get(area); if (!a) { a = { id: area }; out.set(area, a); }
      if (w.add) a[w.col] = (a[w.col] || 0) + (v || 0); else a[w.col] = v; } }
  if (!ids.size) throw new Error('No characteristic matched; the profile file is not in the shape expected.');
  say(`  ${rows.toLocaleString('en')} lines, ${out.size} areas`); return out; }

async function outlets() { const q = '[out:json][timeout:120];(nwr["brand"="LCBO"](41.6,-95.2,56.9,-74.3);nwr["shop"~"alcohol|wine|beverages"]["name"~"LCBO",i](41.6,-95.2,56.9,-74.3););out center tags;';
  let data = null, err = '';
  for (const url of OVERPASS) { let r = ''; try { r = execFileSync('curl', ['-sS', '-m', '200', '-A', 'vinterest-store-areas/1.0', '--data-urlencode', 'data=' + q, url], { maxBuffer: 64 * 1024 * 1024 }).toString(); data = JSON.parse(r); if (data.elements && data.elements.length) break; data = null; err = 'no stores in the answer'; } catch (e) { data = null; err = `${url}: ${String(e.message || e).slice(0, 120)} ${r.replace(/\s+/g, ' ').slice(0, 500)}`; } }
  if (!data || !data.elements) throw new Error('OpenStreetMap could not be asked for the LCBO stores: ' + err);
  const seen = [], out = [];
  for (const e of data.elements) { const lat = e.lat ?? (e.center && e.center.lat), lng = e.lon ?? (e.center && e.center.lon), t = e.tags || {}; if (lat == null || lng == null) continue;
    if (t['addr:province'] && !/^(ON|Ontario)$/i.test(t['addr:province'])) continue; if (lng < -95.2 || lng > -74.3 || lat < 41.6) continue;
    // A node and the building it sits in are one store.
    if (seen.some((s) => Math.abs(s[0] - lat) < 0.0006 && Math.abs(s[1] - lng) < 0.0008)) continue; seen.push([lat, lng]);
    const name = String(t.name || 'LCBO').slice(0, 120), kind = /agency|outlet|convenience/i.test(name + ' ' + (t.description || '')) ? 'agency' : 'store';
    out.push({ id: `${e.type[0]}${e.id}`, market: MARKET, name, kind, city: String(t['addr:city'] || '').slice(0, 80), address: [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ').slice(0, 160), lat, lng }); }
  say(`LCBO stores in OpenStreetMap: ${out.length} (${out.filter((o) => o.kind === 'agency').length} named as agency or outlet), from ${data.elements.length} map features`); return out; }

async function put(table, rows) { const h = { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' };
  const del = await fetch(`${base}/rest/v1/${table}?market=eq.${MARKET}`, { method: 'DELETE', headers: h }); if (!del.ok) throw new Error(`${table}: clearing failed, ${del.status} ${(await del.text()).slice(0, 200)}`);
  for (let i = 0; i < rows.length; i += 1000) { const r = await fetch(`${base}/rest/v1/${table}`, { method: 'POST', headers: { ...h, prefer: 'return=minimal' }, body: JSON.stringify(rows.slice(i, i + 1000)) }); if (!r.ok) throw new Error(`${table}: rows ${i} on failed, ${r.status} ${(await r.text()).slice(0, 300)}`); }
  say(`  ${table}: ${rows.length} rows loaded`); }

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'store-areas-')); let failed = false;
  if (sync && (!base || !key)) { console.error('SUPABASE_URL and SUPABASE_FEEDS_KEY are needed to sync'); process.exit(2); }
  say(`## Store areas, ${sync ? 'loaded' : 'report only'}`);
  if (only !== 'areas') try { const o = await outlets(); say('  e.g. ' + o.slice(0, 3).map((x) => `${x.name}${x.city ? ', ' + x.city : ''} (${x.lat.toFixed(3)}, ${x.lng.toFixed(3)})`).join('; ')); if (o.length < 300) throw new Error('Too few stores to trust; nothing replaced.'); if (sync) await put('retail_outlets', o); } catch (e) { failed = true; say('**Outlets failed:** ' + (e.message || e)); }
  if (only !== 'outlets') try { const pts = await points(tmp), prof = await profile(tmp), rows = [], cols = ['pop', 'households', 'land_km2', 'income_median', 'income_avg', 'h_u40', 'h_40', 'h_70', 'h_100', 'h_150', 'h_200', 'a_u20', 'a_20', 'a_35', 'a_50', 'a_65']; let nopoint = 0;
      for (const a of prof.values()) { const p = pts.get(a.id); if (!p) { nopoint++; continue; } const row = { id: a.id, market: MARKET, lat: p.lat, lng: p.lng }; for (const k of cols) row[k] = a[k] == null ? null : k === 'land_km2' ? a[k] : Math.round(a[k]); rows.push(row); }
      const sum = (k) => rows.reduce((s, r) => s + (r[k] || 0), 0), hh = sum('households'), withInc = rows.filter((r) => r.income_median != null && r.households > 0);
      say(`Areas: ${rows.length} with a point (${nopoint} without); ${sum('pop').toLocaleString('en')} people, ${hh.toLocaleString('en')} households`);
      say(`  household income bands add to ${(sum('h_u40') + sum('h_40') + sum('h_70') + sum('h_100') + sum('h_150') + sum('h_200')).toLocaleString('en')}; ages add to ${(sum('a_u20') + sum('a_20') + sum('a_35') + sum('a_50') + sum('a_65')).toLocaleString('en')}`);
      say(`  typical household income, weighted across areas: $${Math.round(withInc.reduce((s, r) => s + r.income_median * r.households, 0) / withInc.reduce((s, r) => s + r.households, 0)).toLocaleString('en')} (${rows.length - withInc.length} areas with none published)`);
      say('  e.g. ' + JSON.stringify(rows[Math.floor(rows.length / 2)]));
      if (rows.length < 15000 || sum('pop') < 12e6 || sum('pop') > 16e6) throw new Error('The figures do not look like Ontario; nothing replaced.');
      if (sync) await put('retail_areas', rows);
    } catch (e) { failed = true; say('**Areas failed:** ' + (e.message || e)); }
  fs.writeFileSync('store-areas-report.md', report.join('\n\n') + '\n'); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(failed ? 1 : 0);
}
