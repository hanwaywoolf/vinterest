// Vinterest Store (docs/store.md "The LCBO's shelf price"): where each wine's page is on the wholesaler's own shop
// site, from that site's public sitemap.
//
//   npm run store:pages      lcbo.com's sitemap -> intake/lcbo/pages.json  { sku: "<the page's name on the site>" }
//
// One request for the sitemap the site publishes for crawlers; nothing else is read here. `npm run store:catalogue`
// then puts each wine's `page` into data/retail-lcbo.json, which is what the Worker's price lookup opens (one page a
// tap, capped a day). Run it again when a new catalogue file comes in.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'intake/lcbo/pages.json');
const SITEMAP = 'https://www.lcbo.com/media/sitemap/sitemap_en.xml';
/* Every product page in a sitemap, by the SKU its address ends in. */
export function pages(xml) { const out = {}; for (const m of String(xml).matchAll(/<loc>https:\/\/www\.lcbo\.com\/en\/([a-z0-9-]+-(\d+))<\/loc>/g)) out[m[2]] = m[1]; return out; }

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const xml = execFileSync('curl', ['-sSL', '-m', '120', '-A', 'Mozilla/5.0 (compatible; VinterestStore/1.0)', SITEMAP], { maxBuffer: 64 * 1024 * 1024 }).toString();
  const all = pages(xml); if (Object.keys(all).length < 1000) throw new Error('The sitemap gave too few product pages to trust: ' + Object.keys(all).length);
  // Only the wines in our own catalogue are kept.
  const cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/retail-lcbo.json'), 'utf8')), mine = {};
  for (const w of cat.wines) if (all[w.sku]) mine[w.sku] = all[w.sku];
  fs.writeFileSync(OUT, JSON.stringify({ from: SITEMAP, at: new Date().toISOString().slice(0, 10), pages: mine }, null, 0) + '\n');
  console.log(`intake/lcbo/pages.json: ${Object.keys(mine).length} of ${cat.wines.length} wines have a page (${Object.keys(all).length} product pages in the sitemap)`);
}
