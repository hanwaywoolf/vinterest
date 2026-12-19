// Vinterest Store (docs/store.md): Vinny's reading of the catalogue's wines, written once and kept.
//
//   npm run store:read                 reads every wine that has no reading yet into intake/lcbo/written.json
//   npm run store:read -- --limit 80   only the first 80 of them (a trial)
//   npm run store:read -- --all        reads every wine again
//
// Billed: each call sends PER (40) wines to the deployed Worker's /claude (purpose retail_read, prompts/retail-read.txt;
// VINTEREST_API_ORIGIN picks which deploy, default production) and gets each one's kind, grapes, region, style,
// flavours and the best of it. Only wines asked about are kept, each checked field by field. The file is saved after
// every call, so a run that stops is carried on by running it again. It prints the tokens and what they cost.
// Then `npm run store:catalogue` joins the readings to the catalogue.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { products, sheetRows } from './retail-catalogue.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'intake/lcbo'), FILE = path.join(DIR, 'written.json');
const API = process.env.VINTEREST_API_ORIGIN || 'https://vinterest.pages.dev';
const PER = 40, AT_ONCE = 3, TRIES = 3;
const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1] || true; };
const PRICES = { sonnet: [3, 15], opus: [5, 25], haiku: [1, 5], fable: [10, 50] }; // $ per million tokens in, out

const TYPES = ['red', 'white', 'rosé', 'sparkling', 'orange', 'dessert', 'fortified', 'other'];
const text = (s, n) => String(s == null ? '' : s).replace(/["“”]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const step = (x, lo) => { const n = Math.round(Number(x)); return Number.isFinite(n) ? Math.max(lo, Math.min(5, n)) : null; };
// One wine's reading as the app keeps it, or null when it isn't usable.
export function clean(o) {
  if (!o || typeof o !== 'object') return null;
  const type = TYPES.includes(String(o.t || '').toLowerCase()) ? String(o.t).toLowerCase() : null; if (!type) return null;
  const grapes = (Array.isArray(o.g) ? o.g : []).map((g) => text(g, 40)).filter(Boolean).slice(0, 4);
  const style = { body: step(o.b, 1), acidity: step(o.a, 1), tannin: step(o.n, 0), sweetness: step(o.s, 1) };
  const flavours = (Array.isArray(o.f) ? o.f : []).map((f) => text(f, 30).toLowerCase()).filter(Boolean).slice(0, 3);
  let best = text(o.k, 220); if (/[$£€]\s?\d|\b\d{2,3}\s?(points|pts)\b/i.test(best)) best = '';
  return { type, grapes, region: text(o.r, 60) || null, style, flavours, best: best || null, sure: [0, 1, 2].includes(Number(o.c)) ? Number(o.c) : 0 };
}
const post = (body) => new Promise((ok, no) => { const c = spawn('curl', ['-sS', '-m', '300', '-X', 'POST', `${API}/claude`, '-H', 'Content-Type: application/json', '-H', `Origin: ${API}`, '--data-binary', '@-', '-w', '\n%{http_code}']);
  let out = '', err = ''; c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { err += d; });
  c.on('close', () => { const i = out.lastIndexOf('\n'), status = Number(out.slice(i + 1)); if (!status) return no(new Error(err.trim() || 'no answer')); ok({ status, body: out.slice(0, i) }); });
  c.stdin.end(JSON.stringify(body)); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const source = JSON.parse(fs.readFileSync(path.join(DIR, 'source.json'), 'utf8')), prompt = fs.readFileSync(path.join(ROOT, 'prompts/retail-read.txt'), 'utf8');
  const wines = products(sheetRows(fs.readFileSync(path.join(DIR, source.file)))).filter((p) => p.category === 'WINES');
  const written = !arg('--all') && fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
  const unread = wines.filter((w) => !written[w.sku]), todo = arg('--limit') ? unread.slice(0, Number(arg('--limit'))) : unread;
  const batches = []; for (let i = 0; i < todo.length; i += PER) batches.push(todo.slice(i, i + PER));
  console.log(`${todo.length} wines to read in ${batches.length} calls to ${API} (${wines.length - unread.length} of ${wines.length} already read)`);
  const used = {}; let done = 0, lost = 0;
  const save = () => fs.writeFileSync(FILE, JSON.stringify(Object.fromEntries(Object.keys(written).sort().map((k) => [k, written[k]])), null, 0).replace(/\},"/g, '},\n"') + '\n');
  const run = async (batch) => {
    const lines = batch.map((w) => [w.sku, w.name, w.producer || '', w.country || '', w.ml || '', w.abv || ''].join(' | ')).join('\n');
    for (let t = 1; t <= TRIES; t++) {
      try {
        const r = await post({ purpose: 'retail_read', max_tokens: 8192, messages: [{ role: 'user', content: prompt.replace('{{wines}}', lines) }] });
        if (r.status === 429) { await sleep(65000); continue; }
        if (r.status !== 200) throw new Error(`${r.status}: ${r.body.slice(0, 200)}`);
        const j = JSON.parse(r.body), m = /\[[\s\S]*\]/.exec(j.text || ''), rows = JSON.parse(m ? m[0] : '[]');
        const u = used[j.model] = used[j.model] || { in: 0, out: 0, calls: 0 }; u.calls++; u.in += (j.usage && (j.usage.input_tokens || 0) + (j.usage.cache_read_input_tokens || 0) + (j.usage.cache_creation_input_tokens || 0)) || 0; u.out += (j.usage && j.usage.output_tokens) || 0;
        const asked = new Set(batch.map((w) => w.sku)); let got = 0;
        for (const o of rows) { const sku = String(o && o.sku); if (!asked.has(sku)) continue; const c = clean(o); if (c) { written[sku] = c; got++; } }
        if (!got) throw new Error('nothing usable in the answer');
        done += got; lost += batch.length - got; save(); console.log(`  ${done}/${todo.length} read`); return;
      } catch (e) { if (t === TRIES) { lost += batch.length; console.log(`  a call failed: ${e.message}`); } else await sleep(4000); }
    }
  };
  let next = 0; await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (next < batches.length) await run(batches[next++]); }));
  let cost = 0; for (const [model, u] of Object.entries(used)) { const p = PRICES[Object.keys(PRICES).find((k) => String(model).includes(k))] || PRICES.sonnet; const c = (u.in * p[0] + u.out * p[1]) / 1e6; cost += c; console.log(`${model}: ${u.calls} calls, ${u.in} tokens in, ${u.out} out, about $${c.toFixed(2)}`); }
  console.log(`${done} read, ${lost} still to read (run it again), about $${cost.toFixed(2)} in all`);
}
