// Vinterest Agency: an agency's catalogue as the app reads it (npm run seller:catalogue).
//
// intake/awsm/catalogue-on.json is Authentic Wines & Spirits' Ontario catalogue as its public site
// gives it (one record per listing, the product sheet's fields and the stock counts). This cuts each
// record to what matching and the visit brief use and writes data/seller-awsm.json. Where the sheet
// gives no style figures (body, tannin: it never does), no grapes or no region, intake/awsm/enrich.txt
// fills them, and the item says which fields are the agency's (`sheet`) and which an estimate.
// A real agency sends a feed in this shape; nothing here is fetched.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
// Each agency loaded into the workspace: its intake folder, the file the app reads, the prefix of its item ids (so
// two agencies' bottles never share one) and what the app says about it. `npm run seller:catalogue -- charton` cuts one.
const AGENCIES = {
  awsm: { dir: 'intake/awsm', out: 'data/seller-awsm.json', prefix: 'a-', agency: { name: 'Authentic Wines & Spirits', short: 'AWSM', market: 'Ontario', logo: '/agency/brand/awsm.svg', currency: { sym: '$', code: 'CAD' }, source: 'awsm.ca Ontario catalogue, public site', fetched: '2026-11-27' } },
  charton: { dir: 'intake/charton', out: 'data/seller-charton.json', prefix: 'c-', agency: { name: 'Charton Hobbs', short: 'Charton Hobbs', market: 'Ontario', logo: '/agency/brand/charton-hobbs.svg', currency: { sym: '$', code: 'CAD' }, source: 'chartonhobbs.com Ontario catalogue, public site', fetched: '2026-12-03' } },
  // A UK importer read from its published price list (intake/alliance/pricelist.json, from the Spring 2026 PDF on
  // alliancewine.com): its own prices, case rates and house notes; grapes, region, style and flavours are ours.
  alliance: { dir: 'intake/alliance', out: 'data/seller-alliance.json', prefix: 'al-', priceList: true, agency: { name: 'Alliance Wine', short: 'Alliance Wine', market: 'United Kingdom', marketCode: 'UK', logo: '/agency/brand/alliance.svg', currency: { sym: '£', code: 'GBP' }, source: 'alliancewine.com Spring 2026 price list, public', fetched: '2026-12-09',
    tiers: [{ k: 'list', name: 'Price list', off: 0, line: 'The published price, duty paid, before VAT' }],
    breakRules: [{ label: '30 to 55 cases on an order', line: 'The price list\'s 30-55 case rate on every bottle' }, { label: '56 cases or more on an order', line: 'The price list\'s 56+ case rate on every bottle' }] } },
};
const table = (f) => (fs.existsSync(path.join(ROOT, f)) ? read(f) : '').split('\n').filter((l) => l && !l.startsWith('#'));

// A picture the platform really has (it answers with a placeholder bottle otherwise).
const pic = (o) => { const u = o && (o.medium || o.large || o.small); return u && !/placeholder/.test(u) ? u : null; };

// The platform writes grapes in its own French-leaning spellings, with shares, and sometimes twice.
const GRAPES = { 'cabernet-sauvignon': 'Cabernet Sauvignon', 'touriga francesa': 'Touriga Franca', 'tinto(a) cão': 'Tinto Cão', 'touriga': 'Touriga Nacional', 'petite sirah': 'Petite Sirah', 'gewurztraminer': 'Gewürztraminer', 'tinta roriz': 'Tinta Roriz', 'carmenère': 'Carmenère' };
const title = (s) => s.toLowerCase().replace(/(^|[\s-])([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase());
function grapesOf(text) {
  const out = [], shares = {};
  String(text || '').split(',').map((s) => s.trim()).filter(Boolean).forEach((part) => {
    const m = /^(.*?)(?:\s+(\d+(?:\.\d+)?)\s*%)?$/.exec(part), raw = m[1].trim(), key = raw.toLowerCase();
    if (!raw || /^autre/.test(key)) return;
    const name = GRAPES[key] || title(raw);
    if (out.includes(name)) return;
    out.push(name); if (m[2]) shares[name] = +m[2];
  });
  return { grapes: out, shares: Object.keys(shares).length ? shares : null };
}
const REGIONS = { 'Vallée du Rhône': 'Rhône Valley', 'Porto/Douro': 'Douro', 'Trentino Alto Adige': 'Alto Adige', 'Poitou-Charentes': 'Cognac', 'South Island': 'Marlborough', 'New Zealand': 'Marlborough', 'Toscana': 'Tuscany' };
const LISTING = { Core: 'LCBO general list', Vint: 'Vintages', VE: 'Vintages Essentials', CONS: 'Consignment', SPCHS: 'Specialty', SLQ: 'Specialty spirits', HVC: 'Consignment (high value)', SEAS: 'Seasonal', MISC: 'Private order', GRY: 'Half bottle', XMAS: 'Holiday' };
function typeOf(x, e) {
  const p = x.product_details, fam = p.product_family_en || '', col = (p.color_en || '').toLowerCase();
  // A sheet with no nature is a wine when we wrote a style for it (two of Charton Hobbs's wines come that way).
  if ((p.product_nature_en || (x._list || {}).product_nature_en || (e ? 'Wine' : '')) !== 'Wine') return 'spirit';
  if (/fortified/i.test(fam)) return 'fortified';
  if (/effervescent/i.test(fam)) return 'sparkling';
  if (/icewine|late harvest/i.test(x.product_name)) return 'sweet';
  if (e && e.type) return e.type;
  return /pink|ros/.test(col) ? 'rosé' : col === 'white' ? 'white' : 'red';
}
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

function cut(key) {
  const A = AGENCIES[key];
  const rows = JSON.parse(read(A.dir + '/catalogue-on.json'));
  const enrich = Object.fromEntries(table(A.dir + '/enrich.txt').map((l) => {
    const [cspc, body, acid, tannin, sweet, grapes, region, type] = l.split('|').map((s) => s.trim());
    return [cspc, { style: { body: +body, acid: +acid, tannin: +tannin, sweet: +sweet }, grapes: grapes ? grapes.split(',').map((g) => g.trim()) : null, region: region || null, type: type || null }];
  }));
  const flavours = Object.fromEntries(table(A.dir + '/flavours.txt').map((l) => { const [cspc, f] = l.split('|'); return [cspc.trim(), f.split(',').map((x) => x.trim()).filter(Boolean)]; }));
// A listing with no price can't be quoted, and a duty-free listing can't be sold to a restaurant: neither is offered.
  const sellable = rows.filter((x) => Number(x.price) > 0 && x.listing_type_abbr_en !== 'Dfree');
const items = sellable.map((x) => {
  const v = x.vintage_details || {}, p = x.product_details || {}, e = enrich[String(x.cspc).trim()], type = typeOf(x, e), spirit = type === 'spirit';
  const g = grapesOf(v.varietal_en), fromSheet = g.grapes.length > 0;
  const region = REGIONS[p.region_en] || p.region_en || (e && e.region) || '';
  const inv = x._inventory, transit = inv ? (inv.listing_inventories || []).filter((i) => /transit/i.test(i.po_status || '') && i.stock_available > 0).map((i) => ({ qty: i.stock_available, eta: String(i.expected_date || '').replace(/^ETA:\s*/, '') })) : null;
  return {
    id: A.prefix + String(x.cspc).trim(), cspc: String(x.cspc).trim(), producer: clean(x.brand_name), name: clean(x.product_name), supplier: clean(v.supplier_name || ''),
    vintage: x.vintage_year || null, kind: spirit ? 'spirit' : 'wine', type, family: spirit ? clean(p.product_type_en || p.product_family_en) : clean(p.product_family_en),
    country: clean(p.country_en), region, sub: clean(p.sub_region_en || ''), appellation: clean(p.appellation_en || ''), designation: clean(p.designation_en || ''),
    grapes: spirit ? [] : fromSheet ? g.grapes : (e && e.grapes) || [], shares: fromSheet ? g.shares : null,
    basis: { grapes: spirit ? null : fromSheet ? 'sheet' : e && e.grapes ? 'estimate' : null, region: p.region_en ? 'sheet' : e && e.region ? 'estimate' : null, style: spirit ? null : 'estimate', flavours: flavours[String(x.cspc).trim()] ? (clean(v.tasting_notes_en || v.tasting_notes_short_en) ? 'sheet' : 'estimate') : null },
    flavours: flavours[String(x.cspc).trim()] || [],
    style: spirit ? null : e ? e.style : null,
    price: x.price, net: x.price_net_tax, reduced: x.is_price_reduced ? x.price_regular : null, ucs: x.ucs, ml: x.mlu,
    listing: x.listing_type_abbr_en, listingLabel: LISTING[x.listing_type_abbr_en] || clean(x.listing_type_en), status: x.listing_status,
    stock: { warehouse: x._list.inventory_warehouse || 0, store: x._list.inventory_store || 0, ...(transit && transit.length ? { transit } : {}) },
    upc: x.upc || null, abv: v.volume || null, sugar: v.sugar ?? null, acidity: v.acidity ?? null, ph: v.ph ?? null, temp: v.temperature ?? null, ageing: clean(v.aging_potential_en || ''), certs: Object.values(x.certification_slugs || {}),
    notes: { taste: clean(v.tasting_notes_en || v.tasting_notes_short_en), food: clean(v.food_notes_en || v.food_notes_short_en), made: clean(v.winemaking_notes_en || v.winemaking_notes_short_en), vines: clean(v.viticultural_notes_en || v.viticultural_notes_short_en) },
    house: clean((x.brand_details || {}).web_text_short_en || '').slice(0, 700), img: pic(x.image_bottle_path), houseLogo: pic((x.brand_details || {}).image),
    // lcbo.com's own search on the product number, in the form its search page writes (Carey, 28 Nov 2026: this is the
    // address that finds the bottle; '?q=' with the number or the name opens a generic search with nothing matched).
    lcbo: x.store_link ? `https://www.lcbo.com/en/catalogsearch/result/#q=${encodeURIComponent(String(x.cspc || '').trim())}&t=Products&sort=relevancy&layout=card` : null,
  };
});
const missing = items.filter((i) => i.kind === 'wine' && (!i.style || !i.flavours.length)).map((i) => i.cspc);
if (missing.length) throw new Error(A.dir + '/enrich.txt or flavours.txt has nothing for: ' + missing.join(', '));
const out = { agency: A.agency, items };
fs.writeFileSync(path.join(ROOT, A.out), JSON.stringify(out));
const n = (f) => items.filter(f).length;
if (sellable.length < rows.length) console.log(`${A.out}: left out ${rows.length - sellable.length} listings with no price or sold duty free only`);
  console.log(`${A.out}: ${items.length} listings (${n((i) => i.kind === 'wine')} wines, ${n((i) => i.kind === 'spirit')} spirits), grapes from the sheet ${n((i) => i.basis.grapes === 'sheet')}, estimated ${n((i) => i.basis.grapes === 'estimate')}, none ${n((i) => i.kind === 'wine' && !i.basis.grapes)}`);
}
// ---- an agency read across every market (intake/<agency>/catalogue-nat.json): one catalogue per market ----
// The file holds the agency's products once (the sheet's fields, and `written`: our own style, grapes, region and
// flavours for each) and a listing per product, vintage, size and market with that market's price. `cutMarket`
// makes the catalogue the app reads for one market, in the shape above; the file in the build is the home market's,
// and scripts/agency-catalogue-load.mjs puts every market's in Supabase (agency_catalogue_items).
export const NATIONAL = { charton: { file: 'intake/charton/catalogue-nat.json', home: 'ON' } };
export const MARKET_NAMES = { ON: 'Ontario', QC: 'Quebec', BC: 'British Columbia', AB: 'Alberta', MB: 'Manitoba', SK: 'Saskatchewan', NS: 'Nova Scotia', NB: 'New Brunswick', NL: 'Newfoundland and Labrador', PE: 'Prince Edward Island' };
const _nat = {};
const national = (key) => _nat[key] || (_nat[key] = JSON.parse(read(NATIONAL[key].file)));
// A listing with no price can't be quoted, and a duty-free listing can't be sold to a restaurant: neither is offered.
const offered = (l) => Number(l.price) > 0 && l.listing !== 'Dfree' && !/duty.?free/i.test(l.listingLabel || '');
export function marketsOf(key) {
  const n = {}; national(key).listings.filter(offered).forEach((l) => { n[l.market] = (n[l.market] || 0) + 1; });
  return Object.keys(n).filter((m) => MARKET_NAMES[m]).sort((a, b) => n[b] - n[a]);
}
// Every market together (market code ALL): one entry for each product, year and size, whichever provinces list it.
// As loaded, its price and stock are the home market's where that lists it, else the largest market's that does, and
// `where` names every province listing it with its price, code and stock there; the app then leads with the open
// prospect's own province wherever that lists the bottle (SellerAgency._led).
export const ALL = 'ALL', ALL_NAME = 'National (all)';
const RANK = { available: 0, 'warehouse-only': 1, 'store-only': 2, 'on-order': 3 };
function cutAll(key) {
  const A = AGENCIES[key], N = national(key), order = [NATIONAL[key].home, ...marketsOf(key)], at = (m) => { const k = order.indexOf(m); return k < 0 ? 99 : k; };
  const groups = new Map();
  N.listings.filter((l) => MARKET_NAMES[l.market] && offered(l)).forEach((l) => { const k = `${l.product}|${l.vintage || ''}|${l.ml}`; (groups.get(k) || groups.set(k, []).get(k)).push(l); });
  const lead = [], where = new Map();
  groups.forEach((ls) => {
    ls.sort((a, b) => at(a.market) - at(b.market) || (RANK[a.status] ?? 4) - (RANK[b.status] ?? 4));
    const seen = new Set(), w = ls.filter((l) => !seen.has(l.market) && seen.add(l.market)).map((l) => ({ market: l.market, name: MARKET_NAMES[l.market], price: l.price, net: l.net ?? null, reduced: l.reduced ?? null, status: l.status, cspc: String(l.cspc || '').trim(), stock: { warehouse: l.warehouse || 0, store: l.store || 0 } }));
    lead.push(ls[0]); where.set(ls[0], w);
  });
  const out = cutListings(key, lead, (l) => l.market);
  out.items.forEach((i) => { i.where = where.get(i._l); delete i._l; });
  return { agency: { ...A.agency, market: ALL_NAME, marketCode: ALL, source: `${A.agency.source.replace(/ Ontario catalogue/, ' catalogue')}, every market`, fetched: N.fetched }, items: out.items };
}
export function cutMarket(key, market) {
  if (market === ALL) return cutAll(key);
  const A = AGENCIES[key], N = national(key), out = cutListings(key, N.listings.filter((l) => l.market === market && offered(l)), () => market);
  out.items.forEach((i) => { delete i._l; });
  const name = MARKET_NAMES[market] || market;
  return { agency: { ...A.agency, market: name, marketCode: market, source: `${A.agency.source.replace(/ Ontario catalogue/, ' catalogue')}, ${name}`, fetched: N.fetched }, items: out.items };
}
function cutListings(key, listings, marketOf) {
  const A = AGENCIES[key], N = national(key), P = new Map(N.products.map((p) => [p.id, p])), seen = new Set(), items = [];
  const rank = RANK;
  listings.slice().sort((a, b) => (rank[a.status] ?? 4) - (rank[b.status] ?? 4) || (b.vintage || 0) - (a.vintage || 0)).forEach((l) => {
    const p = P.get(l.product), w = p && p.written, cspc = String(l.cspc || '').trim(), market = marketOf(l);
    if (!p || !w || !cspc || seen.has(cspc) || (w.kind !== 'wine' && w.kind !== 'spirit')) return;
    seen.add(cspc);
    const spirit = w.kind === 'spirit', vs = p.vintages || [], v = vs.find((x) => String(x.year || '') === String(l.vintage || '')) || vs.find((x) => x.taste) || vs[0] || {};
    const g = grapesOf(v.grapes || (vs.find((x) => x.grapes) || {}).grapes), fromSheet = g.grapes.length > 0, h = (N.houses || {})[p.brand] || {};
    items.push({
      id: A.prefix + cspc, cspc, producer: clean(p.producer), name: clean(p.name), supplier: clean(p.supplier || ''),
      vintage: l.vintage || null, kind: spirit ? 'spirit' : 'wine', type: spirit ? 'spirit' : w.type || 'red', family: spirit ? clean(p.kind || p.family || title(w.category || '')) : clean(p.family || ''),
      ...(spirit ? { category: w.category || null, barStyle: w.style || '' } : {}),
      country: clean(p.country), region: REGIONS[p.region] || p.region || w.region || '', sub: clean(p.sub || w.place || ''), appellation: clean(p.appellation || ''), designation: clean(p.designation || ''),
      grapes: spirit ? [] : fromSheet ? g.grapes : w.grapes || [], shares: fromSheet ? g.shares : null,
      basis: { grapes: spirit ? null : fromSheet ? 'sheet' : (w.grapes || []).length ? 'estimate' : null, region: p.region ? 'sheet' : w.region ? 'estimate' : null, style: spirit ? null : 'estimate', flavours: (w.flavours || []).length ? (v.taste ? 'sheet' : 'estimate') : null },
      flavours: w.flavours || [],
      style: spirit ? null : { body: w.body, acid: w.acid, tannin: w.tannin, sweet: w.sweet },
      price: l.price, net: l.net ?? null, reduced: l.reduced ?? null, ucs: l.ucs, ml: l.ml,
      listing: l.listing, listingLabel: (market === 'ON' && LISTING[l.listing]) || clean(l.listingLabel), status: l.status,
      stock: { warehouse: l.warehouse || 0, store: l.store || 0 },
      upc: l.upc || null, abv: v.abv || null, sugar: v.sugar ?? null, acidity: v.acidity ?? null, ph: v.ph ?? null, temp: v.temp ?? null, ageing: clean(v.ageing || ''), certs: l.certs || [],
      notes: { taste: clean(v.taste), food: clean(v.food), made: clean(v.made), vines: clean(v.vines) },
      house: clean(h.about || '').slice(0, 700), img: p.img || null, houseLogo: h.logo || null,
      lcbo: market === 'ON' && l.link ? `https://www.lcbo.com/en/catalogsearch/result/#q=${encodeURIComponent(cspc)}&t=Products&sort=relevancy&layout=card` : null,
      _l: l,
    });
  });
  return { items };
}
function cutHome(key) {
  const A = AGENCIES[key], out = cutMarket(key, NATIONAL[key].home), items = out.items, n = (f) => items.filter(f).length;
  fs.writeFileSync(path.join(ROOT, A.out), JSON.stringify(out));
  console.log(`${A.out}: ${items.length} listings in ${out.agency.market} (${n((i) => i.kind === 'wine')} wines, ${n((i) => i.kind === 'spirit')} spirits), grapes from the sheet ${n((i) => i.basis.grapes === 'sheet')}, estimated ${n((i) => i.basis.grapes === 'estimate')}; other markets: ${marketsOf(key).filter((m) => m !== NATIONAL[key].home).map((m) => m + ' ' + cutMarket(key, m).items.length).join(', ')}`);
}
// ---- an agency read from its published price list (Alliance Wine) ----
// pricelist.json is every priced line as printed (code, producer heading, name, vintage, ABV, case, size, sugar where
// printed, the price and its two case rates, the house's paragraph); written.txt is ours for each wine, keyed by the
// heading and name as printed: producer as it really is, type, region, place, grapes, body, acid, tannin, sweetness and
// flavours. No stock figures come with a price list, so stock is `unknown`, which counts for nothing either way.
const FAMILY = { red: 'Still wine', white: 'Still wine', 'rosé': 'Still wine', orange: 'Still wine', sparkling: 'Sparkling wine', sweet: 'Dessert wine', fortified: 'Fortified wine' };
function cutPriceList(key) {
  const A = AGENCIES[key], P = JSON.parse(read(A.dir + '/pricelist.json'));
  const W = new Map(table(A.dir + '/written.txt').map((l) => { const c = l.split('|').map((x) => x.trim()); return [c[0] + '|' + c[1], { producer: c[2], type: c[3], region: c[4], place: c[5], grapes: c[6] ? c[6].split(',').map((g) => g.trim()).filter(Boolean) : [], style: { body: +c[7], acid: +c[8], tannin: +c[9], sweet: +c[10] }, flavours: (c[11] || '').split(',').map((x) => x.trim()).filter(Boolean) }]; }));
  const seen = new Set(), missing = [], items = [];
  P.lines.forEach((l) => {
    const w = W.get(l.producer + '|' + l.name); if (!w) { missing.push(l.producer + '|' + l.name); return; }
    const id = A.prefix + l.code + (l.vintage ? '-' + l.vintage : '') + (l.ml !== 750 ? '-' + l.ml : '');
    if (seen.has(id)) return; seen.add(id);
    const country = l.country || (/,\s*([A-Z][a-z]+)$/.exec(l.name) || [])[1] || '';
    items.push({
      id, cspc: l.code, producer: w.producer, name: clean(l.name), supplier: '',
      vintage: l.vintage ? String(l.vintage) : null, kind: 'wine', type: w.type, family: FAMILY[w.type] || 'Still wine',
      country, region: w.region, sub: w.place || '', appellation: clean(l.appellation ? title(l.appellation.replace(/^(DOCA?|DOQ|DOC|DO|AOC|AOP|IGP|IGT)\s+/i, '')) : ''), designation: '',
      grapes: w.grapes, shares: null,
      basis: { grapes: 'estimate', region: 'estimate', style: 'estimate', flavours: 'estimate' },
      flavours: w.flavours, style: w.style,
      price: l.price, net: null, reduced: null, ucs: l.case, ml: l.ml,
      breaks: [{ cases: 30, label: '30 to 55 cases on an order', price: l.price30 }, { cases: 56, label: '56 cases or more on an order', price: l.price56 }],
      listing: 'list', listingLabel: 'Price list', status: 'available', stock: { unknown: true },
      upc: null, abv: l.abv || null, sugar: l.sugar ?? null, acidity: null, ph: null, temp: null, ageing: '', certs: /organic/i.test(l.name) ? ['organic'] : [],
      notes: { taste: '', food: '', made: '', vines: '' },
      house: clean(l.house || '').slice(0, 700), img: null, houseLogo: null, lcbo: null,
    });
  });
  if (missing.length) throw new Error(A.dir + '/written.txt has nothing for ' + missing.length + ' wines, e.g. ' + missing.slice(0, 3).join('; '));
  fs.writeFileSync(path.join(ROOT, A.out), JSON.stringify({ agency: A.agency, items }));
  const n = (f) => items.filter(f).length;
  console.log(`${A.out}: ${items.length} listings from ${P.title} (${n((i) => i.type === 'red')} red, ${n((i) => i.type === 'white')} white, ${n((i) => i.type === 'sparkling')} sparkling, ${n((i) => !['red', 'white', 'sparkling'].includes(i.type))} other)`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const want = process.argv.slice(2).filter((a) => AGENCIES[a]);
  (want.length ? want : Object.keys(AGENCIES)).forEach((k) => (NATIONAL[k] ? cutHome(k) : AGENCIES[k].priceList ? cutPriceList(k) : cut(k)));
}
