// Vinterest Store (docs/store.md): cuts a wholesaler's catalogue spreadsheet to the wines the app reads.
//
//   npm run store:catalogue            intake/lcbo/<source.json's file> + intake/lcbo/written.json -> data/retail-lcbo.json
//
// The spreadsheet is the LCBO's Convenience Product Catalogue (intake/lcbo/source.json says which file and when it
// took effect): one row per product and delivery region, with no price, stock, colour, grape or region. This keeps
// the wines, one record a SKU with the regions it is offered in, and joins Vinny's reading of each (written.json,
// from `npm run store:read`): colour, grapes, region, style, flavours and what sells it, all our estimate from the
// name. A wine with no reading yet is kept with `read: false`. No network; the .xlsx is read here with no library
// (a zip of XML: the central directory, inflate, the shared strings and the first sheet).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'intake/lcbo'), OUT = path.join(ROOT, 'data/retail-lcbo.json');

// Every file inside a zip, by name.
export function unzip(buf) {
  let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('not a zip file');
  const n = buf.readUInt16LE(e + 10), files = {}; let p = buf.readUInt32LE(e + 16);
  for (let i = 0; i < n; i++) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20), nameLen = buf.readUInt16LE(p + 28), extra = buf.readUInt16LE(p + 30), comment = buf.readUInt16LE(p + 32), at = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen), start = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28), raw = buf.subarray(start, start + size);
    files[name] = () => (method === 0 ? raw : zlib.inflateRawSync(raw)).toString('utf8');
    p += 46 + nameLen + extra + comment;
  }
  return files;
}
const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d)).replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&amp;/g, '&');
const col = (ref) => { let n = 0; for (const c of ref.replace(/\d+/g, '')) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
// The first sheet of an .xlsx as rows of cells: text as text, numbers as numbers (a date stays its serial number).
export function sheetRows(buf) {
  const z = unzip(buf), strings = [];
  if (z['xl/sharedStrings.xml']) for (const m of z['xl/sharedStrings.xml']().matchAll(/<si>([\s\S]*?)<\/si>/g)) strings.push(unesc([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join('')));
  const name = Object.keys(z).filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort()[0];
  const rows = [];
  for (const r of z[name]().matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const row = [];
    for (const c of r[1].matchAll(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const t = (/t="(\w+)"/.exec(c[2]) || [])[1], v = (/<v>([\s\S]*?)<\/v>/.exec(c[3] || '') || [])[1], inline = (/<t[^>]*>([\s\S]*?)<\/t>/.exec(c[3] || '') || [])[1];
      row[col(c[1])] = t === 's' ? strings[+v] : t === 'inlineStr' ? unesc(inline || '') : t === 'str' ? unesc(v || '') : v === undefined ? null : Number(v);
    }
    rows.push(row);
  }
  return rows;
}
// An Excel date serial as YYYY-MM-DD.
const day = (n) => (typeof n === 'number' && n > 0 ? new Date(Date.UTC(1899, 11, 30) + n * 86400000).toISOString().slice(0, 10) : null);
const tidy = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
// A producer or agent as people write it: the sheet shouts many of them ("SOGRAPE VINHOS DE PORTUGAL, SA").
const SMALL = new Set(['de', 'da', 'do', 'di', 'del', 'della', 'des', 'du', 'la', 'le', 'et', 'e', 'y', 'and', 'of', 'the', 'von', 'van']);
const KEEP = /^(SA|SPA|S\.P\.A\.|SRL|S\.R\.L\.|SL|S\.L\.|SLU|LLC|LTD|INC|KG|AG|GMBH|PTY|BV|NV|USA|VQA|NZ|SAS|SARL|CO|LP|ULC|SCA|LDA|II|III|IV)\.?,?$/i;
export const nameCase = (s) => { s = tidy(s); if (!s || s !== s.toUpperCase()) return s;
  return s.split(' ').map((w, i) => (KEEP.test(w) ? w.toUpperCase().replace(/^(LTD|INC|CO|PTY)(\.?,?)$/, (m, a, b) => a[0] + a.slice(1).toLowerCase() + b) : i && SMALL.has(w.toLowerCase()) ? w.toLowerCase() : w.toLowerCase().replace(/(^|[\s\-'’.(&/+])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()))).join(' '); };

// The spreadsheet's rows as products: one a SKU, with the delivery regions it is offered in.
export function products(rows) {
  const head = rows[0].map((h) => tidy(h).toUpperCase()), at = (h) => { const i = head.indexOf(h); if (i < 0) throw new Error(`the catalogue has no "${h}" column`); return i; };
  const c = { catalog: at('WHOLESALE CATALOG'), region: at('DROPSHIP REGION'), source: at('SUPPLYING SOURCE'), sku: at('SKU#'), name: at('ITEM DESCRIPTION'), perCase: at('SELLING UNITS PER CASE'), ml: at('UNIT VOLUME (ML)'), abv: at('ALCOHOL CONTENT'), pack: at('UNITS PER PACK'), container: at('CONTAINER TYPE'), upc: at('UPC'), producer: at('PRODUCER NAME'), agent: at('AGENT NAME'), vqa: at('VQA FLAG'), deposit: at('CONTAINER DEPOSIT (PER UNIT)'), country: at('PRODUCING COUNTRY'), category: at('CATEGORY'), kosher: at('KOSHER FLAG'), listed: at('PRODUCT LISTING DATE') };
  const by = new Map();
  for (const r of rows.slice(1)) {
    const sku = tidy(r[c.sku]); if (!sku) continue;
    const zone = (/\((Z\d)\)/.exec(tidy(r[c.region])) || [])[1] || tidy(r[c.region]);
    let p = by.get(sku);
    if (!p) { const src = tidy(r[c.source]);
      p = { sku, upc: tidy(r[c.upc]) || null, name: tidy(r[c.name]), category: tidy(r[c.category]), ml: Number(r[c.ml]) || null, abv: Number(r[c.abv]) || null, pack: Number(r[c.pack]) || 1, perCase: Number(r[c.perCase]) || null, container: tidy(r[c.container]),
        producer: nameCase(r[c.producer]) || null, agent: nameCase(r[c.agent]) || null, country: tidy(r[c.country]) || null, vqa: tidy(r[c.vqa]) === 'Y', kosher: tidy(r[c.kosher]) === 'Y', deposit: Number(r[c.deposit]) || 0,
        // From the wholesaler's own warehouse, or shipped by the supplier (the sheet gives only the supplier's number).
        direct: !/^[A-Z ]+$/.test(src), listed: day(r[c.listed]), zones: [] };
      by.set(sku, p); }
    if (zone && !p.zones.includes(zone)) p.zones.push(zone);
  }
  return [...by.values()].map((p) => ({ ...p, zones: p.zones.sort() }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const source = JSON.parse(fs.readFileSync(path.join(DIR, 'source.json'), 'utf8'));
  const all = products(sheetRows(fs.readFileSync(path.join(DIR, source.file))));
  const written = fs.existsSync(path.join(DIR, 'written.json')) ? JSON.parse(fs.readFileSync(path.join(DIR, 'written.json'), 'utf8')) : {};
  // Where each wine's page is on the wholesaler's own shop site (npm run store:pages), for the shelf-price lookup.
  const pages = fs.existsSync(path.join(DIR, 'pages.json')) ? JSON.parse(fs.readFileSync(path.join(DIR, 'pages.json'), 'utf8')).pages || {} : {};
  const wines = all.filter((p) => p.category === 'WINES').map(({ category, ...p }) => { const w = written[p.sku], pg = pages[p.sku] ? { page: pages[p.sku] } : {}; return w ? { ...p, ...pg, read: true, ...w } : { ...p, ...pg, read: false }; })
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const counts = {}; all.forEach((p) => { counts[p.category] = (counts[p.category] || 0) + 1; });
  const out = { market: 'ca-on', catalogue: source.catalogue, effective: source.effective, file: source.file, page: source.page, products: all.length, categories: counts, wines };
  fs.writeFileSync(OUT, JSON.stringify(out));
  console.log(`${path.relative(ROOT, OUT)}: ${wines.length} wines of ${all.length} products, ${wines.filter((w) => w.read).length} read, effective ${source.effective} (${Math.round(fs.statSync(OUT).size / 1024)}KB)`);
}
